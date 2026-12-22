import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { OperationType, db, handleFirestoreError, isValidFirestoreId } from './firebase';
import type {
  AdminProductOverride,
  CategoryItem,
  CouponRecord,
  Order,
  Product,
  ProductReview,
  SiteStoreConfig,
  SupportTicket,
} from '../types/store';

export const PRIMARY_ADMIN_EMAIL = 'jagashilpsupport@gmail.com';
const COUPON_REGEX = /^[A-Z0-9_-]{3,24}$/;
const PINCODE_REGEX = /^[0-9]{6}$/;

function clampStr(val: string | null | undefined, maxLen: number): string {
  return (val ?? '').trim().slice(0, maxLen);
}

function safeHttpUrl(val: string | null | undefined, maxLen = 600): string {
  const clean = (val ?? '').trim().slice(0, maxLen);
  if (!clean) return '';
  if (/^https?:\/\//i.test(clean)) return clean;
  return '';
}

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) return val;
  return new Date().toISOString();
}

export async function checkIsUserAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if ((user.email || '').toLowerCase() === PRIMARY_ADMIN_EMAIL) return true;
  if (!isValidFirestoreId(user.uid)) return false;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export function mergeCatalogWithAdminOverrides(
  baseProducts: Product[],
  overrides: AdminProductOverride[]
): Product[] {
  if (overrides.length === 0) return baseProducts;
  const overrideMap = new Map<string, AdminProductOverride>();
  overrides.forEach((o) => overrideMap.set(String(o.id), o));

  const merged: Product[] = [];
  const seen = new Set<string>();

  for (const prod of baseProducts) {
    const id = String(prod.id);
    seen.add(id);
    const ov = overrideMap.get(id);
    if (!ov) {
      merged.push(prod);
      continue;
    }
    if (!ov.active) continue;
    merged.push({
      ...prod,
      name: ov.name || prod.name,
      type: ov.type || prod.type,
      price: ov.price,
      mrp: ov.mrp >= ov.price ? ov.mrp : ov.price,
      best: ov.best,
      customisable: ov.customisable,
      highlight: ov.highlight ?? prod.highlight,
      image_url: ov.image_url !== undefined ? ov.image_url || prod.image_url : prod.image_url,
      product_badge: ov.product_badge ?? prod.product_badge,
      custom_tag_label: ov.custom_tag_label ?? prod.custom_tag_label,
      description: ov.description ?? prod.description,
      customisation_fee: ov.customisation_fee ?? prod.customisation_fee,
      weight_grams: ov.weight_grams ?? prod.weight_grams,
      photo_upload_enabled: ov.photo_upload_enabled ?? prod.photo_upload_enabled,
      photo_upload_max: ov.photo_upload_max ?? prod.photo_upload_max,
      note_enabled: ov.note_enabled ?? prod.note_enabled,
      note_fields: ov.note_fields ?? prod.note_fields,
      tags: ov.tags ?? prod.tags,
    });
  }

  for (const ov of overrides) {
    if (!seen.has(String(ov.id)) && ov.active) {
      merged.unshift({
        id: ov.id,
        name: ov.name,
        type: ov.type,
        price: ov.price,
        mrp: ov.mrp >= ov.price ? ov.mrp : ov.price,
        best: ov.best,
        customisable: ov.customisable,
        highlight: Boolean(ov.highlight),
        image_url: ov.image_url || null,
        product_badge: ov.product_badge || '',
        custom_tag_label: ov.custom_tag_label || '',
        description: ov.description || '',
        customisation_fee: ov.customisation_fee ?? null,
        weight_grams: ov.weight_grams || 250,
        photo_upload_enabled: Boolean(ov.photo_upload_enabled),
        photo_upload_max: ov.photo_upload_max || 1,
        note_enabled: Boolean(ov.note_enabled),
        note_fields: ov.note_fields || [],
        tags: ov.tags || [],
      });
    }
  }

  return merged;
}

