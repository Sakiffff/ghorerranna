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

  it("account-panel exposes a Contact us tab that inserts into disputes", () => {
    expect(panel).toMatch(/Contact us/);
    expect(panel).toMatch(/from\("disputes"\)\s*\.insert/);
    expect(panel).toMatch(/order_id:\s*null/);
  });

  it("account-sheet still has Contact us (not Notifications)", () => {
    expect(sheet).toMatch(/Contact us/);
    expect(sheet).not.toMatch(/Notifications/);
  });
});
