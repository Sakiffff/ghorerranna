import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Wallet, ArrowDownToLine } from "lucide-react";
import type { RiderRow } from "@/lib/data";

type Payout = {
  id: string;
  amount: number;
  status: string;
  bkash_number: string;
  bkash_trx_id: string | null;
  admin_notes: string | null;
  requested_at: string;
  paid_at: string | null;
};

export function RiderWallet({ rider }: { rider: RiderRow }) {
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [lifetimeEarned, setLifetimeEarned] = useState(0);
  const [amount, setAmount] = useState("");
  const [bkash, setBkash] = useState(rider.phone);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  const load = async () => {
    const [p, g] = await Promise.all([
      supabase
        .from("rider_payouts")
        .select("*")
        .eq("rider_id", rider.id)
        .order("requested_at", { ascending: false }),
      supabase
        .from("order_groups")
        .select("order:orders(delivery_fee)")
        .eq("rider_id", rider.id)
        .eq("status", "Delivered"),
    ]);
    setPayouts((p.data ?? []) as Payout[]);
    const earned = (g.data ?? []).reduce(
      (s: number, r: { order: { delivery_fee: number } | null }) => s + (r.order?.delivery_fee ?? 0),
      0,
    );
    setLifetimeEarned(earned);
  };

  useEffect(() => {
    load();
    const ch = supabase
      .channel(`rider-payouts-${rider.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rider_payouts", filter: `rider_id=eq.${rider.id}` },
        () => load(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rider.id]);

  const paidOut = payouts.filter((p) => p.status === "paid").reduce((s, p) => s + p.amount, 0);
  const pending = payouts.filter((p) => p.status === "pending").reduce((s, p) => s + p.amount, 0);
  const available = Math.max(0, lifetimeEarned - paidOut - pending);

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
    load();
  };

  return (
    <section className="mb-6 bg-background rounded-2xl border border-border p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Wallet className="w-4 h-4 text-leaf" />
          <h2 className="font-display font-bold text-cocoa">Wallet</h2>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setOpen((o) => !o)}
          className="rounded-full text-xs"
        >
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
          <div className="font-display font-black text-cocoa text-lg leading-none mt-1">৳{pending}</div>
        </div>
        <div className="rounded-xl bg-cream/60 p-2.5 text-center">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Paid out</div>
          <div className="font-display font-black text-cocoa text-lg leading-none mt-1">৳{paidOut}</div>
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
            <Input
              value={bkash}
              onChange={(e) => setBkash(e.target.value)}
              placeholder="01XXXXXXXXX"
              className="mt-1 h-10 rounded-lg"
            />
          </div>
          <Button type="submit" disabled={busy || available < 50} className="w-full bg-leaf hover:bg-leaf/90 text-cream rounded-full">
            {busy ? "Requesting…" : `Request ৳${amount || 0}`}
          </Button>
        </form>
      )}

      {payouts.length > 0 && (
        <div className="mt-3 space-y-1.5 text-xs">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Recent</div>
          {payouts.slice(0, 5).map((p) => (
            <div key={p.id} className="flex items-center justify-between rounded-lg bg-cream/40 px-2.5 py-1.5">
              <div>
                <div className="font-bold text-cocoa">৳{p.amount}</div>
                <div className="text-[10px] text-muted-foreground">
                  {new Date(p.requested_at).toLocaleDateString()}
                </div>
              </div>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  p.status === "paid"
                    ? "bg-leaf text-cream"
                    : p.status === "rejected"
                      ? "bg-destructive text-cream"
                      : "bg-mango text-cocoa"
                }`}
              >
                {p.status}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
