import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { ChefRow, DishRow, DishWithChef } from "./types";
import { useAuth } from "./auth";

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
  rating: number;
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
  chef: { name: string; bkash_number: string; area?: string; user_id?: string };
  rider?: RiderRow | null;
  order_items: DBOrderItem[];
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
    const [dishRes, chefRes] = await Promise.all([
      supabase
        .from("dishes")
        .select("*, chef:chefs!inner(*)")
        .eq("is_available", true)
        .order("created_at", { ascending: false }),
      supabase.from("chefs").select("*").order("created_at", { ascending: false }),
    ]);
    if (!dishRes.error && dishRes.data) setDishes(dishRes.data as unknown as DishWithChef[]);
    if (!chefRes.error && chefRes.data) setChefs(chefRes.data as ChefRow[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    const ch = supabase
      .channel("catalog")
      .on("postgres_changes", { event: "*", schema: "public", table: "dishes" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "chefs" }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [load]);

  return { dishes, chefs, loading, reload: load };
}

// ---- Orders (customer side) ----
export function useMyOrders() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<DBOrder[]>([]);

  const load = useCallback(async () => {
    if (!user) {
      setOrders([]);
      return;
    }
    const { data, error } = await supabase
      .from("orders")
      .select(
        "*, order_groups(*, chef:chefs(name, bkash_number, area, user_id), rider:riders(*), order_items(*))",
      )
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false });
    if (!error && data) setOrders(data as unknown as DBOrder[]);
  }, [user]);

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

  return { orders, reload: load };
}

// ---- Chef inbox (orders for kitchens I own) ----
export function useChefOrders() {
  const { user } = useAuth();
  const [myChefs, setMyChefs] = useState<ChefRow[]>([]);
  const [orders, setOrders] = useState<DBOrder[]>([]);

  const load = useCallback(async () => {
    if (!user) {
      setMyChefs([]);
      setOrders([]);
      return;
    }
    const { data: chefData } = await supabase.from("chefs").select("*").eq("user_id", user.id);
    const ownChefs = (chefData ?? []) as ChefRow[];
    setMyChefs(ownChefs);
    if (ownChefs.length === 0) {
      setOrders([]);
      return;
    }
    const chefIds = ownChefs.map((c) => c.id);
    // Load order_groups for these chefs, with parent order + items
    const { data: groupData } = await supabase
      .from("order_groups")
      .select(
        "*, chef:chefs(name, bkash_number, area, user_id), rider:riders(*), order_items(*), order:orders(id, customer_name, location, trx_id, total, delivery_fee, discount, delivery_method, promo_code, phone, address_area, address_road, address_house, address_landmark, created_at, customer_id)",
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

  return { myChefs, orders, reload: load };
}

export async function advanceGroupStatus(groupId: string, current: OrderStatus) {
  const idx = ORDER_FLOW.indexOf(current);
  if (idx >= ORDER_FLOW.length - 1) return null;
  const next = ORDER_FLOW[idx + 1];
  const { error } = await supabase.from("order_groups").update({ status: next }).eq("id", groupId);
  if (error) throw error;
  return next;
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
    const { data: profs } = await supabase.from("profiles").select("id, display_name").in("id", ids);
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
  const ext = file.name.split(".").pop() || "jpg";
  const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, { upsert: false, contentType: file.type });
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
  deliveryFee: number;
  items: { dish: DishRow; chef: ChefRow; qty: number }[];
};

export async function placeOrder(input: PlaceOrderInput): Promise<string> {
  const total = input.items.reduce((s, i) => s + i.dish.price * i.qty, 0);
  // 1. Insert order
  const { data: ord, error: ordErr } = await supabase
    .from("orders")
    .insert({
      customer_id: input.customerId,
      customer_name: input.customerName,
      location: input.location,
      trx_id: input.trxId,
      total,
      delivery_fee: input.deliveryFee,
    })
    .select("id")
    .single();
  if (ordErr || !ord) throw ordErr ?? new Error("Order failed");

  // 2. Group items by chef
  const groups = new Map<string, { chef: ChefRow; items: typeof input.items; subtotal: number }>();
  for (const it of input.items) {
    const g = groups.get(it.chef.id) ?? { chef: it.chef, items: [], subtotal: 0 };
    g.items.push(it);
    g.subtotal += it.dish.price * it.qty;
    groups.set(it.chef.id, g);
  }

  // 3. Insert order_groups
  const groupInserts = Array.from(groups.values()).map((g) => ({
    order_id: ord.id,
    chef_id: g.chef.id,
    subtotal: g.subtotal,
  }));
  const { data: insertedGroups, error: gErr } = await supabase
    .from("order_groups")
    .insert(groupInserts)
    .select("id, chef_id");
  if (gErr || !insertedGroups) throw gErr ?? new Error("Group insert failed");

  // 4. Insert order_items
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

  return ord.id;
}
