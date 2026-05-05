import { Tag, Sparkles, Gift } from "lucide-react";

export function OffersPanel() {
  return (
    <div className="px-5 pt-6 pb-24">
      <div className="mb-5">
        <h1 className="font-display text-3xl font-black text-cocoa flex items-center gap-2">
          <Tag className="w-6 h-6 text-primary" /> Offers
        </h1>
        <p className="text-sm text-muted-foreground mt-1">Deals and rewards from your favorite home chefs.</p>
      </div>
      <div className="grid place-items-center text-center px-4 py-20 rounded-3xl bg-gradient-to-br from-cream via-mango/10 to-turmeric/10 border border-border">
        <div className="relative w-24 h-24 rounded-3xl bg-gradient-to-br from-primary/15 via-mango/30 to-turmeric/20 grid place-items-center mb-4 animate-float">
          <Gift className="w-10 h-10 text-primary" strokeWidth={2.2} />
          <span className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-cocoa text-cream grid place-items-center">
            <Sparkles className="w-3.5 h-3.5" />
          </span>
        </div>
        <h3 className="font-display font-black text-lg text-cocoa">No offers yet</h3>
        <p className="text-sm text-muted-foreground mt-1.5 max-w-xs">
          Tasty deals and surprise discounts are simmering. Check back soon — your next meal might come with a treat 🎁
        </p>
      </div>
    </div>
  );
}
