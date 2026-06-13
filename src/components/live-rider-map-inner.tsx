/// <reference types="google.maps" />
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { coordsForArea } from "@/lib/zones";
import { loadGoogleMaps, DARK_MAP_STYLES, riderMarkerIcon } from "@/lib/google-maps-loader";

const DHAKA: [number, number] = [23.7806, 90.4193];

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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<Record<string, google.maps.Marker>>({});
  const infoRef = useRef<google.maps.InfoWindow | null>(null);
  const [ready, setReady] = useState(false);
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

  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps().then((g) => {
      if (cancelled || !containerRef.current) return;
      mapRef.current = new g.maps.Map(containerRef.current, {
        center: { lat: DHAKA[0], lng: DHAKA[1] },
        zoom: 12,
        disableDefaultUI: true,
        gestureHandling: "greedy",
        styles: DARK_MAP_STYLES,
        clickableIcons: false,
      });
      infoRef.current = new g.maps.InfoWindow();
      setReady(true);
    }).catch(() => {});
    return () => {
      cancelled = true;
      Object.values(markersRef.current).forEach((m) => m.setMap(null));
      markersRef.current = {};
      mapRef.current = null;
      infoRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!ready || !mapRef.current) return;
    const want = new Set<string>();
    for (const r of riders) {
      const hasGps = r.current_lat != null && r.current_lng != null;
      const pos: [number, number] | null = hasGps
        ? [Number(r.current_lat), Number(r.current_lng)]
        : coordsForArea(r.zone);
      if (!pos) continue;
      want.add(r.id);
      const ll = { lat: pos[0], lng: pos[1] };
      const existing = markersRef.current[r.id];
      if (existing) {
        existing.setPosition(ll);
      } else {
        const marker = new google.maps.Marker({
          map: mapRef.current,
          position: ll,
          icon: riderMarkerIcon(),
          optimized: false,
        });
        marker.addListener("click", () => {
          if (!infoRef.current || !mapRef.current) return;
          infoRef.current.setContent(
            `<div style="font-size:12px;color:#111"><div style="font-weight:700">${r.name}</div>
            <div style="color:#666">${r.phone}</div>
            <div>${r.zone ?? "—"} · ${r.tier ?? "Bronze"}</div>
            <div>${r.deliveries_done} drops</div>
            ${!hasGps ? '<div style="color:#b45309">Approx. (zone) — no GPS yet</div>' : ""}</div>`
          );
          infoRef.current.open(mapRef.current, marker);
        });
        markersRef.current[r.id] = marker;
      }
    }
    for (const id of Object.keys(markersRef.current)) {
      if (!want.has(id)) {
        markersRef.current[id].setMap(null);
        delete markersRef.current[id];
      }
    }
  }, [ready, riders]);

  return (
    <Card className="overflow-hidden border-white/10 bg-[#0f1419]">
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between bg-gradient-to-r from-[#0f1419] to-[#1a1f26]">
        <div>
          <h3 className="font-semibold text-white">Live rider map</h3>
          <p className="text-xs text-white/60">{riders.length} online rider(s)</p>
        </div>
        <span className="text-[10px] text-white/50">Live · refresh 5s</span>
      </div>
      <div ref={containerRef} className="h-[420px] w-full" data-testid="live-rider-google-map" />
    </Card>
  );
}
