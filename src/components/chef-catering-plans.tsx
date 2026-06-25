import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

type Dish = { id: string; name: string };
type CateringCfg = { dish_id: string; enabled: boolean; min_guests: number | null; max_guests: number | null; notice_hours: number | null; price_per_person: number | null; description: string | null };
type PlanCfg = { dish_id: string; enabled: boolean; meal_types: string[]; days_of_week: number[]; delivery_times: string[]; min_duration_days: number | null; max_subscribers: number | null; daily_capacity: number | null; delivery_areas: string[]; price_per_meal: number | null; notes: string | null };

const DAYS = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const MEALS = ["Breakfast","Lunch","Dinner"];

export function ChefCateringPlans({ chefId }: { chefId: string }) {
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [cat, setCat] = useState<Record<string, CateringCfg>>({});
  const [plan, setPlan] = useState<Record<string, PlanCfg>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const [{ data: d }, { data: cc }, { data: pc }] = await Promise.all([
        supabase.from("dishes").select("id,name").eq("chef_id", chefId).order("name"),
        supabase.from("chef_catering_config").select("*").eq("chef_id", chefId),
        supabase.from("chef_meal_plan_config").select("*").eq("chef_id", chefId),
      ]);
      if (!active) return;
      setDishes(d ?? []);
      const cm: Record<string, CateringCfg> = {};
      for (const r of cc ?? []) cm[r.dish_id] = r as CateringCfg;
      const pm: Record<string, PlanCfg> = {};
      for (const r of pc ?? []) pm[r.dish_id] = r as PlanCfg;
      setCat(cm); setPlan(pm);
      setLoading(false);
    })();
    return () => { active = false; };
  }, [chefId]);

  async function saveCatering(dishId: string) {
    setSaving(dishId + ":cat");
    const cur = cat[dishId] ?? emptyCat(dishId);
    const { error } = await supabase.from("chef_catering_config").upsert({
      chef_id: chefId, dish_id: dishId,
      enabled: cur.enabled, min_guests: cur.min_guests, max_guests: cur.max_guests,
      notice_hours: cur.notice_hours, price_per_person: cur.price_per_person, description: cur.description,
    }, { onConflict: "dish_id" });
    setSaving(null);
    if (error) toast.error(error.message); else toast.success("Catering saved");
  }
  async function savePlan(dishId: string) {
    setSaving(dishId + ":plan");
    const cur = plan[dishId] ?? emptyPlan(dishId);
    const { error } = await supabase.from("chef_meal_plan_config").upsert({
      chef_id: chefId, dish_id: dishId,
      enabled: cur.enabled, meal_types: cur.meal_types, days_of_week: cur.days_of_week,
      delivery_times: cur.delivery_times, min_duration_days: cur.min_duration_days,
      max_subscribers: cur.max_subscribers, daily_capacity: cur.daily_capacity,
      delivery_areas: cur.delivery_areas, price_per_meal: cur.price_per_meal, notes: cur.notes,
    }, { onConflict: "dish_id" });
    setSaving(null);
    if (error) toast.error(error.message); else toast.success("Meal plan saved");
  }

  if (loading) return <div className="p-4"><Loader2 className="w-5 h-5 animate-spin" /></div>;
  if (dishes.length === 0) return <p className="text-sm text-muted-foreground p-4">Add dishes first to offer catering or meal plans.</p>;

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">Toggle which dishes you want to offer for events (catering) or recurring daily plans. Customers will see these in the Catering tab.</p>
      {dishes.map(dish => {
        const c = cat[dish.id] ?? emptyCat(dish.id);
        const p = plan[dish.id] ?? emptyPlan(dish.id);
        return (
          <article key={dish.id} className="rounded-xl border bg-card p-4 space-y-3">
            <h4 className="font-bold">{dish.name}</h4>

            <div className="rounded-lg border border-cocoa/10 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm">Available for Catering</span>
                <Switch checked={c.enabled} onCheckedChange={v => setCat(s => ({ ...s, [dish.id]: { ...c, enabled: v } }))} />
              </div>
              {c.enabled && (
                <div className="grid grid-cols-2 gap-2">
                  <NumField label="Min guests" value={c.min_guests} onChange={v => setCat(s => ({ ...s, [dish.id]: { ...c, min_guests: v } }))} />
                  <NumField label="Max guests" value={c.max_guests} onChange={v => setCat(s => ({ ...s, [dish.id]: { ...c, max_guests: v } }))} />
                  <NumField label="Notice (hours)" value={c.notice_hours} onChange={v => setCat(s => ({ ...s, [dish.id]: { ...c, notice_hours: v } }))} />
                  <NumField label="৳ / person" value={c.price_per_person} onChange={v => setCat(s => ({ ...s, [dish.id]: { ...c, price_per_person: v } }))} />
                  <div className="col-span-2">
                    <Label className="text-xs">Catering description</Label>
                    <Textarea rows={2} value={c.description ?? ""} onChange={e => setCat(s => ({ ...s, [dish.id]: { ...c, description: e.target.value } }))} />
                  </div>
                </div>
              )}
              <Button size="sm" disabled={saving === dish.id + ":cat"} onClick={() => saveCatering(dish.id)}>
                {saving === dish.id + ":cat" ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : null}Save catering
              </Button>
            </div>

            <div className="rounded-lg border border-cocoa/10 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm">Available for Daily Meal Plans</span>
                <Switch checked={p.enabled} onCheckedChange={v => setPlan(s => ({ ...s, [dish.id]: { ...p, enabled: v } }))} />
              </div>
              {p.enabled && (
                <div className="space-y-2">
                  <div>
                    <Label className="text-xs">Meal types</Label>
                    <div className="flex gap-2 mt-1">
                      {MEALS.map(m => (
                        <button key={m} type="button" onClick={() => setPlan(s => ({ ...s, [dish.id]: { ...p, meal_types: toggle(p.meal_types, m) } }))}
                          className={`text-xs px-3 py-1 rounded-full border ${p.meal_types.includes(m) ? "bg-turmeric border-turmeric text-cocoa" : "border-cocoa/20"}`}>{m}</button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs">Days available</Label>
                    <div className="flex gap-1 mt-1">
                      {DAYS.map((d,i) => (
                        <button key={i} type="button" onClick={() => setPlan(s => ({ ...s, [dish.id]: { ...p, days_of_week: toggle(p.days_of_week, i) } }))}
                          className={`flex-1 text-[11px] py-1.5 rounded-md border ${p.days_of_week.includes(i) ? "bg-turmeric border-turmeric text-cocoa" : "border-cocoa/20"}`}>{d}</button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs">Delivery times (comma-separated, e.g. 08:00, 13:00)</Label>
                    <Input value={p.delivery_times.join(", ")} onChange={e => setPlan(s => ({ ...s, [dish.id]: { ...p, delivery_times: e.target.value.split(",").map(x => x.trim()).filter(Boolean) } }))} />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <NumField label="Min subscription days" value={p.min_duration_days} onChange={v => setPlan(s => ({ ...s, [dish.id]: { ...p, min_duration_days: v } }))} />
                    <NumField label="Max subscribers" value={p.max_subscribers} onChange={v => setPlan(s => ({ ...s, [dish.id]: { ...p, max_subscribers: v } }))} />
                    <NumField label="Daily capacity" value={p.daily_capacity} onChange={v => setPlan(s => ({ ...s, [dish.id]: { ...p, daily_capacity: v } }))} />
                    <NumField label="৳ / meal" value={p.price_per_meal} onChange={v => setPlan(s => ({ ...s, [dish.id]: { ...p, price_per_meal: v } }))} />
                  </div>
                  <div>
                    <Label className="text-xs">Delivery areas (comma-separated)</Label>
                    <Input value={p.delivery_areas.join(", ")} onChange={e => setPlan(s => ({ ...s, [dish.id]: { ...p, delivery_areas: e.target.value.split(",").map(x => x.trim()).filter(Boolean) } }))} />
                  </div>
                  <div>
                    <Label className="text-xs">Subscription notes</Label>
                    <Textarea rows={2} value={p.notes ?? ""} onChange={e => setPlan(s => ({ ...s, [dish.id]: { ...p, notes: e.target.value } }))} />
                  </div>
                </div>
              )}
              <Button size="sm" disabled={saving === dish.id + ":plan"} onClick={() => savePlan(dish.id)}>
                {saving === dish.id + ":plan" ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : null}Save meal plan
              </Button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function emptyCat(dish_id: string): CateringCfg { return { dish_id, enabled: false, min_guests: null, max_guests: null, notice_hours: null, price_per_person: null, description: null }; }
function emptyPlan(dish_id: string): PlanCfg { return { dish_id, enabled: false, meal_types: [], days_of_week: [], delivery_times: [], min_duration_days: 7, max_subscribers: null, daily_capacity: null, delivery_areas: [], price_per_meal: null, notes: null }; }
function toggle<T>(arr: T[], v: T): T[] { return arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v]; }

function NumField({ label, value, onChange }: { label: string; value: number | null; onChange: (v: number | null) => void }) {
  return (
    <div>
      <Label className="text-xs">{label}</Label>
      <Input type="number" value={value ?? ""} onChange={e => onChange(e.target.value === "" ? null : Number(e.target.value))} />
    </div>
  );
}
