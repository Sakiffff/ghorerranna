type ImageFit = "cover" | "contain" | "fill";

type OptimizedImageOptions = {
  width: number;
  height?: number;
  quality?: number;
  resize?: ImageFit;
};

const STORAGE_PUBLIC_SEGMENT = "/storage/v1/object/public/";
const STORAGE_RENDER_SEGMENT = "/storage/v1/render/image/public/";

export function getOptimizedImageUrl(src: string | null | undefined, options: OptimizedImageOptions): string {
  if (!src) return "";
  try {
    const url = new URL(src);
    if (!url.pathname.includes(STORAGE_PUBLIC_SEGMENT)) return src;
    url.pathname = url.pathname.replace(STORAGE_PUBLIC_SEGMENT, STORAGE_RENDER_SEGMENT);
    url.searchParams.set("width", String(options.width));
    url.searchParams.set("quality", String(options.quality ?? 74));
    // When an explicit height is given, default to `cover` so the server
    // returns the exact aspect ratio the card container expects. Without
    // this, srcSet variants would return the photo's natural aspect ratio
    // and CSS `object-cover` would re-crop them to a visibly different
    // composition than the `src` fallback — producing a "zoomed" look on
    // high-DPR devices that pick a srcSet variant.
    if (options.height) {
      url.searchParams.set("height", String(options.height));
      url.searchParams.set("resize", options.resize ?? "cover");
    }
    return url.toString();
  } catch {
    return src;
  }
}

type SrcSetOptions = Omit<OptimizedImageOptions, "width" | "height"> & {
  /**
   * Aspect ratio (width / height) the container will display the image at.
   * When provided, every srcSet variant is server-cropped to this ratio so
   * the browser-picked variant matches the CSS container's aspect — no
   * surprise zoom from object-cover re-cropping a natural-aspect image.
   *
   * Omit only for cases where the image should keep its natural aspect
   * ratio (e.g. avatars on a square container that perfectly matches the
   * source).
   */
  aspectRatio?: number;
};

export function getOptimizedImageSrcSet(
  src: string | null | undefined,
  widths: number[],
  options: SrcSetOptions,
): string | undefined {
  if (!src) return undefined;
  const { aspectRatio, ...rest } = options;
  const entries = widths
    .map((width) => {
      const height = aspectRatio ? Math.round(width / aspectRatio) : undefined;
      return `${getOptimizedImageUrl(src, { ...rest, width, height })} ${width}w`;
    })
    .filter(Boolean);
  return entries.length ? entries.join(", ") : undefined;
}

export async function compressImageForUpload(file: File, maxSize = 1400, quality = 0.82): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.size < 350_000) return file;
  if (typeof document === "undefined" || typeof createImageBitmap === "undefined") return file;

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob || blob.size >= file.size) return file;
  return new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), { type: "image/jpeg" });
}
