import { useRef, useEffect, useState, ReactNode } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useNavLoader, stopNavLoader, startNavLoader } from "@/lib/nav-loader";

const TAB_ORDER = ["/", "/offers", "/catering", "/orders", "/account"] as const;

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

// All tabs switch instantly — no first-visit loader delay.
const visitedTabs = new Set<string>(["/", "/offers", "/catering", "/orders", "/account"]);

export function TabSwipeLayout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const currentIdx = tabIndex(location.pathname);
  const isTabRoute = currentIdx !== -1;
  const navLoader = useNavLoader();

  // Mark the very first tab a user lands on as visited (no loader for it).
  useEffect(() => {
    if (isTabRoute && visitedTabs.size === 0) {
      visitedTabs.add(location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Show overlay when a navigation begins toward an unvisited tab.
  // Mirrors the chef/rider pattern: ~280ms loader on first visit only.
  const [showLoader, setShowLoader] = useState(false);

  useEffect(() => {
    if (!navLoader.target) return;
    if (visitedTabs.has(navLoader.target)) {
      // Already visited — instant switch, no overlay.
      stopNavLoader();
      return;
    }
    setShowLoader(true);
    const t = window.setTimeout(() => {
      if (navLoader.target) visitedTabs.add(navLoader.target);
      setShowLoader(false);
      stopNavLoader();
    }, 280);
    return () => window.clearTimeout(t);
  }, [navLoader.target, navLoader.startedAt]);

  // Hard safety net.
  useEffect(() => {
    if (!showLoader) return;
    const t = window.setTimeout(() => {
      setShowLoader(false);
      stopNavLoader();
    }, 4000);
    return () => window.clearTimeout(t);
  }, [showLoader]);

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

  const prevIdxRef = useRef<number>(currentIdx);
  const [direction, setDirection] = useState<"left" | "right">("right");
  useEffect(() => {
    if (currentIdx === -1) return;
    if (currentIdx !== prevIdxRef.current) {
      setDirection(currentIdx > prevIdxRef.current ? "right" : "left");
      prevIdxRef.current = currentIdx;
    }
  }, [currentIdx]);

  const content = (
    <>
      {isTabRoute ? (
        <div
          key={location.pathname}
          className={direction === "right" ? "tab-slide-right" : "tab-slide-left"}
        >
          {children}
        </div>
      ) : (
        children
      )}
      {showLoader && <TabLoadingOverlay />}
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

// Mirrors the chef/rider loading overlay exactly.
function TabLoadingOverlay() {
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-background/70 backdrop-blur-sm animate-fade-in"
      aria-live="polite"
      aria-busy="true"
    >
      <Loader2 className="h-9 w-9 animate-spin text-leaf" strokeWidth={2.25} />
    </div>
  );
}
