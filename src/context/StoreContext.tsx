import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ADDONS,
  CATEGORIES_FALLBACK,
  FEELINGS_FALLBACK,
  GIFT_RECIPIENTS_FALLBACK,
  HAMPER_NUDGE_DISCOUNT,
  HAMPER_NUDGE_TARGET,
  OCCASIONS_FALLBACK,
  PRODUCTS_FALLBACK,
} from '../data/constants';
import {
  fetchCategorySections,
  fetchFeelings,
  fetchGiftImages,
  fetchGiftRecipients,
  fetchMainCategories,
  fetchOccasions,
  fetchProducts,
  fetchPromoTiles,
  fetchSiteImages,
  sb,
  uploadCustomerPhoto,
} from '../lib/supabase';
import { onAuthStateChanged } from 'firebase/auth';
import {
  auth,
  createOrderInFirestore,
  createTicketInFirestore,
  deleteAddressFromFirestore,
  fetchAddressesFromFirestore,
  fetchOrdersFromFirestore,
  fetchTicketsFromFirestore,
  fetchWishlistFromFirestore,
  saveAddressToFirestore,
  saveWishlistToFirestore,
  setDefaultAddressInFirestore,
  signInWithFirebaseGoogle,
  signOutFirebase,
  updateOrderPaymentInFirestore,
  upsertUserProfile,
} from '../lib/firebase';
import {
  fetchAdminProductsPublic,
  fetchSiteCategoriesConfig,
  fetchSiteStoreConfig,
  mergeCatalogWithAdminOverrides,
} from '../lib/adminApi';
import {
  filterAllowedUpiApps,
  isMobileDevice,
  loadCustomCheckoutScript,
  openStandardCheckout,
  type RazorpayInstance,
  type RazorpayResponse,
} from '../lib/razorpay';
import { getCategoryPath, getProductPath, getTagPath, parseRoute } from '../lib/slug';
import type {
  AddonKey,
  AppRoute,
  CartItem,
  CategoryItem,
  CategorySection,
  CheckoutAddress,
  CustomerUser,
  DrawerType,
  FeelingCard,
  GiftRecipient,
  OccasionCard,
  Order,
  Product,
  PromoTile,
  SavedAddress,
  SiteStoreConfig,
  SupportTicket,
} from '../types/store';

interface PaymentContextState {
  orderId: string;
  razorpayOrderId: string;
  amountRupees: number;
  customer: { name: string; email: string; phone: string };
}

interface StoreContextValue {
  loading: boolean;
  products: Product[];
  categories: CategoryItem[];
  giftRecipients: GiftRecipient[];
  giftImages: Record<string, string>;
  feelings: FeelingCard[];
  occasions: OccasionCard[];
  siteImages: Record<string, string>;
  promoTiles: PromoTile[];
  categorySections: CategorySection[];
  siteConfig: Partial<SiteStoreConfig> | null;
  refreshCatalog: () => Promise<void>;

  route: AppRoute;
  navigate: (path: string, replace?: boolean) => void;
  openProductPage: (product: Product) => void;
  openCategoryPage: (type: string) => void;
  openTagPage: (key: string) => void;
  tagLabelFor: (key: string) => string;

  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  addonState: Record<AddonKey, number>;
  addonTotal: number;
  hamperDiscount: number;
  hamperUnlocked: boolean;
  cartTotal: number;
  addToCart: (product: Product, qty?: number, openDrawer?: boolean) => void;
  handleQuickAdd: (product: Product) => void;
  addCustomLineItem: (item: CartItem, openDrawer?: boolean) => void;
  changeCartQty: (key: string, delta: number) => void;
  removeCartItem: (key: string) => void;
  changeAddonQty: (key: AddonKey, delta: number) => void;

  wishlist: string[];
  isWishlisted: (productId: string) => boolean;
  toggleWishlist: (productId: string) => void;

  activeDrawer: DrawerType;
  openDrawer: (drawer: DrawerType) => void;
  closeDrawer: () => void;

  giftFinderOpen: boolean;
  openGiftFinder: () => void;
  closeGiftFinder: () => void;

  hamperMode: 'ready' | 'custom';
  openHamperDrawer: (mode: 'ready' | 'custom') => void;
  customiseType: string | null;
  openCustomiseDrawer: (type: string) => void;

