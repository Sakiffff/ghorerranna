import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { estimatePathaoFare } from "./pathao-fare";
import { getRoute, haversineKm } from "./routing";
import { coordsForArea } from "./zones";

export type DeliveryQuote =
  | { mode: "own"; fee: number; label: string; free: boolean; threshold?: number | null }
  | { mode: "pathao"; fee: number; km: number; label: string; surgeLabel: string }
  | { mode: "unavailable"; reason: string };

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
  .handler(async ({ data }): Promise<DeliveryQuote> => {
    const { data: chef } = await supabaseAdmin
      .from("chefs")
      .select("lat, lng, area, delivery_mode, own_delivery_fee, own_free_delivery_above")
      .eq("id", data.chefId)
      .maybeSingle();

    if (!chef) return { mode: "unavailable", reason: "Chef not found" };

    const mode = (chef.delivery_mode as "own" | "pathao" | null) ?? "pathao";

    if (mode === "own") {
      const fee = Math.max(0, Number(chef.own_delivery_fee ?? 0));
      const threshold = chef.own_free_delivery_above ?? null;
      const free = threshold != null && data.orderValue >= threshold;
      return {
        mode: "own",
        fee: free ? 0 : fee,
        label: free ? "Free delivery" : "set by chef",
        free,
        threshold,
      };
    }

    // Pathao: need chef coords
    let chefLat = chef.lat != null ? Number(chef.lat) : null;
    let chefLng = chef.lng != null ? Number(chef.lng) : null;
    if (chefLat == null || chefLng == null) {
      const fb = coordsForArea(chef.area ?? null);
      if (fb) {
        chefLat = fb[0];
        chefLng = fb[1];
      }
    }
    if (chefLat == null || chefLng == null) {
      return { mode: "unavailable", reason: "Chef location unknown" };
    }

    const from: [number, number] = [chefLat, chefLng];
    const to: [number, number] = [data.customerLat, data.customerLng];
    const route = await getRoute(from, to).catch(() => null);
    const km = route?.distanceKm ?? haversineKm(from, to) * 1.3;
    const est = estimatePathaoFare({ km });
    return {
      mode: "pathao",
      fee: est.fee,
      km,
      label: "powered by Pathao",
      surgeLabel: est.surgeLabel,
    };
  });
