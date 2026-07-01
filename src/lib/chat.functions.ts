import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sendPushToUserIds } from "./push.functions";

const Input = z.object({
  group_id: z.string().uuid(),
  preview: z.string().min(1).max(140),
});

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

    const result = await sendPushToUserIds([recipientId], {
      type: "general",
      title,
      body,
      url,
      tag: `chat-${data.group_id}`,
    });
    return { sent: result.sent, failed: result.failed };
  });
