import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { useMyOrders, fetchMyReviewedGroups, type DBOrder, type DBOrderGroup } from "@/lib/data";
import { ClipboardList, MapPin, Navigation, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusTimeline, STATUS_META } from "@/components/order-tracking";
import { LiveTrackingSheet } from "@/components/live-tracking-sheet";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export function OrdersPanel() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { orders } = useMyOrders();
  const [reviewedGroups, setReviewedGroups] = useState<Set<string>>(new Set());
  const [tracking, setTracking] = useState<{ order: DBOrder; group: DBOrderGroup } | null>(null);
  const [reviewing, setReviewing] = useState<{ order: DBOrder; group: DBOrderGroup } | null>(null);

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

  return (
    <div className="px-5 pt-6 pb-24">
      <h1 className="font-display text-3xl font-black text-cocoa flex items-center gap-2 mb-5">
        <ClipboardList className="w-6 h-6" /> My orders
      </h1>

      {orders.length === 0 ? (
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
          ))}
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
