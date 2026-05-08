import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Wallet, ArrowDownToLine, TrendingUp, TrendingDown } from "lucide-react";
import type { RiderRow } from "@/lib/data";
import { useWalletLedger } from "@/hooks/use-wallet-ledger";

type Payout = { id: string; amount: number; status: string; requested_at: string };

export function RiderWallet({ rider }: { rider: RiderRow }) {
  const wallet = useWalletLedger("rider", rider.id);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [amount, setAmount] = useState("");
  const [bkash, setBkash] = useState(rider.phone);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  const loadPayouts = async () => {
    const { data } = await supabase
      .from("rider_payouts")
      .select("id,amount,status,requested_at")
      .eq("rider_id", rider.id)
      .order("requested_at", { ascending: false });
    setPayouts((data ?? []) as Payout[]);
  };

  useEffect(() => {
    loadPayouts();
    const ch = supabase
      .channel(`rider-payouts-${rider.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rider_payouts", filter: `rider_id=eq.${rider.id}` },
        () => loadPayouts(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rider.id]);

  const pendingWithdraw = payouts
    .filter((p) => p.status === "pending")
    .reduce((s, p) => s + p.amount, 0);
  const available = Math.max(0, wallet.balance - pendingWithdraw);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!amt || amt < 50) return toast.error("Minimum withdrawal is ৳50");
    if (amt > available) return toast.error(`You only have ৳${available} available`);
    if (!bkash || bkash.length < 11) return toast.error("Enter a valid bKash number");
    setBusy(true);
    const { error } = await supabase.from("rider_payouts").insert({
      rider_id: rider.id,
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
    <section className="mb-6 bg-background rounded-2xl border border-border p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Wallet className="w-4 h-4 text-leaf" />
          <h2 className="font-display font-bold text-cocoa">Wallet</h2>
        </div>
        <Button size="sm" variant="outline" onClick={() => setOpen((o) => !o)} className="rounded-full text-xs">
          <ArrowDownToLine className="w-3.5 h-3.5 mr-1" />
          Withdraw
        </Button>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-cream/60 p-2.5 text-center">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Available</div>
          <div className="font-display font-black text-leaf text-lg leading-none mt-1">৳{available}</div>
        </div>
        <div className="rounded-xl bg-cream/60 p-2.5 text-center">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Pending</div>
          <div className="font-display font-black text-cocoa text-lg leading-none mt-1">৳{pendingWithdraw}</div>
        </div>
        <div className="rounded-xl bg-cream/60 p-2.5 text-center">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Earned</div>
          <div className="font-display font-black text-cocoa text-lg leading-none mt-1">৳{wallet.earned}</div>
        </div>
      </div>

      {open && (
        <form onSubmit={submit} className="mt-3 space-y-2 border-t border-border pt-3">
          <div>
            <Label className="text-xs font-bold text-cocoa">Amount (৳)</Label>
            <Input
              type="number"
              min={50}
              max={available}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={`Up to ৳${available}`}
              className="mt-1 h-10 rounded-lg"
            />
          </div>
          <div>
            <Label className="text-xs font-bold text-cocoa">bKash number</Label>
            <Input value={bkash} onChange={(e) => setBkash(e.target.value)} placeholder="01XXXXXXXXX" className="mt-1 h-10 rounded-lg" />
          </div>
          <Button type="submit" disabled={busy || available < 50} className="w-full bg-leaf hover:bg-leaf/90 text-cream rounded-full">
            {busy ? "Requesting…" : `Request ৳${amount || 0}`}
          </Button>
        </form>
      )}

      {wallet.entries.length > 0 && (
        <div className="mt-3 space-y-1.5 text-xs">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Recent activity</div>
          {wallet.entries.slice(0, 6).map((e) => (
            <div key={e.id} className="flex items-center justify-between rounded-lg bg-cream/40 px-2.5 py-1.5">
              <div className="flex items-center gap-2 min-w-0">
                {e.type === "credit" ? (
                  <TrendingUp className="w-3.5 h-3.5 text-leaf shrink-0" />
                ) : (
                  <TrendingDown className="w-3.5 h-3.5 text-destructive shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="font-bold text-cocoa truncate">{e.memo ?? e.category}</div>
                  <div className="text-[10px] text-muted-foreground">{new Date(e.created_at).toLocaleDateString()}</div>
                </div>
              </div>
              <div className={`font-display font-black ${e.type === "credit" ? "text-leaf" : "text-destructive"}`}>
                {e.type === "credit" ? "+" : "−"}৳{e.amount}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
