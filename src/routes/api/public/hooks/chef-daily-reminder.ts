import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sendPushToUserIds } from "@/lib/push.functions";

const TITLE = "Keep your kitchen fresh 👩‍🍳";
const BODY = "Add a new dish or post an offer today to attract more customers on GhorerRanna.";
const URL_PATH = "/chef";

async function sendToUser(userId: string, tag: string) {
  await supabaseAdmin.from("notifications").insert({
    user_id: userId,
    title: TITLE,
    body: BODY,
    link: URL_PATH,
  });
  const result = await sendPushToUserIds([userId], {
    type: "general",
    title: TITLE,
    body: BODY,
    url: URL_PATH,
    tag,
  });
  return result.subscribers;
}

export function isAuthorized(apiKey: string | null, secret?: string, anon?: string): boolean {
  return !!apiKey && ((!!secret && apiKey === secret) || (!!anon && apiKey === anon));
}

export const Route = createFileRoute("/api/public/hooks/chef-daily-reminder")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apiKey = request.headers.get("apikey") ?? request.headers.get("x-api-key");
        const secret = process.env.MEAL_REMINDER_SECRET;
        const anon = process.env.SUPABASE_PUBLISHABLE_KEY;
        if (!isAuthorized(apiKey, secret, anon)) {
          return new Response("Unauthorized", { status: 401 });
        }
        const { data: chefRoles, error } = await supabaseAdmin
          .from("user_roles")
          .select("user_id")
          .eq("role", "chef");
        if (error) {
          return new Response(JSON.stringify({ error: error.message }), { status: 500 });
        }

        const ymd = new Date().toISOString().slice(0, 10);
        const tag = `chef-daily-${ymd}`;
        let sent = 0;
        let subsTotal = 0;
        for (const row of chefRoles ?? []) {
          try {
            subsTotal += await sendToUser(row.user_id as string, tag);
            sent++;
          } catch (e) {
            console.error("chef daily reminder error", e);
          }
        }

        return new Response(
          JSON.stringify({ ok: true, chefs: chefRoles?.length ?? 0, sent, subscribers: subsTotal }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
