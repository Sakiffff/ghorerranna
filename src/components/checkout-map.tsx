import { lazy, Suspense, type ComponentProps } from "react";
import { ClientOnly } from "@/components/client-only";

const Inner = lazy(() =>
  import("./checkout-map-inner").then((m) => ({ default: m.CheckoutMap }))
);

const fallback = (
  <div className="h-full w-full bg-muted/40 animate-pulse" aria-hidden />
);

export function CheckoutMap(props: ComponentProps<typeof Inner>) {
  return (
    <ClientOnly fallback={fallback}>
      <Suspense fallback={fallback}>
        <Inner {...props} />
      </Suspense>
    </ClientOnly>
  );
}
