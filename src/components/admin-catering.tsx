import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { deleteMyPlanOrderFn } from "@/lib/plan-orders-delete.functions";
import { notifyChefPlanOrderPaid } from "@/lib/notify.functions";
import { Trash2 } from "lucide-react";

type CateringRow = {
  id: string; customer_id: string; event_type: string; guests_bucket: string; event_date: string;
  location: string; cuisine: string | null; budget_per_person: number | null; notes: string | null;
  status: string; assigned_chef_id: string | null; admin_notes: string | null; contact_phone: string | null;
  created_at: string;
};
type PlanReqRow = {
  id: string; customer_id: string; people: number; meal_type: string; days_per_week: number;
  start_date: string; delivery_address: string; cuisine: string | null; monthly_budget: number | null;
  notes: string | null; status: string; assigned_chef_id: string | null; admin_notes: string | null;
  contact_phone: string | null; created_at: string;
};
type SubRow = {
  id: string; customer_id: string; chef_id: string; status: string; meal_types: string[];
  delivery_time: string; days_of_week: number[]; start_date: string; end_date: string;
  delivery_address: string; price_per_day: number;
  chefs: { name: string } | null;
};

const CAT_STATUSES = ["pending","reviewing","matched","completed","cancelled"];
const PLAN_STATUSES = ["pending","reviewing","matched","active","completed","cancelled"];
const SUB_STATUSES = ["pending","active","paused","completed","cancelled"];

export function AdminCatering() {
  const [tab, setTab] = useState<"payments" | "catering" | "plans" | "subs">("payments");
  const [pendingPay, setPendingPay] = useState(0);
  useEffect(() => {
    (async () => {
      const { count } = await supabase
        .from("daily_meal_orders")
        .select("id", { count: "exact", head: true })
        .eq("payment_status", "submitted");
      setPendingPay(count ?? 0);
    })();
  }, [tab]);
  return (
    <div>
      <div className="flex gap-2 mb-4 flex-wrap">
        {(["payments","catering","plans","subs"] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} className={`relative text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-full ${tab === t ? "bg-cocoa text-cream" : "bg-cocoa/5 text-cocoa/70"}`}>
            {t === "payments" ? "Plan Payments" : t === "catering" ? "Catering Requests" : t === "plans" ? "Plan Requests" : "Active Subscriptions"}
            {t === "payments" && pendingPay > 0 && (
              <span className="ml-1.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-mango text-cocoa text-[10px] font-black">{pendingPay}</span>
            )}
          </button>
        ))}
      </div>
      {tab === "payments" && <PlanPaymentsList />}
      {tab === "catering" && <CateringList />}
      {tab === "plans" && <PlanReqList />}
      {tab === "subs" && <SubsList />}
    </div>
  );
}


type PlanPayRow = {
  id: string; customer_id: string; chef_id: string; plan_title: string; price_total: number;
  start_date: string; end_date: string; payment_status: string;
  bkash_sender_number: string | null; bkash_trx_id: string | null; payment_submitted_at: string | null;
  contact_phone: string | null; delivery_address: string;
  chefs: { name: string } | null;
};

