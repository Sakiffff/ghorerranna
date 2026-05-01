import logo from "@/assets/logo.png";

export function BrandedLoader({ label = "Warming the karai…" }: { label?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4">
      <FryingLoader />
      <p className="mt-8 font-display text-lg text-cocoa/80">{label}</p>
    </div>
  );
}

/**
 * FryingLoader
 * - Yellow fish drops from above
 * - Yellow pan slides in from the right, settles under the fish
 * - Fish lands → sizzle bubbles burst + steam rises
 * - Loops forever
 */
export function FryingLoader({ size = 160 }: { size?: number }) {
  return (
    <div className="fry-loader" style={{ width: size, height: size }}>
      {/* Steam */}
      <span className="fry-steam fry-steam--1" />
      <span className="fry-steam fry-steam--2" />
      <span className="fry-steam fry-steam--3" />

      {/* Fish */}
      <svg
        className="fry-fish"
        viewBox="0 0 64 64"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="fishGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="oklch(0.88 0.18 90)" />
            <stop offset="100%" stopColor="oklch(0.74 0.19 70)" />
          </linearGradient>
        </defs>
        {/* Fish body */}
        <path
          d="M8 32 C 14 14, 44 14, 56 32 C 44 50, 14 50, 8 32 Z"
          fill="url(#fishGrad)"
          stroke="oklch(0.45 0.14 60)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Tail */}
        <path
          d="M56 32 L62 24 L62 40 Z"
          fill="oklch(0.78 0.19 75)"
          stroke="oklch(0.45 0.14 60)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Eye */}
        <circle cx="20" cy="28" r="2.5" fill="oklch(0.25 0.04 50)" />
        {/* Belly line */}
        <path
          d="M14 34 C 24 40, 40 40, 50 34"
          fill="none"
          stroke="oklch(0.55 0.13 65)"
          strokeWidth="1.5"
          strokeLinecap="round"
          opacity="0.7"
        />
      </svg>

      {/* Sizzle bubbles */}
      <span className="fry-bubble fry-bubble--a" />
      <span className="fry-bubble fry-bubble--b" />
      <span className="fry-bubble fry-bubble--c" />
      <span className="fry-bubble fry-bubble--d" />

      {/* Pan */}
      <svg
        className="fry-pan"
        viewBox="0 0 200 80"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="panGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="oklch(0.82 0.17 80)" />
            <stop offset="100%" stopColor="oklch(0.62 0.16 65)" />
          </linearGradient>
          <linearGradient id="panInside" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="oklch(0.35 0.06 55)" />
            <stop offset="100%" stopColor="oklch(0.22 0.04 50)" />
          </linearGradient>
        </defs>
        {/* Handle */}
        <rect
          x="120" y="30" width="78" height="14" rx="7"
          fill="url(#panGrad)"
          stroke="oklch(0.35 0.08 55)"
          strokeWidth="2"
        />
        <rect
          x="186" y="33" width="10" height="8" rx="3"
          fill="oklch(0.35 0.06 55)"
        />
        {/* Pan bowl */}
        <ellipse cx="65" cy="36" rx="62" ry="14" fill="url(#panGrad)" stroke="oklch(0.35 0.08 55)" strokeWidth="2.5" />
        <ellipse cx="65" cy="34" rx="56" ry="10" fill="url(#panInside)" />
        {/* Highlight */}
        <ellipse cx="50" cy="30" rx="22" ry="3" fill="oklch(0.95 0.05 85)" opacity="0.25" />
      </svg>

      {/* Heat lines under pan */}
      <span className="fry-heat fry-heat--1" />
      <span className="fry-heat fry-heat--2" />
      <span className="fry-heat fry-heat--3" />
    </div>
  );
}

export function BrandMark({ size = 64 }: { size?: number }) {
  return (
    <img
      src={logo}
      alt="Ghorer Ranna"
      style={{ height: size, width: size }}
      className="rounded-2xl object-contain shadow-md"
    />
  );
}
