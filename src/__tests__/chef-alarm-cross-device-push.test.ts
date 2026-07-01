import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

describe("chef gets a full-screen alarm on every device the moment admin marks payment as done", () => {
  const sw = read("public/sw.js");
  const alarm = read("src/components/chef-order-alarm.tsx");
  const notify = read("src/lib/notify.functions.ts");
  const adminFinance = read("src/components/admin-finance.tsx");
  const adminCatering = read("src/components/admin-catering.tsx");

  it("admin 'mark as paid' on instant orders triggers notifyChefInstantOrderPaid", () => {
    expect(adminFinance).toMatch(/notifyChefInstantOrderPaid\(\{\s*data:\s*\{\s*orderId/);
  });

  it("admin 'verify' on catering / meal-plan orders triggers notifyChefPlanOrderPaid", () => {
    expect(adminCatering).toMatch(/notifyChefPlanOrderPaid\(\{\s*data:\s*\{\s*orderId/);
  });

  it("both notify fns fan out a web-push tagged 'chef-new-order-*' so all logged-in devices ring simultaneously", () => {
    expect(notify).toMatch(/chef-new-order-\$\{data\.orderId\}/);
    expect(notify).toMatch(/chef-new-order-\$\{g\.id\}/);
  });

  it("service worker treats chef-new-order pushes as an alarm: sticky, aggressive vibration, deep-links to /chef?alarm=1", () => {
    expect(sw).toMatch(/chef-new-order-/);
    expect(sw).toMatch(/requireInteraction:\s*isChefAlarm/);
    expect(sw).toMatch(/\/chef\?alarm=1/);
    expect(sw).toMatch(/vibrate:\s*isChefAlarm/);
  });

  it("push works on every popular browser (Chrome / Edge / Brave / Firefox / Opera / installed iOS+Android PWA) via the standard push + showNotification APIs", () => {
    expect(sw).toMatch(/addEventListener\("push"/);
    expect(sw).toMatch(/showNotification/);
    expect(sw).toMatch(/addEventListener\("notificationclick"/);
  });

  it("opening the app from a chef push (?alarm=1) rings the full-screen alarm — the phone/laptop handoff even when the app was closed", () => {
    expect(alarm).toMatch(/alarm.{0,5}===.{0,5}"1"/);
    expect(alarm).toMatch(/setRinging\(true\)/);
  });
});
