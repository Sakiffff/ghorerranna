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
} from "@/lib/notify.functions";

export type OrderStatus = "Placed" | "Cooking" | "On the way" | "Delivered" | "Cancelled";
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
  cancellation_reason?: string | null;
  cancelled_by?: string | null;
  cancelled_at?: string | null;
  rider_hidden_at?: string | null;
};
export type DBOrder = {
  id: string;
  customer_name: string;
  location: string;
  trx_id: string;
  total: number;
  delivery_fee: number;
  platform_fee: number;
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
  payment_status?: string | null;
  order_groups: DBOrderGroup[];
};

export function normalizeOrderStatus(status: unknown): OrderStatus {
  const raw = String(status ?? "").trim().toLowerCase();
  if (raw === "placed" || raw === "pending" || raw === "order placed") return "Placed";
  if (raw === "cooking" || raw === "accepted" || raw === "preparing" || raw === "confirmed") return "Cooking";
  if (
    raw === "on the way" ||
    raw === "out for delivery" ||
    raw === "sent to deliveryman" ||
    raw === "sent to delivery man" ||
    raw === "picked up" ||
    raw === "dispatched"
  ) {
    return "On the way";
  }
  if (raw === "delivered" || raw === "complete" || raw === "completed") return "Delivered";
  if (raw === "cancelled" || raw === "canceled") return "Cancelled";
  return "Placed";
}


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
  profiles?: { display_name: string | null; avatar_url: string | null } | null;
};

// ---- Catalog (chefs + dishes) ----
type CatalogQueryResult = { data: unknown[] | null; error: { message?: string } | null };

