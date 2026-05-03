import { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";

// Default Dhaka center
const DHAKA: [number, number] = [23.7806, 90.4193];

const riderIcon = L.divIcon({
  className: "",
  html: `<div style="width:28px;height:28px;border-radius:50%;background:oklch(0.62 0.16 50);border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);display:grid;place-items:center;font-size:14px">🛵</div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

type LiveRider = {
  id: string;
  name: string;
  phone: string;
  zone: string | null;
  tier: string | null;
  current_lat: number | null;
  current_lng: number | null;
  is_online: boolean;
  deliveries_done: number;
};

export function LiveRiderMap() {
  const [riders, setRiders] = useState<LiveRider[]>([]);

  const load = async () => {
    const { data } = await supabase
      .from("riders")
      .select("id, name, phone, zone, tier, current_lat, current_lng, is_online, deliveries_done")
      .eq("is_online", true)
      .not("current_lat", "is", null);
    setRiders((data ?? []) as LiveRider[]);
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 10_000);
    const ch = supabase
      .channel("admin-map-riders")
      .on("postgres_changes", { event: "*", schema: "public", table: "riders" }, () => load())
      .subscribe();
    return () => {
      clearInterval(t);
      supabase.removeChannel(ch);
    };
  }, []);

  return (
    <Card className="overflow-hidden">
      <div className="px-4 py-3 border-b flex items-center justify-between">
        <div>
          <h3 className="font-semibold">Live rider map</h3>
          <p className="text-xs text-muted-foreground">{riders.length} online rider(s) sharing GPS</p>
        </div>
        <span className="text-[10px] text-muted-foreground">Refreshes every 10s</span>
      </div>
      <div className="h-[420px] w-full">
        <MapContainer center={DHAKA} zoom={12} className="h-full w-full" scrollWheelZoom>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {riders.map((r) => (
            <Marker
              key={r.id}
              position={[Number(r.current_lat), Number(r.current_lng)]}
              icon={riderIcon}
            >
              <Popup>
                <div className="text-xs">
                  <div className="font-bold">{r.name}</div>
                  <div className="text-muted-foreground">{r.phone}</div>
                  <div>{r.zone ?? "—"} · {r.tier ?? "Bronze"}</div>
                  <div>{r.deliveries_done} drops</div>
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
    </Card>
  );
}
