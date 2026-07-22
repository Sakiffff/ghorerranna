import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

describe("admin plus button adds any dish to catering", () => {
  const index = readFileSync(join(process.cwd(), "src/routes/index.tsx"), "utf8");
  const cateringPlans = readFileSync(join(process.cwd(), "src/components/chef-catering-plans.tsx"), "utf8");

  it("gates admin plus button on the specific admin email", () => {
    expect(index).toContain('"officialshadmanmohammadsakif@gmail.com"');
    expect(index).toMatch(/isSuperAdmin\s*=/);
  });

  it("renders a plus button on dish cards for the super admin", () => {
    expect(index).toContain('data-testid="admin-add-catering"');
    expect(index).toContain("onAdminAddCatering");
  });

  it("reuses the chef catering dialogs with a preselected dish", () => {
    expect(cateringPlans).toContain("export function CateringItemDialog");
    expect(cateringPlans).toContain("export function MealPlanDialog");
    expect(cateringPlans).toContain("preselectedDish");
    expect(index).toContain("CateringItemDialog");
    expect(index).toContain("MealPlanDialog");
    expect(index).toContain("preselectedDish={chefDish}");
  });

  it("targets the dish's chef so the item appears as if the chef added it", () => {
    // chef_id used in insert comes from the chefId prop; admin passes dish.chef.id
    expect(index).toMatch(/chefId=\{dish\.chef\.id\}/);
    expect(cateringPlans).toMatch(/insert\(\{\s*chef_id:\s*chefId/);
  });
});
