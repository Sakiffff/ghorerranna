import { createFileRoute } from "@tanstack/react-router";
import heroThali from "@/assets/hero-thali.jpg";
import biriyani from "@/assets/dish-biriyani.jpg";
import rui from "@/assets/dish-rui.jpg";
import luchi from "@/assets/dish-luchi.jpg";
import tehari from "@/assets/dish-tehari.jpg";
import khichuri from "@/assets/dish-khichuri.jpg";
import polao from "@/assets/dish-polao.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Ghorer Ranna — Home-cooked food, delivered in Dhaka" },
      { name: "description", content: "Order real homemade Bangladeshi food from talented home chefs across Dhaka. Biriyani, rui maach, khichuri and more — cooked with love, delivered hot." },
      { property: "og:title", content: "Ghorer Ranna — ঘরের রান্না, ঘরে পৌঁছে যাবে" },
      { property: "og:description", content: "Real home cooks. Real Bangladeshi flavors. Delivered across Dhaka." },
    ],
  }),
  component: Index,
});

const cuisines = [
  { name: "Biriyani", emoji: "🍚" },
  { name: "Maach-Bhaat", emoji: "🐟" },
  { name: "Bhorta", emoji: "🌶️" },
  { name: "Pitha", emoji: "🥮" },
  { name: "Tehari", emoji: "🍛" },
  { name: "Khichuri", emoji: "🍲" },
  { name: "Iftar", emoji: "🌙" },
  { name: "Mishti", emoji: "🍡" },
];

const chefs = [
  { dish: "Kacchi Biriyani", chef: "Munni's Kitchen", area: "Dhanmondi", price: 280, rating: 4.9, time: "35 min", img: biriyani, badge: "🔥 Hot" },
  { dish: "Rui Maach & Bhaat", chef: "Tahmina's Rannaghor", area: "Mirpur", price: 220, rating: 4.8, time: "40 min", img: rui, badge: "🐟 Fresh" },
  { dish: "Luchi & Aloor Dom", chef: "Shapla's Breakfast", area: "Mohakhali", price: 150, rating: 4.7, time: "25 min", img: luchi, badge: "🌅 Morning" },
  { dish: "Beef Tehari", chef: "Roksana Apa", area: "Uttara", price: 260, rating: 4.9, time: "45 min", img: tehari, badge: "💯 Popular" },
  { dish: "Chicken Khichuri", chef: "Salma's Comfort", area: "Banani", price: 180, rating: 4.8, time: "30 min", img: khichuri, badge: "☔ Rainy fav" },
  { dish: "Morog Polao", chef: "Nasrin's Dawat", area: "Gulshan", price: 320, rating: 5.0, time: "50 min", img: polao, badge: "✨ New" },
];

function Index() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Nav />
      <Hero />
      <CuisineStrip />
      <ChefsGrid />
      <HowItWorks />
      <ChefCTA />
      <Footer />
    </div>
  );
}

