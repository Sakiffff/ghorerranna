import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "@/integrations/supabase/client";
import { coordsForArea } from "@/lib/zones";
import { PremiumMap } from "@/components/premium-map";
import {
  ChefHat,
  Home as HomeIcon,
  Bike,
  Phone,
  X,
  CircleDot,
  Flame,
  PackageCheck,
  KeyRound,
  Star,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { DBOrder, DBOrderGroup, OrderStatus } from "@/lib/data";
import { ORDER_FLOW } from "@/lib/data";
import { OrderChat } from "@/components/order-chat";
import { useAuth } from "@/lib/auth";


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
  const chefArea = group.chef.area ?? "";
  const customerArea = order.address_area ?? order.location;
  // Prefer precise pinned coordinates; fall back to area centroid
  const chefPos: [number, number] | null =
    group.chef.lat != null && group.chef.lng != null
      ? [Number(group.chef.lat), Number(group.chef.lng)]
      : coordsForArea(chefArea);
  const customerPos: [number, number] | null =
    order.address_lat != null && order.address_lng != null
      ? [Number(order.address_lat), Number(order.address_lng)]
      : coordsForArea(customerArea);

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
        .from("assigned_rider_public" as never)
        .select("current_lat, current_lng")
        .eq("id", group.rider_id!)
        .maybeSingle();
      const row = data as { current_lat?: number | null; current_lng?: number | null } | null;
      if (row?.current_lat != null && row?.current_lng != null) {
        setRiderPos([Number(row.current_lat), Number(row.current_lng)]);
      }
    };
    tick();
    const t = setInterval(tick, 3000);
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

  if (!open) return null;

  // Active destination depends on phase
  const dest = phase === "to-customer" ? customerPos : phase === "to-chef" ? chefPos : null;
  const destLabel =
    phase === "to-customer" ? "Your home" : phase === "to-chef" ? group.chef.name : undefined;

  const currentIdx = ORDER_FLOW.indexOf(group.status);
  const isDelivered = group.status === "Delivered";

  // Lock background scroll while open
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const stopTouch = (e: React.TouchEvent) => e.stopPropagation();

  const sheet = (
    <div
      className="fixed inset-0 z-[80] bg-black/60 animate-fade-in"
      onClick={onClose}
      onTouchStart={stopTouch}
      onTouchMove={stopTouch}
      onTouchEnd={stopTouch}
    >
      <div
        className="absolute bottom-0 left-1/2 -translate-x-1/2 w-full max-w-xl bg-cream rounded-t-3xl shadow-2xl max-h-[92vh] overflow-y-auto animate-dish-slide-up overscroll-contain will-change-transform"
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

        {/* MAP / Illustration */}
        <div className="px-3 pt-3">
          {phase === "to-customer" ? (
            <div className="relative rounded-2xl border border-border h-[300px] overflow-hidden bg-cream">
              {/* Subtle dot field */}
              <div
                className="absolute inset-0 opacity-[0.06]"
                style={{
                  backgroundImage:
                    "radial-gradient(hsl(var(--cocoa)) 1px, transparent 1px)",
                  backgroundSize: "18px 18px",
                }}
              />
              {/* Warm ambient glow */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[420px] h-[220px] rounded-full bg-mango/20 blur-3xl" />

              <div className="relative h-full flex items-center justify-between px-10">
                {/* Rider tile */}
                <div className="flex flex-col items-center gap-3 z-10 animate-track-float">
                  <div className="relative">
                    <div className="absolute inset-0 rounded-2xl bg-mango/50 blur-2xl" />
                    <div className="relative w-20 h-20 rounded-2xl bg-mango grid place-items-center shadow-[0_8px_24px_-8px_hsl(var(--mango)/0.6)] ring-1 ring-cocoa/10">
                      <Bike className="w-10 h-10 text-cocoa" strokeWidth={2} />
                    </div>
                  </div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-cocoa/60">
                    Rider
                  </div>
                </div>

                {/* Continuous flowing stream */}
                <svg
                  viewBox="0 0 200 60"
                  preserveAspectRatio="none"
                  className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[58%] w-[58%] h-24 z-0"
                  aria-hidden
                >
                  {/* Faint guide line */}
                  <path
                    d="M 4 30 Q 100 -6 196 30"
                    fill="none"
                    stroke="hsl(var(--cocoa))"
                    strokeOpacity="0.08"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                  {/* Flowing dot stream — dashed stroke with marching dashoffset */}
                  <path
                    d="M 4 30 Q 100 -6 196 30"
                    fill="none"
                    stroke="hsl(var(--turmeric))"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeDasharray="0.1 9"
                    pathLength="100"
                  >
                    <animate
                      attributeName="stroke-dashoffset"
                      from="0"
                      to="-18"
                      dur="1.4s"
                      repeatCount="indefinite"
                    />
                  </path>
                </svg>

                {/* Home tile */}
                <div className="flex flex-col items-center gap-3 z-10 animate-track-float-delay">
                  <div className="relative">
                    <div className="absolute inset-0 rounded-2xl bg-turmeric/50 blur-2xl" />
                    <div className="relative w-20 h-20 rounded-2xl bg-turmeric grid place-items-center shadow-[0_8px_24px_-8px_hsl(var(--turmeric)/0.6)] ring-1 ring-cocoa/10">
                      <HomeIcon className="w-10 h-10 text-cocoa" strokeWidth={2} />
                    </div>
                  </div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-cocoa/60">
                    Your home
                  </div>
                </div>
              </div>

              {/* Status pill */}
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2">
                <div className="inline-flex items-center gap-2 bg-cocoa text-cream px-4 py-2 rounded-full text-xs font-semibold shadow-lg">
                  <span className="relative flex w-2 h-2">
                    <span className="absolute inset-0 rounded-full bg-mango animate-ping opacity-75" />
                    <span className="relative rounded-full w-2 h-2 bg-mango" />
                  </span>
                  Picked up · on the way to you
                </div>
              </div>
            </div>
          ) : (
            <PremiumMap
              riderPos={phase === "wait" || phase === "done" ? null : riderPos}
              chefPos={chefPos}
              customerPos={customerPos}
              destination={dest}
              destinationLabel={destLabel}
              perspective="customer"
              height={300}
            />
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

          {/* Delivery OTP removed — Pathao now handles drop-off confirmation */}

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
            {(() => {
              const platformFee = 9;
              const discount = Number(order.discount ?? 0);
              const foodTotal = group.subtotal + platformFee - discount;
              return (
                <div className="border-t border-border mt-2 pt-2 space-y-1 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span className="text-cocoa font-semibold">৳{group.subtotal}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Platform fee</span>
                    <span className="text-cocoa font-semibold">৳{platformFee}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Discount</span>
                      <span className="text-leaf font-semibold">-৳{discount}</span>
                    </div>
                  )}
                  <div className="border-t border-dashed border-border pt-2 flex justify-between items-center">
                    <span className="font-display font-black text-cocoa">Food total</span>
                    <span className="font-display font-black text-primary text-lg">৳{foodTotal}</span>
                  </div>
                  <div className="text-[11px] text-muted-foreground italic pt-1">
                    Delivery charges are added separately at handover.
                  </div>
                </div>
              );
            })()}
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



        </div>
      </div>
    </div>
  );

  if (typeof document === "undefined") return sheet;
  return createPortal(sheet, document.body);
}
