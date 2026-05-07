import { useEffect, useState } from "react";
import { Download, Smartphone, Share, Plus, X, MoreVertical } from "lucide-react";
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
    // iOS
    (window.navigator as any).standalone === true
  );
}

function isIOS() {
  if (typeof navigator === "undefined") return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

function isIOSSafari() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|GSA|FBAN|FBAV|Instagram|Line|MicroMessenger/i.test(ua);
}

export function InstallAppButton({ variant = "header", alwaysShow = false }: { variant?: "header" | "inline"; alwaysShow?: boolean }) {
  const [deferred, setDeferred] = useState<BIPEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [iosOpen, setIosOpen] = useState(false);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (isStandalone()) {
      setInstalled(true);
      return;
    }
    // Pick up an event captured before this component mounted (root shell script).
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
      if (!recentlyDismissed) setShow(true);
    };
    const onBIPReady = () => {
      const ev = (window as any).__bipEvent as BIPEvent | null;
      if (ev) {
        setDeferred(ev);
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

    if (isIOS() && !recentlyDismissed) setShow(true);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBIP);
      window.removeEventListener("__bipReady", onBIPReady);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed) return null;
  if (!alwaysShow && !show && !deferred && !isIOS()) return null;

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
      setIosOpen(true);
    }
  };

  const buttonClass =
    variant === "header"
      ? "group relative inline-flex items-center gap-1.5 h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-full bg-gradient-to-br from-primary via-mango to-turmeric text-cream font-bold text-xs sm:text-sm shadow-lg shadow-primary/30 hover:shadow-xl hover:shadow-primary/40 hover:scale-105 active:scale-95 transition-all border border-primary/20 overflow-hidden"
      : "group relative inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-gradient-to-br from-primary via-mango to-turmeric text-cream font-bold text-sm shadow-xl shadow-primary/30 hover:shadow-2xl hover:scale-[1.02] active:scale-95 transition-all";

  return (
    <>
      <button onClick={handleClick} className={buttonClass} aria-label="Install Ghorer Ranna app">
        <span className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
        <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 relative" />
        <span className="relative hidden xs:inline sm:inline">Install app</span>
      </button>

      <Dialog open={iosOpen} onOpenChange={setIosOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <div className="mx-auto mb-2 grid place-items-center w-14 h-14 rounded-2xl bg-gradient-to-br from-primary via-mango to-turmeric text-cream shadow-lg">
              <Smartphone className="w-7 h-7" />
            </div>
            <DialogTitle className="text-center font-display text-xl">
              Install Ghorer Ranna
            </DialogTitle>
            <DialogDescription className="text-center">
              Add the app to your iPhone home screen for the full experience — including push notifications.
            </DialogDescription>
          </DialogHeader>
          {isIOS() && !isIOSSafari() && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs p-3 mt-2">
              You're using a different browser. Open this page in <span className="font-semibold">Safari</span> first — only Safari can add the app to your Home Screen on iPhone.
            </div>
          )}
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
          <Button
            variant="ghost"
            onClick={() => {
              localStorage.setItem(DISMISS_KEY, String(Date.now()));
              setIosOpen(false);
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
