import { useNavigate } from "@tanstack/react-router";
import { Minus, Plus, X, MapPin, Smartphone, ShoppingBag, Sparkles, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart";
import { FALLBACK_DISH_IMG } from "@/components/chef-profile";

function EmptyCartIllustration() {
  // Funny "hungry" empty cart vector — a tipped basket with crumbs and sparkles
  return (
    <svg viewBox="0 0 200 160" className="w-44 h-36 mx-auto" aria-hidden>
      <defs>
        <linearGradient id="basketGrad" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="hsl(var(--mango, 38 95% 60%))" stopColor="#FFD27A" />
          <stop offset="100%" stopColor="#E8A14B" />
        </linearGradient>
      </defs>
      {/* sparkles */}
      <g fill="#E8A14B" opacity="0.85">
        <circle cx="36" cy="40" r="3" />
        <circle cx="170" cy="36" r="2.5" />
        <circle cx="160" cy="80" r="2" />
      </g>
      {/* crumbs on floor */}
      <g fill="#C98B3D">
        <circle cx="60" cy="135" r="3" />
        <circle cx="78" cy="140" r="2" />
        <circle cx="130" cy="138" r="2.5" />
        <circle cx="148" cy="133" r="2" />
      </g>
      {/* basket body, tilted */}
      <g transform="rotate(-12 100 95)">
        <path
          d="M40 70 L160 70 L148 130 Q100 142 52 130 Z"
          fill="url(#basketGrad)"
          stroke="#7A4A1E"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {/* weave lines */}
        <path d="M55 85 H145 M58 100 H142 M62 115 H138" stroke="#7A4A1E" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
        {/* handle */}
        <path d="M55 70 Q100 20 145 70" fill="none" stroke="#7A4A1E" strokeWidth="4" strokeLinecap="round" />
        {/* eyes */}
        <circle cx="85" cy="98" r="3.5" fill="#3B2412" />
        <circle cx="115" cy="98" r="3.5" fill="#3B2412" />
        {/* sad-hungry mouth */}
        <path d="M88 116 Q100 108 112 116" fill="none" stroke="#3B2412" strokeWidth="2.5" strokeLinecap="round" />
        {/* tongue lick */}
        <path d="M104 116 Q108 122 104 124" fill="none" stroke="#D9534F" strokeWidth="2" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function CartPanel({ location, onCheckout }: { location: string; onCheckout: () => void }) {
  const { cart, cartTotal, updateQty, removeItem } = useCart();
  const navigate = useNavigate();
  const delivery = cart.length > 0 ? 60 : 0;

  return (
    <div className="px-5 pt-6 pb-32 bg-gradient-to-b from-mango/15 via-background to-background min-h-screen">
      <div className="mb-5">
        <h1 className="font-display text-3xl font-black text-cocoa flex items-center gap-2">
          <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-primary via-mango to-turmeric grid place-items-center shadow-md">
            <ShoppingBag className="w-5 h-5 text-cocoa" strokeWidth={2.5} />
          </span>
          Your cart
        </h1>
        <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
          <MapPin className="w-3 h-3" /> {location}
        </p>
      </div>

      <div className="space-y-3">
        {cart.length === 0 ? (
          <div className="text-center py-12 px-5 rounded-3xl bg-gradient-to-br from-mango/25 via-turmeric/15 to-primary/10 border-2 border-dashed border-mango/50 relative overflow-hidden">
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
