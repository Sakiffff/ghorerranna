import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { ChefRow, DishRow, DishWithChef } from "./types";
import { useAuth } from "./auth";
import { compressImageForUpload } from "./image";
import {
  notifyChefsNewOrder,
  notifyChefRiderAssigned,
  notifyChefPickedUp,
  notifyRidersJobOffered,
  notifyCustomerStatusChange,
} from "@/server/notify.functions";

export type OrderStatus = "Placed" | "Cooking" | "On the way" | "Delivered";
export const ORDER_FLOW: OrderStatus[] = ["Placed", "Cooking", "On the way", "Delivered"];

export type DBOrderItem = {
  id: string;
  dish_id: string | null;
  dish_name: string;
  price: number;
  qty: number;
};
export type RiderRow = {
  id: string;
  user_id: string;
  name: string;
  phone: string;
  vehicle: string;
  photo_url: string | null;
  is_online: boolean;
  current_area: string | null;
  current_lat?: number | null;
  current_lng?: number | null;
  rating: number;
  nid_number?: string | null;
  bike_type?: string | null;
  zone?: string | null;
  service_zones?: string[];
  deliveries_done?: number;
  gear_fund_collected?: number;
  gear_unlocked?: boolean;
  tier?: string;
  verified?: boolean;
  verified_at?: string | null;
  nid_front_url?: string | null;
  nid_back_url?: string | null;
  selfie_url?: string | null;
};
export type DBOrderGroup = {
  id: string;
  chef_id: string;
  subtotal: number;
  status: OrderStatus;
  updated_at: string;
  rider_id: string | null;
  delivery_otp: string | null;
  picked_up_at: string | null;
  delivered_at: string | null;
  chef: { name: string; bkash_number: string; area?: string; user_id?: string; lat?: number | null; lng?: number | null };
  rider?: RiderRow | null;
  order_items: DBOrderItem[];
  selected_rider_type?: string | null;
};
export type DBOrder = {
  id: string;
  customer_name: string;
  location: string;
  trx_id: string;
  total: number;
  delivery_fee: number;
  discount: number;
  delivery_method: string;
  promo_code: string | null;
  phone: string | null;
  address_area: string | null;
  address_road: string | null;
  address_house: string | null;
  address_landmark: string | null;
  address_lat?: number | null;
  address_lng?: number | null;
  created_at: string;
  customer_id: string;
  order_groups: DBOrderGroup[];
};

export type CustomerAddress = {
  id: string;
  user_id: string;
  label: string;
  area: string;
  road: string | null;
  house: string | null;
  landmark: string | null;
  phone: string | null;
  is_default: boolean;
};

export type CustomerPromo = {
  id: string;
  user_id: string;
  code: string;
  used_at: string | null;
  promo_codes?: { description: string | null; amount: number; min_order: number } | null;
};

export type ReviewRow = {
  id: string;
  group_id: string;
  customer_id: string;
  chef_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  profiles?: { display_name: string | null } | null;
};

