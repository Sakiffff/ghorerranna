import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import webpush from "web-push";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const VAPID_PUBLIC_KEY =
  "BM_hWUvQ_iAIQntra-LBIuzPQ2fEoIjsUKjVMnBS2m6FRUINZ2kgL_u2ytTWggkomOVVNDm-xjRcFunbqKi7D_8";

function configureWebPush() {
  const subject = process.env.VAPID_SUBJECT || "mailto:hello@ghorerranna.app";
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!privateKey) {
    throw new Error("VAPID_PRIVATE_KEY is missing, so browser push cannot be delivered.");
  }
  webpush.setVapidDetails(subject, VAPID_PUBLIC_KEY, privateKey);
}

export type PushNotificationType = "general" | "new_order_alert";

export type PushPayload = {
  type?: PushNotificationType;
  title: string;
  body?: string;
  url?: string;
  tag?: string;
  orderId?: string;
  groupId?: string;
  planOrderId?: string;
  summary?: string;
  badgeCount?: number;
  icon?: string;
  image?: string;
};

export type PushDeliveryResult = {
  sent: number;
  failed: number;
  subscribers: number;
  stale: number;
};

export const getVapidPublicKey = createServerFn({ method: "GET" }).handler(async () => {
  return { publicKey: VAPID_PUBLIC_KEY };
});

const SubscribeInput = z.object({
  endpoint: z.string().url().max(2000),
  p256dh: z.string().min(10).max(500),
  auth: z.string().min(10).max(500),
  user_agent: z.string().max(500).optional(),
});

export const savePushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => SubscribeInput.parse(d))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const role = await roleForUser(userId);
    const { error } = await supabaseAdmin.from("push_subscriptions").upsert(
      {
        user_id: userId,
        role,
        endpoint: data.endpoint,
        p256dh: data.p256dh,
        auth: data.auth,
        user_agent: data.user_agent ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "endpoint" },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const removePushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { endpoint: string }) => z.object({ endpoint: z.string().url() }).parse(d))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { error } = await supabaseAdmin
      .from("push_subscriptions")
      .delete()
      .eq("user_id", userId)
      .eq("endpoint", data.endpoint);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const SendInput = z.object({
  user_ids: z.array(z.string().uuid()).optional(),
  to_all: z.boolean().optional(),
  title: z.string().min(1).max(120),
  body: z.string().max(400).optional(),
  url: z.string().max(500).optional(),
  tag: z.string().max(80).optional(),
  also_save: z.boolean().optional(),
});

type PushSubRow = { endpoint: string; p256dh: string; auth: string };

async function roleForUser(userId: string) {
  const [{ data: adminRole }, { data: chef }, { data: rider }] = await Promise.all([
    supabaseAdmin.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle(),
    supabaseAdmin.from("chefs").select("id").eq("user_id", userId).limit(1).maybeSingle(),
    supabaseAdmin.from("riders").select("id").eq("user_id", userId).limit(1).maybeSingle(),
  ]);
  if (adminRole) return "admin";
  if (chef) return "chef";
  if (rider) return "rider";
  return "user";
}

export async function sendPushToSubscriptions(
  subs: PushSubRow[] | null | undefined,
  payload: PushPayload,
): Promise<PushDeliveryResult> {
  const rows = subs ?? [];
  if (rows.length === 0) return { sent: 0, failed: 0, subscribers: 0, stale: 0 };
  configureWebPush();

  const normalizedPayload = JSON.stringify({
    type: payload.type ?? "general",
    title: payload.title,
    body: payload.body ?? "",
    url: payload.url ?? "/",
    tag: payload.tag,
    orderId: payload.orderId,
    groupId: payload.groupId,
    planOrderId: payload.planOrderId,
    summary: payload.summary,
    badgeCount: payload.badgeCount,
    icon: payload.icon,
    image: payload.image,
  });

  let sent = 0;
  let failed = 0;
  const staleEndpoints: string[] = [];

  await Promise.all(
    rows.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          normalizedPayload,
        );
        sent++;
      } catch (err: unknown) {
        failed++;
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? Number((err as { statusCode?: unknown }).statusCode)
            : undefined;
        if (statusCode === 404 || statusCode === 410) staleEndpoints.push(s.endpoint);
        console.warn("[push] delivery failed", { statusCode, endpoint: s.endpoint.slice(0, 80) });
      }
    }),
  );

  if (staleEndpoints.length) {
    await supabaseAdmin.from("push_subscriptions").delete().in("endpoint", staleEndpoints);
  }

  return { sent, failed, subscribers: rows.length, stale: staleEndpoints.length };
}

