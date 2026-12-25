import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  initializeFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { Order, ProductReview, SavedAddress, SupportTicket } from '../types/store';

const app = initializeApp(firebaseConfig);
export const db = initializeFirestore(
  app,
  { experimentalForceLongPolling: true },
  firebaseConfig.firestoreDatabaseId
);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup connectivity verification (retries once to avoid transient iframe/proxy startup timeouts)
export async function testConnection(retried = false): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      if (!retried) {
        window.setTimeout(() => {
          void testConnection(true);
        }, 2500);
        return;
      }
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

// Blueprint constraints (kept verbatim in sync with firebase-blueprint.json & firestore.rules)
const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const PINCODE_REGEX = /^[0-9]{6}$/;

function clampStr(val: string | null | undefined, maxLen: number): string {
  return (val ?? '').trim().slice(0, maxLen);
}

function digitsOnly(val: string | null | undefined, maxLen: number): string {
  return (val ?? '').replace(/\D/g, '').slice(0, maxLen);
}

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) return val;
  return new Date().toISOString();
}

function stripUndefinedDeep<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (input && typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return input;
}

export function isValidFirestoreId(id: string): boolean {
  return id.length >= 1 && id.length <= 128 && ID_REGEX.test(id);
}

// ---- Google Auth ----
export async function signInWithFirebaseGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

