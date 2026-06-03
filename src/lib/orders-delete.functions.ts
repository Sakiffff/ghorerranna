import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const deleteMyOrderFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ orderId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Verify ownership
    const { data: ord, error: ordErr } = await supabaseAdmin
      .from("orders")
      .select("id, customer_id")
      .eq("id", data.orderId)
      .maybeSingle();
    if (ordErr) throw new Error(ordErr.message);
    if (!ord) throw new Error("Order not found");
    if (ord.customer_id !== userId) throw new Error("Not authorized");

    // Collect group ids
    const { data: groups } = await supabaseAdmin
      .from("order_groups")
      .select("id")
      .eq("order_id", data.orderId);
    const groupIds = (groups ?? []).map((g: { id: string }) => g.id);

    // Bypass restrict triggers (we own this)
    await supabaseAdmin.rpc("set_config" as never, {
      setting_name: "app.bypass_og_trigger",
      new_value: "on",
      is_local: false,
    } as never).catch(() => {});

    if (groupIds.length > 0) {
      await supabaseAdmin.from("order_messages").delete().in("group_id", groupIds);
      await supabaseAdmin.from("order_items").delete().in("group_id", groupIds);
      await supabaseAdmin.from("reviews").delete().in("group_id", groupIds);
      await supabaseAdmin.from("rider_reviews").delete().in("group_id", groupIds);
      await supabaseAdmin.from("chef_payouts").delete().in("group_id", groupIds);
      await supabaseAdmin.from("order_groups").delete().in("id", groupIds);
    }

    await supabaseAdmin.from("disputes").delete().eq("order_id", data.orderId);
    await supabaseAdmin
      .from("customer_promos")
      .update({ used_at: null, used_order_id: null })
      .eq("used_order_id", data.orderId);

    const { error: delErr } = await supabaseAdmin.from("orders").delete().eq("id", data.orderId);
    if (delErr) throw new Error(delErr.message);

    return { ok: true };
  });
