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
    if (loading || !user) return;
    if (typeof window === "undefined") return;

    let cancel = false;

    const evaluate = async (force = false) => {
      // Only show meal-prefs onboarding once notifications are actually granted —
      // otherwise reminders can't fire and the dialog is just noise.
      const granted =
        "Notification" in window && Notification.permission === "granted";
      if (!granted) return;
      if (checked && !force) return;
      try {
        const { prefs } = await getMyMealPrefs();
        if (cancel) return;
        if (!prefs) setOpen(true);
      } catch {
        /* ignore */
      } finally {
        if (!cancel) setChecked(true);
      }
    };

    evaluate();

    // When the user enables notifications later (via the prompt or the
    // "Get deal alerts" CTA or the account toggle), re-evaluate so the
    // meal-prefs dialog pops right after they opt in.
    const onEnabled = () => evaluate(true);
    window.addEventListener("gr:notifications-enabled", onEnabled);
    return () => {
      cancel = true;
      window.removeEventListener("gr:notifications-enabled", onEnabled);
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
      <DialogContent
        className="w-[calc(100%-1.5rem)] max-w-[420px] max-h-[88vh] overflow-y-auto bg-cream p-5 rounded-2xl border-amber-200/60 shadow-xl"
      >
        <DialogHeader className="space-y-1.5">
          <DialogTitle className="font-display text-[22px] leading-tight text-cocoa text-center">
            When do you usually eat?
          </DialogTitle>
          <DialogDescription className="text-[13px] leading-snug text-cocoa/70 text-center px-1">
            Home-cooked food takes ~1 hour to prepare. We'll remind you in time so it's hot &amp; ready.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2.5 mt-3">
          {(Object.keys(META) as Meal[]).map((meal) => {
            const M = META[meal];
            return (
              <div
                key={meal}
                className={`rounded-xl p-3 bg-gradient-to-br ${M.tint} border border-amber-300/50 shadow-sm`}
              >
                <div className="flex items-center gap-1.5 mb-2">
                  <M.icon className="w-4 h-4 text-cocoa shrink-0" />
                  <span className="font-semibold text-cocoa text-sm">{M.label}</span>
                </div>
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                  <input
                    type="time"
                    value={times[meal].start}
                    onChange={(e) => update(meal, "start", e.target.value)}
                    className="w-full min-w-0 rounded-lg border border-amber-300/60 bg-white/90 px-2 py-2 text-sm text-cocoa text-center tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  <span className="text-cocoa/60 text-xs px-0.5">to</span>
                  <input
                    type="time"
                    value={times[meal].end}
                    onChange={(e) => update(meal, "end", e.target.value)}
                    className="w-full min-w-0 rounded-lg border border-amber-300/60 bg-white/90 px-2 py-2 text-sm text-cocoa text-center tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-center gap-1.5 mt-3 text-[11px] text-cocoa/60">
          <Clock className="w-3 h-3 shrink-0" />
          <span>Reminders go out ~45–60 min before each window.</span>
        </div>

        <div className="flex gap-2 mt-3">
          <Button variant="ghost" onClick={skip} disabled={saving} className="flex-1 text-cocoa/70">
            Not now
          </Button>
          <Button onClick={save} disabled={saving} className="flex-1 bg-primary text-primary-foreground shadow-md">
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
