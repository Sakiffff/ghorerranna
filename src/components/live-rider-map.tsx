import { lazy, Suspense } from "react";
import { ClientOnly } from "@/components/client-only";

const Inner = lazy(() =>
  import("./live-rider-map-inner").then((m) => ({ default: m.LiveRiderMap }))
);

const fallback = (
  <div className="w-full h-full min-h-[240px] rounded-2xl bg-muted/40 animate-pulse" aria-hidden />
);

export function LiveRiderMap() {
  return (
    <ClientOnly fallback={fallback}>
      <Suspense fallback={fallback}>
        <Inner />
      </Suspense>
    </ClientOnly>
  );
}
