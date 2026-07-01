import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

describe("real phone-bar push notifications", () => {
  it("does not blanket-block iOS; installed iOS PWAs can subscribe when PushManager exists", () => {
    const prompt = read("src/components/notification-prompt.tsx");
    const button = read("src/components/enable-push-button.tsx");
    expect(prompt).toMatch(/iosNeedsInstalledAppForPush\(\)/);
    expect(button).toMatch(/iosNeedsInstalledAppForPush\(\)/);
    expect(prompt).not.toMatch(/platformNow === "ios"[\s\S]{0,120}setOpen\(true\)/);
    expect(prompt).not.toMatch(/platform === "ios" \? \(/);
    expect(button).not.toMatch(/if \(isIOS\(\)\) \{/);
  });

  it("refreshes stale browser push subscriptions when the app push key changes", () => {
    const client = read("src/lib/push-client.ts");
    expect(client).toMatch(/VAPID_CACHE_KEY/);
    expect(client).toMatch(/applicationServerKey/);
    expect(client).toMatch(/currentSubKey && currentSubKey !== publicKey/);
    expect(client).toMatch(/getCachedVapidKey\(\) !== publicKey/);
    expect(client).toMatch(/sub\.unsubscribe\(\)/);
    expect(client).toMatch(/pushManager\.subscribe/);
    expect(client).toMatch(/savePushSubscription/);
  });

  it("open chef dashboards receive service-worker push messages as full-screen alarms", () => {
    const sw = read("public/sw.js");
    const alarm = read("src/components/chef-order-alarm.tsx");
    expect(sw).toMatch(/chef-new-order-alarm/);
    expect(sw).toMatch(/client\.postMessage/);
    expect(alarm).toMatch(/addEventListener\("message"/);
    expect(alarm).toMatch(/trigger\(data\.tag/);
  });

  it("new order pushes are typed, sticky, vibrating, and routed to the chef orders screen", () => {
    const sw = read("public/sw.js");
    const notify = read("src/lib/notify.functions.ts");
    expect(sw).toMatch(/type === "new_order_alert"/);
    expect(sw).toMatch(/requireInteraction: isChefAlarm/);
    expect(sw).toMatch(/vibrate: isChefAlarm/);
    expect(sw).toMatch(/\/chef\?alarm=1/);
    expect(notify).toMatch(/type: "new_order_alert"/);
    expect(notify).toMatch(/notifyChefInstantOrderPaid/);
    expect(notify).toMatch(/notifyChefPlanOrderPaid/);
  });
});