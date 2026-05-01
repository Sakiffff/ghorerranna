import { createFileRoute, Link } from "@tanstack/react-router";
import { BackButton } from "@/components/back-button";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service — Ghorer Ranna" },
      { name: "description", content: "Terms governing the use of Ghorer Ranna home-food delivery." },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <div className="min-h-screen bg-background">
      <LegalHeader />
      <main className="max-w-3xl mx-auto px-5 py-12 prose-style">
        <h1 className="font-display font-black text-4xl text-cocoa mb-2">Terms of Service</h1>
        <p className="text-sm text-muted-foreground mb-8">Last updated: April 2026</p>

        <Section title="1. Who we are">
          Ghorer Ranna is a marketplace that connects home cooks in Dhaka with customers who want home-cooked meals. We are not a restaurant. Cooks prepare meals from their own kitchens.
        </Section>
        <Section title="2. Your account">
          You must be 18+ to place orders. You're responsible for keeping your password safe and for activity on your account.
        </Section>
        <Section title="3. Orders and payment">
          Orders are placed directly with home cooks via our platform. You may pay by cash on delivery or bKash. Once a cook starts cooking, orders cannot be cancelled.
        </Section>
        <Section title="4. Delivery">
          Delivery times are estimates. Riders are independent contractors. We are not liable for delays caused by traffic, weather, or address errors.
        </Section>
        <Section title="5. Food quality and allergens">
          Cooks list ingredients and allergens to the best of their knowledge. If you have a severe allergy, contact the cook directly before ordering. We are not liable for allergic reactions.
        </Section>
        <Section title="6. Refunds">
          See our <Link to="/refund-policy" className="text-leaf underline">Refund Policy</Link>.
        </Section>
        <Section title="7. Account suspension">
          We may suspend accounts that abuse the platform, file false disputes, or violate community standards.
        </Section>
        <Section title="8. Contact">
          Questions? Email hello@ghorerranna.com or call our support line.
        </Section>
      </main>
    </div>
  );
}

export function LegalHeader() {
  return (
    <header className="border-b border-border bg-cream py-4">
      <div className="max-w-7xl mx-auto px-5 flex items-center justify-between gap-3">
        <Link to="/" className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-2xl bg-primary grid place-items-center text-xl rotate-[-6deg]">🍲</div>
          <span className="font-display font-black text-cocoa hidden xs:inline">Ghorer Ranna</span>
        </Link>
        <BackButton to="/" label="Back to home" />
      </div>
    </header>
  );
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-6">
      <h2 className="font-display font-bold text-xl text-cocoa mb-2">{title}</h2>
      <p className="text-muted-foreground leading-relaxed">{children}</p>
    </section>
  );
}
