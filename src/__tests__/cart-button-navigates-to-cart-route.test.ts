import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("cart button navigates to /cart route", () => {
  const src = readFileSync(resolve(__dirname, "../routes/index.tsx"), "utf8");

  it("renders the header cart icon as a Link to /cart (not a button opening a sheet)", () => {
    // Both header cart entries must be Link to="/cart"
    const linkMatches = src.match(/<Link\s+to="\/cart"/g) ?? [];
    expect(linkMatches.length).toBeGreaterThanOrEqual(2);
  });

  it("does not wire the header cart icon to onOpenCart anymore", () => {
    // The 10x10 round gradient cart and the desktop pill cart should both be Links
    expect(src).not.toMatch(
      /onClick=\{onOpenCart\}[\s\S]{0,200}aria-label="Cart"/,
    );
  });

  it("/cart route file exists", () => {
    const cartRoute = readFileSync(
      resolve(__dirname, "../routes/cart.tsx"),
      "utf8",
    );
    expect(cartRoute).toMatch(/createFileRoute\(["']\/cart["']\)/);
  });
});
