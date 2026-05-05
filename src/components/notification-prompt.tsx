import { useCallback, useEffect, useState } from "react";
import {
  Bell,
  BellRing,
  ChevronRight,
  Lock,
  MoreVertical,
  Settings,
  ToggleRight,
  X,
} from "lucide-react";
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
  return navigator.serviceWorker.ready.then(
    () => registered,
    () => registered,
  );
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
  const userId = user?.id;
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
    const onVis = () => {
      if (document.visibilityState === "visible") clear();
    };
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
      try {
        const reg = await navigator.serviceWorker.getRegistration("/");
        const existing = await reg?.pushManager.getSubscription();
        if (Notification.permission === "granted" && userId) {
          await ensurePushSubscriptionSaved().catch(() => {});
          return;
        }
        if (existing && Notification.permission === "granted") return;
      } catch {
        setPermission(Notification.permission);
      }
      if (sessionStorage.getItem(SESSION_DISMISS_KEY) === "1") return;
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
  }, [userId]);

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
    } catch (e: unknown) {
      console.error(e);
      toast.error(e instanceof Error ? e.message : "Couldn't enable notifications");
      dismiss();
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;

  const platform = detectPlatform();

  const androidSteps = [
    { icon: <MoreVertical className="w-4 h-4" />, label: "Tap the ⋮ menu (top right of Chrome)" },
    { icon: <Settings className="w-4 h-4" />, label: 'Tap "Settings"' },
    { icon: <ChevronRight className="w-4 h-4" />, label: 'Choose "Site settings"' },
    { icon: <Bell className="w-4 h-4" />, label: 'Tap "Notifications"' },
    {
      icon: <ChevronRight className="w-4 h-4" />,
      label: "Find ghorerranna.lovable.app in the Blocked list",
    },
    {
      icon: <ToggleRight className="w-4 h-4" />,
      label: 'Tap it, then switch "Notifications" to Allow',
    },
  ];
  const iosSteps = [
    { icon: <Settings className="w-4 h-4" />, label: "Open the iPhone Settings app" },
    {
      icon: <ChevronRight className="w-4 h-4" />,
      label: 'Scroll down and tap "Safari" (or this app if installed)',
    },
    { icon: <ChevronRight className="w-4 h-4" />, label: 'Tap "Notifications"' },
    { icon: <ToggleRight className="w-4 h-4" />, label: 'Turn "Allow Notifications" on' },
    {
      icon: <BellRing className="w-4 h-4" />,
      label: "Come back here and tap the bell to subscribe",
    },
  ];
  const desktopSteps = [
    { icon: <Lock className="w-4 h-4" />, label: "Tap the 🔒 lock icon in the address bar" },
    { icon: <Bell className="w-4 h-4" />, label: 'Find "Notifications" in the list' },
    { icon: <ToggleRight className="w-4 h-4" />, label: "Change it from Block to Allow" },
    { icon: <ChevronRight className="w-4 h-4" />, label: "Reload this page" },
  ];
  const steps =
    platform === "android" ? androidSteps : platform === "ios" ? iosSteps : desktopSteps;
  const platformLabel =
    platform === "android"
      ? "Android · Chrome"
      : platform === "ios"
        ? "iPhone · Safari"
        : "Browser settings";

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-sm bg-cream rounded-3xl shadow-2xl border border-border overflow-hidden animate-in slide-in-from-bottom-6 duration-300">
        <button
          onClick={dismiss}
          aria-label="Close"
          className="absolute top-3 right-3 w-8 h-8 grid place-items-center rounded-full text-cocoa/70 hover:bg-black/5 transition z-10"
        >
          <X className="w-4 h-4" />
        </button>

        {showHow ? (
          <>
            <div className="px-6 pt-8 pb-3 text-center">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-primary/70 grid place-items-center shadow-lg shadow-primary/30 mb-3">
                <Settings className="w-7 h-7 text-primary-foreground" />
              </div>
              <span className="inline-block text-[10px] font-bold tracking-widest uppercase text-primary bg-primary/10 px-2 py-1 rounded-full mb-2">
                {platformLabel}
              </span>
              <h2 className="text-lg font-bold text-cocoa tracking-tight">
                Allow notifications in 6 quick taps
              </h2>
              <p className="text-xs text-muted-foreground mt-1 px-2">
                Browsers don't let apps change this for you — follow these steps once and you're
                set.
              </p>
            </div>

            <ol className="px-5 pb-3 space-y-2">
              {steps.map((s, i) => (
                <li
                  key={i}
                  className="flex items-center gap-3 bg-white/70 border border-border rounded-2xl px-3 py-2.5"
                >
                  <span className="shrink-0 w-7 h-7 rounded-full bg-primary text-primary-foreground text-xs font-black grid place-items-center">
                    {i + 1}
                  </span>
                  <span className="shrink-0 w-8 h-8 rounded-lg bg-cream border border-border grid place-items-center text-cocoa">
                    {s.icon}
                  </span>
                  <span className="text-[13px] text-cocoa leading-snug">{s.label}</span>
                </li>
              ))}
            </ol>

            <div className="p-5 pt-2 flex flex-col gap-2">
              {platform === "android" && (
                <button
                  onClick={() => {
                    const host = window.location.host;
                    const url = `chrome://settings/content/siteDetails?site=https://${host}`;
                    navigator.clipboard?.writeText(url).catch(() => {});
                    toast.success("Link copied — paste in Chrome's address bar", { duration: 5000 });
                    try {
                      window.location.href = url;
                    } catch {
                      /* chrome:// blocked from JS — clipboard fallback */
                    }
                  }}
                  className="w-full h-12 rounded-2xl bg-primary text-primary-foreground font-semibold text-sm shadow-md shadow-primary/30 hover:bg-primary/90 active:scale-[0.98] transition"
                >
                  Copy shortcut to site settings
                </button>
              )}
              {platform === "ios" && (
                <a
                  href="app-settings:"
                  className="w-full h-12 rounded-2xl bg-primary text-primary-foreground font-semibold text-sm shadow-md shadow-primary/30 hover:bg-primary/90 active:scale-[0.98] transition grid place-items-center"
                >
                  Open iPhone Settings
                </a>
              )}
              <button
                onClick={dismiss}
                className={`w-full h-12 rounded-2xl ${platform === "desktop" ? "bg-primary text-primary-foreground shadow-md shadow-primary/30 hover:bg-primary/90" : "bg-black/5 text-cocoa hover:bg-black/10"} font-semibold text-sm active:scale-[0.98] transition`}
              >
                Got it
              </button>
              <button
                onClick={() => setShowHow(false)}
                className="w-full h-10 rounded-2xl text-xs font-medium text-cocoa/70 hover:bg-black/5 transition"
              >
                Back
              </button>
            </div>
          </>
        ) : (
          <>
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
                  ? "Your browser is blocking notifications for this site. We'll show you exactly how to fix it."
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
          </>
        )}
      </div>
    </div>
  );
}
