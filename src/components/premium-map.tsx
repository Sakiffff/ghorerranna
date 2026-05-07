import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Clock, Navigation } from "lucide-react";
import { getRoute, haversineKm, formatEta, type Route as RouteData } from "@/lib/routing";

// ============================================================================
// Premium dark-themed delivery map — branded for Ghorer Ranna (#F09603)
// Uses CartoDB dark tiles, animated rider marker with smooth interpolation,
// route polyline + ETA badge. Mobile optimized.
// ============================================================================

const BRAND = "#F09603";
const BRAND_GLOW = "#FFB13D";

// ---------- Marker icons ----------
const chefIcon = L.divIcon({
  className: "",
  html: `<div style="position:relative;width:40px;height:48px">
    <div style="position:absolute;left:0;top:0;width:40px;height:40px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:linear-gradient(135deg,#22c55e,#16a34a);border:2.5px solid #fff;box-shadow:0 6px 16px rgba(0,0,0,0.45);display:grid;place-items:center">
      <span style="transform:rotate(45deg);font-size:18px">🍳</span>
    </div>
  </div>`,
  iconSize: [40, 48],
  iconAnchor: [20, 44],
});

const homeIcon = L.divIcon({
  className: "",
  html: `<div style="position:relative;width:40px;height:48px">
    <div style="position:absolute;left:0;top:0;width:40px;height:40px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:linear-gradient(135deg,${BRAND_GLOW},${BRAND});border:2.5px solid #fff;box-shadow:0 6px 16px rgba(0,0,0,0.45);display:grid;place-items:center">
      <span style="transform:rotate(45deg);font-size:18px">🏠</span>
    </div>
  </div>`,
  iconSize: [40, 48],
  iconAnchor: [20, 44],
});

const riderIcon = L.divIcon({
  className: "",
  html: `<div style="position:relative;width:46px;height:46px">
    <div style="position:absolute;inset:-8px;border-radius:50%;background:radial-gradient(circle,rgba(240,150,3,0.45) 0%,rgba(240,150,3,0) 70%);animation:gr-pulse 1.6s ease-out infinite"></div>
    <div style="position:absolute;inset:0;border-radius:50%;background:linear-gradient(135deg,${BRAND_GLOW},${BRAND});border:3px solid #fff;box-shadow:0 8px 20px rgba(0,0,0,0.55),0 0 0 2px rgba(240,150,3,0.4);display:grid;place-items:center;font-size:22px">🛵</div>
  </div>
  <style>@keyframes gr-pulse{0%{transform:scale(0.6);opacity:0.9}100%{transform:scale(2);opacity:0}}</style>`,
  iconSize: [46, 46],
  iconAnchor: [23, 23],
});

const meIcon = L.divIcon({
  className: "",
  html: `<div style="position:relative;width:24px;height:24px">
    <div style="position:absolute;inset:-10px;border-radius:50%;background:rgba(59,130,246,0.25);animation:gr-pulse-blue 1.8s ease-out infinite"></div>
    <div style="width:24px;height:24px;border-radius:50%;background:#3b82f6;border:3px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,0.5)"></div>
  </div>
  <style>@keyframes gr-pulse-blue{0%{transform:scale(0.6);opacity:0.9}100%{transform:scale(2);opacity:0}}</style>`,
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

// ---------- Smooth camera transitions ----------
function SmoothFit({ points, padding = 60 }: { points: [number, number][]; padding?: number }) {
  const map = useMap();
  const last = useRef<string>("");
  useEffect(() => {
    if (points.length === 0) return;
    const key = points.map((p) => p.join(",")).join("|");
    if (key === last.current) return;
    last.current = key;
    if (points.length === 1) {
      map.flyTo(points[0], 15, { duration: 0.8 });
    } else {
      map.flyToBounds(points as L.LatLngBoundsExpression, {
        padding: [padding, padding],
        maxZoom: 16,
        duration: 0.9,
      });
    }
  }, [points, map, padding]);
  return null;
}

// ---------- Animated rider marker (interpolates between GPS pings) ----------
function AnimatedRider({ pos, icon }: { pos: [number, number] | null; icon: L.DivIcon }) {
  const [display, setDisplay] = useState<[number, number] | null>(pos);
  const fromRef = useRef<[number, number] | null>(pos);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!pos) return;
    if (!fromRef.current) {
      fromRef.current = pos;
      setDisplay(pos);
      return;
    }
    const start = fromRef.current;
    const end = pos;
    const startTime = performance.now();
    const duration = 1400; // ms — smooth between 3s GPS pings
    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      // ease-out
      const e = 1 - Math.pow(1 - t, 3);
      const lat = start[0] + (end[0] - start[0]) * e;
      const lng = start[1] + (end[1] - start[1]) * e;
      setDisplay([lat, lng]);
      if (t < 1) rafRef.current = requestAnimationFrame(tick);
      else fromRef.current = end;
    };
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [pos]);

  if (!display) return null;
  return <Marker position={display} icon={icon} />;
}

