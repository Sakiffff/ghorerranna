import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export type EarningEntry = {
  group_id: string;
  order_id: string;
  amount: number;
  created_at: string;
  status: string;
  customer_name: string;
};

export type EarningsSummary = {
  lifetime: number;
  thisWeek: number;
  paidOut: number;
  pendingPayout: number;
  available: number;
  recent: EarningEntry[];
  loading: boolean;
};

function startOfWeek(): string {
  const d = new Date();
  const day = d.getDay(); // 0=Sun
  const diff = (day + 6) % 7; // start Monday
  d.setDate(d.getDate() - diff);
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

/** Computes earnings for a chef or rider from order_groups + paid orders. */
export function useEarnings(
  role: "chef" | "rider",
  ownerId: string | null | undefined,
  pendingPayout: number,
  paidOut: number,
): EarningsSummary {
  const [recent, setRecent] = useState<EarningEntry[]>([]);
  const [lifetime, setLifetime] = useState(0);
  const [thisWeek, setThisWeek] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!ownerId) return;
    setLoading(true);
    const col = role === "chef" ? "chef_earning" : "rider_earning";
    const filterCol = role === "chef" ? "chef_id" : "rider_id";
    const { data } = await supabase
      .from("order_groups")
      .select(`id, order_id, ${col}, created_at:updated_at, orders!inner(payment_status, customer_name)`)
      .eq(filterCol, ownerId)
      .eq("orders.payment_status", "paid")
      .order("updated_at", { ascending: false })
      .limit(50);

    const rows = (data ?? []) as Array<{
      id: string;
      order_id: string;
      created_at: string;
      orders: { payment_status: string; customer_name: string };
      [k: string]: unknown;
    }>;

    const weekStart = startOfWeek();
    let life = 0;
    let week = 0;
    const entries: EarningEntry[] = [];
    for (const r of rows) {
      const amt = Number(r[col] ?? 0);
      life += amt;
      if (r.created_at >= weekStart) week += amt;
      entries.push({
        group_id: r.id,
        order_id: r.order_id,
        amount: amt,
        created_at: r.created_at,
        status: "paid",
        customer_name: r.orders?.customer_name ?? "—",
      });
    }
    setLifetime(life);
    setThisWeek(week);
    setRecent(entries);
    setLoading(false);
  }, [role, ownerId]);

  useEffect(() => {
    load();
  }, [load]);

  const available = Math.max(0, lifetime - paidOut - pendingPayout);

  return {
    lifetime,
    thisWeek,
    paidOut,
    pendingPayout,
    available,
    recent,
    loading,
  };
}
