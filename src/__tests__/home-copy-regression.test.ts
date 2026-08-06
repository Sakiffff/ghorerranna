import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const readSource = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("homepage requested visual copy", () => {
  const homepage = readSource("src/routes/index.tsx");
  const notificationPrompt = readSource("src/components/notification-prompt.tsx");
  const mealPrefsOnboarding = readSource("src/components/meal-prefs-onboarding.tsx");

  it("uses the updated homepage and footer wording", () => {
    // Hero marketing copy was intentionally removed in favour of a full-bleed image hero.
    expect(homepage).not.toContain("Now serving Dhaka — home kitchens online");
    expect(homepage).not.toContain("Real home-cooked food from talented local chefs across Dhaka.");
    expect(homepage).toContain("GhorerRanna thakte bahirer khabar keno?");
    expect(homepage).toContain("UNLOCKED");
    expect(homepage).toContain("Permanent badge, top search placement, 0% commission.");
  });

  it("does not contain the replaced old requested labels", () => {
    const checkedSource = [homepage, notificationPrompt, mealPrefsOnboarding].join("\n");

    expect(checkedSource).not.toContain("Real home-cooked Bangladeshi food from talented home chefs across Dhaka");
    expect(homepage).not.toContain("Ghorer Ranna");
    expect(checkedSource).not.toContain("Bangladesh's first home-cooked food platform. Real food, real cooks, real flavors.");
    expect(checkedSource).not.toContain("Get deal alerts");
    expect(checkedSource).not.toContain("Unlocked for life");
    expect(checkedSource).not.toContain("Permanent ranking, top search placement, 0% commission");
    expect(checkedSource).not.toContain("I cook at home 👩‍🍳");
  });

  it("keeps the notification CTA wording updated", () => {
    expect(notificationPrompt).toContain("Allow&nbsp; Me!");
  });
});