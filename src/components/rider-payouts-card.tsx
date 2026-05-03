import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";

type RiderPayout = {
  id: string;
  rider_id: string;
  amount: number;
  bkash_number: string;
  status: string;
  bkash_trx_id: string | null;
  requested_at: string;
  rider: { name: string; phone: string } | null;
};

export function RiderPayoutsCard({ adminId }: { adminId: string }) {
  const [rows, setRows] = useState<RiderPayout[]>([]);
  const [trx, setTrx] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = async () => {
    const { data } = await supabase
      .from("rider_payouts")
      .select("*, rider:riders(name, phone)")
      .order("requested_at", { ascending: false });
    setRows((data ?? []) as unknown as RiderPayout[]);
  };

  useEffect(() => {
    load();
    const ch = supabase
      .channel("admin-rider-payouts")
      .on("postgres_changes", { event: "*", schema: "public", table: "rider_payouts" }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, []);

  const update = async (id: string, status: "paid" | "rejected") => {
    setBusy(id);
    const { error } = await supabase
      .from("rider_payouts")
      .update({
        status,
        bkash_trx_id: status === "paid" ? trx[id]?.trim() || null : null,
        paid_by: status === "paid" ? adminId : null,
        paid_at: status === "paid" ? new Date().toISOString() : null,
      })
      .eq("id", id);
    setBusy(null);
    if (error) return toast.error(error.message);
    toast.success(status === "paid" ? "Marked as paid" : "Rejected");
    load();
  };

  const pending = rows.filter((r) => r.status === "pending");

  return (
    <Card className="p-0 overflow-hidden">
      <div className="p-4 border-b">
        <h3 className="font-semibold">Rider withdrawal requests</h3>
        <p className="text-xs text-muted-foreground">{pending.length} pending</p>
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Requested</TableHead>
              <TableHead>Rider</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>bKash</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>TrxID</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-6 text-muted-foreground">
                  No withdrawal requests yet.
                </TableCell>
              </TableRow>
            )}
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="text-xs">{new Date(r.requested_at).toLocaleString()}</TableCell>
                <TableCell>
                  <div className="font-medium">{r.rider?.name ?? "—"}</div>
                  <div className="text-xs text-muted-foreground font-mono">{r.rider?.phone}</div>
                </TableCell>
                <TableCell className="font-bold">৳{r.amount}</TableCell>
                <TableCell className="font-mono text-xs">{r.bkash_number}</TableCell>
                <TableCell>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      r.status === "paid"
                        ? "bg-leaf text-cream"
                        : r.status === "rejected"
                          ? "bg-destructive text-cream"
                          : "bg-mango text-cocoa"
                    }`}
                  >
                    {r.status}
                  </span>
                </TableCell>
                <TableCell className="font-mono text-xs">
                  {r.status === "pending" ? (
                    <Input
                      placeholder="TXN…"
                      className="h-8 text-xs"
                      value={trx[r.id] ?? ""}
                      onChange={(e) => setTrx((p) => ({ ...p, [r.id]: e.target.value }))}
                    />
                  ) : (
                    (r.bkash_trx_id ?? "—")
                  )}
                </TableCell>
                <TableCell className="text-right space-x-1">
                  {r.status === "pending" && (
                    <>
                      <Button size="sm" disabled={busy === r.id} onClick={() => update(r.id, "paid")}>
                        Mark paid
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy === r.id}
                        onClick={() => update(r.id, "rejected")}
                      >
                        Reject
                      </Button>
                    </>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Card>
  );
}
