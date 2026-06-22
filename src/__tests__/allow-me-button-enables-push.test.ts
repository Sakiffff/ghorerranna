import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const src = readFileSync(
  resolve(process.cwd(), "src/components/notification-prompt.tsx"),
  "utf8",
);

describe("floating 'Allow Me!' button actually enables push (not just opens modal)", () => {
  it("the floating CTA's onClick calls the allow() handler directly", () => {
    // Find the floating button block and assert its onClick is `allow`, not setOpen.
    const match = src.match(
      /data-testid="notification-floating-allow"[\s\S]{0,400}/,
    );
    expect(match, "floating Allow Me! button must exist").toBeTruthy();
    const floatingBlock = src.split('data-testid="notification-floating-allow"')[0]
      .slice(-400) + (match?.[0] ?? "");
    // onClick={allow} (not onClick={() => setOpen(true)})
    expect(src).toMatch(
      /onClick=\{allow\}[\s\S]{0,200}data-testid="notification-floating-allow"/,
    );
    expect(floatingBlock).not.toMatch(/onClick=\{\(\)\s*=>\s*setOpen\(true\)\}/);
  });

  it("allow() requests browser permission and persists the subscription server-side", () => {
    // Inside allow(): asks for permission, then calls ensurePushSubscriptionSaved.
    expect(src).toMatch(/Notification\.requestPermission\(\)/);
    expect(src).toMatch(/await ensurePushSubscriptionSaved\(\)/);
  });

  it("ensurePushSubscriptionSaved subscribes via PushManager and saves to the backend", () => {
    expect(src).toMatch(/pushManager\.subscribe\(\{[\s\S]*userVisibleOnly:\s*true/);
    expect(src).toMatch(/savePushSubscription\(\{\s*data:\s*\{[\s\S]*endpoint:/);
  });

  it("denied permission shows the 'how to re-enable' guide instead of silently failing", () => {
    expect(src).toMatch(/perm === "denied"[\s\S]{0,80}setShowHow\(true\)/);
  });
});