// ---- Public storefront reads ----
export async function fetchAdminProductsPublic(): Promise<AdminProductOverride[]> {
  const path = 'adminProducts';
  try {
    const snap = await getDocs(query(collection(db, 'adminProducts'), limit(200)));
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: String(data.id || d.id),
        name: String(data.name || ''),
        type: String(data.type || 'Gift'),
        price: Number(data.price || 0),
        mrp: Number(data.mrp || 0),
        best: Boolean(data.best),
        customisable: Boolean(data.customisable),
        active: data.active !== false,
        highlight: Boolean(data.highlight),
        image_url: data.imageUrl ? String(data.imageUrl) : null,
        product_badge: data.productBadge ? String(data.productBadge) : '',
        custom_tag_label: data.customTagLabel ? String(data.customTagLabel) : '',
        description: data.description ? String(data.description) : '',
        customisation_fee: data.customisationFee != null ? Number(data.customisationFee) : null,
        weight_grams: data.weightGrams != null ? Number(data.weightGrams) : 250,
        photo_upload_enabled: Boolean(data.photoUploadEnabled),
        photo_upload_max: data.photoUploadMax != null ? Number(data.photoUploadMax) : 1,
        note_enabled: Boolean(data.noteEnabled),
        note_fields: Array.isArray(data.noteFields) ? data.noteFields.map(String) : [],
        tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
        updated_at: tsToIso(data.updatedAt),
      } satisfies AdminProductOverride;
    });
  } catch {
    return [];
  }
}

export async function fetchSiteStoreConfig(): Promise<Partial<SiteStoreConfig> | null> {
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'store'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      announcement_active: Boolean(data.announcementActive),
      announcement_text: typeof data.announcementText === 'string' ? data.announcementText : '',
      hero_title: typeof data.heroTitle === 'string' ? data.heroTitle : '',
      hero_subtitle: typeof data.heroSubtitle === 'string' ? data.heroSubtitle : '',
      hero_cta_text: typeof data.heroCtaText === 'string' ? data.heroCtaText : '',
      hero_image_url: typeof data.heroImageUrl === 'string' ? data.heroImageUrl : '',
      support_phone: typeof data.supportPhone === 'string' ? data.supportPhone : '',
      support_email: typeof data.supportEmail === 'string' ? data.supportEmail : '',
      pickup_pincode: typeof data.pickupPincode === 'string' ? data.pickupPincode : '121013',
      preferred_courier: typeof data.preferredCourier === 'string' ? data.preferredCourier : 'Ekart',
      free_delivery_label: typeof data.freeDeliveryLabel === 'string' ? data.freeDeliveryLabel : '',
      maintenance_mode: Boolean(data.maintenanceMode),
      maintenance_message: typeof data.maintenanceMessage === 'string' ? data.maintenanceMessage : '',
      updated_at: tsToIso(data.updatedAt),
    };
  } catch {
    return null;
  }
}

export async function fetchSiteCategoriesConfig(): Promise<CategoryItem[] | null> {
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'categories'));
    if (!snap.exists()) return null;
    const raw = snap.data().items;
    if (!Array.isArray(raw)) return null;
    return raw
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
      .map((item, idx) => ({
        type: String(item.type || ''),
        label: String(item.label || item.type || ''),
        icon_url: item.icon_url ? String(item.icon_url) : null,
        banner_url: item.banner_url ? String(item.banner_url) : null,
        badge: item.badge ? String(item.badge) : null,
        active: item.active !== false,
        sort_order: typeof item.sort_order === 'number' ? item.sort_order : idx,
      }))
      .filter((c) => c.type.length > 0);
  } catch {
    return null;
  }
}

