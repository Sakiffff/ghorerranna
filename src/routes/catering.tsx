import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChefHat, Loader2, RefreshCw, ShoppingCart, Star, Utensils } from "lucide-react";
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



import mealPlansHeroAsset from "@/assets/meal-plans-hero.png.asset.json";
const MEAL_PLANS_HERO_URL = mealPlansHeroAsset.url;

export const Route = createFileRoute("/catering")({
  head: () => ({
    meta: [
      { title: "Catering & 30 Day Meal Plans — GhorerRanna" },
      { name: "description", content: "Browse bulk catering items and 30 day daily meal plans from home chefs." },
      { property: "og:title", content: "Catering & 30 Day Meal Plans — GhorerRanna" },
      { property: "og:description", content: "Home chefs for your event or your everyday meals." },
    ],
    links: [
      { rel: "preload", as: "image", href: MEAL_PLANS_HERO_URL, fetchpriority: "high" },
    ],
  }),
  component: CateringPage,
});

type Tab = "plans" | "catering";

type Chef = { id: string; name: string; area: string | null; rating: number | null; photo_url: string | null };
type CateringItem = { id: string; chef_id: string; title: string; description: string | null; chefs: Chef | null };
type PlanItem = { id: string; name: string; description?: string | null; photo_url?: string | null; source_dish_id?: string | null };
type MealPlan = { id: string; chef_id: string; title: string; description: string; price_total: number; duration_days: number; photo_url: string | null; cuisine: string | null; items: PlanItem[]; chefs: Chef | null };

function normalizePlanItems(raw: unknown): PlanItem[] {
  const value = typeof raw === "string" ? safeJsonParse(raw) : raw;
  if (!Array.isArray(value)) return [];
  return value
    .map((item, index): PlanItem | null => {
      if (!item || typeof item !== "object") return null;
      const data = item as Partial<PlanItem>;
      const name = typeof data.name === "string" ? data.name.trim() : "";
      if (!name) return null;
      return {
        id: typeof data.id === "string" && data.id ? data.id : `plan-item-${index}`,
        name,
        description: typeof data.description === "string" && data.description.trim() ? data.description.trim() : null,
        photo_url: typeof data.photo_url === "string" && data.photo_url ? data.photo_url : null,
        source_dish_id: typeof data.source_dish_id === "string" && data.source_dish_id ? data.source_dish_id : null,
      };
    })
    .filter((item): item is PlanItem => Boolean(item));
}

