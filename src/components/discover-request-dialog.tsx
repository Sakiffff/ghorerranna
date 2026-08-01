import { useEffect, useState } from "react";
import { Loader2, Minus, Plus, Send } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { logDiscoverEvent, readSavedContact, savedAddressLine } from "@/lib/discover";
import { notifyAdminsDiscoverRequest } from "@/lib/discover.functions";
import type { ChefRow, DishRow } from "@/lib/types";

export type RequestTarget = {
  chef: Pick<ChefRow, "id" | "name" | "area">;
  dish: Pick<DishRow, "id" | "name" | "price" | "photo_url">;
};

/**
 * Discover checkout: collects contact + delivery info and files a manual
 * request. Admin confirms pricing later, so no totals are shown here.
 */
export function DiscoverRequestDialog({
  target,
  onClose,
  onPlaced,
}: {
  target: RequestTarget | null;
  onClose: () => void;
  onPlaced?: () => void;
}) {
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [qty, setQty] = useState(1);
  const [notes, setNotes] = useState("");
  const [preferred, setPreferred] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!target) return;
    const saved = readSavedContact();
    const md = (user?.user_metadata ?? {}) as Record<string, string>;
    setName(saved.name || md.display_name || md.full_name || "");
    setPhone(saved.phone || md.phone || "");
    setAddress(savedAddressLine(saved));
    setQty(1);
    setNotes("");
    setPreferred("");
  }, [target, user]);

  const submit = async () => {
    if (!target) return;
    if (!user) {
      toast.error("Please sign in to place a request");
      return;
    }
    if (!name.trim() || !phone.trim() || !address.trim()) {
      toast.error("Name, phone and delivery address are required");
      return;
    }
    setSaving(true);
    const { data, error } = await supabase
      .from("discover_orders")
      .insert({
        customer_id: user.id,
        chef_id: target.chef.id,
        dish_id: target.dish.id,
        dish_name: target.dish.name,
        unit_price: target.dish.price ?? null,
        qty,
        customer_name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        notes: notes.trim() || null,
        preferred_time: preferred.trim() || null,
      })
      .select("id")
      .maybeSingle();
    setSaving(false);
    if (error) {
      toast.error(error.message || "Couldn't send your request");
      return;
    }
    // Remember contact details for next time (same store the cart checkout uses)
    try {
      const prev = readSavedContact();
      window.localStorage.setItem("gr.checkout.last", JSON.stringify({ ...prev, name: name.trim(), phone: phone.trim() }));
    } catch {
      /* ignore */
    }
    const requestId = (data as { id?: string } | null)?.id;
    logDiscoverEvent("request_submitted", { chefId: target.chef.id, dishId: target.dish.id, userId: user.id });
    if (requestId) {
      notifyAdminsDiscoverRequest({ data: { requestId } }).catch(() => {});
    }
    toast.success("Request sent!", { description: "We usually confirm within 2 minutes." });
    onPlaced?.();
    onClose();
  };

  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md rounded-3xl">
        <DialogHeader>
          <DialogTitle className="font-display font-black text-2xl text-cocoa">Request order</DialogTitle>
          <DialogDescription>
            {target ? (
              <>
                {target.dish.name} from <span className="font-semibold text-cocoa">{target.chef.name}</span> ·{" "}
                {target.chef.area}
              </>
            ) : null}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="rounded-2xl bg-mango/10 border border-mango/30 px-3 py-2 text-[12px] text-cocoa">
            This is a Discover kitchen — we confirm price, delivery charge and timing with them, then call you back.
          </div>

          <div>
            <Label htmlFor="dr-name">Name</Label>
            <Input id="dr-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
          </div>
          <div>
            <Label htmlFor="dr-phone">Phone number</Label>
            <Input id="dr-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01XXXXXXXXX" inputMode="tel" />
          </div>
          <div>
            <Label htmlFor="dr-address">Delivery address</Label>
            <Textarea
              id="dr-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="House, road, area, landmark"
              rows={2}
            />
          </div>
          <div className="flex items-center justify-between rounded-2xl border border-border px-3 py-2">
            <span className="text-sm font-semibold text-cocoa">Quantity</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="w-8 h-8 rounded-full border border-border grid place-items-center"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="font-bold text-cocoa w-6 text-center" data-testid="discover-qty">{qty}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQty((q) => Math.min(99, q + 1))}
                className="w-8 h-8 rounded-full border border-border grid place-items-center"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div>
            <Label htmlFor="dr-time">Preferred delivery time (optional)</Label>
            <Input id="dr-time" value={preferred} onChange={(e) => setPreferred(e.target.value)} placeholder="e.g. Today 8pm" />
          </div>
          <div>
            <Label htmlFor="dr-notes">Delivery notes (optional)</Label>
            <Textarea id="dr-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Anything the kitchen should know" />
          </div>

          <button
            onClick={submit}
            disabled={saving}
            data-testid="place-discover-request"
            className="w-full bg-primary text-primary-foreground font-bold py-3 rounded-full hover:bg-cocoa hover:text-cream transition disabled:opacity-60 inline-flex items-center justify-center gap-2"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Place Request
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
