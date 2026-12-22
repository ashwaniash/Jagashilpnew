import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Minus, Plus, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../lib/slug';
import { ProductCard } from './ProductCard';

interface CatalogViewProps {
  mode: 'products' | 'customised' | 'category' | 'tag';
  categoryType?: string;
  tagKey?: string;
  searchQuery?: string;
}

type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'discount';

export function CatalogView({ mode, categoryType, tagKey, searchQuery }: CatalogViewProps) {
  const { products, categories, occasions, navigate, openCategoryPage, openTagPage, tagLabelFor } =
    useStore();

  const priceBounds = useMemo(() => {
    if (products.length === 0) return { min: 0, max: 2000 };
    const prices = products.map((p) => p.price);
    const min = Math.floor(Math.min(...prices) / 50) * 50;
    const max = Math.ceil(Math.max(...prices) / 50) * 50;
    return { min, max: Math.max(max, min + 100) };
  }, [products]);

  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [onlyCustomisable, setOnlyCustomisable] = useState(mode === 'customised');
  const [onlyBestsellers, setOnlyBestsellers] = useState(false);
  const [minPrice, setMinPrice] = useState(priceBounds.min);
  const [maxPrice, setMaxPrice] = useState(priceBounds.max);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Accordion open states matching FNP left sidebar
  const [openGroups, setOpenGroups] = useState({
    price: true,
    category: true,
    features: true,
    occasion: false,
  });

  useEffect(() => {
    setMinPrice(priceBounds.min);
    setMaxPrice(priceBounds.max);
  }, [priceBounds.min, priceBounds.max]);

  useEffect(() => {
    setOnlyCustomisable(mode === 'customised');
  }, [mode]);

  const toggleGroup = (key: keyof typeof openGroups) =>
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));

  // Simple price distribution histogram derived from real catalog prices
  const histogramBars = useMemo(() => {
    const bins = 6;
    const counts = Array.from({ length: bins }, () => 0);
    const span = Math.max(1, priceBounds.max - priceBounds.min);
    products.forEach((p) => {
      const idx = Math.min(bins - 1, Math.floor(((p.price - priceBounds.min) / span) * bins));
      counts[idx] += 1;
    });
    const peak = Math.max(1, ...counts);
    return counts.map((c) => Math.max(18, Math.round((c / peak) * 100)));
  }, [priceBounds.max, priceBounds.min, products]);

  const activeCategoryLabel = useMemo(() => {
    if (mode === 'customised') return 'Personalised Gifts';
    if (mode === 'tag' && tagKey) return tagLabelFor(tagKey);
    if (mode === 'category' && categoryType) {
      const found = categories.find((c) => c.type === categoryType);
      return found ? found.label : categoryType;
    }
    if (searchQuery) return `Search: "${searchQuery}"`;
    return 'All Gifts';
  }, [categories, categoryType, mode, searchQuery, tagKey, tagLabelFor]);

  const filtered = useMemo(() => {
    let list = [...products];
    if (mode === 'category' && categoryType) {
      list = list.filter((p) => p.type === categoryType);
    }
    if (mode === 'customised' || onlyCustomisable) {
      list = list.filter((p) => p.customisable);
    }
    if (mode === 'tag' && tagKey) {
      list = list.filter((p) => (p.tags || []).includes(tagKey));
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.type.toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          (p.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    }
    if (onlyBestsellers) {
      list = list.filter((p) => p.best);
    }
    list = list.filter((p) => p.price >= minPrice && p.price <= maxPrice);

    switch (sortBy) {
      case 'price-asc':
        list.sort((a, b) => a.price - b.price);
        break;
      case 'price-desc':
        list.sort((a, b) => b.price - a.price);
        break;
      case 'discount':
        list.sort((a, b) => {
          const da = a.mrp > a.price ? (a.mrp - a.price) / a.mrp : 0;
          const db = b.mrp > b.price ? (b.mrp - b.price) / b.mrp : 0;
          return db - da;
        });
        break;
      default:
        break;
    }
    return list;
  }, [
    categoryType,
    maxPrice,
    minPrice,
    mode,
    onlyBestsellers,
    onlyCustomisable,
    products,
    searchQuery,
    sortBy,
    tagKey,
  ]);

  const hasActiveFilters =
    onlyBestsellers ||
    (mode !== 'customised' && onlyCustomisable) ||
    minPrice > priceBounds.min ||
    maxPrice < priceBounds.max ||
    Boolean(searchQuery) ||
    mode === 'tag';

  const clearAllFilters = () => {
    setOnlyBestsellers(false);
    setOnlyCustomisable(false);
    setMinPrice(priceBounds.min);
    setMaxPrice(priceBounds.max);
    setMobileFilterOpen(false);
    navigate('/products');
  };

  const filterSidebarContent = (
    <div className="divide-y divide-[#EFEFEF] text-sm">
      {/* Header */}
      <div className="pb-3 flex items-center justify-between">
        <h2 className="text-lg font-extrabold text-[#1A1A1A]">Filter</h2>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="text-xs font-bold text-[#E60023] hover:underline"
          >
            Reset
          </button>
        )}
      </div>

      {/* Price Filter with Histogram & Range (FNP Screenshot 5) */}
      <div className="py-4">
        <button
          type="button"
          onClick={() => toggleGroup('price')}
          className="w-full flex items-center justify-between text-sm font-bold text-[#1A1A1A]"
        >
          <span>Price</span>
          {openGroups.price ? <Minus className="w-4 h-4 text-[#666666]" /> : <Plus className="w-4 h-4 text-[#666666]" />}
        </button>

        {openGroups.price && (
          <div className="mt-4 space-y-3">
            {/* Dynamic Bar Histogram */}
            <div className="h-11 flex items-end gap-1 px-0.5">
              {histogramBars.map((heightPct, i) => (
                <div
                  key={i}
                  className="flex-1 rounded-t-xs bg-[#E5E7EB]"
                  style={{ height: `${heightPct}%` }}
                />
              ))}
            </div>

            <div className="flex justify-between text-[11px] font-medium text-[#666666] tabular-nums">
              <span>{formatINR(priceBounds.min)}</span>
              <span>{formatINR(priceBounds.max)}+</span>
            </div>

            {/* Max Price Range Slider */}
            <input
              type="range"
              min={priceBounds.min}
              max={priceBounds.max}
              step={10}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Math.max(minPrice, Number(e.target.value)))}
              aria-label="Maximum price"
              className="w-full accent-[#E60023] cursor-pointer"
            />

            {/* Min / Max Boxes */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <label className="block">
                <span className="block text-[11px] font-medium text-[#666666] mb-1">Minimum</span>
                <div className="flex items-center border border-[#DCDCDC] rounded-lg px-2 py-1.5 bg-white focus-within:border-[#E60023]">
                  <span className="text-xs text-[#888888] mr-1">₹</span>
                  <input
                    type="number"
                    min={priceBounds.min}
                    max={maxPrice}
                    value={minPrice}
                    onChange={(e) =>
                      setMinPrice(Math.max(priceBounds.min, Math.min(maxPrice, Number(e.target.value) || 0)))
                    }
                    className="w-full text-xs font-semibold text-[#1A1A1A] outline-none tabular-nums"
                  />
                </div>
              </label>

              <label className="block">
                <span className="block text-[11px] font-medium text-[#666666] mb-1">Maximum</span>
                <div className="flex items-center border border-[#DCDCDC] rounded-lg px-2 py-1.5 bg-white focus-within:border-[#E60023]">
                  <span className="text-xs text-[#888888] mr-1">₹</span>
                  <input
                    type="number"
                    min={minPrice}
                    max={priceBounds.max}
                    value={maxPrice}
                    onChange={(e) =>
                      setMaxPrice(Math.max(minPrice, Math.min(priceBounds.max, Number(e.target.value) || priceBounds.max)))
                    }
                    className="w-full text-xs font-semibold text-[#1A1A1A] outline-none tabular-nums"
                  />
                </div>
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Category Filter */}
      <div className="py-4">
        <button
          type="button"
          onClick={() => toggleGroup('category')}
          className="w-full flex items-center justify-between text-sm font-bold text-[#1A1A1A]"
        >
          <span>Category</span>
          {openGroups.category ? <Minus className="w-4 h-4 text-[#666666]" /> : <Plus className="w-4 h-4 text-[#666666]" />}
        </button>

        {openGroups.category && (
          <ul className="mt-3 space-y-2">
            <li>
              <button
                type="button"
                onClick={() => {
                  setMobileFilterOpen(false);
                  navigate('/products');
                }}
                className={`text-left w-full text-xs transition-colors ${
                  mode === 'products' && !searchQuery
                    ? 'font-bold text-[#E60023]'
                    : 'text-[#444444] hover:text-[#E60023]'
                }`}
              >
                All Categories
              </button>
            </li>
            {categories.map((c) => (
              <li key={c.type}>
                <button
                  type="button"
                  onClick={() => {
                    setMobileFilterOpen(false);
                    openCategoryPage(c.type);
                  }}
                  className={`text-left w-full text-xs transition-colors ${
                    mode === 'category' && categoryType === c.type
                      ? 'font-bold text-[#E60023]'
                      : 'text-[#444444] hover:text-[#E60023]'
                  }`}
                >
                  {c.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Personalisation & Collection */}
      <div className="py-4">
        <button
          type="button"
          onClick={() => toggleGroup('features')}
          className="w-full flex items-center justify-between text-sm font-bold text-[#1A1A1A]"
        >
          <span>Gift Type</span>
          {openGroups.features ? <Minus className="w-4 h-4 text-[#666666]" /> : <Plus className="w-4 h-4 text-[#666666]" />}
        </button>

        {openGroups.features && (
          <div className="mt-3 space-y-2.5">
            <label className="flex items-center gap-2.5 text-xs text-[#333333] cursor-pointer">
              <input
                type="checkbox"
                checked={mode === 'customised' || onlyCustomisable}
                disabled={mode === 'customised'}
                onChange={(e) => setOnlyCustomisable(e.target.checked)}
                className="w-4 h-4 rounded accent-[#E60023]"
              />
              <span>Personalised Gifts Only</span>
            </label>
            <label className="flex items-center gap-2.5 text-xs text-[#333333] cursor-pointer">
              <input
                type="checkbox"
                checked={onlyBestsellers}
                onChange={(e) => setOnlyBestsellers(e.target.checked)}
                className="w-4 h-4 rounded accent-[#E60023]"
              />
              <span>Bestsellers Only</span>
            </label>
          </div>
        )}
      </div>

      {/* Occasion Tags */}
      <div className="py-4">
        <button
          type="button"
          onClick={() => toggleGroup('occasion')}
          className="w-full flex items-center justify-between text-sm font-bold text-[#1A1A1A]"
        >
          <span>Occasion</span>
          {openGroups.occasion ? <Minus className="w-4 h-4 text-[#666666]" /> : <Plus className="w-4 h-4 text-[#666666]" />}
        </button>

        {openGroups.occasion && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {occasions.map((o) => (
              <button
                key={o.key}
                type="button"
                onClick={() => {
                  setMobileFilterOpen(false);
                  openTagPage(o.key);
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${
                  mode === 'tag' && tagKey === o.key
                    ? 'bg-[#E60023] border-[#E60023] text-white'
                    : 'border-[#E5E5E5] text-[#555555] hover:border-[#E60023] hover:text-[#E60023]'
                }`}
              >
                {o.title}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <main className="w-full bg-white max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 py-5">
      {/* Breadcrumb & sort header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pb-4 mb-5 border-b border-[#EFEFEF]">
        <div className="flex items-center gap-1.5 text-xs text-[#666666] flex-wrap">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="hover:text-[#E60023] transition-colors"
          >
            Home
          </button>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="font-semibold text-[#1A1A1A]">{activeCategoryLabel}</span>
          <span className="ml-1 text-[#888888] tabular-nums">
            ({filtered.length} gift{filtered.length === 1 ? '' : 's'})
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileFilterOpen(true)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCDCDC] bg-white text-xs font-bold text-[#1A1A1A]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#E60023]" />
            <span>Filter</span>
          </button>
          <label className="flex items-center gap-2 text-xs text-[#666666]">
            <span className="hidden sm:inline font-medium">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="border border-[#DCDCDC] rounded-xl bg-white px-3 py-2 text-xs font-semibold text-[#1A1A1A] outline-none cursor-pointer focus:border-[#E60023]"
            >
              <option value="featured">Recommended</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="discount">Biggest Savings</option>
            </select>
          </label>
        </div>
      </div>

      {/* Main Layout: Left Filter Sidebar + Right 4-Col Grid */}
      <div className="flex gap-6 items-start">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-[248px] shrink-0 rounded-2xl border border-[#EFEFEF] p-5 bg-white sticky top-[120px]">
          {filterSidebarContent}
        </aside>

        {/* Mobile Filter Drawer */}
        {mobileFilterOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="fixed inset-0 bg-black/50" onClick={() => setMobileFilterOpen(false)} />
            <div className="relative w-[300px] max-w-[85vw] bg-white h-full p-5 overflow-y-auto shadow-2xl">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wide text-[#E60023]">Refine Gifts</span>
                <button
                  type="button"
                  onClick={() => setMobileFilterOpen(false)}
                  aria-label="Close filters"
                  className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#F5F5F5]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {filterSidebarContent}
            </div>
          </div>
        )}

        {/* Right Product Grid */}
        <div className="flex-1 min-w-0">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#1A1A1A] mb-4 tracking-tight">
            {activeCategoryLabel}
          </h1>

          {filtered.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
              {filtered.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          ) : (
            <div className="py-16 px-4 text-center rounded-2xl border border-[#EFEFEF] bg-[#FAFAFA]">
              <p className="text-sm text-[#666666] mb-4">
                No gifts matched your current filters or price range.
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="px-6 py-2.5 rounded-xl bg-[#E60023] hover:bg-[#AD081B] text-white text-sm font-bold transition-colors"
              >
                Show All Gifts
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
