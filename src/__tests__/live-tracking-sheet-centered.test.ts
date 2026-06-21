import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * The dish-slide-up keyframe animates `transform: translate(-50%, ...)`.
 * For the sheet to land centered (not shifted -50% of its width to the left),
 * it must be positioned at `left-1/2` with a matching `-translate-x-1/2`.
 * Using `left-0 right-0 mx-auto` here caused a brief off-center flash.
 */
describe("LiveTrackingSheet positioning", () => {
  const src = readFileSync(
    join(process.cwd(), "src/components/live-tracking-sheet.tsx"),
    "utf8",
  );

  it("anchors the sheet at left-1/2 with -translate-x-1/2 so the slide-up keyframe stays centered", () => {
    expect(src).toMatch(/left-1\/2[^"]*-translate-x-1\/2/);
    expect(src).toContain("animate-dish-slide-up");
  });

  it("does not use the broken `left-0 right-0 mx-auto` combo with the translate(-50%) keyframe", () => {
    expect(src).not.toMatch(/left-0 right-0 mx-auto[^"]*animate-dish-slide-up/);
  });

  it("keeps will-change-transform for a smooth GPU-accelerated slide", () => {
    expect(src).toContain("will-change-transform");
  });
});

describe("dish-slide-up keyframe contract", () => {
  const css = readFileSync(join(process.cwd(), "src/styles.css"), "utf8");
  it("animates only translateY so it does not fight Tailwind v4's native `translate` centering (-translate-x-1/2)", () => {
    // Tailwind v4 emits `-translate-x-1/2` via the native CSS `translate` property.
    // If the keyframe also sets `transform: translate(-50%, ...)`, both stack and
    // shift the sheet -100% on X during the animation (off-screen left), then
    // snap to center when the animation ends. Keep keyframe Y-only.
    const block = css.match(/@keyframes dish-slide-up\s*{[\s\S]*?\n}/)?.[0] ?? "";
    expect(block).toContain("translateY(100%)");
    expect(block).toContain("translateY(0)");
    expect(block).not.toMatch(/translate\(\s*-?50%/);
  });
});