async function withCatalogTimeout(query: PromiseLike<CatalogQueryResult>, fallback: CatalogQueryResult, label: string): Promise<CatalogQueryResult> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<CatalogQueryResult>((resolve) => {
    timeoutId = setTimeout(() => {
      console.warn(`[catalog] ${label} took too long, showing the page without it for now`);
      resolve(fallback);
    }, 12_000);
  });
  try {
    return await Promise.race([Promise.resolve(query), timeout]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

export function useCatalog() {
  const [dishes, setDishes] = useState<DishWithChef[]>([]);
  const [chefs, setChefs] = useState<ChefRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const emptyRes = { data: [], error: null, count: null, status: 200, statusText: "OK", success: true };
      const [dishRes, chefRes, offersRes] = await Promise.all([
        withCatalogTimeout(
          supabase
            .from("dishes")
            .select("*")
            .eq("is_available", true)
            .order("created_at", { ascending: false }),
          emptyRes,
          "dishes",
        ),
        // Public-safe view: excludes referral/reward internals (see migration).
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        withCatalogTimeout((supabase.from("chefs_public" as any) as any).select("*").order("created_at", { ascending: false }), emptyRes, "chefs"),
        withCatalogTimeout(
          supabase
            .from("dish_offers")
            .select("id, dish_id, original_price, offer_price, expires_at")
            .eq("active", true)
            .gt("expires_at", new Date().toISOString()),
          emptyRes,
          "offers",
        ),
      ]);
      const offerMap = new Map<string, { id: string; original_price: number; offer_price: number; expires_at: string }>();
      for (const o of (offersRes.data ?? []) as Array<{ id: string; dish_id: string; original_price: number; offer_price: number; expires_at: string }>) {
        offerMap.set(o.dish_id, { id: o.id, original_price: o.original_price, offer_price: o.offer_price, expires_at: o.expires_at });
      }
      const chefList = !chefRes.error && chefRes.data ? (chefRes.data as ChefRow[]) : [];
      const chefById = new Map<string, ChefRow>(chefList.map((c) => [c.id, c]));
      if (!chefRes.error && chefRes.data) {
        // founding_rank now lives on the chefs row (assigned by claim_founding_rank).
        setChefs(chefList);
      }
      if (!dishRes.error && dishRes.data) {
        // Join chef client-side from chefs_public — the chefs base table is
        // RLS-locked to owner/admin, so a PostgREST embed returns 0 rows for
        // normal customers (this was causing "0 dishes" for everyone else).
        const withOffers = (dishRes.data as unknown as DishRow[])
          .map((d) => {
            const chef = chefById.get(d.chef_id);
            if (!chef) return null;
            return { ...d, chef, offer: offerMap.get(d.id) ?? null } as DishWithChef;
          })
          .filter((d): d is DishWithChef => d !== null);
        setDishes(withOffers);
      }
    } catch (error) {
      console.error("[catalog] failed to load", error);
    } finally {
      setLoading(false);
    }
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

function normalizeCustomerOrders(raw: unknown): DBOrder[] {
  const rows = Array.isArray(raw) ? raw : [];
  return rows.map((order, orderIndex) => {
    const o = order as Partial<DBOrder> & { order_groups?: unknown };
    const groups = Array.isArray(o.order_groups) ? o.order_groups : [];
    const orderId = String(o.id ?? `cached-order-${orderIndex}`);
    return {
      ...o,
      id: orderId,
      customer_name: String(o.customer_name ?? "Customer"),
      location: String(o.location ?? ""),
      trx_id: String(o.trx_id ?? ""),
      total: Number(o.total ?? 0),
      delivery_fee: Number(o.delivery_fee ?? 0),
      platform_fee: Number(o.platform_fee ?? 0),
      discount: Number(o.discount ?? 0),
      delivery_method: String(o.delivery_method ?? "cod"),
      promo_code: o.promo_code ?? null,
      phone: o.phone ?? null,
      address_area: o.address_area ?? null,
      address_road: o.address_road ?? null,
      address_house: o.address_house ?? null,
      address_landmark: o.address_landmark ?? null,
      created_at: String(o.created_at ?? new Date(0).toISOString()),
      customer_id: String(o.customer_id ?? ""),
      order_groups: groups.map((group, groupIndex) => {
        const g = group as Partial<DBOrderGroup> & { chef?: Partial<DBOrderGroup["chef"]> | null; rider?: unknown; order_items?: unknown };
        const groupId = String(g.id ?? `${orderId}-group-${groupIndex}`);
        const items = Array.isArray(g.order_items) ? g.order_items : [];
        return {
          ...g,
          id: groupId,
          chef_id: String(g.chef_id ?? ""),
          subtotal: Number(g.subtotal ?? 0),
          status: normalizeOrderStatus(g.status),
          updated_at: String(g.updated_at ?? o.created_at ?? new Date(0).toISOString()),
          rider_id: g.rider_id ?? null,
          delivery_otp: g.delivery_otp ?? null,
          picked_up_at: g.picked_up_at ?? null,
          delivered_at: g.delivered_at ?? null,
          chef: {
            name: g.chef?.name ?? "Kitchen",
            bkash_number: g.chef?.bkash_number ?? "",
            area: g.chef?.area ?? undefined,
            user_id: g.chef?.user_id ?? undefined,
            lat: g.chef?.lat ?? null,
            lng: g.chef?.lng ?? null,
          },
          rider: (g.rider as RiderRow | null | undefined) ?? null,
          order_items: items.map((item, itemIndex) => {
            const i = item as Partial<DBOrderItem>;
            return {
              id: String(i.id ?? `${groupId}-item-${itemIndex}`),
              dish_id: i.dish_id ?? null,
              dish_name: String(i.dish_name ?? "Item"),
              price: Number(i.price ?? 0),
              qty: Number(i.qty ?? 0),
            };
          }),
        } as DBOrderGroup;
      }),
    } as DBOrder;
  });
}

export function useMyOrders() {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  // Hydrate synchronously from localStorage so the panel doesn't flash
  // an empty state on mount when the user actually has orders.
  const [orders, setOrders] = useState<DBOrder[]>(() => {
    if (typeof window === "undefined" || !userId) return [];
    try {
      const raw = window.localStorage.getItem(ORDERS_CACHE_KEY(userId));
      return raw ? normalizeCustomerOrders(JSON.parse(raw)) : [];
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
        "*, order_groups(*, order_items(*))",
      )
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false });
    if (!error && data) {
      const chefIds = Array.from(
        new Set(
          (data as Array<{ order_groups?: Array<{ chef_id?: string | null }> }>).flatMap((o) =>
            (o.order_groups ?? []).map((g) => g.chef_id).filter((id): id is string => !!id),
          ),
        ),
      );
      const riderIds = Array.from(
        new Set(
          (data as Array<{ order_groups?: Array<{ rider_id?: string | null }> }>).flatMap((o) =>
            (o.order_groups ?? []).map((g) => g.rider_id).filter((id): id is string => !!id),
          ),
        ),
      );

      const [chefRes, riderRes] = await Promise.all([
        chefIds.length
          ? (supabase.from("chefs_public" as any) as any)
              .select("id, name, bkash_number, area, user_id, lat, lng")
              .in("id", chefIds)
          : Promise.resolve({ data: [], error: null }),
        riderIds.length
          ? (supabase.from("assigned_rider_public" as any) as any).select("*").in("id", riderIds)
          : Promise.resolve({ data: [], error: null }),
      ]);

      const chefById = new Map<string, Partial<DBOrderGroup["chef"]>>(
        ((chefRes.data ?? []) as Array<Partial<DBOrderGroup["chef"]> & { id?: string }>).flatMap((c) =>
          c.id ? [[c.id, c]] : [],
        ),
      );
      const riderById = new Map<string, RiderRow>(
        ((riderRes.data ?? []) as RiderRow[]).flatMap((r) => (r.id ? [[r.id, r]] : [])),
      );

      const stitched = (data as Array<{ order_groups?: Array<Record<string, unknown>> }>).map((order) => ({
        ...order,
        order_groups: (order.order_groups ?? []).map((group) => ({
          ...group,
          chef: chefById.get(String(group.chef_id ?? "")) ?? null,
          rider: group.rider_id ? riderById.get(String(group.rider_id)) ?? null : null,
        })),
      }));
      const list = normalizeCustomerOrders(stitched);
      setOrders(list);
      try {
        window.localStorage.setItem(ORDERS_CACHE_KEY(user.id), JSON.stringify(list));
      } catch { /* quota */ }
    } else if (error) {
      console.warn("[orders] Could not refresh customer orders", error.message);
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
      if (raw) setOrders(normalizeCustomerOrders(JSON.parse(raw)));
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
        "*, chef:chefs(name, bkash_number, area, user_id, lat, lng), rider:assigned_rider_public(*), order_items(*), order:orders(id, customer_name, location, trx_id, total, delivery_fee, discount, delivery_method, promo_code, phone, address_area, address_road, address_house, address_landmark, address_lat, address_lng, created_at, customer_id, payment_status)",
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
        status: normalizeOrderStatus(g.status),
        updated_at: g.updated_at,
        rider_id: g.rider_id,
        delivery_otp: g.delivery_otp,
        picked_up_at: g.picked_up_at,
        delivered_at: g.delivered_at,
        chef: g.chef,
        rider: g.rider,
        order_items: g.order_items,
        cancellation_reason: g.cancellation_reason ?? null,
        cancelled_by: g.cancelled_by ?? null,
        cancelled_at: g.cancelled_at ?? null,
        rider_hidden_at: g.rider_hidden_at ?? null,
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
  const safeCurrent = normalizeOrderStatus(current);
  const idx = ORDER_FLOW.indexOf(safeCurrent);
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
      .select("chef:chefs_public(name), rider:assigned_rider_public(name)")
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

export async function broadcastJobToRiders(_groupId: string, _round = 1): Promise<void> {
  // Ghorer Ranna no longer uses in-house riders — Pathao Instant Delivery
  // is booked manually by the chef. Notifying riders is a no-op.
  return;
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
  const { data } = await supabase.rpc("get_reviews_for_chef", { _chef_id: chefId });
  const rows = (data ?? []) as Array<{
    id: string; chef_id: string; rating: number;
    comment: string | null; created_at: string; display_name: string | null;
    avatar_url: string | null;
  }>;
  return rows.map((r) => ({
    id: r.id,
    chef_id: r.chef_id,
    rating: r.rating,
    comment: r.comment,
    created_at: r.created_at,
    customer_id: "",
    group_id: "",
    profiles: { display_name: r.display_name, avatar_url: r.avatar_url },
  })) as unknown as ReviewRow[];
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
  items: { dish: DishRow; chef: ChefRow; qty: number }[];
};

export async function placeOrder(input: PlaceOrderInput): Promise<string> {
  const { placeOrderFn } = await import("./orders.functions");
  const result = await placeOrderFn({
    data: {
      customerName: input.customerName,
      location: input.location,
      trxId: input.trxId ?? "",
      bkashSenderNumber: input.bkashSenderNumber ?? null,
      deliveryMethod: input.deliveryMethod,
      phone: input.phone,
      addressArea: input.addressArea,
      addressRoad: input.addressRoad ?? null,
      addressHouse: input.addressHouse ?? null,
      addressLandmark: input.addressLandmark ?? null,
      addressLat: input.addressLat ?? null,
      addressLng: input.addressLng ?? null,
      promoCode: input.promoCode ?? null,
      expectedDurationMin: input.expectedDurationMin ?? null,
      expectedDistanceKm: input.expectedDistanceKm ?? null,
      items: input.items.map((i) => ({ dishId: i.dish.id, qty: i.qty })),
    },
  });

  // Notify chefs — fire and forget
  notifyChefsNewOrder({ data: { orderId: result.orderId } }).catch(() => {});

  return result.orderId;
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
    // Available (unassigned) jobs are fetched through a SECURITY DEFINER RPC
    // that strips sensitive fields (delivery OTP, customer phone, exact
    // street address, bKash details). Riders only get those fields after
    // they accept the job, via the direct RLS-protected table read below.
    const availPromise = rider.is_online
      ? supabase.rpc("rider_available_jobs" as never, { _rider_id: rider.id } as never)
      : Promise.resolve({ data: [] as unknown[] });
    const [{ data: avail }, { data: own }] = await Promise.all([
      availPromise,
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
    // Realtime now only delivers events for groups the rider is assigned to
    // (RLS strips unassigned rows). Poll every 15s for newly offered jobs so
    // riders still see fresh offers without leaking sensitive fields.
    const poll = rider.is_online ? setInterval(() => load(), 15000) : null;
    return () => {
      supabase.removeChannel(ch);
      if (poll) clearInterval(poll);
    };
  }, [rider, load]);

  return { available, mine, reload: load };
}

async function notifyCustomerForGroup(_groupId: string, _title: string, _body: string) {
  // Client-side notification inserts have been removed for security.
  // Notifications for customers are now delivered exclusively via server functions
  // (see src/lib/notify.functions.ts) using the service role.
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

export async function completeDelivery(groupId: string, otpInput: string, _expectedOtp?: string) {
  // OTP is validated server-side inside the complete_delivery() definer RPC.
  // The client never compares the OTP locally — that check could be bypassed
  // by calling the table update directly.
  const { error } = await supabase.rpc("complete_delivery", {
    _group_id: groupId,
    _otp: otpInput.trim(),
  });
  if (error) throw new Error(error.message || "OTP doesn't match. Ask the customer for the 4-digit code.");
  notifyCustomerForGroup(groupId, "Order delivered ✅", "Enjoy your home-cooked meal! Tap to rate your experience.").catch(() => {});
}
