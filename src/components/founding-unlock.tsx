import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Copy, Share2, Trophy, Sparkles, Check, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getMyFoundingStatus, claimFoundingRank, type FoundingStatus } from "@/lib/founding.functions";

export function useFoundingStatus(enabled = true) {
  const fetchStatus = useServerFn(getMyFoundingStatus);
  return useQuery({
    queryKey: ["founding-status"],
    queryFn: () => fetchStatus(),
    enabled,
    staleTime: 5_000,
    refetchOnWindowFocus: true,
  });
}

function ProgressDots({ count, required }: { count: number; required: number }) {
  return (
    <div className="flex items-center justify-center gap-2">
      {Array.from({ length: required }).map((_, i) => {
        const filled = i < count;
        return (
          <div
            key={i}
            className={`w-9 h-9 rounded-full flex items-center justify-center font-black text-sm transition-all ${
              filled
                ? "bg-gradient-to-br from-turmeric to-mango text-cocoa shadow-md shadow-mango/40 scale-105"
                : "bg-cocoa/10 text-cocoa/40"
            }`}
          >
            {filled ? <Check className="w-4 h-4" strokeWidth={3} /> : i + 1}
          </div>
        );
      })}
    </div>
  );
}

function PerksList() {
  return (
    <ul className="space-y-2 text-sm text-cocoa/80">
      {[
        <>
          <strong className="text-cocoa">0% commission for life</strong> — we normally keep 15%, you keep all of it.
        </>,
        <>Your dishes <strong className="text-cocoa">appear before non-founding chefs</strong> in search and home feed.</>,
        <>Customers <strong className="text-cocoa">trust founding chefs more</strong> — typically 2× more likely to order.</>,
        <>Permanent <strong className="text-cocoa">#1–#20 ranking</strong>, badge on your profile, recognised for life.</>,
      ].map((line, i) => (
        <li key={i} className="flex gap-2.5">
          <span className="mt-1 w-1.5 h-1.5 rounded-full bg-mango shrink-0" />
          <span className="leading-relaxed">{line}</span>
        </li>
      ))}
    </ul>
  );
}

