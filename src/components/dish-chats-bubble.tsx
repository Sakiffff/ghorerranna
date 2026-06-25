import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "@/integrations/supabase/client";
import { MessageCircle, X } from "lucide-react";
import { DishChatModal, type DishMsg } from "@/components/dish-chat";
import defaultAvatar from "@/assets/default-avatar.png.asset.json";

const DEFAULT_AVATAR_URL = defaultAvatar.url;


type Thread = {
  key: string;
  dish_id: string;
  customer_id: string;
  chef_id: string;
  dish_name: string;
  title: string; // other party's name
  avatar: string | null;
  last_body: string;
  last_at: string;
  unread: number;
};


/**
 * Floating dish-chat bubble shown on the homepage for both customers and chefs.
 * - mode="customer": lists all dish chats this customer has started.
 * - mode="chef": lists all incoming dish chats addressed to the chef's chef rows.
 */
export function DishChatsBubble({
  meId,
  mode: modeProp = "auto",
  chefIds: chefIdsProp,
}: {
  meId: string;
  mode?: "customer" | "chef" | "auto";
  chefIds?: string[];
}) {
  const [autoChefIds, setAutoChefIds] = useState<string[] | null>(
    chefIdsProp ?? (modeProp === "customer" ? [] : null),
  );

  useEffect(() => {
    if (modeProp !== "auto" || chefIdsProp) return;
    let cancel = false;
    supabase
      .from("chefs")
      .select("id")
      .eq("user_id", meId)
      .then(({ data }) => {
        if (cancel) return;
        setAutoChefIds((data ?? []).map((c: { id: string }) => c.id));
      });
    return () => {
      cancel = true;
    };
  }, [meId, modeProp, chefIdsProp]);

  const resolvedChefIds = chefIdsProp ?? autoChefIds ?? [];
  const mode: "customer" | "chef" =
    modeProp === "auto" ? (resolvedChefIds.length > 0 ? "chef" : "customer") : modeProp;
  const chefIds = mode === "chef" ? resolvedChefIds : [];
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<DishMsg[]>([]);
  const [dishNames, setDishNames] = useState<Record<string, string>>({});
  const [partyNames, setPartyNames] = useState<Record<string, string>>({});
  const [partyAvatars, setPartyAvatars] = useState<Record<string, string | null>>({});
  const [active, setActive] = useState<Thread | null>(null);


  const storageKey = `dish-chats-seen-at:${mode}:${meId}`;
  const [seenAt, setSeenAt] = useState<number>(() => {
    if (typeof window === "undefined") return 0;
    const raw = window.localStorage.getItem(storageKey);
    return raw ? Number(raw) : 0;
  });

  // Re-sync seenAt whenever the storage key changes (e.g. mode flips from
  // "customer" to "chef" after the async chef lookup resolves).
  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = window.localStorage.getItem(storageKey);
    setSeenAt(raw ? Number(raw) : 0);
  }, [storageKey]);

  const chefKey = chefIds.join("|");

  // Load messages
  useEffect(() => {
    if (!meId) return;
    if (mode === "chef" && chefIds.length === 0) return;
    let cancel = false;
    (async () => {
      const q = supabase.from("dish_messages").select("*").order("created_at", { ascending: true });
      const { data } = mode === "chef"
        ? await q.in("chef_id", chefIds)
        : await q.eq("customer_id", meId);
      if (!cancel) setMsgs((data ?? []) as DishMsg[]);
    })();
    const ch = supabase
      .channel(`dish-chats-bubble-${mode}-${meId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "dish_messages" },
        (p) => {
          const m = p.new as DishMsg;
          if (mode === "chef" ? !chefIds.includes(m.chef_id) : m.customer_id !== meId) return;
          setMsgs((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
        },
      )
      .subscribe();
    return () => {
      cancel = true;
      supabase.removeChannel(ch);
    };
  }, [meId, mode, chefKey]);

  // Resolve dish names + counterparty names
  useEffect(() => {
    const dishIds = Array.from(new Set(msgs.map((m) => m.dish_id))).filter(
      (id) => !(id in dishNames),
    );
    const partyIds = Array.from(
      new Set(msgs.map((m) => (mode === "chef" ? m.customer_id : m.chef_id))),
    ).filter((id) => !(id in partyNames));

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
    if (partyIds.length) {
      if (mode === "chef") {
        supabase.rpc("get_public_profiles", { _ids: partyIds }).then(({ data }) => {
          if (!data) return;
          setPartyNames((prev) => {
            const next = { ...prev };
            for (const p of data as { id: string; display_name: string | null }[]) {
              next[p.id] = p.display_name ?? "Customer";
            }
            return next;
          });
          setPartyAvatars((prev) => {
            const next = { ...prev };
            for (const p of data as { id: string; avatar_url?: string | null }[]) {
              next[p.id] = p.avatar_url ?? null;
            }
            return next;
          });
        });
      } else {
        supabase
          .from("chefs")
          .select("id, name, photo_url")
          .in("id", partyIds)
          .then(({ data }) => {
            if (!data) return;
            setPartyNames((prev) => {
              const next = { ...prev };
              for (const c of data as { id: string; name: string | null }[]) {
                next[c.id] = c.name ?? "Chef";
              }
              return next;
            });
            setPartyAvatars((prev) => {
              const next = { ...prev };
              for (const c of data as { id: string; photo_url: string | null }[]) {
                next[c.id] = c.photo_url ?? null;
              }
              return next;
            });
          });
      }
    }

  }, [msgs, mode]);

  const threads = useMemo<Thread[]>(() => {
    const map = new Map<string, Thread>();
    for (const m of msgs) {
      const key = `${m.chef_id}|${m.dish_id}|${m.customer_id}`;
      const ts = new Date(m.created_at).getTime();
      const incoming = m.sender_id !== meId;
      const unreadInc = incoming && ts > seenAt ? 1 : 0;
      const partyId = mode === "chef" ? m.customer_id : m.chef_id;
      const title = partyNames[partyId] ?? (mode === "chef" ? "Customer" : "Chef");
      const avatar = partyAvatars[partyId] ?? null;
      const dish_name = dishNames[m.dish_id] ?? "Dish";
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          key,
          dish_id: m.dish_id,
          customer_id: m.customer_id,
          chef_id: m.chef_id,
          dish_name,
          title,
          avatar,
          last_body: m.body,
          last_at: m.created_at,
          unread: unreadInc,
        });
      } else {
        existing.last_body = m.body;
        existing.last_at = m.created_at;
        existing.unread += unreadInc;
        existing.dish_name = dish_name;
        existing.title = title;
        existing.avatar = avatar;
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.last_at).getTime() - new Date(a.last_at).getTime(),
    );
  }, [msgs, dishNames, partyNames, partyAvatars, seenAt, mode, meId]);


  const totalUnread = threads.reduce((s, t) => s + t.unread, 0);

  const markSeen = () => {
    const now = Date.now();
    setSeenAt(now);
    if (typeof window !== "undefined") window.localStorage.setItem(storageKey, String(now));
  };

  // While the panel is open (or a thread is open), keep marking new messages as seen.
  useEffect(() => {
    if (!open && !active) return;
    markSeen();
    const id = window.setInterval(markSeen, 1500);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, active, msgs.length]);

  // Close the panel/active chat when a dish is opened from inside a chat header.
  useEffect(() => {
    const onOpenDish = () => {
      setActive(null);
      setOpen(false);
    };
    window.addEventListener("lovable:open-dish", onOpenDish as EventListener);
    return () => window.removeEventListener("lovable:open-dish", onOpenDish as EventListener);
  }, []);

  if (!meId) return null;
  if (modeProp === "auto" && autoChefIds === null) return null;
  if (mode === "chef" && chefIds.length === 0) return null;

  if (typeof document === "undefined") return null;

  return createPortal(
    <>

      <button
        type="button"
        aria-label="Dish messages"
        onClick={() => {
          setOpen(true);
          markSeen();
        }}
        className="fixed bottom-24 right-4 z-40 w-12 h-12 rounded-full grid place-items-center bg-cream text-cocoa ring-1 ring-black/5 shadow-[0_8px_24px_-10px_rgba(0,0,0,0.25)] hover:scale-105 active:scale-95 transition"
      >
        <MessageCircle className="w-[22px] h-[22px]" strokeWidth={2} style={{ color: "var(--turmeric)" }} />
        {totalUnread > 0 && (
          <span
            className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 grid place-items-center rounded-full text-[10px] font-bold text-cream ring-2 ring-cream"
            style={{ background: "var(--turmeric)" }}
          >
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
            <div
              className="flex items-center justify-between px-4 py-3 border-b text-cocoa"
              style={{ background: "linear-gradient(135deg, var(--turmeric), var(--mango))" }}
            >
              <div className="font-bold">
                {mode === "chef" ? "Customer messages" : "Your chef chats"}
              </div>
              <button onClick={() => setOpen(false)} aria-label="Close" className="opacity-80">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto divide-y">
              {threads.length === 0 && (
                <div className="text-center text-xs text-muted-foreground py-10 px-4">
                  {mode === "chef"
                    ? "No customer messages yet. When customers tap “Message” on a dish, their chats appear here."
                    : "No dish chats yet. Tap the message icon on any dish to start chatting with the chef."}
                </div>
              )}
              {threads.map((t) => (
                <button
                  key={t.key}
                  onClick={() => setActive(t)}
                  className="w-full text-left p-3 hover:bg-turmeric/10 transition flex items-center gap-3"
                >
                  <img
                    src={t.avatar ?? DEFAULT_AVATAR_URL}
                    alt={t.title}
                    className="w-10 h-10 rounded-full object-cover shrink-0 ring-1 ring-black/5"
                  />
                  <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-bold text-sm text-cocoa truncate">{t.title}</div>
                      <div className="text-[10px] text-muted-foreground shrink-0">
                        {new Date(t.last_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </div>
                    <div className="text-[11px] font-bold truncate" style={{ color: "var(--turmeric)" }}>
                      Re: {t.dish_name}
                    </div>
                    <div className="text-xs text-muted-foreground truncate">{t.last_body}</div>
                  </div>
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
          chefName={mode === "customer" ? active.title : "You"}
          customerId={active.customer_id}
          meId={meId}
          meRole={mode}
          title={active.title}
          onClose={() => setActive(null)}
        />
      )}
    </>,
    document.body,
  );
}