// ---- Catalog (chefs + dishes) ----
export function useCatalog() {
  const [dishes, setDishes] = useState<DishWithChef[]>([]);
  const [chefs, setChefs] = useState<ChefRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [dishRes, chefRes, offersRes] = await Promise.all([
      supabase
        .from("dishes")
        .select("*, chef:chefs!inner(*)")
        .eq("is_available", true)
        .order("created_at", { ascending: false }),
      supabase.from("chefs").select("*").order("created_at", { ascending: false }),
      supabase
        .from("dish_offers")
        .select("id, dish_id, original_price, offer_price, expires_at")
        .eq("active", true)
        .gt("expires_at", new Date().toISOString()),
    ]);
    const offerMap = new Map<string, { id: string; original_price: number; offer_price: number; expires_at: string }>();
    for (const o of (offersRes.data ?? []) as Array<{ id: string; dish_id: string; original_price: number; offer_price: number; expires_at: string }>) {
      offerMap.set(o.dish_id, { id: o.id, original_price: o.original_price, offer_price: o.offer_price, expires_at: o.expires_at });
    }
    if (!chefRes.error && chefRes.data) {
      const realChefsAsc = [...chefRes.data]
        .filter((c) => !String(c.name).toUpperCase().startsWith("DEMO"))
        .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
      const rankMap = new Map<string, number>();
      realChefsAsc.slice(0, 20).forEach((c, i) => rankMap.set(c.id, i + 1));
      const annotatedChefs = chefRes.data.map((c) => ({
        ...c,
        founding_rank: rankMap.get(c.id) ?? null,
      })) as ChefRow[];
      setChefs(annotatedChefs);
      if (!dishRes.error && dishRes.data) {
        const annotatedDishes = (dishRes.data as unknown as DishWithChef[]).map((d) => ({
          ...d,
          chef: { ...d.chef, founding_rank: rankMap.get(d.chef.id) ?? null },
          offer: offerMap.get(d.id) ?? null,
        }));
        setDishes(annotatedDishes);
      }
    } else if (!dishRes.error && dishRes.data) {
      const withOffers = (dishRes.data as unknown as DishWithChef[]).map((d) => ({
        ...d,
        offer: offerMap.get(d.id) ?? null,
      }));
      setDishes(withOffers);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    const ch = supabase
      .channel("catalog")
      .on("postgres_changes", { event: "*", schema: "public", table: "dishes" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "chefs" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "dish_offers" }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [load]);

  // Auto-refresh when the soonest offer expires so ribbons/discounted prices
  // disappear immediately without waiting for a row event or page reload.
  useEffect(() => {
    const now = Date.now();
    const upcoming = dishes
      .map((d) => (d.offer ? new Date(d.offer.expires_at).getTime() : Infinity))
      .filter((t) => t > now && Number.isFinite(t));
    if (upcoming.length === 0) return;
    const delay = Math.max(500, Math.min(...upcoming) - now + 250);
    const id = window.setTimeout(() => load(), delay);
    return () => window.clearTimeout(id);
  }, [dishes, load]);

  return { dishes, chefs, loading, reload: load };
}

// ---- Orders (customer side) ----
const ORDERS_CACHE_KEY = (uid: string) => `gr.orders.cache.${uid}`;

export function useMyOrders() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  // Hydrate synchronously from localStorage so the panel doesn't flash
  // an empty state on mount when the user actually has orders.
  const [orders, setOrders] = useState<DBOrder[]>(() => {
    if (typeof window === "undefined" || !userId) return [];
    try {
      const raw = window.localStorage.getItem(ORDERS_CACHE_KEY(userId));
      return raw ? (JSON.parse(raw) as DBOrder[]) : [];
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(orders.length === 0);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      setOrders([]);
      setLoadedUserId(null);
      setLoading(false);
      return;
    }
    const { data, error } = await supabase
      .from("orders")
      .select(
        "*, order_groups(*, chef:chefs(name, bkash_number, area, user_id, lat, lng), rider:riders(*), order_items(*))",
      )
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false });
    if (!error && data) {
      const list = data as unknown as DBOrder[];
      setOrders(list);
      try {
        window.localStorage.setItem(ORDERS_CACHE_KEY(user.id), JSON.stringify(list));
      } catch { /* quota */ }
    }
    setLoadedUserId(user.id);
    setLoading(false);
  }, [user]);

  // Re-hydrate cache when the active user changes (e.g. after login)
  useEffect(() => {
    if (!userId) {
      setOrders([]);
      return;
    }
    try {
      const raw = window.localStorage.getItem(ORDERS_CACHE_KEY(userId));
      if (raw) setOrders(JSON.parse(raw) as DBOrder[]);
    } catch { /* ignore */ }
  }, [userId]);

  useEffect(() => {
    load();
    if (!user) return;
    const ch = supabase
      .channel(`orders-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "order_groups" },
        () => load(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders", filter: `customer_id=eq.${user.id}` },
        () => load(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user, load]);

  const isLoading = loading || (!!userId && loadedUserId !== userId);
  return { orders, loading: isLoading, reload: load };
}

// ---- Chef inbox (orders for kitchens I own) ----
export function useChefOrders() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [myChefs, setMyChefs] = useState<ChefRow[]>([]);
  const [orders, setOrders] = useState<DBOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      setMyChefs([]);
      setOrders([]);
      setLoadedUserId(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data: chefData } = await supabase.from("chefs").select("*").eq("user_id", user.id);
    const ownChefs = (chefData ?? []) as ChefRow[];
    setMyChefs(ownChefs);
    if (ownChefs.length === 0) {
      setOrders([]);
      setLoadedUserId(user.id);
      setLoading(false);
      return;
    }
    const chefIds = ownChefs.map((c) => c.id);
    // Load order_groups for these chefs, with parent order + items
    const { data: groupData } = await supabase
      .from("order_groups")
      .select(
        "*, chef:chefs(name, bkash_number, area, user_id, lat, lng), rider:riders(*), order_items(*), order:orders(id, customer_name, location, trx_id, total, delivery_fee, discount, delivery_method, promo_code, phone, address_area, address_road, address_house, address_landmark, address_lat, address_lng, created_at, customer_id)",
      )
      .in("chef_id", chefIds)
      .order("updated_at", { ascending: false });

    // Group back into "DBOrder" shape, one entry per parent order
    const orderMap = new Map<string, DBOrder>();
    for (const g of (groupData ?? []) as unknown as Array<DBOrderGroup & { order: DBOrder }>) {
      const o = g.order;
      if (!o) continue;
      const existing = orderMap.get(o.id);
      const grp: DBOrderGroup = {
        id: g.id,
        chef_id: g.chef_id,
        subtotal: g.subtotal,
        status: g.status,
        updated_at: g.updated_at,
        rider_id: g.rider_id,
        delivery_otp: g.delivery_otp,
        picked_up_at: g.picked_up_at,
        delivered_at: g.delivered_at,
        chef: g.chef,
        rider: g.rider,
        order_items: g.order_items,
      };
      if (existing) {
        existing.order_groups.push(grp);
      } else {
        orderMap.set(o.id, { ...o, order_groups: [grp] });
      }
    }
    setOrders(Array.from(orderMap.values()));
    setLoadedUserId(user.id);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    load();
    if (!user) return;
    const ch = supabase
      .channel(`chef-orders-${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "order_groups" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user, load]);

  return { myChefs, orders, loading: loading || loadedUserId !== userId, reload: load };
}

export async function advanceGroupStatus(groupId: string, current: OrderStatus) {
  const idx = ORDER_FLOW.indexOf(current);
  if (idx >= ORDER_FLOW.length - 1) return null;
  const next = ORDER_FLOW[idx + 1];
  const { error } = await supabase.from("order_groups").update({ status: next }).eq("id", groupId);
  if (error) throw error;
  // Riders are NOT auto-notified when the chef marks "Cooking".
  // The chef must explicitly tap "Find riders" to broadcast the job.
  // Notify customer of status change
  if (next === "Cooking" || next === "On the way" || next === "Delivered") {
    const { data: g } = await supabase
      .from("order_groups")
      .select("chef:chefs(name), rider:riders(name)")
      .eq("id", groupId)
      .maybeSingle();
    const chefName = (g as { chef?: { name?: string } } | null)?.chef?.name;
    const riderName = (g as { rider?: { name?: string } } | null)?.rider?.name;
    notifyCustomerStatusChange({ data: { groupId, status: next, chefName, riderName } }).catch(() => {});
  }
  return next;
}

// ---- Auto-assignment ----
const OFFER_WINDOW_SECONDS = 30;
const NEARBY_RIDER_RADIUS_KM = 6;

export async function broadcastJobToRiders(groupId: string, round = 1): Promise<void> {
  const { areaMatchesZone, coordsForArea } = await import("./zones");
  const { haversineKm } = await import("./routing");
  const { data: group } = await supabase
    .from("order_groups")
    .select("id, rider_id, status, chef:chefs(area, lat, lng), order:orders(address_area, address_lat, address_lng)")
    .eq("id", groupId)
    .maybeSingle();
  if (!group || group.rider_id || group.status !== "Cooking") return;

  const chefArea = (group.chef as { area?: string } | null)?.area ?? "";
  const chefLat = (group.chef as { lat?: number | null } | null)?.lat;
  const chefLng = (group.chef as { lng?: number | null } | null)?.lng;
  const orderArea = (group.order as { address_area?: string } | null)?.address_area ?? "";
  const orderLat = (group.order as { address_lat?: number | null } | null)?.address_lat;
  const orderLng = (group.order as { address_lng?: number | null } | null)?.address_lng;

  const { data: riders } = await supabase
    .from("riders")
    .select("id, zone, service_zones, current_area, is_online, deliveries_done, rating, current_lat, current_lng")
    .eq("is_online", true);

  type R = {
    id: string;
    zone: string | null;
    service_zones?: string[] | null;
    current_area?: string | null;
    deliveries_done: number;
    rating: number;
    current_lat: number | null;
    current_lng: number | null;
  };
  let pool = (riders ?? []) as R[];
  const onlinePool = pool;

  if (round === 1 || round === 2) {
    pool = pool.filter((r) => {
      const zones = r.service_zones?.length ? r.service_zones : (r.zone ? [r.zone] : []);
      const textMatch = zones.some((z) => areaMatchesZone(chefArea, z) || areaMatchesZone(orderArea, z));
      if (textMatch) return true;

      const riderFallback = coordsForArea(r.current_area || r.zone || zones[0]);
      const riderPos: [number, number] | null = r.current_lat != null && r.current_lng != null
        ? [Number(r.current_lat), Number(r.current_lng)]
        : riderFallback;
      if (!riderPos) return zones.length === 0;

      const pickup: [number, number] | null = chefLat != null && chefLng != null ? [Number(chefLat), Number(chefLng)] : coordsForArea(chefArea);
      const dropoff: [number, number] | null = orderLat != null && orderLng != null ? [Number(orderLat), Number(orderLng)] : coordsForArea(orderArea);
      const distances = [pickup, dropoff].filter(Boolean).map((p) => haversineKm(riderPos, p as [number, number]));
      return distances.length === 0 ? zones.length === 0 : Math.min(...distances) <= NEARBY_RIDER_RADIUS_KM;
    });
    if (pool.length === 0) pool = onlinePool;
  }
  // Round 3+: all online riders

  // Hyperlocal rank: closer to chef wins; fall back to rating + deliveries.
  const dist = (r: R): number => {
    if (chefLat == null || chefLng == null || r.current_lat == null || r.current_lng == null) return Infinity;
    return haversineKm([Number(chefLat), Number(chefLng)], [Number(r.current_lat), Number(r.current_lng)]);
  };
  pool.sort((a, b) => {
    const da = dist(a);
    const db = dist(b);
    if (da !== db && Number.isFinite(da) && Number.isFinite(db)) return da - db;
    if (Number.isFinite(da) && !Number.isFinite(db)) return -1;
    if (!Number.isFinite(da) && Number.isFinite(db)) return 1;
    return (Number(b.rating) - Number(a.rating)) || ((b.deliveries_done ?? 0) - (a.deliveries_done ?? 0));
  });

  const offered = pool.map((r) => r.id);

  // IMPORTANT: keep `offered_to` empty so RLS allows ANY online rider to see
  // and claim the job (prevents the "I got the push but it doesn't show in
  // my dashboard" race when the rider isn't in the prioritized top-N or
  // their `is_online`/zone state is stale). The `offered` list is still used
  // below to deliver targeted push notifications to the best-matched riders.
  const expires = new Date(Date.now() + OFFER_WINDOW_SECONDS * 1000).toISOString();
  await supabase
    .from("order_groups")
    .update({ offered_to: [], offer_round: round, offer_expires_at: expires, updated_at: new Date().toISOString() })
    .eq("id", groupId);

  // Push to offered riders
  if (offered.length > 0) {
    const { data: gd } = await supabase
      .from("order_groups")
      .select("chef:chefs(name, area), order:orders(delivery_fee)")
      .eq("id", groupId)
      .maybeSingle();
    const chefName = (gd as { chef?: { name?: string } } | null)?.chef?.name;
    const area = (gd as { chef?: { area?: string } } | null)?.chef?.area;
    const fee = (gd as { order?: { delivery_fee?: number } } | null)?.order?.delivery_fee;
    await notifyRidersJobOffered({ data: { groupId, riderIds: offered, chefName, area, fee } });
  }

  // Schedule fallback
  setTimeout(async () => {
    const { data: still } = await supabase
      .from("order_groups")
      .select("id, rider_id, status, offer_round")
      .eq("id", groupId)
      .maybeSingle();
    if (!still || still.rider_id || still.status !== "Cooking") return;
    if (round < 3) {
      await broadcastJobToRiders(groupId, round + 1);
    } else {
      // Final fallback: open to anyone, flag for admin
      await supabase
        .from("order_groups")
        .update({ offered_to: [], offer_round: 99, offer_expires_at: null })
        .eq("id", groupId);
    }
  }, OFFER_WINDOW_SECONDS * 1000 + 500);
}


// ---- Favorites ----
export function useFavorites() {
  const { user } = useAuth();
  const [favorites, setFavorites] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    if (!user) {
      setFavorites(new Set());
      return;
    }
    const { data } = await supabase.from("favorites").select("dish_id").eq("user_id", user.id);
    setFavorites(new Set((data ?? []).map((r) => r.dish_id)));
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = useCallback(
    async (dishId: string) => {
      if (!user) return false;
      if (favorites.has(dishId)) {
        await supabase.from("favorites").delete().eq("user_id", user.id).eq("dish_id", dishId);
        setFavorites((p) => {
          const n = new Set(p);
          n.delete(dishId);
          return n;
        });
        return false;
      } else {
        await supabase.from("favorites").insert({ user_id: user.id, dish_id: dishId });
        setFavorites((p) => new Set(p).add(dishId));
        return true;
      }
    },
    [user, favorites],
  );

  return { favorites, toggle, reload: load };
}

// ---- Reviews ----
export async function fetchReviewsForChef(chefId: string): Promise<ReviewRow[]> {
  const { data } = await supabase
    .from("reviews")
    .select("*")
    .eq("chef_id", chefId)
    .order("created_at", { ascending: false });
  const reviews = (data ?? []) as ReviewRow[];
  // Hydrate display names separately (no FK relationship in PostgREST cache)
  if (reviews.length > 0) {
    const ids = Array.from(new Set(reviews.map((r) => r.customer_id)));
    const { data: profs } = await supabase.rpc("get_public_profiles", { _ids: ids });
    const map = new Map((profs ?? []).map((p) => [p.id, p.display_name]));
    return reviews.map((r) => ({ ...r, profiles: { display_name: map.get(r.customer_id) ?? null } }));
  }
  return reviews;
}

export async function fetchMyReviewedGroups(userId: string): Promise<Set<string>> {
  const { data } = await supabase.from("reviews").select("group_id").eq("customer_id", userId);
  return new Set((data ?? []).map((r) => r.group_id));
}

// ---- Admin role check ----
export function useIsAdmin() {
  const { user } = useAuth();
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!user) {
        if (mounted) {
          setIsAdmin(false);
          setLoading(false);
        }
        return;
      }
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "admin")
        .maybeSingle();
      if (mounted) {
        setIsAdmin(!!data);
        setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [user]);
  return { isAdmin, loading };
}

