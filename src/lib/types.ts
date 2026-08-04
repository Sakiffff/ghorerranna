export type Cuisine =
  | "Biriyani"
  | "Kacchi"
  | "Tehari"
  | "Morog Polao"
  | "Khichuri"
  | "Maach-Bhaat"
  | "Ilish"
  | "Chingri"
  | "Shutki"
  | "Bhorta"
  | "Bhaji"
  | "Daal"
  | "Shobji"
  | "Murgi"
  | "Gosht"
  | "Kebab"
  | "Haleem"
  | "Nehari"
  | "Paya"
  | "Kalo Bhuna"
  | "Rezala"
  | "Korma"
  | "Pitha"
  | "Mishti"
  | "Roshogolla"
  | "Firni"
  | "Payesh"
  | "Halua"
  | "Iftar"
  | "Chatpati"
  | "Fuchka"
  | "Singara"
  | "Shingara-Samosa"
  | "Paratha"
  | "Luchi"
  | "Naan-Roti"
  | "Bhuna Khichuri"
  | "Panta-Ilish"
  | "Shorshe Maach"
  | "Doi"
  | "Borhani"
  | "Faluda"
  | "Street Food"
  | "Breakfast"
  | "Other";

export const CUISINES: { name: Cuisine; emoji: string }[] = [
  { name: "Biriyani", emoji: "🍚" },
  { name: "Kacchi", emoji: "🍖" },
  { name: "Tehari", emoji: "🍛" },
  { name: "Morog Polao", emoji: "🍗" },
  { name: "Khichuri", emoji: "🍲" },
  { name: "Bhuna Khichuri", emoji: "🥘" },
  { name: "Maach-Bhaat", emoji: "🐟" },
  { name: "Ilish", emoji: "🐠" },
  { name: "Panta-Ilish", emoji: "🍶" },
  { name: "Shorshe Maach", emoji: "🌾" },
  { name: "Chingri", emoji: "🦐" },
  { name: "Shutki", emoji: "🌶" },
  { name: "Bhorta", emoji: "🌶️" },
  { name: "Bhaji", emoji: "🥬" },
  { name: "Shobji", emoji: "🥕" },
  { name: "Daal", emoji: "🫘" },
  { name: "Murgi", emoji: "🍗" },
  { name: "Gosht", emoji: "🥩" },
  { name: "Kebab", emoji: "🍢" },
  { name: "Haleem", emoji: "🥣" },
  { name: "Nehari", emoji: "🍜" },
  { name: "Paya", emoji: "🦴" },
  { name: "Kalo Bhuna", emoji: "🍛" },
  { name: "Rezala", emoji: "🥘" },
  { name: "Korma", emoji: "🍲" },
  { name: "Paratha", emoji: "🫓" },
  { name: "Luchi", emoji: "🥯" },
  { name: "Naan-Roti", emoji: "🍞" },
  { name: "Breakfast", emoji: "🌅" },
  { name: "Pitha", emoji: "🥮" },
  { name: "Mishti", emoji: "🍡" },
  { name: "Roshogolla", emoji: "⚪" },
  { name: "Firni", emoji: "🍮" },
  { name: "Payesh", emoji: "🥛" },
  { name: "Halua", emoji: "🍯" },
  { name: "Doi", emoji: "🥣" },
  { name: "Borhani", emoji: "🥤" },
  { name: "Faluda", emoji: "🍨" },
  { name: "Iftar", emoji: "🌙" },
  { name: "Chatpati", emoji: "🥗" },
  { name: "Fuchka", emoji: "🫧" },
  { name: "Singara", emoji: "🔺" },
  { name: "Shingara-Samosa", emoji: "🥟" },
  { name: "Street Food", emoji: "🛺" },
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
  founding_unlocked?: boolean | null;
  commission_pct?: number | null;
  lat?: number | null;
  lng?: number | null;
  delivery_mode?: "own" | "pathao" | null;
  own_delivery_fee?: number | null;
  own_free_delivery_above?: number | null;
  referral_code?: string | null;
  referred_by?: string | null;
  referral_code_used?: string | null;
  valid_referral_count?: number | null;
  reward_status?: "pending" | "eligible" | "rewarded" | null;
  /** "partner" (onboarded chef) or "discover" (admin-listed kitchen). */
  chef_type?: string | null;
  banner_url?: string | null;
  address?: string | null;
  categories?: string[] | null;
  contact_phone?: string | null;
  disabled?: boolean | null;
  created_at?: string;
  updated_at?: string;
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
  meal_type?: string | null;
  created_at?: string;
};

export type DishOffer = {
  id: string;
  original_price: number;
  offer_price: number;
  expires_at: string;
};

// Joined dish + chef for display
export type DishWithChef = DishRow & {
  chef: ChefRow;
  offer?: DishOffer | null;
};

export type CartItem = {
  dish: DishRow;
  chef: ChefRow;
  qty: number;
};

export type PlanCartItem = {
  kind: "plan" | "bulk";
  id: string;            // local id
  planId: string;
  chefId: string;
  chefName: string;
  chefPhone?: string | null;
  title: string;
  description: string;
  priceTotal: number;
  durationDays: number;
  preferredTime: string;
  preferredDays: string[];
  autoRenew: boolean;
  notes?: string | null;
};

/**
 * A Discover ("Request order") item sitting in the cart. These are never
 * checked out through the normal payment flow — the customer fills the
 * request form once and admin prices the whole basket afterwards.
 */
export type RequestCartItem = {
  id: string;             // local id
  dishId: string;
  dishName: string;
  price: number | null;   // indicative only
  photoUrl: string | null;
  chefId: string;
  chefName: string;
  chefArea: string;
  qty: number;
};



