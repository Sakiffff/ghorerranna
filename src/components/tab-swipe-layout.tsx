import { useRef, ReactNode } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";

const TAB_ORDER = ["/", "/offers", "/cart", "/orders", "/account"] as const;

// Tunable gesture settings — adjust here to make swipes feel consistent across devices.
export const SWIPE_CONFIG = {
  // Minimum horizontal travel (px) before we commit to navigating to the next/prev tab.
  commitDistance: 60,
  // Minimum horizontal travel (px) before we even start considering it a swipe.
  activationDistance: 12,
  // Vertical travel (px) above which we treat the gesture as a vertical scroll instead.
  verticalCancelDistance: 12,
  // |dx| must exceed |dy| * angleRatio for the gesture to count as horizontal.
  // 1.0 = 45°, higher = stricter (more horizontal required). 1.4 ≈ 35°.
  angleRatio: 1.4,
  // Minimum velocity (px/ms) that lets a short swipe still commit (flick).
  flickVelocity: 0.5,
};

function tabIndex(pathname: string): number {
  if (pathname === "/") return 0;
  return TAB_ORDER.findIndex((t) => t !== "/" && pathname.startsWith(t));
}

// Walk up from the touch target; if any ancestor is horizontally scrollable
// AND not already at its scroll edge in the swipe direction, treat the gesture
// as content scrolling, not a tab swipe.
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

  if (!isTabRoute) return <>{children}</>;

  return (
    <div
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      className="min-h-screen"
    >
      {children}
    </div>
  );
}
