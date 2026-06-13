import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import logo from "@/assets/logo.png";

export const Route = createFileRoute("/auth/callback")({
  ssr: false,
  head: () => ({ meta: [{ title: "Confirming… — Ghorer Ranna" }] }),
  component: AuthCallback,
});

function AuthCallback() {
  const navigate = useNavigate();
  const ranRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;

    (async () => {
      try {
        const url = new URL(window.location.href);
        const code = url.searchParams.get("code");
        const errDesc = url.searchParams.get("error_description") || url.searchParams.get("error");

        if (errDesc) {
          setError(errDesc);
          return;
        }

        // PKCE flow: ?code=... → exchange for session
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) {
            setError(error.message);
            return;
          }
        } else {
          // Implicit flow: tokens in URL hash — supabase-js parses them automatically
          // (detectSessionInUrl defaults to true). Give it a tick to settle.
          await new Promise((r) => setTimeout(r, 50));
        }

        // Confirm we actually have a session before bouncing to home
        const { data } = await supabase.auth.getSession();
        if (!data.session) {
          setError("We couldn't confirm your email. Please try logging in.");
          return;
        }

        try { sessionStorage.removeItem("gr_guest"); } catch {}

        // If the user signed up via the "Become a chef" flow, their full
        // kitchen draft is stashed in localStorage. Publish it now so the
        // moment they verify their email they land on the app already
        // listed as a chef (and the referrer gets credit).
        try {
          const { loadPendingChef, submitPendingChef } = await import("@/lib/pending-chef");
          const pending = loadPendingChef();
          if (pending) {
            const result = await submitPendingChef(data.session.user.id, pending);
            if (result.ok) {
              toast.success("Your kitchen is live! 🎉", { description: `${result.dishCount} dish(es) published. Welcome to Ghorer Ranna.` });
            } else {
              toast.error("We couldn't publish your kitchen automatically", { description: result.error });
            }
          } else {
            toast.success("Email confirmed! Welcome to Ghorer Ranna 🍲");
          }
        } catch {
          toast.success("Email confirmed! Welcome to Ghorer Ranna 🍲");
        }

        // Clean the URL and go home
        window.history.replaceState({}, "", "/");
        navigate({ to: "/", replace: true });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong confirming your email.");
      }
    })();
  }, [navigate]);

  return (
    <div className="min-h-screen grid place-items-center bg-gradient-to-br from-mango/40 via-cream to-background px-4">
      <div className="max-w-sm text-center">
        <img src={logo} alt="Ghorer Ranna" className="mx-auto w-16 h-16 rounded-2xl object-contain shadow-md mb-4" />
        {error ? (
          <>
            <h1 className="font-display text-2xl font-bold text-cocoa">Couldn't confirm</h1>
            <p className="mt-2 text-sm text-muted-foreground">{error}</p>
            <button
              onClick={() => navigate({ to: "/auth" })}
              className="mt-5 inline-flex items-center justify-center rounded-full bg-cocoa text-cream font-bold px-5 py-2.5"
            >
              Back to log in
            </button>
          </>
        ) : (
          <>
            <h1 className="font-display text-2xl font-bold text-cocoa">Confirming your email…</h1>
            <p className="mt-2 text-sm text-muted-foreground">One second while we log you in.</p>
          </>
        )}
      </div>
    </div>
  );
}
