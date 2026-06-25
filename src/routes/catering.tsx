import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ChefHat, Users, CalendarDays, Clock, MapPin, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";

export const Route = createFileRoute("/catering")({
  head: () => ({
    meta: [
      { title: "Catering & Daily Meal Plans — GhorerRanna" },
      { name: "description", content: "Homemade catering for events and recurring daily meal plans for families, offices, and students." },
      { property: "og:title", content: "Catering & Daily Meal Plans — GhorerRanna" },
      { property: "og:description", content: "Home chefs for your event or your everyday meals." },
    ],
  }),
  component: CateringPage,
});

type Tab = "catering" | "plans";

type CateringChef = {
  id: string;
  name: string;
  area: string | null;
  rating: number | null;
  photo_url: string | null;
  cuisines: string[];
  starting_price: number | null;
  max_guests: number | null;
  notice_hours: number | null;
};

type PlanChef = {
  id: string;
  name: string;
  area: string | null;
  rating: number | null;
  photo_url: string | null;
  meal_types: string[];
  days_of_week: number[];
  delivery_areas: string[];
  starting_price: number | null;
  cuisines: string[];
};

const EVENT_TYPES = ["Birthday", "Office Lunch", "Corporate Event", "University Event", "Family Gathering", "Wedding", "Other"];
const GUEST_BUCKETS = ["10-25", "25-50", "50-100", "100+"];
const CUISINES = ["Bengali", "Chinese", "Snacks", "Desserts", "Mixed", "Other"];
const MEAL_TYPES = ["Breakfast", "Lunch", "Dinner", "Multiple Meals"];
const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function CateringPage() {
  const [tab, setTab] = useState<Tab>("catering");
  return (
    <div className="min-h-screen bg-cream">
      <header className="sticky top-0 z-30 bg-cream/95 backdrop-blur border-b border-cocoa/10">
        <div className="max-w-3xl mx-auto px-4 py-4">
          <div className="flex items-center gap-2 text-cocoa">
            <ChefHat className="w-5 h-5 text-turmeric" />
            <h1 className="text-xl font-black tracking-tight">Catering & Meal Plans</h1>
          </div>
          <div className="mt-3 grid grid-cols-2 bg-cocoa/5 rounded-full p-1">
            <button
              onClick={() => setTab("catering")}
              className={`text-sm font-semibold py-2 rounded-full transition ${tab === "catering" ? "bg-turmeric text-cocoa shadow" : "text-cocoa/70"}`}
            >
              Catering & Bulk
            </button>
            <button
              onClick={() => setTab("plans")}
              className={`text-sm font-semibold py-2 rounded-full transition ${tab === "plans" ? "bg-turmeric text-cocoa shadow" : "text-cocoa/70"}`}
            >
              Daily Meal Plans
            </button>
          </div>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-4 py-6 pb-32">
        {tab === "catering" ? <CateringTab /> : <PlansTab />}
      </main>
    </div>
  );
}

/* =================================================================== */
/* Catering tab                                                         */
/* =================================================================== */

