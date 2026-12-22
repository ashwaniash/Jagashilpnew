import { Heart, Truck } from 'lucide-react';
import { PRODUCT_BADGES } from '../data/constants';
import { useStore } from '../context/StoreContext';
import { formatINR, getDiscountPct, getProductPath } from '../lib/slug';
import type { Product } from '../types/store';
import { ProductImage } from './ProductImage';

interface ProductCardProps {
  product: Product;
  compact?: boolean;
}

export function ProductCard({ product, compact = false }: ProductCardProps) {
  const { openProductPage, isWishlisted, toggleWishlist } = useStore();
  const off = getDiscountPct(product.price, product.mrp);
  const wished = isWishlisted(product.id);
  const productUrl = getProductPath(product);
  const badge = product.best
    ? { label: 'Bestseller', color: '#E60023' }
    : product.product_badge && PRODUCT_BADGES[product.product_badge]
      ? PRODUCT_BADGES[product.product_badge]
      : null;

  return (
    <article
      className={`group flex flex-col bg-white rounded-2xl border border-[#F0F0F0] overflow-hidden transition-all duration-200 hover:shadow-[0_10px_28px_rgba(0,0,0,0.08)] hover:border-[#E8D5D7] ${
        compact ? 'w-[185px] sm:w-[225px] shrink-0' : 'h-full'
      }`}
    >
      {/* Square Rounded Image */}
      <a
        href={productUrl}
        onClick={(e) => {
          e.preventDefault();
          openProductPage(product);
        }}
        className="relative block aspect-square bg-[#FAFAFA] overflow-hidden"
      >
        <ProductImage
          src={product.image_url}
          alt={product.name}
          type={product.type}
          className="w-full h-full"
          imgClassName="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
        />
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleWishlist(product.id);
          }}
          aria-label={wished ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/95 shadow-sm flex items-center justify-center hover:scale-105 transition-transform"
        >
          <Heart className={`w-4 h-4 ${wished ? 'fill-[#E60023] text-[#E60023]' : 'text-[#555555]'}`} />
        </button>

        {badge && (
          <span
            className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md text-[10px] font-bold text-white shadow-xs"
            style={{ backgroundColor: badge.color === '#C7511F' ? '#E60023' : badge.color }}
          >
            {badge.label}
          </span>
        )}
      </a>

      {/* Body — Clean FNP hierarchy */}
      <div className="flex flex-col flex-1 p-3 sm:p-3.5 gap-1.5">
        {/* Title */}
        <a
          href={productUrl}
          onClick={(e) => {
            e.preventDefault();
            openProductPage(product);
          }}
          className="text-[13.5px] sm:text-sm font-semibold text-[#1A1A1A] hover:text-[#E60023] leading-snug line-clamp-1 transition-colors"
        >
          {product.name}
        </a>

        {/* Pricing row */}
        <div className="mt-0.5 flex items-baseline flex-wrap gap-x-1.5 gap-y-0.5 tabular-nums">
          <span className="text-[15.5px] sm:text-base font-extrabold text-[#1A1A1A]">
            {formatINR(product.price)}
          </span>
          {off > 0 && (
            <>
              <span className="text-xs text-[#999999] line-through">{formatINR(product.mrp)}</span>
              <span className="text-xs font-bold text-[#16A34A]">{off}% OFF</span>
            </>
          )}
        </div>

        {/* Delivery line */}
        <div className="mt-auto pt-1 flex items-center justify-between gap-2 text-[11px] text-[#666666]">
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#FFF2F2] text-[#AD081B] font-semibold whitespace-nowrap">
            Free Delivery
          </span>
          <span className="inline-flex items-center gap-1 truncate">
            <Truck className="w-3 h-3 text-[#888888] shrink-0" />
            <span>Pan-India</span>
          </span>
        </div>
      </div>
    </article>
  );
}
