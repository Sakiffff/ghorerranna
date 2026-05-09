import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { useMyOrders, fetchMyReviewedGroups, type DBOrder, type DBOrderGroup } from "@/lib/data";
import { useCart } from "@/lib/cart";
import type { DishWithChef } from "@/lib/types";
import { ClipboardList, MapPin, Navigation, Star, RotateCcw, X, Calendar, ChefHat, ArrowLeft, ShoppingBag, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusTimeline, STATUS_META } from "@/components/order-tracking";
import { LiveTrackingSheet } from "@/components/live-tracking-sheet";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

async function reorderToCart(
  order: DBOrder,
  addToCart: (d: DishWithChef, qty?: number) => boolean,
): Promise<number> {
  const items = order.order_groups.flatMap((g) => g.order_items);
  const dishIds = Array.from(new Set(items.map((i) => i.dish_id).filter((x): x is string => !!x)));
  if (dishIds.length === 0) {
    toast.error("These items are no longer available");
    return 0;
  }
  const { data, error } = await supabase
    .from("dishes")
    .select("*, chef:chefs!inner(*)")
    .in("id", dishIds)
    .eq("is_available", true);
  if (error || !data) {
    toast.error("Couldn't load items. Try again.");
    return 0;
  }
  const map = new Map<string, DishWithChef>();
  for (const d of data as unknown as DishWithChef[]) map.set(d.id, d);
  let added = 0;
  let skipped = 0;
  for (const it of items) {
    const dish = it.dish_id ? map.get(it.dish_id) : null;
    if (!dish) {
      skipped++;
      continue;
    }
    if (addToCart(dish, it.qty)) added++;
    else skipped++;
  }
  if (added === 0) {
    toast.error("None of these items are available right now");
  } else if (skipped > 0) {
    toast.message(`${added} item${added > 1 ? "s" : ""} added · ${skipped} unavailable`);
  }
  return added;
}

