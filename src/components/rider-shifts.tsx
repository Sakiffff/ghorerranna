import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { CalendarClock, Trash2 } from "lucide-react";
import { ZONES } from "@/lib/zones";

type Shift = {
  id: string;
  zone: string;
  start_at: string;
  end_at: string;
  status: string;
};

export function RiderShifts({ riderId, defaultZone }: { riderId: string; defaultZone?: string | null }) {
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [zone, setZone] = useState(defaultZone || ZONES[0]);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const { data } = await supabase
      .from("rider_shifts")
      .select("id, zone, start_at, end_at, status")
      .eq("rider_id", riderId)
      .gte("end_at", new Date().toISOString())
      .order("start_at", { ascending: true });
    setShifts((data ?? []) as Shift[]);
  };

  useEffect(() => {
    load();
  }, [riderId]);

  const book = async () => {
    if (!start || !end) return toast.error("Pick start and end times");
    if (new Date(end) <= new Date(start)) return toast.error("End must be after start");
    setBusy(true);
    const { error } = await supabase.from("rider_shifts").insert({
      rider_id: riderId,
      zone,
      start_at: new Date(start).toISOString(),
      end_at: new Date(end).toISOString(),
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Shift booked");
    setStart("");
    setEnd("");
    load();
  };

  const cancel = async (id: string) => {
    const { error } = await supabase.from("rider_shifts").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Shift cancelled");
    load();
  };

  return (
    <div className="rounded-2xl border bg-card p-4 mb-4">
      <div className="flex items-center gap-2 mb-3">
        <CalendarClock className="w-5 h-5 text-mango" />
        <h3 className="font-display font-bold text-lg">My Shifts</h3>
      </div>
      <div className="grid sm:grid-cols-4 gap-2 mb-3">
        <div>
          <Label className="text-xs">Zone</Label>
          <select
            className="h-10 w-full rounded-md border bg-background px-2 text-sm"
            value={zone}
            onChange={(e) => setZone(e.target.value)}
          >
            {ZONES.map((z) => (
              <option key={z} value={z}>{z}</option>
            ))}
          </select>
        </div>
        <div>
          <Label className="text-xs">Start</Label>
          <Input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} />
        </div>
        <div>
          <Label className="text-xs">End</Label>
          <Input type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} />
        </div>
        <div className="flex items-end">
          <Button onClick={book} disabled={busy} className="w-full">Book shift</Button>
        </div>
      </div>
      <div className="space-y-2">
        {shifts.length === 0 && <p className="text-xs text-muted-foreground">No upcoming shifts.</p>}
        {shifts.map((s) => (
          <div key={s.id} className="flex items-center justify-between rounded-lg border bg-background px-3 py-2 text-sm">
            <div>
              <div className="font-semibold">{s.zone}</div>
              <div className="text-xs text-muted-foreground">
                {new Date(s.start_at).toLocaleString()} → {new Date(s.end_at).toLocaleString()}
              </div>
            </div>
            <Button size="icon" variant="ghost" onClick={() => cancel(s.id)} aria-label="Cancel shift">
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
