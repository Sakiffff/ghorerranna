import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { computeQuote, type Quote } from "./delivery-pricing";
import { getRoute, haversineKm } from "./routing";
import { coordsForArea } from "./zones";

export const quoteDelivery = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      chefId: z.string().uuid(),
      customerLat: z.number().min(-90).max(90),
      customerLng: z.number().min(-180).max(180),
      orderValue: z.number().min(0).max(10_000_000).default(0),
    }).parse,
  )
  .handler(async ({ data }): Promise<Quote> => {
    const { data: chef } = await supabaseAdmin
      .from("chefs")
      .select("lat, lng, area")
      .eq("id", data.chefId)
      .maybeSingle();

    let chefLat = chef?.lat != null ? Number(chef.lat) : null;
    let chefLng = chef?.lng != null ? Number(chef.lng) : null;

    // Fallback: derive coordinates from chef's area when lat/lng missing
    if (chefLat == null || chefLng == null) {
      const fallback = coordsForArea(chef?.area ?? null);
      if (fallback) {
        chefLat = fallback[0];
        chefLng = fallback[1];
      }
    }

    if (chefLat == null || chefLng == null) {
      // Truly unknown chef location → mark out of range so customer is warned.
      return { expectedKm: 0, options: [], outOfRange: true };
    }

    const from: [number, number] = [chefLat, chefLng];
    const to: [number, number] = [data.customerLat, data.customerLng];
    const route = await getRoute(from, to);
    // Prefer real OSRM road distance + duration over straight-line.
    const km = route?.distanceKm ?? haversineKm(from, to) * 1.3; // 1.3 = road-vs-crow correction
    const driveMin = route?.durationMin ?? null;
    return computeQuote(km, data.orderValue, undefined, driveMin);
  });
