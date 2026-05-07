import { useEffect, useState } from "react";
import { PremiumMap } from "@/components/premium-map";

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

  return (
    <PremiumMap
      riderPos={pos}
      chefPos={destinationKind === "chef" ? destination : null}
      customerPos={destinationKind === "customer" ? destination : null}
      destination={destination}
      destinationLabel={destinationLabel}
      perspective="rider"
      height={260}
    />
  );
}
