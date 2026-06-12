import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { hashAssetUrls, AutoUpdate } from "@/components/auto-update";

describe("session persistence across deploys", () => {
  it("supabase client persists the session in localStorage so reloads keep users logged in", () => {
    const src = readFileSync(resolve(process.cwd(), "src/integrations/supabase/client.ts"), "utf8");
    expect(src).toMatch(/persistSession:\s*true/);
    expect(src).toMatch(/autoRefreshToken:\s*true/);
    expect(src).toMatch(/storage:\s*typeof window !== 'undefined' \? localStorage/);
  });

  it("AuthProvider does not clear the session on transient SIGNED_OUT events", () => {
    const src = readFileSync(resolve(process.cwd(), "src/lib/auth.tsx"), "utf8");
    // Only honour SIGNED_OUT when the user explicitly signed out — protects
    // already-logged-in users during deploys / token refresh hiccups.
    expect(src).toMatch(/explicitlySignedOutRef/);
    expect(src).toMatch(/explicitlySignedOutRef\.current\s*=\s*true/);
  });

  it("service worker activate only deletes its own asset caches, never auth storage", () => {
    const src = readFileSync(resolve(process.cwd(), "public/sw.js"), "utf8");
    // Should filter to gr-assets-* caches, never wipe everything
    expect(src).toMatch(/gr-assets-/);
    expect(src).not.toMatch(/localStorage\.clear/);
  });
});

describe("hashAssetUrls", () => {
  it("changes when a hashed asset URL changes", () => {
    const a = '<script src="/assets/main-abc123.js"></script><link rel="stylesheet" href="/assets/app-xyz.css">';
    const b = '<script src="/assets/main-def456.js"></script><link rel="stylesheet" href="/assets/app-xyz.css">';
    expect(hashAssetUrls(a)).not.toEqual(hashAssetUrls(b));
  });

  it("ignores external (CDN/font) URLs so external tweaks do not force a reload", () => {
    const a = '<script src="/assets/main-abc.js"></script><link href="https://fonts.googleapis.com/css?family=X">';
    const b = '<script src="/assets/main-abc.js"></script><link href="https://fonts.googleapis.com/css?family=Y">';
    expect(hashAssetUrls(a)).toEqual(hashAssetUrls(b));
  });

  it("is stable for the same HTML", () => {
    const html = '<script src="/a.js"></script><script src="/b.js"></script>';
    expect(hashAssetUrls(html)).toEqual(hashAssetUrls(html));
  });
});

describe("AutoUpdate wiring", () => {
  it("is mounted in the root layout so every page benefits", () => {
    const src = readFileSync(resolve(process.cwd(), "src/routes/__root.tsx"), "utf8");
    expect(src).toMatch(/from\s+["']@\/components\/auto-update["']/);
    expect(src).toMatch(/<AutoUpdate\s*\/>/);
  });

  it("polls the served HTML and reloads on hash change (no localStorage wipe)", () => {
    const src = readFileSync(resolve(process.cwd(), "src/components/auto-update.tsx"), "utf8");
    expect(src).toMatch(/cache:\s*["']no-store["']/);
    expect(src).toMatch(/location\.reload\(\)/);
    expect(src).not.toMatch(/localStorage\.clear/);
    // Skips noisy reloads while the user is typing or has a dialog open
    expect(src).toMatch(/isUserBusy/);
    // Re-checks on focus/visibility so a backgrounded tab updates promptly
    expect(src).toMatch(/visibilitychange/);
    expect(src).toMatch(/focus/);
  });
});

