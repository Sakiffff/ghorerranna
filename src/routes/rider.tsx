import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { toast } from "sonner";
import {
  Bike,
  MapPin,
  Phone,
  Package,
  CheckCircle2,
  LogOut,
  Power,
  PowerOff,
  ArrowLeft,
  Wallet,
  Clock,
  Heart,
  Sparkles,
  ArrowRight,
  Trophy,
  Loader2,
  Bell,
  ChevronRight,
  Star,
  
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import {
  useMyRider,
  upsertRider,
  useRiderJobs,
  claimJob,
  markPickedUp,
  completeDelivery,
  type RiderJob,
  type RiderRow,
} from "@/lib/data";
import { riderCancelClaimFn, riderHideDeliveryFn } from "@/lib/cancel.functions";
import { ZONES, coordsForArea } from "@/lib/zones";
import { supabase } from "@/integrations/supabase/client";
import { RiderWallet } from "@/components/rider-wallet";
import { OrderChat } from "@/components/order-chat";
import { DeliveryRouteMap } from "@/components/delivery-route-map";
import { RiderLiveMap } from "@/components/rider-live-map";
import { RiderTabBar, type RiderTab } from "@/components/rider-tab-bar";
import logo from "@/assets/logo.png";
import riderHero from "@/assets/rider-hero.jpg";
import riderScooter from "@/assets/rider-scooter.png";

export const Route = createFileRoute("/rider")({
  head: () => ({
    meta: [
      { title: "Rider Dashboard — Ghorer Ranna" },
      { name: "description", content: "Accept and deliver home-cooked food orders across Dhaka." },
    ],
  }),
  component: RiderPage,
  errorComponent: ({ error, reset }) => {
    console.error("[rider route error]", error);
    return (
      <div className="min-h-screen grid place-items-center bg-cream p-6">
        <div className="max-w-md text-center space-y-4">
          <h1 className="font-display font-black text-2xl text-cocoa">Rider screen hit a snag</h1>
          <p className="text-sm text-muted-foreground">Something went wrong. Please try again.</p>
          {import.meta.env.DEV && (
            <pre className="text-xs text-left bg-background border border-border rounded-lg p-3 overflow-auto max-h-64 text-destructive whitespace-pre-wrap">{String(error?.message || error)}</pre>
          )}
          <Button onClick={reset} className="rounded-full">Try again</Button>
        </div>
      </div>
    );
  },
});

function RiderPage() {
  const { user, loading: authLoading, signOut } = useAuth();
  const navigate = useNavigate();
  const { rider, loading, reload } = useMyRider();

  useEffect(() => {
    if (!authLoading && !user) navigate({ to: "/auth" });
  }, [authLoading, user, navigate]);

  if (authLoading || loading) {
    return (
      <div className="min-h-screen grid place-items-center bg-cream">
        <Loader2 className="h-9 w-9 animate-spin text-primary" strokeWidth={2.25} />
      </div>
    );
  }
  if (!user) return null;

  if (!rider) {
    return (
      <div className="min-h-screen bg-cream">
        <header className="sticky top-0 z-30 bg-cocoa/95 backdrop-blur text-cream px-3 sm:px-5 py-2.5 sm:py-3 flex items-center justify-between gap-2 border-b border-cream/10">
          <div className="flex items-center gap-2 min-w-0">
            <Link to="/" className="group inline-flex items-center gap-1 rounded-full bg-cream/10 hover:bg-cream/20 border border-cream/20 px-2 sm:px-3 py-1.5 text-xs font-semibold transition-colors shrink-0">
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={2.5} />
              <span className="hidden xs:inline">Back</span>
            </Link>
            <img src={logo} alt="Ghorer Ranna" className="h-6 w-6 sm:h-7 sm:w-7 rounded-md object-contain" />
            <span className="font-display font-black tracking-tight text-sm sm:text-base">Ghorer Ranna · Riders</span>
          </div>
          <button onClick={signOut} className="text-xs flex items-center gap-1 opacity-80 hover:opacity-100 px-2 py-1.5">
            <LogOut className="w-4 h-4" /><span className="hidden sm:inline">Sign out</span>
          </button>
        </header>
        <RiderOnboard onSaved={reload} />
      </div>
    );
  }

  return <RiderDashboard rider={rider} userId={user.id} onChange={reload} onSignOut={signOut} />;
}

/* ============================ POST-SIGNUP DASHBOARD ============================ */

function RiderDashboard({
  rider,
  userId: _userId,
  onChange,
  onSignOut,
}: {
  rider: RiderRow;
  userId: string;
  onChange: () => void;
  onSignOut: () => void;
}) {
  const [tab, setTab] = useState<RiderTab>("home");
  const [loadingTab, setLoadingTab] = useState(false);
  const visited = useRef<Set<RiderTab>>(new Set(["home"]));
  const { available, mine } = useRiderJobs(rider);
  const activeJobs = mine.filter((j) => j.status !== "Delivered").length;

  const switchTab = (next: RiderTab) => {
    if (next === tab) return;
    if (!visited.current.has(next)) {
      setLoadingTab(true);
      setTimeout(() => {
        visited.current.add(next);
        setLoadingTab(false);
      }, 320);
    }
    setTab(next);
  };

  return (
    <div className="min-h-screen bg-cream">
      {tab === "home" && <HomeTab rider={rider} available={available} mine={mine} onSignOut={onSignOut} onGoJobs={() => switchTab("jobs")} />}
      {tab === "wallet" && <WalletTab rider={rider} />}
      {tab === "jobs" && <JobsTab rider={rider} available={available} mine={mine} onChange={onChange} />}
      {tab === "profile" && <ProfileTab rider={rider} onChange={onChange} onSignOut={onSignOut} />}

      {loadingTab && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-background/70 backdrop-blur-sm animate-fade-in">
          <Loader2 className="h-9 w-9 animate-spin text-primary" strokeWidth={2.25} />
        </div>
      )}

      <RiderTabBar active={tab} onChange={switchTab} jobsBadge={activeJobs || available.length} />
    </div>
  );
}

