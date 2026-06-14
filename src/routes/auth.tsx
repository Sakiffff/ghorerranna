import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import logo from "@/assets/logo.png";
import { BackButton } from "@/components/back-button";
import { sanitizeEmail, sanitizePassword } from "@/lib/auth-sanitize";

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
              <SignInForm />
            </TabsContent>
            <TabsContent value="signup">
              <SignUpForm onSuccess={() => setTab("signin")} />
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

function SignInForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    // Sanitize inputs to avoid common mobile-keyboard / autofill pitfalls
    // that make "correct" credentials fail:
    //  - Email: lowercase + trim + strip zero-width / NBSP chars
    //  - Password: trim edge whitespace + strip invisible chars (real spaces
    //    inside passwords are preserved — only the edges are trimmed)
    const cleanEmail = sanitizeEmail(email);
    const cleanPassword = sanitizePassword(password);
    const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password: cleanPassword });
    setBusy(false);
    if (error) {
      const msg = error.message?.toLowerCase() ?? "";
      if (msg.includes("email not confirmed") || msg.includes("not confirmed")) {
        toast.error("Please check your email to confirm your address", {
          description: "We sent you a confirmation link when you signed up. Click it, then log in again.",
          duration: 8000,
        });
      } else if (msg.includes("invalid login") || msg.includes("invalid credentials")) {
        toast.error("We couldn't sign you in", {
          description:
            "Either your email/password is incorrect — or you don't have an account yet. New here? Tap \"Create account\" first, then come back to log in.",
          duration: 9000,
        });
      } else {
        toast.error(error.message);
      }
      return;
    }
    toast.success("Welcome back! 🍲");
  };

  return (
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
        <Label htmlFor="si-password">Password</Label>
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
  );
}

function SignUpForm({ onSuccess }: { onSuccess: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = sanitizeEmail(email);
    const cleanPassword = sanitizePassword(password);
    if (cleanPassword.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.signUp({
      email: cleanEmail,
      password: cleanPassword,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
        data: { display_name: name.trim() },
      },
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Account created! Check your email to confirm, then log in.");
    onSuccess();
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <div>
        <Label htmlFor="su-name">Your name</Label>
        <Input id="su-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Rafiq Ahmed" />
      </div>
      <div>
        <Label htmlFor="su-email">Email</Label>
        <Input id="su-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
      </div>
      <div>
        <Label htmlFor="su-password">Password</Label>
        <Input id="su-password" type="password" autoComplete="new-password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" />
      </div>
      <Button type="submit" disabled={busy} className="w-full bg-cocoa hover:bg-leaf text-cream font-bold rounded-full py-6">
        {busy ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}
