import { createFileRoute } from "@tanstack/react-router";
import webpush from "web-push";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { VAPID_PUBLIC_KEY } from "@/lib/push.functions";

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
  const { data: subs } = await supabaseAdmin
    .from("push_subscriptions")
    .select("endpoint, p256dh, auth")
    .eq("user_id", userId);
  const payload = JSON.stringify({ type: "general", title: TITLE, body: BODY, url: URL_PATH, tag });
  const stale: string[] = [];
  await Promise.all(
    (subs ?? []).map(async (s: { endpoint: string; p256dh: string; auth: string }) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          payload,
        );
      } catch (err: unknown) {
        const code =
          typeof err === "object" && err !== null && "statusCode" in err
            ? Number((err as { statusCode?: unknown }).statusCode)
            : undefined;
        if (code === 404 || code === 410) stale.push(s.endpoint);
      }
    }),
  );
  if (stale.length) {
    await supabaseAdmin.from("push_subscriptions").delete().in("endpoint", stale);
  }
  return subs?.length ?? 0;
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
        const subject = process.env.VAPID_SUBJECT || "mailto:hello@ghorerranna.app";
        webpush.setVapidDetails(subject, VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY!);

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
