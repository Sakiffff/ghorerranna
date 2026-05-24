import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { computeQuote, type RiderType } from "./delivery-pricing";
import { getRoute, haversineKm } from "./routing";
import { coordsForArea } from "./zones";

const PLATFORM_FEE = 9;

const placeOrderSchema = z.object({
  customerName: z.string().trim().min(1).max(120),
  location: z.string().trim().min(1).max(500),
  trxId: z.string().trim().max(120).default(""),
  bkashSenderNumber: z.string().trim().max(40).optional().nullable(),
  deliveryMethod: z.enum(["cod", "bkash"]),
  phone: z.string().trim().min(1).max(40),
  addressArea: z.string().trim().min(1).max(120),
  addressRoad: z.string().trim().max(200).optional().nullable(),
  addressHouse: z.string().trim().max(200).optional().nullable(),
  addressLandmark: z.string().trim().max(200).optional().nullable(),
  addressLat: z.number().min(-90).max(90).optional().nullable(),
  addressLng: z.number().min(-180).max(180).optional().nullable(),
  promoCode: z.string().trim().max(40).optional().nullable(),
  expectedDurationMin: z.number().int().nonnegative().max(1000).optional().nullable(),
  expectedDistanceKm: z.number().nonnegative().max(200).optional().nullable(),
  surgeMultiplier: z.number().min(0.5).max(5).optional().nullable(),
  weatherFee: z.number().int().min(0).max(200).optional().nullable(),
  riderSelections: z
    .record(
      z.string().uuid(),
      z.object({
        riderType: z.enum(["walker", "cyclist", "scooter"]),
      }),
    )
    .optional()
    .nullable(),
  items: z
    .array(
      z.object({
        dishId: z.string().uuid(),
        qty: z.number().int().positive().max(50),
      }),
    )
    .min(1)
    .max(50),
});

