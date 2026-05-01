export type Cuisine =
  | "Biriyani"
  | "Maach-Bhaat"
  | "Bhorta"
  | "Pitha"
  | "Tehari"
  | "Khichuri"
  | "Iftar"
  | "Mishti"
  | "Other";

export const CUISINES: { name: Cuisine; emoji: string }[] = [
  { name: "Biriyani", emoji: "🍚" },
  { name: "Maach-Bhaat", emoji: "🐟" },
  { name: "Bhorta", emoji: "🌶️" },
  { name: "Pitha", emoji: "🥮" },
  { name: "Tehari", emoji: "🍛" },
  { name: "Khichuri", emoji: "🍲" },
  { name: "Iftar", emoji: "🌙" },
  { name: "Mishti", emoji: "🍡" },
  { name: "Other", emoji: "✨" },
];

export const DIETARY_TAGS = ["Vegan", "Vegetarian", "Halal", "Gluten-free", "Dairy-free", "Spicy"] as const;
export type DietaryTag = (typeof DIETARY_TAGS)[number];

export type ChefRow = {
  id: string;
  user_id: string;
  name: string;
  bio: string | null;
  area: string;
  bkash_number: string;
  photo_url: string | null;
  verified: boolean;
  rating: number;
  rating_count: number;
  open_time: string | null;
  close_time: string | null;
  order_cutoff_time: string | null;
  founding_rank?: number | null;
};

export type DishRow = {
  id: string;
  chef_id: string;
  name: string;
  description: string | null;
  price: number;
  cuisine: string | null;
  dietary_tags: string[];
  allergens: string[];
  serving_size: string | null;
  photo_url: string | null;
  daily_stock: number | null;
  is_available: boolean;
  prep_time_minutes?: number | null;
};

// Joined dish + chef for display
export type DishWithChef = DishRow & {
  chef: ChefRow;
};

export type CartItem = {
  dish: DishRow;
  chef: ChefRow;
  qty: number;
};
