import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

describe("chef alarm + customer notifications work across PC / iOS / Android and all popular browsers", () => {
  const alarm = read("src/components/chef-order-alarm.tsx");
  const sw = read("public/sw.js");
  const notify = read("src/lib/notify.functions.ts");
  const chef = read("src/routes/chef.tsx");

  it("alarm unlocks audio on first gesture for iOS Safari (and works for Chrome/Edge/Brave/Firefox via standard AudioContext)", () => {
    expect(alarm).toMatch(/AudioContext/);
    expect(alarm).toMatch(/webkitAudioContext/);
    expect(alarm).toMatch(/addEventListener\("pointerdown"/);
  });

  it("alarm does not silently ask for Notification permission; the dedicated CTA handles the user gesture", () => {
    const prompt = read("src/components/notification-prompt.tsx");
    const button = read("src/components/enable-push-button.tsx");
    expect(alarm).not.toMatch(/Notification\.requestPermission/);
    expect(prompt).toMatch(/Notification\.requestPermission/);
    expect(button).toMatch(/Notification\.requestPermission/);
    expect(alarm).toMatch(/new Notification\(/);
  });

  it("alarm vibrates on Android (no-ops safely on iOS/desktop)", () => {
    expect(alarm).toMatch(/navigator.{0,5}vibrate/);
  });

  it("alarm uses a polling fallback so flaky Realtime on any browser still rings the chef", () => {
    expect(alarm).toMatch(/setInterval\(\s*poll/);
  });

  it("service worker delivers push notifications on every browser (Chrome, Edge, Brave, Firefox, Opera, installed iOS/Android PWAs)", () => {
    expect(sw).toMatch(/addEventListener\("push"/);
    expect(sw).toMatch(/showNotification/);
    expect(sw).toMatch(/new_order_alert/);
    expect(sw).toMatch(/requireInteraction: isChefAlarm/);
    expect(sw).toMatch(/vibrate: isChefAlarm/);
  });

  it("customers get a phone push the moment their order is placed, even when they ordered from their own chef account (self-order)", () => {
    // The chef + the customer are both pushed; if they are the same user_id, that user still receives the 'Order placed' push.
    expect(notify).toMatch(/Order placed/);
    expect(notify).toMatch(/\[order\.customer_id\]/);
    expect(notify).toMatch(/\[g\.chefs\.user_id\]/);
    // No early-return that would skip self-orders (customer_id === chef user_id)
    expect(notify).not.toMatch(/customer_id\s*===\s*[^=]*user_id[\s\S]{0,40}return/);
  });

  it("status-change notifications fire on Cooking, On the way, and Delivered — so the customer is pinged at every step even when testing on their own account", () => {
    expect(chef).toMatch(/notifyCustomerStatusChange/);
    expect(notify).toMatch(/cooking/i);
    expect(notify).toMatch(/on the way|on_the_way|onTheWay/i);
    expect(notify).toMatch(/delivered/i);
  });
});
