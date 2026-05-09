import { lazy, Suspense, type ComponentProps } from "react";
import { ClientOnly } from "@/components/client-only";

const Inner = lazy(() =>
  import("./premium-map-inner").then((m) => ({ default: m.PremiumMap }))
);

export function PremiumMap(props: ComponentProps<typeof Inner>) {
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
        <Inner {...props} />
      </Suspense>
    </ClientOnly>
  );
}
