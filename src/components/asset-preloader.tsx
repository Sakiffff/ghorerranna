import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getOptimizedImageUrl } from "@/lib/image";

/** Every bundled image in src/assets, as a plain URL (no decoding cost yet). */
const BUNDLED_IMAGE_URLS: string[] = Object.entries(
  import.meta.glob("../assets/*.{png,jpg,jpeg,webp,svg}", {
    query: "?url",
    import: "default",
    eager: true,
  }) as Record<string, string>,
)
  .sort(([a], [b]) => priority(a) - priority(b))
  .map(([, url]) => url);

/** CDN-hosted asset pointers (mascots, avatars, hero banners). */
const CDN_IMAGE_URLS: string[] = Object.values(
  import.meta.glob("../assets/*.asset.json", { import: "default", eager: true }) as Record<
    string,
    { url?: string }
  >,
)
  .map((a) => a?.url)
  .filter((u): u is string => typeof u === "string");

function priority(path: string) {
  if (/logo|mascot|avatar|icon3d|icon-/.test(path)) return 0;
  if (/cuisine-|collection-/.test(path)) return 1;
  return 2;
}

const DISH_CARD = { width: 640, height: 512 };

function collectRemotePhotos(value: unknown, out: Set<string>, depth = 0) {
  if (!value || depth > 4 || out.size > 120) return;
  if (Array.isArray(value)) {
    for (const v of value) collectRemotePhotos(v, out, depth + 1);
    return;
  }
  if (typeof value !== "object") return;
  for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
    if (typeof v === "string") {
      if (/photo_url|image_url|logo_url|avatar_url/.test(key) && /^https?:\/\//.test(v)) {
        out.add(v);
      }
    } else {
      collectRemotePhotos(v, out, depth + 1);
    }
  }
}

function warm(urls: string[], onDone?: () => void) {
  let i = 0;
  const CONCURRENCY = 6;
  const next = () => {
    if (i >= urls.length) {
      if (i >= urls.length) onDone?.();
      return;
    }
    const url = urls[i++];
    const img = new Image();
    img.decoding = "async";
    img.loading = "eager";
    img.onload = img.onerror = next;
    img.src = url;
  };
  for (let n = 0; n < CONCURRENCY; n++) next();
}

/**
 * Warms every icon/illustration bundled with the app plus the dish and chef
 * photos already present in the query cache, so tapping around the app never
 * shows an empty image box. Runs off the critical path (idle callback) and
 * relies on the browser/service-worker cache from then on.
 */
export function AssetPreloader() {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;

    const ric: (cb: () => void, opts?: { timeout: number }) => number =
      (window as unknown as { requestIdleCallback?: typeof requestIdleCallback })
        .requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 300) as unknown as number);

    const run = () => {
      if (cancelled) return;
      warm([...BUNDLED_IMAGE_URLS, ...CDN_IMAGE_URLS]);
    };

    const id = ric(run, { timeout: 2000 });

    // Whenever new data lands, warm the dish/chef photos it references at the
    // exact size the cards request, so the detail sheet paints instantly.
    const unsubscribe = queryClient.getQueryCache().subscribe(() => {
      if (cancelled) return;
      const found = new Set<string>();
      for (const q of queryClient.getQueryCache().getAll()) {
        collectRemotePhotos(q.state.data, found);
      }
      const fresh = [...found].filter((u) => !warmedRemote.has(u)).slice(0, 40);
      if (!fresh.length) return;
      for (const u of fresh) warmedRemote.add(u);
      ric(() => warm(fresh.map((u) => getOptimizedImageUrl(u, DISH_CARD) || u)), { timeout: 3000 });
    });

    return () => {
      cancelled = true;
      unsubscribe();
      const cic = (window as unknown as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
      if (cic) cic(id);
      else clearTimeout(id);
    };
  }, [queryClient]);

  return null;
}

const warmedRemote = new Set<string>();
