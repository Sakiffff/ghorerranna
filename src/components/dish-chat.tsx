import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, CheckCheck, MessageCircle, Send } from "lucide-react";
import { toast } from "sonner";
import defaultAvatar from "@/assets/default-avatar.png.asset.json";

const DEFAULT_AVATAR_URL = defaultAvatar.url;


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
  const [peerTyping, setPeerTyping] = useState(false);
  const [dishPhoto, setDishPhoto] = useState<string | null>(null);
  const [peerAvatar, setPeerAvatar] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const typingChRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const typingTimer = useRef<number | null>(null);

  useEffect(() => {
    let cancel = false;
    (async () => {
      const { data: d } = await supabase
        .from("dishes")
        .select("photo_url")
        .eq("id", dishId)
        .maybeSingle();
      if (!cancel) setDishPhoto((d?.photo_url as string | null) ?? null);

      if (meRole === "customer") {
        const { data: c } = await supabase
          .from("chefs")
          .select("photo_url")
          .eq("id", chefId)
          .maybeSingle();
        if (!cancel) setPeerAvatar((c?.photo_url as string | null) ?? null);
      } else {
        const { data: p } = await supabase
          .from("profiles")
          .select("avatar_url")
          .eq("id", customerId)
          .maybeSingle();
        if (!cancel) setPeerAvatar((p?.avatar_url as string | null) ?? null);
      }
    })();
    return () => {
      cancel = true;
    };
  }, [dishId, chefId, customerId, meRole]);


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

    const typing = supabase
      .channel(`dish-typing-${dishId}-${customerId}-${chefId}`, {
        config: { broadcast: { self: false } },
      })
      .on("broadcast", { event: "typing" }, (payload) => {
        const from = (payload.payload as { from?: string })?.from;
        if (from && from !== meId) {
          setPeerTyping(true);
          if (typingTimer.current) window.clearTimeout(typingTimer.current);
          typingTimer.current = window.setTimeout(() => setPeerTyping(false), 2500);
        }
      })
      .subscribe();
    typingChRef.current = typing;

    return () => {
      cancel = true;
      supabase.removeChannel(ch);
      supabase.removeChannel(typing);
      if (typingTimer.current) window.clearTimeout(typingTimer.current);
    };
  }, [dishId, chefId, customerId, meId]);

  useEffect(() => {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
    });
  }, [messages.length, peerTyping]);

  useEffect(() => {
    const t = setTimeout(() => taRef.current?.focus(), 50);
    return () => clearTimeout(t);
  }, []);

  const send = async (e?: React.FormEvent) => {
    e?.preventDefault();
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
    if (taRef.current) taRef.current.style.height = "auto";
  };

  const handleKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void send();
    }
  };

  const onTextChange = (v: string) => {
    setText(v);
    if (taRef.current) {
      taRef.current.style.height = "auto";
      taRef.current.style.height = Math.min(taRef.current.scrollHeight, 120) + "px";
    }
    typingChRef.current?.send({
      type: "broadcast",
      event: "typing",
      payload: { from: meId },
    });
  };

  // Group consecutive messages by same sender within 5 minutes
  type Group = { mine: boolean; items: DishMsg[]; dayKey: string };
  const groups: Group[] = [];
  for (const m of messages) {
    const mine = m.sender_id === meId;
    const day = new Date(m.created_at).toDateString();
    const last = groups[groups.length - 1];
    const lastTs = last ? new Date(last.items[last.items.length - 1].created_at).getTime() : 0;
    const ts = new Date(m.created_at).getTime();
    if (last && last.mine === mine && last.dayKey === day && ts - lastTs < 5 * 60 * 1000) {
      last.items.push(m);
    } else {
      groups.push({ mine, items: [m], dayKey: day });
    }
  }

  const dayLabel = (d: string) => {
    const today = new Date().toDateString();
    const y = new Date(Date.now() - 86400000).toDateString();
    if (d === today) return "Today";
    if (d === y) return "Yesterday";
    return new Date(d).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
  };

  const peerInitial = (title?.[0] ?? "?").toUpperCase();
  let lastDay = "";

  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-end sm:place-items-center bg-black/60 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md sm:rounded-2xl rounded-t-2xl border border-border flex flex-col h-[88vh] sm:h-[640px] overflow-hidden shadow-2xl"
        style={{ background: "#efe7d8" }}
      >
        {/* Header */}
        <div
          className="flex items-center gap-3 px-3 py-2.5 text-cream"
          style={{ background: "var(--cocoa)" }}
        >
          <button onClick={onClose} aria-label="Back" className="p-1 -ml-1 opacity-90 hover:opacity-100">
            <ArrowLeft className="w-5 h-5" />
          </button>
          {peerAvatar ? (
            <img
              src={peerAvatar}
              alt={title}
              className="w-9 h-9 rounded-full object-cover shrink-0 ring-2 ring-cream/20"
            />
          ) : (
            <img
              src={DEFAULT_AVATAR_URL}
              alt={title}
              className="w-9 h-9 rounded-full object-cover shrink-0 ring-2 ring-cream/20"
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="font-semibold truncate leading-tight">{title}</div>
            <div className="text-[11px] opacity-75 truncate leading-tight">
              {peerTyping ? "typing…" : `Re: ${dishName}`}
            </div>
          </div>
          {dishPhoto && (
            <button
              type="button"
              onClick={() => {
                window.dispatchEvent(new CustomEvent("lovable:open-dish", { detail: dishId }));
                onClose();
              }}
              aria-label={`Open ${dishName}`}
              title={`Open ${dishName}`}
              className="shrink-0 rounded-lg ring-2 ring-cream/20 hover:ring-cream/50 transition"
            >
              <img
                src={dishPhoto}
                alt={dishName}
                className="w-10 h-10 rounded-lg object-cover"
              />
            </button>
          )}


        </div>

        {/* Messages */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto px-3 py-3 space-y-1.5"
          style={{
            backgroundColor: "#efe7d8",
            backgroundImage:
              "radial-gradient(rgba(60,40,20,0.06) 1px, transparent 1px)",
            backgroundSize: "18px 18px",
          }}
        >
          {messages.length === 0 && (
            <div className="text-center text-xs text-cocoa/60 py-10">
              No messages yet. Say hello 👋
            </div>
          )}
          {groups.map((g, gi) => {
            const showDay = g.dayKey !== lastDay;
            lastDay = g.dayKey;
            return (
              <div key={gi}>
                {showDay && (
                  <div className="flex justify-center my-3">
                    <span className="text-[10px] uppercase tracking-wider font-semibold px-2.5 py-1 rounded-md bg-cream/90 text-cocoa/70 shadow-sm">
                      {dayLabel(g.dayKey)}
                    </span>
                  </div>
                )}
                <div className={`flex flex-col ${g.mine ? "items-end" : "items-start"} gap-0.5`}>
                  {g.items.map((m, i) => {
                    const isLast = i === g.items.length - 1;
                    const time = new Date(m.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    });
                    return (
                      <div
                        key={m.id}
                        className={`max-w-[80%] px-3 pt-1.5 pb-1 text-sm shadow-sm ${
                          g.mine
                            ? "text-cocoa rounded-2xl " + (isLast ? "rounded-br-sm" : "")
                            : "bg-white text-cocoa rounded-2xl " + (isLast ? "rounded-bl-sm" : "")
                        }`}
                        style={g.mine ? { background: "#fce8a8" } : undefined}
                      >
                        <div className="whitespace-pre-wrap break-words leading-snug">
                          {m.body}
                        </div>
                        <div className="mt-0.5 flex items-center justify-end gap-0.5 text-[10px] text-cocoa/50">
                          <span>{time}</span>
                          {g.mine && <CheckCheck className="w-3 h-3" />}
                        </div>
                      </div>

                    );
                  })}
                </div>
              </div>
            );
          })}
          {peerTyping && (
            <div className="flex justify-start">
              <div className="bg-white rounded-2xl rounded-bl-sm px-3 py-2 shadow-sm flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-cocoa/40 animate-bounce" style={{ animationDelay: "0ms" }} />
                <span className="w-1.5 h-1.5 rounded-full bg-cocoa/40 animate-bounce" style={{ animationDelay: "150ms" }} />
                <span className="w-1.5 h-1.5 rounded-full bg-cocoa/40 animate-bounce" style={{ animationDelay: "300ms" }} />
              </div>
            </div>
          )}
        </div>

        {/* Composer */}
        <form
          onSubmit={send}
          className="p-2 flex items-end gap-2"
          style={{ background: "#e3dac8" }}
        >
          <div className="flex-1 bg-white rounded-3xl px-4 py-2 shadow-sm">
            <textarea
              ref={taRef}
              value={text}
              onChange={(e) => onTextChange(e.target.value)}
              onKeyDown={handleKey}
              placeholder="Message"
              rows={1}
              maxLength={1000}
              className="w-full resize-none bg-transparent outline-none text-sm text-cocoa placeholder:text-cocoa/40 max-h-[120px]"
            />
          </div>
          <button
            type="submit"
            disabled={sending || !text.trim()}
            aria-label="Send"
            className="w-11 h-11 rounded-full grid place-items-center shrink-0 shadow-md disabled:opacity-50 transition active:scale-95"
            style={{ background: "var(--turmeric)", color: "var(--cocoa)" }}
          >
            <Send className="w-5 h-5" />
          </button>
        </form>
      </div>
    </div>
  );
}