export function FoundingShareCard({
  status,
  onClose,
  variant = "modal",
}: {
  status: FoundingStatus;
  onClose?: () => void;
  variant?: "modal" | "inline";
}) {
  const qc = useQueryClient();
  const claim = useServerFn(claimFoundingRank);
  const [claiming, setClaiming] = useState(false);

  const shareUrl = status.shareUrl ?? "";
  const shareText = useMemo(
    () =>
      `I just opened my home kitchen on Ghorer Ranna 🍛 Check it out — order real home-cooked meals near you: ${shareUrl}`,
    [shareUrl],
  );

  // Auto-claim when threshold is reached.
  useEffect(() => {
    if (!status.unlocked && status.shareCount >= status.required && !status.capReached && !claiming) {
      void (async () => {
        setClaiming(true);
        try {
          await claim({ data: {} });
          await qc.invalidateQueries({ queryKey: ["founding-status"] });
        } catch {
          /* show as inline error via refetch */
        } finally {
          setClaiming(false);
        }
      })();
    }
  }, [status.shareCount, status.required, status.unlocked, status.capReached, claim, qc, claiming]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Link copied — paste it in WhatsApp, anywhere!");
    } catch {
      toast.error("Couldn't copy. Long-press the link to copy manually.");
    }
  };

  const handleShare = async () => {
    if (typeof navigator !== "undefined" && (navigator as Navigator & { share?: unknown }).share) {
      try {
        await (navigator as Navigator & { share: (d: { title: string; text: string; url: string }) => Promise<void> }).share({
          title: "Ghorer Ranna — home-cooked food",
          text: shareText,
          url: shareUrl,
        });
        // Refresh status shortly after — visits land server-side.
        setTimeout(() => qc.invalidateQueries({ queryKey: ["founding-status"] }), 1500);
        return;
      } catch {
        /* user cancelled — fall through */
      }
    }
    const wa = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    window.open(wa, "_blank", "noopener,noreferrer");
    setTimeout(() => qc.invalidateQueries({ queryKey: ["founding-status"] }), 2500);
  };

  if (status.unlocked && status.rank) {
    return (
      <UnlockedCelebrate rank={status.rank} variant={variant} onClose={onClose} />
    );
  }

  if (status.capReached) {
    return (
      <div className="p-6 text-center space-y-3">
        <h3 className="font-display font-black text-2xl text-cocoa">All 20 spots taken</h3>
        <p className="text-sm text-cocoa/70">
          The founding chef cohort is now closed. You'll still rank highly as one of our earliest kitchens — thank you for joining!
        </p>
        {onClose && (
          <button onClick={onClose} className="mt-2 px-5 py-2.5 rounded-full bg-cocoa text-cream font-bold text-sm">
            Got it
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden">
      {/* Warm glow background */}
      <div className="absolute inset-0 bg-gradient-to-br from-mango/15 via-turmeric/10 to-transparent pointer-events-none" />
      <div className="absolute -top-20 -right-20 w-60 h-60 rounded-full bg-mango/25 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-16 w-56 h-56 rounded-full bg-turmeric/20 blur-3xl pointer-events-none" />

      <div className="relative p-4 sm:p-6 space-y-5">
        <div className="text-center space-y-2.5 pr-8">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-cocoa text-cream px-3 py-1 text-[10px] font-black uppercase tracking-widest">
            <Sparkles className="w-3 h-3 text-mango" />
            Your kitchen is live
          </div>
          <h2 className="font-display font-black text-xl sm:text-2xl text-cocoa leading-[1.15] text-balance">
            Unlock your{" "}
            <span className="italic whitespace-nowrap inline-block px-2 py-0.5 rounded-md bg-gradient-to-r from-yellow-200 via-yellow-400 to-amber-500 text-cocoa shadow-md shadow-amber-500/40">
              Founding&nbsp;Chef
            </span>{" "}
            badge
          </h2>
          <p className="text-xs text-cocoa/70 max-w-sm mx-auto leading-relaxed">
            Share your kitchen link with {status.required} different people. When {status.required} unique people open it, your badge unlocks automatically.
          </p>
        </div>


        <ProgressDots count={Math.min(status.shareCount, status.required)} required={status.required} />

        <div className="text-center text-xs font-bold text-cocoa/80">
          {status.remaining > 0
            ? `${status.remaining} more ${status.remaining === 1 ? "person" : "people"} to unlock`
            : claiming
              ? "Unlocking…"
              : "Unlocking your badge…"}
        </div>

        <div className="bg-white/70 backdrop-blur rounded-2xl border border-mango/30 p-3 space-y-2">
          <div className="text-[10px] font-bold uppercase tracking-widest text-cocoa/60">Your share link</div>
          <div className="flex items-center gap-2">
            <code className="flex-1 text-xs text-cocoa font-mono truncate bg-cream/60 px-2.5 py-2 rounded-lg">
              {shareUrl}
            </code>
            <button
              onClick={copyLink}
              className="shrink-0 p-2.5 rounded-lg bg-cocoa text-cream hover:bg-cocoa/90 active:scale-95 transition"
              aria-label="Copy link"
            >
              <Copy className="w-4 h-4" />
            </button>
          </div>
        </div>

        <button
          onClick={handleShare}
          className="w-full inline-flex items-center justify-center gap-2 bg-gradient-to-r from-cocoa to-cocoa/90 text-cream font-black px-6 py-4 rounded-full shadow-lg shadow-cocoa/25 hover:shadow-xl active:scale-[0.98] transition-all"
        >
          <Share2 className="w-4 h-4" />
          {status.remaining === status.required
            ? `Share to ${status.required} people`
            : `Share to ${status.remaining} more ${status.remaining === 1 ? "person" : "people"}`}
        </button>

        <div className="bg-cream/70 rounded-2xl p-4 space-y-2.5">
          <div className="text-xs font-black uppercase tracking-wider text-cocoa/80">
            Why this matters
          </div>
          <PerksList />
        </div>

        <p className="text-[10px] text-cocoa/50 text-center leading-relaxed">
          Only unique visits count — tapping the share button 4 times from your own phone won't unlock it. Real people opening your link will.
        </p>

        {onClose && (
          <button
            onClick={onClose}
            className="block mx-auto text-xs text-cocoa/60 hover:text-cocoa underline underline-offset-2"
          >
            I'll do this later
          </button>
        )}
      </div>
    </div>
  );
}

function UnlockedCelebrate({ rank, variant, onClose }: { rank: number; variant: "modal" | "inline"; onClose?: () => void }) {
  return (
    <div className="relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-mango via-turmeric to-amber-500 pointer-events-none" />
      <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-cream/30 blur-3xl pointer-events-none" />
      <div className="relative p-6 sm:p-8 text-center space-y-4">
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-cocoa text-mango shadow-2xl shadow-cocoa/40">
          <Trophy className="w-10 h-10" strokeWidth={2.5} />
        </div>
        <div>
          <div className="text-xs font-black uppercase tracking-widest text-cocoa/70">Unlocked for life</div>
          <h2 className="font-display font-black text-3xl sm:text-4xl text-cocoa leading-tight mt-1">
            You're Founding Chef #{rank}
          </h2>
        </div>
        <div className="bg-cream/85 rounded-2xl p-4 text-left max-w-sm mx-auto">
          <div className="text-xs font-black uppercase tracking-wider text-cocoa/80 mb-2">
            What you get, forever
          </div>
          <PerksList />
        </div>
        {variant === "modal" && onClose && (
          <button
            onClick={onClose}
            className="px-6 py-3 rounded-full bg-cocoa text-cream font-black text-sm shadow-lg shadow-cocoa/30 hover:bg-cocoa/90 active:scale-95 transition"
          >
            Let's cook 🎉
          </button>
        )}
      </div>
    </div>
  );
}

export function FoundingUnlockModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const { data: status } = useFoundingStatus(open);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="p-0 w-[calc(100vw-1.5rem)] max-w-md overflow-hidden border-mango/40 [&>button]:hidden rounded-3xl max-h-[92vh] overflow-y-auto"
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Unlock your Founding Chef badge</DialogTitle>
        </DialogHeader>
        <button
          onClick={() => onOpenChange(false)}
          className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-cocoa/10 hover:bg-cocoa/20 flex items-center justify-center text-cocoa transition"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
        {status ? (
          <FoundingShareCard status={status} onClose={() => onOpenChange(false)} />
        ) : (
          <div className="p-10 text-center text-sm text-cocoa/60">Loading…</div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * Compact banner used on the chef dashboard. Hidden once unlocked.
 */
export function FoundingShareBanner({ onOpenFull }: { onOpenFull: () => void }) {
  const { data: status } = useFoundingStatus(true);
  if (!status || !status.hasChef || status.unlocked || status.capReached) return null;

  return (
    <button
      onClick={onOpenFull}
      className="w-full text-left relative overflow-hidden rounded-2xl bg-gradient-to-r from-mango via-turmeric to-mango/90 p-4 shadow-md shadow-mango/30 hover:shadow-lg transition group"
    >
      <div className="absolute -top-8 -right-8 w-32 h-32 rounded-full bg-cream/20 blur-2xl pointer-events-none" />
      <div className="relative flex items-center gap-3">
        <div className="w-11 h-11 rounded-full bg-cocoa flex items-center justify-center shrink-0 text-mango">
          <Trophy className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[10px] font-black uppercase tracking-widest text-cocoa/80">
            Founding chef badge
          </div>
          <div className="font-display font-black text-cocoa text-base sm:text-lg leading-tight truncate">
            Share to {status.remaining} more {status.remaining === 1 ? "person" : "people"} to unlock
          </div>
        </div>
        <div className="text-cocoa font-black text-sm shrink-0 group-hover:translate-x-0.5 transition">
          Open →
        </div>
      </div>
    </button>
  );
}
