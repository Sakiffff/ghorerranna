import { createFileRoute } from "@tanstack/react-router";
import { LegalHeader } from "./terms";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

export const Route = createFileRoute("/faq")({
  head: () => ({
    meta: [
      { title: "FAQ — Ghorer Ranna" },
      { name: "description", content: "Common questions about ordering home-cooked food in Dhaka." },
    ],
  }),
  component: FaqPage,
});

const faqs = [
  { q: "Is the food hygienic?", a: "Every cook on Ghorer Ranna is interviewed and their kitchen is reviewed before they go live. We continuously monitor reviews and remove cooks who fall below 4 stars." },
  { q: "How long does delivery take?", a: "Most home-cooked meals take 45–90 minutes from order to doorstep, depending on cook prep time and your distance from the kitchen." },
  { q: "Can I order in advance?", a: "Yes — many cooks accept pre-orders for lunch (order before 10am) and dinner (order before 5pm). Look for the 'Pre-order' badge." },
  { q: "How do I pay?", a: "Cash on delivery (default) or bKash. We're adding card and Nagad soon." },
  { q: "Where do you deliver?", a: "Dhanmondi, Gulshan, Banani, Uttara, Mirpur, Mohakhali, and Bashundhara — expanding monthly." },
  { q: "What if my food is late or wrong?", a: "Open your order and tap 'Report a problem'. We respond within 2 hours during the day." },
  { q: "How do I become a home chef?", a: "Tap 'Become a Home Chef' on the home page or visit the cooks page. We approve new kitchens within 2 days." },
  { q: "How do I become a rider?", a: "Visit /rider, sign up, and start accepting deliveries the same day. Earn ৳40 per delivery." },
];

function FaqPage() {
  return (
    <div className="min-h-screen bg-background">
      <LegalHeader />
      <main className="max-w-3xl mx-auto px-5 py-12">
        <h1 className="font-display font-black text-4xl text-cocoa mb-2">Frequently asked questions</h1>
        <p className="text-muted-foreground mb-8">Everything you need to know before your first order.</p>
        <Accordion type="single" collapsible className="w-full">
          {faqs.map((f, i) => (
            <AccordionItem key={i} value={`item-${i}`}>
              <AccordionTrigger className="text-left font-display font-bold text-cocoa">{f.q}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </main>
    </div>
  );
}
