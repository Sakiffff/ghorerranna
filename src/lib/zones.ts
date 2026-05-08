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

// Approximate centroid coords for Dhaka neighborhoods (used for map + routing fallback)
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
  Khilkhet: [23.8290, 90.4203],
  Mohakhali: [23.7779, 90.4053],
  Niketon: [23.7820, 90.4112],
  Baridhara: [23.8050, 90.4180],
  Motijheel: [23.7330, 90.4172],
  Paltan: [23.7350, 90.4126],
  Shantinagar: [23.7397, 90.4151],
  Malibagh: [23.7510, 90.4180],
  Kakrail: [23.7388, 90.4106],
  Shahbag: [23.7389, 90.3950],
  Wari: [23.7188, 90.4185],
  Lalbagh: [23.7194, 90.3884],
  Azimpur: [23.7274, 90.3852],
  Hatirjheel: [23.7626, 90.4068],
  Kalabagan: [23.7515, 90.3815],
  Shyamoli: [23.7724, 90.3640],
  Kafrul: [23.7900, 90.3884],
  Cantonment: [23.8200, 90.3950],
  Demra: [23.7180, 90.4660],
  Jatrabari: [23.7100, 90.4350],
  Savar: [23.8583, 90.2667],
  "Mirpur DOHS": [23.8290, 90.3680],
  Pallabi: [23.8244, 90.3650],
  "Dhaka Cantonment": [23.8200, 90.3950],
  Kallyanpur: [23.7770, 90.3590],
};

// Same-name aliases (lowercase keys)
const ALIASES: Record<string, string> = {
  "old town": "Old Dhaka",
  puran: "Old Dhaka",
  "puran dhaka": "Old Dhaka",
  bashundhara: "Bashundhara R/A",
  niketan: "Niketon",
};

export function coordsForArea(area: string | null | undefined): [number, number] | null {
  if (!area) return null;
  const lower = area.toLowerCase().trim();
  // Direct match against the full coords map (handles areas not in ZONES)
  for (const [name, coords] of Object.entries(ZONE_COORDS)) {
    const key = name.toLowerCase().replace(/r\/a|residential area/g, "").trim();
    if (lower === key || lower.includes(key) || key.includes(lower.split(/\s+/)[0])) {
      // Avoid spurious 2-letter matches
      if (key.length >= 4 || lower === key) return coords;
    }
  }
  for (const [alias, name] of Object.entries(ALIASES)) {
    if (lower.includes(alias)) return ZONE_COORDS[name] ?? null;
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
