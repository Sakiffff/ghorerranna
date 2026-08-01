import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChefHat,
  ArrowLeft,
  LogOut,
  Loader2,
  MapPin,
  Phone,
  Star,
  Utensils,
  ClipboardList,
  Wallet,
  TrendingUp,
  Pencil,
  Camera,
  BadgeCheck,
  ChevronRight,
  Bell,
  Trash2,
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { deleteMyPlanOrderFn } from "@/lib/plan-orders-delete.functions";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { useChefOrders, useIsAdmin, advanceGroupStatus, broadcastJobToRiders, uploadImage, ORDER_FLOW, normalizeOrderStatus, type DBOrder, type DBOrderGroup, type OrderStatus } from "@/lib/data";
import { chefCancelOrderGroupFn } from "@/lib/cancel.functions";
import { notifyCustomerStatusChange } from "@/lib/notify.functions";
import type { ChefRow } from "@/lib/types";
import { supabase } from "@/integrations/supabase/client";
import { ChefTabBar, type ChefTab } from "@/components/chef-tab-bar";
import { ChefWallet } from "@/components/chef-wallet";
import { MyDishesManager, getStatusMeta, StatusTimeline } from "@/components/order-tracking";
import { ChefCateringPlans } from "@/components/chef-catering-plans";
import logo from "@/assets/logo.png";
import { KitchenLocationPicker } from "@/components/kitchen-location-picker";
import { FoundingShareBanner, FoundingUnlockModal } from "@/components/founding-unlock";
import { ChefReferralCard } from "@/components/chef-referral-card";

import { DishChatsBubble } from "@/components/dish-chats-bubble";


export const Route = createFileRoute("/chef")({
  validateSearch: (search: Record<string, unknown>): { chef?: string } => ({
    chef: typeof search.chef === "string" ? search.chef : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Chef Dashboard — Ghorer Ranna" },
      { name: "description", content: "Manage your home kitchen, menu, orders and earnings." },
    ],
  }),
  component: ChefPage,
});

