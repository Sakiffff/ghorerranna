import { useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

export function BackButton({
  to = "/",
  label = "Back",
  className = "",
}: {
  to?: string;
  label?: string;
  className?: string;
}) {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => navigate({ to })}
      aria-label={label}
      className={`group inline-flex items-center gap-2 rounded-full border border-border bg-background/80 backdrop-blur px-3.5 py-2 text-sm font-semibold text-cocoa shadow-sm hover:border-cocoa hover:bg-cocoa hover:text-cream transition-all ${className}`}
    >
      <span className="grid place-items-center w-6 h-6 rounded-full bg-cream text-cocoa group-hover:bg-cream/20 group-hover:text-cream transition-colors">
        <ArrowLeft className="w-3.5 h-3.5" strokeWidth={2.5} />
      </span>
      <span>{label}</span>
    </button>
  );
}