export const placeOrderFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => placeOrderSchema.parse(d))
  .handler(async ({ data, context }) => {
    const userId = context.userId;

    // 1) Re-fetch dish prices + chef ids from DB
    const dishIds = Array.from(new Set(data.items.map((i) => i.dishId)));
    const { data: dishRows, error: dishErr } = await supabaseAdmin
      .from("dishes")
      .select("id, price, name, chef_id, is_available")
      .in("id", dishIds);
    if (dishErr) throw new Error(dishErr.message);
    type DishLite = { id: string; price: number; name: string; chef_id: string; is_available: boolean };
    const dishById = new Map<string, DishLite>(
      ((dishRows ?? []) as DishLite[]).map((d) => [d.id, d]),
    );
    for (const item of data.items) {
      const dish = dishById.get(item.dishId);
      if (!dish) throw new Error("Invalid dish in cart");
      if (dish.is_available === false) throw new Error(`Dish "${dish.name}" is no longer available`);
    }

    // 2) Authoritative total = sum(db_price * qty)
    const total = data.items.reduce((s, i) => s + dishById.get(i.dishId)!.price * i.qty, 0);

    // 3) Group by chef + recompute per-chef delivery fee
    type Group = { chefId: string; subtotal: number; items: { dishId: string; qty: number; price: number; name: string }[] };
    const groups = new Map<string, Group>();
    for (const it of data.items) {
      const dish = dishById.get(it.dishId)!;
      const g = groups.get(dish.chef_id) ?? { chefId: dish.chef_id, subtotal: 0, items: [] };
      g.items.push({ dishId: dish.id, qty: it.qty, price: dish.price, name: dish.name });
      g.subtotal += dish.price * it.qty;
      groups.set(dish.chef_id, g);
    }

    // Fetch chef coords for delivery fee computation
    const chefIds = Array.from(groups.keys());
    const { data: chefRows } = await supabaseAdmin
      .from("chefs")
      .select("id, lat, lng, area")
      .in("id", chefIds);
    const chefById = new Map(
      ((chefRows ?? []) as { id: string; lat: number | null; lng: number | null; area: string | null }[]).map((c) => [c.id, c]),
    );

    // 4) Authoritative delivery fee = sum of per-chef quoted fee for selected rider type
    let deliveryFee = 0;
    if (data.addressLat != null && data.addressLng != null) {
      for (const [chefId, g] of groups) {
        const chef = chefById.get(chefId);
        if (!chef) continue;
        let lat = chef.lat != null ? Number(chef.lat) : null;
        let lng = chef.lng != null ? Number(chef.lng) : null;
        if (lat == null || lng == null) {
          const fb = coordsForArea(chef.area ?? null);
          if (fb) {
            lat = fb[0];
            lng = fb[1];
          }
        }
        if (lat == null || lng == null) continue;
        const from: [number, number] = [lat, lng];
        const to: [number, number] = [data.addressLat, data.addressLng];
        const route = await getRoute(from, to).catch(() => null);
        const km = route?.distanceKm ?? haversineKm(from, to) * 1.3;
        const driveMin = route?.durationMin ?? null;
        const quote = computeQuote(km, g.subtotal, undefined, driveMin);
        const selectedType: RiderType =
          (data.riderSelections?.[chefId]?.riderType as RiderType | undefined) ?? "scooter";
        const option =
          quote.options.find((o) => o.type === selectedType && o.eligible) ??
          quote.options.find((o) => o.eligible);
        if (!option) throw new Error("Address out of delivery range");
        deliveryFee += option.fee;
      }
    }

    // 5) Validate promo + authoritative discount
    let discount = 0;
    let promoCodeStr: string | null = null;
    if (data.promoCode) {
      const code = data.promoCode.trim();
      const { data: cp } = await supabaseAdmin
        .from("customer_promos")
        .select("code, used_at, promo_codes!inner(active, amount, min_order, expires_at)")
        .eq("user_id", userId)
        .eq("code", code)
        .is("used_at", null)
        .maybeSingle();
      const promo = (cp as { code: string; used_at: string | null; promo_codes?: { active: boolean; amount: number; min_order: number; expires_at: string | null } } | null);
      if (promo && promo.promo_codes?.active) {
        const pc = promo.promo_codes;
        const notExpired = !pc.expires_at || new Date(pc.expires_at).getTime() > Date.now();
        if (notExpired && total >= (pc.min_order ?? 0)) {
          discount = Math.min(pc.amount, total);
          promoCodeStr = code;
        }
      }
      // If promo invalid, silently drop it rather than failing the order
    }

    // 6) Insert order with authoritative values (RLS still requires auth.uid() = customer_id)
    const { data: ord, error: ordErr } = await supabaseAdmin
      .from("orders")
      .insert({
        customer_id: userId,
        customer_name: data.customerName,
        location: data.location,
        trx_id: data.trxId,
        total,
        delivery_fee: deliveryFee,
        platform_fee: PLATFORM_FEE,
        delivery_method: data.deliveryMethod,
        bkash_sender_number: data.bkashSenderNumber ?? null,
        bkash_trx_id: data.deliveryMethod === "bkash" ? data.trxId : null,
        payment_status: "pending",
        payment_submitted_at: data.deliveryMethod === "bkash" ? new Date().toISOString() : null,
        phone: data.phone,
        address_area: data.addressArea,
        address_road: data.addressRoad ?? null,
        address_house: data.addressHouse ?? null,
        address_landmark: data.addressLandmark ?? null,
        address_lat: data.addressLat ?? null,
        address_lng: data.addressLng ?? null,
        promo_code: promoCodeStr,
        discount,
        expected_duration_min: data.expectedDurationMin ?? null,
        expected_distance_km: data.expectedDistanceKm ?? null,
        surge_multiplier: data.surgeMultiplier ?? 1.0,
        weather_fee: data.weatherFee ?? 0,
      })
      .select("id")
      .single();
    if (ordErr || !ord) throw new Error(ordErr?.message ?? "Order failed");

    const groupInserts = Array.from(groups.values()).map((g) => ({
      order_id: ord.id,
      chef_id: g.chefId,
      subtotal: g.subtotal,
      selected_rider_type: data.riderSelections?.[g.chefId]?.riderType ?? null,
    }));
    const { data: insertedGroups, error: gErr } = await supabaseAdmin
      .from("order_groups")
      .insert(groupInserts)
      .select("id, chef_id");
    if (gErr || !insertedGroups) throw new Error(gErr?.message ?? "Group insert failed");

    const itemRows = insertedGroups.flatMap((ig) => {
      const g = groups.get(ig.chef_id as string)!;
      return g.items.map((it) => ({
        group_id: ig.id,
        dish_id: it.dishId,
        dish_name: it.name,
        price: it.price,
        qty: it.qty,
      }));
    });
    const { error: iErr } = await supabaseAdmin.from("order_items").insert(itemRows);
    if (iErr) throw new Error(iErr.message);

    if (promoCodeStr) {
      await supabaseAdmin
        .from("customer_promos")
        .update({ used_at: new Date().toISOString(), used_order_id: ord.id })
        .eq("user_id", userId)
        .eq("code", promoCodeStr);
    }

    return { orderId: ord.id as string, total, deliveryFee, discount };
  });
