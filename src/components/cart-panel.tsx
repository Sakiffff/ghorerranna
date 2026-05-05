import { useNavigate } from "@tanstack/react-router";
import { Minus, Plus, X, MapPin, Smartphone, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart";
import { FALLBACK_DISH_IMG } from "@/components/chef-profile";

export function CartPanel({ location, onCheckout }: { location: string; onCheckout: () => void }) {
  const { cart, cartTotal, updateQty, removeItem } = useCart();
  const navigate = useNavigate();
  const delivery = cart.length > 0 ? 60 : 0;

  return (
    <div className="px-5 pt-6 pb-32">
      <div className="mb-5">
        <h1 className="font-display text-3xl font-black text-cocoa flex items-center gap-2">
          <ShoppingBag className="w-6 h-6" /> Your cart
        </h1>
        <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
          <MapPin className="w-3 h-3" /> {location}
        </p>
      </div>

      <div className="space-y-3">
        {cart.length === 0 ? (
          <div className="text-center py-16 rounded-3xl bg-cream border border-border">
            <div className="text-5xl mb-3">🛒</div>
            <p className="font-display font-bold text-xl text-cocoa">Your cart is empty</p>
            <Button onClick={() => navigate({ to: "/" })} className="mt-5 rounded-full bg-cocoa text-cream hover:bg-leaf">
              Start ordering
            </Button>
          </div>
        ) : (
          cart.map((c) => (
            <div key={c.dish.id} className="flex gap-3 bg-cream rounded-2xl p-3 border border-border">
              <img src={c.dish.photo_url ?? FALLBACK_DISH_IMG} alt={c.dish.name} className="w-16 h-16 rounded-xl object-cover" />
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-cocoa truncate">{c.dish.name}</div>
                    <div className="text-xs text-muted-foreground truncate">by {c.chef.name}</div>
                  </div>
                  <button onClick={() => removeItem(c.dish.id)} className="text-muted-foreground hover:text-destructive shrink-0" aria-label="Remove">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex items-center justify-between mt-2">
                  <div className="flex items-center gap-2 bg-background rounded-full px-1 py-0.5 border border-border">
                    <button onClick={() => updateQty(c.dish.id, -1)} className="w-7 h-7 grid place-items-center rounded-full hover:bg-cream">
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="font-bold text-sm w-5 text-center">{c.qty}</span>
                    <button onClick={() => updateQty(c.dish.id, 1)} className="w-7 h-7 grid place-items-center rounded-full hover:bg-cream">
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="font-display font-black text-cocoa">৳{c.dish.price * c.qty}</div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {cart.length > 0 && (
        <div className="mt-6 rounded-3xl border border-border bg-card p-4 space-y-2">
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>Subtotal</span>
            <span>৳{cartTotal}</span>
          </div>
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>Delivery</span>
            <span>৳{delivery}</span>
          </div>
          <div className="flex justify-between font-display font-black text-xl text-cocoa pt-2 border-t border-border">
            <span>Total</span>
            <span>৳{cartTotal + delivery}</span>
          </div>
          <Button
            onClick={onCheckout}
            className="w-full bg-[#E2136E] hover:bg-[#c5105f] text-white font-bold py-6 rounded-full text-base mt-2 flex items-center gap-2 justify-center"
          >
            <Smartphone className="w-5 h-5" /> Pay with bKash · ৳{cartTotal + delivery}
          </Button>
        </div>
      )}
    </div>
  );
}
