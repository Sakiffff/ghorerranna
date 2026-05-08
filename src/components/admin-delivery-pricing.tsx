import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, Save, Settings2 } from "lucide-react";
import { getPricingConfig, updatePricingConfig } from "@/lib/delivery.functions";
import type { PricingConfig, FeeBand } from "@/lib/delivery-pricing";

type FormState = Omit<PricingConfig, "base_bands"> & { base_bands: FeeBand[] };

export function AdminDeliveryPricing() {
  const [state, setState] = useState<FormState | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getPricingConfig()
      .then((cfg) => setState(cfg))
      .finally(() => setLoading(false));
  }, []);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) =>
    setState((s) => (s ? { ...s, [k]: v } : s));

  const updateBand = (i: number, patch: Partial<FeeBand>) => {
    setState((s) =>
      s ? { ...s, base_bands: s.base_bands.map((b, idx) => (idx === i ? { ...b, ...patch } : b)) } : s,
    );
  };

  const save = async () => {
    if (!state) return;
    setSaving(true);
    try {
      await updatePricingConfig({
        data: {
          base_bands: state.base_bands,
          max_service_min: state.max_service_min,
          nearby_radius_km: state.nearby_radius_km,
          surge_cap: state.surge_cap,
          surge_busy: state.surge_busy,
          surge_very_busy: state.surge_very_busy,
          weather_light: state.weather_light,
          weather_medium: state.weather_medium,
          weather_heavy: state.weather_heavy,
          effort_bonus_mid: state.effort_bonus_mid,
          effort_bonus_long: state.effort_bonus_long,
          speed_bonus_max: state.speed_bonus_max,
          batch_bonus_per_extra: state.batch_bonus_per_extra,
        },
      });
      toast.success("Delivery pricing updated");
    } catch (e) {
      toast.error((e as Error).message ?? "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  if (loading || !state) {
    return (
      <Card className="p-6 flex items-center gap-2 text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading pricing config…
      </Card>
    );
  }

  const numField = (label: string, key: keyof FormState, step = 1) => (
    <div>
      <Label className="text-xs">{label}</Label>
      <Input
        type="number"
        step={step}
        value={state[key] as number}
        onChange={(e) => set(key, Number(e.target.value) as FormState[typeof key])}
      />
    </div>
  );

  return (
    <Card className="p-5 space-y-5">
      <div className="flex items-center gap-2">
        <Settings2 className="w-5 h-5 text-leaf" />
        <h3 className="font-display font-bold text-lg">Delivery pricing engine</h3>
      </div>

      <section>
        <h4 className="font-semibold text-sm mb-2">Base fee bands (by expected minutes)</h4>
        <div className="space-y-2">
          {state.base_bands.map((b, i) => (
            <div key={i} className="grid grid-cols-3 gap-2 items-end">
              <div>
                <Label className="text-xs">Label</Label>
                <Input value={b.label} onChange={(e) => updateBand(i, { label: e.target.value })} />
              </div>
              <div>
                <Label className="text-xs">Up to (min)</Label>
                <Input
                  type="number"
                  value={b.max_min}
                  onChange={(e) => updateBand(i, { max_min: Number(e.target.value) })}
                />
              </div>
              <div>
                <Label className="text-xs">Fee (৳)</Label>
                <Input
                  type="number"
                  value={b.fee}
                  onChange={(e) => updateBand(i, { fee: Number(e.target.value) })}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h4 className="font-semibold text-sm mb-2">Service area</h4>
        <div className="grid grid-cols-2 gap-3">
          {numField("Max service minutes", "max_service_min")}
          {numField("Nearby radius (km)", "nearby_radius_km", 0.5)}
        </div>
      </section>

      <section>
        <h4 className="font-semibold text-sm mb-2">Surge multipliers</h4>
        <div className="grid grid-cols-3 gap-3">
          {numField("Busy", "surge_busy", 0.05)}
          {numField("Very busy", "surge_very_busy", 0.05)}
          {numField("Cap", "surge_cap", 0.05)}
        </div>
      </section>

      <section>
        <h4 className="font-semibold text-sm mb-2">Rain support fee (৳)</h4>
        <div className="grid grid-cols-3 gap-3">
          {numField("Light", "weather_light")}
          {numField("Medium", "weather_medium")}
          {numField("Heavy", "weather_heavy")}
        </div>
      </section>

      <section>
        <h4 className="font-semibold text-sm mb-2">Rider compensation</h4>
        <div className="grid grid-cols-2 gap-3">
          {numField("Effort bonus 20–35 min (৳)", "effort_bonus_mid")}
          {numField("Effort bonus 35–50 min (৳)", "effort_bonus_long")}
          {numField("Speed bonus max (৳)", "speed_bonus_max")}
          {numField("Batch bonus per extra stop (৳)", "batch_bonus_per_extra")}
        </div>
      </section>

      <Button onClick={save} disabled={saving} className="gap-2">
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
        Save changes
      </Button>
    </Card>
  );
}
