import { createRouter, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { routeTree } from "./routeTree.gen";
import logo from "@/assets/logo.png";

export function isRecoverableStartupError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk [\w-]+ failed|Loading CSS chunk|Failed to load module script/i.test(message);
}

async function clearAppAssetCaches() {
  if (typeof window === "undefined" || !window.caches?.keys) return;
  const names = await window.caches.keys();
  await Promise.allSettled(names.filter((name) => /^gr-(assets|shell)-/.test(name)).map((name) => window.caches.delete(name)));
}

function DefaultErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  const [recovering, setRecovering] = useState(() => isRecoverableStartupError(error));

  useEffect(() => {
    if (!isRecoverableStartupError(error)) return;
    if (typeof window === "undefined") return;
    setRecovering(true);

    const recover = async () => {
      if (navigator.onLine === false) return;
      try {
        sessionStorage.setItem("__gr_recovering_home", "1");
        await clearAppAssetCaches();
      } finally {
        window.location.replace("/");
      }
    };

    if (navigator.onLine === false) {
      window.addEventListener("online", recover, { once: true });
      return () => window.removeEventListener("online", recover);
    }
    recover();
  }, [error]);

  if (recovering) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="text-center">
          <img src={logo} alt="Ghorer Ranna" className="mx-auto h-20 w-20 rounded-2xl object-contain shadow-md" />
          <div className="mt-6 flex justify-center gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-primary" />
            <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-primary [animation-delay:120ms]" />
            <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-primary [animation-delay:240ms]" />
          </div>
          <p className="mt-3 text-sm font-medium text-muted-foreground">Loading home…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <div className="relative mx-auto mb-6 h-20 w-20">
          <div className="absolute inset-0 -z-10 rounded-full bg-gradient-to-br from-mango/40 to-turmeric/30 blur-2xl" />
          <img src={logo} alt="Ghorer Ranna" className="h-20 w-20 rounded-2xl object-contain shadow-md" />
        </div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">Something burnt in the kitchen</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          An unexpected error occurred. Please try again.
        </p>
        {import.meta.env.DEV && error.message && (
          <pre className="mt-4 max-h-40 overflow-auto rounded-md bg-muted p-3 text-left font-mono text-xs text-destructive">
            {error.message}
          </pre>
        )}
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <button
            type="button"
            onClick={() => {
              reset();
              router.navigate({ to: "/" });
            }}
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </button>
        </div>
      </div>
    </div>
  );
}

export const getRouter = () => {
  const router = createRouter({
    routeTree,
    context: {},
    scrollRestoration: true,
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
    defaultPreloadDelay: 50,
    defaultErrorComponent: DefaultErrorComponent,
  });

  return router;
};
