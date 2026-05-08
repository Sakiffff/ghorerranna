import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  TrendingUp,
  Wallet,
  Banknote,
  Clock,
  ReceiptText,
  Settings2,
  ArrowDownRight,
  ArrowUpRight,
} from "lucide-react";

type Ledger = {
  id: string;
  wallet_id: string;
  type: "credit" | "debit";
  amount: number;
  category: string;
  memo: string | null;
  created_at: string;
  order_id: string | null;
  wallet?: { owner_type: string; owner_id: string | null } | null;
};

type WalletRow = {
  id: string;
  owner_type: "chef" | "rider" | "platform";
  owner_id: string | null;
  balance: number;
  name?: string;
};

const fmt = (n: number) =>
  "৳" + n.toLocaleString("en-BD", { maximumFractionDigits: 0 });

function StatCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  icon: typeof Wallet;
  tone: "leaf" | "mango" | "cocoa" | "destructive";
}) {
  const toneCls = {
    leaf: "text-leaf bg-leaf/10",
    mango: "text-mango bg-mango/15",
    cocoa: "text-cocoa bg-cocoa/10",
    destructive: "text-destructive bg-destructive/10",
  }[tone];
  return (
    <div className="bg-background rounded-2xl border border-border p-4 shadow-sm">
      <div className="flex items-center gap-2.5 mb-2">
        <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${toneCls}`}>
          <Icon className="w-4 h-4" />
        </div>
        <div className="text-xs uppercase tracking-wider text-muted-foreground font-bold">
          {label}
        </div>
      </div>
      <div className="font-display font-black text-2xl text-cocoa leading-none">{value}</div>
    </div>
  );
}

const CATEGORY_LABEL: Record<string, string> = {
  chef_earning: "Chef earning",
  rider_earning: "Rider earning",
  platform_commission: "Commission",
  platform_fee: "Platform fee",
  refund: "Refund",
  withdrawal: "Withdrawal",
  cod_collection: "COD collected",
  cod_settlement: "COD settled",
  adjustment: "Adjustment",
};
const CATEGORY_TONE: Record<string, string> = {
  chef_earning: "bg-leaf/10 text-leaf",
  rider_earning: "bg-leaf/10 text-leaf",
  platform_commission: "bg-mango/15 text-mango",
  platform_fee: "bg-mango/15 text-mango",
  withdrawal: "bg-destructive/10 text-destructive",
  refund: "bg-destructive/10 text-destructive",
};

export function AdminFinanceDashboard() {
  const [entries, setEntries] = useState<Ledger[]>([]);
  const [wallets, setWallets] = useState<WalletRow[]>([]);
  const [pendingChef, setPendingChef] = useState(0);
  const [pendingRider, setPendingRider] = useState(0);
  const [activeOrders, setActiveOrders] = useState(0);
  const [codLiability, setCodLiability] = useState(0);
  const [commissionPct, setCommissionPct] = useState(15);
  const [platformFee, setPlatformFee] = useState(9);
  const [savingCfg, setSavingCfg] = useState(false);

  const load = async () => {
    const [le, wl, cp, rp, ao, cod, cfg, chefs, riders] = await Promise.all([
      supabase
        .from("wallet_ledger")
        .select("*, wallet:wallets(owner_type, owner_id)")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase.from("wallets").select("id, owner_type, owner_id"),
      supabase.from("chef_payout_requests").select("amount").eq("status", "pending"),
      supabase.from("rider_payouts").select("amount").eq("status", "pending"),
      supabase
        .from("order_groups")
        .select("id", { count: "exact", head: true })
        .in("status", ["Placed", "Cooking", "OutForDelivery"]),
      supabase
        .from("orders")
        .select("total, order_groups!inner(status)")
        .eq("delivery_method", "cod")
        .neq("order_groups.status", "Delivered"),
      supabase.from("admin_finance_config").select("*").maybeSingle(),
      supabase.from("chefs").select("id, name"),
      supabase.from("riders").select("id, name"),
    ]);

    const ledger = (le.data ?? []) as Ledger[];
    setEntries(ledger);

    const chefMap = new Map<string, string>(
      ((chefs.data ?? []) as { id: string; name: string }[]).map((c) => [c.id, c.name]),
    );
    const riderMap = new Map<string, string>(
      ((riders.data ?? []) as { id: string; name: string }[]).map((r) => [r.id, r.name]),
    );

    // Compute every wallet's balance from full ledger (not just last 50)
    const { data: allLe } = await supabase
      .from("wallet_ledger")
      .select("wallet_id, type, amount, status");
    const byWallet = new Map<string, number>();
    for (const r of (allLe ?? []) as { wallet_id: string; type: string; amount: number; status: string }[]) {
      if (r.status !== "confirmed") continue;
      byWallet.set(
        r.wallet_id,
        (byWallet.get(r.wallet_id) ?? 0) + (r.type === "credit" ? r.amount : -r.amount),
      );
    }

    const walletRows: WalletRow[] = (
      (wl.data ?? []) as { id: string; owner_type: WalletRow["owner_type"]; owner_id: string | null }[]
    ).map((w) => ({
      ...w,
      balance: byWallet.get(w.id) ?? 0,
      name:
        w.owner_type === "platform"
          ? "Platform"
          : w.owner_type === "chef"
            ? chefMap.get(w.owner_id ?? "") ?? "Unknown chef"
            : riderMap.get(w.owner_id ?? "") ?? "Unknown rider",
    }));
    setWallets(walletRows);

    setPendingChef(((cp.data ?? []) as { amount: number }[]).reduce((s, x) => s + x.amount, 0));
    setPendingRider(((rp.data ?? []) as { amount: number }[]).reduce((s, x) => s + x.amount, 0));
    setActiveOrders(ao.count ?? 0);
    setCodLiability(((cod.data ?? []) as { total: number }[]).reduce((s, x) => s + x.total, 0));

    if (cfg.data) {
      setCommissionPct(Number(cfg.data.commission_pct));
      setPlatformFee(cfg.data.platform_fee);
    }
  };

  useEffect(() => {
    load();
    const ch = supabase
      .channel("admin-finance")
      .on("postgres_changes", { event: "*", schema: "public", table: "wallet_ledger" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "chef_payout_requests" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "rider_payouts" }, load)
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, []);

  const platformWallet = wallets.find((w) => w.owner_type === "platform");
  const platformBalance = platformWallet?.balance ?? 0;
  const totalRevenue = entries
    .filter((e) => e.type === "credit")
    .reduce((s, e) => s + e.amount, 0);

  const saveConfig = async () => {
    setSavingCfg(true);
    const { error } = await supabase
      .from("admin_finance_config")
      .update({
        commission_pct: commissionPct,
        platform_fee: platformFee,
        updated_at: new Date().toISOString(),
      })
      .eq("id", true);
    setSavingCfg(false);
    if (error) return toast.error(error.message);
    toast.success("Finance config updated");
  };

  return (
    <div className="space-y-6">
      <header>
        <h2 className="font-display text-2xl font-black text-cocoa">Finance</h2>
        <p className="text-sm text-muted-foreground">
          Live ledger — every taka is an immutable entry. Balances are computed, never stored.
        </p>
      </header>

      {/* Top KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="Platform balance" value={fmt(platformBalance)} icon={Wallet} tone="leaf" />
        <StatCard label="Pending payouts" value={fmt(pendingChef + pendingRider)} icon={Clock} tone="mango" />
        <StatCard label="Active orders" value={String(activeOrders)} icon={TrendingUp} tone="cocoa" />
        <StatCard label="COD liability" value={fmt(codLiability)} icon={Banknote} tone="destructive" />
      </div>

      {/* Config */}
      <section className="bg-background rounded-2xl border border-border p-4 shadow-sm">
        <div className="flex items-center gap-2 mb-3">
          <Settings2 className="w-4 h-4 text-cocoa" />
          <h3 className="font-display font-bold text-cocoa">Commission & fees</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="text-xs font-bold text-cocoa">Commission %</label>
            <Input
              type="number"
              step="0.5"
              min={0}
              max={50}
              value={commissionPct}
              onChange={(e) => setCommissionPct(Number(e.target.value))}
              className="mt-1 h-10 rounded-lg"
            />
            <p className="text-[10px] text-muted-foreground mt-1">
              Taken from chef earnings on every order.
            </p>
          </div>
          <div>
            <label className="text-xs font-bold text-cocoa">Platform fee (৳ per order)</label>
            <Input
              type="number"
              min={0}
              max={100}
              value={platformFee}
              onChange={(e) => setPlatformFee(Number(e.target.value))}
              className="mt-1 h-10 rounded-lg"
            />
            <p className="text-[10px] text-muted-foreground mt-1">Charged to customer at checkout.</p>
          </div>
          <Button
            onClick={saveConfig}
            disabled={savingCfg}
            className="bg-leaf hover:bg-leaf/90 text-cream rounded-full"
          >
            {savingCfg ? "Saving…" : "Save config"}
          </Button>
        </div>
      </section>

      {/* Wallets table */}
      <section className="bg-background rounded-2xl border border-border p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-cocoa" />
            <h3 className="font-display font-bold text-cocoa">Wallets</h3>
          </div>
          <span className="text-xs text-muted-foreground">{wallets.length} total</span>
        </div>
        <div className="space-y-1.5 max-h-96 overflow-y-auto">
          {wallets
            .sort((a, b) => b.balance - a.balance)
            .map((w) => (
              <div
                key={w.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-cream/40 px-3 py-2.5 text-sm"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                      w.owner_type === "platform"
                        ? "bg-cocoa text-cream"
                        : w.owner_type === "chef"
                          ? "bg-mango/30 text-cocoa"
                          : "bg-leaf/20 text-leaf"
                    }`}
                  >
                    {w.owner_type}
                  </span>
                  <span className="font-bold text-cocoa truncate">{w.name}</span>
                </div>
                <span
                  className={`font-display font-black ${w.balance >= 0 ? "text-cocoa" : "text-destructive"}`}
                >
                  {fmt(w.balance)}
                </span>
              </div>
            ))}
        </div>
      </section>

      {/* Recent ledger */}
      <section className="bg-background rounded-2xl border border-border p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <ReceiptText className="w-4 h-4 text-cocoa" />
            <h3 className="font-display font-bold text-cocoa">Recent ledger</h3>
          </div>
          <span className="text-xs text-muted-foreground">
            Total credits in window: {fmt(totalRevenue)}
          </span>
        </div>
        <div className="space-y-1.5 max-h-[28rem] overflow-y-auto">
          {entries.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-6">
              No ledger entries yet — they appear automatically when orders are paid or delivered.
            </p>
          )}
          {entries.map((e) => (
            <div
              key={e.id}
              className="flex items-start justify-between gap-3 rounded-xl border border-border/40 bg-background px-3 py-2.5 text-sm"
            >
              <div className="flex items-start gap-2 min-w-0">
                {e.type === "credit" ? (
                  <ArrowUpRight className="w-4 h-4 text-leaf shrink-0 mt-0.5" />
                ) : (
                  <ArrowDownRight className="w-4 h-4 text-destructive shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                        CATEGORY_TONE[e.category] ?? "bg-cocoa/10 text-cocoa"
                      }`}
                    >
                      {CATEGORY_LABEL[e.category] ?? e.category}
                    </span>
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">
                      {e.wallet?.owner_type ?? "?"}
                    </span>
                  </div>
                  <div className="font-bold text-cocoa truncate text-xs mt-1">
                    {e.memo ?? "—"}
                  </div>
                  <div className="text-[10px] text-muted-foreground">
                    {new Date(e.created_at).toLocaleString()}
                  </div>
                </div>
              </div>
              <div
                className={`font-display font-black shrink-0 ${
                  e.type === "credit" ? "text-leaf" : "text-destructive"
                }`}
              >
                {e.type === "credit" ? "+" : "−"}
                {fmt(e.amount)}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
