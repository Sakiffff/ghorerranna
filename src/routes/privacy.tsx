import { createFileRoute } from "@tanstack/react-router";
import { LegalHeader, Section } from "./terms";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — Ghorer Ranna" },
      { name: "description", content: "How Ghorer Ranna collects, uses, and protects your data." },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background">
      <LegalHeader />
      <main className="max-w-3xl mx-auto px-5 py-12">
        <h1 className="font-display font-black text-4xl text-cocoa mb-2">Privacy Policy</h1>
        <p className="text-sm text-muted-foreground mb-8">Last updated: April 2026</p>

        <Section title="What we collect">
          Your name, email, phone number, delivery addresses, and order history. We collect rider live location only while a delivery is in progress.
        </Section>
        <Section title="How we use it">
          To deliver your orders, contact you about issues, send order updates, and improve the service.
        </Section>
        <Section title="Who we share with">
          The cook fulfilling your order receives your name and items. The rider receives your name, address, and phone. We do not sell data to third parties.
        </Section>
        <Section title="Your rights">
          You can request deletion of your account and data at any time by emailing hello@ghorerranna.com.
        </Section>
        <Section title="Cookies">
          We use cookies for sign-in and to remember your preferences. No advertising cookies.
        </Section>
      </main>
    </div>
  );
}