function Nav() {
  return (
    <header className="sticky top-0 z-50 backdrop-blur-md bg-background/80 border-b border-border/60">
      <div className="max-w-7xl mx-auto flex items-center justify-between px-5 py-3">
        <a href="/" className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-2xl bg-primary grid place-items-center text-2xl shadow-md rotate-[-6deg]">🍲</div>
          <div className="leading-tight">
            <div className="font-display font-black text-xl text-cocoa">Ghorer Ranna</div>
            <div className="text-[10px] tracking-widest text-muted-foreground uppercase">ঘরের রান্না</div>
          </div>
        </a>
        <div className="hidden md:flex items-center gap-2 bg-cream rounded-full px-4 py-2 border border-border w-[420px]">
          <span>📍</span>
          <input className="bg-transparent text-sm flex-1 outline-none" placeholder="Dhanmondi, Dhaka" defaultValue="Dhanmondi, Dhaka" />
          <button className="text-xs bg-primary text-primary-foreground rounded-full px-3 py-1 font-semibold">Change</button>
        </div>
        <div className="flex items-center gap-3">
          <a href="#become-chef" className="hidden sm:inline text-sm font-semibold text-cocoa hover:text-leaf transition">Become a Home Chef</a>
          <button className="bg-cocoa text-cream rounded-full px-4 py-2 text-sm font-semibold hover:bg-leaf transition">🛒 Cart</button>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0 -z-10 bg-gradient-to-br from-mango/40 via-cream to-background" />
      <div className="absolute -top-20 -right-20 w-96 h-96 rounded-full bg-primary/30 blur-3xl -z-10" />
      <div className="absolute bottom-0 -left-20 w-96 h-96 rounded-full bg-leaf/20 blur-3xl -z-10" />

      <div className="max-w-7xl mx-auto px-5 py-16 md:py-24 grid md:grid-cols-2 gap-12 items-center">
        <div>
          <div className="inline-flex items-center gap-2 bg-cocoa text-cream rounded-full px-4 py-1.5 text-xs font-semibold mb-6">
            <span className="w-2 h-2 rounded-full bg-turmeric animate-pulse" />
            Now serving Dhaka — 240+ home kitchens
          </div>
          <h1 className="font-display font-black text-5xl md:text-7xl leading-[0.95] text-cocoa">
            Maa-er hate'r <br />
            <span className="italic text-leaf">ranna</span>, ekhon
            <br />
            <span className="bg-primary px-3 rounded-2xl inline-block rotate-[-2deg] mt-2">door-step e.</span>
          </h1>
          <p className="mt-6 text-lg text-muted-foreground max-w-md">
            Real home-cooked Bangladeshi food from talented housewives & home chefs across the city. No restaurants. No shortcuts. Just <em>ghorer khabar</em>.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#chefs" className="bg-cocoa text-cream font-bold px-7 py-4 rounded-full text-base shadow-lg shadow-cocoa/20 hover:scale-105 transition">
              Order now →
            </a>
            <a href="#become-chef" className="bg-cream border-2 border-cocoa text-cocoa font-bold px-7 py-4 rounded-full text-base hover:bg-mango transition">
              I cook at home 👩‍🍳
            </a>
          </div>
          <div className="mt-8 flex items-center gap-6 text-sm text-cocoa">
            <div><b className="text-xl font-display">240+</b> home chefs</div>
            <div className="w-px h-8 bg-border" />
            <div><b className="text-xl font-display">15k+</b> meals delivered</div>
            <div className="w-px h-8 bg-border" />
            <div><b className="text-xl font-display">4.9</b> ⭐ avg</div>
          </div>
        </div>

        <div className="relative">
          <div className="relative aspect-square rounded-[2.5rem] overflow-hidden shadow-2xl shadow-cocoa/30 rotate-2">
            <img src={heroThali} alt="Bangladeshi home-cooked thali" className="w-full h-full object-cover" />
          </div>
          <div className="absolute -top-4 -left-4 bg-background rounded-2xl shadow-xl px-4 py-3 rotate-[-6deg] animate-float">
            <div className="text-xs text-muted-foreground">Just ordered</div>
            <div className="font-bold text-cocoa">Munni's Biriyani 🍚</div>
            <div className="text-xs text-leaf">★ 4.9 · 35 min</div>
          </div>
          <div className="absolute -bottom-4 -right-2 bg-leaf text-cream rounded-2xl shadow-xl px-4 py-3 rotate-[4deg]">
            <div className="text-xs opacity-80">Today's special</div>
            <div className="font-bold">Tahmina's Rui Maach 🐟</div>
            <div className="text-xs">৳ 220 · 40 min</div>
          </div>
        </div>
      </div>
    </section>
  );
}

