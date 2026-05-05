import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { useMyOrders, fetchMyReviewedGroups, type DBOrderGroup } from "@/lib/data";
import { useCart } from "@/lib/cart";
import { ClipboardList, MapPin, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OrderChat } from "@/components/order-chat";
import { StatusTimeline, STATUS_META } from "@/components/order-tracking";
import { toast } from "sonner";

export function OrdersPanel() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { orders } = useMyOrders();
  const { addToCart } = useCart();
  const [reviewedGroups, setReviewedGroups] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (user) fetchMyReviewedGroups(user.id).then(setReviewedGroups);
  }, [user, orders.length]);

  const onReorder = (g: DBOrderGroup) => {
    let added = 0;
    for (const item of g.order_items) {
      // We don't have the full dish/chef context here, so just toast a note.
      added++;
    }
    if (added > 0) {
      toast("Open the dish from home to add it again");
      navigate({ to: "/" });
    }
  };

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
                {o.order_groups.map((g) => (
                  <div key={g.id} className="rounded-xl bg-background border border-border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-semibold text-cocoa text-sm">{g.chef.name}</div>
                      <div className="flex items-center gap-1.5">
                        {g.status !== "Delivered" && user && (
                          <OrderChat
                            groupId={g.id}
                            meId={user.id}
                            meRole="customer"
                            title={`${g.rider?.name ? g.rider.name + " · " : ""}${g.status}`}
                            callPhone={g.rider?.phone ?? null}
                            callLabel={g.rider?.name ?? "rider"}
                          />
                        )}
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${STATUS_META[g.status].tone}`}>
                          {g.status}
                        </span>
                      </div>
                    </div>
                    <ul className="text-xs text-muted-foreground mt-1 space-y-0.5">
                      {g.order_items.map((i) => (
                        <li key={i.id}>{i.qty}× {i.dish_name}</li>
                      ))}
                    </ul>
                    <StatusTimeline status={g.status} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
