/// <reference types="google.maps" />
// Singleton loader for the Google Maps JavaScript API.
// Uses the Lovable-provided referrer-restricted browser key.
// Loads with loading=async + callback so google.maps is fully initialised.

let promise: Promise<typeof google> | null = null;

declare global {
  interface Window {
    __gmapsInitCallback?: () => void;
    google?: typeof google;
  }
}

export function loadGoogleMaps(): Promise<typeof google> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Google Maps can only load in the browser"));
  }
  if (window.google?.maps) return Promise.resolve(window.google);
  if (promise) return promise;

  const key = import.meta.env.VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY as
    | string
    | undefined;
  const channel = import.meta.env.VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_TRACKING_ID as
    | string
    | undefined;

  if (!key) {
    return Promise.reject(new Error("Google Maps browser key is missing"));
  }

  promise = new Promise((resolve, reject) => {
    window.__gmapsInitCallback = () => {
      if (window.google?.maps) resolve(window.google);
      else reject(new Error("google.maps failed to initialise"));
    };
    const script = document.createElement("script");
    const params = new URLSearchParams({
      key,
      v: "weekly",
      loading: "async",
      callback: "__gmapsInitCallback",
      libraries: "marker",
    });
    if (channel) params.set("channel", channel);
    script.src = `https://maps.googleapis.com/maps/api/js?${params.toString()}`;
    script.async = true;
    script.defer = true;
    script.onerror = () => reject(new Error("Failed to load Google Maps script"));
    document.head.appendChild(script);
  });

  return promise;
}

// Premium dark theme styles matching the previous CartoDB dark look.
export const DARK_MAP_STYLES: google.maps.MapTypeStyle[] = [
  { elementType: "geometry", stylers: [{ color: "#1d2429" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#1d2429" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#9ca3af" }] },
  { featureType: "administrative.locality", elementType: "labels.text.fill", stylers: [{ color: "#d1d5db" }] },
  { featureType: "poi", elementType: "labels.text.fill", stylers: [{ color: "#6b7280" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#0f3320" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#2a3138" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#1d2429" }] },
  { featureType: "road.arterial", elementType: "geometry", stylers: [{ color: "#374151" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#4b5563" }] },
  { featureType: "transit", elementType: "geometry", stylers: [{ color: "#2a3138" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#0b1620" }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#4b5563" }] },
];

// SVG icon helpers — returned as data URIs for google.maps.Marker.
const BRAND = "#F09603";
const BRAND_GLOW = "#FFB13D";

function svgUrl(svg: string) {
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export function chefMarkerIcon(): google.maps.Icon {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="54" viewBox="0 0 44 54">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#34d399"/><stop offset="100%" stop-color="#059669"/>
    </linearGradient></defs>
    <path d="M22 2C11.5 2 3 10.4 3 20.8c0 13.6 16.4 29.4 18.1 31a1.4 1.4 0 0 0 1.9 0C24.6 50.2 41 34.4 41 20.8 41 10.4 32.5 2 22 2Z" fill="url(#g)" stroke="#fff" stroke-width="2.5"/>
    <g transform="translate(11 10)" fill="#fff">
      <path d="M3.2 9.5c-.9-.6-1.5-1.6-1.5-2.8C1.7 4.7 3.5 3 5.7 3c.7 0 1.4.2 2 .6C8.4 1.7 10 .5 12 .5s3.6 1.2 4.3 3.1c.6-.4 1.3-.6 2-.6 2.2 0 4 1.7 4 3.7 0 1.2-.6 2.2-1.5 2.8v3.7H3.2V9.5Z"/>
      <rect x="3.2" y="14" width="17.6" height="3.2" rx="0.8"/>
    </g></svg>`;
  return {
    url: svgUrl(svg),
    scaledSize: new google.maps.Size(44, 54),
    anchor: new google.maps.Point(22, 50),
  };
}

export function homeMarkerIcon(): google.maps.Icon {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="54" viewBox="0 0 44 54">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${BRAND_GLOW}"/><stop offset="100%" stop-color="${BRAND}"/>
    </linearGradient></defs>
    <path d="M22 2C11.5 2 3 10.4 3 20.8c0 13.6 16.4 29.4 18.1 31a1.4 1.4 0 0 0 1.9 0C24.6 50.2 41 34.4 41 20.8 41 10.4 32.5 2 22 2Z" fill="url(#g)" stroke="#fff" stroke-width="2.5"/>
    <path d="M13 21.5 22 14l9 7.5V30a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 13 30v-8.5Z" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="M20 31.5v-4.5a2 2 0 0 1 4 0v4.5" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
  </svg>`;
  return {
    url: svgUrl(svg),
    scaledSize: new google.maps.Size(44, 54),
    anchor: new google.maps.Point(22, 50),
  };
}

export function riderMarkerIcon(): google.maps.Icon {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="50" height="50" viewBox="0 0 50 50">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${BRAND_GLOW}"/><stop offset="100%" stop-color="${BRAND}"/>
    </linearGradient></defs>
    <circle cx="25" cy="25" r="22" fill="url(#g)" stroke="#fff" stroke-width="3"/>
    <g transform="translate(12 12)" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/>
      <path d="M6 17h6l-2-7h4"/><path d="M14 6h3l1 4"/><path d="M18 14v-4"/>
    </g></svg>`;
  return {
    url: svgUrl(svg),
    scaledSize: new google.maps.Size(50, 50),
    anchor: new google.maps.Point(25, 25),
  };
}

export function meMarkerIcon(): google.maps.Symbol {
  return {
    path: google.maps.SymbolPath.CIRCLE,
    fillColor: "#3b82f6",
    fillOpacity: 1,
    strokeColor: "#ffffff",
    strokeWeight: 3,
    scale: 9,
  };
}

export function kitchenMarkerIcon(): google.maps.Icon {
  return chefMarkerIcon();
}

export function brandPinIcon(): google.maps.Icon {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="54" viewBox="0 0 44 54">
    <path d="M22 2C11.5 2 3 10.4 3 20.8c0 13.6 16.4 29.4 18.1 31a1.4 1.4 0 0 0 1.9 0C24.6 50.2 41 34.4 41 20.8 41 10.4 32.5 2 22 2Z" fill="${BRAND}" stroke="#fff" stroke-width="2.5"/>
    <circle cx="22" cy="20" r="9" fill="#fff"/>
  </svg>`;
  return {
    url: svgUrl(svg),
    scaledSize: new google.maps.Size(44, 54),
    anchor: new google.maps.Point(22, 50),
  };
}

export const GMAP_BRAND = BRAND;
export const GMAP_BRAND_GLOW = BRAND_GLOW;