  currentCustomer: CustomerUser | null;
  myOrders: Order[];
  myAddresses: SavedAddress[];
  myTickets: SupportTicket[];
  selectedOrder: Order | null;
  setSelectedOrder: (order: Order | null) => void;
  authStatus: { msg: string; isError: boolean } | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  loadMyOrders: () => Promise<void>;
  loadMyAddresses: () => Promise<void>;
  loadMyTickets: () => Promise<void>;
  saveAddress: (payload: Omit<SavedAddress, 'id' | 'customer_id' | 'created_at'>, id?: string) => Promise<void>;
  setDefaultAddress: (id: string) => Promise<void>;
  deleteAddress: (id: string) => Promise<void>;
  submitSupportTicket: (input: {
    issue_type: string;
    order_ref: string;
    customer_name: string;
    customer_phone: string;
    message: string;
  }) => Promise<void>;

  checkoutDraft: CheckoutAddress;
  setCheckoutDraft: (draft: CheckoutAddress) => void;
  reviewAddress: CheckoutAddress | null;
  startCheckout: () => void;
  proceedToReview: (addr: CheckoutAddress) => void;
  confirmAndPay: () => Promise<void>;
  paymentLoading: boolean;
  paymentStatus: { msg: string; isError: boolean } | null;
  retryOrderId: string | null;
  confirmedOrderId: string | null;
  upiApps: string[];
  payWithUpiApp: (appKey: string) => void;
  fallbackToStandardCheckout: () => void;
  closeUpiPicker: () => void;

  toastMessage: string | null;
  showToast: (msg: string) => void;
  confettiActive: boolean;
}

const StoreContext = createContext<StoreContextValue | null>(null);

const CART_KEY = 'jagashilp_cart';
const WISHLIST_KEY = 'jagashilp_wishlist';

