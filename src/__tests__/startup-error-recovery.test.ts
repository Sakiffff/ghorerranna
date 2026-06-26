import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { isRecoverableStartupError } from "@/router";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

describe("first-load startup recovery", () => {
  it("recognizes stale deploy/chunk errors as recoverable startup errors", () => {
    expect(isRecoverableStartupError(new Error("Failed to fetch dynamically imported module: /assets/index-old.js"))).toBe(true);
    expect(isRecoverableStartupError(new Error("ChunkLoadError: Loading chunk home failed"))).toBe(true);
    expect(isRecoverableStartupError(new Error("Random app bug"))).toBe(false);
  });

  it("does not show the dead-end try-again/go-home error page for recoverable startup errors", () => {
    const router = read("src/router.tsx");
    expect(router).toMatch(/isRecoverableStartupError\(error\)/);
    expect(router).toMatch(/Loading home…/);
    expect(router).toMatch(/window\.location\.replace\("\/"\)/);
  });

  it("clears app asset and shell caches before sending users safely home", () => {
    const router = read("src/router.tsx");
    expect(router).toMatch(/\/\^gr-\(assets\|shell\)-\//);
    expect(router).not.toMatch(/Promise\.allSettled\(names\.map/);
  });

  it("uses client navigation for Go home so the leave-site prompt is not triggered", () => {
    const router = read("src/router.tsx");
    const fallback = router.split("Something burnt in the kitchen")[1] ?? "";
    expect(fallback).toMatch(/router\.navigate\(\{ to: "\/" \}\)/);
    expect(fallback).not.toMatch(/href="\/"/);
  });

  it("marks home recovery so the exit prompt never blocks automatic startup recovery", () => {
    const router = read("src/router.tsx");
    const exit = read("src/components/exit-confirm.tsx");
    expect(router).toMatch(/sessionStorage\.setItem\("__gr_recovering_home", "1"\)/);
    expect(exit).toMatch(/sessionStorage\.getItem\("__gr_recovering_home"\) === "1"/);
  });

  it("does not register beforeunload, so refreshes and Go home never show the browser leave-site prompt", () => {
    const exit = read("src/components/exit-confirm.tsx");
    expect(exit).not.toMatch(/addEventListener\("beforeunload"/);
    expect(exit).not.toMatch(/BeforeUnloadEvent/);
  });

  it("service worker serves cached home for navigations when the network is unreachable", () => {
    const sw = read("public/sw.js");
    expect(sw).toMatch(/const CACHE_VERSION = "v\d+"/);
    expect(sw).toMatch(/const SHELL_CACHE = `gr-shell-\$\{CACHE_VERSION\}`/);
    const navHandler = sw.split('if (req.mode === "navigate")')[1]?.split('if (url.pathname.startsWith("/api/"))')[0] ?? "";
    expect(navHandler).toMatch(/cache\.put\(HOME_URL, res\.clone\(\)\)/);
    expect(navHandler).toMatch(/cache\.match\(HOME_URL\)/);
    expect(navHandler).toMatch(/event\.respondWith/);
  });
});