// ---------- Map style ----------
function DarkTiles() {
  return (
    <TileLayer
      attribution='&copy; OpenStreetMap, &copy; CARTO'
      url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
      subdomains="abcd"
      maxZoom={20}
    />
  );
}

// ============================================================================
// PremiumMap — main shared component
// ============================================================================
export type PremiumMapProps = {
  riderPos?: [number, number] | null;
  chefPos?: [number, number] | null;
  customerPos?: [number, number] | null;
  /** which destination to draw the active route to */
  destination?: [number, number] | null;
  destinationLabel?: string;
  /** which marker is "me" — affects icon used for own location */
  perspective?: "customer" | "rider" | "chef";
  showEta?: boolean;
  height?: number | string;
  className?: string;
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
}: PremiumMapProps) {
  const [route, setRoute] = useState<RouteData | null>(null);

  // Compute live route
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

  const fallbackKm = riderPos && destination ? haversineKm(riderPos, destination) : null;
  const etaMin = route?.durationMin ?? (fallbackKm != null ? (fallbackKm / 22) * 60 : null);
  const distKm = route?.distanceKm ?? fallbackKm;

  const allPts = useMemo(() => {
    const pts: [number, number][] = [];
    if (riderPos) pts.push(riderPos);
    if (destination) pts.push(destination);
    else {
      if (chefPos) pts.push(chefPos);
      if (customerPos) pts.push(customerPos);
    }
    return pts;
  }, [riderPos, destination, chefPos, customerPos]);

  const center: [number, number] = riderPos ?? destination ?? customerPos ?? chefPos ?? [23.8103, 90.4125];

  // Pick rider icon based on perspective
  const riderMarkerIcon = perspective === "rider" ? meIcon : riderIcon;

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-white/10 bg-[#0f1419] shadow-[0_10px_40px_-10px_rgba(0,0,0,0.5)] ${className ?? ""}`}
      style={{ height }}
    >
      <MapContainer
        center={center}
        zoom={14}
        className="h-full w-full"
        scrollWheelZoom={false}
        zoomControl={false}
        attributionControl={false}
      >
        <DarkTiles />

        {chefPos && <Marker position={chefPos} icon={chefIcon} />}
        {customerPos && <Marker position={customerPos} icon={homeIcon} />}

        {/* Route — animated brand polyline with glow underlay */}
        {route && route.coords.length > 1 && (
          <>
            <Polyline
              positions={route.coords}
              pathOptions={{ color: BRAND, weight: 10, opacity: 0.25, lineCap: "round" }}
            />
            <Polyline
              positions={route.coords}
              pathOptions={{ color: BRAND_GLOW, weight: 4, opacity: 0.95, lineCap: "round" }}
            />
          </>
        )}
        {!route && riderPos && destination && (
          <Polyline
            positions={[riderPos, destination]}
            pathOptions={{ color: BRAND, weight: 4, opacity: 0.85, dashArray: "10 8", lineCap: "round" }}
          />
        )}

        <AnimatedRider pos={riderPos ?? null} icon={riderMarkerIcon} />

        <SmoothFit points={allPts} />
      </MapContainer>

      {/* ETA badge */}
      {showEta && etaMin != null && (
        <div className="absolute top-3 left-3 px-3 py-2 rounded-full backdrop-blur-md bg-black/70 border border-white/10 text-white shadow-xl flex items-center gap-2 text-xs font-bold">
          <Clock className="w-3.5 h-3.5" style={{ color: BRAND_GLOW }} />
          <span>{formatEta(etaMin)}</span>
          {distKm != null && <span className="text-white/60 font-mono">· {distKm.toFixed(1)} km</span>}
        </div>
      )}

      {/* Destination label */}
      {destinationLabel && (
        <div className="absolute top-3 right-3 px-3 py-1.5 rounded-full backdrop-blur-md bg-black/70 border border-white/10 text-white text-[11px] font-semibold flex items-center gap-1.5 max-w-[55%] truncate">
          <Navigation className="w-3 h-3" style={{ color: BRAND_GLOW }} />
          <span className="truncate">{destinationLabel}</span>
        </div>
      )}

      {/* No-GPS hint */}
      {!riderPos && !destination && !chefPos && !customerPos && (
        <div className="absolute inset-0 grid place-items-center text-xs text-white/60">
          Map unavailable
        </div>
      )}
    </div>
  );
}
