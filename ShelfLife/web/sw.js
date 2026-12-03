// Service worker for expiry reminders: tapping one brings ShelfLife back on the Inventory tab.
// It caches nothing.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const page = open.find((c) => c.url.startsWith(self.registration.scope));
    if (!page) return self.clients.openWindow(new URL("#/inventory", self.registration.scope).href);
    page.postMessage("open-inventory");
    return page.focus();
  })());
});
