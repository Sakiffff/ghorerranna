import { createFileRoute } from "@tanstack/react-router";
import { LegalHeader, LegalHero, Section } from "./terms";
import {
  ShieldCheck,
  Database,
  Workflow,
  Users2,
  KeyRound,
  Cookie,
} from "lucide-react";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — Ghorer Ranna" },
      { name: "description", content: "How Ghorer Ranna collects, uses, and protects your data." },
    ],
  }),
  component: PrivacyPage,
});

const sections = [
  { Icon: Database, title: "What we collect", body: "Your name, email, phone number, delivery addresses, and order history. We collect rider live location only while a delivery is in progress." },
  { Icon: Workflow, title: "How we use it", body: "To deliver your orders, contact you about issues, send order updates, and improve the service." },
  { Icon: Users2, title: "Who we share with", body: "The cook fulfilling your order receives your name and items. The rider receives your name, address, and phone. We do not sell data to third parties." },
  { Icon: KeyRound, title: "Your rights", body: "You can request deletion of your account and data at any time by emailing hello@ghorerranna.com." },
  { Icon: Cookie, title: "Cookies", body: "We use cookies for sign-in and to remember your preferences. No advertising cookies." },
];

function PrivacyPage() {
  return (
    <div className="min-h-screen bg-cream">
      <LegalHeader />
      <LegalHero
        eyebrow="Privacy"
        Icon={ShieldCheck}
        title="Your data, treated like family."
        subtitle="What we collect, why we collect it, and the rights you always have."
        updated="Last updated · April 2026"
      />
      <main className="max-w-3xl mx-auto px-5 pb-20 -mt-8 relative z-10">
        <div className="grid gap-3">
          {sections.map((s, i) => (
            <Section key={s.title} title={s.title} Icon={s.Icon} delay={i * 60}>
              {s.body}
            </Section>
          ))}
        </div>
      </main>
    </div>
  );
}
