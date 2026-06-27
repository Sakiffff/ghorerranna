import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");

describe("chef new-order alarm", () => {
  const src = read("src/components/chef-order-alarm.tsx");

  it("subscribes to INSERTs on order_groups via Realtime", () => {
    expect(src).toMatch(/supabase[\s\S]{0,20}\.channel\(/);
    expect(src).toMatch(/event:\s*"INSERT"[\s\S]{0,80}table:\s*"order_groups"/);
  });

  it("also subscribes to INSERTs on daily_meal_orders (catering / meal plans)", () => {
    expect(src).toMatch(/event:\s*"INSERT"[\s\S]{0,80}table:\s*"daily_meal_orders"/);
  });

  it("has a polling fallback so flaky Realtime never drops an order", () => {
    expect(src).toMatch(/setInterval\(\s*poll/);
  });

  it("filters incoming rows by chef_id so unrelated chefs never get alarmed", () => {
    expect(src).toMatch(/chefIds\.includes\(row\.chef_id\)/);
  });

  it("requests Notification permission as soon as the chef enters the app", () => {
    expect(src).toMatch(/Notification\.requestPermission/);
  });

  it("fires an OS-level Notification when ringing", () => {
    expect(src).toMatch(/new Notification\(/);
  });

  it("unlocks audio on first user gesture (iOS Safari requirement)", () => {
    expect(src).toMatch(/addEventListener\("pointerdown"/);
    expect(src).toMatch(/AudioContext/);
    expect(src).toMatch(/webkitAudioContext/);
  });

  it("vibrates on mobile devices when supported", () => {
    expect(src).toMatch(/navigator\.vibrate/);
  });

  it("renders a full-screen overlay with the logo, Go to Orders, and Reject buttons", () => {
    expect(src).toMatch(/data-testid="chef-order-alarm"/);
    expect(src).toMatch(/Go to Orders/);
    expect(src).toMatch(/Reject/);
    expect(src).toMatch(/from "@\/assets\/logo\.png"/);
  });

  it("is wired into the chef dashboard for all of the chef's kitchens", () => {
    const chef = read("src/routes/chef.tsx");
    expect(chef).toMatch(/import \{ ChefOrderAlarm \}/);
    expect(chef).toMatch(/<ChefOrderAlarm[\s\S]{0,200}chefIds=\{chefs\.map/);
  });
});
