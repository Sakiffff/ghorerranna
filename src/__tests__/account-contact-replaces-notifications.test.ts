import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

describe("Account panel: Contact us replaces Notifications", () => {
  const panel = read("src/components/account-panel.tsx");
  const sheet = read("src/components/account-sheet.tsx");

  it("account-panel has no Notifications tab/row and no notifications table usage", () => {
    expect(panel).not.toMatch(/Notifications/);
    expect(panel).not.toMatch(/from\("notifications"\)/);
    expect(panel).not.toMatch(/BadgeCheck/);
  });

  it("account-panel exposes a Contact us tab that inserts into disputes with required phone", () => {
    expect(panel).toMatch(/Contact us/);
    expect(panel).toMatch(/from\("disputes"\)\s*\.insert/);
    expect(panel).toMatch(/order_id:\s*null/);
    expect(panel).toMatch(/contact_phone/);
    expect(panel).toMatch(/Phone number is required/);
  });

  it("account-panel shows previous queries & replies", () => {
    expect(panel).toMatch(/Previous queries &(amp;)? replies/);
    expect(panel).toMatch(/admin_reply/);
    expect(panel).toMatch(/Team reply/);
  });

  it("account-sheet still has Contact us (not Notifications)", () => {
    expect(sheet).toMatch(/Contact us/);
    expect(sheet).not.toMatch(/Notifications/);
  });
});

describe("Admin disputes: reply + view profile", () => {
  const admin = read("src/routes/admin.tsx");

  it("admin can send a reply that updates admin_reply and admin_replied_at", () => {
    expect(admin).toMatch(/admin_reply:/);
    expect(admin).toMatch(/admin_replied_at:/);
    expect(admin).toMatch(/Send reply/);
  });

  it("admin can view the user's profile from a dispute", () => {
    expect(admin).toMatch(/View profile/);
    expect(admin).toMatch(/adminGetUserInfo/);
    expect(admin).toMatch(/UserProfileDialog/);
  });
});
