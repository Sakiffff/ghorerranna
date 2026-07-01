import { useEffect, useState } from "react";
import { Bell, BellOff, BellRing } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { removePushSubscription } from "@/lib/push.functions";
import { ensurePushSubscriptionSaved, iosNeedsInstalledAppForPush, pushSupported } from "@/lib/push-client";

const IOS_INSTALL_MESSAGE = "Install the app from Safari first, then open it to enable phone notifications.";

type Status = "unsupported" | "ios-unavailable" | "denied" | "off" | "on" | "loading";

export function EnablePushButton({ compact = false }: { compact?: boolean }) {
  const { user } = useAuth();
  const [status, setStatus] = useState<Status>("loading");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (typeof window === "undefined") return;
      if (iosNeedsInstalledAppForPush()) {
        if (!cancelled) setStatus("ios-unavailable");
        return;
      }
      if (!pushSupported()) {
        if (!cancelled) setStatus("unsupported");
        return;
      }
      if (Notification.permission === "denied") {
        if (!cancelled) setStatus("denied");
        return;
      }
      try {
        const reg = await navigator.serviceWorker.getRegistration("/");
        const sub = await reg?.pushManager.getSubscription();
        if (sub && user) {
          await ensurePushSubscriptionSaved();
        }
        if (!cancelled) setStatus(sub ? "on" : "off");
      } catch {
        if (!cancelled) setStatus("off");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const enable = async () => {
    if (!user) {
      toast.error("Please log in to enable notifications");
      return;
    }
    if (iosNeedsInstalledAppForPush()) {
      setStatus("ios-unavailable");
      toast(IOS_INSTALL_MESSAGE);
      return;
    }
    if (!pushSupported()) {
      setStatus("unsupported");
      toast.error("Push notifications are not supported on this browser.");
      return;
    }
    // CRITICAL: requestPermission MUST run synchronously inside the click
    // gesture — any `await` before it can cause some browsers (Safari,
    // Firefox) to silently drop the prompt. Kick it off first, then do the
    // SW registration / subscribe work after the user responds.
    let permPromise: Promise<NotificationPermission> | NotificationPermission;
    if (Notification.permission === "default") {
      permPromise = Notification.requestPermission();
    } else {
      permPromise = Notification.permission;
    }
    setStatus("loading");
    try {
      const perm = await permPromise;
      if (perm !== "granted") {
        setStatus(perm === "denied" ? "denied" : "off");
        toast.error("Notifications are blocked — you'll miss order and chef alerts. Re-enable them from this browser's site settings.", {
          duration: 7000,
        });
        return;
      }
      await ensurePushSubscriptionSaved();
      setStatus("on");
      try {
        window.dispatchEvent(new Event("gr:notifications-enabled"));
      } catch {
        /* ignore */
      }
      toast.success("Notifications enabled 🔔");
    } catch (e: any) {
      console.error(e);
      setStatus("off");
      toast.error(e?.message || "Could not enable notifications");
    }
  };

  const disable = async () => {
    setStatus("loading");
    try {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        const endpoint = sub.endpoint;
        await sub.unsubscribe();
        await removePushSubscription({ data: { endpoint } });
      }
      setStatus("off");
      toast("Notifications turned off");
    } catch (e: any) {
      console.error(e);
      toast.error("Could not disable notifications");
    }
  };

  if (status === "unsupported") {
    return compact ? null : (
      <div className="flex items-center gap-2 text-xs text-muted-foreground px-3 py-2">
        <BellOff className="w-4 h-4" /> Push not supported on this browser
      </div>
    );
  }

  if (status === "ios-unavailable") {
    return compact ? null : (
      <div className="flex items-center gap-2 text-xs text-muted-foreground px-3 py-2">
        <BellOff className="w-4 h-4" /> {IOS_INSTALL_MESSAGE}
      </div>
    );
  }

  const isOn = status === "on";
  const isDenied = status === "denied";
  const loading = status === "loading";

  if (compact) {
    return (
      <button
        onClick={isOn ? disable : enable}
        disabled={loading}
        aria-label={isOn ? "Disable notifications" : "Enable notifications"}
        className={`relative inline-flex items-center justify-center h-9 w-9 sm:h-10 sm:w-10 rounded-full border transition-colors ${
          isOn
            ? "bg-leaf/15 border-leaf/40 text-leaf"
            : "bg-cream border-border text-cocoa hover:border-primary"
        } ${loading || isDenied ? "opacity-60" : ""}`}
        title={isDenied ? "Blocked in browser settings" : isOn ? "Notifications on" : "Enable notifications"}
      >
        {isOn ? <BellRing className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
      </button>
    );
  }

  return (
    <button
      onClick={isOn ? disable : enable}
    disabled={loading}
      className={`w-full flex items-center gap-3 px-3 py-3 text-left rounded-xl transition group ${
        isOn ? "bg-leaf/10 text-leaf hover:bg-leaf/15" : "text-cocoa hover:bg-cream"
      } ${loading || isDenied ? "opacity-70" : ""}`}
    >
      <span
        className={`w-9 h-9 rounded-full grid place-items-center shrink-0 ${
          isOn ? "bg-leaf/20 text-leaf" : "bg-cream text-cocoa border border-border"
        }`}
      >
        {isOn ? <BellRing className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-semibold truncate">
          {isOn ? "Push notifications on" : "Enable push notifications"}
        </span>
        <span className="block text-[11px] text-muted-foreground truncate">
          {isDenied
            ? "Blocked — enable in your browser site settings"
            : isOn
            ? "Get order & offer alerts on your lock screen"
            : "Order updates & deals on your lock screen"}
        </span>
      </span>
    </button>
  );
}
