import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";

const indexSrc = readFileSync(join(process.cwd(), "src/routes/index.tsx"), "utf8");
const callbackSrc = readFileSync(join(process.cwd(), "src/routes/auth.callback.tsx"), "utf8");
const rootSrc = readFileSync(join(process.cwd(), "src/routes/__root.tsx"), "utf8");

describe("guest chef referral flow wiring", () => {
  it("?ref=XXX or ?signup=chef opens the dialog for guests (no auth redirect)", () => {
    // The effect must open the dialog for ANY visitor — old behavior toasted
    // "Please log in first" and bounced to /auth, which is the bug the user reported.
    expect(indexSrc).not.toMatch(/get\("signup"\)\s*===\s*"chef"\)\s*\{\s*if\s*\(!user\)/);
    expect(indexSrc).toMatch(/setChefSignupOpenGlobal\(true\)/);
    // The effect must consider ?ref=, not only ?signup=chef
    expect(indexSrc).toMatch(/params\.get\("ref"\)/);
  });

  it("the chef signup dialog no longer requires login to open", () => {
    // Old onOpenChange forced a redirect to /auth for guests — must be gone
    expect(indexSrc).not.toMatch(/if\s*\(o\s*&&\s*!user\)\s*\{\s*toast\("Please log in first"\)/);
  });

  it("the referral code from ?ref=XXX is auto-filled into the form", () => {
    expect(indexSrc).toContain('searchParams.get("ref")');
    expect(indexSrc).toMatch(/referral_code_used:\s*initialRef/);
  });

  it("guest submit collects email+password and signs up with /auth/callback redirect", () => {
    expect(indexSrc).toMatch(/savePendingChef\(/);
    expect(indexSrc).toMatch(/supabase\.auth\.signUp/);
    expect(indexSrc).toMatch(/emailRedirectTo:\s*`\$\{window\.location\.origin\}\/auth\/callback`/);
  });

  it("/auth/callback processes the pending chef submission after the session is set", () => {
    expect(callbackSrc).toContain("loadPendingChef");
    expect(callbackSrc).toContain("submitPendingChef");
    // Must run AFTER getSession succeeds
    const sessionIdx = callbackSrc.indexOf("getSession");
    const submitIdx = callbackSrc.indexOf("submitPendingChef");
    expect(sessionIdx).toBeGreaterThan(-1);
    expect(submitIdx).toBeGreaterThan(sessionIdx);
  });

  it("the global PendingChefProcessor is mounted at the root so login from /auth also publishes", () => {
    expect(rootSrc).toContain("PendingChefProcessor");
  });
});
