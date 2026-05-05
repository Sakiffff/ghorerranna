import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Minus, Plus, Trash2, ArrowLeft, Smartphone, ShoppingBag, Sparkles, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart";
import { FALLBACK_DISH_IMG } from "@/components/chef-profile";

function EmptyCartIllustration() {
  return (
    <svg viewBox="0 0 200 160" className="w-40 h-32 mx-auto" aria-hidden>
      <defs>
        <linearGradient id="basketGrad" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#FFD27A" />
          <stop offset="100%" stopColor="#E8A14B" />
        </linearGradient>
      </defs>
      <g fill="#E8A14B" opacity="0.85">
        <circle cx="36" cy="40" r="3" />
        <circle cx="170" cy="36" r="2.5" />
        <circle cx="160" cy="80" r="2" />
      </g>
      <g fill="#C98B3D">
        <circle cx="60" cy="135" r="3" />
        <circle cx="78" cy="140" r="2" />
        <circle cx="130" cy="138" r="2.5" />
      </g>
      <g transform="rotate(-12 100 95)">
        <path d="M40 70 L160 70 L148 130 Q100 142 52 130 Z" fill="url(#basketGrad)" stroke="#7A4A1E" strokeWidth="3" strokeLinejoin="round" />
        <path d="M55 85 H145 M58 100 H142 M62 115 H138" stroke="#7A4A1E" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
        <path d="M55 70 Q100 20 145 70" fill="none" stroke="#7A4A1E" strokeWidth="4" strokeLinecap="round" />
        <circle cx="85" cy="98" r="3.5" fill="#3B2412" />
        <circle cx="115" cy="98" r="3.5" fill="#3B2412" />
        <path d="M88 116 Q100 108 112 116" fill="none" stroke="#3B2412" strokeWidth="2.5" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function CartPanel({ location: _location, onCheckout }: { location: string; onCheckout: () => void }) {
  const { cart, cartTotal, updateQty, removeItem, clear } = useCart();
  const navigate = useNavigate();
  const [promo, setPromo] = useState("");
  const delivery = cart.length > 0 ? 60 : 0;

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary via-mango to-turmeric">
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
          onClick={() => cart.length > 0 && clear()}
          className={`w-10 h-10 grid place-items-center rounded-full bg-cream/40 backdrop-blur-sm hover:bg-cream/60 transition ${cart.length === 0 ? "opacity-40" : ""}`}
          aria-label="Clear cart"
          disabled={cart.length === 0}
        >
          <Trash2 className="w-5 h-5" />
        </button>
      </div>

      {/* Sheet */}
      <div className="bg-background rounded-t-[32px] -mt-4 px-5 pt-6 pb-40 min-h-[70vh] shadow-[0_-12px_40px_-12px_rgba(0,0,0,0.15)]">
        {cart.length === 0 ? (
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
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Subtotal</span>
                <span className="text-cocoa font-semibold">৳{cartTotal}</span>
              </div>
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>Delivery</span>
                <span className="text-cocoa font-semibold">৳{delivery}</span>
              </div>
              <div className="border-t border-dashed border-border pt-3 flex justify-between items-center">
                <span className="font-display font-black text-lg text-cocoa">Total</span>
                <span className="font-display font-black text-2xl text-primary">৳{cartTotal + delivery}</span>
              </div>
            </div>

            <Button
              onClick={onCheckout}
              className="w-full bg-cocoa hover:bg-cocoa/90 text-cream font-bold py-6 rounded-full text-base mt-5 shadow-lg flex items-center gap-2 justify-center"
            >
              <Smartphone className="w-5 h-5" /> Checkout · ৳{cartTotal + delivery}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
