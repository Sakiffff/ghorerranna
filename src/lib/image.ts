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
    // Only apply server-side cropping when an explicit height is provided.
    // Without a height, Supabase's `resize=cover` defaults to a square crop,
    // which visibly zooms photos. We instead let the image keep its natural
    // aspect ratio and rely on CSS `object-cover` in the container to crop.
    if (options.height) {
      url.searchParams.set("height", String(options.height));
      if (options.resize) url.searchParams.set("resize", options.resize);
    }
    return url.toString();
  } catch {
    return src;
  }
}

export function getOptimizedImageSrcSet(
  src: string | null | undefined,
  widths: number[],
  options: Omit<OptimizedImageOptions, "width">,
): string | undefined {
  if (!src) return undefined;
  const entries = widths
    .map((width) => `${getOptimizedImageUrl(src, { ...options, width })} ${width}w`)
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