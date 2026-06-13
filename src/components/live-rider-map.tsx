import { lazy, Suspense, useEffect, useState } from "react";
import { ClientOnly } from "@/components/client-only";
import { canUseGoogleMaps } from "@/lib/maps-host";

const GoogleInner = lazy(() =>
  import("./live-rider-map-inner").then((m) => ({ default: m.LiveRiderMap }))
);
const OsmInner = lazy(() =>
  import("./live-rider-map-osm-inner").then((m) => ({ default: m.LiveRiderMap }))
);

const fallback = (
  <div className="w-full h-full min-h-[240px] rounded-2xl bg-muted/40 animate-pulse" aria-hidden />
);

function Picker() {
  const [useGoogle, setUseGoogle] = useState(true);
  useEffect(() => setUseGoogle(canUseGoogleMaps()), []);
  const Inner = useGoogle ? GoogleInner : OsmInner;
  return <Inner />;
}

export function LiveRiderMap() {
  return (
    <ClientOnly fallback={fallback}>
      <Suspense fallback={fallback}>
        <Picker />
      </Suspense>
    </ClientOnly>
  );
}
