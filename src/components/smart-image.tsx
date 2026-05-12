import { useEffect, useRef, useState, type ImgHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "loading" | "src"> & {
  src: string | null | undefined;
  alt: string;
  fallback?: string;
  /** eager for above-the-fold hero images, lazy otherwise (default lazy) */
  priority?: boolean;
  /** width hint for srcset (CSS px). The browser picks a real size with sizes. */
  widthHint?: number;
  /** sizes attr; defaults to a sensible card grid value */
  sizes?: string;
  /** wrapper className (so the skeleton matches the image's aspect/shape) */
  wrapperClassName?: string;
};

/** Detect Supabase Storage public object URLs so we can request resized variants. */
function isSupabaseStorage(url: string) {
  return /\/storage\/v1\/object\/public\//.test(url);
}

/** Convert /object/public/ → /render/image/public/ + width/quality params (Supabase image transforms). */
function transformedUrl(url: string, width: number, quality = 75) {
  if (!isSupabaseStorage(url)) return url;
  const swapped = url.replace("/object/public/", "/render/image/public/");
  const sep = swapped.includes("?") ? "&" : "?";
  return `${swapped}${sep}width=${width}&quality=${quality}&resize=cover`;
}

function buildSrcSet(url: string) {
  if (!isSupabaseStorage(url)) return undefined;
  return [320, 480, 640, 960, 1280]
    .map((w) => `${transformedUrl(url, w)} ${w}w`)
    .join(", ");
}

/**
 * Performance-optimized image:
 *  - lazy by default (native loading="lazy" + decoding="async")
 *  - reserves layout via wrapper aspect classes (caller controls)
 *  - shimmering skeleton until decode completes (no CLS)
 *  - srcset/sizes for responsive resolution when on Supabase Storage
 *  - graceful fallback when src missing or load fails
 */
export function SmartImage({
  src,
  alt,
  fallback,
  priority,
  widthHint = 640,
  sizes = "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px",
  className,
  wrapperClassName,
  width,
  height,
  ...rest
}: Props) {
  const resolved = src || fallback || "";
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  // If the image is already cached, the browser may skip the load event.
  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) setLoaded(true);
  }, [resolved]);

  if (!resolved) {
    return (
      <div
        className={cn(
          "absolute inset-0 bg-gradient-to-br from-muted/60 to-muted",
          wrapperClassName,
        )}
        aria-label={alt}
      />
    );
  }

  const showSkeleton = !loaded && !errored;
  const srcSet = buildSrcSet(resolved);
  const finalSrc = srcSet ? transformedUrl(resolved, widthHint) : resolved;

  return (
    <>
      {showSkeleton && (
        <div
          aria-hidden
          className={cn(
            "absolute inset-0 bg-[linear-gradient(110deg,hsl(var(--muted))_8%,hsl(var(--muted-foreground)/0.08)_18%,hsl(var(--muted))_33%)] bg-[length:200%_100%] animate-[shimmer_1.4s_linear_infinite]",
            wrapperClassName,
          )}
        />
      )}
      <img
        ref={imgRef}
        src={finalSrc}
        srcSet={srcSet}
        sizes={srcSet ? sizes : undefined}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        decoding={priority ? "sync" : "async"}
        // @ts-expect-error fetchPriority is valid HTML but typed loosely
        fetchpriority={priority ? "high" : "auto"}
        width={width}
        height={height}
        onLoad={() => setLoaded(true)}
        onError={() => {
          setErrored(true);
          setLoaded(true);
        }}
        className={cn(
          "transition-opacity duration-500",
          loaded ? "opacity-100" : "opacity-0",
          className,
        )}
        {...rest}
      />
    </>
  );
}
