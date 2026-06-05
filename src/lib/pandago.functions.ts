// TanStack server functions that wrap Pandago. All calls go through here.
// Server-only Pandago helpers and the admin Supabase client are imported
// INSIDE handlers via `await import(...)` so this file stays safe to import
// from client-reachable code (chef route, live-tracking sheet, etc.).

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const dispatchInput = z.object({
  groupId: z.string().uuid(),
});

const groupOnlyInput = z.object({
  groupId: z.string().uuid(),
});

const quoteInput = z.object({
  chefId: z.string().uuid(),
  customerLat: z.number().min(-90).max(90),
  customerLng: z.number().min(-180).max(180),
  amount: z.number().min(0).max(10_000_000),
});

export type DispatchResult = {
  ok: boolean;
  pandagoOrderId?: string;
  courierName?: string | null;
  courierPhone?: string | null;
  trackingLink?: string | null;
  status?: string | null;
  error?: string;
};

/** Quote Pandago delivery fee for a chef → customer trip. */
export const quotePandagoFeeFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(quoteInput.parse)
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { getPandagoFee } = await import("./pandago.server");

    const { data: chef } = await supabaseAdmin
      .from("chefs")
      .select("name, area, lat, lng")
      .eq("id", data.chefId)
      .maybeSingle();
    if (!chef?.lat || !chef?.lng) {
      return { fee: null, outOfRange: true as const, error: "Chef kitchen has no GPS pin yet" };
    }

    try {
      const r = await getPandagoFee({
        sender: {
          location: {
            address: chef.area ?? "Kitchen, Dhaka",
            latitude: Number(chef.lat),
            longitude: Number(chef.lng),
          },
        },
        recipient: {
          location: {
            address: "Customer address, Dhaka",
            latitude: data.customerLat,
            longitude: data.customerLng,
          },
        },
        payment_method: "PAID",
        amount: data.amount,
      });
      const fee = Math.round(r.estimated_delivery_fee ?? 0);
      return { fee, outOfRange: false as const };
    } catch (e) {
      return {
        fee: null,
        outOfRange: true as const,
        error: (e as Error).message.slice(0, 200),
      };
    }
  });

/** Chef taps "Find Rider" → create a Pandago order, store IDs, return courier info. */
export const dispatchPandagoOrderFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(dispatchInput.parse)
  .handler(async ({ data, context }): Promise<DispatchResult> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { createPandagoOrder, mapPandagoStatusToLocal } = await import("./pandago.server");

    // Authorize: caller must own the chef for this group OR be admin.
    const { data: rawGroup } = await supabaseAdmin
      .from("order_groups")
      .select(
        `id, order_id, chef_id, status, pandago_order_id, subtotal,
         chef:chefs(name, phone, area, lat, lng, user_id),
         order:orders(customer_name, phone, location, address_area, address_road, address_house, address_landmark, address_lat, address_lng, total, delivery_fee)`,
      )
      .eq("id", data.groupId)
      .maybeSingle();

    const group = rawGroup as null | {
      id: string;
      status: string;
      pandago_order_id: string | null;
      subtotal: number;
      chef: {
        name?: string;
        phone?: string;
        area?: string;
        lat?: number | null;
        lng?: number | null;
        user_id?: string;
      } | null;
      order: {
        customer_name?: string;
        phone?: string | null;
        location?: string;
        address_area?: string | null;
        address_road?: string | null;
        address_house?: string | null;
        address_landmark?: string | null;
        address_lat?: number | null;
        address_lng?: number | null;
        total?: number;
      } | null;
    };

    if (!group) return { ok: false, error: "Order group not found" };
    if (group.pandago_order_id) {
      return {
        ok: true,
        pandagoOrderId: group.pandago_order_id,
        error: "Already dispatched",
      };
    }

    const chef = group.chef;
    const order = group.order;
    if (!chef || !order) return { ok: false, error: "Order is missing chef or customer data" };

    if (chef.user_id !== context.userId) {
      // not the chef — allow admin via role check
      const { data: role } = await supabaseAdmin
        .from("user_roles")
        .select("role")
        .eq("user_id", context.userId)
        .eq("role", "admin")
        .maybeSingle();
      if (!role) return { ok: false, error: "Not authorized to dispatch this order" };
    }
    if (chef.lat == null || chef.lng == null) {
      return { ok: false, error: "Kitchen location is missing — pin it in chef settings" };
    }
    if (order.address_lat == null || order.address_lng == null) {
      return { ok: false, error: "Customer address has no GPS pin" };
    }

    const recipientAddress = [order.address_house, order.address_road, order.address_area]
      .filter(Boolean)
      .join(", ") || order.location || "Customer, Dhaka";

    const normalizePhone = (raw: string | null | undefined): string => {
      const digits = (raw ?? "").replace(/[^0-9]/g, "");
      if (digits.startsWith("880")) return `+${digits}`;
      if (digits.startsWith("0")) return `+880${digits.slice(1)}`;
      if (digits.length >= 10) return `+880${digits.slice(-10)}`;
      return raw ?? "";
    };

    try {
      const pandagoOrder = await createPandagoOrder({
        client_order_id: group.id,
        sender: {
          name: chef.name ?? "Home Chef",
          phone_number: normalizePhone(chef.phone),
          location: {
            address: chef.area ?? "Kitchen, Dhaka",
            latitude: Number(chef.lat),
            longitude: Number(chef.lng),
          },
        },
        recipient: {
          name: order.customer_name ?? "Customer",
          phone_number: normalizePhone(order.phone),
          location: {
            address: recipientAddress,
            latitude: Number(order.address_lat),
            longitude: Number(order.address_lng),
            notes: order.address_landmark ?? undefined,
          },
        },
        payment_method: "PAID",
        amount: Math.max(1, Math.round(order.total ?? group.subtotal ?? 1)),
        description: `Ghorer Ranna order ${group.id.slice(0, 8)}`,
      });

      const local = mapPandagoStatusToLocal(pandagoOrder.status);
      const patch: Record<string, unknown> = {
        pandago_order_id: pandagoOrder.order_id,
        pandago_status: pandagoOrder.status ?? null,
        pandago_tracking_link: pandagoOrder.tracking_link ?? null,
        courier_name: pandagoOrder.driver?.name ?? null,
        courier_phone: pandagoOrder.driver?.phone_number ?? null,
      };
      if (local && local !== group.status) patch.status = local;

      await supabaseAdmin.from("order_groups").update(patch as never).eq("id", group.id);

      return {
        ok: true,
        pandagoOrderId: pandagoOrder.order_id,
        courierName: pandagoOrder.driver?.name ?? null,
        courierPhone: pandagoOrder.driver?.phone_number ?? null,
        trackingLink: pandagoOrder.tracking_link ?? null,
        status: pandagoOrder.status ?? null,
      };
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
  });

