import { useCallback, useEffect, useState } from "react";
import { useLocation } from "@tanstack/react-router";
import {
  Bell,
  BellOff,
  ChevronRight,
  Gift,
  Lock,
  MoreVertical,
  Settings,
  Sparkles,
  ToggleRight,
  Truck,
  X,
  
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { getVapidPublicKey, savePushSubscription } from "@/lib/push.functions";
import bell3dAsset from "@/assets/icon-bell-3d.png";




// Short cooldown so dismissing doesn't immediately re-pop on the same screen,
// but coming back to the homepage from anywhere re-shows it.
const COOLDOWN_KEY = "gr_push_prompt_cooldown_until";
const COOLDOWN_MS = 45 * 1000; // 45 seconds
const IOS_UNAVAILABLE_MESSAGE = "notification still not available in ios versions";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

type Platform = "ios" | "android" | "desktop";

function pushSupported() {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

function isStandalonePWA() {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia?.("(display-mode: standalone)").matches || nav.standalone === true;
}

function iosVersion(): number | null {
  if (typeof navigator === "undefined") return null;
  const m = navigator.userAgent.match(/OS (\d+)_(\d+)(?:_(\d+))? like Mac OS X/);
  if (!m) return null;
  return parseFloat(`${m[1]}.${m[2]}`);
}

/**
 * iOS only supports Web Push from iOS 16.4+ AND only when the site is
 * installed to the Home Screen (running in standalone display mode).
 */
function iosNeedsInstallFirst(platform: Platform) {
  if (platform !== "ios") return false;
  if (isStandalonePWA()) return false;
  return true;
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
  const location = useLocation();
  const pathname = location.pathname;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showHow, setShowHow] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [showFloating, setShowFloating] = useState(false);

  // Clear app icon badge on focus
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

  // Re-evaluate every time pathname changes (i.e. user lands/returns to "/")
  useEffect(() => {
    if (typeof window === "undefined") return;
    // CRITICAL: Only prompt signed-in users. Guests browsing as visitors
    // should never see the notification CTA or modal — the prompt is
    // strictly post-sign-up. As soon as they're signed in and land on the
    // home page, the effect re-runs and opens the modal.
    if (!userId) {
      setOpen(false);
      setShowFloating(false);
      return;
    }
    const isHome = pathname === "/";
    const platformNow = detectPlatform();

    if (platformNow === "ios") {
      setPermission("default");
      setShowFloating(false);
      setShowHow(false);
      if (!isHome) {
        setOpen(false);
        return;
      }
      const until = Number(sessionStorage.getItem(COOLDOWN_KEY) || 0);
      if (Date.now() < until) return;
      setOpen(true);
      return;
    }

    if (!pushSupported()) return;

    let cancelled = false;
    const evaluate = async () => {
      const perm = Notification.permission;
      setPermission(perm);

      // Already granted: silently ensure server has the subscription, hide UI
      if (perm === "granted") {
        try {
          await ensurePushSubscriptionSaved();
        } catch {
          /* ignore */
        }
        setOpen(false);
        setShowFloating(false);
        return;
      }

      // Not granted yet — keep the floating CTA visible everywhere so users
      // always have a one-tap path to enable.
      setShowFloating(true);

      // Auto-open the modal whenever they're on the homepage,
      // unless they just dismissed it within the cooldown window.
      if (!isHome) {
        setOpen(false);
        return;
      }
      const until = Number(sessionStorage.getItem(COOLDOWN_KEY) || 0);
      if (Date.now() < until) return;
      if (!cancelled) setOpen(true);
    };

    const t = setTimeout(evaluate, 1200);
    const onFocus = () => evaluate();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      cancelled = true;
      clearTimeout(t);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [pathname, userId]);

  const dismiss = useCallback(() => {
    sessionStorage.setItem(COOLDOWN_KEY, String(Date.now() + COOLDOWN_MS));
    setOpen(false);
    setShowHow(false);
  }, []);

  const allow = async () => {
    setBusy(true);
    try {
      const platformNow = detectPlatform();

      if (platformNow === "ios") {
        toast(IOS_UNAVAILABLE_MESSAGE);
        dismiss();
        return;
      }

      // iOS Safari can't subscribe to push until the app is added to the
      // Home Screen. Show the install-first walkthrough instead of failing.
      if (platformNow === "ios") {
        const ver = iosVersion();
        if (ver !== null && ver < 16.4) {
          toast.error("iOS 16.4 or newer is required for notifications. Please update iOS.");
          dismiss();
          return;
        }
        if (!isStandalonePWA()) {
          setShowHow(true);
          return;
        }
      }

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
        toast.success("Notifications allowed — log in to start receiving offers");
        dismiss();
        return;
      }
      await ensurePushSubscriptionSaved();
      toast.success("You're in! 🔔 We'll send you the tasty stuff.");
      setShowFloating(false);
      try {
        window.dispatchEvent(new Event("gr:notifications-enabled"));
      } catch {
        /* ignore */
      }
      dismiss();
    } catch (e: unknown) {
      console.error(e);
      toast.error(e instanceof Error ? e.message : "Couldn't enable notifications");
      dismiss();
    } finally {
      setBusy(false);
    }
  };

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
  const iosNeedsInstall = iosNeedsInstallFirst(platform);
  const iosSteps = iosNeedsInstall
    ? [
        {
          icon: <ChevronRight className="w-4 h-4" />,
          label: "Open this site in Safari (not Chrome or in-app browsers)",
        },
        {
          icon: <ChevronRight className="w-4 h-4" />,
          label: 'Tap the Share button (square with ↑) in the bottom toolbar',
        },
        {
          icon: <ChevronRight className="w-4 h-4" />,
          label: 'Scroll and tap "Add to Home Screen"',
        },
        {
          icon: <ChevronRight className="w-4 h-4" />,
          label: 'Tap "Add" — GhorerRanna now lives on your Home Screen',
        },
        {
          icon: <BellRing className="w-4 h-4" />,
          label: "Open the app from your Home Screen and tap the bell again",
        },
      ]
    : [
        { icon: <Settings className="w-4 h-4" />, label: "Open the iPhone Settings app" },
        {
          icon: <ChevronRight className="w-4 h-4" />,
          label: 'Scroll down and tap "GhorerRanna"',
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
    <>
      {/* Persistent floating CTA — visible on every page until enabled */}
      {showFloating && !open && (
        <button
          onClick={() => setOpen(true)}
          aria-label="Turn on notifications"
          className="fixed bottom-20 right-4 sm:bottom-6 sm:right-6 z-40 group flex items-center gap-2 pl-3 pr-4 py-2.5 rounded-full bg-gradient-to-r from-primary to-primary/80 text-primary-foreground shadow-xl shadow-primary/40 hover:scale-105 active:scale-95 transition animate-in slide-in-from-bottom-4 fade-in duration-500"
        >
          <span className="relative grid place-items-center w-7 h-7 rounded-full bg-white/20">
            <Bell className="w-4 h-4" />
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-mango ring-2 ring-primary animate-pulse" />
          </span>
          <span className="text-xs font-bold tracking-tight">Allow&nbsp; Me!</span>
        </button>
      )}

      {open && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 bg-black/40 backdrop-blur-xl animate-in fade-in duration-200">
          <div className="relative w-full max-w-sm bg-cream/95 backdrop-blur-2xl rounded-[28px] shadow-[0_24px_70px_-12px_rgba(0,0,0,0.35)] ring-1 ring-black/5 overflow-hidden animate-in slide-in-from-bottom-8 duration-300">
            <button
              onClick={dismiss}
              aria-label="Close"
              className="absolute top-3.5 right-3.5 w-8 h-8 grid place-items-center rounded-full bg-black/5 text-cocoa/60 hover:bg-black/10 hover:text-cocoa transition z-10"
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
                    {iosNeedsInstall
                      ? "Add GhorerRanna to your Home Screen"
                      : "Allow notifications in a few quick taps"}
                  </h2>
                  <p className="text-xs text-muted-foreground mt-1 px-2">
                    {iosNeedsInstall
                      ? "On iPhone, notifications only work after adding the app to your Home Screen. It takes 10 seconds."
                      : "Browsers don't let apps change this for you — follow these steps once and you're set."}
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
                        toast.success("Link copied — paste in Chrome's address bar", {
                          duration: 5000,
                        });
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
                {/* Hero with 3D bell icon */}
                <div className="relative px-6 pt-10 pb-5 text-center">
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-[radial-gradient(ellipse_at_top,theme(colors.primary/15),transparent_70%)]" />
                  <div className="relative mx-auto w-24 h-24 mb-4 animate-in zoom-in-50 duration-500">
                    <div className="absolute -inset-3 rounded-[36px] bg-primary/25 blur-2xl" />
                    <img
                      src={bell3dAsset}
                      alt=""
                      width={192}
                      height={192}
                      className="relative w-full h-full object-contain drop-shadow-[0_12px_24px_rgba(234,140,40,0.35)]"
                    />
                  </div>
                  <h2 className="relative text-[22px] font-bold text-cocoa mb-1.5 tracking-tight">
                    {permission === "denied"
                      ? "Re-enable notifications"
                      : "Get deals before they sell out"}
                  </h2>
                  <p className="relative text-[13px] text-muted-foreground leading-relaxed px-3">
                    {permission === "denied"
                      ? "You blocked notifications earlier — here's how to switch them back on."
                      : "Most home-cooked dishes sell out in under an hour. Be the first to know."}
                  </p>
                </div>


                {/* Benefits */}
                {permission !== "denied" && (
                  <ul className="px-5 pt-1 pb-1 space-y-2">
                    {[
                      {
                        icon: <Gift className="w-4 h-4" />,
                        title: "Exclusive offers",
                        body: "Subscriber-only discounts up to 30% off",
                      },
                      {
                        icon: <Sparkles className="w-4 h-4" />,
                        title: "New chefs first",
                        body: "Try fresh menus before anyone else",
                      },
                      {
                        icon: <Truck className="w-4 h-4" />,
                        title: "Live order updates",
                        body: "Know exactly when your food's at the door",
                      },
                    ].map((b) => (
                      <li
                        key={b.title}
                        className="flex items-start gap-3 bg-white/70 ring-1 ring-black/[0.04] rounded-2xl px-3 py-2.5"
                      >
                        <span className="shrink-0 mt-0.5 w-8 h-8 rounded-xl bg-gradient-to-br from-primary/15 to-mango/15 text-primary grid place-items-center ring-1 ring-primary/10">
                          {b.icon}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-cocoa leading-tight">
                            {b.title}
                          </p>
                          <p className="text-[11px] text-muted-foreground leading-snug">{b.body}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="p-5 pt-3 flex flex-col gap-1.5">
                  <button
                    onClick={allow}
                    disabled={busy}
                    className="relative w-full h-12 rounded-2xl bg-gradient-to-b from-primary to-[hsl(var(--primary)/0.88)] text-primary-foreground font-semibold text-[15px] tracking-tight shadow-[0_8px_24px_-6px_hsl(var(--primary)/0.55),inset_0_1px_0_rgba(255,255,255,0.25)] hover:brightness-[1.04] active:scale-[0.985] transition disabled:opacity-60 flex items-center justify-center gap-2"
                  >
                    {busy
                      ? "Just a sec…"
                      : permission === "denied"
                        ? "Show me how"
                        : "Turn on notifications"}
                  </button>
                  <button
                    onClick={dismiss}
                    className="w-full h-11 rounded-2xl text-[13px] font-medium text-cocoa/55 hover:text-cocoa hover:bg-black/[0.04] transition"
                  >
                    Maybe later
                  </button>
                  <p className="text-center text-[10px] text-muted-foreground/70 px-4 mt-1">
                    🔒 One tap to enable · Turn off anytime · No spam, ever
                  </p>
                </div>

              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
