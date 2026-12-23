import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR, getDiscountPct } from '../lib/slug';
import type { Product } from '../types/store';
import { ProductImage } from './ProductImage';

interface FinderRecommendation {
  productId: string;
  reason: string;
  product: Product;
}

const BUDGET_OPTIONS: { label: string; value: number | null }[] = [
  { label: 'Any budget', value: null },
  { label: 'Under ₹200', value: 200 },
  { label: 'Under ₹400', value: 400 },
  { label: 'Under ₹700', value: 700 },
];

const QUICK_PROMPTS = [
  'Birthday gift for sister under ₹350',
  'Romantic anniversary gift with photo',
  'Affordable gift for best friend',
  'Rakhi return gift ideas',
];

export function GiftFinderModal() {
  const {
    products,
    giftRecipients,
    occasions,
    feelings,
    giftFinderOpen,
    closeGiftFinder,
    openProductPage,
    navigate,
  } = useStore();

  const [query, setQuery] = useState('');
  const [recipient, setRecipient] = useState('');
  const [occasion, setOccasion] = useState('');
  const [feeling, setFeeling] = useState('');
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [onlyCustom, setOnlyCustom] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [recommendations, setRecommendations] = useState<FinderRecommendation[]>([]);
  const [fallbackApplied, setFallbackApplied] = useState(false);

  useEffect(() => {
    if (!giftFinderOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeGiftFinder();
    };
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
    };
  }, [giftFinderOpen, closeGiftFinder]);

  const resetAll = () => {
    setQuery('');
    setRecipient('');
    setOccasion('');
    setFeeling('');
    setMaxPrice(null);
    setOnlyCustom(false);
    setError(null);
    setSummary(null);
    setRecommendations([]);
    setFallbackApplied(false);
  };

  const runFinder = async (overrideQuery?: string) => {
    const finalQuery = (overrideQuery ?? query).trim();
    if (!finalQuery && !recipient && !occasion && !feeling && !onlyCustom && !maxPrice) {
      setError('Tell us who you are shopping for or pick a quick option below.');
      return;
    }

    setLoading(true);
    setError(null);
    setSummary(null);
    setRecommendations([]);
    setFallbackApplied(false);

    try {
      const res = await fetch('/api/gift-finder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: finalQuery,
          recipient,
          occasion,
          feeling,
          maxPrice,
          onlyCustom,
        }),
      });
      const data = (await res.json()) as {
        summary?: string;
        recommendations?: Array<{ productId: string; reason: string }>;
        fallbackApplied?: boolean;
        error?: string;
      };

      if (!res.ok) {
        throw new Error(data.error || 'Could not fetch suggestions right now.');
      }

      const map = new Map(products.map((p) => [String(p.id), p]));
      const hydrated = (data.recommendations || [])
        .map((item) => {
          const product = map.get(String(item.productId));
          if (!product) return null;
          return {
            productId: product.id,
            reason: item.reason,
            product,
          };
        })
        .filter((x): x is FinderRecommendation => x !== null);

      setSummary(data.summary || 'Here are our top gift picks from Jagashilp.');
      setRecommendations(hydrated);
      setFallbackApplied(Boolean(data.fallbackApplied));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (!giftFinderOpen) return null;

  const hasResults = Boolean(summary) || recommendations.length > 0;

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Jaga"
    >
      <div className="fixed inset-0 bg-black/50 backdrop-blur-[1px]" onClick={closeGiftFinder} />

      <div className="relative z-10 w-full sm:max-w-[540px] max-h-[90vh] bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col animate-modal-pop">
        {/* Header */}
        <div className="px-5 py-4 bg-[#E60023] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white p-1 flex items-center justify-center shrink-0 shadow-xs overflow-hidden">
              <img
                src="/assets/aistudio/Gemini_Generated_Image_5ea71759b9f623ac_9519ffea.png"
                alt="Jaga"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain animate-ai-finder-logo"
              />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold leading-tight truncate">Jaga</h2>
              <p className="text-[11px] text-white/85 truncate">
                Ask in English or Hinglish for instant Jagashilp picks
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeGiftFinder}
            aria-label="Close Jaga"
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0 transition-colors"
          >
            <X className="w-4 h-4 text-white" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          {/* Natural language input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runFinder();
            }}
            className="space-y-2"
          >
            <label htmlFor="gift-finder-query" className="block text-xs font-bold text-[#1A1A1A]">
              What kind of gift are you looking for?
            </label>
            <div className="flex items-center gap-2 border-[1.5px] border-[#E0E0E0] focus-within:border-[#E60023] rounded-2xl px-3.5 py-2 bg-[#FAFAFA] focus-within:bg-white transition-colors">
              <input
                id="gift-finder-query"
                type="text"
                value={query}
                maxLength={400}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. Birthday gift for sister under ₹350..."
                className="flex-1 min-w-0 text-sm text-[#1A1A1A] placeholder:text-[#888888] bg-transparent outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                aria-label="Ask Jaga for gift suggestions"
                className="w-9 h-9 rounded-xl bg-[#E60023] hover:bg-[#AD081B] disabled:opacity-60 text-white flex items-center justify-center shrink-0 transition-colors"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </button>
            </div>

            {/* Quick sample prompts */}
            {!hasResults && !loading && (
              <div className="flex gap-2 overflow-x-auto no-scrollbar pt-1">
                {QUICK_PROMPTS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => {
                      setQuery(sample);
                      void runFinder(sample);
                    }}
                    className="px-3 py-1.5 rounded-full bg-[#FFF2F2] hover:bg-[#FFE3E3] text-[#AD081B] text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            )}
          </form>

          {/* Loading State */}
          {loading && (
            <div className="rounded-2xl border border-[#F3D1D5] bg-[#FFF8F8] py-10 px-4 text-center space-y-2.5">
              <Loader2 className="w-7 h-7 text-[#E60023] animate-spin mx-auto" />
              <p className="text-sm font-bold text-[#1A1A1A]">Finding the best gifts for you...</p>
              <p className="text-xs text-[#666666]">
                Matching your preferences with our Jagashilp store catalog
              </p>
            </div>
          )}

          {/* Error State */}
          {error && !loading && (
            <div className="rounded-2xl border border-[#F3C6CB] bg-[#FFF5F5] p-3.5 text-xs text-[#AD081B] font-semibold">
              {error}
            </div>
          )}

          {/* AI Recommendations View */}
          {hasResults && !loading && (
            <div className="space-y-3.5">
              <div className="rounded-2xl bg-[#FFF7F7] border border-[#F5D6DA] p-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#E60023] uppercase tracking-wide">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Jaga&rsquo;s Picks For You</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSummary(null);
                      setRecommendations([]);
                      setError(null);
                    }}
                    className="text-[11px] font-bold text-[#666666] hover:text-[#E60023]"
                  >
                    Edit filters
                  </button>
                </div>
                <p className="text-xs sm:text-sm text-[#1A1A1A] leading-relaxed">{summary}</p>
                {fallbackApplied && (
                  <p className="text-[11px] text-[#666666]">
                    No exact filter match found, so we picked the closest alternatives from our store.
                  </p>
                )}
              </div>

              {recommendations.length > 0 ? (
                <div className="space-y-2.5">
                  {recommendations.map(({ product, reason }) => {
                    const off = getDiscountPct(product.price, product.mrp);
                    return (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => {
                          closeGiftFinder();
                          openProductPage(product);
                        }}
                        className="w-full flex items-center gap-3 p-2.5 rounded-2xl border border-[#EFEFEF] hover:border-[#E60023] hover:shadow-sm bg-white text-left transition-all group"
                      >
                        <ProductImage
                          src={product.image_url}
                          alt={product.name}
                          type={product.type}
                          compact
                          className="w-20 h-20 rounded-xl shrink-0 bg-[#FAFAFA] border border-[#F2F2F2]"
                        />
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="text-sm font-bold text-[#1A1A1A] group-hover:text-[#E60023] line-clamp-1 transition-colors">
                            {product.name}
                          </div>
                          <p className="text-xs text-[#666666] leading-snug line-clamp-2">{reason}</p>
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <div className="flex items-baseline gap-1.5 tabular-nums">
                              <span className="text-sm font-extrabold text-[#1A1A1A]">
                                {formatINR(product.price)}
                              </span>
                              {off > 0 && (
                                <>
                                  <span className="text-[11px] text-[#999999] line-through">
                                    {formatINR(product.mrp)}
                                  </span>
                                  <span className="text-[11px] font-bold text-[#16A34A]">
                                    {off}% OFF
                                  </span>
                                </>
                              )}
                            </div>
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#E60023] shrink-0">
                              <span>View</span>
                              <ArrowRight className="w-3 h-3" />
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-2xl border border-[#EFEFEF] p-5 text-center space-y-2">
                  <p className="text-xs text-[#666666]">
                    No matching items were found for those filters. Try loosening the budget or browsing all gifts.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      closeGiftFinder();
                      navigate('/products');
                    }}
                    className="px-4 py-2 rounded-xl bg-[#E60023] text-white text-xs font-bold"
                  >
                    Browse All Gifts
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Optional Quick Filters */}
          {!hasResults && !loading && (
            <div className="space-y-4 pt-1">
              <div>
                <div className="text-xs font-bold text-[#1A1A1A] mb-2">Who is it for?</div>
                <div className="flex flex-wrap gap-2">
                  {giftRecipients.slice(0, 8).map((g) => (
                    <button
                      key={g.key}
                      type="button"
                      onClick={() => setRecipient(recipient === g.label ? '' : g.label)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                        recipient === g.label
                          ? 'bg-[#E60023] border-[#E60023] text-white'
                          : 'bg-white border-[#E0E0E0] text-[#1A1A1A] hover:border-[#E60023]'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-[#1A1A1A] mb-2">Occasion</div>
                <div className="flex flex-wrap gap-2">
                  {occasions.slice(0, 8).map((o) => (
                    <button
                      key={o.key}
                      type="button"
                      onClick={() => setOccasion(occasion === o.title ? '' : o.title)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                        occasion === o.title
                          ? 'bg-[#E60023] border-[#E60023] text-white'
                          : 'bg-white border-[#E0E0E0] text-[#1A1A1A] hover:border-[#E60023]'
                      }`}
                    >
                      {o.title}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-[#1A1A1A] mb-2">Mood / Feeling</div>
                <div className="flex flex-wrap gap-2">
                  {feelings.slice(0, 6).map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setFeeling(feeling === f.label ? '' : f.label)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                        feeling === f.label
                          ? 'bg-[#E60023] border-[#E60023] text-white'
                          : 'bg-[#FAFAFA] border-[#E8E8E8] text-[#1A1A1A] hover:border-[#E60023]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-[#1A1A1A] mb-2">Budget</div>
                <div className="flex flex-wrap gap-2">
                  {BUDGET_OPTIONS.map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => setMaxPrice(opt.value)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                        maxPrice === opt.value
                          ? 'bg-[#E60023] border-[#E60023] text-white'
                          : 'bg-white border-[#E0E0E0] text-[#1A1A1A] hover:border-[#E60023]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2.5 p-3 rounded-xl border border-[#F3D1D5] bg-[#FFF8F8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyCustom}
                  onChange={(e) => setOnlyCustom(e.target.checked)}
                  className="accent-[#E60023] w-4 h-4"
                />
                <span className="text-xs font-semibold text-[#1A1A1A]">
                  Prefer Personalised / Photo Gifts
                </span>
              </label>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-5 py-3.5 border-t border-[#EFEFEF] bg-white flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={resetAll}
            className="px-4 py-2.5 rounded-xl border border-[#DCDCDC] text-xs font-bold text-[#666666] hover:bg-[#F5F5F5] inline-flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void runFinder()}
            className="flex-1 py-2.5 rounded-xl bg-[#E60023] hover:bg-[#AD081B] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Finding Gifts...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>{hasResults ? 'Ask Jaga for More' : 'Ask Jaga'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
