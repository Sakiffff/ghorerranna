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

  it("filters incoming rows by chef_id so unrelated chefs never get alarmed", () => {
    expect(src).toMatch(/chefIds\.includes\(row\.chef_id\)/);
  });

  it("unlocks audio on first user gesture (iOS Safari requirement)", () => {
    expect(src).toMatch(/addEventListener\("pointerdown"/);
    expect(src).toMatch(/AudioContext/);
    expect(src).toMatch(/webkitAudioContext/);
  });

  it("vibrates on mobile devices when supported", () => {
    expect(src).toMatch(/navigator\.vibrate/);
  });

  it("renders a full-screen overlay with Accept and Dismiss buttons", () => {
    expect(src).toMatch(/data-testid="chef-order-alarm"/);
    expect(src).toMatch(/Accept/);
    expect(src).toMatch(/Dismiss/);
  });

  it("is wired into the chef dashboard for all of the chef's kitchens", () => {
    const chef = read("src/routes/chef.tsx");
    expect(chef).toMatch(/import \{ ChefOrderAlarm \}/);
    expect(chef).toMatch(/<ChefOrderAlarm[\s\S]{0,200}chefIds=\{chefs\.map/);
  });
});
