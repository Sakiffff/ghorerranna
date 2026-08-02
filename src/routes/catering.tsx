import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Calendar, ChefHat, ChevronRight, ClipboardList, Loader2, Phone, RefreshCw, ShoppingCart, Star, Utensils } from "lucide-react";
import { getChefAvatarUrl } from "@/lib/chef-photo";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useCart } from "@/lib/cart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { getVisiblePlanItems, normalizePlanItems, type PlanItem } from "@/lib/meal-plan-items";



import mealPlansHero3d from "@/assets/meal-plans-hero-3d.jpg";
import cateringBulkHero3d from "@/assets/catering-bulk-hero-3d.jpg";
const MEAL_PLANS_HERO_URL = mealPlansHero3d;
const CATERING_BULK_HERO_URL = cateringBulkHero3d;

function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const y = el.getBoundingClientRect().top + window.scrollY - 80;
  window.scrollTo({ top: y, behavior: "smooth" });
}

export const Route = createFileRoute("/catering")({
  head: () => ({
    meta: [
      { title: "Catering & 30 Day Meal Plans — GhorerRanna" },
      { name: "description", content: "Browse bulk catering items and 30 day daily meal plans from home chefs." },
      { property: "og:title", content: "Catering & 30 Day Meal Plans — GhorerRanna" },
      { property: "og:description", content: "Home chefs for your event or your everyday meals." },
    ],
    links: [
      { rel: "preload", as: "image", href: MEAL_PLANS_HERO_URL, fetchPriority: "high" },
      { rel: "preload", as: "image", href: CATERING_BULK_HERO_URL, fetchPriority: "high" },
    ],
  }),
  component: CateringPage,
});

type Tab = "plans" | "catering";

type Chef = { id: string; name: string; area: string | null; rating: number | null; photo_url: string | null; bkash_number: string | null };
type SideItem = { id: string; name: string; price: number };
type CateringItem = {
  id: string; chef_id: string; title: string; description: string | null;
  dish_id: string | null; price_per_person: number | null; min_people: number; min_days_notice: number;
  side_items: SideItem[];
  dish: { id: string; name: string; photo_url: string | null; price: number } | null;
  chefs: Chef | null;
};
type MealPlan = { id: string; chef_id: string; title: string; description: string; price_total: number; duration_days: number; photo_url: string | null; cuisine: string | null; items: PlanItem[]; chefs: Chef | null };


function TrackOrdersLink() {
  return (
    <Link
      to="/orders"
      className="group flex items-center justify-between gap-3 rounded-2xl border border-turmeric/40 bg-gradient-to-r from-turmeric/10 to-mango/10 px-4 py-3 text-cocoa shadow-sm hover:shadow-md transition-shadow"
    >
      <span className="flex items-center gap-2.5 min-w-0">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-turmeric/25 text-cocoa">
          <ClipboardList className="h-4 w-4" />
        </span>
        <span className="text-[13px] font-semibold leading-tight">Track your orders in <span className="font-black">My Orders</span></span>
      </span>
      <ChevronRight className="h-4 w-4 text-cocoa/50 group-hover:translate-x-0.5 transition-transform" />
    </Link>
  );
}


function CateringPage() {
  const [tab, setTab] = useState<Tab>("plans");
  return (
    <div className="min-h-screen bg-cream">
      <header className="sticky top-0 z-30 bg-cream/95 backdrop-blur border-b border-cocoa/10">
        <div className="max-w-3xl mx-auto px-4 py-4">
          <div className="flex items-center gap-2 text-cocoa">
            <ChefHat className="w-5 h-5 text-turmeric" />
            <h1 className="text-xl font-black tracking-tight">Catering</h1>
          </div>
          <div className="mt-3 grid grid-cols-2 bg-cocoa/5 rounded-full p-1">
            <button
              onClick={() => setTab("plans")}
              className={`text-sm font-semibold py-2 rounded-full transition ${tab === "plans" ? "bg-turmeric text-cocoa shadow" : "text-cocoa/70"}`}
            >
              Daily Meals
            </button>
            <button
              onClick={() => setTab("catering")}
              className={`text-sm font-semibold py-2 rounded-full transition ${tab === "catering" ? "bg-turmeric text-cocoa shadow" : "text-cocoa/70"}`}
            >
              Catering & Bulk
            </button>
          </div>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-4 py-6 pb-32">
        {tab === "plans" ? <PlansTab /> : <CateringTab />}
      </main>
    </div>
  );
}

