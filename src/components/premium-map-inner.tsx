import { useEffect, useMemo, useRef, useState } from "react";
import { Clock, Navigation } from "lucide-react";
import { getRoute, haversineKm, formatEta, type Route as RouteData } from "@/lib/routing";
import {
  loadGoogleMaps,
  DARK_MAP_STYLES,
  chefMarkerIcon,
  homeMarkerIcon,
  riderMarkerIcon,
  meMarkerIcon,
  GMAP_BRAND,
  GMAP_BRAND_GLOW,
} from "@/lib/google-maps-loader";

// ============================================================================
// PremiumMap — Google Maps version, branded for Ghorer Ranna (#F09603)
// Dark themed, animated rider marker, route polyline + ETA badge.
// ============================================================================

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
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<Record<string, google.maps.Marker>>({});
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const riderDisplayRef = useRef<[number, number] | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFitKeyRef = useRef<string>("");
  const [ready, setReady] = useState(false);
  const [route, setRoute] = useState<RouteData | null>(null);

  // Boot Google Map
  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps().then((g) => {
      if (cancelled || !containerRef.current) return;
      const center = riderPos ?? destination ?? customerPos ?? chefPos ?? [23.8103, 90.4125];
      mapRef.current = new g.maps.Map(containerRef.current, {
        center: { lat: center[0], lng: center[1] },
        zoom: 14,
        disableDefaultUI: true,
        gestureHandling: "greedy",
        styles: DARK_MAP_STYLES,
        clickableIcons: false,
      });
      setReady(true);
    }).catch(() => {
      /* swallow — map area shows fallback */
    });
    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      Object.values(markersRef.current).forEach((m) => m.setMap(null));
      polylinesRef.current.forEach((p) => p.setMap(null));
      markersRef.current = {};
      polylinesRef.current = [];
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Markers: chef, customer, nearby chefs
  useEffect(() => {
    if (!ready || !mapRef.current) return;
    const map = mapRef.current;
    const want = new Set<string>();

    const upsert = (key: string, pos: [number, number], icon: google.maps.Icon) => {
      want.add(key);
      const existing = markersRef.current[key];
      if (existing) {
        existing.setPosition({ lat: pos[0], lng: pos[1] });
        existing.setIcon(icon);
        return;
      }
      markersRef.current[key] = new google.maps.Marker({
        map,
        position: { lat: pos[0], lng: pos[1] },
        icon,
        optimized: false,
      });
    };

    if (chefPos) upsert("chef", chefPos, chefMarkerIcon());
    if (customerPos) upsert("customer", customerPos, homeMarkerIcon());
    if (!destination && nearbyChefs) {
      for (const c of nearbyChefs) upsert(`chef:${c.id}`, c.pos, chefMarkerIcon());
    }

    for (const key of Object.keys(markersRef.current)) {
      if (key === "rider") continue;
      if (!want.has(key)) {
        markersRef.current[key].setMap(null);
        delete markersRef.current[key];
      }
    }
  }, [ready, chefPos, customerPos, destination, nearbyChefs]);

  // Rider marker with smooth interpolation
  useEffect(() => {
    if (!ready || !mapRef.current) return;
    if (!riderPos) {
      if (markersRef.current.rider) {
        markersRef.current.rider.setMap(null);
        delete markersRef.current.rider;
      }
      riderDisplayRef.current = null;
      return;
    }
    const icon = perspective === "rider" ? meMarkerIcon() : riderMarkerIcon();
    if (!markersRef.current.rider) {
      markersRef.current.rider = new google.maps.Marker({
        map: mapRef.current,
        position: { lat: riderPos[0], lng: riderPos[1] },
        icon,
        optimized: false,
        zIndex: 999,
      });
      riderDisplayRef.current = riderPos;
      return;
    }
    markersRef.current.rider.setIcon(icon);
    const marker = markersRef.current.rider;
    const start = riderDisplayRef.current ?? riderPos;
    const end = riderPos;
    const t0 = performance.now();
    const dur = 1400;
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - t, 3);
      const lat = start[0] + (end[0] - start[0]) * e;
      const lng = start[1] + (end[1] - start[1]) * e;
      marker.setPosition({ lat, lng });
      riderDisplayRef.current = [lat, lng];
      if (t < 1) rafRef.current = requestAnimationFrame(tick);
    };
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(tick);
  }, [ready, riderPos?.[0], riderPos?.[1], perspective]); // eslint-disable-line react-hooks/exhaustive-deps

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

  // Draw route polylines
  useEffect(() => {
    if (!ready || !mapRef.current) return;
    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];
    const map = mapRef.current;

    if (route && route.coords.length > 1) {
      const path = route.coords.map(([lat, lng]) => ({ lat, lng }));
      polylinesRef.current.push(
        new google.maps.Polyline({
          map,
          path,
          strokeColor: GMAP_BRAND,
          strokeOpacity: 0.25,
          strokeWeight: 10,
        })
      );
      polylinesRef.current.push(
        new google.maps.Polyline({
          map,
          path,
          strokeColor: GMAP_BRAND_GLOW,
          strokeOpacity: 0.95,
          strokeWeight: 4,
        })
      );
    } else if (riderPos && destination) {
      polylinesRef.current.push(
        new google.maps.Polyline({
          map,
          path: [
            { lat: riderPos[0], lng: riderPos[1] },
            { lat: destination[0], lng: destination[1] },
          ],
          strokeColor: GMAP_BRAND,
          strokeOpacity: 0,
          strokeWeight: 4,
          icons: [
            {
              icon: { path: "M 0,-1 0,1", strokeOpacity: 1, scale: 3 },
              offset: "0",
              repeat: "14px",
            },
          ],
        })
      );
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
      mapRef.current.panTo({ lat: allPts[0][0], lng: allPts[0][1] });
      if ((mapRef.current.getZoom() ?? 0) < 14) mapRef.current.setZoom(15);
      return;
    }
    const bounds = new google.maps.LatLngBounds();
    for (const p of allPts) bounds.extend({ lat: p[0], lng: p[1] });
    mapRef.current.fitBounds(bounds, 60);
  }, [ready, allPts]);

  const fallbackKm = riderPos && destination ? haversineKm(riderPos, destination) : null;
  const etaMin = route?.durationMin ?? (fallbackKm != null ? (fallbackKm / 22) * 60 : null);
  const distKm = route?.distanceKm ?? fallbackKm;

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-white/10 bg-[#0f1419] shadow-[0_10px_40px_-10px_rgba(0,0,0,0.5)] ${className ?? ""}`}
      style={{ height }}
      data-testid="premium-google-map"
    >
      <div ref={containerRef} className="h-full w-full" />

      {showEta && etaMin != null && (
        <div className="absolute top-3 left-3 px-3 py-2 rounded-full backdrop-blur-md bg-black/70 border border-white/10 text-white shadow-xl flex items-center gap-2 text-xs font-bold pointer-events-none">
          <Clock className="w-3.5 h-3.5" style={{ color: GMAP_BRAND_GLOW }} />
          <span>{formatEta(etaMin)}</span>
          {distKm != null && <span className="text-white/60 font-mono">· {distKm.toFixed(1)} km</span>}
        </div>
      )}

      {destinationLabel && (
        <div className="absolute top-3 right-3 px-3 py-1.5 rounded-full backdrop-blur-md bg-black/70 border border-white/10 text-white text-[11px] font-semibold flex items-center gap-1.5 max-w-[55%] truncate pointer-events-none">
          <Navigation className="w-3 h-3" style={{ color: GMAP_BRAND_GLOW }} />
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
