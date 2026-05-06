import { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, Marker, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { supabase } from "@/integrations/supabase/client";
import { coordsForArea } from "@/lib/zones";
import { getRoute, haversineKm, formatEta, type Route as RouteData } from "@/lib/routing";
import {
  ChefHat,
  Home as HomeIcon,
  Bike,
  Clock,
  Phone,
  MessageCircle,
  X,
  CircleDot,
  Flame,
  PackageCheck,
  KeyRound,
  CheckCircle2,
  Star,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { DBOrder, DBOrderGroup, OrderStatus } from "@/lib/data";
import { ORDER_FLOW } from "@/lib/data";
import { OrderChat } from "@/components/order-chat";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";

const chefIcon = L.divIcon({
  className: "",
  html: `<div style="width:36px;height:36px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:oklch(0.55 0.14 145);border:3px solid #fff;box-shadow:0 4px 10px rgba(0,0,0,0.35);display:grid;place-items:center"><span style="transform:rotate(45deg);color:#fff;font-weight:900">🍳</span></div>`,
  iconSize: [36, 36],
  iconAnchor: [18, 36],
});
const homeIcon = L.divIcon({
  className: "",
  html: `<div style="width:36px;height:36px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:oklch(0.42 0.05 60);border:3px solid #fff;box-shadow:0 4px 10px rgba(0,0,0,0.35);display:grid;place-items:center"><span style="transform:rotate(45deg);color:#fff;font-weight:900">🏠</span></div>`,
  iconSize: [36, 36],
  iconAnchor: [18, 36],
});
const riderIcon = L.divIcon({
  className: "",
  html: `<div style="position:relative">
    <div style="position:absolute;inset:-12px;border-radius:50%;background:rgba(245,158,11,0.25);animation:pulse-ring 1.6s ease-out infinite"></div>
    <div style="width:38px;height:38px;border-radius:50%;background:oklch(0.62 0.16 50);border:3px solid #fff;box-shadow:0 4px 10px rgba(0,0,0,0.4);display:grid;place-items:center;font-size:20px">🛵</div>
  </div>
  <style>@keyframes pulse-ring{0%{transform:scale(0.6);opacity:0.9}100%{transform:scale(1.8);opacity:0}}</style>`,
  iconSize: [38, 38],
  iconAnchor: [19, 19],
});

function FitAll({ pts }: { pts: [number, number][] }) {
  const map = useMap();
  useEffect(() => {
    if (pts.length === 0) return;
    if (pts.length === 1) {
      map.setView(pts[0], 15);
    } else {
      map.fitBounds(pts as L.LatLngBoundsExpression, { padding: [40, 40], maxZoom: 16 });
    }
  }, [pts, map]);
  return null;
}

const STATUS_STAGES: { key: OrderStatus; label: string; icon: typeof CircleDot }[] = [
  { key: "Placed", label: "Order placed", icon: CircleDot },
  { key: "Cooking", label: "Cooking", icon: Flame },
  { key: "On the way", label: "On the way", icon: Bike },
  { key: "Delivered", label: "Delivered", icon: PackageCheck },
];

export function LiveTrackingSheet({
  order,
  group,
  open,
  onClose,
  onRate,
}: {
  order: DBOrder;
  group: DBOrderGroup;
  open: boolean;
  onClose: () => void;
  onRate: () => void;
}) {
  const { user } = useAuth();
  const [riderPos, setRiderPos] = useState<[number, number] | null>(
    group.rider?.current_lat != null && group.rider?.current_lng != null
      ? [Number(group.rider.current_lat), Number(group.rider.current_lng)]
      : null,
  );
  const [route, setRoute] = useState<RouteData | null>(null);

  const chefArea = group.chef.area ?? "";
  const customerArea = order.address_area ?? order.location;
  const chefPos = useMemo(() => coordsForArea(chefArea), [chefArea]);
  const customerPos = useMemo(() => coordsForArea(customerArea), [customerArea]);

  const phase: "wait" | "to-chef" | "to-customer" | "done" =
    group.status === "Delivered"
      ? "done"
      : group.status === "On the way"
      ? "to-customer"
      : group.rider_id
      ? "to-chef"
      : "wait";

  // Subscribe to live rider position
  useEffect(() => {
    if (!open || !group.rider_id) return;
    const tick = async () => {
      const { data } = await supabase
        .from("riders")
        .select("current_lat, current_lng")
        .eq("id", group.rider_id!)
        .maybeSingle();
      if (data?.current_lat != null && data?.current_lng != null) {
        setRiderPos([Number(data.current_lat), Number(data.current_lng)]);
      }
    };
    tick();
    const t = setInterval(tick, 8000);
    const ch = supabase
      .channel(`track-rider-${group.rider_id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "riders", filter: `id=eq.${group.rider_id}` },
        (payload) => {
          const r = payload.new as { current_lat?: number; current_lng?: number };
          if (r.current_lat != null && r.current_lng != null) {
            setRiderPos([Number(r.current_lat), Number(r.current_lng)]);
          }
        },
      )
      .subscribe();
    return () => {
      clearInterval(t);
      supabase.removeChannel(ch);
    };
  }, [open, group.rider_id]);

  // Compute live route + ETA
  const dest =
    phase === "to-customer" ? customerPos : phase === "to-chef" ? chefPos : null;

  useEffect(() => {
    if (!open || !riderPos || !dest) {
      setRoute(null);
      return;
    }
    let cancelled = false;
    getRoute(riderPos, dest).then((r) => {
      if (!cancelled) setRoute(r);
    });
    return () => {
      cancelled = true;
    };
  }, [open, riderPos, dest]);

  if (!open) return null;

  const fallbackKm = riderPos && dest ? haversineKm(riderPos, dest) : null;
  const etaMin =
    route?.durationMin ??
    (fallbackKm != null ? (fallbackKm / 22) * 60 : null); // 22 km/h fallback
  const distKm = route?.distanceKm ?? fallbackKm;

  const allPoints: [number, number][] = [
    ...(chefPos && phase !== "to-customer" ? [chefPos] : []),
    ...(customerPos ? [customerPos] : []),
    ...(riderPos ? [riderPos] : []),
  ];

  const currentIdx = ORDER_FLOW.indexOf(group.status);
  const isDelivered = group.status === "Delivered";

  return (
    <div className="fixed inset-0 z-[80] bg-black/60 animate-fade-in" onClick={onClose}>
      <div
        className="absolute bottom-0 left-1/2 -translate-x-1/2 w-full max-w-xl bg-cream rounded-t-3xl shadow-2xl max-h-[92vh] overflow-y-auto animate-dish-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 bg-cream/95 backdrop-blur border-b border-border px-4 py-3 flex items-center justify-between">
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">
              ORD-{order.id.slice(0, 6).toUpperCase()}
            </div>
            <div className="font-display font-black text-cocoa text-base truncate">
              {group.chef.name}
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 grid place-items-center rounded-full bg-cocoa/5 hover:bg-cocoa/10 transition"
            aria-label="Close"
          >
            <X className="w-4 h-4 text-cocoa" />
          </button>
        </div>

        {/* MAP */}
        <div className="relative h-[280px] w-full bg-cream">
          {(chefPos || customerPos) ? (
            <MapContainer
              center={(riderPos ?? customerPos ?? chefPos)!}
              zoom={14}
              className="h-full w-full"
              scrollWheelZoom={false}
            >
              <TileLayer
                attribution="&copy; OpenStreetMap"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {chefPos && phase !== "to-customer" && (
                <Marker position={chefPos} icon={chefIcon} />
              )}
              {customerPos && <Marker position={customerPos} icon={homeIcon} />}
              {riderPos && phase !== "done" && phase !== "wait" && (
                <Marker position={riderPos} icon={riderIcon} />
              )}
              {route && route.coords.length > 1 && (
                <Polyline
                  positions={route.coords}
                  pathOptions={{
                    color: phase === "to-customer" ? "#f59e0b" : "#16a34a",
                    weight: 5,
                    opacity: 0.85,
                  }}
                />
              )}
              {!route && riderPos && dest && (
                <Polyline
                  positions={[riderPos, dest]}
                  pathOptions={{
                    color: phase === "to-customer" ? "#f59e0b" : "#16a34a",
                    weight: 4,
                    dashArray: "8 8",
                  }}
                />
              )}
              <FitAll pts={allPoints} />
            </MapContainer>
          ) : (
            <div className="h-full grid place-items-center text-sm text-muted-foreground">
              Map unavailable for this area
            </div>
          )}

          {/* ETA badge */}
          {etaMin != null && phase !== "done" && phase !== "wait" && (
            <div className="absolute top-3 left-3 bg-cocoa text-cream px-3 py-2 rounded-full shadow-lg flex items-center gap-2 text-sm font-bold">
              <Clock className="w-4 h-4 text-mango" />
              <span>{formatEta(etaMin)}</span>
              {distKm != null && (
                <span className="text-cream/70 text-xs font-mono">· {distKm.toFixed(1)} km</span>
              )}
            </div>
          )}
        </div>

        {/* Status */}
        <div className="px-4 py-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display font-black text-cocoa text-lg">
              {phase === "done"
                ? "Delivered!"
                : phase === "to-customer"
                ? `${group.rider?.name ?? "Rider"} is on the way`
                : phase === "to-chef"
                ? `${group.rider?.name ?? "Rider"} is heading to the kitchen`
                : group.status === "Cooking"
                ? "Your food is being prepared"
                : "Order placed"}
            </h3>
          </div>

          {/* Stages */}
          <div className="grid grid-cols-4 gap-1 mb-4">
            {STATUS_STAGES.map((s, i) => {
              const reached = i <= currentIdx;
              const isCurrent = i === currentIdx;
              const Icon = s.icon;
              return (
                <div key={s.key} className="flex flex-col items-center text-center">
                  <div
                    className={`w-9 h-9 rounded-full grid place-items-center transition ${
                      reached
                        ? isCurrent
                          ? "bg-leaf text-cream ring-4 ring-leaf/20 animate-pulse"
                          : "bg-leaf text-cream"
                        : "bg-cream border border-border text-muted-foreground"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className={`text-[10px] mt-1 font-semibold ${reached ? "text-cocoa" : "text-muted-foreground"}`}>
                    {s.label}
                  </div>
                </div>
              );
            })}
          </div>

          {/* OTP for delivery */}
          {phase === "to-customer" && group.delivery_otp && (
            <div className="rounded-2xl bg-gradient-to-br from-mango to-turmeric p-4 mb-3">
              <div className="text-[10px] uppercase tracking-widest font-bold text-cocoa flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" /> Show this code to your rider
              </div>
              <div className="font-display font-black text-cocoa text-4xl tracking-[0.4em] mt-1">
                {group.delivery_otp}
              </div>
              <div className="text-[11px] text-cocoa/80 mt-1">
                The rider needs this 4-digit code before handing over the food.
              </div>
            </div>
          )}

          {/* Rider card */}
          {group.rider && phase !== "done" && (
            <div className="rounded-2xl bg-card border border-border p-3 flex items-center gap-3 mb-3">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-mango to-primary grid place-items-center text-cocoa font-display font-black text-lg shrink-0">
                {group.rider.name.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-display font-bold text-cocoa truncate">
                  {group.rider.name}
                </div>
                <div className="text-[11px] text-muted-foreground flex items-center gap-1">
                  <Bike className="w-3 h-3" /> {group.rider.vehicle}
                  <span className="ml-1 inline-flex items-center gap-0.5">
                    <Star className="w-3 h-3 fill-turmeric text-turmeric" />
                    {Number(group.rider.rating ?? 5).toFixed(1)}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {group.rider.phone && (
                  <a
                    href={`tel:${group.rider.phone}`}
                    className="w-10 h-10 grid place-items-center rounded-full bg-leaf text-cream hover:bg-cocoa transition"
                    aria-label="Call rider"
                  >
                    <Phone className="w-4 h-4" />
                  </a>
                )}
                {user && (
                  <OrderChat
                    groupId={group.id}
                    meId={user.id}
                    meRole="customer"
                    title={`${group.rider.name} · ${group.status}`}
                    callPhone={group.rider.phone ?? null}
                    callLabel={group.rider.name}
                  />
                )}
              </div>
            </div>
          )}

          {/* Chef contact */}
          <div className="rounded-2xl bg-card border border-border p-3 flex items-center gap-3 mb-3">
            <div className="w-12 h-12 rounded-2xl bg-leaf/15 text-leaf grid place-items-center shrink-0">
              <ChefHat className="w-6 h-6" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">
                Your home chef
              </div>
              <div className="font-display font-bold text-cocoa truncate">
                {group.chef.name}
              </div>
            </div>
            {group.chef.bkash_number && (
              <a
                href={`tel:${group.chef.bkash_number}`}
                className="w-10 h-10 grid place-items-center rounded-full bg-cocoa text-cream hover:bg-leaf transition shrink-0"
                aria-label="Call chef"
              >
                <Phone className="w-4 h-4" />
              </a>
            )}
          </div>

          {/* Items */}
          <div className="rounded-2xl bg-card border border-border p-3 mb-3">
            <div className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground mb-2">
              Your order
            </div>
            <ul className="space-y-1 text-sm">
              {group.order_items.map((i) => (
                <li key={i.id} className="flex justify-between">
                  <span className="text-cocoa">
                    {i.qty}× {i.dish_name}
                  </span>
                  <span className="text-muted-foreground">৳{i.qty * i.price}</span>
                </li>
              ))}
            </ul>
            <div className="border-t border-border mt-2 pt-2 flex justify-between text-sm">
              <span className="font-semibold text-cocoa">Subtotal</span>
              <span className="font-display font-black text-cocoa">৳{group.subtotal}</span>
            </div>
          </div>

          {/* Address */}
          <div className="rounded-2xl bg-card border border-border p-3 mb-4 flex gap-3">
            <HomeIcon className="w-5 h-5 text-leaf shrink-0 mt-0.5" />
            <div className="text-sm min-w-0">
              <div className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">
                Delivering to
              </div>
              <div className="text-cocoa truncate">
                {[order.address_house, order.address_road, order.address_area || order.location]
                  .filter(Boolean)
                  .join(", ")}
              </div>
              {order.address_landmark && (
                <div className="text-xs text-muted-foreground">({order.address_landmark})</div>
              )}
            </div>
          </div>

          {/* Action when delivered */}
          {isDelivered && (
            <Button
              onClick={() => {
                onClose();
                setTimeout(onRate, 200);
              }}
              className="w-full h-12 rounded-full bg-gradient-to-r from-mango to-turmeric text-cocoa font-bold hover:opacity-90"
            >
              <Star className="w-4 h-4 mr-1.5 fill-cocoa" /> Rate your food & rider
            </Button>
          )}

          {!isDelivered && phase === "wait" && (
            <div className="rounded-xl bg-mango/20 border border-mango/40 p-3 text-xs text-cocoa">
              Looking for a rider — you'll be notified the second one accepts.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
