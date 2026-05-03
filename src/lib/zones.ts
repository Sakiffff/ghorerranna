// Service zones (Phase 1: locked list, admin-editable later)
export const ZONES = [
  "Dhanmondi",
  "Gulshan",
  "Banani",
  "Uttara",
  "Bashundhara R/A",
  "Mirpur",
  "Mohammadpur",
  "Farmgate",
  "Tejgaon",
  "Old Dhaka",
  "Badda",
  "Rampura",
  "Khilgaon",
] as const;

export type Zone = (typeof ZONES)[number];

// Approximate centroid coords for Dhaka delivery zones (used for map fallback)
export const ZONE_COORDS: Record<string, [number, number]> = {
  Dhanmondi: [23.7461, 90.3742],
  Gulshan: [23.7925, 90.4078],
  Banani: [23.7937, 90.4066],
  Uttara: [23.8759, 90.3795],
  "Bashundhara R/A": [23.8103, 90.4370],
  Mirpur: [23.8223, 90.3654],
  Mohammadpur: [23.7656, 90.3589],
  Farmgate: [23.7569, 90.3903],
  Tejgaon: [23.7639, 90.3936],
  "Old Dhaka": [23.7104, 90.4074],
  Badda: [23.7806, 90.4254],
  Rampura: [23.7644, 90.4254],
  Khilgaon: [23.7464, 90.4259],
};

export function coordsForArea(area: string | null | undefined): [number, number] | null {
  if (!area) return null;
  for (const z of ZONES) {
    if (areaMatchesZone(area, z)) return ZONE_COORDS[z] ?? null;
  }
  return null;
}

// Loose match: chef.area or order.address_area might be "Dhanmondi 27" → match "Dhanmondi"
export function areaMatchesZone(area: string | null | undefined, zone: string | null | undefined): boolean {
  if (!area || !zone) return false;
  const a = area.toLowerCase();
  const z = zone.toLowerCase();
  if (a === z) return true;
  // Match by first significant word
  const zKey = z.replace(/r\/a|residential area/g, "").trim().split(/\s+/)[0];
  return zKey.length > 2 && a.includes(zKey);
}
