import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { SSLCZ_SESSION_URL, type PendingPayload } from "./sslcz.server";

const ItemSchema = z.object({
  dishId: z.string().uuid(),
  chefId: z.string().uuid(),
  qty: z.number().int().positive().max(50),
});

const InputSchema = z.object({
  customerName: z.string().min(1).max(120),
  phone: z.string().regex(/^01[0-9]{9}$/),
  location: z.string().max(500),
  addressArea: z.string().max(120),
  addressRoad: z.string().max(120).optional(),
  addressHouse: z.string().max(120).optional(),
  addressLandmark: z.string().max(200).optional(),
  addressLat: z.number().nullable().optional(),
  addressLng: z.number().nullable().optional(),
  deliveryFee: z.number().int().min(0).max(2000),
  expectedDurationMin: z.number().min(0).max(500).optional(),
  expectedDistanceKm: z.number().min(0).max(100).optional(),
  promoCode: z.string().max(50).nullable().optional(),
  discount: z.number().int().min(0).max(5000).optional(),
  riderSelections: z
    .record(
      z.string().uuid(),
      z.object({
        riderType: z.enum(["walker", "cyclist", "scooter"]),
        fee: z.number().int().min(0).max(1000),
        etaMin: z.number().min(0).max(500).optional(),
      }),
    )
    .optional(),
  items: z.array(ItemSchema).min(1).max(50),
  origin: z.string().url(),
});

export const createSslczSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => InputSchema.parse(d))
  .handler(async ({ data, context }) => {
    const userId = context.userId;

    // Recompute item subtotal from DB (anti-tamper)
    const dishIds = Array.from(new Set(data.items.map((i) => i.dishId)));
    const { data: dishes, error: dErr } = await supabaseAdmin
      .from("dishes")
      .select("id, price")
      .in("id", dishIds);
    if (dErr) throw new Error("Could not load dishes");
    const priceMap = new Map((dishes ?? []).map((d) => [d.id, d.price]));
    let subtotal = 0;
    for (const it of data.items) {
      const p = priceMap.get(it.dishId);
      if (p == null) throw new Error("Some items are no longer available");
      subtotal += p * it.qty;
    }

    const platformFee = 9;
    const amount = Math.max(1, subtotal + data.deliveryFee + platformFee - (data.discount ?? 0));

    const tranId = `GR-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

    const payload: PendingPayload = {
      customerName: data.customerName,
      location: data.location,
      deliveryFee: data.deliveryFee,
      phone: data.phone,
      addressArea: data.addressArea,
      addressRoad: data.addressRoad,
      addressHouse: data.addressHouse,
      addressLandmark: data.addressLandmark,
      addressLat: data.addressLat ?? null,
      addressLng: data.addressLng ?? null,
      promoCode: data.promoCode ?? null,
      discount: data.discount ?? 0,
      expectedDurationMin: data.expectedDurationMin,
      expectedDistanceKm: data.expectedDistanceKm,
      riderSelections: data.riderSelections,
      items: data.items,
    };

    const { error: pErr } = await supabaseAdmin.from("pending_orders").insert({
      tran_id: tranId,
      customer_id: userId,
      amount,
      currency: "BDT",
      payload: payload as never,
      status: "pending",
    });
    if (pErr) throw new Error("Could not save pending order");

    const storeId = process.env.SSLCZ_STORE_ID;
    const storePass = process.env.SSLCZ_STORE_PASSWORD;
    if (!storeId || !storePass) throw new Error("Payment gateway not configured");

    const origin = data.origin.replace(/\/$/, "");
    const form = new URLSearchParams();
    form.set("store_id", storeId);
    form.set("store_passwd", storePass);
    form.set("total_amount", String(amount));
    form.set("currency", "BDT");
    form.set("tran_id", tranId);
    form.set("success_url", `${origin}/api/public/sslcz/success`);
    form.set("fail_url", `${origin}/api/public/sslcz/fail`);
    form.set("cancel_url", `${origin}/api/public/sslcz/cancel`);
    form.set("ipn_url", `${origin}/api/public/sslcz/ipn`);
    form.set("shipping_method", "Courier");
    form.set("product_name", "Ghorer Ranna Order");
    form.set("product_category", "Food");
    form.set("product_profile", "general");
    form.set("cus_name", data.customerName);
    form.set("cus_email", "noreply@ghorerranna.app");
    form.set("cus_add1", `${data.addressHouse ?? ""} ${data.addressArea}`.trim() || "Dhaka");
    form.set("cus_city", "Dhaka");
    form.set("cus_postcode", "1205");
    form.set("cus_country", "Bangladesh");
    form.set("cus_phone", data.phone);
    form.set("ship_name", data.customerName);
    form.set("ship_add1", data.addressArea || "Dhaka");
    form.set("ship_city", "Dhaka");
    form.set("ship_postcode", "1205");
    form.set("ship_country", "Bangladesh");
    form.set("multi_card_name", "bkash");

    const r = await fetch(SSLCZ_SESSION_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
    });
    const json = (await r.json()) as { status?: string; GatewayPageURL?: string; failedreason?: string };
    if (json.status !== "SUCCESS" || !json.GatewayPageURL) {
      throw new Error(json.failedreason || "Could not start payment session");
    }

    return { gatewayUrl: json.GatewayPageURL, tranId, amount };
  });
