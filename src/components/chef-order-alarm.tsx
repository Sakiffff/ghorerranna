import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { BellRing } from "lucide-react";

/**
 * Full-screen "new order" alarm for chefs.
 * - Subscribes to INSERTs on `order_groups` for this chef.
 * - Plays a soothing looped chime (Web Audio API, no asset required).
 * - Works on desktop + Android. iOS Safari requires a prior user gesture,
 *   so we unlock audio on the first tap/click anywhere in the chef app.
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
      // Soft attack
      master.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.4);

      const notes = [523.25, 659.25, 783.99]; // C5 E5 G5 — soothing major triad
      const oscs: OscillatorNode[] = [];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        // LFO-style gentle pulse per voice
        g.gain.value = 0;
        osc.connect(g).connect(master);
        const t0 = ctx.currentTime + i * 0.15;
        g.gain.setValueAtTime(0, t0);
        g.gain.linearRampToValueAtTime(0.7, t0 + 0.05);
        // Sustained loop pulses every 2.4s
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

  // Vibrate on mobile if supported
  const buzz = () => {
    try {
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate([400, 200, 400, 200, 400]);
      }
    } catch {
      /* noop */
    }
  };

  // Subscribe to new order_groups for these chefs
  useEffect(() => {
    if (chefIds.length === 0) return;
    mountedAtRef.current = Date.now();
    const channel = supabase
      .channel(`chef-new-order-alarm-${chefIds.join("-")}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "order_groups" },
        (payload) => {
          const row = payload.new as { id?: string; chef_id?: string; created_at?: string };
          if (!row?.id || !row.chef_id) return;
          if (!chefIds.includes(row.chef_id)) return;
          // Ignore old rows surfaced on reconnect
          if (row.created_at) {
            const t = new Date(row.created_at).getTime();
            if (!Number.isNaN(t) && t < mountedAtRef.current - 5000) return;
          }
          if (seenRef.current.has(row.id)) return;
          seenRef.current.add(row.id);
          setRinging(true);
          startChime();
          buzz();
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
      stopChime();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chefIds.join(",")]);

  if (!ringing) return null;

  const dismiss = () => {
    stopChime();
    setRinging(false);
  };

  const accept = () => {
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
          <img src="/icon-192.png" alt="GhorerRanna" className="h-16 w-16 animate-pulse" />
        </div>
        <div className="flex items-center justify-center gap-2 text-white">
          <BellRing className="h-5 w-5 animate-bounce" />
          <span className="text-xs font-black uppercase tracking-[0.25em]">Incoming</span>
        </div>
        <h2 className="mt-2 font-display text-4xl font-black text-white drop-shadow-sm">
          New Order!
        </h2>
        <p className="mt-2 text-sm font-medium text-white/90">
          A customer just placed an order with you. Tap Accept to start cooking.
        </p>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <Button
            variant="secondary"
            className="h-12 rounded-2xl bg-white/95 font-bold text-charcoal hover:bg-white"
            onClick={dismiss}
          >
            Dismiss
          </Button>
          <Button
            className="h-12 rounded-2xl bg-charcoal font-black text-white hover:bg-charcoal/90"
            onClick={accept}
          >
            Accept
          </Button>
        </div>
      </div>
    </div>
  );
}
