import { useCallback, useEffect, useState } from "react";
import { Bell, Settings, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { getVapidPublicKey, savePushSubscription } from "@/server/push.functions";

const SESSION_DISMISS_KEY = "gr_push_prompt_dismissed_session";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

function pushSupported() {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

async function getPushRegistration() {
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (existing) return existing;
  const registered = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  return navigator.serviceWorker.ready.then(() => registered, () => registered);
}

async function ensurePushSubscriptionSaved() {
  const reg = await getPushRegistration();
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    const { publicKey } = await getVapidPublicKey();
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
  }
  const json = sub.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    throw new Error("Notification subscription is missing browser keys");
  }
  await savePushSubscription({
    data: {
      endpoint: json.endpoint,
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
      user_agent: navigator.userAgent.slice(0, 400),
    },
  });
}

function permissionHelpText() {
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) {
    return "Notifications are blocked on this device. Open iPhone Settings, choose this app or Safari, then allow notifications.";
  }
  if (/android/.test(ua)) {
    return "Notifications are blocked on this device. Open browser site settings for Ghorer Ranna, then set notifications to Allow.";
  }
  return "Notifications are blocked in this browser. Open site settings for Ghorer Ranna, then set notifications to Allow.";
}

export function NotificationPrompt() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (typeof navigator === "undefined") return;
    const clear = () => {
      const n = navigator as Navigator & { clearAppBadge?: () => Promise<void> };
      n.clearAppBadge?.().catch(() => {});
    };
    clear();
    const onVis = () => { if (document.visibilityState === "visible") clear(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", clear);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("focus", clear);
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return;
    if (Notification.permission !== "default") return;

    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const reg = await navigator.serviceWorker.getRegistration("/sw.js");
        const existing = await reg?.pushManager.getSubscription();
        if (existing) return; // already subscribed on this device
      } catch {}
      const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || 0);
      if (dismissedAt && Date.now() - dismissedAt < DISMISS_HOURS * 3600_000) return;
      if (!cancelled) setOpen(true);
    }, 2500);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [user?.id]);

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setOpen(false);
  };

  const allow = async () => {
    setBusy(true);
    try {
      const reg =
        (await navigator.serviceWorker.getRegistration("/sw.js")) ||
        (await navigator.serviceWorker.register("/sw.js"));
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        if (perm === "denied") {
          toast.error("Notifications blocked. Enable them in your browser settings.");
        }
        dismiss();
        return;
      }
      if (!user) {
        toast.success("Notifications allowed — sign in to start receiving offers");
        dismiss();
        return;
      }
      const { publicKey } = await getVapidPublicKey();
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
      const json = sub.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
      await savePushSubscription({
        data: {
          endpoint: json.endpoint!,
          p256dh: json.keys!.p256dh!,
          auth: json.keys!.auth!,
          user_agent: navigator.userAgent.slice(0, 400),
        },
      });
      toast.success("You're in! 🔔 We'll send you the tasty stuff.");
      dismiss();
    } catch (e: any) {
      console.error(e);
      toast.error(e?.message || "Couldn't enable notifications");
      dismiss();
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-sm bg-cream rounded-3xl shadow-2xl border border-border overflow-hidden animate-in slide-in-from-bottom-6 duration-300">
        <button
          onClick={dismiss}
          aria-label="Close"
          className="absolute top-3 right-3 w-8 h-8 grid place-items-center rounded-full text-cocoa/70 hover:bg-black/5 transition"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="px-6 pt-8 pb-2 text-center">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-primary/70 grid place-items-center shadow-lg shadow-primary/30 mb-4">
            <Bell className="w-8 h-8 text-primary-foreground" />
          </div>
          <h2 className="text-xl font-bold text-cocoa mb-1.5 tracking-tight">
            Turn on notifications
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed px-2">
            Never miss out on fresh deals, new home chefs, and your order updates.
          </p>
        </div>

        <div className="p-5 pt-4 flex flex-col gap-2">
          <button
            onClick={allow}
            disabled={busy}
            className="w-full h-12 rounded-2xl bg-primary text-primary-foreground font-semibold text-sm shadow-md shadow-primary/30 hover:bg-primary/90 active:scale-[0.98] transition disabled:opacity-60"
          >
            {busy ? "Enabling…" : "Yes, notify me"}
          </button>
          <button
            onClick={dismiss}
            className="w-full h-11 rounded-2xl text-sm font-medium text-cocoa/70 hover:bg-black/5 transition"
          >
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
