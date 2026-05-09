import { useEffect, useState, type ReactNode } from "react";

/**
 * Renders children only after mount on the client.
 * Use to wrap components that import browser-only modules (e.g. leaflet)
 * so they never execute during SSR — preventing
 * "window is not defined" crashes that force a full client re-render.
 */
export function ClientOnly({
  children,
  fallback = null,
}: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return <>{fallback}</>;
  return <>{children}</>;
}
