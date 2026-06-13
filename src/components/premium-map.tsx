import { lazy, Suspense, useEffect, useState, type ComponentProps } from "react";
import { ClientOnly } from "@/components/client-only";
import { canUseGoogleMaps } from "@/lib/maps-host";

const GoogleInner = lazy(() =>
  import("./premium-map-inner").then((m) => ({ default: m.PremiumMap }))
);
const OsmInner = lazy(() =>
  import("./premium-map-osm-inner").then((m) => ({ default: m.PremiumMap }))
);

function Picker(props: ComponentProps<typeof GoogleInner>) {
  const [useGoogle, setUseGoogle] = useState(true);
  useEffect(() => setUseGoogle(canUseGoogleMaps()), []);
  const Inner = useGoogle ? GoogleInner : OsmInner;
  return <Inner {...props} />;
}

export function PremiumMap(props: ComponentProps<typeof GoogleInner>) {
  const height = (props as { height?: number | string }).height ?? 280;
  const fallback = (
    <div
      style={{ height: typeof height === "number" ? `${height}px` : height }}
      className="w-full rounded-2xl bg-muted/40 animate-pulse"
      aria-hidden
    />
  );
  return (
    <ClientOnly fallback={fallback}>
      <Suspense fallback={fallback}>
        <Picker {...props} />
      </Suspense>
    </ClientOnly>
  );
}
