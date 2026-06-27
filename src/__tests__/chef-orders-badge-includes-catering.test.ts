import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const src = readFileSync(resolve(process.cwd(), "src/routes/chef.tsx"), "utf8");

describe("chef Orders tab badge", () => {
  it("counts pending catering / daily meal plan orders for this chef", () => {
    expect(src).toMatch(/from\("daily_meal_orders"\)[\s\S]{0,200}\.eq\("chef_id", chef\.id\)[\s\S]{0,80}\.eq\("status", "pending"\)/);
  });

  it("adds the pending plan count to the live order badge", () => {
    expect(src).toMatch(/ordersBadge = active\.length \+ pendingPlanCount/);
  });

  it("subscribes to realtime changes so the badge updates instantly", () => {
    expect(src).toMatch(/chef-pending-plan-\$\{chef\.id\}/);
    expect(src).toMatch(/event: "INSERT"[\s\S]{0,80}table: "daily_meal_orders"/);
  });
});
