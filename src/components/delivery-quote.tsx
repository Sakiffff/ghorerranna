import { Clock, MapPin, Sparkles, Moon, ShieldCheck } from "lucide-react";
import type { Quote, RiderOption, RiderType } from "@/lib/delivery-pricing";

export function DeliveryQuoteCard({
  quote,
  loading,
  selected,
  onSelect,
  chefLabel,
}: {
  quote: Quote | null;
  loading?: boolean;
  selected?: RiderType;
  onSelect?: (type: RiderType) => void;
  chefLabel?: string;
}) {
  if (loading || !quote) {
    return (
      <div className="rounded-2xl border border-border/60 bg-cream/40 p-3 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <Clock className="w-4 h-4 animate-pulse" /> Calculating delivery options…
        </span>
      </div>
    );
  }
  if (quote.outOfRange) {
    return (
      <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
        {chefLabel ? <strong>{chefLabel}: </strong> : null}
        Outside our 25km service area ({quote.expectedKm.toFixed(1)} km). Please pick a closer chef.
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-3 space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-leaf" />
          {chefLabel ? <strong className="text-cocoa font-semibold">{chefLabel}</strong> : "Delivery"}
          <span className="text-muted-foreground/80">· {quote.expectedKm.toFixed(1)} km</span>
        </span>
      </div>
      <div className="grid gap-2">
        {quote.options.map((o) => (
          <OptionCard
            key={o.type}
            option={o}
            active={selected === o.type}
            onClick={() => onSelect?.(o.type)}
          />
        ))}
      </div>
    </div>
  );
}

function OptionCard({
  option,
  active,
  onClick,
}: {
  option: RiderOption;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full text-left rounded-xl border-2 p-3 transition flex items-center gap-3 ${
        active
          ? "border-cocoa bg-cream shadow-sm"
          : "border-border hover:border-cocoa/40 bg-background"
      }`}
    >
      <span className="text-2xl leading-none" aria-hidden>
        {option.emoji}
      </span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-display font-bold text-cocoa">{option.label}</span>
          {option.surgeBonus > 0 && (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-mango bg-mango/10 rounded-full px-2 py-0.5">
              {option.surgeLabel === "Late night" ? (
                <Moon className="w-3 h-3" />
              ) : (
                <Sparkles className="w-3 h-3" />
              )}
              {option.surgeLabel} +৳{option.surgeBonus}
            </span>
          )}
          {option.floorApplied && (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-leaf bg-leaf/10 rounded-full px-2 py-0.5">
              <ShieldCheck className="w-3 h-3" /> Fair pay
            </span>
          )}
        </div>
        <div className="text-[11px] text-muted-foreground flex items-center gap-2">
          <span>{option.tagline}</span>
          <span>·</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3 h-3" /> ~{option.etaMin} min
          </span>
          {option.bigOrderBonus > 0 && <span>· large order +৳{option.bigOrderBonus}</span>}
        </div>
      </div>
      <div className="text-right">
        <div className="font-display font-black text-cocoa text-lg leading-none">৳{option.fee}</div>
      </div>
    </button>
  );
}
