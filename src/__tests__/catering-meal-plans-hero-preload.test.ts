// @vitest-environment node
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const routeFile = readFileSync(
  join(process.cwd(), "src/routes/catering.tsx"),
  "utf8",
);
const assetPointer = JSON.parse(
  readFileSync(
    join(process.cwd(), "src/assets/meal-plans-hero.png.asset.json"),
    "utf8",
  ),
) as { url: string };

describe("Catering · 30 Day Meal Plans hero image", () => {
  it("imports the meal-plans-hero asset pointer", () => {
    expect(routeFile).toMatch(/meal-plans-hero\.png\.asset\.json/);
  });

  it("renders an <img> for the hero (not the old gradient placeholder)", () => {
    expect(routeFile).toMatch(/MEAL_PLANS_HERO_URL/);
    expect(routeFile).toMatch(/data-testid="meal-plans-hero-image"/);
    // Old text-only banner copy is gone
    expect(routeFile).not.toMatch(
      /Daily meals, delivered for 30 days/,
    );
  });

  it("preloads the hero image via the route head() with high priority", () => {
    // Must declare a <link rel="preload" as="image"> entry in head().links
    expect(routeFile).toMatch(/rel:\s*"preload"/);
    expect(routeFile).toMatch(/as:\s*"image"/);
    expect(routeFile).toMatch(/href:\s*MEAL_PLANS_HERO_URL/);
    expect(routeFile).toMatch(/fetchpriority:\s*"high"/);
  });

  it("also marks the rendered <img> as high fetch priority for instant paint", () => {
    expect(routeFile).toMatch(/fetchPriority="high"/);
  });

  it("crops the transparent top and bottom padding without adding a background", () => {
    expect(routeFile).toMatch(/aspect-\[1472\/626\]/);
    expect(routeFile).toMatch(/overflow-hidden/);
    expect(routeFile).toMatch(/-translate-y-\[20\.4%\]/);
    const heroSection = routeFile.match(/<section[\s\S]*?aria-label="30 Day Meal Plans"[\s\S]*?<\/section>/)?.[0] ?? "";
    expect(heroSection).not.toMatch(/bg-turmeric|bg-cocoa|bg-cream/);
  });

  it("asset pointer resolves to the CDN url", () => {
    expect(assetPointer.url).toMatch(
      /^\/__l5e\/assets-v1\/[a-f0-9-]+\/meal-plans-hero\.png$/,
    );
  });
});
