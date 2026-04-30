import { createFileRoute } from "@tanstack/react-router";
import { LegalHeader, Section } from "./terms";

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
    <div className="min-h-screen bg-background">
      <LegalHeader />
      <main className="max-w-3xl mx-auto px-5 py-12">
        <h1 className="font-display font-black text-4xl text-cocoa mb-2">Refund Policy</h1>
        <p className="text-sm text-muted-foreground mb-8">Last updated: April 2026</p>

        <Section title="Full refund">
          - Order never reached you.<br />
          - Wrong food was delivered.<br />
          - Food was unsafe to eat (spoiled, contaminated).
        </Section>
        <Section title="Partial refund">
          - One or more items missing from the delivery.<br />
          - Food arrived significantly cold or damaged due to delivery.
        </Section>
        <Section title="No refund">
          - You changed your mind after the cook started cooking.<br />
          - You disliked the taste (subjective preference). We'll share your feedback with the cook.<br />
          - Wrong address provided by you.
        </Section>
        <Section title="How to request">
          Open your order in the Orders sheet and tap "Report a problem" within 24 hours of delivery. We respond within 2 business days. bKash refunds take 1–3 days. Cash refunds are issued as Ghorer Ranna credit.
        </Section>
      </main>
    </div>
  );
}
