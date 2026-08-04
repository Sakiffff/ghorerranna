import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { ChefRow } from "@/lib/types";

export type ChefType = "partner" | "discover";

export const DISCOVER_STATUSES = [
  "Requested",
  "Confirmed",
  "Preparing",
  "Out for Delivery",
  "Delivered",
  "Cancelled",
] as const;
export type DiscoverStatus = (typeof DISCOVER_STATUSES)[number];

export type DiscoverOrderRow = {
  id: string;
  customer_id: string;
  chef_id: string;
  dish_id: string | null;
  dish_name: string;
  unit_price: number | null;
  qty: number;
  customer_name: string;
  phone: string;
  address: string;
  notes: string | null;
  preferred_time: string | null;
  status: DiscoverStatus;
  food_total: number | null;
  delivery_charge: number | null;
  eta_text: string | null;
  admin_note: string | null;
  confirmed_at: string | null;
  delivered_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
  photo_url?: string | null;
  request_group_id?: string | null;
};

export type DiscoverEvent =
  | "profile_view"
  | "request_click"
  | "request_submitted"
  | "request_confirmed"
  | "request_cancelled"
  | "order_completed";

export function chefTypeOf(chef: Pick<ChefRow, "id"> & { chef_type?: string | null }): ChefType {
  return (chef.chef_type ?? "partner") === "discover" ? "discover" : "partner";
}

export function isDiscoverChef(chef: (Pick<ChefRow, "id"> & { chef_type?: string | null }) | null | undefined): boolean {
  return !!chef && chefTypeOf(chef) === "discover";
}

/** Great-circle distance in km. */
export function haversineKm(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const la1 = (a[0] * Math.PI) / 180;
  const la2 = (b[0] * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistanceKm(km: number | null | undefined): string | null {
  if (km === null || km === undefined || !Number.isFinite(km)) return null;
  if (km < 1) return `${Math.max(50, Math.round(km * 1000 / 50) * 50)} m away`;
  return `${km.toFixed(1)} km away`;
}

export function distanceToChef(
  pos: [number, number] | null,
  chef: { lat?: number | null; lng?: number | null },
): number | null {
  if (!pos || chef.lat == null || chef.lng == null) return null;
  return haversineKm(pos, [Number(chef.lat), Number(chef.lng)]);
}

/** GPS position of the visitor (null when denied/unavailable). */
export function useUserPosition() {
  const [pos, setPos] = useState<[number, number] | null>(null);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setDenied(true);
      return;
    }
    let active = true;
    navigator.geolocation.getCurrentPosition(
      (p) => {
        if (active) setPos([p.coords.latitude, p.coords.longitude]);
      },
      () => {
        if (active) setDenied(true);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 5 * 60 * 1000 },
    );
    return () => {
      active = false;
    };
  }, []);

  return { pos, denied };
}

/** Fire-and-forget analytics for the Discover funnel. */
export async function logDiscoverEvent(
  event: DiscoverEvent,
  opts: { chefId?: string | null; dishId?: string | null; userId?: string | null } = {},
): Promise<void> {
  try {
    await supabase.from("discover_events").insert({
      event,
      chef_id: opts.chefId ?? null,
      dish_id: opts.dishId ?? null,
      user_id: opts.userId ?? null,
    });
  } catch {
    /* analytics must never break the UI */
  }
}

export function discoverGrandTotal(o: Pick<DiscoverOrderRow, "food_total" | "delivery_charge">): number | null {
  if (o.food_total == null) return null;
  return o.food_total + (o.delivery_charge ?? 0);
}

export function isDiscoverPriced(o: Pick<DiscoverOrderRow, "status" | "food_total">): boolean {
  return o.status !== "Requested" && o.food_total != null;
}

/** The signed-in customer's Discover requests, live-updating. */
export function useMyDiscoverOrders(userId: string | null | undefined) {
  const [orders, setOrders] = useState<DiscoverOrderRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!userId) {
      setOrders([]);
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from("discover_orders")
      .select("*")
      .eq("customer_id", userId)
      .order("created_at", { ascending: false });
    setOrders((data ?? []) as unknown as DiscoverOrderRow[]);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!userId) return;
    const ch = supabase
      .channel(`discover-orders-${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "discover_orders", filter: `customer_id=eq.${userId}` },
        () => load(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [userId, load]);

  return { orders, loading, reload: load };
}

export type SavedContact = {
  name?: string;
  phone?: string;
  area?: string;
  house?: string;
  road?: string;
  landmark?: string;
};

/** Reuses the same saved info the normal checkout keeps, so binge ordering is easy. */
export function readSavedContact(): SavedContact {
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem("gr.checkout.last") : null;
    return raw ? (JSON.parse(raw) as SavedContact) : {};
  } catch {
    return {};
  }
}

export function savedAddressLine(s: SavedContact): string {
  return [s.house, s.road ? `Road ${s.road}` : "", s.area, s.landmark]
    .filter((x) => !!x && String(x).trim().length > 0)
    .join(", ");
}
