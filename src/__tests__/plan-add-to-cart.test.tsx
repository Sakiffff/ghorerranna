// @vitest-environment happy-dom
import { describe, it, expect, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import React from "react";
import { CartProvider, useCart } from "@/lib/cart";

const wrapper = ({ children }: { children: React.ReactNode }) =>
  React.createElement(CartProvider, null, children);

beforeEach(() => {
  window.localStorage.clear();
});

describe("30 day plan → cart (instead of direct order)", () => {
  it("addPlan() adds a plan to the cart and reflects in totals/count", () => {
    const { result } = renderHook(() => useCart(), { wrapper });

    act(() => {
      result.current.addPlan({
        planId: "plan-1",
        chefId: "chef-1",
        chefName: "Onisha Sweet & Spicy",
        title: "Veg + Rice 30 day plan",
        description: "Daily veg & rice",
        priceTotal: 10000,
        durationDays: 30,
        preferredTime: "13:00",
        preferredDays: ["Mon", "Tue", "Wed", "Thu", "Fri"],
        autoRenew: false,
        notes: null,
      });
    });

    expect(result.current.planItems).toHaveLength(1);
    expect(result.current.planItems[0].planId).toBe("plan-1");
    expect(result.current.planTotal).toBe(10000);
    expect(result.current.grandTotal).toBe(10000);
    expect(result.current.cartCount).toBe(1);
    // food cart untouched
    expect(result.current.cart).toEqual([]);
    expect(result.current.cartTotal).toBe(0);
  });

  it("rejects adding the same plan twice", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    const payload = {
      planId: "plan-1", chefId: "c", chefName: "C", title: "T",
      description: "D", priceTotal: 100, durationDays: 30,
      preferredTime: "12:00", preferredDays: ["Mon"], autoRenew: false, notes: null,
    };
    act(() => { result.current.addPlan(payload); });
    act(() => { result.current.addPlan(payload); });
    expect(result.current.planItems).toHaveLength(1);
  });

  it("removePlan() removes the plan", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => {
      result.current.addPlan({
        planId: "plan-x", chefId: "c", chefName: "C", title: "T",
        description: "D", priceTotal: 5000, durationDays: 30,
        preferredTime: "12:00", preferredDays: ["Mon"], autoRenew: true, notes: null,
      });
    });
    const id = result.current.planItems[0].id;
    act(() => { result.current.removePlan(id); });
    expect(result.current.planItems).toEqual([]);
    expect(result.current.planTotal).toBe(0);
  });

  it("clear() wipes both food cart and plan cart from state & storage", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => {
      result.current.addPlan({
        planId: "plan-y", chefId: "c", chefName: "C", title: "T",
        description: "D", priceTotal: 1, durationDays: 30,
        preferredTime: "12:00", preferredDays: ["Mon"], autoRenew: false, notes: null,
      });
    });
    expect(window.localStorage.getItem("gr_plan_cart_v1")).toContain("plan-y");
    act(() => { result.current.clear(); });
    expect(result.current.planItems).toEqual([]);
    const stored = window.localStorage.getItem("gr_plan_cart_v1");
    expect(stored === null || stored === "[]").toBe(true);
  });

  it("plan cart persists across CartProvider remount", () => {
    const first = renderHook(() => useCart(), { wrapper });
    act(() => {
      first.result.current.addPlan({
        planId: "plan-z", chefId: "c", chefName: "C", title: "T",
        description: "D", priceTotal: 7777, durationDays: 30,
        preferredTime: "13:00", preferredDays: ["Mon"], autoRenew: false, notes: null,
      });
    });

    const second = renderHook(() => useCart(), { wrapper });
    expect(second.result.current.planItems).toHaveLength(1);
    expect(second.result.current.planItems[0].planId).toBe("plan-z");
    expect(second.result.current.planTotal).toBe(7777);
  });
});