function ChefPage() {
  const { user, loading: authLoading, signOut } = useAuth();
  const { myChefs, orders, reload } = useChefOrders();
  const navigate = useNavigate();
  const { chef: previewChefId } = Route.useSearch();
  const { isAdmin } = useIsAdmin();
  const [previewChef, setPreviewChef] = useState<ChefRow | null>(null);

  // Admins can preview any kitchen's dashboard (used by Admin -> Discover Chefs).
  useEffect(() => {
    if (!previewChefId || !isAdmin) {
      setPreviewChef(null);
      return;
    }
    let active = true;
    supabase
      .from("chefs")
      .select("*")
      .eq("id", previewChefId)
      .maybeSingle()
      .then(({ data }) => {
        if (active) setPreviewChef((data ?? null) as ChefRow | null);
      });
    return () => {
      active = false;
    };
  }, [previewChefId, isAdmin]);

  useEffect(() => {
    if (!authLoading && !user) navigate({ to: "/auth" });
  }, [authLoading, user, navigate]);

  if (authLoading) {
    return (
      <div className="min-h-screen grid place-items-center bg-cream">
        <Loader2 className="h-9 w-9 animate-spin text-leaf" strokeWidth={2.25} />
      </div>
    );
  }
  if (!user) return null;

  const dashboardChefs = previewChef ? [previewChef] : myChefs;

  if (dashboardChefs.length === 0) {
    return (
      <div className="min-h-screen bg-cream grid place-items-center px-6 text-center">
        <div className="max-w-sm">
          <div className="w-16 h-16 rounded-2xl bg-leaf/15 text-leaf grid place-items-center mx-auto">
            <ChefHat className="w-8 h-8" />
          </div>
          <h1 className="font-display font-black text-2xl text-cocoa mt-4">No kitchen found</h1>
          <p className="text-sm text-muted-foreground mt-1">
            You're signed in but haven't set up a kitchen yet. Become a Home Chef from the Account screen to get started.
          </p>
          <Link to="/" className="inline-flex items-center gap-1.5 mt-5 rounded-full bg-cocoa text-cream px-4 py-2 text-sm font-bold">
            <ArrowLeft className="w-4 h-4" /> Back to home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <ChefDashboard
      chefs={dashboardChefs}
      orders={orders}
      onChange={reload}
      onSignOut={signOut}
    />
  );
}

function ChefDashboard({
  chefs,
  orders,
  onChange,
  onSignOut,
}: {
  chefs: ChefRow[];
  orders: DBOrder[];
  onChange: () => void;
  onSignOut: () => void;
}) {
  const [tab, setTab] = useState<ChefTab>("home");
  const [loadingTab, setLoadingTab] = useState(false);
  const visited = useRef<Set<ChefTab>>(new Set(["home"]));
  const [selectedChefId, setSelectedChefId] = useState<string>(chefs[0].id);
  useEffect(() => {
    if (!chefs.find((c) => c.id === selectedChefId)) setSelectedChefId(chefs[0].id);
  }, [chefs, selectedChefId]);

  const chef = chefs.find((c) => c.id === selectedChefId) ?? chefs[0];

  const myJobs = useMemo(() => {
    const rows: { order: DBOrder; group: DBOrderGroup }[] = [];
    for (const o of orders) {
      for (const g of o.order_groups) {
        if (g.chef_id === chef.id) rows.push({ order: o, group: g });
      }
    }
    return rows;
  }, [orders, chef.id]);

  const active = myJobs.filter((r) => {
    const status = normalizeOrderStatus(r.group.status);
    return status !== "Delivered" && status !== "Cancelled";
  });
  const done = myJobs.filter((r) => {
    const status = normalizeOrderStatus(r.group.status);
    return status === "Delivered" || status === "Cancelled";
  });
  const [pendingPlanCount, setPendingPlanCount] = useState(0);
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const { count } = await supabase
        .from("daily_meal_orders")
        .select("id", { count: "exact", head: true })
        .eq("chef_id", chef.id)
        .eq("status", "pending")
        .eq("payment_status", "paid");
      if (!cancelled) setPendingPlanCount(count ?? 0);
    };
    load();
    const ch = supabase
      .channel(`chef-pending-plan-${chef.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "daily_meal_orders", filter: `chef_id=eq.${chef.id}` }, () => load())
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "daily_meal_orders", filter: `chef_id=eq.${chef.id}` }, () => load())
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "daily_meal_orders" }, () => load())
      .subscribe();
    return () => {
      cancelled = true;
      supabase.removeChannel(ch);
    };
  }, [chef.id]);
  const ordersBadge = active.length + pendingPlanCount;

  const switchTab = (next: ChefTab) => {
    if (next === tab) return;
    if (!visited.current.has(next)) {
      setLoadingTab(true);
      setTimeout(() => {
        visited.current.add(next);
        setLoadingTab(false);
      }, 280);
    }
    setTab(next);
  };

  return (
    <div className="min-h-screen bg-cream">
      {tab === "home" && <HomeTab chef={chef} chefs={chefs} onSelectChef={setSelectedChefId} active={active} done={done} onGoOrders={() => switchTab("orders")} />}
      {tab === "orders" && <OrdersTab active={active} done={done} chef={chef} reload={onChange} />}
      {tab === "menu" && <MenuTab chefId={chef.id} />}
      {tab === "earnings" && <EarningsTab chef={chef} done={done} />}
      {tab === "profile" && <ProfileTab chef={chef} onChange={onChange} onSignOut={onSignOut} />}

      {loadingTab && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-background/70 backdrop-blur-sm animate-fade-in">
          <Loader2 className="h-9 w-9 animate-spin text-leaf" strokeWidth={2.25} />
        </div>
      )}

      <ChefTabBar active={tab} onChange={switchTab} ordersBadge={ordersBadge} />
      <DishChatsBubble meId={chef.user_id} mode="chef" chefIds={chefs.map((c) => c.id)} />
    </div>
  );
}

/* ----------------------------- Home Tab ------------------------------ */

function HomeTab({
  chef,
  chefs,
  onSelectChef,
  active,
  done,
  onGoOrders,
}: {
  chef: ChefRow;
  chefs: ChefRow[];
  onSelectChef: (id: string) => void;
  active: { order: DBOrder; group: DBOrderGroup }[];
  done: { order: DBOrder; group: DBOrderGroup }[];
  onGoOrders: () => void;
}) {
  const earned = done.reduce((s, r) => s + r.group.subtotal, 0);
  const todayEarnings = useMemo(() => {
    const today = new Date().toDateString();
    return done.filter((r) => new Date(r.group.updated_at).toDateString() === today).reduce((s, r) => s + r.group.subtotal, 0);
  }, [done]);

  const navigate = useNavigate();
  return (
    <main className="pb-4">
      <section className="relative overflow-hidden bg-gradient-to-br from-leaf via-leaf/85 to-cocoa text-cream">
        <div className="absolute -top-10 -left-10 w-48 h-48 rounded-full bg-mango/30 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-12 -right-10 w-56 h-56 rounded-full bg-turmeric/25 blur-3xl pointer-events-none" />
        <div className="relative px-5 pt-5 pb-24">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => navigate({ to: "/" })}
              className="w-9 h-9 grid place-items-center rounded-full bg-cream/15 hover:bg-cream/25 active:bg-cream/30 transition-colors touch-manipulation"
              aria-label="Back to home"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <img src={logo} alt="Ghorer Ranna" className="h-7 w-7 rounded-md object-contain" />
            <button className="w-9 h-9 grid place-items-center rounded-full bg-cream/15 hover:bg-cream/25 transition-colors" aria-label="Notifications">
              <Bell className="w-5 h-5" />
            </button>
          </div>

          <div className="mt-5 grid grid-cols-[1fr_auto] items-end gap-3">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest bg-cream/15 rounded-full px-2.5 py-1">
                <ChefHat className="w-3 h-3" /> Home Chef
                {chef.verified && <BadgeCheck className="w-3 h-3 text-mango" />}
              </span>
              <h1 className="mt-2 font-display font-black text-2xl leading-tight truncate">{chef.name}</h1>
              <div className="mt-3 text-[11px] uppercase tracking-widest font-bold text-cream/80">Total earnings</div>
              <div className="font-display font-black text-4xl mt-0.5">৳ {earned.toLocaleString()}</div>
              <div className="text-[11px] mt-1 text-cream/80">Today: ৳{todayEarnings.toLocaleString()}</div>
            </div>
            <div className="w-28 h-28 rounded-3xl bg-cream/15 backdrop-blur grid place-items-center shrink-0">
              {chef.photo_url ? (
                <img src={chef.photo_url} alt="" className="w-full h-full object-cover rounded-3xl" />
              ) : (
                <ChefHat className="w-12 h-12 text-cream" strokeWidth={1.75} />
              )}
            </div>
          </div>
        </div>
      </section>

      {chefs.length > 1 && (
        <div className="px-4 -mt-16 relative z-10">
          <div className="bg-card rounded-2xl shadow-lg border border-border p-3">
            <Label className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Viewing kitchen</Label>
            <select
              value={chef.id}
              onChange={(e) => onSelectChef(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-semibold text-cocoa"
            >
              {chefs.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
        </div>
      )}

      <div className={`px-4 ${chefs.length > 1 ? "mt-4" : "-mt-16 relative z-10"}`}>
        <button
          onClick={onGoOrders}
          className="w-full bg-card rounded-2xl border border-border shadow-sm p-3.5 flex items-center gap-3 hover:bg-cream/40 transition-colors text-left"
        >
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-leaf to-cocoa grid place-items-center shrink-0">
            <ClipboardList className="w-6 h-6 text-cream" strokeWidth={2.5} />
          </div>
          <div className="flex-1 min-w-0">
            {active.length > 0 ? (
              <span className="inline-block text-[10px] font-bold bg-leaf/15 text-leaf rounded-full px-2 py-0.5">
                Action needed
              </span>
            ) : null}
            <div className="font-display font-bold text-cocoa text-sm mt-0.5">
              {active.length > 0
                ? `${active.length} active order${active.length > 1 ? "s" : ""} to handle`
                : "No active orders right now"}
            </div>
            <div className="text-xs text-leaf font-semibold mt-0.5 flex items-center gap-1">
              View orders <ChevronRight className="w-3 h-3" />
            </div>
          </div>
        </button>
      </div>

      <div className="px-4 mt-4">
        <FoundingShareBannerWithModal />
      </div>

      <div className="px-4 mt-4 grid grid-cols-3 gap-2">

        <Stat label="Active" value={active.length.toString()} icon={<ClipboardList className="w-4 h-4" />} />
        <Stat label="Delivered" value={done.length.toString()} icon={<BadgeCheck className="w-4 h-4" />} />
        <Stat label="Rating" value={Number(chef.rating ?? 0).toFixed(1)} icon={<Star className="w-4 h-4" />} />
      </div>

      <section className="px-4 mt-5">
        <h2 className="font-display font-bold text-cocoa text-base mb-2">Recent orders</h2>
        <div className="bg-card rounded-2xl border border-border divide-y divide-border">
          {[...active, ...done].slice(0, 5).length === 0 ? (
            <div className="p-5 text-center text-sm text-muted-foreground">No orders yet — your kitchen is live and waiting.</div>
          ) : (
            [...active, ...done].slice(0, 5).map(({ order, group }) => {
              const status = normalizeOrderStatus(group.status);
              const statusMeta = getStatusMeta(status);
              return (
              <div key={group.id} className="p-3.5 flex items-center gap-3">
                <div className={`w-10 h-10 rounded-full grid place-items-center shrink-0 ${status === "Delivered" ? "bg-leaf/15 text-leaf" : "bg-mango/30 text-cocoa"}`}>
                  <Utensils className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-display font-bold text-cocoa text-sm truncate">{order.customer_name}</div>
                  <div className="text-[11px] text-muted-foreground truncate">
                    ORD-{order.id.slice(0, 6).toUpperCase()} · {group.order_items.length} item{group.order_items.length > 1 ? "s" : ""}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-display font-black text-cocoa">৳{group.subtotal}</div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${statusMeta.tone}`}>{status}</span>
                </div>
              </div>
              );
            })
          )}
        </div>
      </section>
    </main>
  );
}

