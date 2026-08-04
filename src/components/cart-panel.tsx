import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Minus, Plus, Trash2, ArrowLeft, Smartphone, ShoppingBag, Sparkles, UtensilsCrossed, Send, Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart";
import { FALLBACK_DISH_IMG } from "@/components/chef-profile";
import { RequestCartDialog } from "@/components/request-cart-dialog";

function EmptyCartIllustration() {
  return (
    <div className="relative w-24 h-24 mx-auto">
      <div className="absolute inset-0 rounded-full bg-gradient-to-br from-mango/30 to-primary/20 blur-xl" />
      <div className="relative w-full h-full rounded-full bg-gradient-to-br from-cream to-mango/20 border border-mango/40 grid place-items-center shadow-sm">
        <ShoppingBag className="w-10 h-10 text-cocoa/80" strokeWidth={1.75} />
      </div>
    </div>
  );
}

export function CartPanel({ location: _location, onCheckout }: { location: string; onCheckout: () => void }) {
  const { cart, planItems, requestItems, cartTotal, planTotal, updateQty, removeItem, removePlan, updateRequestQty, removeRequest, clear } = useCart();
  const navigate = useNavigate();
  const [promo, setPromo] = useState("");
  const [requestOpen, setRequestOpen] = useState(false);
  const requestOnly = requestItems.length > 0;
  const hasAnything = cart.length > 0 || planItems.length > 0 || requestItems.length > 0;
  const planOnly = planItems.filter(p => p.kind !== "bulk");
  const bulkOnly = planItems.filter(p => p.kind === "bulk");
  const instantFee = cart.length > 0 ? 9 : 0;
  const planFee = planOnly.length > 0 ? 29 : 0;
  const bulkFee = bulkOnly.length > 0 ? 49 : 0;
  const platformFee = instantFee + planFee + bulkFee;



  return (
    <div className="min-h-screen bg-gradient-to-b from-primary via-mango to-turmeric flex flex-col">
      {/* Header */}
      <div className="px-5 pt-6 pb-10 flex items-center justify-between text-cocoa">
        <button
          onClick={() => navigate({ to: "/" })}
          className="w-10 h-10 grid place-items-center rounded-full bg-cream/40 backdrop-blur-sm hover:bg-cream/60 transition"
          aria-label="Back"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-display text-2xl font-black tracking-tight flex items-center gap-2">
          <ShoppingBag className="w-6 h-6" strokeWidth={2.5} />
          Cart
        </h1>
        <button
          onClick={() => hasAnything && clear()}
          className={`w-10 h-10 grid place-items-center rounded-full bg-cream/40 backdrop-blur-sm hover:bg-cream/60 transition ${!hasAnything ? "opacity-40" : ""}`}
          aria-label="Clear cart"
          disabled={!hasAnything}
        >
          <Trash2 className="w-5 h-5" />
        </button>
      </div>

      {/* Sheet */}
      <div className="bg-background rounded-t-[32px] -mt-4 px-5 pt-6 pb-40 flex-1 shadow-[0_-12px_40px_-12px_rgba(0,0,0,0.15)]">
        {!hasAnything ? (
          <div className="text-center py-10 px-5 rounded-3xl bg-gradient-to-br from-mango/25 via-turmeric/15 to-primary/10 border-2 border-dashed border-mango/50 relative overflow-hidden mt-4">
            <Sparkles className="absolute top-4 right-5 w-4 h-4 text-primary/70 animate-pulse" />
            <Sparkles className="absolute bottom-6 left-6 w-3 h-3 text-turmeric animate-pulse" />
            <EmptyCartIllustration />
            <p className="font-display font-black text-xl text-cocoa mt-2">Your cart is hungry</p>
            <p className="text-sm text-cocoa/70 mt-1.5">Feed it something tasty from a home chef.</p>
            <Button
              onClick={() => navigate({ to: "/" })}
              className="mt-5 rounded-full bg-cocoa text-cream hover:bg-cocoa/90 shadow-md gap-2"
            >
              <UtensilsCrossed className="w-4 h-4" /> Start ordering
            </Button>
          </div>
        ) : (

          <div className="space-y-3">
            {requestOnly && (
              <>
                <div className="rounded-2xl bg-mango/10 border border-mango/40 px-3 py-2 text-[12px] text-cocoa flex items-start gap-2">
                  <Compass className="w-4 h-4 shrink-0 mt-0.5 text-mango" />
                  <span>
                    These are <b>request items</b> from Discover kitchens. No payment now — we confirm price, delivery
                    charge and timing, then call you back.
                  </span>
                </div>
                {requestItems.map((r) => (
                  <div
                    key={r.id}
                    data-testid={`request-cart-item-${r.dishId}`}
                    className="flex items-center gap-3 bg-card rounded-2xl p-3 shadow-[0_4px_16px_-8px_rgba(0,0,0,0.12)] border border-mango/40"
                  >
                    <img
                      src={r.photoUrl ?? FALLBACK_DISH_IMG}
                      alt={r.dishName}
                      className="w-20 h-20 rounded-xl object-cover shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-display font-bold text-cocoa truncate">{r.dishName}</div>
                      <div className="text-xs text-muted-foreground truncate">{r.chefName}</div>
                      <div className="text-[11px] text-cocoa/60 mt-1">Price confirmed by us</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => (r.qty === 1 ? removeRequest(r.id) : updateRequestQty(r.id, -1))}
                        className="w-7 h-7 grid place-items-center rounded-full bg-mango text-cocoa shadow-sm hover:brightness-95 active:scale-95 transition"
                        aria-label="Decrease"
                      >
                        <Minus className="w-3.5 h-3.5" strokeWidth={3} />
                      </button>
                      <span className="font-bold text-sm w-5 text-center text-cocoa">{r.qty}</span>
                      <button
                        onClick={() => updateRequestQty(r.id, 1)}
                        className="w-7 h-7 grid place-items-center rounded-full bg-mango text-cocoa shadow-sm hover:brightness-95 active:scale-95 transition"
                        aria-label="Increase"
                      >
                        <Plus className="w-3.5 h-3.5" strokeWidth={3} />
                      </button>
                    </div>
                  </div>
                ))}
                <Button
                  onClick={() => setRequestOpen(true)}
                  data-testid="send-request"
                  className="w-full bg-cocoa hover:bg-cocoa/90 text-cream font-bold py-6 rounded-full text-base mt-3 shadow-lg flex items-center gap-2 justify-center"
                >
                  <Send className="w-5 h-5" /> Continue to request
                </Button>
              </>
            )}
            {cart.map((c) => (
              <div
                key={c.dish.id}
                className="flex items-center gap-3 bg-card rounded-2xl p-3 shadow-[0_4px_16px_-8px_rgba(0,0,0,0.12)] border border-border/60"
              >
                <img
                  src={c.dish.photo_url ?? FALLBACK_DISH_IMG}
                  alt={c.dish.name}
                  className="w-20 h-20 rounded-xl object-cover shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="font-display font-bold text-cocoa truncate">{c.dish.name}</div>
                  <div className="text-xs text-muted-foreground truncate">{c.chef.name}</div>
                  <div className="font-display font-black text-cocoa mt-1">৳{c.dish.price * c.qty}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => (c.qty === 1 ? removeItem(c.dish.id) : updateQty(c.dish.id, -1))}
                    className="w-7 h-7 grid place-items-center rounded-full bg-primary text-cocoa shadow-sm hover:brightness-95 active:scale-95 transition"
                    aria-label="Decrease"
                  >
                    <Minus className="w-3.5 h-3.5" strokeWidth={3} />
                  </button>
                  <span className="font-bold text-sm w-5 text-center text-cocoa">{c.qty}</span>
                  <button
                    onClick={() => updateQty(c.dish.id, 1)}
                    className="w-7 h-7 grid place-items-center rounded-full bg-primary text-cocoa shadow-sm hover:brightness-95 active:scale-95 transition"
                    aria-label="Increase"
                  >
                    <Plus className="w-3.5 h-3.5" strokeWidth={3} />
                  </button>
                </div>
              </div>
            ))}

            {planOnly.length > 0 && (
              <div className="space-y-2 pt-2">
                <div className="text-[10px] uppercase font-bold tracking-widest text-cocoa/60 px-1">30 Day Meal Plans</div>
                {planOnly.map((p) => (
                  <div key={p.id} className="flex items-start gap-3 bg-card rounded-2xl p-3 shadow-[0_4px_16px_-8px_rgba(0,0,0,0.12)] border border-turmeric/40">
                    <div className="w-12 h-12 rounded-xl bg-turmeric/20 grid place-items-center shrink-0">
                      <span className="text-[10px] font-black text-cocoa leading-none text-center">30<br/>DAY</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-display font-bold text-cocoa truncate">{p.title}</div>
                      <div className="text-xs text-muted-foreground truncate">{p.chefName} · {p.preferredTime || "—"}</div>
                      <div className="text-[10px] text-cocoa/60 truncate">{p.preferredDays.join(", ")}</div>
                      <div className="font-display font-black text-cocoa mt-1">৳{p.priceTotal.toLocaleString()}</div>
                    </div>
                    <button
                      onClick={() => removePlan(p.id)}
                      className="w-7 h-7 grid place-items-center rounded-full bg-cocoa/5 hover:bg-cocoa/10 text-cocoa shrink-0"
                      aria-label="Remove plan"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {bulkOnly.length > 0 && (
              <div className="space-y-2 pt-2">
                <div className="text-[10px] uppercase font-bold tracking-widest text-cocoa/60 px-1">Bulk & Catering Orders</div>
                {bulkOnly.map((p) => (
                  <div key={p.id} className="flex items-start gap-3 bg-card rounded-2xl p-3 shadow-[0_4px_16px_-8px_rgba(0,0,0,0.12)] border border-primary/40">
                    <div className="w-12 h-12 rounded-xl bg-primary/20 grid place-items-center shrink-0">
                      <span className="text-[10px] font-black text-cocoa leading-none text-center">BULK</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-display font-bold text-cocoa truncate">{p.title}</div>
                      <div className="text-xs text-muted-foreground truncate">{p.chefName}</div>
                      <div className="font-display font-black text-cocoa mt-1">৳{p.priceTotal.toLocaleString()}</div>
                    </div>
                    <button
                      onClick={() => removePlan(p.id)}
                      className="w-7 h-7 grid place-items-center rounded-full bg-cocoa/5 hover:bg-cocoa/10 text-cocoa shrink-0"
                      aria-label="Remove bulk order"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {!requestOnly && (
            <>
            {/* Promo code */}
            <div className="flex items-center gap-2 bg-card rounded-2xl p-2 pl-4 border border-border/60 shadow-sm mt-4">
              <input
                value={promo}
                onChange={(e) => setPromo(e.target.value)}
                placeholder="Enter promo code"
                className="flex-1 bg-transparent text-sm placeholder:text-muted-foreground outline-none"
              />
              <Button className="rounded-full bg-primary text-cocoa hover:bg-primary/90 font-bold px-5 h-9">
                Apply
              </Button>
            </div>

            {/* Totals */}
            <div className="mt-5 space-y-2.5 px-1">
              {cart.length > 0 && (
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>Food subtotal</span>
                  <span className="text-cocoa font-semibold">৳{cartTotal}</span>
                </div>
              )}
              {planOnly.length > 0 && (
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>30 day plans</span>
                  <span className="text-cocoa font-semibold">৳{planOnly.reduce((s,p)=>s+p.priceTotal,0).toLocaleString()}</span>
                </div>
              )}
              {bulkOnly.length > 0 && (
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>Bulk orders</span>
                  <span className="text-cocoa font-semibold">৳{bulkOnly.reduce((s,p)=>s+p.priceTotal,0).toLocaleString()}</span>
                </div>
              )}
              {instantFee > 0 && (
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>Platform fee · instant</span>
                  <span className="text-cocoa font-semibold">৳{instantFee}</span>
                </div>
              )}
              {planFee > 0 && (
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>Platform fee · 30 day plan</span>
                  <span className="text-cocoa font-semibold">৳{planFee}</span>
                </div>
              )}
              {bulkFee > 0 && (
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>Platform fee · bulk order</span>
                  <span className="text-cocoa font-semibold">৳{bulkFee}</span>
                </div>
              )}
              <div className="border-t border-dashed border-border pt-3 flex justify-between items-center">
                <span className="font-display font-black text-lg text-cocoa">Pay now</span>

                <span className="font-display font-black text-2xl text-primary">৳{(cartTotal + planTotal + platformFee).toLocaleString()}</span>
              </div>
              {cart.length > 0 && (
                <div className="text-[11px] text-cocoa/70 bg-amber-50 border border-amber-200 rounded-lg p-2 leading-relaxed">
                  <b>Note:</b> Delivery charge is <b>not included</b> for food orders. It's paid directly to the chef. 30 day plans include daily delivery by the chef.
                </div>
              )}
            </div>


            </>
            )}

            {!requestOnly && (
            <Button
              onClick={onCheckout}
              className="w-full bg-cocoa hover:bg-cocoa/90 text-cream font-bold py-6 rounded-full text-base mt-5 shadow-lg flex items-center gap-2 justify-center"
            >
              <Smartphone className="w-5 h-5" /> Continue to checkout
            </Button>
            )}
          </div>
        )}
      </div>

      <RequestCartDialog
        open={requestOpen}
        items={requestItems}
        onClose={() => setRequestOpen(false)}
        onPlaced={() => {
          clear();
          navigate({ to: "/orders" });
        }}
      />
    </div>
  );
}