function CateringTab() {
  const [chefs, setChefs] = useState<CateringChef[]>([]);
  const [loading, setLoading] = useState(true);
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [presetChefId, setPresetChefId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data } = await supabase
        .from("chef_catering_config")
        .select("min_guests,max_guests,notice_hours,price_per_person,chef_id,enabled, chefs!inner(id,name,area,rating,photo_url,cuisines)")
        .eq("enabled", true);
      if (!active) return;
      // Aggregate per chef
      const byChef = new Map<string, CateringChef>();
      for (const row of (data ?? []) as Array<{
        chef_id: string;
        max_guests: number | null;
        notice_hours: number | null;
        price_per_person: number | null;
        chefs: { id: string; name: string; area: string | null; rating: number | null; photo_url: string | null; cuisines: string[] | null };
      }>) {
        const c = row.chefs;
        if (!c) continue;
        const existing = byChef.get(c.id);
        const price = row.price_per_person ?? null;
        const max = row.max_guests ?? null;
        const notice = row.notice_hours ?? null;
        byChef.set(c.id, {
          id: c.id,
          name: c.name,
          area: c.area,
          rating: c.rating,
          photo_url: c.photo_url,
          cuisines: c.cuisines ?? [],
          starting_price: existing ? minNullable(existing.starting_price, price) : price,
          max_guests: existing ? maxNullable(existing.max_guests, max) : max,
          notice_hours: existing ? minNullable(existing.notice_hours, notice) : notice,
        });
      }
      setChefs([...byChef.values()]);
      setLoading(false);
    })();
    return () => { active = false; };
  }, []);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-br from-turmeric/20 via-mango/15 to-transparent border border-cocoa/10 p-5">
        <p className="text-xs font-bold uppercase tracking-widest text-turmeric-foreground/70">Homemade catering</p>
        <h2 className="mt-1 text-2xl font-black text-cocoa">Catering for Events, Offices & Parties</h2>
        <p className="mt-2 text-sm text-cocoa/70">Get quotes from trusted home chefs for your next event.</p>
        <Button className="mt-4 bg-cocoa text-cream hover:bg-cocoa/90" onClick={() => { setPresetChefId(null); setQuoteOpen(true); }}>
          Request Quote
        </Button>
      </section>

      <section>
        <h3 className="text-sm font-bold uppercase tracking-widest text-cocoa/70 mb-3">Chefs offering catering</h3>
        {loading ? (
          <div className="grid gap-3">{[0,1,2].map(i => <div key={i} className="h-24 rounded-xl bg-cocoa/5 animate-pulse" />)}</div>
        ) : chefs.length === 0 ? (
          <p className="text-sm text-cocoa/60">No catering chefs available yet. Send a request and we&apos;ll match you.</p>
        ) : (
          <div className="grid gap-3">
            {chefs.map(c => (
              <article key={c.id} className="bg-card border border-cocoa/10 rounded-xl p-4 flex gap-3">
                <div className="w-14 h-14 rounded-full bg-cocoa/10 overflow-hidden flex-shrink-0">
                  {c.photo_url && <img src={c.photo_url} alt="" className="w-full h-full object-cover" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between gap-2">
                    <h4 className="font-bold text-cocoa truncate">{c.name}</h4>
                    {c.rating != null && c.rating > 0 && <span className="text-xs text-cocoa/60">★ {c.rating.toFixed(1)}</span>}
                  </div>
                  <p className="text-xs text-cocoa/60">{c.cuisines.join(", ") || "Mixed"} · {c.area ?? "—"}</p>
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-cocoa/70">
                    {c.starting_price != null && <span>From ৳{c.starting_price}/person</span>}
                    {c.max_guests != null && <span>Up to {c.max_guests} guests</span>}
                    {c.notice_hours != null && <span>{c.notice_hours}h notice</span>}
                  </div>
                  <Button size="sm" variant="outline" className="mt-2 h-7 text-xs" onClick={() => { setPresetChefId(c.id); setQuoteOpen(true); }}>
                    Request Quote
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <CateringRequestDialog open={quoteOpen} onOpenChange={setQuoteOpen} presetChefId={presetChefId} />
    </div>
  );
}

function CateringRequestDialog({ open, onOpenChange, presetChefId }: { open: boolean; onOpenChange: (v: boolean) => void; presetChefId: string | null }) {
  const { user } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    event_type: EVENT_TYPES[0],
    guests_bucket: GUEST_BUCKETS[0],
    event_date: "",
    location: "",
    cuisine: CUISINES[0],
    budget_per_person: "",
    notes: "",
    contact_phone: "",
  });

  async function submit() {
    if (!user) { toast.error("Please sign in to request a quote"); return; }
    if (!form.event_date || !form.location || !form.contact_phone) { toast.error("Date, location and phone are required"); return; }
    setSubmitting(true);
    const { error } = await supabase.from("catering_requests").insert({
      customer_id: user.id,
      event_type: form.event_type,
      guests_bucket: form.guests_bucket,
      event_date: form.event_date,
      location: form.location,
      cuisine: form.cuisine,
      budget_per_person: form.budget_per_person ? Number(form.budget_per_person) : null,
      notes: form.notes || null,
      contact_phone: form.contact_phone,
      assigned_chef_id: presetChefId,
    });
    setSubmitting(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Quote requested. We'll be in touch shortly.");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Request Catering Quote</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <FieldSelect label="Event Type" value={form.event_type} options={EVENT_TYPES} onChange={v => setForm({ ...form, event_type: v })} />
          <FieldSelect label="Number of Guests" value={form.guests_bucket} options={GUEST_BUCKETS} onChange={v => setForm({ ...form, guests_bucket: v })} />
          <Field label="Event Date"><Input type="date" value={form.event_date} onChange={e => setForm({ ...form, event_date: e.target.value })} /></Field>
          <Field label="Delivery Location"><Input value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder="Address" /></Field>
          <FieldSelect label="Preferred Cuisine" value={form.cuisine} options={CUISINES} onChange={v => setForm({ ...form, cuisine: v })} />
          <Field label="Budget Per Person (optional, ৳)"><Input type="number" value={form.budget_per_person} onChange={e => setForm({ ...form, budget_per_person: e.target.value })} /></Field>
          <Field label="Contact Phone"><Input value={form.contact_phone} onChange={e => setForm({ ...form, contact_phone: e.target.value })} placeholder="01XXXXXXXXX" /></Field>
          <Field label="Additional Notes"><Textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={3} /></Field>
          <Button disabled={submitting} onClick={submit} className="bg-turmeric text-cocoa hover:bg-turmeric/90">
            {submitting && <Loader2 className="w-4 h-4 animate-spin mr-2" />} Request Quote
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* =================================================================== */
/* Daily Meal Plans tab                                                 */
/* =================================================================== */

function PlansTab() {
  const { user } = useAuth();
  const [chefs, setChefs] = useState<PlanChef[]>([]);
  const [loading, setLoading] = useState(true);
  const [subscribeChef, setSubscribeChef] = useState<PlanChef | null>(null);
  const [requestOpen, setRequestOpen] = useState(false);
  const [mySubsKey, setMySubsKey] = useState(0);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data } = await supabase
        .from("chef_meal_plan_config")
        .select("chef_id,enabled,meal_types,days_of_week,delivery_areas,price_per_meal, chefs!inner(id,name,area,rating,photo_url,cuisines)")
        .eq("enabled", true);
      if (!active) return;
      const byChef = new Map<string, PlanChef>();
      for (const row of (data ?? []) as Array<{
        chef_id: string;
        meal_types: string[];
        days_of_week: number[];
        delivery_areas: string[];
        price_per_meal: number | null;
        chefs: { id: string; name: string; area: string | null; rating: number | null; photo_url: string | null; cuisines: string[] | null };
      }>) {
        const c = row.chefs;
        if (!c) continue;
        const existing = byChef.get(c.id);
        byChef.set(c.id, {
          id: c.id,
          name: c.name,
          area: c.area,
          rating: c.rating,
          photo_url: c.photo_url,
          cuisines: c.cuisines ?? [],
          meal_types: uniqMerge(existing?.meal_types, row.meal_types),
          days_of_week: uniqMerge(existing?.days_of_week, row.days_of_week),
          delivery_areas: uniqMerge(existing?.delivery_areas, row.delivery_areas),
          starting_price: existing ? minNullable(existing.starting_price, row.price_per_meal) : row.price_per_meal,
        });
      }
      setChefs([...byChef.values()]);
      setLoading(false);
    })();
    return () => { active = false; };
  }, []);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-br from-leaf/15 via-turmeric/10 to-transparent border border-cocoa/10 p-5">
        <p className="text-xs font-bold uppercase tracking-widest text-cocoa/60">Recurring meals</p>
        <h2 className="mt-1 text-2xl font-black text-cocoa">Daily Meal Plans</h2>
        <p className="mt-2 text-sm text-cocoa/70">Fresh homemade meals delivered regularly — for families, offices, students, and small groups.</p>
        <Button variant="outline" className="mt-4" onClick={() => setRequestOpen(true)}>Can&apos;t find a fit? Request a custom plan</Button>
      </section>

      {user && <MySubscriptions key={mySubsKey} onChange={() => setMySubsKey(k => k + 1)} />}

      <section>
        <h3 className="text-sm font-bold uppercase tracking-widest text-cocoa/70 mb-3">Chefs offering daily plans</h3>
        {loading ? (
          <div className="grid gap-3">{[0,1,2].map(i => <div key={i} className="h-28 rounded-xl bg-cocoa/5 animate-pulse" />)}</div>
        ) : chefs.length === 0 ? (
          <p className="text-sm text-cocoa/60">No chefs offering meal plans yet. Request one and we&apos;ll match you.</p>
        ) : (
          <div className="grid gap-3">
            {chefs.map(c => (
              <article key={c.id} className="bg-card border border-cocoa/10 rounded-xl p-4">
                <div className="flex gap-3">
                  <div className="w-14 h-14 rounded-full bg-cocoa/10 overflow-hidden flex-shrink-0">
                    {c.photo_url && <img src={c.photo_url} alt="" className="w-full h-full object-cover" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between gap-2">
                      <h4 className="font-bold text-cocoa truncate">{c.name}</h4>
                      {c.rating != null && c.rating > 0 && <span className="text-xs text-cocoa/60">★ {c.rating.toFixed(1)}</span>}
                    </div>
                    <p className="text-xs text-cocoa/60">{c.cuisines.join(", ") || "Mixed"} · {c.area ?? "—"}</p>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-cocoa/70">
                      <span>{c.meal_types.join(", ") || "—"}</span>
                      <span>{c.days_of_week.map(d => DAY_LABELS[d]).join(", ") || "—"}</span>
                      {c.starting_price != null && <span>From ৳{c.starting_price}/meal</span>}
                      {c.delivery_areas.length > 0 && <span>Areas: {c.delivery_areas.join(", ")}</span>}
                    </div>
                  </div>
                </div>
                <Button size="sm" className="mt-3 w-full bg-turmeric text-cocoa hover:bg-turmeric/90" onClick={() => setSubscribeChef(c)}>
                  Subscribe to plan
                </Button>
              </article>
            ))}
          </div>
        )}
      </section>

      {subscribeChef && (
        <SubscribeDialog
          chef={subscribeChef}
          open={!!subscribeChef}
          onOpenChange={(v) => { if (!v) setSubscribeChef(null); }}
          onSubscribed={() => { setSubscribeChef(null); setMySubsKey(k => k + 1); }}
        />
      )}
      <MealPlanRequestDialog open={requestOpen} onOpenChange={setRequestOpen} />
    </div>
  );
}

