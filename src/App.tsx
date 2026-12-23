import { useEffect, useMemo } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { AccountDrawers } from './components/AccountDrawers';
import { CartCheckoutDrawers } from './components/CartCheckoutDrawers';
import { CatalogView } from './components/CatalogView';
import { CategoriesDirectoryView } from './components/CategoriesDirectoryView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { GiftFinderModal } from './components/GiftFinderModal';
import { HamperCustomiseDrawers } from './components/HamperCustomiseDrawers';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { JagaSlidingLabel } from './components/JagaSlidingLabel';
import { ProductPage } from './components/ProductPage';
import { AdminPanel } from './components/admin/AdminPanel';
import { StoreProvider, useStore } from './context/StoreContext';
import { applyCategorySeo, applyDefaultSeo } from './lib/seo';
import { findCategoryBySlug, findProductBySlug, getCategoryPath } from './lib/slug';

function ConfettiOverlay() {
  const { confettiActive } = useStore();
  if (!confettiActive) return null;
  const colors = ['#E60023', '#FF6B6B', '#F59E0B', '#FFE066', '#16A34A'];
  return (
    <div className="fixed inset-0 z-[100] pointer-events-none overflow-hidden" aria-hidden="true">
      {Array.from({ length: 32 }).map((_, i) => (
        <span
          key={i}
          className="animate-confetti absolute top-0 rounded-xs"
          style={{
            left: `${(i * 3.1 + (i % 5) * 1.4) % 100}%`,
            width: `${6 + (i % 4) * 2}px`,
            height: `${5 + (i % 3) * 2}px`,
            backgroundColor: colors[i % colors.length],
            animationDuration: `${1.8 + (i % 5) * 0.25}s`,
            animationDelay: `${(i % 6) * 0.06}s`,
          }}
        />
      ))}
    </div>
  );
}

