import logo from "@/assets/logo.png";

export function BrandedLoader({ label = "Warming the karai…" }: { label?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4">
      <div className="relative">
        <div className="absolute inset-0 -z-10 rounded-full bg-gradient-to-br from-mango/40 to-turmeric/30 blur-2xl" />
        <img
          src={logo}
          alt="Ghorer Ranna"
          className="h-24 w-24 rounded-2xl object-contain shadow-lg animate-float"
        />
      </div>
      <div className="mt-8 flex items-center gap-2">
        <span className="h-2 w-2 animate-bounce rounded-full bg-turmeric [animation-delay:-0.3s]" />
        <span className="h-2 w-2 animate-bounce rounded-full bg-mango [animation-delay:-0.15s]" />
        <span className="h-2 w-2 animate-bounce rounded-full bg-leaf" />
      </div>
      <p className="mt-4 font-display text-lg text-cocoa/80">{label}</p>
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