// ---- Image upload helper ----
export async function uploadImage(bucket: "chef-photos" | "dish-photos", userId: string, file: File): Promise<string> {
  const optimized = await compressImageForUpload(file);
  const ext = optimized.name.split(".").pop() || "jpg";
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, optimized, { upsert: false, contentType: optimized.type });
  if (error) throw error;
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

// ---- Place order ----
export type PlaceOrderInput = {
  customerId: string;
  customerName: string;
  location: string;
  trxId: string;
  bkashSenderNumber?: string;
  deliveryFee: number;
  deliveryMethod: "cod" | "bkash";
  phone: string;
  addressArea: string;
  addressRoad?: string;
  addressHouse?: string;
  addressLandmark?: string;
  addressLat?: number | null;
  addressLng?: number | null;
  promoCode?: string | null;
  discount?: number;
  expectedDurationMin?: number;
  expectedDistanceKm?: number;
  surgeMultiplier?: number;
  weatherFee?: number;
  /** chef_id -> chosen rider type + per-group fee */
  riderSelections?: Record<string, { riderType: "walker" | "cyclist" | "scooter"; fee: number; etaMin?: number }>;
  items: { dish: DishRow; chef: ChefRow; qty: number }[];
};

export async function placeOrder(input: PlaceOrderInput): Promise<string> {
  const total = input.items.reduce((s, i) => s + i.dish.price * i.qty, 0);
  const { data: ord, error: ordErr } = await supabase
    .from("orders")
    .insert({
      customer_id: input.customerId,
      customer_name: input.customerName,
      location: input.location,
      trx_id: input.trxId,
      total,
      delivery_fee: input.deliveryFee,
      platform_fee: 9,
      delivery_method: input.deliveryMethod,
      bkash_sender_number: input.bkashSenderNumber ?? null,
      bkash_trx_id: input.deliveryMethod === "bkash" ? input.trxId : null,
      payment_status: "pending",
      payment_submitted_at: input.deliveryMethod === "bkash" ? new Date().toISOString() : null,
      phone: input.phone,
      address_area: input.addressArea,
      address_road: input.addressRoad ?? null,
      address_house: input.addressHouse ?? null,
      address_landmark: input.addressLandmark ?? null,
      address_lat: input.addressLat ?? null,
      address_lng: input.addressLng ?? null,
      promo_code: input.promoCode ?? null,
      discount: input.discount ?? 0,
      expected_duration_min: input.expectedDurationMin ?? null,
      expected_distance_km: input.expectedDistanceKm ?? null,
      surge_multiplier: input.surgeMultiplier ?? 1.0,
      weather_fee: input.weatherFee ?? 0,
    })
    .select("id")
    .single();
  if (ordErr || !ord) throw ordErr ?? new Error("Order failed");

  // Group by chef
  const groups = new Map<string, { chef: ChefRow; items: typeof input.items; subtotal: number }>();
  for (const it of input.items) {
    const g = groups.get(it.chef.id) ?? { chef: it.chef, items: [], subtotal: 0 };
    g.items.push(it);
    g.subtotal += it.dish.price * it.qty;
    groups.set(it.chef.id, g);
  }

  const groupInserts = Array.from(groups.values()).map((g) => ({
    order_id: ord.id,
    chef_id: g.chef.id,
    subtotal: g.subtotal,
    selected_rider_type: input.riderSelections?.[g.chef.id]?.riderType ?? null,
  }));
  const { data: insertedGroups, error: gErr } = await supabase
    .from("order_groups")
    .insert(groupInserts)
    .select("id, chef_id");
  if (gErr || !insertedGroups) throw gErr ?? new Error("Group insert failed");

  const itemRows = insertedGroups.flatMap((ig) => {
    const g = groups.get(ig.chef_id)!;
    return g.items.map((it) => ({
      group_id: ig.id,
      dish_id: it.dish.id,
      dish_name: it.dish.name,
      price: it.dish.price,
      qty: it.qty,
    }));
  });
  const { error: iErr } = await supabase.from("order_items").insert(itemRows);
  if (iErr) throw iErr;

  // Mark promo as used
  if (input.promoCode) {
    await supabase
      .from("customer_promos")
      .update({ used_at: new Date().toISOString(), used_order_id: ord.id })
      .eq("user_id", input.customerId)
      .eq("code", input.promoCode);
  }

  // Notify chefs (housewives) — fire and forget
  notifyChefsNewOrder({ data: { orderId: ord.id } }).catch(() => {});

  return ord.id;
}

