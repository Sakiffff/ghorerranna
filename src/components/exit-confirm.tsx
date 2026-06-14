import { useEffect, useState, useRef } from "react";
import { useLocation } from "@tanstack/react-router";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
} from "@/components/ui/alert-dialog";
import { Heart, UtensilsCrossed, Sparkles } from "lucide-react";
import logo from "@/assets/logo.png";

/**
 * Shows a friendly "are you sure you want to leave?" prompt.
 * - Native beforeunload covers tab close / refresh (browser-controlled message).
 * - Custom AlertDialog covers in-app browser back navigation via popstate.
 */
export function ExitConfirmDialog() {
  const [open, setOpen] = useState(false);
  const skipNext = useRef(false);
  const location = useLocation();
  const isHome = location.pathname === "/";

  const shouldGuardExit = () => {
    if (typeof window === "undefined") return false;
    if (!isHome) return false;
    if (sessionStorage.getItem("__gr_recovering_home") === "1") return false;
    return true;
  };

  // Native browser warning for tab close / refresh — only on home
  useEffect(() => {
    if (!shouldGuardExit()) return;
    const handler = (e: BeforeUnloadEvent) => {
      if (!shouldGuardExit()) return;
      e.preventDefault();
      e.returnValue = "";
      return "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isHome]);

  // Intercept browser back button only on the home page
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!shouldGuardExit()) return;
    window.history.pushState({ __exitGuard: true }, "");

    const onPop = () => {
      if (!shouldGuardExit()) return;
      if (skipNext.current) {
        skipNext.current = false;
        return;
      }
      window.history.pushState({ __exitGuard: true }, "");
      setOpen(true);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [isHome]);


  const stay = () => setOpen(false);
  const leave = () => {
    setOpen(false);
    skipNext.current = true;
    // Go back twice: once to remove sentinel, once to actually leave
    window.history.go(-2);
  };

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogContent className="max-w-[calc(100vw-1.5rem)] sm:max-w-md rounded-3xl border-0 p-0 overflow-hidden shadow-2xl">
        {/* Warm header with logo */}
        <div className="relative px-6 pt-7 pb-5 bg-gradient-to-br from-mango/30 via-turmeric/15 to-cream text-center">
          <div className="absolute inset-0 -z-10 opacity-40 bg-[radial-gradient(circle_at_top,_var(--tw-gradient-stops))] from-turmeric/40 to-transparent" />
          <div className="mx-auto w-20 h-20 rounded-2xl bg-background shadow-xl ring-4 ring-background grid place-items-center overflow-hidden">
            <img src={logo} alt="Ghorer Ranna" className="w-16 h-16 object-contain animate-float" />
          </div>
          <AlertDialogHeader className="mt-4 space-y-1.5">
            <AlertDialogTitle className="font-display text-2xl font-black text-cocoa text-center">
              Leaving so soon? 🥺
            </AlertDialogTitle>
            <AlertDialogDescription className="text-cocoa/70 text-sm text-center leading-relaxed px-2">
              Our home chefs were just getting their stoves warm for you. Are you sure you want to leave Ghorer Ranna?
            </AlertDialogDescription>
          </AlertDialogHeader>
        </div>

        {/* Cute action buttons */}
        <AlertDialogFooter className="flex-col sm:flex-col gap-2.5 p-5 pt-4 bg-background sm:space-x-0">
          <button
            onClick={stay}
            className="group w-full inline-flex items-center justify-center gap-2 bg-gradient-to-r from-mango via-turmeric to-mango bg-[length:200%_100%] hover:bg-[position:100%_0] text-cocoa font-black py-3.5 rounded-full text-sm sm:text-base transition-all shadow-[0_10px_30px_-10px_rgba(212,160,23,0.6)] ring-1 ring-turmeric/40"
          >
            <UtensilsCrossed className="w-4 h-4" strokeWidth={2.5} />
            <span>Okay, I'll stay for a bite</span>
            <Sparkles className="w-4 h-4 opacity-80" strokeWidth={2.5} />
          </button>
          <button
            onClick={leave}
            className="group w-full inline-flex items-center justify-center gap-2 bg-cream hover:bg-cocoa hover:text-cream text-cocoa/80 font-semibold py-3 rounded-full text-sm transition-all border border-border"
          >
            <Heart className="w-4 h-4 text-destructive" strokeWidth={2.5} />
            <span>Bye for now, see you soon</span>
          </button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
