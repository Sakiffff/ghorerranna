// Pandago webhook receiver. Register this URL in the Pandago Merchant Portal:
//   https://ghorerranna.lovable.app/api/public/pandago/callback?secret=<PANDAGO_WEBHOOK_SECRET>
//
// Validates a shared secret (query string OR `x-pandago-secret` header), then
// updates the matching order_groups row with courier + status changes.

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/pandago/callback")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const expected = process.env.PANDAGO_WEBHOOK_SECRET;
        if (!expected) return new Response("Webhook not configured", { status: 503 });

        const url = new URL(request.url);
        const provided =
          request.headers.get("x-pandago-secret") ??
          url.searchParams.get("secret") ??
          "";
        if (provided !== expected) {
          return new Response("Invalid signature", { status: 401 });
        }

        let payload: Record<string, unknown> = {};
        try {
          payload = (await request.json()) as Record<string, unknown>;
        } catch {
          return new Response("Bad JSON", { status: 400 });
        }

        const clientOrderId = String(payload.client_order_id ?? "");
        const pandagoOrderId = String(payload.order_id ?? "");
        if (!clientOrderId && !pandagoOrderId) {
          return new Response("Missing order id", { status: 400 });
        }

        const status = (payload.status as string | undefined) ?? null;
        const driver = (payload.driver ?? null) as
          | { name?: string; phone_number?: string }
          | null;
        const coords =
          (payload.coordinates ?? null) as
            | { latitude?: number; longitude?: number; updated_at?: number }
            | null;
        const trackingLink = (payload.tracking_link as string | undefined) ?? null;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { mapPandagoStatusToLocal } = await import("@/lib/pandago.server");

        const patch: Record<string, unknown> = {};
        if (status) patch.pandago_status = status;
        if (driver?.name) patch.courier_name = driver.name;
        if (driver?.phone_number) patch.courier_phone = driver.phone_number;
        if (trackingLink) patch.pandago_tracking_link = trackingLink;
        if (coords?.latitude != null && coords?.longitude != null) {
          patch.courier_lat = coords.latitude;
          patch.courier_lng = coords.longitude;
          patch.courier_updated_at = new Date(
            (coords.updated_at ?? Math.floor(Date.now() / 1000)) * 1000,
          ).toISOString();
        }
        const local = mapPandagoStatusToLocal(status);
        if (local) {
          patch.status = local;
          if (local === "On the way") patch.picked_up_at = new Date().toISOString();
          if (local === "Delivered") patch.delivered_at = new Date().toISOString();
        }

        const query = supabaseAdmin.from("order_groups").update(patch as never);
        const { error } = await (clientOrderId
          ? query.eq("id", clientOrderId)
          : query.eq("pandago_order_id", pandagoOrderId));

        if (error) {
          return new Response(`DB update failed: ${error.message}`, { status: 500 });
        }
        return new Response("ok", { status: 200 });
      },
    },
  },
});
