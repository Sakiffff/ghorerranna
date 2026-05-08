import { Card } from "@/components/ui/card";
import { Settings2 } from "lucide-react";
import { RIDER_RULES, RIDER_ORDER, RIDESHARE_PER_KM, SCOOTER_FLOOR_PCT, BIG_ORDER_THRESHOLD, BIG_ORDER_BONUS } from "@/lib/delivery-pricing";

export function AdminDeliveryPricing() {
  return (
    <Card className="p-5 space-y-4">
      <div className="flex items-center gap-2">
        <Settings2 className="w-5 h-5 text-leaf" />
        <h3 className="font-display font-bold text-lg">Delivery pricing engine</h3>
      </div>
      <p className="text-sm text-muted-foreground">
        Hyperlocal three-tier model. Eligible options shown to the customer based on distance.
      </p>
      <div className="grid gap-3">
        {RIDER_ORDER.map((t) => {
          const r = RIDER_RULES[t];
          return (
            <div key={t} className="rounded-xl border border-border/60 p-3 flex items-start gap-3">
              <span className="text-2xl">{r.emoji}</span>
              <div className="flex-1 text-sm">
                <div className="font-display font-bold text-cocoa">{r.label}</div>
                <div className="text-xs text-muted-foreground">{r.tagline}</div>
                <ul className="mt-1 text-xs text-muted-foreground space-y-0.5">
                  <li>Max distance: <strong>{r.maxKm} km</strong></li>
                  <li>Fee: <strong>৳{r.base}</strong> base + <strong>৳{r.perKm}/km</strong></li>
                  <li>Speed: ~{r.speedKmh} km/h (+5 min prep)</li>
                  <li>Peak bonus +৳{r.peakBonus} · Late-night bonus +৳{r.lateBonus}</li>
                </ul>
              </div>
            </div>
          );
        })}
      </div>
      <div className="text-xs text-muted-foreground space-y-1 border-t pt-3">
        <div>Peak hours: 12–2pm and 7–9pm. Late night: 9pm–12am.</div>
        <div>
          Scooter fair-pay floor: at least {Math.round(SCOOTER_FLOOR_PCT * 100)}% of rideshare baseline (~৳{RIDESHARE_PER_KM}/km).
        </div>
        <div>Large order bonus: +৳{BIG_ORDER_BONUS} when order ≥ ৳{BIG_ORDER_THRESHOLD}.</div>
      </div>
    </Card>
  );
}
