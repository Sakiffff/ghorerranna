// Server-only SSLCommerz helpers. Never import from client code.
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const SSLCZ_SANDBOX = true; // Phase 1: sandbox only

export const SSLCZ_BASE = SSLCZ_SANDBOX
  ? "https://sandbox.sslcommerz.com"
  : "https://securepay.sslcommerz.com";

export const SSLCZ_SESSION_URL = `${SSLCZ_BASE}/gwprocess/v4/api.php`;
export const SSLCZ_VALIDATOR_URL = `${SSLCZ_BASE}/validator/api/validationserverAPI.php`;

export type PendingPayload = {
  customerName: string;
  location: string;
  deliveryFee: number;
  phone: string;
  addressArea: string;
  addressRoad?: string;
  addressHouse?: string;
  addressLandmark?: string;
  addressLat?: number | null;
  addressLng?: number | null;
  promoCode?: string | null;
  discount?: number;
  expectedDurationMin?: number;
  expectedDistanceKm?: number;
  riderSelections?: Record<
    string,
    { riderType: "walker" | "cyclist" | "scooter"; fee: number; etaMin?: number }
  >;
  items: { dishId: string; chefId: string; qty: number }[];
};

/** Validate a SSLCommerz payment then materialize the real order. Idempotent. */
export async function verifyAndMaterializeOrder(params: {
  tran_id: string;
  val_id?: string;
  amount?: string | number;
  bank_tran_id?: string;
  card_type?: string;
  card_brand?: string;
  raw: Record<string, unknown>;
}): Promise<{ ok: boolean; orderId?: string; reason?: string }> {
  const { tran_id, val_id, raw } = params;

  // Look up pending order
  const { data: pending } = await supabaseAdmin
    .from("pending_orders")
    .select("*")
    .eq("tran_id", tran_id)
    .maybeSingle();
  if (!pending) return { ok: false, reason: "pending_not_found" };
  if (pending.status === "paid" && pending.order_id) {
    return { ok: true, orderId: pending.order_id };
  }

  // Validate via SSLCommerz validator
  const storeId = process.env.SSLCZ_STORE_ID!;
  const storePass = process.env.SSLCZ_STORE_PASSWORD!;
  if (!val_id) {
    await recordPayment({ tran_id, params, customer_id: pending.customer_id, status: "failed", raw });
    return { ok: false, reason: "no_val_id" };
  }
  const url = `${SSLCZ_VALIDATOR_URL}?val_id=${encodeURIComponent(val_id)}&store_id=${encodeURIComponent(
    storeId,
  )}&store_passwd=${encodeURIComponent(storePass)}&v=1&format=json`;
  let validator: Record<string, unknown> = {};
  try {
    const r = await fetch(url);
    validator = (await r.json()) as Record<string, unknown>;
  } catch (e) {
    return { ok: false, reason: "validator_unreachable" };
  }
  const status = String(validator.status ?? "");
  const valTranId = String(validator.tran_id ?? "");
  const validAmount = Number(validator.amount ?? 0);
  const expected = Number(pending.amount);

  const isValid =
    (status === "VALID" || status === "VALIDATED") &&
    valTranId === tran_id &&
    validAmount >= expected - 0.5; // tolerate rounding

  if (!isValid) {
    await recordPayment({
      tran_id,
      params,
      customer_id: pending.customer_id,
      status: "failed",
      raw: { ...raw, validator },
    });
    await supabaseAdmin.from("pending_orders").update({ status: "failed", updated_at: new Date().toISOString() }).eq("id", pending.id);
    return { ok: false, reason: `invalid:${status}` };
  }

  // Materialize order from snapshot
  const payload = pending.payload as PendingPayload;
  const orderId = await materializeOrder(pending.customer_id, pending.id, tran_id, payload);

  await recordPayment({
    tran_id,
    params,
    customer_id: pending.customer_id,
    status: "paid",
    order_id: orderId,
    pending_order_id: pending.id,
    val_id,
    raw: { ...raw, validator },
  });

  await supabaseAdmin
    .from("pending_orders")
    .update({ status: "paid", order_id: orderId, updated_at: new Date().toISOString() })
    .eq("id", pending.id);

  // Notify chefs via existing notify path (best-effort).
  // Do this directly with admin client since we're not in a user context.
  try {
    const { data: groups } = await supabaseAdmin
      .from("order_groups")
      .select("id, subtotal, chefs!inner(user_id, name)")
      .eq("order_id", orderId);
    const rows = (groups ?? []) as Array<{
      id: string;
      subtotal: number;
      chefs: { user_id: string; name: string };
    }>;
    if (rows.length) {
      await supabaseAdmin.from("notifications").insert(
        rows.map((g) => ({
          user_id: g.chefs.user_id,
          title: "New order received! 🍽️",
          body: `Online payment received (৳${g.subtotal}). Tap to start cooking.`,
          link: "/",
        })),
      );
    }
  } catch {
    /* ignore */
  }

  return { ok: true, orderId };
}

