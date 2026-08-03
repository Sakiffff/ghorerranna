import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import logo from "@/assets/logo.png";
import { BackButton } from "@/components/back-button";
import { sanitizeEmail, sanitizePassword } from "@/lib/auth-sanitize";
import { emailAccountStatus } from "@/lib/auth-status.functions";


export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Log in — Ghorer Ranna" },
      { name: "description", content: "Log in or create an account to order home-cooked food across Dhaka." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [tab, setTab] = useState<"signin" | "signup">("signin");

  useEffect(() => {
    if (!loading && user) navigate({ to: "/" });
  }, [user, loading, navigate]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-mango/40 via-cream to-background grid place-items-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-4">
          <BackButton to="/" label="Back to home" />
        </div>
        <Link to="/" className="flex items-center gap-2 justify-center mb-6">
          <img src={logo} alt="Ghorer Ranna" className="w-12 h-12 rounded-2xl object-contain shadow-md" />
          <div className="leading-tight">
            <div className="font-display font-black text-2xl text-cocoa">Ghorer Ranna</div>
            <div className="text-[10px] tracking-widest text-muted-foreground uppercase">ঘরের রান্না</div>
          </div>
        </Link>

        <div className="bg-background border border-border rounded-3xl shadow-xl shadow-cocoa/10 p-6">
          <Tabs value={tab} onValueChange={(v) => setTab(v as "signin" | "signup")}>
            <TabsList className="grid w-full grid-cols-2 mb-6">
              <TabsTrigger value="signin">Log in</TabsTrigger>
              <TabsTrigger value="signup">Create account</TabsTrigger>
            </TabsList>
            <TabsContent value="signin">
              <SignInForm onSwitchToSignup={() => setTab("signup")} />
            </TabsContent>
            <TabsContent value="signup">
              <SignUpForm onSuccess={() => setTab("signin")} onSwitchToSignin={() => setTab("signin")} />
            </TabsContent>
          </Tabs>
        </div>

        <button
          onClick={() => {
            try { sessionStorage.setItem("gr_guest", "1"); } catch {}
            navigate({ to: "/" });
          }}
          className="mt-4 w-full text-center text-sm font-semibold text-cocoa/80 hover:text-cocoa underline underline-offset-4 py-2"
        >
          Visit as a guest
        </button>

        <p className="mt-4 text-center text-xs text-muted-foreground">
          By continuing you agree to Ghorer Ranna's terms & community standards.
        </p>
      </div>
    </div>
  );
}

