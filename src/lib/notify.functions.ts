import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sendPushToUserIds, type PushNotificationType } from "./push.functions";

type DeliveryOptions = {
  type?: PushNotificationType;
  tag?: string;
  orderId?: string;
  groupId?: string;
  planOrderId?: string;
  summary?: string;
};

async function deliver(userIds: string[], title: string, body: string, url: string, tagOrOptions?: string | DeliveryOptions) {
  if (userIds.length === 0) return;
  const options: DeliveryOptions = typeof tagOrOptions === "string" ? { tag: tagOrOptions } : (tagOrOptions ?? {});
  const uniqueUserIds = Array.from(new Set(userIds.filter(Boolean)));
  // 1) In-app notifications
  await supabaseAdmin.from("notifications").insert(
    uniqueUserIds.map((uid) => ({ user_id: uid, title, body, link: url })),
  );
  // 2) Push
  await sendPushToUserIds(uniqueUserIds, {
    type: options.type ?? "general",
    title,
    body,
    url,
    tag: options.tag,
    orderId: options.orderId,
    groupId: options.groupId,
    planOrderId: options.planOrderId,
    summary: options.summary,
  });
}

async function chefUserIdsForGroup(groupId: string): Promise<{ userId: string | null; chefName: string | null }> {
  const { data } = await supabaseAdmin
    .from("order_groups")
    .select("chef_id, chefs!inner(user_id, name)")
    .eq("id", groupId)
    .maybeSingle();
  const chef = (data as { chefs?: { user_id?: string; name?: string } } | null)?.chefs;
  return { userId: chef?.user_id ?? null, chefName: chef?.name ?? null };
}

async function isAdmin(userId: string) {
  const { data } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  return !!data;
}

/** Customer placed an order — notify all chefs whose dishes are in that order. */
export const notifyChefsNewOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ orderId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    // Verify caller owns this order
    const { data: order } = await supabaseAdmin
      .from("orders")
      .select("id, customer_id, customer_name")
      .eq("id", data.orderId)
      .maybeSingle();
    if (!order || order.customer_id !== context.userId) {
      throw new Error("Not your order");
    }
    const { data: groups } = await supabaseAdmin
      .from("order_groups")
      .select("id, subtotal, chefs!inner(user_id, name)")
      .eq("order_id", data.orderId);
    const rows =
      (groups as Array<{ id: string; subtotal: number; chefs: { user_id: string; name: string } }> | null) ??
      [];
    await Promise.all(
      rows.map((g) =>
        deliver(
          [g.chefs.user_id],
          "New order received! 🍽️",
          `${order.customer_name ?? "A customer"} ordered from you (৳${g.subtotal}). Tap to start cooking.`,
          "/",
          `order-${g.id}`,
        ),
      ),
    );
    // Also push the customer themselves so they get an instant "order placed" confirmation
    await deliver(
      [order.customer_id],
      "Order placed ✅",
      "We've sent your order to the chef. We'll keep you posted at every step!",
      "/orders",
      `placed-${order.id}`,
    );
    return { notified: rows.length };
  });

async function userIsRiderForGroup(groupId: string, userId: string): Promise<boolean> {
  const { data } = await supabaseAdmin
    .from("order_groups")
    .select("riders!inner(user_id)")
    .eq("id", groupId)
    .maybeSingle();
  const riderUserId = (data as { riders?: { user_id?: string } } | null)?.riders?.user_id;
  return riderUserId === userId;
}

async function userIsChefForGroup(groupId: string, userId: string): Promise<boolean> {
  const { data } = await supabaseAdmin
    .from("order_groups")
    .select("chefs!inner(user_id)")
    .eq("id", groupId)
    .maybeSingle();
  const chefUserId = (data as { chefs?: { user_id?: string } } | null)?.chefs?.user_id;
  return chefUserId === userId;
}

/** Rider claimed a job — notify the chef. */
export const notifyChefRiderAssigned = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: z.string().uuid(), riderName: z.string().max(120).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    if (!(await userIsRiderForGroup(data.groupId, context.userId)) && !(await isAdmin(context.userId))) {
      throw new Error("Forbidden");
    }
    const { userId } = await chefUserIdsForGroup(data.groupId);
    if (!userId) return { notified: 0 };
    await deliver(
      [userId],
      "Rider assigned 🛵",
      `${data.riderName ?? "A rider"} is on the way to pick up your order.`,
      "/",
      `assign-${data.groupId}`,
    );
    return { notified: 1 };
  });

