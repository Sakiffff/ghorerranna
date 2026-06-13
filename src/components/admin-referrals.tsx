import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, Gift, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  adminListReferrers,
  adminListReferredFor,
  adminMarkRewarded,
  adminOverrideReferral,
} from "@/lib/referrals.functions";

export function AdminReferrals() {
  const fetchReferrers = useServerFn(adminListReferrers);
  const referrers = useQuery({ queryKey: ["admin-referrers"], queryFn: () => fetchReferrers() });
  const [openId, setOpenId] = useState<string | null>(null);

  if (referrers.isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground p-6">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading referrals…
      </div>
    );
  }
  const rows = referrers.data ?? [];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="px-4 py-3 border-b border-border flex items-center gap-2">
          <Gift className="w-4 h-4 text-leaf" />
          <h3 className="font-bold">Referrers</h3>
          <span className="text-xs text-muted-foreground">{rows.length} chefs have referred someone</span>
        </div>
        {rows.length === 0 ? (
          <div className="px-4 py-6 text-sm text-muted-foreground">No referrals yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  <th className="text-left px-3 py-2 font-semibold">Referrer</th>
                  <th className="text-left px-3 py-2 font-semibold">Kitchen</th>
                  <th className="text-right px-3 py-2 font-semibold">Total</th>
                  <th className="text-right px-3 py-2 font-semibold">Valid</th>
                  <th className="text-left px-3 py-2 font-semibold">Reward</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <ReferrerRow
                    key={r.id}
                    row={r}
                    open={openId === r.id}
                    onToggle={() => setOpenId(openId === r.id ? null : r.id)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AdminReferralOverride allReferrers={rows} />
    </div>
  );
}

function ReferrerRow({
  row,
  open,
  onToggle,
}: {
  row: { id: string; name: string; code: string; totalReferred: number; validReferred: number; rewardStatus: "pending" | "eligible" | "rewarded" };
  open: boolean;
  onToggle: () => void;
}) {
  const qc = useQueryClient();
  const fetchBreakdown = useServerFn(adminListReferredFor);
  const mark = useServerFn(adminMarkRewarded);
  const [marking, setMarking] = useState(false);

  const breakdown = useQuery({
    queryKey: ["admin-referred-for", row.id],
    queryFn: () => fetchBreakdown({ data: { chefId: row.id } }),
    enabled: open,
  });

  const onMark = async () => {
    setMarking(true);
    try {
      await mark({ data: { chefId: row.id } });
      toast.success("Marked as rewarded");
      qc.invalidateQueries({ queryKey: ["admin-referrers"] });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setMarking(false);
    }
  };

  const badge =
    row.rewardStatus === "rewarded"
      ? "bg-cocoa text-cream"
      : row.rewardStatus === "eligible"
      ? "bg-leaf text-cream"
      : "bg-muted text-muted-foreground";

  return (
    <>
      <tr className="hover:bg-muted/30">
        <td className="px-3 py-2 font-semibold">{row.name}</td>
        <td className="px-3 py-2 font-mono text-xs">{row.code}</td>
        <td className="px-3 py-2 text-right">{row.totalReferred}</td>
        <td className="px-3 py-2 text-right font-bold">{row.validReferred}</td>
        <td className="px-3 py-2">
          <span className={`text-[10px] font-bold rounded-full px-2 py-0.5 ${badge}`}>
            {row.rewardStatus}
          </span>
        </td>
        <td className="px-3 py-2 text-right whitespace-nowrap">
          {row.rewardStatus === "eligible" && (
            <Button size="sm" variant="outline" onClick={onMark} disabled={marking} className="mr-2">
              {marking ? <Loader2 className="w-3 h-3 animate-spin" /> : "Mark rewarded"}
            </Button>
          )}
          <button
            type="button"
            onClick={onToggle}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            {open ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            Details
          </button>
        </td>
      </tr>
      {open && (
        <tr>
          <td colSpan={6} className="px-3 py-3 bg-muted/20">
            {breakdown.isLoading ? (
              <div className="text-xs text-muted-foreground flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading breakdown…
              </div>
            ) : (
              <table className="w-full text-xs">
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="text-left py-1">Referred Chef</th>
                    <th className="text-left py-1">Profile</th>
                    <th className="text-left py-1">Verified</th>
                    <th className="text-left py-1">Valid?</th>
                  </tr>
                </thead>
                <tbody>
                  {(breakdown.data ?? []).map((c) => (
                    <tr key={c.id} className="border-t border-border">
                      <td className="py-1.5">{c.name}</td>
                      <td className="py-1.5">{c.profile_done ? "✅" : "❌"}</td>
                      <td className="py-1.5">{c.verified ? "✅" : "❌"}</td>
                      <td className="py-1.5 font-bold">{c.valid ? "✅" : "❌"}</td>
                    </tr>
                  ))}
                  {(breakdown.data ?? []).length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-2 text-muted-foreground">No referrals yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </td>
        </tr>
      )}
    </>
  );
}

function AdminReferralOverride({ allReferrers }: { allReferrers: Array<{ id: string; name: string; code: string }> }) {
  const qc = useQueryClient();
  const override = useServerFn(adminOverrideReferral);
  const [chefId, setChefId] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!chefId.trim()) {
      toast.error("Enter the referred chef's ID");
      return;
    }
    let referrerChefId: string | null = null;
    if (code.trim()) {
      const match = allReferrers.find((r) => r.code.toUpperCase() === code.trim().toUpperCase());
      if (!match) {
        // try fetching by name match
        toast.error("Referrer code not found in current list");
        return;
      }
      referrerChefId = match.id;
    }
    setBusy(true);
    try {
      await override({ data: { chefId: chefId.trim(), referrerChefId } });
      toast.success("Referral updated");
      setChefId("");
      setCode("");
      qc.invalidateQueries({ queryKey: ["admin-referrers"] });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <h3 className="font-bold mb-1">Override referral</h3>
      <p className="text-xs text-muted-foreground mb-3">
        Manually attribute a chef to a referrer. Leave the code blank to clear the referrer.
      </p>
      <div className="grid sm:grid-cols-[1fr_auto_auto] gap-2">
        <Input
          placeholder="Referred chef ID (uuid)"
          value={chefId}
          onChange={(e) => setChefId(e.target.value)}
        />
        <Input
          placeholder="Referrer code (e.g. RA1)"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="sm:w-44"
        />
        <Button onClick={submit} disabled={busy}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : "Apply"}
        </Button>
      </div>
    </div>
  );
}
