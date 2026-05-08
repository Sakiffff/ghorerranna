import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapPin, LocateFixed, AlertTriangle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { coordsForArea } from "@/lib/zones";

const BRAND = "#F09603";
const BRAND_GLOW = "#FFB13D";
const DHAKA_CENTER: [number, number] = [23.8103, 90.4125];

// Branded draggable kitchen pin
const kitchenIcon = L.divIcon({
  className: "",
  html: `<div style="position:relative;width:48px;height:58px;filter:drop-shadow(0 6px 12px rgba(0,0,0,0.45))">
    <svg width="48" height="58" viewBox="0 0 44 54" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="grKitchenBg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${BRAND_GLOW}"/>
          <stop offset="100%" stop-color="${BRAND}"/>
        </linearGradient>
      </defs>
      <path d="M22 2C11.5 2 3 10.4 3 20.8c0 13.6 16.4 29.4 18.1 31a1.4 1.4 0 0 0 1.9 0C24.6 50.2 41 34.4 41 20.8 41 10.4 32.5 2 22 2Z" fill="url(#grKitchenBg)" stroke="#ffffff" stroke-width="2.5"/>
      <g transform="translate(11 10)">
        <path d="M3.2 9.5c-.9-.6-1.5-1.6-1.5-2.8C1.7 4.7 3.5 3 5.7 3c.7 0 1.4.2 2 .6C8.4 1.7 10 .5 12 .5s3.6 1.2 4.3 3.1c.6-.4 1.3-.6 2-.6 2.2 0 4 1.7 4 3.7 0 1.2-.6 2.2-1.5 2.8v3.7H3.2V9.5Z" fill="#ffffff"/>
        <rect x="3.2" y="14" width="17.6" height="3.2" rx="0.8" fill="#ffffff"/>
      </g>
    </svg>
  </div>`,
  iconSize: [48, 58],
  iconAnchor: [24, 54],
});

function Recenter({ pos }: { pos: [number, number] | null }) {
  const map = useMap();
  const last = useRef<string>("");
  useEffect(() => {
    if (!pos) return;
    const key = pos.join(",");
    if (key === last.current) return;
    last.current = key;
    map.flyTo(pos, Math.max(map.getZoom(), 17), { duration: 0.6 });
  }, [pos, map]);
  return null;
}

function ClickToSet({ onSet }: { onSet: (p: [number, number]) => void }) {
  useMapEvents({
    click: (e) => onSet([e.latlng.lat, e.latlng.lng]),
  });
  return null;
}

export type KitchenLocationPickerProps = {
  value: [number, number] | null;
  onChange: (pos: [number, number] | null) => void;
  area?: string;
  height?: number;
  readOnly?: boolean;
};

export function KitchenLocationPicker({ value, onChange, area, height = 240, readOnly = false }: KitchenLocationPickerProps) {
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);

  // Initial center: pin > area centroid > Dhaka
  const initialCenter = useMemo<[number, number]>(() => {
    if (value) return value;
    const fallback = coordsForArea(area ?? null);
    return fallback ?? DHAKA_CENTER;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const pinFromGPS = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.error("GPS unavailable on this device");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setAccuracy(pos.coords.accuracy);
        onChange([pos.coords.latitude, pos.coords.longitude]);
        if (pos.coords.accuracy > 50) {
          toast.warning(`GPS accuracy ±${Math.round(pos.coords.accuracy)}m — drag the pin to fine-tune`);
        } else {
          toast.success(`Pinned (±${Math.round(pos.coords.accuracy)}m)`);
        }
      },
      (err) => {
        setLocating(false);
        toast.error(err.message || "Couldn't read GPS");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };

  const onMarkerDrag = (e: L.DragEndEvent) => {
    const ll = (e.target as L.Marker).getLatLng();
    onChange([ll.lat, ll.lng]);
    setAccuracy(null); // manual placement = no GPS uncertainty
  };

  return (
    <div className="space-y-2">
      <div
        className="relative overflow-hidden rounded-2xl border border-border shadow-sm"
        style={{ height }}
      >
        <MapContainer
          center={initialCenter}
          zoom={value ? 17 : 13}
          className="h-full w-full"
          scrollWheelZoom={!readOnly}
          dragging={!readOnly}
          doubleClickZoom={!readOnly}
          zoomControl={!readOnly}
          attributionControl={false}
        >
          <TileLayer
            attribution='&copy; OpenStreetMap'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxZoom={20}
          />
          {!readOnly && <ClickToSet onSet={(p) => { onChange(p); setAccuracy(null); }} />}
          {value && (
            <Marker
              position={value}
              icon={kitchenIcon}
              draggable={!readOnly}
              eventHandlers={readOnly ? {} : { dragend: onMarkerDrag }}
            />
          )}
          <Recenter pos={value} />
        </MapContainer>

        {/* Center crosshair when no pin yet */}
        {!value && !readOnly && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <div className="bg-white/95 text-cocoa text-[11px] font-bold px-3 py-1.5 rounded-full shadow-lg flex items-center gap-1.5">
              <MapPin className="w-3 h-3" style={{ color: BRAND }} />
              Tap the map or use GPS to drop a pin
            </div>
          </div>
        )}
      </div>

      {readOnly ? null : (<>

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={pinFromGPS}
          disabled={locating}
          className="rounded-full"
        >
          <LocateFixed className="w-3.5 h-3.5 mr-1.5" />
          {locating ? "Locating…" : value ? "Re-pin from GPS" : "Pin from my GPS"}
        </Button>
        <span className="text-[11px] font-mono text-muted-foreground">
          {value ? `${value[0].toFixed(6)}, ${value[1].toFixed(6)}` : "Not pinned"}
        </span>
      </div>

      {value && accuracy != null && accuracy > 50 && (
        <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-900">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            GPS was rough (±{Math.round(accuracy)}m). <strong>Drag the pin</strong> on the map to your kitchen door for accurate delivery.
          </span>
        </div>
      )}
      {value && (accuracy == null || accuracy <= 50) && (
        <div className="flex items-start gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11px] text-emerald-900">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            Pin set. You can <strong>drag</strong> it or <strong>tap anywhere</strong> on the map to fine-tune.
          </span>
        </div>
      )}
      {!value && (
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          Stand at your kitchen door and tap <strong>Pin from my GPS</strong>, or tap the exact spot on the map. Riders use this pin to find you — accuracy here = faster, cheaper deliveries.
        </p>
      )}
      </>)}
    </div>
  );
}
