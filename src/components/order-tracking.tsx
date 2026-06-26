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
  normalizeOrderStatus,
  uploadImage,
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
import { Pencil, Trash2, Plus, Eye, EyeOff, Tag, Clock, Sparkles, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { OrderChat } from "@/components/order-chat";

export const STATUS_META: Record<
  OrderStatus,
  { icon: typeof CircleDot; tone: string; label: string }
> = {
  Placed: { icon: CircleDot, tone: "bg-mango text-cocoa", label: "Order placed" },
  Cooking: { icon: Flame, tone: "bg-primary text-primary-foreground", label: "Cooking now" },
  "On the way": { icon: Bike, tone: "bg-leaf text-cream", label: "Out for delivery" },
  Delivered: { icon: PackageCheck, tone: "bg-cocoa text-cream", label: "Delivered" },
  Cancelled: { icon: CircleDot, tone: "bg-destructive text-destructive-foreground", label: "Cancelled" },
};

export function getStatusMeta(status: unknown) {
  return STATUS_META[normalizeOrderStatus(status)];
}

export function StatusTimeline({ status }: { status: OrderStatus }) {
  const safeStatus = normalizeOrderStatus(status);
  const currentIdx = Math.max(0, ORDER_FLOW.indexOf(safeStatus));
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
                      const status = normalizeOrderStatus(g.status);
                      const canReview = status === "Delivered" && !reviewedGroups.has(g.id);
                      const meta = getStatusMeta(status);
                      return (
                        <div key={g.id} className="rounded-xl bg-background border border-border p-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="font-semibold text-cocoa text-sm">{g.chef.name}</div>
                            <div className="flex items-center gap-1.5">
                              {status !== "Delivered" && user && (
                                <OrderChat
                                  groupId={g.id}
                                  meId={user.id}
                                  meRole="customer"
                                  title={`${g.rider?.name ? g.rider.name + " · " : ""}${status}`}
                                  callPhone={g.rider?.phone ?? null}
                                  callLabel={g.rider?.name ?? "rider"}
                                />
                              )}
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${meta.tone}`}>
                                {status}
                              </span>
                            </div>
                          </div>
                          <ul className="text-xs text-muted-foreground mt-1 space-y-0.5">
                            {g.order_items.map((i) => (
                              <li key={i.id}>
                                {i.qty}× {i.dish_name}
                              </li>
                            ))}
                          </ul>
                          <StatusTimeline status={status} />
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
  const [step, setStep] = useState<"chef" | "rider">("chef");
  const [chefRating, setChefRating] = useState(5);
  const [chefComment, setChefComment] = useState("");
  const [riderRating, setRiderRating] = useState(5);
  const [riderComment, setRiderComment] = useState("");
  const [busy, setBusy] = useState(false);

  const hasRider = !!group.rider_id && !!group.rider;

  const submitChef = async () => {
    if (!user) return;
    setBusy(true);
    const { error } = await supabase.from("reviews").insert({
      group_id: group.id,
      customer_id: user.id,
      chef_id: group.chef_id,
      rating: chefRating,
      comment: chefComment.trim() || null,
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (hasRider) {
      setStep("rider");
    } else {
      toast.success("Thanks for the review! ⭐");
      onClose(true);
    }
  };

  const submitRider = async () => {
    if (!user || !group.rider_id) return;
    setBusy(true);
    const { error } = await supabase.from("rider_reviews").insert({
      group_id: group.id,
      customer_id: user.id,
      rider_id: group.rider_id,
      rating: riderRating,
      comment: riderComment.trim() || null,
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Thanks for both reviews! ⭐");
    onClose(true);
  };

  const skipRider = () => {
    toast.success("Thanks for the review! ⭐");
    onClose(true);
  };

  const isChef = step === "chef";
  const title = isChef ? `Rate ${group.chef.name}` : `Rate your rider ${group.rider?.name ?? ""}`;
  const subtitle = isChef ? "How was your meal?" : "How was the delivery?";
  const rating = isChef ? chefRating : riderRating;
  const setRating = isChef ? setChefRating : setRiderRating;
  const comment = isChef ? chefComment : riderComment;
  const setComment = isChef ? setChefComment : setRiderComment;

  return (
    <div className="fixed inset-0 z-[60] bg-black/60 grid place-items-center p-4" onClick={() => onClose(false)}>
      <div className="bg-background rounded-3xl p-6 max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="font-display font-bold text-xl text-cocoa">{title}</h3>
          {hasRider && (
            <span className="text-[10px] font-bold text-muted-foreground">{isChef ? "1 / 2" : "2 / 2"}</span>
          )}
        </div>
        <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>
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
          placeholder={isChef ? "Tell others how it was (optional)…" : "Was the rider quick & friendly? (optional)"}
          className="w-full rounded-xl border border-border bg-cream p-3 text-sm min-h-[80px] outline-none focus:border-primary"
          maxLength={500}
        />
        <div className="flex gap-2 mt-4">
          <Button variant="outline" className="flex-1 rounded-full" onClick={isChef ? () => onClose(false) : skipRider}>
            {isChef ? "Cancel" : "Skip"}
          </Button>
          <Button
            onClick={isChef ? submitChef : submitRider}
            disabled={busy}
            className="flex-1 bg-cocoa hover:bg-leaf text-cream rounded-full"
          >
            {busy ? "Submitting…" : isChef ? (hasRider ? "Next →" : "Submit") : "Submit reviews"}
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

  const active = myJobs.filter((r) => normalizeOrderStatus(r.group.status) !== "Delivered");
  const done = myJobs.filter((r) => normalizeOrderStatus(r.group.status) === "Delivered");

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
                    const status = normalizeOrderStatus(group.status);
                    const idx = ORDER_FLOW.indexOf(status);
                    const nextStatus = ORDER_FLOW[idx + 1];
                    const meta = getStatusMeta(status);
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
                          <span className={`text-[10px] font-bold px-2 py-1 rounded-full ${meta.tone}`}>
                            {status}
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
                        <StatusTimeline status={status} />
                        {nextStatus && (
                          <Button
                            onClick={() => handleAdvance(group.id, status)}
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

// ===================== My Dishes Manager =====================

type DishOffer = {
  id: string;
  dish_id: string;
  chef_id: string;
  original_price: number;
  offer_price: number;
  starts_at: string;
  expires_at: string;
  active: boolean;
};

export function MyDishesManager({ chefId }: { chefId: string }) {
  const { user } = useAuth();
  const [dishes, setDishes] = useState<DishRow[]>([]);
  const [offers, setOffers] = useState<Record<string, DishOffer>>({});
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<DishRow | null>(null);
  const [adding, setAdding] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<DishRow | null>(null);
  const [offering, setOffering] = useState<DishRow | null>(null);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("dishes")
      .select("*")
      .eq("chef_id", chefId)
      .order("created_at", { ascending: false });
    if (error) {
      toast.error(error.message);
    } else {
      setDishes((data ?? []) as DishRow[]);
    }
    const { data: off } = await supabase
      .from("dish_offers")
      .select("*")
      .eq("chef_id", chefId)
      .eq("active", true)
      .gt("expires_at", new Date().toISOString());
    const map: Record<string, DishOffer> = {};
    for (const o of (off ?? []) as DishOffer[]) map[o.dish_id] = o;
    setOffers(map);
    setLoading(false);
  };

  useEffect(() => {
    if (chefId) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chefId]);

  const toggleAvailable = async (d: DishRow) => {
    const { error } = await supabase
      .from("dishes")
      .update({ is_available: !d.is_available })
      .eq("id", d.id);
    if (error) return toast.error(error.message);
    toast.success(d.is_available ? "Dish hidden" : "Dish is live");
    load();
  };

  const deleteDish = async (d: DishRow) => {
    const { error } = await supabase.from("dishes").delete().eq("id", d.id);
    if (error) return toast.error(error.message);
    toast.success("Dish deleted");
    setConfirmDelete(null);
    load();
  };

  return (
    <div className="mt-8">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="font-display font-bold text-cocoa">My dishes</h3>
          <p className="text-[11px] text-muted-foreground">Edit, hide, or delete what's on your menu.</p>
        </div>
        <Button
          size="sm"
          onClick={() => setAdding(true)}
          className="bg-cocoa hover:bg-leaf text-cream rounded-full gap-1"
        >
          <Plus className="w-3.5 h-3.5" /> Add dish
        </Button>
      </div>

      {loading ? (
        <div className="text-sm text-muted-foreground p-4 text-center">Loading…</div>
      ) : dishes.length === 0 ? (
        <div className="text-sm text-muted-foreground rounded-xl border border-dashed border-border p-6 text-center">
          No dishes yet. Add your first one!
        </div>
      ) : (
        <div className="space-y-2">
          {dishes.map((d) => {
            const offer = offers[d.id];
            const pct = offer ? Math.round(((offer.original_price - offer.offer_price) / offer.original_price) * 100) : 0;
            return (
            <div key={d.id} className="rounded-2xl border border-border bg-background p-3 flex gap-3">
              {d.photo_url ? (
                <img src={d.photo_url} alt={d.name} className="w-16 h-16 rounded-xl object-cover shrink-0" />
              ) : (
                <div className="w-16 h-16 rounded-xl bg-cream grid place-items-center text-2xl shrink-0">🍽️</div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-cocoa truncate">{d.name}</div>
                    <div className="text-xs text-muted-foreground truncate">
                      {d.cuisine ?? "—"} ·{" "}
                      {offer ? (
                        <>
                          <span className="line-through">৳{offer.original_price}</span>{" "}
                          <span className="font-bold text-leaf">৳{offer.offer_price}</span>
                        </>
                      ) : (
                        <>৳{d.price}</>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    {!d.is_available && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">
                        Hidden
                      </span>
                    )}
                    {offer && (
                      <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-gradient-to-r from-primary to-mango text-cream flex items-center gap-1">
                        <Sparkles className="w-2.5 h-2.5" /> -{pct}%
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 mt-2 flex-wrap">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => toggleAvailable(d)}
                    className="h-7 px-2 text-xs gap-1"
                  >
                    {d.is_available ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    {d.is_available ? "Hide" : "Show"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEditing(d)}
                    className="h-7 px-2 text-xs gap-1"
                  >
                    <Pencil className="w-3 h-3" /> Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setOffering(d)}
                    className={`h-7 px-2 text-xs gap-1 ${offer ? "border-primary text-primary" : "text-primary"}`}
                  >
                    <Tag className="w-3 h-3" /> {offer ? "Edit Offer" : "Make Offer"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setConfirmDelete(d)}
                    className="h-7 px-2 text-xs gap-1 text-destructive hover:text-destructive"
                  >
                    <Trash2 className="w-3 h-3" /> Delete
                  </Button>
                </div>
              </div>
            </div>
            );
          })}
        </div>
      )}

      {editing && (
        <DishEditDialog
          dish={editing}
          userId={user?.id ?? ""}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}

      {adding && (
        <DishEditDialog
          chefId={chefId}
          userId={user?.id ?? ""}
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            load();
          }}
        />
      )}

      {offering && (
        <MakeOfferDialog
          dish={offering}
          chefId={chefId}
          existing={offers[offering.id] ?? null}
          onClose={() => setOffering(null)}
          onSaved={() => {
            setOffering(null);
            load();
          }}
        />
      )}

      <AlertDialog open={!!confirmDelete} onOpenChange={(o) => !o && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this dish?</AlertDialogTitle>
            <AlertDialogDescription>
              "{confirmDelete?.name}" will be removed from your menu. This can't be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => confirmDelete && deleteDish(confirmDelete)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function DishEditDialog({
  dish,
  chefId,
  userId,
  onClose,
  onSaved,
}: {
  dish?: DishRow;
  chefId?: string;
  userId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(dish?.name ?? "");
  const [description, setDescription] = useState(dish?.description ?? "");
  const [price, setPrice] = useState(dish?.price?.toString() ?? "");
  const [cuisine, setCuisine] = useState(dish?.cuisine ?? "");
  const [serving, setServing] = useState(dish?.serving_size ?? "");
  const [prepTime, setPrepTime] = useState(dish?.prep_time_minutes?.toString() ?? "");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState(dish?.photo_url ?? "");
  const [busy, setBusy] = useState(false);

  const handlePhoto = (file: File | null) => {
    setPhotoFile(file);
    if (file) setPhotoPreview(URL.createObjectURL(file));
  };

  const save = async () => {
    if (!userId) {
      toast.error("Please sign in again before uploading photos");
      return;
    }
    if (!name.trim() || !Number(price)) {
      toast.error("Name and price are required");
      return;
    }
    setBusy(true);
    try {
      let photo_url = dish?.photo_url ?? null;
      if (photoFile) {
        photo_url = await uploadImage("dish-photos", userId, photoFile);
      }

      const prep = Number(prepTime);
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        price: Number(price),
        cuisine: cuisine || null,
        serving_size: serving.trim() || null,
        prep_time_minutes: Number.isFinite(prep) && prep > 0 ? Math.round(prep) : null,
        photo_url,
      };

      if (dish) {
        const { error } = await supabase.from("dishes").update(payload).eq("id", dish.id);
        if (error) throw error;
        toast.success("Dish updated");
      } else if (chefId) {
        const { error } = await supabase.from("dishes").insert({ ...payload, chef_id: chefId });
        if (error) throw error;
        toast.success("Dish added");
      }
      onSaved();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{dish ? "Edit dish" : "Add a new dish"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label className="text-xs">Photo</Label>
            <div className="mt-1 flex items-center gap-3">
              {photoPreview ? (
                <img src={photoPreview} alt="" className="w-20 h-20 rounded-xl object-cover border border-border" />
              ) : (
                <div className="w-20 h-20 rounded-xl bg-cream grid place-items-center text-2xl border border-border">🍽️</div>
              )}
              <Input
                type="file"
                accept="image/*"
                onChange={(e) => handlePhoto(e.target.files?.[0] ?? null)}
                className="text-xs"
              />
            </div>
          </div>
          <div>
            <Label className="text-xs">Dish name *</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Kacchi Biriyani" />
          </div>
          <div>
            <Label className="text-xs">Description</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What makes this special?"
              rows={2}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Price (৳) *</Label>
              <Input type="number" value={price} onChange={(e) => setPrice(e.target.value)} />
            </div>
            <div>
              <Label className="text-xs">Prep time (min)</Label>
              <Input type="number" value={prepTime} onChange={(e) => setPrepTime(e.target.value)} />
            </div>
          </div>
          <div>
            <Label className="text-xs">Cuisine</Label>
            <select
              value={cuisine}
              onChange={(e) => setCuisine(e.target.value)}
              className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            >
              <option value="">Select…</option>
              {CUISINES.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.emoji} {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label className="text-xs">Serving size</Label>
            <Input
              value={serving}
              onChange={(e) => setServing(e.target.value)}
              placeholder="e.g. 1 plate, serves 2"
            />
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={save} disabled={busy} className="bg-cocoa hover:bg-leaf text-cream">
            {busy ? "Saving…" : dish ? "Save changes" : "Add dish"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ----------------------------- Make Offer ------------------------------ */

function MakeOfferDialog({
  dish,
  chefId,
  existing,
  onClose,
  onSaved,
}: {
  dish: DishRow;
  chefId: string;
  existing: DishOffer | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const original = dish.price;
  const [offerPrice, setOfferPrice] = useState<number>(
    existing?.offer_price ?? Math.max(1, Math.round(original * 0.8)),
  );
  const [hours, setHours] = useState<number>(() => {
    if (!existing) return 24;
    const diffH = Math.max(1, Math.round((new Date(existing.expires_at).getTime() - Date.now()) / 3_600_000));
    return diffH;
  });
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);

  const pct = original > 0 ? Math.max(0, Math.round(((original - offerPrice) / original) * 100)) : 0;
  const valid = offerPrice > 0 && offerPrice < original && hours > 0;

  const expiresAt = useMemo(() => {
    const d = new Date(Date.now() + hours * 3_600_000);
    return d;
  }, [hours]);

  const presets = [10, 15, 20, 25, 30, 40, 50];
  const durationPresets = [
    { label: "1h", h: 1 },
    { label: "3h", h: 3 },
    { label: "6h", h: 6 },
    { label: "12h", h: 12 },
    { label: "1 day", h: 24 },
    { label: "3 days", h: 72 },
    { label: "1 week", h: 168 },
  ];

  const save = async () => {
    if (!valid) return;
    setSaving(true);
    const payload = {
      dish_id: dish.id,
      chef_id: chefId,
      original_price: original,
      offer_price: Math.round(offerPrice),
      starts_at: new Date().toISOString(),
      expires_at: expiresAt.toISOString(),
      active: true,
    };
    let error;
    if (existing) {
      ({ error } = await supabase.from("dish_offers").update(payload).eq("id", existing.id));
    } else {
      ({ error } = await supabase.from("dish_offers").insert(payload));
    }
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(existing ? "Offer updated!" : "Offer is live!");
    onSaved();
  };

  const remove = async () => {
    if (!existing) return;
    setRemoving(true);
    const { error } = await supabase.from("dish_offers").update({ active: false }).eq("id", existing.id);
    setRemoving(false);
    if (error) return toast.error(error.message);
    toast.success("Offer removed");
    onSaved();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md p-0 gap-0 overflow-hidden rounded-3xl border-0">
        {/* Hero */}
        <div className="relative bg-gradient-to-br from-primary via-mango to-turmeric text-cream p-5 pb-6">
          <button
            onClick={onClose}
            className="absolute right-3 top-3 w-8 h-8 rounded-full bg-cream/20 grid place-items-center hover:bg-cream/30 transition"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest font-black opacity-90">
            <Tag className="w-3.5 h-3.5" /> Make an Offer
          </div>
          <div className="font-display font-black text-2xl mt-1.5 leading-tight truncate">{dish.name}</div>

          <div className="mt-4 flex items-end gap-3">
            <div>
              <div className="text-[10px] uppercase tracking-wider opacity-80">Was</div>
              <div className="font-display font-bold text-xl line-through opacity-80">৳{original}</div>
            </div>
            <div className="text-2xl opacity-60">→</div>
            <div>
              <div className="text-[10px] uppercase tracking-wider opacity-80">Now</div>
              <div className="font-display font-black text-3xl">৳{Math.round(offerPrice)}</div>
            </div>
            <div className="ml-auto text-right">
              <div className="text-[10px] uppercase tracking-wider opacity-80">Save</div>
              <div className="font-display font-black text-3xl">{pct}%</div>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5 bg-card">
          <div>
            <Label className="text-[11px] uppercase tracking-widest font-bold text-muted-foreground">
              Offer price (৳)
            </Label>
            <Input
              type="number"
              min={1}
              max={original - 1}
              value={offerPrice}
              onChange={(e) => setOfferPrice(Number(e.target.value) || 0)}
              className="mt-1.5 h-11 text-base font-bold"
            />
            <input
              type="range"
              min={1}
              max={Math.max(2, original - 1)}
              value={offerPrice}
              onChange={(e) => setOfferPrice(Number(e.target.value))}
              className="w-full mt-3 accent-primary"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {presets.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setOfferPrice(Math.max(1, Math.round(original * (1 - p / 100))))}
                  className={`text-[11px] font-bold px-2.5 py-1 rounded-full border transition ${
                    pct === p
                      ? "bg-primary text-cream border-primary"
                      : "bg-background text-cocoa border-border hover:border-primary"
                  }`}
                >
                  -{p}%
                </button>
              ))}
            </div>
          </div>

          <div>
            <Label className="text-[11px] uppercase tracking-widest font-bold text-muted-foreground flex items-center gap-1.5">
              <Clock className="w-3 h-3" /> Duration
            </Label>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {durationPresets.map((p) => (
                <button
                  key={p.h}
                  type="button"
                  onClick={() => setHours(p.h)}
                  className={`text-[11px] font-bold px-3 py-1.5 rounded-full border transition ${
                    hours === p.h
                      ? "bg-cocoa text-cream border-cocoa"
                      : "bg-background text-cocoa border-border hover:border-cocoa"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="mt-2.5 text-[11px] text-muted-foreground">
              Ends{" "}
              <span className="font-bold text-cocoa">
                {expiresAt.toLocaleDateString()} ·{" "}
                {expiresAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </span>
            </div>
          </div>

          {!valid && offerPrice >= original && (
            <div className="text-[11px] text-destructive font-semibold">
              Offer price must be lower than ৳{original}.
            </div>
          )}

          <div className="flex flex-col gap-2 pt-1">
            <Button
              onClick={save}
              disabled={!valid || saving}
              className="w-full h-11 rounded-full bg-gradient-to-r from-primary to-mango hover:opacity-90 text-cream font-bold"
            >
              <Sparkles className="w-4 h-4 mr-1.5" />
              {existing ? "Update offer" : "Launch offer"}
            </Button>
            {existing && (
              <Button
                variant="outline"
                onClick={remove}
                disabled={removing}
                className="w-full h-10 rounded-full text-destructive border-destructive/30 hover:bg-destructive/5"
              >
                <Trash2 className="w-4 h-4 mr-1.5" /> End offer now
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
