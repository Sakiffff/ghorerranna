import { useEffect } from "react";
import { useRouter } from "@tanstack/react-router";

/**
 * After the app mounts, use requestIdleCallback to eagerly preload all
 * top-level route chunks so subsequent tab clicks are instant — even on
 * a fresh deploy or first visit.
 */
const ROUTES_TO_PREFETCH = [
  "/",
  "/offers",
  "/catering",
  "/orders",
  "/account",
  "/cart",
  "/cooks",
  "/checkout",
  "/auth",
  "/chef",
  "/rider",
  "/faq",
] as const;

export function RoutePrefetcher() {
  const router = useRouter();

  useEffect(() => {
    if (typeof window === "undefined") return;

    let cancelled = false;
    const ric: (cb: () => void, opts?: { timeout: number }) => number =
      (window as unknown as { requestIdleCallback?: typeof requestIdleCallback })
        .requestIdleCallback ??
      ((cb: () => void) => window.setTimeout(cb, 200) as unknown as number);

    const prefetch = () => {
      if (cancelled) return;
      for (const to of ROUTES_TO_PREFETCH) {
        try {
          // Fire-and-forget — loads the route's component chunk.
          void router.preloadRoute({ to });
        } catch {
          /* ignore */
        }
      }
    };

    // Warm the two most-used tabs immediately (not idle-gated) so the very
    // first Home -> Catering tap has its chunk + data ready.
    for (const to of ["/catering", "/offers"] as const) {
      try { void router.preloadRoute({ to }); } catch { /* ignore */ }
    }

    const id = ric(prefetch, { timeout: 2500 });
    return () => {
      cancelled = true;
      const cic = (window as unknown as { cancelIdleCallback?: (id: number) => void })
        .cancelIdleCallback;
      if (cic) cic(id);
      else clearTimeout(id);
    };
  }, [router]);

  return null;
}
