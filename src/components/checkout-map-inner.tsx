import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import logoUrl from "@/assets/logo.png";

const pinIcon = L.divIcon({
  className: "",
  html: `<div style="position:relative;width:44px;height:54px;filter:drop-shadow(0 8px 14px rgba(0,0,0,0.35))">
    <svg width="44" height="54" viewBox="0 0 44 54" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M22 2C11.5 2 3 10.4 3 20.8c0 13.6 16.4 29.4 18.1 31a1.4 1.4 0 0 0 1.9 0C24.6 50.2 41 34.4 41 20.8 41 10.4 32.5 2 22 2Z" fill="#F09603" stroke="#ffffff" stroke-width="2.5"/>
      <circle cx="22" cy="20" r="11" fill="#ffffff"/>
    </svg>
    <img src="${logoUrl}" alt="" style="position:absolute;top:9px;left:11px;width:22px;height:22px;border-radius:50%;object-fit:contain;pointer-events:none"/>
  </div>`,
  iconSize: [44, 54],
  iconAnchor: [22, 50],
});

function PickerEvents({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function Recenter({ pos }: { pos: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (pos) map.setView(pos, Math.max(map.getZoom(), 15));
  }, [pos, map]);
  return null;
}

export function CheckoutMap({
  center,
  pin,
  onPickMap,
}: {
  center: [number, number];
  pin: [number, number] | null;
  onPickMap: (lat: number, lng: number) => void;
}) {
  return (
    <MapContainer center={center} zoom={pin ? 15 : 12} className="h-full w-full" scrollWheelZoom>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <PickerEvents onPick={onPickMap} />
      <Recenter pos={pin} />
      {pin && (
        <Marker
          position={pin}
          icon={pinIcon}
          draggable
          eventHandlers={{
            dragend: async (e) => {
              const m = e.target as L.Marker;
              const ll = m.getLatLng();
              onPickMap(ll.lat, ll.lng);
            },
          }}
        />
      )}
    </MapContainer>
  );
}
