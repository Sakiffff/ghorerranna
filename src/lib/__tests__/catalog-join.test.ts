// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";

// Mock supabase client. The bug we're regressing: when dishes were fetched
// with `.select("*, chef:chefs!inner(*)")`, RLS on the `chefs` base table
// (owner/admin-only SELECT) filtered out every dish for normal customers, so
// every kitchen showed "Menu (0)". The fix joins from `chefs_public` view
// client-side, so customers see dishes even though they cannot SELECT from
// the base `chefs` table.

type FromCall = { table: string; query: string };
const calls: FromCall[] = [];

vi.mock("@/integrations/supabase/client", () => {
  const dishRows = [
    { id: "d1", chef_id: "c1", name: "Cake", price: 700, is_available: true },
    { id: "d2", chef_id: "c1", name: "Brownie", price: 800, is_available: true },
    { id: "d3", chef_id: "ghost", name: "Orphan", price: 100, is_available: true },
  ];
  const publicChefs = [
    { id: "c1", name: "Nushrats cake shop", area: "Tongi", rating: 0, rating_count: 0 },
  ];

  function makeChain(table: string) {
    let lastQuery = "";
    const chain: Record<string, unknown> = {
      select(q: string) {
        lastQuery = q;
        calls.push({ table, query: q });
        return chain;
      },
      eq() { return chain; },
      gt() { return chain; },
      order() {
        if (table === "dishes") return Promise.resolve({ data: dishRows, error: null });
        if (table === "chefs_public") return Promise.resolve({ data: publicChefs, error: null });
        return Promise.resolve({ data: [], error: null });
      },
      then(onFulfilled: (v: { data: unknown[]; error: null }) => unknown) {
        // For the offers query (no .order() call)
        return Promise.resolve({ data: [], error: null }).then(onFulfilled);
      },
    };
    void lastQuery;
    return chain;
  }

  return {
    supabase: {
      from(table: string) { return makeChain(table); },
      channel() {
        return {
          on() { return this; },
          subscribe() { return this; },
        };
      },
      removeChannel() {},
    },
  };
});

beforeEach(() => { calls.length = 0; });

describe("useCatalog", () => {
  it("does NOT inner-join chefs base table (would 0-out for customers under RLS)", async () => {
    const { useCatalog } = await import("../data");
    const { result } = renderHook(() => useCatalog());
    await waitFor(() => expect(result.current.loading).toBe(false));
    const dishCall = calls.find((c) => c.table === "dishes");
    expect(dishCall?.query ?? "").not.toMatch(/chefs!inner/);
  });

  it("attaches chef from chefs_public so customers see dishes", async () => {
    const { useCatalog } = await import("../data");
    const { result } = renderHook(() => useCatalog());
    await waitFor(() => expect(result.current.dishes.length).toBeGreaterThan(0));
    // Two dishes belong to a known public chef; the orphan dish is dropped.
    expect(result.current.dishes).toHaveLength(2);
    expect(result.current.dishes[0].chef.name).toBe("Nushrats cake shop");
  });
});