// ---- Customer addresses ----
export function useMyAddresses() {
  const { user } = useAuth();
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);

  const load = useCallback(async () => {
    if (!user) return setAddresses([]);
    const { data } = await supabase
      .from("customer_addresses")
      .select("*")
      .eq("user_id", user.id)
      .order("is_default", { ascending: false });
    setAddresses((data ?? []) as CustomerAddress[]);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  return { addresses, reload: load };
}

export async function saveAddress(userId: string, addr: Omit<CustomerAddress, "id" | "user_id">) {
  const { error } = await supabase.from("customer_addresses").insert({ ...addr, user_id: userId });
  if (error) throw error;
}

// ---- Promos ----
export function useMyPromos() {
  const { user } = useAuth();
  const [promos, setPromos] = useState<CustomerPromo[]>([]);

  const load = useCallback(async () => {
    if (!user) return setPromos([]);
    const { data } = await supabase
      .from("customer_promos")
      .select("*, promo_codes(description, amount, min_order)")
      .eq("user_id", user.id)
      .is("used_at", null);
    setPromos((data ?? []) as unknown as CustomerPromo[]);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  return { promos, reload: load };
}

// ---- Profile (referral code) ----
export function useMyProfile() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<{ display_name: string | null; referral_code: string | null } | null>(null);
  useEffect(() => {
    if (!user) return setProfile(null);
    supabase
      .from("profiles")
      .select("display_name, referral_code")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => setProfile(data));
  }, [user]);
  return profile;
}

// ---- Rider helpers ----
export function useMyRider() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [rider, setRider] = useState<RiderRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      setRider(null);
      setLoadedUserId(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data } = await supabase.from("riders").select("*").eq("user_id", user.id).maybeSingle();
    setRider((data as RiderRow) ?? null);
    setLoadedUserId(user.id);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!user) return;
    const ch = supabase
      .channel(`my-rider-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "riders", filter: `user_id=eq.${user.id}` },
        (payload) => {
          const row = (payload.new ?? payload.old) as RiderRow | null;
          if (row) setRider(row);
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user]);

  return { rider, loading: loading || loadedUserId !== userId, reload: load };
}

export async function upsertRider(userId: string, patch: Partial<RiderRow> & { name: string; phone: string }) {
  const { data: existing } = await supabase.from("riders").select("id").eq("user_id", userId).maybeSingle();
  if (existing) {
    const { error } = await supabase.from("riders").update(patch).eq("user_id", userId);
    if (error) throw error;
  } else {
    const { error } = await supabase.from("riders").insert({ ...patch, user_id: userId });
    if (error) throw error;
    // Add rider role
    await supabase.from("user_roles").insert({ user_id: userId, role: "rider" as never }).select().maybeSingle();
  }
}

export type RiderJob = DBOrderGroup & {
  order: {
    id: string;
    customer_name: string;
    phone: string | null;
    location: string;
    address_area: string | null;
    address_road: string | null;
    address_house: string | null;
    address_landmark: string | null;
    delivery_fee: number;
    delivery_method: string;
    total: number;
  };
};

export function useRiderJobs(rider: RiderRow | null) {
  const [available, setAvailable] = useState<RiderJob[]>([]);
  const [mine, setMine] = useState<RiderJob[]>([]);

  const load = useCallback(async () => {
    if (!rider) {
      setAvailable([]);
      setMine([]);
      return;
    }
    const sel =
      "*, chef:chefs(name, area, bkash_number, user_id, lat, lng), order_items(*), order:orders(id, customer_name, phone, location, address_area, address_road, address_house, address_landmark, address_lat, address_lng, delivery_fee, delivery_method, total)";
    const [{ data: avail }, { data: own }] = await Promise.all([
      supabase
        .from("order_groups")
        .select(sel)
        .is("rider_id", null)
        .eq("status", "Cooking")
        .order("updated_at", { ascending: true }),
      supabase
        .from("order_groups")
        .select(sel)
        .eq("rider_id", rider.id)
        .order("updated_at", { ascending: false }),
    ]);
    // Zone-lock first, but still show jobs when GPS proves the rider is nearby.
    const { areaMatchesZone, coordsForArea } = await import("./zones");
    const { haversineKm } = await import("./routing");
    const r = rider as RiderRow & { service_zones?: string[] };
    const svcZones = (r.service_zones && r.service_zones.length > 0)
      ? r.service_zones
      : (rider.zone ? [rider.zone] : []);
    const filteredAvail = ((avail ?? []) as unknown as RiderJob[]).filter((j) => {
      if (svcZones.length === 0) return true; // no zones set -> show all (legacy)
      const zoneMatch = svcZones.some(
        (z) => areaMatchesZone(j.chef?.area, z) || areaMatchesZone(j.order?.address_area, z)
      );
      if (zoneMatch) return true;

      const riderFallback = coordsForArea(rider.current_area || rider.zone || svcZones[0]);
      const riderPos: [number, number] | null = rider.current_lat != null && rider.current_lng != null
        ? [Number(rider.current_lat), Number(rider.current_lng)]
        : riderFallback;
      if (!riderPos) return false;
      const chefAny = j.chef as typeof j.chef & { lat?: number | null; lng?: number | null };
      const orderAny = j.order as typeof j.order & { address_lat?: number | null; address_lng?: number | null };
      const pickup: [number, number] | null = chefAny.lat != null && chefAny.lng != null ? [Number(chefAny.lat), Number(chefAny.lng)] : coordsForArea(j.chef?.area);
      const dropoff: [number, number] | null = orderAny.address_lat != null && orderAny.address_lng != null ? [Number(orderAny.address_lat), Number(orderAny.address_lng)] : coordsForArea(j.order?.address_area || j.order?.location);
      const distances = [pickup, dropoff].filter(Boolean).map((p) => haversineKm(riderPos, p as [number, number]));
      return distances.length > 0 && Math.min(...distances) <= NEARBY_RIDER_RADIUS_KM;
    });
    setAvailable(filteredAvail);
    setMine((own ?? []) as unknown as RiderJob[]);
  }, [rider]);

  useEffect(() => {
    load();
    if (!rider) return;
    const ch = supabase
      .channel(`rider-jobs-${rider.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "order_groups" }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [rider, load]);

  return { available, mine, reload: load };
}