/** Rider picked up an order — notify the chef. */
export const notifyChefPickedUp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ groupId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    if (!(await userIsRiderForGroup(data.groupId, context.userId)) && !(await isAdmin(context.userId))) {
      throw new Error("Forbidden");
    }
    const { userId } = await chefUserIdsForGroup(data.groupId);
    if (!userId) return { notified: 0 };
    await deliver(
      [userId],
      "Order picked up ✅",
      "The rider has collected the order. Thanks for cooking!",
      "/",
      `pickup-${data.groupId}`,
    );
    return { notified: 1 };
  });

/** Notify riders that a job has been offered to them. */
export const notifyRidersJobOffered = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      groupId: z.string().uuid(),
      riderIds: z.array(z.string().uuid()).min(1),
      chefName: z.string().max(120).optional(),
      area: z.string().max(120).optional(),
      fee: z.number().int().nonnegative().optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    if (!(await userIsChefForGroup(data.groupId, context.userId)) && !(await isAdmin(context.userId))) {
      throw new Error("Forbidden");
    }
    // Map rider IDs → user IDs
    const { data: rows } = await supabaseAdmin
      .from("riders")
      .select("user_id")
      .in("id", data.riderIds);
    const userIds = ((rows ?? []) as { user_id: string }[]).map((r) => r.user_id);
    if (userIds.length === 0) return { notified: 0 };
    await deliver(
      userIds,
      "New delivery available 🛵",
      `${data.chefName ?? "A chef"}${data.area ? ` · ${data.area}` : ""}${data.fee != null ? ` · earn ৳${data.fee}` : ""} — tap to accept.`,
      "/rider",
      `offer-${data.groupId}`,
    );
    return { notified: userIds.length };
  });

/** Notify the customer that their order's status changed. */
export const notifyCustomerStatusChange = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      groupId: z.string().uuid(),
      status: z.enum(["Cooking", "On the way", "Delivered"]),
      chefName: z.string().max(120).optional(),
      riderName: z.string().max(120).optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const isRider = await userIsRiderForGroup(data.groupId, context.userId);
    const isChef = await userIsChefForGroup(data.groupId, context.userId);
    if (!isRider && !isChef && !(await isAdmin(context.userId))) {
      throw new Error("Forbidden");
    }
    const { data: g } = await supabaseAdmin
      .from("order_groups")
      .select("order_id, orders!inner(customer_id)")
      .eq("id", data.groupId)
      .maybeSingle();
    const customerId = (g as { orders?: { customer_id?: string } } | null)?.orders?.customer_id;
    if (!customerId) return { notified: 0 };
    const titles = {
      Cooking: "Your food is cooking 🔥",
      "On the way": "Rider on the way 🛵",
      Delivered: "Order delivered ✅",
    } as const;
    const bodies = {
      Cooking: `${data.chefName ?? "Your chef"} just started cooking your order.`,
      "On the way": `${data.riderName ?? "Your rider"} picked up your food and is heading to you. Tap once it arrives to confirm & review 🌟`,
      Delivered: "Enjoy your meal! Tap to leave a quick review for your chef 🌟",
    } as const;
    await deliver([customerId], titles[data.status], bodies[data.status], "/orders", `status-${data.groupId}`);
    return { notified: 1 };
  });

/** Admin marked a chef payout as paid — notify the chef. */
export const notifyChefPayoutPaid = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        chef_user_ids: z.array(z.string().uuid()).min(1),
        net_amount: z.number().int().nonnegative(),
        order_count: z.number().int().positive().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    if (!(await isAdmin(context.userId))) throw new Error("Admin only");
    await Promise.all(
      data.chef_user_ids.map((uid) =>
        deliver(
          [uid],
          "Payout sent 💸",
          data.order_count
            ? `৳${data.net_amount} for ${data.order_count} order${data.order_count > 1 ? "s" : ""} has been sent to your bKash.`
            : `৳${data.net_amount} has been sent to your bKash.`,
          "/",
          `payout-${Date.now()}`,
        ),
      ),
    );
    return { notified: data.chef_user_ids.length };
  });

/** Admin verified a meal-plan / catering payment — instantly alert the chef on every device. */
async function sendChefPlanOrderPaidAlert(orderId: string) {
    const { data: row } = await supabaseAdmin
      .from("daily_meal_orders")
      .select("id, plan_title, price_total, chefs!inner(user_id, name)")
      .eq("id", orderId)
      .maybeSingle();
    const chef = (row as { plan_title?: string; price_total?: number; chefs?: { user_id?: string } } | null)?.chefs;
    if (!chef?.user_id) return { notified: 0 };
    await deliver(
      [chef.user_id],
      "New order received! 🍽️",
      `${(row as { plan_title?: string })?.plan_title ?? "A plan"} · ৳${(row as { price_total?: number })?.price_total ?? 0} — tap to accept.`,
      "/chef",
      {
        type: "new_order_alert",
        tag: `chef-new-order-${orderId}`,
        planOrderId: orderId,
        summary: (row as { plan_title?: string })?.plan_title ?? "Catering order",
      },
    );
    return { notified: 1 };
}

