import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Clock, Navigation } from "lucide-react";
import { getRoute, haversineKm, formatEta, type Route as RouteData } from "@/lib/routing";
import { chefDivIcon, homeDivIcon, riderDivIcon, meDivIcon, OSM_BRAND, OSM_BRAND_GLOW } from "@/lib/leaflet-icons";

export type PremiumMapProps = {
  riderPos?: [number, number] | null;
  chefPos?: [number, number] | null;
  customerPos?: [number, number] | null;
  destination?: [number, number] | null;
  destinationLabel?: string;
  perspective?: "customer" | "rider" | "chef";
  showEta?: boolean;
  height?: number | string;
  className?: string;
  nearbyChefs?: Array<{ id: string; pos: [number, number] }>;
};

export function PremiumMap({
  riderPos,
  chefPos,
  customerPos,
  destination,
  destinationLabel,
  perspective = "customer",
  showEta = true,
  height = 280,
  className,
  nearbyChefs,
}: PremiumMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Record<string, L.Marker>>({});
  const polylineRef = useRef<L.Polyline | null>(null);
  const lastFitKeyRef = useRef<string>("");
  const [ready, setReady] = useState(false);
  const [route, setRoute] = useState<RouteData | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const center = riderPos ?? destination ?? customerPos ?? chefPos ?? [23.8103, 90.4125];
    const map = L.map(containerRef.current, { zoomControl: false }).setView(
      [center[0], center[1]],
      14,
    );
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap",
      maxZoom: 19,
    }).addTo(map);
    mapRef.current = map;
    setReady(true);
    return () => {
      Object.values(markersRef.current).forEach((m) => m.remove());
      markersRef.current = {};
      polylineRef.current?.remove();
      polylineRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Markers
  useEffect(() => {
    if (!ready || !mapRef.current) return;
    const want = new Set<string>();
    const upsert = (key: string, pos: [number, number], icon: L.DivIcon) => {
      want.add(key);
      const existing = markersRef.current[key];
      if (existing) {
        existing.setLatLng([pos[0], pos[1]]);
        existing.setIcon(icon);
      } else {
        markersRef.current[key] = L.marker([pos[0], pos[1]], { icon }).addTo(mapRef.current!);
      }
    };
    if (chefPos) upsert("chef", chefPos, chefDivIcon());
    if (customerPos) upsert("customer", customerPos, homeDivIcon());
    if (riderPos) upsert("rider", riderPos, perspective === "rider" ? meDivIcon() : riderDivIcon());
    if (!destination && nearbyChefs) {
      for (const c of nearbyChefs) upsert(`chef:${c.id}`, c.pos, chefDivIcon());
    }
    for (const key of Object.keys(markersRef.current)) {
      if (!want.has(key)) {
        markersRef.current[key].remove();
        delete markersRef.current[key];
      }
    }
  }, [ready, chefPos, customerPos, riderPos, destination, nearbyChefs, perspective]);

  // Route
  useEffect(() => {
    if (!riderPos || !destination) {
      setRoute(null);
      return;
    }
    let cancelled = false;
    getRoute(riderPos, destination).then((r) => {
      if (!cancelled) setRoute(r);
    });
    return () => {
      cancelled = true;
    };
  }, [riderPos?.[0], riderPos?.[1], destination?.[0], destination?.[1]]);

  // Polyline
  useEffect(() => {
    if (!ready || !mapRef.current) return;
    polylineRef.current?.remove();
    polylineRef.current = null;
    if (route && route.coords.length > 1) {
      polylineRef.current = L.polyline(route.coords.map(([lat, lng]) => [lat, lng] as [number, number]), {
        color: OSM_BRAND_GLOW,
        weight: 4,
        opacity: 0.95,
      }).addTo(mapRef.current);
    } else if (riderPos && destination) {
      polylineRef.current = L.polyline([
        [riderPos[0], riderPos[1]],
        [destination[0], destination[1]],
      ], {
        color: OSM_BRAND,
        weight: 3,
        opacity: 0.7,
        dashArray: "6,8",
      }).addTo(mapRef.current);
    }
  }, [ready, route, riderPos?.[0], riderPos?.[1], destination?.[0], destination?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fit bounds
  const allPts = useMemo(() => {
    const pts: [number, number][] = [];
    if (riderPos) pts.push(riderPos);
    if (destination) pts.push(destination);
    else {
      if (chefPos) pts.push(chefPos);
      if (customerPos) pts.push(customerPos);
      if (nearbyChefs) for (const c of nearbyChefs) pts.push(c.pos);
    }
    return pts;
  }, [riderPos, destination, chefPos, customerPos, nearbyChefs]);

  useEffect(() => {
    if (!ready || !mapRef.current || allPts.length === 0) return;
    const key = allPts.map((p) => p.join(",")).join("|");
    if (key === lastFitKeyRef.current) return;
    lastFitKeyRef.current = key;
    if (allPts.length === 1) {
      mapRef.current.panTo([allPts[0][0], allPts[0][1]]);
      if (mapRef.current.getZoom() < 14) mapRef.current.setZoom(15);
      return;
    }
    const bounds = L.latLngBounds(allPts.map((p) => [p[0], p[1]] as [number, number]));
    mapRef.current.fitBounds(bounds, { padding: [60, 60] });
  }, [ready, allPts]);

  const fallbackKm = riderPos && destination ? haversineKm(riderPos, destination) : null;
  const etaMin = route?.durationMin ?? (fallbackKm != null ? (fallbackKm / 22) * 60 : null);
  const distKm = route?.distanceKm ?? fallbackKm;

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-white/10 bg-[#0f1419] shadow-[0_10px_40px_-10px_rgba(0,0,0,0.5)] ${className ?? ""}`}
      style={{ height }}
      data-testid="premium-osm-map"
    >
      <div ref={containerRef} className="h-full w-full" />

      {showEta && etaMin != null && (
        <div className="absolute top-3 left-3 z-[400] px-3 py-2 rounded-full backdrop-blur-md bg-black/70 border border-white/10 text-white shadow-xl flex items-center gap-2 text-xs font-bold pointer-events-none">
          <Clock className="w-3.5 h-3.5" style={{ color: OSM_BRAND_GLOW }} />
          <span>{formatEta(etaMin)}</span>
          {distKm != null && <span className="text-white/60 font-mono">· {distKm.toFixed(1)} km</span>}
        </div>
      )}

      {destinationLabel && (
        <div className="absolute top-3 right-3 z-[400] px-3 py-1.5 rounded-full backdrop-blur-md bg-black/70 border border-white/10 text-white text-[11px] font-semibold flex items-center gap-1.5 max-w-[55%] truncate pointer-events-none">
          <Navigation className="w-3 h-3" style={{ color: OSM_BRAND_GLOW }} />
          <span className="truncate">{destinationLabel}</span>
        </div>
      )}

      {!riderPos && !destination && !chefPos && !customerPos && (
        <div className="absolute inset-0 grid place-items-center text-xs text-white/60 pointer-events-none">
          Map unavailable
        </div>
      )}
    </div>
  );
}
