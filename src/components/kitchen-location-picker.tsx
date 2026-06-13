import { lazy, Suspense, useEffect, useState, type ComponentProps } from "react";
import { ClientOnly } from "@/components/client-only";
import { canUseGoogleMaps } from "@/lib/maps-host";

const GoogleInner = lazy(() =>
  import("./kitchen-location-picker-inner").then((m) => ({ default: m.KitchenLocationPicker }))
);
const OsmInner = lazy(() =>
  import("./kitchen-location-picker-osm-inner").then((m) => ({ default: m.KitchenLocationPicker }))
);

function Picker(props: ComponentProps<typeof GoogleInner>) {
  const [useGoogle, setUseGoogle] = useState(true);
  useEffect(() => setUseGoogle(canUseGoogleMaps()), []);
  const Inner = useGoogle ? GoogleInner : OsmInner;
  const height = (props as { height?: number }).height ?? 240;
  const fallback = (
    <div
      style={{ height }}
      className="w-full rounded-2xl bg-muted/40 animate-pulse"
      aria-hidden
    />
  );
  return (
    <Suspense fallback={fallback}>
      <Inner {...props} />
    </Suspense>
  );
}

export function KitchenLocationPicker(props: ComponentProps<typeof GoogleInner>) {
  const height = (props as { height?: number }).height ?? 240;
  const fallback = (
    <div
      style={{ height }}
      className="w-full rounded-2xl bg-muted/40 animate-pulse"
      aria-hidden
    />
  );
  return (
    <ClientOnly fallback={fallback}>
      <Picker {...props} />
    </ClientOnly>
  );
}
