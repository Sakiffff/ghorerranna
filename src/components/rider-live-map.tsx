import { PremiumMap } from "@/components/premium-map";

/**
 * Rider's own view — premium dark map showing rider position + active destination.
 * The yellow route only appears when there is an ACTIVE delivery with a real destination.
 * No fallback to nearby chefs (prevents misleading routes when idle).
 */
export function RiderLiveMap({
  riderPos,
  destination,
  destinationLabel,
  destinationKind = "chef",
  chefs: _chefs = [],
}: {
  riderPos: [number, number] | null;
  destination?: [number, number] | null;
  destinationLabel?: string;
  destinationKind?: "chef" | "customer";
  /** kept for API parity — not rendered (avoids implying an active route) */
  chefs?: Array<{ id: string; name: string; area?: string | null; pos: [number, number] }>;
}) {
  const hasActive = !!destination;
  return (
    <PremiumMap
      riderPos={riderPos}
      chefPos={hasActive && destinationKind === "chef" ? destination! : null}
      customerPos={hasActive && destinationKind === "customer" ? destination! : null}
      destination={hasActive ? destination! : null}
      destinationLabel={hasActive ? destinationLabel : undefined}
      perspective="rider"
      height={260}
      showEta={hasActive}
    />
  );
}
