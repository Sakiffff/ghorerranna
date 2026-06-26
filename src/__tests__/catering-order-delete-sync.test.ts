import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("catering order deletion sync", () => {
  const chefRoute = readFileSync(join(process.cwd(), "src/routes/chef.tsx"), "utf8");
  const adminCatering = readFileSync(join(process.cwd(), "src/components/admin-catering.tsx"), "utf8");
  const deleteFn = readFileSync(join(process.cwd(), "src/lib/plan-orders-delete.functions.ts"), "utf8");
  const realtimeMigration = readFileSync(
    join(process.cwd(), "supabase/migrations/20260626000735_66d26cea-b246-4d08-b235-e71297bba344.sql"),
    "utf8",
  );

  it("customer cancellation physically deletes the daily meal / bulk order row", () => {
    expect(deleteFn).toContain('from("daily_meal_orders")');
    expect(deleteFn).toMatch(/\.delete\(\)\s*\.eq\("id",\s*data\.orderId\)/s);
    expect(deleteFn).toContain("supabaseAdmin");
  });

  it("chef order screen reloads when a catering order is deleted anywhere", () => {
    expect(chefRoute).toContain('event: "DELETE", schema: "public", table: "daily_meal_orders"');
    expect(chefRoute).toContain("DELETE events can be missing the chef_id payload");
    expect(chefRoute).toContain('window.addEventListener("focus", refresh)');
    expect(chefRoute).toContain('document.addEventListener("visibilitychange", refreshWhenVisible)');
    expect(chefRoute).toContain("window.setInterval(refreshWhenVisible, 15000)");
  });

  it("daily meal orders are published to realtime for cross-device removal", () => {
    expect(realtimeMigration).toContain("ALTER PUBLICATION supabase_realtime ADD TABLE public.daily_meal_orders");
  });

  it("admin payment review also refreshes when catering orders change", () => {
    expect(adminCatering).toContain('event: "*", schema: "public", table: "daily_meal_orders"');
    expect(adminCatering).toContain('window.addEventListener("focus", refresh)');
    expect(adminCatering).toContain("window.setInterval(refreshWhenVisible, 15000)");
  });
});