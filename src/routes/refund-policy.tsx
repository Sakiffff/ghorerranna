import { createFileRoute } from "@tanstack/react-router";
import { LegalHeader, LegalHero, Section } from "./terms";
import {
  Wallet,
  CheckCircle2,
  CircleDollarSign,
  XCircle,
  HelpCircle,
} from "lucide-react";

export const Route = createFileRoute("/refund-policy")({
  head: () => ({
    meta: [
      { title: "Refund Policy — Ghorer Ranna" },
      { name: "description", content: "When and how Ghorer Ranna issues refunds." },
    ],
  }),
  component: RefundPage,
});

function RefundPage() {
  return (
    <div className="min-h-screen bg-cream">
      <LegalHeader />
      <LegalHero
        eyebrow="Refunds"
        Icon={Wallet}
        title="Fair, fast refunds."
        subtitle="If something goes wrong with your meal, we make it right — quickly."
        updated="Last updated · April 2026"
      />

      <main className="max-w-3xl mx-auto px-5 pb-20 -mt-8 relative z-10">
        <div className="grid gap-3">
          <Section title="Full refund" Icon={CheckCircle2} delay={0}>
            <ul className="list-disc pl-5 space-y-1">
              <li>Order never reached you.</li>
              <li>Wrong food was delivered.</li>
              <li>Food was unsafe to eat (spoiled, contaminated).</li>
            </ul>
          </Section>
          <Section title="Partial refund" Icon={CircleDollarSign} delay={60}>
            <ul className="list-disc pl-5 space-y-1">
              <li>One or more items missing from the delivery.</li>
              <li>Food arrived significantly cold or damaged due to delivery.</li>
            </ul>
          </Section>
          <Section title="No refund" Icon={XCircle} delay={120}>
            <ul className="list-disc pl-5 space-y-1">
              <li>You changed your mind after the cook started cooking.</li>
              <li>You disliked the taste (subjective preference). We'll share your feedback with the cook.</li>
              <li>Wrong address provided by you.</li>
            </ul>
          </Section>
          <Section title="How to request" Icon={HelpCircle} delay={180}>
            Open your order in the Orders sheet and tap{" "}
            <span className="font-semibold text-cocoa">"Report a problem"</span> within 24 hours of delivery.
            We respond within 2 business days. bKash refunds take 1–3 days. Cash refunds are issued as Ghorer Ranna credit.
          </Section>
        </div>
      </main>
    </div>
  );
}
