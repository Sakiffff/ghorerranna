import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

// --- Durable session backup (IndexedDB + cookie) ------------------------------
// iOS standalone PWAs and some in-app browsers wipe localStorage after ~7 days
// of inactivity (ITP), which silently signs users out. We mirror the Supabase
// auth token to IndexedDB (and a long-lived cookie as a last resort) and
// restore it on startup if localStorage has been cleared.
const SB_STORAGE_KEY = `sb-${(import.meta.env.VITE_SUPABASE_PROJECT_ID as string | undefined) ?? "lehpktzkcrncivpxevxn"}-auth-token`;
const IDB_NAME = "gr-auth-backup";
const IDB_STORE = "kv";

function idbOpen(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}
async function idbSet(value: string | null) {
  const db = await idbOpen(); if (!db) return;
  try {
    const tx = db.transaction(IDB_STORE, "readwrite");
    if (value == null) tx.objectStore(IDB_STORE).delete(SB_STORAGE_KEY);
    else tx.objectStore(IDB_STORE).put(value, SB_STORAGE_KEY);
  } catch { /* ignore */ }
}
async function idbGet(): Promise<string | null> {
  const db = await idbOpen(); if (!db) return null;
  return new Promise((resolve) => {
    try {
      const req = db.transaction(IDB_STORE, "readonly").objectStore(IDB_STORE).get(SB_STORAGE_KEY);
      req.onsuccess = () => resolve((req.result as string | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}
// Cookie backup — the most durable store for Brave/Safari where localStorage
// and IndexedDB can be wiped by shields/ITP. Uses SameSite=Lax + Secure so it
// survives cross-device sign-ins and lasts 400 days (max allowed by Chrome).
const COOKIE_KEY = "gr_sb_auth";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 400;
function cookieSet(value: string | null) {
  if (typeof document === "undefined") return;
  try {
    const secure = location.protocol === "https:" ? "; Secure" : "";
    if (value == null) {
      document.cookie = `${COOKIE_KEY}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
    } else {
      // Cookies have a ~4KB limit; sessions are usually ~2KB. Skip if too big.
      const encoded = encodeURIComponent(value);
      if (encoded.length > 3800) return;
      document.cookie = `${COOKIE_KEY}=${encoded}; Path=/; Max-Age=${COOKIE_MAX_AGE}; SameSite=Lax${secure}`;
    }
  } catch { /* ignore */ }
}
function cookieGet(): string | null {
  if (typeof document === "undefined") return null;
  try {
    const m = document.cookie.split("; ").find((c) => c.startsWith(`${COOKIE_KEY}=`));
    return m ? decodeURIComponent(m.slice(COOKIE_KEY.length + 1)) : null;
  } catch { return null; }
}

function backupSession(s: Session | null) {
  try {
    if (s) {
      const payload = JSON.stringify(s);
      try { localStorage.setItem(SB_STORAGE_KEY, payload); } catch { /* ignore */ }
      idbSet(payload);
      cookieSet(payload);
    } else {
      idbSet(null);
      cookieSet(null);
    }
  } catch { /* ignore */ }
}
async function restoreSessionIfMissing(): Promise<Session | null> {
  if (typeof window === "undefined") return null;
  try {
    if (localStorage.getItem(SB_STORAGE_KEY)) return null; // already there
  } catch { /* ignore */ }
  // Try IndexedDB first, then cookie (survives Brave shields wiping IDB).
  const backup = (await idbGet()) ?? cookieGet();
  if (!backup) return null;
  try {
    const parsed = JSON.parse(backup) as { access_token?: string; refresh_token?: string };
    if (!parsed.access_token || !parsed.refresh_token) return null;
    const { data, error } = await supabase.auth.setSession({
      access_token: parsed.access_token,
      refresh_token: parsed.refresh_token,
    });
    if (error) return null;
    return data.session;
  } catch { return null; }
}


type AuthCtx = {
  session: Session | null;
  user: User | null;
  loading: boolean;
  signOut: () => Promise<void>;
};

const Ctx = createContext<AuthCtx>({ session: null, user: null, loading: true, signOut: async () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  // Tracks whether the user explicitly signed out. Used to ignore transient
  // null sessions emitted during token refresh hiccups so users don't get
  // bounced to /auth in the middle of a form submission.
  const explicitlySignedOutRef = useRef(false);
  const lastUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    let mounted = true;
    let initialized = false;

    // CRITICAL: subscribe FIRST, then load existing session
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (!mounted) return;

      // Ignore the initial "null" event Supabase fires before the persisted
      // session has been hydrated from localStorage. The getSession() call
      // below is the source of truth for first paint.
      if (!initialized && event === "INITIAL_SESSION" && !s) return;

      if (event === "SIGNED_OUT") {
        // Only honour SIGNED_OUT if the user actually asked to sign out.
        // Supabase also emits SIGNED_OUT on transient refresh failures
        // (network blip, tab returning from background) — those should NOT
        // log the user out of the UI.
        if (explicitlySignedOutRef.current) {
          explicitlySignedOutRef.current = false;
          lastUserIdRef.current = null;
          setSession(null);
        }
        // else: keep current session in state; supabase-js will re-attempt
        // refresh on the next request.
        if (!initialized) {
          initialized = true;
          setLoading(false);
        }
        return;
      }

      // Token refresh / user updates: keep the same user reference if id
      // hasn't changed, so dependent components don't remount.
      const newUserId = s?.user?.id ?? null;
      if (s && newUserId === lastUserIdRef.current) {
        // Same user — only update session token fields, keep object stable
        // by not triggering a re-render unless necessary.
        setSession((prev) => (prev ? { ...prev, access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at, expires_in: s.expires_in } : s));
      } else {
        lastUserIdRef.current = newUserId;
        setSession(s);
      }
      // Mirror to durable backup so iOS ITP localStorage wipes don't sign users out.
      backupSession(s);

      if (!initialized) {
        initialized = true;
        setLoading(false);
      }
    });

    (async () => {
      let { data } = await supabase.auth.getSession();
      if (!data.session) {
        const restored = await restoreSessionIfMissing();
        if (restored) data = { session: restored };
      }
      if (!mounted) return;
      lastUserIdRef.current = data.session?.user?.id ?? null;
      setSession(data.session);
      if (data.session) backupSession(data.session);
      initialized = true;
      setLoading(false);
    })();


    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // Attach Supabase access token to TanStack Start server-function fetches
  useEffect(() => {
    if (typeof window === "undefined") return;
    const w = window as Window & { __srvFetchPatched?: boolean };
    if (w.__srvFetchPatched) return;
    w.__srvFetchPatched = true;
    const orig = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      try {
        const url =
          typeof input === "string"
            ? input
            : input instanceof URL
              ? input.toString()
              : (input as Request).url;
        if (url && (url.includes("/_serverFn/") || url.startsWith("/_serverFn"))) {
          const { data } = await supabase.auth.getSession();
          const token = data.session?.access_token;
          if (token) {
            const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
            if (!headers.has("authorization")) headers.set("authorization", `Bearer ${token}`);
            return orig(input, { ...(init || {}), headers });
          }
        }
      } catch {
        /* fall through */
      }
      return orig(input, init);
    };
  }, []);

  const value = useMemo<AuthCtx>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      signOut: async () => {
        explicitlySignedOutRef.current = true;
        backupSession(null);
        await supabase.auth.signOut();
      },

    }),
    [session, loading]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
