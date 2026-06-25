import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Wallet, ArrowDownToLine, TrendingUp } from "lucide-react";
import { useEarnings, type EarningEntry } from "@/hooks/use-earnings";

type Payout = { id: string; amount: number; status: string; requested_at: string };

export function ChefWallet({ chefId, defaultBkash }: { chefId: string; defaultBkash: string }) {
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [paidPayouts, setPaidPayouts] = useState<number>(0);
  const [planEarnings, setPlanEarnings] = useState<{ released: number; held: number; commissionPct: number }>({ released: 0, held: 0, commissionPct: 18 });
  const [amount, setAmount] = useState("");
  const [bkash, setBkash] = useState(defaultBkash);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  const loadPayouts = async () => {
    const [{ data: reqs }, { data: paid }, { data: cfg }, { data: plans }, { data: chef }] = await Promise.all([
      supabase.from("chef_payout_requests").select("id,amount,status,requested_at").eq("chef_id", chefId).order("requested_at", { ascending: false }),
      supabase.from("chef_payouts").select("net_amount").eq("chef_id", chefId),
      supabase.from("admin_finance_config").select("commission_pct").order("updated_at", { ascending: false }).limit(1).maybeSingle(),
      supabase.from("daily_meal_orders").select("price_total,end_date,released_at,payment_status").eq("chef_id", chefId).eq("payment_status", "paid"),
      supabase.from("chefs").select("founding_unlocked").eq("id", chefId).maybeSingle(),
    ]);
    setPayouts((reqs ?? []) as Payout[]);
    setPaidPayouts((paid ?? []).reduce((s, p: { net_amount: number }) => s + (p.net_amount ?? 0), 0));

    const commissionPct = chef?.founding_unlocked ? 0 : Number(cfg?.commission_pct ?? 15);
    const today = new Date().toISOString().slice(0, 10);
    let released = 0, held = 0;
    for (const p of (plans ?? []) as Array<{ price_total: number; end_date: string; released_at: string | null }>) {
      const chefShare = Math.round((p.price_total ?? 0) * (1 - commissionPct / 100));
      const isReleased = (p.released_at && p.released_at <= today) || p.end_date <= today;
      if (isReleased) released += chefShare; else held += chefShare;
    }
    setPlanEarnings({ released, held, commissionPct });
  };

  useEffect(() => {
    loadPayouts();
    const ch = supabase
      .channel(`chef-payouts-${chefId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "chef_payout_requests", filter: `chef_id=eq.${chefId}` }, () => loadPayouts())
      .on("postgres_changes", { event: "*", schema: "public", table: "daily_meal_orders", filter: `chef_id=eq.${chefId}` }, () => loadPayouts())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chefId]);

  const pendingWithdraw = payouts.filter((p) => p.status === "pending").reduce((s, p) => s + p.amount, 0);

  const baseEarnings = useEarnings("chef", chefId, pendingWithdraw, paidPayouts);
  // Fold released 30-day plan earnings into available + lifetime
  const earnings = {
    ...baseEarnings,
    lifetime: baseEarnings.lifetime + planEarnings.released + planEarnings.held,
    available: Math.max(0, baseEarnings.available + planEarnings.released),
  };


  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!amt || amt < 100) return toast.error("Minimum withdrawal is ৳100");
    if (amt > earnings.available) return toast.error(`You only have ৳${earnings.available} available`);
    if (!bkash || bkash.length < 11) return toast.error("Enter a valid bKash number");
    setBusy(true);
    const { error } = await supabase.from("chef_payout_requests").insert({
      chef_id: chefId,
      amount: amt,
      bkash_number: bkash,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Withdrawal requested — admin will pay shortly");
    setAmount("");
    setOpen(false);
    loadPayouts();
  };

  return (
    <section className="bg-background rounded-2xl border border-border p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Wallet className="w-4 h-4 text-leaf" />
          <h2 className="font-display font-bold text-cocoa">Earnings</h2>
        </div>
        <Button size="sm" variant="outline" onClick={() => setOpen((o) => !o)} className="rounded-full text-xs">
          <ArrowDownToLine className="w-3.5 h-3.5 mr-1" />
          Withdraw
        </Button>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-cream/60 p-2.5 text-center">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Available</div>
          <div className="font-display font-black text-leaf text-lg leading-none mt-1">৳{earnings.available}</div>
        </div>
        <div className="rounded-xl bg-cream/60 p-2.5 text-center">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">This week</div>
          <div className="font-display font-black text-cocoa text-lg leading-none mt-1">৳{earnings.thisWeek}</div>
        </div>
        <div className="rounded-xl bg-cream/60 p-2.5 text-center">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Lifetime</div>
          <div className="font-display font-black text-cocoa text-lg leading-none mt-1">৳{earnings.lifetime}</div>
        </div>
      </div>

      {(planEarnings.released > 0 || planEarnings.held > 0) && (
        <div className="mt-3 rounded-xl border border-turmeric/30 bg-turmeric/10 p-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-cocoa">30 Day Plan earnings</span>
            <span className="text-[10px] text-cocoa/60 font-bold uppercase tracking-widest">{planEarnings.commissionPct}% kept</span>
          </div>
          <div className="mt-1 grid grid-cols-2 gap-2">
            <div className="rounded-md bg-card px-2 py-1.5">
              <div className="text-[10px] text-muted-foreground font-bold uppercase">Released</div>
              <div className="font-display font-black text-leaf">৳{planEarnings.released.toLocaleString()}</div>
            </div>
            <div className="rounded-md bg-card px-2 py-1.5">
              <div className="text-[10px] text-muted-foreground font-bold uppercase">Held (30d)</div>
              <div className="font-display font-black text-cocoa">৳{planEarnings.held.toLocaleString()}</div>
            </div>
          </div>
          <p className="text-[10px] text-cocoa/60 mt-1">Held funds release into Available when each plan&apos;s 30 days complete.</p>
        </div>
      )}


      {open && (
        <form onSubmit={submit} className="mt-3 space-y-2 border-t border-border pt-3">
          <div>
            <Label className="text-xs font-bold text-cocoa">Amount (৳)</Label>
            <Input
              type="number"
              min={100}
              max={earnings.available}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={`Up to ৳${earnings.available}`}
              className="mt-1 h-10 rounded-lg"
            />
          </div>
          <div>
            <Label className="text-xs font-bold text-cocoa">bKash number</Label>
            <Input
              value={bkash}
              onChange={(e) => setBkash(e.target.value)}
              placeholder="01XXXXXXXXX"
              className="mt-1 h-10 rounded-lg"
            />
          </div>
          <Button
            type="submit"
            disabled={busy || earnings.available < 100}
            className="w-full bg-leaf hover:bg-leaf/90 text-cream rounded-full"
          >
            {busy ? "Requesting…" : `Request ৳${amount || 0}`}
          </Button>
        </form>
      )}

      {earnings.recent.length > 0 && (
        <div className="mt-3 space-y-1.5 text-xs">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Recent earnings</div>
          {earnings.recent.slice(0, 6).map((e: EarningEntry) => (
            <div key={e.group_id} className="flex items-center justify-between rounded-lg bg-cream/40 px-2.5 py-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <TrendingUp className="w-3.5 h-3.5 text-leaf shrink-0" />
                <div className="min-w-0">
                  <div className="font-bold text-cocoa truncate">{e.customer_name}</div>
                  <div className="text-[10px] text-muted-foreground">
                    {new Date(e.created_at).toLocaleDateString()}
                  </div>
                </div>
              </div>
              <div className="font-display font-black text-leaf">+৳{e.amount}</div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
