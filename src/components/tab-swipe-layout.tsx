import { useEffect, useRef, useState, ReactNode } from "react";
import { useLocation, useNavigate } from "@tanstack/react-router";

const TAB_ORDER = ["/", "/offers", "/cart", "/orders", "/account"] as const;

function tabIndex(pathname: string): number {
  if (pathname === "/") return 0;
  const i = TAB_ORDER.findIndex((t) => t !== "/" && pathname.startsWith(t));
  return i;
}

export function TabSwipeLayout({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const currentIdx = tabIndex(location.pathname);
  const isTabRoute = currentIdx !== -1;

  const prevIdxRef = useRef<number>(currentIdx);
  const [animKey, setAnimKey] = useState(0);
  const [direction, setDirection] = useState<"left" | "right" | null>(null);

  useEffect(() => {
    if (!isTabRoute) {
      prevIdxRef.current = currentIdx;
      return;
    }
    const prev = prevIdxRef.current;
    if (prev !== currentIdx && prev !== -1) {
      setDirection(currentIdx > prev ? "right" : "left");
      setAnimKey((k) => k + 1);
    }
    prevIdxRef.current = currentIdx;
  }, [currentIdx, isTabRoute]);

  // Touch swipe handling
  const startX = useRef<number | null>(null);
  const startY = useRef<number | null>(null);
  const swiping = useRef(false);

  const onTouchStart = (e: React.TouchEvent) => {
    if (!isTabRoute) return;
    const t = e.touches[0];
    startX.current = t.clientX;
    startY.current = t.clientY;
    swiping.current = false;
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (startX.current == null || startY.current == null) return;
    const t = e.touches[0];
    const dx = t.clientX - startX.current;
    const dy = t.clientY - startY.current;
    if (!swiping.current && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      swiping.current = true;
    }
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (startX.current == null) return;
    const endX = e.changedTouches[0].clientX;
    const dx = endX - startX.current;
    startX.current = null;
    startY.current = null;
    if (!swiping.current) return;
    const threshold = 60;
    if (Math.abs(dx) < threshold) return;
    // Edge-only swipe: ignore swipes that start away from edge if interfering w/ horizontal scrollers
    const idx = currentIdx;
    if (dx < 0 && idx < TAB_ORDER.length - 1) {
      navigate({ to: TAB_ORDER[idx + 1] });
    } else if (dx > 0 && idx > 0) {
      navigate({ to: TAB_ORDER[idx - 1] });
    }
  };

  if (!isTabRoute) return <>{children}</>;

  const animClass =
    direction === "right"
      ? "animate-tab-slide-in-right"
      : direction === "left"
      ? "animate-tab-slide-in-left"
      : "";

  return (
    <div
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      className="min-h-screen"
    >
      <div key={animKey} className={animClass} style={{ willChange: "transform, opacity" }}>
        {children}
      </div>
    </div>
  );
}
