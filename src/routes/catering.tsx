import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ChefHat, Check, Copy, Loader2, MapPin, Phone, RefreshCw, Star } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getAdminBkash } from "@/lib/config.functions";
import { toast } from "sonner";


export const Route = createFileRoute("/catering")({
  head: () => ({
    meta: [
      { title: "Catering & 30 Day Meal Plans — GhorerRanna" },
      { name: "description", content: "Browse bulk catering items and 30 day daily meal plans from home chefs." },
      { property: "og:title", content: "Catering & 30 Day Meal Plans — GhorerRanna" },
      { property: "og:description", content: "Home chefs for your event or your everyday meals." },
    ],
  }),
  component: CateringPage,
});

type Tab = "plans" | "catering";

type Chef = { id: string; name: string; area: string | null; rating: number | null; photo_url: string | null };
type CateringItem = { id: string; chef_id: string; title: string; description: string | null; chefs: Chef | null };
type MealPlan = { id: string; chef_id: string; title: string; description: string; price_total: number; duration_days: number; chefs: Chef | null };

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
  const [reloadOrders, setReloadOrders] = useState(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data } = await supabase
        .from("chef_meal_plans")
        .select("id,chef_id,title,description,price_total,duration_days, chefs!inner(id,name,area,rating,photo_url)")
        .eq("active", true)
        .order("created_at", { ascending: false });
      if (alive) { setPlans((data ?? []) as unknown as MealPlan[]); setLoading(false); }
    })();
    return () => { alive = false; };
  }, []);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-br from-leaf/15 via-turmeric/10 to-transparent border border-cocoa/10 p-5">
        <p className="text-xs font-bold uppercase tracking-widest text-cocoa/60">30 Day Meal Plans</p>
        <h2 className="mt-1 text-2xl font-black text-cocoa">Daily meals, delivered for 30 days</h2>
        <p className="mt-2 text-sm text-cocoa/70">Pick a chef's 30 day plan. Starts the day you order. Renew or end after 30 days — your choice.</p>
      </section>

      {user && <MyOrders key={reloadOrders} />}

      <section>
        <h3 className="text-sm font-bold uppercase tracking-widest text-cocoa/70 mb-3">Available plans</h3>
        {loading ? (
          <div className="grid gap-3">{[0,1,2].map(i => <div key={i} className="h-32 rounded-xl bg-cocoa/5 animate-pulse" />)}</div>
        ) : plans.length === 0 ? (
          <p className="text-sm text-cocoa/60">No 30 day plans available yet. Check back soon.</p>
        ) : (
          <div className="grid gap-3">
            {plans.map(p => (
              <article key={p.id} className="bg-card border border-cocoa/10 rounded-2xl p-4">
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-full bg-cocoa/10 overflow-hidden flex-shrink-0">
                    {p.chefs?.photo_url && <img src={p.chefs.photo_url} alt="" className="w-full h-full object-cover" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-black text-cocoa">{p.title}</h4>
                    <p className="text-xs text-cocoa/60">{p.chefs?.name ?? "Chef"}{p.chefs?.area ? ` · ${p.chefs.area}` : ""}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-lg font-black text-cocoa">৳{p.price_total.toLocaleString()}</div>
                    <div className="text-[10px] uppercase font-bold tracking-wider text-cocoa/50">30 days</div>
                  </div>
                </div>
                <p className="mt-3 text-sm text-cocoa/80 whitespace-pre-wrap">{p.description}</p>
                <Button onClick={() => setActive(p)} className="mt-3 w-full bg-turmeric text-cocoa hover:bg-turmeric/90 font-bold">
                  Add to Cart this 30 Day Plan
                </Button>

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
          onPlaced={() => { setActive(null); setReloadOrders(k => k + 1); }}
        />
      )}
    </div>
  );
}

function MyOrders() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<Array<{
    id: string; plan_id: string | null; plan_title: string; price_total: number; start_date: string; end_date: string;
    status: string; auto_renew: boolean; renew_notified_at: string | null; chef_id: string;
    payment_status: string; bkash_trx_id: string | null; chefs: { name: string } | null;
  }>>([]);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    (async () => {
      const { data } = await supabase
        .from("daily_meal_orders")
        .select("id,plan_id,chef_id,plan_title,price_total,start_date,end_date,status,auto_renew,renew_notified_at,payment_status,bkash_trx_id, chefs(name)")
        .eq("customer_id", user.id)
        .order("created_at", { ascending: false });
      if (alive) setOrders((data ?? []) as typeof orders);
    })();
    return () => { alive = false; };
  }, [user]);

  async function toggleRenew(id: string, v: boolean) {
    const { error } = await supabase.from("daily_meal_orders").update({ auto_renew: v }).eq("id", id);
    if (error) { toast.error(error.message); return; }
    setOrders(o => o.map(x => x.id === id ? { ...x, auto_renew: v } : x));
    toast.success(v ? "Auto renew ON" : "Auto renew OFF");
  }

  if (orders.length === 0) return null;
  return (
    <section>
      <h3 className="text-sm font-bold uppercase tracking-widest text-cocoa/70 mb-3">My 30 day plans</h3>
      <div className="grid gap-3">
        {orders.map(o => {
          const today = new Date(); today.setHours(0,0,0,0);
          const end = new Date(o.end_date); end.setHours(0,0,0,0);
          const remaining = Math.max(0, Math.ceil((end.getTime() - today.getTime()) / 86400000));
          const needsRenew = !!o.renew_notified_at || (o.status === "active" && o.payment_status === "paid" && end.getTime() <= today.getTime());
          const payLabel =
            o.payment_status === "paid" ? { text: "Paid ✓", cls: "bg-leaf/15 text-leaf" } :
            o.payment_status === "submitted" ? { text: "Payment under review", cls: "bg-mango/20 text-cocoa" } :
            o.payment_status === "rejected" ? { text: "Payment rejected", cls: "bg-red-100 text-red-700" } :
            { text: "Awaiting payment", cls: "bg-cocoa/10 text-cocoa/60" };
          return (
            <article key={o.id} className="bg-card border border-cocoa/10 rounded-xl p-4">
              <div className="flex justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="font-bold text-cocoa truncate">{o.plan_title}</h4>
                  <p className="text-xs text-cocoa/60">{o.chefs?.name ?? "Chef"} · ৳{o.price_total.toLocaleString()}</p>
                </div>
                <span className={`text-[10px] font-bold uppercase px-2 py-1 rounded-full self-start ${payLabel.cls}`}>{payLabel.text}</span>
              </div>
              <div className="mt-2 text-[11px] text-cocoa/70">{o.start_date} → {o.end_date} · {remaining}d left</div>
              {needsRenew && (
                <div className="mt-3 rounded-lg bg-turmeric/15 border border-turmeric/30 p-3">
                  <p className="text-sm font-bold text-cocoa">Month finished 🎉</p>
                  <p className="text-xs text-cocoa/70 mt-0.5">Pay ৳{o.price_total.toLocaleString()} to renew this plan for another 30 days.</p>
                </div>
              )}
              <div className="mt-3 flex items-center justify-between rounded-md border border-cocoa/10 px-3 py-2">
                <span className="flex items-center gap-2 text-xs font-semibold text-cocoa"><RefreshCw className="w-3 h-3" /> Auto renew after 30 days</span>
                <Switch checked={o.auto_renew} onCheckedChange={v => toggleRenew(o.id, v)} />
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}



function OrderPlanDialog({ plan, open, onOpenChange, onPlaced }: {
  plan: MealPlan; open: boolean; onOpenChange: (v: boolean) => void; onPlaced: () => void;
}) {
  const { user } = useAuth();
  const [step, setStep] = useState<"details" | "pay">("details");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [bkash, setBkash] = useState("");
  const [notes, setNotes] = useState("");
  const [autoRenew, setAutoRenew] = useState(false);
  const [preferredTime, setPreferredTime] = useState("");
  const [preferredDays, setPreferredDays] = useState<string[]>(["Mon","Tue","Wed","Thu","Fri","Sat","Sun"]);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Payment step state
  const [adminBkash, setAdminBkash] = useState("");
  const [trxId, setTrxId] = useState("");
  const [senderNum, setSenderNum] = useState("");
  const [copied, setCopied] = useState(false);

  function toggleDay(d: string) {
    setPreferredDays(prev => prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d]);
  }

  function useGps() {
    if (!navigator.geolocation) { toast.error("GPS not supported on this device"); return; }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => { setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setGpsLoading(false); toast.success("Location pinned"); },
      (err) => { setGpsLoading(false); toast.error(err.message || "Could not get location"); },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  useEffect(() => {
    if (!open) return;
    setStep("details");
    setTrxId(""); setSenderNum("");
    try {
      const raw = localStorage.getItem("checkout-info");
      if (raw) {
        const d = JSON.parse(raw) as { address?: string; phone?: string; bkash?: string };
        if (d.address) setAddress(d.address);
        if (d.phone) setPhone(d.phone);
        if (d.bkash) { setBkash(d.bkash); setSenderNum(d.bkash); }
      }
    } catch { /* ignore */ }
    getAdminBkash().then((r) => setAdminBkash(r?.number || "")).catch(() => {});
  }, [open]);

  function goToPay() {
    if (!user) { toast.error("Please sign in"); return; }
    if (!address.trim()) { toast.error("Delivery address required"); return; }
    if (!phone.trim()) { toast.error("Phone required"); return; }
    if (!/^01[0-9]{9}$/.test(bkash.trim())) { toast.error("Valid bKash number required (01XXXXXXXXX)"); return; }
    if (!preferredTime.trim()) { toast.error("Pick a preferred delivery time"); return; }
    if (preferredDays.length === 0) { toast.error("Pick at least one day of the week"); return; }
    setSenderNum((s) => s || bkash.trim());
    setStep("pay");
  }

  async function copyBkash() {
    try { await navigator.clipboard.writeText(adminBkash); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ }
  }

  async function submitPayment() {
    if (!user) return;
    if (!/^01[0-9]{9}$/.test(senderNum.trim())) { toast.error("Enter the bKash number you paid from"); return; }
    if (trxId.trim().length < 6) { toast.error("Enter the bKash transaction ID"); return; }
    setSaving(true);
    const start = new Date(); start.setHours(0,0,0,0);
    const end = new Date(start.getTime() + (plan.duration_days - 1) * 86400000);
    const { error } = await supabase.from("daily_meal_orders").insert({
      customer_id: user.id,
      chef_id: plan.chef_id,
      plan_id: plan.id,
      plan_title: plan.title,
      plan_description: plan.description,
      price_total: plan.price_total,
      duration_days: plan.duration_days,
      start_date: start.toISOString().slice(0, 10),
      end_date: end.toISOString().slice(0, 10),
      delivery_address: address.trim(),
      contact_phone: phone.trim(),
      contact_bkash: bkash.trim(),
      address_lat: coords?.lat ?? null,
      address_lng: coords?.lng ?? null,
      auto_renew: autoRenew,
      preferred_time: preferredTime.trim(),
      preferred_days: preferredDays,
      notes: notes.trim() || null,
      bkash_sender_number: senderNum.trim(),
      bkash_trx_id: trxId.trim(),
      payment_status: "submitted",
      payment_submitted_at: new Date().toISOString(),
      status: "pending",
    });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    try { localStorage.setItem("checkout-info", JSON.stringify({ address: address.trim(), phone: phone.trim(), bkash: bkash.trim() })); } catch { /* ignore */ }
    toast.success("Payment submitted! We'll verify and start your plan.");
    onPlaced();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{step === "details" ? plan.title : "Pay for your plan"}</DialogTitle></DialogHeader>

        {step === "details" ? (
          <div className="grid gap-3">
            <div className="rounded-lg bg-cocoa/5 p-3">
              <div className="flex justify-between font-bold text-cocoa">
                <span>30 Day Plan</span>
                <span>৳{plan.price_total.toLocaleString()}</span>
              </div>
              <p className="mt-2 text-xs text-cocoa/70 whitespace-pre-wrap">{plan.description}</p>
            </div>
            <div>
              <div className="flex items-center justify-between">
                <Label className="text-xs flex items-center gap-1"><MapPin className="w-3 h-3" />Delivery address</Label>
                <button type="button" onClick={useGps} disabled={gpsLoading} className="text-[11px] font-bold text-leaf flex items-center gap-1 disabled:opacity-50">
                  {gpsLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <MapPin className="w-3 h-3" />}
                  {coords ? "Pinned ✓ — re-pin" : "Use my GPS"}
                </button>
              </div>
              <Textarea rows={2} value={address} onChange={e => setAddress(e.target.value)} placeholder="House, road, area" />
              {coords && <p className="text-[10px] text-cocoa/50 mt-1">GPS pin: {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}</p>}
            </div>
            <div>
              <Label className="text-xs flex items-center gap-1"><Phone className="w-3 h-3" />Phone</Label>
              <Input value={phone} onChange={e => setPhone(e.target.value)} placeholder="01XXXXXXXXX" />
            </div>
            <div>
              <Label className="text-xs">Your bKash number</Label>
              <Input value={bkash} onChange={e => setBkash(e.target.value)} placeholder="01XXXXXXXXX" inputMode="numeric" />
            </div>
            <div>
              <Label className="text-xs">Time of day you want the food delivered</Label>
              <Input type="time" value={preferredTime} onChange={e => setPreferredTime(e.target.value)} />
              <p className="text-[11px] text-cocoa/60 mt-1">Chef will try to deliver around this time every day.</p>
            </div>
            <div>
              <Label className="text-xs">Days of the week you want the food</Label>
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
            <div>
              <Label className="text-xs">Notes (optional)</Label>
              <Textarea rows={2} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Any allergies or preferences" />
            </div>
            <div className="flex items-center justify-between rounded-md border border-cocoa/10 p-3">
              <div>
                <span className="text-sm font-semibold flex items-center gap-2"><RefreshCw className="w-3 h-3" /> Auto renew after 30 days</span>
                <p className="text-[11px] text-cocoa/60 mt-0.5">Same plan reorders automatically. Turn off anytime.</p>
              </div>
              <Switch checked={autoRenew} onCheckedChange={setAutoRenew} />
            </div>
            <Button onClick={goToPay} className="bg-cocoa text-cream hover:bg-cocoa/90 font-bold">
              Continue to payment — ৳{plan.price_total.toLocaleString()}
            </Button>
          </div>
        ) : (
          <div className="grid gap-3">
            <div className="rounded-xl bg-gradient-to-br from-turmeric/20 to-mango/15 border border-turmeric/30 p-4">
              <p className="text-[10px] uppercase font-bold tracking-widest text-cocoa/60">Total to pay now</p>
              <div className="text-3xl font-black text-cocoa mt-1">৳{plan.price_total.toLocaleString()}</div>
              <p className="text-[11px] text-cocoa/70 mt-1">We hold this amount until your 30-day plan completes, then release it to the chef.</p>
            </div>

            <div className="rounded-lg border border-cocoa/10 p-3 bg-card">
              <p className="text-xs font-bold text-cocoa">1. Send bKash to:</p>
              <div className="mt-1 flex items-center justify-between gap-2 rounded-md bg-cocoa/5 px-3 py-2">
                <span className="font-mono text-base font-black text-cocoa">{adminBkash || "—"}</span>
                <button type="button" onClick={copyBkash} className="text-xs font-bold text-leaf flex items-center gap-1">
                  {copied ? <><Check className="w-3 h-3" /> Copied</> : <><Copy className="w-3 h-3" /> Copy</>}
                </button>
              </div>
              <p className="text-[11px] text-cocoa/60 mt-1">Use bKash &ldquo;Send Money&rdquo; for exactly ৳{plan.price_total.toLocaleString()}.</p>
            </div>

            <div>
              <Label className="text-xs">2. bKash number you paid from</Label>
              <Input value={senderNum} onChange={(e) => setSenderNum(e.target.value)} placeholder="01XXXXXXXXX" inputMode="numeric" />
            </div>
            <div>
              <Label className="text-xs">3. bKash transaction ID (TrxID)</Label>
              <Input value={trxId} onChange={(e) => setTrxId(e.target.value.toUpperCase())} placeholder="e.g. 9F1A2B3C4D" />
            </div>

            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep("details")} className="flex-1">Back</Button>
              <Button onClick={submitPayment} disabled={saving} className="flex-[2] bg-cocoa text-cream hover:bg-cocoa/90 font-bold">
                {saving && <Loader2 className="w-4 h-4 animate-spin mr-2" />}I&apos;ve paid — submit
              </Button>
            </div>
          </div>
        )}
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
      const { data } = await supabase
        .from("chef_catering_items")
        .select("id,chef_id,title,description, chefs!inner(id,name,area,rating,photo_url)")
        .eq("active", true)
        .order("created_at", { ascending: false });
      if (alive) { setItems((data ?? []) as unknown as CateringItem[]); setLoading(false); }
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
