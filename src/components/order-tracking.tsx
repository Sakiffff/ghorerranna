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
} from "lucide-react";

export type OrderStatus = "Placed" | "Cooking" | "On the way" | "Delivered";
export const ORDER_FLOW: OrderStatus[] = ["Placed", "Cooking", "On the way", "Delivered"];

export type TrackedItem = {
  id: string;
  dish: string;
  price: number;
  qty: number;
};

export type OrderGroup = {
  chef: string;
  bkash: string;
  items: TrackedItem[];
  subtotal: number;
  status: OrderStatus;
  updatedAt: number;
};

export type Order = {
  id: string;
  customer: string;
  location: string;
  trxId: string;
  total: number;
  delivery: number;
  createdAt: number;
  groups: OrderGroup[];
};

export const STATUS_META: Record<
  OrderStatus,
  { icon: typeof CircleDot; tone: string; label: string }
> = {
  "Placed": { icon: CircleDot, tone: "bg-mango text-cocoa", label: "Order placed" },
  "Cooking": { icon: Flame, tone: "bg-primary text-primary-foreground", label: "Cooking now" },
  "On the way": { icon: Bike, tone: "bg-leaf text-cream", label: "Out for delivery" },
  "Delivered": { icon: PackageCheck, tone: "bg-cocoa text-cream", label: "Delivered" },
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
  orders = [],
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  orders?: Order[];
}) {
  return (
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
                      {o.id}
                    </div>
                    <div className="font-display font-bold text-cocoa">{o.customer}</div>
                    <div className="text-xs text-muted-foreground flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> {o.location}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-display font-black text-cocoa">৳{o.total + o.delivery}</div>
                    <div className="text-[10px] text-muted-foreground">
                      {new Date(o.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>
                </div>

                <div className="mt-3 space-y-3">
                  {o.groups.map((g) => (
                    <div key={g.chef} className="rounded-xl bg-background border border-border p-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-semibold text-cocoa text-sm">{g.chef}</div>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${STATUS_META[g.status].tone}`}
                        >
                          {g.status}
                        </span>
                      </div>
                      <ul className="text-xs text-muted-foreground mt-1 space-y-0.5">
                        {g.items.map((i) => (
                          <li key={i.id}>
                            {i.qty}× {i.dish}
                          </li>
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
      </SheetContent>
    </Sheet>
  );
}

export function ChefDashboardSheet({
  open,
  onOpenChange,
  orders = [],
  chefNames = [],
  onAdvance,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  orders?: Order[];
  chefNames?: string[];
  onAdvance: (orderId: string, chef: string) => void;
}) {
  const [selectedChef, setSelectedChef] = useState<string>(chefNames[0] ?? "");

  useEffect(() => {
    if (!selectedChef && chefNames[0]) setSelectedChef(chefNames[0]);
  }, [chefNames, selectedChef]);

  const myJobs = useMemo(() => {
    const rows: { order: Order; group: OrderGroup }[] = [];
    for (const o of orders) {
      for (const g of o.groups) {
        if (g.chef === selectedChef) rows.push({ order: o, group: g });
      }
    }
    return rows;
  }, [orders, selectedChef]);

  const active = myJobs.filter((r) => r.group.status !== "Delivered");
  const done = myJobs.filter((r) => r.group.status === "Delivered");

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="font-display text-2xl text-cocoa flex items-center gap-2">
            <ChefHat className="w-5 h-5" /> Chef dashboard
          </SheetTitle>
        </SheetHeader>

        <div className="mt-4">
          <Label className="text-xs">Viewing as</Label>
          <select
            value={selectedChef}
            onChange={(e) => setSelectedChef(e.target.value)}
            className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm font-semibold text-cocoa"
          >
            {chefNames.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-6">
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-display font-bold text-cocoa">Active orders</h3>
            <span className="text-xs text-muted-foreground">{active.length} in progress</span>
          </div>
          {active.length === 0 ? (
            <div className="text-sm text-muted-foreground rounded-xl border border-dashed border-border p-6 text-center">
              No active orders for {selectedChef || "this chef"} right now.
            </div>
          ) : (
            <div className="space-y-3">
              {active.map(({ order, group }) => {
                const idx = ORDER_FLOW.indexOf(group.status);
                const nextStatus = ORDER_FLOW[idx + 1];
                return (
                  <div
                    key={`${order.id}-${group.chef}`}
                    className="rounded-2xl border border-border bg-cream p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                          {order.id}
                        </div>
                        <div className="font-display font-bold text-cocoa">{order.customer}</div>
                        <div className="text-xs text-muted-foreground flex items-center gap-1">
                          <MapPin className="w-3 h-3" /> {order.location}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-1 rounded-full ${STATUS_META[group.status].tone}`}
                      >
                        {group.status}
                      </span>
                    </div>
                    <ul className="text-xs text-cocoa mt-2 space-y-0.5">
                      {group.items.map((i) => (
                        <li key={i.id} className="flex justify-between">
                          <span>
                            {i.qty}× {i.dish}
                          </span>
                          <span className="text-muted-foreground">৳{i.qty * i.price}</span>
                        </li>
                      ))}
                    </ul>
                    <StatusTimeline status={group.status} />
                    {nextStatus && (
                      <Button
                        onClick={() => onAdvance(order.id, group.chef)}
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
                  key={`${order.id}-${group.chef}-done`}
                  className="rounded-xl border border-border bg-background p-3 text-sm flex items-center justify-between"
                >
                  <div>
                    <div className="font-semibold text-cocoa">{order.customer}</div>
                    <div className="text-[10px] text-muted-foreground">{order.id}</div>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cocoa text-cream">
                    Delivered
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
