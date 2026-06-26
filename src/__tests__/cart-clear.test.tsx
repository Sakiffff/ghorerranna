// @vitest-environment happy-dom
import { describe, it, expect, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import React from "react";
import { CartProvider, useCart } from "@/lib/cart";
import type { DishWithChef } from "@/lib/types";

const dish = {
  id: "d1",
  name: "Chingri Fry",
  price: 96,
  chef: { id: "c1", name: "Sakif Kitchen", open_now: true, next_open_at: null, area: "Dhaka" },
} as unknown as DishWithChef;

const wrapper = ({ children }: { children: React.ReactNode }) =>
  React.createElement(CartProvider, null, children);

beforeEach(() => {
  window.localStorage.clear();
});

describe("cart clear()", () => {
  it("empties cart state AND wipes localStorage immediately (for sync redirects)", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => {
      result.current.addToCart(dish);
    });
    expect(result.current.cartCount).toBe(1);
    expect(window.localStorage.getItem("gr_cart_v1")).toContain("d1");

    act(() => {
      result.current.clear();
    });

    expect(result.current.cart).toEqual([]);
    expect(result.current.cartCount).toBe(0);
    // Synchronous — must already be wiped before a navigation/reload could run
    const stored = window.localStorage.getItem("gr_cart_v1");
    expect(stored === null || stored === "[]").toBe(true);
  });

  it("a fresh CartProvider mounted after clear() loads an empty cart", () => {
    const first = renderHook(() => useCart(), { wrapper });
    act(() => {
      first.result.current.addToCart(dish);
    });
    act(() => {
      first.result.current.clear();
    });

    // Simulate a fresh page load / new provider mount
    const second = renderHook(() => useCart(), { wrapper });
    expect(second.result.current.cart).toEqual([]);
  });

  it("drops malformed persisted cart rows instead of crashing on mobile browsers", () => {
    window.localStorage.setItem(
      "gr_cart_v1",
      JSON.stringify([
        { dish: { id: "broken", name: "Old cached item", price: 100 }, qty: 1 },
        { dish, chef: dish.chef, qty: 2 },
      ]),
    );

    const { result } = renderHook(() => useCart(), { wrapper });

    expect(result.current.cart).toHaveLength(1);
    expect(result.current.cart[0].dish.id).toBe("d1");
    expect(result.current.cartCount).toBe(2);
  });
});
