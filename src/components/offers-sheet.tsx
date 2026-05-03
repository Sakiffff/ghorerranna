import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Tag, Sparkles, Gift } from "lucide-react";

export function OffersSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="font-display text-2xl text-cocoa flex items-center gap-2">
            <Tag className="w-5 h-5 text-primary" /> Offers
          </SheetTitle>
          <SheetDescription>Deals and rewards from your favorite home chefs.</SheetDescription>
        </SheetHeader>

        <div className="mt-6 grid place-items-center text-center px-4 py-12">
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
      </SheetContent>
    </Sheet>
  );
}
