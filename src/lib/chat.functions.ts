import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import webpush from "web-push";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { VAPID_PUBLIC_KEY } from "./push.functions";

function configureWebPush() {
  const subject = process.env.VAPID_SUBJECT || "mailto:hello@ghorerranna.app";
  const privateKey = process.env.VAPID_PRIVATE_KEY!;
  webpush.setVapidDetails(subject, VAPID_PUBLIC_KEY, privateKey);
}

const Input = z.object({
  group_id: z.string().uuid(),
  preview: z.string().min(1).max(140),
});

type SubRow = { endpoint: string; p256dh: string; auth: string };

/**
 * Notify the *other* party (customer or rider) of a new chat message
 * on an active order group. Caller must be a participant.
 */
export const notifyChatMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => Input.parse(d))
  .handler(async ({ data, context }) => {
    const { userId } = context;

    // Load the group with linked customer + rider user_ids
    const { data: g, error } = await supabaseAdmin
      .from("order_groups")
      .select(
        "id, status, rider_id, order:orders(customer_id, customer_name), rider:riders(user_id, name), chef:chefs(name)"
      )
      .eq("id", data.group_id)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!g) throw new Error("Group not found");

    const customerId: string | null =
      (g.order as { customer_id?: string } | null)?.customer_id ?? null;
    const riderUserId: string | null =
      (g.rider as { user_id?: string } | null)?.user_id ?? null;

    // Caller must be a participant
    if (userId !== customerId && userId !== riderUserId) {
      throw new Error("Not a participant");
    }

    // Recipient is the other party
    const recipientId =
      userId === customerId ? riderUserId : customerId;
    if (!recipientId) return { sent: 0, failed: 0 };

    const senderName =
      userId === customerId
        ? (g.order as { customer_name?: string } | null)?.customer_name ?? "Customer"
        : (g.rider as { name?: string } | null)?.name ?? "Rider";

    const title = `💬 New message from ${senderName}`;
    const body = data.preview;
    const url = userId === customerId ? "/rider" : "/orders";

    // Save in-app notification
    await supabaseAdmin.from("notifications").insert({
      user_id: recipientId,
      title,
      body,
      link: url,
    });

    // Send web push
    const { data: subs } = await supabaseAdmin
      .from("push_subscriptions")
      .select("endpoint, p256dh, auth")
      .eq("user_id", recipientId);

    if (!subs?.length) return { sent: 0, failed: 0 };

    configureWebPush();
    const payload = JSON.stringify({
      type: "general",
      title,
      body,
      url,
      tag: `chat-${data.group_id}`,
    });

    let sent = 0;
    let failed = 0;
    const stale: string[] = [];
    await Promise.all(
      (subs as SubRow[]).map(async (s) => {
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            payload
          );
          sent++;
        } catch (err: unknown) {
          failed++;
          const statusCode =
            typeof err === "object" && err !== null && "statusCode" in err
              ? Number((err as { statusCode?: unknown }).statusCode)
              : undefined;
          if (statusCode === 404 || statusCode === 410) stale.push(s.endpoint);
        }
      })
    );
    if (stale.length) {
      await supabaseAdmin.from("push_subscriptions").delete().in("endpoint", stale);
    }
    return { sent, failed };
  });
