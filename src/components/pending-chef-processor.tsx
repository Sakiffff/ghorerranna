import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";

// Watches for sign-in and, if a guest had filled out the "Become a chef"
// form before creating their account, publishes that pending submission so
// their kitchen appears in the app the moment they're logged in.
export function PendingChefProcessor() {
  const { user } = useAuth();
  const ranFor = useRef<string | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    if (ranFor.current === user.id) return;
    ranFor.current = user.id;
    (async () => {
      const { loadPendingChef, submitPendingChef } = await import("@/lib/pending-chef");
      const pending = loadPendingChef();
      if (!pending) return;
      const result = await submitPendingChef(user.id, pending);
      if (result.ok) {
        toast.success("Your kitchen is live! 🎉", { description: `${result.dishCount} dish(es) published.` });
      } else {
        toast.error("We couldn't publish your kitchen automatically", { description: result.error });
      }
    })();
  }, [user?.id]);

  return null;
}
