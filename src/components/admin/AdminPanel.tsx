import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ArrowLeft,
  FolderKanban,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Package,
  RefreshCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Star,
  Tag,
  Users,
  X,
} from 'lucide-react';
import {
  PRIMARY_ADMIN_EMAIL,
  checkIsUserAdmin,
  fetchAdminProductsPublic,
  fetchAllCouponsAdmin,
  fetchAllOrdersAdmin,
  fetchAllReviewsAdmin,
  fetchAllTicketsAdmin,
  fetchSiteCategoriesConfig,
  fetchSiteStoreConfig,
} from '../../lib/adminApi';
import { auth, signInWithFirebaseGoogle, signOutFirebase } from '../../lib/firebase';
import { fetchBaseCategories, fetchBaseProducts } from '../../lib/catalogData';
import { formatINR } from '../../lib/slug';
import type {
  AdminProductOverride,
  CategoryItem,
  CouponRecord,
  Order,
  Product,
  ProductReview,
  SiteStoreConfig,
  SupportTicket,
} from '../../types/store';
import { AdminCustomersTab, AdminReviewsTab, AdminTicketsTab } from './AdminOperationsTab';
import { AdminOrdersTab } from './AdminOrdersTab';
import { AdminProductsTab } from './AdminProductsTab';
import { AdminCategoriesTab, AdminCouponsTab, AdminSettingsTab } from './AdminSettingsTab';

type AdminTab =
  | 'overview'
  | 'orders'
  | 'products'
  | 'categories'
  | 'coupons'
  | 'tickets'
  | 'reviews'
  | 'customers'
  | 'settings';

const NAV_ITEMS: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'categories', label: 'Categories', icon: FolderKanban },
  { id: 'coupons', label: 'Coupons', icon: Tag },
  { id: 'tickets', label: 'Support Tickets', icon: LifeBuoy },
  { id: 'reviews', label: 'Reviews', icon: Star },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'settings', label: 'Store Settings', icon: Settings },
];

const DEFAULT_STORE_CONFIG: SiteStoreConfig = {
  announcement_active: false,
  announcement_text: '',
  hero_title: '',
  hero_subtitle: '',
  hero_cta_text: 'Shop Gifts',
  hero_image_url: '',
  support_phone: '+91-70614-59730',
  support_email: PRIMARY_ADMIN_EMAIL,
  pickup_pincode: '121013',
  preferred_courier: 'Ekart',
  free_delivery_label: 'Free Pan-India Delivery',
  maintenance_mode: false,
  maintenance_message: '',
};

interface AdminPanelProps {
  onExitToStore: () => void;
  onStoreDataChanged?: () => Promise<void>;
}

