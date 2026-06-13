import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapPin, LocateFixed, AlertTriangle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { coordsForArea } from "@/lib/zones";
import { pinDivIcon } from "@/lib/leaflet-icons";

const BRAND = "#F09603";
const DHAKA_CENTER: [number, number] = [23.8103, 90.4125];

export type KitchenLocationPickerProps = {
  value: [number, number] | null;
  onChange: (pos: [number, number] | null) => void;
  area?: string;
  height?: number;
  readOnly?: boolean;
};

export function KitchenLocationPicker({ value, onChange, area, height = 240, readOnly = false }: KitchenLocationPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const [ready, setReady] = useState(false);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);

  const initialCenter = useMemo<[number, number]>(() => {
    if (value) return value;
    const fb = coordsForArea(area ?? null);
    return fb ?? DHAKA_CENTER;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!containerRef.current) return;
    const map = L.map(containerRef.current, {
      zoomControl: !readOnly,
      dragging: !readOnly,
      scrollWheelZoom: !readOnly,
      doubleClickZoom: !readOnly,
      touchZoom: !readOnly,
    }).setView([initialCenter[0], initialCenter[1]], value ? 17 : 13);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap",
      maxZoom: 19,
    }).addTo(map);
    if (!readOnly) {
      map.on("click", (e: L.LeafletMouseEvent) => {
        onChangeRef.current([e.latlng.lat, e.latlng.lng]);
        setAccuracy(null);
      });
    }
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
    if (!value) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }
    const ll: L.LatLngExpression = [value[0], value[1]];
    if (!markerRef.current) {
      markerRef.current = L.marker(ll, { icon: pinDivIcon(), draggable: !readOnly }).addTo(mapRef.current);
      if (!readOnly) {
        markerRef.current.on("dragend", () => {
          const p = markerRef.current?.getLatLng();
          if (!p) return;
          onChangeRef.current([p.lat, p.lng]);
          setAccuracy(null);
        });
      }
    } else {
      markerRef.current.setLatLng(ll);
    }
    mapRef.current.panTo(ll);
    if (mapRef.current.getZoom() < 16) mapRef.current.setZoom(17);
  }, [ready, value?.[0], value?.[1], readOnly]); // eslint-disable-line react-hooks/exhaustive-deps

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

  return (
    <div className="space-y-2">
      <div
        className="relative overflow-hidden rounded-2xl border border-border shadow-sm"
        style={{ height }}
        data-testid="kitchen-osm-map"
      >
        <div ref={containerRef} className="h-full w-full" />
        {!value && !readOnly && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center z-[400]">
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
            <span>GPS was rough (±{Math.round(accuracy)}m). <strong>Drag the pin</strong> on the map to your kitchen door for accurate delivery.</span>
          </div>
        )}
        {value && (accuracy == null || accuracy <= 50) && (
          <div className="flex items-start gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11px] text-emerald-900">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>Pin set. You can <strong>drag</strong> it or <strong>tap anywhere</strong> on the map to fine-tune.</span>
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
