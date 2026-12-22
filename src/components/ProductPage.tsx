import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bike,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  Gift,
  Heart,
  ImagePlus,
  Info,
  MapPin,
  Maximize2,
  Pencil,
  Percent,
  Share2,
  ShoppingCart,
  Sparkles,
  Star,
  ThumbsUp,
  X,
} from 'lucide-react';
import {
  ADDONS,
  CUSTOM_HAMPER_PRICE,
  HAMPER_NUDGE_DISCOUNT,
  HAMPER_NUDGE_TARGET,
  MAKE_HAMPER_PRICE,
  PRODUCT_BADGES,
} from '../data/constants';
import { useStore } from '../context/StoreContext';
import { applyProductSeo } from '../lib/seo';
import {
  formatINR,
  getCategoryPath,
  getDiscountPct,
  getEstimatedDeliveryRange,
  getProductPath,
} from '../lib/slug';
import { auth, fetchReviewsFromFirestore, submitReviewToFirestore } from '../lib/firebase';
import type { AddonKey, Product, ProductReview } from '../types/store';
import { PersonaliseModal } from './PersonaliseModal';
import { ProductCard } from './ProductCard';
import { ProductImage } from './ProductImage';

interface ProductPageProps {
  product: Product;
}

const HELPFUL_KEY = 'jagashilp_helpful_reviews';

function StarRow({ value, size = 'sm' }: { value: number; size?: 'sm' | 'md' | 'lg' }) {
  const cls = size === 'lg' ? 'w-5 h-5' : size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`${cls} ${
            i <= Math.round(value) ? 'fill-[#F59E0B] text-[#F59E0B]' : 'fill-[#E5E7EB] text-[#E5E7EB]'
          }`}
        />
      ))}
    </div>
  );
}

