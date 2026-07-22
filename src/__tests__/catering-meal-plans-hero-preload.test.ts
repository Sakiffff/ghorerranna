// @vitest-environment node
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const routeFile = readFileSync(
  join(process.cwd(), "src/routes/catering.tsx"),
  "utf8",
);

describe("Catering · 30 Day Meal Plans hero", () => {
  it("uses the new 3D meal plans hero asset", () => {
    expect(routeFile).toMatch(/meal-plans-hero-3d\.jpg/);
    expect(routeFile).toMatch(/MEAL_PLANS_HERO_URL/);
    expect(routeFile).toMatch(/data-testid="meal-plans-hero-image"/);
  });

  it("banner is a button that scrolls to the plans list", () => {
    expect(routeFile).toMatch(/scrollToId\("plans-list"\)/);
    expect(routeFile).toMatch(/id="plans-list"/);
  });

  it("banner renders with high fetch priority for instant paint", () => {
    expect(routeFile).toMatch(/fetchPriority="high"/);
  });
});

describe("Catering · Bulk Orders hero", () => {
  it("uses the new 3D catering bulk hero asset", () => {
    expect(routeFile).toMatch(/catering-bulk-hero-3d\.jpg/);
    expect(routeFile).toMatch(/CATERING_BULK_HERO_URL/);
    expect(routeFile).toMatch(/data-testid="catering-bulk-hero-image"/);
  });

  it("banner is a button that scrolls to the bulk items list", () => {
    expect(routeFile).toMatch(/scrollToId\("bulk-list"\)/);
    expect(routeFile).toMatch(/id="bulk-list"/);
  });

  it("has a clear divider between banner and items", () => {
    expect(routeFile).toMatch(/via-turmeric\/40/);
  });
});
