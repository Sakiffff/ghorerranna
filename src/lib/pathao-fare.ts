// Pathao Instant Delivery fare estimator.
// Pathao has no public API — this is a transparent estimate based on their
// published Instant Delivery rates. Shown to customers as "powered by Pathao".

export type PathaoFareInput = {
  km: number;
  /** Pass a Date for testability. */
  now?: Date;
};

export type PathaoFareBreakdown = {
  fee: number;
  base: number;
  distanceFee: number;
  surge: number;
  surgeLabel: string;
  km: number;
  minApplied: boolean;
};

// Tunable defaults — admin-editable later if needed.
export const PATHAO_BASE = 60;
export const PATHAO_PER_KM = 15;
export const PATHAO_MIN = 70;
export const PATHAO_PEAK_SURCHARGE = 15; // 12–14h, 19–21h
export const PATHAO_LATE_SURCHARGE = 20; // 21–24h

function dhakaHour(now: Date): number {
  // Asia/Dhaka is UTC+6 regardless of server tz.
  const dhaka = new Date(now.getTime() + (6 * 60 + now.getTimezoneOffset()) * 60_000);
  return dhaka.getHours();
}

export function estimatePathaoFare({ km, now = new Date() }: PathaoFareInput): PathaoFareBreakdown {
  const distanceFee = Math.round(PATHAO_PER_KM * Math.max(0, km));
  const h = dhakaHour(now);
  let surge = 0;
  let surgeLabel = "";
  if ((h >= 12 && h < 14) || (h >= 19 && h < 21)) {
    surge = PATHAO_PEAK_SURCHARGE;
    surgeLabel = "Peak hour";
  } else if (h >= 21 && h < 24) {
    surge = PATHAO_LATE_SURCHARGE;
    surgeLabel = "Late night";
  }
  const raw = PATHAO_BASE + distanceFee + surge;
  const fee = Math.max(PATHAO_MIN, raw);
  return {
    fee,
    base: PATHAO_BASE,
    distanceFee,
    surge,
    surgeLabel,
    km,
    minApplied: fee !== raw,
  };
}
