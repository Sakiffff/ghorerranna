import { useEffect, useMemo, useState } from "react";
import { Clock, Compass, RotateCcw, Star } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import {
  discoverGrandTotal,
  isDiscoverPriced,
  useMyDiscoverOrders,
  type DiscoverOrderRow,
  type DiscoverStatus,
} from "@/lib/discover";
import { DiscoverRequestDialog, type RequestTarget } from "@/components/discover-request-dialog";

const STATUS_STYLE: Record<DiscoverStatus, string> = {
  Requested: "bg-turmeric/20 text-cocoa border-turmeric/50",
  Confirmed: "bg-leaf/15 text-leaf border-leaf/40",
  Preparing: "bg-mango/20 text-cocoa border-mango/50",
  "Out for Delivery": "bg-primary/15 text-primary border-primary/40",
  Delivered: "bg-leaf/15 text-leaf border-leaf/40",
  Cancelled: "bg-destructive/10 text-destructive border-destructive/30",
};

/** Customer-facing Discover requests, shown inside My orders. */
export function MyDiscoverOrders() {
  const { user } = useAuth();
  const { orders } = useMyDiscoverOrders(user?.id ?? null);
  const [chefNames, setChefNames] = useState<Record<string, string>>({});
  const [reorder, setReorder] = useState<RequestTarget | null>(null);

  const chefIds = useMemo(() => Array.from(new Set(orders.map((o) => o.chef_id))), [orders]);

  useEffect(() => {
    if (chefIds.length === 0) return;
    let active = true;
    (async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data } = await (supabase.from("chefs_public" as any) as any).select("id, name, area").in("id", chefIds);
      if (!active) return;
      const map: Record<string, string> = {};
      for (const c of ((data ?? []) as Array<{ id: string; name: string }>)) map[c.id] = c.name;
      setChefNames(map);
    })();
    return () => {
      active = false;
    };
  }, [chefIds.join(",")]);

  if (orders.length === 0) return null;

  const active = orders.filter((o) => o.status !== "Delivered" && o.status !== "Cancelled");
  const done = orders.filter((o) => o.status === "Delivered" || o.status === "Cancelled");

  return (
    <section className="mb-6" data-testid="my-discover-orders">
      <h2 className="font-display font-black text-lg text-cocoa flex items-center gap-2 mb-2">
        <Compass className="w-4 h-4 text-mango" /> Discover requests
      </h2>
      <div className="space-y-3">
        {[...active, ...done].map((o) => (
          <DiscoverOrderCard
            key={o.id}
            order={o}
            chefName={chefNames[o.chef_id] ?? "Discover kitchen"}
            onReorder={() =>
              setReorder({
                chef: { id: o.chef_id, name: chefNames[o.chef_id] ?? "Discover kitchen", area: "" },
                dish: { id: o.dish_id ?? "", name: o.dish_name, price: o.unit_price ?? 0, photo_url: null },
              })
            }
          />
        ))}
      </div>
      <DiscoverRequestDialog target={reorder} onClose={() => setReorder(null)} />
    </section>
  );
}

function DiscoverOrderCard({
  order,
  chefName,
  onReorder,
}: {
  order: DiscoverOrderRow;
  chefName: string;
  onReorder: () => void;
}) {
  const priced = isDiscoverPriced(order);
  const grand = discoverGrandTotal(order);
  const isDone = order.status === "Delivered";

  return (
    <article className="rounded-2xl border border-border bg-cream p-4" data-testid={`discover-order-${order.id}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
            DSC-{order.id.slice(0, 6).toUpperCase()}
          </div>
          <div className="font-display font-bold text-cocoa truncate">
            {order.dish_name} × {order.qty}
          </div>
          <div className="text-xs text-muted-foreground">Requested from {chefName}</div>
        </div>
        <span
          className={`shrink-0 text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full border ${STATUS_STYLE[order.status]}`}
          data-testid={`discover-status-${order.id}`}
        >
          {order.status}
        </span>
      </div>

      {order.status === "Requested" ? (
        <p className="mt-3 text-xs text-muted-foreground rounded-xl bg-background border border-border px-3 py-2">
          Waiting for confirmation. We usually confirm within 2 minutes.
        </p>
      ) : priced ? (
        <div className="mt-3 rounded-xl bg-background border border-border p-3 text-xs space-y-1">
          <div className="flex justify-between text-muted-foreground">
            <span>Food total</span>
            <span data-testid={`discover-food-${order.id}`}>৳{order.food_total}</span>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <span>Delivery charge</span>
            <span data-testid={`discover-delivery-${order.id}`}>৳{order.delivery_charge ?? 0}</span>
          </div>
          <div className="flex justify-between font-bold text-cocoa pt-1 border-t border-border">
            <span>Grand total</span>
            <span data-testid={`discover-total-${order.id}`}>৳{grand}</span>
          </div>
          {order.eta_text && (
            <div className="flex items-center gap-1.5 pt-1 text-cocoa">
              <Clock className="w-3 h-3" /> {order.eta_text}
            </div>
          )}
          {order.admin_note && <div className="pt-1 text-muted-foreground">{order.admin_note}</div>}
        </div>
      ) : null}

      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-[10px] text-muted-foreground">
          {new Date(order.created_at).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
        </span>
        {isDone && (
          <div className="flex gap-2">
            <button
              onClick={onReorder}
              className="inline-flex items-center gap-1 text-xs font-bold rounded-full bg-cocoa text-cream px-3 py-1.5 hover:bg-leaf transition"
            >
              <RotateCcw className="w-3 h-3" /> Reorder
            </button>
            <button
              onClick={() => toast("Ratings for Discover kitchens are coming soon")}
              className="inline-flex items-center gap-1 text-xs font-bold rounded-full border border-border px-3 py-1.5 text-cocoa hover:border-primary transition"
            >
              <Star className="w-3 h-3" /> Rate order
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
