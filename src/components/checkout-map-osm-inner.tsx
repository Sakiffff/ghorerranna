import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { pinDivIcon } from "@/lib/leaflet-icons";

export function CheckoutMap({
  center,
  pin,
  onPickMap,
}: {
  center: [number, number];
  pin: [number, number] | null;
  onPickMap: (lat: number, lng: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onPickRef = useRef(onPickMap);
  onPickRef.current = onPickMap;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!containerRef.current) return;
    const start = pin ?? center;
    const map = L.map(containerRef.current, { zoomControl: true }).setView(
      [start[0], start[1]],
      pin ? 15 : 12,
    );
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap",
      maxZoom: 19,
    }).addTo(map);
    map.on("click", (e: L.LeafletMouseEvent) => {
      onPickRef.current(e.latlng.lat, e.latlng.lng);
    });
    mapRef.current = map;
    setReady(true);
    return () => {
      markerRef.current?.remove();
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready || !mapRef.current) return;
    if (!pin) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }
    const ll: L.LatLngExpression = [pin[0], pin[1]];
    if (!markerRef.current) {
      markerRef.current = L.marker(ll, { icon: pinDivIcon(), draggable: true }).addTo(mapRef.current);
      markerRef.current.on("dragend", () => {
        const p = markerRef.current?.getLatLng();
        if (p) onPickRef.current(p.lat, p.lng);
      });
    } else {
      markerRef.current.setLatLng(ll);
    }
    mapRef.current.panTo(ll);
    if (mapRef.current.getZoom() < 15) mapRef.current.setZoom(15);
  }, [ready, pin?.[0], pin?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={containerRef} className="h-full w-full" data-testid="checkout-osm-map" />;
}
