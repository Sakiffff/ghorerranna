import { useRef, useEffect, useState, ReactNode } from "react";
import { useLocation, useNavigate, useRouterState } from "@tanstack/react-router";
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

  const routerState = useRouterState();
  const pendingPath = routerState.location.pathname;
  const isPending = routerState.status === "pending";
  const targetIsTab = tabIndex(pendingPath) !== -1;
  const targetVisited = visited.current.has(pendingPath);
  // Only show indicators on the first ever load of a tab.
  const showIndicator = isPending && targetIsTab && !targetVisited;

  // Mark a tab as visited once it has actually rendered.
  useEffect(() => {
    if (isTabRoute && routerState.status === "idle") {
      visited.current.add(location.pathname);
    }
  }, [location.pathname, routerState.status, isTabRoute]);

  // Delay the skeleton overlay so fast loads never flash it.
  useEffect(() => {
    if (!showIndicator) {
      setShowSkeleton(false);
      return;
    }
    const t = window.setTimeout(() => setShowSkeleton(true), 220);
    return () => window.clearTimeout(t);
  }, [showIndicator, pendingPath]);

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

/** Branded animated loading screen — only appears if the load takes >220ms. */
function TabPendingSkeleton({ path }: { path: string }) {
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background/85 backdrop-blur-md animate-fade-in"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="scale-90">
        <FryingLoader size={160} />
      </div>
      <p className="mt-6 font-display text-base font-semibold text-cocoa/80">
        {loadingLabel(path)}
      </p>
      <div className="mt-4 flex gap-1.5">
        <span className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: "0ms" }} />
        <span className="w-2 h-2 rounded-full bg-mango animate-bounce" style={{ animationDelay: "120ms" }} />
        <span className="w-2 h-2 rounded-full bg-turmeric animate-bounce" style={{ animationDelay: "240ms" }} />
      </div>
    </div>
  );
}

function loadingLabel(path: string) {
  if (path.startsWith("/orders")) return "Plating up your orders…";
  if (path.startsWith("/account")) return "Setting your table…";
  if (path.startsWith("/cart")) return "Wrapping your cart…";
  if (path.startsWith("/offers")) return "Picking today's deals…";
  return "Warming the karai…";
}
