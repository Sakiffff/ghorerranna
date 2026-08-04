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
      <DialogContent
        className="p-0 gap-0 border-0 bg-transparent shadow-none sm:max-w-lg w-full max-w-full top-auto bottom-0 left-1/2 -translate-x-1/2 translate-y-0 block max-h-[100dvh] overflow-hidden overflow-y-hidden data-[state=open]:slide-in-from-bottom-4"
      >
        <div className="flex flex-col max-h-[92dvh] rounded-t-[28px] bg-background border border-border border-b-0 shadow-2xl overflow-hidden">
          {/* Header */}
          <DialogHeader className="shrink-0 space-y-1 px-5 pt-4 pb-3 text-left border-b border-border/60">
            <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-border" />
            <DialogTitle className="font-display font-black text-xl text-cocoa">Request order</DialogTitle>
            <DialogDescription className="text-[12px] leading-snug">
              {items.length} item{items.length === 1 ? "" : "s"} · we confirm price, delivery charge and timing, then
              call you back.
            </DialogDescription>
          </DialogHeader>

          {/* Scroll body */}
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1" data-testid="request-summary">
              {items.map((it) => (
                <div
                  key={it.id}
                  className="shrink-0 w-[132px] rounded-2xl border border-border bg-cream/50 p-2"
                >
                  <div className="relative">
                    <img
                      src={it.photoUrl ?? FALLBACK_DISH_IMG}
                      alt={it.dishName}
                      className="w-full h-20 rounded-xl object-cover"
                    />
                    <span className="absolute -top-1 -right-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold px-1.5 py-0.5">
                      ×{it.qty}
                    </span>
                  </div>
                  <div className="mt-1.5 text-[12px] font-bold text-cocoa line-clamp-2 leading-tight">
                    {it.dishName}
                  </div>
                  <div className="text-[10px] text-muted-foreground truncate">{it.chefName}</div>
                </div>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="rq-name" className="text-[12px]">Name</Label>
                <Input id="rq-name" className="h-10 rounded-xl" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="rq-phone" className="text-[12px]">Phone number</Label>
                <Input
                  id="rq-phone"
                  className="h-10 rounded-xl"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  inputMode="tel"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="rq-address" className="text-[12px]">Delivery address</Label>
              <Textarea
                id="rq-address"
                className="rounded-xl resize-none"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="House, road, area, landmark"
                rows={2}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="rq-time" className="text-[12px]">Preferred time (optional)</Label>
                <Input id="rq-time" className="h-10 rounded-xl" value={preferred} onChange={(e) => setPreferred(e.target.value)} placeholder="e.g. Today 8pm" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="rq-notes" className="text-[12px]">Notes (optional)</Label>
                <Input id="rq-notes" className="h-10 rounded-xl" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything for the kitchen" />
              </div>
            </div>
          </div>

          {/* Sticky footer */}
          <div className="shrink-0 border-t border-border/60 bg-background/95 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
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
        </div>
      </DialogContent>
    </Dialog>
  );
}

