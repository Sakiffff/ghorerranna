import { Trophy } from "lucide-react";
import type { ChefRow } from "@/lib/types";

export function FoundingChefBadge({ chef, size = "sm" }: { chef: Pick<ChefRow, "founding_rank">; size?: "sm" | "md" }) {
  const rank = chef.founding_rank;
  if (!rank) return null;
  const padding = size === "md" ? "px-2.5 py-1 text-[11px]" : "px-1.5 py-0.5 text-[9px]";
  const iconSize = size === "md" ? "w-3.5 h-3.5" : "w-2.5 h-2.5";
  return (
    <span
      title={`Founding chef #${rank} on Ghorer Ranna`}
      className={`inline-flex items-center gap-1 rounded-full font-black shrink-0 bg-gradient-to-r from-turmeric to-mango text-cocoa shadow-md ${padding}`}
    >
      <Trophy className={iconSize} strokeWidth={2.5} />
      #{rank}
    </span>
  );
}
