import type { ChefRow, DishRow } from "@/lib/types";

/** Deterministic 32-bit hash → used as a seed so picks stay stable all day. */
function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: number) {
  let s = seed || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

/** Current 24h window index (UTC day). Changes once per day. */
export function currentDayKey(now: number = Date.now()) {
  return Math.floor(now / 86_400_000);
}

/** Start of the next 24h window — showcase offers "expire" then and reshuffle. */
export function nextRolloverMs(now: number = Date.now()) {
  return (currentDayKey(now) + 1) * 86_400_000;
}

export type ShowcaseOffer = {
  id: string;
  dish_id: string;
  chef_id: string;
  original_price: number;
  offer_price: number;
  expires_at: string;
  dish: DishRow;
  chef: ChefRow;
  pct: number;
};

/**
 * Picks 11-12 available dishes for the day and shows them with a fake
 * "was" price. The offer price is always the real dish price, so nothing
 * about checkout or payouts changes.
 */
export function buildShowcaseOffers(
  dishes: DishRow[],
  chefs: ChefRow[],
  now: number = Date.now(),
): ShowcaseOffer[] {
  const chefMap = new Map(chefs.map((c) => [c.id, c]));
  const pool = dishes.filter(
    (d) => d.is_available && d.price > 0 && chefMap.has(d.chef_id),
  );
  if (pool.length === 0) return [];

  const day = currentDayKey(now);
  const rand = rng(hash(`ghorer-ranna-offers-${day}`));

  // Fisher-Yates on a copy, seeded by the day.
  const shuffled = [...pool].sort((a, b) => a.id.localeCompare(b.id));
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const target = Math.min(shuffled.length, 11 + Math.floor(rand() * 2)); // 11 or 12
  const expires = new Date(nextRolloverMs(now)).toISOString();

  return shuffled.slice(0, target).map((dish) => {
    const pct = 10 + Math.floor(rand() * 21); // 10%–30%
    const original = Math.max(
      dish.price + 5,
      Math.round(dish.price / (1 - pct / 100) / 5) * 5,
    );
    const realPct = Math.round(((original - dish.price) / original) * 100);
    return {
      id: `showcase-${day}-${dish.id}`,
      dish_id: dish.id,
      chef_id: dish.chef_id,
      original_price: original,
      offer_price: dish.price,
      expires_at: expires,
      dish,
      chef: chefMap.get(dish.chef_id)!,
      pct: realPct,
    };
  });
}
