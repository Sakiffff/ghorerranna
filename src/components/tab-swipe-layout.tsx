import { useRef, useEffect, useState, ReactNode } from "react";
import { useLocation, useNavigate, useRouterState } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { FryingLoader } from "@/components/branded-loader";

const TAB_ORDER = ["/", "/offers", "/cart", "/orders", "/account"] as const;

// Tunable gesture settings — adjust here to make swipes feel consistent across devices.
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

  // Track which tab paths have been loaded at least once.
  const visited = useRef<Set<string>>(new Set());
  // Show a delayed skeleton only if pending lasts long enough.
  const [showSkeleton, setShowSkeleton] = useState(false);

  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  const routerState = useRouterState();
  const pendingPath = routerState.location.pathname;
  const isPending = routerState.status === "pending";
  const targetIsTab = tabIndex(pendingPath) !== -1;
  // Show indicators on every navigation so users always get feedback during transitions.
  const showIndicator =
    mounted && isPending && pendingPath !== location.pathname;

  // Mark a tab as visited once it has actually rendered.
  useEffect(() => {
    if (isTabRoute && routerState.status === "idle") {
      visited.current.add(location.pathname);
    }
  }, [location.pathname, routerState.status, isTabRoute]);

  // Show full-screen branded loader immediately on any navigation, and enforce
  // a minimum visible duration so quick tab swaps still flash the loader.
  const hideTimer = useRef<number | null>(null);
  const shownAt = useRef<number>(0);
  useEffect(() => {
    if (showIndicator) {
      if (hideTimer.current) {
        window.clearTimeout(hideTimer.current);
        hideTimer.current = null;
      }
      if (!showSkeleton) {
        shownAt.current = Date.now();
        setShowSkeleton(true);
      }
    } else if (showSkeleton) {
      const elapsed = Date.now() - shownAt.current;
      const remaining = Math.max(0, 450 - elapsed);
      hideTimer.current = window.setTimeout(() => {
        setShowSkeleton(false);
        hideTimer.current = null;
      }, remaining);
    }
    return () => {
      if (hideTimer.current) {
        window.clearTimeout(hideTimer.current);
        hideTimer.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showIndicator]);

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
      navigate({ to: TAB_ORDER[idx + 1] });
    } else if (dx > 0 && idx > 0) {
      navigate({ to: TAB_ORDER[idx - 1] });
    }
  };

  if (!isTabRoute) {
    return (
      <>
        {showIndicator && <TabTopProgress />}
        {children}
        {showIndicator && showSkeleton && <TabPendingSkeleton path={pendingPath} />}
      </>
    );
  }

  return (
    <div
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      className="min-h-screen"
    >
      {showIndicator && <TabTopProgress />}
      {children}
      {showIndicator && showSkeleton && <TabPendingSkeleton path={pendingPath} />}
    </div>
  );
}

/** Slim animated progress bar at the very top — feels snappy, never blocks UI. */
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

/** Full-screen branded loading overlay for non-tab navigations. */
function TabPendingSkeleton({ path: _path }: { path: string }) {
  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-background animate-fade-in"
      aria-live="polite"
      aria-busy="true"
    >
      <FryingLoader size={140} />
      <p className="mt-6 font-display text-base text-cocoa/80">Just a moment…</p>
    </div>
  );
}
