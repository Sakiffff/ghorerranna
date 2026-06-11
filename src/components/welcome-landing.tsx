import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { getPublicChefCount } from "@/lib/public-stats.functions";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  MapPin,
  ChefHat,
  Bike,
  Utensils,
  Sparkles,
  MessageCircle,
  Clock,
  Heart,
  Star,
  Smartphone,
  PackageCheck,
  ChevronRight,
} from "lucide-react";
import logo from "@/assets/logo.png";
import { InstallAppButton } from "@/components/install-app-button";
import cookHeroAsset from "@/assets/cook-hero-v2.jpg.asset.json";
import userHeroAsset from "@/assets/user-hero-v2.jpg.asset.json";
import iconStep1 from "@/assets/icon-step-1.png.asset.json";
import iconStep2 from "@/assets/icon-step-2.png.asset.json";
import iconStep3 from "@/assets/icon-step-3.png.asset.json";
const cookHero = cookHeroAsset.url;
const riderHero = userHeroAsset.url;
import dishBiriyani from "@/assets/dish-biriyani.jpg";
import dishKhichuri from "@/assets/dish-khichuri.jpg";
import dishRui from "@/assets/dish-rui.jpg";
import dishTehari from "@/assets/dish-tehari.jpg";
import dishLuchi from "@/assets/dish-luchi.jpg";
import dishPolao from "@/assets/dish-polao.jpg";
import cuisineBhorta from "@/assets/cuisine-bhorta.jpg";
import cuisineMishti from "@/assets/cuisine-mishti.jpg";

const FOOD_STRIP = [
  { src: dishBiriyani, name: "Kacchi Biriyani" },
  { src: dishRui, name: "Shorshe Ilish" },
  { src: cuisineBhorta, name: "Bhorta Platter" },
  { src: dishKhichuri, name: "Bhuna Khichuri" },
  { src: dishTehari, name: "Beef Tehari" },
  { src: dishLuchi, name: "Luchi & Aloor Dom" },
  { src: dishPolao, name: "Morog Polao" },
  { src: cuisineMishti, name: "Roshogolla" },
];

const TAGLINES = [
  "FIND LOCAL CHEFS",
  "ORDER HEALTHY",
  "TASTE LIKE HOME",
  "HOMEMADE WITH CARE",
  "DELIVERED WITH LOVE",
  "REAL BANGLA RECIPES",
];

function RotatingTagline() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((p) => (p + 1) % TAGLINES.length), 2200);
    return () => clearInterval(t);
  }, []);
  return (
    <span className="relative inline-flex h-4 overflow-hidden align-middle" style={{ minWidth: "21ch" }}>
      {TAGLINES.map((t, idx) => (
        <span
          key={t}
          className="absolute inset-0 flex items-center justify-center whitespace-nowrap font-mono font-semibold uppercase tracking-[0.14em] text-[11px] sm:text-[12px] text-cocoa transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            transform: `translateY(${(idx - i) * 100}%)`,
            opacity: idx === i ? 1 : 0,
          }}
        >
          {t}
        </span>
      ))}
    </span>
  );
}

function ChefCountStat() {
  const fetchCount = useServerFn(getPublicChefCount);
  const { data } = useQuery({
    queryKey: ["public-chef-count"],
    queryFn: () => fetchCount(),
    staleTime: 5 * 60 * 1000,
  });
  const chefs = data?.count ?? 0;
  const dishes = data?.dishCount ?? 0;
  return (
    <div className="mt-8 sm:mt-10 flex flex-col items-center lg:items-start gap-3">
      <div className="flex items-baseline gap-6 sm:gap-8 flex-wrap justify-center lg:justify-start">
        <div className="text-center lg:text-left">
          <div className="font-black text-3xl sm:text-4xl text-cocoa tabular-nums leading-none">{chefs}</div>
          <div className="text-xs sm:text-sm text-cocoa/65 font-bold mt-1">home chefs available</div>
        </div>
        <div className="h-10 w-px bg-cocoa/15 self-center" />
        <div className="text-center lg:text-left">
          <div className="font-black text-3xl sm:text-4xl text-cocoa tabular-nums leading-none">{dishes}</div>
          <div className="text-xs sm:text-sm text-cocoa/65 font-bold mt-1">items available</div>
        </div>
      </div>
      <div className="inline-flex items-center gap-1.5 rounded-full bg-mango/25 border border-mango/40 px-3 py-1 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-cocoa">
        <MapPin className="w-3 h-3 text-turmeric" />
        Serving all over Dhaka — expanding soon
      </div>
    </div>
  );
}