export function StoreProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState<Product[]>(PRODUCTS_FALLBACK);
  const [categories, setCategories] = useState<CategoryItem[]>(CATEGORIES_FALLBACK);
  const [giftRecipients, setGiftRecipients] = useState<GiftRecipient[]>(GIFT_RECIPIENTS_FALLBACK);
  const [giftImages, setGiftImages] = useState<Record<string, string>>({});
  const [feelings, setFeelings] = useState<FeelingCard[]>(FEELINGS_FALLBACK);
  const [occasions, setOccasions] = useState<OccasionCard[]>(OCCASIONS_FALLBACK);
  const [siteImages, setSiteImages] = useState<Record<string, string>>({});
  const [promoTiles, setPromoTiles] = useState<PromoTile[]>([]);
  const [categorySections, setCategorySections] = useState<CategorySection[]>([]);
  const [siteConfig, setSiteConfig] = useState<Partial<SiteStoreConfig> | null>(null);

  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? parseRoute(window.location.pathname, window.location.search) : { view: 'home' }
  );

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(CART_KEY) || '[]') as CartItem[];
    } catch {
      return [];
    }
  });
  const [addonState, setAddonState] = useState<Record<AddonKey, number>>({ card: 0, choco: 0, wrap: 0 });
  const [wishlist, setWishlist] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(WISHLIST_KEY) || '[]') as string[];
    } catch {
      return [];
    }
  });

  const [activeDrawer, setActiveDrawer] = useState<DrawerType>(null);
  const [giftFinderOpen, setGiftFinderOpen] = useState(false);
  const [hamperMode, setHamperMode] = useState<'ready' | 'custom'>('ready');
  const [customiseType, setCustomiseType] = useState<string | null>(null);

  const [currentCustomer, setCurrentCustomer] = useState<CustomerUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [myAddresses, setMyAddresses] = useState<SavedAddress[]>([]);
  const [myTickets, setMyTickets] = useState<SupportTicket[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [authStatus, setAuthStatus] = useState<{ msg: string; isError: boolean } | null>(null);
  const pendingCheckoutRef = useRef(false);
  const wishlistHydratedRef = useRef(false);

  const [checkoutDraft, setCheckoutDraft] = useState<CheckoutAddress>({
    name: '',
    phone: '',
    email: '',
    address: '',
    landmark: '',
    city: '',
    state: '',
    pincode: '',
  });
  const [reviewAddress, setReviewAddress] = useState<CheckoutAddress | null>(null);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<{ msg: string; isError: boolean } | null>(null);
  const [retryOrderId, setRetryOrderId] = useState<string | null>(null);
  const [confirmedOrderId, setConfirmedOrderId] = useState<string | null>(null);
  const [upiApps, setUpiApps] = useState<string[]>([]);
  const customRzpRef = useRef<RazorpayInstance | null>(null);
  const paymentCtxRef = useRef<PaymentContextState | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [confettiActive, setConfettiActive] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 2400);
  }, []);

  const navigate = useCallback((path: string, replace = false) => {
    if (typeof window === 'undefined') return;
    const url = new URL(path, window.location.origin);
    if (replace) {
      window.history.replaceState({}, '', url.pathname + url.search);
    } else {
      window.history.pushState({}, '', url.pathname + url.search);
    }
    setRoute(parseRoute(url.pathname, url.search));
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const openProductPage = useCallback(
    (product: Product) => {
      navigate(getProductPath(product));
    },
    [navigate]
  );

  const openCategoryPage = useCallback(
    (type: string) => {
      navigate(getCategoryPath(type));
    },
    [navigate]
  );

  const openTagPage = useCallback(
    (key: string) => {
      navigate(getTagPath(key));
    },
    [navigate]
  );

  useEffect(() => {
    const onPop = () => {
      setRoute(parseRoute(window.location.pathname, window.location.search));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Persist cart & wishlist
  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
    } catch {
      // ignore
    }
  }, [wishlist]);

  // Lock body scroll when drawer open
  useEffect(() => {
    if (activeDrawer) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [activeDrawer]);

  // Apply dynamic favicon from site_images
  useEffect(() => {
    if (siteImages.favicon) {
      let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = siteImages.favicon;
    }
  }, [siteImages.favicon]);

  const refreshCatalog = useCallback(async () => {
    const [prods, cats, recips, gImgs, feels, occs, sImgs, promos, catSecs, adminProds, catOv, siteCfg] =
      await Promise.all([
        fetchProducts(),
        fetchMainCategories(),
        fetchGiftRecipients(),
        fetchGiftImages(),
        fetchFeelings(),
        fetchOccasions(),
        fetchSiteImages(),
        fetchPromoTiles(),
        fetchCategorySections(),
        fetchAdminProductsPublic(),
        fetchSiteCategoriesConfig(),
        fetchSiteStoreConfig(),
      ]);

    const mergedProducts = mergeCatalogWithAdminOverrides(prods, adminProds);
    const mergedCategories =
      catOv && catOv.length > 0 ? catOv.filter((c) => c.active !== false) : cats;

    setProducts(mergedProducts);
    setCategories(mergedCategories);
    setGiftRecipients(recips);
    setGiftImages(gImgs);
    setFeelings(feels);
    setOccasions(occs);
    setSiteImages(sImgs);
    setPromoTiles(promos);
    setCategorySections(catSecs);
    if (siteCfg) setSiteConfig(siteCfg);
  }, []);

  // Initial catalog fetch
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [prods, cats, recips, gImgs, feels, occs, sImgs, promos, catSecs, adminProds, catOv, siteCfg] =
          await Promise.all([
            fetchProducts(),
            fetchMainCategories(),
            fetchGiftRecipients(),
            fetchGiftImages(),
            fetchFeelings(),
            fetchOccasions(),
            fetchSiteImages(),
            fetchPromoTiles(),
            fetchCategorySections(),
            fetchAdminProductsPublic(),
            fetchSiteCategoriesConfig(),
            fetchSiteStoreConfig(),
          ]);
        if (!active) return;

        const mergedProducts = mergeCatalogWithAdminOverrides(prods, adminProds);
        const mergedCategories =
          catOv && catOv.length > 0 ? catOv.filter((c) => c.active !== false) : cats;

        setProducts(mergedProducts);
        setCategories(mergedCategories);
        setGiftRecipients(recips);
        setGiftImages(gImgs);
        setFeelings(feels);
        setOccasions(occs);
        setSiteImages(sImgs);
        setPromoTiles(promos);
        setCategorySections(catSecs);
        if (siteCfg) setSiteConfig(siteCfg);

        // Support legacy query redirects (?p=<id> & ?type=<category>)
        const params = new URLSearchParams(window.location.search);
        const legacyProductId = params.get('p');
        if (legacyProductId) {
          const found = mergedProducts.find((p) => String(p.id) === legacyProductId);
          if (found) {
            const path = getProductPath(found);
            window.history.replaceState({}, '', path);
            setRoute(parseRoute(path, ''));
          }
        } else {
          const legacyType = params.get('type');
          if (legacyType && legacyType !== 'Hamper' && mergedCategories.some((c) => c.type === legacyType)) {
            const path = getCategoryPath(legacyType);
            window.history.replaceState({}, '', path);
            setRoute(parseRoute(path, ''));
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const loadMyOrders = useCallback(async () => {
    if (!authReady || !currentCustomer) {
      setMyOrders([]);
      return;
    }
    try {
      const rows = await fetchOrdersFromFirestore(currentCustomer.id);
      setMyOrders(rows);
    } catch (err) {
      console.error('Orders load failed:', err);
    }
  }, [authReady, currentCustomer]);

  const loadMyAddresses = useCallback(async () => {
    if (!authReady || !currentCustomer) {
      setMyAddresses([]);
      return;
    }
    try {
      const rows = await fetchAddressesFromFirestore(currentCustomer.id);
      setMyAddresses(rows);
    } catch (err) {
      console.error('Addresses load failed:', err);
    }
  }, [authReady, currentCustomer]);

  const loadMyTickets = useCallback(async () => {
    if (!authReady || !currentCustomer) {
      setMyTickets([]);
      return;
    }
    try {
      const rows = await fetchTicketsFromFirestore(currentCustomer.id);
      setMyTickets(rows);
    } catch (err) {
      console.error('Tickets load failed:', err);
    }
  }, [authReady, currentCustomer]);

  // Customer auth via Firebase Google Sign-In
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        const mapped: CustomerUser = {
          id: user.uid,
          email: user.email || undefined,
          phone: user.phoneNumber || undefined,
          user_metadata: {
            full_name: user.displayName || undefined,
            name: user.displayName || undefined,
            email: user.email || undefined,
            avatar_url: user.photoURL || undefined,
            picture: user.photoURL || undefined,
          },
        };
        setCurrentCustomer(mapped);
        void upsertUserProfile(user).catch((err) => {
          console.error('Profile sync failed:', err);
        });
        if (pendingCheckoutRef.current) {
          pendingCheckoutRef.current = false;
          setActiveDrawer('checkout');
        }
      } else {
        wishlistHydratedRef.current = false;
        setCurrentCustomer(null);
      }
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, []);

  // Hydrate customer records & cloud wishlist once auth is ready
  useEffect(() => {
    if (!authReady) return;
    if (currentCustomer) {
      void loadMyOrders();
      void loadMyAddresses();
      void loadMyTickets();
      setCheckoutDraft((prev) => ({
        ...prev,
        name: prev.name || currentCustomer.user_metadata?.full_name || currentCustomer.user_metadata?.name || '',
        email: prev.email || currentCustomer.email || currentCustomer.user_metadata?.email || '',
        phone: prev.phone || (currentCustomer.phone || '').replace(/\D/g, '').slice(-10),
      }));

      let active = true;
      (async () => {
        try {
          const remote = await fetchWishlistFromFirestore(currentCustomer.id);
          if (!active) return;
          if (remote !== null) {
            setWishlist((prev) => {
              const merged = Array.from(new Set([...remote, ...prev])).slice(0, 100);
              if (merged.length !== remote.length) {
                void saveWishlistToFirestore(currentCustomer.id, merged).catch(() => {});
              }
              return merged;
            });
          } else {
            setWishlist((prev) => {
              if (prev.length > 0) {
                void saveWishlistToFirestore(currentCustomer.id, prev).catch(() => {});
              }
              return prev;
            });
          }
          wishlistHydratedRef.current = true;
        } catch (err) {
          console.error('Wishlist sync failed:', err);
        }
      })();

      return () => {
        active = false;
      };
    } else {
      setMyOrders([]);
      setMyAddresses([]);
      setMyTickets([]);
    }
  }, [authReady, currentCustomer, loadMyOrders, loadMyAddresses, loadMyTickets]);

  const tagLabelFor = useCallback(
    (key: string) => {
      const recip = giftRecipients.find((r) => r.key === key);
      if (recip) return recip.label;
      const feel = feelings.find((f) => f.key === key);
      if (feel) return feel.label;
      const occ = occasions.find((o) => o.key === key);
      if (occ) return occ.title;
      return key.charAt(0).toUpperCase() + key.slice(1);
    },
    [giftRecipients, feelings, occasions]
  );

  // Cart totals
  const cartCount = useMemo(() => cart.reduce((s, i) => s + i.qty, 0), [cart]);
  const cartSubtotal = useMemo(() => cart.reduce((s, i) => s + i.price * i.qty, 0), [cart]);
  const addonTotal = useMemo(
    () => (Object.keys(ADDONS) as AddonKey[]).reduce((s, k) => s + ADDONS[k].price * (addonState[k] || 0), 0),
    [addonState]
  );
  const hamperUnlocked = cart.length >= HAMPER_NUDGE_TARGET;
  const hamperDiscount = hamperUnlocked ? HAMPER_NUDGE_DISCOUNT : 0;
  const cartTotal = Math.max(0, cartSubtotal + addonTotal - hamperDiscount);

  const addToCart = useCallback(
    (product: Product, qty = 1, openDrawerAfter = true) => {
      setCart((prev) => {
        const existing = prev.find((i) => i.key === product.id);
        if (existing) {
          return prev.map((i) => (i.key === product.id ? { ...i, qty: i.qty + qty } : i));
        }
        return [
          ...prev,
          {
            key: product.id,
            productId: product.id,
            name: product.name,
            price: product.price,
            type: product.type,
            qty,
          },
        ];
      });
      showToast('Added to cart');
      if (openDrawerAfter) setActiveDrawer('cart');
    },
    [showToast]
  );

  const handleQuickAdd = useCallback(
    (product: Product) => {
      if (product.customisable && (product.photo_upload_enabled || product.note_enabled)) {
        openProductPage(product);
      } else {
        addToCart(product, 1, true);
      }
    },
    [addToCart, openProductPage]
  );

  const addCustomLineItem = useCallback(
    (item: CartItem, openDrawerAfter = true) => {
      setCart((prev) => [...prev, item]);
      showToast('Added to cart');
      if (openDrawerAfter) setActiveDrawer('cart');
    },
    [showToast]
  );

  const changeCartQty = useCallback((key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.key === key ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0)
    );
  }, []);

  const removeCartItem = useCallback((key: string) => {
    setCart((prev) => prev.filter((i) => i.key !== key));
  }, []);

  const changeAddonQty = useCallback((key: AddonKey, delta: number) => {
    setAddonState((prev) => ({ ...prev, [key]: Math.max(0, (prev[key] || 0) + delta) }));
  }, []);

  const isWishlisted = useCallback((id: string) => wishlist.includes(id), [wishlist]);

  const toggleWishlist = useCallback(
    (id: string) => {
      setWishlist((prev) => {
        const exists = prev.includes(id);
        const next = exists ? prev.filter((x) => x !== id) : [...prev, id];
        showToast(exists ? 'Removed from wishlist' : 'Saved to wishlist');
        if (authReady && currentCustomer && wishlistHydratedRef.current) {
          void saveWishlistToFirestore(currentCustomer.id, next).catch((err) => {
            console.error('Wishlist save failed:', err);
          });
        }
        return next;
      });
    },
    [authReady, currentCustomer, showToast]
  );

  const openDrawer = useCallback((drawer: DrawerType) => {
    setActiveDrawer(drawer);
  }, []);

  const closeDrawer = useCallback(() => {
    setActiveDrawer(null);
  }, []);

  const openGiftFinder = useCallback(() => {
    setGiftFinderOpen(true);
  }, []);

  const closeGiftFinder = useCallback(() => {
    setGiftFinderOpen(false);
  }, []);

  const openHamperDrawer = useCallback((mode: 'ready' | 'custom') => {
    setHamperMode(mode);
    setActiveDrawer('hamper');
  }, []);

  const openCustomiseDrawer = useCallback((type: string) => {
    setCustomiseType(type);
    setActiveDrawer('customise');
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthStatus(null);
    try {
      await signInWithFirebaseGoogle();
      showToast('Signed in with Google');
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') return;
      if (code === 'auth/popup-blocked') {
        setAuthStatus({
          msg: 'Please allow pop-ups in your browser to sign in with Google.',
          isError: true,
        });
        return;
      }
      setAuthStatus({
        msg: `Couldn't complete Google sign-in: ${err instanceof Error ? err.message : 'try again'}`,
        isError: true,
      });
    }
  }, [showToast]);

  const signOut = useCallback(async () => {
    await signOutFirebase();
    wishlistHydratedRef.current = false;
    setCurrentCustomer(null);
    showToast('Signed out');
  }, [showToast]);

  const saveAddress = useCallback(
    async (payload: Omit<SavedAddress, 'id' | 'customer_id' | 'created_at'>, id?: string) => {
      if (!currentCustomer) return;
      await saveAddressToFirestore(currentCustomer.id, payload, id);
      await loadMyAddresses();
      showToast('Address saved');
    },
    [currentCustomer, loadMyAddresses, showToast]
  );

  const setDefaultAddress = useCallback(
    async (id: string) => {
      if (!currentCustomer) return;
      await setDefaultAddressInFirestore(currentCustomer.id, id);
      await loadMyAddresses();
      showToast('Default address updated');
    },
    [currentCustomer, loadMyAddresses, showToast]
  );

  const deleteAddress = useCallback(
    async (id: string) => {
      if (!currentCustomer) return;
      await deleteAddressFromFirestore(currentCustomer.id, id);
      await loadMyAddresses();
      showToast('Address removed');
    },
    [currentCustomer, loadMyAddresses, showToast]
  );

  const submitSupportTicket = useCallback(
    async (input: {
      issue_type: string;
      order_ref: string;
      customer_name: string;
      customer_phone: string;
      message: string;
    }) => {
      if (!currentCustomer) {
        throw new Error('Please sign in with Google first to submit a support ticket.');
      }
      await createTicketInFirestore(currentCustomer.id, currentCustomer.email, input);
      await loadMyTickets();
      showToast('Ticket submitted');
    },
    [currentCustomer, loadMyTickets, showToast]
  );

  // Checkout & Razorpay Flow
  const startCheckout = useCallback(() => {
    if (cart.length === 0) return;
    if (!currentCustomer) {
      pendingCheckoutRef.current = true;
      setAuthStatus({ msg: 'Please sign in with Google to continue checkout.', isError: false });
      setActiveDrawer('account');
      return;
    }
    pendingCheckoutRef.current = false;
    setRetryOrderId(null);
    setPaymentStatus(null);
    setPaymentLoading(false);
    setActiveDrawer('checkout');
  }, [cart.length, currentCustomer]);

  const proceedToReview = useCallback((addr: CheckoutAddress) => {
    setCheckoutDraft(addr);
    setReviewAddress(addr);
    setRetryOrderId(null);
    setPaymentStatus(null);
    setPaymentLoading(false);
    setActiveDrawer('orderReview');
  }, []);

  const completeOrderSuccess = useCallback(
    (orderId: string) => {
      setCart([]);
      setAddonState({ card: 0, choco: 0, wrap: 0 });
      setRetryOrderId(null);
      setPaymentLoading(false);
      setPaymentStatus(null);
      setConfirmedOrderId(orderId);
      setActiveDrawer('orderConfirmed');
      setConfettiActive(true);
      setTimeout(() => setConfettiActive(false), 3200);
      if (currentCustomer) loadMyOrders();
    },
    [currentCustomer, loadMyOrders]
  );

  const verifyAndCompletePayment = useCallback(
    async (orderId: string, response: RazorpayResponse) => {
      if (!sb) return;
      setPaymentLoading(true);
      setPaymentStatus({ msg: 'Verifying payment securely...', isError: false });
      try {
        const { data, error } = await sb.functions.invoke('verify-razorpay-payment', {
          body: {
            orderId,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          },
        });
        if (error || !data?.success) {
          throw new Error(data?.error || error?.message || 'Payment verification failed');
        }
        if (currentCustomer) {
          void updateOrderPaymentInFirestore(orderId, 'paid', 'processing').catch((err) => {
            console.error('Firestore order payment mirror failed:', err);
          });
        }
        completeOrderSuccess(orderId);
      } catch (err) {
        setPaymentLoading(false);
        setRetryOrderId(orderId);
        setPaymentStatus({
          msg: `Payment went through but couldn't be verified: ${err instanceof Error ? err.message : 'try again'}. If money was deducted, contact us with your order number.`,
          isError: true,
        });
      }
    },
    [completeOrderSuccess, currentCustomer]
  );

  const triggerStandardPopup = useCallback(
    (ctx: PaymentContextState) => {
      openStandardCheckout({
        ...ctx,
        logoUrl: siteImages.logo || undefined,
        onSuccess: (response) => verifyAndCompletePayment(ctx.orderId, response),
        onDismiss: () => {
          setPaymentLoading(false);
          setRetryOrderId(ctx.orderId);
          setPaymentStatus({
            msg: 'Payment window closed — your order is saved as pending. Tap Retry Payment to continue.',
            isError: false,
          });
        },
        onFailed: (message) => {
          setPaymentLoading(false);
          setRetryOrderId(ctx.orderId);
          setPaymentStatus({ msg: `Payment failed: ${message}`, isError: true });
          if (currentCustomer) {
            void updateOrderPaymentInFirestore(ctx.orderId, 'failed', 'new').catch(() => {});
          }
        },
      });
    },
    [currentCustomer, siteImages.logo, verifyAndCompletePayment]
  );

  const openRazorpayForOrder = useCallback(
    (ctx: PaymentContextState) => {
      paymentCtxRef.current = ctx;
      setPaymentLoading(true);
      setPaymentStatus({ msg: 'Opening secure payment gateway...', isError: false });

      if (isMobileDevice()) {
        loadCustomCheckoutScript()
          .then((CustomRazorpayCtor) => {
            const customRzp = new CustomRazorpayCtor({ key: 'rzp_live_TYH5HRqACg3gPC' });
            if (typeof customRzp.getSupportedUpiIntentApps !== 'function') {
              triggerStandardPopup(ctx);
              return;
            }
            customRzp.on('payment.success', (res) => {
              verifyAndCompletePayment(ctx.orderId, res);
            });
            customRzp.on('payment.failed', (res) => {
              setPaymentLoading(false);
              setRetryOrderId(ctx.orderId);
              setPaymentStatus({
                msg: `Payment failed: ${res?.error?.description || 'please try again.'}`,
                isError: true,
              });
              if (currentCustomer) {
                void updateOrderPaymentInFirestore(ctx.orderId, 'failed', 'new').catch(() => {});
              }
            });
            customRzpRef.current = customRzp;
            customRzp
              .getSupportedUpiIntentApps()
              .then((apps) => {
                const filtered = filterAllowedUpiApps(apps);
                if (filtered.length > 0) {
                  setUpiApps(filtered);
                  setActiveDrawer('upiPicker');
                  setPaymentStatus(null);
                  setPaymentLoading(false);
                } else {
                  triggerStandardPopup(ctx);
                }
              })
              .catch(() => triggerStandardPopup(ctx));
          })
          .catch(() => triggerStandardPopup(ctx));
      } else {
        triggerStandardPopup(ctx);
      }
    },
    [currentCustomer, triggerStandardPopup, verifyAndCompletePayment]
  );

  const payWithUpiApp = useCallback((appKey: string) => {
    const customRzp = customRzpRef.current;
    const ctx = paymentCtxRef.current;
    if (!customRzp || !ctx || typeof customRzp.createPayment !== 'function') return;
    setPaymentLoading(true);
    try {
      customRzp.createPayment(
        {
          amount: Math.round(ctx.amountRupees * 100),
          currency: 'INR',
          order_id: ctx.razorpayOrderId,
          email: ctx.customer.email,
          contact: ctx.customer.phone,
          method: 'upi',
          notes: { order_id: ctx.orderId },
        },
        { [appKey]: true }
      );
    } catch {
      setPaymentLoading(false);
      setPaymentStatus({
        msg: 'This UPI app could not open right now — please try "Card / Netbanking / Wallet / Other" below.',
        isError: true,
      });
    }
  }, []);

  const fallbackToStandardCheckout = useCallback(() => {
    if (paymentCtxRef.current) {
      setActiveDrawer('orderReview');
      triggerStandardPopup(paymentCtxRef.current);
    }
  }, [triggerStandardPopup]);

  const closeUpiPicker = useCallback(() => {
    setActiveDrawer('orderReview');
  }, []);

  const confirmAndPay = useCallback(async () => {
    if (!reviewAddress || !sb) return;
    setPaymentLoading(true);
    setPaymentStatus(null);

    const customerPhone = reviewAddress.phone.replace(/\D/g, '');

    if (retryOrderId) {
      try {
        const { data: rzpData, error: rzpError } = await sb.functions.invoke('create-razorpay-order', {
          body: { orderId: retryOrderId },
        });
        if (rzpError || !rzpData?.success) {
          throw new Error(rzpData?.error || rzpError?.message || 'Could not restart payment');
        }
        openRazorpayForOrder({
          orderId: retryOrderId,
          razorpayOrderId: rzpData.razorpay_order_id,
          amountRupees: cartTotal,
          customer: {
            name: reviewAddress.name,
            email: reviewAddress.email,
            phone: customerPhone,
          },
        });
      } catch (err) {
        setPaymentLoading(false);
        setPaymentStatus({
          msg: `Something went wrong: ${err instanceof Error ? err.message : 'try again'}`,
          isError: true,
        });
      }
      return;
    }

    try {
      const items = [];
      for (const i of cart) {
        const prod = i.productId ? products.find((p) => p.id === i.productId) : null;
        const item: Record<string, unknown> = {
          name: i.name,
          type: i.type,
          price: i.price,
          qty: i.qty,
          weight_grams: prod?.weight_grams || 150,
          customNote: i.customNote || null,
          customNotes: i.customNotes || null,
        };
        if (i.customPhotoDataUrls && i.customPhotoDataUrls.length) {
          const uploaded: string[] = [];
          for (const dataUrl of i.customPhotoDataUrls) {
            uploaded.push(await uploadCustomerPhoto(dataUrl));
          }
          item.customPhotoPaths = uploaded;
          item.customPhotoPath = uploaded[0];
        } else if (i.customPhotoDataUrl) {
          item.customPhotoPath = await uploadCustomerPhoto(i.customPhotoDataUrl);
        }
        items.push(item);
      }

      const addons = (Object.keys(addonState) as AddonKey[])
        .filter((k) => addonState[k] > 0)
        .map((k) => ({ name: ADDONS[k].label, qty: addonState[k], price: ADDONS[k].price }));

      const subtotal = cartSubtotal + addonTotal;
      const discount = hamperDiscount;
      const total = Math.max(0, subtotal - discount);
      const fullAddress = reviewAddress.landmark
        ? `${reviewAddress.address} (Landmark: ${reviewAddress.landmark})`
        : reviewAddress.address;

      const { data, error } = await sb
        .from('orders')
        .insert({
          // customer_id stays null in Supabase because auth is now Firebase UID
          customer_id: null,
          customer_name: reviewAddress.name,
          customer_phone: customerPhone,
          customer_address: fullAddress,
          customer_city: reviewAddress.city,
          customer_state: reviewAddress.state,
          customer_pincode: reviewAddress.pincode,
          customer_email: reviewAddress.email,
          items,
          addons,
          subtotal,
          discount,
          total,
          payment_status: 'pending',
        })
        .select()
        .single();
      if (error || !data) throw error || new Error('Failed to create order');

      if (currentCustomer) {
        await createOrderInFirestore(currentCustomer.id, String(data.id), {
          customerName: reviewAddress.name,
          customerPhone,
          customerEmail: reviewAddress.email,
          customerAddress: fullAddress,
          customerCity: reviewAddress.city,
          customerState: reviewAddress.state,
          customerPincode: reviewAddress.pincode,
          items,
          addons,
          subtotal,
          discount,
          total,
        });
      }

      const { data: rzpData, error: rzpError } = await sb.functions.invoke('create-razorpay-order', {
        body: { orderId: data.id },
      });
      if (rzpError || !rzpData?.success) {
        throw new Error(rzpData?.error || rzpError?.message || 'Could not start payment');
      }

      openRazorpayForOrder({
        orderId: data.id,
        razorpayOrderId: rzpData.razorpay_order_id,
        amountRupees: total,
        customer: {
          name: reviewAddress.name,
          email: reviewAddress.email,
          phone: customerPhone,
        },
      });
    } catch (err) {
      setPaymentLoading(false);
      setPaymentStatus({
        msg: `Something went wrong: ${err instanceof Error ? err.message : 'try again'}`,
        isError: true,
      });
    }
  }, [
    addonState,
    addonTotal,
    cart,
    cartSubtotal,
    cartTotal,
    currentCustomer,
    hamperDiscount,
    openRazorpayForOrder,
    products,
    retryOrderId,
    reviewAddress,
  ]);

  const value: StoreContextValue = {
    loading,
    products,
    categories,
    giftRecipients,
    giftImages,
    feelings,
    occasions,
    siteImages,
    promoTiles,
    categorySections,
    route,
    navigate,
    openProductPage,
    openCategoryPage,
    openTagPage,
    tagLabelFor,
    siteConfig,
    refreshCatalog,
    cart,
    cartCount,
    cartSubtotal,
    addonState,
    addonTotal,
    hamperDiscount,
    hamperUnlocked,
    cartTotal,
    addToCart,
    handleQuickAdd,
    addCustomLineItem,
    changeCartQty,
    removeCartItem,
    changeAddonQty,
    wishlist,
    isWishlisted,
    toggleWishlist,
    activeDrawer,
    openDrawer,
    closeDrawer,
    giftFinderOpen,
    openGiftFinder,
    closeGiftFinder,
    hamperMode,
    openHamperDrawer,
    customiseType,
    openCustomiseDrawer,
    currentCustomer,
    myOrders,
    myAddresses,
    myTickets,
    selectedOrder,
    setSelectedOrder,
    authStatus,
    signInWithGoogle,
    signOut,
    loadMyOrders,
    loadMyAddresses,
    loadMyTickets,
    saveAddress,
    setDefaultAddress,
    deleteAddress,
    submitSupportTicket,
    checkoutDraft,
    setCheckoutDraft,
    reviewAddress,
    startCheckout,
    proceedToReview,
    confirmAndPay,
    paymentLoading,
    paymentStatus,
    retryOrderId,
    confirmedOrderId,
    upiApps,
    payWithUpiApp,
    fallbackToStandardCheckout,
    closeUpiPicker,
    toastMessage,
    showToast,
    confettiActive,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
