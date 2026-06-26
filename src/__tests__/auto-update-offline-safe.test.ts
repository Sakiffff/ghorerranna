import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

describe("AutoUpdate never causes 'can't reach' errors or random reloads", () => {
  const src = read("src/components/auto-update.tsx");

  it("skips the hash poll while the browser is offline", () => {
    // fetchCurrentHash bails before fetch() when navigator.onLine === false.
    expect(src).toMatch(/navigator\.onLine\s*===\s*false[\s\S]{0,80}return null/);
  });

  it("never reloads the page while offline (would land on browser error page)", () => {
    // tryReload checks navigator.onLine before calling location.reload().
    const tryReload = src.split("const tryReload")[1]?.split("};")[0] ?? "";
    expect(tryReload).toMatch(/navigator\.onLine\s*===\s*false/);
    expect(tryReload).toMatch(/location\.reload\(\)/);
  });

  it("debounces: requires two consecutive matching new hashes before reloading", () => {
    // Single flaky/proxied response must NOT trigger a reload.
    expect(src).toMatch(/candidateCount\s*\+=\s*1/);
    expect(src).toMatch(/candidateCount\s*>=\s*2/);
  });

  it("re-checks immediately when connectivity is restored", () => {
    expect(src).toMatch(/addEventListener\(["']online["']/);
  });
});

describe("Chunk-error stale recovery is offline-safe and non-destructive", () => {
  const root = read("src/routes/__root.tsx");

  it("does NOT reload the page while offline — waits for the 'online' event", () => {
    expect(root).toMatch(/navigator\.onLine\s*===\s*false/);
    expect(root).toMatch(/addEventListener\(['"]online['"]/);
  });

  it("only clears gr-assets-* and gr-shell-* caches (never wipes Firebase/push or unrelated caches)", () => {
    // Old behavior nuked ALL caches via `ks.map(...delete...)`. New behavior
    // filters to our app asset/shell caches first.
    const recover = root.split("function recoverStale")[1] ?? "";
    expect(recover).toMatch(/\/\^gr-\(assets\|shell\)-\//);
  });

  it("no longer unregisters the service worker on chunk errors (push notifications keep working)", () => {
    const recover = root.split("function recoverStale")[1]?.split("setTimeout(function(){try{sessionStorage.removeItem")[0] ?? "";
    expect(recover).not.toMatch(/getRegistrations/);
    expect(recover).not.toMatch(/\.unregister\(\)/);
  });
});
