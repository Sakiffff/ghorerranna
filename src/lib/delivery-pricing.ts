// Hyperlocal rider-type pricing engine. Pure math, safe for client + server.

export type RiderType = "walker" | "cyclist" | "scooter";

export type RiderRule = {
  maxKm: number;
  base: number; // ৳
  perKm: number; // ৳
  speedKmh: number;
  peakBonus: number;
  lateBonus: number;
  label: string;
  emoji: string;
  tagline: string;
};

export const RIDER_RULES: Record<RiderType, RiderRule> = {
  walker: {
    maxKm: 2,
    base: 5,
    perKm: 8,
    speedKmh: 4,
    peakBonus: 3,
    lateBonus: 5,
    label: "Walker",
    emoji: "🚶",
    tagline: "Budget · slow & nearby",
  },
  cyclist: {
    maxKm: 7,
    base: 15,
    perKm: 6,
    speedKmh: 12,
    peakBonus: 5,
    lateBonus: 10,
    label: "Cyclist",
    emoji: "🚲",
    tagline: "Balanced · mid-range",
  },
  scooter: {
    maxKm: 25,
    base: 30,
    perKm: 5,
    speedKmh: 25,
    peakBonus: 10,
    lateBonus: 20,
    label: "Pandago Courier",
    emoji: "🛵",
    tagline: "foodpanda Pandago · fast & reliable",
  },
};


export const RIDESHARE_PER_KM = 18; // ৳/km Pathao/Uber baseline
export const SCOOTER_FLOOR_PCT = 0.6;
export const PREP_MIN = 5;
export const BIG_ORDER_THRESHOLD = 1000; // ৳
export const BIG_ORDER_BONUS = 10; // ৳

export type SurgeTier = "normal" | "peak" | "late";

export function detectSurge(now = new Date()): { tier: SurgeTier; label: string } {
  // Asia/Dhaka (UTC+6) regardless of server tz.
  const dhaka = new Date(now.getTime() + (6 * 60 + now.getTimezoneOffset()) * 60_000);
  const h = dhaka.getHours();
  if ((h >= 12 && h < 14) || (h >= 19 && h < 21)) return { tier: "peak", label: "Peak hour" };
  if (h >= 21 && h < 24) return { tier: "late", label: "Late night" };
  return { tier: "normal", label: "" };
}

export type RiderOption = {
  type: RiderType;
  label: string;
  emoji: string;
  tagline: string;
  fee: number;
  etaMin: number;
  baseFee: number;
  distanceFee: number;
  surgeBonus: number;
  bigOrderBonus: number;
  floorApplied: boolean;
  surgeLabel: string;
  eligible: boolean;
  ineligibleReason?: string;
};

export type Quote = {
  expectedKm: number;
  options: RiderOption[];
  outOfRange: boolean;
};

// Only Pandago is offered now — kept as one-item array so callers stay happy.
export const RIDER_ORDER: RiderType[] = ["scooter"];


// Dhaka traffic congestion multiplier on road-vehicle ETAs (OSRM ignores live traffic).
function trafficFactor(now: Date, type: RiderType): number {
  if (type === "walker") return 1; // walkers unaffected by traffic
  const dhaka = new Date(now.getTime() + (6 * 60 + now.getTimezoneOffset()) * 60_000);
  const h = dhaka.getHours();
  if ((h >= 8 && h < 11) || (h >= 17 && h < 21)) return type === "scooter" ? 1.7 : 1.5;
  if (h >= 11 && h < 17) return type === "scooter" ? 1.35 : 1.25;
  if (h >= 21 && h < 24) return 1.1;
  return 1.0;
}

export function computeOptions(
  km: number,
  orderValue: number,
  now: Date = new Date(),
  /** Real driving duration in minutes from OSRM, if available. */
  driveMin?: number | null,
): RiderOption[] {
  const surge = detectSurge(now);
  const big = orderValue >= BIG_ORDER_THRESHOLD ? BIG_ORDER_BONUS : 0;
  const out: RiderOption[] = [];
  for (const type of RIDER_ORDER) {
    const r = RIDER_RULES[type];
    const eligible = km <= r.maxKm;
    const distanceFee = Math.round(r.perKm * km);
    let surgeBonus = 0;
    if (surge.tier === "peak") surgeBonus = r.peakBonus;
    else if (surge.tier === "late") surgeBonus = r.lateBonus;
    let fee = r.base + distanceFee + surgeBonus + big;
    let floorApplied = false;
    if (type === "scooter") {
      const floor = Math.ceil(km * RIDESHARE_PER_KM * SCOOTER_FLOOR_PCT);
      if (fee < floor) {
        fee = floor;
        floorApplied = true;
      }
    }
    let travelMin: number;
    if (driveMin != null && driveMin > 0) {
      const vehicleScale = type === "scooter" ? 1 : 25 / r.speedKmh;
      travelMin = driveMin * vehicleScale * trafficFactor(now, type);
    } else {
      travelMin = (km / r.speedKmh) * 60 * trafficFactor(now, type);
    }
    const etaMin = Math.max(1, Math.round(travelMin + PREP_MIN));
    let ineligibleReason: string | undefined;
    if (!eligible) {
      const over = (km - r.maxKm).toFixed(1);
      if (type === "walker")
        ineligibleReason = `Too far on foot — ${km.toFixed(1)} km exceeds the ${r.maxKm} km walking limit (+${over} km).`;
      else if (type === "cyclist")
        ineligibleReason = `Beyond cycling range — ${km.toFixed(1)} km exceeds the ${r.maxKm} km bicycle limit (+${over} km).`;
      else
        ineligibleReason = `Outside service range — ${km.toFixed(1)} km exceeds the ${r.maxKm} km maximum.`;
    }
    out.push({
      type,
      label: r.label,
      emoji: r.emoji,
      tagline: r.tagline,
      fee,
      etaMin,
      baseFee: r.base,
      distanceFee,
      surgeBonus,
      bigOrderBonus: big,
      floorApplied,
      surgeLabel: surge.label,
      eligible,
      ineligibleReason,
    });
  }
  return out;
}

export function computeQuote(km: number, orderValue: number, now?: Date, driveMin?: number | null): Quote {
  const options = computeOptions(km, orderValue, now, driveMin);
  return { expectedKm: km, options, outOfRange: !options.some((o) => o.eligible) };
}
