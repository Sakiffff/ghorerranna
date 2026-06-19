import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const customerMarkReceivedFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: group, error: gErr } = await supabaseAdmin
      .from("order_groups")
      .select("id, status, order_id, order:orders(customer_id)")
      .eq("id", data.groupId)
      .maybeSingle();
    if (gErr) throw new Error(gErr.message);
    if (!group) throw new Error("Order not found");
    const customerId = (group.order as { customer_id?: string } | null)?.customer_id;
    if (customerId !== userId) throw new Error("Not authorized");
    if (group.status === "Delivered") return { ok: true };
    if (group.status !== "On the way") {
      throw new Error("Order is not out for delivery yet");
    }

    await supabaseAdmin.rpc("set_config" as never, {
      setting_name: "app.bypass_og_trigger",
      new_value: "on",
      is_local: false,
    } as never).catch(() => undefined);

    const { error: uErr } = await supabaseAdmin
      .from("order_groups")
      .update({ status: "Delivered", delivered_at: new Date().toISOString() })
      .eq("id", data.groupId);
    if (uErr) throw new Error(uErr.message);


    return { ok: true };
  });
