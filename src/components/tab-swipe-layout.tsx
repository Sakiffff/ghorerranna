import { useRef, useEffect, useState, ReactNode } from "react";
import { useLocation, useNavigate, useRouterState } from "@tanstack/react-router";
import { useNavLoader, stopNavLoader, startNavLoader, installFetchTracker } from "@/lib/nav-loader";

const TAB_ORDER = ["/", "/offers", "/cart", "/orders", "/account"] as const;

export const SWIPE_CONFIG = {
  commitDistance: 60,
  activationDistance: 12,
  verticalCancelDistance: 12,
  angleRatio: 1.4,
  flickVelocity: 0.5,
};

function tabIndex(pathname: string): number {
  if (pathname === "/") return 0;
  return TAB_ORDER.findIndex((t) => t !== "/" && pathname.startsWith(t));
}

function isInsideHorizontalScroller(el: EventTarget | null, dx: number): boolean {
  let node = el as HTMLElement | null;
  while (node && node !== document.body) {
    if (node.scrollWidth > node.clientWidth + 1) {
      const style = getComputedStyle(node);
      const ox = style.overflowX;
      if (ox === "auto" || ox === "scroll") {
        const atStart = node.scrollLeft <= 0;
        const atEnd = node.scrollLeft + node.clientWidth >= node.scrollWidth - 1;
        if (dx > 0 && !atStart) return true;
        if (dx < 0 && !atEnd) return true;
      }
    }
    node = node.parentElement;
  }
  return false;
}

export function TabSwipeLayout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const currentIdx = tabIndex(location.pathname);
  const isTabRoute = currentIdx !== -1;

  const routerState = useRouterState();
  const navLoader = useNavLoader();

  // Install fetch tracker once on mount
  useEffect(() => { installFetchTracker(); }, []);

  // Stable readiness debounce: only consider the destination "ready" once
  // (a) the URL matches the target, (b) router is idle, and (c) there have
  // been zero in-flight fetches for ~120ms continuously.
  const [stableReady, setStableReady] = useState(false);
  useEffect(() => {
    if (!navLoader.target) {
      setStableReady(false);
      return;
    }
    const arrived = location.pathname === navLoader.target && routerState.status === "idle";
    if (!arrived) {
      setStableReady(false);
      return;
    }
    if (navLoader.inflight > 0) {
      setStableReady(false);
      return;
    }
    const t = window.setTimeout(() => setStableReady(true), 120);
    return () => window.clearTimeout(t);
  }, [location.pathname, routerState.status, navLoader.target, navLoader.inflight]);

  // Hide overlay once the destination is stably ready, with min visible time.
  useEffect(() => {
    if (!navLoader.target || !stableReady) return;
    const elapsed = Date.now() - navLoader.startedAt;
    const remaining = Math.max(0, 0 - elapsed);
    let raf1 = 0, raf2 = 0;
    const t = window.setTimeout(() => {
      raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => stopNavLoader());
      });
    }, remaining);
    return () => {
      window.clearTimeout(t);
      if (raf1) cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, [stableReady, navLoader.target, navLoader.startedAt]);

  // Safety net: never stick longer than 10s.
  useEffect(() => {
    if (!navLoader.target) return;
    const t = window.setTimeout(() => stopNavLoader(), 10000);
    return () => window.clearTimeout(t);
  }, [navLoader.target, navLoader.startedAt]);

  // Smoothing rules to prevent jitter on rapid tab switches:
  // - Only show overlay if loading takes >180ms (avoids flash on cached routes).
  // - Once shown, keep visible for at least 320ms so it never flickers in/out.
  // - Rapid retargets reuse the same mounted overlay; we don't toggle it off
  //   between consecutive navigations within the threshold.
  const [showSkeleton, setShowSkeleton] = useState(false);
  const shownAtRef = useRef<number>(0);
  const MIN_VISIBLE_MS = 320;

  useEffect(() => {
    // No active navigation: schedule hide respecting min-visible time.
    if (!navLoader.target || stableReady) {
      if (!showSkeleton) return;
      const heldFor = Date.now() - shownAtRef.current;
      const wait = Math.max(0, MIN_VISIBLE_MS - heldFor);
      const t = window.setTimeout(() => setShowSkeleton(false), wait);
      return () => window.clearTimeout(t);
    }

    // Active navigation in progress.
    if (showSkeleton) return; // already showing; don't restart timers
    const elapsed = Date.now() - navLoader.startedAt;
    const delay = Math.max(0, 180 - elapsed);
    const t = window.setTimeout(() => {
      shownAtRef.current = Date.now();
      setShowSkeleton(true);
    }, delay);
    return () => window.clearTimeout(t);
  }, [navLoader.target, navLoader.startedAt, stableReady, showSkeleton]);

  const startX = useRef<number | null>(null);
  const startY = useRef<number | null>(null);
  const startTime = useRef<number>(0);
  const startTarget = useRef<EventTarget | null>(null);
  const swiping = useRef(false);
  const cancelled = useRef(false);

  const onTouchStart = (e: React.TouchEvent) => {
    if (!isTabRoute) return;
    const t = e.touches[0];
    startX.current = t.clientX;
    startY.current = t.clientY;
    startTime.current = Date.now();
    startTarget.current = e.target;
    swiping.current = false;
    cancelled.current = false;
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (cancelled.current || startX.current == null || startY.current == null) return;
    const t = e.touches[0];
    const dx = t.clientX - startX.current;
    const dy = t.clientY - startY.current;
    if (!swiping.current) {
      if (Math.abs(dy) > SWIPE_CONFIG.verticalCancelDistance && Math.abs(dy) > Math.abs(dx)) {
        cancelled.current = true;
        return;
      }
      if (
        Math.abs(dx) > SWIPE_CONFIG.activationDistance &&
        Math.abs(dx) > Math.abs(dy) * SWIPE_CONFIG.angleRatio
      ) {
        if (isInsideHorizontalScroller(startTarget.current, dx)) {
          cancelled.current = true;
          return;
        }
        swiping.current = true;
      }
    }
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (startX.current == null) return;
    const endX = e.changedTouches[0].clientX;
    const dx = endX - startX.current;
    const dt = Math.max(1, Date.now() - startTime.current);
    const velocity = Math.abs(dx) / dt;
    const wasSwiping = swiping.current;
    startX.current = null;
    startY.current = null;
    startTarget.current = null;
    swiping.current = false;
    if (cancelled.current || !wasSwiping) return;
    const passed =
      Math.abs(dx) >= SWIPE_CONFIG.commitDistance ||
      velocity >= SWIPE_CONFIG.flickVelocity;
    if (!passed) return;
    const idx = currentIdx;
    if (dx < 0 && idx < TAB_ORDER.length - 1) {
      const to = TAB_ORDER[idx + 1];
      startNavLoader(to);
      navigate({ to });
    } else if (dx > 0 && idx > 0) {
      const to = TAB_ORDER[idx - 1];
      startNavLoader(to);
      navigate({ to });
    }
  };

  const content = (
    <>
      {showSkeleton && <TabTopProgress />}
      {children}
      <TabPendingSkeleton show={showSkeleton} target={navLoader.target} />
    </>
  );

  if (!isTabRoute) return content;

  return (
    <div
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      className="min-h-screen"
    >
      {content}
    </div>
  );
}

