import L from "leaflet";
import "leaflet/dist/leaflet.css";

const BRAND = "#F09603";
const BRAND_GLOW = "#FFB13D";

export function pinDivIcon(color: string = BRAND) {
  return L.divIcon({
    className: "lov-pin-icon",
    iconSize: [32, 40],
    iconAnchor: [16, 38],
    popupAnchor: [0, -36],
    html: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="40" viewBox="0 0 44 54">
      <path d="M22 2C11.5 2 3 10.4 3 20.8c0 13.6 16.4 29.4 18.1 31a1.4 1.4 0 0 0 1.9 0C24.6 50.2 41 34.4 41 20.8 41 10.4 32.5 2 22 2Z"
        fill="${color}" stroke="#fff" stroke-width="2.5"/>
      <circle cx="22" cy="20" r="8" fill="#fff"/>
    </svg>`,
  });
}

export function chefDivIcon() {
  return L.divIcon({
    className: "lov-pin-icon",
    iconSize: [32, 40],
    iconAnchor: [16, 38],
    html: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="40" viewBox="0 0 44 54">
      <path d="M22 2C11.5 2 3 10.4 3 20.8c0 13.6 16.4 29.4 18.1 31a1.4 1.4 0 0 0 1.9 0C24.6 50.2 41 34.4 41 20.8 41 10.4 32.5 2 22 2Z"
        fill="#10b981" stroke="#fff" stroke-width="2.5"/>
      <circle cx="22" cy="20" r="8" fill="#fff"/>
    </svg>`,
  });
}

export function homeDivIcon() {
  return pinDivIcon(BRAND_GLOW);
}

export function riderDivIcon() {
  return L.divIcon({
    className: "lov-rider-icon",
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    html: `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 50 50">
      <circle cx="25" cy="25" r="22" fill="${BRAND}" stroke="#fff" stroke-width="3"/>
      <text x="25" y="31" text-anchor="middle" font-size="20" fill="#fff" font-family="Arial">🛵</text>
    </svg>`,
  });
}

export function meDivIcon() {
  return L.divIcon({
    className: "lov-me-icon",
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    html: `<div style="width:14px;height:14px;border-radius:50%;background:#3b82f6;border:3px solid #fff;box-shadow:0 0 0 2px rgba(59,130,246,0.4)"></div>`,
  });
}

export const OSM_TILES = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
export const OSM_ATTRIBUTION = "© OpenStreetMap";
export const OSM_BRAND = BRAND;
export const OSM_BRAND_GLOW = BRAND_GLOW;
