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
