import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MessageCircle, Send, X } from "lucide-react";
import { toast } from "sonner";

export type DishMsg = {
  id: string;
  dish_id: string;
  chef_id: string;
  customer_id: string;
  sender_id: string;
  sender_role: "customer" | "chef";
  body: string;
  created_at: string;
};

/**
 * Customer-side chat about a specific dish.
 * Renders an icon-only message button. Opens a modal with the thread.
 */
export function DishChatButton({
  dishId,
  dishName,
  chefId,
  chefName,
  customerId,
  className,
}: {
  dishId: string;
  dishName: string;
  chefId: string;
  chefName: string;
  customerId: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        aria-label={`Message ${chefName} about ${dishName}`}
        className={
          className ??
          "w-10 h-10 rounded-full bg-cream border border-border grid place-items-center hover:bg-turmeric/20 transition"
        }
      >
        <MessageCircle className="w-4 h-4 text-cocoa" strokeWidth={2.5} />
      </button>

      {open && (
        <DishChatModal
          dishId={dishId}
          dishName={dishName}
          chefId={chefId}
          chefName={chefName}
          customerId={customerId}
          meId={customerId}
          meRole="customer"
          title={chefName}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

export function DishChatModal({
  dishId,
  dishName,
  chefId,
  customerId,
  meId,
  meRole,
  title,
  onClose,
}: {
  dishId: string;
  dishName: string;
  chefId: string;
  chefName: string;
  customerId: string;
  meId: string;
  meRole: "customer" | "chef";
  title: string;
  onClose: () => void;
}) {
  const [messages, setMessages] = useState<DishMsg[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancel = false;
    (async () => {
      const { data } = await supabase
        .from("dish_messages")
        .select("*")
        .eq("dish_id", dishId)
        .eq("chef_id", chefId)
        .eq("customer_id", customerId)
        .order("created_at", { ascending: true });
      if (!cancel) setMessages((data ?? []) as DishMsg[]);
    })();
    const ch = supabase
      .channel(`dish-chat-${dishId}-${customerId}-${chefId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "dish_messages",
          filter: `dish_id=eq.${dishId}`,
        },
        (p) => {
          const m = p.new as DishMsg;
          if (m.chef_id !== chefId || m.customer_id !== customerId) return;
          setMessages((prev) =>
            prev.some((x) => x.id === m.id) ? prev : [...prev, m],
          );
        },
      )
      .subscribe();
    return () => {
      cancel = true;
      supabase.removeChannel(ch);
    };
  }, [dishId, chefId, customerId]);

  useEffect(() => {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
    });
  }, [messages.length]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    if (body.length > 1000) return toast.error("Message too long");
    setSending(true);
    const { error } = await supabase.from("dish_messages").insert({
      dish_id: dishId,
      chef_id: chefId,
      customer_id: customerId,
      sender_id: meId,
      sender_role: meRole,
      body,
    });
    setSending(false);
    if (error) return toast.error(error.message);
    setText("");
  };

  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-end sm:place-items-center bg-black/50 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-background w-full sm:max-w-md sm:rounded-2xl rounded-t-2xl border border-border flex flex-col h-[80vh] sm:h-[600px] overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b bg-cocoa text-cream">
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-widest opacity-70 font-bold">
              Chat about a dish
            </div>
            <div className="font-bold truncate">{title}</div>
          </div>
          <button onClick={onClose} aria-label="Close" className="opacity-80 hover:opacity-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-3 py-2 bg-cream/60 border-b text-[11px] text-cocoa/80">
          <span className="font-bold">Replied to this item:</span> {dishName}
        </div>

        <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-2 bg-cream/40">
          {messages.length === 0 && (
            <div className="text-center text-xs text-muted-foreground py-10">
              No messages yet. Say hello 👋
            </div>
          )}
          {messages.map((m) => {
            const mine = m.sender_id === meId;
            return (
              <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[80%] px-3 py-1.5 rounded-2xl text-sm ${
                    mine
                      ? "bg-cocoa text-cream rounded-br-sm"
                      : "bg-background border border-border text-cocoa rounded-bl-sm"
                  }`}
                >
                  {!mine && (
                    <div className="text-[9px] uppercase tracking-widest font-bold opacity-60 mb-0.5">
                      {m.sender_role}
                    </div>
                  )}
                  <div className="whitespace-pre-wrap break-words">{m.body}</div>
                  <div className={`text-[9px] mt-0.5 ${mine ? "opacity-60" : "text-muted-foreground"}`}>
                    {new Date(m.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <form onSubmit={send} className="border-t bg-background p-2 flex gap-2">
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type a message…"
            maxLength={1000}
            className="rounded-full"
          />
          <Button
            type="submit"
            disabled={sending || !text.trim()}
            className="rounded-full bg-cocoa hover:bg-leaf"
          >
            <Send className="w-4 h-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}
