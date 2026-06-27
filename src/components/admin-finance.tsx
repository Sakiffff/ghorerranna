import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Wallet, CheckCircle2, XCircle, Clock, DollarSign } from "lucide-react";
import { adminSaveOrderGroupEarningsFn } from "@/lib/admin-earnings.functions";
import { notifyChefInstantOrderPaid } from "@/lib/notify.functions";
import { chefCommissionPct, splitForChef } from "@/routes/admin";

type PendingOrder = {
  id: string;
  customer_name: string;
  total: number;
  delivery_fee: number;
  platform_fee: number;
  bkash_trx_id: string | null;
  bkash_sender_number: string | null;
  payment_status: string;
  payment_submitted_at: string | null;
  created_at: string;
};

type OrderGroup = {
  id: string;
  order_id: string;
  chef_id: string;
  rider_id: string | null;
  subtotal: number;
  chef_earning: number;
  rider_earning: number;
  status: string;
  updated_at: string;
  chefs: { name: string; founding_unlocked: boolean | null } | null;
  riders: { name: string } | null;
  orders: { customer_name: string; total: number; delivery_fee: number; payment_status: string };
};

function startOfWeek(): Date {
  const d = new Date();
  const day = d.getDay();
  const diff = (day + 6) % 7;
  d.setDate(d.getDate() - diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function StatusBadge({ status }: { status: string }) {
  if (status === "paid")
    return <Badge className="bg-green-600 hover:bg-green-700 text-white">Paid</Badge>;
  if (status === "rejected") return <Badge variant="destructive">Rejected</Badge>;
  return <Badge className="bg-yellow-500 hover:bg-yellow-600 text-white">Pending</Badge>;
}

export function AdminFinanceDashboard() {
  const { user } = useAuth();
  const [pending, setPending] = useState<PendingOrder[]>([]);
  const [groups, setGroups] = useState<OrderGroup[]>([]);
  const [bkash, setBkash] = useState("");
  const [savingBkash, setSavingBkash] = useState(false);
  const [edits, setEdits] = useState<Record<string, { chef: string; rider: string }>>({});
  const [loading, setLoading] = useState(true);
  const [defaultPct, setDefaultPct] = useState(15);

  const load = useCallback(async () => {
    setLoading(true);
    const [{ data: pend }, { data: gs }, { data: cfg }] = await Promise.all([
      supabase
        .from("orders")
        .select("id, customer_name, total, delivery_fee, platform_fee, bkash_trx_id, bkash_sender_number, payment_status, payment_submitted_at, created_at")
        .eq("payment_status", "pending")
        .order("created_at", { ascending: false }),
      supabase
        .from("order_groups")
        .select("id, order_id, chef_id, rider_id, subtotal, chef_earning, rider_earning, status, updated_at, chefs(name, founding_unlocked), riders(name), orders!inner(customer_name, total, delivery_fee, payment_status)")
        .eq("status", "Delivered")
        .order("updated_at", { ascending: false })
        .limit(200),
      supabase.from("admin_finance_config").select("platform_bkash_number, commission_pct").maybeSingle(),
    ]);
    setPending((pend ?? []) as PendingOrder[]);
    setGroups((gs ?? []) as unknown as OrderGroup[]);
    if (cfg?.platform_bkash_number) setBkash(cfg.platform_bkash_number);
    if (cfg?.commission_pct != null) setDefaultPct(Number(cfg.commission_pct));
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    const ch = supabase
      .channel("admin-finance")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "order_groups" }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [load]);

  const verify = async (id: string, status: "paid" | "rejected") => {
    const { error } = await supabase
      .from("orders")
      .update({
        payment_status: status,
        payment_verified_at: new Date().toISOString(),
        payment_verified_by: user?.id ?? null,
      })
      .eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(status === "paid" ? "Payment marked as paid" : "Payment rejected");
    if (status === "paid") {
      notifyChefInstantOrderPaid({ data: { orderId: id } }).catch(() => {});
    }
    load();
  };

  const saveBkash = async () => {
    if (!/^01[0-9]{9}$/.test(bkash.trim())) return toast.error("Invalid bKash number");
    setSavingBkash(true);
    const { error } = await supabase
      .from("admin_finance_config")
      .update({ platform_bkash_number: bkash.trim() })
      .eq("id", true);
    setSavingBkash(false);
    if (error) return toast.error(error.message);
    toast.success("Platform bKash number updated");
  };

  const saveEarnings = async (g: OrderGroup) => {
    const e = edits[g.id];
    const chef = Number(e?.chef ?? g.chef_earning);
    const rider = Number(e?.rider ?? g.rider_earning);
    try {
      await adminSaveOrderGroupEarningsFn({ data: { groupId: g.id, chefEarning: chef, riderEarning: rider } });
    } catch (err) {
      return toast.error(err instanceof Error ? err.message : "Failed to save earnings");
    }
    toast.success("Earnings saved");
    setEdits((s) => {
      const n = { ...s };
      delete n[g.id];
      return n;
    });
    load();
  };

  // Weekly aggregates — uses delivered groups, computes earnings via commission %
  const weekStart = startOfWeek();
  const weekly = groups.filter((g) => new Date(g.updated_at) >= weekStart);
  const chefTotals = new Map<
    string,
    { name: string; total: number; orders: number; subtotal: number; pct: number; kept: number }
  >();
  let platformProfit = 0;
  let totalOrderValue = 0;
  for (const g of weekly) {
    totalOrderValue += g.orders.total;
    const pct = chefCommissionPct(g.chefs ?? null, defaultPct);
    const { fee, net } = splitForChef(g.subtotal, pct);
    const chefName = g.chefs?.name ?? "—";
    const ct =
      chefTotals.get(g.chef_id) ??
      { name: chefName, total: 0, orders: 0, subtotal: 0, pct, kept: 0 };
    ct.total += net;
    ct.kept += fee;
    ct.subtotal += g.subtotal;
    ct.orders += 1;
    ct.pct = pct;
    chefTotals.set(g.chef_id, ct);
    platformProfit += fee + (g.orders.delivery_fee - g.rider_earning);
  }

  return (
    <div className="space-y-6">
      {/* KPIs — editorial, theme-aligned */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-border rounded-2xl overflow-hidden border border-border">
        {[
          { label: "Pending", value: String(pending.length), sub: "payments to verify", icon: Clock },
          { label: "Revenue", value: `৳${totalOrderValue}`, sub: "gross · this week", icon: DollarSign },
          { label: "Profit", value: `৳${platformProfit}`, sub: "platform · this week", icon: Wallet },
          { label: "Delivered", value: String(weekly.length), sub: "groups · this week", icon: CheckCircle2 },
        ].map((k) => (
          <div key={k.label} className="bg-card p-5">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              <k.icon className="w-3 h-3" />{k.label}
            </div>
            <div className="font-display text-[26px] leading-none font-black text-cocoa mt-2 tabular-nums">{k.value}</div>
            <div className="text-[11px] text-muted-foreground mt-1">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Settings */}
      <Card className="p-5 space-y-3 rounded-2xl border-border bg-cream/40 shadow-none">
        <div>
          <h3 className="font-display text-[15px] font-bold text-cocoa tracking-tight">Platform bKash number</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Shown to customers at checkout for payment.</p>
        </div>
        <div className="flex gap-2 items-end">
          <div className="flex-1">
            <Label className="text-[11px] uppercase tracking-wider text-muted-foreground">bKash number</Label>
            <Input value={bkash} onChange={(e) => setBkash(e.target.value)} placeholder="01XXXXXXXXX" inputMode="numeric" maxLength={11} className="rounded-xl bg-card" />
          </div>
          <Button onClick={saveBkash} disabled={savingBkash} className="rounded-xl bg-cocoa hover:bg-leaf text-cream">{savingBkash ? "Saving…" : "Save"}</Button>
        </div>
      </Card>

      <Tabs defaultValue="pending">
        <TabsList className="bg-transparent border-b border-border rounded-none w-full justify-start gap-6 h-auto p-0">
          <TabsTrigger value="pending" className="relative rounded-none bg-transparent px-0 pb-3 pt-0 text-sm font-medium text-muted-foreground data-[state=active]:text-cocoa data-[state=active]:shadow-none data-[state=active]:bg-transparent data-[state=active]:after:absolute data-[state=active]:after:-bottom-px data-[state=active]:after:left-0 data-[state=active]:after:right-0 data-[state=active]:after:h-[2px] data-[state=active]:after:bg-cocoa">
            Pending payments<span className="ml-1.5 text-muted-foreground/70 tabular-nums">({pending.length})</span>
          </TabsTrigger>
          <TabsTrigger value="earnings" className="relative rounded-none bg-transparent px-0 pb-3 pt-0 text-sm font-medium text-muted-foreground data-[state=active]:text-cocoa data-[state=active]:shadow-none data-[state=active]:bg-transparent data-[state=active]:after:absolute data-[state=active]:after:-bottom-px data-[state=active]:after:left-0 data-[state=active]:after:right-0 data-[state=active]:after:h-[2px] data-[state=active]:after:bg-cocoa">
            Weekly earnings
          </TabsTrigger>
          <TabsTrigger value="orders" className="relative rounded-none bg-transparent px-0 pb-3 pt-0 text-sm font-medium text-muted-foreground data-[state=active]:text-cocoa data-[state=active]:shadow-none data-[state=active]:bg-transparent data-[state=active]:after:absolute data-[state=active]:after:-bottom-px data-[state=active]:after:left-0 data-[state=active]:after:right-0 data-[state=active]:after:h-[2px] data-[state=active]:after:bg-cocoa">
            All paid groups
          </TabsTrigger>
        </TabsList>


        {/* Pending payments */}
        <TabsContent value="pending" className="mt-5">
          <Card className="overflow-x-auto rounded-2xl border-border shadow-none">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent border-border">
                  <TableHead className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold">Submitted</TableHead>
                  <TableHead className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold">Customer</TableHead>
                  <TableHead className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold">Amount</TableHead>
                  <TableHead className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold">Sender #</TableHead>
                  <TableHead className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold">TrxID</TableHead>
                  <TableHead className="text-right text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Loading…</TableCell></TableRow>}
                {!loading && pending.length === 0 && (
                  <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No pending payments</TableCell></TableRow>
                )}
                {pending.map((p) => {
                  const total = p.total + p.delivery_fee + p.platform_fee;
                  return (
                    <TableRow key={p.id} className="border-border">
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{new Date(p.payment_submitted_at ?? p.created_at).toLocaleString()}</TableCell>
                      <TableCell className="font-medium text-cocoa">{p.customer_name}</TableCell>
                      <TableCell className="font-display font-bold text-cocoa tabular-nums">৳{total}</TableCell>
                      <TableCell className="font-mono text-xs text-cocoa/80">{p.bkash_sender_number ?? "—"}</TableCell>
                      <TableCell className="font-mono text-xs text-cocoa/80">{p.bkash_trx_id ?? "—"}</TableCell>
                      <TableCell className="text-right space-x-2 whitespace-nowrap">
                        <Button size="sm" className="rounded-full bg-cocoa hover:bg-leaf text-cream h-8" onClick={() => verify(p.id, "paid")}>
                          <CheckCircle2 className="w-3.5 h-3.5 mr-1" />Mark paid
                        </Button>
                        <Button size="sm" variant="outline" className="rounded-full h-8 border-border text-muted-foreground hover:text-destructive hover:border-destructive" onClick={() => verify(p.id, "rejected")}>
                          <XCircle className="w-3.5 h-3.5 mr-1" />Reject
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        {/* Weekly earnings summary */}
        <TabsContent value="earnings" className="mt-5 space-y-4">
          <Card className="p-5 rounded-2xl border-border shadow-none">
            <div className="flex items-baseline justify-between mb-4">
              <h3 className="font-display text-[15px] font-bold text-cocoa tracking-tight">Chef earnings · this week</h3>
              <p className="text-[11px] text-muted-foreground">Includes ৳0 founding-chef orders</p>
            </div>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent border-border">
                  <TableHead className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold">Chef</TableHead>
                  <TableHead className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold">Orders</TableHead>
                  <TableHead className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold">Subtotal</TableHead>
                  <TableHead className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold">Kept %</TableHead>
                  <TableHead className="text-right text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold">Earnings</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {Array.from(chefTotals.entries()).map(([id, t]) => {
                  const keptPct = t.pct;
                  return (
                    <TableRow key={id} className="border-border">
                      <TableCell className="font-medium text-cocoa">{t.name}</TableCell>
                      <TableCell className="text-cocoa/80 tabular-nums">{t.orders}</TableCell>
                      <TableCell className="tabular-nums text-cocoa/80">৳{t.subtotal}</TableCell>
                      <TableCell>
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${keptPct === 0 ? "bg-cream text-cocoa/70 border border-border" : "bg-cocoa text-cream"}`}>
                          {keptPct}% kept
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-display font-bold text-cocoa tabular-nums">৳{t.total}</TableCell>
                    </TableRow>
                  );
                })}
                {chefTotals.size === 0 && <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">No paid orders this week</TableCell></TableRow>}
              </TableBody>
            </Table>
          </Card>

          <Card className="p-6 text-center rounded-2xl border-dashed border-border bg-cream/30 shadow-none">
            <h3 className="font-display text-[14px] font-bold text-cocoa mb-1">Rider earnings</h3>
            <p className="text-xs text-muted-foreground">Coming soon.</p>
          </Card>
        </TabsContent>

        {/* Per-order earning editor */}
        <TabsContent value="orders" className="mt-5">
          <Card className="overflow-x-auto rounded-2xl border-border shadow-none">

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Chef</TableHead>
                  <TableHead>Rider</TableHead>
                  <TableHead>Subtotal</TableHead>
                  <TableHead>Chef ৳</TableHead>
                  <TableHead>Rider ৳</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {groups.map((g) => {
                  const e = edits[g.id];
                  return (
                    <TableRow key={g.id}>
                      <TableCell className="text-xs whitespace-nowrap">{new Date(g.updated_at).toLocaleDateString()}</TableCell>
                      <TableCell>{g.orders.customer_name}</TableCell>
                      <TableCell>{g.chefs?.name ?? "—"}</TableCell>
                      <TableCell>{g.riders?.name ?? "—"}</TableCell>
                      <TableCell>৳{g.subtotal}</TableCell>
                      <TableCell>
                        <Input
                          className="w-20 h-8"
                          type="number"
                          value={e?.chef ?? String(g.chef_earning)}
                          onChange={(ev) => setEdits((s) => ({ ...s, [g.id]: { chef: ev.target.value, rider: e?.rider ?? String(g.rider_earning) } }))}
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          className="w-20 h-8"
                          type="number"
                          value={e?.rider ?? String(g.rider_earning)}
                          onChange={(ev) => setEdits((s) => ({ ...s, [g.id]: { chef: e?.chef ?? String(g.chef_earning), rider: ev.target.value } }))}
                        />
                      </TableCell>
                      <TableCell>
                        {e && <Button size="sm" onClick={() => saveEarnings(g)}>Save</Button>}
                      </TableCell>
                    </TableRow>
                  );
                })}
                {groups.length === 0 && (
                  <TableRow><TableCell colSpan={8} className="text-center py-6 text-muted-foreground">No paid orders yet</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
          <p className="text-xs text-muted-foreground mt-2">Tip: defaults can stay 0; assign chef + rider earnings here, then mark weekly payouts paid in the Payouts tab.</p>
          <div className="text-xs text-muted-foreground mt-1">Status: <StatusBadge status="paid" /></div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