function Stat({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-card border border-border p-3 text-center">
      <div className="grid place-items-center text-leaf">{icon}</div>
      <div className="font-display font-black text-cocoa mt-1 truncate">{value}</div>
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">{label}</div>
    </div>
  );
}

/* ----------------------------- Orders Tab ------------------------------ */

function OrdersTab({
  active,
  done,
  chef,
  reload,
}: {
  active: { order: DBOrder; group: DBOrderGroup }[];
  done: { order: DBOrder; group: DBOrderGroup }[];
  chef: ChefRow;
  reload: () => void;
}) {
  const [view, setView] = useState<"active" | "done">("active");
  const list = view === "active" ? active : done;

  const handleAdvance = async (groupId: string, current: OrderStatus) => {
    try {
      const next = await advanceGroupStatus(groupId, current);
      if (next) toast.success(`Marked as ${next}`);
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <main className="px-4 pt-6 pb-4">
      <h1 className="font-display font-black text-2xl text-cocoa">Orders</h1>

      <ChefDailyMealOrders chefId={chef.id} />

      <div className="mt-5 flex items-center justify-between">
        <h2 className="text-xs uppercase tracking-widest font-bold text-cocoa/70">Instant delivery orders</h2>
      </div>
      <div className="mt-2 grid grid-cols-2 bg-card rounded-full p-1 border border-border">
        <button
          onClick={() => setView("active")}
          className={`text-xs font-bold py-2 rounded-full transition ${view === "active" ? "bg-leaf text-cream shadow-sm" : "text-muted-foreground"}`}
        >
          Active ({active.length})
        </button>
        <button
          onClick={() => setView("done")}
          className={`text-xs font-bold py-2 rounded-full transition ${view === "done" ? "bg-leaf text-cream shadow-sm" : "text-muted-foreground"}`}
        >
          Delivered ({done.length})
        </button>
      </div>

      <div className="mt-4 space-y-3">
        {list.length === 0 ? (
          <div className="text-sm text-muted-foreground rounded-xl border border-dashed border-border p-8 text-center">
            {view === "active" ? "No active instant orders right now." : "No delivered orders yet."}
          </div>
        ) : (
          list.map(({ order, group }) => {
            const status = normalizeOrderStatus(group.status);
            const idx = ORDER_FLOW.indexOf(status);
            const nextStatus = ORDER_FLOW[idx + 1];
            return (
              <ChefOrderCard
                key={group.id}
                order={order}
                group={group}
                chef={chef}
                nextStatus={nextStatus}
                onAdvance={() => handleAdvance(group.id, status)}
                reload={reload}
              />
            );
          })
        )}
      </div>
    </main>
  );
}

/* -------------- Chef Daily Meal (30 Day Plan) Orders --------------- */

type DailyMealOrderRow = {
  id: string;
  plan_title: string;
  plan_description: string;
  price_total: number;
  start_date: string;
  end_date: string;
  duration_days: number;
  delivery_address: string;
  contact_phone: string;
  preferred_time: string | null;
  preferred_days: string[] | null;
  notes: string | null;
  auto_renew: boolean;
  status: string;
  created_at: string;
  customer_id: string;
  contact_bkash: string | null;
  renew_notified_at: string | null;
  payment_status: string | null;
};

function ChefDailyMealOrders({ chefId }: { chefId: string }) {
  const [rows, setRows] = useState<DailyMealOrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const deletePlanOrder = useServerFn(deleteMyPlanOrderFn);

  async function deleteOrder(id: string) {
    const reason = typeof window !== "undefined" ? window.prompt("Reason for cancelling this order (shared with the customer)?") : null;
    if (!reason || reason.trim().length < 3) { toast.error("Please provide a reason (min 3 chars)"); return; }
    setBusy(id);
    try {
      await deletePlanOrder({ data: { orderId: id, reason: reason.trim() } });
      toast.success("Order deleted");
      setRows(prev => prev.filter(r => r.id !== id));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to delete");
    } finally {
      setBusy(null);
    }
  }



  const load = useCallback(async () => {
    const { data } = await supabase
      .from("daily_meal_orders")
      .select("id,customer_id,plan_title,plan_description,price_total,start_date,end_date,duration_days,delivery_address,contact_phone,contact_bkash,preferred_time,preferred_days,notes,auto_renew,status,renew_notified_at,payment_status,created_at")
      .eq("chef_id", chefId)
      .order("created_at", { ascending: false });
    setRows((data ?? []) as DailyMealOrderRow[]);
    setLoading(false);
  }, [chefId]);

  useEffect(() => {
    load();

    // Keep catering orders synced across customer, chef, and admin devices.
    // DELETE events can be missing the chef_id payload, so listen to deletes
    // without a chef filter and then reload this chef's rows from the DB.
    const ch = supabase
      .channel(`chef-daily-meal-orders-${chefId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "daily_meal_orders", filter: `chef_id=eq.${chefId}` }, () => load())
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "daily_meal_orders", filter: `chef_id=eq.${chefId}` }, () => load())
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "daily_meal_orders" }, () => load())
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
  }, [chefId, load]);

  async function setStatus(id: string, status: "active" | "cancelled") {
    setBusy(id);
    const { error } = await supabase.from("daily_meal_orders").update({ status }).eq("id", id);
    setBusy(null);
    if (error) { toast.error(error.message); return; }
    toast.success(status === "active" ? "Approved — customer can see it live" : "Declined");
    load();
  }

  async function notifyToPay(r: DailyMealOrderRow) {
    setBusy(r.id);
    const stamp = new Date().toISOString();
    const { error } = await supabase.from("daily_meal_orders").update({ renew_notified_at: stamp, status: "completed" }).eq("id", r.id);
    if (!error) {
      await supabase.from("notifications").insert({
        user_id: r.customer_id,
        title: "Your 30 day plan is complete",
        body: `Pay ৳${r.price_total.toLocaleString()} to renew "${r.plan_title}" for another 30 days.`,
        link: "/catering",
      });
    }
    setBusy(null);
    if (error) { toast.error(error.message); return; }
    toast.success("Customer notified to pay & renew");
    load();
  }

  if (loading) return null;
  if (rows.length === 0) return null;

  const pending = rows.filter(r => r.status === "pending");
  const ongoing = rows.filter(r => r.status === "active");
  const past = rows.filter(r => r.status === "completed" || r.status === "cancelled");

  const today = new Date(); today.setHours(0,0,0,0);

  return (
    <section className="mt-5 space-y-2">
      <h2 className="text-xs uppercase tracking-widest font-bold text-cocoa/70">30 Day Plan orders</h2>
      <div className="grid gap-2">
        {[...pending, ...ongoing, ...past].map(r => {
          const end = new Date(r.end_date); end.setHours(0,0,0,0);
          const finished = end.getTime() <= today.getTime();
          const daysLeft = Math.max(0, Math.ceil((end.getTime() - today.getTime()) / 86400000));
          return (
          <article key={r.id} className="rounded-2xl border border-border bg-card p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-full bg-turmeric/25 text-cocoa">30 Day Plan</span>
                  <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full ${
                    r.status === "pending" ? "bg-turmeric/30 text-cocoa" :
                    r.status === "active" ? "bg-leaf/15 text-leaf" :
                    "bg-cocoa/10 text-cocoa/60"
                  }`}>{r.status}</span>
                  {r.auto_renew && <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full bg-cocoa/10 text-cocoa/70">Auto-renew</span>}
                </div>
                <h4 className="font-bold text-cocoa mt-1 truncate">{r.plan_title}</h4>
              </div>
              <div className="text-right shrink-0">
                <div className="font-display font-black text-cocoa">৳{r.price_total.toLocaleString()}</div>
                <div className="text-[10px] text-muted-foreground">{r.duration_days} days</div>
              </div>
            </div>
            <p className="mt-2 text-xs text-cocoa/70 whitespace-pre-wrap line-clamp-3">{r.plan_description}</p>
            {(() => {
              const keep = Math.round(r.price_total * 0.82);
              return (
                <div className="mt-2 rounded-lg bg-cream/80 border border-border/60 p-2 flex items-center justify-between">
                  <div>
                    <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">After 18% commission</div>
                    <div className="text-[11px] text-cocoa">You get to keep this much (released after 30 days)</div>
                  </div>
                  <div className="font-display font-black text-cocoa text-lg">৳{keep.toLocaleString()}</div>
                </div>
              );
            })()}

            <div className="mt-2 grid gap-1 text-[11px] text-cocoa/80">
              <div className="flex gap-1.5"><MapPin className="w-3 h-3 mt-0.5 text-leaf shrink-0" /><span>{r.delivery_address}</span></div>
              <a href={`tel:${r.contact_phone}`} className="flex items-center gap-1.5 text-leaf font-semibold"><Phone className="w-3 h-3" /> {r.contact_phone}</a>
              {r.contact_bkash && <div>💳 bKash: <span className="font-semibold">{r.contact_bkash}</span></div>}
              {r.preferred_time && <div>⏰ Preferred time: <span className="font-semibold">{r.preferred_time}</span></div>}
              {r.preferred_days && r.preferred_days.length > 0 && <div>📅 Days: <span className="font-semibold">{r.preferred_days.join(", ")}</span></div>}
              <div className="text-cocoa/60">{r.start_date} → {r.end_date}</div>
              {r.notes && <div className="text-cocoa/60">Note: {r.notes}</div>}
            </div>
            {r.status === "pending" && r.payment_status !== "paid" && (
              <div className="mt-3 rounded-lg bg-turmeric/15 border border-turmeric/30 px-3 py-2 text-[11px] text-cocoa/80">
                ⏳ Waiting for admin to verify customer's payment. You'll be able to accept this order once payment is confirmed.
              </div>
            )}
            {r.status === "pending" && r.payment_status === "paid" && (
              <div className="mt-3 flex gap-2">
                <Button size="sm" disabled={busy === r.id} onClick={() => setStatus(r.id, "active")} className="flex-1 bg-leaf text-cream hover:bg-leaf/90 font-bold">
                  Accept order
                </Button>
                <Button size="sm" variant="outline" disabled={busy === r.id} onClick={() => setStatus(r.id, "cancelled")} className="font-bold">
                  Decline
                </Button>
              </div>
            )}
            {r.status === "active" && !finished && (
              <div className="mt-3 rounded-lg bg-leaf/10 border border-leaf/20 px-3 py-2 text-[11px] text-cocoa/80">
                ✅ Plan running — auto-completes on <span className="font-bold">{r.end_date}</span> ({daysLeft}d left). No action needed.
              </div>
            )}
            {r.status === "active" && finished && (
              <div className="mt-3 space-y-2">
                <div className="rounded-lg bg-turmeric/15 border border-turmeric/30 px-3 py-2 text-[11px] text-cocoa/80">
                  30 days completed. Notify customer to pay & renew.
                </div>
                <Button size="sm" disabled={busy === r.id} onClick={() => notifyToPay(r)} className="w-full bg-cocoa text-cream hover:bg-cocoa/90 font-bold">
                  Notify customer to pay & renew
                </Button>
              </div>
            )}
            {r.status === "completed" && r.renew_notified_at && (
              <div className="mt-3 rounded-lg bg-cocoa/5 px-3 py-2 text-[11px] text-cocoa/60">
                Customer notified to renew on {new Date(r.renew_notified_at).toLocaleDateString()}.
              </div>
            )}
            <div className="mt-3 pt-2 border-t border-border/50 flex justify-end">
              <Button size="sm" variant="ghost" disabled={busy === r.id} onClick={() => deleteOrder(r.id)} className="text-destructive hover:text-destructive hover:bg-destructive/10 h-7 px-2 text-[11px] font-bold">
                <Trash2 className="w-3 h-3 mr-1" /> Delete order
              </Button>
            </div>
          </article>

        );})}
      </div>
    </section>
  );
}


