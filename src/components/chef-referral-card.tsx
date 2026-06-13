import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Copy, Gift, Share2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { getMyReferralStats, listMyReferredChefs, REFERRAL_GOAL } from "@/lib/referrals.functions";

export function ChefReferralCard() {
  const fetchStats = useServerFn(getMyReferralStats);
  const fetchList = useServerFn(listMyReferredChefs);
  const [showList, setShowList] = useState(false);

  const stats = useQuery({ queryKey: ["referral-stats"], queryFn: () => fetchStats() });
  const list = useQuery({ queryKey: ["referral-list"], queryFn: () => fetchList(), enabled: showList });

  useEffect(() => {
    // noop — query handles refetch on mount
  }, []);

  if (stats.isLoading) {
    return (
      <div className="mt-4 rounded-2xl border border-border bg-card p-4 flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading your referral code…
      </div>
    );
  }
  const s = stats.data;
  if (!s) return null;

  const pct = Math.min(100, Math.round((s.validCount / REFERRAL_GOAL) * 100));
  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied`);
    } catch {
      toast.error("Copy failed");
    }
  };
  const share = async () => {
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await (navigator as Navigator & { share: (d: ShareData) => Promise<void> }).share({
          title: "Join GhorerRanna as a Home Chef",
          text: `Use my code ${s.code} to sign up`,
          url: s.link,
        });
        return;
      } catch {
        /* fall through */
      }
    }
    copy(s.link, "Link");
  };

  return (
    <div className="mt-4 rounded-2xl border border-border bg-gradient-to-br from-mango/20 via-cream to-leaf/10 p-4">
      <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-cocoa/70 font-bold">
        <Gift className="w-3.5 h-3.5 text-leaf" /> My Referral Code
      </div>

      <div className="mt-2 flex items-center gap-2">
        <div className="font-display font-black text-2xl text-cocoa tracking-wide">{s.code || "—"}</div>
        <button
          type="button"
          onClick={() => copy(s.code, "Code")}
          className="w-8 h-8 grid place-items-center rounded-full bg-background border border-border text-cocoa active:scale-95"
          aria-label="Copy code"
        >
          <Copy className="w-3.5 h-3.5" />
        </button>
        {s.rewardStatus === "eligible" && (
          <span className="ml-auto text-[10px] font-bold bg-leaf text-cream rounded-full px-2 py-0.5">Reward eligible</span>
        )}
        {s.rewardStatus === "rewarded" && (
          <span className="ml-auto text-[10px] font-bold bg-cocoa text-cream rounded-full px-2 py-0.5">Rewarded ✓</span>
        )}
      </div>

      <div className="mt-3 rounded-xl bg-background border border-border px-3 py-2 flex items-center gap-2">
        <span className="text-[11px] text-muted-foreground truncate flex-1">{s.link}</span>
        <button
          type="button"
          onClick={() => copy(s.link, "Link")}
          className="text-[11px] font-bold text-leaf hover:underline shrink-0"
        >
          Copy
        </button>
        <button
          type="button"
          onClick={share}
          className="w-7 h-7 grid place-items-center rounded-full bg-leaf text-cream active:scale-95 shrink-0"
          aria-label="Share"
        >
          <Share2 className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-xs text-cocoa">
          <span className="font-bold">{s.validCount} / {REFERRAL_GOAL} Chefs Referred</span>
          <span className="text-muted-foreground">{s.totalCount} total signups</span>
        </div>
        <Progress value={pct} className="h-2 mt-1.5" />
      </div>

      <p className="mt-3 text-xs text-cocoa/80">
        Refer {REFERRAL_GOAL} chefs and earn an exclusive Aarong gift from GhorerRanna 🎁
      </p>

      <Button
        type="button"
        variant="outline"
        size="sm"
        className="mt-3 w-full rounded-full"
        onClick={() => setShowList((v) => !v)}
      >
        {showList ? "Hide" : "See"} my referred chefs
      </Button>

      {showList && (
        <div className="mt-3 rounded-xl border border-border bg-background divide-y divide-border text-xs">
          {list.isLoading && (
            <div className="px-3 py-3 text-muted-foreground flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading…
            </div>
          )}
          {!list.isLoading && (list.data ?? []).length === 0 && (
            <div className="px-3 py-3 text-muted-foreground">No referrals yet. Share your code!</div>
          )}
          {(list.data ?? []).map((r) => (
            <div key={r.id} className="px-3 py-2 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-cocoa truncate">{r.name}</div>
                <div className="text-[10px] text-muted-foreground">
                  Profile {r.profile_done ? "✅" : "❌"} · Verified {r.verified ? "✅" : "❌"}
                </div>
              </div>
              <span className={`text-[10px] font-bold rounded-full px-2 py-0.5 ${r.valid ? "bg-leaf text-cream" : "bg-muted text-muted-foreground"}`}>
                {r.valid ? "Valid" : "Pending"}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
