import { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { coordsForArea } from "@/lib/zones";

const DHAKA: [number, number] = [23.7806, 90.4193];
const BRAND = "#F09603";
const BRAND_GLOW = "#FFB13D";

const riderIcon = L.divIcon({
  className: "",
  html: `<div style="position:relative;width:38px;height:38px">
    <div style="position:absolute;inset:-7px;border-radius:50%;background:radial-gradient(circle,rgba(240,150,3,0.45) 0%,rgba(240,150,3,0) 70%);animation:gr-pulse-fleet 1.8s ease-out infinite"></div>
    <div style="position:absolute;inset:0;border-radius:50%;background:linear-gradient(135deg,${BRAND_GLOW},${BRAND});border:2.5px solid #fff;box-shadow:0 6px 16px rgba(0,0,0,0.5);display:grid;place-items:center">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/>
        <path d="M6 17h6l-2-7h4"/><path d="M14 6h3l1 4"/><path d="M18 14v-4"/>
      </svg>
    </div>
  </div>
  <style>@keyframes gr-pulse-fleet{0%{transform:scale(0.6);opacity:0.85}100%{transform:scale(1.8);opacity:0}}</style>`,
  iconSize: [38, 38],
  iconAnchor: [19, 19],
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
      .eq("is_online", true);
    setRiders((data ?? []) as LiveRider[]);
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 5_000);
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
    <Card className="overflow-hidden border-white/10 bg-[#0f1419]">
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between bg-gradient-to-r from-[#0f1419] to-[#1a1f26]">
        <div>
          <h3 className="font-semibold text-white">Live rider map</h3>
          <p className="text-xs text-white/60">{riders.length} online rider(s)</p>
        </div>
        <span className="text-[10px] text-white/50">Live · refresh 5s</span>
      </div>
      <div className="h-[420px] w-full">
        <MapContainer center={DHAKA} zoom={12} className="h-full w-full" scrollWheelZoom zoomControl={false} attributionControl={false}>
          <TileLayer
            attribution='&copy; CARTO'
            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
            subdomains="abcd"
            maxZoom={20}
          />
          {riders.map((r) => {
            const hasGps = r.current_lat != null && r.current_lng != null;
            const pos: [number, number] | null = hasGps
              ? [Number(r.current_lat), Number(r.current_lng)]
              : coordsForArea(r.zone);
            if (!pos) return null;
            return (
              <Marker key={r.id} position={pos} icon={riderIcon}>
                <Popup>
                  <div className="text-xs">
                    <div className="font-bold">{r.name}</div>
                    <div className="text-muted-foreground">{r.phone}</div>
                    <div>{r.zone ?? "—"} · {r.tier ?? "Bronze"}</div>
                    <div>{r.deliveries_done} drops</div>
                    {!hasGps && <div className="text-amber-600">Approx. (zone) — no GPS yet</div>}
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>
    </Card>
  );
}