function SignInForm({ onSwitchToSignup }: { onSwitchToSignup: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const cleanEmail = sanitizeEmail(email);
    const cleanPassword = sanitizePassword(password);
    const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password: cleanPassword });
    if (!error) {
      setBusy(false);
      toast.success("Welcome back! 🍲");
      return;
    }

    const msg = error.message?.toLowerCase() ?? "";
    if (msg.includes("email not confirmed") || msg.includes("not confirmed")) {
      setBusy(false);
      toast.error("Please confirm your email first", {
        description: "We sent a confirmation link when you signed up. Didn't get it? Tap Resend.",
        action: { label: "Resend email", onClick: () => void resendConfirmation(cleanEmail) },
        duration: 12000,
      });
      return;
    }

    if (isRateLimited(error.message)) {
      setBusy(false);
      toast.error("Too many attempts right now", {
        description: "Please wait about a minute and try again.",
        duration: 8000,
      });
      return;
    }

    if (msg.includes("invalid login") || msg.includes("invalid credentials")) {
      // Disambiguate: does an account with this email exist?
      //   - If yes → password is wrong (or unconfirmed) → offer the right fix.
      //   - If no  → no account → suggest Create account.
      const { exists, confirmed } = await accountStatus(cleanEmail);
      setBusy(false);
      if (exists && !confirmed) {
        toast.error("This account isn't confirmed yet", {
          description: "Click the confirmation link we emailed you, or resend it below.",
          action: { label: "Resend email", onClick: () => void resendConfirmation(cleanEmail) },
          duration: 12000,
        });
      } else if (exists) {
        toast.error("That password doesn't match this email", {
          description: "An account with this email already exists, but the password is incorrect. Tap \"Forgot password?\" to reset it.",
          duration: 10000,
        });
      } else {
        toast.error("No account found for this email", {
          description: "You don't have an account yet — tap \"Create account\" to sign up.",
          action: { label: "Create account", onClick: onSwitchToSignup },
          duration: 10000,
        });
      }
      return;
    }

    setBusy(false);
    toast.error(error.message);

  };

  return (
    <>
      <form onSubmit={submit} className="space-y-3">
        <div>
          <Label htmlFor="si-email">Email</Label>
          <Input
            id="si-email"
            type="email"
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <Label htmlFor="si-password">Password</Label>
            <button
              type="button"
              onClick={() => setForgotOpen(true)}
              className="text-xs font-semibold text-cocoa hover:text-leaf underline underline-offset-2"
            >
              Forgot password?
            </button>
          </div>
          <Input
            id="si-password"
            type="password"
            autoComplete="current-password"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
        </div>
        <Button type="submit" disabled={busy} className="w-full bg-cocoa hover:bg-leaf text-cream font-bold rounded-full py-6">
          {busy ? "Logging in…" : "Log in"}
        </Button>
      </form>
      <ForgotPasswordDialog
        open={forgotOpen}
        onOpenChange={setForgotOpen}
        initialEmail={sanitizeEmail(email)}
      />
    </>
  );
}

function SignUpForm({ onSuccess, onSwitchToSignin }: { onSuccess: () => void; onSwitchToSignin: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = sanitizeEmail(email);
    const cleanPassword = sanitizePassword(password);
    if (cleanPassword.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password: cleanPassword,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
        data: { display_name: name.trim() },
      },
    });

    // Supabase signals "email already registered" in TWO ways depending on
    // Auth settings:
    //   1. An explicit "User already registered" error message
    //   2. A successful response whose user.identities array is empty
    //      (this is the privacy-preserving default in newer projects)
    const alreadyRegistered =
      (error && /already (registered|exists)|user already/i.test(error.message)) ||
      (!error && data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0);

    if (alreadyRegistered) {
      // Try the credentials they just typed — maybe this *is* their account
      // and they meant to log in.
      const { error: signinErr } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPassword,
      });
      setBusy(false);
      if (!signinErr) {
        toast.success("You already had an account — logged you in! 🍲");
        return;
      }
      const sMsg = signinErr.message?.toLowerCase() ?? "";
      if (sMsg.includes("not confirmed")) {
        toast.error("An account with this email exists but isn't confirmed yet", {
          description: "Check your inbox for the confirmation link — or resend it.",
          action: { label: "Resend email", onClick: () => void resendConfirmation(cleanEmail) },
          duration: 12000,
        });
        onSwitchToSignin();
        return;
      }
      toast.error("Email already exists, but the password doesn't match", {
        description: "An account with this email is already registered. Use the correct password to log in, or reset it.",
        action: { label: "Reset password", onClick: () => setForgotOpen(true) },
        duration: 12000,
      });
      onSwitchToSignin();
      return;
    }

    setBusy(false);
    if (error) {
      if (isRateLimited(error.message)) {
        toast.error("We're sending too many emails right now", {
          description: "Please wait a minute and tap Create account again — your details are still here.",
          duration: 10000,
        });
        return;
      }
      toast.error(error.message);
      return;
    }
    // If the project has email confirmation on, signUp returns no session.
    if (data?.session) {
      toast.success("Account created — you're in! 🍲");
      return;
    }
    toast.success("Account created! Check your email to confirm.", {
      description: `We emailed a confirmation link to ${cleanEmail}. Check Spam/Promotions too.`,
      action: { label: "Resend email", onClick: () => void resendConfirmation(cleanEmail) },
      duration: 14000,
    });
    onSuccess();

  };

  return (
    <>
      <form onSubmit={submit} className="space-y-3">
        <div>
          <Label htmlFor="su-name">Your name</Label>
          <Input id="su-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Rafiq Ahmed" />
        </div>
        <div>
          <Label htmlFor="su-email">Email</Label>
          <Input
            id="su-email"
            type="email"
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </div>
        <div>
          <Label htmlFor="su-password">Password</Label>
          <Input
            id="su-password"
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
        <Button type="submit" disabled={busy} className="w-full bg-cocoa hover:bg-leaf text-cream font-bold rounded-full py-6">
          {busy ? "Creating account…" : "Create account"}
        </Button>
      </form>
      <ForgotPasswordDialog
        open={forgotOpen}
        onOpenChange={setForgotOpen}
        initialEmail={sanitizeEmail(email)}
      />
    </>
  );
}

