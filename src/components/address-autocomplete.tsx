import { useEffect, useRef, useState } from "react";
import { Loader2, MapPin, Search } from "lucide-react";

export type PlacePick = { area: string; address: string; lat: number; lng: number };

type NominatimHit = {
  display_name: string;
  lat: string;
  lon: string;
  address?: Record<string, string>;
};

function areaOf(hit: NominatimHit): string {
  const a = hit.address ?? {};
  return (
    a.suburb ||
    a.neighbourhood ||
    a.quarter ||
    a.city_district ||
    a.town ||
    a.village ||
    a.city ||
    hit.display_name.split(",")[0] ||
    ""
  ).trim();
}

/**
 * Address autocomplete (OpenStreetMap / Nominatim — no API key needed).
 * Picking a suggestion fills area + full address + lat/lng together, so
 * coordinates never have to be typed by hand.
 */
export function AddressAutocomplete({
  value,
  onPick,
  placeholder = "Search an area, e.g. Banasree",
}: {
  value?: string;
  onPick: (p: PlacePick) => void;
  placeholder?: string;
}) {
  const [q, setQ] = useState(value ?? "");
  const [hits, setHits] = useState<NominatimHit[]>([]);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setQ(value ?? "");
  }, [value]);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (q.trim().length < 3) {
      setHits([]);
      return;
    }
    timer.current = setTimeout(async () => {
      setBusy(true);
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=6&countrycodes=bd&q=${encodeURIComponent(q)}`,
          { headers: { Accept: "application/json" } },
        );
        const data = (await res.json()) as NominatimHit[];
        setHits(Array.isArray(data) ? data : []);
        setOpen(true);
      } catch {
        setHits([]);
      } finally {
        setBusy(false);
      }
    }, 350);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [q]);

  return (
    <div className="relative">
      <div className="flex items-center gap-2 rounded-xl border border-input bg-background px-3 h-10">
        {busy ? <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" /> : <Search className="w-4 h-4 text-muted-foreground" />}
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => hits.length > 0 && setOpen(true)}
          placeholder={placeholder}
          aria-label="Search address"
          data-testid="address-autocomplete"
          className="flex-1 bg-transparent text-sm outline-none"
        />
      </div>
      {open && hits.length > 0 && (
        <ul className="absolute z-50 mt-1 w-full max-h-64 overflow-auto rounded-xl border bg-popover shadow-lg text-sm">
          {hits.map((h, i) => (
            <li key={`${h.lat}-${h.lon}-${i}`}>
              <button
                type="button"
                className="w-full text-left px-3 py-2 hover:bg-muted flex items-start gap-2"
                onClick={() => {
                  onPick({
                    area: areaOf(h),
                    address: h.display_name,
                    lat: Number(h.lat),
                    lng: Number(h.lon),
                  });
                  setQ(h.display_name);
                  setOpen(false);
                }}
              >
                <MapPin className="w-3.5 h-3.5 mt-0.5 text-primary shrink-0" />
                <span className="leading-snug">{h.display_name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
