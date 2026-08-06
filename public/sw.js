// Service worker for Ghorer Ranna: push notifications + asset cache.
// Bump CACHE_VERSION to invalidate old caches on deploy.
const CACHE_VERSION = "v8";
self.addEventListener("message", (e) => { if (e && e.data && e.data.type === "SKIP_WAITING") self.skipWaiting(); });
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

  // Cross-origin dish/chef photos (Supabase storage + image render endpoint):
  // cache-first so images already seen anywhere in the app paint instantly.
  if (url.origin !== self.location.origin) {
    const isRemoteImage =
      /\/storage\/v1\/(?:object|render\/image)\/public\//.test(url.pathname) ||
      (req.destination === "image" && ASSET_RE.test(url.pathname));
    if (!isRemoteImage) return;
    event.respondWith((async () => {
      const cache = await caches.open(ASSET_CACHE);
      const cached = await cache.match(req);
      if (cached) return cached;
      try {
        const res = await fetch(req);
        if (res && (res.ok || res.type === "opaque")) cache.put(req, res.clone()).catch(() => {});
        return res;
      } catch (_) {
        return cached || Response.error();
      }
    })());
    return;
  }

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
  const type = data.type || "general";
  const title = data.title || (type === "new_order_alert" ? "New order received! 🍽️" : "Ghorer Ranna");
  const tag = data.tag || (type === "new_order_alert" ? `chef-new-order-${data.orderId || data.groupId || data.planOrderId || Date.now()}` : "ghorer-ranna");
  // Chef "new order" pushes act as an alarm: sticky notification, aggressive
  // vibration, and a deep-link that the in-app alarm listens for so every
  // signed-in device (phone / laptop / installed PWA) rings simultaneously
  // — even when the app is closed.
  const isChefAlarm = type === "new_order_alert" || (typeof tag === "string" && tag.startsWith("chef-new-order-"));
  const targetUrl = isChefAlarm ? "/chef?alarm=1" : (data.url || "/");
  const options = {
    body: data.body || "",
    icon: data.icon || "/notification-icon.png",
    badge: "/notification-badge.png",
    image: data.image || undefined,
    tag,
    renotify: true,
    requireInteraction: isChefAlarm,
    silent: false,
    data: {
      type,
      url: targetUrl,
      isChefAlarm,
      orderId: data.orderId,
      groupId: data.groupId,
      planOrderId: data.planOrderId,
      summary: data.summary,
    },
    vibrate: isChefAlarm ? [500, 200, 500, 200, 500, 200, 500] : [80, 40, 80, 40, 80],
    actions: isChefAlarm
      ? [
          { action: "open", title: "Go to Orders" },
          { action: "dismiss", title: "Reject" },
        ]
      : [
          { action: "open", title: "Open app" },
          { action: "dismiss", title: "Dismiss" },
        ],
  };
  const tasks = [self.registration.showNotification(title, options)];
  if (isChefAlarm) {
    tasks.push(
      self.clients
        .matchAll({ type: "window", includeUncontrolled: true })
        .then((clients) =>
          Promise.all(
            clients.map((client) =>
              client.postMessage({
                type: "chef-new-order-alarm",
                title,
                body: options.body,
                url: options.data.url,
                tag,
              }),
            ),
          ),
        )
        .catch(() => {}),
    );
  }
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
