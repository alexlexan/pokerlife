// PokerLife service worker: browser push only (no caching, no offline). Registered by the «Уведомления» card on /me
// (features/notification-settings, usePushDevice). The API (api/src/lib/notify/push.ts) sends JSON {title, body, url}.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = null;
  try {
    data = event.data ? event.data.json() : null;
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  if (!data || typeof data !== "object") data = {};
  const title = typeof data.title === "string" && data.title ? data.title : "PokerLife";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: typeof data.body === "string" ? data.body : undefined,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      data: { url: typeof data.url === "string" && data.url ? data.url : "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  // only our own pages: the url's path on this origin (the API builds it from FRONTEND_URL, maybe another host form)
  let target = new URL("/", self.location.origin);
  try {
    const u = new URL(event.notification.data?.url || "/", self.location.origin);
    target = new URL(u.pathname + u.search + u.hash, self.location.origin);
  } catch {
    // keep the home page
  }
  event.waitUntil(
    (async () => {
      const tabs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const same = tabs.find((c) => c.url === target.href);
      if (same) return same.focus();
      return self.clients.openWindow(target.href);
    })(),
  );
});