export const notifyChefPlanOrderPaid = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ orderId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    if (!(await isAdmin(context.userId))) throw new Error("Admin only");
    return sendChefPlanOrderPaidAlert(data.orderId);
  });

/** Admin verified an INSTANT (homepage) order payment — alert every chef on that order, on every device, right now. */
async function sendChefInstantOrderPaidAlert(orderId: string) {
    const { data: order } = await supabaseAdmin
      .from("orders")
      .select("id, customer_name, customer_id")
      .eq("id", orderId)
      .maybeSingle();
    const { data: groups } = await supabaseAdmin
      .from("order_groups")
      .select("id, subtotal, chefs!inner(user_id, name)")
      .eq("order_id", orderId);
    const rows =
      (groups as Array<{ id: string; subtotal: number; chefs: { user_id: string; name: string } }> | null) ?? [];
    await Promise.all(
      rows.map((g) =>
        deliver(
          [g.chefs.user_id],
          "New order received! 🍽️",
          `${order?.customer_name ?? "A customer"} ordered from you (৳${g.subtotal}). Tap to start cooking.`,
          "/chef",
          {
            type: "new_order_alert",
            tag: `chef-new-order-${g.id}`,
            orderId,
            groupId: g.id,
            summary: `${order?.customer_name ?? "A customer"} · ৳${g.subtotal}`,
          },
        ),
      ),
    );
    return { notified: rows.length };
}

export const notifyChefInstantOrderPaid = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ orderId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    if (!(await isAdmin(context.userId))) throw new Error("Admin only");
    return sendChefInstantOrderPaidAlert(data.orderId);
  });

export const adminVerifyInstantOrderPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ orderId: z.string().uuid(), status: z.enum(["paid", "rejected"]) }).parse(d))
  .handler(async ({ data, context }) => {
    if (!(await isAdmin(context.userId))) throw new Error("Admin only");
    const { error } = await supabaseAdmin
      .from("orders")
      .update({
        payment_status: data.status,
        payment_verified_at: new Date().toISOString(),
        payment_verified_by: context.userId,
      })
      .eq("id", data.orderId);
    if (error) throw new Error(error.message);
    if (data.status !== "paid") return { notified: 0 };
    return sendChefInstantOrderPaidAlert(data.orderId);
  });

export const adminVerifyPlanOrderPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ orderId: z.string().uuid(), status: z.enum(["paid", "rejected"]), endDate: z.string().optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    if (!(await isAdmin(context.userId))) throw new Error("Admin only");
    if (data.status === "rejected") {
      const { error } = await supabaseAdmin
        .from("daily_meal_orders")
        .update({ payment_status: "rejected" })
        .eq("id", data.orderId);
      if (error) throw new Error(error.message);
      return { notified: 0 };
    }

    const { data: row, error: rowError } = await supabaseAdmin
      .from("daily_meal_orders")
      .select("end_date")
      .eq("id", data.orderId)
      .maybeSingle();
    if (rowError) throw new Error(rowError.message);

    const { error } = await supabaseAdmin
      .from("daily_meal_orders")
      .update({
        payment_status: "paid",
        payment_verified_at: new Date().toISOString(),
        payment_verified_by: context.userId,
        released_at: data.endDate ?? (row as { end_date?: string } | null)?.end_date ?? null,
      })
      .eq("id", data.orderId);
    if (error) throw new Error(error.message);
    return sendChefPlanOrderPaidAlert(data.orderId);
  });

/** Admin updated a rider payout request status (paid / rejected). */
export const notifyRiderPayoutUpdate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ payoutId: z.string().uuid(), status: z.enum(["paid", "rejected", "pending"]) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    if (!(await isAdmin(context.userId))) throw new Error("Admin only");
    const { data: payout } = await supabaseAdmin
      .from("rider_payouts")
      .select("amount, riders!inner(user_id, name)")
      .eq("id", data.payoutId)
      .maybeSingle();
    const rider = (payout as { amount: number; riders?: { user_id?: string } } | null);
    const userId = rider?.riders?.user_id;
    if (!userId) return { notified: 0 };
    const title =
      data.status === "paid"
        ? "Withdrawal paid 💸"
        : data.status === "rejected"
          ? "Withdrawal rejected"
          : "Withdrawal updated";
    const body =
      data.status === "paid"
        ? `৳${rider?.amount ?? 0} has been sent to your bKash.`
        : data.status === "rejected"
          ? `Your withdrawal request was rejected. Tap to see details.`
          : `Status updated for your withdrawal request.`;
    await deliver([userId], title, body, "/rider", `rpayout-${data.payoutId}`);
    return { notified: 1 };
  });
