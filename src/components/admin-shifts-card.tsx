import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { CalendarClock } from "lucide-react";

type ShiftRow = {
  id: string;
  zone: string;
  start_at: string;
  end_at: string;
  status: string;
  rider_id: string;
  riders?: { name: string; phone: string } | null;
};

export function AdminShiftsCard() {
  const [rows, setRows] = useState<ShiftRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const { data } = await supabase
        .from("rider_shifts")
        .select("id, zone, start_at, end_at, status, rider_id, riders(name, phone)")
        .gte("end_at", new Date().toISOString())
        .order("start_at", { ascending: true })
        .limit(200);
      setRows((data ?? []) as unknown as ShiftRow[]);
      setLoading(false);
    };
    load();
  }, []);

  // group by date
  const byDay = rows.reduce<Record<string, ShiftRow[]>>((acc, r) => {
    const d = new Date(r.start_at).toLocaleDateString();
    (acc[d] ||= []).push(r);
    return acc;
  }, {});

  return (
    <div className="rounded-2xl border bg-card p-4">
      <div className="flex items-center gap-2 mb-3">
        <CalendarClock className="w-5 h-5 text-primary" />
        <h3 className="font-bold text-lg">Upcoming rider shifts</h3>
      </div>
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No upcoming shifts booked.</p>
      ) : (
        <div className="space-y-4">
          {Object.entries(byDay).map(([day, list]) => (
            <div key={day}>
              <div className="text-xs font-bold uppercase text-muted-foreground mb-2">{day}</div>
              <div className="space-y-1.5">
                {list.map((s) => (
                  <div key={s.id} className="flex items-center justify-between rounded-lg border bg-background px-3 py-2 text-sm">
                    <div>
                      <div className="font-semibold">{s.riders?.name ?? "Rider"} · {s.zone}</div>
                      <div className="text-xs text-muted-foreground">
                        {new Date(s.start_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        {" → "}
                        {new Date(s.end_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        {s.riders?.phone ? ` · ${s.riders.phone}` : ""}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
