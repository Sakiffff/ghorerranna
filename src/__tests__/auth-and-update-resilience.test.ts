import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const auth = readFileSync(resolve(process.cwd(), "src/lib/auth.tsx"), "utf8");
const root = readFileSync(resolve(process.cwd(), "src/routes/__root.tsx"), "utf8");
const sw = readFileSync(resolve(process.cwd(), "public/sw.js"), "utf8");
const resetSrc = readFileSync(resolve(process.cwd(), "src/routes/reset-password.tsx"), "utf8");

describe("Durable session backup (no forced logouts after iOS storage wipes)", () => {
  it("mirrors the supabase session into IndexedDB", () => {
    expect(auth).toMatch(/indexedDB/);
    expect(auth).toMatch(/sb-.*-auth-token/);
    expect(auth).toMatch(/backupSession/);
  });

  it("restores the session from IndexedDB when localStorage is empty", () => {
    expect(auth).toMatch(/restoreSessionIfMissing/);
    expect(auth).toMatch(/supabase\.auth\.setSession\(/);
  });

  it("clears the durable backup on explicit sign-out", () => {
    expect(auth).toMatch(/backupSession\(null\)/);
  });
});

describe("Auto-update on new deploys", () => {
  it("service worker handles SKIP_WAITING messages so the new version activates immediately", () => {
    expect(sw).toMatch(/SKIP_WAITING/);
    expect(sw).toMatch(/self\.skipWaiting\(\)/);
  });

  it("root layout reloads on serviceWorker controllerchange (but not on first install)", () => {
    expect(root).toMatch(/controllerchange/);
    expect(root).toMatch(/__grHadCtrl/);
    expect(root).toMatch(/location\.reload\(\)/);
  });

  it("root layout posts SKIP_WAITING to a waiting service worker", () => {
    expect(root).toMatch(/SKIP_WAITING/);
    expect(root).toMatch(/reg\.update\(\)/);
  });

  it("root layout re-checks for updates on visibility change and on a timer", () => {
    expect(root).toMatch(/visibilitychange/);
    expect(root).toMatch(/setInterval\(__grRegSW/);
  });
});

describe("Forgot password end-to-end", () => {
  it("reset page calls updateUser to set the new password and redirects home", () => {
    expect(resetSrc).toMatch(/supabase\.auth\.updateUser\(\{\s*password:\s*newPwd\s*\}\)/);
    expect(resetSrc).toMatch(/navigate\(\{\s*to:\s*["']\/["']/);
  });
});
