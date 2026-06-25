// Service worker for Ghorer Ranna: push notifications + asset cache.
// Bump CACHE_VERSION to invalidate old caches on deploy.
const CACHE_VERSION = "v5";
self.addEventListener("message", (e) => { if (e const CACHE_VERSION = "v4";const CACHE_VERSION = "v4"; e.data const CACHE_VERSION = "v4";const CACHE_VERSION = "v4"; e.data.type === "SKIP_WAITING") self.skipWaiting(); });
const ASSET_CACHE = `gr-assets-${CACHE_VERSION}`;
const SHELL_CACHE = `gr-shell-${CACHE_VERSION}`;
const HOME_URL = "/";

self.addEventListener("install", (e) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    // Drop any caches from previous versions.
    const names = await caches.keys();
    await Promise.all(
      names
        .filter((n) => (n.startsWith("gr-assets-") && n !== ASSET_CACHE) || (n.startsWith("gr-shell-") && n !== SHELL_CACHE))
        .map((n) => caches.delete(n)),
    );
    await self.clients.claim();
  })());
});

// Stale-while-revalidate for hashed static assets (JS/CSS/fonts/images).
// Never cache HTML navigations (so deploys are picked up immediately) and
// never cache API/auth/Supabase calls.
const ASSET_RE = /\.(?:js|mjs|css|woff2?|ttf|otf|png|jpg|jpeg|webp|svg|ico)(?:\?.*)?$/i;

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  let url;
  try { url = new URL(req.url); } catch { return; }

  if (url.origin !== self.location.origin) return;
  if (req.mode === "navigate") {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE);
      try {
        const res = await fetch(req);
        if (res && res.ok && res.type === "basic") {
          cache.put(HOME_URL, res.clone()).catch(() => {});
        }
        return res;
      } catch (_) {
        const cachedHome = await cache.match(HOME_URL);
        if (cachedHome) return cachedHome;
        return new Response("Loading home…", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
      }
    })());
    return;
  }
  if (url.pathname.startsWith("/api/")) return;
  if (url.pathname.startsWith("/_server")) return;
  // Vite dev modules/optimized deps are intentionally volatile. Caching them
  // can leave the preview requesting old chunk files that Vite answers with
  // "504 Outdated Optimize Dep", causing a blank screen until caches clear.
  if (url.pathname.startsWith("/node_modules/")) return;
  if (url.pathname.startsWith("/src/")) return;
  if (url.pathname.startsWith("/@")) return;
  if (!ASSET_RE.test(url.pathname)) return;

  event.respondWith((async () => {
    const cache = await caches.open(ASSET_CACHE);
    const cached = await cache.match(req);
    const network = fetch(req).then((res) => {
      if (res && res.ok && res.type === "basic") {
        cache.put(req, res.clone()).catch(() => {});
      }
      return res;
    }).catch(() => cached);
    return cached || network;
  })());
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (_) {
    data = { title: "Ghorer Ranna", body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Ghorer Ranna";
  const options = {
    body: data.body || "",
    icon: data.icon || "/notification-icon.png",
    badge: "/notification-badge.png",
    image: data.image || undefined,
    tag: data.tag || "ghorer-ranna",
    renotify: !!data.tag,
    requireInteraction: false,
    silent: false,
    data: { url: data.url || "/" },
    vibrate: [80, 40, 80, 40, 80],
    actions: [
      { action: "open", title: "Open app" },
      { action: "dismiss", title: "Dismiss" },
    ],
  };
  const tasks = [self.registration.showNotification(title, options)];
  if (self.navigator && "setAppBadge" in self.navigator) {
    tasks.push(self.navigator.setAppBadge(typeof data.badgeCount === "number" ? data.badgeCount : 1).catch(() => {}));
  }
  event.waitUntil(Promise.all(tasks));
});

self.addEventListener("notificationclick", (event) => {
  if (self.navigator && "clearAppBadge" in self.navigator) {
    self.navigator.clearAppBadge().catch(() => {});
  }
  event.notification.close();
  if (event.action === "dismiss") return;
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const c of clients) {
        if ("focus" in c) {
          c.navigate(url).catch(() => {});
          return c.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
    }),
  );
});