async function recordPayment(args: {
  tran_id: string;
  customer_id: string;
  status: "paid" | "failed";
  order_id?: string;
  pending_order_id?: string;
  val_id?: string;
  params: { amount?: string | number; bank_tran_id?: string; card_type?: string; card_brand?: string };
  raw: Record<string, unknown>;
}) {
  await supabaseAdmin.from("payments").insert({
    tran_id: args.tran_id,
    val_id: args.val_id ?? null,
    bank_tran_id: args.params.bank_tran_id ?? null,
    customer_id: args.customer_id,
    order_id: args.order_id ?? null,
    pending_order_id: args.pending_order_id ?? null,
    amount: Number(args.params.amount ?? 0),
    currency: "BDT",
    card_type: args.params.card_type ?? null,
    card_brand: args.params.card_brand ?? null,
    status: args.status,
    raw: args.raw as never,
  });
}

async function materializeOrder(
  customerId: string,
  pendingId: string,
  tranId: string,
  p: PendingPayload,
): Promise<string> {
  // Pull dish & chef info from DB to snapshot price/name
  const dishIds = Array.from(new Set(p.items.map((i) => i.dishId)));
  const { data: dishes } = await supabaseAdmin
    .from("dishes")
    .select("id, chef_id, name, price")
    .in("id", dishIds);
  const dishMap = new Map((dishes ?? []).map((d) => [d.id, d]));

  const total = p.items.reduce((s, it) => {
    const d = dishMap.get(it.dishId);
    return s + (d ? d.price * it.qty : 0);
  }, 0);

  const { data: ord, error: ordErr } = await supabaseAdmin
    .from("orders")
    .insert({
      customer_id: customerId,
      customer_name: p.customerName,
      location: p.location,
      trx_id: tranId,
      total,
      delivery_fee: p.deliveryFee,
      platform_fee: 9,
      delivery_method: "ssl",
      phone: p.phone,
      address_area: p.addressArea,
      address_road: p.addressRoad ?? null,
      address_house: p.addressHouse ?? null,
      address_landmark: p.addressLandmark ?? null,
      address_lat: p.addressLat ?? null,
      address_lng: p.addressLng ?? null,
      promo_code: p.promoCode ?? null,
      discount: p.discount ?? 0,
      expected_duration_min: p.expectedDurationMin ?? null,
      expected_distance_km: p.expectedDistanceKm ?? null,
    })
    .select("id")
    .single();
  if (ordErr || !ord) throw ordErr ?? new Error("Order failed");

  // Group by chef
  const groups = new Map<string, { subtotal: number; items: typeof p.items }>();
  for (const it of p.items) {
    const d = dishMap.get(it.dishId);
    if (!d) continue;
    const g = groups.get(d.chef_id) ?? { subtotal: 0, items: [] };
    g.subtotal += d.price * it.qty;
    g.items.push(it);
    groups.set(d.chef_id, g);
  }

  const groupInserts = Array.from(groups.entries()).map(([chefId, g]) => ({
    order_id: ord.id,
    chef_id: chefId,
    subtotal: g.subtotal,
    selected_rider_type: p.riderSelections?.[chefId]?.riderType ?? null,
  }));
  const { data: insertedGroups, error: gErr } = await supabaseAdmin
    .from("order_groups")
    .insert(groupInserts)
    .select("id, chef_id");
  if (gErr || !insertedGroups) throw gErr ?? new Error("Group insert failed");

  const itemRows = insertedGroups.flatMap((ig) => {
    const g = groups.get(ig.chef_id)!;
    return g.items.map((it) => {
      const d = dishMap.get(it.dishId)!;
      return {
        group_id: ig.id,
        dish_id: it.dishId,
        dish_name: d.name,
        price: d.price,
        qty: it.qty,
      };
    });
  });
  if (itemRows.length) {
    await supabaseAdmin.from("order_items").insert(itemRows);
  }

  if (p.promoCode) {
    await supabaseAdmin
      .from("customer_promos")
      .update({ used_at: new Date().toISOString(), used_order_id: ord.id })
      .eq("user_id", customerId)
      .eq("code", p.promoCode);
  }

  return ord.id;
}
