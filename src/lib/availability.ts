import type { ChefRow } from "./types";

// Treat stored TIME values as Asia/Dhaka local wall-clock.
// We compare against "now" in Dhaka by computing the local minutes-of-day there.

function nowMinutesInDhaka(): number {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = fmt.formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return h * 60 + m;
}

function timeStrToMinutes(t: string | null | undefined): number | null {
  if (!t) return null;
  const [h, m] = t.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

export function formatTime12(t: string | null | undefined): string {
  const mins = timeStrToMinutes(t);
  if (mins == null) return "";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
}

export type AvailabilityStatus =
  | { state: "unset" }
  | { state: "open"; cutoffPassed: false; closesAt: string | null; cutoffAt: string | null }
  | { state: "cutoff_passed"; opensAt: string | null; cutoffAt: string }
  | { state: "closed"; opensAt: string | null };

export function getAvailability(chef: Pick<ChefRow, "open_time" | "close_time" | "order_cutoff_time">): AvailabilityStatus {
  const open = timeStrToMinutes(chef.open_time);
  const close = timeStrToMinutes(chef.close_time);
  const cutoff = timeStrToMinutes(chef.order_cutoff_time);
  if (open == null || close == null) return { state: "unset" };

  const now = nowMinutesInDhaka();
  // Handle overnight kitchens (close < open) by extending close past midnight
  const inWindow = close >= open ? now >= open && now < close : now >= open || now < close;

  if (!inWindow) {
    return { state: "closed", opensAt: chef.open_time };
  }
  if (cutoff != null && now >= cutoff) {
    return { state: "cutoff_passed", opensAt: chef.open_time, cutoffAt: chef.order_cutoff_time! };
  }
  return { state: "open", cutoffPassed: false, closesAt: chef.close_time, cutoffAt: chef.order_cutoff_time };
}

export function availabilityLabel(s: AvailabilityStatus): string {
  if (s.state === "unset") return "";
  if (s.state === "open") {
    return s.cutoffAt
      ? `Open · order by ${formatTime12(s.cutoffAt)}`
      : `Open until ${formatTime12(s.closesAt)}`;
  }
  if (s.state === "cutoff_passed")
    return s.opensAt
      ? `Order cutoff passed · reopens tomorrow ${formatTime12(s.opensAt)}`
      : `Order cutoff passed (${formatTime12(s.cutoffAt)})`;
  // Closed: figure out if "today" or "tomorrow"
  if (s.opensAt) {
    const opensMins = s.opensAt.split(":").map(Number);
    const open = opensMins[0] * 60 + opensMins[1];
    const now = nowMinutesInDhaka();
    const label = now < open ? "today" : "tomorrow";
    return `Closed · opens ${label} ${formatTime12(s.opensAt)}`;
  }
  return "Closed today";
}
