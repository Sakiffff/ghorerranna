import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { coordsForArea } from "@/lib/zones";

type Hit = { display_name: string; lat: string; lon: string; address?: Record<string, string> };

function shortArea(h: Hit): string {
  const a = h.address ?? {};
  return (
    a.suburb ||
    a.neighbourhood ||
    a.quarter ||
    a.city_district ||
    a.town ||
    a.village ||
    a.city ||
    h.display_name.split(",")[0] ||
    ""
  ).trim();
}

/** Look up coordinates for a free-typed area name (local zones first, then OSM). */
export async function geocodeArea(area: string): Promise<[number, number] | null> {
  const local = coordsForArea(area);
  if (local) return local;
  const q = area.trim();
  if (q.length < 3) return null;
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=bd&q=${encodeURIComponent(q)}`,
      { headers: { Accept: "application/json" } },
    );
    const data = (await res.json()) as Hit[];
    const first = Array.isArray(data) ? data[0] : undefined;
    if (!first) return null;
    return [Number(first.lat), Number(first.lon)];
  } catch {
    return null;
  }
}

/**
 * Compact area input for table rows: suggests real places while typing and
 * resolves latitude/longitude silently in the background.
 */
export function AreaAutocompleteCell({
  value,
  onChange,
}: {
  value: string;
  onChange: (patch: { area: string; lat?: number | null; lng?: number | null }) => void;
}) {
  const [hits, setHits] = useState<Hit[]>([]);
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skip = useRef(false);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (skip.current) {
      skip.current = false;
      return;
    }
    const q = value.trim();
    if (q.length < 3) {
      setHits([]);
      return;
    }
    timer.current = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=6&countrycodes=bd&q=${encodeURIComponent(q)}`,
          { headers: { Accept: "application/json" } },
        );
        const data = (await res.json()) as Hit[];
        setHits(Array.isArray(data) ? data : []);
        setOpen(true);
      } catch {
        setHits([]);
      }
      // Keep coordinates in sync even if no suggestion is picked.
      const c = await geocodeArea(q);
      if (c) onChange({ area: q, lat: c[0], lng: c[1] });
    }, 400);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <div className="relative">
      <Input
        className="h-9"
        value={value}
        placeholder="Area, e.g. Savar"
        data-testid="bulk-area"
        onChange={(e) => onChange({ area: e.target.value, lat: null, lng: null })}
        onFocus={() => hits.length > 0 && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      {open && hits.length > 0 && (
        <ul className="absolute z-50 mt-1 w-64 max-h-56 overflow-auto rounded-xl border bg-popover shadow-lg text-xs">
          {hits.map((h, i) => (
            <li key={`${h.lat}-${h.lon}-${i}`}>
              <button
                type="button"
                className="w-full text-left px-2.5 py-1.5 hover:bg-muted leading-snug"
                onClick={() => {
                  skip.current = true;
                  onChange({ area: shortArea(h) || h.display_name, lat: Number(h.lat), lng: Number(h.lon) });
                  setOpen(false);
                }}
              >
                {h.display_name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