// Detects whether an account already exists for the given email.
// This runs entirely server-side (service-role lookup) so it NEVER sends an
// email. The old implementation probed with supabase.auth.signUp(), which
// emailed a confirmation link to strangers and burned the hourly auth-email
// rate limit — causing real signups/resets to fail with 429.
async function accountStatus(email: string): Promise<{ exists: boolean; confirmed: boolean }> {
  if (!email) return { exists: false, confirmed: false };
  try {
    const res = await emailAccountStatus({ data: { email } });
    return { exists: Boolean(res?.exists), confirmed: Boolean(res?.confirmed) };
  } catch {
    return { exists: false, confirmed: false };
  }
}

function isRateLimited(message?: string | null) {
  const m = (message ?? "").toLowerCase();
  return m.includes("rate limit") || m.includes("too many requests") || m.includes("429");
}

async function resendConfirmation(email: string) {
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
  });
  if (error) {
    toast.error(
      isRateLimited(error.message)
        ? "Too many emails requested — please wait a minute and try again."
        : error.message,
    );
    return;
  }
  toast.success("Confirmation email sent again", {
    description: `Check the inbox for ${email} (also look in Spam/Promotions).`,
    duration: 9000,
  });
}


function ForgotPasswordDialog({
  open,
  onOpenChange,
  initialEmail,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initialEmail: string;
}) {
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (open) {
      setEmail(initialEmail);
      setSent(false);
    }
  }, [open, initialEmail]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = sanitizeEmail(email);
    if (!cleanEmail) {
      toast.error("Please enter your email");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    if (error) {
      toast.error(
        isRateLimited(error.message)
          ? "Too many reset emails requested — please wait a minute and try again."
          : error.message,
      );
      return;
    }
    setSent(true);
    toast.success("Password reset email sent", {
      description: "Check your inbox (and Spam/Promotions) for the reset link. It expires in 1 hour.",
      duration: 8000,
    });

  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reset your password</DialogTitle>
          <DialogDescription>
            Enter the email you used to sign up and we'll send you a link to set a new password.
          </DialogDescription>
        </DialogHeader>
        {sent ? (
          <div className="space-y-3 py-2">
            <p className="text-sm text-foreground">
              ✅ We sent a reset link to <span className="font-semibold">{sanitizeEmail(email)}</span>.
            </p>
            <p className="text-xs text-muted-foreground">
              Don't see it? Check your spam folder. The link expires in 1 hour.
            </p>
            <DialogFooter>
              <Button onClick={() => onOpenChange(false)} className="w-full bg-cocoa hover:bg-leaf text-cream rounded-full">
                Done
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <div>
              <Label htmlFor="fp-email">Email</Label>
              <Input
                id="fp-email"
                type="email"
                autoComplete="email"
                inputMode="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={busy} className="w-full bg-cocoa hover:bg-leaf text-cream font-bold rounded-full py-6">
                {busy ? "Sending…" : "Send reset link"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
