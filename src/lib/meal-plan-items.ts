export type PlanItem = {
  id: string;
  name: string;
  description?: string | null;
  photo_url?: string | null;
  source_dish_id?: string | null;
};

function safeJsonParse(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function parseDeepJson(value: unknown): unknown {
  let current = value;
  for (let i = 0; i < 2 && typeof current === "string"; i += 1) {
    const parsed = safeJsonParse(current);
    if (parsed === current) break;
    current = parsed;
  }
  return current;
}

function firstString(record: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return null;
}

function normalizeOnePlanItem(item: unknown, index: number): PlanItem | null {
  const value = parseDeepJson(item);
  if (typeof value === "string") {
    const name = value.trim();
    return name ? { id: `plan-item-${index}`, name } : null;
  }
  if (!value || typeof value !== "object") return null;

  const data = value as Record<string, unknown>;
  const name = firstString(data, ["name", "title", "label", "dish_name", "item_name", "food_name"]);
  if (!name) return null;

  return {
    id: firstString(data, ["id", "source_dish_id", "dish_id"]) ?? `plan-item-${index}`,
    name,
    description: firstString(data, ["description", "desc", "details", "subtitle", "note"]),
    photo_url: firstString(data, ["photo_url", "image_url", "image", "photo", "thumbnail_url"]),
    source_dish_id: firstString(data, ["source_dish_id", "dish_id"]),
  };
}

function extractPlanItemsContainer(raw: unknown): unknown[] {
  const value = parseDeepJson(raw);
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== "object") return [];

  const record = value as Record<string, unknown>;
  for (const key of ["items", "plan_items", "included_items", "includes", "what_it_includes"]) {
    const nested = parseDeepJson(record[key]);
    if (Array.isArray(nested)) return nested;
  }

  return Object.entries(record).map(([key, entry]) => {
    if (entry && typeof entry === "object") return entry;
    return { id: key, name: entry };
  });
}

export function normalizePlanItems(raw: unknown): PlanItem[] {
  if (
    Array.isArray(raw) &&
    raw.every(
      (item) =>
        item &&
        typeof item === "object" &&
        typeof (item as Record<string, unknown>).id === "string" &&
        typeof (item as Record<string, unknown>).name === "string",
    )
  ) {
    return raw.map((item, index) => normalizeOnePlanItem(item, index)).filter((item): item is PlanItem => Boolean(item));
  }

  return extractPlanItemsContainer(raw)
    .map((item, index) => normalizeOnePlanItem(item, index))
    .filter((item): item is PlanItem => Boolean(item));
}

export function derivePlanItemsFromDescription(description: string | null | undefined): PlanItem[] {
  const text = description?.trim();
  if (!text || !/[;,\n•|]|\s[-–—]\s/.test(text)) return [];
  return text
    .split(/[;,\n•|]+/)
    .map((part, index): PlanItem | null => {
      const clean = part.trim();
      if (!clean) return null;
      const [namePart, ...descriptionParts] = clean.split(/\s[-–—]\s/);
      const name = namePart.trim();
      if (!name) return null;
      return {
        id: `description-item-${index}`,
        name,
        description: descriptionParts.join(" - ").trim() || null,
      };
    })
    .filter((item): item is PlanItem => Boolean(item));
}

export function getVisiblePlanItems(plan: { items?: unknown; description?: string | null }): PlanItem[] {
  const savedItems = normalizePlanItems(plan.items);
  return savedItems.length > 0 ? savedItems : derivePlanItemsFromDescription(plan.description);
}