/** Poll current courier coordinates + status for an order group. */
export const getPandagoTrackingFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(groupOnlyInput.parse)
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { getPandagoCoordinates, getPandagoOrder, mapPandagoStatusToLocal } =
      await import("./pandago.server");

    const { data: group } = await supabaseAdmin
      .from("order_groups")
      .select("id, status, pandago_order_id")
      .eq("id", data.groupId)
      .maybeSingle();
    if (!group?.pandago_order_id) {
      return { lat: null, lng: null, status: null, courierName: null, courierPhone: null };
    }

    const [coords, order] = await Promise.all([
      getPandagoCoordinates(group.pandago_order_id).catch(() => null),
      getPandagoOrder(group.pandago_order_id).catch(() => null),
    ]);

    // Persist latest info so realtime subscribers + closed sheets stay in sync.
    const local = mapPandagoStatusToLocal(order?.status);
    const patch: Record<string, unknown> = {
      pandago_status: order?.status ?? null,
      courier_name: order?.driver?.name ?? null,
      courier_phone: order?.driver?.phone_number ?? null,
    };
    if (coords) {
      patch.courier_lat = coords.latitude;
      patch.courier_lng = coords.longitude;
      patch.courier_updated_at = new Date(
        (coords.updated_at ?? Math.floor(Date.now() / 1000)) * 1000,
      ).toISOString();
    }
    if (local && local !== group.status) {
      patch.status = local;
      if (local === "On the way") patch.picked_up_at = new Date().toISOString();
      if (local === "Delivered") patch.delivered_at = new Date().toISOString();
    }
    await supabaseAdmin.from("order_groups").update(patch as never).eq("id", group.id);

    return {
      lat: coords?.latitude ?? null,
      lng: coords?.longitude ?? null,
      status: order?.status ?? null,
      courierName: order?.driver?.name ?? null,
      courierPhone: order?.driver?.phone_number ?? null,
      trackingLink: order?.tracking_link ?? null,
    };
  });

/** Admin / chef-initiated cancellation of a Pandago dispatch. */
export const cancelPandagoOrderFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(groupOnlyInput.parse)
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { cancelPandagoOrder } = await import("./pandago.server");
    const { data: group } = await supabaseAdmin
      .from("order_groups")
      .select("pandago_order_id")
      .eq("id", data.groupId)
      .maybeSingle();
    if (!group?.pandago_order_id) return { ok: false, error: "Not dispatched" };
    try {
      await cancelPandagoOrder(group.pandago_order_id);
      await supabaseAdmin
        .from("order_groups")
        .update({ pandago_status: "CANCELLED" })
        .eq("id", data.groupId);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
  });
