import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  computeQuote,
  DEFAULT_PRICING,
  type PricingConfig,
  type Quote,
  type WeatherLevel,
} from "./delivery-pricing";
import { getRoute, haversineKm } from "./routing";

async function loadConfig(): Promise<PricingConfig> {
  const { data } = await supabaseAdmin
    .from("delivery_pricing_config")
    .select("*")
    .limit(1)
    .maybeSingle();
  if (!data) return DEFAULT_PRICING;
  return {
    base_bands: (data.base_bands as PricingConfig["base_bands"]) ?? DEFAULT_PRICING.base_bands,
    max_service_min: data.max_service_min ?? DEFAULT_PRICING.max_service_min,
    nearby_radius_km: Number(data.nearby_radius_km ?? DEFAULT_PRICING.nearby_radius_km),
    surge_cap: Number(data.surge_cap ?? DEFAULT_PRICING.surge_cap),
    surge_busy: Number(data.surge_busy ?? DEFAULT_PRICING.surge_busy),
    surge_very_busy: Number(data.surge_very_busy ?? DEFAULT_PRICING.surge_very_busy),
    weather_light: data.weather_light ?? DEFAULT_PRICING.weather_light,
    weather_medium: data.weather_medium ?? DEFAULT_PRICING.weather_medium,
    weather_heavy: data.weather_heavy ?? DEFAULT_PRICING.weather_heavy,
    effort_bonus_mid: data.effort_bonus_mid ?? DEFAULT_PRICING.effort_bonus_mid,
    effort_bonus_long: data.effort_bonus_long ?? DEFAULT_PRICING.effort_bonus_long,
    speed_bonus_max: data.speed_bonus_max ?? DEFAULT_PRICING.speed_bonus_max,
    batch_bonus_per_extra: data.batch_bonus_per_extra ?? DEFAULT_PRICING.batch_bonus_per_extra,
  };
}

async function fetchWeather(lat: number, lng: number): Promise<WeatherLevel> {
  try {
    const r = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=precipitation,rain&timezone=auto`,
    );
    if (!r.ok) return "none";
    const j = (await r.json()) as { current?: { precipitation?: number; rain?: number } };
    const mm = Math.max(j.current?.precipitation ?? 0, j.current?.rain ?? 0);
    if (mm >= 4) return "heavy";
    if (mm >= 1.5) return "medium";
    if (mm >= 0.2) return "light";
    return "none";
  } catch {
    return "none";
  }
}

export const quoteDelivery = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      chefId: z.string().uuid(),
      customerLat: z.number(),
      customerLng: z.number(),
    }).parse,
  )
  .handler(async ({ data }): Promise<Quote> => {
    const cfg = await loadConfig();
    const { data: chef } = await supabaseAdmin
      .from("chefs")
      .select("lat, lng")
      .eq("id", data.chefId)
      .maybeSingle();

    const chefLat = chef?.lat != null ? Number(chef.lat) : null;
    const chefLng = chef?.lng != null ? Number(chef.lng) : null;
    if (chefLat == null || chefLng == null) {
      // No chef coords — fall back to a "Standard" quote.
      return computeQuote({
        expectedMin: 25,
        expectedKm: 4,
        weather: "none",
        cfg,
      });
    }

    const from: [number, number] = [chefLat, chefLng];
    const to: [number, number] = [data.customerLat, data.customerLng];
    const route = await getRoute(from, to);
    const km = route?.distanceKm ?? haversineKm(from, to);
    // Estimate at ~22 km/h scooter average if OSRM unavailable.
    const minutes = route?.durationMin ?? Math.max(5, Math.round((km / 22) * 60));

    const weather = await fetchWeather(data.customerLat, data.customerLng);
    return computeQuote({ expectedMin: minutes, expectedKm: km, weather, cfg });
  });

export const getPricingConfig = createServerFn({ method: "GET" }).handler(async () => {
  return await loadConfig();
});

export const updatePricingConfig = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      max_service_min: z.number().int().min(15).max(120).optional(),
      nearby_radius_km: z.number().min(1).max(20).optional(),
      surge_cap: z.number().min(1).max(2).optional(),
      surge_busy: z.number().min(1).max(2).optional(),
      surge_very_busy: z.number().min(1).max(2).optional(),
      weather_light: z.number().int().min(0).max(100).optional(),
      weather_medium: z.number().int().min(0).max(100).optional(),
      weather_heavy: z.number().int().min(0).max(100).optional(),
      effort_bonus_mid: z.number().int().min(0).max(100).optional(),
      effort_bonus_long: z.number().int().min(0).max(200).optional(),
      speed_bonus_max: z.number().int().min(0).max(50).optional(),
      batch_bonus_per_extra: z.number().int().min(0).max(100).optional(),
      base_bands: z
        .array(
          z.object({
            max_min: z.number().int().min(1).max(120),
            fee: z.number().int().min(0).max(500),
            label: z.string().min(1).max(40),
          }),
        )
        .min(1)
        .max(8)
        .optional(),
    }).parse,
  )
  .handler(async ({ data, context }) => {
    // Verify caller is admin (use authed client so RLS / has_role applies).
    const { data: roleRow, error: roleErr } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .eq("role", "admin")
      .maybeSingle();
    if (roleErr || !roleRow) throw new Response("Forbidden", { status: 403 });

    const { data: row } = await supabaseAdmin
      .from("delivery_pricing_config")
      .select("id")
      .limit(1)
      .maybeSingle();
    if (!row) throw new Error("Pricing config row missing");
    const { error } = await supabaseAdmin
      .from("delivery_pricing_config")
      .update({ ...data, updated_at: new Date().toISOString() })
      .eq("id", row.id);
    if (error) throw error;
    return { ok: true };
  });
