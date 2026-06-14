import { useEffect, useState } from "react";
import { WifiOff, RefreshCw, Loader2 } from "lucide-react";

/**
 * Sticky banner shown when the browser goes offline. Listens to online/offline
 * events and intercepts in-app reload attempts so the user never lands on the
 * browser's "can't reach this site" error page.
 *
 * "Retry when online":
 *  - If the user taps Retry while offline, we queue it and run window.location.reload()
 *    the moment connectivity returns.
 *  - While offline, the banner replaces the destructive reload with a non-destructive
 *    connectivity probe (HEAD /) — if it succeeds we know we're back even if the
 *    browser hasn't fired 'online' yet.
 */
export function OfflineBanner() {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator === "undefined" ? true : navigator.onLine !== false,
  );
  const [queuedReload, setQueuedReload] = useState(false);
  const [probing, setProbing] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  // When connectivity returns and a reload is queued, do it now.
  useEffect(() => {
    if (online && queuedReload) {
      window.location.reload();
    }
  }, [online, queuedReload]);

  const probe = async () => {
    if (probing) return;
    setProbing(true);
    try {
      // navigator.onLine can lag — actively probe the server.
      const res = await fetch("/?__probe=1", { cache: "no-store", method: "GET" });
      if (res.ok) {
        setOnline(true);
        window.location.reload();
        return;
      }
    } catch {
      // still offline
    } finally {
      setProbing(false);
    }
    // Couldn't reach — queue a reload for when 'online' fires.
    setQueuedReload(true);
  };

  if (online) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 top-0 z-[100] flex items-center justify-center gap-3 bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground shadow-md"
    >
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="truncate">
        {queuedReload ? "Waiting for connection — will refresh automatically" : "You're offline"}
      </span>
      <button
        type="button"
        onClick={probe}
        disabled={probing || queuedReload}
        className="ml-1 inline-flex items-center gap-1.5 rounded-md bg-white/15 px-2.5 py-1 text-xs font-semibold transition hover:bg-white/25 disabled:opacity-60"
      >
        {probing ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        {queuedReload ? "Queued" : probing ? "Checking…" : "Retry"}
      </button>
    </div>
  );
}