function TabTopProgress() {
  return (
    <div
      className="fixed inset-x-0 top-0 z-[60] h-0.5 overflow-hidden bg-transparent pointer-events-none"
      aria-hidden
    >
      <div className="h-full w-1/3 bg-gradient-to-r from-transparent via-primary to-transparent animate-tab-progress" />
    </div>
  );
}

function TabPendingSkeleton({ show, target }: { show: boolean; target: string | null }) {
  const [mounted, setMounted] = useState(show);
  const [exiting, setExiting] = useState(false);
  const [frozenTarget, setFrozenTarget] = useState<string | null>(target);

  useEffect(() => {
    if (show) {
      setMounted(true);
      setExiting(false);
      if (target) setFrozenTarget(target);
      return;
    }
    if (mounted) {
      setExiting(true);
      const t = window.setTimeout(() => {
        setMounted(false);
        setExiting(false);
      }, 200);
      return () => window.clearTimeout(t);
    }
  }, [show, mounted, target]);

  if (!mounted) return null;

  return (
    <div
      className={`fixed inset-0 z-[70] overflow-hidden bg-background ${exiting ? "animate-overlay-out" : "animate-overlay-in"}`}
      aria-live="polite"
      aria-busy={!exiting}
    >
      <div className={`h-full w-full ${exiting ? "animate-overlay-content-out" : "animate-overlay-content-in"}`}>
        <TabSkeletonContent target={frozenTarget} />
      </div>
    </div>
  );
}

function SkelLine({ className = "" }: { className?: string }) {
  return <div className={`shimmer-block rounded-md ${className}`} />;
}

function TabSkeletonContent({ target }: { target: string | null }) {
  const path = target ?? "/";

  // Account: profile-style skeleton
  if (path.startsWith("/account")) {
    return (
      <div className="px-4 pt-6 pb-24 space-y-5">
        <div className="flex items-center gap-4">
          <div className="shimmer-block h-16 w-16 rounded-full" />
          <div className="flex-1 space-y-2">
            <SkelLine className="h-4 w-2/3" />
            <SkelLine className="h-3 w-1/2" />
          </div>
        </div>
        <div className="space-y-3 pt-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="shimmer-block h-10 w-10 rounded-xl" />
              <SkelLine className="h-4 flex-1" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Cart / Orders: list rows
  if (path.startsWith("/cart") || path.startsWith("/orders")) {
    return (
      <div className="px-4 pt-6 pb-24 space-y-4">
        <SkelLine className="h-6 w-1/3" />
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex gap-3 rounded-2xl border border-border/40 p-3">
            <div className="shimmer-block h-16 w-16 rounded-xl" />
            <div className="flex-1 space-y-2 py-1">
              <SkelLine className="h-4 w-3/4" />
              <SkelLine className="h-3 w-1/2" />
              <SkelLine className="h-3 w-1/4" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  // Offers: hero banner + cards
  if (path.startsWith("/offers")) {
    return (
      <div className="px-4 pt-6 pb-24 space-y-5">
        <div className="shimmer-block h-32 w-full rounded-2xl" />
        <SkelLine className="h-5 w-1/3" />
        <div className="grid grid-cols-2 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="shimmer-block aspect-[4/3] w-full rounded-xl" />
              <SkelLine className="h-3 w-3/4" />
              <SkelLine className="h-3 w-1/2" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Home: search + categories + restaurant cards
  return (
    <div className="px-4 pt-6 pb-24 space-y-5">
      <SkelLine className="h-11 w-full rounded-full" />
      <div className="flex gap-3 overflow-hidden">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex flex-col items-center gap-2 shrink-0">
            <div className="shimmer-block h-14 w-14 rounded-full" />
            <SkelLine className="h-2.5 w-12" />
          </div>
        ))}
      </div>
      <SkelLine className="h-32 w-full rounded-2xl" />
      <SkelLine className="h-5 w-1/3" />
      <div className="space-y-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-2">
            <div className="shimmer-block h-36 w-full rounded-2xl" />
            <SkelLine className="h-4 w-2/3" />
            <SkelLine className="h-3 w-1/3" />
          </div>
        ))}
      </div>
    </div>
  );
}
