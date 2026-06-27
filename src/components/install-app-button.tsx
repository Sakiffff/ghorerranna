import { useEffect, useState } from "react";
import { Download, Smartphone, Share, Plus, X, MoreVertical, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

type BIPEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "gr-install-dismissed-at";
const DISMISS_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

function isStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.matchMedia?.("(display-mode: fullscreen)").matches ||
    window.matchMedia?.("(display-mode: minimal-ui)").matches ||
    (window.navigator as any).standalone === true ||
    document.referrer.startsWith("android-app://")
  );
}

function ua() {
  if (typeof navigator === "undefined") return "";
  return navigator.userAgent || "";
}

function isIOS() {
  return /iphone|ipad|ipod/i.test(ua());
}

function isAndroid() {
  return /Android/i.test(ua());
}

function isIOSSafari() {
  const u = ua();
  return /iphone|ipad|ipod/i.test(u) && /Safari/.test(u) && !/CriOS|FxiOS|EdgiOS|GSA|FBAN|FBAV|Instagram|Line|MicroMessenger/i.test(u);
}

function isInAppBrowser() {
  // Facebook, Instagram, Line, WeChat, TikTok in-app browsers — these block PWA install.
  return /FBAN|FBAV|Instagram|Line|MicroMessenger|TikTok|Snapchat/i.test(ua());
}

function isAndroidChromeLike() {
  const u = ua();
  // Real Chrome / Edge / Samsung Internet support beforeinstallprompt.
  return isAndroid() && !isInAppBrowser();
}

function isMacSafari() {
  const u = ua();
  return /Macintosh/.test(u) && /Safari/.test(u) && !/Chrome|Chromium|Edg|OPR|Brave/i.test(u);
}

function isBrave() {
  const nav = typeof navigator !== "undefined" ? (navigator as unknown as { brave?: { isBrave?: () => Promise<boolean> } }) : undefined;
  // Brave exposes navigator.brave; sync check is fine for UI hinting.
  return !!nav?.brave;
}

function isDesktopChromiumLike() {
  const u = ua();
  if (isIOS() || isAndroid()) return false;
  return /Chrome|Chromium|Edg|OPR|Brave/i.test(u);
}

