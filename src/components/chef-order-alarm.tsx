import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { BellRing } from "lucide-react";
import logo from "@/assets/logo.png";

/**
 * Full-screen "new order" alarm for chefs.
 * - Subscribes to INSERTs on `order_groups` AND `daily_meal_orders` via Realtime.
 * - Also runs a 10s polling fallback so a flaky Realtime connection never
 *   makes the chef miss an order.
 * - Plays a soothing looped chime (Web Audio API, no asset required).
 * - Requests browser Notification permission on mount and fires an OS-level
 *   notification when the in-app alarm rings (works on desktop, Android, and
 *   installed iOS PWAs). iOS Safari still requires a prior user gesture for
 *   audio, so we unlock the AudioContext on the first tap/click anywhere.
 */
export function ChefOrderAlarm({
  chefIds,
  onAccept,
}: {
  chefIds: string[];
  onAccept: () => void;
}) {
  const [ringing, setRinging] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const seenRef = useRef<Set<string>>(new Set());
  const mountedAtRef = useRef<number>(Date.now());

  // Request notification permission as soon as the chef enters the app.
  useEffect(() => {
    try {
      if (typeof Notification !== "undefined" && Notification.permission === "default") {
        Notification.requestPermission().catch(() => {});
      }
    } catch {
      /* noop */
    }
  }, []);

  // If the chef opened the app from a push notification (`/chef?alarm=1`),
  // ring the full-screen alarm right away — this is what makes the push
  // handoff work across devices, browsers, and app-closed states.
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("alarm") === "1") {
        setRinging(true);
        startChime();
        buzz();
        const url = new URL(window.location.href);
        url.searchParams.delete("alarm");
        window.history.replaceState({}, "", url.toString());
      }
    } catch {
      /* noop */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Unlock audio on first user gesture (required by iOS/Safari).
  useEffect(() => {
    const unlock = () => {
      try {
        const Ctx =
          (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (Ctx && !audioCtxRef.current) {
          audioCtxRef.current = new Ctx();
        }
        audioCtxRef.current?.resume().catch(() => {});
      } catch {
        /* noop */
      }
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  const startChime = () => {
    try {
      const Ctx =
        (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!audioCtxRef.current && Ctx) audioCtxRef.current = new Ctx();
      const ctx = audioCtxRef.current;
      if (!ctx) return;
      ctx.resume().catch(() => {});
      const master = ctx.createGain();
      master.gain.value = 0.0001;
      master.connect(ctx.destination);
      master.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.4);

      const notes = [523.25, 659.25, 783.99]; // C5 E5 G5 — soothing major triad
      const oscs: OscillatorNode[] = [];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        g.gain.value = 0;
        osc.connect(g).connect(master);
        const t0 = ctx.currentTime + i * 0.15;
        g.gain.setValueAtTime(0, t0);
        g.gain.linearRampToValueAtTime(0.7, t0 + 0.05);
        for (let k = 0; k < 600; k++) {
          const start = t0 + k * 2.4;
          g.gain.setValueAtTime(0.7, start);
          g.gain.exponentialRampToValueAtTime(0.0001, start + 1.8);
          g.gain.setValueAtTime(0.0001, start + 1.81);
          g.gain.linearRampToValueAtTime(0.7, start + 2.4);
        }
        osc.start();
        oscs.push(osc);
      });

      stopRef.current = () => {
        try {
          master.gain.cancelScheduledValues(ctx.currentTime);
          master.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.2);
          setTimeout(() => oscs.forEach((o) => { try { o.stop(); } catch { /* noop */ } }), 250);
        } catch {
          /* noop */
        }
      };
    } catch {
      /* noop */
    }
  };

  const stopChime = () => {
    if (stopRef.current) {
      stopRef.current();
      stopRef.current = null;
    }
  };

  const buzz = () => {
    try {
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate([400, 200, 400, 200, 400]);
      }
    } catch {
      /* noop */
    }
  };

  const osNotify = () => {
    try {
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        const n = new Notification("New order! 🍽️", {
          body: "Open Ghorer Ranna to accept or reject it.",
          icon: "/icon-192.png",
          badge: "/icon-192.png",
          tag: "chef-new-order",
          requireInteraction: true,
        });
        n.onclick = () => {
          window.focus();
          n.close();
        };
      }
    } catch {
      /* noop */
    }
  };

  const trigger = (id: string) => {
    if (seenRef.current.has(id)) return;
    seenRef.current.add(id);
    setRinging(true);
    startChime();
    buzz();
    osNotify();
  };

  // When a web-push arrives while the chef already has the app open, the
  // service worker forwards it here so the same full-screen alarm appears
  // immediately even if Realtime is delayed or blocked by the browser.
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; tag?: string } | null;
      if (data?.type !== "chef-new-order-alarm") return;
      trigger(data.tag || `chef-new-order-push-${Date.now()}`);
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Realtime subscription + polling fallback
  useEffect(() => {
    if (chefIds.length === 0) return;
    mountedAtRef.current = Date.now();

    const handleRow = (row: { id?: string; chef_id?: string; created_at?: string } | null) => {
      if (!row?.id || !row.chef_id) return;
      if (!chefIds.includes(row.chef_id)) return;
      if (row.created_at) {
        const t = new Date(row.created_at).getTime();
        if (!Number.isNaN(t) && t < mountedAtRef.current - 5000) return;
      }
      trigger(row.id);
    };

    const channel = supabase
      .channel(`chef-new-order-alarm-${chefIds.join("-")}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "order_groups" },
        async (payload) => {
          // Only ring once the parent order's payment has been verified by admin.
          const row = payload.new as { id?: string; chef_id?: string; order_id?: string; created_at?: string };
          if (!row?.order_id) return;
          try {
            const { data } = await supabase
              .from("orders")
              .select("payment_status, payment_verified_at")
              .eq("id", row.order_id)
              .maybeSingle();
            if (data?.payment_status !== "paid") return;
            handleRow({ id: row.id, chef_id: row.chef_id, created_at: data.payment_verified_at ?? row.created_at });
          } catch {
            /* noop */
          }
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "daily_meal_orders" },
        (payload) => handleRow(payload.new as { id?: string; chef_id?: string; created_at?: string }),
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "daily_meal_orders" },
        (payload) => {
          const row = payload.new as { id?: string; chef_id?: string; payment_status?: string; payment_verified_at?: string };
          if (row?.payment_status !== "paid") return;
          handleRow({ id: row.id, chef_id: row.chef_id, created_at: row.payment_verified_at });
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders" },
        async (payload) => {
          const row = payload.new as { id?: string; payment_status?: string; payment_verified_at?: string };
          if (!row?.id || row.payment_status !== "paid") return;
          try {
            const { data } = await supabase
              .from("order_groups")
              .select("id, chef_id")
              .eq("order_id", row.id);
            (data ?? []).forEach((g) =>
              handleRow({ id: g.id, chef_id: g.chef_id, created_at: row.payment_verified_at }),
            );
          } catch {
            /* noop */
          }
        },
      )
      .subscribe();

    // Polling fallback — every 10s look for orders whose payment was just verified
    // (instant: orders.payment_status -> 'paid'; catering/meal-plans: daily_meal_orders.payment_status -> 'paid').
    // Note: we DO NOT poll order_groups.updated_at, because that fires when the
    // chef moves a status (e.g. "cooking") and would re-alarm the chef after they act.
    const poll = async () => {
      try {
        const sinceIso = new Date(mountedAtRef.current - 5000).toISOString();
        const [groupsRes, plansRes] = await Promise.all([
          supabase
            .from("order_groups")
            .select("id, chef_id, orders!inner(payment_status, payment_verified_at)")
            .in("chef_id", chefIds)
            .eq("orders.payment_status", "paid")
            .gte("orders.payment_verified_at", sinceIso)
            .limit(20),
          supabase
            .from("daily_meal_orders")
            .select("id, chef_id, payment_verified_at")
            .in("chef_id", chefIds)
            .eq("payment_status", "paid")
            .gte("payment_verified_at", sinceIso)
            .limit(20),
        ]);
        const groups = (groupsRes.data ?? []) as Array<{ id: string; chef_id: string; orders?: { payment_verified_at?: string } }>;
        const plans = (plansRes.data ?? []) as Array<{ id: string; chef_id: string; payment_verified_at?: string }>;
        groups.forEach((g) => handleRow({ id: g.id, chef_id: g.chef_id, created_at: g.orders?.payment_verified_at }));
        plans.forEach((p) => handleRow({ id: p.id, chef_id: p.chef_id, created_at: p.payment_verified_at }));
      } catch {
        /* noop */
      }
    };
    const interval = window.setInterval(poll, 10_000);


    return () => {
      supabase.removeChannel(channel);
      window.clearInterval(interval);
      stopChime();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chefIds.join(",")]);

  if (!ringing) return null;

  const reject = () => {
    stopChime();
    setRinging(false);
  };

  const goToOrders = () => {
    stopChime();
    setRinging(false);
    onAccept();
  };

  return (
    <div
      role="alertdialog"
      aria-label="New order alarm"
      data-testid="chef-order-alarm"
      className="fixed inset-0 z-[100] grid place-items-center bg-black/70 backdrop-blur-md animate-fade-in"
    >
      <div className="relative w-[min(92vw,420px)] rounded-3xl bg-gradient-to-b from-mango to-turmeric p-7 text-center shadow-2xl">
        <div className="mx-auto mb-4 grid h-24 w-24 place-items-center rounded-full bg-white/95 shadow-inner">
          <img src={logo} alt="Ghorer Ranna" className="h-16 w-16 animate-pulse" />
        </div>
        <div className="flex items-center justify-center gap-2 text-white">
          <BellRing className="h-5 w-5 animate-bounce" />
          <span className="text-xs font-black uppercase tracking-[0.25em]">Incoming</span>
        </div>
        <h2 className="mt-2 font-display text-4xl font-black text-white drop-shadow-sm">
          You got a new order!
        </h2>
        <p className="mt-2 text-sm font-medium text-white/90">
          Tap “Go to Orders” to start cooking, or reject this alert.
        </p>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <Button
            variant="secondary"
            className="h-12 rounded-2xl bg-white/95 font-bold text-charcoal hover:bg-white"
            onClick={reject}
          >
            Reject
          </Button>
          <Button
            className="h-12 rounded-2xl bg-charcoal font-black text-white hover:bg-charcoal/90"
            onClick={goToOrders}
          >
            Go to Orders
          </Button>
        </div>
      </div>
    </div>
  );
}
