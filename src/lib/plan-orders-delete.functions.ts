import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Customer-initiated full delete of a daily meal / bulk catering order.
 * Uses the admin client to ensure the row is purged for chef + admin views too,
 * regardless of payment status. Only the owning customer (or an admin) may call.
 */
export const deleteMyPlanOrderFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ orderId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { userId, supabase } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: row, error: rErr } = await supabaseAdmin
      .from("daily_meal_orders")
      .select("id, customer_id")
      .eq("id", data.orderId)
      .maybeSingle();
    if (rErr) throw new Error(rErr.message);
    if (!row) return { ok: true };

    const { data: adminRow } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    const isAdmin = !!adminRow;
    if (!isAdmin && row.customer_id !== userId) throw new Error("Not authorized");

    const { error: delErr } = await supabaseAdmin
      .from("daily_meal_orders")
      .delete()
      .eq("id", data.orderId);
    if (delErr) throw new Error(delErr.message);
    return { ok: true };
  });
