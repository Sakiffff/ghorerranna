import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, MapPin, Smartphone, Copy, Check, Phone, User as UserIcon, Locate } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth";
import { useCart } from "@/lib/cart";
import { placeOrder } from "@/lib/data";
import { getAdminBkash } from "@/server/config.functions";
import { quoteDelivery } from "@/lib/delivery.functions";
import { createSslczSession } from "@/lib/sslcz.functions";
import type { Quote, RiderType } from "@/lib/delivery-pricing";
import { DeliveryQuoteCard } from "@/components/delivery-quote";
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import logoUrl from "@/assets/logo.png";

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

const pinIcon = L.divIcon({
  className: "",
  html: `<div style="position:relative;width:44px;height:54px;filter:drop-shadow(0 8px 14px rgba(0,0,0,0.35))">
    <svg width="44" height="54" viewBox="0 0 44 54" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M22 2C11.5 2 3 10.4 3 20.8c0 13.6 16.4 29.4 18.1 31a1.4 1.4 0 0 0 1.9 0C24.6 50.2 41 34.4 41 20.8 41 10.4 32.5 2 22 2Z" fill="#F09603" stroke="#ffffff" stroke-width="2.5"/>
      <circle cx="22" cy="20" r="11" fill="#ffffff"/>
    </svg>
    <img src="${logoUrl}" alt="" style="position:absolute;top:9px;left:11px;width:22px;height:22px;border-radius:50%;object-fit:contain;pointer-events:none"/>
  </div>`,
  iconSize: [44, 54],
  iconAnchor: [22, 50],
});

