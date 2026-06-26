import { createContext, useContext, useState, useCallback, useEffect, ReactNode } from "react";
import { toast } from "sonner";
import type { CartItem, DishWithChef, PlanCartItem } from "@/lib/types";
import { getAvailability, availabilityLabel } from "@/lib/availability";

const CART_STORAGE_KEY = "gr_cart_v1";
const PLAN_CART_STORAGE_KEY = "gr_plan_cart_v1";

function isValidCartItem(p: unknown): p is CartItem {
  if (!p || typeof p !== "object") return false;
  const item = p as Partial<CartItem>;
  return !!(
    item.dish &&
    item.chef &&
    typeof item.dish.id === "string" &&
    typeof item.dish.name === "string" &&
    Number.isFinite(Number(item.dish.price)) &&
    typeof item.chef.id === "string" &&
    typeof item.chef.name === "string" &&
    Number.isFinite(Number(item.qty)) &&
    Number(item.qty) > 0
  );
}

function loadCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidCartItem).map((p) => ({
      ...p,
      qty: Number(p.qty),
      dish: { ...p.dish, price: Number(p.dish.price) },
    }));
  } catch {
    return [];
  }
}

function loadPlanCart(): PlanCartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PLAN_CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((p) => p && (p.kind === "plan" || p.kind === "bulk") && p.planId && typeof p.priceTotal === "number");
  } catch {
    return [];
  }
}

type CartCtx = {
  cart: CartItem[];
  planItems: PlanCartItem[];
  cartCount: number;
  cartTotal: number;          // food only
  planTotal: number;
  grandTotal: number;         // food + plan
  hydrated: boolean;
  addToCart: (d: DishWithChef, qty?: number) => boolean;
  updateQty: (id: string, delta: number) => void;
  removeItem: (id: string) => void;
  addPlan: (p: Omit<PlanCartItem, "id" | "kind"> & { kind?: "plan" | "bulk" }) => boolean;
  removePlan: (id: string) => void;
  clear: () => void;
};

const Ctx = createContext<CartCtx | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [planItems, setPlanItems] = useState<PlanCartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setCart(loadCart());
    setPlanItems(loadPlanCart());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    try { window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart)); } catch { /* ignore */ }
  }, [cart, hydrated]);

  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    try { window.localStorage.setItem(PLAN_CART_STORAGE_KEY, JSON.stringify(planItems)); } catch { /* ignore */ }
  }, [planItems, hydrated]);

  const addToCart = useCallback((d: DishWithChef, qty = 1) => {
    if (!d?.id || !d?.chef?.id || !Number.isFinite(Number(d.price)) || !Number.isFinite(Number(qty)) || qty <= 0) {
      toast.error("Couldn't add this item. Please refresh and try again.");
      return false;
    }
    const av = getAvailability(d.chef);
    if (av.state === "closed") {
      toast.error(`${d.chef.name} is not accepting orders right now`, {
        description: availabilityLabel(av),
      });
      return false;
    }
    setCart((prev) => {
      const safePrev = prev.filter(isValidCartItem);
      const ex = safePrev.find((p) => p.dish.id === d.id);
      if (ex) return safePrev.map((p) => (p.dish.id === d.id ? { ...p, qty: p.qty + qty } : p));
      return [...safePrev, { dish: d, chef: d.chef, qty }];
    });
    toast.success(`${d.name} added to cart`, { description: `by ${d.chef.name}` });
    return true;
  }, []);

  const updateQty = useCallback((id: string, delta: number) => {
    setCart((prev) =>
      prev
        .filter(isValidCartItem)
        .map((p) => (p.dish.id === id ? { ...p, qty: p.qty + delta } : p))
        .filter((p) => p.qty > 0),
    );
  }, []);

  const removeItem = useCallback((id: string) => {
    setCart((prev) => prev.filter(isValidCartItem).filter((p) => p.dish.id !== id));
  }, []);

  const addPlan = useCallback((p: Omit<PlanCartItem, "id" | "kind"> & { kind?: "plan" | "bulk" }) => {
    let added = false;
    const kind = p.kind ?? "plan";
    setPlanItems((prev) => {
      if (prev.some((x) => x.planId === p.planId)) {
        toast.error(kind === "bulk" ? "This bulk order is already in your cart" : "This plan is already in your cart");
        return prev;
      }
      const id = (globalThis.crypto?.randomUUID?.() ?? `plan_${Date.now()}_${Math.random().toString(36).slice(2,8)}`);
      added = true;
      return [...prev, { ...p, id, kind }];
    });
    if (added) {
      toast.success(`${p.title} added to cart`, {
        description: kind === "bulk" ? `Bulk order by ${p.chefName}` : `30 day plan by ${p.chefName}`,
      });
    }
    return added;
  }, []);

  const removePlan = useCallback((id: string) => {
    setPlanItems((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const clear = useCallback(() => {
    setCart([]);
    setPlanItems([]);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(CART_STORAGE_KEY);
        window.localStorage.removeItem(PLAN_CART_STORAGE_KEY);
      } catch { /* ignore */ }
    }
  }, []);

  const safeCart = cart.filter(isValidCartItem);
  const cartCount = safeCart.reduce((s, c) => s + c.qty, 0) + planItems.length;
  const cartTotal = safeCart.reduce((s, c) => s + c.qty * Number(c.dish.price), 0);
  const planTotal = planItems.reduce((s, p) => s + p.priceTotal, 0);
  const grandTotal = cartTotal + planTotal;

  return (
    <Ctx.Provider value={{
      cart: safeCart, planItems, cartCount, cartTotal, planTotal, grandTotal, hydrated,
      addToCart, updateQty, removeItem, addPlan, removePlan, clear,
    }}>
      {children}
    </Ctx.Provider>
  );
}

export function useCart() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCart must be inside CartProvider");
  return v;
}