function HomeTab({
  rider,
  available,
  mine,
  onSignOut: _onSignOut,
  onGoJobs,
}: {
  rider: RiderRow;
  available: RiderJob[];
  mine: RiderJob[];
  onSignOut: () => void;
  onGoJobs: () => void;
}) {
  const navigate = useNavigate();
  const done = mine.filter((j) => j.status === "Delivered");
  const todayEarnings = done.reduce((s, j) => s + j.order.delivery_fee, 0);
  const lifetimeEarnings = useMemo(() => done.reduce((s, j) => s + j.order.delivery_fee, 0), [done]);
  const pendingCount = mine.filter((j) => j.status !== "Delivered").length;

  const toggleOnline = async () => {
    // Going offline — no GPS check needed
    if (rider.is_online) {
      await supabase.from("riders").update({ is_online: false }).eq("id", rider.id);
      toast("You're offline");
      return;
    }
    // Going online — REQUIRE GPS
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.error("GPS not supported on this device. You can't go online.");
      return;
    }
    toast("Checking your location…");
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 12000,
          maximumAge: 0,
        });
      });
      await supabase
        .from("riders")
        .update({
          is_online: true,
          current_lat: pos.coords.latitude,
          current_lng: pos.coords.longitude,
        })
        .eq("id", rider.id);
      toast.success("You're online ✅ GPS active");
    } catch (err: any) {
      const code = err?.code;
      if (code === 1) {
        toast.error("Location permission denied. Enable GPS in your browser/phone settings to go online.");
      } else if (code === 3) {
        toast.error("Couldn't get your location (timeout). Make sure GPS is on and try again.");
      } else {
        toast.error("Couldn't get your location. Turn on GPS and try again.");
      }
    }
  };

  return (
    <main className="pb-4">
      <section className="relative overflow-hidden bg-gradient-to-br from-mango via-primary to-turmeric text-cocoa">
        <div className="absolute -top-10 -left-10 w-48 h-48 rounded-full bg-cream/30 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-12 -right-10 w-56 h-56 rounded-full bg-leaf/20 blur-3xl pointer-events-none" />
        <div className="relative px-5 pt-5 pb-24">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => navigate({ to: "/" })}
              className="inline-flex items-center gap-1 h-9 px-3 rounded-full bg-cocoa/10 hover:bg-cocoa/20 active:bg-cocoa/25 transition-colors touch-manipulation text-xs font-bold text-cocoa"
              aria-label="Back to home"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={2.5} />
              <span>Back</span>
            </button>
            <button className="relative w-9 h-9 grid place-items-center rounded-full bg-cocoa/10 hover:bg-cocoa/20 transition-colors" aria-label="Notifications">
              <Bell className="w-5 h-5" />
              {available.length > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-leaf ring-2 ring-mango" />
              )}
            </button>
          </div>

          <div className="mt-4 grid grid-cols-[1fr_auto] items-end gap-3">
            <div>
              <span className="inline-block text-[10px] font-bold uppercase tracking-widest bg-cocoa/15 text-cocoa rounded-full px-2.5 py-1">
                {rider.tier ?? "Bronze"} · Level {Math.max(1, Math.floor((rider.deliveries_done ?? 0) / 25) + 1)}
              </span>
              <h1 className="mt-2 font-display font-black text-2xl leading-tight">Partner {rider.name.split(" ")[0]}</h1>
              <div className="mt-3 text-[11px] uppercase tracking-widest font-bold text-cocoa/70">Your earnings</div>
              <div className="font-display font-black text-4xl mt-0.5">৳ {lifetimeEarnings.toFixed(2)}</div>
            </div>
            <img src={riderScooter} alt="" width={768} height={768} className="w-36 h-36 object-contain drop-shadow-xl -mb-2" />
          </div>
        </div>
      </section>

      <div className="px-4 -mt-16 relative z-10">
        <div className="bg-card rounded-2xl shadow-lg border border-border p-4 flex items-center justify-between">
          <div>
            <div className="font-display font-bold text-cocoa text-base">Status: {rider.is_online ? "Online" : "Offline"}</div>
            <div className="text-xs text-muted-foreground mt-0.5">
              {rider.is_online ? "Open to any delivery." : "Tap to start receiving deliveries."}
            </div>
          </div>
          <button
            onClick={toggleOnline}
            role="switch"
            aria-checked={rider.is_online}
            className={`relative w-14 h-8 rounded-full transition-colors ${rider.is_online ? "bg-leaf" : "bg-cocoa/20"}`}
          >
            <span className={`absolute top-1 w-6 h-6 rounded-full bg-cream shadow transition-all ${rider.is_online ? "left-7" : "left-1"}`} />
          </button>
        </div>
      </div>

      <div className="px-4 mt-4">
        <button
          onClick={onGoJobs}
          className="w-full bg-card rounded-2xl border border-border shadow-sm p-3.5 flex items-center gap-3 hover:bg-cream/40 transition-colors text-left"
        >
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-mango to-primary grid place-items-center shrink-0">
            <Package className="w-6 h-6 text-cocoa" strokeWidth={2.5} />
          </div>
          <div className="flex-1 min-w-0">
            {available.length > 0 && (
              <span className="inline-block text-[10px] font-bold bg-destructive/10 text-destructive rounded-full px-2 py-0.5">
                Rush hour, be careful
              </span>
            )}
            <div className="font-display font-bold text-cocoa text-sm mt-0.5">
              {available.length > 0
                ? `${available.length} delivery order${available.length > 1 ? "s" : ""} found!`
                : pendingCount > 0
                  ? `${pendingCount} active delivery in progress`
                  : "No deliveries nearby — stay online"}
            </div>
            <div className="text-xs text-leaf font-semibold mt-0.5 flex items-center gap-1">
              View details <ChevronRight className="w-3 h-3" />
            </div>
          </div>
        </button>
      </div>

      <section className="px-4 mt-5">
        <h2 className="font-display font-bold text-cocoa text-base mb-2">Recent Transactions</h2>
        <div className="bg-card rounded-2xl border border-border divide-y divide-border">
          {done.length === 0 ? (
            <div className="p-5 text-center text-sm text-muted-foreground">
              No deliveries yet today. Your earnings will show here.
            </div>
          ) : (
            done.slice(0, 5).map((j) => (
              <div key={j.id} className="p-3.5 flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-leaf/15 grid place-items-center text-leaf shrink-0">
                  <ArrowRight className="w-4 h-4 -rotate-45" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-display font-bold text-cocoa text-sm truncate">
                    Delivery to {j.order.customer_name}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {new Date(j.updated_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · {j.order.address_area || j.order.location}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-display font-black text-leaf">+ ৳{j.order.delivery_fee}</div>
                  <div className="text-[10px] text-muted-foreground">today</div>
                </div>
              </div>
            ))
          )}
        </div>
        {done.length > 0 && (
          <div className="text-[11px] text-muted-foreground text-center mt-2">
            Today: ৳{todayEarnings} · {done.length} drop{done.length > 1 ? "s" : ""}
          </div>
        )}
      </section>
    </main>
  );
}

function WalletTab({ rider }: { rider: RiderRow }) {
  return (
    <main className="px-4 pt-6 pb-4">
      <h1 className="font-display font-black text-2xl text-cocoa mb-4">Wallet</h1>
      <RiderWallet rider={rider} />
    </main>
  );
}

