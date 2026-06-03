import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Chef cancels an order group (with a reason shown to the customer). */
export const chefCancelOrderGroupFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        groupId: z.string().uuid(),
        reason: z.string().trim().min(3).max(500),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { userId } = context;

    const { data: grp } = await supabaseAdmin
      .from("order_groups")
      .select("id, status, chef_id, chefs!inner(user_id, name), order_id")
      .eq("id", data.groupId)
      .maybeSingle();
    const row = grp as
      | { id: string; status: string; chef_id: string; order_id: string; chefs?: { user_id?: string; name?: string } }
      | null;
    if (!row) throw new Error("Order not found");
    if (row.chefs?.user_id !== userId) throw new Error("Not your kitchen");
    if (row.status === "Delivered") throw new Error("Already delivered — can't cancel");
    if (row.status === "Cancelled") throw new Error("Already cancelled");

    const { error } = await supabaseAdmin
      .from("order_groups")
      .update({
        status: "Cancelled",
        cancellation_reason: data.reason,
        cancelled_by: "chef",
        cancelled_at: new Date().toISOString(),
        rider_id: null,
        offered_to: [],
        offer_expires_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.groupId);
    if (error) throw new Error(error.message);

    // Notify the customer
    const { data: order } = await supabaseAdmin
      .from("orders")
      .select("customer_id")
      .eq("id", row.order_id)
      .maybeSingle();
    const customerId = (order as { customer_id?: string } | null)?.customer_id;
    if (customerId) {
      await supabaseAdmin.from("notifications").insert({
        user_id: customerId,
        title: "Your order was cancelled by the chef",
        body: `${row.chefs?.name ?? "The chef"} cancelled your order. Reason: ${data.reason}`,
        link: "/orders",
      });
    }
    return { ok: true };
  });

/** Rider cancels a claimed ride BEFORE pickup. Returns it to the pool. */
export const riderCancelClaimFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        groupId: z.string().uuid(),
        reason: z.string().trim().min(3).max(500),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { userId } = context;

    const { data: grp } = await supabaseAdmin
      .from("order_groups")
      .select("id, status, rider_id, picked_up_at, chef_id, riders!inner(user_id, name), chefs!inner(user_id, name)")
      .eq("id", data.groupId)
      .maybeSingle();
    const row = grp as
      | {
          id: string;
          status: string;
          rider_id: string | null;
          picked_up_at: string | null;
          riders?: { user_id?: string; name?: string };
          chefs?: { user_id?: string; name?: string };
        }
      | null;
    if (!row) throw new Error("Ride not found");
    if (row.riders?.user_id !== userId) throw new Error("Not your ride");
    if (row.picked_up_at) throw new Error("Already picked up — can't cancel now");
    if (row.status !== "Cooking") throw new Error("Can only cancel before pickup");

    const { error } = await supabaseAdmin
      .from("order_groups")
      .update({
        rider_id: null,
        offered_to: [],
        offer_round: 0,
        offer_expires_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.groupId);
    if (error) throw new Error(error.message);

    // Notify the chef so they can find a new rider
    if (row.chefs?.user_id) {
      await supabaseAdmin.from("notifications").insert({
        user_id: row.chefs.user_id,
        title: "Rider cancelled the pickup 🛵",
        body: `${row.riders?.name ?? "The rider"} cancelled. Reason: ${data.reason}. Tap "Find riders" again to broadcast.`,
        link: "/chef",
      });
    }
    return { ok: true };
  });

/** Rider hides a completed delivery from their own list (record stays for earnings). */
export const riderHideDeliveryFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { userId } = context;

    const { data: grp } = await supabaseAdmin
      .from("order_groups")
      .select("id, status, riders!inner(user_id)")
      .eq("id", data.groupId)
      .maybeSingle();
    const row = grp as { id: string; status: string; riders?: { user_id?: string } } | null;
    if (!row) throw new Error("Ride not found");
    if (row.riders?.user_id !== userId) throw new Error("Not your ride");
    if (row.status !== "Delivered") throw new Error("Only completed rides can be hidden");

    const { error } = await supabaseAdmin
      .from("order_groups")
      .update({ rider_hidden_at: new Date().toISOString() })
      .eq("id", data.groupId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