function ToastBanner() {
  const { toastMessage } = useStore();
  if (!toastMessage) return null;
  return (
    <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-[90] px-4 py-2.5 rounded-full bg-[#1A1A1A] text-white text-xs font-semibold shadow-xl flex items-center gap-2 whitespace-nowrap">
      <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />
      <span>{toastMessage}</span>
    </div>
  );
}

function FloatingFinderButton() {
  const { route, activeDrawer, giftFinderOpen, openGiftFinder } = useStore();
  if (activeDrawer || giftFinderOpen) return null;
  const isProductPage = route.view === 'product';
  return (
    <button
      type="button"
      onClick={openGiftFinder}
      aria-label="Open Jaga"
      className={`sm:hidden fixed right-4 z-[35] group inline-flex items-center gap-1.5 pl-1.5 pr-3 py-1.5 rounded-full bg-[#E60023] hover:bg-[#AD081B] active:scale-95 text-white text-xs font-extrabold shadow-[0_6px_22px_rgba(230,0,35,0.42)] ring-2 ring-white transition-all ${
        isProductPage ? 'bottom-[78px]' : 'bottom-5'
      }`}
    >
      <span className="w-7 h-7 rounded-full bg-white p-0.5 flex items-center justify-center overflow-hidden shrink-0 shadow-xs">
        <img
          src="/assets/aistudio/Gemini_Generated_Image_5ea71759b9f623ac_9519ffea.png"
          alt="Jaga"
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain animate-ai-finder-logo group-hover:scale-110 transition-transform"
        />
      </span>
      <JagaSlidingLabel compact />
      <span className="sr-only">Hi, I’m Jaga — here to help you find your gift</span>
    </button>
  );
}

function StoreShell() {
  const { loading, products, categories, route, tagLabelFor, navigate, openDrawer, siteConfig, refreshCatalog } =
    useStore();

  const activeProduct = useMemo(() => {
    if (route.view !== 'product') return undefined;
    return findProductBySlug(products, route.productSlug);
  }, [products, route]);

  const activeCategory = useMemo(() => {
    if (route.view !== 'category') return undefined;
    return findCategoryBySlug(categories, route.categorySlug);
  }, [categories, route]);

  useEffect(() => {
    if (route.view === 'home') {
      applyDefaultSeo();
    } else if (route.view === 'products') {
      applyCategorySeo(
        route.search ? `Search: ${route.search}` : 'All Products',
        route.search ? `/products?search=${encodeURIComponent(route.search)}` : '/products',
        products
      );
    } else if (route.view === 'customised') {
      applyCategorySeo(
        'Customised Gifts',
        '/customised',
        products.filter((p) => p.customisable)
      );
    } else if (route.view === 'categories') {
      applyCategorySeo('Shop by Category', '/categories', products);
    } else if (route.view === 'category' && activeCategory) {
      applyCategorySeo(
        activeCategory.label,
        getCategoryPath(activeCategory.type),
        products.filter((p) => p.type === activeCategory.type)
      );
    } else if (route.view === 'tag') {
      applyCategorySeo(
        tagLabelFor(route.tagKey),
        `/tag/${encodeURIComponent(route.tagKey)}`,
        products.filter((p) => (p.tags || []).includes(route.tagKey))
      );
    }
  }, [activeCategory, products, route, tagLabelFor]);

  useEffect(() => {
    if (route.view === 'account') {
      openDrawer('account');
      navigate('/', true);
    }
  }, [navigate, openDrawer, route.view]);

  if (route.view === 'admin') {
    return (
      <AdminPanel
        onExitToStore={() => navigate('/')}
        onStoreDataChanged={refreshCatalog}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white">
      {siteConfig?.maintenance_mode && siteConfig.maintenance_message && (
        <div className="w-full bg-[#1A1A1A] text-white text-xs font-medium px-4 py-2 text-center">
          {siteConfig.maintenance_message}
        </div>
      )}
      {siteConfig?.announcement_active && siteConfig.announcement_text && (
        <div className="w-full bg-[#AD081B] text-white text-xs font-semibold px-4 py-1.5 text-center">
          {siteConfig.announcement_text}
        </div>
      )}
      <Header />

      <div className="flex-1">
        {loading && route.view === 'product' && !activeProduct ? (
          <div className="max-w-[1440px] mx-auto px-4 py-16 text-center">
            <div className="w-8 h-8 border-2 border-[#EFEFEF] border-t-[#E60023] rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm text-[#666666]">Loading gift details...</p>
          </div>
        ) : route.view === 'product' ? (
          activeProduct ? (
            <ProductPage product={activeProduct} />
          ) : (
            <main className="max-w-[600px] mx-auto px-4 py-16 text-center bg-white mt-8 rounded-2xl border border-[#EFEFEF]">
              <h1 className="text-xl font-bold text-[#1A1A1A]">Product not found</h1>
              <p className="text-sm text-[#666666] mt-2 mb-5">
                This gift may have been updated or moved. Explore our full collection instead.
              </p>
              <button
                type="button"
                onClick={() => navigate('/products')}
                className="px-6 py-2.5 rounded-xl bg-[#E60023] hover:bg-[#AD081B] text-white text-sm font-bold transition-colors"
              >
                Browse All Gifts
              </button>
            </main>
          )
        ) : route.view === 'products' ? (
          <CatalogView mode="products" searchQuery={route.search} />
        ) : route.view === 'customised' ? (
          <CatalogView mode="customised" />
        ) : route.view === 'category' ? (
          <CatalogView
            mode="category"
            categoryType={activeCategory?.type || route.categorySlug}
          />
        ) : route.view === 'tag' ? (
          <CatalogView mode="tag" tagKey={route.tagKey} />
        ) : route.view === 'categories' ? (
          <CategoriesDirectoryView />
        ) : (
          <HomeView />
        )}
      </div>

      <Footer />

      <CartCheckoutDrawers />
      <AccountDrawers />
      <HamperCustomiseDrawers />
      <GiftFinderModal />
      <FloatingFinderButton />
      <ToastBanner />
      <ConfettiOverlay />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <StoreShell />
      </StoreProvider>
    </ErrorBoundary>
  );
}
