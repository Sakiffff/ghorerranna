import { createFileRoute } from "@tanstack/react-router";
import webpush from "web-push";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { VAPID_PUBLIC_KEY } from "@/lib/push.functions";

type Meal = "breakfast" | "lunch" | "dinner";

const COPY: Record<Meal, { title: string; body: string }> = {
  breakfast: {
    title: "Breakfast time soon ☀️",
    body: "See what's cooking on GhorerRanna — order now so it arrives hot.",
  },
  lunch: {
    title: "Lunch ordering window 🍛",
    body: "Order lunch now — GhorerRanna chefs need ~1 hr to prepare your home-cooked meal.",
  },
  dinner: {
    title: "Dinner time approaching 🌙",
    body: "Order dinner now and let our chefs cook it fresh for you.",
  },
};

function getZonedMinutesAndDate(tz: string, now: Date): { minutes: number; ymd: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "0";
  const hh = parseInt(get("hour"), 10);
  const mm = parseInt(get("minute"), 10);
  const ymd = `${get("year")}-${get("month")}-${get("day")}`;
  return { minutes: hh * 60 + mm, ymd };
}

function timeToMin(t: string | null): number | null {
  if (!t) return null;
  const [h, m] = t.split(":").map((x) => parseInt(x, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

async function sendPush(userId: string, title: string, body: string, tag: string) {
  // in-app notif
  await supabaseAdmin.from("notifications").insert({
    user_id: userId,
    title,
    body,
    link: "/",
  });
  const { data: subs } = await supabaseAdmin
    .from("push_subscriptions")
    .select("endpoint, p256dh, auth")
    .eq("user_id", userId);
  const payload = JSON.stringify({ type: "general", title, body, url: "/", tag });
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
}

export const Route = createFileRoute("/api/public/hooks/meal-reminders")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // Auth: accept either MEAL_REMINDER_SECRET or the Supabase publishable
        // (anon) key — the canonical pg_cron pattern uses the anon key.
        const apiKey =
          request.headers.get("apikey") ?? request.headers.get("x-api-key");
        const secret = process.env.MEAL_REMINDER_SECRET;
        const anon = process.env.SUPABASE_PUBLISHABLE_KEY;
        const ok =
          !!apiKey && ((!!secret && apiKey === secret) || (!!anon && apiKey === anon));
        if (!ok) {
          return new Response("Unauthorized", { status: 401 });
        }
        const subject = process.env.VAPID_SUBJECT || "mailto:hello@ghorerranna.app";
        webpush.setVapidDetails(subject, VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY!);

        const { data: rows, error } = await supabaseAdmin
          .from("meal_preferences")
          .select("*")
          .eq("enabled", true);
        if (error) {
          return new Response(JSON.stringify({ error: error.message }), { status: 500 });
        }

        const now = new Date();
        const WINDOW = 5; // minutes — cron fires every minute, small window keeps reminders close to target time
        let sent = 0;

        for (const row of rows ?? []) {
          const tz = row.timezone || "Asia/Dhaka";
          const { minutes: nowMin, ymd } = getZonedMinutesAndDate(tz, now);

          for (const meal of ["breakfast", "lunch", "dinner"] as Meal[]) {
            const startMin = timeToMin(row[`${meal}_start` as const]);
            if (startMin == null) continue;
            // Fire AT the configured meal time. lead_minutes is kept for
            // backwards-compat but defaults to 0 so users get notified at
            // exactly the time they picked.
            const lead = row[`${meal}_lead_minutes` as const] ?? 0;
            const target = startMin - lead;
            // Send when current time is within [target, target+WINDOW)
            const diff = nowMin - target;
            if (diff < 0 || diff >= WINDOW) continue;
            const lastSent = row[`${meal}_last_sent_date` as const];
            if (lastSent === ymd) continue;

            const { title, body } = COPY[meal];
            try {
              await sendPush(row.user_id, title, body, `meal-${meal}-${ymd}`);
              const patch: Record<string, string> = {};
              patch[`${meal}_last_sent_date`] = ymd;
              await (supabaseAdmin.from("meal_preferences") as any)
                .update(patch)
                .eq("user_id", row.user_id);
              sent++;
            } catch (e) {
              console.error("meal reminder error", e);
            }
          }
        }

        return new Response(JSON.stringify({ ok: true, sent, checked: rows?.length ?? 0 }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
