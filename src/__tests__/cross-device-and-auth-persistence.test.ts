import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

describe("notification prompt is post-sign-up only", () => {
  const src = read("src/components/notification-prompt.tsx");

  it("guests (no userId) never see the floating CTA or modal", () => {
    // Effect must early-return when userId is falsy, clearing UI state.
    expect(src).toMatch(/if\s*\(\s*!userId\s*\)\s*\{[\s\S]{0,200}setOpen\(false\)[\s\S]{0,200}setShowFloating\(false\)/);
  });

  it("the effect re-runs when userId flips (so brand-new sign-ups get prompted)", () => {
    // The dependency array must include userId.
    expect(src).toMatch(/\}, \[pathname, userId\]\)/);
  });

  it("ensurePushSubscriptionSaved is no longer gated by `if (userId)` inside the granted branch — userId is guaranteed above", () => {
    // Guard moved to top-level early return, so the inner `if (userId)` is gone.
    const granted = src.split('if (perm === "granted")')[1]?.split("setShowFloating(true)")[0] ?? "";
    expect(granted).not.toMatch(/if\s*\(\s*userId\s*\)/);
    expect(granted).toMatch(/ensurePushSubscriptionSaved\(\)/);
  });
});

describe("returning users stay logged in across reloads & deploys", () => {
  it("supabase client persists session in localStorage and auto-refreshes tokens", () => {
    const s = read("src/integrations/supabase/client.ts");
    expect(s).toMatch(/persistSession:\s*true/);
    expect(s).toMatch(/autoRefreshToken:\s*true/);
    expect(s).toMatch(/storage:\s*typeof window !== 'undefined' \? localStorage/);
  });

  it("AuthProvider ignores transient SIGNED_OUT events (only honours explicit signOut)", () => {
    const a = read("src/lib/auth.tsx");
    expect(a).toMatch(/explicitlySignedOutRef/);
    // The signOut() method is the ONLY place that flips the ref to true.
    expect(a).toMatch(/explicitlySignedOutRef\.current\s*=\s*true/);
    // SIGNED_OUT branch must check the ref before clearing the session.
    expect(a).toMatch(/if\s*\(\s*explicitlySignedOutRef\.current\s*\)/);
  });

  it("service worker never wipes auth storage on activate", () => {
    const sw = read("public/sw.js");
    expect(sw).not.toMatch(/localStorage\.clear/);
    expect(sw).not.toMatch(/sb-[\w-]+-auth-token/);
  });
});

describe("Samsung Internet & Android desktop-mode users get the phone layout", () => {
  const root = read("src/routes/__root.tsx");

  it("inline boot script targets Samsung Internet UA explicitly", () => {
    expect(root).toMatch(/SamsungBrowser/);
  });

  it("pins viewport when innerWidth crosses Tailwind's md: breakpoint (768px) on a phone UA", () => {
    // The fix must trigger on iw >= 768, not only on the old sw+40 mismatch.
    expect(root).toMatch(/iw\s*>=\s*768/);
  });

  it("re-runs the viewport fix on resize and orientation change (Samsung toggles desktop mode without reload)", () => {
    expect(root).toMatch(/addEventListener\('resize'/);
    expect(root).toMatch(/addEventListener\('orientationchange'/);
  });

  it("forces width=device-width pinning to the real screen width", () => {
    expect(root).toMatch(/setAttribute\('content','width='\+sw\+', initial-scale=1/);
  });
});
