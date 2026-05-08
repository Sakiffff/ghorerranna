// Pure math for the delivery pricing engine. Safe for client + server.

export type FeeBand = { max_min: number; fee: number; label: string };

export type PricingConfig = {
  base_bands: FeeBand[];
  max_service_min: number;
  nearby_radius_km: number;
  surge_cap: number;
  surge_busy: number;
  surge_very_busy: number;
  weather_light: number;
  weather_medium: number;
  weather_heavy: number;
  effort_bonus_mid: number;
  effort_bonus_long: number;
  speed_bonus_max: number;
  batch_bonus_per_extra: number;
};

export const DEFAULT_PRICING: PricingConfig = {
  base_bands: [
    { max_min: 10, fee: 20, label: "Very nearby" },
    { max_min: 20, fee: 30, label: "Nearby" },
    { max_min: 35, fee: 38, label: "Standard" },
    { max_min: 50, fee: 48, label: "Long zone" },
  ],
  max_service_min: 50,
  nearby_radius_km: 6,
  surge_cap: 1.3,
  surge_busy: 1.1,
  surge_very_busy: 1.2,
  weather_light: 10,
  weather_medium: 15,
  weather_heavy: 20,
  effort_bonus_mid: 10,
  effort_bonus_long: 20,
  speed_bonus_max: 5,
  batch_bonus_per_extra: 15,
};

export type WeatherLevel = "none" | "light" | "medium" | "heavy";

export type Quote = {
  base: number;
  surgeMultiplier: number;
  surgeFee: number; // delta vs 1.0
  surgeLabel: string;
  weatherFee: number;
  weatherLevel: WeatherLevel;
  weatherLabel: string;
  total: number;
  expectedMin: number;
  expectedKm: number;
  bandLabel: string;
  outOfRange: boolean;
  etaText: string;
};

export function pickBand(expectedMin: number, cfg: PricingConfig): FeeBand | null {
  for (const b of cfg.base_bands) if (expectedMin <= b.max_min) return b;
  return null;
}

// Time-of-day surge for Bangladesh: lunch 12-14, dinner 19-22.
export function detectSurge(cfg: PricingConfig, now = new Date()): { mult: number; label: string } {
  // Convert to Asia/Dhaka (UTC+6). Server may be UTC.
  const dhaka = new Date(now.getTime() + (6 * 60 - now.getTimezoneOffset()) * 60_000);
  const h = dhaka.getUTCHours();
  if (h >= 19 && h < 22) return { mult: cfg.surge_very_busy, label: "Dinner rush" };
  if (h >= 12 && h < 14) return { mult: cfg.surge_busy, label: "Lunch rush" };
  return { mult: 1.0, label: "Normal" };
}

export function weatherFeeFor(level: WeatherLevel, cfg: PricingConfig): number {
  if (level === "light") return cfg.weather_light;
  if (level === "medium") return cfg.weather_medium;
  if (level === "heavy") return cfg.weather_heavy;
  return 0;
}

export function weatherLabel(level: WeatherLevel): string {
  if (level === "light") return "Light rain";
  if (level === "medium") return "Rain";
  if (level === "heavy") return "Heavy rain";
  return "";
}

export function computeQuote(args: {
  expectedMin: number;
  expectedKm: number;
  weather: WeatherLevel;
  cfg: PricingConfig;
  now?: Date;
}): Quote {
  const { expectedMin, expectedKm, weather, cfg, now } = args;
  const band = pickBand(expectedMin, cfg);
  const surge = detectSurge(cfg, now);
  const surgeMult = Math.min(surge.mult, cfg.surge_cap);

  if (!band || expectedMin > cfg.max_service_min) {
    return {
      base: 0,
      surgeMultiplier: 1,
      surgeFee: 0,
      surgeLabel: surge.label,
      weatherFee: 0,
      weatherLevel: weather,
      weatherLabel: weatherLabel(weather),
      total: 0,
      expectedMin,
      expectedKm,
      bandLabel: "Outside service area",
      outOfRange: true,
      etaText: `${Math.round(expectedMin)} min`,
    };
  }

  const baseRaw = band.fee;
  const surged = Math.round(baseRaw * surgeMult);
  const surgeFee = Math.max(0, surged - baseRaw);
  const wFee = weatherFeeFor(weather, cfg);
  const total = baseRaw + surgeFee + wFee;

  return {
    base: baseRaw,
    surgeMultiplier: surgeMult,
    surgeFee,
    surgeLabel: surge.label,
    weatherFee: wFee,
    weatherLevel: weather,
    weatherLabel: weatherLabel(weather),
    total,
    expectedMin,
    expectedKm,
    bandLabel: band.label,
    outOfRange: false,
    etaText: `${Math.round(expectedMin)} min`,
  };
}

// Rider payout from EXPECTED route (abuse-resistant). Uses captured surge & weather.
export function computeRiderPayout(args: {
  expectedMin: number;
  customerDeliveryFee: number; // already includes surge + weather for customer
  weatherFee: number;
  cfg: PricingConfig;
  actualMin?: number | null;
  extraStops?: number;
}): { total: number; effortBonus: number; speedBonus: number; batchBonus: number } {
  const { expectedMin, customerDeliveryFee, cfg, actualMin, extraStops = 0 } = args;
  let effort = 0;
  if (expectedMin > 35) effort = cfg.effort_bonus_long;
  else if (expectedMin > 20) effort = cfg.effort_bonus_mid;

  // Speed bonus only when faster than expected (never reward slowness).
  let speed = 0;
  if (actualMin != null && actualMin > 0 && actualMin <= expectedMin * 0.8) {
    speed = cfg.speed_bonus_max;
  }

  const batch = extraStops > 0 ? cfg.batch_bonus_per_extra * extraStops : 0;

  return {
    total: customerDeliveryFee + effort + speed + batch,
    effortBonus: effort,
    speedBonus: speed,
    batchBonus: batch,
  };
}
