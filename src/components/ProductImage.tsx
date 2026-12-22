import { useState, type CSSProperties } from 'react';
import { Coffee, Gift, KeyRound, Magnet, Shirt, ShoppingBag } from 'lucide-react';

interface ProductImageProps {
  src?: string | null;
  alt: string;
  type?: string;
  className?: string;
  imgClassName?: string;
  imgStyle?: CSSProperties;
  compact?: boolean;
}

function getCategoryIcon(type?: string) {
  const key = (type || '').toLowerCase();
  if (key.includes('key')) return KeyRound;
  if (key.includes('mug')) return Coffee;
  if (key.includes('tote') || key.includes('bag')) return ShoppingBag;
  if (key.includes('shirt') || key.includes('tee')) return Shirt;
  if (key.includes('magnet')) return Magnet;
  return Gift;
}

export function ProductImage({
  src,
  alt,
  type,
  className = '',
  imgClassName = 'w-full h-full object-cover',
  imgStyle,
  compact = false,
}: ProductImageProps) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <div className={`relative overflow-hidden bg-[#F7F8F8] ${className}`}>
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className={imgClassName}
          style={imgStyle}
        />
      </div>
    );
  }

  const Icon = getCategoryIcon(type);
  return (
    <div
      className={`relative flex flex-col items-center justify-center bg-[#F4F5F6] text-[#565959] select-none px-3 text-center ${className}`}
      role="img"
      aria-label={alt}
    >
      <Icon className={compact ? 'w-6 h-6 opacity-50' : 'w-10 h-10 opacity-45 mb-2'} strokeWidth={1.5} />
      {!compact && (
        <span className="text-[11px] font-medium leading-tight text-[#565959] line-clamp-2 max-w-[140px]">
          {alt}
        </span>
      )}
    </div>
  );
}
