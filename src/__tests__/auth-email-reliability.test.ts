import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "fs";
import { join } from "path";

const root = process.cwd();
const authSrc = readFileSync(join(root, "src/routes/auth.tsx"), "utf8");

describe("auth email reliability", () => {
  it("no longer probes account existence with signUp (which emailed strangers and burned the rate limit)", () => {
    expect(authSrc).not.toMatch(/accountExists/);
    expect(authSrc).not.toMatch(/probePwd/);
    expect(authSrc).toMatch(/emailAccountStatus\(\{\s*data:\s*\{\s*email\s*\}/);
  });

  it("ships the server-side, email-free account status lookup", () => {
    const file = join(root, "src/lib/auth-status.functions.ts");
    expect(existsSync(file)).toBe(true);
    const src = readFileSync(file, "utf8");
    expect(src).toContain("createServerFn");
    expect(src).toContain("auth_email_status");
    expect(src).toContain("client.server");
  });

  it("lets users resend the confirmation email from sign-in and sign-up", () => {
    expect(authSrc).toMatch(/supabase\.auth\.resend\(/);
    expect(authSrc).toMatch(/type:\s*"signup"/);
    expect((authSrc.match(/Resend email/g) ?? []).length).toBeGreaterThanOrEqual(3);
  });

  it("explains rate limits instead of showing a raw error", () => {
    expect(authSrc).toMatch(/function isRateLimited/);
    expect(authSrc).toMatch(/wait about a minute|wait a minute/);
  });

  it("keeps redirects pointing at the pages that complete each flow", () => {
    expect(authSrc).toMatch(/emailRedirectTo:\s*`\$\{window\.location\.origin\}\/auth\/callback`/);
    expect(authSrc).toMatch(/redirectTo:\s*`\$\{window\.location\.origin\}\/reset-password`/);
  });

  it("does not claim the user is logged in when confirmation is still pending", () => {
    expect(authSrc).toMatch(/data\?\.session/);
    expect(authSrc).toMatch(/Check your email to confirm/);
  });
});
