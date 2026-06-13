// Returns true when the current host is allowed to use the Lovable-managed
// Google Maps key (referrer-restricted to *.lovable.app / *.lovableproject.com).
// On other hosts (custom domains, etc.) callers should fall back to the
// OpenStreetMap / Leaflet implementation.
export function canUseGoogleMaps(): boolean {
  if (typeof window === "undefined") return true;
  const h = window.location.hostname;
  return (
    h === "localhost" ||
    h === "127.0.0.1" ||
    h.endsWith(".lovable.app") ||
    h.endsWith(".lovableproject.com") ||
    h.endsWith(".lovable.dev")
  );
}
