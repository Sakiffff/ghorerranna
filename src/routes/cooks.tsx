import { createFileRoute, Link } from "@tanstack/react-router";
import { LegalHeader } from "./terms";

export const Route = createFileRoute("/cooks")({
  head: () => ({
    meta: [
      { title: "Earn from your kitchen — Ghorer Ranna for cooks" },
      { name: "description", content: "Turn your home cooking into income. List your menu on Ghorer Ranna and earn ৳15,000–40,000/month." },
      { property: "og:title", content: "Earn ৳15,000–40,000/month cooking from home" },
      { property: "og:description", content: "We bring you customers and handle delivery. You cook." },
    ],
  }),
  component: CooksPage,
});

function CooksPage() {
  return (
    <div className="min-h-screen bg-background">
      <LegalHeader />
      <main>
        <section className="bg-gradient-to-br from-mango/40 via-cream to-background py-16 px-5">
          <div className="max-w-4xl mx-auto text-center">
            <div className="text-6xl mb-4">👩‍🍳</div>
            <h1 className="font-display font-black text-4xl md:text-6xl text-cocoa">
              Apnar ranna,<br /><span className="italic text-leaf">apnar income.</span>
            </h1>
            <p className="mt-6 text-lg text-muted-foreground max-w-xl mx-auto">
              Cook from home. We bring you customers, handle delivery, and process payments. You earn ৳15,000–40,000 per month.
            </p>
            <Link to="/auth" className="inline-block mt-8 bg-cocoa text-cream font-bold px-8 py-4 rounded-full hover:bg-leaf transition shadow-xl">
              Start cooking with us →
            </Link>
          </div>
        </section>

        <section className="max-w-5xl mx-auto px-5 py-16 grid md:grid-cols-3 gap-6">
          {[
            { emoji: "📱", t: "List your menu", d: "Tell us what you cook and set your prices. Approved within 2 days." },
            { emoji: "🛵", t: "We handle delivery", d: "Riders pick up from your door and deliver to customers. You focus on cooking." },
            { emoji: "💰", t: "Get paid weekly", d: "bKash payouts every Sunday. Zero commission — you keep 100% of what your food earns." },
          ].map((s) => (
            <div key={s.t} className="bg-cream rounded-3xl p-6 border border-border">
              <div className="text-4xl mb-3">{s.emoji}</div>
              <h3 className="font-display font-bold text-xl text-cocoa">{s.t}</h3>
              <p className="text-sm text-muted-foreground mt-2">{s.d}</p>
            </div>
          ))}
        </section>

        <section className="bg-cocoa text-cream py-16 px-5">
          <div className="max-w-3xl mx-auto text-center">
            <h2 className="font-display font-black text-3xl md:text-4xl">Who cooks with us?</h2>
            <p className="mt-4 opacity-90">
              Mothers feeding their families. Retirees who love to cook. Students earning tuition. Aunties with secret biriyani recipes. If you cook with love, we want you.
            </p>
            <Link to="/auth" className="inline-block mt-8 bg-primary text-cocoa font-bold px-8 py-4 rounded-full hover:bg-mango transition">
              Apply in 5 minutes
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
