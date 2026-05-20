import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const TimeStr = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/);

const PrefsInput = z.object({
  breakfast_start: TimeStr.nullable(),
  breakfast_end: TimeStr.nullable(),
  lunch_start: TimeStr.nullable(),
  lunch_end: TimeStr.nullable(),
  dinner_start: TimeStr.nullable(),
  dinner_end: TimeStr.nullable(),
  timezone: z.string().max(64).optional(),
  enabled: z.boolean().optional(),
});

export const getMyMealPrefs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data } = await supabase
      .from("meal_preferences")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    return { prefs: data ?? null };
  });

export const saveMyMealPrefs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => PrefsInput.parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase.from("meal_preferences").upsert(
      {
        user_id: userId,
        ...data,
        timezone: data.timezone ?? "Asia/Dhaka",
      },
      { onConflict: "user_id" },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });
