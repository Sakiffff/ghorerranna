import { useEffect, useState } from "react";
import { getOptimizedImageUrl, getOptimizedImageSrcSet } from "@/lib/image";

/** Exactly what the homepage dish cards request, so this variant is already
 * sitting in the browser's HTTP/image cache the moment a card is tapped. */
const CARD_W = 640;
const CARD_H = 512;
const HERO_W = 900;
const HERO_H = 700;

export function dishCardImageUrl(src: string | null | undefined) {
  return getOptimizedImageUrl(src, { width: CARD_W, height: CARD_H });
}

/** Warm the browser cache for the big hero variant before the sheet opens. */
export function prefetchDishHero(src: string | null | undefined) {
  if (!src || typeof window === "undefined") return;
  const img = new Image();
  img.decoding = "async";
  img.fetchPriority = "high";
  img.srcset = getOptimizedImageSrcSet(src, [480, 720, HERO_W], { aspectRatio: HERO_W / HERO_H }) ?? "";
  img.sizes = "(min-width: 640px) 36rem, 100vw";
  img.src = getOptimizedImageUrl(src, { width: HERO_W, height: HERO_H });
}

type Props = {
  src: string | null | undefined;
  alt: string;
  fallback: string;
  className?: string;
};

/**
 * Dish detail hero. Paints the already-cached card-sized image instantly
 * (so the sheet never opens onto an empty brown box), then cross-fades the
 * full-resolution hero in once it decodes. A soft shimmer sits underneath
 * as the backup for a cold cache.
 */
export function DishHeroImage({ src, alt, fallback, className }: Props) {
  const [heroLoaded, setHeroLoaded] = useState(false);
  const [instantLoaded, setInstantLoaded] = useState(false);

  useEffect(() => {
    setHeroLoaded(false);
    setInstantLoaded(false);
  }, [src]);

  const instantSrc = dishCardImageUrl(src) || fallback;
  const heroSrc = getOptimizedImageUrl(src, { width: HERO_W, height: HERO_H }) || fallback;
  const ready = heroLoaded || instantLoaded;

  return (
    <div className={`relative overflow-hidden bg-cocoa ${className ?? ""}`}>
      {!ready && (
        <div
          data-testid="dish-hero-skeleton"
          aria-hidden
          className="absolute inset-0 bg-gradient-to-br from-cocoa via-cocoa/85 to-cocoa animate-pulse"
        />
      )}

      {/* Instant layer — same URL the card already fetched. */}
      <img
        src={instantSrc}
        srcSet={getOptimizedImageSrcSet(src, [320, 480, CARD_W], { aspectRatio: CARD_W / CARD_H })}
        sizes="100vw"
        alt=""
        aria-hidden
        data-testid="dish-hero-instant"
        loading="eager"
        fetchPriority="high"
        decoding="sync"
        onLoad={() => setInstantLoaded(true)}
        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 ${
          instantLoaded ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Full-resolution layer fades over the instant one. */}
      <img
        src={heroSrc}
        srcSet={getOptimizedImageSrcSet(src, [480, 720, HERO_W], { aspectRatio: HERO_W / HERO_H })}
        sizes="(min-width: 640px) 36rem, 100vw"
        alt={alt}
        data-testid="dish-hero-full"
        loading="eager"
        fetchPriority="high"
        decoding="async"
        onLoad={() => setHeroLoaded(true)}
        className={`relative w-full h-full object-cover transition-opacity duration-300 ${
          heroLoaded ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}