function safeJsonParse(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function derivePlanItemsFromDescription(description: string | null | undefined): PlanItem[] {
  const text = description?.trim();
  if (!text || !/[,\n•]|\s[-–—]\s/.test(text)) return [];
  return text
    .split(/[,\n•]+/)
    .map((part, index): PlanItem | null => {
      const clean = part.trim();
      if (!clean) return null;
      const [namePart, ...descriptionParts] = clean.split(/\s[-–—]\s/);
      const name = namePart.trim();
      if (!name) return null;
      return {
        id: `description-item-${index}`,
        name,
        description: descriptionParts.join(" - ").trim() || null,
      } satisfies PlanItem;
    })
    .filter((item): item is PlanItem => Boolean(item));
}

function getVisiblePlanItems(plan: Pick<MealPlan, "items" | "description">): PlanItem[] {
  const savedItems = normalizePlanItems(plan.items);
  return savedItems.length > 0 ? savedItems : derivePlanItemsFromDescription(plan.description);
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
        ? await supabase.from("chefs_public").select("id,name,area,rating,photo_url").in("id", ids)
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
      <section
        className="relative -mt-6 -mb-4 aspect-[1472/626] overflow-hidden"
        aria-label="30 Day Meal Plans"
      >
        <img
          src={MEAL_PLANS_HERO_URL}
          alt="Daily home-cooked meals delivered for 30 days"
          width={1472}
          height={1020}
          fetchPriority="high"
          decoding="async"
          data-testid="meal-plans-hero-image"
          className="absolute inset-x-0 top-0 block w-full h-auto object-contain -translate-y-[20.4%]"
        />
      </section>


      {user && (
        <div className="mt-6 rounded-xl bg-turmeric/15 border border-turmeric/40 px-4 py-3 text-xs text-cocoa/80">
          Your active 30 day plans now live on the <a href="/orders" className="font-bold text-cocoa underline decoration-turmeric decoration-2 underline-offset-2">My Orders</a> page.
        </div>
      )}

      <section>
        <h3 className="text-sm font-bold uppercase tracking-widest text-cocoa/70 mb-3">Available plans</h3>
        {loading ? (
          <div className="grid gap-3">{[0,1,2].map(i => <div key={i} className="h-32 rounded-xl bg-cocoa/5 animate-pulse" />)}</div>
        ) : plans.length === 0 ? (
          <p className="text-sm text-cocoa/60">No 30 day plans available yet. Check back soon.</p>
        ) : (
          <div className="grid gap-3">
            {plans.map(p => (
              <article key={p.id} className="bg-card border border-cocoa/10 rounded-2xl overflow-hidden">
                {p.photo_url && (
                  <button onClick={() => setActive(p)} className="block w-full aspect-[16/9] overflow-hidden bg-cocoa/5">
                    <img src={p.photo_url} alt={p.title} loading="lazy" className="w-full h-full object-cover" />
                  </button>
                )}
                <div className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-full bg-cocoa/10 overflow-hidden flex-shrink-0">
                      {p.chefs?.photo_url && <img src={p.chefs.photo_url} alt="" className="w-full h-full object-cover" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-black text-cocoa leading-tight">{p.title}</h4>
                      <p className="text-xs text-cocoa/60">
                        {p.chefs?.name ?? "Chef"}
                        {p.cuisine ? <> · <span className="text-cocoa/80">{p.cuisine}</span></> : null}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-lg font-black text-cocoa">৳{p.price_total.toLocaleString()}</div>
                      <div className="text-[10px] uppercase font-bold tracking-wider text-cocoa/50">30 days</div>
                    </div>
                  </div>
                  {getVisiblePlanItems(p).length > 0 && (
                    <p className="mt-2 text-[11px] text-cocoa/60">{getVisiblePlanItems(p).length} item{getVisiblePlanItems(p).length === 1 ? "" : "s"} included</p>
                  )}
                  <Button onClick={() => setActive(p)} className="mt-3 w-full bg-turmeric text-cocoa hover:bg-turmeric/90 font-bold">
                    View plan
                  </Button>
                </div>
              </article>
            ))}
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

  const alreadyInCart = planItems.some(p => p.planId === plan.id);

  useEffect(() => {
    if (!open) return;
    setNotes(""); setAutoRenew(false); setPreferredTime("");
    setPreferredDays(["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]);
  }, [open]);

  function toggleDay(d: string) {
    setPreferredDays(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d]);
  }

  function addToCartAndClose(goToCart: boolean) {
    if (!user) { toast.error("Please sign in"); return; }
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
    if (goToCart) navigate({ to: "/cart" });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[92svh] overflow-hidden p-0 gap-0 flex flex-col" style={{ display: "flex", flexDirection: "column" }}>
        {plan.photo_url && (
          <div
            className="relative z-0 w-full h-24 overflow-hidden bg-cocoa/5 shrink-0 sm:h-32"
            style={{ aspectRatio: "16 / 9" }}
            data-testid="plan-cover-frame"
          >
            <img
              src={plan.photo_url}
              alt={plan.title}
              data-testid="plan-cover-image"
              className="block h-full w-full object-cover"
            />
          </div>
        )}
        <div className="relative z-10 min-h-0 flex-1 overflow-y-auto bg-background p-5 grid gap-4" data-testid="plan-dialog-body">
          <DialogHeader className="p-0">
            <DialogTitle className="text-xl font-black text-cocoa">{plan.title}</DialogTitle>
            <p className="text-xs text-cocoa/60 mt-0.5">
              by {plan.chefs?.name ?? "Chef"}
              {plan.cuisine ? <> · <span className="text-cocoa/80">{plan.cuisine}</span></> : null}
              {" "}· <span className="font-bold text-cocoa">৳{plan.price_total.toLocaleString()}</span> for 30 days
            </p>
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
  const [items, setItems] = useState<CateringItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [presetChefId, setPresetChefId] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data: rows } = await supabase
        .from("chef_catering_items")
        .select("id,chef_id,title,description")
        .eq("active", true)
        .order("created_at", { ascending: false });
      const ids = Array.from(new Set((rows ?? []).map(r => r.chef_id)));
      const { data: chefs } = ids.length
        ? await supabase.from("chefs_public").select("id,name,area,rating,photo_url").in("id", ids)
        : { data: [] as Chef[] };
      const map = new Map((chefs ?? []).map(c => [c.id, c as Chef]));
      const merged = (rows ?? []).map(r => ({ ...r, chefs: map.get(r.chef_id) ?? null })) as unknown as CateringItem[];
      if (alive) { setItems(merged); setLoading(false); }
    })();
    return () => { alive = false; };
  }, []);

  // Group by chef
  const grouped = new Map<string, { chef: Chef; items: CateringItem[] }>();
  for (const it of items) {
    if (!it.chefs) continue;
    const g = grouped.get(it.chef_id) ?? { chef: it.chefs, items: [] };
    g.items.push(it);
    grouped.set(it.chef_id, g);
  }
  const chefs = [...grouped.values()];

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-br from-turmeric/20 via-mango/15 to-transparent border border-cocoa/10 p-5">
        <p className="text-xs font-bold uppercase tracking-widest text-cocoa/60">Catering & Bulk Orders</p>
        <h2 className="mt-1 text-2xl font-black text-cocoa">For events, offices, parties & meetings</h2>
        <p className="mt-2 text-sm text-cocoa/70">Browse what each chef can prepare in bulk. Request a quote with your details.</p>
      </section>

      {loading ? (
        <div className="grid gap-3">{[0,1].map(i => <div key={i} className="h-40 rounded-xl bg-cocoa/5 animate-pulse" />)}</div>
      ) : chefs.length === 0 ? (
        <p className="text-sm text-cocoa/60">No catering items listed yet.</p>
      ) : (
        <div className="grid gap-4">
          {chefs.map(({ chef, items: list }) => (
            <article key={chef.id} className="bg-card border border-cocoa/10 rounded-2xl p-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-cocoa/10 overflow-hidden flex-shrink-0">
                  {chef.photo_url && <img src={chef.photo_url} alt="" className="w-full h-full object-cover" />}
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-black text-cocoa truncate">{chef.name}</h4>
                  <p className="text-xs text-cocoa/60 flex items-center gap-2">
                    <span>{chef.area ?? "—"}</span>
                    {chef.rating != null && chef.rating > 0 && <span className="flex items-center gap-0.5"><Star className="w-3 h-3 fill-turmeric text-turmeric" />{chef.rating.toFixed(1)}</span>}
                  </p>
                </div>
              </div>
              <ul className="mt-3 divide-y divide-cocoa/5">
                {list.map(i => (
                  <li key={i.id} className="py-2">
                    <div className="font-semibold text-cocoa text-sm">{i.title}</div>
                    {i.description && <p className="text-xs text-cocoa/70 mt-0.5 whitespace-pre-wrap">{i.description}</p>}
                  </li>
                ))}
              </ul>
              <Button size="sm" onClick={() => { setPresetChefId(chef.id); setQuoteOpen(true); }} className="mt-3 w-full bg-turmeric text-cocoa hover:bg-turmeric/90 font-bold">
                Request Quote
              </Button>
            </article>
          ))}
        </div>
      )}

      <CateringQuoteDialog open={quoteOpen} onOpenChange={setQuoteOpen} presetChefId={presetChefId} />
    </div>
  );
}

