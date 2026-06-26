import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

describe("homepage ordering resilience", () => {
  it("places instant-delivery orders with the authenticated user client instead of a missing service-role client", () => {
    const src = read("src/lib/orders.functions.ts");
    expect(src).toMatch(/const supabase = context\.supabase/);
    expect(src).not.toMatch(/supabaseAdmin/);
    expect(src).not.toMatch(/SUPABASE_SERVICE_ROLE_KEY/);
  });

  it("does not read the restricted chefs table while a customer is confirming an order", () => {
    const src = read("src/lib/orders.functions.ts");
    expect(src).toMatch(/\.from\("chefs_public"\)/);
    expect(src).not.toMatch(/\.from\("chefs"\)/);
  });

  it("loads the Orders screen through the public chef view and normalizes cached rows safely", () => {
    const src = read("src/lib/data.ts");
    expect(src).toMatch(/chef:chefs_public\(name, bkash_number, area, user_id, lat, lng\)/);
    expect(src).toMatch(/rider:assigned_rider_public\(\*\)/);
    expect(src).toMatch(/function normalizeCustomerOrders/);
    expect(src).toMatch(/order_groups: groups\.map/);
  });
});