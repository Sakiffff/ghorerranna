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

  // Hide overlay once the destination route reports it is fully ready
  // (mounted + first data fetch settled), with a minimum visible time so
  // the spinner doesn't pop in/out on instant navigations.
  useEffect(() => {
    if (!navLoader.target) return;
    const arrived = location.pathname === navLoader.target && routerState.status === "idle";
    const reported = navLoader.readyFor === navLoader.target;
    if (!arrived || !reported) return;
    const elapsed = Date.now() - navLoader.startedAt;
    const remaining = Math.max(0, 350 - elapsed);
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
  }, [location.pathname, routerState.status, navLoader.target, navLoader.startedAt, navLoader.readyFor]);

  // Safety net: never stick longer than 10s even if a route forgets to report.
  useEffect(() => {
    if (!navLoader.target) return;
    const t = window.setTimeout(() => stopNavLoader(), 10000);
    return () => window.clearTimeout(t);
  }, [navLoader.target, navLoader.startedAt]);

  // Stays up while the store has a target — only the effect above clears it.
  const showSkeleton = !!navLoader.target;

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
      {showSkeleton && <TabPendingSkeleton />}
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

function TabPendingSkeleton() {
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-background/80 backdrop-blur-sm animate-fade-in"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="h-8 w-8 rounded-full border-2 border-foreground/15 border-t-primary animate-spin" />
    </div>
  );
}
