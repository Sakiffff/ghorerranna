import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { getMyMealPrefs, saveMyMealPrefs } from "@/lib/meal-prefs.functions";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Clock, Sunrise, Sun, Moon } from "lucide-react";

const DEFAULTS = {
  breakfast: { start: "08:00", end: "10:00" },
  lunch: { start: "13:00", end: "15:00" },
  dinner: { start: "20:00", end: "22:00" },
};

type Meal = "breakfast" | "lunch" | "dinner";

const META: Record<Meal, { label: string; icon: typeof Sunrise; tint: string }> = {
  breakfast: { label: "Breakfast", icon: Sunrise, tint: "from-amber-200 to-yellow-100" },
  lunch: { label: "Lunch", icon: Sun, tint: "from-yellow-300 to-amber-200" },
  dinner: { label: "Dinner", icon: Moon, tint: "from-amber-300 to-orange-200" },
};

export function MealPrefsOnboarding() {
  const { user, loading } = useAuth();
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [times, setTimes] = useState(DEFAULTS);

  useEffect(() => {
    if (loading || !user || checked) return;
    let cancel = false;
    (async () => {
      try {
        const { prefs } = await getMyMealPrefs();
        if (cancel) return;
        if (!prefs) setOpen(true);
      } catch {
        /* ignore */
      } finally {
        if (!cancel) setChecked(true);
      }
    })();
    return () => {
      cancel = true;
    };
  }, [user, loading, checked]);

  const update = (meal: Meal, key: "start" | "end", val: string) =>
    setTimes((t) => ({ ...t, [meal]: { ...t[meal], [key]: val } }));

  const save = async () => {
    setSaving(true);
    try {
      await saveMyMealPrefs({
        data: {
          breakfast_start: times.breakfast.start,
          breakfast_end: times.breakfast.end,
          lunch_start: times.lunch.start,
          lunch_end: times.lunch.end,
          dinner_start: times.dinner.start,
          dinner_end: times.dinner.end,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Dhaka",
          enabled: true,
        },
      });
      toast.success("We'll remind you before each meal 🍱");
      setOpen(false);
    } catch (e: any) {
      toast.error(e?.message || "Could not save");
    } finally {
      setSaving(false);
    }
  };

  const skip = async () => {
    setSaving(true);
    try {
      await saveMyMealPrefs({
        data: {
          breakfast_start: null,
          breakfast_end: null,
          lunch_start: null,
          lunch_end: null,
          dinner_start: null,
          dinner_end: null,
          enabled: false,
        },
      });
      setOpen(false);
    } catch {
      setOpen(false);
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  return (
    <Dialog open={open} onOpenChange={(v) => !saving && setOpen(v)}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto bg-cream">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl text-cocoa">
            When do you usually eat?
          </DialogTitle>
          <DialogDescription className="text-sm text-cocoa/70">
            Home-cooked food takes ~1 hour to prepare. We'll remind you to order in time so it's hot and ready exactly when you want it.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 mt-2">
          {(Object.keys(META) as Meal[]).map((meal) => {
            const M = META[meal];
            return (
              <div
                key={meal}
                className={`rounded-2xl p-3 bg-gradient-to-br ${M.tint} border border-amber-300/40 shadow-sm`}
              >
                <div className="flex items-center gap-2 mb-2">
                  <M.icon className="w-4 h-4 text-cocoa" />
                  <span className="font-semibold text-cocoa">{M.label}</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="time"
                    value={times[meal].start}
                    onChange={(e) => update(meal, "start", e.target.value)}
                    className="flex-1 rounded-lg border border-amber-300/60 bg-white/80 px-3 py-2 text-sm text-cocoa focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  <span className="text-cocoa/60 text-xs">to</span>
                  <input
                    type="time"
                    value={times[meal].end}
                    onChange={(e) => update(meal, "end", e.target.value)}
                    className="flex-1 rounded-lg border border-amber-300/60 bg-white/80 px-3 py-2 text-sm text-cocoa focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-2 mt-2 text-[11px] text-cocoa/60">
          <Clock className="w-3 h-3" />
          Reminders go out ~45–60 min before each window.
        </div>

        <div className="flex gap-2 mt-3">
          <Button variant="ghost" onClick={skip} disabled={saving} className="flex-1">
            Not now
          </Button>
          <Button onClick={save} disabled={saving} className="flex-1 bg-primary text-primary-foreground">
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
