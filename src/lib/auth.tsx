import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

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

      if (!initialized) {
        initialized = true;
        setLoading(false);
      }
    });

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      lastUserIdRef.current = data.session?.user?.id ?? null;
      setSession(data.session);
      initialized = true;
      setLoading(false);
    });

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
        await supabase.auth.signOut();
      },
    }),
    [session, loading]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
