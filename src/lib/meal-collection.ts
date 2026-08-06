// Meal collections power the homepage browsing experience.
// Every dish belongs to exactly one collection. The stored value
// (`dishes.meal_collection`) is written by the AI categorizer; until that
// lands we fall back to a fast multilingual keyword guess so the UI is
// never empty.

export const MEAL_COLLECTIONS = ["Breakfast", "Lunch & Dinner", "Snacks", "Desserts"] as const;
export type MealCollection = (typeof MEAL_COLLECTIONS)[number];

export const COLLECTION_META: Record<MealCollection, { emoji: string; tagline: string }> = {
  Breakfast: { emoji: "🍳", tagline: "Morning plates, parathas & cha" },
  "Lunch & Dinner": { emoji: "🍛", tagline: "Full meals cooked at home" },
  Snacks: { emoji: "🍟", tagline: "Bikaler nasta & street bites" },
  Desserts: { emoji: "🍰", tagline: "Mishti, payesh & sweet endings" },
};

const DESSERT_KW = [
  "dessert", "sweet", "mishti", "misti", "মিষ্টি", "doi", "দই", "yogurt", "curd",
  "payesh", "পায়েস", "firni", "ফিরনি", "kheer", "halua", "halwa", "হালুয়া",
  "roshogolla", "rasgulla", "rosogolla", "রসগোল্লা", "rasmalai", "ras malai",
  "sondesh", "shondesh", "সন্দেশ", "chomchom", "cham cham", "jilapi", "jalebi",
  "pitha", "পিঠা", "cake", "কেক", "pastry", "cupcake", "brownie", "pudding",
  "custard", "falooda", "faluda", "ice cream", "icecream", "kulfi", "laddu",
  "ladoo", "malpua", "shemai", "semai", "সেমাই", "cheesecake", "chocolate",
  "dessert box", "mousse", "tiramisu", "donut", "doughnut",
];

const SNACK_KW = [
  "snack", "nasta", "nashta", "নাস্তা", "singara", "shingara", "সিঙ্গাড়া",
  "samosa", "সমুচা", "somucha", "piyaju", "পিঁয়াজু", "peyaju", "beguni",
  "বেগুনি", "chop", "চপ", "pakora", "pakoda", "fuchka", "puchka", "ফুচকা",
  "chatpati", "chotpoti", "চটপটি", "jhalmuri", "muri", "মুড়ি", "chanachur",
  "fries", "french fry", "chicken fry", "nuggets", "wings", "burger", "বার্গার",
  "sandwich", "স্যান্ডউইচ", "roll", "রোল", "shawarma", "shawrma", "momo",
  "spring roll", "pizza", "toast", "puri", "পুরি", "cutlet", "kabab roll",
  "pitha chop", "chowmein", "chow mein", "noodles", "pasta salad", "popcorn",
  "sausage", "tea time", "coffee", "juice", "borhani", "lassi", "sharbat",
];

const BREAKFAST_KW = [
  "breakfast", "shokaler", "sokaler", "সকালের", "নাশতা", "paratha", "porota",
  "parota", "পরোটা", "roti", "ruti", "রুটি", "luchi", "লুচি", "naan", "নান",
  "bhaji", "ভাজি", "dim", "ডিম", "egg", "omelette", "omelet", "poached",
  "boiled egg", "dim bhuna", "suji", "সুজি", "semolina", "chira", "চিড়া",
  "panta", "পান্তা", "cha", "চা", "tea", "khichuri bhuna", "halim soup",
  "porridge", "oats", "pancake", "sandwich bread", "bread butter", "jam",
  "shada bhat", "misti doi breakfast", "cornflakes", "milk shake",
];

const LUNCH_DINNER_KW = [
  "biriyani", "biryani", "বিরিয়ানি", "kacchi", "কাচ্চি", "tehari", "তেহারি",
  "polao", "pulao", "পোলাও", "morog", "bhat", "ভাত", "rice", "khichuri",
  "খিচুড়ি", "maach", "মাছ", "fish", "ilish", "ইলিশ", "chingri", "চিংড়ি",
  "shutki", "gosht", "গোশত", "beef", "mutton", "murgi", "মুরগি", "chicken",
  "curry", "kari", "daal", "ডাল", "dal", "bhorta", "ভর্তা", "shobji", "সবজি",
  "rezala", "korma", "kalo bhuna", "haleem", "nehari", "paya", "kebab",
  "kabab", "roast", "thali", "meal", "platter", "lunch", "dinner", "dupurer",
  "raater", "দুপুরের", "রাতের", "shorshe", "vuna", "bhuna",
];

function normalize(...parts: (string | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ").toLowerCase();
}

function hits(hay: string, kws: string[]): number {
  let n = 0;
  for (const k of kws) if (hay.includes(k)) n++;
  return n;
}

/**
 * Fast, offline, multilingual (English / Bangla / Banglish) guess.
 * Used as the instant fallback while the AI categorizer catches up.
 */
export function guessMealCollection(input: {
  name?: string | null;
  description?: string | null;
  cuisine?: string | null;
  meal_type?: string | null;
}): MealCollection {
  const hay = normalize(input.name, input.description, input.cuisine);

  const scores: Array<[MealCollection, number]> = [
    ["Desserts", hits(hay, DESSERT_KW) * 3],
    ["Snacks", hits(hay, SNACK_KW) * 2.5],
    ["Breakfast", hits(hay, BREAKFAST_KW) * 2],
    ["Lunch & Dinner", hits(hay, LUNCH_DINNER_KW) * 2],
  ];

  // Chef-declared meal type is a strong hint when present.
  const mt = (input.meal_type ?? "").toLowerCase();
  if (mt === "breakfast") scores[2][1] += 4;
  if (mt === "snack") scores[1][1] += 4;
  if (mt === "lunch" || mt === "dinner") scores[3][1] += 4;

  scores.sort((a, b) => b[1] - a[1]);
  if (scores[0][1] <= 0) return "Lunch & Dinner";
  return scores[0][0];
}

/** Stored AI category when available, otherwise the keyword guess. */
export function collectionOf(dish: {
  name?: string | null;
  description?: string | null;
  cuisine?: string | null;
  meal_type?: string | null;
  meal_collection?: string | null;
}): MealCollection {
  const stored = dish.meal_collection;
  if (stored && (MEAL_COLLECTIONS as readonly string[]).includes(stored)) {
    return stored as MealCollection;
  }
  return guessMealCollection(dish);
}
