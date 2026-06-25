import { useNavigate, useLocation } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useCart } from "@/lib/cart";
import { supabase } from "@/integrations/supabase/client";
import { MobileTabBar } from "@/components/mobile-tab-bar";
import { startNavLoader } from "@/lib/nav-loader";

export function GlobalTabBar() {
  const navigate = useNavigate();
  const loc = useLocation();
  const { user, loading: authLoading } = useAuth();
  const { cartCount } = useCart();
  const [unread, setUnread] = useState(0);
  const [ordersCount, setOrdersCount] = useState(0);
  const [pendingAuthPath, setPendingAuthPath] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.id) {
      setUnread(0);
      setOrdersCount(0);
      return;
    }
    let active = true;
    const refresh = async () => {
      const seenKey = `ghorer:contact-seen:${user.id}`;
      let lastSeen = 0;
      try { lastSeen = Number(localStorage.getItem(seenKey) || 0); } catch { /* ignore */ }
      const sinceIso = new Date(lastSeen || 0).toISOString();
      const [{ count: u }, { data: activeGroups }] = await Promise.all([
        supabase
          .from("disputes")
          .select("id", { count: "exact", head: true })
          .eq("customer_id", user.id)
          .not("admin_replied_at", "is", null)
          .gt("admin_replied_at", sinceIso),
        supabase.from("order_groups").select("order_id, orders!inner(customer_id)").eq("orders.customer_id", user.id).neq("status", "Delivered"),
      ]);
      if (active) {
        setUnread(u ?? 0);
        const uniq = new Set((activeGroups ?? []).map((g: { order_id: string }) => g.order_id));
        setOrdersCount(uniq.size);
      }
    };
    refresh();
    const onSeen = () => refresh();
    window.addEventListener("ghorer:contact-seen", onSeen);
    return () => { active = false; window.removeEventListener("ghorer:contact-seen", onSeen); };
  }, [user?.id, loc.pathname]);

  // Hide on auth & admin & rider routes
  const hidden = ["/auth", "/admin", "/rider", "/chef", "/checkout"].some((p) => loc.pathname.startsWith(p));
  if (hidden) return null;

  const path = loc.pathname;
  const isCart = path.startsWith("/cart");
  const active: "home" | "offers" | "catering" | "orders" | "account" | "cart" | null =
    path.startsWith("/offers") ? "offers"
    : path.startsWith("/catering") ? "catering"
    : path.startsWith("/orders") ? "orders"
    : path.startsWith("/account") ? "account"
    : isCart ? "cart"
    : path === "/" ? "home"
    : null;

  useEffect(() => {
    if (!pendingAuthPath || authLoading) return;
    const target = pendingAuthPath;
    setPendingAuthPath(null);
    navigate({ to: user ? target : "/auth" });
  }, [pendingAuthPath, authLoading, user, navigate]);

  const requireAuth = (target: string) => {
    if (authLoading) {
      setPendingAuthPath(target);
      startNavLoader(target);
      return false;
    }
    if (!user) {
      navigate({ to: "/auth" });
      return false;
    }
    return true;
  };

  const go = (to: string) => {
    if (loc.pathname === to) return;
    navigate({ to });
  };

  return (
    <MobileTabBar
      active={active}
      cartCount={cartCount}
      ordersBadge={user ? ordersCount : 0}
      unreadCount={user ? unread : 0}
      onHome={() => {
        if (path === "/") {
          window.scrollTo({ top: 0, behavior: "smooth" });
          return;
        }
        go("/");
        // Override TanStack scrollRestoration so Home always lands at the top.
        // Two RAFs ensures we run after the router restores the previous scroll.
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            window.scrollTo({ top: 0, behavior: "auto" });
          });
        });
      }}
      onOffers={() => go("/offers")}
      onCatering={() => go("/catering")}
      onCart={() => go("/cart")}
      onOrders={() => requireAuth("/orders") && go("/orders")}
      onAccount={() => requireAuth("/account") && go("/account")}
    />
  );
}