function PickerEvents({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function Recenter({ pos }: { pos: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (pos) map.setView(pos, Math.max(map.getZoom(), 15));
  }, [pos, map]);
  return null;
}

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
  const { cart, cartTotal, clear } = useCart();

  const platformFee = cart.length > 0 ? 9 : 0;

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [area, setArea] = useState("");
  const [house, setHouse] = useState("");
  const [road, setRoad] = useState("");
  const [landmark, setLandmark] = useState("");
  const [pin, setPin] = useState<[number, number] | null>(null);
  const [method, setMethod] = useState<"cod" | "bkash" | "ssl">("cod");
  const [trxId, setTrxId] = useState("");
  const [adminBkash, setAdminBkash] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const seededRef = useRef(false);
  const placedRef = useRef(false);

  // Per-chef quotes (sum to total delivery). Keyed by chef_id.
  const [quotes, setQuotes] = useState<Record<string, Quote>>({});
  const [selected, setSelected] = useState<Record<string, RiderType>>({});
  const [quoteLoading, setQuoteLoading] = useState(false);

  // Subtotal per chef (for big-order bonus)
  const chefSubtotals = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of cart) m.set(c.chef.id, (m.get(c.chef.id) ?? 0) + c.dish.price * c.qty);
    return m;
  }, [cart]);

  const uniqueChefs = useMemo(() => {
    const m = new Map<string, { id: string; name: string }>();
    for (const c of cart) m.set(c.chef.id, { id: c.chef.id, name: c.chef.name });
    return Array.from(m.values());
  }, [cart]);

  useEffect(() => {
    if (!pin || uniqueChefs.length === 0) return;
    let cancelled = false;
    setQuoteLoading(true);
    Promise.all(
      uniqueChefs.map((c) =>
        quoteDelivery({
          data: {
            chefId: c.id,
            customerLat: pin[0],
            customerLng: pin[1],
            orderValue: chefSubtotals.get(c.id) ?? 0,
          },
        })
          .then((q) => [c.id, q] as const)
          .catch(() => null),
      ),
    ).then((results) => {
      if (cancelled) return;
      const next: Record<string, Quote> = {};
      const nextSel: Record<string, RiderType> = {};
      for (const r of results)
        if (r) {
          next[r[0]] = r[1];
          // default to cheapest eligible option (already sorted walker→cyclist→scooter)
          const firstEligible = r[1].options.find((o) => o.eligible);
          if (firstEligible) nextSel[r[0]] = firstEligible.type;
        }
      setQuotes(next);
      setSelected((prev) => ({ ...nextSel, ...prev })); // preserve user picks if still valid
      setQuoteLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [pin, uniqueChefs, chefSubtotals]);

  const delivery = useMemo(() => {
    let sum = 0;
    for (const c of uniqueChefs) {
      const q = quotes[c.id];
      if (!q || q.outOfRange) continue;
      const firstEligible = q.options.find((o) => o.eligible);
      const sel = selected[c.id] ?? firstEligible?.type;
      const opt = q.options.find((o) => o.type === sel && o.eligible) ?? firstEligible;
      if (opt) sum += opt.fee;
    }
    return sum;
  }, [quotes, selected, uniqueChefs]);
  const hasOutOfRange = useMemo(() => Object.values(quotes).some((q) => q.outOfRange), [quotes]);
  const grand = cartTotal + delivery + platformFee;

  // Empty cart guard — skip if we just placed the order (cart was cleared on success).
  useEffect(() => {
    if (placedRef.current) return;
    if (cart.length === 0) navigate({ to: "/cart" });
  }, [cart.length, navigate]);

  // Pre-fill name from auth metadata
  useEffect(() => {
    if (!user || seededRef.current) return;
    seededRef.current = true;
    const md = (user.user_metadata ?? {}) as Record<string, string>;
    setName(md.display_name || md.full_name || "");
    setPhone(md.phone || "");
  }, [user]);

  useEffect(() => {
    getAdminBkash().then((r) => setAdminBkash(r.number)).catch(() => {});
  }, []);

  // Show payment-failed/cancelled feedback when returning from gateway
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
    if (hasOutOfRange) return toast.error("One of your chefs is outside service range. Please choose a closer one.");
    if (quoteLoading || Object.keys(quotes).length === 0) return toast.error("Calculating delivery — try again in a moment");
    if (method === "bkash" && trxId.trim().length < 6) return toast.error("Enter your bKash Transaction ID");

    setBusy(true);
    try {
      const locStr = `${house}, Road ${road}, ${area}${landmark ? " (" + landmark + ")" : ""} [${pin[0].toFixed(5)},${pin[1].toFixed(5)}]`;
      // Worst-case expected distance/time across all chef groups for storage.
      const allQuotes = Object.values(quotes);
      const expectedDistanceKm = allQuotes.reduce((m, q) => Math.max(m, q.expectedKm), 0);
      const perGroup: Record<string, { riderType: RiderType; fee: number; etaMin: number }> = {};
      let expectedDurationMin = 0;
      for (const c of uniqueChefs) {
        const q = quotes[c.id];
        if (!q || q.outOfRange) continue;
        const firstEligible = q.options.find((o) => o.eligible);
        const sel = selected[c.id] ?? firstEligible?.type;
        const opt = q.options.find((o) => o.type === sel && o.eligible) ?? firstEligible;
        if (!opt) continue;
        perGroup[c.id] = { riderType: opt.type, fee: opt.fee, etaMin: opt.etaMin };
        if (opt.etaMin > expectedDurationMin) expectedDurationMin = opt.etaMin;
      }

      if (method === "ssl") {
        // Online payment via SSLCommerz — redirect to gateway.
        const session = await createSslczSession({
          data: {
            customerName: name.trim(),
            phone: phone.trim(),
            location: locStr,
            addressArea: area.trim(),
            addressRoad: road.trim(),
            addressHouse: house.trim(),
            addressLandmark: landmark.trim(),
            addressLat: pin[0],
            addressLng: pin[1],
            deliveryFee: delivery,
            expectedDurationMin,
            expectedDistanceKm,
            riderSelections: perGroup,
            items: cart.map((c) => ({ dishId: c.dish.id, chefId: c.chef.id, qty: c.qty })),
            origin: window.location.origin,
          },
        });
        // Cart will be cleared after successful payment via /orders page; clear now to avoid duplicate orders.
        placedRef.current = true;
        clear();
        window.location.href = session.gatewayUrl;
        return;
      }

      await placeOrder({
        customerId: user.id,
        customerName: name.trim(),
        location: locStr,
        trxId: method === "bkash" ? trxId.trim() : "COD",
        deliveryFee: delivery,
        deliveryMethod: method,
        phone: phone.trim(),
        addressArea: area.trim(),
        addressRoad: road.trim(),
        addressHouse: house.trim(),
        addressLandmark: landmark.trim(),
        addressLat: pin[0],
        addressLng: pin[1],
        expectedDurationMin,
        expectedDistanceKm,
        riderSelections: perGroup,
        items: cart.map((c) => ({ dish: c.dish, chef: c.chef, qty: c.qty })),
      });
      placedRef.current = true;
      clear();
      toast.success("Order placed! 🎉 The chef has been notified.");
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
              <div className="text-xs text-muted-foreground mt-0.5">Tap on the map to drop a pin so the rider finds you.</div>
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
            <MapContainer center={center} zoom={pin ? 15 : 12} className="h-full w-full" scrollWheelZoom>
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <PickerEvents onPick={onPickMap} />
              <Recenter pos={pin} />
              {pin && (
                <Marker
                  position={pin}
                  icon={pinIcon}
                  draggable
                  eventHandlers={{
                    dragend: async (e) => {
                      const m = e.target as L.Marker;
                      const ll = m.getLatLng();
                      onPickMap(ll.lat, ll.lng);
                    },
                  }}
                />
              )}
            </MapContainer>
          </div>
          <div className="px-4 py-2 text-[11px] text-muted-foreground border-t border-border/60">
            {pin ? `Pinned: ${pin[0].toFixed(5)}, ${pin[1].toFixed(5)}` : "No location pinned yet"}
          </div>
        </section>

        {/* Payment */}
        <section className="bg-card rounded-2xl border border-border/60 shadow-sm p-4 space-y-3">
          <div className="font-display font-bold text-cocoa">Payment method</div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMethod("cod")}
              className={`rounded-2xl border-2 p-3 text-left transition ${
                method === "cod" ? "border-cocoa bg-cream" : "border-border hover:border-cocoa/50"
              }`}
            >
              <div className="font-display font-bold text-cocoa">💵 Cash on Delivery</div>
              <div className="text-xs text-muted-foreground">Pay the rider when food arrives</div>
            </button>
            <button
              type="button"
              onClick={() => setMethod("ssl")}
              className={`rounded-2xl border-2 p-3 text-left transition ${
                method === "ssl" ? "border-leaf bg-leaf/5" : "border-border hover:border-leaf/50"
              }`}
            >
              <div className="font-display font-bold text-leaf">💳 Pay online</div>
              <div className="text-xs text-muted-foreground">bKash, Nagad, Rocket, Card</div>
            </button>
            <button
              type="button"
              onClick={() => setMethod("bkash")}
              className={`col-span-2 rounded-2xl border-2 p-3 text-left transition ${
                method === "bkash" ? "border-[#E2136E] bg-[#E2136E]/5" : "border-border hover:border-[#E2136E]/50"
              }`}
            >
              <div className="font-display font-bold text-[#E2136E]">bKash (manual / Send Money)</div>
              <div className="text-xs text-muted-foreground">Send to our number and paste TrxID</div>
            </button>
          </div>

          {method === "bkash" && (
            <div className="space-y-2 pt-1">
              <div className="rounded-2xl border border-border bg-cream/60 p-3">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div>
                    <div className="text-xs text-muted-foreground">Send payment to</div>
                    <div className="font-display font-bold text-cocoa">Ghorer Ranna</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">Amount</div>
                    <div className="font-display font-black text-cocoa">৳{grand}</div>
                  </div>
                </div>
                <button
                  onClick={copy}
                  disabled={!adminBkash}
                  className="w-full flex items-center justify-between gap-2 bg-background border border-dashed border-[#E2136E] rounded-xl px-3 py-2 hover:bg-[#E2136E]/5 disabled:opacity-50"
                >
                  <div className="flex items-center gap-2">
                    <Smartphone className="w-4 h-4 text-[#E2136E]" />
                    <span className="font-mono font-bold text-cocoa tracking-wide">{adminBkash || "Loading…"}</span>
                  </div>
                  {copied ? <Check className="w-4 h-4 text-leaf" /> : <Copy className="w-4 h-4 text-muted-foreground" />}
                </button>
                <p className="text-[11px] text-muted-foreground mt-2">Send Money to this bKash, then paste the Transaction ID below.</p>
              </div>
              <div>
                <Label htmlFor="ck-trx" className="text-xs">bKash Transaction ID</Label>
                <Input id="ck-trx" value={trxId} onChange={(e) => setTrxId(e.target.value)} placeholder="e.g. 9F7HX2K3LM" className="font-mono tracking-wider" />
              </div>
            </div>
          )}
        </section>

        {/* Live delivery quote per chef */}
        {pin && (
          <section className="space-y-2">
            {uniqueChefs.map((c) => (
              <DeliveryQuoteCard
                key={c.id}
                quote={quotes[c.id] ?? null}
                loading={quoteLoading}
                chefLabel={uniqueChefs.length > 1 ? c.name : undefined}
                selected={selected[c.id]}
                onSelect={(t) => setSelected((s) => ({ ...s, [c.id]: t }))}
              />
            ))}
          </section>
        )}

        {/* Totals */}
        <section className="bg-card rounded-2xl border border-border/60 shadow-sm p-4 space-y-1.5">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Food subtotal</span>
            <span className="font-semibold text-cocoa">৳{cartTotal}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Delivery {method === "cod" ? "(pay rider)" : ""}</span>
            <span className="font-semibold text-cocoa">{pin ? `৳${delivery}` : "Pin location"}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Platform fee</span>
            <span className="font-semibold text-cocoa">৳{platformFee}</span>
          </div>
          <div className="border-t border-dashed border-border pt-2 mt-1 flex justify-between items-center">
            <span className="font-display font-black text-lg text-cocoa">Grand total</span>
            <span className="font-display font-black text-2xl text-primary">৳{grand}</span>
          </div>
        </section>
      </div>

      {/* Sticky footer CTA */}
      <div className="fixed bottom-0 inset-x-0 z-30 bg-background/95 backdrop-blur-md border-t border-border px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+16px)]">
        <Button
          onClick={submit}
          disabled={busy}
          className={`w-full font-bold rounded-full py-6 text-base text-white ${
            method === "bkash" ? "bg-[#E2136E] hover:bg-[#c5105f]" : method === "ssl" ? "bg-leaf hover:bg-leaf/90" : "bg-cocoa hover:bg-leaf"
          }`}
        >
          {busy
            ? method === "ssl" ? "Redirecting to gateway…" : "Placing order…"
            : method === "cod"
              ? `Confirm & place order · ৳${grand}`
              : method === "ssl"
                ? `Pay online · ৳${grand}`
                : `Confirm payment · ৳${grand}`}
        </Button>
      </div>
    </div>
  );
}
