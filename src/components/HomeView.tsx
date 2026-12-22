import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Coffee,
  Gift,
  Heart,
  KeyRound,
  Magnet,
  Shirt,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import {
  CUSTOMISE_ITEMS,
  CUSTOMISATION_FEE,
  CUSTOM_HAMPER_PRICE,
  MAKE_HAMPER_PRICE,
} from '../data/constants';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../lib/slug';
import { ProductCard } from './ProductCard';
import { ProductImage } from './ProductImage';

function iconForCategory(label: string) {
  const k = label.toLowerCase();
  if (k.includes('key')) return KeyRound;
  if (k.includes('mug')) return Coffee;
  if (k.includes('tote') || k.includes('bag')) return ShoppingBag;
  if (k.includes('shirt') || k.includes('tee')) return Shirt;
  if (k.includes('magnet')) return Magnet;
  if (k.includes('custom') || k.includes('person')) return Sparkles;
  return Gift;
}

export function HomeView() {
  const {
    products,
    categories,
    giftRecipients,
    giftImages,
    feelings,
    occasions,
    siteImages,
    promoTiles,
    navigate,
    openProductPage,
    openCategoryPage,
    openTagPage,
    openHamperDrawer,
    openCustomiseDrawer,
  } = useStore();

  const iconStripRef = useRef<HTMLDivElement>(null);
  const occasionRef = useRef<HTMLDivElement>(null);
  const bestsellerRef = useRef<HTMLDivElement>(null);
  const [activeBestsellerTab, setActiveBestsellerTab] = useState<string>('All');

  // Build slides for the peeking center hero carousel
  const bannerKeys = ['banner1', 'banner2', 'banner3'].filter((k) => Boolean(siteImages[k]));
  const uploadedBanners = bannerKeys.length > 0 ? bannerKeys : siteImages.banner ? ['banner'] : [];

  const fallbackSlides = useMemo(
    () => [
      {
        id: 'fb-custom',
        eyebrow: 'Personalised Gifts Studio',
        title: 'Turn Your Favourite Photos Into Gifts',
        subtitle: 'Custom mugs, keychains, tote bags & T-shirts crafted with care across India.',
        cta: 'Personalise Now',
        bg: 'from-[#9E0B1C] via-[#E60023] to-[#FF4B5C]',
        action: () => navigate('/customised'),
      },
      {
        id: 'fb-hamper',
        eyebrow: 'Bundle & Save Flat ₹100',
        title: 'Build Your Own Gift Hamper',
        subtitle: `Pick any 3 ready-made gifts at ${formatINR(MAKE_HAMPER_PRICE)} or customise starting at ${formatINR(CUSTOM_HAMPER_PRICE)}.`,
        cta: 'Build a Hamper',
        bg: 'from-[#1F1F24] via-[#401219] to-[#B00C22]',
        action: () => openHamperDrawer('ready'),
      },
      {
        id: 'fb-bestsellers',
        eyebrow: 'Handcrafted in India',
        title: 'Thoughtful Gifts For Every Moment',
        subtitle: 'Birthdays, anniversaries, Rakhi & everyday surprises with free tracked delivery.',
        cta: 'Shop All Gifts',
        bg: 'from-[#7A0A16] via-[#C8102E] to-[#E85D04]',
        action: () => navigate('/products'),
      },
    ],
    [navigate, openHamperDrawer]
  );

  const totalSlides = uploadedBanners.length > 0 ? uploadedBanners.length : fallbackSlides.length;
  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    if (totalSlides < 2) return;
    const id = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % totalSlides);
    }, 4800);
    return () => clearInterval(id);
  }, [totalSlides]);

  const handleBannerClick = (key: string) => {
    const linkedProductId = siteImages[`${key}_link`];
    if (linkedProductId) {
      const target = products.find((p) => p.id === linkedProductId);
      if (target) {
        openProductPage(target);
        return;
      }
    }
    navigate('/products');
  };

  const scrollRow = (ref: React.RefObject<HTMLDivElement | null>, dir: -1 | 1) => {
    if (!ref.current) return;
    ref.current.scrollBy({ left: dir * 420, behavior: 'smooth' });
  };

  // Shop By Bestsellers tabs & filtered products
  const bestsellerPool = useMemo(() => {
    const best = products.filter((p) => p.best);
    return best.length > 0 ? best : products;
  }, [products]);

  const bestsellerTabs = useMemo(() => {
    const uniqueCats = categories.filter((c) => products.some((p) => p.type === c.type));
    return [
      { key: 'All', label: 'All Gifts', icon: products[0]?.image_url || null },
      {
        key: 'Personalised',
        label: 'Personalised',
        icon: products.find((p) => p.customisable)?.image_url || null,
      },
      ...uniqueCats.slice(0, 6).map((c) => ({
        key: c.type,
        label: c.label,
        icon: c.icon_url || products.find((p) => p.type === c.type)?.image_url || null,
      })),
    ];
  }, [categories, products]);

  const filteredBestsellers = useMemo(() => {
    if (activeBestsellerTab === 'All') return bestsellerPool.slice(0, 12);
    if (activeBestsellerTab === 'Personalised') {
      const list = products.filter((p) => p.customisable);
      return list.length > 0 ? list.slice(0, 12) : bestsellerPool.slice(0, 12);
    }
    const list = products.filter((p) => p.type === activeBestsellerTab);
    return list.length > 0 ? list.slice(0, 12) : bestsellerPool.slice(0, 12);
  }, [activeBestsellerTab, bestsellerPool, products]);

  const homePromoTiles = promoTiles.filter(
    (t) => !t.placement || t.placement === 'home' || t.placement === 'both'
  );

  const basePrice = (type: string) => {
    const found = products.find((p) => p.type === type);
    return found ? found.price : 199;
  };

  const prevIdx = (slideIdx - 1 + totalSlides) % totalSlides;
  const nextIdx = (slideIdx + 1) % totalSlides;

  // Quick Icon strip items combining core shortcuts + categories
  const quickStripItems = [
    {
      key: 'personalised',
      label: 'Personalised',
      image: siteImages.customise_mug || products.find((p) => p.customisable)?.image_url,
      onClick: () => navigate('/customised'),
      highlight: true,
    },
    {
      key: 'hampers',
      label: 'Gift Hampers',
      image: null,
      onClick: () => openHamperDrawer('ready'),
      highlight: false,
    },
    ...categories.map((c) => ({
      key: c.type,
      label: c.label,
      image: c.icon_url || siteImages[`cat_icon_${c.type}`] || products.find((p) => p.type === c.type)?.image_url,
      onClick: () => openCategoryPage(c.type),
      highlight: false,
    })),
    ...occasions.slice(0, 4).map((o) => ({
      key: `occ-${o.key}`,
      label: o.title,
      image: o.image_url || siteImages[`occasion_${o.key}`],
      onClick: () => openTagPage(o.key),
      highlight: false,
    })),
  ];

  return (
    <main className="w-full bg-white">
      <h1 className="sr-only">
        Jagashilp — Personalised &amp; Customised Gifting: Handmade Keychains, Mugs, Tote Bags &amp; Hampers
      </h1>

      {/* 1. QUICK CATEGORY ICON STRIP (FNP Screenshot 2) */}
      <section className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 pt-5 pb-3 relative">
        <div className="relative">
          <button
            type="button"
            onClick={() => scrollRow(iconStripRef, -1)}
            aria-label="Scroll categories left"
            className="hidden md:flex absolute left-0 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white border border-[#EAEAEA] shadow-md items-center justify-center text-[#1A1A1A] hover:border-[#E60023] hover:text-[#E60023] transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div
            ref={iconStripRef}
            className="flex flex-nowrap items-start gap-4 sm:gap-6 lg:gap-7 overflow-x-auto no-scrollbar px-1 md:px-10 py-1"
          >
            {quickStripItems.map((item) => {
              const Icon = iconForCategory(item.label);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={item.onClick}
                  className="group flex flex-col items-center gap-2 shrink-0 w-[68px] sm:w-[78px] text-center"
                >
                  <div
                    className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl overflow-hidden flex items-center justify-center transition-all duration-200 border ${
                      item.highlight
                        ? 'border-[#E60023]/40 bg-[#FFF2F2] group-hover:border-[#E60023]'
                        : 'border-[#EFEFEF] bg-[#FAFAFA] group-hover:border-[#E60023]/60 group-hover:shadow-sm'
                    }`}
                  >
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.label}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                    ) : (
                      <Icon
                        className={`w-6 h-6 sm:w-7 sm:h-7 ${
                          item.highlight ? 'text-[#E60023]' : 'text-[#444444] group-hover:text-[#E60023]'
                        }`}
                        strokeWidth={1.6}
                      />
                    )}
                  </div>
                  <span className="text-[11.5px] sm:text-xs font-semibold text-[#1A1A1A] group-hover:text-[#E60023] leading-tight line-clamp-2 transition-colors">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => scrollRow(iconStripRef, 1)}
            aria-label="Scroll categories right"
            className="hidden md:flex absolute right-0 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white border border-[#EAEAEA] shadow-md items-center justify-center text-[#1A1A1A] hover:border-[#E60023] hover:text-[#E60023] transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* 2. PEEKING CENTER HERO BANNER CAROUSEL (FNP Screenshot 3) */}
      <section className="w-full pt-3 pb-6 overflow-hidden">
        <div className="relative flex items-center justify-center gap-3 sm:gap-4 px-3 sm:px-0">
          {/* Left peeking preview (desktop only) */}
          {totalSlides > 1 && (
            <button
              type="button"
              onClick={() => setSlideIdx(prevIdx)}
              aria-label="Previous banner slide"
              className="hidden lg:block w-[9%] h-[290px] xl:h-[320px] rounded-2xl overflow-hidden opacity-75 hover:opacity-95 transition-opacity shrink-0 -ml-2"
            >
              {uploadedBanners.length > 0 ? (
                <img
                  src={siteImages[uploadedBanners[prevIdx]]}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className={`w-full h-full bg-gradient-to-br ${fallbackSlides[prevIdx].bg}`} />
              )}
            </button>
          )}

          {/* Active Center Banner */}
          <div className="relative w-full lg:w-[78%] max-w-[1160px] h-[210px] sm:h-[280px] lg:h-[320px] rounded-2xl overflow-hidden shadow-[0_8px_28px_rgba(0,0,0,0.08)] shrink-0">
            {uploadedBanners.length > 0 ? (
              <button
                type="button"
                onClick={() => handleBannerClick(uploadedBanners[slideIdx])}
                className="w-full h-full block"
                aria-label={`View featured banner ${slideIdx + 1}`}
              >
                <img
                  src={siteImages[uploadedBanners[slideIdx]]}
                  alt={`Jagashilp Featured Banner ${slideIdx + 1}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </button>
            ) : (
              <div
                className={`w-full h-full bg-gradient-to-r ${fallbackSlides[slideIdx].bg} text-white flex items-center px-6 sm:px-12 lg:px-16 relative overflow-hidden`}
              >
                <div className="absolute right-[-40px] bottom-[-40px] w-64 h-64 sm:w-80 sm:h-80 rounded-full bg-white/10 pointer-events-none" />
                <div className="absolute right-12 top-6 w-20 h-20 rounded-full bg-white/10 pointer-events-none" />
                <div className="relative z-10 max-w-xl">
                  <span className="inline-block text-[11px] sm:text-xs font-bold uppercase tracking-wider text-white/90 bg-white/15 px-3 py-1 rounded-full mb-3">
                    {fallbackSlides[slideIdx].eyebrow}
                  </span>
                  <h2 className="text-xl sm:text-3xl lg:text-4xl font-extrabold leading-tight text-balance">
                    {fallbackSlides[slideIdx].title}
                  </h2>
                  <p className="mt-2 text-xs sm:text-sm lg:text-base text-white/90 line-clamp-2 max-w-md">
                    {fallbackSlides[slideIdx].subtitle}
                  </p>
                  <button
                    type="button"
                    onClick={fallbackSlides[slideIdx].action}
                    className="mt-4 sm:mt-5 px-5 py-2.5 rounded-xl bg-white hover:bg-[#FFF2F2] text-[#E60023] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 shadow-sm transition-colors"
                  >
                    <span>{fallbackSlides[slideIdx].cta}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
                <Gift
                  className="hidden sm:block absolute right-10 lg:right-16 top-1/2 -translate-y-1/2 w-32 h-32 lg:w-44 lg:h-44 text-white/18 pointer-events-none"
                  strokeWidth={1.2}
                />
              </div>
            )}

            {/* Left / Right white circular arrows */}
            {totalSlides > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setSlideIdx(prevIdx)}
                  aria-label="Previous slide"
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white hover:bg-[#FFF2F2] text-[#1A1A1A] hover:text-[#E60023] shadow-md flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSlideIdx(nextIdx)}
                  aria-label="Next slide"
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white hover:bg-[#FFF2F2] text-[#1A1A1A] hover:text-[#E60023] shadow-md flex items-center justify-center transition-colors"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>

                {/* Indicator dots */}
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5">
                  {Array.from({ length: totalSlides }).map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSlideIdx(idx)}
                      aria-label={`Go to slide ${idx + 1}`}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === slideIdx ? 'w-6 bg-white' : 'w-1.5 bg-white/55 hover:bg-white/80'
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Right peeking preview (desktop only) */}
          {totalSlides > 1 && (
            <button
              type="button"
              onClick={() => setSlideIdx(nextIdx)}
              aria-label="Next banner slide"
              className="hidden lg:block w-[9%] h-[290px] xl:h-[320px] rounded-2xl overflow-hidden opacity-75 hover:opacity-95 transition-opacity shrink-0 -mr-2"
            >
              {uploadedBanners.length > 0 ? (
                <img
                  src={siteImages[uploadedBanners[nextIdx]]}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className={`w-full h-full bg-gradient-to-br ${fallbackSlides[nextIdx].bg}`} />
              )}
            </button>
          )}
        </div>
      </section>

      {/* 3. GIFTS FOR EVERY OCCASION (FNP Screenshot 2) */}
      <section className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 py-5 sm:py-7">
        <div className="flex items-baseline justify-between mb-4 gap-3">
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#1A1A1A] tracking-tight">
            Gifts For Every Occasion
          </h2>
          <button
            type="button"
            onClick={() => navigate('/categories')}
            className="text-xs sm:text-sm font-bold text-[#E60023] hover:text-[#AD081B] whitespace-nowrap shrink-0 inline-flex items-center gap-0.5"
          >
            <span>See all</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="relative">
          <div
            ref={occasionRef}
            className="flex flex-nowrap gap-3.5 sm:gap-4 overflow-x-auto no-scrollbar pb-1"
          >
            {occasions.map((o, idx) => {
              const tints = [
                'from-[#8A0819] to-[#D62839]',
                'from-[#B5172E] to-[#F26A6A]',
                'from-[#2D142C] to-[#801336]',
                'from-[#9E2A2B] to-[#E09F3E]',
                'from-[#5C0D1B] to-[#C1121F]',
              ];
              const imgUrl = o.image_url || siteImages[`occasion_${o.key}`];
              return (
                <button
                  key={o.key}
                  type="button"
                  onClick={() => openTagPage(o.key)}
                  className="group relative w-[180px] sm:w-[235px] lg:w-[260px] h-[140px] sm:h-[168px] rounded-2xl overflow-hidden shrink-0 text-left shadow-xs hover:shadow-lg transition-all"
                >
                  {imgUrl ? (
                    <img
                      src={imgUrl}
                      alt={o.title}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className={`w-full h-full bg-gradient-to-br ${tints[idx % tints.length]}`} />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/10 to-black/35" />
                  <div className="absolute top-3 left-3.5 right-3 flex items-center justify-between gap-2">
                    <span className="text-sm sm:text-base font-bold text-white drop-shadow inline-flex items-center gap-0.5 truncate">
                      <span>{o.title}</span>
                      <ChevronRight className="w-4 h-4 shrink-0" />
                    </span>
                  </div>
                  {o.badge && (
                    <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-[#E60023] text-white text-[10px] font-extrabold uppercase tracking-wide shadow">
                      {o.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => scrollRow(occasionRef, 1)}
            aria-label="Scroll occasions right"
            className="hidden md:flex absolute -right-2 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white border border-[#EAEAEA] shadow-lg items-center justify-center text-[#1A1A1A] hover:text-[#E60023] transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </section>

      {/* 4. SHOP BY BESTSELLERS — Tabbed Carousel (FNP Screenshot 4) */}
      <section className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 py-6 sm:py-8 border-t border-[#F2F2F2]">
        <div className="mb-4">
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#1A1A1A] tracking-tight">
            Shop By Bestsellers
          </h2>
          <p className="text-xs sm:text-sm text-[#666666] mt-0.5">
            Find our most-loved personalised gifts handcrafted for every special occasion
          </p>
        </div>

        {/* Category Pill Tabs with Circular Avatars + Active Red Underline */}
        <div className="flex items-center gap-5 sm:gap-7 overflow-x-auto no-scrollbar border-b border-[#EFEFEF] mb-5">
          {bestsellerTabs.map((tab) => {
            const active = activeBestsellerTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveBestsellerTab(tab.key)}
                className={`flex items-center gap-2 pb-3 text-xs sm:text-sm whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                  active
                    ? 'border-[#E60023] text-[#E60023] font-bold'
                    : 'border-transparent text-[#555555] hover:text-[#1A1A1A] font-medium'
                }`}
              >
                <div className="w-7 h-7 rounded-full overflow-hidden bg-[#FFF2F2] border border-[#F2D5D8] flex items-center justify-center shrink-0">
                  {tab.icon ? (
                    <img
                      src={tab.icon}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Gift className="w-3.5 h-3.5 text-[#E60023]" />
                  )}
                </div>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Horizontal Product Row */}
        <div className="relative">
          <button
            type="button"
            onClick={() => scrollRow(bestsellerRef, -1)}
            aria-label="Scroll bestsellers left"
            className="hidden md:flex absolute -left-2 top-[38%] -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white border border-[#EAEAEA] shadow-lg items-center justify-center text-[#1A1A1A] hover:text-[#E60023] transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div ref={bestsellerRef} className="flex gap-3.5 sm:gap-4 overflow-x-auto no-scrollbar pb-2">
            {filteredBestsellers.map((p) => (
              <ProductCard key={p.id} product={p} compact />
            ))}
          </div>

          <button
            type="button"
            onClick={() => scrollRow(bestsellerRef, 1)}
            aria-label="Scroll bestsellers right"
            className="hidden md:flex absolute -right-2 top-[38%] -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white border border-[#EAEAEA] shadow-lg items-center justify-center text-[#1A1A1A] hover:text-[#E60023] transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </section>

      {/* 5. BUILD A GIFT HAMPER DUAL SPOTLIGHT */}
      <section className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 py-6 sm:py-8 border-t border-[#F2F2F2]">
        <div className="mb-4">
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#1A1A1A] tracking-tight">
            Build a Gift Hamper
          </h2>
          <p className="text-xs sm:text-sm text-[#666666] mt-0.5">
            Bundle 3 gifts together and save automatically — packed beautifully for gifting
          </p>
        </div>

        <div className="flex flex-nowrap gap-3.5 sm:gap-4 overflow-x-auto no-scrollbar pb-1">
          <div className="w-[300px] sm:w-[390px] md:w-auto md:flex-1 shrink-0 rounded-2xl border border-[#F3D1D5] bg-gradient-to-br from-[#FFF7F7] to-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E60023]">
                <Gift className="w-4 h-4" />
                <span>Ready-Made Hamper</span>
              </div>
              <h3 className="text-lg sm:text-xl font-extrabold text-[#1A1A1A]">
                Make Your Hamper — Flat {formatINR(MAKE_HAMPER_PRICE)}
              </h3>
              <p className="text-xs sm:text-sm text-[#555555] max-w-md">
                Choose any 3 ready-made signature gifts packed together inside a curated Jagashilp hamper box.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openHamperDrawer('ready')}
              className="px-6 py-3 rounded-xl bg-[#E60023] hover:bg-[#AD081B] text-white text-sm font-bold whitespace-nowrap shrink-0 transition-colors"
            >
              Build Now
            </button>
          </div>

          <div className="w-[300px] sm:w-[390px] md:w-auto md:flex-1 shrink-0 rounded-2xl border border-[#EAEAEA] bg-gradient-to-br from-[#FAFAFA] to-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#AD081B]">
                <Sparkles className="w-4 h-4" />
                <span>Photo &amp; Name Personalised</span>
              </div>
              <h3 className="text-lg sm:text-xl font-extrabold text-[#1A1A1A]">
                Customised Hamper — From {formatINR(CUSTOM_HAMPER_PRICE)}
              </h3>
              <p className="text-xs sm:text-sm text-[#555555] max-w-md">
                Pick 3 gifts and personalise them with custom art, photos, and heartfelt messages.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openHamperDrawer('custom')}
              className="px-6 py-3 rounded-xl border-[1.5px] border-[#E60023] text-[#E60023] hover:bg-[#FFF2F2] bg-white text-sm font-bold whitespace-nowrap shrink-0 transition-colors"
            >
              Personalise Hamper
            </button>
          </div>
        </div>
      </section>

      {/* 6. GIFTS FOR EVERYONE & EVERY FEELING */}
      <section className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 py-6 sm:py-8 border-t border-[#F2F2F2] space-y-8">
        {/* Recipients */}
        <div>
          <div className="flex items-baseline justify-between mb-4 gap-3">
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#1A1A1A] tracking-tight">
              Gifts For Everyone
            </h2>
            <button
              type="button"
              onClick={() => navigate('/categories')}
              className="text-xs sm:text-sm font-bold text-[#E60023] hover:text-[#AD081B] whitespace-nowrap"
            >
              View all
            </button>
          </div>
          <div className="flex flex-nowrap gap-3.5 sm:gap-4 overflow-x-auto no-scrollbar pb-1">
            {giftRecipients.map((g) => (
              <button
                key={g.key}
                type="button"
                onClick={() => openTagPage(g.key)}
                className="group w-[112px] sm:w-[140px] lg:w-[155px] shrink-0 text-center"
              >
                <ProductImage
                  src={g.image_url || giftImages[g.key]}
                  alt={`Gifts for ${g.label}`}
                  type="Gift"
                  className="aspect-square w-full rounded-2xl border border-[#F0F0F0] mb-2 group-hover:shadow-md transition-shadow"
                  imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  compact
                />
                <span className="text-xs sm:text-sm font-semibold text-[#1A1A1A] group-hover:text-[#E60023] transition-colors line-clamp-1">
                  {g.label}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Feelings / Moods */}
        {feelings.length > 0 && (
          <div>
            <div className="flex items-baseline justify-between mb-4 gap-3">
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#1A1A1A] tracking-tight">
                Shop By Feeling
              </h2>
            </div>
            <div className="flex flex-nowrap gap-2.5 sm:gap-3 overflow-x-auto no-scrollbar pb-1">
              {feelings.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => openTagPage(f.key)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[#EFEFEF] bg-white hover:border-[#E60023] hover:bg-[#FFF5F5] text-xs sm:text-sm font-semibold text-[#1A1A1A] hover:text-[#E60023] shadow-xs transition-colors whitespace-nowrap shrink-0"
                >
                  <Heart className="w-3.5 h-3.5 text-[#E60023] shrink-0" />
                  <span>{f.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 7. SPECIAL OFFERS / ADMIN PROMO TILES */}
      {homePromoTiles.length > 0 && (
        <section className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 py-6 border-t border-[#F2F2F2]">
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#1A1A1A] tracking-tight mb-4">
            Special Offers
          </h2>
          <div className="flex flex-nowrap gap-3.5 overflow-x-auto no-scrollbar pb-1">
            {homePromoTiles.map((tile, i) => (
              <button
                key={tile.id || i}
                type="button"
                onClick={() => {
                  if (tile.link_type === 'product') {
                    const found = products.find((p) => p.id === tile.link_value);
                    if (found) openProductPage(found);
                  } else {
                    navigate(
                      `/category/${encodeURIComponent(tile.link_value.toLowerCase().replace(/\s+/g, '-'))}`
                    );
                  }
                }}
                className="w-[180px] sm:w-[220px] lg:w-[250px] shrink-0 aspect-[4/3] rounded-2xl overflow-hidden border border-[#F0F0F0] hover:shadow-lg transition-shadow"
              >
                <img
                  src={tile.image_url}
                  alt="Jagashilp Special Offer"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 8. CUSTOMISED FOR YOU */}
      <section className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 py-6 sm:py-8 border-t border-[#F2F2F2]">
        <div className="flex items-baseline justify-between mb-4 gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#1A1A1A] tracking-tight">
              Customised For You
            </h2>
            <p className="text-xs sm:text-sm text-[#666666] mt-0.5">
              Upload a photo, pick an art style, and create a one-of-a-kind keepsake
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/customised')}
            className="text-xs sm:text-sm font-bold text-[#E60023] hover:text-[#AD081B] whitespace-nowrap shrink-0"
          >
            View all
          </button>
        </div>

        <div className="flex flex-nowrap gap-3.5 sm:gap-4 overflow-x-auto no-scrollbar pb-1">
          {CUSTOMISE_ITEMS.map((item) => {
            const key = `customise_${item.type.toLowerCase().replace(/[^a-z]/g, '')}`;
            return (
              <div
                key={item.type}
                className="group w-[210px] sm:w-[250px] lg:w-[280px] xl:flex-1 shrink-0 rounded-2xl border border-[#F0F0F0] overflow-hidden flex flex-col bg-white hover:shadow-[0_10px_28px_rgba(0,0,0,0.08)] transition-all"
              >
                <button
                  type="button"
                  onClick={() => openCustomiseDrawer(item.type)}
                  className="relative aspect-[4/3] w-full overflow-hidden bg-[#FAFAFA]"
                >
                  <ProductImage
                    src={siteImages[key]}
                    alt={`Custom ${item.type}`}
                    type={item.type}
                    className="w-full h-full"
                    imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-[#E60023] text-white text-[10px] font-extrabold uppercase tracking-wide">
                    Personalise
                  </span>
                </button>
                <div className="p-3.5 flex flex-col flex-1">
                  <h3 className="text-sm font-bold text-[#1A1A1A]">Custom {item.type}</h3>
                  <p className="text-xs text-[#666666] mt-0.5 line-clamp-2">{item.desc}</p>
                  <div className="mt-auto pt-3 flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-extrabold text-[#1A1A1A] tabular-nums">
                      From {formatINR(basePrice(item.type) + CUSTOMISATION_FEE)}
                    </span>
                    <button
                      type="button"
                      onClick={() => openCustomiseDrawer(item.type)}
                      className="text-xs font-bold text-[#E60023] hover:text-[#AD081B] whitespace-nowrap"
                    >
                      Customise ›
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 9. MORE GIFTS TO EXPLORE */}
      <section className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 py-6 sm:py-8 border-t border-[#F2F2F2]">
        <div className="flex items-baseline justify-between mb-4 gap-3">
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#1A1A1A] tracking-tight">
            More Gifts to Explore
          </h2>
          <button
            type="button"
            onClick={() => navigate('/products')}
            className="text-xs sm:text-sm font-bold text-[#E60023] hover:text-[#AD081B] whitespace-nowrap shrink-0"
          >
            Browse all ({products.length})
          </button>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
          {products.slice(0, 10).map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>
    </main>
  );
}