export function AdminPanel({ onExitToStore, onStoreDataChanged }: AdminPanelProps) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingRole, setCheckingRole] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [toast, setToast] = useState<{ msg: string; isError: boolean } | null>(null);

  const [orders, setOrders] = useState<Order[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [coupons, setCoupons] = useState<CouponRecord[]>([]);
  const [baseProducts, setBaseProducts] = useState<Product[]>([]);
  const [adminOverrides, setAdminOverrides] = useState<AdminProductOverride[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [storeConfig, setStoreConfig] = useState<SiteStoreConfig>(DEFAULT_STORE_CONFIG);

  const notify = useCallback((msg: string, isError = false) => {
    setToast({ msg, isError });
    setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    document.title = 'Admin Panel | Jagashilp';
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setIsAdmin(false);
        setCheckingRole(false);
        return;
      }
      setCheckingRole(true);
      const allowed = await checkIsUserAdmin(user);
      setIsAdmin(allowed);
      setCheckingRole(false);
    });
    return () => unsub();
  }, []);

  const loadAllData = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingData(true);
    try {
      const [
        ordersData,
        ticketsData,
        reviewsData,
        couponsData,
        baseProds,
        ovProds,
        baseCats,
        catOverride,
        siteCfg,
      ] = await Promise.all([
        fetchAllOrdersAdmin(),
        fetchAllTicketsAdmin(),
        fetchAllReviewsAdmin(),
        fetchAllCouponsAdmin(),
        fetchBaseProducts(),
        fetchAdminProductsPublic(),
        fetchBaseCategories(),
        fetchSiteCategoriesConfig(),
        fetchSiteStoreConfig(),
      ]);
      setOrders(ordersData);
      setTickets(ticketsData);
      setReviews(reviewsData);
      setCoupons(couponsData);
      setBaseProducts(baseProds);
      setAdminOverrides(ovProds);
      setCategories(catOverride && catOverride.length > 0 ? catOverride : baseCats);
      if (siteCfg) {
        setStoreConfig({ ...DEFAULT_STORE_CONFIG, ...siteCfg });
      }
      if (onStoreDataChanged) {
        void onStoreDataChanged();
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load admin data', true);
    } finally {
      setLoadingData(false);
    }
  }, [isAdmin, notify, onStoreDataChanged]);

  useEffect(() => {
    if (isAdmin) {
      void loadAllData();
    }
  }, [isAdmin, loadAllData]);

  const handleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithFirebaseGoogle();
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError(null);
      } else {
        setAuthError(err instanceof Error ? err.message : 'Sign-in failed. Please try again.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutFirebase();
    setOrders([]);
    setTickets([]);
    setReviews([]);
    setCoupons([]);
    setAdminOverrides([]);
  };

  const metrics = useMemo(() => {
    const paidOrders = orders.filter((o) => o.payment_status === 'paid');
    const revenue = paidOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
    const openTickets = tickets.filter((t) => t.status !== 'resolved').length;
    const activeCoupons = coupons.filter((c) => c.active).length;

    const hiddenBaseIds = new Set(adminOverrides.filter((o) => !o.active).map((o) => o.id));
    const baseIds = new Set(baseProducts.map((p) => p.id));
    const extraActive = adminOverrides.filter((o) => o.active && !baseIds.has(o.id)).length;
    const activeProducts = baseProducts.filter((p) => !hiddenBaseIds.has(p.id)).length + extraActive;

    const statusCounts: Record<string, number> = {
      new: 0,
      processing: 0,
      shipped: 0,
      delivered: 0,
      cancelled: 0,
    };
    orders.forEach((o) => {
      statusCounts[o.order_status] = (statusCounts[o.order_status] || 0) + 1;
    });

    return {
      revenue,
      paidCount: paidOrders.length,
      totalOrders: orders.length,
      openTickets,
      activeProducts,
      activeCoupons,
      reviewCount: reviews.length,
      statusCounts,
    };
  }, [adminOverrides, baseProducts, coupons, orders, reviews.length, tickets]);

  // Auth loading state
  if (!authReady || checkingRole) {
    return (
      <div className="min-h-screen bg-[#F7F7F8] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-[#E2E2E2] border-t-[#E60023] rounded-full animate-spin mx-auto" />
          <p className="text-sm text-[#555555]">Verifying admin access...</p>
        </div>
      </div>
    );
  }

  // Signed-out gate
  if (!firebaseUser) {
    return (
      <div className="min-h-screen bg-[#F7F7F8] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-[#E8E8E8] rounded-xl p-8 space-y-6">
          <div className="space-y-2">
            <div className="text-2xl font-extrabold tracking-tight text-[#1A1A1A]">
              Jagashilp<span className="text-[#E60023]">.in</span>
            </div>
            <h1 className="text-lg font-bold text-[#1A1A1A]">Admin Console</h1>
            <p className="text-sm text-[#666666]">
              Sign in with your verified administrator Google account to manage orders, catalog, tickets, and store settings.
            </p>
          </div>

          {authError && (
            <div className="p-3 rounded-lg bg-[#FFF2F2] border border-[#FBCFCF] text-xs text-[#AD081B] font-medium">
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleSignIn()}
            disabled={authBusy}
            className="w-full h-11 inline-flex items-center justify-center gap-2 bg-[#E60023] hover:bg-[#AD081B] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{authBusy ? 'Signing in...' : 'Sign in with Google'}</span>
          </button>

          <button
            type="button"
            onClick={onExitToStore}
            className="w-full h-10 inline-flex items-center justify-center gap-1.5 text-sm font-medium text-[#555555] hover:text-[#1A1A1A]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Storefront</span>
          </button>
        </div>
      </div>
    );
  }

  // Signed-in but NOT admin gate
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#F7F7F8] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-[#E8E8E8] rounded-xl p-8 space-y-5 text-center">
          <div className="w-12 h-12 rounded-xl bg-[#FFF2F2] text-[#E60023] flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-bold text-[#1A1A1A]">Access Restricted</h1>
            <p className="text-sm text-[#666666]">
              Signed in as <span className="font-semibold text-[#1A1A1A]">{firebaseUser.email}</span>. This account does not have administrator permission.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="w-full h-10 bg-[#1A1A1A] hover:bg-black text-white text-sm font-semibold rounded-lg"
            >
              Sign out &amp; switch account
            </button>
            <button
              type="button"
              onClick={onExitToStore}
              className="w-full h-10 border border-[#E2E2E2] hover:bg-[#FAFAFA] text-[#1A1A1A] text-sm font-semibold rounded-lg"
            >
              Return to Store
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeNav = NAV_ITEMS.find((n) => n.id === tab) || NAV_ITEMS[0];

  const SidebarContent = (
    <div className="flex flex-col h-full bg-white">
      <div className="h-16 px-5 border-b border-[#EFEFEF] flex items-center justify-between shrink-0">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onExitToStore();
          }}
          className="text-lg font-extrabold tracking-tight text-[#1A1A1A] whitespace-nowrap"
        >
          Jagashilp<span className="text-[#E60023]">.in</span>
        </a>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden w-8 h-8 rounded-lg hover:bg-[#F5F5F5] flex items-center justify-center"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full h-10 px-3 rounded-lg flex items-center justify-between text-sm font-medium transition-colors ${
                active
                  ? 'bg-[#FFF2F2] text-[#E60023] font-semibold'
                  : 'text-[#444444] hover:bg-[#F7F7F8] hover:text-[#1A1A1A]'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'tickets' && metrics.openTickets > 0 && (
                <span className="text-[11px] font-bold text-[#E60023] tabular-nums">{metrics.openTickets}</span>
              )}
              {item.id === 'orders' && metrics.statusCounts.new > 0 && (
                <span className="text-[11px] font-bold text-[#1A1A1A] tabular-nums">{metrics.statusCounts.new}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#EFEFEF] space-y-2.5 shrink-0">
        <div className="text-xs text-[#666666] truncate" title={firebaseUser.email || ''}>
          {firebaseUser.email}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onExitToStore}
            className="flex-1 h-9 px-2.5 text-xs font-semibold border border-[#E2E2E2] hover:bg-[#FAFAFA] rounded-lg whitespace-nowrap"
          >
            View Store
          </button>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            title="Sign out"
            className="w-9 h-9 border border-[#E2E2E2] hover:bg-[#FFF2F2] hover:text-[#E60023] rounded-lg flex items-center justify-center shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F7F8] flex text-[#1A1A1A]">
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-60 border-r border-[#E8E8E8] bg-white sticky top-0 h-screen shrink-0">
        {SidebarContent}
      </aside>

      {/* Mobile sidebar drawer */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex bg-black/40"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside className="w-64 h-full border-r border-[#E8E8E8]" onClick={(e) => e.stopPropagation()}>
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#E8E8E8] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden w-9 h-9 rounded-lg border border-[#E2E2E2] flex items-center justify-center shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#777777] hidden sm:inline">Admin</span>
              <span className="text-[#CCCCCC] hidden sm:inline">/</span>
              <h1 className="font-bold text-[#1A1A1A] truncate">{activeNav.label}</h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadAllData()}
            disabled={loadingData}
            className="h-9 inline-flex items-center gap-1.5 px-3 text-xs font-semibold border border-[#E2E2E2] bg-white hover:bg-[#FAFAFA] disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1360px] w-full mx-auto">
          {tab === 'overview' && (
            <div className="space-y-6">
              {/* Clean single-level KPI strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#E8E8E8] rounded-xl p-5 space-y-1">
                  <div className="text-xs font-medium text-[#666666]">Paid Revenue</div>
                  <div className="text-2xl font-bold text-[#1A1A1A] tabular-nums">{formatINR(metrics.revenue)}</div>
                  <div className="text-xs text-[#666666] tabular-nums">{metrics.paidCount} paid orders</div>
                </div>
                <div className="bg-white border border-[#E8E8E8] rounded-xl p-5 space-y-1">
                  <div className="text-xs font-medium text-[#666666]">Total Orders</div>
                  <div className="text-2xl font-bold text-[#1A1A1A] tabular-nums">{metrics.totalOrders}</div>
                  <div className="text-xs text-[#666666] tabular-nums">{metrics.statusCounts.new} new</div>
                </div>
                <div className="bg-white border border-[#E8E8E8] rounded-xl p-5 space-y-1">
                  <div className="text-xs font-medium text-[#666666]">Active Products</div>
                  <div className="text-2xl font-bold text-[#1A1A1A] tabular-nums">{metrics.activeProducts}</div>
                  <div className="text-xs text-[#666666] tabular-nums">{categories.length} categories</div>
                </div>
                <div className="bg-white border border-[#E8E8E8] rounded-xl p-5 space-y-1">
                  <div className="text-xs font-medium text-[#666666]">Open Support Tickets</div>
                  <div className="text-2xl font-bold text-[#E60023] tabular-nums">{metrics.openTickets}</div>
                  <div className="text-xs text-[#666666] tabular-nums">
                    {metrics.activeCoupons} coupons · {metrics.reviewCount} reviews
                  </div>
                </div>
              </div>

              {/* Order Status Breakdown */}
              <div className="bg-white border border-[#E8E8E8] rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#1A1A1A]">Order Pipeline</h2>
                  <button
                    type="button"
                    onClick={() => setTab('orders')}
                    className="text-xs font-semibold text-[#E60023] hover:text-[#AD081B]"
                  >
                    Manage all orders
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {[
                    { key: 'new', label: 'New', color: 'bg-[#1A1A1A]' },
                    { key: 'processing', label: 'Processing', color: 'bg-[#D97706]' },
                    { key: 'shipped', label: 'Shipped', color: 'bg-[#E60023]' },
                    { key: 'delivered', label: 'Delivered', color: 'bg-[#16A34A]' },
                    { key: 'cancelled', label: 'Cancelled', color: 'bg-[#9CA3AF]' },
                  ].map((s) => {
                    const count = metrics.statusCounts[s.key] || 0;
                    const pct = metrics.totalOrders > 0 ? Math.round((count / metrics.totalOrders) * 100) : 0;
                    return (
                      <div key={s.key} className="space-y-2">
                        <div className="flex items-baseline justify-between text-xs">
                          <span className="font-medium text-[#555555]">{s.label}</span>
                          <span className="font-bold text-[#1A1A1A] tabular-nums">{count}</span>
                        </div>
                        <div className="h-1.5 w-full bg-[#F0F0F0] rounded-full overflow-hidden">
                          <div className={`h-full ${s.color}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Recent Orders */}
              <div className="bg-white border border-[#E8E8E8] rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[#EFEFEF] flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#1A1A1A]">Recent Orders</h2>
                  <button
                    type="button"
                    onClick={() => setTab('orders')}
                    className="text-xs font-semibold text-[#E60023] hover:text-[#AD081B]"
                  >
                    View all
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[600px]">
                    <tbody className="divide-y divide-[#F0F0F0] text-[13px]">
                      {orders.length === 0 ? (
                        <tr>
                          <td className="py-10 px-5 text-center text-sm text-[#666666]">
                            No orders recorded in Firestore yet.
                          </td>
                        </tr>
                      ) : (
                        orders.slice(0, 6).map((o) => (
                          <tr
                            key={o.id}
                            onClick={() => setTab('orders')}
                            className="hover:bg-[#FAFAFA] cursor-pointer"
                          >
                            <td className="py-3 px-5 font-semibold tabular-nums">#{o.id.slice(-7)}</td>
                            <td className="py-3 px-5">{o.customer_name}</td>
                            <td className="py-3 px-5 text-[#666666] tabular-nums">
                              {o.customer_city} · {o.customer_pincode}
                            </td>
                            <td className="py-3 px-5 capitalize text-xs font-semibold">{o.order_status}</td>
                            <td className="py-3 px-5 text-right font-semibold tabular-nums">{formatINR(o.total)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <AdminOrdersTab orders={orders} loading={loadingData} onRefresh={loadAllData} onNotify={notify} />
          )}

          {tab === 'products' && (
            <AdminProductsTab
              adminUid={firebaseUser.uid}
              baseProducts={baseProducts}
              adminOverrides={adminOverrides}
              categories={categories}
              onRefresh={loadAllData}
              onNotify={notify}
            />
          )}

          {tab === 'categories' && (
            <AdminCategoriesTab
              adminUid={firebaseUser.uid}
              initialCategories={categories}
              onRefresh={loadAllData}
              onNotify={notify}
            />
          )}

          {tab === 'coupons' && (
            <AdminCouponsTab
              adminUid={firebaseUser.uid}
              coupons={coupons}
              loading={loadingData}
              onRefresh={loadAllData}
              onNotify={notify}
            />
          )}

          {tab === 'tickets' && (
            <AdminTicketsTab tickets={tickets} loading={loadingData} onRefresh={loadAllData} onNotify={notify} />
          )}

          {tab === 'reviews' && (
            <AdminReviewsTab
              reviews={reviews}
              products={baseProducts}
              loading={loadingData}
              onRefresh={loadAllData}
              onNotify={notify}
            />
          )}

          {tab === 'customers' && <AdminCustomersTab orders={orders} tickets={tickets} />}

          {tab === 'settings' && (
            <AdminSettingsTab
              adminUid={firebaseUser.uid}
              initialConfig={storeConfig}
              onRefresh={loadAllData}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-[90] px-4 py-2.5 rounded-lg text-xs font-semibold shadow-lg ${
            toast.isError ? 'bg-[#AD081B] text-white' : 'bg-[#1A1A1A] text-white'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
