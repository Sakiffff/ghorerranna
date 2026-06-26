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
const bulkAssetPointer = JSON.parse(
  readFileSync(
    join(process.cwd(), "src/assets/catering-bulk-hero.png.asset.json"),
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
    expect(routeFile).toMatch(/fetchPriority:\s*"high"/);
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

describe("Catering · Bulk Orders hero image", () => {
  it("preloads and renders the bulk hero image", () => {
    expect(routeFile).toMatch(/catering-bulk-hero\.png\.asset\.json/);
    expect(routeFile).toMatch(/href:\s*CATERING_BULK_HERO_URL/);
    expect(routeFile).toMatch(/data-testid="catering-bulk-hero-image"/);
  });

  it("crops the source image padding so no black border appears around the banner", () => {
    const heroSection = routeFile.match(/<section[^>]*aria-label="Catering & Bulk Orders"[\s\S]*?<\/section>/)?.[0] ?? "";
    expect(heroSection).toMatch(/aspect-\[1536\/624\]/);
    expect(heroSection).toMatch(/overflow-hidden/);
    expect(heroSection).toMatch(/w-\[106\.8%\]/);
    expect(heroSection).toMatch(/-translate-x-\[3\.1%\]/);
    expect(heroSection).toMatch(/-translate-y-\[20\.6%\]/);
    expect(heroSection).not.toMatch(/bg-black|bg-cocoa|bg-cream|bg-card/);
  });

  it("bulk asset pointer resolves to the CDN url", () => {
    expect(bulkAssetPointer.url).toMatch(
      /^\/__l5e\/assets-v1\/[a-f0-9-]+\/catering-bulk-hero\.png$/,
    );
  });
});
