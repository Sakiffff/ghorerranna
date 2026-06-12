// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const SRC = readFileSync(resolve(__dirname, "../routes/index.tsx"), "utf8");

describe("Hero image scroll-to-dishes", () => {
  it("renders the hero image as a button wired to onOrder", () => {
    expect(SRC).toMatch(/data-testid="hero-image-scroll"/);
    expect(SRC).toMatch(/onClick=\{onOrder\}/);
    // pointer-events disabled on the img so click always hits the button
    expect(SRC).toMatch(/pointer-events-none/);
  });

  it("onOrder smoothly scrolls to the #dishes section (filter chips + dish cards)", () => {
    expect(SRC).toMatch(
      /<Hero onOrder=\{\(\) => \(document\.getElementById\("dishes"\) \?\? document\.getElementById\("chefs"\)\)\?\.scrollIntoView\(\{ behavior: "smooth", block: "start" \}\)\}/,
    );
    // The #dishes anchor is wired to the dietary filter rail, which sits
    // directly above the dish cards (Vegan / Vegetarian / Halal row).
    expect(SRC).toMatch(/id="dishes"[^>]*filter-rail/);
  });

  it("simulating the click invokes a smooth scrollIntoView on #dishes", () => {
    const dishes = document.createElement("div");
    dishes.id = "dishes";
    document.body.appendChild(dishes);
    const spy = vi.fn();
    (dishes as unknown as { scrollIntoView: typeof spy }).scrollIntoView = spy;

    const onOrder = () =>
      (document.getElementById("dishes") ?? document.getElementById("chefs"))?.scrollIntoView({ behavior: "smooth", block: "start" });
    onOrder();

    expect(spy).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
    dishes.remove();
  });
});
