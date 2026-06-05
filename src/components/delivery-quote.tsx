import { Loader2, MapPin, Bike, BadgeCheck, Info } from "lucide-react";
import type { DeliveryQuote } from "@/lib/delivery.functions";

export function DeliveryQuoteCard({
  quote,
  loading,
  chefLabel,
}: {
  quote: DeliveryQuote | null;
  loading?: boolean;
  chefLabel?: string;
}) {
  // Show a clear "fetching from Pathao" skeleton while we resolve. We always
  // surface this even for own-rider chefs (it resolves instantly anyway).
  if (loading || !quote) {
    return (
      <div className="rounded-2xl border border-border/60 bg-card p-3 flex items-center gap-3">
        <div className="w-9 h-9 rounded-full bg-cream grid place-items-center text-leaf">
          <Loader2 className="w-4 h-4 animate-spin" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-xs text-muted-foreground">
            {chefLabel ? <strong className="text-cocoa font-semibold">{chefLabel}: </strong> : null}
            Fetching delivery charge from Pathao…
          </div>
        </div>
      </div>
    );
  }

  if (quote.mode === "unavailable") {
    return (
      <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive flex items-start gap-2">
        <Info className="w-4 h-4 mt-0.5 shrink-0" />
        <span>
          {chefLabel ? <strong>{chefLabel}: </strong> : null}
          Delivery unavailable — {quote.reason}.
        </span>
      </div>
    );
  }

  const isPathao = quote.mode === "pathao";
  const Icon = isPathao ? Bike : BadgeCheck;
  const subtitle = isPathao
    ? quote.surgeLabel
      ? `powered by Pathao · ${quote.surgeLabel}`
      : "powered by Pathao"
    : quote.label;

  return (
    <div className="rounded-2xl border border-border/60 bg-card p-3 flex items-center gap-3">
      <div className="w-9 h-9 rounded-full bg-cream grid place-items-center text-leaf shrink-0">
        <Icon className="w-4 h-4" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-display font-bold text-cocoa text-sm flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-leaf" />
          {chefLabel ? <span className="truncate">{chefLabel} · Delivery charge</span> : <span>Delivery charge</span>}
        </div>
        <div className="text-[11px] text-muted-foreground mt-0.5">{subtitle}</div>
      </div>
      <div className="text-right shrink-0">
        {quote.fee === 0 ? (
          <div className="font-display font-black text-leaf text-lg leading-none">FREE</div>
        ) : (
          <div className="font-display font-black text-cocoa text-lg leading-none">৳{quote.fee}</div>
        )}
      </div>
    </div>
  );
}