function JobsTab({
  rider,
  available,
  mine,
  onChange,
}: {
  rider: RiderRow;
  available: RiderJob[];
  mine: RiderJob[];
  onChange: () => void;
}) {
  return (
    <main className="px-4 pt-6 pb-4">
      <h1 className="font-display font-black text-2xl text-cocoa mb-4">Deliveries</h1>
      <RiderJobsView rider={rider} available={available} mine={mine} onChange={onChange} />
    </main>
  );
}

function ProfileTab({ rider, onChange, onSignOut }: { rider: RiderRow; onChange: () => void; onSignOut: () => void }) {
  const r = rider as RiderRow & { service_zones?: string[] | null };
  const initial = (r.service_zones && r.service_zones.length > 0)
    ? r.service_zones
    : (rider.zone ? [rider.zone] : []);
  const [zones, setZones] = useState<string[]>(initial);
  const [savingZones, setSavingZones] = useState(false);

  const toggleZone = (z: string) => {
    setZones((prev) => (prev.includes(z) ? prev.filter((x) => x !== z) : [...prev, z]));
  };

  const saveZones = async () => {
    setSavingZones(true);
    const { error } = await supabase
      .from("riders")
      .update({ service_zones: zones })
      .eq("id", rider.id);
    setSavingZones(false);
    if (error) {
      toast.error("Couldn't save zones. Try again.");
      return;
    }
    toast.success(zones.length ? `Saved ${zones.length} delivery zone${zones.length > 1 ? "s" : ""}` : "Cleared delivery zones");
    onChange();
  };

  return (
    <main className="px-4 pt-6 pb-4">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-16 h-16 rounded-full bg-gradient-to-br from-mango to-primary grid place-items-center text-cocoa font-display font-black text-2xl">
          {rider.name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0">
          <div className="font-display font-black text-xl text-cocoa truncate">{rider.name}</div>
          <div className="text-xs text-muted-foreground flex items-center gap-1.5">
            <Phone className="w-3 h-3" /> {rider.phone}
          </div>
          <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold bg-mango/30 text-cocoa rounded-full px-2 py-0.5">
            <Star className="w-3 h-3" /> {Number(rider.rating ?? 5).toFixed(1)} · {rider.tier ?? "Bronze"}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 mb-5">
        <Stat label="Drops" value={`${rider.deliveries_done ?? 0}`} />
        <Stat label="Zone" value={rider.zone ?? "—"} />
        <Stat label="Vehicle" value={rider.vehicle} />
      </div>

      <div className="bg-card rounded-2xl border border-border p-4 mb-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="font-display font-bold text-cocoa flex items-center gap-1.5">
              <MapPin className="w-4 h-4" /> Locations where you can deliver
            </div>
            <div className="text-[11px] text-muted-foreground mt-0.5">
              Pick the areas you're willing to deliver in. You'll only get alerts for orders near these zones.
            </div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {ZONES.map((z) => {
            const on = zones.includes(z);
            return (
              <button
                key={z}
                type="button"
                onClick={() => toggleZone(z)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                  on
                    ? "bg-leaf text-cream border-leaf"
                    : "bg-cream/40 text-cocoa border-border hover:bg-cream/70"
                }`}
                aria-pressed={on}
              >
                {z}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-[11px] text-muted-foreground">
            {zones.length === 0 ? "No zones picked — alerts will pause" : `${zones.length} zone${zones.length > 1 ? "s" : ""} selected`}
          </span>
          <Button onClick={saveZones} disabled={savingZones} size="sm" className="rounded-full">
            {savingZones ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>

      <div className="bg-card rounded-2xl border border-border divide-y divide-border">
        <Row label="Bike model" value={rider.bike_type ?? "—"} />
        <Row label="NID" value={rider.nid_number ?? "—"} />
        <Row label="Verified" value={rider.verified ? "Yes" : "Pending review"} />
      </div>

      <Button onClick={onSignOut} variant="outline" className="w-full mt-5 rounded-full">
        <LogOut className="w-4 h-4 mr-1.5" /> Sign out
      </Button>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-card border border-border p-3 text-center">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">{label}</div>
      <div className="font-display font-black text-cocoa mt-1 truncate">{value}</div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-4 py-3 flex items-center justify-between text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold text-cocoa truncate max-w-[60%] text-right">{value}</span>
    </div>
  );
}

function RiderOnboard({ onSaved }: { onSaved: () => void }) {
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [vehicle, setVehicle] = useState("bike");
  const [bikeType, setBikeType] = useState("");
  const [nid, setNid] = useState("");
  const [zone, setZone] = useState<string>("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!name.trim() || !phone.trim()) {
      toast.error("Please enter your name and phone");
      return;
    }
    if (!zone) {
      toast.error("Please pick the zone you'll deliver in");
      return;
    }
    if (!nid.trim() || nid.trim().length < 10) {
      toast.error("Please enter a valid NID number");
      return;
    }
    setBusy(true);
    try {
      await upsertRider(user.id, {
        name: name.trim(),
        phone: phone.trim(),
        vehicle,
        bike_type: bikeType.trim() || vehicle,
        nid_number: nid.trim(),
        zone,
        current_area: zone,
        is_online: true,
      });
      toast.success("You're online! 🛵");
      onSaved();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative overflow-hidden">
      {/* HERO */}
      <section className="relative isolate overflow-hidden bg-gradient-to-br from-mango via-turmeric to-mango">
        <div className="absolute inset-0 opacity-40 pointer-events-none [background:radial-gradient(circle_at_20%_20%,oklch(0.97_0.02_85)_0%,transparent_55%),radial-gradient(circle_at_80%_80%,oklch(0.85_0.16_90)_0%,transparent_50%)]" />
        {/* Floating blurred blobs */}
        <div className="absolute -top-24 -left-20 w-72 h-72 rounded-full bg-cream/40 blur-3xl animate-float pointer-events-none" />
        <div className="absolute top-40 -right-24 w-80 h-80 rounded-full bg-leaf/20 blur-3xl animate-float pointer-events-none" style={{ animationDelay: "1.2s" }} />

        <div className="max-w-6xl mx-auto px-5 lg:px-10 pt-10 pb-16 lg:pt-20 lg:pb-28 grid lg:grid-cols-2 gap-10 lg:gap-6 items-center">
          {/* LEFT — copy */}
          <div className="relative z-10 text-cocoa animate-fade-in">
            <div className="inline-flex items-center gap-2 rounded-full bg-cocoa text-cream px-3 py-1.5 text-[11px] font-bold uppercase tracking-widest shadow-lg">
              <Sparkles className="w-3.5 h-3.5 text-mango" />
              Now hiring in Dhaka
            </div>
            <h1 className="mt-5 font-display font-black leading-[0.95] tracking-tight text-[2.5rem] sm:text-6xl lg:text-7xl">
              Become a
              <span className="block mt-1 bg-gradient-to-r from-cocoa via-leaf to-cocoa bg-clip-text text-transparent">
                Ghorer Ranna
              </span>
              <span className="block mt-1">Rider</span>
            </h1>
            <p className="mt-5 text-base sm:text-xl text-cocoa/80 max-w-md font-medium">
              Wear the yellow jersey. Carry home-cooked love across Dhaka. Earn on your own clock.
            </p>

            {/* Stat pills */}
            <div className="mt-7 grid grid-cols-3 gap-3 max-w-md">
              <StatPill icon={<Wallet className="w-4 h-4" />} value="৳40" label="per drop" />
              <StatPill icon={<Clock className="w-4 h-4" />} value="Flex" label="your hours" />
              <StatPill icon={<Heart className="w-4 h-4" />} value="Family" label="not staff" />
            </div>

            <a
              href="#rider-signup"
              className="group mt-8 inline-flex items-center gap-2 rounded-full bg-cocoa text-cream px-7 py-4 font-bold text-base shadow-2xl shadow-cocoa/30 hover:scale-105 active:scale-95 transition-all"
            >
              Start earning today
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </a>
          </div>

          {/* RIGHT — hero image */}
          <div className="relative animate-fade-in" style={{ animationDelay: "0.15s" }}>
            <div className="relative aspect-[4/5] sm:aspect-[3/4] lg:aspect-[4/5] max-w-md mx-auto">
              {/* Glow */}
              <div className="absolute inset-0 -z-10 bg-gradient-to-tr from-turmeric via-mango to-cream rounded-[2.5rem] blur-2xl opacity-70 animate-pulse-slow" />
              {/* Image card */}
              <div className="relative h-full rounded-[2.5rem] overflow-hidden border-4 border-cream shadow-2xl shadow-cocoa/30 bg-cream">
                <img
                  src={riderHero}
                  alt="A smiling Ghorer Ranna rider in a yellow jersey and cap on his bicycle"
                  className="w-full h-full object-cover"
                  width={1080}
                  height={1350}
                />
                {/* Floating badges */}
                <div className="absolute top-4 left-4 bg-cream rounded-2xl px-3 py-2 shadow-xl flex items-center gap-2 animate-float">
                  <div className="w-8 h-8 grid place-items-center rounded-full bg-leaf text-cream">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div className="text-left">
                    <div className="text-[9px] uppercase tracking-widest text-muted-foreground font-bold">Today</div>
                    <div className="text-sm font-display font-black text-cocoa leading-none">12 deliveries</div>
                  </div>
                </div>
                <div className="absolute bottom-4 right-4 bg-cocoa text-cream rounded-2xl px-3 py-2 shadow-xl flex items-center gap-2 animate-float" style={{ animationDelay: "0.6s" }}>
                  <Wallet className="w-5 h-5 text-mango" />
                  <div className="text-left">
                    <div className="text-[9px] uppercase tracking-widest opacity-70 font-bold">Earned</div>
                    <div className="text-sm font-display font-black leading-none">৳ 480</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PERKS STRIP */}
      <section className="bg-cocoa text-cream py-8">
        <div className="max-w-6xl mx-auto px-5 lg:px-10 grid grid-cols-2 md:grid-cols-4 gap-6">
          <Perk Icon={Wallet} title="Daily payouts" desc="Cash in hand, every day" />
          <Perk Icon={Sparkles} title="Free jersey + cap" desc="Brand-new kit on signup" />
          <Perk Icon={Bike} title="Bike or bicycle" desc="Use what you ride" />
          <Perk Icon={Heart} title="Real support" desc="A team that has your back" />
        </div>
      </section>

      {/* SIGN UP FORM */}
      <section id="rider-signup" className="py-14 px-5">
        <div className="max-w-xl mx-auto">
          <div className="text-center mb-7">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-leaf">
              <span className="h-px w-8 bg-leaf" /> Sign up <span className="h-px w-8 bg-leaf" />
            </div>
            <h2 className="mt-3 font-display font-black text-3xl sm:text-4xl text-cocoa">
              Join the family in 60 seconds
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">No bosses. No nonsense. Just real work and real pay.</p>
          </div>

          <div className="relative">
            <div className="absolute -inset-2 bg-gradient-to-br from-turmeric via-mango to-cream rounded-[2rem] blur-xl opacity-60 -z-10" />
            <form
              onSubmit={submit}
              className="bg-background rounded-3xl border-2 border-cocoa/10 p-6 sm:p-8 shadow-xl space-y-4"
            >
              <div>
                <Label className="text-cocoa font-bold">Full name</Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Md. Imran Hossain"
                  className="mt-1.5 h-12 rounded-xl bg-cream/60 border-cocoa/15 focus-visible:ring-turmeric"
                />
              </div>
              <div>
                <Label className="text-cocoa font-bold">Phone number</Label>
                <Input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="mt-1.5 h-12 rounded-xl bg-cream/60 border-cocoa/15 focus-visible:ring-turmeric"
                />
              </div>
              <div>
                <Label className="text-cocoa font-bold">Delivery zone</Label>
                <select
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                  className="mt-1.5 h-12 w-full rounded-xl bg-cream/60 border border-cocoa/15 px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-turmeric"
                >
                  <option value="">Pick a zone…</option>
                  {ZONES.map((z) => (
                    <option key={z} value={z}>{z}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-cocoa font-bold">Vehicle</Label>
                  <select
                    value={vehicle}
                    onChange={(e) => setVehicle(e.target.value)}
                    className="mt-1.5 h-12 w-full rounded-xl bg-cream/60 border border-cocoa/15 px-3 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-turmeric"
                  >
                    <option value="bike">Motorbike</option>
                    <option value="bicycle">Bicycle</option>
                    <option value="scooter">Scooter</option>
                    <option value="walking">Walking deliveries</option>
                  </select>
                </div>
                {vehicle !== "walking" && (
                  <div>
                    <Label className="text-cocoa font-bold">Bike model</Label>
                    <Input
                      value={bikeType}
                      onChange={(e) => setBikeType(e.target.value)}
                      placeholder="e.g. Pulsar 150"
                      className="mt-1.5 h-12 rounded-xl bg-cream/60 border-cocoa/15 focus-visible:ring-turmeric"
                    />
                  </div>
                )}
              </div>
              <div>
                <Label className="text-cocoa font-bold">NID number</Label>
                <Input
                  value={nid}
                  onChange={(e) => setNid(e.target.value)}
                  placeholder="10–17 digit NID"
                  className="mt-1.5 h-12 rounded-xl bg-cream/60 border-cocoa/15 focus-visible:ring-turmeric"
                />
              </div>
              <Button
                disabled={busy}
                className="group w-full bg-cocoa hover:bg-leaf text-cream font-bold rounded-full py-7 text-base shadow-xl shadow-cocoa/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                {busy ? (
                  "Saving…"
                ) : (
                  <span className="inline-flex items-center gap-2">
                    Start delivering
                    <Bike className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                  </span>
                )}
              </Button>
              <p className="text-[11px] text-center text-muted-foreground">
                By signing up you agree to our rider terms · ID verification on first delivery
              </p>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}

const TIER_META: Record<string, { color: string; next?: string; threshold: number }> = {
  Bronze: { color: "bg-amber-700 text-cream", next: "Silver", threshold: 50 },
  Silver: { color: "bg-slate-400 text-cocoa", next: "Gold", threshold: 200 },
  Gold: { color: "bg-turmeric text-cocoa", next: "Platinum", threshold: 500 },
  Platinum: { color: "bg-gradient-to-r from-cocoa to-leaf text-cream", threshold: 500 },
};

function TierBadge({ tier }: { tier: string }) {
  const meta = TIER_META[tier] ?? TIER_META.Bronze;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.color}`}>
      <Trophy className="w-3 h-3" /> {tier}
    </span>
  );
}

function StatPill({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <div className="rounded-2xl bg-cream/80 backdrop-blur border border-cocoa/10 px-3 py-2.5 shadow-sm">
      <div className="flex items-center gap-1.5 text-cocoa">
        {icon}
        <span className="font-display font-black text-lg leading-none">{value}</span>
      </div>
      <div className="text-[10px] uppercase tracking-widest text-cocoa/60 font-bold mt-1">{label}</div>
    </div>
  );
}

function Perk({ Icon, title, desc }: { Icon: React.ComponentType<{ className?: string }>; title: string; desc: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="w-10 h-10 grid place-items-center rounded-xl bg-cream/10 border border-cream/15 text-mango shrink-0">
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <div className="font-display font-bold text-cream">{title}</div>
        <div className="text-xs text-cream/70">{desc}</div>
      </div>
    </div>
  );
}

function RiderJobsView({
  rider,
  available,
  mine,
  onChange,
}: {
  rider: RiderRow;
  available: RiderJob[];
  mine: RiderJob[];
  onChange: () => void;
}) {
  const [otp, setOtp] = useState<Record<string, string>>({});
  const [activeSheetId, setActiveSheetId] = useState<string | null>(null);
  const [acceptedSnapshot, setAcceptedSnapshot] = useState<RiderJob | null>(null);
  // Filter out malformed jobs (missing chef/order embed) so a single bad row can't crash the screen.
  const safeMine = mine.filter((j) => j && j.chef && j.order);
  const safeAvail = available.filter((j) => j && j.chef && j.order);
  // Hide rides the rider deleted; also exclude cancelled ones from active.
  const safeMineVisible = safeMine.filter((j) => !j.rider_hidden_at);
  const active = safeMineVisible.filter((j) => j.status !== "Delivered" && j.status !== "Cancelled");
  const done = safeMineVisible.filter((j) => j.status === "Delivered");
  const sheetJob = activeSheetId
    ? ((acceptedSnapshot && acceptedSnapshot.id === activeSheetId ? acceptedSnapshot : null)
        ?? mine.find((j) => j.id === activeSheetId)
        ?? available.find((j) => j.id === activeSheetId)
        ?? null)
    : null;
  // Auto-close sheet when delivery is done
  useEffect(() => {
    if (activeSheetId && sheetJob && sheetJob.status === "Delivered") {
      setActiveSheetId(null);
      setAcceptedSnapshot(null);
    }
  }, [activeSheetId, sheetJob]);

  // Live GPS tracking — every 3s while online (using watchPosition for smoothness)
  const [gpsErr, setGpsErr] = useState<string | null>(null);
  useEffect(() => {
    if (!rider.is_online) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsErr("GPS unavailable on this device");
      return;
    }
    let cancelled = false;
    let lastPushAt = 0;
    let lastPos: { lat: number; lng: number } | null = null;

    const flush = async () => {
      if (cancelled || !lastPos) return;
      lastPushAt = Date.now();
      const { lat, lng } = lastPos;
      await supabase
        .from("riders")
        .update({ current_lat: lat, current_lng: lng })
        .eq("id", rider.id);
    };

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (cancelled) return;
        setGpsErr(null);
        lastPos = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        // Throttle DB writes to ~every 3s
        if (Date.now() - lastPushAt >= 3000) flush();
      },
      async (e) => {
        setGpsErr(e.message);
        // If permission was denied, force the rider offline — being online requires live GPS.
        if (e.code === 1) {
          await supabase.from("riders").update({ is_online: false }).eq("id", rider.id);
          toast.error("GPS turned off — you've been set offline. Enable location to go online again.");
          onChange();
        }
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 }
    );

    // Safety interval — guarantees a push at least every 3s even if watchPosition is silent
    const t = setInterval(flush, 3000);

    return () => {
      cancelled = true;
      clearInterval(t);
      navigator.geolocation.clearWatch(watchId);
    };
  }, [rider.id, rider.is_online]);

  // New-job sound alert + "taken by another rider" detection
  const seenIds = useRef<Set<string>>(new Set());
  const prevAvailIds = useRef<Set<string>>(new Set());
  const selfAccepted = useRef<Set<string>>(new Set());
  const firstLoad = useRef(true);
  useEffect(() => {
    const currentIds = new Set(available.map((j) => j.id));
    if (firstLoad.current) {
      available.forEach((j) => seenIds.current.add(j.id));
      prevAvailIds.current = currentIds;
      firstLoad.current = false;
      return;
    }
    // Detect rides that vanished because someone else claimed them
    const vanished: string[] = [];
    prevAvailIds.current.forEach((id) => {
      if (!currentIds.has(id) && !selfAccepted.current.has(id)) {
        vanished.push(id);
      }
    });
    if (vanished.length > 0 && rider.is_online) {
      toast.info(
        vanished.length === 1
          ? "Ride was accepted by another rider"
          : `${vanished.length} rides were taken by other riders`,
      );
    }
    selfAccepted.current.clear();
    prevAvailIds.current = currentIds;

    const fresh = available.filter((j) => !seenIds.current.has(j.id));
    if (fresh.length > 0 && rider.is_online) {
      fresh.forEach((j) => seenIds.current.add(j.id));
      try {
        const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(880, ctx.currentTime);
        o.frequency.setValueAtTime(1320, ctx.currentTime + 0.15);
        g.gain.setValueAtTime(0.18, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
        o.connect(g).connect(ctx.destination);
        o.start();
        o.stop(ctx.currentTime + 0.5);
      } catch { /* ignore */ }
      toast.success(`🛵 ${fresh.length} new ride${fresh.length > 1 ? "s" : ""} nearby!`);
    }
  }, [available, rider.is_online]);

  const accept = async (groupId: string) => {
    try {
      const snap = available.find((j) => j.id === groupId) ?? null;
      selfAccepted.current.add(groupId);
      await claimJob(groupId, rider.id);
      if (snap) setAcceptedSnapshot(snap);
      setActiveSheetId(groupId);
      toast.success("Ride accepted — head to the kitchen 🛵");
      onChange();
    } catch (e) {
      selfAccepted.current.delete(groupId);
      toast.error((e as Error).message);
    }
  };

  const deliver = async (j: RiderJob) => {
    const code = (otp[j.id] || "").trim();
    if (!code) return toast.error("Enter the 4-digit OTP from the customer");
    try {
      await completeDelivery(j.id, code, j.delivery_otp ?? "");
      toast.success("Delivered! Great work 🎉");
      setOtp((p) => ({ ...p, [j.id]: "" }));
      onChange();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  // Pick the most relevant destination — prefer precise pinned coords, fall back to area centroid
  const primary = active[0];
  const primaryDest: [number, number] | null = (() => {
    if (!primary) return null;
    if (primary.status === "On the way") {
      const o = primary.order as { address_lat?: number | null; address_lng?: number | null; address_area?: string | null; location?: string };
      if (o.address_lat != null && o.address_lng != null) return [Number(o.address_lat), Number(o.address_lng)];
      return coordsForArea(o.address_area || o.location || "");
    }
    const c = primary.chef as { lat?: number | null; lng?: number | null; area?: string | null };
    if (c.lat != null && c.lng != null) return [Number(c.lat), Number(c.lng)];
    return coordsForArea(c.area || "");
  })();
  const primaryLabel = primary
    ? (primary.status === "On the way" ? primary.order.customer_name : primary.chef.name)
    : undefined;
  const riderPos: [number, number] | null =
    rider.current_lat != null && rider.current_lng != null
      ? [Number(rider.current_lat), Number(rider.current_lng)]
      : null;

  // Load nearby home chefs to show on the map
  const [nearbyChefs, setNearbyChefs] = useState<Array<{ id: string; name: string; area: string | null; pos: [number, number] }>>([]);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data } = await (supabase.from("chefs_public" as any) as any).select("id, name, area").limit(100) as { data: Array<{ id: string; name: string | null; area: string | null }> | null };
      if (cancelled || !data) return;
      const out: Array<{ id: string; name: string; area: string | null; pos: [number, number] }> = [];
      for (const c of data) {
        if (!c.name || c.name.startsWith("DEMO")) continue;
        const base = coordsForArea(c.area);
        if (!base) continue;
        // Small deterministic jitter so chefs in same zone don't fully overlap
        let h = 0;
        for (let i = 0; i < c.id.length; i++) h = (h * 31 + c.id.charCodeAt(i)) | 0;
        const jLat = ((h & 0xff) / 255 - 0.5) * 0.012;
        const jLng = (((h >> 8) & 0xff) / 255 - 0.5) * 0.012;
        out.push({ id: c.id, name: c.name, area: c.area, pos: [base[0] + jLat, base[1] + jLng] });
      }
      setNearbyChefs(out);
    })();
  }, []);

  return (
    <>
      {gpsErr && (
        <div className="mb-3 rounded-xl border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive flex items-center gap-2">
          <MapPin className="w-3.5 h-3.5" /> {gpsErr}
        </div>
      )}

      <section className="mb-5">
        <RiderLiveMap
          riderPos={riderPos}
          destination={primaryDest}
          destinationLabel={primaryLabel}
          destinationKind={primary?.status === "On the way" ? "customer" : "chef"}
          chefs={nearbyChefs}
        />
        {nearbyChefs.length > 0 && (
          <p className="mt-1.5 px-1 text-[11px] text-muted-foreground flex items-center gap-1.5">
            <span className="inline-block w-2 h-2 rounded-full bg-leaf" />
            {nearbyChefs.length} home chef{nearbyChefs.length > 1 ? "s" : ""} near you
          </p>
        )}
      </section>

      <section className="mb-6">
        <h2 className="font-display font-bold text-lg text-cocoa mb-2 flex items-center gap-2">
          <Package className="w-4 h-4" /> Active deliveries ({active.length})
        </h2>
        {active.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground bg-background">
            No active deliveries. Accept a ride below.
          </div>
        ) : (
          <div className="space-y-3">
            {active.map((j) => {
              const chefAny = j.chef as { lat?: number | null; lng?: number | null; area?: string | null; name?: string };
              const orderAny = j.order as { address_lat?: number | null; address_lng?: number | null; address_area?: string | null; location?: string };
              const pickupCoords: [number, number] | null =
                chefAny.lat != null && chefAny.lng != null
                  ? [Number(chefAny.lat), Number(chefAny.lng)]
                  : coordsForArea(j.chef.area);
              const dropCoords: [number, number] | null =
                orderAny.address_lat != null && orderAny.address_lng != null
                  ? [Number(orderAny.address_lat), Number(orderAny.address_lng)]
                  : coordsForArea(j.order.address_area || j.order.location);
              const phase: "pickup" | "dropoff" = j.status === "On the way" ? "dropoff" : "pickup";
              const dest = phase === "pickup" ? pickupCoords : dropCoords;
              const destLabel =
                phase === "pickup"
                  ? `${j.chef.name} · ${j.chef.area}`
                  : `${j.order.customer_name} · ${[j.order.address_house, j.order.address_road, j.order.address_area || j.order.location].filter(Boolean).join(", ")}`;

              return (
                <div key={j.id} className="bg-background rounded-2xl border border-border p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                        ORD-{j.order.id.slice(0, 6).toUpperCase()}
                      </div>
                      <div className="font-display font-bold text-cocoa">
                        {phase === "pickup" ? `Pick up from ${j.chef.name}` : `Deliver to ${j.order.customer_name}`}
                      </div>
                      <div className="text-xs text-muted-foreground flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {phase === "pickup" ? j.chef.area : (j.order.address_area || j.order.location)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <OrderChat
                        groupId={j.id}
                        meId={rider.user_id}
                        meRole="rider"
                        title={`${j.order.customer_name} · ${j.status}`}
                        callPhone={j.order.phone ?? null}
                        callLabel={j.order.customer_name}
                      />
                      <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-leaf text-cream">{j.status}</span>
                    </div>
                  </div>

                  <ul className="text-xs text-cocoa mt-2 space-y-0.5">
                    {j.order_items.map((i) => (
                      <li key={i.id}>{i.qty}× {i.dish_name}</li>
                    ))}
                  </ul>

                  {dest ? (
                    <div className="mt-3">
                      <DeliveryRouteMap
                        destination={dest}
                        destinationLabel={destLabel}
                        destinationKind={phase === "pickup" ? "chef" : "customer"}
                        riderPos={
                          rider.current_lat != null && rider.current_lng != null
                            ? [Number(rider.current_lat), Number(rider.current_lng)]
                            : null
                        }
                      />
                    </div>
                  ) : (
                    <div className="mt-3 rounded-xl border border-dashed border-border p-3 text-xs text-muted-foreground">
                      Map unavailable for this area — follow the address below.
                    </div>
                  )}

                  <div className="mt-3 rounded-xl bg-cream p-3 text-sm">
                    {phase === "pickup" ? (
                      <>
                        <div className="font-semibold text-cocoa">Pickup address</div>
                        <div className="text-xs text-muted-foreground">{j.chef.area}</div>
                      </>
                    ) : (
                      <>
                        <div className="font-semibold text-cocoa">Drop to: {j.order.customer_name}</div>
                        <div className="text-xs text-muted-foreground">
                          {[j.order.address_house, j.order.address_road, j.order.address_area || j.order.location].filter(Boolean).join(", ")}
                          {j.order.address_landmark ? ` (${j.order.address_landmark})` : ""}
                        </div>
                        {j.order.phone && (
                          <a href={`tel:${j.order.phone}`} className="mt-2 inline-flex items-center gap-1 text-leaf font-semibold text-xs">
                            <Phone className="w-3 h-3" /> {j.order.phone}
                          </a>
                        )}
                        {j.order.delivery_method === "cod" && (
                          <div className="mt-2 text-xs font-bold text-cocoa bg-mango/40 inline-block px-2 py-0.5 rounded-full">
                            Collect cash: ৳{j.order.total + j.order.delivery_fee}
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  <div className="mt-3 rounded-xl border border-border bg-background p-2.5 flex items-center justify-between gap-2">
                    <div className="text-xs text-cocoa min-w-0">
                      <div className="font-semibold truncate">Chat with {j.order.customer_name}</div>
                      <div className="text-muted-foreground truncate">Send updates or ask for directions</div>
                    </div>
                    <OrderChat
                      groupId={j.id}
                      meId={rider.user_id}
                      meRole="rider"
                      title={`${j.order.customer_name} · ${j.status}`}
                      callPhone={j.order.phone ?? null}
                      callLabel={j.order.customer_name}
                    />
                  </div>

                  {phase === "pickup" ? (
                    <>
                      <Button
                        onClick={async () => {
                          try {
                            await markPickedUp(j.id);
                            toast.success("Picked up — heading to customer 🛵");
                            onChange();
                          } catch (e) {
                            toast.error((e as Error).message);
                          }
                        }}
                        className="w-full mt-3 bg-leaf hover:bg-cocoa text-cream rounded-full"
                      >
                        <Package className="w-4 h-4 mr-1" /> Arrived at chef — confirm pickup
                      </Button>
                      <RiderCancelClaim groupId={j.id} onDone={onChange} />
                    </>
                  ) : (
                    <div className="mt-3 flex gap-2">
                      <Input
                        value={otp[j.id] ?? ""}
                        onChange={(e) => setOtp((p) => ({ ...p, [j.id]: e.target.value }))}
                        placeholder="4-digit OTP from customer"
                        maxLength={4}
                        className="font-mono tracking-widest"
                      />
                      <Button onClick={() => deliver(j)} className="bg-cocoa text-cream hover:bg-leaf rounded-full whitespace-nowrap">
                        <CheckCircle2 className="w-4 h-4 mr-1" /> Delivered & paid
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section>
        <h2 className="font-display font-bold text-lg text-cocoa mb-2">
          Available rides ({available.length})
        </h2>
        {available.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground bg-background">
            Nothing nearby right now. Stay online — orders pop up live.
          </div>
        ) : (
          <div className="space-y-3">
            {available.map((j) => (
              <div key={j.id} className="bg-background rounded-2xl border border-border p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-display font-bold text-cocoa">{j.chef.name}</div>
                    <div className="text-xs text-muted-foreground flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> {j.chef.area} → {j.order.address_area || j.order.location}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] uppercase tracking-widest text-muted-foreground">Earn</div>
                    <div className="font-display font-black text-leaf">৳{j.order.delivery_fee}</div>
                  </div>
                </div>
                <ul className="text-xs text-muted-foreground mt-2">
                  {j.order_items.map((i) => (
                    <li key={i.id}>{i.qty}× {i.dish_name}</li>
                  ))}
                </ul>
                <Button onClick={() => accept(j.id)} className="w-full mt-3 bg-cocoa hover:bg-leaf text-cream rounded-full">
                  Accept ride
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>

      {done.length > 0 && (
        <section className="mt-6">
          <h2 className="font-display font-bold text-sm text-cocoa mb-2">
            Today's completed ({done.length}) · Earned ৳{done.reduce((s, j) => s + j.order.delivery_fee, 0)}
          </h2>
          <div className="space-y-2">
            {done.map((j) => (
              <div key={j.id} className="bg-background rounded-xl border border-border p-3 flex items-center gap-2 text-xs">
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-cocoa truncate">{j.order.customer_name}</div>
                  <div className="text-muted-foreground">
                    {new Date(j.updated_at).toLocaleDateString()} · ৳{j.order.delivery_fee}
                  </div>
                </div>
                <button
                  type="button"
                  data-testid={`rider-hide-${j.id}`}
                  onClick={async () => {
                    try {
                      await riderHideDeliveryFn({ data: { groupId: j.id } });
                      toast.success("Cleared from your list — earnings record kept");
                      onChange();
                    } catch (e) {
                      toast.error((e as Error).message);
                    }
                  }}
                  className="text-[11px] font-bold text-destructive hover:underline"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <ActiveRideSheet
        job={sheetJob}
        riderPos={riderPos}
        open={!!activeSheetId}
        onOpenChange={(o) => { if (!o) setActiveSheetId(null); }}
        onPickedUp={async () => {
          if (!sheetJob) return;
          try {
            await markPickedUp(sheetJob.id);
            // Optimistically advance snapshot so the sheet flips to drop-off
            // immediately, before the refetch settles.
            setAcceptedSnapshot((prev) =>
              prev && prev.id === sheetJob.id
                ? { ...prev, status: "On the way" as const }
                : { ...sheetJob, status: "On the way" as const },
            );
            toast.success("Picked up — heading to customer 🛵");
            onChange();
          } catch (e) {
            toast.error((e as Error).message);
          }
        }}
      />
    </>
  );
}

function ActiveRideSheet({
  job,
  riderPos,
  open,
  onOpenChange,
  onPickedUp,
}: {
  job: RiderJob | null;
  riderPos: [number, number] | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPickedUp: () => void | Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  if (!job) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" className="rounded-t-3xl p-0 max-h-[88vh] overflow-y-auto" />
      </Sheet>
    );
  }
  const phase: "pickup" | "dropoff" = job.status === "On the way" ? "dropoff" : "pickup";
  const chefAny = job.chef as { lat?: number | null; lng?: number | null; area?: string | null };
  const orderAny = job.order as { address_lat?: number | null; address_lng?: number | null; address_area?: string | null; location?: string };
  const pickupCoords: [number, number] | null =
    chefAny.lat != null && chefAny.lng != null
      ? [Number(chefAny.lat), Number(chefAny.lng)]
      : coordsForArea(job.chef.area);
  const dropCoords: [number, number] | null =
    orderAny.address_lat != null && orderAny.address_lng != null
      ? [Number(orderAny.address_lat), Number(orderAny.address_lng)]
      : coordsForArea(job.order.address_area || job.order.location);
  const dest = phase === "pickup" ? pickupCoords : dropCoords;
  const destLabel =
    phase === "pickup"
      ? `${job.chef.name} · ${job.chef.area}`
      : `${job.order.customer_name} · ${[job.order.address_house, job.order.address_road, job.order.address_area || job.order.location].filter(Boolean).join(", ")}`;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="rounded-t-3xl p-0 max-h-[92vh] overflow-y-auto">
        <div className="px-5 pt-5 pb-3 bg-gradient-to-br from-mango via-primary to-turmeric text-cocoa">
          <SheetHeader>
            <SheetTitle className="text-cocoa font-display font-black text-xl">
              {phase === "pickup" ? "🛵 Head to the kitchen" : "🏠 On the way to customer"}
            </SheetTitle>
            <SheetDescription className="text-cocoa/80">
              {phase === "pickup"
                ? `Pick up from ${job.chef.name} in ${job.chef.area}`
                : `Drop to ${job.order.customer_name}`}
            </SheetDescription>
          </SheetHeader>
          <div className="mt-3 flex items-center gap-2 text-xs">
            <span className="px-2 py-0.5 rounded-full bg-cocoa/15 font-bold">
              ORD-{job.order.id.slice(0, 6).toUpperCase()}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-leaf text-cream font-bold">{job.status}</span>
            <span className="ml-auto font-display font-black">৳{job.order.delivery_fee}</span>
          </div>
        </div>

        <div className="p-4 space-y-4">
          {dest ? (
            <DeliveryRouteMap
              destination={dest}
              destinationLabel={destLabel}
              destinationKind={phase === "pickup" ? "chef" : "customer"}
              riderPos={riderPos}
            />
          ) : (
            <div className="rounded-xl border border-dashed border-border p-3 text-xs text-muted-foreground">
              Map unavailable for this area — follow the address below.
            </div>
          )}

          <div className="rounded-xl bg-cream p-3 text-sm">
            {phase === "pickup" ? (
              <>
                <div className="font-display font-bold text-cocoa">Pickup from {job.chef.name}</div>
                <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> {job.chef.area}
                </div>
              </>
            ) : (
              <>
                <div className="font-display font-bold text-cocoa">Deliver to {job.order.customer_name}</div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  {[job.order.address_house, job.order.address_road, job.order.address_area || job.order.location].filter(Boolean).join(", ")}
                  {job.order.address_landmark ? ` (${job.order.address_landmark})` : ""}
                </div>
                {job.order.phone && (
                  <a href={`tel:${job.order.phone}`} className="mt-2 inline-flex items-center gap-1 text-leaf font-semibold text-xs">
                    <Phone className="w-3 h-3" /> {job.order.phone}
                  </a>
                )}
              </>
            )}
          </div>

          <div className="rounded-xl bg-background border border-border p-3">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-1.5">Order</div>
            <ul className="text-sm text-cocoa space-y-0.5">
              {job.order_items.map((i) => (
                <li key={i.id}>{i.qty}× {i.dish_name}</li>
              ))}
            </ul>
            {job.order.delivery_method === "cod" && (
              <div className="mt-2 text-xs font-bold text-cocoa bg-mango/40 inline-block px-2 py-0.5 rounded-full">
                Collect cash on delivery: ৳{job.order.total + job.order.delivery_fee}
              </div>
            )}
          </div>

          {phase === "pickup" ? (
            <Button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try { await onPickedUp(); } finally { setBusy(false); }
              }}
              className="w-full bg-leaf hover:bg-cocoa text-cream rounded-full h-12 text-base font-bold"
            >
              <Package className="w-5 h-5 mr-1.5" /> Arrived at chef — confirm pickup
            </Button>
          ) : (
            <div className="rounded-xl bg-mango/20 p-3 text-xs text-cocoa text-center">
              Heading to customer. Use the OTP field on the Deliveries list to mark delivered.
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function RiderCancelClaim({ groupId, onDone }: { groupId: string; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (reason.trim().length < 3) {
      toast.error("Please enter a reason (min 3 characters)");
      return;
    }
    setBusy(true);
    try {
      await riderCancelClaimFn({ data: { groupId, reason: reason.trim() } });
      toast.success("Ride cancelled. Chef will reassign.");
      setOpen(false);
      setReason("");
      onDone();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setOpen(true)}
        className="w-full mt-2 rounded-full border-tomato text-tomato hover:bg-tomato/10"
      >
        Cancel this ride
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="rounded-t-3xl">
          <SheetHeader>
            <SheetTitle>Cancel ride?</SheetTitle>
            <SheetDescription>
              You can only cancel before picking up the food. Tell the chef why so they can reassign quickly.
            </SheetDescription>
          </SheetHeader>
          <div className="mt-4 space-y-3">
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              rows={4}
              placeholder="Reason (the chef will see this)"
              className="w-full rounded-xl border border-cocoa/20 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-tomato"
            />
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setOpen(false)} className="flex-1 rounded-full">
                Keep ride
              </Button>
              <Button
                onClick={submit}
                disabled={busy}
                className="flex-1 rounded-full bg-tomato text-cream hover:bg-tomato/90"
              >
                {busy ? "Cancelling…" : "Confirm cancel"}
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
