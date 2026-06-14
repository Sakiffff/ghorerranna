import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import logo from "@/assets/logo.png";
import { BackButton } from "@/components/back-button";
import { sanitizePassword } from "@/lib/auth-sanitize";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Reset password — Ghorer Ranna" },
      { name: "description", content: "Set a new password for your Ghorer Ranna account." },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  // Whether the page mounted with a recovery session (user clicked the email
  // link). If not, we can't update the password.
  const [hasRecovery, setHasRecovery] = useState(false);

  useEffect(() => {
    let unsub: (() => void) | undefined;

    // Supabase fires PASSWORD_RECOVERY immediately when the user lands here
    // from the email link.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (event === "SIGNED_IN" && session)) {
        setHasRecovery(true);
      }
    });
    unsub = () => data.subscription.unsubscribe();

    // Also handle the case where the session is already present (e.g. the
    // user reloaded the reset page).
    supabase.auth.getSession().then(({ data: s }) => {
      if (s.session) setHasRecovery(true);
      setReady(true);
    });

    return () => unsub?.();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newPwd = sanitizePassword(password);
    const newConfirm = sanitizePassword(confirm);
    if (newPwd.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    if (newPwd !== newConfirm) {
      toast.error("Passwords don't match");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: newPwd });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Password updated! You're logged in.");
    navigate({ to: "/" });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-mango/40 via-cream to-background grid place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-4">
          <BackButton to="/auth" label="Back to log in" />
        </div>
        <div className="flex items-center gap-2 justify-center mb-6">
          <img src={logo} alt="Ghorer Ranna" className="w-12 h-12 rounded-2xl object-contain shadow-md" />
          <div className="leading-tight">
            <div className="font-display font-black text-2xl text-cocoa">Ghorer Ranna</div>
            <div className="text-[10px] tracking-widest text-muted-foreground uppercase">ঘরের রান্না</div>
          </div>
        </div>

        <div className="bg-background border border-border rounded-3xl shadow-xl shadow-cocoa/10 p-6">
          <h1 className="font-display text-2xl font-bold text-cocoa mb-1">Set a new password</h1>
          <p className="text-sm text-muted-foreground mb-5">
            Choose a strong password you'll remember. You'll be logged in right after.
          </p>

          {ready && !hasRecovery ? (
            <div className="space-y-3">
              <p className="text-sm text-foreground">
                This reset link is invalid or has expired. Request a new one from the log-in screen.
              </p>
              <Button
                onClick={() => navigate({ to: "/auth" })}
                className="w-full bg-cocoa hover:bg-leaf text-cream font-bold rounded-full py-6"
              >
                Back to log in
              </Button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-3">
              <div>
                <Label htmlFor="rp-password">New password</Label>
                <Input
                  id="rp-password"
                  type="password"
                  autoComplete="new-password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                />
              </div>
              <div>
                <Label htmlFor="rp-confirm">Confirm new password</Label>
                <Input
                  id="rp-confirm"
                  type="password"
                  autoComplete="new-password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  minLength={6}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Type it again"
                />
              </div>
              <Button
                type="submit"
                disabled={busy || !hasRecovery}
                className="w-full bg-cocoa hover:bg-leaf text-cream font-bold rounded-full py-6"
              >
                {busy ? "Updating…" : "Update password"}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