function initialsOf(name: string) {
  const parts = (name || 'G').trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function relativeTime(dateStr: string) {
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const days = Math.max(0, Math.floor(diffMs / 86400000));
  if (days === 0) return 'Today';
  if (days === 1) return '1 day ago';
  if (days < 7) return `${days} days ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks} week${weeks === 1 ? '' : 's'} ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} month${months === 1 ? '' : 's'} ago`;
  return new Date(dateStr).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

export function ProductPage({ product }: ProductPageProps) {
  const {
    products,
    siteImages,
    currentCustomer,
    myAddresses,
    navigate,
    openCategoryPage,
    openTagPage,
    tagLabelFor,
    isWishlisted,
    toggleWishlist,
    addToCart,
    addCustomLineItem,
    changeAddonQty,
    startCheckout,
    openHamperDrawer,
    openDrawer,
    showToast,
  } = useStore();

  const [qty, setQty] = useState(1);
  const [photoSlots, setPhotoSlots] = useState<(string | null)[]>([]);
  const [noteValues, setNoteValues] = useState<string[]>([]);
  const [personaliseOpen, setPersonaliseOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<'cart' | 'buyNow' | null>(null);
  const [selectedAddons, setSelectedAddons] = useState<Record<AddonKey, boolean>>({
    card: false,
    choco: false,
    wrap: false,
  });

  // Gallery / Lightbox
  const [activeThumbIdx, setActiveThumbIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [isZooming, setIsZooming] = useState(false);
  const [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });

  // Pincode check (live NimbusPost serviceability + EDD)
  const defaultAddr = myAddresses.find((a) => a.is_default) || myAddresses[0];
  const [pincode, setPincode] = useState(defaultAddr?.pincode || '');
  const [pincodeLoading, setPincodeLoading] = useState(false);
  const [pincodeResult, setPincodeResult] = useState<{
    status: 'ok' | 'unavailable' | 'error' | 'fallback';
    message: string;
    detail?: string;
  } | null>(null);

  // Accordion state matching FNP Screenshot 7
  const [openAccordion, setOpenAccordion] = useState<'desc' | 'instructions' | 'delivery' | null>(
    'desc'
  );

  // Offers carousel scroll
  const offersRef = useRef<HTMLDivElement>(null);
  const [offersProgress, setOffersProgress] = useState(40);

  // Reviews state
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [reviewSort, setReviewSort] = useState<'recent' | 'highest' | 'lowest'>('recent');
  const [expandedReviews, setExpandedReviews] = useState<Record<string, boolean>>({});
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewName, setReviewName] = useState('');
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [helpfulIds, setHelpfulIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(HELPFUL_KEY) || '[]') as string[];
    } catch {
      return [];
    }
  });

  const reviewsRowRef = useRef<HTMLDivElement>(null);
  const relatedRowRef = useRef<HTMLDivElement>(null);

  const showPhoto = Boolean(product.customisable && product.photo_upload_enabled);
  const showNote = Boolean(product.customisable && product.note_enabled);
  const needsPersonalisationModal = showPhoto || showNote;
  const maxPhotos = Math.max(1, product.photo_upload_max || 1);
  const noteFields = useMemo(
    () =>
      showNote
        ? product.note_fields && product.note_fields.length > 0
          ? product.note_fields
          : ['Customisation Notes (optional)']
        : [],
    [product.note_fields, showNote]
  );

  useEffect(() => {
    setQty(1);
    setPhotoSlots(Array.from({ length: maxPhotos }, () => null));
    setNoteValues(noteFields.map(() => ''));
    setPersonaliseOpen(false);
    setPendingAction(null);
    setShowReviewForm(false);
    setShowAllReviews(false);
    setActiveThumbIdx(0);
    setPincodeResult(null);
  }, [product.id, maxPhotos, noteFields]);

  useEffect(() => {
    if (currentCustomer && !reviewName) {
      setReviewName(currentCustomer.user_metadata?.full_name || currentCustomer.user_metadata?.name || '');
    }
  }, [currentCustomer, reviewName]);

  useEffect(() => {
    let mounted = true;
    setReviewsLoading(true);
    fetchReviewsFromFirestore(product.id)
      .then((list) => {
        if (!mounted) return;
        setReviews(list);
        setReviewsLoading(false);
        applyProductSeo(product, list);
      })
      .catch((err) => {
        console.error('Reviews fetch failed:', err);
        if (!mounted) return;
        setReviews([]);
        setReviewsLoading(false);
        applyProductSeo(product, []);
      });
    return () => {
      mounted = false;
    };
  }, [product]);

  const off = getDiscountPct(product.price, product.mrp);
  const deliveryEstimate = useMemo(() => getEstimatedDeliveryRange(), []);
  const wished = isWishlisted(product.id);
  const badge = product.best
    ? { label: 'Bestseller', color: '#E60023' }
    : product.product_badge && PRODUCT_BADGES[product.product_badge]
      ? PRODUCT_BADGES[product.product_badge]
      : null;

  const uploadedPhotos = photoSlots.filter((x): x is string => Boolean(x));
  const filledNotesCount = noteValues.filter((v) => v.trim().length > 0).length;

  // Build gallery thumbnails (main image + uploaded preview if added)
  const galleryItems = useMemo(() => {
    const items: { src?: string | null; label: string }[] = [
      { src: product.image_url, label: product.name },
    ];
    uploadedPhotos.forEach((p, idx) => {
      items.push({ src: p, label: `Your uploaded photo ${idx + 1}` });
    });
    return items;
  }, [product.image_url, product.name, uploadedPhotos]);

  const currentHeroSrc = galleryItems[activeThumbIdx]?.src ?? product.image_url;

  const avgRating = useMemo(() => {
    if (reviews.length === 0) return 0;
    return reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
  }, [reviews]);

  const ratingBreakdown = useMemo(() => {
    return [5, 4, 3, 2, 1].map((star) => {
      const count = reviews.filter((r) => Math.round(r.rating) === star).length;
      const pct = reviews.length > 0 ? Math.round((count / reviews.length) * 100) : 0;
      return { star, count, pct };
    });
  }, [reviews]);

  const sortedReviews = useMemo(() => {
    const copy = [...reviews];
    if (reviewSort === 'highest') copy.sort((a, b) => b.rating - a.rating);
    else if (reviewSort === 'lowest') copy.sort((a, b) => a.rating - b.rating);
    else copy.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    return copy;
  }, [reviews, reviewSort]);

  const relatedProducts = useMemo(() => {
    const others = products.filter((p) => p.id !== product.id);
    const sameCat = others.filter((p) => p.type === product.type);
    const sharedTags = others.filter(
      (p) => p.type !== product.type && (p.tags || []).some((t) => (product.tags || []).includes(t))
    );
    const rest = others.filter((p) => !sameCat.includes(p) && !sharedTags.includes(p));
    return [...sameCat, ...sharedTags, ...rest].slice(0, 10);
  }, [product, products]);

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${getProductPath(product)}`
      : `https://jagashilp.in${getProductPath(product)}`;

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Product link copied');
    } catch {
      showToast('Link ready to share');
    }
  };

  const commitAddToCart = (
    buyNow: boolean,
    photosToUse: (string | null)[],
    notesToUse: string[]
  ) => {
    const validPhotos = photosToUse.filter((x): x is string => Boolean(x));
    const filledNotes = showNote
      ? noteFields
          .map((label, idx) => ({ label, value: (notesToUse[idx] || '').trim() }))
          .filter((n) => n.value.length > 0)
      : [];

    if (validPhotos.length > 0 || filledNotes.length > 0) {
      addCustomLineItem(
        {
          key: `${product.id}-cust-${Date.now()}`,
          productId: product.id,
          name: product.name,
          price: product.price,
          type: product.type,
          qty,
          customNotes: filledNotes.length ? filledNotes : null,
          customPhotoDataUrl: validPhotos[0] || null,
          customPhotoDataUrls: validPhotos.length ? validPhotos : null,
        },
        !buyNow
      );
    } else {
      addToCart(product, qty, !buyNow);
    }

    if (buyNow) {
      startCheckout();
    }
  };

  const handlePrimaryAction = (buyNow: boolean) => {
    if (showPhoto && uploadedPhotos.length === 0) {
      setPendingAction(buyNow ? 'buyNow' : 'cart');
      setPersonaliseOpen(true);
      return;
    }
    commitAddToCart(buyNow, photoSlots, noteValues);
  };

  const handleModalSave = (savedPhotos: (string | null)[], savedNotes: string[]) => {
    setPhotoSlots(savedPhotos);
    setNoteValues(savedNotes);
    setPersonaliseOpen(false);
    const hasNewPhoto = savedPhotos.some(Boolean);
    if (hasNewPhoto) {
      setActiveThumbIdx(1);
    }
    if (pendingAction) {
      const action = pendingAction;
      setPendingAction(null);
      commitAddToCart(action === 'buyNow', savedPhotos, savedNotes);
    } else {
      showToast('Personalised details saved');
    }
  };

  const handleCheckPincode = async () => {
    const clean = pincode.replace(/\D/g, '');
    if (clean.length !== 6) {
      setPincodeResult({
        status: 'error',
        message: 'Enter a valid 6-digit Indian pincode.',
      });
      return;
    }

    setPincodeLoading(true);
    setPincodeResult(null);
    try {
      const res = await fetch('/api/check-pincode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pincode: clean,
          weightGrams: product.weight_grams || 250,
        }),
      });
      const data = (await res.json()) as {
        configured?: boolean;
        serviceable?: boolean;
        courierName?: string;
        courierCount?: number;
        estimatedDays?: number | null;
        estimatedDate?: string | null;
        codAvailable?: boolean;
        error?: string;
        message?: string;
      };

      if (res.status === 503 && data.configured === false) {
        setPincodeResult({
          status: 'fallback',
          message: `Free delivery available to ${clean} · Est. ${deliveryEstimate}`,
          detail: 'Add NimbusPost API credentials in Settings > Secrets for live courier dates.',
        });
        return;
      }

      if (!res.ok) {
        setPincodeResult({
          status: 'error',
          message: data.error || 'Could not check delivery date right now.',
        });
        return;
      }

      if (!data.serviceable) {
        setPincodeResult({
          status: 'unavailable',
          message: data.message || `Sorry, delivery is currently unavailable to ${clean}.`,
        });
        return;
      }

      const etaText = data.estimatedDate
        ? `Estimated delivery by ${data.estimatedDate}`
        : data.estimatedDays
          ? `Estimated delivery in ~${data.estimatedDays} days`
          : `Estimated delivery: ${deliveryEstimate}`;

      setPincodeResult({
        status: 'ok',
        message: `${etaText} (Free Shipping)`,
        detail: [
          data.courierName ? `via ${data.courierName}` : '',
          data.courierCount && data.courierCount > 1 ? `(${data.courierCount} couriers available)` : '',
        ]
          .filter(Boolean)
          .join(' '),
      });
    } catch {
      setPincodeResult({
        status: 'error',
        message: 'Could not reach delivery service. Please try again.',
      });
    } finally {
      setPincodeLoading(false);
    }
  };

  const handleOffersScroll = () => {
    const el = offersRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    if (max <= 0) {
      setOffersProgress(100);
      return;
    }
    setOffersProgress(Math.min(100, Math.max(25, Math.round((el.scrollLeft / max) * 100))));
  };

  const bundleTotal =
    product.price +
    (Object.keys(ADDONS) as AddonKey[])
      .filter((k) => selectedAddons[k])
      .reduce((s, k) => s + ADDONS[k].price, 0);

  const handleAddBundleToCart = () => {
    const activeAddonKeys = (Object.keys(ADDONS) as AddonKey[]).filter((k) => selectedAddons[k]);
    activeAddonKeys.forEach((k) => changeAddonQty(k, 1));
    handlePrimaryAction(false);
    if (activeAddonKeys.length > 0 && (!showPhoto || uploadedPhotos.length > 0)) {
      showToast(`Added product + ${activeAddonKeys.length} gift add-on${activeAddonKeys.length > 1 ? 's' : ''}`);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) {
      setReviewError('Please sign in with Google to submit a verified review.');
      return;
    }
    if (!reviewName.trim() || !reviewTitle.trim() || !reviewComment.trim()) {
      setReviewError('Please enter your name, a review headline, and your comments.');
      return;
    }
    setReviewSubmitting(true);
    setReviewError(null);
    try {
      const saved = await submitReviewToFirestore(product.id, auth.currentUser, {
        reviewer_name: reviewName.trim(),
        rating: reviewRating,
        title: reviewTitle.trim(),
        comment: reviewComment.trim(),
        verified_purchase: true,
      });
      const updated = [saved, ...reviews];
      setReviews(updated);
      applyProductSeo(product, updated);
      setReviewTitle('');
      setReviewComment('');
      setShowReviewForm(false);
      showToast('Thank you for your review');
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Could not submit review right now. Please try again.');
    } finally {
      setReviewSubmitting(false);
    }
  };

  const toggleHelpful = (reviewId: string) => {
    setHelpfulIds((prev) => {
      const exists = prev.includes(reviewId);
      const next = exists ? prev.filter((id) => id !== reviewId) : [...prev, reviewId];
      try {
        localStorage.setItem(HELPFUL_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const scrollRow = (ref: React.RefObject<HTMLDivElement | null>, dir: -1 | 1) => {
    ref.current?.scrollBy({ left: dir * 360, behavior: 'smooth' });
  };

  const offers = [
    {
      badge: 'BUNDLE',
      text: `Add any ${HAMPER_NUDGE_TARGET} items to cart & get flat ₹${HAMPER_NUDGE_DISCOUNT} OFF automatically`,
      action: null as null | (() => void),
    },
    {
      badge: 'HAMPER',
      text: `Build a 3-gift ready hamper for flat ${formatINR(MAKE_HAMPER_PRICE)}`,
      action: () => openHamperDrawer('ready'),
    },
    {
      badge: 'CUSTOM',
      text: `Personalised 3-gift hamper starting at ${formatINR(CUSTOM_HAMPER_PRICE)}`,
      action: () => openHamperDrawer('custom'),
    },
    {
      badge: 'FREE SHIP',
      text: 'Complimentary safe packaging & tracked Pan-India delivery',
      action: null as null | (() => void),
    },
  ];

  return (
    <main className="w-full bg-white pb-24 lg:pb-6">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 pt-4 pb-2 flex items-center gap-1.5 text-xs text-[#666666] overflow-x-auto no-scrollbar"
      >
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            navigate('/');
          }}
          className="hover:text-[#E60023] whitespace-nowrap shrink-0 transition-colors"
        >
          Home
        </a>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" />
        <a
          href={getCategoryPath(product.type)}
          onClick={(e) => {
            e.preventDefault();
            openCategoryPage(product.type);
          }}
          className="hover:text-[#E60023] whitespace-nowrap shrink-0 transition-colors"
        >
          {product.type}
        </a>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" />
        <span className="text-[#1A1A1A] font-medium truncate">{product.name}</span>
      </nav>

      {/* Main 2-Column FNP PDP Layout (Screenshots 7 & 9) */}
      <section className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 py-4 lg:py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-start">
          {/* LEFT: Vertical Thumbnail Strip + Large Rounded Image */}
          <div className="lg:col-span-6 lg:sticky lg:top-[122px]">
            <div className="flex flex-col-reverse sm:flex-row gap-3">
              {/* Thumbnail Strip */}
              <div className="flex sm:flex-col gap-2.5 overflow-x-auto sm:overflow-visible no-scrollbar shrink-0">
                {galleryItems.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveThumbIdx(idx)}
                    aria-label={`View image ${idx + 1}`}
                    className={`w-16 h-16 sm:w-[74px] sm:h-[74px] rounded-xl overflow-hidden border-2 shrink-0 transition-colors ${
                      activeThumbIdx === idx
                        ? 'border-[#E60023] shadow-sm'
                        : 'border-[#EEEEEE] hover:border-[#CCCCCC]'
                    }`}
                  >
                    <ProductImage
                      src={item.src}
                      alt={item.label}
                      type={product.type}
                      compact
                      className="w-full h-full"
                    />
                  </button>
                ))}
              </div>

              {/* Large Main Image Container */}
              <div className="flex-1 min-w-0 rounded-2xl overflow-hidden border border-[#F0F0F0] bg-[#FAFAFA]">
                <div className="relative">
                  <div
                    className="aspect-square w-full overflow-hidden cursor-crosshair"
                    onMouseEnter={() => currentHeroSrc && setIsZooming(true)}
                    onMouseLeave={() => setIsZooming(false)}
                    onMouseMove={(e) => {
                      if (!currentHeroSrc) return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      setZoomPos({
                        x: ((e.clientX - rect.left) / rect.width) * 100,
                        y: ((e.clientY - rect.top) / rect.height) * 100,
                      });
                    }}
                  >
                    <ProductImage
                      src={currentHeroSrc}
                      alt={product.name}
                      type={product.type}
                      className="w-full h-full"
                      imgClassName={`w-full h-full object-cover transition-transform duration-150 ${
                        isZooming ? 'scale-[1.65]' : 'scale-100'
                      }`}
                      imgStyle={isZooming ? { transformOrigin: `${zoomPos.x}% ${zoomPos.y}%` } : undefined}
                    />
                  </div>

                  {/* Top-Right Wishlist & Share */}
                  <div className="absolute top-3.5 right-3.5 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => toggleWishlist(product.id)}
                      aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
                      className="w-9 h-9 rounded-full bg-white/95 shadow-md flex items-center justify-center hover:scale-105 transition-transform"
                    >
                      <Heart className={`w-4 h-4 ${wished ? 'fill-[#E60023] text-[#E60023]' : 'text-[#333333]'}`} />
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyShareLink}
                      aria-label="Copy product link"
                      className="w-9 h-9 rounded-full bg-white/95 shadow-md flex items-center justify-center text-[#333333] hover:scale-105 transition-transform"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Bottom-Right Expand Lightbox Button (FNP Screenshot 7) */}
                  <button
                    type="button"
                    onClick={() => setLightboxOpen(true)}
                    aria-label="Expand image"
                    className="absolute bottom-3.5 right-3.5 w-9 h-9 rounded-xl bg-white/95 shadow-md flex items-center justify-center text-[#1A1A1A] hover:text-[#E60023] transition-colors"
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Subtle Bottom Caption Strip */}
                <div className="px-4 py-2.5 bg-[#FDF7F7] border-t border-[#F4E6E7] text-xs text-[#555555] leading-relaxed">
                  Crafted with care by Jagashilp artisans — subtle handcrafted variations make every gift truly one of a kind.
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: Details, Personalisation Popup CTA, Pincode, CTAs, Offers & Accordions */}
          <div className="lg:col-span-6 space-y-5">
            {/* Title + Rating Badge */}
            <div>
              <div className="flex items-start justify-between gap-3">
                <h1 className="text-xl sm:text-2xl lg:text-[26px] font-bold text-[#1A1A1A] leading-snug text-balance">
                  {product.name}
                </h1>
                {reviews.length > 0 ? (
                  <a
                    href="#customer-reviews"
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FEF3C7] text-[#1A1A1A] text-xs font-bold tabular-nums hover:bg-[#FDE68A] transition-colors"
                  >
                    <Star className="w-3.5 h-3.5 fill-[#F59E0B] text-[#F59E0B]" />
                    <span>{avgRating.toFixed(1)}</span>
                    <span className="text-[#B45309]/40">|</span>
                    <span className="text-[#555555] font-semibold">{reviews.length}</span>
                  </a>
                ) : (
                  <a
                    href="#customer-reviews"
                    className="shrink-0 text-[11px] font-semibold text-[#E60023] hover:underline whitespace-nowrap pt-1"
                  >
                    Review
                  </a>
                )}
              </div>

              {/* Quiet category label */}
              <div className="mt-2 flex items-center flex-wrap gap-2">
                <span className="px-2.5 py-1 rounded-md bg-[#F5F5F5] text-[#555555] text-xs font-medium">
                  {product.type}
                </span>
                {badge && (
                  <span className="px-2.5 py-1 rounded-md bg-[#FFF2F2] text-[#E60023] text-xs font-bold">
                    {badge.label}
                  </span>
                )}
                {product.customisable && (
                  <span className="px-2.5 py-1 rounded-md bg-[#E60023] text-white text-[10.5px] font-extrabold uppercase tracking-wide">
                    Personalise It!
                  </span>
                )}
              </div>
            </div>

            {/* Price Row */}
            <div className="space-y-1.5">
              <div className="flex items-baseline flex-wrap gap-2.5 tabular-nums">
                <span className="text-3xl font-extrabold text-[#1A1A1A]">
                  {formatINR(product.price)}
                </span>
                {off > 0 && (
                  <>
                    <span className="text-lg text-[#999999] line-through font-medium">
                      {formatINR(product.mrp)}
                    </span>
                    <span className="text-sm font-bold text-[#16A34A]">{off}% OFF</span>
                  </>
                )}
                <span
                  title="Inclusive of all taxes and free shipping"
                  className="text-[#888888] inline-flex items-center"
                >
                  <Info className="w-4 h-4" />
                </span>
              </div>
              <p className="text-xs font-semibold text-[#AD081B] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#E60023]" />
                <span>
                  {product.best
                    ? 'Popular bestseller — handmade & packed with care in India'
                    : 'Handmade to order by Jagashilp studio · Inclusive of all taxes'}
                </span>
              </p>
            </div>

            {/* Personalisation CTA Card -> Opens FNP "Add Personalised Details" Popup */}
            {needsPersonalisationModal && (
              <div className="rounded-2xl border-[1.5px] border-[#F3C6CB] bg-[#FFF7F7] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {uploadedPhotos.length > 0 ? (
                    <div className="flex -space-x-2 shrink-0">
                      {uploadedPhotos.slice(0, 3).map((src, i) => (
                        <img
                          key={i}
                          src={src}
                          alt={`Uploaded ${i + 1}`}
                          className="w-11 h-11 rounded-xl object-cover border-2 border-white shadow-xs"
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="w-11 h-11 rounded-xl bg-white border border-[#F3D1D5] text-[#E60023] flex items-center justify-center shrink-0">
                      <ImagePlus className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#1A1A1A]">
                      {uploadedPhotos.length > 0 || filledNotesCount > 0
                        ? 'Personalisation Added'
                        : 'Personalise This Gift'}
                    </div>
                    <p className="text-xs text-[#666666] truncate">
                      {uploadedPhotos.length > 0
                        ? `${uploadedPhotos.length} photo${uploadedPhotos.length > 1 ? 's' : ''} uploaded${
                            filledNotesCount > 0 ? ` · ${filledNotesCount} note${filledNotesCount > 1 ? 's' : ''}` : ''
                          }`
                        : showPhoto
                          ? `Upload ${maxPhotos > 1 ? `up to ${maxPhotos} photos` : 'your photo'}${showNote ? ' & add message' : ''}`
                          : 'Add your custom name or message'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPendingAction(null);
                    setPersonaliseOpen(true);
                  }}
                  className="px-4 py-2.5 rounded-xl border-[1.5px] border-[#E60023] bg-white hover:bg-[#FFF2F2] text-[#E60023] text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                >
                  {uploadedPhotos.length > 0 || filledNotesCount > 0 ? (
                    <>
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit Details</span>
                    </>
                  ) : (
                    <>
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>Add Personalised Details</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Delivery Location & Pincode Checker (FNP Screenshot 9) */}
            <div className="space-y-2.5 pt-1">
              <div className="text-sm font-bold text-[#1A1A1A]">Delivery Details</div>
              <div className="rounded-xl bg-[#ECFDF5] border border-[#BBF7D0] px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold text-[#15803D]">
                <Bike className="w-4 h-4 shrink-0" />
                <span>FREE standard shipping across India · Est. {deliveryEstimate}</span>
              </div>
              <div className="flex items-center gap-2 border border-[#DCDCDC] rounded-xl px-3 py-1.5 bg-white focus-within:border-[#E60023]">
                <MapPin className="w-4 h-4 text-[#E60023] shrink-0" />
                <input
                  type="text"
                  maxLength={6}
                  inputMode="numeric"
                  value={pincode}
                  onChange={(e) => {
                    setPincode(e.target.value.replace(/\D/g, ''));
                    setPincodeResult(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleCheckPincode();
                    }
                  }}
                  placeholder="Enter 6-digit pincode"
                  className="flex-1 min-w-0 text-sm text-[#1A1A1A] outline-none bg-transparent"
                />
                <button
                  type="button"
                  disabled={pincodeLoading}
                  onClick={() => void handleCheckPincode()}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold text-[#E60023] hover:bg-[#FFF2F2] disabled:opacity-50 shrink-0 transition-colors"
                >
                  {pincodeLoading ? 'Checking...' : 'Check'}
                </button>
              </div>
              {pincodeResult && (
                <div
                  className={`rounded-xl px-3 py-2 text-xs leading-relaxed border ${
                    pincodeResult.status === 'ok' || pincodeResult.status === 'fallback'
                      ? 'bg-[#ECFDF5] border-[#BBF7D0] text-[#15803D]'
                      : 'bg-[#FFF5F5] border-[#F3C6CB] text-[#AD081B]'
                  }`}
                >
                  <p className="font-semibold">{pincodeResult.message}</p>
                  {pincodeResult.detail && (
                    <p className="text-[11px] opacity-85 mt-0.5">{pincodeResult.detail}</p>
                  )}
                </div>
              )}
            </div>

            {/* Qty + Side-by-Side FNP Buttons (Outlined Add To Cart + Solid Buy Now) */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center gap-3 text-xs font-semibold text-[#444444]">
                <span>Quantity:</span>
                <select
                  value={qty}
                  onChange={(e) => setQty(Number(e.target.value))}
                  aria-label="Select quantity"
                  className="border border-[#DCDCDC] rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-[#1A1A1A] outline-none cursor-pointer focus:border-[#E60023]"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
                <span className="text-[#16A34A] font-bold">In stock</span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handlePrimaryAction(false)}
                  className="h-12 rounded-xl border-[1.5px] border-[#E60023] bg-white hover:bg-[#FFF2F2] active:scale-[0.99] text-[#E60023] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <ShoppingCart className="w-4 h-4 shrink-0" />
                  <span>Add To Cart</span>
                </button>
                <button
                  type="button"
                  onClick={() => handlePrimaryAction(true)}
                  className="h-12 rounded-xl bg-[#E60023] hover:bg-[#AD081B] active:scale-[0.99] text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-xs transition-colors"
                >
                  <Gift className="w-4 h-4 shrink-0" />
                  <span>Buy Now</span>
                </button>
              </div>
            </div>

            {/* Offers Horizontal Carousel + Progress Bar (FNP Screenshot 7) */}
            <div className="pt-2 space-y-2.5">
              <div className="relative">
                <div
                  ref={offersRef}
                  onScroll={handleOffersScroll}
                  className="flex gap-3 overflow-x-auto no-scrollbar pb-1"
                >
                  {offers.map((offer, idx) => (
                    <div
                      key={idx}
                      onClick={() => offer.action?.()}
                      role={offer.action ? 'button' : undefined}
                      className={`relative w-[240px] shrink-0 rounded-xl border border-[#EFEFEF] bg-white p-3.5 overflow-hidden ${
                        offer.action ? 'cursor-pointer hover:border-[#E60023]/50' : ''
                      }`}
                    >
                      <Percent className="absolute -top-2 -right-2 w-10 h-10 text-[#E60023]/12 pointer-events-none" />
                      <span className="inline-block px-2 py-0.5 rounded bg-[#FFF2F2] text-[#E60023] text-[10px] font-extrabold uppercase tracking-wide mb-1.5">
                        {offer.badge}
                      </span>
                      <p className="text-xs text-[#333333] leading-relaxed font-medium pr-3">
                        {offer.text}
                      </p>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => offersRef.current?.scrollBy({ left: 260, behavior: 'smooth' })}
                  aria-label="Scroll offers right"
                  className="hidden sm:flex absolute right-0 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white border border-[#EAEAEA] shadow-md items-center justify-center text-[#1A1A1A]"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <div className="w-full max-w-[320px] h-1 bg-[#EFEFEF] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#E60023] rounded-full transition-all duration-200"
                  style={{ width: `${offersProgress}%` }}
                />
              </div>
            </div>

            {/* About the Product Accordions (FNP Screenshot 7) */}
            <div className="pt-3 border-t border-[#EFEFEF]">
              <div className="flex items-baseline justify-between gap-3 mb-2">
                <h2 className="text-base font-extrabold text-[#1A1A1A]">About the product</h2>
                <span className="text-[11px] font-mono text-[#888888]">{product.id}</span>
              </div>

              <div className="divide-y divide-[#EFEFEF]">
                {/* Description */}
                <div>
                  <button
                    type="button"
                    onClick={() => setOpenAccordion(openAccordion === 'desc' ? null : 'desc')}
                    className="w-full py-3.5 flex items-center justify-between text-sm font-semibold text-[#1A1A1A]"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Info className="w-4 h-4 text-[#E60023]" />
                      <span>Description</span>
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#666666] transition-transform ${
                        openAccordion === 'desc' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {openAccordion === 'desc' && (
                    <div className="pb-4 pl-6.5 text-xs sm:text-sm text-[#555555] leading-relaxed space-y-2">
                      <p className="whitespace-pre-line">
                        {product.description ||
                          `${product.name} is handcrafted by Jagashilp artisans in India. Made thoughtfully for gifting across birthdays, anniversaries, Rakhi, and special moments.`}
                      </p>
                      <dl className="grid grid-cols-2 gap-2 pt-2 text-xs">
                        <div>
                          <dt className="text-[#888888]">Category</dt>
                          <dd className="font-semibold text-[#1A1A1A]">{product.type}</dd>
                        </div>
                        <div>
                          <dt className="text-[#888888]">Approx. Weight</dt>
                          <dd className="font-semibold text-[#1A1A1A] tabular-nums">
                            {product.weight_grams || 150} g
                          </dd>
                        </div>
                      </dl>
                    </div>
                  )}
                </div>

                {/* Instructions */}
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenAccordion(openAccordion === 'instructions' ? null : 'instructions')
                    }
                    className="w-full py-3.5 flex items-center justify-between text-sm font-semibold text-[#1A1A1A]"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <FileText className="w-4 h-4 text-[#E60023]" />
                      <span>Care &amp; Personalisation Instructions</span>
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#666666] transition-transform ${
                        openAccordion === 'instructions' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {openAccordion === 'instructions' && (
                    <div className="pb-4 pl-6.5 text-xs sm:text-sm text-[#555555] leading-relaxed space-y-1.5">
                      <p>• Wipe gently with a soft dry cloth to preserve printed colours and hand-painted finishes.</p>
                      <p>• For photo gifts, upload a clear, well-lit JPG, JPEG, or PNG image for the sharpest print.</p>
                      <p>• Slight handcrafted variations make every Jagashilp piece unique.</p>
                    </div>
                  )}
                </div>

                {/* Delivery Info */}
                <div>
                  <button
                    type="button"
                    onClick={() => setOpenAccordion(openAccordion === 'delivery' ? null : 'delivery')}
                    className="w-full py-3.5 flex items-center justify-between text-sm font-semibold text-[#1A1A1A]"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Bike className="w-4 h-4 text-[#E60023]" />
                      <span>Delivery Info</span>
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#666666] transition-transform ${
                        openAccordion === 'delivery' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {openAccordion === 'delivery' && (
                    <div className="pb-4 pl-6.5 text-xs sm:text-sm text-[#555555] leading-relaxed space-y-1.5">
                      <p>• Dispatched within 1–2 business days from our studio.</p>
                      <p>• Estimated Pan-India delivery: <strong>{deliveryEstimate}</strong> (Free Shipping).</p>
                      <p>• Tracked courier updates with AWB shared in your Account &amp; Orders.</p>
                      <p>• Damaged on arrival? Raise a support ticket within 7 days for replacement.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Occasion Tags */}
            {product.tags && product.tags.length > 0 && (
              <div className="flex items-center flex-wrap gap-1.5 pt-1">
                <span className="text-xs font-semibold text-[#888888] mr-1">Ideal for:</span>
                {product.tags.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => openTagPage(t)}
                    className="px-2.5 py-1 rounded-full border border-[#EFEFEF] bg-[#FAFAFA] hover:border-[#E60023] hover:text-[#E60023] text-[11px] font-semibold text-[#555555] transition-colors"
                  >
                    {tagLabelFor(t)}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* FREQUENTLY BOUGHT TOGETHER — Gift Add-Ons (single-line scrollable with extras images) */}
      <section className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 py-6 sm:py-8 border-t border-[#F2F2F2]">
        <div className="flex items-baseline justify-between gap-2 mb-3.5">
          <h2 className="text-lg sm:text-xl font-extrabold text-[#1A1A1A]">
            Make It Extra Special — Gift Add-Ons
          </h2>
          <span className="text-[11px] font-semibold text-[#888888] whitespace-nowrap">
            {(Object.keys(ADDONS) as AddonKey[]).filter((k) => selectedAddons[k]).length} extra
            {(Object.keys(ADDONS) as AddonKey[]).filter((k) => selectedAddons[k]).length === 1 ? '' : 's'} selected
          </span>
        </div>

        <div className="rounded-2xl border border-[#EFEFEF] bg-[#FAFAFA] p-3.5 sm:p-5 flex flex-col lg:flex-row lg:items-center gap-4 lg:gap-6">
          {/* Single-line horizontally scrollable row */}
          <div className="flex flex-nowrap items-stretch gap-2.5 sm:gap-3 overflow-x-auto no-scrollbar pb-1 flex-1 min-w-0">
            {/* Main Gift Card */}
            <div className="flex flex-col w-[112px] sm:w-[126px] shrink-0 rounded-2xl border border-[#E8E8E8] bg-white p-2 text-center">
              <ProductImage
                src={product.image_url}
                alt={product.name}
                type={product.type}
                className="w-full aspect-square rounded-xl border border-[#F0F0F0] bg-[#FAFAFA] mb-1.5"
                compact
              />
              <span className="text-[11px] text-[#666666] font-medium line-clamp-1">
                This gift
              </span>
              <span className="text-xs font-extrabold text-[#1A1A1A] tabular-nums mt-0.5">
                {formatINR(product.price)}
              </span>
            </div>

            {(Object.keys(ADDONS) as AddonKey[]).map((key) => {
              const checked = selectedAddons[key];
              return (
                <div key={key} className="flex items-center gap-2.5 sm:gap-3 shrink-0">
                  <span className="text-base font-bold text-[#999999] shrink-0" aria-hidden="true">
                    +
                  </span>
                  <label
                    className={`relative flex flex-col w-[116px] sm:w-[132px] p-2 rounded-2xl border-2 cursor-pointer transition-all text-center ${
                      checked
                        ? 'border-[#E60023] bg-[#FFF5F5] shadow-xs'
                        : 'border-[#EAEAEA] bg-white hover:border-[#D5D5D5]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setSelectedAddons((prev) => ({ ...prev, [key]: e.target.checked }))
                      }
                      className="sr-only"
                    />
                    <span
                      className={`absolute top-3 left-3 z-10 w-5 h-5 rounded-md flex items-center justify-center border shadow-xs transition-colors ${
                        checked
                          ? 'bg-[#E60023] border-[#E60023] text-white'
                          : 'border-[#CCCCCC] bg-white/95'
                      }`}
                    >
                      {checked && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                    </span>
                    <ProductImage
                      src={siteImages[`addon_${key}`]}
                      alt={ADDONS[key].label}
                      type="Gift"
                      className="w-full aspect-square rounded-xl border border-[#F0F0F0] bg-[#FDF7F7] mb-1.5"
                      compact
                    />
                    <span className="text-[11px] font-bold text-[#1A1A1A] leading-tight line-clamp-1">
                      {ADDONS[key].label}
                    </span>
                    <span className="text-xs font-extrabold text-[#16A34A] tabular-nums mt-0.5">
                      +{formatINR(ADDONS[key].price)}
                    </span>
                  </label>
                </div>
              );
            })}
          </div>

          {/* Bundle Total & CTA */}
          <div className="lg:w-[210px] shrink-0 flex flex-row lg:flex-col items-center lg:items-end justify-between gap-3 pt-3 lg:pt-0 border-t lg:border-t-0 lg:border-l border-[#E8E8E8] lg:pl-6">
            <div className="text-left lg:text-right tabular-nums">
              <div className="text-[11px] font-medium text-[#666666]">Bundle total</div>
              <div className="text-lg sm:text-xl font-extrabold text-[#1A1A1A] leading-tight">
                {formatINR(bundleTotal)}
              </div>
            </div>
            <button
              type="button"
              onClick={handleAddBundleToCart}
              className="px-5 py-2.5 rounded-xl bg-[#E60023] hover:bg-[#AD081B] active:scale-[0.98] text-white text-xs font-bold whitespace-nowrap transition-colors shrink-0"
            >
              Add Selected to Cart
            </button>
          </div>
        </div>
      </section>

      {/* CUSTOMER REVIEWS — Soft Blush Pattern Container (FNP Screenshot 8) */}
      <section id="customer-reviews" className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 py-5">
        <div className="reviews-pattern-bg rounded-3xl p-5 sm:p-7 border border-[#F5E0E2]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#1A1A1A]">Customer Reviews</h2>
              <div className="mt-1 flex items-center gap-2 text-xs text-[#666666]">
                {reviews.length > 0 ? (
                  <>
                    <StarRow value={avgRating} size="sm" />
                    <span className="font-bold text-[#1A1A1A] tabular-nums">
                      {avgRating.toFixed(1)} / 5
                    </span>
                    <span className="tabular-nums">
                      ({reviews.length} review{reviews.length === 1 ? '' : 's'})
                    </span>
                  </>
                ) : (
                  <span>Genuine feedback from verified Jagashilp shoppers</span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => setShowReviewForm((prev) => !prev)}
                className="px-4 py-2 rounded-xl bg-[#E60023] hover:bg-[#AD081B] text-white text-xs font-bold transition-colors"
              >
                {showReviewForm ? 'Cancel Review' : 'Write a Review'}
              </button>
              {reviews.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllReviews((prev) => !prev)}
                  className="px-4 py-2 rounded-xl border border-[#E60023] bg-white hover:bg-[#FFF2F2] text-[#E60023] text-xs font-bold inline-flex items-center gap-1 transition-colors"
                >
                  <span>{showAllReviews ? 'Hide Summary' : 'Show All Reviews'}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Review Composer Form */}
          {showReviewForm && (
            <form
              onSubmit={handleReviewSubmit}
              className="mb-6 rounded-2xl bg-white border border-[#F0DADB] p-5 space-y-3.5 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-[#1A1A1A]">Share Your Experience</h3>
                {!currentCustomer && (
                  <button
                    type="button"
                    onClick={() => openDrawer('account')}
                    className="text-xs font-bold text-[#E60023] hover:underline"
                  >
                    Sign in with Google to post
                  </button>
                )}
              </div>
              <div>
                <span className="block text-xs font-semibold text-[#555555] mb-1">Your rating</span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                      className="p-0.5"
                    >
                      <Star
                        className={`w-6 h-6 ${
                          star <= reviewRating
                            ? 'fill-[#F59E0B] text-[#F59E0B]'
                            : 'fill-[#E5E7EB] text-[#E5E7EB]'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={reviewName}
                  onChange={(e) => setReviewName(e.target.value)}
                  placeholder="Your name"
                  className="w-full rounded-xl border border-[#DCDCDC] px-3.5 py-2.5 text-sm outline-none focus:border-[#E60023]"
                />
                <input
                  type="text"
                  value={reviewTitle}
                  onChange={(e) => setReviewTitle(e.target.value)}
                  placeholder="Short headline"
                  className="w-full rounded-xl border border-[#DCDCDC] px-3.5 py-2.5 text-sm outline-none focus:border-[#E60023]"
                />
              </div>

              <textarea
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Tell us about the quality, finish, packaging, and gifting experience..."
                className="w-full rounded-xl border border-[#DCDCDC] px-3.5 py-2.5 text-sm outline-none focus:border-[#E60023]"
              />

              {reviewError && <p className="text-xs font-semibold text-[#AD081B]">{reviewError}</p>}

              <button
                type="submit"
                disabled={reviewSubmitting}
                className="px-6 py-2.5 rounded-xl bg-[#E60023] hover:bg-[#AD081B] text-white text-xs font-bold disabled:opacity-60"
              >
                {reviewSubmitting ? 'Submitting...' : 'Submit Review'}
              </button>
            </form>
          )}

          {/* Reviews Content */}
          {reviewsLoading ? (
            <p className="text-xs text-[#666666] py-6">Loading reviews...</p>
          ) : reviews.length === 0 ? (
            <div className="rounded-2xl bg-white/90 border border-[#F0E1E2] px-5 py-10 text-center space-y-2">
              <p className="text-sm font-bold text-[#1A1A1A]">No reviews yet for this gift</p>
              <p className="text-xs text-[#666666] max-w-md mx-auto">
                Be the first customer to review <strong>{product.name}</strong> and help fellow gift shoppers.
              </p>
            </div>
          ) : !showAllReviews ? (
            /* Horizontal FNP Review Cards Carousel */
            <div className="relative">
              <div
                ref={reviewsRowRef}
                className="flex gap-4 overflow-x-auto no-scrollbar pb-1"
              >
                {sortedReviews.map((r) => {
                  const expanded = Boolean(expandedReviews[r.id]);
                  const isLong = r.comment.length > 110;
                  return (
                    <article
                      key={r.id}
                      className="w-[290px] sm:w-[320px] shrink-0 rounded-2xl bg-white p-4 border border-[#F0E5E6] shadow-[0_2px_10px_rgba(0,0,0,0.03)] flex flex-col gap-2.5"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-[#3F3F46] text-white text-xs font-bold flex items-center justify-center shrink-0">
                          {initialsOf(r.reviewer_name)}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#1A1A1A] truncate">
                            {r.reviewer_name}{' '}
                            <span className="font-normal text-[#888888]">
                              • {relativeTime(r.created_at)}
                            </span>
                          </div>
                          <div className="mt-0.5">
                            <StarRow value={r.rating} size="sm" />
                          </div>
                        </div>
                      </div>

                      <div className="text-xs sm:text-[13px] text-[#333333] leading-relaxed">
                        <p className="font-semibold text-[#1A1A1A] mb-0.5">{r.title}</p>
                        <p>
                          {isLong && !expanded ? `${r.comment.slice(0, 110)}... ` : r.comment}
                          {isLong && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedReviews((prev) => ({ ...prev, [r.id]: !prev[r.id] }))
                              }
                              className="text-[#E60023] font-bold hover:underline"
                            >
                              {expanded ? 'show less' : 'read more'}
                            </button>
                          )}
                        </p>
                      </div>

                      <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
                        {r.verified_purchase && (
                          <span className="px-2 py-0.5 rounded bg-[#F5F5F5] text-[#555555] text-[10.5px] font-medium">
                            Verified Customer
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded bg-[#F5F5F5] text-[#555555] text-[10.5px] font-medium">
                          Gift: {product.type}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
              {sortedReviews.length > 2 && (
                <button
                  type="button"
                  onClick={() => scrollRow(reviewsRowRef, 1)}
                  aria-label="Scroll reviews right"
                  className="hidden md:flex absolute -right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white border border-[#EAEAEA] shadow-lg items-center justify-center text-[#1A1A1A] hover:text-[#E60023]"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
            </div>
          ) : (
            /* Expanded Rating Summary + Full List */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-white rounded-2xl p-5 border border-[#F0E5E6]">
              <div className="lg:col-span-4 space-y-3">
                <div className="flex items-center gap-2">
                  <StarRow value={avgRating} size="md" />
                  <span className="text-sm font-bold text-[#1A1A1A] tabular-nums">
                    {avgRating.toFixed(1)} out of 5
                  </span>
                </div>
                <div className="space-y-2">
                  {ratingBreakdown.map(({ star, pct }) => (
                    <div key={star} className="flex items-center gap-2 text-xs">
                      <span className="w-11 text-[#555555] font-medium">{star} star</span>
                      <div className="flex-1 h-2.5 bg-[#F2F2F2] rounded-full overflow-hidden">
                        <div className="h-full bg-[#F59E0B] rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="w-8 text-right text-[#666666] tabular-nums">{pct}%</span>
                    </div>
                  ))}
                </div>
                <select
                  value={reviewSort}
                  onChange={(e) => setReviewSort(e.target.value as 'recent' | 'highest' | 'lowest')}
                  className="w-full mt-2 border border-[#DCDCDC] rounded-xl px-3 py-2 text-xs font-semibold outline-none"
                >
                  <option value="recent">Most recent</option>
                  <option value="highest">Highest rated</option>
                  <option value="lowest">Lowest rated</option>
                </select>
              </div>
              <div className="lg:col-span-8 divide-y divide-[#EFEFEF]">
                {sortedReviews.map((r) => {
                  const marked = helpfulIds.includes(r.id);
                  return (
                    <article key={r.id} className="py-4 first:pt-0 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <StarRow value={r.rating} size="sm" />
                        <span className="text-xs font-bold text-[#1A1A1A]">{r.title}</span>
                      </div>
                      <div className="text-[11px] text-[#777777]">
                        {r.reviewer_name} · {relativeTime(r.created_at)}
                        {r.verified_purchase ? ' · Verified Customer' : ''}
                      </div>
                      <p className="text-xs sm:text-sm text-[#333333] leading-relaxed">{r.comment}</p>
                      <button
                        type="button"
                        onClick={() => toggleHelpful(r.id)}
                        className={`mt-1 inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
                          marked
                            ? 'border-[#E60023] bg-[#FFF2F2] text-[#E60023]'
                            : 'border-[#E5E5E5] text-[#666666] hover:border-[#CCCCCC]'
                        }`}
                      >
                        <ThumbsUp className="w-3 h-3" />
                        <span>Helpful ({r.helpful_count + (marked ? 1 : 0)})</span>
                      </button>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* YOU MAY ALSO LIKE CAROUSEL (FNP Screenshot 6) */}
      {relatedProducts.length > 0 && (
        <section className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 py-7 sm:py-9">
          <div className="flex items-baseline justify-between mb-4 gap-3">
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#1A1A1A] tracking-tight">
              You May Also Like
            </h2>
            <button
              type="button"
              onClick={() => openCategoryPage(product.type)}
              className="text-xs sm:text-sm font-bold text-[#E60023] hover:text-[#AD081B] whitespace-nowrap"
            >
              More in {product.type}
            </button>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => scrollRow(relatedRowRef, -1)}
              aria-label="Scroll suggestions left"
              className="hidden md:flex absolute -left-2 top-[38%] -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white border border-[#EAEAEA] shadow-lg items-center justify-center text-[#1A1A1A] hover:text-[#E60023]"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div ref={relatedRowRef} className="flex gap-3.5 sm:gap-4 overflow-x-auto no-scrollbar pb-2">
              {relatedProducts.map((p) => (
                <ProductCard key={p.id} product={p} compact />
              ))}
            </div>
            <button
              type="button"
              onClick={() => scrollRow(relatedRowRef, 1)}
              aria-label="Scroll suggestions right"
              className="hidden md:flex absolute -right-2 top-[38%] -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white border border-[#EAEAEA] shadow-lg items-center justify-center text-[#1A1A1A] hover:text-[#E60023]"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </section>
      )}

      {/* Mobile Sticky Bottom Buy Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 lg:hidden bg-white border-t border-[#EFEFEF] px-3 py-2.5 flex items-center gap-2.5 shadow-[0_-4px_16px_rgba(0,0,0,0.06)]">
        <button
          type="button"
          onClick={() => handlePrimaryAction(false)}
          className="flex-1 h-11 rounded-xl border-[1.5px] border-[#E60023] bg-white text-[#E60023] text-xs font-bold inline-flex items-center justify-center gap-1.5"
        >
          <ShoppingCart className="w-4 h-4" />
          <span>Add To Cart</span>
        </button>
        <button
          type="button"
          onClick={() => handlePrimaryAction(true)}
          className="flex-1 h-11 rounded-xl bg-[#E60023] hover:bg-[#AD081B] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
        >
          <span>Buy Now · {formatINR(product.price)}</span>
        </button>
      </div>

      {/* Add Personalised Details Upload Popup Modal */}
      <PersonaliseModal
        open={personaliseOpen}
        onClose={() => {
          setPersonaliseOpen(false);
          setPendingAction(null);
        }}
        showPhoto={showPhoto}
        maxPhotos={maxPhotos}
        initialPhotos={photoSlots}
        showNote={showNote}
        noteFields={noteFields}
        initialNotes={noteValues}
        productName={product.name}
        submitLabel={pendingAction === 'buyNow' ? 'Save & Buy Now' : 'Save & Continue'}
        onSave={handleModalSave}
      />

      {/* Fullscreen Image Lightbox Modal */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-[80] bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Expanded product image"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Close fullscreen image"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
          >
            <X className="w-6 h-6" />
          </button>
          <div
            className="max-w-3xl max-h-[85vh] w-full flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <ProductImage
              src={currentHeroSrc}
              alt={product.name}
              type={product.type}
              className="rounded-2xl max-h-[85vh] max-w-full overflow-hidden"
              imgClassName="max-h-[85vh] w-auto object-contain"
            />
          </div>
        </div>
      )}
    </main>
  );
}
