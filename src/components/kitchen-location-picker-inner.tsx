/// <reference types="google.maps" />
import { useEffect, useMemo, useRef, useState } from "react";
import { MapPin, LocateFixed, AlertTriangle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { coordsForArea } from "@/lib/zones";
import { loadGoogleMaps, kitchenMarkerIcon } from "@/lib/google-maps-loader";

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
  const mapRef = useRef<google.maps.Map | null>(null);
  const markerRef = useRef<google.maps.Marker | null>(null);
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
    let cancelled = false;
    loadGoogleMaps().then((g) => {
      if (cancelled || !containerRef.current) return;
      mapRef.current = new g.maps.Map(containerRef.current, {
        center: { lat: initialCenter[0], lng: initialCenter[1] },
        zoom: value ? 17 : 13,
        disableDefaultUI: false,
        gestureHandling: readOnly ? "none" : "greedy",
        zoomControl: !readOnly,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        clickableIcons: false,
        draggable: !readOnly,
        scrollwheel: !readOnly,
        disableDoubleClickZoom: readOnly,
      });
      if (!readOnly) {
        mapRef.current.addListener("click", (e: google.maps.MapMouseEvent) => {
          if (!e.latLng) return;
          onChangeRef.current([e.latLng.lat(), e.latLng.lng()]);
          setAccuracy(null);
        });
      }
      setReady(true);
    }).catch(() => {});
    return () => {
      cancelled = true;
      markerRef.current?.setMap(null);
      markerRef.current = null;
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready || !mapRef.current) return;
    if (!value) {
      markerRef.current?.setMap(null);
      markerRef.current = null;
      return;
    }
    const ll = { lat: value[0], lng: value[1] };
    if (!markerRef.current) {
      markerRef.current = new google.maps.Marker({
        map: mapRef.current,
        position: ll,
        icon: kitchenMarkerIcon(),
        draggable: !readOnly,
      });
      if (!readOnly) {
        markerRef.current.addListener("dragend", () => {
          const p = markerRef.current?.getPosition();
          if (!p) return;
          onChangeRef.current([p.lat(), p.lng()]);
          setAccuracy(null);
        });
      }
    } else {
      markerRef.current.setPosition(ll);
    }
    mapRef.current.panTo(ll);
    if ((mapRef.current.getZoom() ?? 0) < 16) mapRef.current.setZoom(17);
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
        data-testid="kitchen-google-map"
      >
        <div ref={containerRef} className="h-full w-full" />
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
