import { useState, useEffect } from "react";
import { Utensils } from "lucide-react";
import { getOptimizedImageUrl, getOptimizedImageSrcSet } from "@/lib/image";

type Props = {
  src: string | null | undefined;
  alt: string;
  width: number;
  height: number;
  srcSetWidths?: number[];
  sizes?: string;
  className?: string;
  eager?: boolean;
};

/**
 * Dish image with a professional fallback when the chef hasn't uploaded
 * a photo yet, or when the photo URL fails to load. Avoids the
 * unbranded blank-white card that used to appear in those cases.
 */
export function DishImage({
  src,
  alt,
  width,
  height,
  srcSetWidths,
  sizes,
  className,
  eager,
}: Props) {
  const [errored, setErrored] = useState(false);
  useEffect(() => {
    setErrored(false);
  }, [src]);

  const hasImage = !!src && !errored;

  if (!hasImage) {
    return (
      <div
        role="img"
        aria-label={`${alt} — image coming soon`}
        data-testid="dish-image-placeholder"
        className={`grid place-items-center bg-gradient-to-br from-cream via-background to-mango/20 ${className ?? ""}`}
      >
        <div className="flex flex-col items-center gap-2 text-center px-4">
          <div className="w-14 h-14 rounded-2xl bg-background/80 backdrop-blur grid place-items-center shadow-sm ring-1 ring-border">
            <Utensils className="w-6 h-6 text-turmeric" strokeWidth={2.25} />
          </div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-cocoa/70">
            Image coming soon
          </div>
        </div>
      </div>
    );
  }

  const widths = srcSetWidths ?? [Math.round(width / 2), width];
  const aspect = width / height;

  return (
    <img
      src={getOptimizedImageUrl(src!, { width, height })}
      srcSet={getOptimizedImageSrcSet(src!, widths, { aspectRatio: aspect })}
      sizes={sizes}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : "auto"}
      decoding="async"
      width={width}
      height={height}
      onError={() => setErrored(true)}
      className={className}
    />
  );
}
