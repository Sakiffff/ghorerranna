import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, MapPin, Copy, Check, Phone, User as UserIcon, Locate, Info, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth";
import { useCart } from "@/lib/cart";
import { placeOrder } from "@/lib/data";
import { getAdminBkash } from "@/lib/config.functions";
import { CheckoutMap } from "@/components/checkout-map";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "Confirm payment — Ghorer Ranna" },
      { name: "description", content: "Confirm your details and place your order." },
    ],
  }),
  component: CheckoutPage,
});

const DHAKA: [number, number] = [23.7806, 90.4193];

async function reverseGeocode(lat: number, lng: number): Promise<string> {
  try {
    const r = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=16&addressdetails=1`,
      { headers: { Accept: "application/json" } },
    );
    const d = await r.json();
    const a = d?.address ?? {};
    const area =
      a.suburb || a.neighbourhood || a.quarter || a.city_district || a.town || a.village || a.city || a.county;
    const city = a.city || a.town || a.state || "Dhaka";
    return area ? `${area}, ${city}` : city;
  } catch {
    return "";
  }
}

function CheckoutPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { cart, cartTotal, planItems, planTotal, clear, hydrated: cartHydrated } = useCart();

  const hasAnything = cart.length > 0 || planItems.length > 0;
  const planOnlyItems = planItems.filter(p => p.kind !== "bulk");
  const bulkOnlyItems = planItems.filter(p => p.kind === "bulk");
  const instantFee = cart.length > 0 ? 9 : 0;
  const planFee = planOnlyItems.length > 0 ? 29 : 0;
  const bulkFee = bulkOnlyItems.length > 0 ? 49 : 0;
  const platformFee = instantFee + planFee + bulkFee;


  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [area, setArea] = useState("");
  const [house, setHouse] = useState("");
  const [road, setRoad] = useState("");
  const [landmark, setLandmark] = useState("");
  const [pin, setPin] = useState<[number, number] | null>(null);
  const [trxId, setTrxId] = useState("");
  const [senderNumber, setSenderNumber] = useState("");
  const [adminBkash, setAdminBkash] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const seededRef = useRef(false);
  const placedRef = useRef(false);

  // Subtotal per chef (food)
  const chefSubtotals = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of cart) m.set(c.chef.id, (m.get(c.chef.id) ?? 0) + c.dish.price * c.qty);
    return m;
  }, [cart]);

  const uniqueChefs = useMemo(() => {
    const m = new Map<string, { id: string; name: string; phone: string }>();
    for (const c of cart) m.set(c.chef.id, { id: c.chef.id, name: c.chef.name, phone: c.chef.bkash_number });
    return Array.from(m.values());
  }, [cart]);

  const grand = cartTotal + planTotal + platformFee;

  // Empty cart guard
  useEffect(() => {
    if (placedRef.current) return;
    if (!cartHydrated) return;
    if (!hasAnything) navigate({ to: "/cart" });
  }, [hasAnything, cartHydrated, navigate]);


  // Pre-fill from auth metadata + last-used checkout info from localStorage
  useEffect(() => {
    if (seededRef.current) return;
    seededRef.current = true;
    const md = (user?.user_metadata ?? {}) as Record<string, string>;
    let saved: Partial<{ name: string; phone: string; area: string; house: string; road: string; landmark: string; pin: [number, number]; senderNumber: string }> = {};
    try {
      const raw = typeof window !== "undefined" ? window.localStorage.getItem("gr.checkout.last") : null;
      if (raw) saved = JSON.parse(raw);
    } catch { /* ignore */ }
    setName(saved.name || md.display_name || md.full_name || "");
    setPhone(saved.phone || md.phone || "");
    if (saved.area) setArea(saved.area);
    if (saved.house) setHouse(saved.house);
    if (saved.road) setRoad(saved.road);
    if (saved.landmark) setLandmark(saved.landmark);
    if (saved.pin && Array.isArray(saved.pin) && saved.pin.length === 2) setPin([saved.pin[0], saved.pin[1]]);
    if (saved.senderNumber) setSenderNumber(saved.senderNumber);
  }, [user]);

  // Persist whenever user-entered fields change
  useEffect(() => {
    if (!seededRef.current || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        "gr.checkout.last",
        JSON.stringify({ name, phone, area, house, road, landmark, pin, senderNumber }),
      );
    } catch { /* ignore */ }
  }, [name, phone, area, house, road, landmark, pin, senderNumber]);

  useEffect(() => {
    getAdminBkash().then((r) => setAdminBkash(r.number)).catch(() => {});
  }, []);

  // Payment feedback when returning from gateway
  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const paid = url.searchParams.get("paid");
    if (paid === "0") {
      const reason = url.searchParams.get("reason") ?? "failed";
      toast.error(
        reason === "cancelled"
          ? "Payment cancelled. You can try again."
          : `Payment ${reason}. Please try again.`,
      );
      url.searchParams.delete("paid");
      url.searchParams.delete("reason");
      window.history.replaceState({}, "", url.pathname + (url.search ? `?${url.searchParams}` : ""));
    }
  }, []);

  const detectMyLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.error("Geolocation not available");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setPin([lat, lng]);
        const label = await reverseGeocode(lat, lng);
        if (label && !area) setArea(label);
        setLocating(false);
        toast.success("Location pinned");
      },
      () => {
        setLocating(false);
        toast.error("Couldn't get your location");
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const onPickMap = async (lat: number, lng: number) => {
    setPin([lat, lng]);
    const label = await reverseGeocode(lat, lng);
    if (label && !area) setArea(label);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(adminBkash.replace(/[^0-9]/g, ""));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };

  const submit = async () => {
    if (!user) {
      navigate({ to: "/auth" });
      return;
    }
    if (!name.trim()) return toast.error("Please enter your name");
    if (!/^01[0-9]{9}$/.test(phone.trim())) return toast.error("Enter a valid 11-digit Bangladeshi mobile number");
    if (!area.trim()) return toast.error("Please enter your area");
    if (!house.trim()) return toast.error("House/flat is required");
    if (!road.trim()) return toast.error("Road number is required");
    if (!pin) return toast.error("Please pin your location on the map");
    if (!/^01[0-9]{9}$/.test(senderNumber.trim())) return toast.error("Enter the bKash number you sent from");
    if (trxId.trim().length < 6) return toast.error("Enter your bKash Transaction ID (TrxID)");

    setBusy(true);
    try {
      const locStr = `${house}, Road ${road}, ${area}${landmark ? " (" + landmark + ")" : ""} [${pin[0].toFixed(5)},${pin[1].toFixed(5)}]`;

      if (cart.length > 0) {
        await placeOrder({
          customerId: user.id,
          customerName: name.trim(),
          location: locStr,
          trxId: trxId.trim(),
          bkashSenderNumber: senderNumber.trim(),
          deliveryFee: 0,
          deliveryMethod: "bkash",
          phone: phone.trim(),
          addressArea: area.trim(),
          addressRoad: road.trim(),
          addressHouse: house.trim(),
          addressLandmark: landmark.trim(),
          addressLat: pin[0],
          addressLng: pin[1],
          items: cart.map((c) => ({ dish: c.dish, chef: c.chef, qty: c.qty })),
        });
      }

      if (planItems.length > 0) {
        const start = new Date(); start.setHours(0, 0, 0, 0);
        const startStr = start.toISOString().slice(0, 10);
        const nowIso = new Date().toISOString();
        const rows = planItems.map((p) => {
          const end = new Date(start.getTime() + (p.durationDays - 1) * 86400000);
          const isBulk = p.kind === "bulk";
          return {
            customer_id: user.id,
            chef_id: p.chefId,
            // plan_id has an FK to chef_meal_plans, so bulk items (which aren't meal plans)
            // must store null here. We tag the title so chefs/admins can see it's a bulk order.
            plan_id: isBulk ? null : p.planId,
            plan_title: isBulk ? `[Bulk order] ${p.title}` : p.title,
            plan_description: p.description,
            price_total: p.priceTotal,
            duration_days: p.durationDays,
            start_date: startStr,
            end_date: end.toISOString().slice(0, 10),
            delivery_address: locStr,
            contact_phone: phone.trim(),
            contact_bkash: senderNumber.trim(),
            address_lat: pin[0],
            address_lng: pin[1],
            auto_renew: p.autoRenew,
            preferred_time: p.preferredTime,
            preferred_days: p.preferredDays,
            notes: p.notes,
            bkash_sender_number: senderNumber.trim(),
            bkash_trx_id: trxId.trim(),
            payment_status: "submitted",
            payment_submitted_at: nowIso,
            status: "pending",
          };
        });

        const { error: planErr } = await supabase.from("daily_meal_orders").insert(rows);
        if (planErr) throw planErr;
      }

      placedRef.current = true;
      clear();
      toast.success("Order submitted! Awaiting payment verification by admin.");
      navigate({ to: "/orders" });

    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const center = useMemo<[number, number]>(() => pin ?? DHAKA, [pin]);

  return (
    <div className="min-h-screen bg-background pb-32">
      {/* Header */}
      <div className="sticky top-0 z-20 bg-gradient-to-b from-primary via-mango to-turmeric px-5 pt-6 pb-6 text-cocoa">
        <div className="flex items-center justify-between">
          <button
            onClick={() => navigate({ to: "/cart" })}
            className="w-10 h-10 grid place-items-center rounded-full bg-cream/40 backdrop-blur-sm hover:bg-cream/60 transition"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="font-display text-xl font-black tracking-tight">Confirm payment</h1>
          <div className="w-10" />
        </div>
      </div>

      <div className="px-5 -mt-3 space-y-4">
        {/* Contact */}
        <section className="bg-card rounded-2xl border border-border/60 shadow-sm p-4 space-y-3">
          <div className="font-display font-bold text-cocoa flex items-center gap-2">
            <UserIcon className="w-4 h-4 text-leaf" /> Your info
          </div>
          <div>
            <Label htmlFor="ck-name" className="text-xs">Full name</Label>
            <Input id="ck-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Rafiq Ahmed" maxLength={80} />
          </div>
          <div>
            <Label htmlFor="ck-phone" className="text-xs flex items-center gap-1.5"><Phone className="w-3 h-3" /> Mobile</Label>
            <Input id="ck-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" inputMode="numeric" maxLength={11} />
          </div>
        </section>

        {/* Address */}
        <section className="bg-card rounded-2xl border border-border/60 shadow-sm p-4 space-y-3">
          <div className="font-display font-bold text-cocoa flex items-center gap-2">
            <MapPin className="w-4 h-4 text-leaf" /> Delivery address
          </div>
          <div>
            <Label htmlFor="ck-area" className="text-xs">Area / Neighborhood</Label>
            <Input id="ck-area" value={area} onChange={(e) => setArea(e.target.value)} placeholder="Dhanmondi, Dhaka" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label htmlFor="ck-house" className="text-xs">House/Flat</Label>
              <Input id="ck-house" value={house} onChange={(e) => setHouse(e.target.value)} placeholder="Flat 4B, House 12" />
            </div>
            <div>
              <Label htmlFor="ck-road" className="text-xs">Road</Label>
              <Input id="ck-road" value={road} onChange={(e) => setRoad(e.target.value)} placeholder="5/A" />
            </div>
          </div>
          <div>
            <Label htmlFor="ck-land" className="text-xs">Landmark (optional)</Label>
            <Input id="ck-land" value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder="Near Star Kabab" />
          </div>
        </section>

        {/* Map */}
        <section className="bg-card rounded-2xl border border-border/60 shadow-sm overflow-hidden">
          <div className="px-4 pt-4 pb-3 flex items-center justify-between">
            <div>
              <div className="font-display font-bold text-cocoa flex items-center gap-2">
                <MapPin className="w-4 h-4 text-leaf" /> Pin your exact location
              </div>
              <div className="text-xs text-muted-foreground mt-0.5">Tap on the map to drop a pin so the chef knows where to deliver.</div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={detectMyLocation}
              disabled={locating}
              className="gap-1.5 rounded-full"
            >
              <Locate className="w-3.5 h-3.5" /> {locating ? "Locating…" : "Use GPS"}
            </Button>
          </div>
          <div className="h-[260px] w-full">
            <CheckoutMap center={center} pin={pin} onPickMap={onPickMap} />
          </div>
          <div className="px-4 py-2 text-[11px] text-muted-foreground border-t border-border/60">
            {pin ? `Pinned: ${pin[0].toFixed(5)}, ${pin[1].toFixed(5)}` : "No location pinned yet"}
          </div>
          <div className="px-4 pb-3 pt-1 border-t border-border/60 bg-cream/30">
            <div className="text-[10px] uppercase tracking-wider font-bold text-leaf mb-1">
              Location shown like this to chef
            </div>
            <div className="text-[11px] text-cocoa font-mono leading-relaxed break-words bg-white rounded-md border border-border/60 px-2 py-1.5">
              {(house || road || area || landmark || pin)
                ? `${house || "[house]"}, Road ${road || "[road]"}, ${area || "[area]"}${landmark ? " (" + landmark + ")" : ""}${pin ? ` [${pin[0].toFixed(5)},${pin[1].toFixed(5)}]` : ""}`
                : "Fill the address fields and pin your location to preview"}
            </div>
            <div className="text-[10px] text-muted-foreground mt-1">Double-check before submitting — this is exactly what the chef will see.</div>
          </div>
        </section>

        {/* Payment — Manual bKash */}
        <section className="bg-card rounded-2xl border border-border/60 shadow-sm p-4 space-y-3">
          <div className="font-display font-bold text-cocoa">Pay with bKash</div>

          <div className="rounded-2xl bg-[#E2136E] text-white p-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-white text-[#E2136E] font-display font-black flex items-center justify-center text-lg shrink-0">
                bK
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs opacity-90 uppercase tracking-wider font-bold">Send Money to</div>
                <div className="font-display font-black text-2xl tracking-wide">{adminBkash || "01XXXXXXXXX"}</div>
              </div>
              <button
                type="button"
                onClick={copy}
                className="bg-white/20 hover:bg-white/30 rounded-full p-2 transition"
                aria-label="Copy number"
              >
                {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
              </button>
            </div>
            <div className="mt-3 bg-white/10 rounded-xl p-3 text-xs space-y-1">
              <div className="font-bold">How to pay:</div>
              <ol className="list-decimal list-inside space-y-0.5 opacity-90">
                <li>Open bKash app → tap <b>Send Money</b></li>
                <li>Send <b>৳{grand}</b> to <b>{adminBkash || "01XXXXXXXXX"}</b></li>
                <li>Copy the TrxID from the confirmation SMS</li>
                <li>Paste it below and submit your order</li>
              </ol>
            </div>
          </div>

          <div>
            <Label htmlFor="ck-sender" className="text-xs">Your bKash number (sender)</Label>
            <Input
              id="ck-sender"
              value={senderNumber}
              onChange={(e) => setSenderNumber(e.target.value)}
              placeholder="01XXXXXXXXX"
              inputMode="numeric"
              maxLength={11}
            />
          </div>
          <div>
            <Label htmlFor="ck-trx" className="text-xs">bKash Transaction ID (TrxID)</Label>
            <Input
              id="ck-trx"
              value={trxId}
              onChange={(e) => setTrxId(e.target.value.toUpperCase())}
              placeholder="e.g. 9A7B2K8X4Z"
              maxLength={32}
            />
          </div>

          <div className="flex items-start gap-2 text-[11px] text-muted-foreground bg-cream/40 rounded-lg p-2">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>Your order stays on hold until our team confirms the payment (usually within minutes).</span>
          </div>
        </section>

        {/* Delivery handled by chef */}
        <section className="rounded-2xl border border-amber-300/60 bg-amber-50 p-4 space-y-3">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm text-cocoa">
              <div className="font-display font-bold mb-0.5">Delivery charge is separate</div>
              <p className="text-xs leading-relaxed text-cocoa/80">
                The amount below covers only your food + platform fee. Delivery is arranged
                directly between you and the chef — the charge is set or negotiated by the chef
                and paid separately to them on delivery.
              </p>
            </div>
          </div>
          <div className="space-y-2">
            {uniqueChefs.map((c) => (
              <a
                key={c.id}
                href={c.phone ? `tel:${c.phone}` : undefined}
                className={`flex items-center justify-between gap-3 rounded-xl bg-white border border-amber-200 px-3 py-2.5 transition ${c.phone ? "hover:bg-amber-50/60 active:scale-[0.99]" : ""}`}
              >
                <div className="min-w-0">
                  <div className="text-[11px] uppercase tracking-wide text-amber-700 font-bold">Call chef</div>
                  <div className="font-display font-bold text-cocoa truncate">{c.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {c.phone ? "to know their delivery charge" : "phone number not available yet"}
                  </div>
                </div>
                <div className="shrink-0 w-10 h-10 rounded-full bg-leaf text-white grid place-items-center shadow-sm">
                  <Phone className="w-4 h-4" />
                </div>
              </a>
            ))}
          </div>
        </section>

        {/* Totals */}
        <section className="bg-card rounded-2xl border border-border/60 shadow-sm p-4 space-y-1.5">
          {cart.length > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Food subtotal</span>
              <span className="font-semibold text-cocoa">৳{cartTotal}</span>
            </div>
          )}
          {planOnlyItems.length > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">30 day plans ({planOnlyItems.length})</span>
              <span className="font-semibold text-cocoa">৳{planOnlyItems.reduce((s,p)=>s+p.priceTotal,0).toLocaleString()}</span>
            </div>
          )}
          {bulkOnlyItems.length > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Bulk orders ({bulkOnlyItems.length})</span>
              <span className="font-semibold text-cocoa">৳{bulkOnlyItems.reduce((s,p)=>s+p.priceTotal,0).toLocaleString()}</span>
            </div>
          )}

          {instantFee > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Platform fee · instant</span>
              <span className="font-semibold text-cocoa">৳{instantFee}</span>
            </div>
          )}
          {planFee > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Platform fee · 30 day plan</span>
              <span className="font-semibold text-cocoa">৳{planFee}</span>
            </div>
          )}
          {bulkFee > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Platform fee · bulk order</span>
              <span className="font-semibold text-cocoa">৳{bulkFee}</span>
            </div>
          )}

          <div className="border-t border-dashed border-border pt-2 mt-1 flex justify-between items-center">
            <span className="font-display font-black text-lg text-cocoa">Pay now</span>
            <span className="font-display font-black text-2xl text-primary">৳{grand}</span>
          </div>
          <div className="text-[11px] text-muted-foreground pt-1">+ delivery charge paid directly to the chef</div>
        </section>
      </div>

      {/* Sticky footer CTA */}
      <div className="fixed bottom-0 inset-x-0 z-30 bg-background/95 backdrop-blur-md border-t border-border px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+16px)]">
        <Button
          onClick={submit}
          disabled={busy}
          className="w-full font-bold rounded-full py-6 text-base text-white bg-[#E2136E] hover:bg-[#c5105f]"
        >
          {busy ? "Submitting…" : `I've Paid ৳${grand} — Submit Order`}
        </Button>
      </div>
    </div>
  );
}
