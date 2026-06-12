import { createContext, useContext, useState, useCallback, useEffect, ReactNode } from "react";
import { toast } from "sonner";
import type { CartItem, DishWithChef } from "@/lib/types";
import { getAvailability, availabilityLabel } from "@/lib/availability";

const CART_STORAGE_KEY = "gr_cart_v1";

function loadCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (p) => p && p.dish && p.chef && typeof p.qty === "number" && p.qty > 0,
    );
  } catch {
    return [];
  }
}

type CartCtx = {
  cart: CartItem[];
  cartCount: number;
  cartTotal: number;
  hydrated: boolean;
  addToCart: (d: DishWithChef, qty?: number) => boolean;
  updateQty: (id: string, delta: number) => void;
  removeItem: (id: string) => void;
  clear: () => void;
};

const Ctx = createContext<CartCtx | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate from localStorage after mount (avoid SSR mismatch)
  useEffect(() => {
    setCart(loadCart());
    setHydrated(true);
  }, []);

  // Persist on every change (after hydration)
  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      /* quota or privacy mode — ignore */
    }
  }, [cart, hydrated]);

  const addToCart = useCallback((d: DishWithChef, qty = 1) => {
    const av = getAvailability(d.chef);
    if (av.state === "closed") {
      toast.error(`${d.chef.name} is not accepting orders right now`, {
        description: availabilityLabel(av),
      });
      return false;
    }
    setCart((prev) => {
      const ex = prev.find((p) => p.dish.id === d.id);
      if (ex) return prev.map((p) => (p.dish.id === d.id ? { ...p, qty: p.qty + qty } : p));
      return [...prev, { dish: d, chef: d.chef, qty }];
    });
    toast.success(`${d.name} added to cart`, { description: `by ${d.chef.name}` });
    return true;
  }, []);

  const updateQty = useCallback((id: string, delta: number) => {
    setCart((prev) =>
      prev.map((p) => (p.dish.id === id ? { ...p, qty: p.qty + delta } : p)).filter((p) => p.qty > 0),
    );
  }, []);

  const removeItem = useCallback((id: string) => {
    setCart((prev) => prev.filter((p) => p.dish.id !== id));
  }, []);

  const clear = useCallback(() => {
    setCart([]);
    // Persist immediately — don't wait for the effect, in case the caller
    // navigates / reloads synchronously after clear().
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(CART_STORAGE_KEY);
      } catch {
        /* ignore */
      }
    }
  }, []);

  const cartCount = cart.reduce((s, c) => s + c.qty, 0);
  const cartTotal = cart.reduce((s, c) => s + c.qty * c.dish.price, 0);

  return (
    <Ctx.Provider value={{ cart, cartCount, cartTotal, hydrated, addToCart, updateQty, removeItem, clear }}>
      {children}
    </Ctx.Provider>
  );
}

export function useCart() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCart must be inside CartProvider");
  return v;
}
