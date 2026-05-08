import { Clock, MapPin, Sparkles, Moon, ShieldCheck, Info } from "lucide-react";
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
        Outside our 25 km service area ({quote.expectedKm.toFixed(1)} km). Please pick a closer chef.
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
            active={selected === o.type && o.eligible}
            onClick={() => o.eligible && onSelect?.(o.type)}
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
  const disabled = !option.eligible;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-disabled={disabled}
      className={`w-full text-left rounded-xl border-2 p-3 transition flex items-start gap-3 ${
        disabled
          ? "border-dashed border-border/70 bg-muted/30 cursor-not-allowed"
          : active
          ? "border-cocoa bg-cream shadow-sm"
          : "border-border hover:border-cocoa/40 bg-background"
      }`}
    >
      <span
        className={`text-2xl leading-none mt-0.5 ${disabled ? "grayscale opacity-50" : ""}`}
        aria-hidden
      >
        {option.emoji}
      </span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`font-display font-bold ${
              disabled ? "text-muted-foreground line-through decoration-muted-foreground/40" : "text-cocoa"
            }`}
          >
            {option.label}
          </span>
          {disabled ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground bg-muted/60 rounded-full px-2 py-0.5">
              Unavailable
            </span>
          ) : (
            <>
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
            </>
          )}
        </div>
        {disabled ? (
          <div className="text-[11px] text-muted-foreground mt-1 flex items-start gap-1.5 leading-snug">
            <Info className="w-3 h-3 mt-0.5 shrink-0" />
            <span>{option.ineligibleReason ?? "Not available for this distance."}</span>
          </div>
        ) : (
          <div className="text-[11px] text-muted-foreground flex items-center gap-2 flex-wrap">
            <span>{option.tagline}</span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3 h-3" /> ~{option.etaMin} min
            </span>
            {option.bigOrderBonus > 0 && <span>· large order +৳{option.bigOrderBonus}</span>}
          </div>
        )}
      </div>
      <div className="text-right shrink-0">
        {disabled ? (
          <div className="font-display font-semibold text-muted-foreground text-xs leading-tight">
            Not available
          </div>
        ) : (
          <div className="font-display font-black text-cocoa text-lg leading-none">৳{option.fee}</div>
        )}
      </div>
    </button>
  );
}
