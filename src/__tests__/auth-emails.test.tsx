import { describe, it, expect } from "vitest";
import { render } from "@react-email/components";
import React from "react";
import { SignupEmail } from "@/lib/email-templates/signup";
import { RecoveryEmail } from "@/lib/email-templates/recovery";
import { MagicLinkEmail } from "@/lib/email-templates/magic-link";
import { InviteEmail } from "@/lib/email-templates/invite";
import { EmailChangeEmail } from "@/lib/email-templates/email-change";
import { ReauthenticationEmail } from "@/lib/email-templates/reauthentication";
import fs from "node:fs";
import path from "node:path";

const webhookSrc = fs.readFileSync(
  path.join(process.cwd(), "src/routes/lovable/email/auth/webhook.ts"),
  "utf8",
);

const props = {
  siteName: "ghorerranna",
  siteUrl: "https://ghorerrannaapp.com",
  recipient: "user@example.com",
  confirmationUrl: "https://ghorerrannaapp.com/reset-password#token=abc123",
  token: "123456",
  email: "user@example.com",
  oldEmail: "old@example.com",
  newEmail: "new@example.com",
};

const templates: [string, React.ComponentType<any>][] = [
  ["signup", SignupEmail],
  ["recovery", RecoveryEmail],
  ["magiclink", MagicLinkEmail],
  ["invite", InviteEmail],
  ["email_change", EmailChangeEmail],
  ["reauthentication", ReauthenticationEmail],
];

describe("auth email templates", () => {
  for (const [name, Template] of templates) {
    it(`${name} renders html + text without throwing`, async () => {
      const el = React.createElement(Template, props);
      const html = await render(el);
      const text = await render(el, { plainText: true });
      expect(html).toContain("<html");
      expect(html.length).toBeGreaterThan(200);
      expect(text.length).toBeGreaterThan(20);
    });
  }

  it("signup and recovery include the action link", async () => {
    for (const Template of [SignupEmail, RecoveryEmail]) {
      const html = await render(React.createElement(Template, props));
      expect(html).toContain("token=abc123");
    }
  });
});

describe("auth email webhook wiring", () => {
  it("uses the verified sender subdomain", () => {
    expect(webhookSrc).toContain('SENDER_DOMAIN = "notify.ghorerrannaapp.com"');
    expect(webhookSrc).toContain('FROM_DOMAIN = "ghorerrannaapp.com"');
  });

  it("enqueues into the auth_emails queue instead of sending inline", () => {
    expect(webhookSrc).toContain("enqueue_email");
    expect(webhookSrc).toContain("auth_emails");
  });

  it("logs a pending row before enqueue and a failure row on error", () => {
    expect(webhookSrc).toContain("email_send_log");
    expect(webhookSrc).toContain("status: 'pending'");
    expect(webhookSrc).toContain("status: 'failed'");
  });

  it("verifies the webhook signature before doing any work", () => {
    const verifyAt = webhookSrc.indexOf("verifyWebhookRequest");
    const renderAt = webhookSrc.indexOf("await render(");
    expect(verifyAt).toBeGreaterThan(-1);
    expect(verifyAt).toBeLessThan(renderAt);
  });

  it("maps every supported auth action type to a template and subject", () => {
    for (const [name] of templates) {
      expect(webhookSrc).toContain(`${name}:`);
    }
  });
});

describe("client auth email triggers", () => {
  const authSrc = fs.readFileSync(path.join(process.cwd(), "src/routes/auth.tsx"), "utf8");

  it("password reset points at the /reset-password page", () => {
    expect(authSrc).toContain("resetPasswordForEmail");
    expect(authSrc).toContain("/reset-password`");
  });

  it("signup sets an email redirect so confirmation links return to the app", () => {
    expect(authSrc).toContain("emailRedirectTo");
    expect(authSrc).toContain("/auth/callback`");
  });

  it("a /reset-password route exists to complete the flow", () => {
    expect(fs.existsSync(path.join(process.cwd(), "src/routes/reset-password.tsx"))).toBe(true);
  });
});