// ---- Admin Orders ----
export async function fetchAllOrdersAdmin(): Promise<Order[]> {
  const path = 'orders';
  try {
    const snap = await getDocs(query(collection(db, 'orders'), limit(150)));
    const rows = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        customer_id: String(data.customerId || ''),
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

export async function updateOrderAdmin(
  orderId: string,
  patch: {
    orderStatus: 'new' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
    paymentStatus: 'pending' | 'paid' | 'failed';
    shiprocketAwb?: string;
  }
): Promise<void> {
  if (!isValidFirestoreId(orderId)) throw new Error('Invalid order ID.');
  const path = `orders/${orderId}`;
  const payload: Record<string, unknown> = {
    orderStatus: patch.orderStatus,
    paymentStatus: patch.paymentStatus,
    updatedAt: serverTimestamp(),
  };
  const cleanAwb = clampStr(patch.shiprocketAwb, 80);
  if (cleanAwb) payload.shiprocketAwb = cleanAwb;

  try {
    await updateDoc(doc(db, 'orders', orderId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---- Admin Support Tickets ----
export async function fetchAllTicketsAdmin(): Promise<SupportTicket[]> {
  const path = 'supportTickets';
  try {
    const snap = await getDocs(query(collection(db, 'supportTickets'), limit(150)));
    const rows = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        customer_id: String(data.customerId || ''),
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

export async function updateTicketAdmin(
  ticketId: string,
  patch: { status: 'open' | 'in_progress' | 'resolved'; adminReply: string }
): Promise<void> {
  if (!isValidFirestoreId(ticketId)) throw new Error('Invalid ticket ID.');
  const path = `supportTickets/${ticketId}`;
  const cleanReply = clampStr(patch.adminReply, 1500);
  const payload: Record<string, unknown> = {
    status: patch.status,
    adminReply: cleanReply,
    updatedAt: serverTimestamp(),
  };
  try {
    await updateDoc(doc(db, 'supportTickets', ticketId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ---- Admin Product Reviews ----
export async function fetchAllReviewsAdmin(): Promise<ProductReview[]> {
  const path = 'productReviews';
  try {
    const snap = await getDocs(query(collection(db, 'productReviews'), limit(50)));
    const rows = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        id: d.id,
        product_id: String(data.productId || ''),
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

export async function deleteReviewAdmin(reviewId: string): Promise<void> {
  if (!isValidFirestoreId(reviewId)) throw new Error('Invalid review ID.');
  const path = `productReviews/${reviewId}`;
  try {
    await deleteDoc(doc(db, 'productReviews', reviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Admin Products CRUD ----
export async function saveAdminProduct(
  adminUid: string,
  product: Omit<AdminProductOverride, 'updated_at'>
): Promise<void> {
  const cleanId = clampStr(product.id, 128);
  if (!isValidFirestoreId(cleanId)) {
    throw new Error('Product ID can only contain letters, numbers, hyphens, and underscores.');
  }
  const cleanName = clampStr(product.name, 120);
  const cleanType = clampStr(product.type, 60);
  if (!cleanName || !cleanType) {
    throw new Error('Product name and category are required.');
  }

  const price = Math.max(0, Math.min(500000, Number(product.price) || 0));
  const mrp = Math.max(price, Math.min(500000, Number(product.mrp) || price));
  const imageUrl = safeHttpUrl(product.image_url, 600);
  const tags = (product.tags || [])
    .map((t) => clampStr(t.toLowerCase(), 40))
    .filter(Boolean)
    .slice(0, 20);
  const noteFields = (product.note_fields || [])
    .map((f) => clampStr(f, 80))
    .filter(Boolean)
    .slice(0, 10);

  const ref = doc(db, 'adminProducts', cleanId);
  const path = `adminProducts/${cleanId}`;

  try {
    const snap = await getDoc(ref);
    const shared: Record<string, unknown> = {
      name: cleanName,
      type: cleanType,
      price,
      mrp,
      best: Boolean(product.best),
      customisable: Boolean(product.customisable),
      active: Boolean(product.active),
      highlight: Boolean(product.highlight),
      imageUrl,
      productBadge: clampStr(product.product_badge, 40),
      customTagLabel: clampStr(product.custom_tag_label, 60),
      description: clampStr(product.description, 2000),
      customisationFee: Math.max(0, Math.min(50000, Number(product.customisation_fee) || 0)),
      weightGrams: Math.max(1, Math.min(50000, Math.round(Number(product.weight_grams) || 250))),
      photoUploadEnabled: Boolean(product.photo_upload_enabled),
      photoUploadMax: Math.max(1, Math.min(10, Math.round(Number(product.photo_upload_max) || 1))),
      noteEnabled: Boolean(product.note_enabled),
      noteFields,
      tags,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    };

    if (!snap.exists()) {
      await setDoc(ref, {
        id: cleanId,
        ...shared,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, shared);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteAdminProduct(productId: string): Promise<void> {
  if (!isValidFirestoreId(productId)) throw new Error('Invalid product ID.');
  const path = `adminProducts/${productId}`;
  try {
    await deleteDoc(doc(db, 'adminProducts', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---- Admin Site Config ----
export async function saveSiteStoreConfig(adminUid: string, config: SiteStoreConfig): Promise<void> {
  const path = 'siteConfig/store';
  const ref = doc(db, 'siteConfig', 'store');
  const cleanPin = (config.pickup_pincode || '').replace(/\D/g, '').slice(0, 6);
  const payload: Record<string, unknown> = {
    announcementActive: Boolean(config.announcement_active),
    announcementText: clampStr(config.announcement_text, 200),
    heroTitle: clampStr(config.hero_title, 120),
    heroSubtitle: clampStr(config.hero_subtitle, 300),
    heroCtaText: clampStr(config.hero_cta_text, 40),
    heroImageUrl: safeHttpUrl(config.hero_image_url, 600),
    supportPhone: clampStr(config.support_phone, 25),
    supportEmail: clampStr(config.support_email, 160),
    preferredCourier: clampStr(config.preferred_courier || 'Ekart', 40),
    freeDeliveryLabel: clampStr(config.free_delivery_label, 80),
    maintenanceMode: Boolean(config.maintenance_mode),
    maintenanceMessage: clampStr(config.maintenance_message, 300),
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  };
  if (PINCODE_REGEX.test(cleanPin)) {
    payload.pickupPincode = cleanPin;
  }

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, payload);
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveSiteCategoriesConfig(adminUid: string, items: CategoryItem[]): Promise<void> {
  const path = 'siteConfig/categories';
  const ref = doc(db, 'siteConfig', 'categories');
  const cleanItems = items
    .map((c, idx) => ({
      type: clampStr(c.type, 60),
      label: clampStr(c.label || c.type, 60),
      icon_url: safeHttpUrl(c.icon_url, 600) || null,
      banner_url: safeHttpUrl(c.banner_url, 600) || null,
      badge: clampStr(c.badge, 30) || null,
      active: c.active !== false,
      sort_order: typeof c.sort_order === 'number' ? c.sort_order : idx,
    }))
    .filter((c) => c.type.length > 0)
    .slice(0, 50);

  try {
    const snap = await getDoc(ref);
    const payload = {
      items: cleanItems,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    };
    if (!snap.exists()) {
      await setDoc(ref, payload);
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---- Admin Coupons ----
export async function fetchAllCouponsAdmin(): Promise<CouponRecord[]> {
  const path = 'coupons';
  try {
    const snap = await getDocs(query(collection(db, 'coupons'), limit(100)));
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          code: String(data.code || d.id),
          title: String(data.title || ''),
          discount_type: data.discountType === 'flat' ? 'flat' : 'percent',
          discount_value: Number(data.discountValue || 0),
          min_order: Number(data.minOrder || 0),
          max_discount: data.maxDiscount != null ? Number(data.maxDiscount) : null,
          active: data.active !== false,
          created_at: tsToIso(data.createdAt),
          updated_at: tsToIso(data.updatedAt),
        } satisfies CouponRecord;
      })
      .sort((a, b) => a.code.localeCompare(b.code));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCouponAdmin(
  adminUid: string,
  coupon: Omit<CouponRecord, 'created_at' | 'updated_at'>
): Promise<void> {
  const code = clampStr(coupon.code.toUpperCase(), 24);
  if (!COUPON_REGEX.test(code)) {
    throw new Error('Coupon code must be 3–24 characters using A–Z, 0–9, hyphens, or underscores.');
  }
  const title = clampStr(coupon.title, 120);
  if (!title) throw new Error('Coupon title is required.');

  const discountType = coupon.discount_type === 'flat' ? 'flat' : 'percent';
  const rawVal = Number(coupon.discount_value) || 0;
  const discountValue =
    discountType === 'percent'
      ? Math.max(1, Math.min(90, rawVal))
      : Math.max(1, Math.min(100000, rawVal));
  const minOrder = Math.max(0, Math.min(500000, Number(coupon.min_order) || 0));
  const maxDiscount =
    coupon.max_discount != null && Number(coupon.max_discount) > 0
      ? Math.min(100000, Number(coupon.max_discount))
      : 0;

  const ref = doc(db, 'coupons', code);
  const path = `coupons/${code}`;

  try {
    const snap = await getDoc(ref);
    const shared: Record<string, unknown> = {
      title,
      discountType,
      discountValue,
      minOrder,
      maxDiscount,
      active: Boolean(coupon.active),
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    };
    if (!snap.exists()) {
      await setDoc(ref, {
        code,
        ...shared,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, shared);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCouponAdmin(code: string): Promise<void> {
  const cleanCode = code.toUpperCase().trim();
  if (!COUPON_REGEX.test(cleanCode)) throw new Error('Invalid coupon code.');
  const path = `coupons/${cleanCode}`;
  try {
    await deleteDoc(doc(db, 'coupons', cleanCode));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
