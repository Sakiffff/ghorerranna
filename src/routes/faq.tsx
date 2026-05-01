import { createFileRoute, Link } from "@tanstack/react-router";
import { LegalHeader, LegalHero } from "./terms";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  HelpCircle,
  ShieldCheck,
  Clock,
  CalendarClock,
  CreditCard,
  MapPin,
  AlertTriangle,
  ChefHat,
  Bike,
  ArrowRight,
} from "lucide-react";

export const Route = createFileRoute("/faq")({
  head: () => ({
    meta: [
      { title: "FAQ — Ghorer Ranna" },
      { name: "description", content: "Common questions about ordering home-cooked food in Dhaka." },
      { property: "og:title", content: "Ghorer Ranna · Frequently asked questions" },
      { property: "og:description", content: "Everything you need to know before your first home-cooked order." },
    ],
  }),
  component: FaqPage,
});

const faqs = [
  { Icon: ShieldCheck, q: "Is the food hygienic?", a: "Every cook on Ghorer Ranna is interviewed and their kitchen is reviewed before they go live. We continuously monitor reviews and remove cooks who fall below 4 stars." },
  { Icon: Clock, q: "How long does delivery take?", a: "Most home-cooked meals take 45–90 minutes from order to doorstep, depending on cook prep time and your distance from the kitchen." },
  { Icon: CalendarClock, q: "Can I order in advance?", a: "Yes — many cooks accept pre-orders for lunch (order before 10am) and dinner (order before 5pm). Look for the 'Pre-order' badge." },
  { Icon: CreditCard, q: "How do I pay?", a: "Cash on delivery (default) or bKash. We're adding card and Nagad soon." },
  { Icon: MapPin, q: "Where do you deliver?", a: "Dhanmondi, Gulshan, Banani, Uttara, Mirpur, Mohakhali, and Bashundhara — expanding monthly." },
  { Icon: AlertTriangle, q: "What if my food is late or wrong?", a: "Open your order and tap 'Report a problem'. We respond within 2 hours during the day." },
  { Icon: ChefHat, q: "How do I become a home chef?", a: "Tap 'Become a Home Chef' on the home page or visit the cooks page. We approve new kitchens within 2 days." },
  { Icon: Bike, q: "How do I become a rider?", a: "Visit the rider page, sign up, and start accepting deliveries the same day. Earn ৳40 per delivery." },
];

function FaqPage() {
  return (
    <div className="min-h-screen bg-cream">
      <LegalHeader />
      <LegalHero
        eyebrow="Help center"
        Icon={HelpCircle}
        title="Questions? We've got answers."
        subtitle="Everything you need to know before your first home-cooked order."
      />

      <main className="max-w-3xl mx-auto px-5 pb-20 -mt-8 relative z-10">
        <div className="bg-background rounded-3xl border border-cocoa/10 shadow-xl overflow-hidden animate-fade-in">
          <Accordion type="single" collapsible className="w-full divide-y divide-cocoa/8">
            {faqs.map((f, i) => (
              <AccordionItem
                key={i}
                value={`item-${i}`}
                className="px-2 sm:px-4 border-0 group/item"
              >
                <AccordionTrigger className="text-left py-5 hover:no-underline group">
                  <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0 pr-2">
                    <div className="shrink-0 w-10 h-10 grid place-items-center rounded-2xl bg-gradient-to-br from-mango to-turmeric text-cocoa shadow-sm group-hover:scale-110 group-hover:rotate-[-6deg] transition-transform">
                      <f.Icon className="w-[18px] h-[18px]" />
                    </div>
                    <span className="font-display font-bold text-cocoa text-[15px] sm:text-base leading-snug">
                      {f.q}
                    </span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground pl-[3.75rem] sm:pl-[4.25rem] pr-2 pb-5 text-sm sm:text-[15px] leading-relaxed">
                  {f.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>

        {/* Still stuck */}
        <div className="relative mt-8 rounded-3xl overflow-hidden p-6 sm:p-8 animate-fade-in" style={{ animationDelay: "300ms" }}>
          <div className="absolute inset-0 -z-10 bg-gradient-to-br from-cocoa to-cocoa/90" />
          <div className="absolute inset-0 -z-10 opacity-40 [background:radial-gradient(circle_at_80%_20%,oklch(0.85_0.16_90/0.6)_0%,transparent_55%)]" />
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
            <div className="flex-1">
              <div className="text-[10px] uppercase tracking-[0.2em] font-bold text-mango">Still stuck?</div>
              <h3 className="mt-1 font-display font-black text-2xl sm:text-3xl text-cream">
                We're real humans — message us.
              </h3>
            </div>
            <a
              href="mailto:hello@ghorerranna.com"
              className="group inline-flex items-center justify-center gap-2 rounded-full bg-mango text-cocoa font-bold px-6 py-3.5 shadow-xl hover:scale-105 active:scale-95 transition-all whitespace-nowrap"
            >
              Email support
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </a>
          </div>
        </div>

        {/* Bottom links */}
        <div className="mt-6 grid grid-cols-2 gap-3">
          <Link
            to="/cooks"
            className="group rounded-2xl border border-cocoa/10 bg-background p-4 hover:border-leaf hover:shadow-lg transition-all"
          >
            <ChefHat className="w-5 h-5 text-leaf" />
            <div className="mt-2 font-display font-bold text-cocoa text-sm">Become a chef</div>
            <div className="text-[11px] text-muted-foreground">Earn from your kitchen</div>
          </Link>
          <Link
            to="/rider"
            className="group rounded-2xl border border-cocoa/10 bg-background p-4 hover:border-turmeric hover:shadow-lg transition-all"
          >
            <Bike className="w-5 h-5 text-turmeric" />
            <div className="mt-2 font-display font-bold text-cocoa text-sm">Become a rider</div>
            <div className="text-[11px] text-muted-foreground">৳40 per delivery</div>
          </Link>
        </div>
      </main>
    </div>
  );
}
