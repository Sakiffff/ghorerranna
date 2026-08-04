// @vitest-environment node
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const prefetcher = readFileSync(
  join(process.cwd(), "src/components/route-prefetcher.tsx"),
  "utf8",
);
const tabBar = readFileSync(
  join(process.cwd(), "src/components/global-tab-bar.tsx"),
  "utf8",
);

describe("Home <-> Catering tab switching is smooth", () => {
  it("prefetches the catering route chunk", () => {
    expect(prefetcher).toMatch(/"\/catering"/);
  });

  it("warms catering immediately, not only on idle", () => {
    expect(prefetcher).toMatch(/for \(const to of \["\/catering", "\/offers"\]/);
  });

  it("tab navigation jumps to top instantly and resets scroll", () => {
    expect(tabBar).toContain('window.scrollTo({ top: 0, behavior: "auto" })');
    expect(tabBar).toContain("resetScroll: true");
  });
});
