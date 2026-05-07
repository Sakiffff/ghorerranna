import { PremiumMap } from "@/components/premium-map";

/**
 * Rider's own view — premium dark map showing rider position + active destination.
 * When idle (no destination), nearby chef pins are shown but no route/ETA.
 * The yellow route only appears when there is an ACTIVE delivery with a real destination.
 */
export function RiderLiveMap({
  riderPos,
  destination,
  destinationLabel,
  destinationKind = "chef",
  chefs = [],
}: {
  riderPos: [number, number] | null;
  destination?: [number, number] | null;
  destinationLabel?: string;
  destinationKind?: "chef" | "customer";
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
      nearbyChefs={hasActive ? undefined : chefs.map((c) => ({ id: c.id, pos: c.pos }))}
    />
  );
}
