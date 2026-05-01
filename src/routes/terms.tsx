import { createFileRoute, Link } from "@tanstack/react-router";
import { BackButton } from "@/components/back-button";
import logo from "@/assets/logo.png";
import {
  ScrollText,
  UserCircle2,
  CreditCard,
  Bike,
  ShieldAlert,
  RefreshCw,
  Ban,
  Mail,
  Building2,
} from "lucide-react";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service — Ghorer Ranna" },
      { name: "description", content: "Terms governing the use of Ghorer Ranna home-food delivery." },
    ],
  }),
  component: TermsPage,
});

const sections = [
  { icon: Building2, title: "1. Who we are", body: "Ghorer Ranna is a marketplace that connects home cooks in Dhaka with customers who want home-cooked meals. We are not a restaurant. Cooks prepare meals from their own kitchens." },
  { icon: UserCircle2, title: "2. Your account", body: "You must be 18+ to place orders. You're responsible for keeping your password safe and for activity on your account." },
  { icon: CreditCard, title: "3. Orders and payment", body: "Orders are placed directly with home cooks via our platform. You may pay by cash on delivery or bKash. Once a cook starts cooking, orders cannot be cancelled." },
  { icon: Bike, title: "4. Delivery", body: "Delivery times are estimates. Riders are independent contractors. We are not liable for delays caused by traffic, weather, or address errors." },
  { icon: ShieldAlert, title: "5. Food quality and allergens", body: "Cooks list ingredients and allergens to the best of their knowledge. If you have a severe allergy, contact the cook directly before ordering. We are not liable for allergic reactions." },
  { icon: RefreshCw, title: "6. Refunds", body: "See our Refund Policy for full details on when refunds are issued.", link: { to: "/refund-policy", label: "Read refund policy" } },
  { icon: Ban, title: "7. Account suspension", body: "We may suspend accounts that abuse the platform, file false disputes, or violate community standards." },
  { icon: Mail, title: "8. Contact", body: "Questions? Email hello@ghorerranna.com or call our support line." },
];

function TermsPage() {
  return (
    <div className="min-h-screen bg-cream">
      <LegalHeader />
      <LegalHero
        eyebrow="Legal"
        Icon={ScrollText}
        title="Terms of Service"
        subtitle="The simple rules that keep our home-food family safe and fair."
        updated="Last updated · April 2026"
      />
      <main className="max-w-3xl mx-auto px-5 pb-20 -mt-8 relative z-10">
        <div className="grid gap-3">
          {sections.map((s, i) => (
            <Section key={s.title} title={s.title} Icon={s.icon} delay={i * 60}>
              {s.body}
              {s.link && (
                <>
                  {" "}
                  <Link to={s.link.to} className="text-leaf font-semibold underline-offset-4 hover:underline">
                    {s.link.label} →
                  </Link>
                </>
              )}
            </Section>
          ))}
        </div>
      </main>
    </div>
  );
}

export function LegalHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-cocoa/10 bg-cream/85 backdrop-blur-xl py-3">
      <div className="max-w-7xl mx-auto px-5 flex items-center justify-between gap-3">
        <Link to="/" className="group flex items-center gap-2.5">
          <div className="relative">
            <div className="absolute inset-0 -z-10 rounded-2xl bg-gradient-to-br from-mango to-turmeric blur-md opacity-60 group-hover:opacity-90 transition-opacity" />
            <img
              src={logo}
              alt="Ghorer Ranna"
              className="h-9 w-9 rounded-2xl object-contain bg-cream p-0.5 ring-1 ring-cocoa/10 group-hover:rotate-[-6deg] transition-transform"
            />
          </div>
          <div className="leading-tight">
            <div className="font-display font-black text-cocoa tracking-tight text-[15px]">Ghorer Ranna</div>
            <div className="text-[10px] uppercase tracking-[0.18em] text-cocoa/55 font-bold">Home-cooked · Dhaka</div>
          </div>
        </Link>
        <BackButton to="/" label="Back to home" />
      </div>
    </header>
  );
}

export function LegalHero({
  eyebrow,
  Icon,
  title,
  subtitle,
  updated,
}: {
  eyebrow: string;
  Icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle: string;
  updated?: string;
}) {
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0 -z-10 bg-gradient-to-br from-mango via-turmeric/80 to-mango" />
      <div className="absolute inset-0 -z-10 opacity-50 [background:radial-gradient(circle_at_15%_20%,oklch(0.97_0.02_85)_0%,transparent_55%),radial-gradient(circle_at_85%_80%,oklch(0.62_0.13_145/0.35)_0%,transparent_55%)]" />
      <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-cream/40 blur-3xl animate-float -z-10" />

      <div className="max-w-3xl mx-auto px-5 pt-12 pb-20 text-cocoa animate-fade-in">
        <div className="inline-flex items-center gap-2 rounded-full bg-cocoa text-cream px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] shadow-lg">
          <Icon className="w-3.5 h-3.5 text-mango" />
          {eyebrow}
        </div>
        <h1 className="mt-5 font-display font-black tracking-tight text-4xl sm:text-5xl lg:text-6xl leading-[1]">
          {title}
        </h1>
        <p className="mt-4 text-base sm:text-lg text-cocoa/80 max-w-xl font-medium">{subtitle}</p>
        {updated && (
          <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.18em] text-cocoa/60">{updated}</p>
        )}
      </div>
    </section>
  );
}

export function Section({
  title,
  children,
  Icon,
  delay = 0,
}: {
  title: string;
  children: React.ReactNode;
  Icon?: React.ComponentType<{ className?: string }>;
  delay?: number;
}) {
  return (
    <section
      className="group bg-background rounded-3xl border border-cocoa/10 p-5 sm:p-6 shadow-sm hover:shadow-xl hover:-translate-y-0.5 hover:border-turmeric/40 transition-all animate-fade-in"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-start gap-4">
        {Icon && (
          <div className="shrink-0 w-11 h-11 grid place-items-center rounded-2xl bg-gradient-to-br from-mango to-turmeric text-cocoa shadow-md group-hover:scale-110 group-hover:rotate-[-6deg] transition-transform">
            <Icon className="w-5 h-5" />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <h2 className="font-display font-black text-lg sm:text-xl text-cocoa">{title}</h2>
          <div className="mt-1.5 text-sm sm:text-[15px] text-muted-foreground leading-relaxed">{children}</div>
        </div>
      </div>
    </section>
  );
}
