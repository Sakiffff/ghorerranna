import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { MessageCircle, X } from "lucide-react";
import { DishChatModal, type DishMsg } from "@/components/dish-chat";

type Thread = {
  key: string;
  dish_id: string;
  customer_id: string;
  chef_id: string;
  dish_name: string;
  customer_name: string;
  last_body: string;
  last_at: string;
  unread: number;
};

/**
 * Floating message bubble for chefs. Lists incoming dish chats and lets
 * the chef open a thread to reply.
 */
export function ChefDishChats({ chefIds, meId }: { chefIds: string[]; meId: string }) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<DishMsg[]>([]);
  const [dishNames, setDishNames] = useState<Record<string, string>>({});
  const [customerNames, setCustomerNames] = useState<Record<string, string>>({});
  const [active, setActive] = useState<Thread | null>(null);
  const [seenAt, setSeenAt] = useState<number>(() => {
    if (typeof window === "undefined") return 0;
    const raw = window.localStorage.getItem("chef-dish-chats-seen-at");
    return raw ? Number(raw) : 0;
  });

  // Load all messages addressed to my chef rows
  useEffect(() => {
    if (!chefIds.length) return;
    let cancel = false;
    (async () => {
      const { data } = await supabase
        .from("dish_messages")
        .select("*")
        .in("chef_id", chefIds)
        .order("created_at", { ascending: true });
      if (!cancel) setMsgs((data ?? []) as DishMsg[]);
    })();
    const ch = supabase
      .channel(`chef-dish-chats-${chefIds.join("-").slice(0, 40)}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "dish_messages" },
        (p) => {
          const m = p.new as DishMsg;
          if (!chefIds.includes(m.chef_id)) return;
          setMsgs((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
        },
      )
      .subscribe();
    return () => {
      cancel = true;
      supabase.removeChannel(ch);
    };
  }, [chefIds.join("|")]);

  // Resolve display names
  useEffect(() => {
    const dishIds = Array.from(new Set(msgs.map((m) => m.dish_id))).filter(
      (id) => !(id in dishNames),
    );
    const custIds = Array.from(new Set(msgs.map((m) => m.customer_id))).filter(
      (id) => !(id in customerNames),
    );
    if (dishIds.length) {
      supabase
        .from("dishes")
        .select("id, name")
        .in("id", dishIds)
        .then(({ data }) => {
          if (!data) return;
          setDishNames((prev) => {
            const next = { ...prev };
            for (const d of data as { id: string; name: string }[]) next[d.id] = d.name;
            return next;
          });
        });
    }
    if (custIds.length) {
      supabase
        .rpc("get_public_profiles", { _ids: custIds })
        .then(({ data }) => {
          if (!data) return;
          setCustomerNames((prev) => {
            const next = { ...prev };
            for (const p of data as { id: string; display_name: string | null }[]) {
              next[p.id] = p.display_name ?? "Customer";
            }
            return next;
          });
        });
    }
  }, [msgs]);

  const threads = useMemo<Thread[]>(() => {
    const map = new Map<string, Thread>();
    for (const m of msgs) {
      const key = `${m.chef_id}|${m.dish_id}|${m.customer_id}`;
      const existing = map.get(key);
      const ts = new Date(m.created_at).getTime();
      const isIncoming = m.sender_role === "customer";
      const unreadInc = isIncoming && ts > seenAt ? 1 : 0;
      if (!existing) {
        map.set(key, {
          key,
          dish_id: m.dish_id,
          customer_id: m.customer_id,
          chef_id: m.chef_id,
          dish_name: dishNames[m.dish_id] ?? "Dish",
          customer_name: customerNames[m.customer_id] ?? "Customer",
          last_body: m.body,
          last_at: m.created_at,
          unread: unreadInc,
        });
      } else {
        existing.last_body = m.body;
        existing.last_at = m.created_at;
        existing.unread += unreadInc;
        existing.dish_name = dishNames[m.dish_id] ?? existing.dish_name;
        existing.customer_name = customerNames[m.customer_id] ?? existing.customer_name;
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.last_at).getTime() - new Date(a.last_at).getTime(),
    );
  }, [msgs, dishNames, customerNames, seenAt]);

  const totalUnread = threads.reduce((s, t) => s + t.unread, 0);

  const markSeen = () => {
    const now = Date.now();
    setSeenAt(now);
    if (typeof window !== "undefined")
      window.localStorage.setItem("chef-dish-chats-seen-at", String(now));
  };

  if (!chefIds.length) return null;

  return (
    <>
      <button
        type="button"
        aria-label="Customer messages"
        onClick={() => {
          setOpen(true);
          markSeen();
        }}
        className="fixed bottom-24 right-4 z-40 w-14 h-14 rounded-full bg-cocoa text-cream grid place-items-center shadow-xl hover:scale-105 hover:bg-leaf transition-transform"
      >
        <MessageCircle className="w-6 h-6" strokeWidth={2.5} />
        {totalUnread > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[20px] h-[20px] px-1 grid place-items-center rounded-full bg-mango text-cocoa text-[11px] font-black">
            {totalUnread}
          </span>
        )}
      </button>

      {open && !active && (
        <div
          className="fixed inset-0 z-[55] grid place-items-end sm:place-items-center bg-black/50 p-0 sm:p-4"
          onClick={() => setOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-background w-full sm:max-w-md sm:rounded-2xl rounded-t-2xl border border-border flex flex-col max-h-[80vh] overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b bg-cocoa text-cream">
              <div className="font-bold">Customer messages</div>
              <button onClick={() => setOpen(false)} aria-label="Close" className="opacity-80">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto divide-y">
              {threads.length === 0 && (
                <div className="text-center text-xs text-muted-foreground py-10 px-4">
                  No customer messages yet. When customers tap “Message” on a dish, their chats appear here.
                </div>
              )}
              {threads.map((t) => (
                <button
                  key={t.key}
                  onClick={() => setActive(t)}
                  className="w-full text-left p-3 hover:bg-cream/60 transition flex flex-col gap-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold text-sm text-cocoa truncate">{t.customer_name}</div>
                    <div className="text-[10px] text-muted-foreground shrink-0">
                      {new Date(t.last_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>
                  <div className="text-[11px] text-leaf font-bold truncate">
                    Re: {t.dish_name}
                  </div>
                  <div className="text-xs text-muted-foreground truncate">{t.last_body}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {active && (
        <DishChatModal
          dishId={active.dish_id}
          dishName={active.dish_name}
          chefId={active.chef_id}
          chefName="You"
          customerId={active.customer_id}
          meId={meId}
          meRole="chef"
          title={active.customer_name}
          onClose={() => setActive(null)}
        />
      )}
    </>
  );
}
