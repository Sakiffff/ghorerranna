import { Cloud, CloudRain, Clock, MapPin, Sparkles } from "lucide-react";
import type { Quote } from "@/lib/delivery-pricing";

export function DeliveryQuoteCard({ quote, loading }: { quote: Quote | null; loading?: boolean }) {
  if (loading || !quote) {
    return (
      <div className="rounded-2xl border border-border/60 bg-cream/40 p-3 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <Clock className="w-4 h-4 animate-pulse" /> Calculating delivery…
        </span>
      </div>
    );
  }
  if (quote.outOfRange) {
    return (
      <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
        Outside our hyperlocal service area ({quote.etaText}). Try a closer chef.
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-3 space-y-1.5 text-sm">
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-leaf" /> Delivery fee
          <span className="text-[10px] font-semibold text-leaf bg-leaf/10 rounded-full px-2 py-0.5">
            {quote.bandLabel} · {quote.etaText}
          </span>
        </span>
        <span className="text-cocoa font-semibold">৳{quote.base}</span>
      </div>
      {quote.surgeFee > 0 && (
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-mango" /> Busy hour fee
            <span className="text-[10px] text-muted-foreground/80">{quote.surgeLabel}</span>
          </span>
          <span className="text-cocoa font-semibold">+৳{quote.surgeFee}</span>
        </div>
      )}
      {quote.weatherFee > 0 && (
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground flex items-center gap-1.5">
            {quote.weatherLevel === "heavy" ? (
              <CloudRain className="w-3.5 h-3.5 text-blue-500" />
            ) : (
              <Cloud className="w-3.5 h-3.5 text-blue-500" />
            )}
            Rain support fee
            <span className="text-[10px] text-muted-foreground/80">for rider safety</span>
          </span>
          <span className="text-cocoa font-semibold">+৳{quote.weatherFee}</span>
        </div>
      )}
    </div>
  );
}