function PlanPaymentsList() {
  const [rows, setRows] = useState<PlanPayRow[]>([]);
  const [filter, setFilter] = useState<string>("submitted");
  const [reload, setReload] = useState(0);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const deletePlanOrder = useServerFn(deleteMyPlanOrderFn);

  async function adminDelete(id: string) {
    const reason = window.prompt("Reason for deleting this order (shared with chef):", "Admin removed test/invalid order");
    if (!reason || reason.trim().length < 3) return;
    setDeletingId(id);
    try {
      await deletePlanOrder({ data: { orderId: id, reason: reason.trim() } });
      toast.success("Order deleted");
      setRows(prev => prev.filter(r => r.id !== id));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to delete");
    } finally {
      setDeletingId(null);
    }
  }

  const load = useCallback(async () => {
    const { data } = await supabase
      .from("daily_meal_orders")
      .select("id,customer_id,chef_id,plan_title,price_total,start_date,end_date,payment_status,bkash_sender_number,bkash_trx_id,payment_submitted_at,contact_phone,delivery_address, chefs(name)")
      .order("payment_submitted_at", { ascending: false, nullsFirst: false });
    setRows((data ?? []) as unknown as PlanPayRow[]);
  }, []);

  useEffect(() => {
    load();
  }, [load, reload]);

  useEffect(() => {
    const ch = supabase
      .channel("admin-daily-meal-order-payments")
      .on("postgres_changes", { event: "*", schema: "public", table: "daily_meal_orders" }, () => load())
      .subscribe();

    const refresh = () => load();
    const refreshWhenVisible = () => {
      if (typeof document === "undefined" || document.visibilityState === "visible") load();
    };
    if (typeof window !== "undefined") window.addEventListener("focus", refresh);
    if (typeof document !== "undefined") document.addEventListener("visibilitychange", refreshWhenVisible);
    const pollId = typeof window !== "undefined" ? window.setInterval(refreshWhenVisible, 15000) : undefined;

    return () => {
      supabase.removeChannel(ch);
      if (typeof window !== "undefined") window.removeEventListener("focus", refresh);
      if (typeof document !== "undefined") document.removeEventListener("visibilitychange", refreshWhenVisible);
      if (pollId !== undefined) window.clearInterval(pollId);
    };
  }, [load]);

  const pendingCount = rows.filter(r => r.payment_status === "submitted").length;
  const filtered = filter === "all" ? rows : rows.filter(r => r.payment_status === filter);


  async function verify(id: string, endDate: string) {
    const { error } = await supabase.from("daily_meal_orders").update({
      payment_status: "paid",
      payment_verified_at: new Date().toISOString(),
      released_at: endDate,
    }).eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Payment verified — chef can now accept");
      // Fire-and-forget: instant push to every device the chef is signed into.
      notifyChefPlanOrderPaid({ data: { orderId: id } }).catch(() => {});
      setReload(x => x + 1);
    }
  }
  async function reject(id: string) {
    const { error } = await supabase.from("daily_meal_orders").update({ payment_status: "rejected" }).eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Marked rejected"); setReload(x => x + 1); }
  }

  return (
    <div>
      {pendingCount > 0 && (
        <div className="mb-3 rounded-xl border-2 border-mango bg-mango/10 p-3 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-cocoa">⚠️ {pendingCount} payment{pendingCount > 1 ? "s" : ""} awaiting review</p>
            <p className="text-[11px] text-cocoa/70">Verify bKash TrxID, then approve to activate the plan.</p>
          </div>
          <button onClick={() => setFilter("submitted")} className="text-[11px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-full bg-cocoa text-cream whitespace-nowrap">Review now</button>
        </div>
      )}
      <FilterBar value={filter} options={["submitted","paid","rejected","pending","all"]} onChange={setFilter} />
      {filtered.length === 0 ? <p className="text-sm text-cocoa/60">No payments here.</p> : (
        <div className="grid gap-3">
          {filtered.map(r => (
            <article key={r.id} className={`rounded-xl p-4 ${r.payment_status === "submitted" ? "border-2 border-mango bg-mango/5" : "border border-cocoa/10 bg-card"}`}>
              <div className="flex justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="font-bold text-cocoa truncate">{r.plan_title}</h4>
                  <p className="text-xs text-cocoa/60">{r.chefs?.name ?? "Chef"} · {r.start_date} → {r.end_date}</p>
                </div>
                <span className={`text-[10px] font-bold uppercase px-2 py-1 rounded-full self-start whitespace-nowrap ${
                  r.payment_status === "paid" ? "bg-leaf/15 text-leaf" :
                  r.payment_status === "rejected" ? "bg-red-100 text-red-700" :
                  r.payment_status === "submitted" ? "bg-mango text-cocoa" : "bg-cocoa/10 text-cocoa/60"
                }`}>{r.payment_status === "submitted" ? "Payment in review" : r.payment_status}</span>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-cocoa/80">
                <div><span className="font-semibold">Amount:</span> ৳{r.price_total.toLocaleString()}</div>
                <div><span className="font-semibold">Phone:</span> {r.contact_phone ?? "—"}</div>
                <div><span className="font-semibold">Paid from:</span> {r.bkash_sender_number ?? "—"}</div>
                <div><span className="font-semibold">TrxID:</span> <span className="font-mono">{r.bkash_trx_id ?? "—"}</span></div>
              </div>
              <p className="mt-1 text-[11px] text-cocoa/60">{r.delivery_address}</p>
              {r.payment_status === "submitted" && (
                <div className="mt-3 flex gap-2">
                  <Button size="sm" onClick={() => verify(r.id, r.end_date)} className="bg-leaf text-cream hover:bg-leaf/90 flex-1">Verify ৳{r.price_total.toLocaleString()}</Button>
                  <Button size="sm" variant="outline" onClick={() => reject(r.id)}>Reject</Button>
                </div>
              )}
              <div className="mt-2 flex justify-end">
                <button
                  onClick={() => adminDelete(r.id)}
                  disabled={deletingId === r.id}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-red-600 hover:text-red-700 disabled:opacity-50"
                >
                  <Trash2 className="w-3 h-3" /> {deletingId === r.id ? "Deleting…" : "Delete order"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}


function CateringList() {
  const [rows, setRows] = useState<CateringRow[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    (async () => {
      const q = supabase.from("catering_requests").select("*").order("created_at", { ascending: false });
      const { data } = await q;
      setRows(data ?? []);
    })();
  }, [reload]);
  const filtered = filter === "all" ? rows : rows.filter(r => r.status === filter);
  return (
    <div>
      <FilterBar value={filter} options={["all", ...CAT_STATUSES]} onChange={setFilter} />
      {filtered.length === 0 ? <p className="text-sm text-cocoa/60">No requests.</p> : (
        <div className="grid gap-3">
          {filtered.map(r => (
            <article key={r.id} className="rounded-xl border border-cocoa/10 bg-card p-4">
              <div className="flex justify-between gap-2">
                <div>
                  <h4 className="font-bold">{r.event_type} · {r.guests_bucket} guests</h4>
                  <p className="text-xs text-cocoa/60">{r.event_date} · {r.location}</p>
                </div>
                <StatusBadge status={r.status} />
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 text-xs text-cocoa/70">
                {r.cuisine && <div><span className="font-semibold">Cuisine:</span> {r.cuisine}</div>}
                {r.budget_per_person != null && <div><span className="font-semibold">Budget:</span> ৳{r.budget_per_person}/person</div>}
                {r.contact_phone && <div><span className="font-semibold">Phone:</span> {r.contact_phone}</div>}
              </dl>
              {r.notes && <p className="mt-2 text-xs text-cocoa/70 italic">&quot;{r.notes}&quot;</p>}
              <AdminActions
                statuses={CAT_STATUSES}
                row={r}
                table="catering_requests"
                onSaved={() => setReload(x => x + 1)}
              />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function PlanReqList() {
  const [rows, setRows] = useState<PlanReqRow[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("meal_plan_requests").select("*").order("created_at", { ascending: false });
      setRows(data ?? []);
    })();
  }, [reload]);
  const filtered = filter === "all" ? rows : rows.filter(r => r.status === filter);
  return (
    <div>
      <FilterBar value={filter} options={["all", ...PLAN_STATUSES]} onChange={setFilter} />
      {filtered.length === 0 ? <p className="text-sm text-cocoa/60">No requests.</p> : (
        <div className="grid gap-3">
          {filtered.map(r => (
            <article key={r.id} className="rounded-xl border border-cocoa/10 bg-card p-4">
              <div className="flex justify-between gap-2">
                <div>
                  <h4 className="font-bold">{r.meal_type} · {r.people} people · {r.days_per_week}d/wk</h4>
                  <p className="text-xs text-cocoa/60">From {r.start_date}</p>
                </div>
                <StatusBadge status={r.status} />
              </div>
              <p className="mt-1 text-xs text-cocoa/70">{r.delivery_address}</p>
              <dl className="mt-1 grid grid-cols-2 gap-x-2 text-xs text-cocoa/70">
                {r.cuisine && <div><span className="font-semibold">Cuisine:</span> {r.cuisine}</div>}
                {r.monthly_budget != null && <div><span className="font-semibold">Budget:</span> ৳{r.monthly_budget}/mo</div>}
                {r.contact_phone && <div><span className="font-semibold">Phone:</span> {r.contact_phone}</div>}
              </dl>
              {r.notes && <p className="mt-2 text-xs italic">&quot;{r.notes}&quot;</p>}
              <AdminActions statuses={PLAN_STATUSES} row={r} table="meal_plan_requests" onSaved={() => setReload(x => x + 1)} />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function SubsList() {
  const [rows, setRows] = useState<SubRow[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("meal_plan_subscriptions")
        .select("id,customer_id,chef_id,status,meal_types,delivery_time,days_of_week,start_date,end_date,delivery_address,price_per_day, chefs(name)")
        .order("created_at", { ascending: false });
      setRows((data ?? []) as unknown as SubRow[]);
    })();
  }, [reload]);
  const filtered = filter === "all" ? rows : rows.filter(r => r.status === filter);
  async function setStatus(id: string, status: string) {
    const { error } = await supabase.from("meal_plan_subscriptions").update({ status: status as "active" | "paused" | "cancelled" | "completed" | "pending" }).eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Updated"); setReload(x => x + 1); }
  }
  return (
    <div>
      <FilterBar value={filter} options={["all", ...SUB_STATUSES]} onChange={setFilter} />
      {filtered.length === 0 ? <p className="text-sm text-cocoa/60">No subscriptions.</p> : (
        <div className="grid gap-3">
          {filtered.map(r => (
            <article key={r.id} className="rounded-xl border border-cocoa/10 bg-card p-4">
              <div className="flex justify-between gap-2">
                <div>
                  <h4 className="font-bold">{r.chefs?.name ?? "Chef"} · {r.meal_types.join(", ")}</h4>
                  <p className="text-xs text-cocoa/60">{r.start_date} → {r.end_date} · {r.delivery_time}</p>
                </div>
                <StatusBadge status={r.status} />
              </div>
              <p className="mt-1 text-xs text-cocoa/70">{r.delivery_address}</p>
              <p className="text-xs text-cocoa/70">৳{r.price_per_day}/day</p>
              <div className="mt-3 flex flex-wrap gap-1">
                {SUB_STATUSES.map(s => (
                  <button key={s} onClick={() => setStatus(r.id, s)} className={`text-[10px] uppercase font-bold px-2 py-1 rounded-full border ${r.status === s ? "bg-cocoa text-cream border-cocoa" : "border-cocoa/20 text-cocoa/70"}`}>{s}</button>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function FilterBar({ value, options, onChange }: { value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <div className="flex gap-1 mb-3 flex-wrap">
      {options.map(o => (
        <button key={o} onClick={() => onChange(o)} className={`text-[10px] uppercase tracking-widest font-bold px-2.5 py-1 rounded-full ${value === o ? "bg-cocoa text-cream" : "bg-cocoa/5 text-cocoa/60"}`}>{o}</button>
      ))}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const color =
    status === "active" || status === "matched" || status === "completed" ? "bg-leaf/15 text-leaf" :
    status === "paused" || status === "reviewing" ? "bg-mango/20 text-cocoa" :
    status === "cancelled" ? "bg-cocoa/10 text-cocoa/60" : "bg-turmeric/20 text-cocoa";
  return <span className={`text-[10px] uppercase font-bold px-2 py-1 rounded-full ${color}`}>{status}</span>;
}

function AdminActions<T extends { id: string; status: string; admin_notes: string | null }>({
  row, statuses, table, onSaved,
}: { row: T; statuses: string[]; table: "catering_requests" | "meal_plan_requests"; onSaved: () => void }) {
  const [notes, setNotes] = useState(row.admin_notes ?? "");
  async function update(patch: Record<string, unknown>) {
    const { error } = await (supabase.from(table) as unknown as { update: (p: unknown) => { eq: (k: string, v: string) => Promise<{ error: { message: string } | null }> } }).update(patch).eq("id", row.id);
    if (error) toast.error(error.message); else { toast.success("Saved"); onSaved(); }
  }
  return (
    <div className="mt-3 space-y-2">
      <div className="flex flex-wrap gap-1">
        {statuses.map(s => (
          <button key={s} onClick={() => update({ status: s })} className={`text-[10px] uppercase font-bold px-2 py-1 rounded-full border ${row.status === s ? "bg-cocoa text-cream border-cocoa" : "border-cocoa/20 text-cocoa/70"}`}>{s}</button>
        ))}
      </div>
      <Textarea rows={2} placeholder="Admin notes…" value={notes} onChange={e => setNotes(e.target.value)} />
      <Button size="sm" variant="outline" onClick={() => update({ admin_notes: notes })}>Save notes</Button>
    </div>
  );
}
