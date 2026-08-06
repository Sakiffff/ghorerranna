import { MEAL_COLLECTIONS, guessMealCollection, type MealCollection } from "./meal-collection";

type DishInput = {
  id: string;
  name: string;
  description: string | null;
  cuisine: string | null;
  meal_type: string | null;
  photo_url: string | null;
  area: string | null;
};

export type Categorization = {
  id: string;
  collection: MealCollection;
  confidence: number;
  source: "ai" | "keyword";
};

const GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";

const SYSTEM = `You categorize home-cooked food items for a Bangladeshi home-food marketplace (GhorerRanna, mostly Dhaka).
For each item choose exactly ONE meal collection: "Breakfast", "Lunch & Dinner", "Snacks" or "Desserts".

Rules:
- Use the name, description, the photo, the chef's area/region and local eating habits together — never the name alone.
- Understand English, Bangla (বাংলা), Banglish and misspellings. "Paratha" / "Porota" / "পরোটা" are the same food; "Mishti" / "মিষ্টি" is a dessert.
- Judge by how the food is normally eaten in that region, not by a rigid global rule.
- Always return a category, plus a confidence between 0 and 1.`;

function textBlock(d: DishInput) {
  return `id: ${d.id}
name: ${d.name}
description: ${d.description ?? "(none)"}
cuisine tag: ${d.cuisine ?? "(none)"}
chef declared meal type: ${d.meal_type ?? "(none)"}
chef area/region: ${d.area ?? "Dhaka, Bangladesh"}`;
}

/**
 * Asks Lovable AI to classify a batch of dishes (text + photo). Falls back to
 * the offline keyword guess for anything the model doesn't return.
 */
export async function categorizeDishes(dishes: DishInput[], apiKey: string): Promise<Categorization[]> {
  const fallback = (d: DishInput): Categorization => ({
    id: d.id,
    collection: guessMealCollection(d),
    confidence: 0.4,
    source: "keyword",
  });

  if (dishes.length === 0) return [];

  const content: Array<Record<string, unknown>> = [
    {
      type: "text",
      text: `Categorize these ${dishes.length} food item(s). Reply with ONLY a JSON object shaped {"items":[{"id":"...","collection":"...","confidence":0.0}]}.\n\n${dishes
        .map(textBlock)
        .join("\n---\n")}`,
    },
  ];
  for (const d of dishes) {
    if (d.photo_url && /^https?:\/\//.test(d.photo_url)) {
      content.push({ type: "text", text: `photo for id ${d.id}:` });
      content.push({ type: "image_url", image_url: { url: d.photo_url } });
    }
  }

  try {
    const res = await fetch(GATEWAY, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": apiKey,
        "X-Lovable-AIG-SDK": "fetch",
      },
      body: JSON.stringify({
        model: "google/gemini-3.6-flash",
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      console.error(`[categorize] gateway ${res.status}: ${body}`);
      return dishes.map(fallback);
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = json.choices?.[0]?.message?.content ?? "";
    const parsed = JSON.parse(raw) as {
      items?: Array<{ id?: string; collection?: string; confidence?: number }>;
    };

    const byId = new Map<string, Categorization>();
    for (const item of parsed.items ?? []) {
      if (!item?.id) continue;
      const dish = dishes.find((d) => d.id === item.id);
      if (!dish) continue;
      const col = (MEAL_COLLECTIONS as readonly string[]).includes(item.collection ?? "")
        ? (item.collection as MealCollection)
        : guessMealCollection(dish);
      const conf = typeof item.confidence === "number" ? Math.min(1, Math.max(0, item.confidence)) : 0.6;
      byId.set(dish.id, { id: dish.id, collection: col, confidence: conf, source: "ai" });
    }

    return dishes.map((d) => byId.get(d.id) ?? fallback(d));
  } catch (error) {
    console.error("[categorize] failed", error);
    return dishes.map(fallback);
  }
}
