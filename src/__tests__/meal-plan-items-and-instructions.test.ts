// @vitest-environment happy-dom
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { derivePlanItemsFromDescription, getVisiblePlanItems, normalizePlanItems } from "@/lib/meal-plan-items";

const cateringRoute = readFileSync(resolve(__dirname, "../routes/catering.tsx"), "utf-8");
const chefEditor = readFileSync(resolve(__dirname, "../components/chef-catering-plans.tsx"), "utf-8");

describe("Meal plans: chef editor enhancements", () => {
  it("chef editor selects new schema fields when loading plans", () => {
    expect(chefEditor).toMatch(/from\("chef_meal_plans"\)\s*\.select\("\*"\)/);
  });

  it("chef editor exposes cover photo upload", () => {
    expect(chefEditor).toMatch(/ImagePlus/);
    expect(chefEditor).toMatch(/uploadImage\("dish-photos"/);
    expect(chefEditor).toMatch(/Cover photo/i);
  });

  it("chef editor exposes cuisine and items list", () => {
    expect(chefEditor).toMatch(/Cuisine/);
    expect(chefEditor).toMatch(/What it includes/);
    expect(chefEditor).toMatch(/Add from existing items/);
    expect(chefEditor).toMatch(/Add item/);
  });

  it("chef editor includes a dish picker pulling from instant delivery dishes", () => {
    expect(chefEditor).toMatch(/DishPickerDialog/);
    expect(chefEditor).toMatch(/from\("dishes"\)/);
  });

  it("chef editor save payload writes photo_url, cuisine, and items", () => {
    expect(chefEditor).toMatch(/photo_url:\s*photoUrl/);
    expect(chefEditor).toMatch(/cuisine:\s*cuisine\.trim\(\)/);
    expect(chefEditor).toMatch(/items:\s*cleanItems/);
  });
});

describe("Meal plans: customer-facing dialog", () => {
  it("loads new schema fields for the customer plan list", () => {
    expect(cateringRoute).toMatch(/photo_url,cuisine,items/);
  });

  it('renders a "What it includes" section', () => {
    expect(cateringRoute).toMatch(/What it includes/);
  });

  it("shows a clearly labeled instructions-for-the-chef field", () => {
    expect(cateringRoute).toMatch(/Instructions for the chef/i);
    expect(cateringRoute).toMatch(/data-testid="plan-chef-instructions"/);
    expect(cateringRoute).toMatch(/alternate meats and veggies/i);
  });

  it("passes the typed note into addPlan as notes", () => {
    expect(cateringRoute).toMatch(/notes:\s*notes\.trim\(\)\s*\|\|\s*null/);
  });
});

describe("Meal plans: cover image does not overlap items", () => {
  it("cover image uses non-absolute layout so following content cannot slip behind", () => {
    const src = readFileSync(resolve(__dirname, "../routes/catering.tsx"), "utf-8");
    // Find the OrderPlanDialog cover img and ensure it's a normal block image, not absolutely positioned.
    expect(src).toMatch(/data-testid="plan-cover-image"[^]*?className="block h-full w-full object-cover"/);
    expect(src).not.toMatch(/data-testid="plan-cover-image"[^]*?absolute inset-0/);
  });

  it("keeps the cover as a capped banner above a separately scrolling body", () => {
    const src = readFileSync(resolve(__dirname, "../routes/catering.tsx"), "utf-8");
    expect(src).toMatch(/data-testid="plan-cover-frame"/);
    expect(src).toMatch(/h-24[^"`]*sm:h-32/);
    expect(src).toMatch(/data-testid="plan-dialog-body"/);
    expect(src).toMatch(/min-h-0 flex-1 overflow-y-auto/);
  });

  it("uses normal document flow inside the scrolling body so the items section keeps its full height", () => {
    const src = readFileSync(resolve(__dirname, "../routes/catering.tsx"), "utf-8");
    const bodyClass = src.match(/data-testid="plan-dialog-body"[^>]*className="([^"]+)"/)?.[1] ?? "";
    expect(bodyClass).toContain("space-y-4");
    expect(bodyClass).not.toMatch(/\bgrid\b|\bgap-4\b/);
  });

  it("renders included items in their own visible layer below the thumbnail", () => {
    const src = readFileSync(resolve(__dirname, "../routes/catering.tsx"), "utf-8");
    expect(src).toMatch(/data-testid="plan-items-section"/);
    expect(src).toMatch(/relative z-10 rounded-xl border/);
    expect(src).toMatch(/data-testid="plan-included-item"/);
  });

  it("shows included items before the plan description so they cannot disappear into description text", () => {
    const src = readFileSync(resolve(__dirname, "../routes/catering.tsx"), "utf-8");
    const itemsIndex = src.indexOf('data-testid="plan-items-section"');
    const aboutIndex = src.indexOf("About this plan");
    expect(itemsIndex).toBeGreaterThan(-1);
    expect(aboutIndex).toBeGreaterThan(-1);
    expect(itemsIndex).toBeLessThan(aboutIndex);
  });

  it("falls back to itemizing comma-separated plan descriptions if old plans have no saved items", () => {
    const helper = readFileSync(resolve(__dirname, "../lib/meal-plan-items.ts"), "utf-8");
    expect(cateringRoute).toMatch(/getVisiblePlanItems/);
    expect(helper).toMatch(/savedItems\.length > 0 \? savedItems : derivePlanItemsFromDescription/);
  });
});

describe("Meal plans: item normalization", () => {
  it("shows chef-added items saved in the current JSONB array shape", () => {
    const items = getVisiblePlanItems({
      items: [
        { id: "1", name: "Roti", description: "2 pcs per person" },
        { id: "2", name: "Dim Bhaaji" },
        { id: "3", name: "Alu Bhaaji" },
        { id: "4", name: "Shobji Bhaaji" },
      ],
      description: "fallback only",
    });

    expect(items.map((item) => item.name)).toEqual(["Roti", "Dim Bhaaji", "Alu Bhaaji", "Shobji Bhaaji"]);
    expect(items[0].description).toBe("2 pcs per person");
  });

  it("is idempotent when the route normalizes items before the dialog reads them", () => {
    const saved = [
      { id: "af207482-5398-4017-a760-4d9ecd5aa1e1", name: "Roti", description: "2 pcs per person" },
      { id: "73574260-1cb4-4387-a618-345e2d8abf43", name: "Dim Bhaaji", description: null },
      { id: "41768f9c-7dcd-4916-b3a5-e05b933942bd", name: "Alu Bhaaji", description: null },
      { id: "8d8c713d-038f-4723-ba2c-fb12c20dd906", name: "Shobji Bhaaji", description: null },
    ];

    expect(normalizePlanItems(normalizePlanItems(saved)).map((item) => item.name)).toEqual([
      "Roti",
      "Dim Bhaaji",
      "Alu Bhaaji",
      "Shobji Bhaaji",
    ]);
  });

  it("also shows older or alternate saved item shapes instead of hiding them", () => {
    expect(normalizePlanItems(JSON.stringify([{ title: "Khichuri", desc: "Lunch" }, "Salad"])).map((item) => item.name)).toEqual(["Khichuri", "Salad"]);
    expect(normalizePlanItems({ included_items: [{ dish_name: "Chicken Curry", image_url: "photo.jpg" }] })).toEqual([
      expect.objectContaining({ name: "Chicken Curry", photo_url: "photo.jpg" }),
    ]);
  });

  it("falls back to itemizing descriptions when structured items are missing", () => {
    const items = derivePlanItemsFromDescription("Roti - 2 pcs per person, Dim Bhaaji; Alu Bhaaji | Shobji Bhaaji");
    expect(items.map((item) => item.name)).toEqual(["Roti", "Dim Bhaaji", "Alu Bhaaji", "Shobji Bhaaji"]);
    expect(items[0].description).toBe("2 pcs per person");
  });
});
