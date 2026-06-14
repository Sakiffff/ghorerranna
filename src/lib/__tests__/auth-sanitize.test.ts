import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { join } from "path";
import { sanitizeEmail, sanitizePassword } from "@/lib/auth-sanitize";

describe("sanitizeEmail", () => {
  it("lowercases and trims", () => {
    expect(sanitizeEmail("  Foo@Example.COM  ")).toBe("foo@example.com");
  });
  it("strips zero-width and NBSP characters that mobile autofill injects", () => {
    expect(sanitizeEmail("foo\u200B@example\u00A0.com")).toBe("foo@example.com");
    expect(sanitizeEmail("\uFEFFa@b.com")).toBe("a@b.com");
  });
  it("handles empty / null-ish input", () => {
    expect(sanitizeEmail("")).toBe("");
    // @ts-expect-error tolerate undefined
    expect(sanitizeEmail(undefined)).toBe("");
  });
});

describe("sanitizePassword", () => {
  it("trims edge whitespace from password-manager paste", () => {
    expect(sanitizePassword("  hunter2  ")).toBe("hunter2");
    expect(sanitizePassword("\nhunter2\t")).toBe("hunter2");
  });
  it("preserves real spaces INSIDE the password", () => {
    expect(sanitizePassword("  correct horse battery staple  ")).toBe(
      "correct horse battery staple"
    );
  });
  it("strips NBSP / zero-width chars even mid-password (autofill artifacts)", () => {
    expect(sanitizePassword("hunt\u00A0er2")).toBe("hunter2");
    expect(sanitizePassword("hunt\u200Ber2\uFEFF")).toBe("hunter2");
  });
  it("does NOT lowercase passwords (case matters)", () => {
    expect(sanitizePassword("Hunter2")).toBe("Hunter2");
  });
});

describe("auth route wires the sanitizers (regression guard)", () => {
  const src = readFileSync(join(process.cwd(), "src/routes/auth.tsx"), "utf8");
  it("signin calls signInWithPassword with sanitized inputs, not raw email/password", () => {
    // The old call site was: signInWithPassword({ email: email.trim(), password })
    // which left invisible chars in the email and ANY whitespace/invisible
    // chars in the password — that is the bug users were hitting.
    expect(src).not.toMatch(/signInWithPassword\(\s*\{\s*email:\s*email\.trim\(\),\s*password\s*\}/);
    expect(src).toMatch(/signInWithPassword\(\s*\{\s*email:\s*cleanEmail,\s*password:\s*cleanPassword\s*\}/);
  });
  it("signin email/password inputs disable autocapitalize + autocorrect", () => {
    expect(src).toMatch(/id="si-email"[\s\S]*?autoCapitalize="none"/);
    expect(src).toMatch(/id="si-email"[\s\S]*?autoCorrect="off"/);
    expect(src).toMatch(/id="si-password"[\s\S]*?autoCapitalize="none"/);
  });
  it("signup also sanitizes so a sanitized signin can match the stored credential", () => {
    expect(src).toMatch(/signUp\(\{\s*email:\s*cleanEmail,\s*password:\s*cleanPassword/);
  });
});
