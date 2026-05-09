import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { LegalHeader } from "./terms";
import {
  ChefHat,
  Sparkles,
  ArrowRight,
  ClipboardList,
  Bike,
  Wallet,
  Star,
  Heart,
  Clock,
  ShieldCheck,
  Quote,
  CheckCircle2,
} from "lucide-react";
import cookHero from "@/assets/cook-hero.jpg";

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
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (authLoading || !user) return;
    let cancelled = false;
    supabase
      .from("chefs")
      .select("id")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled && data?.id) navigate({ to: "/chef", replace: true });
      });
    return () => {
      cancelled = true;
    };
  }, [user, authLoading, navigate]);

  return (
    <div className="min-h-screen bg-cream overflow-hidden">
      <LegalHeader />

      {/* HERO */}
      <section className="relative isolate overflow-hidden bg-gradient-to-br from-mango via-turmeric to-mango">
        <div className="absolute inset-0 opacity-40 pointer-events-none [background:radial-gradient(circle_at_20%_20%,oklch(0.97_0.02_85)_0%,transparent_55%),radial-gradient(circle_at_80%_80%,oklch(0.62_0.13_145/0.4)_0%,transparent_55%)]" />
        <div className="absolute -top-24 -left-20 w-72 h-72 rounded-full bg-cream/40 blur-3xl animate-float pointer-events-none" />
        <div className="absolute top-40 -right-24 w-80 h-80 rounded-full bg-leaf/20 blur-3xl animate-float pointer-events-none" style={{ animationDelay: "1.2s" }} />

        <div className="max-w-6xl mx-auto px-5 lg:px-10 pt-10 pb-16 lg:pt-20 lg:pb-28 grid lg:grid-cols-2 gap-10 lg:gap-6 items-center">
          {/* LEFT */}
          <div className="relative z-10 text-cocoa animate-fade-in">
            <div className="inline-flex items-center gap-2 rounded-full bg-cocoa text-cream px-3 py-1.5 text-[11px] font-bold uppercase tracking-widest shadow-lg">
              <Sparkles className="w-3.5 h-3.5 text-mango" />
              Now onboarding home chefs
            </div>
            <h1 className="mt-5 font-display font-black leading-[0.95] tracking-tight text-[2.5rem] sm:text-6xl lg:text-7xl">
              Apnar ranna,
              <span className="block mt-1 bg-gradient-to-r from-cocoa via-leaf to-cocoa bg-clip-text text-transparent italic">
                apnar income.
              </span>
            </h1>
            <p className="mt-5 text-base sm:text-xl text-cocoa/80 max-w-md font-medium">
              Cook from home. We bring you customers, handle delivery, and process payments.
              You earn <span className="font-bold text-cocoa">৳15,000–40,000</span> per month.
            </p>

            <div className="mt-7 grid grid-cols-3 gap-3 max-w-md">
              <StatPill Icon={Wallet} value="৳40k" label="up to / mo" />
              <StatPill Icon={Clock} value="2 days" label="to approval" />
              <StatPill Icon={Heart} value="0%" label="commission" />
            </div>

            <Link
              to="/"
              search={{ signup: "chef" }}
              className="group mt-8 inline-flex items-center gap-2 rounded-full bg-cocoa text-cream px-7 py-4 font-bold text-base shadow-2xl shadow-cocoa/30 hover:scale-105 active:scale-95 transition-all"
            >
              Start cooking with us
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>

            <div className="mt-6 flex items-center gap-3 text-cocoa/70 text-xs font-medium">
              <div className="flex -space-x-2">
                <div className="w-7 h-7 rounded-full bg-leaf grid place-items-center ring-2 ring-mango">
                  <ChefHat className="w-3.5 h-3.5 text-cream" />
                </div>
                <div className="w-7 h-7 rounded-full bg-cocoa grid place-items-center ring-2 ring-mango">
                  <ChefHat className="w-3.5 h-3.5 text-cream" />
                </div>
                <div className="w-7 h-7 rounded-full bg-turmeric grid place-items-center ring-2 ring-mango">
                  <ChefHat className="w-3.5 h-3.5 text-cocoa" />
                </div>
              </div>
              <span>Joining 120+ home chefs across Dhaka</span>
            </div>
          </div>

          {/* RIGHT — hero image */}
          <div className="relative animate-fade-in" style={{ animationDelay: "0.15s" }}>
            <div className="relative aspect-[4/5] sm:aspect-[3/4] lg:aspect-[4/5] max-w-md mx-auto">
              <div className="absolute inset-0 -z-10 bg-gradient-to-tr from-leaf/50 via-mango to-cream rounded-[2.5rem] blur-2xl opacity-70 animate-pulse-slow" />
              <div className="relative h-full rounded-[2.5rem] overflow-hidden border-4 border-cream shadow-2xl shadow-cocoa/30 bg-cream">
                <img
                  src={cookHero}
                  alt="A smiling Ghorer Ranna home chef in a yellow apron holding a tray of fresh home-cooked food"
                  className="w-full h-full object-cover"
                  width={1024}
                  height={1280}
                />
                {/* Floating badges */}
                <div className="absolute top-4 left-4 bg-cream rounded-2xl px-3 py-2 shadow-xl flex items-center gap-2 animate-float">
                  <div className="w-8 h-8 grid place-items-center rounded-full bg-leaf text-cream">
                    <Star className="w-4 h-4 fill-cream" />
                  </div>
                  <div className="text-left">
                    <div className="text-[9px] uppercase tracking-widest text-muted-foreground font-bold">Rating</div>
                    <div className="text-sm font-display font-black text-cocoa leading-none">4.9 / 5</div>
                  </div>
                </div>
                <div className="absolute bottom-4 right-4 bg-cocoa text-cream rounded-2xl px-3 py-2 shadow-xl flex items-center gap-2 animate-float" style={{ animationDelay: "0.6s" }}>
                  <Wallet className="w-5 h-5 text-mango" />
                  <div className="text-left">
                    <div className="text-[9px] uppercase tracking-widest opacity-70 font-bold">This week</div>
                    <div className="text-sm font-display font-black leading-none">৳ 8,420</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="py-16 px-5">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-10">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-leaf">
              <span className="h-px w-8 bg-leaf" /> How it works <span className="h-px w-8 bg-leaf" />
            </div>
            <h2 className="mt-3 font-display font-black text-3xl sm:text-5xl text-cocoa">
              Three steps. Real income.
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            {[
              { Icon: ClipboardList, num: "01", t: "List your menu", d: "Tell us what you cook and set your prices. Approved within 2 days.", color: "from-mango to-turmeric" },
              { Icon: Bike, num: "02", t: "We handle delivery", d: "Riders pick up from your door and deliver to customers. You focus on cooking.", color: "from-leaf to-cocoa" },
              { Icon: Wallet, num: "03", t: "Get paid weekly", d: "bKash payouts every Sunday. Zero commission — you keep 100% of what your food earns.", color: "from-turmeric to-mango" },
            ].map((s, i) => (
              <div
                key={s.t}
                className="group relative bg-background rounded-3xl p-6 border border-cocoa/10 shadow-sm hover:shadow-2xl hover:-translate-y-2 transition-all animate-fade-in"
                style={{ animationDelay: `${i * 100}ms` }}
              >
                <div className="absolute top-4 right-5 font-display font-black text-5xl text-cocoa/5 group-hover:text-cocoa/10 transition-colors">
                  {s.num}
                </div>
                <div className={`w-14 h-14 grid place-items-center rounded-2xl bg-gradient-to-br ${s.color} text-cocoa shadow-lg group-hover:scale-110 group-hover:rotate-[-8deg] transition-transform`}>
                  <s.Icon className="w-6 h-6" />
                </div>
                <h3 className="mt-5 font-display font-black text-xl text-cocoa">{s.t}</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PERKS STRIP */}
      <section className="bg-cocoa text-cream py-10">
        <div className="max-w-6xl mx-auto px-5 lg:px-10 grid grid-cols-2 md:grid-cols-4 gap-6">
          <Perk Icon={Wallet} title="Weekly bKash" desc="Money in your wallet, every Sunday" />
          <Perk Icon={ShieldCheck} title="Insured kitchen" desc="Free cover on every order" />
          <Perk Icon={Heart} title="Real community" desc="A team that has your back" />
          <Perk Icon={Sparkles} title="Free promotion" desc="We feature your dishes" />
        </div>
      </section>

      {/* TESTIMONIAL */}
      <section className="py-16 px-5">
        <div className="max-w-3xl mx-auto">
          <div className="relative bg-background rounded-3xl border-2 border-cocoa/10 p-8 sm:p-10 shadow-xl">
            <div className="absolute -top-5 left-8 w-12 h-12 grid place-items-center rounded-2xl bg-gradient-to-br from-mango to-turmeric text-cocoa shadow-lg">
              <Quote className="w-5 h-5" />
            </div>
            <p className="font-display font-bold text-xl sm:text-2xl text-cocoa leading-snug">
              "I started with 4 dishes. Today I cook for 60 families a week and my eldest is in university — paid by my biriyani."
            </p>
            <div className="mt-5 flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-gradient-to-br from-leaf to-cocoa grid place-items-center text-cream">
                <ChefHat className="w-5 h-5" />
              </div>
              <div>
                <div className="font-display font-bold text-cocoa">Rashida Begum</div>
                <div className="text-xs text-muted-foreground">Home chef · Mirpur · since 2025</div>
              </div>
              <div className="ml-auto flex items-center gap-0.5 text-mango">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className="w-3.5 h-3.5 fill-mango" />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* WHO COOKS */}
      <section className="relative py-16 px-5 overflow-hidden bg-gradient-to-br from-cocoa via-cocoa to-leaf/40">
        <div className="absolute inset-0 opacity-30 pointer-events-none [background:radial-gradient(circle_at_30%_50%,oklch(0.85_0.16_90/0.5)_0%,transparent_50%)]" />
        <div className="relative z-10 max-w-3xl mx-auto text-center text-cream animate-fade-in">
          <h2 className="font-display font-black text-3xl sm:text-4xl md:text-5xl leading-tight">
            Who cooks <span className="text-mango italic">with us?</span>
          </h2>
          <p className="mt-5 text-sm sm:text-base md:text-lg opacity-90 max-w-xl mx-auto px-2">
            Mothers feeding their families. Retirees who love to cook. Students earning tuition.
            Aunties with secret biriyani recipes. <span className="font-bold text-mango">If you cook with love, we want you.</span>
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-2">
            {["Mothers", "Aunties", "Retirees", "Students", "Foodies", "Newcomers"].map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1.5 rounded-full bg-cream/10 border border-cream/20 px-3.5 py-1.5 text-xs font-bold backdrop-blur"
              >
                <CheckCircle2 className="w-3 h-3 text-mango" />
                {tag}
              </span>
            ))}
          </div>

          <Link
            to="/"
            search={{ signup: "chef" }}
            className="group mt-9 inline-flex items-center gap-2 rounded-full bg-mango text-cocoa font-bold px-8 py-4 text-base shadow-2xl shadow-mango/40 hover:scale-105 active:scale-95 transition-all"
          >
            Apply in 5 minutes
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>
      </section>
    </div>
  );
}

function StatPill({ Icon, value, label }: { Icon: React.ComponentType<{ className?: string }>; value: string; label: string }) {
  return (
    <div className="rounded-2xl bg-cream/80 backdrop-blur border border-cocoa/10 px-3 py-2.5 shadow-sm">
      <div className="flex items-center gap-1.5 text-cocoa">
        <Icon className="w-4 h-4" />
        <span className="font-display font-black text-lg leading-none">{value}</span>
      </div>
      <div className="text-[10px] uppercase tracking-widest text-cocoa/60 font-bold mt-1">{label}</div>
    </div>
  );
}

function Perk({ Icon, title, desc }: { Icon: React.ComponentType<{ className?: string }>; title: string; desc: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="w-10 h-10 grid place-items-center rounded-xl bg-cream/10 border border-cream/15 text-mango shrink-0">
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <div className="font-display font-bold text-cream">{title}</div>
        <div className="text-xs text-cream/70">{desc}</div>
      </div>
    </div>
  );
}
