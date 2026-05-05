import { useCallback, useEffect, useState } from "react";
import { Bell, BellRing, ChevronRight, Lock, MoreVertical, Settings, ToggleRight, X } from "lucide-react";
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

type Platform = "ios" | "android" | "desktop";
function detectPlatform(): Platform {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return "ios";
  if (/android/.test(ua)) return "android";
  return "desktop";
}

export function NotificationPrompt() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showHow, setShowHow] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>("default");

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
    if (!pushSupported()) return;

    let cancelled = false;
    const showIfNeeded = async () => {
      setPermission(Notification.permission);
      if (sessionStorage.getItem(SESSION_DISMISS_KEY) === "1") return;
      try {
        const reg = await navigator.serviceWorker.getRegistration("/");
        const existing = await reg?.pushManager.getSubscription();
        if (existing && Notification.permission === "granted") {
          if (user) await ensurePushSubscriptionSaved().catch(() => {});
          return;
        }
      } catch {}
      if (!cancelled) setOpen(true);
    };
    const t = setTimeout(showIfNeeded, 1600);
    const onFocus = () => showIfNeeded();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      cancelled = true;
      clearTimeout(t);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [user?.id]);

  const dismiss = useCallback(() => {
    sessionStorage.setItem(SESSION_DISMISS_KEY, "1");
    setOpen(false);
    setShowHow(false);
  }, []);

  const allow = async () => {
    setBusy(true);
    try {
      if (!pushSupported()) {
        toast.error("Push notifications are not supported on this browser.");
        dismiss();
        return;
      }
      let perm = Notification.permission;
      if (perm === "denied") {
        setShowHow(true);
        return;
      }
      if (perm === "default") perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm !== "granted") {
        setShowHow(true);
        return;
      }
      if (!user) {
        toast.success("Notifications allowed — sign in to start receiving offers");
        dismiss();
        return;
      }
      await ensurePushSubscriptionSaved();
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
            {permission === "denied" ? (
              <Settings className="w-8 h-8 text-primary-foreground" />
            ) : (
              <Bell className="w-8 h-8 text-primary-foreground" />
            )}
          </div>
          <h2 className="text-xl font-bold text-cocoa mb-1.5 tracking-tight">
            {permission === "denied" ? "Allow notifications" : "Turn on notifications"}
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed px-2">
            {permission === "denied"
              ? permissionHelpText()
              : "Never miss out on fresh deals, new home chefs, and your order updates."}
          </p>
        </div>

        <div className="p-5 pt-4 flex flex-col gap-2">
          <button
            onClick={allow}
            disabled={busy}
            className="w-full h-12 rounded-2xl bg-primary text-primary-foreground font-semibold text-sm shadow-md shadow-primary/30 hover:bg-primary/90 active:scale-[0.98] transition disabled:opacity-60"
          >
            {busy ? "Checking…" : permission === "denied" ? "Show me how" : "Yes, notify me"}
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
