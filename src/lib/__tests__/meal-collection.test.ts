import { describe, it, expect } from "vitest";
import { collectionOf, guessMealCollection, MEAL_COLLECTIONS } from "@/lib/meal-collection";

describe("meal collection categorization", () => {
  it("understands English, Bangla and Banglish names", () => {
    expect(guessMealCollection({ name: "Dim Bhuna with Parota" })).toBe("Breakfast");
    expect(guessMealCollection({ name: "শাদা ভাত ও মুরগির ঝোল" })).toBe("Lunch & Dinner");
    expect(guessMealCollection({ name: "Fuchka" })).toBe("Snacks");
    expect(guessMealCollection({ name: "রসগোল্লা" })).toBe("Desserts");
    expect(guessMealCollection({ name: "Kacchi Biriyani" })).toBe("Lunch & Dinner");
    expect(guessMealCollection({ name: "Misti Doi" })).toBe("Desserts");
  });

  it("always returns a valid collection, even for unknown food", () => {
    const c = guessMealCollection({ name: "zzz unknown plate" });
    expect(MEAL_COLLECTIONS).toContain(c);
  });

  it("uses the chef-declared meal type as a hint", () => {
    expect(guessMealCollection({ name: "Special platter", meal_type: "Snack" })).toBe("Snacks");
  });

  it("prefers the stored AI category over the keyword guess", () => {
    expect(collectionOf({ name: "Fuchka", meal_collection: "Desserts" })).toBe("Desserts");
    expect(collectionOf({ name: "Fuchka", meal_collection: "not-a-collection" })).toBe("Snacks");
    expect(collectionOf({ name: "Fuchka", meal_collection: null })).toBe("Snacks");
  });
});
