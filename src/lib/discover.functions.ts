import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sendPushToUserIds } from "./push.functions";

async function deliver(userIds: string[], title: string, body: string, url: string, tag: string) {
  const unique = Array.from(new Set(userIds.filter(Boolean)));
  if (unique.length === 0) return 0;
  await supabaseAdmin.from("notifications").insert(unique.map((uid) => ({ user_id: uid, title, body, link: url })));
  await sendPushToUserIds(unique, { type: "general", title, body, url, tag });
  return unique.length;
}

async function adminUserIds(): Promise<string[]> {
  const { data } = await supabaseAdmin.from("user_roles").select("user_id").eq("role", "admin");
  return ((data ?? []) as Array<{ user_id: string }>).map((r) => r.user_id);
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

/** Customer submitted a Discover request — alert every admin so they can call the chef. */
export const notifyAdminsDiscoverRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ requestId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: req } = await supabaseAdmin
      .from("discover_orders")
      .select("id, customer_id, customer_name, phone, address, dish_name, qty, notes, preferred_time, chef_id")
      .eq("id", data.requestId)
      .maybeSingle();
    const row = req as null | {
      id: string;
      customer_id: string;
      customer_name: string;
      phone: string;
      address: string;
      dish_name: string;
      qty: number;
      notes: string | null;
      preferred_time: string | null;
      chef_id: string;
    };
    if (!row) throw new Error("Request not found");
    if (row.customer_id !== context.userId && !(await isAdmin(context.userId))) throw new Error("Forbidden");

    const { data: chef } = await supabaseAdmin.from("chefs").select("name, area, contact_phone, contact_facebook, bkash_number").eq("id", row.chef_id).maybeSingle();
    const c = chef as null | { name: string; area: string; contact_phone: string | null; contact_facebook: string | null; bkash_number: string | null };

    const lines = [
      `${row.dish_name} × ${row.qty}`,
      `Kitchen: ${c?.name ?? "Discover kitchen"} (${c?.area ?? "—"})${c?.contact_phone ? ` · ${c.contact_phone}` : ""}${c?.contact_facebook ? ` · ${c.contact_facebook}` : ""}`,
      `Customer: ${row.customer_name} · ${row.phone}`,
      `Address: ${row.address}`,
      row.preferred_time ? `Preferred: ${row.preferred_time}` : "",
      row.notes ? `Notes: ${row.notes}` : "",
    ].filter(Boolean);

    const notified = await deliver(
      await adminUserIds(),
      "New Discover request 🛎️",
      lines.join(" | "),
      "/admin",
      `discover-${row.id}`,
    );
    // Confirmation for the customer
    await deliver(
      [row.customer_id],
      "Request sent ✅",
      "We're confirming with the kitchen now — usually within 2 minutes.",
      "/orders",
      `discover-cust-${row.id}`,
    );
    return { notified };
  });

/** Admin moved a Discover request forward — tell the customer instantly. */
export const notifyCustomerDiscoverUpdate = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        requestId: z.string().uuid(),
        title: z.string().min(1).max(120),
        body: z.string().min(1).max(400),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    if (!(await isAdmin(context.userId))) throw new Error("Forbidden");
    const { data: req } = await supabaseAdmin
      .from("discover_orders")
      .select("id, customer_id")
      .eq("id", data.requestId)
      .maybeSingle();
    const row = req as null | { id: string; customer_id: string };
    if (!row) throw new Error("Request not found");
    const notified = await deliver([row.customer_id], data.title, data.body, "/orders", `discover-status-${row.id}`);
    return { notified };
  });
