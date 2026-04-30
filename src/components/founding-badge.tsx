import type { ChefRow } from "@/lib/types";

export function FoundingChefBadge({ chef, size = "sm" }: { chef: Pick<ChefRow, "founding_rank">; size?: "sm" | "md" }) {
  const rank = chef.founding_rank;
  if (!rank) return null;
  const isTop = rank === 1;
  const padding = size === "md" ? "px-2.5 py-1 text-[11px]" : "px-1.5 py-0.5 text-[9px]";
  return (
    <span
      title={`Founding chef #${rank} on Ghorer Ranna`}
      className={`inline-flex items-center gap-1 rounded-full font-black shrink-0 ${padding} ${
        isTop
          ? "bg-gradient-to-r from-turmeric to-mango text-cocoa shadow-md"
          : "bg-cocoa text-cream"
      }`}
    >
      {isTop ? "🏆" : "⭐"} #{rank}
    </span>
  );
}
