import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import {
  useMyRider,
  upsertRider,
  useRiderJobs,
  claimJob,
  completeDelivery,
  type RiderJob,
} from "@/lib/data";
import { supabase } from "@/integrations/supabase/client";
import logo from "@/assets/logo.png";
import riderHero from "@/assets/rider-hero.jpg";

export const Route = createFileRoute("/rider")({
  head: () => ({
    meta: [
      { title: "Rider Dashboard — Ghorer Ranna" },
      { name: "description", content: "Accept and deliver home-cooked food orders across Dhaka." },
    ],
  }),
  component: RiderPage,
});

function RiderPage() {
  const { user, loading: authLoading, signOut } = useAuth();
  const navigate = useNavigate();
  const { rider, loading, reload } = useMyRider();

  useEffect(() => {
    if (!authLoading && !user) navigate({ to: "/auth" });
  }, [authLoading, user, navigate]);

  if (authLoading || loading) {
    return <div className="min-h-screen grid place-items-center text-muted-foreground">Loading…</div>;
  }
  if (!user) return null;

  return (
    <div className="min-h-screen bg-cream">
      <header className="sticky top-0 z-30 bg-cocoa/95 backdrop-blur text-cream px-5 py-3 flex items-center justify-between gap-3 border-b border-cream/10">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            aria-label="Back to home"
            className="group inline-flex items-center gap-1.5 rounded-full bg-cream/10 hover:bg-cream/20 border border-cream/20 px-3 py-1.5 text-xs font-semibold transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" strokeWidth={2.5} />
            <span>Back</span>
          </Link>
          <div className="flex items-center gap-2 pl-1">
            <img src={logo} alt="Ghorer Ranna" className="h-7 w-7 rounded-md object-contain" />
            <span className="font-display font-black tracking-tight">Ghorer Ranna · Riders</span>
          </div>
        </div>
        <button onClick={signOut} className="text-xs flex items-center gap-1 opacity-80 hover:opacity-100">
          <LogOut className="w-4 h-4" /> Sign out
        </button>
      </header>

      {!rider ? (
        <RiderOnboard onSaved={reload} />
      ) : (
        <main className="max-w-2xl mx-auto px-4 py-6">
          <RiderJobsView rider={rider} onChange={reload} />
        </main>
      )}
    </div>
  );
}

function RiderOnboard({ onSaved }: { onSaved: () => void }) {
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [vehicle, setVehicle] = useState("bike");
  const [area, setArea] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!name.trim() || !phone.trim()) {
      toast.error("Please enter your name and phone");
      return;
    }
    setBusy(true);
    try {
      await upsertRider(user.id, {
        name: name.trim(),
        phone: phone.trim(),
        vehicle,
        current_area: area.trim() || null,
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
    <div className="bg-background rounded-3xl border border-border p-6">
      <div className="text-center mb-6">
        <div className="text-5xl mb-2">🛵</div>
        <h1 className="font-display font-black text-2xl text-cocoa">Become a Ghorer Ranna rider</h1>
        <p className="text-sm text-muted-foreground mt-1">Earn ৳40 per delivery, work your own hours.</p>
      </div>
      <form onSubmit={submit} className="space-y-3">
        <div>
          <Label>Full name</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Md. Imran Hossain" />
        </div>
        <div>
          <Label>Phone number</Label>
          <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" />
        </div>
        <div>
          <Label>Vehicle</Label>
          <select value={vehicle} onChange={(e) => setVehicle(e.target.value)} className="w-full h-10 rounded-md border border-input bg-transparent px-3 text-sm">
            <option value="bike">Motorbike</option>
            <option value="bicycle">Bicycle</option>
            <option value="cng">CNG / Auto</option>
          </select>
        </div>
        <div>
          <Label>Working area in Dhaka</Label>
          <Input value={area} onChange={(e) => setArea(e.target.value)} placeholder="e.g. Dhanmondi" />
        </div>
        <Button disabled={busy} className="w-full bg-cocoa hover:bg-leaf text-cream font-bold rounded-full py-6">
          {busy ? "Saving…" : "Start delivering"}
        </Button>
      </form>
    </div>
  );
}

function RiderJobsView({ rider, onChange }: { rider: { id: string; user_id: string; is_online: boolean; name: string }; onChange: () => void }) {
  const { available, mine } = useRiderJobs(rider as never);
  const [otp, setOtp] = useState<Record<string, string>>({});
  const active = mine.filter((j) => j.status !== "Delivered");
  const done = mine.filter((j) => j.status === "Delivered");

  const toggleOnline = async () => {
    await supabase.from("riders").update({ is_online: !rider.is_online }).eq("id", rider.id);
    onChange();
    toast(!rider.is_online ? "You're online ✅" : "You're offline");
  };

  const accept = async (groupId: string) => {
    try {
      await claimJob(groupId, rider.id);
      toast.success("Job accepted — head to the kitchen 🛵");
    } catch (e) {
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
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <>
      <div className="flex items-center justify-between mb-4 bg-background rounded-2xl border border-border p-4">
        <div>
          <div className="font-display font-bold text-cocoa">Hi, {rider.name}</div>
          <div className="text-xs text-muted-foreground">{rider.is_online ? "Online and accepting jobs" : "Offline"}</div>
        </div>
        <Button
          onClick={toggleOnline}
          variant={rider.is_online ? "default" : "outline"}
          className={rider.is_online ? "bg-leaf text-cream hover:bg-leaf/90 rounded-full" : "rounded-full"}
        >
          {rider.is_online ? <Power className="w-4 h-4 mr-1.5" /> : <PowerOff className="w-4 h-4 mr-1.5" />}
          {rider.is_online ? "Online" : "Go online"}
        </Button>
      </div>

      <section className="mb-6">
        <h2 className="font-display font-bold text-lg text-cocoa mb-2 flex items-center gap-2">
          <Package className="w-4 h-4" /> Active jobs ({active.length})
        </h2>
        {active.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground bg-background">
            No active deliveries. Accept a job below.
          </div>
        ) : (
          <div className="space-y-3">
            {active.map((j) => (
              <div key={j.id} className="bg-background rounded-2xl border border-border p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                      ORD-{j.order.id.slice(0, 6).toUpperCase()}
                    </div>
                    <div className="font-display font-bold text-cocoa">{j.chef.name}</div>
                    <div className="text-xs text-muted-foreground flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> Pickup: {j.chef.area}
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-leaf text-cream">{j.status}</span>
                </div>
                <ul className="text-xs text-cocoa mt-2 space-y-0.5">
                  {j.order_items.map((i) => (
                    <li key={i.id}>{i.qty}× {i.dish_name}</li>
                  ))}
                </ul>
                <div className="mt-3 rounded-xl bg-cream p-3 text-sm">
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
                </div>
                <div className="mt-3 flex gap-2">
                  <Input
                    value={otp[j.id] ?? ""}
                    onChange={(e) => setOtp((p) => ({ ...p, [j.id]: e.target.value }))}
                    placeholder="4-digit OTP from customer"
                    maxLength={4}
                    className="font-mono tracking-widest"
                  />
                  <Button onClick={() => deliver(j)} className="bg-cocoa text-cream hover:bg-leaf rounded-full whitespace-nowrap">
                    <CheckCircle2 className="w-4 h-4 mr-1" /> Delivered
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="font-display font-bold text-lg text-cocoa mb-2">
          Available jobs ({available.length})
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
                  Accept job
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
        </section>
      )}
    </>
  );
}
