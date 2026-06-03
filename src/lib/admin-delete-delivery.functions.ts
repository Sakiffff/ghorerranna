import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Admin-only: completely remove an order group and all related rows,
 * regardless of status. Used for cleaning up test deliveries.
 */
export const adminDeleteOrderGroupFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { supabase, userId } = context;

    // Verify caller is an admin
    const { data: roleRow } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    if (!roleRow) throw new Error("Not authorized");

    // Look up the order_id so we can also remove the parent order if it has no other groups
    const { data: grp } = await supabaseAdmin
      .from("order_groups")
      .select("id, order_id")
      .eq("id", data.groupId)
      .maybeSingle();
    if (!grp) throw new Error("Delivery not found");
    const groupId = (grp as { id: string }).id;
    const orderId = (grp as { order_id: string }).order_id;

    // Bypass restrict_order_group_updates trigger for delete (it only fires on UPDATE, but safe to set)
    await supabaseAdmin.rpc("set_config" as never, {
      setting_name: "app.bypass_og_trigger",
      new_value: "on",
      is_local: true,
    } as never).catch(() => {});

    // Wipe children of this order_group
    await supabaseAdmin.from("order_messages").delete().eq("group_id", groupId);
    await supabaseAdmin.from("order_items").delete().eq("group_id", groupId);
    await supabaseAdmin.from("reviews").delete().eq("group_id", groupId);
    await supabaseAdmin.from("rider_reviews").delete().eq("group_id", groupId);
    await supabaseAdmin.from("chef_payouts").delete().eq("group_id", groupId);

    // Delete the group itself
    const { error: gErr } = await supabaseAdmin.from("order_groups").delete().eq("id", groupId);
    if (gErr) throw new Error(gErr.message);

    // If no remaining groups for the parent order, wipe the order too
    const { count } = await supabaseAdmin
      .from("order_groups")
      .select("id", { count: "exact", head: true })
      .eq("order_id", orderId);
    if ((count ?? 0) === 0) {
      await supabaseAdmin.from("disputes").delete().eq("order_id", orderId);
      await supabaseAdmin.from("orders").delete().eq("id", orderId);
    }

    return { ok: true };
  });