async function notifyCustomerForGroup(groupId: string, title: string, body: string) {
  const { data: g } = await supabase
    .from("order_groups")
    .select("order_id, orders!inner(customer_id)")
    .eq("id", groupId)
    .maybeSingle();
  const customerId = (g as { orders?: { customer_id?: string } } | null)?.orders?.customer_id;
  if (customerId) {
    await supabase.from("notifications").insert({ user_id: customerId, title, body });
  }
}

export async function claimJob(groupId: string, riderId: string) {
  // Rider accepts the job — status stays "Cooking" while they head to the chef.
  // picked_up_at is set later via markPickedUp.
  const { error } = await supabase
    .from("order_groups")
    .update({
      rider_id: riderId,
      offered_to: [],
      offer_expires_at: null,
    })
    .eq("id", groupId);
  if (error) throw error;
  const { data: r } = await supabase.from("riders").select("name").eq("id", riderId).maybeSingle();
  notifyChefRiderAssigned({ data: { groupId, riderName: r?.name ?? undefined } }).catch(() => {});
}

export async function markPickedUp(groupId: string) {
  const { data, error } = await supabase
    .from("order_groups")
    .update({
      status: "On the way" as OrderStatus,
      picked_up_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", groupId)
    .select("id, status");
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error("Couldn't update the order — you may not have permission. Refresh and try again.");
  }
  notifyCustomerForGroup(groupId, "Rider on the way 🛵", "Your order has been picked up and is heading to you.").catch(() => {});
  notifyChefPickedUp({ data: { groupId } }).catch(() => {});
}

export async function adminReassignJob(groupId: string) {
  await supabase
    .from("order_groups")
    .update({ rider_id: null, status: "Cooking" as OrderStatus, offered_to: [], offer_round: 0, offer_expires_at: null })
    .eq("id", groupId);
  await broadcastJobToRiders(groupId, 1);
}

export async function completeDelivery(groupId: string, otpInput: string, expectedOtp: string) {
  if (otpInput.trim() !== expectedOtp) throw new Error("OTP doesn't match. Ask the customer for the 4-digit code.");
  const { error } = await supabase
    .from("order_groups")
    .update({ status: "Delivered" as OrderStatus, delivered_at: new Date().toISOString() })
    .eq("id", groupId);
  if (error) throw error;
  notifyCustomerForGroup(groupId, "Order delivered ✅", "Enjoy your home-cooked meal! Tap to rate your experience.").catch(() => {});
}