// ---- User Profile (PII-isolated at /users/{uid}/private/info) ----
export async function upsertUserProfile(user: User): Promise<void> {
  if (!user.uid || !user.email || !user.emailVerified) return;
  const path = `users/${user.uid}/private/info`;
  const ref = doc(db, 'users', user.uid, 'private', 'info');
  const displayName = clampStr(user.displayName || user.email.split('@')[0] || 'Customer', 100);
  const email = clampStr(user.email, 160);
  const phone = clampStr(user.phoneNumber, 20);
  const photoURL = clampStr(user.photoURL, 500);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        uid: user.uid,
        displayName,
        email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (phone) payload.phone = phone;
      if (photoURL) payload.photoURL = photoURL;
      await setDoc(ref, payload);
    } else {
      const prev = snap.data() as Record<string, unknown>;
      const unchanged =
        prev.displayName === displayName &&
        (prev.photoURL || '') === photoURL &&
        (prev.phone || '') === phone;
      if (unchanged) return;

      const patch: Record<string, unknown> = {
        displayName,
        updatedAt: serverTimestamp(),
      };
      if (phone) patch.phone = phone;
      if (photoURL) patch.photoURL = photoURL;
      await updateDoc(ref, patch);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---- Saved Addresses (/users/{uid}/addresses/{addressId}) ----
export async function fetchAddressesFromFirestore(uid: string): Promise<SavedAddress[]> {
  if (!uid) return [];
  const path = `users/${uid}/addresses`;
  try {
    const q = query(
      collection(db, 'users', uid, 'addresses'),
      where('customerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        customer_id: String(data.customerId || uid),
        label: String(data.label || 'Home'),
        full_name: String(data.fullName || ''),
        address: String(data.address || ''),
        city: String(data.city || ''),
        state: String(data.state || ''),
        pincode: String(data.pincode || ''),
        is_default: Boolean(data.isDefault),
        created_at: tsToIso(data.createdAt),
      } satisfies SavedAddress;
    });
    rows.sort((a, b) => {
      if (a.is_default !== b.is_default) return a.is_default ? -1 : 1;
      return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
    });
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveAddressToFirestore(
  uid: string,
  payload: Omit<SavedAddress, 'id' | 'customer_id' | 'created_at'>,
  existingId?: string
): Promise<string> {
  const cleanPincode = digitsOnly(payload.pincode, 6);
  if (!PINCODE_REGEX.test(cleanPincode)) {
    throw new Error('Please enter a valid 6-digit pincode.');
  }
  const label = clampStr(payload.label || 'Home', 30);
  const fullName = clampStr(payload.full_name, 100);
  const address = clampStr(payload.address, 300);
  const city = clampStr(payload.city, 80);
  const state = clampStr(payload.state, 80);

  if (address.length < 3) {
    throw new Error('Please enter a complete street address.');
  }
  if (!city) {
    throw new Error('City is required.');
  }

  const colRef = collection(db, 'users', uid, 'addresses');
  const docRef = existingId ? doc(colRef, existingId) : doc(colRef);
  const path = `users/${uid}/addresses/${docRef.id}`;

  try {
    const batch = writeBatch(db);
    if (payload.is_default) {
      const existingSnap = await getDocs(
        query(colRef, where('customerId', '==', uid), limit(50))
      );
      existingSnap.docs.forEach((d) => {
        if (d.id !== docRef.id && d.data().isDefault === true) {
          batch.update(d.ref, { isDefault: false, updatedAt: serverTimestamp() });
        }
      });
    }

    if (existingId) {
      const patch: Record<string, unknown> = {
        label,
        address,
        city,
        pincode: cleanPincode,
        isDefault: Boolean(payload.is_default),
        updatedAt: serverTimestamp(),
      };
      if (fullName) patch.fullName = fullName;
      if (state) patch.state = state;
      batch.update(docRef, patch);
    } else {
      const docData: Record<string, unknown> = {
        customerId: uid,
        label,
        address,
        city,
        pincode: cleanPincode,
        isDefault: Boolean(payload.is_default),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (fullName) docData.fullName = fullName;
      if (state) docData.state = state;
      batch.set(docRef, docData);
    }

    await batch.commit();
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function setDefaultAddressInFirestore(uid: string, addressId: string): Promise<void> {
  const path = `users/${uid}/addresses/${addressId}`;
  try {
    const colRef = collection(db, 'users', uid, 'addresses');
    const snap = await getDocs(query(colRef, where('customerId', '==', uid), limit(50)));
    const batch = writeBatch(db);
    snap.docs.forEach((d) => {
      const shouldBeDefault = d.id === addressId;
      if (Boolean(d.data().isDefault) !== shouldBeDefault) {
        batch.update(d.ref, { isDefault: shouldBeDefault, updatedAt: serverTimestamp() });
      }
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAddressFromFirestore(uid: string, addressId: string): Promise<void> {
  const path = `users/${uid}/addresses/${addressId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'addresses', addressId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Wishlist (/wishlists/{uid}) ----
export async function fetchWishlistFromFirestore(uid: string): Promise<string[] | null> {
  if (!uid) return null;
  const path = `wishlists/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'wishlists', uid));
    if (!snap.exists()) return null;
    const raw = snap.data().productIds;
    if (!Array.isArray(raw)) return [];
    return raw.filter((x): x is string => typeof x === 'string' && x.length <= 128).slice(0, 100);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveWishlistToFirestore(uid: string, productIds: string[]): Promise<void> {
  if (!uid) return;
  const path = `wishlists/${uid}`;
  const cleanIds = Array.from(
    new Set(productIds.filter((id) => typeof id === 'string' && id.length > 0 && id.length <= 128))
  ).slice(0, 100);
  const ref = doc(db, 'wishlists', uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        customerId: uid,
        productIds: cleanIds,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        productIds: cleanIds,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---- Orders (/orders/{orderId}) ----
export async function fetchOrdersFromFirestore(uid: string): Promise<Order[]> {
  if (!uid) return [];
  const path = 'orders';
  try {
    const q = query(collection(db, 'orders'), where('customerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        customer_id: String(data.customerId || uid),
        customer_name: String(data.customerName || ''),
        customer_phone: String(data.customerPhone || ''),
        customer_email: data.customerEmail ? String(data.customerEmail) : null,
        customer_address: String(data.customerAddress || ''),
        customer_city: String(data.customerCity || ''),
        customer_state: String(data.customerState || ''),
        customer_pincode: String(data.customerPincode || ''),
        items: Array.isArray(data.items) ? (data.items as Order['items']) : [],
        addons: Array.isArray(data.addons) ? (data.addons as Order['addons']) : [],
        subtotal: Number(data.subtotal || 0),
        discount: Number(data.discount || 0),
        total: Number(data.total || 0),
        payment_status: String(data.paymentStatus || 'pending'),
        order_status: String(data.orderStatus || 'new'),
        shiprocket_awb: data.shiprocketAwb ? String(data.shiprocketAwb) : null,
        created_at: tsToIso(data.createdAt),
      } satisfies Order;
    });
    rows.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createOrderInFirestore(
  uid: string,
  orderId: string,
  input: {
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    customerAddress: string;
    customerCity: string;
    customerState?: string;
    customerPincode: string;
    items: Record<string, unknown>[];
    addons?: Record<string, unknown>[];
    subtotal: number;
    discount: number;
    total: number;
  }
): Promise<void> {
  if (!uid || !isValidFirestoreId(orderId)) return;
  const path = `orders/${orderId}`;
  const cleanPhone = digitsOnly(input.customerPhone, 15);
  const cleanPincode = digitsOnly(input.customerPincode, 6);
  const cleanEmail = clampStr(input.customerEmail, 160);
  const cleanState = clampStr(input.customerState, 80);

  if (cleanPhone.length < 10 || !PINCODE_REGEX.test(cleanPincode) || input.items.length === 0) {
    throw new Error('Invalid order details for Firestore backup.');
  }

  const sanitizedItems = stripUndefinedDeep(input.items.slice(0, 30));
  const sanitizedAddons = input.addons ? stripUndefinedDeep(input.addons.slice(0, 10)) : [];

  const docData: Record<string, unknown> = {
    customerId: uid,
    customerName: clampStr(input.customerName, 100),
    customerPhone: cleanPhone,
    customerAddress: clampStr(input.customerAddress, 350),
    customerCity: clampStr(input.customerCity, 80),
    customerPincode: cleanPincode,
    items: sanitizedItems,
    subtotal: Math.max(0, Math.min(500000, Number(input.subtotal) || 0)),
    discount: Math.max(0, Math.min(100000, Number(input.discount) || 0)),
    total: Math.max(0, Math.min(500000, Number(input.total) || 0)),
    paymentStatus: 'pending',
    orderStatus: 'new',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (cleanEmail) docData.customerEmail = cleanEmail;
  if (cleanState) docData.customerState = cleanState;
  if (sanitizedAddons.length > 0) docData.addons = sanitizedAddons;

  try {
    await setDoc(doc(db, 'orders', orderId), docData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOrderPaymentInFirestore(
  orderId: string,
  paymentStatus: 'paid' | 'failed',
  orderStatus: 'new' | 'processing'
): Promise<void> {
  if (!isValidFirestoreId(orderId)) return;
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      paymentStatus,
      orderStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---- Support Tickets (/supportTickets/{ticketId}) ----
export async function fetchTicketsFromFirestore(uid: string): Promise<SupportTicket[]> {
  if (!uid) return [];
  const path = 'supportTickets';
  try {
    const q = query(collection(db, 'supportTickets'), where('customerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        customer_id: String(data.customerId || uid),
        customer_name: String(data.customerName || ''),
        customer_phone: String(data.customerPhone || ''),
        customer_email: data.customerEmail ? String(data.customerEmail) : null,
        order_ref: data.orderRef ? String(data.orderRef) : null,
        issue_type: String(data.issueType || 'Other'),
        message: String(data.message || ''),
        admin_reply: data.adminReply ? String(data.adminReply) : null,
        status: String(data.status || 'open'),
        created_at: tsToIso(data.createdAt),
      } satisfies SupportTicket;
    });
    rows.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createTicketInFirestore(
  uid: string,
  userEmail: string | undefined,
  input: {
    issue_type: string;
    order_ref: string;
    customer_name: string;
    customer_phone: string;
    message: string;
  }
): Promise<string> {
  const allowedTypes = ['Replace', 'Refund', 'Return', 'Other'];
  const issueType = allowedTypes.includes(input.issue_type) ? input.issue_type : 'Other';
  const cleanPhone = digitsOnly(input.customer_phone, 15);
  const cleanName = clampStr(input.customer_name, 100);
  const cleanMsg = clampStr(input.message, 1500);
  const cleanEmail = clampStr(userEmail, 160);
  const cleanOrderRef = clampStr(input.order_ref, 120);

  if (cleanPhone.length < 10) {
    throw new Error('Please enter a valid 10-digit phone number.');
  }
  if (cleanMsg.length < 3) {
    throw new Error('Please describe your issue in a few words.');
  }

  const ref = doc(collection(db, 'supportTickets'));
  const path = `supportTickets/${ref.id}`;
  const docData: Record<string, unknown> = {
    customerId: uid,
    customerName: cleanName,
    customerPhone: cleanPhone,
    issueType,
    message: cleanMsg,
    status: 'open',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (cleanEmail) docData.customerEmail = cleanEmail;
  if (cleanOrderRef) docData.orderRef = cleanOrderRef;

  try {
    await setDoc(ref, docData);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ---- Product Reviews (/productReviews/{reviewId}) ----
export async function fetchReviewsFromFirestore(productId: string): Promise<ProductReview[]> {
  if (!isValidFirestoreId(productId)) return [];
  const path = 'productReviews';
  try {
    const q = query(
      collection(db, 'productReviews'),
      where('productId', '==', productId),
      limit(50)
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        product_id: String(data.productId || productId),
        reviewer_name: String(data.reviewerName || 'Customer'),
        rating: Math.max(1, Math.min(5, Math.round(Number(data.rating || 5)))),
        title: String(data.title || ''),
        comment: String(data.comment || ''),
        verified_purchase: Boolean(data.verifiedPurchase),
        helpful_count: Number(data.helpfulCount || 0),
        created_at: tsToIso(data.createdAt),
      } satisfies ProductReview;
    });
    rows.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    return rows;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitReviewToFirestore(
  productId: string,
  user: User,
  input: {
    reviewer_name: string;
    rating: number;
    title: string;
    comment: string;
    verified_purchase?: boolean;
  }
): Promise<ProductReview> {
  if (!isValidFirestoreId(productId)) {
    throw new Error('Invalid product ID.');
  }
  const reviewerName = clampStr(input.reviewer_name, 80);
  const title = clampStr(input.title, 120);
  const comment = clampStr(input.comment, 1500);
  const rating = Math.max(1, Math.min(5, Math.round(Number(input.rating) || 5)));

  if (!reviewerName || !title || comment.length < 3) {
    throw new Error('Please fill in your name, headline, and review comment.');
  }

  const ref = doc(collection(db, 'productReviews'));
  const path = `productReviews/${ref.id}`;
  try {
    await setDoc(ref, {
      productId,
      authorId: user.uid,
      reviewerName,
      rating,
      title,
      comment,
      verifiedPurchase: Boolean(input.verified_purchase),
      helpfulCount: 0,
      createdAt: serverTimestamp(),
    });
    return {
      id: ref.id,
      product_id: productId,
      reviewer_name: reviewerName,
      rating,
      title,
      comment,
      verified_purchase: Boolean(input.verified_purchase),
      helpful_count: 0,
      created_at: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