function MySubscriptions({ onChange }: { onChange: () => void }) {
  const { user } = useAuth();
  const [subs, setSubs] = useState<Array<{
    id: string; chef_id: string; status: string; meal_types: string[]; delivery_time: string;
    days_of_week: number[]; start_date: string; end_date: string; price_per_day: number;
    chefs: { name: string } | null;
  }>>([]);
  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      const { data } = await supabase
        .from("meal_plan_subscriptions")
        .select("id,chef_id,status,meal_types,delivery_time,days_of_week,start_date,end_date,price_per_day, chefs(name)")
        .eq("customer_id", user.id)
        .order("created_at", { ascending: false });
      if (active) setSubs(data ?? []);
    })();
    return () => { active = false; };
  }, [user]);

  async function setStatus(id: string, status: "paused" | "active" | "cancelled") {
    const patch: { status: string; paused_at?: string | null; resumed_at?: string | null; cancelled_at?: string | null } = { status };
    if (status === "paused") patch.paused_at = new Date().toISOString();
    if (status === "active") patch.resumed_at = new Date().toISOString();
    if (status === "cancelled") patch.cancelled_at = new Date().toISOString();
    const { error } = await supabase.from("meal_plan_subscriptions").update(patch).eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success(`Plan ${status}`);
    onChange();
  }

  if (subs.length === 0) return null;
  return (
    <section>
      <h3 className="text-sm font-bold uppercase tracking-widest text-cocoa/70 mb-3">My meal plans</h3>
      <div className="grid gap-3">
        {subs.map(s => {
          const remaining = Math.max(0, Math.ceil((new Date(s.end_date).getTime() - Date.now()) / 86400000));
          return (
            <article key={s.id} className="bg-card border border-cocoa/10 rounded-xl p-4">
              <div className="flex justify-between gap-2">
                <div>
                  <h4 className="font-bold text-cocoa">{s.chefs?.name ?? "Chef"}</h4>
                  <p className="text-xs text-cocoa/60">{s.meal_types.join(", ")} · {s.delivery_time}</p>
                </div>
                <span className={`text-[10px] font-bold uppercase px-2 py-1 rounded-full ${
                  s.status === "active" ? "bg-leaf/15 text-leaf" :
                  s.status === "paused" ? "bg-mango/20 text-cocoa" :
                  s.status === "cancelled" ? "bg-cocoa/10 text-cocoa/60" :
                  "bg-turmeric/20 text-cocoa"
                }`}>{s.status}</span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 text-[11px] text-cocoa/70">
                <span><CalendarDays className="w-3 h-3 inline mr-1" />{s.start_date} → {s.end_date}</span>
                <span><Clock className="w-3 h-3 inline mr-1" />{remaining}d left</span>
                <span>৳{s.price_per_day}/day</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {s.status === "active" && <Button size="sm" variant="outline" onClick={() => setStatus(s.id, "paused")}>Pause</Button>}
                {s.status === "paused" && <Button size="sm" variant="outline" onClick={() => setStatus(s.id, "active")}>Resume</Button>}
                {s.status !== "cancelled" && s.status !== "completed" && (
                  <Button size="sm" variant="outline" onClick={() => setStatus(s.id, "cancelled")}>Cancel</Button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function SubscribeDialog({ chef, open, onOpenChange, onSubscribed }: {
  chef: PlanChef; open: boolean; onOpenChange: (v: boolean) => void; onSubscribed: () => void;
}) {
  const { user } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    meal_types: chef.meal_types.length > 0 ? [chef.meal_types[0]] : ["Lunch"],
    people: 1,
    delivery_time: "13:00",
    days_of_week: chef.days_of_week.length > 0 ? chef.days_of_week : [1, 2, 3, 4, 5],
    start_date: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    duration: "1m" as "1w" | "2w" | "1m" | "custom",
    custom_end: "",
    address: "",
    notes: "",
  });

  const endDate = useMemo(() => {
    if (form.duration === "custom") return form.custom_end;
    const start = new Date(form.start_date);
    const days = form.duration === "1w" ? 7 : form.duration === "2w" ? 14 : 30;
    return new Date(start.getTime() + days * 86400000).toISOString().slice(0, 10);
  }, [form.duration, form.start_date, form.custom_end]);

  const pricePerDay = (chef.starting_price ?? 0) * form.people * form.meal_types.length;
  const totalDays = useMemo(() => {
    if (!endDate) return 0;
    const s = new Date(form.start_date), e = new Date(endDate);
    let n = 0;
    for (let t = s.getTime(); t <= e.getTime(); t += 86400000) {
      if (form.days_of_week.includes(new Date(t).getDay())) n++;
    }
    return n;
  }, [endDate, form.start_date, form.days_of_week]);

  function toggleDay(d: number) {
    setForm(f => ({ ...f, days_of_week: f.days_of_week.includes(d) ? f.days_of_week.filter(x => x !== d) : [...f.days_of_week, d].sort() }));
  }
  function toggleMeal(m: string) {
    setForm(f => ({ ...f, meal_types: f.meal_types.includes(m) ? f.meal_types.filter(x => x !== m) : [...f.meal_types, m] }));
  }

  async function submit() {
    if (!user) { toast.error("Please sign in"); return; }
    if (!form.address.trim()) { toast.error("Delivery address required"); return; }
    if (!endDate) { toast.error("Pick end date"); return; }
    if (form.days_of_week.length === 0) { toast.error("Pick at least one day"); return; }
    setSubmitting(true);
    const { data: sub, error } = await supabase.from("meal_plan_subscriptions").insert({
      customer_id: user.id,
      chef_id: chef.id,
      meal_types: form.meal_types,
      people: form.people,
      delivery_time: form.delivery_time,
      days_of_week: form.days_of_week,
      start_date: form.start_date,
      end_date: endDate,
      delivery_address: form.address,
      price_per_day: pricePerDay,
      notes: form.notes || null,
    }).select("id").single();
    if (error || !sub) { setSubmitting(false); toast.error(error?.message ?? "Failed"); return; }

    // Pre-generate first 30 days of delivery rows
    const rows: Array<{ subscription_id: string; scheduled_for: string; delivery_time: string }> = [];
    const start = new Date(form.start_date), end = new Date(endDate);
    const horizon = new Date(Math.min(end.getTime(), start.getTime() + 30 * 86400000));
    for (let t = start.getTime(); t <= horizon.getTime(); t += 86400000) {
      const dt = new Date(t);
      if (form.days_of_week.includes(dt.getDay())) {
        rows.push({ subscription_id: sub.id, scheduled_for: dt.toISOString().slice(0, 10), delivery_time: form.delivery_time });
      }
    }
    if (rows.length > 0) await supabase.from("meal_plan_deliveries").insert(rows);

    setSubmitting(false);
    toast.success("Meal plan submitted — pending confirmation");
    onSubscribed();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Subscribe to {chef.name}</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <div>
            <Label className="text-xs">Meals</Label>
            <div className="flex flex-wrap gap-2 mt-1">
              {["Breakfast", "Lunch", "Dinner"].map(m => (
                <button key={m} onClick={() => toggleMeal(m)} className={`text-xs px-3 py-1.5 rounded-full border ${form.meal_types.includes(m) ? "bg-turmeric border-turmeric text-cocoa" : "border-cocoa/20 text-cocoa/70"}`}>{m}</button>
              ))}
            </div>
          </div>
          <Field label={<><Users className="w-3 h-3 inline mr-1" />Number of People</>}><Input type="number" min={1} value={form.people} onChange={e => setForm({ ...form, people: Math.max(1, Number(e.target.value)) })} /></Field>
          <Field label={<><Clock className="w-3 h-3 inline mr-1" />Delivery Time</>}><Input type="time" value={form.delivery_time} onChange={e => setForm({ ...form, delivery_time: e.target.value })} /></Field>
          <div>
            <Label className="text-xs">Days of Week</Label>
            <div className="flex gap-1 mt-1">
              {DAY_LABELS.map((d, i) => (
                <button key={i} onClick={() => toggleDay(i)} className={`flex-1 text-[11px] py-2 rounded-md border ${form.days_of_week.includes(i) ? "bg-turmeric border-turmeric text-cocoa" : "border-cocoa/20 text-cocoa/70"}`}>{d}</button>
              ))}
            </div>
          </div>
          <Field label="Start Date"><Input type="date" value={form.start_date} onChange={e => setForm({ ...form, start_date: e.target.value })} /></Field>
          <div>
            <Label className="text-xs">Duration</Label>
            <div className="grid grid-cols-4 gap-2 mt-1">
              {[["1w","1 week"],["2w","2 weeks"],["1m","1 month"],["custom","Custom"]].map(([v, l]) => (
                <button key={v} onClick={() => setForm({ ...form, duration: v as "1w" | "2w" | "1m" | "custom" })} className={`text-xs py-2 rounded-md border ${form.duration === v ? "bg-turmeric border-turmeric text-cocoa" : "border-cocoa/20"}`}>{l}</button>
              ))}
            </div>
            {form.duration === "custom" && <Input type="date" className="mt-2" value={form.custom_end} onChange={e => setForm({ ...form, custom_end: e.target.value })} />}
          </div>
          <Field label={<><MapPin className="w-3 h-3 inline mr-1" />Delivery Address</>}><Textarea value={form.address} onChange={e => setForm({ ...form, address: e.target.value })} rows={2} /></Field>
          <Field label="Notes (optional)"><Textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} /></Field>
          <div className="rounded-lg bg-cocoa/5 p-3 text-sm text-cocoa">
            <div className="flex justify-between"><span>Per day</span><span className="font-bold">৳{pricePerDay}</span></div>
            <div className="flex justify-between"><span>Delivery days</span><span>{totalDays}</span></div>
            <div className="flex justify-between border-t border-cocoa/10 mt-2 pt-2 font-bold"><span>Estimated total</span><span>৳{pricePerDay * totalDays}</span></div>
          </div>
          <Button disabled={submitting} onClick={submit} className="bg-cocoa text-cream hover:bg-cocoa/90">
            {submitting && <Loader2 className="w-4 h-4 animate-spin mr-2" />} Confirm Subscription
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function MealPlanRequestDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { user } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    people: 1,
    meal_type: "Lunch",
    days_per_week: 5,
    start_date: "",
    delivery_address: "",
    cuisine: CUISINES[0],
    monthly_budget: "",
    notes: "",
    contact_phone: "",
  });

  async function submit() {
    if (!user) { toast.error("Please sign in"); return; }
    if (!form.start_date || !form.delivery_address || !form.contact_phone) { toast.error("Start date, address and phone required"); return; }
    setSubmitting(true);
    const { error } = await supabase.from("meal_plan_requests").insert({
      customer_id: user.id,
      people: form.people,
      meal_type: form.meal_type,
      days_per_week: form.days_per_week,
      start_date: form.start_date,
      delivery_address: form.delivery_address,
      cuisine: form.cuisine,
      monthly_budget: form.monthly_budget ? Number(form.monthly_budget) : null,
      notes: form.notes || null,
      contact_phone: form.contact_phone,
    });
    setSubmitting(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Request sent — we'll match you with a chef.");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Request a Custom Meal Plan</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <Field label="Number of People"><Input type="number" min={1} value={form.people} onChange={e => setForm({ ...form, people: Math.max(1, Number(e.target.value)) })} /></Field>
          <FieldSelect label="Meal Type" value={form.meal_type} options={MEAL_TYPES} onChange={v => setForm({ ...form, meal_type: v })} />
          <Field label="Days Per Week"><Input type="number" min={1} max={7} value={form.days_per_week} onChange={e => setForm({ ...form, days_per_week: Math.min(7, Math.max(1, Number(e.target.value))) })} /></Field>
          <Field label="Start Date"><Input type="date" value={form.start_date} onChange={e => setForm({ ...form, start_date: e.target.value })} /></Field>
          <Field label="Delivery Address"><Textarea value={form.delivery_address} onChange={e => setForm({ ...form, delivery_address: e.target.value })} rows={2} /></Field>
          <FieldSelect label="Preferred Cuisine" value={form.cuisine} options={CUISINES} onChange={v => setForm({ ...form, cuisine: v })} />
          <Field label="Monthly Budget (optional, ৳)"><Input type="number" value={form.monthly_budget} onChange={e => setForm({ ...form, monthly_budget: e.target.value })} /></Field>
          <Field label="Contact Phone"><Input value={form.contact_phone} onChange={e => setForm({ ...form, contact_phone: e.target.value })} /></Field>
          <Field label="Additional Notes"><Textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} /></Field>
          <Button disabled={submitting} onClick={submit} className="bg-cocoa text-cream hover:bg-cocoa/90">
            {submitting && <Loader2 className="w-4 h-4 animate-spin mr-2" />} Request Meal Plan
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* helpers */
function Field({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <Label className="text-xs">{label}</Label>
      <div className="mt-1">{children}</div>
    </div>
  );
}
function FieldSelect({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <Field label={label}>
      <select value={value} onChange={e => onChange(e.target.value)} className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm">
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
    </Field>
  );
}
function minNullable(a: number | null, b: number | null) { if (a == null) return b; if (b == null) return a; return Math.min(a, b); }
function maxNullable(a: number | null, b: number | null) { if (a == null) return b; if (b == null) return a; return Math.max(a, b); }
function uniqMerge<T>(a: T[] | undefined, b: T[] | undefined): T[] { return [...new Set([...(a ?? []), ...(b ?? [])])]; }
