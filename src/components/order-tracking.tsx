import { useEffect, useMemo, useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  MapPin,
  ClipboardList,
  ChefHat,
  CircleDot,
  Flame,
  Bike,
  PackageCheck,
  Star,
} from "lucide-react";
import {
  ORDER_FLOW,
  advanceGroupStatus,
  fetchMyReviewedGroups,
  type DBOrder,
  type DBOrderGroup,
  type OrderStatus,
} from "@/lib/data";
import type { ChefRow, DishRow } from "@/lib/types";
import { CUISINES } from "@/lib/types";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Pencil, Trash2, Plus, Eye, EyeOff } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export const STATUS_META: Record<
  OrderStatus,
  { icon: typeof CircleDot; tone: string; label: string }
> = {
  Placed: { icon: CircleDot, tone: "bg-mango text-cocoa", label: "Order placed" },
  Cooking: { icon: Flame, tone: "bg-primary text-primary-foreground", label: "Cooking now" },
  "On the way": { icon: Bike, tone: "bg-leaf text-cream", label: "Out for delivery" },
  Delivered: { icon: PackageCheck, tone: "bg-cocoa text-cream", label: "Delivered" },
};

export function StatusTimeline({ status }: { status: OrderStatus }) {
  const currentIdx = ORDER_FLOW.indexOf(status);
  return (
    <div className="flex items-center gap-1 mt-2">
      {ORDER_FLOW.map((s, i) => {
        const meta = STATUS_META[s];
        const Icon = meta.icon;
        const reached = i <= currentIdx;
        const isCurrent = i === currentIdx;
        return (
          <div key={s} className="flex items-center flex-1">
            <div
              className={`flex flex-col items-center gap-1 ${reached ? "" : "opacity-40"}`}
              title={meta.label}
            >
              <div
                className={`w-7 h-7 rounded-full grid place-items-center ${
                  reached ? meta.tone : "bg-cream border border-border text-muted-foreground"
                } ${isCurrent ? "ring-2 ring-offset-2 ring-primary animate-pulse" : ""}`}
              >
                <Icon className="w-3.5 h-3.5" />
              </div>
              <span className="text-[9px] font-semibold text-cocoa whitespace-nowrap">{s}</span>
            </div>
            {i < ORDER_FLOW.length - 1 && (
              <div
                className={`flex-1 h-0.5 mx-1 mb-4 rounded ${
                  i < currentIdx ? "bg-leaf" : "bg-border"
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export function OrdersSheet({
  open,
  onOpenChange,
  orders,
  onReorder,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  orders: DBOrder[];
  onReorder?: (group: DBOrderGroup) => void;
}) {
  const { user } = useAuth();
  const [reviewedGroups, setReviewedGroups] = useState<Set<string>>(new Set());
  const [reviewing, setReviewing] = useState<{ group: DBOrderGroup } | null>(null);

  useEffect(() => {
    if (open && user) {
      fetchMyReviewedGroups(user.id).then(setReviewedGroups);
    }
  }, [open, user, orders.length]);

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="font-display text-2xl text-cocoa flex items-center gap-2">
              <ClipboardList className="w-5 h-5" /> My orders
            </SheetTitle>
          </SheetHeader>

          {orders.length === 0 ? (
            <div className="mt-10 text-center text-muted-foreground">
              <div className="text-5xl mb-3">🍽️</div>
              <div className="font-semibold text-cocoa">No orders yet</div>
              <p className="text-sm mt-1">Place your first order to track it live here.</p>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              {orders.map((o) => (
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
                        {new Date(o.created_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 space-y-3">
                    {o.order_groups.map((g) => {
                      const canReview = g.status === "Delivered" && !reviewedGroups.has(g.id);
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
                              <li key={i.id}>
                                {i.qty}× {i.dish_name}
                              </li>
                            ))}
                          </ul>
                          <StatusTimeline status={g.status} />
                          {g.chef.bkash_number && (
                            <a
                              href={`tel:${g.chef.bkash_number}`}
                              className="mt-3 flex items-center justify-center gap-2 w-full bg-leaf hover:bg-cocoa text-cream font-bold rounded-full text-sm h-11 transition-colors shadow-md"
                            >
                              📞 Call {g.chef.name} ({g.chef.bkash_number})
                            </a>
                          )}
                          <div className="flex gap-2 mt-2">
                            {canReview && (
                              <Button
                                size="sm"
                                onClick={() => setReviewing({ group: g })}
                                className="flex-1 bg-primary text-primary-foreground hover:bg-cocoa hover:text-cream rounded-full text-xs h-8"
                              >
                                <Star className="w-3 h-3 mr-1" /> Rate this order
                              </Button>
                            )}
                            {onReorder && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => onReorder(g)}
                                className="flex-1 rounded-full text-xs h-8"
                              >
                                Reorder
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </SheetContent>
      </Sheet>

      {reviewing && (
        <ReviewDialog
          group={reviewing.group}
          onClose={(done) => {
            setReviewing(null);
            if (done) {
              setReviewedGroups((p) => new Set(p).add(reviewing.group.id));
            }
          }}
        />
      )}
    </>
  );
}

function ReviewDialog({ group, onClose }: { group: DBOrderGroup; onClose: (done: boolean) => void }) {
  const { user } = useAuth();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!user) return;
    setBusy(true);
    const { error } = await supabase.from("reviews").insert({
      group_id: group.id,
      customer_id: user.id,
      chef_id: group.chef_id,
      rating,
      comment: comment.trim() || null,
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Thanks for the review! ⭐");
    onClose(true);
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/60 grid place-items-center p-4" onClick={() => onClose(false)}>
      <div className="bg-background rounded-3xl p-6 max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
        <h3 className="font-display font-bold text-xl text-cocoa">Rate {group.chef.name}</h3>
        <p className="text-sm text-muted-foreground mt-1">How was your meal?</p>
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
          placeholder="Tell others how it was (optional)…"
          className="w-full rounded-xl border border-border bg-cream p-3 text-sm min-h-[80px] outline-none focus:border-primary"
          maxLength={500}
        />
        <div className="flex gap-2 mt-4">
          <Button variant="outline" className="flex-1 rounded-full" onClick={() => onClose(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy} className="flex-1 bg-cocoa hover:bg-leaf text-cream rounded-full">
            {busy ? "Submitting…" : "Submit review"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ChefDashboardSheet({
  open,
  onOpenChange,
  myChefs,
  orders,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  myChefs: ChefRow[];
  orders: DBOrder[];
}) {
  const [selectedChefId, setSelectedChefId] = useState<string>(myChefs[0]?.id ?? "");

  useEffect(() => {
    if (!selectedChefId && myChefs[0]) setSelectedChefId(myChefs[0].id);
  }, [myChefs, selectedChefId]);

  const myJobs = useMemo(() => {
    const rows: { order: DBOrder; group: DBOrderGroup }[] = [];
    for (const o of orders) {
      for (const g of o.order_groups) {
        if (g.chef_id === selectedChefId) rows.push({ order: o, group: g });
      }
    }
    return rows;
  }, [orders, selectedChefId]);

  const active = myJobs.filter((r) => r.group.status !== "Delivered");
  const done = myJobs.filter((r) => r.group.status === "Delivered");

  const handleAdvance = async (groupId: string, current: OrderStatus) => {
    try {
      const next = await advanceGroupStatus(groupId, current);
      if (next) toast.success(`Marked as ${next}`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="font-display text-2xl text-cocoa flex items-center gap-2">
            <ChefHat className="w-5 h-5" /> Chef dashboard
          </SheetTitle>
        </SheetHeader>

        {myChefs.length === 0 ? (
          <div className="mt-10 text-center text-muted-foreground">
            <div className="text-5xl mb-3">👩‍🍳</div>
            <div className="font-semibold text-cocoa">You don't have a kitchen yet</div>
            <p className="text-sm mt-1">Tap "Become a Home Chef" to set one up.</p>
          </div>
        ) : (
          <>
            <div className="mt-4">
              <Label className="text-xs">Viewing as</Label>
              <select
                value={selectedChefId}
                onChange={(e) => setSelectedChefId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-semibold text-cocoa"
              >
                {myChefs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Earnings summary */}
            <div className="mt-4 grid grid-cols-3 gap-2">
              <EarningStat label="Active" value={active.length.toString()} />
              <EarningStat label="Delivered" value={done.length.toString()} />
              <EarningStat
                label="Earned"
                value={`৳${done.reduce((s, r) => s + r.group.subtotal, 0)}`}
              />
            </div>

            <div className="mt-6">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-display font-bold text-cocoa">Active orders</h3>
                <span className="text-xs text-muted-foreground">{active.length} in progress</span>
              </div>
              {active.length === 0 ? (
                <div className="text-sm text-muted-foreground rounded-xl border border-dashed border-border p-6 text-center">
                  No active orders right now.
                </div>
              ) : (
                <div className="space-y-3">
                  {active.map(({ order, group }) => {
                    const idx = ORDER_FLOW.indexOf(group.status);
                    const nextStatus = ORDER_FLOW[idx + 1];
                    return (
                      <div key={group.id} className="rounded-2xl border border-border bg-cream p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                              ORD-{order.id.slice(0, 6).toUpperCase()}
                            </div>
                            <div className="font-display font-bold text-cocoa">{order.customer_name}</div>
                            <div className="text-xs text-muted-foreground flex items-center gap-1">
                              <MapPin className="w-3 h-3" /> {order.location}
                            </div>
                            <div className="text-[10px] text-muted-foreground mt-0.5">Trx: {order.trx_id}</div>
                          </div>
                          <span className={`text-[10px] font-bold px-2 py-1 rounded-full ${STATUS_META[group.status].tone}`}>
                            {group.status}
                          </span>
                        </div>
                        <ul className="text-xs text-cocoa mt-2 space-y-0.5">
                          {group.order_items.map((i) => (
                            <li key={i.id} className="flex justify-between">
                              <span>
                                {i.qty}× {i.dish_name}
                              </span>
                              <span className="text-muted-foreground">৳{i.qty * i.price}</span>
                            </li>
                          ))}
                        </ul>
                        <StatusTimeline status={group.status} />
                        {nextStatus && (
                          <Button
                            onClick={() => handleAdvance(group.id, group.status)}
                            className="w-full mt-3 bg-cocoa hover:bg-leaf text-cream rounded-full"
                          >
                            Mark as {nextStatus} →
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {done.length > 0 && (
              <div className="mt-6">
                <h3 className="font-display font-bold text-cocoa mb-2">Delivered ({done.length})</h3>
                <div className="space-y-2">
                  {done.map(({ order, group }) => (
                    <div
                      key={group.id}
                      className="rounded-xl border border-border bg-background p-3 text-sm flex items-center justify-between"
                    >
                      <div>
                        <div className="font-semibold text-cocoa">{order.customer_name}</div>
                        <div className="text-[10px] text-muted-foreground">৳{group.subtotal}</div>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cocoa text-cream">
                        Delivered
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedChefId && <MyDishesManager chefId={selectedChefId} />}
          </>

        )}
      </SheetContent>
    </Sheet>
  );
}

function EarningStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-cream border border-border p-3 text-center">
      <div className="font-display font-black text-lg text-cocoa">{value}</div>
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
    </div>
  );
}
