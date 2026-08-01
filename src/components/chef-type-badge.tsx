import { Compass, ShieldCheck } from "lucide-react";
import type { ChefType } from "@/lib/discover";

/** Tiny pill distinguishing Partner kitchens from admin-listed Discover kitchens. */
export function ChefTypeBadge({ type, className = "" }: { type: ChefType; className?: string }) {
  if (type === "discover") {
    return (
      <span
        data-testid="discover-badge"
        className={`inline-flex items-center gap-1 rounded-full bg-mango/20 text-cocoa border border-mango/50 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider ${className}`}
      >
        <Compass className="w-3 h-3" strokeWidth={2.5} />
        Discover
      </span>
    );
  }
  return (
    <span
      data-testid="partner-badge"
      className={`inline-flex items-center gap-1 rounded-full bg-leaf/15 text-leaf border border-leaf/30 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider ${className}`}
    >
      <ShieldCheck className="w-3 h-3" strokeWidth={2.5} />
      Partner
    </span>
  );
}

export function DistancePill({ label, className = "" }: { label: string; className?: string }) {
  return (
    <span className={`text-[11px] font-semibold text-muted-foreground ${className}`}>{label}</span>
  );
}
