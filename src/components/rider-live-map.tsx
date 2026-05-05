import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapPin, Navigation } from "lucide-react";

const chefIcon = L.divIcon({
  className: "",
  html: `<div style="width:30px;height:30px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:oklch(0.55 0.14 145);border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);display:grid;place-items:center"><span style="transform:rotate(45deg);font-size:14px">🧑‍🍳</span></div>`,
  iconSize: [30, 30],
  iconAnchor: [15, 30],
});

const meIcon = L.divIcon({
  className: "",
  html: `<div style="position:relative;width:22px;height:22px">
    <div style="position:absolute;inset:-10px;border-radius:50%;background:rgba(56,130,246,0.18);animation:pulse 1.6s ease-out infinite"></div>
    <div style="width:22px;height:22px;border-radius:50%;background:#3b82f6;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.4)"></div>
  </div>
  <style>@keyframes pulse{0%{transform:scale(0.6);opacity:0.9}100%{transform:scale(1.6);opacity:0}}</style>`,
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

const destIcon = L.divIcon({
  className: "",
  html: `<div style="width:34px;height:34px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:oklch(0.62 0.16 50);border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.4);display:grid;place-items:center"><span style="transform:rotate(45deg);font-size:16px">🏠</span></div>`,
  iconSize: [34, 34],
  iconAnchor: [17, 34],
});

function Recenter({ pos, dest }: { pos: [number, number] | null; dest?: [number, number] | null }) {
  const map = useMap();
  const did = useRef(false);
  useEffect(() => {
    if (!pos) return;
    if (dest) {
      map.fitBounds([pos, dest], { padding: [40, 40], maxZoom: 16 });
    } else if (!did.current) {
      map.setView(pos, 15);
      did.current = true;
    }
  }, [pos, dest, map]);
  return null;
}

function haversineKm(a: [number, number], b: [number, number]) {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

export function RiderLiveMap({
  riderPos,
  destination,
  destinationLabel,
  chefs = [],
}: {
  riderPos: [number, number] | null;
  destination?: [number, number] | null;
  destinationLabel?: string;
  chefs?: Array<{ id: string; name: string; area?: string | null; pos: [number, number] }>;
}) {
  const [livePos, setLivePos] = useState<[number, number] | null>(riderPos);

  useEffect(() => {
    if (riderPos) setLivePos(riderPos);
  }, [riderPos]);

  // Fallback to browser GPS if no riderPos given yet
  useEffect(() => {
    if (riderPos) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) return;
    const w = navigator.geolocation.watchPosition(
      (p) => setLivePos([p.coords.latitude, p.coords.longitude]),
      undefined,
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
    return () => navigator.geolocation.clearWatch(w);
  }, [riderPos]);

  const distance = useMemo(
    () => (livePos && destination ? haversineKm(livePos, destination) : null),
    [livePos, destination]
  );

  const center: [number, number] = livePos ?? destination ?? [23.8103, 90.4125]; // Dhaka fallback

  return (
    <div className="rounded-2xl overflow-hidden border border-border shadow-sm bg-card">
      <div className="px-3 py-2 bg-gradient-to-r from-primary to-mango text-cocoa text-xs flex items-center justify-between">
        <span className="font-bold flex items-center gap-1.5">
          <Navigation className="w-3.5 h-3.5" />
          {destination ? `Route to ${destinationLabel ?? "customer"}` : "Your current location"}
        </span>
        {distance !== null && <span className="font-mono font-bold">{distance.toFixed(2)} km</span>}
      </div>
      <div className="h-[240px] w-full relative">
        <MapContainer center={center} zoom={livePos ? 15 : 12} className="h-full w-full" scrollWheelZoom={false}>
          <TileLayer
            attribution="&copy; OpenStreetMap"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {livePos && (
            <Marker position={livePos} icon={meIcon}>
              <Popup>You are here</Popup>
            </Marker>
          )}
          {destination && (
            <Marker position={destination} icon={destIcon}>
              <Popup>{destinationLabel ?? "Customer"}</Popup>
            </Marker>
          )}
          {livePos && destination && (
            <Polyline
              positions={[livePos, destination]}
              pathOptions={{ color: "#b45309", weight: 4, dashArray: "8 8" }}
            />
          )}
          {chefs.map((c) => (
            <Marker key={c.id} position={c.pos} icon={chefIcon}>
              <Popup>
                <div className="text-xs">
                  <div className="font-bold">🧑‍🍳 {c.name}</div>
                  {c.area && <div className="text-muted-foreground">{c.area}</div>}
                  {livePos && (
                    <div className="font-mono mt-1">{haversineKm(livePos, c.pos).toFixed(2)} km away</div>
                  )}
                </div>
              </Popup>
            </Marker>
          ))}
          <Recenter pos={livePos} dest={destination ?? null} />
        </MapContainer>
        {!livePos && (
          <div className="absolute inset-0 grid place-items-center bg-background/60 backdrop-blur-sm text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" /> Waiting for GPS…
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
