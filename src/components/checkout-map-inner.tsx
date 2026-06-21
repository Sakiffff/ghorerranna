/// <reference types="google.maps" />
import { useEffect, useRef, useState } from "react";
import { loadGoogleMaps, brandPinIcon } from "@/lib/google-maps-loader";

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
  const mapRef = useRef<google.maps.Map | null>(null);
  const markerRef = useRef<google.maps.Marker | null>(null);
  const onPickRef = useRef(onPickMap);
  onPickRef.current = onPickMap;
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps().then((g) => {
      if (cancelled || !containerRef.current) return;
      mapRef.current = new g.maps.Map(containerRef.current, {
        center: { lat: (pin ?? center)[0], lng: (pin ?? center)[1] },
        zoom: pin ? 15 : 12,
        disableDefaultUI: false,
        gestureHandling: "greedy",
        clickableIcons: false,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
      });
      mapRef.current.addListener("click", (e: google.maps.MapMouseEvent) => {
        if (!e.latLng) return;
        onPickRef.current(e.latLng.lat(), e.latLng.lng());
      });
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
    if (!pin) {
      markerRef.current?.setMap(null);
      markerRef.current = null;
      return;
    }
    const ll = { lat: pin[0], lng: pin[1] };
    if (!markerRef.current) {
      markerRef.current = new google.maps.Marker({
        map: mapRef.current,
        position: ll,
        draggable: true,
        icon: brandPinIcon(),
      });
      markerRef.current.addListener("dragend", () => {
        const p = markerRef.current?.getPosition();
        if (p) onPickRef.current(p.lat(), p.lng());
      });
    } else {
      markerRef.current.setPosition(ll);
    }
    mapRef.current.setCenter(ll);
    if ((mapRef.current.getZoom() ?? 0) < 16) mapRef.current.setZoom(17);
  }, [ready, pin?.[0], pin?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={containerRef} className="h-full w-full" data-testid="checkout-google-map" />;
}