export async function sendPushToUserIds(userIds: string[], payload: PushPayload): Promise<PushDeliveryResult> {
  const uniqueUserIds = Array.from(new Set(userIds.filter(Boolean)));
  if (uniqueUserIds.length === 0) return { sent: 0, failed: 0, subscribers: 0, stale: 0 };

  const { data: subs, error } = await supabaseAdmin
    .from("push_subscriptions")
    .select("endpoint, p256dh, auth")
    .in("user_id", uniqueUserIds);
  if (error) throw new Error(error.message);

  return sendPushToSubscriptions((subs ?? []) as PushSubRow[], payload);
}

/**
 * Send a push notification (admin only).
 * Optionally also saves an in-app notification row per user.
 */

export const listPushSubscribers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: roleRow } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .eq("role", "admin")
      .maybeSingle();
    if (!roleRow) throw new Error("Admin only");

    const { data: subs, error } = await supabaseAdmin
      .from("push_subscriptions")
      .select("user_id, user_agent, created_at")
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) throw new Error(error.message);

    const ids = Array.from(new Set((subs ?? []).map((s: any) => s.user_id)));
    let profiles: Record<string, { display_name: string | null }> = {};
    if (ids.length) {
      const { data: profs } = await supabaseAdmin
        .from("profiles")
        .select("id, display_name")
        .in("id", ids);
      profiles = Object.fromEntries(
        (profs ?? []).map((p: any) => [p.id, { display_name: p.display_name }]),
      );
    }
    const byUser = new Map<
      string,
      { user_id: string; display_name: string | null; devices: number; last_subscribed_at: string }
    >();
    for (const s of subs ?? []) {
      const u = (s as any).user_id as string;
      const prev = byUser.get(u);
      if (prev) {
        prev.devices += 1;
      } else {
        byUser.set(u, {
          user_id: u,
          display_name: profiles[u]?.display_name ?? null,
          devices: 1,
          last_subscribed_at: (s as any).created_at,
        });
      }
    }
    const users = Array.from(byUser.values()).sort((a, b) =>
      a.last_subscribed_at < b.last_subscribed_at ? 1 : -1,
    );
    return { users, total_subscriptions: subs?.length ?? 0, total_users: users.length };
  });

export const sendPushToUsers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => SendInput.parse(d))
  .handler(async ({ data, context }) => {
    const { userId } = context;
    const { data: roleRow } = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    if (!roleRow) throw new Error("Admin only");

    configureWebPush();

    let userIds: string[] = data.user_ids ?? [];
    if (data.to_all) {
      const { data: rows, error } = await supabaseAdmin.from("profiles").select("id").limit(10000);
      if (error) throw new Error(error.message);
      userIds = Array.from(new Set((rows ?? []).map((r: { id: string }) => r.id)));
    }
    if (userIds.length === 0) return { sent: 0, failed: 0, saved: 0, subscribers: 0 };

    const { data: subs, error: subsError } = await supabaseAdmin
      .from("push_subscriptions")
      .select("id, user_id, endpoint, p256dh, auth")
      .in("user_id", userIds);
    if (subsError) throw new Error(subsError.message);

    let saved = 0;
    if (data.also_save) {
      const rows = userIds.map((uid) => ({
        user_id: uid,
        title: data.title,
        body: data.body ?? null,
        link: data.url ?? null,
      }));
      const { error } = await supabaseAdmin.from("notifications").insert(rows);
      if (error) throw new Error(error.message);
      saved = rows.length;
    }

    const payload = JSON.stringify({
      title: data.title,
      body: data.body ?? "",
      url: data.url ?? "/",
      tag: data.tag,
    });

    let sent = 0;
    let failed = 0;
    const stale: string[] = [];
    await Promise.all(
      ((subs ?? []) as PushSubRow[]).map(async (s) => {
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            payload,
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
      }),
    );
    if (stale.length) {
      await supabaseAdmin.from("push_subscriptions").delete().in("endpoint", stale);
    }
    return { sent, failed, saved, subscribers: subs?.length ?? 0 };
  });
