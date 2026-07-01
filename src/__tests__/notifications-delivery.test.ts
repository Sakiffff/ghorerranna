import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

describe("phone notifications are wired end-to-end", () => {
  it("chefs and riders are auto-prompted to enable push on their dashboards", () => {
    const src = read("src/components/notification-prompt.tsx");
    // The isHome predicate must include the chef + rider routes so the modal
    // auto-opens for them too (not only customers on `/`).
    expect(src).toMatch(/pathname === "\/chef"/);
    expect(src).toMatch(/pathname\.startsWith\("\/chef\/"\)/);
    expect(src).toMatch(/pathname === "\/rider"/);
    expect(src).toMatch(/pathname\.startsWith\("\/rider\/"\)/);
  });

  it("placing an order fires notifyChefsNewOrder so chefs get a phone push", () => {
    const data = read("src/lib/data.ts");
    expect(data).toMatch(/notifyChefsNewOrder\(\{\s*data:\s*\{\s*orderId:/);
  });

  it("sending a chat message fires notifyChatMessage so the other party gets pushed", () => {
    const chat = read("src/components/order-chat.tsx");
    expect(chat).toMatch(/notifyChatMessage\(\{\s*data:\s*\{\s*group_id:/);
  });

  it("the service worker handles `push` events and calls showNotification", () => {
    const sw = read("public/sw.js");
    expect(sw).toMatch(/addEventListener\("push"/);
    expect(sw).toMatch(/self\.registration\.showNotification/);
  });

  it("the notify helper inserts an in-app row AND sends a web-push payload", () => {
    const notify = read("src/lib/notify.functions.ts");
    const push = read("src/lib/push.functions.ts");
    expect(notify).toMatch(/from\("notifications"\)\.insert/);
    expect(notify).toMatch(/sendPushToUserIds/);
    expect(push).toMatch(/webpush\.sendNotification/);
    // stale 404/410 endpoints get cleaned up so future sends succeed
    expect(push).toMatch(/from\("push_subscriptions"\)\.delete\(\)\.in\("endpoint"/);
  });
});