function CateringQuoteDialog({ open, onOpenChange, presetChefId }: {
  open: boolean; onOpenChange: (v: boolean) => void; presetChefId: string | null;
}) {
  const { user } = useAuth();
  const [form, setForm] = useState({ event_date: "", location: "", contact_phone: "", notes: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    try {
      const raw = localStorage.getItem("checkout-info");
      if (raw) {
        const d = JSON.parse(raw) as { address?: string; phone?: string };
        setForm(f => ({ ...f, location: d.address ?? f.location, contact_phone: d.phone ?? f.contact_phone }));
      }
    } catch { /* ignore */ }
  }, [open]);

  async function submit() {
    if (!user) { toast.error("Please sign in"); return; }
    if (!form.event_date || !form.location || !form.contact_phone) { toast.error("Date, location and phone are required"); return; }
    setSaving(true);
    const { error } = await supabase.from("catering_requests").insert({
      customer_id: user.id,
      event_type: "Bulk Order",
      guests_bucket: "Not specified",
      event_date: form.event_date,
      location: form.location,
      notes: form.notes || null,
      contact_phone: form.contact_phone,
      assigned_chef_id: presetChefId,
    });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Quote requested. The chef will be in touch.");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Request Quote</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <div>
            <Label className="text-xs">Event date</Label>
            <Input type="date" value={form.event_date} onChange={e => setForm({ ...form, event_date: e.target.value })} />
          </div>
          <div>
            <Label className="text-xs">Delivery location</Label>
            <Textarea rows={2} value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder="Address" />
          </div>
          <div>
            <Label className="text-xs">Phone</Label>
            <Input value={form.contact_phone} onChange={e => setForm({ ...form, contact_phone: e.target.value })} placeholder="01XXXXXXXXX" />
          </div>
          <div>
            <Label className="text-xs">What do you need? (items, quantity, guest count)</Label>
            <Textarea rows={3} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
          </div>
          <Button disabled={saving} onClick={submit} className="bg-cocoa text-cream hover:bg-cocoa/90">
            {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}Send Request
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
