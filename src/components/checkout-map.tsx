import { lazy, Suspense, useEffect, useState, type ComponentProps } from "react";
import { ClientOnly } from "@/components/client-only";
import { canUseGoogleMaps } from "@/lib/maps-host";

const GoogleInner = lazy(() =>
  import("./checkout-map-inner").then((m) => ({ default: m.CheckoutMap }))
);
const OsmInner = lazy(() =>
  import("./checkout-map-osm-inner").then((m) => ({ default: m.CheckoutMap }))
);

const fallback = (
  <div className="h-full w-full bg-muted/40 animate-pulse" aria-hidden />
);

function Picker(props: ComponentProps<typeof GoogleInner>) {
  const [useGoogle, setUseGoogle] = useState(true);
  useEffect(() => setUseGoogle(canUseGoogleMaps()), []);
  const Inner = useGoogle ? GoogleInner : OsmInner;
  return (
    <Suspense fallback={fallback}>
      <Inner {...props} />
    </Suspense>
  );
}

export function CheckoutMap(props: ComponentProps<typeof GoogleInner>) {
  return (
    <ClientOnly fallback={fallback}>
      <Picker {...props} />
    </ClientOnly>
  );
}