function ChefOrderCard({
  order,
  group,
  chef,
  nextStatus,
  onAdvance,
  reload,
}: {
  order: DBOrder;
  group: DBOrderGroup;
  chef: ChefRow;
  nextStatus: OrderStatus | undefined;
  onAdvance: () => void;
  reload: () => void;
}) {
  const [open, setOpen] = useState(true);
  const coords = useMemo(() => {
    const m = order.location?.match(/\[(-?\d+\.\d+),(-?\d+\.\d+)\]/);
    return m ? { lat: m[1], lng: m[2] } : null;
  }, [order.location]);
  // Open Google Maps directions with the customer's address as destination.
  // Omitting `origin` makes Google Maps default to the user's current GPS location.
  const mapsHref = coords
    ? `https://www.google.com/maps/dir/?api=1&destination=${coords.lat},${coords.lng}&travelmode=driving&dir_action=navigate`
    : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(order.address_area || order.location)}&travelmode=driving&dir_action=navigate`;
  const fullAddress = [
    order.address_house,
    order.address_road ? `Road ${order.address_road}` : null,
    order.address_area,
  ].filter(Boolean).join(", ");
  const placedAt = new Date(order.created_at);
  const status = normalizeOrderStatus(group.status);
  const statusMeta = getStatusMeta(status);

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
            ORD-{order.id.slice(0, 6).toUpperCase()} · {placedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </div>
          <div className="font-display font-bold text-cocoa truncate">{order.customer_name}</div>
          {order.phone && (
            <a href={`tel:${order.phone}`} className="text-xs text-leaf font-semibold flex items-center gap-1 mt-0.5">
              <Phone className="w-3 h-3" /> {order.phone}
            </a>
          )}
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          <span className="text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-full bg-leaf/15 text-leaf">Instant</span>
          {order.delivery_method === "bkash" && (order.payment_status ?? "pending") === "pending" && (
            <span className="text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-full bg-yellow-100 text-yellow-800 border border-yellow-300">
              Payment in review
            </span>
          )}
          <span className={`text-[10px] font-bold px-2 py-1 rounded-full ${statusMeta.tone}`}>
            {status}
          </span>
        </div>

      </div>



      <ul className="text-xs text-cocoa mt-3 space-y-0.5">
        {group.order_items.map((i) => (
          <li key={i.id} className="flex justify-between">
            <span className="font-semibold">{i.qty}× {i.dish_name}</span>
            <span className="text-muted-foreground">৳{i.qty * i.price}</span>
          </li>
        ))}
      </ul>
      <div className="mt-2 pt-2 border-t border-border flex items-center justify-between text-xs">
        <span className="text-muted-foreground">Subtotal</span>
        <span className="font-display font-black text-cocoa">৳{group.subtotal}</span>
      </div>

      <button onClick={() => setOpen((o) => !o)} className="mt-2 text-[11px] font-bold text-leaf hover:underline">
        {open ? "Hide customer details" : "Show customer details"}
      </button>

      {open && (
        <div className="mt-2 rounded-xl bg-cream/60 border border-border p-3 space-y-2 text-xs">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Delivery address</div>
            <div className="text-cocoa font-semibold flex items-start gap-1.5 mt-0.5">
              <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0 text-leaf" />
              <span>{fullAddress || order.location}</span>
            </div>
            {order.address_landmark && (
              <div className="text-muted-foreground mt-0.5 pl-5">Landmark: {order.address_landmark}</div>
            )}
            <a href={mapsHref} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 mt-1 text-[11px] font-bold text-leaf hover:underline pl-5">
              Open in Maps →
            </a>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-border/60">
            <div>
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Payment</div>
              <div className="text-cocoa font-semibold mt-0.5">
                {order.delivery_method === "bkash" ? "bKash" : "Cash on Delivery"}
              </div>
              {order.delivery_method === "bkash" && order.trx_id && order.trx_id !== "COD" && (
                <div className="text-[10px] text-muted-foreground font-mono mt-0.5">TRX: {order.trx_id}</div>
              )}
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Food total</div>
              <div className="font-display font-black text-cocoa mt-0.5">
                ৳{group.subtotal}
              </div>
            </div>
          </div>
          {(() => {
            const isFounding = !!chef.founding_unlocked;
            const pct = isFounding ? 0 : (chef.commission_pct ?? 15);
            const keep = Math.round(group.subtotal * (1 - pct / 100));
            return (
              <div className={`mt-2 pt-2 border-t border-border/60 rounded-lg ${isFounding ? "bg-leaf/10" : "bg-cream/80"} p-2`}>
                {isFounding ? (
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[10px] uppercase tracking-widest text-leaf font-black">★ Founding chef · 0% commission</div>
                      <div className="text-[11px] text-cocoa">You keep the full amount</div>
                    </div>
                    <div className="font-display font-black text-leaf text-lg">৳{keep}</div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">After {pct}% commission</div>
                      <div className="text-[11px] text-cocoa">You get to keep this much</div>
                    </div>
                    <div className="font-display font-black text-cocoa text-lg">৳{keep}</div>
                  </div>
                )}
              </div>
            );
          })()}
          </div>
      )}

      {status !== "Cancelled" && <StatusTimeline status={status} />}

      {/* Rider section (only relevant once cooking has started) */}
      {(status === "Cooking" || status === "On the way" || status === "Delivered") && (
        <RiderSection group={group} chef={chef} reload={reload} />
      )}

      {/* Cancellation notice (shown to the chef so they remember what was sent to customer) */}
      {status === "Cancelled" && (
        <div className="mt-3 rounded-xl bg-destructive/10 border border-destructive/30 p-3 text-xs">
          <div className="font-display font-bold text-destructive">You cancelled this order</div>
          {group.cancellation_reason && (
            <div className="text-cocoa mt-1">Reason sent to customer: <span className="italic">"{group.cancellation_reason}"</span></div>
          )}
        </div>
      )}

      {/* Chef-controlled advance button — only Placed → Cooking is chef-driven.
          After Cooking, the rider takes over (Find riders → claim → mark picked up).
          For bKash orders, we hold the chef back until admin verifies the payment. */}
      {nextStatus && status === "Placed" && (() => {
        const awaitingPayment =
          order.delivery_method === "bkash" &&
          (order.payment_status ?? "pending") !== "paid" &&
          (order.payment_status ?? "pending") !== "rejected";
        if (awaitingPayment) {
          return (
            <div className="mt-3 rounded-xl border border-yellow-400/60 bg-yellow-50 p-3 text-xs">
              <div className="font-display font-bold text-yellow-800">Payment under admin review</div>
              <div className="text-yellow-900/80 mt-0.5">
                You can start cooking once admin verifies the customer's bKash payment.
              </div>
            </div>
          );
        }
        if (order.payment_status === "rejected") {
          return (
            <div className="mt-3 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs font-semibold text-destructive">
              Payment rejected by admin — do not proceed.
            </div>
          );
        }
        return (
          <Button onClick={onAdvance} className="w-full mt-3 bg-leaf hover:bg-cocoa text-cream rounded-full">
            Mark as {nextStatus} →
          </Button>
        );
      })()}


      {/* Chef cancel button — available until the order is delivered or already cancelled */}
      {status !== "Delivered" && status !== "Cancelled" && (
        <CancelOrderButton groupId={group.id} />
      )}
    </div>
  );
}

function CancelOrderButton({ groupId }: { groupId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const r = reason.trim();
    if (r.length < 3) {
      toast.error("Please type a reason (at least 3 characters)");
      return;
    }
    setBusy(true);
    try {
      await chefCancelOrderGroupFn({ data: { groupId, reason: r } });
      toast.success("Order cancelled — customer was notified");
      setOpen(false);
      setReason("");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-testid="chef-cancel-open"
        className="w-full mt-2 rounded-full border border-destructive/40 text-destructive font-bold text-xs py-2 hover:bg-destructive/10 transition"
      >
        Cancel order
      </button>
    );
  }

  return (
    <div className="mt-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3">
      <div className="text-xs font-bold text-destructive">Cancel this order?</div>
      <p className="text-[11px] text-muted-foreground mt-0.5">
        Type a reason — the person who ordered will be shown this message.
      </p>
      <Textarea
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="e.g. Out of an ingredient, kitchen closing early…"
        maxLength={500}
        rows={3}
        className="mt-2 text-sm"
        data-testid="chef-cancel-reason"
      />
      <div className="flex gap-2 mt-2">
        <Button
          variant="ghost"
          className="flex-1 rounded-full"
          onClick={() => { setOpen(false); setReason(""); }}
          disabled={busy}
        >
          Keep order
        </Button>
        <Button
          onClick={submit}
          disabled={busy}
          data-testid="chef-cancel-submit"
          className="flex-1 rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90"
        >
          {busy ? "Cancelling…" : "Cancel order"}
        </Button>
      </div>
    </div>
  );
}

function RiderSection({ group, reload }: { group: DBOrderGroup; chef: ChefRow; reload: () => void }) {
  const status = normalizeOrderStatus(group.status);
  const advanceToOnTheWay = async () => {
    try {
      const { error } = await supabase
        .from("order_groups")
        .update({ status: "On the way" as OrderStatus, picked_up_at: new Date().toISOString() })
        .eq("id", group.id);
      if (error) throw error;
      // Push the customer so they know the food is on the way (works even when app is closed)
      const { data: g } = await supabase
        .from("order_groups")
        .select("chef:chefs_public(name), rider:assigned_rider_public(name)")
        .eq("id", group.id)
        .maybeSingle();
      const chefName = (g as { chef?: { name?: string } } | null)?.chef?.name;
      const riderName = (g as { rider?: { name?: string } } | null)?.rider?.name;
      notifyCustomerStatusChange({
        data: { groupId: group.id, status: "On the way", chefName, riderName },
      }).catch(() => {});
      toast.success("Sent to delivery man — waiting for customer to confirm receipt");
      reload();
    } catch (e) { toast.error((e as Error).message); }
  };

  if (status === "Cooking") {
    return (
      <div className="mt-3 rounded-xl border border-dashed border-border p-3 bg-cream/40 space-y-2">
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Delivery</div>
        <div className="text-xs text-cocoa">Hand the order to your delivery person, then tap below.</div>
        <Button onClick={advanceToOnTheWay} className="w-full bg-leaf hover:bg-cocoa text-cream rounded-full">
          Sent to delivery man →
        </Button>
      </div>
    );
  }

  if (status === "On the way") {
    return (
      <div className="mt-3 rounded-xl border border-leaf/30 bg-leaf/5 p-3 space-y-2">
        <div className="text-[10px] uppercase tracking-widest text-leaf font-bold">Out for delivery</div>
        <div className="text-xs text-cocoa">The customer will confirm delivery once they receive the food.</div>
      </div>
    );
  }

  return null;
}

/* ----------------------------- Menu Tab ------------------------------ */

function MenuTab({ chefId }: { chefId: string }) {
  return (
    <main className="px-4 pt-6 pb-4">
      <h1 className="font-display font-black text-2xl text-cocoa">My menu</h1>
      <p className="text-xs text-muted-foreground mt-1">Add new dishes, edit prices, hide items, or remove them.</p>
      <MyDishesManager chefId={chefId} />
      <h2 className="font-display font-black text-xl text-cocoa mt-8">Catering & 30 Day Plans</h2>
      <p className="text-xs text-muted-foreground mt-1 mb-3">List bulk catering items and 30 day daily meal plans.</p>
      <ChefCateringPlans chefId={chefId} />
    </main>
  );
}

/* ----------------------------- Earnings Tab ------------------------------ */

function EarningsTab({ chef, done }: { chef: ChefRow; done: { order: DBOrder; group: DBOrderGroup }[] }) {
  const total = done.reduce((s, r) => s + r.group.subtotal, 0);
  const today = useMemo(() => {
    const t = new Date().toDateString();
    return done.filter((r) => new Date(r.group.updated_at).toDateString() === t);
  }, [done]);
  const week = useMemo(() => {
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return done.filter((r) => new Date(r.group.updated_at).getTime() >= cutoff);
  }, [done]);

  return (
    <main className="px-4 pt-6 pb-4">
      <h1 className="font-display font-black text-2xl text-cocoa">Earnings</h1>

      <div className="mt-4">
        <ChefWallet chefId={chef.id} defaultBkash={chef.bkash_number} />
      </div>

      <div className="mt-4 rounded-3xl bg-gradient-to-br from-leaf to-cocoa text-cream p-5 shadow-lg">
        <div className="text-[11px] uppercase tracking-widest font-bold text-cream/80">Lifetime earnings</div>
        <div className="font-display font-black text-4xl mt-1">৳ {total.toLocaleString()}</div>
        <div className="text-[11px] mt-1 text-cream/80">{done.length} delivered order{done.length !== 1 ? "s" : ""}</div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-card border border-border p-3">
          <div className="flex items-center gap-1.5 text-leaf"><TrendingUp className="w-4 h-4" /><span className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Today</span></div>
          <div className="font-display font-black text-xl text-cocoa mt-1">৳{today.reduce((s, r) => s + r.group.subtotal, 0).toLocaleString()}</div>
          <div className="text-[10px] text-muted-foreground">{today.length} order{today.length !== 1 ? "s" : ""}</div>
        </div>
        <div className="rounded-xl bg-card border border-border p-3">
          <div className="flex items-center gap-1.5 text-leaf"><Wallet className="w-4 h-4" /><span className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">7 days</span></div>
          <div className="font-display font-black text-xl text-cocoa mt-1">৳{week.reduce((s, r) => s + r.group.subtotal, 0).toLocaleString()}</div>
          <div className="text-[10px] text-muted-foreground">{week.length} order{week.length !== 1 ? "s" : ""}</div>
        </div>
      </div>

      <h2 className="font-display font-bold text-cocoa text-base mt-6 mb-2">Recent payouts</h2>
      <div className="bg-card rounded-2xl border border-border divide-y divide-border">
        {done.slice(0, 12).length === 0 ? (
          <div className="p-5 text-center text-sm text-muted-foreground">No earnings yet.</div>
        ) : (
          done.slice(0, 12).map(({ order, group }) => (
            <div key={group.id} className="p-3.5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-leaf/15 grid place-items-center text-leaf shrink-0">
                <Wallet className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-display font-bold text-cocoa text-sm truncate">{order.customer_name}</div>
                <div className="text-[11px] text-muted-foreground">
                  {new Date(group.updated_at).toLocaleDateString()} · {new Date(group.updated_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </div>
              </div>
              <div className="font-display font-black text-leaf">+৳{group.subtotal}</div>
            </div>
          ))
        )}
      </div>
    </main>
  );
}

/* ----------------------------- Profile Tab ------------------------------ */

function ProfileTab({ chef, onChange, onSignOut }: { chef: ChefRow; onChange: () => void; onSignOut: () => void }) {
  const { user } = useAuth();
  const [editOpen, setEditOpen] = useState(false);

  return (
    <main className="px-4 pt-6 pb-4">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-leaf to-cocoa text-cream grid place-items-center overflow-hidden shrink-0">
          {chef.photo_url ? (
            <img src={chef.photo_url} alt={chef.name} className="w-full h-full object-cover" />
          ) : (
            <ChefHat className="w-7 h-7" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-display font-black text-xl text-cocoa truncate flex items-center gap-1.5">
            {chef.name}
            {chef.verified && <BadgeCheck className="w-4 h-4 text-leaf" />}
          </div>
          <div className="text-xs text-muted-foreground flex items-center gap-1.5"><MapPin className="w-3 h-3" /> {chef.area}</div>
          <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold bg-mango/30 text-cocoa rounded-full px-2 py-0.5">
            <Star className="w-3 h-3 fill-turmeric text-turmeric" /> {Number(chef.rating ?? 0).toFixed(1)} · {chef.rating_count} reviews
          </div>
        </div>
      </div>

      {chef.lat != null && chef.lng != null ? (
        <div className="mb-4 rounded-2xl overflow-hidden border border-border bg-card">
          <div className="px-3 pt-3 pb-2 flex items-center justify-between">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold flex items-center gap-1.5">
              <MapPin className="w-3 h-3 text-leaf" /> Pinned kitchen location
            </div>
            <button
              onClick={() => setEditOpen(true)}
              className="text-[11px] font-bold text-leaf hover:underline"
            >
              Edit pin
            </button>
          </div>
          <div className="px-3 pb-3">
            <KitchenLocationPicker
              value={[Number(chef.lat), Number(chef.lng)]}
              onChange={() => {}}
              area={chef.area}
              height={180}
              readOnly
            />
          </div>
        </div>
      ) : (
        <div className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 flex items-start gap-2">
          <MapPin className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="flex-1">
            <div className="font-bold">Kitchen not pinned yet</div>
            <div className="mt-0.5">Pin your exact location so riders can find you and delivery fees stay accurate.</div>
            <button onClick={() => setEditOpen(true)} className="mt-1.5 font-bold text-leaf hover:underline">
              Pin now →
            </button>
          </div>
        </div>
      )}

      <div className="bg-card rounded-2xl border border-border divide-y divide-border">
        <InfoRow label="Bio" value={chef.bio || "—"} />
        <InfoRow label="Area" value={chef.area} />
        <InfoRow label="bKash" value={chef.bkash_number} />
        <InfoRow label="Open hours" value={chef.open_time && chef.close_time ? `${chef.open_time} – ${chef.close_time}` : "—"} />
        
        <InfoRow label="Email" value={user?.email ?? "—"} />
      </div>

      <Button onClick={() => setEditOpen(true)} className="w-full mt-4 rounded-full bg-leaf hover:bg-cocoa text-cream">
        <Pencil className="w-4 h-4 mr-1.5" /> Edit kitchen profile
      </Button>

      <ChefReferralCard />

      <Button onClick={onSignOut} variant="outline" className="w-full mt-2 rounded-full">
        <LogOut className="w-4 h-4 mr-1.5" /> Sign out
      </Button>

      {editOpen && (
        <EditChefDialog chef={chef} userId={user?.id ?? ""} onClose={() => setEditOpen(false)} onSaved={() => { setEditOpen(false); onChange(); }} />
      )}
    </main>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-4 py-3 flex items-center justify-between text-sm gap-3">
      <span className="text-muted-foreground shrink-0">{label}</span>
      <span className="font-semibold text-cocoa truncate text-right">{value}</span>
    </div>
  );
}

/* ----------------------------- Edit chef ------------------------------ */

function EditChefDialog({
  chef,
  userId,
  onClose,
  onSaved,
}: {
  chef: ChefRow;
  userId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(chef.name);
  const [bio, setBio] = useState(chef.bio ?? "");
  const [area, setArea] = useState(chef.area);
  const [bkash, setBkash] = useState(chef.bkash_number);
  const [openTime, setOpenTime] = useState(chef.open_time ?? "");
  const [closeTime, setCloseTime] = useState(chef.close_time ?? "");
  const [deliveryMode, setDeliveryMode] = useState<"own" | "pathao">((chef.delivery_mode ?? "pathao") as "own" | "pathao");
  const [ownFee, setOwnFee] = useState<string>(String(chef.own_delivery_fee ?? 0));
  const [freeAbove, setFreeAbove] = useState<string>(chef.own_free_delivery_above != null ? String(chef.own_free_delivery_above) : "");

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState(chef.photo_url ?? "");
  const [pin, setPin] = useState<[number, number] | null>(
    chef.lat != null && chef.lng != null ? [Number(chef.lat), Number(chef.lng)] : null
  );
  const [pinning, setPinning] = useState(false);
  const [busy, setBusy] = useState(false);

  const pinKitchen = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.error("GPS unavailable on this device");
      return;
    }
    setPinning(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPin([pos.coords.latitude, pos.coords.longitude]);
        setPinning(false);
        toast.success("Kitchen location pinned");
      },
      (err) => {
        setPinning(false);
        toast.error(err.message || "Couldn't get your location");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handlePhoto = (file: File | null) => {
    setPhotoFile(file);
    if (file) setPhotoPreview(URL.createObjectURL(file));
  };

  const save = async () => {
    if (!userId) {
      toast.error("Please sign in again before uploading photos");
      return;
    }
    if (!name.trim() || !area.trim() || !bkash.trim()) {
      toast.error("Name, area and bKash are required");
      return;
    }
    setBusy(true);
    try {
      let photo_url = chef.photo_url;
      if (photoFile) {
        photo_url = await uploadImage("chef-photos", userId, photoFile);
      }
      const ownFeeNum = Math.max(0, Math.min(1000, parseInt(ownFee || "0", 10) || 0));
      const freeAboveNum = freeAbove.trim() === "" ? null : Math.max(0, parseInt(freeAbove, 10) || 0);
      const { error } = await supabase.from("chefs").update({
        name: name.trim(),
        bio: bio.trim() || null,
        area: area.trim(),
        bkash_number: bkash.trim(),
        open_time: openTime || null,
        close_time: closeTime || null,
        order_cutoff_time: null,
        photo_url,
        lat: pin?.[0] ?? null,
        lng: pin?.[1] ?? null,
        delivery_mode: deliveryMode,
        own_delivery_fee: ownFeeNum,
        own_free_delivery_above: freeAboveNum,
      }).eq("id", chef.id);
      if (error) throw error;
      toast.success("Kitchen updated");
      onSaved();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-background/60 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="bg-card rounded-3xl border border-border shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-display font-black text-xl text-cocoa">Edit kitchen</h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-cocoa text-sm font-bold">Close</button>
        </div>

        <div className="space-y-3">
          <div>
            <Label className="text-xs">Photo</Label>
            <div className="mt-1 flex items-center gap-3">
              <div className="w-20 h-20 rounded-2xl bg-cream grid place-items-center border border-border overflow-hidden">
                {photoPreview ? <img src={photoPreview} alt="" className="w-full h-full object-cover" /> : <Camera className="w-6 h-6 text-muted-foreground" />}
              </div>
              <Input type="file" accept="image/*" onChange={(e) => handlePhoto(e.target.files?.[0] ?? null)} className="text-xs" />
            </div>
          </div>
          <div>
            <Label className="text-xs">Kitchen name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">Bio</Label>
            <Textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} placeholder="A short story about your kitchen" />
          </div>
          <div>
            <Label className="text-xs">Area</Label>
            <Input value={area} onChange={(e) => setArea(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs flex items-center gap-1.5 mb-1.5">
              <MapPin className="w-3 h-3" /> Exact kitchen location
            </Label>
            <KitchenLocationPicker value={pin} onChange={setPin} area={area} height={220} />
          </div>
          <div>
            <Label className="text-xs">bKash number</Label>
            <Input value={bkash} onChange={(e) => setBkash(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Opens</Label>
              <Input type="time" value={openTime} onChange={(e) => setOpenTime(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">Closes</Label>
              <Input type="time" value={closeTime} onChange={(e) => setCloseTime(e.target.value)} />
            </div>
          </div>

          <div className="pt-2">
            <Label className="text-xs font-bold text-cocoa">How do you want to deliver your food?</Label>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDeliveryMode("own")}
                className={`rounded-2xl border-2 p-3 text-left transition-all ${
                  deliveryMode === "own"
                    ? "border-leaf bg-leaf/10 shadow-sm"
                    : "border-border bg-card hover:border-leaf/40"
                }`}
              >
                <Utensils className="w-6 h-6 text-leaf mb-1.5" />
                <div className="font-bold text-sm text-cocoa leading-tight">I have my own rider</div>
                <div className="text-[11px] text-muted-foreground mt-0.5">Set your own delivery charge</div>
              </button>
              <div
                aria-disabled="true"
                className="rounded-2xl border-2 border-border bg-muted/30 p-3 text-left opacity-70 cursor-not-allowed relative"
              >
                <img src={logo} alt="Ghorer Ranna" className="w-6 h-6 mb-1.5 object-contain rounded" />
                <div className="font-bold text-sm text-cocoa leading-tight">Use Our Riders</div>
                <div className="text-[11px] text-muted-foreground mt-0.5">Coming soon</div>
                <span className="absolute top-2 right-2 text-[9px] font-black uppercase tracking-widest bg-mango text-cocoa rounded-full px-2 py-0.5">
                  Soon
                </span>
              </div>
            </div>

            {deliveryMode === "own" && (
              <div className="mt-3 space-y-2 rounded-2xl bg-cream/60 p-3 border border-border">
                <div>
                  <Label className="text-xs">Delivery charge (৳)</Label>
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={1000}
                    value={ownFee}
                    onChange={(e) => setOwnFee(e.target.value)}
                    placeholder="e.g. 50"
                  />
                </div>
                <div>
                  <Label className="text-xs">Free delivery above (৳) — optional</Label>
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={freeAbove}
                    onChange={(e) => setFreeAbove(e.target.value)}
                    placeholder="Leave blank to disable"
                  />
                </div>
              </div>
            )}
          </div>
        </div>



        <div className="mt-5 flex gap-2 justify-end">
          <Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={save} disabled={busy} className="bg-leaf hover:bg-cocoa text-cream">
            {busy ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function FoundingShareBannerWithModal() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <FoundingShareBanner onOpenFull={() => setOpen(true)} />
      <FoundingUnlockModal open={open} onOpenChange={setOpen} />
    </>
  );
}