export function InstallAppButton({ variant = "header", alwaysShow = false }: { variant?: "header" | "inline"; alwaysShow?: boolean }) {
  const [deferred, setDeferred] = useState<BIPEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [show, setShow] = useState(false);

  useEffect(() => {
    // Re-evaluate standalone on every relevant lifecycle event so the button
    // reappears after the user uninstalls the PWA and returns to the site.
    const recomputeInstalled = () => setInstalled(isStandalone());
    recomputeInstalled();

    const pre = (typeof window !== "undefined" ? (window as any).__bipEvent : null) as BIPEvent | null;
    if (pre) setDeferred(pre);

    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.getRegistration("/").then((reg) => {
        if (!reg) navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
      }).catch(() => {});
    }
    const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || 0);
    const recentlyDismissed = Date.now() - dismissedAt < DISMISS_MS;

    const onBIP = (e: Event) => {
      e.preventDefault();
      (window as any).__bipEvent = e;
      setDeferred(e as BIPEvent);
      // If the browser is offering an install prompt, the app is definitely
      // NOT currently installed in this browser profile — clear stale state.
      setInstalled(false);
      if (!recentlyDismissed) setShow(true);
    };
    const onBIPReady = () => {
      const ev = (window as any).__bipEvent as BIPEvent | null;
      if (ev) {
        setDeferred(ev);
        setInstalled(false);
        if (!recentlyDismissed) setShow(true);
      }
    };
    const onInstalled = () => {
      setInstalled(true);
      setShow(false);
      setDeferred(null);
      (window as any).__bipEvent = null;
    };

    window.addEventListener("beforeinstallprompt", onBIP);
    window.addEventListener("__bipReady", onBIPReady);
    window.addEventListener("appinstalled", onInstalled);

    // Live display-mode tracking — flips back to false after uninstall.
    const mql = typeof window !== "undefined" ? window.matchMedia?.("(display-mode: standalone)") : null;
    mql?.addEventListener?.("change", recomputeInstalled);
    window.addEventListener("pageshow", recomputeInstalled);
    window.addEventListener("focus", recomputeInstalled);
    document.addEventListener("visibilitychange", recomputeInstalled);

    if ((isIOS() || isAndroid()) && !recentlyDismissed) setShow(true);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBIP);
      window.removeEventListener("__bipReady", onBIPReady);
      window.removeEventListener("appinstalled", onInstalled);
      mql?.removeEventListener?.("change", recomputeInstalled);
      window.removeEventListener("pageshow", recomputeInstalled);
      window.removeEventListener("focus", recomputeInstalled);
      document.removeEventListener("visibilitychange", recomputeInstalled);
    };
  }, []);


  if (installed) return null;
  // Show the install entry on every popular browser — including desktop
  // Chrome / Brave / Edge / Safari — even when beforeinstallprompt is
  // suppressed (Brave hides it; Safari never fires it). The help dialog
  // walks the user through their browser's exact install step.
  const supported = isIOS() || isAndroid() || isDesktopChromiumLike() || isMacSafari();
  if (!alwaysShow && !show && !deferred && !supported) return null;

  const handleClick = async () => {
    if (deferred) {
      await deferred.prompt();
      const choice = await deferred.userChoice;
      if (choice.outcome === "dismissed") {
        localStorage.setItem(DISMISS_KEY, String(Date.now()));
        setShow(false);
      }
      setDeferred(null);
    } else {
      setHelpOpen(true);
    }
  };

  const buttonClass =
    variant === "header"
      ? "group relative inline-flex items-center gap-1.5 h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-full bg-gradient-to-br from-primary via-mango to-turmeric text-cream font-bold text-xs sm:text-sm shadow-lg shadow-primary/30 hover:shadow-xl hover:shadow-primary/40 hover:scale-105 active:scale-95 transition-all border border-primary/20 overflow-hidden"
      : "group relative inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-gradient-to-br from-primary via-mango to-turmeric text-cream font-bold text-sm shadow-xl shadow-primary/30 hover:shadow-2xl hover:scale-[1.02] active:scale-95 transition-all";

  const showIOSHelp = isIOS();
  const showInAppHelp = !isIOS() && isInAppBrowser();
  const showAndroidHelp = !isIOS() && !isInAppBrowser() && isAndroid();
  const showDesktopHelp = !isIOS() && !isAndroid() && !isInAppBrowser();
  const desktopBrand = isBrave() ? "Brave" : isMacSafari() ? "Safari" : "Chrome / Edge";

  return (
    <>
      <button onClick={handleClick} className={buttonClass} aria-label="Install Ghorer Ranna app">
        <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
        <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 relative" />
        <span className="relative hidden xs:inline sm:inline">Install app</span>
      </button>

      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <div className="mx-auto mb-2 grid place-items-center w-14 h-14 rounded-2xl bg-gradient-to-br from-primary via-mango to-turmeric text-cream shadow-lg">
              <Smartphone className="w-7 h-7" />
            </div>
            <DialogTitle className="text-center font-display text-xl">
              Install Ghorer Ranna
            </DialogTitle>
            <DialogDescription className="text-center">
              {showInAppHelp
                ? "You're inside another app's browser. Open this page in Chrome to install."
                : showIOSHelp
                ? "Add the app to your iPhone home screen for the full experience — including push notifications."
                : "Add the app to your home screen for the full experience — including push notifications."}
            </DialogDescription>
          </DialogHeader>

          {showIOSHelp && !isIOSSafari() && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs p-3 mt-2">
              You're using a different browser. Open this page in <span className="font-semibold">Safari</span> first — only Safari can add the app to your Home Screen on iPhone.
            </div>
          )}

          {showInAppHelp && (
            <ol className="space-y-3 mt-2">
              <li className="flex items-start gap-3 rounded-xl border bg-cream/40 p-3">
                <span className="grid place-items-center w-7 h-7 rounded-full bg-primary text-cream text-xs font-black shrink-0">1</span>
                <div className="text-sm">
                  Tap the <MoreVertical className="w-4 h-4 inline mx-1 text-primary" />
                  <span className="font-semibold">menu</span> at the top right.
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-xl border bg-cream/40 p-3">
                <span className="grid place-items-center w-7 h-7 rounded-full bg-primary text-cream text-xs font-black shrink-0">2</span>
                <div className="text-sm">
                  Choose <ExternalLink className="w-4 h-4 inline mx-1 text-primary" />
                  <span className="font-semibold">Open in Chrome</span> (or your default browser).
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-xl border bg-cream/40 p-3">
                <span className="grid place-items-center w-7 h-7 rounded-full bg-primary text-cream text-xs font-black shrink-0">3</span>
                <div className="text-sm">
                  Then tap <span className="font-semibold">Install app</span> again.
                </div>
              </li>
            </ol>
          )}

          {showIOSHelp && (
            <ol className="space-y-3 mt-2">
              <li className="flex items-start gap-3 rounded-xl border bg-cream/40 p-3">
                <span className="grid place-items-center w-7 h-7 rounded-full bg-primary text-cream text-xs font-black shrink-0">1</span>
                <div className="text-sm">
                  Tap the <Share className="w-4 h-4 inline mx-1 text-primary" />
                  <span className="font-semibold">Share</span> button at the bottom of Safari.
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-xl border bg-cream/40 p-3">
                <span className="grid place-items-center w-7 h-7 rounded-full bg-primary text-cream text-xs font-black shrink-0">2</span>
                <div className="text-sm">
                  Choose <Plus className="w-4 h-4 inline mx-1 text-primary" />
                  <span className="font-semibold">Add to Home Screen</span>.
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-xl border bg-cream/40 p-3">
                <span className="grid place-items-center w-7 h-7 rounded-full bg-primary text-cream text-xs font-black shrink-0">3</span>
                <div className="text-sm">Tap <span className="font-semibold">Add</span> — you're done!</div>
              </li>
            </ol>
          )}

          {showAndroidHelp && (
            <ol className="space-y-3 mt-2">
              <li className="flex items-start gap-3 rounded-xl border bg-cream/40 p-3">
                <span className="grid place-items-center w-7 h-7 rounded-full bg-primary text-cream text-xs font-black shrink-0">1</span>
                <div className="text-sm">
                  Tap the <MoreVertical className="w-4 h-4 inline mx-1 text-primary" />
                  <span className="font-semibold">menu</span> at the top right of your browser.
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-xl border bg-cream/40 p-3">
                <span className="grid place-items-center w-7 h-7 rounded-full bg-primary text-cream text-xs font-black shrink-0">2</span>
                <div className="text-sm">
                  Choose <Plus className="w-4 h-4 inline mx-1 text-primary" />
                  <span className="font-semibold">Install app</span> or <span className="font-semibold">Add to Home screen</span>.
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-xl border bg-cream/40 p-3">
                <span className="grid place-items-center w-7 h-7 rounded-full bg-primary text-cream text-xs font-black shrink-0">3</span>
                <div className="text-sm">Tap <span className="font-semibold">Install</span> — you're done!</div>
              </li>
            </ol>
          )}

          {showDesktopHelp && !showAndroidHelp && (
            <ol className="space-y-3 mt-2">
              <li className="flex items-start gap-3 rounded-xl border bg-cream/40 p-3">
                <span className="grid place-items-center w-7 h-7 rounded-full bg-primary text-cream text-xs font-black shrink-0">1</span>
                <div className="text-sm">
                  In <span className="font-semibold">{desktopBrand}</span>, look for the
                  <Download className="w-4 h-4 inline mx-1 text-primary" />
                  <span className="font-semibold">Install</span> icon in the address bar
                  {isMacSafari() ? " — or open the File menu." : ", or open the browser menu."}
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-xl border bg-cream/40 p-3">
                <span className="grid place-items-center w-7 h-7 rounded-full bg-primary text-cream text-xs font-black shrink-0">2</span>
                <div className="text-sm">
                  Choose <span className="font-semibold">{isMacSafari() ? "Add to Dock" : "Install Ghorer Ranna"}</span>.
                </div>
              </li>
              <li className="flex items-start gap-3 rounded-xl border bg-cream/40 p-3">
                <span className="grid place-items-center w-7 h-7 rounded-full bg-primary text-cream text-xs font-black shrink-0">3</span>
                <div className="text-sm">Launch it from your dock or start menu — no browser bar.</div>
              </li>
            </ol>
          )}



          <Button
            variant="ghost"
            onClick={() => {
              localStorage.setItem(DISMISS_KEY, String(Date.now()));
              setHelpOpen(false);
              setShow(false);
            }}
            className="mt-2"
          >
            <X className="w-4 h-4 mr-1.5" /> Don't show again
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
