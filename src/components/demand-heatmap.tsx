import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";

type Row = { created_at: string; address_area: string | null };

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const DAYS = 14;

export function DemandHeatmap() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const since = new Date(Date.now() - DAYS * 24 * 60 * 60 * 1000).toISOString();
      const { data } = await supabase
        .from("orders")
        .select("created_at, address_area")
        .gte("created_at", since);
      setRows((data ?? []) as Row[]);
      setLoading(false);
    })();
  }, []);

  const { zones, grid, max } = useMemo(() => {
    const counts = new Map<string, Map<number, number>>();
    for (const r of rows) {
      const z = r.address_area || "Unknown";
      const h = new Date(r.created_at).getHours();
      if (!counts.has(z)) counts.set(z, new Map());
      const m = counts.get(z)!;
      m.set(h, (m.get(h) ?? 0) + 1);
    }
    const zones = Array.from(counts.keys()).sort();
    let max = 0;
    const grid: Record<string, number[]> = {};
    for (const z of zones) {
      const arr = HOURS.map((h) => counts.get(z)!.get(h) ?? 0);
      grid[z] = arr;
      max = Math.max(max, ...arr);
    }
    return { zones, grid, max };
  }, [rows]);

  if (loading) return <Card className="p-6 text-center text-muted-foreground">Loading heatmap…</Card>;
  if (zones.length === 0) {
    return (
      <Card className="p-6 text-center text-muted-foreground">
        No order data in the last {DAYS} days yet.
      </Card>
    );
  }

  const cellColor = (n: number) => {
    if (n === 0) return "bg-cream/40";
    const intensity = Math.min(1, n / Math.max(1, max));
    // map intensity 0..1 onto 5 buckets of mango → cocoa
    if (intensity < 0.2) return "bg-mango/20";
    if (intensity < 0.4) return "bg-mango/40";
    if (intensity < 0.6) return "bg-turmeric/60";
    if (intensity < 0.8) return "bg-turmeric";
    return "bg-cocoa text-cream";
  };

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="font-semibold">Demand heatmap</h3>
          <p className="text-xs text-muted-foreground">
            Orders by zone × hour over the last {DAYS} days. Peak: {max} orders / cell.
          </p>
        </div>
        <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
          Low
          <span className="inline-block w-3 h-3 rounded-sm bg-mango/20" />
          <span className="inline-block w-3 h-3 rounded-sm bg-mango/40" />
          <span className="inline-block w-3 h-3 rounded-sm bg-turmeric/60" />
          <span className="inline-block w-3 h-3 rounded-sm bg-turmeric" />
          <span className="inline-block w-3 h-3 rounded-sm bg-cocoa" />
          High
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="text-[10px] border-collapse">
          <thead>
            <tr>
              <th className="text-left p-1 sticky left-0 bg-background z-10">Zone</th>
              {HOURS.map((h) => (
                <th key={h} className="p-1 font-mono text-muted-foreground">
                  {h.toString().padStart(2, "0")}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {zones.map((z) => (
              <tr key={z}>
                <td className="p-1 pr-3 font-semibold text-cocoa whitespace-nowrap sticky left-0 bg-background z-10">
                  {z}
                </td>
                {grid[z].map((n, h) => (
                  <td
                    key={h}
                    title={`${z} · ${h.toString().padStart(2, "0")}:00 — ${n} order${n === 1 ? "" : "s"}`}
                    className={`w-7 h-7 text-center align-middle font-bold rounded-sm border border-background ${cellColor(n)}`}
                  >
                    {n > 0 ? n : ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
