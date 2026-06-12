import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "fs";
import { join } from "path";

const root = join(process.cwd(), "src");

describe("email confirmation auto-login", () => {
  it("signUp sends users back through /auth/callback so the session is established automatically", () => {
    const auth = readFileSync(join(root, "routes/auth.tsx"), "utf8");
    expect(auth).toContain("/auth/callback");
    expect(auth).toMatch(/emailRedirectTo:\s*`\$\{window\.location\.origin\}\/auth\/callback`/);
    // Must not regress to the bare-origin redirect (which dropped users on / with
    // an unhandled ?code= and forced them to log in manually).
    expect(auth).not.toMatch(/emailRedirectTo:\s*window\.location\.origin\s*,/);
  });

  it("ships a /auth/callback route that exchanges the PKCE code and redirects home", () => {
    const file = join(root, "routes/auth.callback.tsx");
    expect(existsSync(file)).toBe(true);
    const src = readFileSync(file, "utf8");
    expect(src).toContain('createFileRoute("/auth/callback")');
    expect(src).toContain("exchangeCodeForSession");
    expect(src).toContain("getSession");
    // Confirms it actually navigates home after the exchange
    expect(src).toMatch(/navigate\(\{\s*to:\s*"\/"/);
  });
});
