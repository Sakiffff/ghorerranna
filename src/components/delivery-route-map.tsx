import { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const riderIcon = L.divIcon({
  className: "",
  html: `<div style="width:34px;height:34px;border-radius:50%;background:oklch(0.62 0.16 50);border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.35);display:grid;place-items:center;font-size:18px">🛵</div>`,
  iconSize: [34, 34],
  iconAnchor: [17, 17],
});

const destIcons = {
  chef: L.divIcon({
    className: "",
    html: `<div style="width:36px;height:36px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:oklch(0.55 0.14 145);border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.35);display:grid;place-items:center"><span style="transform:rotate(45deg);font-size:18px">🧑‍🍳</span></div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 36],
  }),
  customer: L.divIcon({
    className: "",
    html: `<div style="width:36px;height:36px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:oklch(0.42 0.05 60);border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.35);display:grid;place-items:center"><span style="transform:rotate(45deg);font-size:18px">🏠</span></div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 36],
  }),
};

function FitBounds({ a, b }: { a: [number, number]; b: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.fitBounds([a, b], { padding: [50, 50], maxZoom: 16 });
  }, [a, b, map]);
  return null;
}

function haversineKm(a: [number, number], b: [number, number]) {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

type Props = {
  destination: [number, number];
  destinationLabel: string;
  destinationKind: "chef" | "customer";
  riderPos?: [number, number] | null;
};

export function DeliveryRouteMap({ destination, destinationLabel, destinationKind, riderPos: externalPos }: Props) {
  const [pos, setPos] = useState<[number, number] | null>(externalPos ?? null);

  useEffect(() => {
    if (externalPos) {
      setPos(externalPos);
      return;
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) return;
    const watch = navigator.geolocation.watchPosition(
      (p) => setPos([p.coords.latitude, p.coords.longitude]),
      undefined,
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, [externalPos]);

  const distance = useMemo(() => (pos ? haversineKm(pos, destination) : null), [pos, destination]);
  const center = pos ?? destination;

  return (
    <div className="rounded-xl overflow-hidden border border-border">
      <div className="px-3 py-2 bg-cocoa text-cream text-xs flex items-center justify-between">
        <span className="font-bold truncate">
          {destinationKind === "chef" ? "🧑‍🍳 Pickup" : "🏠 Drop-off"} → {destinationLabel}
        </span>
        {distance !== null && (
          <span className="font-mono">{distance.toFixed(2)} km</span>
        )}
      </div>
      <div className="h-[280px] w-full">
        <MapContainer center={center} zoom={14} className="h-full w-full" scrollWheelZoom>
          <TileLayer
            attribution='&copy; OpenStreetMap'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Marker position={destination} icon={destIcons[destinationKind]}>
            <Popup>{destinationLabel}</Popup>
          </Marker>
          {pos && (
            <>
              <Marker position={pos} icon={riderIcon}>
                <Popup>You are here</Popup>
              </Marker>
              <Polyline
                positions={[pos, destination]}
                pathOptions={{ color: destinationKind === "chef" ? "#16a34a" : "#b45309", weight: 4, dashArray: "8 8" }}
              />
              <FitBounds a={pos} b={destination} />
            </>
          )}
        </MapContainer>
      </div>
      {!pos && (
        <div className="px-3 py-2 text-[11px] text-muted-foreground bg-cream/50">
          Waiting for your GPS… enable location to see the live trail.
        </div>
      )}
    </div>
  );
}