function CuisineStrip() {
  return (
    <section className="py-10 border-y border-border bg-cream">
      <div className="max-w-7xl mx-auto px-5">
        <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {cuisines.map((c) => (
            <button key={c.name} className="shrink-0 group flex flex-col items-center gap-2 bg-background rounded-2xl px-6 py-4 border border-border hover:border-primary hover:shadow-md transition min-w-[110px]">
              <span className="text-3xl group-hover:scale-110 transition">{c.emoji}</span>
              <span className="text-sm font-semibold text-cocoa">{c.name}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

function ChefsGrid() {
  return (
    <section id="chefs" className="py-16 md:py-24">
      <div className="max-w-7xl mx-auto px-5">
        <div className="flex items-end justify-between mb-10 flex-wrap gap-4">
          <div>
            <div className="text-leaf font-semibold text-sm uppercase tracking-widest mb-2">Cooking near you</div>
            <h2 className="font-display font-black text-4xl md:text-5xl text-cocoa">Today's home kitchens</h2>
          </div>
          <div className="flex gap-2 flex-wrap">
            {["All", "Lunch", "Dinner", "Under 30 min", "৳ Below 200"].map((f, i) => (
              <button key={f} className={`text-sm font-semibold px-4 py-2 rounded-full border transition ${i === 0 ? "bg-cocoa text-cream border-cocoa" : "bg-background border-border text-cocoa hover:border-primary"}`}>{f}</button>
            ))}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {chefs.map((c) => (
            <article key={c.chef} className="group bg-card rounded-3xl overflow-hidden border border-border hover:shadow-xl hover:shadow-cocoa/10 hover:-translate-y-1 transition cursor-pointer">
              <div className="relative aspect-[5/4] overflow-hidden">
                <img src={c.img} alt={c.dish} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                <span className="absolute top-3 left-3 bg-background/95 backdrop-blur text-xs font-bold px-3 py-1.5 rounded-full text-cocoa">{c.badge}</span>
                <button className="absolute top-3 right-3 w-9 h-9 rounded-full bg-background/95 grid place-items-center hover:bg-primary transition">♡</button>
              </div>
              <div className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display font-bold text-xl text-cocoa leading-tight">{c.dish}</h3>
                    <p className="text-sm text-muted-foreground mt-0.5">by <span className="font-semibold text-leaf">{c.chef}</span></p>
                  </div>
                  <div className="text-right">
                    <div className="font-display font-black text-2xl text-cocoa">৳{c.price}</div>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                  <span className="flex items-center gap-1"><span className="text-turmeric">★</span> <b className="text-cocoa">{c.rating}</b></span>
                  <span>📍 {c.area}</span>
                  <span>⏱ {c.time}</span>
                </div>
                <button className="mt-4 w-full bg-primary text-primary-foreground font-bold py-3 rounded-full hover:bg-cocoa hover:text-cream transition">
                  Add to cart
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    { n: "01", t: "Pick your kitchen", d: "Browse home chefs near you. Read reviews from real neighbors.", emoji: "🏠" },
    { n: "02", t: "Order your khabar", d: "Place an order for lunch, dinner or office tiffin subscription.", emoji: "📱" },
    { n: "03", t: "Eat like family", d: "Hot, fresh, home-cooked food delivered in 30-45 minutes.", emoji: "🍱" },
  ];
  return (
    <section className="py-16 md:py-24 bg-cream">
      <div className="max-w-7xl mx-auto px-5">
        <h2 className="font-display font-black text-4xl md:text-5xl text-center text-cocoa mb-3">How it works</h2>
        <p className="text-center text-muted-foreground mb-12">Three steps. Zero hassle. All ghorer khabar.</p>
        <div className="grid md:grid-cols-3 gap-6">
          {steps.map((s, i) => (
            <div key={s.n} className={`relative bg-background rounded-3xl p-8 border border-border ${i === 1 ? "md:translate-y-6" : ""}`}>
              <div className="absolute -top-6 left-8 text-7xl">{s.emoji}</div>
              <div className="mt-10 font-display font-black text-5xl text-mango">{s.n}</div>
              <h3 className="font-display font-bold text-2xl text-cocoa mt-2">{s.t}</h3>
              <p className="text-muted-foreground mt-2">{s.d}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ChefCTA() {
  return (
    <section id="become-chef" className="py-16 md:py-24">
      <div className="max-w-6xl mx-auto px-5">
        <div className="relative overflow-hidden rounded-[2.5rem] bg-cocoa text-cream p-10 md:p-16">
          <div className="absolute -right-20 -top-20 w-80 h-80 rounded-full bg-primary/30 blur-3xl" />
          <div className="absolute -left-10 bottom-0 text-[14rem] opacity-10 leading-none">👩‍🍳</div>
          <div className="relative max-w-2xl">
            <div className="text-mango font-semibold text-sm uppercase tracking-widest mb-3">For home chefs</div>
            <h2 className="font-display font-black text-4xl md:text-6xl leading-[1]">
              Apnar ranna, <br />
              <span className="italic text-mango">apnar income.</span>
            </h2>
            <p className="mt-6 text-lg opacity-90 max-w-lg">
              Thousands of housewives in Dhaka cook brilliantly but can't reach customers. We change that. List your menu, set your hours, cook from home. We handle delivery, payments, and customers.
            </p>
            <div className="mt-8 grid grid-cols-3 gap-4 max-w-md">
              {[["৳25k+", "avg monthly"], ["0%", "setup cost"], ["100%", "from home"]].map(([n, l]) => (
                <div key={l as string} className="bg-cream/10 rounded-2xl p-4 backdrop-blur">
                  <div className="font-display font-black text-2xl text-mango">{n}</div>
                  <div className="text-xs opacity-80 mt-1">{l}</div>
                </div>
              ))}
            </div>
            <button className="mt-8 bg-primary text-cocoa font-bold px-8 py-4 rounded-full hover:bg-mango transition shadow-xl">
              Start cooking with us →
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-border bg-cream">
      <div className="max-w-7xl mx-auto px-5 py-12 grid md:grid-cols-4 gap-8">
        <div className="md:col-span-2">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-2xl bg-primary grid place-items-center text-2xl rotate-[-6deg]">🍲</div>
            <div className="font-display font-black text-xl text-cocoa">Ghorer Ranna</div>
          </div>
          <p className="mt-4 text-muted-foreground max-w-sm text-sm">
            Bangladesh's first home-cooked food platform. Real food, real cooks, real flavors — delivered across Dhaka.
          </p>
        </div>
        <div>
          <div className="font-display font-bold text-cocoa mb-3">For Eaters</div>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>How it works</li><li>Office tiffin</li><li>Subscription plans</li><li>Help</li>
          </ul>
        </div>
        <div>
          <div className="font-display font-bold text-cocoa mb-3">For Home Chefs</div>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>Become a chef</li><li>Chef stories</li><li>Earnings calculator</li><li>Support</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border py-5 text-center text-xs text-muted-foreground">
        © 2026 Ghorer Ranna · Made with 🧡 in Dhaka
      </div>
    </footer>
  );
}