export function WelcomeLanding() {

  const [scrollY, setScrollY] = useState(0);
  useEffect(() => {
    const onScroll = () => setScrollY(window.scrollY);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="min-h-screen bg-cream font-display text-cocoa overflow-x-hidden notranslate" translate="no">
      {/* Top business banner */}
      <div className="bg-cocoa text-cream text-center text-xs sm:text-sm py-2.5 px-4 flex items-center justify-center gap-2 sm:gap-3 flex-wrap">
        <span className="opacity-90">Are you a home chef or a rider?</span>
        <Link
          to="/cooks"
          className="inline-flex items-center gap-1 rounded-full bg-mango px-3 py-1 text-cocoa font-bold hover:bg-turmeric transition-colors"
        >
          Join the family <ArrowRight className="w-3 h-3" />
        </Link>
      </div>

      {/* Sticky header */}
      <header className="sticky top-0 z-40 bg-cream/85 backdrop-blur-xl border-b border-cocoa/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 group">
            <img src={logo} alt="Ghorer Ranna" className="h-10 w-10 rounded-xl object-contain shadow-sm group-hover:scale-105 transition-transform" />
            <div className="leading-tight">
              <div className="font-black text-lg tracking-tight">Ghorer Ranna</div>
              <div className="text-[10px] uppercase tracking-[0.18em] text-cocoa/55 -mt-0.5">ঘরের রান্না</div>
            </div>
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <InstallAppButton variant="header" alwaysShow />
            <Link
              to="/auth"
              className="hidden sm:inline-flex items-center rounded-full border-2 border-cocoa/15 hover:border-cocoa px-4 py-2 text-sm font-bold transition-colors"
            >
              Log in
            </Link>
            <Link
              to="/auth"
              className="inline-flex items-center gap-1.5 rounded-full bg-cocoa text-cream px-4 sm:px-5 py-2 text-sm font-bold shadow-md hover:bg-cocoa/90 hover:shadow-lg transition-all"
            >
              Sign up <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* HERO */}
      <section className="relative isolate overflow-hidden">
        {/* Floating bg blobs */}
        <div
          aria-hidden
          className="pointer-events-none absolute -top-32 -right-32 w-[36rem] h-[36rem] rounded-full bg-gradient-to-br from-mango/40 to-turmeric/30 blur-3xl"
          style={{ transform: `translate3d(0, ${scrollY * 0.15}px, 0)` }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute top-40 -left-40 w-[28rem] h-[28rem] rounded-full bg-gradient-to-tr from-leaf/20 to-mango/20 blur-3xl"
          style={{ transform: `translate3d(0, ${scrollY * -0.08}px, 0)` }}
        />

        <div className="relative grid lg:grid-cols-[1.05fr_1fr] xl:grid-cols-[1fr_1fr] items-stretch min-h-[calc(100vh-8rem)]">
          {/* Copy column */}
          <div className="relative z-10 px-5 sm:px-8 lg:pl-12 xl:pl-20 lg:pr-10 pt-10 sm:pt-14 pb-12 lg:py-20 max-w-2xl lg:max-w-none mx-auto w-full text-center lg:text-left">
            <div className="inline-flex items-center gap-2 rounded-full bg-cream border border-cocoa/15 text-cocoa pl-3 pr-4 py-1.5 text-xs sm:text-[13px] mb-6 sm:mb-7 shadow-sm animate-fade-in">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full rounded-full bg-turmeric opacity-75 animate-ping" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-turmeric" />
              </span>
              <RotatingTagline />
            </div>

            <h1
              className="font-display font-black tracking-tight leading-[0.98] text-[2.4rem] xs:text-[2.8rem] sm:text-6xl md:text-7xl lg:text-[4.75rem] xl:text-[5.5rem] text-cocoa break-words hyphens-none"
              translate="no"
            >
              GhorerRanna <em className="text-leaf not-italic-fallback italic font-black">thakte</em>, bahirer{" "}
              <span className="inline-block bg-mango text-cocoa rounded-2xl px-3 sm:px-4 py-0.5 sm:py-1 not-italic align-baseline">
                khabar keno?
              </span>
            </h1>

            <p className="mt-6 sm:mt-7 text-base sm:text-lg text-cocoa/70 max-w-xl mx-auto lg:mx-0 leading-relaxed">
              A delivery app for only <span className="font-semibold text-cocoa">home-made food</span>.
            </p>

            {/* Get Started CTA */}
            <div className="mt-7 sm:mt-8 flex justify-center lg:justify-start">
              <Link
                to="/auth"
                className="group relative inline-flex items-center gap-3 rounded-full bg-gradient-to-r from-mango via-turmeric to-mango bg-[length:200%_100%] text-cocoa px-7 sm:px-9 py-3.5 sm:py-4 text-base sm:text-lg font-black shadow-[0_12px_30px_-8px_rgba(220,150,30,0.55)] hover:shadow-[0_16px_40px_-8px_rgba(220,150,30,0.7)] hover:scale-[1.03] transition-all animate-gradient-shift overflow-hidden"
              >
                <span className="absolute inset-0 bg-white/20 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700" />
                <span className="relative">Get Started</span>
                <ArrowRight className="relative w-5 h-5 animate-arrow-nudge" />
              </Link>
            </div>

            {/* Hero food photo */}
            <div className="mt-8 sm:mt-10 relative mx-auto lg:mx-0 max-w-xl">
              <div className="relative overflow-hidden rounded-3xl shadow-[0_25px_60px_-20px_rgba(60,30,10,0.45)] ring-1 ring-cocoa/10 aspect-[16/10]">
                <img
                  src={dishBiriyani}
                  alt="Home-cooked Bangladeshi meal"
                  className="absolute inset-0 w-full h-full object-cover hover:scale-105 transition-transform duration-[1200ms] ease-out"
                  loading="eager"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-cocoa/40 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-cream/90 backdrop-blur px-3 py-1 text-[11px] font-bold text-cocoa shadow-md">
                  <MessageCircle className="w-3 h-3 text-turmeric" /> can i order this?
                </div>
              </div>
              <div aria-hidden className="absolute -bottom-3 -right-3 w-24 h-24 rounded-full bg-mango/40 blur-2xl -z-10" />
            </div>

            {/* Live chef count */}
            <ChefCountStat />
          </div>


          {/* HOW IT WORKS panel — replaces hero image */}
          <div className="relative w-full lg:h-full min-h-[520px] sm:min-h-[600px] lg:min-h-0 flex items-center justify-center px-5 sm:px-8 lg:pr-12 xl:pr-20 lg:pl-6 py-10 lg:py-20">
            {/* Soft warm backdrop */}
            <div aria-hidden className="absolute inset-0 lg:rounded-l-[3rem] overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-br from-mango/25 via-turmeric/10 to-cream" />
              <div className="absolute -top-10 -right-10 w-72 h-72 rounded-full bg-mango/30 blur-3xl" />
              <div className="absolute bottom-0 left-0 w-80 h-80 rounded-full bg-turmeric/20 blur-3xl" />
              <div className="hidden lg:block absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-cream to-transparent" />
            </div>

            <div className="relative w-full max-w-md">
              <div className="rounded-3xl bg-card/90 backdrop-blur-xl border border-cocoa/10 shadow-[0_30px_80px_-30px_rgba(60,30,10,0.35)] p-6 sm:p-8">
                <div className="flex items-center gap-2 mb-1">
                  <div className="inline-block text-[11px] font-bold uppercase tracking-[0.22em] text-turmeric">How it works</div>
                </div>
                <h2 className="font-black text-2xl sm:text-3xl text-cocoa leading-tight mb-6">
                  From kitchen to your door in 3 steps
                </h2>

                <ol className="space-y-4">
                  {[
                    { img: iconStep1.url, num: "01", title: "Pick your kitchen", desc: "Browse home chefs near you" },
                    { img: iconStep2.url, num: "02", title: "Place your order", desc: "Tap, pay, done — chef starts cooking" },
                    { img: iconStep3.url, num: "03", title: "Eat like family", desc: "Hot, fresh, home-cooked — delivered" },
                  ].map((s) => (
                    <li
                      key={s.num}
                      className="group flex items-center gap-4 rounded-2xl bg-cream/60 border border-cocoa/5 p-3 pr-4"
                    >
                      <div className="relative shrink-0 w-16 h-16 rounded-2xl bg-gradient-to-br from-mango/30 to-turmeric/20 grid place-items-center overflow-hidden">
                        <img
                          src={s.img}
                          alt=""
                          className="w-14 h-14 object-contain drop-shadow-md"
                          loading="lazy"
                          width={56}
                          height={56}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-black text-turmeric tracking-wider">{s.num}</span>
                          <h3 className="font-black text-sm sm:text-base text-cocoa truncate">{s.title}</h3>
                        </div>
                        <p className="text-xs sm:text-[13px] text-cocoa/65 leading-snug mt-0.5">{s.desc}</p>
                      </div>
                    </li>
                  ))}

                </ol>

                <div className="mt-6 flex items-center gap-2 text-xs text-cocoa/60 font-semibold">
                  <Clock className="w-3.5 h-3.5 text-turmeric" />
                  <span>Average 30–45 min, delivered hot</span>
                </div>
              </div>

              {/* Tiny floating badge */}
              <div className="absolute -top-3 -right-2 sm:-right-4 bg-cocoa text-cream text-[10px] font-black px-3 py-1.5 rounded-full shadow-lg rotate-3 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-mango" /> Made simple for everybdoy
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* DUAL CTA — Cook & Rider (Foodi-style) */}
      <section className="relative bg-gradient-to-b from-cream to-mango/10 py-14 sm:py-20 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-10 sm:mb-14">
            <div className="inline-block text-xs font-bold uppercase tracking-[0.2em] text-turmeric mb-3">Join the family</div>
            <h2 className="font-black text-3xl sm:text-5xl tracking-tight">Cook with us. Ride with us.</h2>
            <p className="mt-3 text-cocoa/65 max-w-xl mx-auto">Two ways to earn with Ghorer Ranna — both built around your schedule.</p>
          </div>

          <div className="grid md:grid-cols-2 gap-5 sm:gap-7 items-stretch">
            {/* Cook card */}
            <Link
              to="/cooks"
              className="group relative overflow-hidden rounded-3xl bg-card shadow-xl border border-cocoa/5 hover:shadow-2xl hover:-translate-y-1 transition-all flex flex-col h-full"
            >
              <div className="grid grid-cols-[140px_1fr] sm:grid-cols-[200px_1fr] flex-1">
                <div className="relative overflow-hidden bg-cocoa/5">
                  <img src={cookHero} alt="Home chef" className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" loading="lazy" />
                  <div className="absolute inset-0 bg-gradient-to-tr from-cocoa/40 to-transparent" />
                  <div className="absolute top-3 left-3 bg-mango text-cocoa text-[10px] font-black px-2 py-1 rounded-full uppercase tracking-wide">For Cooks</div>
                </div>
                <div className="p-4 sm:p-6 flex flex-col">
                  <div className="flex items-center gap-2 mb-2">
                    <ChefHat className="w-5 h-5 text-turmeric shrink-0" />
                    <h3 className="font-black text-lg sm:text-xl">List your home kitchen</h3>
                  </div>
                  <p className="text-xs sm:text-sm text-cocoa/65 mb-4 leading-relaxed flex-1">
                    Turn your ammar haath into income. Set your menu, your hours, your prices — we handle delivery & payments.
                  </p>
                  <div className="inline-flex items-center gap-1.5 text-cocoa font-bold text-sm group-hover:gap-3 transition-all mt-auto">
                    Become a chef <ArrowRight className="w-4 h-4" />
                  </div>
                </div>
              </div>
            </Link>

            {/* Eater card */}
            <Link
              to="/auth"
              className="group relative overflow-hidden rounded-3xl bg-card shadow-xl border border-cocoa/5 hover:shadow-2xl hover:-translate-y-1 transition-all flex flex-col h-full"
            >
              <div className="grid grid-cols-[140px_1fr] sm:grid-cols-[200px_1fr] flex-1">
                <div className="relative overflow-hidden bg-cocoa/5">
                  <img src={riderHero} alt="Home-cooked meal" className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" loading="lazy" />
                  <div className="absolute inset-0 bg-gradient-to-tr from-cocoa/40 to-transparent" />
                  <div className="absolute top-3 left-3 bg-mango text-cocoa text-[10px] font-black px-2 py-1 rounded-full uppercase tracking-wide">For Users</div>
                </div>
                <div className="p-4 sm:p-6 flex flex-col">
                  <div className="flex items-center gap-2 mb-2">
                    <Utensils className="w-5 h-5 text-turmeric shrink-0" />
                    <h3 className="font-black text-lg sm:text-xl">Order from Ghorer Ranna</h3>
                  </div>
                  <p className="text-xs sm:text-sm text-cocoa/65 mb-4 leading-relaxed flex-1">
                    Real home-cooked Bangladeshi food, delivered hot to your door across Dhaka by Pathao. Sign up and start ordering today.
                  </p>
                  <div className="inline-flex items-center gap-1.5 text-cocoa font-bold text-sm group-hover:gap-3 transition-all mt-auto">
                    Start ordering <ArrowRight className="w-4 h-4" />
                  </div>
                </div>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* WHY GHORER RANNA */}
      <section className="py-14 sm:py-24 px-4 sm:px-6 bg-cream">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12 sm:mb-16">
            <div className="inline-block text-xs font-bold uppercase tracking-[0.2em] text-turmeric mb-3">Why us</div>
            <h2 className="font-black text-3xl sm:text-5xl tracking-tight max-w-2xl mx-auto leading-tight">
              Not another restaurant app. <span className="bg-gradient-to-r from-turmeric to-mango bg-clip-text text-transparent">A home kitchen platform.</span>
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {[
              {
                icon: ChefHat,
                color: "from-turmeric to-mango",
                title: "Real home chefs",
                desc: "Every dish cooked by a real person in a real home kitchen. No cloud kitchens, no factory food.",
              },
              {
                icon: Utensils,
                color: "from-mango to-turmeric",
                title: "Authentic recipes",
                desc: "Old-Dhaka kacchi, padma ilish, gram-style bhortas — recipes passed down generations.",
              },
              {
                icon: PackageCheck,
                color: "from-leaf to-leaf/70",
                title: "Hot delivery",
                desc: "Reliable Pathao riders fulfill every delivery — fast, tracked, and restaurant-fresh, every time.",
              },
              {
                icon: Heart,
                color: "from-cocoa to-cocoa/70",
                title: "Support real people",
                desc: "Every order goes directly to a home chef supporting their family. No middlemen.",
              },
            ].map((f, i) => (
              <div
                key={f.title}
                className="group relative bg-card rounded-3xl p-5 sm:p-6 shadow-md hover:shadow-2xl border border-cocoa/5 hover:-translate-y-1.5 transition-all duration-300"
                style={{ animationDelay: `${i * 100}ms` }}
              >
                <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${f.color} grid place-items-center mb-4 shadow-md group-hover:scale-110 group-hover:rotate-3 transition-transform`}>
                  <f.icon className="w-6 h-6 text-cream" strokeWidth={2.5} />
                </div>
                <h3 className="font-black text-lg mb-2">{f.title}</h3>
                <p className="text-sm text-cocoa/65 leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FOOD MARQUEE */}
      <section className="py-12 sm:py-16 bg-gradient-to-r from-mango/15 via-turmeric/10 to-mango/15 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 mb-8 text-center">
          <div className="inline-block text-xs font-bold uppercase tracking-[0.2em] text-turmeric mb-2">Today's menu</div>
          <h2 className="font-black text-3xl sm:text-5xl tracking-tight">A taste of what's cooking</h2>
        </div>
        <div className="relative">
          <div className="flex gap-4 sm:gap-6 animate-marquee">
            {[...FOOD_STRIP, ...FOOD_STRIP].map((item, i) => (
              <div key={i} className="shrink-0 w-44 sm:w-56 group">
                <div className="relative rounded-2xl overflow-hidden shadow-lg aspect-[4/5] bg-cocoa/5">
                  <img
                    src={item.src}
                    alt={item.name}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                    loading="lazy"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-cocoa/85 via-cocoa/30 to-transparent p-3 pt-10">
                    <div className="font-bold text-cream text-sm">{item.name}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="py-14 sm:py-24 px-4 sm:px-6 bg-cream">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12 sm:mb-16">
            <div className="inline-block text-xs font-bold uppercase tracking-[0.2em] text-turmeric mb-3">How it works</div>
            <h2 className="font-black text-3xl sm:text-5xl tracking-tight">Three steps to ghorer khabar</h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6 sm:gap-8 relative">
            {/* connector line desktop */}
            <div className="hidden md:block absolute top-12 left-[16%] right-[16%] h-0.5 bg-gradient-to-r from-turmeric via-mango to-leaf opacity-30" />

            {[
              { icon: Smartphone, num: "01", title: "Browse", desc: "Pick from hundreds of home-cooked dishes near you. Filter by cuisine, dietary need, or chef." },
              { icon: ChefHat, num: "02", title: "Order", desc: "Your home chef gets the order instantly and starts cooking — fresh, just for you." },
              { icon: Utensils, num: "03", title: "Enjoy", desc: "Pathao brings food cooked by Ghorer Ranna home chefs straight to your door. Rate your chef and reorder anytime." },
            ].map((s, i) => (
              <div
                key={s.num}
                className="relative text-center group"
                style={{ animationDelay: `${i * 150}ms` }}
              >
                <div className="relative inline-grid place-items-center w-24 h-24 rounded-full bg-gradient-to-br from-turmeric to-mango shadow-xl mb-5 group-hover:scale-110 transition-transform z-10">
                  <s.icon className="w-10 h-10 text-cream" strokeWidth={2} />
                  <div className="absolute -top-1 -right-1 bg-cocoa text-cream text-[10px] font-black px-2 py-1 rounded-full">{s.num}</div>
                </div>
                <h3 className="font-black text-xl mb-2">{s.title}</h3>
                <p className="text-sm text-cocoa/65 max-w-xs mx-auto leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>

          <div className="text-center mt-10 sm:mt-12">
            <Link to="/faq" className="inline-flex items-center gap-1 text-sm font-bold text-cocoa border-b-2 border-mango hover:border-turmeric transition-colors pb-0.5">
              Check out frequently asked questions <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className="py-14 sm:py-24 px-4 sm:px-6 bg-gradient-to-b from-cream to-mango/10">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <div className="inline-block text-xs font-bold uppercase tracking-[0.2em] text-turmeric mb-3">Loved in Dhaka</div>
            <h2 className="font-black text-3xl sm:text-5xl tracking-tight">From our family</h2>
          </div>
          <div className="grid md:grid-cols-3 gap-5 sm:gap-6">
            {[
              { name: "Rifah, Dhanmondi", quote: "Tasted exactly like my Nanu's kacchi. I cried a little. 10/10 will reorder.", stars: 5 },
              { name: "Tanvir, Banani", quote: "Bhuna khichuri on a rainy day, delivered hot in 30 min. This app is dangerous.", stars: 5 },
              { name: "Nusrat, Uttara", quote: "Finally, real home food without begging my mom to cook. The chefs are wonderful.", stars: 5 },
            ].map((t) => (
              <div key={t.name} className="bg-card rounded-3xl p-6 shadow-md border border-cocoa/5 hover:shadow-xl hover:-translate-y-1 transition-all">
                <div className="flex gap-0.5 mb-3">
                  {Array.from({ length: t.stars }).map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-turmeric text-turmeric" />
                  ))}
                </div>
                <p className="text-sm text-cocoa/80 leading-relaxed mb-4">"{t.quote}"</p>
                <div className="text-xs font-bold text-cocoa/60 uppercase tracking-wider">— {t.name}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="relative py-16 sm:py-24 px-4 sm:px-6 overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-turmeric via-mango to-turmeric" />
        <div aria-hidden className="pointer-events-none absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(circle at 20% 30%, rgba(255,255,255,0.4) 0%, transparent 40%), radial-gradient(circle at 80% 70%, rgba(255,255,255,0.3) 0%, transparent 40%)" }} />
        <div className="relative max-w-4xl mx-auto text-center">
          <img src={logo} alt="" className="w-16 h-16 mx-auto mb-5 rounded-2xl shadow-xl animate-float" />
          <h2 className="font-black text-4xl sm:text-6xl tracking-tight text-cocoa leading-[0.95]">
            Hungry For Some GhorerRanna?
          </h2>
          <p className="mt-4 text-base sm:text-lg text-cocoa/75 max-w-xl mx-auto">
            Sign up in 30 seconds. Your first home-cooked meal is one tap away.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              to="/auth"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-cocoa text-cream px-8 py-4 text-base font-black shadow-2xl hover:scale-105 hover:bg-cocoa/90 transition-all"
            >
              Get started — it's free <ArrowRight className="w-5 h-5" />
            </Link>
            <Link
              to="/cooks"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-cream/90 backdrop-blur text-cocoa px-8 py-4 text-base font-black border-2 border-cocoa/10 hover:bg-cream transition-all"
            >
              I'm a home chef
            </Link>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-cocoa text-cream/80 py-12 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8 mb-10">
            <div>
              <div className="flex items-center gap-2.5 mb-4">
                <img src={logo} alt="" className="h-10 w-10 rounded-xl object-contain" />
                <div className="font-black text-cream text-lg">Ghorer Ranna</div>
              </div>
              <p className="text-sm leading-relaxed">
                Bangladesh's home kitchen platform. Real home chefs. Real flavors. Delivered across Dhaka.
              </p>
            </div>
            <div>
              <div className="text-cream font-black mb-3 text-sm uppercase tracking-wider">For you</div>
              <ul className="space-y-2 text-sm">
                <li><Link to="/auth" className="hover:text-mango transition-colors">Order food</Link></li>
                <li><Link to="/faq" className="hover:text-mango transition-colors">FAQ</Link></li>
                <li><Link to="/refund-policy" className="hover:text-mango transition-colors">Refund policy</Link></li>
              </ul>
            </div>
            <div>
              <div className="text-cream font-black mb-3 text-sm uppercase tracking-wider">Join us</div>
              <ul className="space-y-2 text-sm">
                <li><Link to="/cooks" className="hover:text-mango transition-colors">Become a chef</Link></li>
              </ul>
            </div>
            <div>
              <div className="text-cream font-black mb-3 text-sm uppercase tracking-wider">Legal</div>
              <ul className="space-y-2 text-sm">
                <li><Link to="/terms" className="hover:text-mango transition-colors">Terms & conditions</Link></li>
                <li><Link to="/privacy" className="hover:text-mango transition-colors">Privacy policy</Link></li>
              </ul>
            </div>
          </div>
          <div className="pt-6 border-t border-cream/10 text-xs text-cream/50 text-center">
            © {new Date().getFullYear()} Ghorer Ranna. Cooked with love in Dhaka.
          </div>
        </div>
      </footer>
    </div>
  );
}
