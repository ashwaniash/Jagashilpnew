import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Heart,
  MapPin,
  MoreHorizontal,
  Search,
  ShoppingCart,
  User,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR, getCategoryPath } from '../lib/slug';
import { JagaSlidingLabel } from './JagaSlidingLabel';
import { ProductImage } from './ProductImage';

export function Header() {
  const {
    products,
    categories,
    occasions,
    siteImages,
    cartCount,
    wishlist,
    currentCustomer,
    myAddresses,
    navigate,
    openProductPage,
    openCategoryPage,
    openTagPage,
    openDrawer,
    openGiftFinder,
  } = useStore();

  const [query, setQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const defaultAddr = myAddresses.find((a) => a.is_default) || myAddresses[0];
  const firstName =
    currentCustomer?.user_metadata?.full_name?.split(' ')[0] ||
    currentCustomer?.user_metadata?.name?.split(' ')[0] ||
    currentCustomer?.email?.split('@')[0] ||
    null;

  const suggestions = query.trim()
    ? products
        .filter((p) => {
          const q = query.trim().toLowerCase();
          return (
            p.name.toLowerCase().includes(q) ||
            p.type.toLowerCase().includes(q) ||
            (p.description || '').toLowerCase().includes(q) ||
            (p.tags || []).some((t) => t.toLowerCase().includes(q))
          );
        })
        .slice(0, 8)
    : [];

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setDropdownOpen(false);
    const trimmed = query.trim();
    if (trimmed) {
      navigate(`/products?search=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/products');
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white shadow-[0_1px_0_rgba(0,0,0,0.06)]">
      {/* Main Brand Bar — Red so uploaded white/yellow Jagashilp wordmark pops crisply */}
      <div className="w-full bg-[#E60023] text-white">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 py-2.5 md:py-3 flex items-center justify-between gap-x-3 gap-y-2.5 lg:gap-x-5 flex-wrap md:flex-nowrap">
          {/* Logo */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
            className="order-1 flex items-center shrink-0 h-9 sm:h-10 pr-2 lg:border-r lg:border-white/25 lg:pr-4 transition-opacity hover:opacity-95"
            aria-label="Jagashilp Home"
          >
            {siteImages.logo ? (
              <img
                src={siteImages.logo}
                alt="Jagashilp"
                referrerPolicy="no-referrer"
                className="h-6 sm:h-7 md:h-8 w-auto object-contain block"
              />
            ) : (
              <span className="text-lg sm:text-[22px] font-extrabold tracking-tight text-white whitespace-nowrap leading-none">
                Jagashilp<span className="text-[#FFE066]">.in</span>
              </span>
            )}
          </a>

          {/* Deliver to (desktop) */}
          <button
            type="button"
            onClick={() => openDrawer('account')}
            className="order-2 hidden lg:flex items-center gap-2 px-1 h-10 rounded-lg hover:bg-white/10 text-left shrink-0 transition-colors"
          >
            <span className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4 text-white" />
            </span>
            <div className="leading-tight">
              <div className="text-[11px] text-white/85 whitespace-nowrap flex items-center gap-0.5">
                <span>Deliver to</span>
                <strong className="text-white font-bold">
                  {defaultAddr ? defaultAddr.state || defaultAddr.city : 'India'}
                </strong>
                <ChevronDown className="w-3 h-3" />
              </div>
              <div className="text-[11px] text-white/80 whitespace-nowrap truncate max-w-[155px]">
                {defaultAddr ? `${defaultAddr.city}, ${defaultAddr.pincode}` : 'Free Pan-India Shipping'}
              </div>
            </div>
          </button>

          {/* Search Bar + Finder Button (row 2 full width on mobile) */}
          <div className="order-3 md:order-2 w-full md:flex-1 flex items-center gap-2 min-w-0">
            <div ref={searchContainerRef} className="relative flex-1 min-w-0">
              <form
                onSubmit={handleSearchSubmit}
                className="flex items-center h-10 sm:h-11 w-full rounded-xl overflow-hidden bg-white shadow-xs focus-within:ring-2 focus-within:ring-white/60"
              >
                <button
                  type="submit"
                  aria-label="Search"
                  className="pl-3.5 pr-2 text-[#666666] hover:text-[#E60023] shrink-0 transition-colors"
                >
                  <Search className="w-[18px] h-[18px]" strokeWidth={2.2} />
                </button>
                <input
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setDropdownOpen(true);
                  }}
                  onFocus={() => setDropdownOpen(true)}
                  placeholder="Search gifts, mugs, keychains..."
                  aria-label="Search Jagashilp"
                  className="flex-1 min-w-0 pr-2 text-[13.5px] sm:text-sm text-[#1A1A1A] placeholder:text-[#888888] outline-none bg-white"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setDropdownOpen(false);
                    }}
                    aria-label="Clear search"
                    className="w-9 h-full flex items-center justify-center text-[#888888] hover:text-[#1A1A1A] shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </form>

              {/* Live Suggestions Dropdown */}
              {dropdownOpen && query.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-[calc(100%+6px)] bg-white text-[#1A1A1A] rounded-2xl shadow-2xl border border-[#EAEAEA] max-h-[380px] overflow-y-auto z-50">
                  {suggestions.length > 0 ? (
                    <>
                      {suggestions.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setDropdownOpen(false);
                            setQuery('');
                            openProductPage(p);
                          }}
                          className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left border-b border-[#F3F3F3] last:border-b-0 hover:bg-[#FFF5F5] transition-colors"
                        >
                          <ProductImage
                            src={p.image_url}
                            alt={p.name}
                            type={p.type}
                            compact
                            className="w-11 h-11 rounded-lg shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-semibold text-[#1A1A1A] truncate">{p.name}</div>
                            <div className="text-xs text-[#666666] tabular-nums">
                              {p.type} ·{' '}
                              <span className="font-bold text-[#1A1A1A]">{formatINR(p.price)}</span>
                              {p.customisable && (
                                <span className="ml-1.5 text-[#E60023] font-semibold">· Personalise</span>
                              )}
                            </div>
                          </div>
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={handleSearchSubmit}
                        className="w-full py-3 text-center text-xs font-bold text-[#E60023] hover:bg-[#FFF5F5] transition-colors"
                      >
                        View all results for &ldquo;{query.trim()}&rdquo;
                      </button>
                    </>
                  ) : (
                    <div className="px-4 py-6 text-center text-sm text-[#666666]">
                      No gifts found for &ldquo;{query.trim()}&rdquo;
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* AI Gift Finder Button (desktop/tablet header; floating button on mobile) */}
            <button
              type="button"
              onClick={openGiftFinder}
              className="hidden sm:inline-flex group items-center gap-1.5 h-10 sm:h-11 pl-2 pr-3 rounded-xl bg-white hover:bg-[#FFF2F2] text-[#1A1A1A] text-sm font-bold shrink-0 shadow-xs transition-colors whitespace-nowrap"
            >
              <img
                src="/assets/aistudio/Gemini_Generated_Image_5ea71759b9f623ac_9519ffea.png"
                alt="Jaga"
                referrerPolicy="no-referrer"
                className="w-7 h-7 object-contain shrink-0 animate-ai-finder-logo group-hover:scale-110 transition-transform"
              />
              <JagaSlidingLabel />
              <span className="sr-only">Hi, I’m Jaga — here to help you find your gift</span>
            </button>
          </div>

          {/* Right Actions — FNP icon-above-label on desktop, crisp uniform icons on mobile */}
          <div className="order-2 md:order-3 flex items-center gap-0.5 sm:gap-2 shrink-0">
            {/* Wishlist */}
            <button
              type="button"
              onClick={() => openDrawer('wishlist')}
              aria-label="Open Wishlist"
              className="relative flex flex-col items-center justify-center w-10 h-10 md:w-auto md:h-auto md:px-2 md:py-1 rounded-lg hover:bg-white/12 transition-colors"
            >
              <div className="relative flex items-center justify-center">
                <Heart className="w-5 h-5 shrink-0" strokeWidth={1.9} />
                {wishlist.length > 0 && (
                  <span className="absolute -top-2 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#FFE066] text-[#1A1A1A] text-[10px] font-extrabold leading-none flex items-center justify-center tabular-nums ring-2 ring-[#E60023]">
                    {wishlist.length}
                  </span>
                )}
              </div>
              <span className="hidden md:block text-[10.5px] font-medium mt-0.5 text-white/95 whitespace-nowrap">
                Wishlist
              </span>
            </button>

            {/* Cart */}
            <button
              type="button"
              onClick={() => openDrawer('cart')}
              aria-label="Open Shopping Cart"
              className="relative flex flex-col items-center justify-center w-10 h-10 md:w-auto md:h-auto md:px-2 md:py-1 rounded-lg hover:bg-white/12 transition-colors"
            >
              <div className="relative flex items-center justify-center">
                <ShoppingCart className="w-5 h-5 shrink-0" strokeWidth={1.9} />
                <span className="absolute -top-2 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full bg-white text-[#E60023] text-[10px] font-extrabold leading-none flex items-center justify-center tabular-nums ring-2 ring-[#E60023]">
                  {cartCount}
                </span>
              </div>
              <span className="hidden md:block text-[10.5px] font-medium mt-0.5 text-white/95 whitespace-nowrap">
                Cart
              </span>
            </button>

            {/* Account */}
            <button
              type="button"
              onClick={() => openDrawer('account')}
              aria-label="Account and Orders"
              className="flex flex-col items-center justify-center w-10 h-10 md:w-auto md:h-auto md:px-2 md:py-1 rounded-lg hover:bg-white/12 transition-colors"
            >
              <User className="w-5 h-5 shrink-0" strokeWidth={1.9} />
              <span className="hidden md:block text-[10.5px] font-medium mt-0.5 text-white/95 whitespace-nowrap max-w-[78px] truncate">
                {firstName ? `Hi, ${firstName}` : 'Hello Guest'}
              </span>
            </button>

            {/* More / Help (desktop) */}
            <button
              type="button"
              onClick={() => openDrawer('helpCenter')}
              aria-label="Help and Support"
              className="hidden lg:flex flex-col items-center justify-center px-2 py-1 rounded-lg hover:bg-white/12 transition-colors"
            >
              <MoreHorizontal className="w-5 h-5 shrink-0" strokeWidth={1.9} />
              <span className="text-[10.5px] font-medium mt-0.5 text-white/95 whitespace-nowrap">
                More
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Pure White Category Strip — matching FNP reference */}
      <nav
        aria-label="Primary categories"
        className="w-full bg-white text-[#1A1A1A] border-b border-[#EFEFEF]"
      >
        <div className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar h-10 sm:h-11 text-[12.5px] sm:text-[13px] font-medium">
          <button
            type="button"
            onClick={() => navigate('/categories')}
            className="inline-flex items-center gap-1 px-2.5 h-full whitespace-nowrap shrink-0 hover:text-[#E60023] border-b-2 border-transparent hover:border-[#E60023] transition-colors font-semibold"
          >
            <span>All Gifts</span>
            <ChevronDown className="w-3.5 h-3.5 opacity-60" />
          </button>

          <a
            href="/customised"
            onClick={(e) => {
              e.preventDefault();
              navigate('/customised');
            }}
            className="inline-flex items-center gap-1 px-2.5 h-full whitespace-nowrap shrink-0 text-[#E60023] font-semibold border-b-2 border-transparent hover:border-[#E60023] transition-colors"
          >
            <span>Personalised</span>
          </a>

          <button
            type="button"
            onClick={() => openDrawer('hamper')}
            className="inline-flex items-center gap-1 px-2.5 h-full whitespace-nowrap shrink-0 hover:text-[#E60023] border-b-2 border-transparent hover:border-[#E60023] transition-colors"
          >
            <span>Hampers</span>
          </button>

          {categories.map((cat) => (
            <a
              key={cat.type}
              href={getCategoryPath(cat.type)}
              onClick={(e) => {
                e.preventDefault();
                openCategoryPage(cat.type);
              }}
              className="inline-flex items-center gap-1 px-2.5 h-full whitespace-nowrap shrink-0 hover:text-[#E60023] border-b-2 border-transparent hover:border-[#E60023] transition-colors"
            >
              <span>{cat.label}</span>
            </a>
          ))}

          {occasions.slice(0, 3).map((o) => (
            <button
              key={o.key}
              type="button"
              onClick={() => openTagPage(o.key)}
              className="hidden xl:inline-flex items-center gap-1 px-2.5 h-full whitespace-nowrap shrink-0 hover:text-[#E60023] border-b-2 border-transparent hover:border-[#E60023] transition-colors"
            >
              <span>{o.title}</span>
            </button>
          ))}

          <button
            type="button"
            onClick={() => openDrawer('helpCenter')}
            className="ml-auto px-2.5 h-full inline-flex items-center whitespace-nowrap shrink-0 text-[#666666] hover:text-[#E60023] transition-colors"
          >
            Help
          </button>
        </div>
      </nav>
    </header>
  );
}
