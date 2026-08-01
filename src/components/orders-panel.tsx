import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useAuth } from "@/lib/auth";
import { useMyOrders, fetchMyReviewedGroups, normalizeOrderStatus, type DBOrder, type DBOrderGroup } from "@/lib/data";
import { useCart } from "@/lib/cart";
import type { DishWithChef } from "@/lib/types";
import {
  ClipboardList,
  MapPin,
  Navigation,
  Star,
  RotateCcw,
  X,
  Calendar,
  ChefHat,
  ArrowLeft,
  ShoppingBag,
  Receipt,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusTimeline, getStatusMeta } from "@/components/order-tracking";
import { LiveTrackingSheet } from "@/components/live-tracking-sheet";
import { MyPlanOrders } from "@/components/my-plan-orders";
import { MyDiscoverOrders } from "@/components/discover-orders-list";
import { supabase } from "@/integrations/supabase/client";
import { deleteMyOrderFn } from "@/lib/orders-delete.functions";
import { customerMarkReceivedFn } from "@/lib/orders-receive.functions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
  const { data: dishData, error: dishError } = await supabase
    .from("dishes")
    .select("*")
    .in("id", dishIds)
    .eq("is_available", true);
  if (dishError || !dishData) {
    toast.error("Couldn't load items. Try again.");
    return 0;
  }
  const chefIds = Array.from(new Set((dishData as Array<{ chef_id?: string | null }>).map((d) => d.chef_id).filter((id): id is string => !!id)));
  const { data: chefData, error: chefError } = chefIds.length
    ? await (supabase.from("chefs_public" as any) as any).select("*").in("id", chefIds)
    : { data: [], error: null };
  if (chefError) {
    toast.error("Couldn't load kitchens. Try again.");
    return 0;
  }
  const chefById = new Map<string, Record<string, unknown>>(
    ((chefData ?? []) as Array<Record<string, unknown>>).flatMap((c) => (typeof c.id === "string" ? [[c.id, c]] : [])),
  );
  const map = new Map<string, DishWithChef>();
  for (const d of dishData as Array<Record<string, unknown>>) {
    const chef = chefById.get(String(d.chef_id ?? ""));
    if (typeof d.id === "string" && chef) map.set(d.id, { ...d, chef } as unknown as DishWithChef);
  }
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
  const { orders, loading: ordersLoading, reload } = useMyOrders();
  const [reviewedGroups, setReviewedGroups] = useState<Set<string>>(new Set());
  const [reviewedLoaded, setReviewedLoaded] = useState(false);
  const [tracking, setTracking] = useState<{ order: DBOrder; group: DBOrderGroup } | null>(null);
  const [reviewing, setReviewing] = useState<{ order: DBOrder; group: DBOrderGroup } | null>(null);
  const [details, setDetails] = useState<{ order: DBOrder; group: DBOrderGroup } | null>(null);
  const [deleting, setDeleting] = useState<DBOrder | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [expandedBill, setExpandedBill] = useState<Set<string>>(new Set());
  const toggleBill = (id: string) =>
    setExpandedBill((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const handleReorder = async (order: DBOrder) => {
    const added = await reorderToCart(order, addToCart);
    if (added > 0) {
      setDetails(null);
      navigate({ to: "/cart" });
    }
  };

  const markGroupReceived = async (groupId: string, refetch: () => void) => {
    try {
      await customerMarkReceivedFn({ data: { groupId } });
      toast.success("Marked as received — enjoy your meal!");
      refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't mark as received");
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await deleteMyOrderFn({ data: { orderId: deleting.id } });
      toast.success("Order deleted");
      setDetails(null);
      setDeleting(null);
      reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't delete order");
    } finally {
      setDeleteBusy(false);
    }
  };

  useEffect(() => {
    if (!user) {
      setReviewedGroups(new Set());
      setReviewedLoaded(true);
      return;
    }
    setReviewedLoaded(false);
    fetchMyReviewedGroups(user.id).then((s) => {
      setReviewedGroups(s);
      setReviewedLoaded(true);
    });
  }, [user, orders.length]);

  // Keep tracking sheet in sync with realtime updates
  useEffect(() => {
    if (!tracking) return;
    const fresh = orders.find((o) => o.id === tracking.order.id);
    const g = fresh?.order_groups.find((g) => g.id === tracking.group.id);
    if (fresh && g) setTracking({ order: fresh, group: g });
  }, [orders, tracking?.group.id, tracking?.order.id]);

  const showSkeleton =
    (authLoading && !user) ||
    (!!user && ordersLoading && orders.length === 0) ||
    (!!user && !reviewedLoaded);

  return (
    <div className="px-5 pt-6 pb-24">
      <h1 className="font-display text-3xl font-black text-cocoa flex items-center gap-2 mb-5">
        <ClipboardList className="w-6 h-6" /> My orders
      </h1>

      <MyDiscoverOrders />

      <MyPlanOrders />

      {showSkeleton ? (
        <OrdersSkeleton />
      ) : orders.length === 0 ? (
        <div className="mt-10 text-center text-muted-foreground rounded-3xl bg-cream border border-border py-16 px-4">
          <div className="mx-auto mb-3 w-16 h-16 rounded-2xl bg-gradient-to-br from-mango/30 to-turmeric/20 grid place-items-center">
            <ClipboardList className="w-8 h-8 text-primary" strokeWidth={2.2} />
          </div>
          <div className="font-semibold text-cocoa">No orders yet</div>
          <p className="text-sm mt-1">Place your first order to track it live here.</p>
          <Button
            onClick={() => navigate({ to: "/" })}
            className="mt-5 rounded-full bg-cocoa text-cream hover:bg-leaf"
          >
            Browse home chefs
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((o) => {
            const allDelivered = o.order_groups.length > 0 && o.order_groups.every((g) => normalizeOrderStatus(g.status) === "Delivered");
            if (allDelivered) {
              const primary = o.order_groups[0];
              const canReviewPrimary = primary && !reviewedGroups.has(primary.id);
              return (
                <DeliveredOrderCard
                  key={o.id}
                  order={o}
                  canReview={!!canReviewPrimary}
                  onView={(g) => setDetails({ order: o, group: g })}
                  onReorder={() => handleReorder(o)}
                  onDelete={() => setDeleting(o)}
                  onRate={() => primary && setReviewing({ order: o, group: primary })}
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
                  <div className="text-right flex flex-col items-end gap-1">
                    <button
                      type="button"
                      onClick={() => toggleBill(o.id)}
                      className="font-display font-black text-cocoa hover:text-leaf inline-flex items-center gap-1"
                      aria-expanded={expandedBill.has(o.id)}
                      aria-label="Show payment breakdown"
                      data-testid={`bill-toggle-${o.id}`}
                    >
                      ৳{o.total + (o.platform_fee ?? 0)}
                      <span className="text-[10px] font-bold text-muted-foreground">{expandedBill.has(o.id) ? "▲" : "▼"}</span>
                    </button>
                    <div className="text-[10px] text-muted-foreground">
                      {new Date(o.created_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleting(o)}
                      className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-destructive hover:underline"
                      aria-label="Delete order"
                    >
                      <Trash2 className="w-3 h-3" /> Delete
                    </button>
                  </div>
                </div>
                {expandedBill.has(o.id) && (
                  <div
                    className="mt-3 rounded-xl bg-background border border-border p-3 text-xs space-y-1"
                    data-testid={`bill-breakdown-${o.id}`}
                  >
                    <div className="flex justify-between text-muted-foreground">
                      <span>Food subtotal</span>
                      <span data-testid={`bill-food-${o.id}`}>৳{o.total}</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>Platform fee</span>
                      <span data-testid={`bill-platform-${o.id}`}>৳{o.platform_fee ?? 0}</span>
                    </div>
                    {o.discount > 0 && (
                      <div className="flex justify-between text-leaf">
                        <span>Discount</span>
                        <span>−৳{o.discount}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-display font-black text-cocoa pt-1.5 border-t border-border">
                      <span>You paid us</span>
                      <span data-testid={`bill-total-${o.id}`}>
                        ৳{o.total + (o.platform_fee ?? 0) - (o.discount || 0)}
                      </span>
                    </div>
                    <div className="text-[10px] text-muted-foreground pt-1">
                      Delivery is arranged directly with the chef and not included here.
                    </div>
                  </div>
                )}


                <div className="mt-3 space-y-3">
                  {o.order_groups.map((g) => {
                    const status = normalizeOrderStatus(g.status);
                    const canReview = status === "Delivered" && !reviewedGroups.has(g.id);
                    const isLive = status !== "Delivered" && status !== "Cancelled";
                    const isCancelled = status === "Cancelled";
                    const statusMeta = getStatusMeta(status);
                    return (
                      <div key={g.id} className="rounded-xl bg-background border border-border p-3" data-testid={`customer-group-${g.id}`}>
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-semibold text-cocoa text-sm">{g.chef.name}</div>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${statusMeta.tone}`}
                          >
                            {status}
                          </span>
                        </div>
                        <ul className="text-xs text-muted-foreground mt-1 space-y-0.5">
                          {g.order_items.map((i) => (
                            <li key={i.id}>
                              {i.qty}× {i.dish_name}
                            </li>
                          ))}
                        </ul>
                        {isCancelled ? (
                          <div
                            data-testid="customer-cancellation-message"
                            className="mt-2 rounded-lg bg-destructive/10 border border-destructive/30 px-3 py-2 text-[12px] text-cocoa"
                          >
                            <div className="font-bold text-destructive">Your order has been cancelled by the chef.</div>
                            {g.cancellation_reason && (
                              <div className="mt-1">They left a message: <span className="italic">"{g.cancellation_reason}"</span></div>
                            )}
                          </div>
                        ) : (
                          <StatusTimeline status={status} />
                        )}
                        <div className="flex gap-2 mt-3">
                          {isLive && (
                            <Button
                              onClick={() => setTracking({ order: o, group: g })}
                              className="flex-1 h-10 rounded-full bg-cocoa text-cream hover:bg-leaf font-bold text-sm"
                            >
                              <Navigation className="w-4 h-4 mr-1.5" /> Live track
                            </Button>
                          )}
                          {status === "On the way" && (
                            <Button
                              onClick={() => markGroupReceived(g.id, reload)}
                              data-testid={`customer-received-${g.id}`}
                              className="flex-1 h-10 rounded-full bg-leaf hover:bg-cocoa text-cream font-bold text-sm"
                            >
                              I have received ✓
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
          onReorder={() => handleReorder(details.order)}
          onDelete={() => setDeleting(details.order)}
        />
      )}

      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && !deleteBusy && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this order?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the order, its items, chats and any reviews you left.
              This action can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteBusy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteBusy}
              onClick={(e) => {
                e.preventDefault();
                confirmDelete();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteBusy ? "Deleting…" : "Delete order"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function DeliveredOrderCard({
  order,
  canReview,
  onView,
  onReorder,
  onDelete,
  onRate,
}: {
  order: DBOrder;
  canReview: boolean;
  onView: (group: DBOrderGroup) => void;
  onReorder: () => void;
  onDelete: () => void;
  onRate: () => void;
}) {
  // Use the first delivered group as the primary chef summary
  const primary = order.order_groups[0];
  const dt = new Date(order.created_at);
  const dateLabel = dt.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
  const timeLabel = dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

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
      <div className="mt-3 flex gap-2" onClick={stop}>
        {canReview && (
          <div
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              onRate();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.stopPropagation();
                onRate();
              }
            }}
            className="flex-1 inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-full bg-gradient-to-r from-mango to-turmeric text-cocoa text-xs font-bold cursor-pointer"
          >
            <Star className="w-3.5 h-3.5 fill-cocoa" /> Rate the chef
          </div>
        )}
        <div
          role="button"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.stopPropagation();
              onDelete();
            }
          }}
          className="shrink-0 inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-full bg-background border border-border text-destructive text-xs font-bold hover:bg-destructive/10 cursor-pointer"
          aria-label="Delete order"
        >
          <Trash2 className="w-3.5 h-3.5" /> Delete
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
  onDelete,
}: {
  order: DBOrder;
  group: DBOrderGroup;
  onClose: () => void;
  onReorder: () => void | Promise<void>;
  onDelete: () => void;
}) {
  const dt = new Date(order.created_at);
  const dateLabel = dt.toLocaleDateString([], {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const timeLabel = dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const items = order.order_groups.flatMap((g) =>
    g.order_items.map((i) => ({ ...i, _chef: g.chef.name })),
  );
  

  const contentRef = useRef<HTMLDivElement | null>(null);
  const closing = useRef(false);
  const [busy, setBusy] = useState(false);
  const closeSmoothly = () => {
    if (closing.current) return;
    closing.current = true;
    const el = contentRef.current;
    let finished = false;
    const finishClose = () => {
      if (finished) return;
      finished = true;
      onClose();
      closing.current = false;
    };
    if (!el) {
      finishClose();
      return;
    }
    const h = el.offsetHeight || window.innerHeight;
    el.getAnimations().forEach((animation) => animation.cancel());
    el.animate(
      [
        { transform: "translate3d(-50%, 0, 0)", opacity: 1 },
        { transform: `translate3d(-50%, ${h + 32}px, 0)`, opacity: 1 },
      ],
      { duration: 340, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" },
    ).onfinish = finishClose;
    window.setTimeout(finishClose, 430);
  };
  const handleClick = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onReorder();
    } finally {
      setBusy(false);
    }
  };

  return (
    <DialogPrimitive.Root open onOpenChange={(open) => !open && closeSmoothly()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className="fixed inset-0 z-[90] bg-black/60 data-[state=open]:animate-in data-[state=open]:fade-in-0"
          onClick={closeSmoothly}
        />
        <DialogPrimitive.Content
          asChild
          onInteractOutside={(e) => {
            e.preventDefault();
            closeSmoothly();
          }}
          onEscapeKeyDown={(e) => {
            e.preventDefault();
            closeSmoothly();
          }}
        >
          <div
            ref={contentRef}
            style={{ left: "50%", transform: "translate3d(-50%, 0, 0)" }}
            className="fixed z-[91] w-full max-w-md h-[100dvh] sm:h-auto sm:max-h-[88dvh] top-auto bottom-0 rounded-none sm:rounded-t-3xl bg-background flex flex-col overflow-hidden shadow-2xl animate-dish-slide-up will-change-transform"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Yellow header */}
            <div className="relative bg-gradient-to-br from-turmeric via-mango to-turmeric/80 px-5 pt-5 pb-7">
              <div className="flex items-center justify-between">
                <button
                  onClick={closeSmoothly}
                  className="inline-flex items-center gap-1.5 h-9 pl-2 pr-3 rounded-full bg-cocoa/10 hover:bg-cocoa/20 text-cocoa font-semibold text-sm backdrop-blur"
                  aria-label="Back"
                >
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button
                  onClick={closeSmoothly}
                  className="w-9 h-9 rounded-full grid place-items-center bg-cocoa/10 hover:bg-cocoa/20 text-cocoa"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-4">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full bg-cocoa text-turmeric">
                  <span className="w-1.5 h-1.5 rounded-full bg-turmeric" /> Delivered
                </span>
                <h3 className="font-display font-black text-2xl text-cocoa mt-2">Order summary</h3>
                <div className="text-[10px] uppercase tracking-widest text-cocoa/70 mt-0.5 font-bold">
                  ORD-{order.id.slice(0, 6).toUpperCase()}
                </div>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 pt-5 pb-6 -mt-4">
              <div className="rounded-2xl bg-cream border border-turmeric/30 p-4 space-y-2.5 shadow-sm">
                <div className="flex items-center gap-2 text-cocoa">
                  <div className="w-8 h-8 rounded-full bg-turmeric/30 grid place-items-center">
                    <ChefHat className="w-4 h-4 text-cocoa" />
                  </div>
                  <span className="font-display font-bold">{group.chef.name}</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-cocoa/70">
                  <Calendar className="w-3.5 h-3.5" /> {dateLabel} · {timeLabel}
                </div>
                <div className="flex items-start gap-2 text-xs text-cocoa/70">
                  <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0" /> {order.location}
                </div>
              </div>

              <div className="mt-5">
                <div className="text-xs font-black uppercase tracking-widest text-cocoa/60 mb-2 flex items-center gap-1.5">
                  <ShoppingBag className="w-3.5 h-3.5" /> Items
                </div>
                <ul className="space-y-2">
                  {items.map((i) => (
                    <li
                      key={i.id}
                      className="flex items-center justify-between gap-3 rounded-2xl bg-background border border-border px-3.5 py-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-turmeric/20 text-cocoa grid place-items-center font-display font-black text-sm shrink-0">
                          {i.qty}×
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-cocoa truncate">{i.dish_name}</div>
                          <div className="text-[11px] text-muted-foreground truncate">
                            {i._chef}
                          </div>
                        </div>
                      </div>
                      <div className="text-sm font-display font-black text-cocoa shrink-0">
                        ৳{i.price * i.qty}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-5 rounded-2xl bg-cream border border-border p-4 text-sm space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-cocoa/60 mb-1">
                  <Receipt className="w-3.5 h-3.5" /> Bill
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Food subtotal</span>
                  <span>৳{order.total}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Platform fee</span>
                  <span>৳{order.platform_fee ?? 0}</span>
                </div>
                {order.discount > 0 && (
                  <div className="flex justify-between text-leaf">
                    <span>Discount</span>
                    <span>−৳{order.discount}</span>
                  </div>
                )}
                <div className="flex justify-between font-display font-black text-cocoa text-base pt-2 border-t border-border mt-1">
                  <span>You paid us</span>
                  <span>৳{order.total + (order.platform_fee ?? 0) - (order.discount || 0)}</span>
                </div>
                <div className="text-[10px] text-muted-foreground pt-1">
                  Delivery is arranged directly with the chef and not included here.
                </div>
              </div>

            </div>

            {/* Sticky CTA */}
            <div className="px-5 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-3 border-t border-border bg-background space-y-2">
              <Button
                onClick={handleClick}
                disabled={busy}
                className="w-full h-12 rounded-full bg-gradient-to-r from-turmeric to-mango text-cocoa hover:opacity-90 font-display font-black shadow-md disabled:opacity-70"
              >
                <RotateCcw className="w-4 h-4 mr-2" />{" "}
                {busy ? "Adding to cart…" : "Re-order — add to cart"}
              </Button>
              <Button
                variant="outline"
                onClick={onDelete}
                className="w-full h-11 rounded-full border-destructive/40 text-destructive hover:bg-destructive/10 font-bold"
              >
                <Trash2 className="w-4 h-4 mr-2" /> Delete order
              </Button>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function SimpleReviewDialog({
  group,
  onClose,
}: {
  group: DBOrderGroup;
  onClose: (done: boolean) => void;
}) {
  const { user } = useAuth();
  const [step, setStep] = useState<"chef" | "rider">("chef");
  const [chefRating, setChefRating] = useState(5);
  const [chefComment, setChefComment] = useState("");
  const [riderRating, setRiderRating] = useState(5);
  const [riderComment, setRiderComment] = useState("");
  const [busy, setBusy] = useState(false);
  const hasRider = !!group.rider_id;

  const friendlyReviewError = (msg: string) => {
    if (/duplicate key|already exists/i.test(msg)) return "You've already reviewed this order.";
    if (/row-level security|not allowed|permission/i.test(msg))
      return "Couldn't save your review right now. Please try again.";
    return msg;
  };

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
      if (error) return toast.error(friendlyReviewError(error.message));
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
      if (error) return toast.error(friendlyReviewError(error.message));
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
    <div
      className="fixed inset-0 z-[90] bg-black/60 grid place-items-center p-4"
      onClick={() => onClose(false)}
    >
      <div
        className="bg-background rounded-3xl p-6 max-w-sm w-full"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-display font-bold text-xl text-cocoa">
            {isChef ? `Rate ${group.chef.name}` : `Rate ${group.rider?.name ?? "your rider"}`}
          </h3>
          {hasRider && (
            <span className="text-[10px] font-bold text-muted-foreground">
              {isChef ? "1/2" : "2/2"}
            </span>
          )}
        </div>
        <p className="text-sm text-muted-foreground mt-1">
          {isChef ? "How was your meal?" : "How was the delivery?"}
        </p>
        <div className="flex gap-2 my-4 justify-center">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} onClick={() => setRating(n)} className="transition hover:scale-110">
              <Star
                className={`w-8 h-8 ${n <= rating ? "fill-turmeric text-turmeric" : "text-border"}`}
              />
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
          <Button
            onClick={submit}
            disabled={busy}
            className="flex-1 bg-cocoa hover:bg-leaf text-cream rounded-full"
          >
            {busy ? "Submitting…" : isChef ? (hasRider ? "Next →" : "Submit") : "Submit"}
          </Button>
        </div>
      </div>
    </div>
  );
}
