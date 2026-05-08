import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { computeQuote, type Quote } from "./delivery-pricing";
import { getRoute, haversineKm } from "./routing";

export const quoteDelivery = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      chefId: z.string().uuid(),
      customerLat: z.number(),
      customerLng: z.number(),
      orderValue: z.number().min(0).default(0),
    }).parse,
  )
  .handler(async ({ data }): Promise<Quote> => {
    const { data: chef } = await supabaseAdmin
      .from("chefs")
      .select("lat, lng")
      .eq("id", data.chefId)
      .maybeSingle();

    const chefLat = chef?.lat != null ? Number(chef.lat) : null;
    const chefLng = chef?.lng != null ? Number(chef.lng) : null;
    if (chefLat == null || chefLng == null) {
      // No chef coords — assume a 3km hyperlocal default so options still appear.
      return computeQuote(3, data.orderValue);
    }

    const from: [number, number] = [chefLat, chefLng];
    const to: [number, number] = [data.customerLat, data.customerLng];
    const route = await getRoute(from, to);
    const km = route?.distanceKm ?? haversineKm(from, to);
    return computeQuote(km, data.orderValue);
  });
