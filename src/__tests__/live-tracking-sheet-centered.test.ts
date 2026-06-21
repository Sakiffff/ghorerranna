import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Every bottom-anchored sheet that uses the dish-slide-up keyframe
 * MUST center via inline `left: 50%` + `transform: translate3d(-50%, 0, 0)`,
 * never via Tailwind's `-translate-x-1/2` (which writes the native
 * CSS `translate` property and stacks with the keyframe `transform`,
 * shifting the sheet -100% on X for the duration of the animation).
 */
describe("Bottom-anchored slide-up sheets stay centered", () => {
  const liveTracking = readFileSync(
    join(process.cwd(), "src/components/live-tracking-sheet.tsx"),
    "utf8",
  );
  const indexRoute = readFileSync(
    join(process.cwd(), "src/routes/index.tsx"),
    "utf8",
  );
  const ordersPanel = readFileSync(
    join(process.cwd(), "src/components/orders-panel.tsx"),
    "utf8",
  );

  it("LiveTrackingSheet anchors with inline transform and never uses -translate-x-1/2 with the slide-up animation", () => {
    expect(liveTracking).toContain('transform: "translate3d(-50%, 0, 0)"');
    expect(liveTracking).toContain("animate-dish-slide-up");
    expect(liveTracking).toContain("will-change-transform");
    expect(liveTracking).not.toMatch(/-translate-x-1\/2[^"]*animate-dish-slide-up/);
  });

  it("dish detail dialog anchors with the same inline transform", () => {
    expect(indexRoute).toMatch(
      /transform:\s*"translate3d\(-50%,\s*0,\s*0\)"[^}]*}\s*[^>]*animate-dish-slide-up/s,
    );
  });

  it("orders panel sheet anchors with the same inline transform", () => {
    expect(ordersPanel).toContain('transform: "translate3d(-50%, 0, 0)"');
    expect(ordersPanel).toContain("animate-dish-slide-up");
  });
});

describe("dish-slide-up keyframe preserves the -50% X centering", () => {
  const css = readFileSync(join(process.cwd(), "src/styles.css"), "utf8");

  it("animates translate3d(-50%, Y, 0) so the inline X centering is never dropped mid-animation", () => {
    const up = css.match(/@keyframes dish-slide-up\s*{[\s\S]*?\n}/)?.[0] ?? "";
    expect(up).toContain("translate3d(-50%, 100%, 0)");
    expect(up).toContain("translate3d(-50%, 0, 0)");

    const down = css.match(/@keyframes dish-slide-down\s*{[\s\S]*?\n}/)?.[0] ?? "";
    expect(down).toContain("translate3d(-50%, 0, 0)");
    expect(down).toContain("translate3d(-50%, 100%, 0)");
  });
});
