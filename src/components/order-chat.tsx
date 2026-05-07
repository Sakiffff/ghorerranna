import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MessageCircle, Send, X, Phone } from "lucide-react";
import { toast } from "sonner";
import { notifyChatMessage } from "@/server/chat.functions";

type Msg = {
  id: string;
  group_id: string;
  sender_id: string;
  sender_role: "customer" | "rider" | "admin";
  body: string;
  created_at: string;
};

export function OrderChat({
  groupId,
  meId,
  meRole,
  title,
  callPhone,
  callLabel,
}: {
  groupId: string;
  meId: string;
  meRole: "customer" | "rider" | "admin";
  title: string;
  callPhone?: string | null;
  callLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [unread, setUnread] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancel = false;
    const load = async () => {
      const { data } = await supabase
        .from("order_messages")
        .select("*")
        .eq("group_id", groupId)
        .order("created_at", { ascending: true });
      if (!cancel) setMessages((data ?? []) as Msg[]);
    };
    load();
    const ch = supabase
      .channel(`chat-${groupId}-${Math.random().toString(36).slice(2, 10)}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "order_messages", filter: `group_id=eq.${groupId}` },
        (p) => {
          const m = p.new as Msg;
          setMessages((prev) => [...prev, m]);
          if (!open && m.sender_id !== meId) setUnread((u) => u + 1);
        },
      )
      .subscribe();
    return () => {
      cancel = true;
      supabase.removeChannel(ch);
    };
  }, [groupId, open, meId]);

  useEffect(() => {
    if (open) {
      setUnread(0);
      requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
      });
    }
  }, [open, messages.length]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    if (body.length > 1000) return toast.error("Message too long");
    setSending(true);
    const { error } = await supabase.from("order_messages").insert({
      group_id: groupId,
      sender_id: meId,
      sender_role: meRole,
      body,
    });
    setSending(false);
    if (error) return toast.error(error.message);
    setText("");
    // Best-effort push notification to the other party
    notifyChatMessage({ data: { group_id: groupId, preview: body.slice(0, 140) } }).catch(
      () => { /* silent — don't block the UX */ },
    );
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative inline-flex items-center gap-1.5 rounded-full bg-cocoa text-cream px-3 py-1.5 text-xs font-bold hover:bg-leaf transition-colors"
      >
        <MessageCircle className="w-3.5 h-3.5" />
        Chat
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 grid place-items-center rounded-full bg-mango text-cocoa text-[10px] font-black">
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 grid place-items-end sm:place-items-center bg-black/50 p-0 sm:p-4" onClick={() => setOpen(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-background w-full sm:max-w-md sm:rounded-2xl rounded-t-2xl border border-border flex flex-col h-[80vh] sm:h-[600px] overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b bg-cocoa text-cream">
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-widest opacity-70 font-bold">Chat</div>
                <div className="font-bold truncate">{title}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {callPhone && (
                  <a
                    href={`tel:${callPhone}`}
                    aria-label={callLabel ? `Call ${callLabel}` : "Call"}
                    className="inline-flex items-center gap-1.5 rounded-full bg-leaf hover:bg-mango hover:text-cocoa text-cream px-3 py-1.5 text-xs font-bold transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5" /> Call
                  </a>
                )}
                <button onClick={() => setOpen(false)} aria-label="Close" className="opacity-80 hover:opacity-100">
                  <X className="w-5 h-5" />
                </button>
              </div>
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
                        {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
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
              <Button type="submit" disabled={sending || !text.trim()} className="rounded-full bg-cocoa hover:bg-leaf">
                <Send className="w-4 h-4" />
              </Button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
