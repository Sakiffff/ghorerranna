// @vitest-environment happy-dom
import { describe, it, expect, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import React from "react";
import { CartProvider, useCart } from "@/lib/cart";
import type { DishWithChef } from "@/lib/types";

const partnerDish = {
  id: "p1",
  name: "Beef Tehari",
  price: 250,
  photo_url: null,
  chef: { id: "c1", name: "Partner Kitchen", chef_type: "partner", open_now: true, next_open_at: null, area: "Dhaka" },
} as unknown as DishWithChef;

const discoverDish = {
  id: "d1",
  name: "Discover Biryani",
  price: 300,
  photo_url: "http://img/x.jpg",
  chef: { id: "c2", name: "Discover Kitchen", chef_type: "discover", open_now: true, next_open_at: null, area: "Uttara" },
} as unknown as DishWithChef;

const wrapper = ({ children }: { children: React.ReactNode }) =>
  React.createElement(CartProvider, null, children);

beforeEach(() => window.localStorage.clear());

describe("request cart (Discover items)", () => {
  it("adds discover items to a separate request basket", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => { result.current.addRequest(discoverDish); });
    expect(result.current.requestItems).toHaveLength(1);
    expect(result.current.requestItems[0].dishName).toBe("Discover Biryani");
    expect(result.current.cart).toEqual([]);
    expect(result.current.cartCount).toBe(1);
  });

  it("blocks adding a normal item while request items are present", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => { result.current.addRequest(discoverDish); });
    let ok = true;
    act(() => { ok = result.current.addToCart(partnerDish); });
    expect(ok).toBe(false);
    expect(result.current.cart).toEqual([]);
  });

  it("blocks requesting while normal items are present", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => { result.current.addToCart(partnerDish); });
    let ok = true;
    act(() => { ok = result.current.addRequest(discoverDish); });
    expect(ok).toBe(false);
    expect(result.current.requestItems).toEqual([]);
  });

  it("qty updates, removal, persistence and clear work", () => {
    const first = renderHook(() => useCart(), { wrapper });
    act(() => { first.result.current.addRequest(discoverDish); });
    act(() => { first.result.current.updateRequestQty(first.result.current.requestItems[0].id, 1); });
    expect(first.result.current.requestItems[0].qty).toBe(2);
    expect(first.result.current.cartCount).toBe(2);

    const second = renderHook(() => useCart(), { wrapper });
    expect(second.result.current.requestItems).toHaveLength(1);

    act(() => { second.result.current.clear(); });
    expect(second.result.current.requestItems).toEqual([]);
    const stored = window.localStorage.getItem("gr_request_cart_v1");
    expect(stored === null || stored === "[]").toBe(true);
  });
});
