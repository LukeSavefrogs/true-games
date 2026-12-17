/*
 * Push notifications, loaded by the service worker that vite-plugin-pwa
 * generates (workbox.importScripts in vite.config.ts). The server sends the
 * texts already translated (see server/src/push.ts).
 */

/** A window of the app the player is looking at, if any. */
async function visibleWindow() {
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  return windows.find((w) => w.visibilityState === 'visible');
}

self.addEventListener('push', (event) => {
  let message;
  try {
    message = event.data.json();
  } catch {
    return;
  }
  event.waitUntil(
    (async () => {
      await self.registration.showNotification(message.title, {
        body: message.body,
        tag: message.tag,
        renotify: message.renotify === true,
        icon: '/pwa-192x192.png',
        data: { url: message.url },
      });
      // The app is open in front of the player: it already shows the news
      // itself. Every push must still show a notification (Safari stops
      // sending to sites that skip it), so this one closes at once.
      if (await visibleWindow()) {
        for (const n of await self.registration.getNotifications({ tag: message.tag })) n.close();
      }
    })(),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url ?? '/', self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      // An open app goes to the page; otherwise a new one opens there.
      const open = windows.find((w) => new URL(w.url).origin === self.location.origin);
      if (open) {
        // The app moves to the page itself, without reloading (see src/net/push.ts).
        open.postMessage({ type: 'push:open', url: new URL(url).pathname });
        return open.focus();
      }
      return self.clients.openWindow(url);
    })(),
  );
});
