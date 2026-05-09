import { lazy, Suspense, type ComponentProps } from "react";
import { ClientOnly } from "@/components/client-only";

const Inner = lazy(() =>
  import("./kitchen-location-picker-inner").then((m) => ({ default: m.KitchenLocationPicker }))
);

export function KitchenLocationPicker(props: ComponentProps<typeof Inner>) {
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
      <Suspense fallback={fallback}>
        <Inner {...props} />
      </Suspense>
    </ClientOnly>
  );
}
