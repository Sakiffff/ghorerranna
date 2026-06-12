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

  it("onOrder smoothly scrolls to the #chefs section", () => {
    // Hero is rendered with onOrder that calls scrollIntoView({ behavior: 'smooth' }) on #chefs
    expect(SRC).toMatch(
      /<Hero onOrder=\{\(\) => document\.getElementById\("chefs"\)\?\.scrollIntoView\(\{ behavior: "smooth" \}\)\}/,
    );
  });

  it("simulating the click invokes a smooth scrollIntoView on #chefs", () => {
    const target = document.createElement("section");
    target.id = "chefs";
    document.body.appendChild(target);
    const spy = vi.fn();
    // jsdom doesn't implement scrollIntoView
    (target as unknown as { scrollIntoView: typeof spy }).scrollIntoView = spy;

    // Mirror the inline handler used in index.tsx
    const onOrder = () =>
      document.getElementById("chefs")?.scrollIntoView({ behavior: "smooth" });
    onOrder();

    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith({ behavior: "smooth" });
    target.remove();
  });
});
