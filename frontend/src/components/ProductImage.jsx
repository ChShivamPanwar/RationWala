import { useEffect, useState } from 'react';
import { normalizeImageUrl } from '../utils/image.js';

/**
 * Renders a product image safely with referrerPolicy="no-referrer" and automatic fallback
 * if an external link is unreachable or not a direct image URL.
 */
export default function ProductImage({
  src,
  alt,
  category,
  className = 'h-full w-full object-cover',
  fallbackClassName = '',
  onLoadError,
}) {
  const cleanUrl = normalizeImageUrl(src);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [cleanUrl]);

  if (!cleanUrl || failed) {
    return (
      <div
        className={`flex h-full w-full flex-col items-center justify-center bg-[radial-gradient(circle_at_center,rgba(212,175,55,0.12),transparent_70%)] ${fallbackClassName}`}
      >
        <span className="font-serif text-2xl font-semibold tracking-widest text-[#D4AF37]/75">
          {(alt || 'RW').slice(0, 2).toUpperCase()}
        </span>
        {category && (
          <span className="mt-1 max-w-full truncate px-1.5 text-center text-[9px] uppercase tracking-[0.16em] text-stone-500">
            {category}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={cleanUrl}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => {
        setFailed(true);
        onLoadError?.();
      }}
      className={className}
    />
  );
}
