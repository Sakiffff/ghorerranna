import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/**
 * Background categorizer: picks up food items that don't have a meal
 * collection yet and tags them with AI (name + description + photo + region).
 * Chefs never see or do anything — this runs on its own.
 */
export const categorizePendingDishes = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ limit: z.number().int().min(1).max(24).optional() }).parse(input ?? {}),
  )
  .handler(async ({ data }) => {
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) return { categorized: 0 };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { categorizeDishes } = await import("./categorize.server");

    const limit = data.limit ?? 12;
    // The DB trigger guarantees every dish already has a category (source
    // "keyword-db"). We refine those — and any legacy nulls — with AI.
    const { data: rows, error } = await supabaseAdmin
      .from("dishes")
      .select("id, name, description, cuisine, meal_type, photo_url, chef_id")
      .or("meal_collection.is.null,meal_collection_source.eq.keyword-db,meal_collection_source.eq.keyword")
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error || !rows || rows.length === 0) return { categorized: 0 };

    const chefIds = [...new Set(rows.map((r) => r.chef_id))];
    const { data: chefRows } = await supabaseAdmin.from("chefs").select("id, area").in("id", chefIds);
    const areaById = new Map((chefRows ?? []).map((c) => [c.id, c.area as string | null]));

    const results = await categorizeDishes(
      rows.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        cuisine: r.cuisine,
        meal_type: (r as { meal_type?: string | null }).meal_type ?? null,
        photo_url: r.photo_url,
        area: areaById.get(r.chef_id) ?? null,
      })),
      apiKey,
    );

    let categorized = 0;
    for (const r of results) {
      const { error: upErr } = await supabaseAdmin
        .from("dishes")
        .update({
          meal_collection: r.collection,
          meal_collection_confidence: r.confidence,
          meal_collection_source: r.source,
        })
        .eq("id", r.id);
      if (!upErr) categorized++;
    }

    return { categorized };
  });
