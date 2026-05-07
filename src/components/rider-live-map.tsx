import { PremiumMap } from "@/components/premium-map";

/**
 * Rider's own view — premium dark map showing rider position + active destination.
 * Backwards-compatible wrapper kept so existing call-sites work unchanged.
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
  /** kept for API parity — not currently rendered as separate markers */
  chefs?: Array<{ id: string; name: string; area?: string | null; pos: [number, number] }>;
}) {
  // If no active destination but we have nearby chefs, point at the closest one
  const fallbackDest =
    destination ??
    (riderPos && chefs.length > 0
      ? chefs
          .map((c) => ({ c, d: Math.hypot(c.pos[0] - riderPos[0], c.pos[1] - riderPos[1]) }))
          .sort((a, b) => a.d - b.d)[0].c.pos
      : null);

  return (
    <PremiumMap
      riderPos={riderPos}
      chefPos={destinationKind === "chef" ? fallbackDest : null}
      customerPos={destinationKind === "customer" ? fallbackDest : null}
      destination={fallbackDest}
      destinationLabel={destinationLabel ?? (fallbackDest && destinationKind === "chef" ? chefs[0]?.name : undefined)}
      perspective="rider"
      height={260}
    />
  );
}