/* ====================== Daily Meals (30 Day Plans) ====================== */

function PlansTab() {
  const { user } = useAuth();
  const [plans, setPlans] = useState<MealPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<MealPlan | null>(null);
  

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data: rows } = await supabase
        .from("chef_meal_plans")
        .select("id,chef_id,title,description,price_total,duration_days,photo_url,cuisine,items")
        .eq("active", true)
        .order("created_at", { ascending: false });
      const ids = Array.from(new Set((rows ?? []).map(r => r.chef_id)));
      const { data: chefs } = ids.length
        ? await supabase.from("chefs_public").select("id,name,area,rating,photo_url,bkash_number").in("id", ids)
        : { data: [] as Chef[] };
      const map = new Map((chefs ?? []).map(c => [c.id, c as Chef]));
      const merged = (rows ?? []).map(r => {
        const itemsRaw = (r as { items?: unknown }).items;
        return {
          ...r,
          items: normalizePlanItems(itemsRaw),
          chefs: map.get(r.chef_id) ?? null,
        };
      }) as unknown as MealPlan[];

      if (alive) { setPlans(merged); setLoading(false); }
    })();
    return () => { alive = false; };
  }, []);


  return (
    <div className="space-y-6">
      <section aria-label="30 Day Meal Plans" className="-mt-2">
        <button
          type="button"
          onClick={() => scrollToId("plans-list")}
          className="group relative block w-full overflow-hidden rounded-[1.75rem] border border-turmeric/30 bg-gradient-to-br from-cream via-turmeric/10 to-mango/15 shadow-[0_10px_30px_-12px_rgba(180,120,20,0.25)] focus:outline-none focus-visible:ring-2 focus-visible:ring-turmeric"
          aria-label="Scroll to available 30 day meal plans"
        >
          <img
            src={MEAL_PLANS_HERO_URL}
            alt="Thirty day home-cooked meal plans delivered daily"
            width={1600}
            height={704}
            fetchPriority="high"
            decoding="async"
            data-testid="meal-plans-hero-image"
            className="block w-full h-auto transition-transform duration-500 group-hover:scale-[1.02]"
          />
          <div className="absolute inset-x-0 bottom-0 px-5 pt-10 pb-4 bg-gradient-to-t from-cocoa/70 via-cocoa/25 to-transparent text-cream">
            <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-turmeric">Daily Meal Plans</div>
            <div className="text-lg font-black leading-tight">30 days of home-cooked meals</div>
            <div className="text-[11px] text-cream/85">Pick a chef's plan · Tap to see plans ↓</div>
          </div>
        </button>
      </section>

      <div className="h-px bg-gradient-to-r from-transparent via-turmeric/40 to-transparent" />

      {user && <TrackOrdersLink />}


      <section id="plans-list">
        <h3 className="text-sm font-bold uppercase tracking-widest text-cocoa/70 mb-3">Available plans</h3>
        {loading ? (
          <div className="grid gap-4">{[0,1,2].map(i => <div key={i} className="h-72 rounded-2xl bg-cocoa/5 animate-pulse" />)}</div>
        ) : plans.length === 0 ? (
          <p className="text-sm text-cocoa/60">No 30 day plans available yet. Check back soon.</p>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2">
            {plans.map(p => {
              const photo = p.photo_url;
              const chef = p.chefs;
              const itemCount = getVisiblePlanItems(p).length;
              return (
                <button
                  key={p.id}
                  onClick={() => setActive(p)}
                  className="group relative flex flex-col text-left bg-card border border-cocoa/10 rounded-2xl overflow-hidden shadow-sm hover:shadow-md hover:border-turmeric transition"
                >
                  <div className="relative aspect-[4/3] w-full bg-cocoa/5 overflow-hidden">
                    {photo ? (
                      <img src={photo} alt={p.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300" />
                    ) : (
                      <div className="w-full h-full grid place-items-center bg-turmeric/20">
                        <Utensils className="w-10 h-10 text-cream" />
                      </div>
                    )}
                    <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-cocoa/90 text-cream text-[10px] font-black uppercase tracking-wider px-2.5 py-1 shadow">
                      <Calendar className="w-3 h-3" /> {p.duration_days} day plan
                    </span>
                    {chef && (
                      <div className="absolute bottom-2 left-2 right-2 flex items-center gap-2 rounded-full bg-cream/95 backdrop-blur px-2 py-1 shadow">
                        <div className="w-7 h-7 rounded-full bg-cocoa/10 overflow-hidden flex-shrink-0">
                          <img src={getChefAvatarUrl(chef.photo_url)} alt="" className="w-full h-full object-cover" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-[11px] font-bold text-cocoa truncate leading-tight">{chef.name}</div>
                          <div className="text-[10px] text-cocoa/60 flex items-center gap-1 leading-tight">
                            <span className="truncate">{chef.area ?? "—"}</span>
                            {chef.rating != null && chef.rating > 0 && (
                              <span className="flex items-center gap-0.5"><Star className="w-2.5 h-2.5 fill-turmeric text-turmeric" />{chef.rating.toFixed(1)}</span>
                            )}
                          </div>
                        </div>
                        {chef.bkash_number && (
                          <span
                            role="button"
                            tabIndex={0}
                            onClick={(e) => { e.stopPropagation(); window.location.href = `tel:${chef.bkash_number}`; }}
                            onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); window.location.href = `tel:${chef.bkash_number}`; } }}
                            className="shrink-0 inline-flex items-center gap-1 rounded-full bg-leaf/15 text-leaf px-2 py-1 text-[10px] font-bold hover:bg-leaf/25"
                            aria-label={`Call ${chef.name}`}
                          >
                            <Phone className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="p-4 flex-1 flex flex-col">
                    <h4 className="font-black text-cocoa text-lg leading-tight line-clamp-2">{p.title}</h4>
                    <p className="mt-1 text-[11px] font-bold uppercase tracking-wider text-turmeric">Daily meals · {p.duration_days} day plan</p>
                    <div className="mt-3 flex items-baseline gap-1">
                      <span className="text-xl font-black text-cocoa">৳{p.price_total.toLocaleString()}</span>
                      <span className="text-xs text-cocoa/60">/{p.duration_days} days</span>
                    </div>
                    <p className="mt-1 text-[11px] text-cocoa/60">
                      {itemCount > 0 ? `${itemCount} item${itemCount === 1 ? "" : "s"} included` : "Home-cooked daily delivery"}
                      {p.cuisine ? ` · ${p.cuisine}` : ""}
                    </p>
                    {p.description && (
                      <p className="mt-1 text-[11px] text-cocoa/50 line-clamp-1">{p.description}</p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}

      </section>


      {active && (
        <OrderPlanDialog
          plan={active}
          open={!!active}
          onOpenChange={v => { if (!v) setActive(null); }}
          onPlaced={() => setActive(null)}
        />
      )}
    </div>
  );
}






function OrderPlanDialog({ plan, open, onOpenChange, onPlaced }: {
  plan: MealPlan; open: boolean; onOpenChange: (v: boolean) => void; onPlaced: () => void;
}) {
  const { user } = useAuth();
  const { addPlan, planItems } = useCart();
  const navigate = useNavigate();
  const [notes, setNotes] = useState("");
  const [autoRenew, setAutoRenew] = useState(false);
  const [preferredTime, setPreferredTime] = useState("");
  const [preferredDays, setPreferredDays] = useState<string[]>(["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]);
  const visibleItems = getVisiblePlanItems(plan);
  const bodyRef = useRef<HTMLDivElement>(null);

  const alreadyInCart = planItems.some(p => p.planId === plan.id);

  useEffect(() => {
    if (!open) return;
    setNotes(""); setAutoRenew(false); setPreferredTime("");
    setPreferredDays(["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]);
    requestAnimationFrame(() => { bodyRef.current?.scrollTo({ top: 0 }); });
  }, [open]);

  function toggleDay(d: string) {
    setPreferredDays(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d]);
  }

  function addToCartAndClose(goToCart: boolean) {
    if (alreadyInCart) { toast.error("This plan is already in your cart"); return; }
    if (!preferredTime.trim()) { toast.error("Pick a preferred delivery time"); return; }
    if (preferredDays.length === 0) { toast.error("Pick at least one day of the week"); return; }
    const ok = addPlan({
      planId: plan.id,
      chefId: plan.chef_id,
      chefName: plan.chefs?.name ?? "Chef",
      title: plan.title,
      description: plan.description,
      priceTotal: plan.price_total,
      durationDays: plan.duration_days,
      preferredTime: preferredTime.trim(),
      preferredDays,
      autoRenew,
      notes: notes.trim() || null,
    });
    if (!ok) return;
    onPlaced();
    if (goToCart) navigate({ to: user ? "/cart" : "/auth" });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[92svh] overflow-hidden p-0 gap-0 flex flex-col" style={{ display: "flex", flexDirection: "column" }}>
        {plan.photo_url && (
          <div
            className="relative z-0 w-full h-44 sm:h-52 overflow-hidden bg-cocoa/5 shrink-0"
            data-testid="plan-cover-frame"
          >
            <img
              src={plan.photo_url}
              alt={plan.title}
              data-testid="plan-cover-image"
              className="block h-full w-full object-cover object-center"
            />
          </div>
        )}
        <div ref={bodyRef} className="relative z-10 min-h-0 flex-1 overflow-y-auto bg-background p-5 space-y-4" data-testid="plan-dialog-body">
          <DialogHeader className="p-0">
            <DialogTitle className="text-xl font-black text-cocoa">{plan.title}</DialogTitle>
            <p className="text-xs text-cocoa/60 mt-0.5">
              by {plan.chefs?.name ?? "Chef"}
              {plan.cuisine ? <> · <span className="text-cocoa/80">{plan.cuisine}</span></> : null}
              {" "}· <span className="font-bold text-cocoa">৳{plan.price_total.toLocaleString()}</span> for 30 days
            </p>
            {plan.chefs?.bkash_number && (
              <a
                href={`tel:${plan.chefs.bkash_number}`}
                className="mt-2 inline-flex items-center gap-1.5 self-start rounded-full bg-leaf/10 text-leaf px-3 py-1.5 text-xs font-bold hover:bg-leaf/15"
              >
                <Phone className="w-3.5 h-3.5" /> Call chef about delivery
              </a>
            )}
          </DialogHeader>

          {/* What it includes */}
          {visibleItems.length > 0 && (
            <section className="relative z-10 rounded-xl border border-cocoa/10 bg-card overflow-hidden" data-testid="plan-items-section">
              <div className="bg-turmeric/15 px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-cocoa">
                What it includes
              </div>
              <ul className="divide-y divide-cocoa/5">
                {visibleItems.map(it => (
                  <li key={it.id} className="grid grid-cols-[3rem_minmax(0,1fr)] items-start gap-3 p-3" data-testid="plan-included-item">
                    {it.photo_url ? (
                      <img src={it.photo_url} alt="" className="w-12 h-12 rounded-md object-cover shrink-0" />
                    ) : (
                      <div className="w-12 h-12 rounded-md bg-turmeric grid place-items-center shrink-0">
                        <Utensils className="w-5 h-5 text-cream" />
                      </div>
                    )}
                    <div className="min-w-0 pt-0.5">
                      <div className="font-semibold text-sm text-cocoa">{it.name}</div>
                      {it.description && <div className="text-[11px] text-cocoa/65 mt-0.5">{it.description}</div>}
                    </div>
                  </li>
                ))}
              </ul>
              <p className="px-3 py-2 text-[11px] text-cocoa/55 bg-cocoa/5">Chef serves these on the days you pick below.</p>
            </section>
          )}

          {plan.description && (
            <div className="rounded-lg bg-cocoa/5 p-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-cocoa/55">About this plan</div>
              <p className="mt-1 text-sm text-cocoa/80 whitespace-pre-wrap">{plan.description}</p>
            </div>
          )}

          {/* Schedule */}
          <div className="grid gap-3">
            <div>
              <Label className="text-xs">Preferred delivery time</Label>
              <Input type="time" value={preferredTime} onChange={e => setPreferredTime(e.target.value)} />
              <p className="text-[11px] text-cocoa/60 mt-1">Chef will try to deliver around this time every day.</p>
            </div>
            <div>
              <Label className="text-xs">Days of the week</Label>
              <div className="mt-1 grid grid-cols-7 gap-1">
                {["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(d => {
                  const on = preferredDays.includes(d);
                  return (
                    <button key={d} type="button" onClick={() => toggleDay(d)}
                      className={`py-2 rounded-md text-[11px] font-bold border transition ${on ? "bg-turmeric text-cocoa border-turmeric" : "bg-card text-cocoa/60 border-cocoa/15"}`}>
                      {d}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Instructions for chef */}
          <div>
            <Label className="text-xs font-bold text-cocoa">Instructions for the chef (optional)</Label>
            <Textarea
              rows={3}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="e.g. Please alternate meats and veggies so it's balanced for me. No spicy food."
              data-testid="plan-chef-instructions"
            />
            <p className="text-[11px] text-cocoa/55 mt-1">Allergies, portion preferences, balance — anything the chef should know.</p>
          </div>

          <div className="flex items-center justify-between rounded-md border border-cocoa/10 p-3">
            <div>
              <span className="text-sm font-semibold flex items-center gap-2"><RefreshCw className="w-3 h-3" /> Auto renew after 30 days</span>
              <p className="text-[11px] text-cocoa/60 mt-0.5">Same plan reorders automatically. Turn off anytime.</p>
            </div>
            <Switch checked={autoRenew} onCheckedChange={setAutoRenew} />
          </div>

          <p className="text-[11px] text-cocoa/60 text-center">
            Address, phone & bKash payment are collected at checkout — same as a normal order.
          </p>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => addToCartAndClose(false)} disabled={alreadyInCart} className="flex-1 min-w-0 font-bold">
              <ShoppingCart className="w-4 h-4 mr-1" /> Add to Cart
            </Button>
            <Button onClick={() => addToCartAndClose(true)} disabled={alreadyInCart} className="flex-1 min-w-0 bg-cocoa text-cream hover:bg-cocoa/90 font-bold">
              Checkout ৳{plan.price_total.toLocaleString()}
            </Button>
          </div>
          {alreadyInCart && <p className="text-[11px] text-center text-turmeric font-bold">Already in your cart — head to checkout to pay.</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}




/* ====================== Catering & Bulk Orders ====================== */

function CateringTab() {
  const { user } = useAuth();
  const [items, setItems] = useState<CateringItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [activeItem, setActiveItem] = useState<CateringItem | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data: rows } = await supabase
        .from("chef_catering_items")
        .select("*, dish:dishes(id,name,photo_url,price)")
        .eq("active", true)
        .order("created_at", { ascending: false });
      const list = (rows ?? []).map((r) => {
        const rec = r as unknown as Record<string, unknown>;
        const sides = Array.isArray(rec.side_items) ? (rec.side_items as SideItem[]) : [];
        return { ...(rec as unknown as CateringItem), side_items: sides };
      });
      const ids = Array.from(new Set(list.map(r => r.chef_id)));
      const { data: chefs } = ids.length
        ? await supabase.from("chefs_public").select("id,name,area,rating,photo_url,bkash_number").in("id", ids)
        : { data: [] as Chef[] };
      const map = new Map((chefs ?? []).map(c => [c.id, c as Chef]));
      const merged = list.map(r => ({ ...r, chefs: map.get(r.chef_id) ?? null })) as CateringItem[];
      if (alive) { setItems(merged); setLoading(false); }
    })();
    return () => { alive = false; };
  }, []);

  // Items are already ordered newest-first by the query. Show them flat, no grouping.
  return (
    <div className="space-y-6">
      <section aria-label="Catering & Bulk Orders" className="-mt-2">
        <button
          type="button"
          onClick={() => scrollToId("bulk-list")}
          className="group relative block w-full overflow-hidden rounded-[1.75rem] border border-turmeric/30 bg-gradient-to-br from-cream via-mango/10 to-turmeric/15 shadow-[0_10px_30px_-12px_rgba(180,120,20,0.25)] focus:outline-none focus-visible:ring-2 focus-visible:ring-turmeric"
          aria-label="Scroll to catering and bulk order items"
        >
          <img
            src={CATERING_BULK_HERO_URL}
            alt="Catering and bulk orders for events, offices, parties and meetings"
            width={1600}
            height={704}
            fetchPriority="high"
            decoding="async"
            data-testid="catering-bulk-hero-image"
            className="block w-full h-auto transition-transform duration-500 group-hover:scale-[1.02]"
          />
          <div className="absolute inset-x-0 bottom-0 px-5 pt-10 pb-4 bg-gradient-to-t from-cocoa/70 via-cocoa/25 to-transparent text-cream">
            <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-turmeric">Catering & Bulk</div>
            <div className="text-lg font-black leading-tight">For events, offices & parties</div>
            <div className="text-[11px] text-cream/85">Tap a bulk item for a quote · Tap to browse ↓</div>
          </div>
        </button>
      </section>

      <div className="h-px bg-gradient-to-r from-transparent via-turmeric/40 to-transparent" />

      {user && <TrackOrdersLink />}

      <div id="bulk-list">
      {loading ? (
        <div className="grid gap-4">{[0,1,2].map(i => <div key={i} className="h-72 rounded-2xl bg-cocoa/5 animate-pulse" />)}</div>
      ) : items.length === 0 ? (
        <p className="text-sm text-cocoa/60">No catering items listed yet.</p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          {items.map(i => {
            const photo = i.dish?.photo_url;
            const chef = i.chefs;
            return (
              <button
                key={i.id}
                onClick={() => { setActiveItem(i); setQuoteOpen(true); }}
                className="group relative flex flex-col text-left bg-card border border-cocoa/10 rounded-2xl overflow-hidden shadow-sm hover:shadow-md hover:border-turmeric transition"
              >
                <div className="relative aspect-[4/3] w-full bg-cocoa/5 overflow-hidden">
                  {photo ? (
                    <img src={photo} alt={i.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300" />
                  ) : (
                    <div className="w-full h-full grid place-items-center bg-turmeric/20">
                      <Utensils className="w-10 h-10 text-cream" />
                    </div>
                  )}
                  {/* Event / Bulk badge */}
                  <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-cocoa/90 text-cream text-[10px] font-black uppercase tracking-wider px-2.5 py-1 shadow">
                    <Utensils className="w-3 h-3" /> Bulk · For events
                  </span>
                  {/* Chef avatar chip */}
                  {chef && (
                    <div className="absolute bottom-2 left-2 right-2 flex items-center gap-2 rounded-full bg-cream/95 backdrop-blur px-2 py-1 shadow">
                      <div className="w-7 h-7 rounded-full bg-cocoa/10 overflow-hidden flex-shrink-0">
                        <img src={getChefAvatarUrl(chef.photo_url)} alt="" className="w-full h-full object-cover" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-[11px] font-bold text-cocoa truncate leading-tight">{chef.name}</div>
                        <div className="text-[10px] text-cocoa/60 flex items-center gap-1 leading-tight">
                          <span className="truncate">{chef.area ?? "—"}</span>
                          {chef.rating != null && chef.rating > 0 && (
                            <span className="flex items-center gap-0.5"><Star className="w-2.5 h-2.5 fill-turmeric text-turmeric" />{chef.rating.toFixed(1)}</span>
                          )}
                        </div>
                      </div>
                      {chef.bkash_number && (
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={(e) => { e.stopPropagation(); window.location.href = `tel:${chef.bkash_number}`; }}
                          onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); window.location.href = `tel:${chef.bkash_number}`; } }}
                          className="shrink-0 inline-flex items-center gap-1 rounded-full bg-leaf/15 text-leaf px-2 py-1 text-[10px] font-bold hover:bg-leaf/25"
                          aria-label={`Call ${chef.name}`}
                        >
                          <Phone className="w-3 h-3" />
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <h4 className="font-black text-cocoa text-lg leading-tight line-clamp-2">{i.title}</h4>
                  <p className="mt-1 text-[11px] font-bold uppercase tracking-wider text-turmeric">Catering for events & big orders</p>
                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="text-xl font-black text-cocoa">৳{(i.price_per_person ?? 0).toLocaleString()}</span>
                    <span className="text-xs text-cocoa/60">/person</span>
                  </div>
                  <p className="mt-1 text-[11px] text-cocoa/60">
                    Min {i.min_people} people · {i.min_days_notice}d notice
                  </p>
                  {i.side_items.length > 0 && (
                    <p className="mt-1 text-[11px] text-cocoa/50 line-clamp-1">+ sides: {i.side_items.map(s => s.name).join(", ")}</p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
      </div>

      <CateringQuoteDialog open={quoteOpen} onOpenChange={setQuoteOpen} item={activeItem} />
    </div>
  );
}

const EVENT_TYPES = [
  "Birthday party",
  "Office lunch",
  "Wedding / Reception",
  "Family gathering",
  "Corporate event",
  "Religious occasion",
  "Other",
] as const;

function CateringQuoteDialog({ open, onOpenChange, item }: {
  open: boolean; onOpenChange: (v: boolean) => void; item: CateringItem | null;
}) {
  const { user } = useAuth();
  const { addPlan, planItems } = useCart();
  const navigate = useNavigate();
  const [eventType, setEventType] = useState<string>(EVENT_TYPES[0]);
  const [otherEvent, setOtherEvent] = useState("");
  const [people, setPeople] = useState("");
  const [notes, setNotes] = useState("");
  const [selectedSides, setSelectedSides] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSelectedSides({});
    setEventType(EVENT_TYPES[0]);
    setOtherEvent("");
    setNotes("");
    setPeople(item ? String(item.min_people) : "");
  }, [open, item]);

  const peopleN = Math.max(0, Number(people) || 0);
  const pricePer = item?.price_per_person ?? 0;
  const sidesTotal = (item?.side_items ?? []).filter(s => selectedSides[s.id]).reduce((a, s) => a + (Number(s.price) || 0), 0);
  const estimate = peopleN * pricePer + sidesTotal * peopleN;

  const resolvedEventType = eventType === "Other" ? (otherEvent.trim() || "Other") : eventType;
  const alreadyInCart = item ? planItems.some(p => p.planId === `bulk:${item.id}`) : false;

  function addToCartAndMaybeGo(goToCart: boolean) {
    if (!item) return;
    if (peopleN < item.min_people) { toast.error(`Minimum ${item.min_people} people for this item`); return; }
    if (eventType === "Other" && !otherEvent.trim()) { toast.error("Please tell us the event type"); return; }
    if (alreadyInCart) { toast.error("This bulk order is already in your cart"); return; }
    const sides = (item.side_items ?? []).filter(s => selectedSides[s.id]);
    const detail = [
      `Bulk order · ${resolvedEventType}`,
      `${peopleN} people · ৳${pricePer}/person`,
      sides.length ? `Sides: ${sides.map(s => `${s.name} ৳${s.price}/pp`).join(", ")}` : null,
      notes.trim() ? `Notes: ${notes.trim()}` : null,
      `Chef will confirm date & delivery at checkout (min ${item.min_days_notice}d notice).`,
    ].filter(Boolean).join("\n");
    setSaving(true);
    const ok = addPlan({
      kind: "bulk",
      planId: `bulk:${item.id}`,
      chefId: item.chef_id,
      chefName: item.chefs?.name ?? "Chef",
      title: `Bulk: ${item.title} (${resolvedEventType})`,
      description: detail,
      priceTotal: estimate,
      durationDays: 1,
      preferredTime: "Event time TBD",
      preferredDays: [],
      autoRenew: false,
      notes: notes.trim() || null,
    });
    setSaving(false);
    if (!ok) return;
    onOpenChange(false);
    if (goToCart) navigate({ to: user ? "/cart" : "/auth" });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{item?.title ?? "Bulk Order"}</DialogTitle></DialogHeader>
        {item && (
          <div className="grid gap-3">
            <div className="flex items-center gap-3 rounded-xl bg-turmeric/10 p-3">
              {item.dish?.photo_url
                ? <img src={item.dish.photo_url} alt="" className="w-14 h-14 rounded-lg object-cover" />
                : <div className="w-14 h-14 rounded-lg bg-turmeric/30 grid place-items-center"><Utensils className="w-5 h-5 text-cream" /></div>}
              <div className="text-xs text-cocoa/80">
                <p className="font-bold text-cocoa">৳{pricePer.toLocaleString()}/person</p>
                <p>Min {item.min_people} people · {item.min_days_notice}d notice</p>
              </div>
            </div>

            {item.chefs?.bkash_number && (
              <a
                href={`tel:${item.chefs.bkash_number}`}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-leaf/10 text-leaf px-3 py-2 text-xs font-bold hover:bg-leaf/15"
              >
                <Phone className="w-3.5 h-3.5" /> Call chef about delivery charges
              </a>
            )}

            <div>
              <Label className="text-xs">What's it for?</Label>
              <select
                value={eventType}
                onChange={e => setEventType(e.target.value)}
                className="mt-1 w-full h-10 rounded-md border border-cocoa/20 bg-background px-3 text-sm"
              >
                {EVENT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
              {eventType === "Other" && (
                <Input
                  className="mt-2"
                  value={otherEvent}
                  onChange={e => setOtherEvent(e.target.value)}
                  placeholder="Tell the chef what it's for"
                  maxLength={80}
                />
              )}
            </div>

            <div>
              <Label className="text-xs">How many people?</Label>
              <Input type="number" inputMode="numeric" min={item.min_people} value={people} onChange={e => setPeople(e.target.value)} />
            </div>

            {item.side_items.length > 0 && (
              <div>
                <Label className="text-xs">Add sides (per person)</Label>
                <div className="mt-1 grid gap-1">
                  {item.side_items.map(s => (
                    <label key={s.id} className="flex items-center justify-between gap-2 rounded-lg border border-cocoa/10 p-2 text-sm cursor-pointer hover:border-turmeric">
                      <span className="flex items-center gap-2">
                        <input type="checkbox" checked={!!selectedSides[s.id]} onChange={e => setSelectedSides(prev => ({ ...prev, [s.id]: e.target.checked }))} />
                        <span className="font-medium text-cocoa">{s.name}</span>
                      </span>
                      <span className="text-xs text-cocoa/70">৳{s.price}/person</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div>
              <Label className="text-xs">Note for the chef (optional)</Label>
              <Textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Anything special — preferred date, dietary needs, etc." maxLength={500} />
            </div>

            <div className="rounded-xl bg-cocoa text-cream p-3 flex items-center justify-between">
              <span className="text-xs uppercase tracking-wider font-bold">Estimated total</span>
              <span className="font-black text-lg">৳{estimate.toLocaleString()}</span>
            </div>
            <p className="text-[11px] text-cocoa/60 -mt-1">Address, phone & bKash payment are collected at checkout — same as a normal order.</p>

            <div className="grid grid-cols-2 gap-2">
              <Button disabled={saving} onClick={() => addToCartAndMaybeGo(false)} variant="outline" className="border-turmeric text-cocoa hover:bg-turmeric/10 font-bold">
                <ShoppingCart className="w-4 h-4 mr-1" /> Add to Cart
              </Button>
              <Button disabled={saving} onClick={() => addToCartAndMaybeGo(true)} className="bg-turmeric text-cocoa hover:bg-turmeric/90 font-bold">
                {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}Checkout
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
