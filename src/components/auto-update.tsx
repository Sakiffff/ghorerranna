import { useEffect } from "react";

/**
 * Auto-update: detects when a new build has been deployed and reloads the
 * page so users always run the latest version without manually refreshing.
 *
 * How it works:
 *  - On mount, fetch "/" with cache: "no-store" and hash the asset URLs the
 *    server is currently serving in <head>/<body> (script + stylesheet srcs).
 *  - Poll every POLL_MS and on tab focus / visibility change.
 *  - When the hash changes, the server is on a new build. Reload with
 *    location.reload() — Supabase session lives in localStorage, so the user
 *    stays logged in across the reload.
 *
 * Safety:
 *  - Skipped in dev / Lovable preview (HMR handles it).
 *  - Skipped if the user is typing in an input/textarea or has an open
 *    dialog (avoid yanking the page from under them).
 */

const POLL_MS = 60_000;

function isPreviewOrDev() {
  if (typeof window === "undefined") return true;
  if (!import.meta.env.PROD) return true;
  const h = window.location.hostname;
  return (
    h.startsWith("id-preview--") ||
    h.startsWith("preview--") ||
    h.endsWith(".lovableproject.com") ||
    h.endsWith(".lovableproject-dev.com") ||
    h.endsWith(".beta.lovable.dev") ||
    h === "localhost" ||
    h === "127.0.0.1"
  );
}

export function hashAssetUrls(html: string): string {
  // Collect every script src and stylesheet href — these include build hashes
  // so any code change flips at least one of them.
  const urls: string[] = [];
  const re = /(?:<script[^>]+src|<link[^>]+href)\s*=\s*["']([^"']+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const u = m[1];
    // Only care about hashed app assets, not external fonts / CDN.
    if (u.startsWith("/") || u.startsWith("./")) urls.push(u);
  }
  urls.sort();
  return urls.join("|");
}

function isUserBusy() {
  if (typeof document === "undefined") return false;
  const el = document.activeElement as HTMLElement | null;
  if (el) {
    const tag = el.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    if (el.isContentEditable) return true;
  }
  // Open Radix dialog/sheet/drawer
  if (document.querySelector('[role="dialog"][data-state="open"]')) return true;
  return false;
}

async function fetchCurrentHash(): Promise<string | null> {
  // Don't even attempt a poll while the browser knows it's offline — avoids
  // spurious "can't reach the server" style errors in the console and stops
  // us from reloading into a broken offline state.
  if (typeof navigator !== "undefined" && navigator.onLine === false) return null;
  try {
    const res = await fetch("/", {
      cache: "no-store",
      headers: { Accept: "text/html" },
    });
    if (!res.ok) return null;
    const text = await res.text();
    return hashAssetUrls(text);
  } catch {
    return null;
  }
}

export function AutoUpdate() {
  useEffect(() => {
    if (isPreviewOrDev()) return;
    let cancelled = false;
    let baseline: string | null = null;
    // Debounce: require TWO consecutive polls returning the same new hash
    // before reloading. Stops a single flaky/proxied response from kicking
    // every tab into a reload loop.
    let candidate: string | null = null;
    let candidateCount = 0;
    let pendingReload = false;

    const maybeReload = (next: string) => {
      if (cancelled) return;
      if (!baseline) {
        baseline = next;
        return;
      }
      if (next === baseline) {
        candidate = null;
        candidateCount = 0;
        return;
      }
      if (candidate === next) {
        candidateCount += 1;
      } else {
        candidate = next;
        candidateCount = 1;
      }
      if (candidateCount >= 2) {
        pendingReload = true;
        tryReload();
      }
    };

    const tryReload = () => {
      if (!pendingReload || cancelled) return;
      if (isUserBusy()) return;
      // Never reload while offline — would land the user on the browser's
      // "can't reach this site" error page.
      if (typeof navigator !== "undefined" && navigator.onLine === false) return;
      // Session in localStorage survives reload — user stays logged in.
      window.location.reload();
    };

    const check = async () => {
      const h = await fetchCurrentHash();
      if (h) maybeReload(h);
    };

    check();
    const interval = window.setInterval(check, POLL_MS);

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        check();
        tryReload();
      }
    };
    const onFocus = () => {
      check();
      tryReload();
    };
    const onOnline = () => {
      check();
      tryReload();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onOnline);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  return null;
}
