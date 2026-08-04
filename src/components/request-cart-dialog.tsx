import { useEffect, useState } from "react";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { FALLBACK_DISH_IMG } from "@/components/chef-profile";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { logDiscoverEvent, readSavedContact, savedAddressLine } from "@/lib/discover";
import { notifyAdminsDiscoverRequest } from "@/lib/discover.functions";
import type { RequestCartItem } from "@/lib/types";

/**
 * Multi-item Discover checkout. Replaces the normal payment checkout for
 * "Request order" items: the customer fills contact + delivery info once and
 * every item in the basket is filed under one request group so admin sees the
 * whole list together.
 */
export function RequestCartDialog({
  open,
  items,
  onClose,
  onPlaced,
}: {
  open: boolean;
  items: RequestCartItem[];
  onClose: () => void;
  onPlaced?: () => void;
}) {
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [preferred, setPreferred] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const saved = readSavedContact();
    const md = (user?.user_metadata ?? {}) as Record<string, string>;
    setName(saved.name || md.display_name || md.full_name || "");
    setPhone(saved.phone || md.phone || "");
    setAddress(savedAddressLine(saved));
  }, [open, user]);

  const submit = async () => {
    if (!user) {
      toast.error("Please sign in to place a request");
      return;
    }
    if (items.length === 0) return;
    if (!name.trim() || !phone.trim() || !address.trim()) {
      toast.error("Name, phone and delivery address are required");
      return;
    }
    setSaving(true);
    const groupId = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}`;
    const payload = items.map((it) => ({
      customer_id: user.id,
      chef_id: it.chefId,
      dish_id: it.dishId || null,
      dish_name: it.dishName,
      unit_price: it.price ?? null,
      photo_url: it.photoUrl,
      request_group_id: groupId,
      qty: it.qty,
      customer_name: name.trim(),
      phone: phone.trim(),
      address: address.trim(),
      notes: notes.trim() || null,
      preferred_time: preferred.trim() || null,
    }));
    const { data, error } = await supabase
      .from("discover_orders")
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .insert(payload as any)
      .select("id");
    setSaving(false);
    if (error) {
      toast.error(error.message || "Couldn't send your request");
      return;
    }
    try {
      const prev = readSavedContact();
      window.localStorage.setItem(
        "gr.checkout.last",
        JSON.stringify({ ...prev, name: name.trim(), phone: phone.trim() }),
      );
    } catch {
      /* ignore */
    }
    for (const it of items) {
      logDiscoverEvent("request_submitted", { chefId: it.chefId, dishId: it.dishId, userId: user.id });
    }
    const ids = ((data ?? []) as Array<{ id: string }>).map((r) => r.id);
    if (ids[0]) notifyAdminsDiscoverRequest({ data: { requestId: ids[0] } }).catch(() => {});
    toast.success("Request sent!", { description: "We usually confirm within 2 minutes." });
    setNotes("");
    setPreferred("");
    onPlaced?.();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md rounded-3xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display font-black text-2xl text-cocoa">Request order</DialogTitle>
          <DialogDescription>
            {items.length} item{items.length === 1 ? "" : "s"} · we confirm price, delivery charge and timing, then call
            you back.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-2" data-testid="request-summary">
            {items.map((it) => (
              <div key={it.id} className="flex items-center gap-3 rounded-2xl border border-border bg-cream/50 p-2">
                <img
                  src={it.photoUrl ?? FALLBACK_DISH_IMG}
                  alt={it.dishName}
                  className="w-12 h-12 rounded-xl object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-cocoa truncate">
                    {it.dishName} × {it.qty}
                  </div>
                  <div className="text-[11px] text-muted-foreground truncate">{it.chefName}</div>
                </div>
              </div>
            ))}
          </div>

          <div>
            <Label htmlFor="rq-name">Name</Label>
            <Input id="rq-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
          </div>
          <div>
            <Label htmlFor="rq-phone">Phone number</Label>
            <Input
              id="rq-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="01XXXXXXXXX"
              inputMode="tel"
            />
          </div>
          <div>
            <Label htmlFor="rq-address">Delivery address</Label>
            <Textarea
              id="rq-address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="House, road, area, landmark"
              rows={2}
            />
          </div>
          <div>
            <Label htmlFor="rq-time">Preferred delivery time (optional)</Label>
            <Input id="rq-time" value={preferred} onChange={(e) => setPreferred(e.target.value)} placeholder="e.g. Today 8pm" />
          </div>
          <div>
            <Label htmlFor="rq-notes">Notes for the kitchen (optional)</Label>
            <Textarea id="rq-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </div>

          <button
            onClick={submit}
            disabled={saving}
            data-testid="submit-request-cart"
            className="w-full bg-primary text-primary-foreground font-bold py-3 rounded-full hover:bg-cocoa hover:text-cream transition disabled:opacity-60 inline-flex items-center justify-center gap-2"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            Submit request
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