function OrdersSkeleton() {
  return (
    <div className="space-y-4">
      {[0, 1].map((i) => (
        <div key={i} className="rounded-2xl border border-border bg-cream p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-2">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-44" />
            </div>
            <Skeleton className="h-5 w-16" />
          </div>
          <div className="mt-3 rounded-xl bg-background border border-border p-3 space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-10 w-full mt-2" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function OrdersPanel() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { orders, loading: ordersLoading } = useMyOrders();
  const [reviewedGroups, setReviewedGroups] = useState<Set<string>>(new Set());
  const [tracking, setTracking] = useState<{ order: DBOrder; group: DBOrderGroup } | null>(null);
  const [reviewing, setReviewing] = useState<{ order: DBOrder; group: DBOrderGroup } | null>(null);
  const [details, setDetails] = useState<{ order: DBOrder; group: DBOrderGroup } | null>(null);

  const handleReorder = async (order: DBOrder) => {
    const added = await reorderToCart(order, addToCart);
    if (added > 0) {
      setDetails(null);
      navigate({ to: "/cart" });
    }
  };

  useEffect(() => {
    if (user) fetchMyReviewedGroups(user.id).then(setReviewedGroups);
  }, [user, orders.length]);

  // Keep tracking sheet in sync with realtime updates
  useEffect(() => {
    if (!tracking) return;
    const fresh = orders.find((o) => o.id === tracking.order.id);
    const g = fresh?.order_groups.find((g) => g.id === tracking.group.id);
    if (fresh && g) setTracking({ order: fresh, group: g });
  }, [orders, tracking?.group.id, tracking?.order.id]);

  const showSkeleton = (authLoading && !user) || (!!user && ordersLoading && orders.length === 0);

  return (
    <div className="px-5 pt-6 pb-24">
      <h1 className="font-display text-3xl font-black text-cocoa flex items-center gap-2 mb-5">
        <ClipboardList className="w-6 h-6" /> My orders
      </h1>

      {showSkeleton ? (
        <OrdersSkeleton />
      ) : orders.length === 0 ? (
        <div className="mt-10 text-center text-muted-foreground rounded-3xl bg-cream border border-border py-16 px-4">
          <div className="mx-auto mb-3 w-16 h-16 rounded-2xl bg-gradient-to-br from-mango/30 to-turmeric/20 grid place-items-center">
            <ClipboardList className="w-8 h-8 text-primary" strokeWidth={2.2} />
          </div>
          <div className="font-semibold text-cocoa">No orders yet</div>
          <p className="text-sm mt-1">Place your first order to track it live here.</p>
          <Button onClick={() => navigate({ to: "/" })} className="mt-5 rounded-full bg-cocoa text-cream hover:bg-leaf">
            Browse home chefs
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((o) => {
            const allDelivered = o.order_groups.every((g) => g.status === "Delivered");
            if (allDelivered) {
              return (
                <DeliveredOrderCard
                  key={o.id}
                  order={o}
                  onView={(g) => setDetails({ order: o, group: g })}
                  onReorder={() => navigate({ to: "/" })}
                />
              );
            }
            return (
              <div key={o.id} className="rounded-2xl border border-border bg-cream p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                      ORD-{o.id.slice(0, 6).toUpperCase()}
                    </div>
                    <div className="font-display font-bold text-cocoa">{o.customer_name}</div>
                    <div className="text-xs text-muted-foreground flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> {o.location}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-display font-black text-cocoa">৳{o.total + o.delivery_fee}</div>
                    <div className="text-[10px] text-muted-foreground">
                      {new Date(o.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </div>
                  </div>
                </div>

                <div className="mt-3 space-y-3">
                  {o.order_groups.map((g) => {
                    const canReview = g.status === "Delivered" && !reviewedGroups.has(g.id);
                    const isLive = g.status !== "Delivered";
                    return (
                      <div key={g.id} className="rounded-xl bg-background border border-border p-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-semibold text-cocoa text-sm">{g.chef.name}</div>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${STATUS_META[g.status].tone}`}>
                            {g.status}
                          </span>
                        </div>
                        <ul className="text-xs text-muted-foreground mt-1 space-y-0.5">
                          {g.order_items.map((i) => (
                            <li key={i.id}>{i.qty}× {i.dish_name}</li>
                          ))}
                        </ul>
                        <StatusTimeline status={g.status} />
                        <div className="flex gap-2 mt-3">
                          {isLive && (
                            <Button
                              onClick={() => setTracking({ order: o, group: g })}
                              className="flex-1 h-10 rounded-full bg-cocoa text-cream hover:bg-leaf font-bold text-sm"
                            >
                              <Navigation className="w-4 h-4 mr-1.5" /> Live track
                            </Button>
                          )}
                          {canReview && (
                            <Button
                              onClick={() => setReviewing({ order: o, group: g })}
                              className="flex-1 h-10 rounded-full bg-gradient-to-r from-mango to-turmeric text-cocoa font-bold text-sm"
                            >
                              <Star className="w-4 h-4 mr-1.5 fill-cocoa" /> Rate
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tracking && (
        <LiveTrackingSheet
          open={!!tracking}
          order={tracking.order}
          group={tracking.group}
          onClose={() => setTracking(null)}
          onRate={() => setReviewing(tracking)}
        />
      )}

      {reviewing && (
        <SimpleReviewDialog
          group={reviewing.group}
          onClose={(done) => {
            setReviewing(null);
            if (done && reviewing) {
              setReviewedGroups((p) => new Set(p).add(reviewing.group.id));
            }
          }}
        />
      )}

      {details && (
        <DeliveredDetailsSheet
          order={details.order}
          group={details.group}
          onClose={() => setDetails(null)}
          onReorder={() => {
            setDetails(null);
            navigate({ to: "/" });
          }}
        />
      )}
    </div>
  );
}

function DeliveredOrderCard({
  order,
  onView,
  onReorder,
}: {
  order: DBOrder;
  onView: (group: DBOrderGroup) => void;
  onReorder: () => void;
}) {
  // Use the first delivered group as the primary chef summary
  const primary = order.order_groups[0];
  const dt = new Date(order.created_at);
  const dateLabel = dt.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
  const timeLabel = dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <button
      type="button"
      onClick={() => onView(primary)}
      className="w-full text-left rounded-2xl border border-turmeric/40 bg-gradient-to-br from-turmeric/15 via-mango/10 to-cream p-4 active:scale-[0.99] transition-transform"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full bg-turmeric text-cocoa">
            <span className="w-1.5 h-1.5 rounded-full bg-cocoa" /> Delivered
          </span>
          <div className="mt-2 font-display font-bold text-cocoa truncate flex items-center gap-1.5">
            <ChefHat className="w-4 h-4 shrink-0" /> {primary?.chef.name ?? "Kitchen"}
          </div>
          <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5">
            <Calendar className="w-3 h-3" /> {dateLabel} · {timeLabel}
          </div>
        </div>
        <div
          role="button"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation();
            onReorder();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.stopPropagation();
              onReorder();
            }
          }}
          className="shrink-0 inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-cocoa text-cream text-xs font-bold hover:bg-leaf transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Re-order
        </div>
      </div>
    </button>
  );
}

function DeliveredDetailsSheet({
  order,
  group,
  onClose,
  onReorder,
}: {
  order: DBOrder;
  group: DBOrderGroup;
  onClose: () => void;
  onReorder: () => void;
}) {
  const dt = new Date(order.created_at);
  const dateLabel = dt.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const timeLabel = dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const items = order.order_groups.flatMap((g) => g.order_items.map((i) => ({ ...i, _chef: g.chef.name })));
  const itemsTotal = items.reduce((s, i) => s + i.price * i.qty, 0);

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/60 flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="bg-background w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl p-5 max-h-[85vh] overflow-y-auto animate-in slide-in-from-bottom duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full bg-turmeric text-cocoa">
              <span className="w-1.5 h-1.5 rounded-full bg-cocoa" /> Delivered
            </span>
            <h3 className="font-display font-bold text-xl text-cocoa mt-2">Order details</h3>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground mt-0.5">
              ORD-{order.id.slice(0, 6).toUpperCase()}
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full grid place-items-center bg-cream hover:bg-border text-cocoa"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 rounded-2xl bg-cream border border-border p-3 space-y-2">
          <div className="flex items-center gap-2 text-sm text-cocoa">
            <ChefHat className="w-4 h-4 text-primary" />
            <span className="font-semibold">{group.chef.name}</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Calendar className="w-3.5 h-3.5" /> {dateLabel} · {timeLabel}
          </div>
          <div className="flex items-start gap-2 text-xs text-muted-foreground">
            <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {order.location}
          </div>
        </div>

        <div className="mt-4">
          <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-2">Items</div>
          <ul className="space-y-2">
            {items.map((i) => (
              <li
                key={i.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-background border border-border px-3 py-2.5"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-cocoa truncate">
                    {i.qty}× {i.dish_name}
                  </div>
                  <div className="text-[11px] text-muted-foreground truncate">{i._chef}</div>
                </div>
                <div className="text-sm font-bold text-cocoa shrink-0">৳{i.price * i.qty}</div>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-4 rounded-2xl bg-cream border border-border p-3 text-sm space-y-1">
          <div className="flex justify-between text-muted-foreground">
            <span>Items</span>
            <span>৳{itemsTotal}</span>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <span>Delivery</span>
            <span>৳{order.delivery_fee}</span>
          </div>
          {order.discount > 0 && (
            <div className="flex justify-between text-leaf">
              <span>Discount</span>
              <span>−৳{order.discount}</span>
            </div>
          )}
          <div className="flex justify-between font-display font-black text-cocoa text-base pt-1 border-t border-border mt-1">
            <span>Total</span>
            <span>৳{order.total + order.delivery_fee - (order.discount || 0)}</span>
          </div>
        </div>

        <Button
          onClick={onReorder}
          className="w-full mt-5 h-12 rounded-full bg-cocoa text-cream hover:bg-leaf font-bold"
        >
          <RotateCcw className="w-4 h-4 mr-2" /> Re-order
        </Button>
      </div>
    </div>
  );
}

function SimpleReviewDialog({ group, onClose }: { group: DBOrderGroup; onClose: (done: boolean) => void }) {
  const { user } = useAuth();
  const [step, setStep] = useState<"chef" | "rider">("chef");
  const [chefRating, setChefRating] = useState(5);
  const [chefComment, setChefComment] = useState("");
  const [riderRating, setRiderRating] = useState(5);
  const [riderComment, setRiderComment] = useState("");
  const [busy, setBusy] = useState(false);
  const hasRider = !!group.rider_id;

  const submit = async () => {
    if (!user) return;
    setBusy(true);
    if (step === "chef") {
      const { error } = await supabase.from("reviews").insert({
        group_id: group.id,
        customer_id: user.id,
        chef_id: group.chef_id,
        rating: chefRating,
        comment: chefComment.trim() || null,
      });
      setBusy(false);
      if (error) return toast.error(error.message);
      if (hasRider) return setStep("rider");
      toast.success("Thanks for the review! ⭐");
      onClose(true);
    } else {
      const { error } = await supabase.from("rider_reviews").insert({
        group_id: group.id,
        customer_id: user.id,
        rider_id: group.rider_id!,
        rating: riderRating,
        comment: riderComment.trim() || null,
      });
      setBusy(false);
      if (error) return toast.error(error.message);
      toast.success("Thanks for both reviews! ⭐");
      onClose(true);
    }
  };

  const isChef = step === "chef";
  const rating = isChef ? chefRating : riderRating;
  const setRating = isChef ? setChefRating : setRiderRating;
  const comment = isChef ? chefComment : riderComment;
  const setComment = isChef ? setChefComment : setRiderComment;

  return (
    <div className="fixed inset-0 z-[90] bg-black/60 grid place-items-center p-4" onClick={() => onClose(false)}>
      <div className="bg-background rounded-3xl p-6 max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="font-display font-bold text-xl text-cocoa">
            {isChef ? `Rate ${group.chef.name}` : `Rate ${group.rider?.name ?? "your rider"}`}
          </h3>
          {hasRider && <span className="text-[10px] font-bold text-muted-foreground">{isChef ? "1/2" : "2/2"}</span>}
        </div>
        <p className="text-sm text-muted-foreground mt-1">{isChef ? "How was your meal?" : "How was the delivery?"}</p>
        <div className="flex gap-2 my-4 justify-center">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} onClick={() => setRating(n)} className="transition hover:scale-110">
              <Star className={`w-8 h-8 ${n <= rating ? "fill-turmeric text-turmeric" : "text-border"}`} />
            </button>
          ))}
        </div>
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Optional comment…"
          className="w-full rounded-xl border border-border bg-cream p-3 text-sm min-h-[80px] outline-none focus:border-primary"
          maxLength={500}
        />
        <div className="flex gap-2 mt-4">
          <Button variant="outline" className="flex-1 rounded-full" onClick={() => onClose(false)}>
            {isChef ? "Cancel" : "Skip"}
          </Button>
          <Button onClick={submit} disabled={busy} className="flex-1 bg-cocoa hover:bg-leaf text-cream rounded-full">
            {busy ? "Submitting…" : isChef ? (hasRider ? "Next →" : "Submit") : "Submit"}
          </Button>
        </div>
      </div>
    </div>
  );
}
