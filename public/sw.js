// Service worker for Ghorer Ranna push notifications
self.addEventListener("install", (e) => {
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(self.clients.claim());
});

// No-op fetch handler — required for Chrome/Android to consider the app
// installable and fire the `beforeinstallprompt` event.
self.addEventListener("fetch", () => {});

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
