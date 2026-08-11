// Wird via workbox.importScripts in den von vite-plugin-pwa generierten Service Worker
// eingebunden -- generateSW erlaubt kein eigenes push/notificationclick sonst.
self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload;
  try {
    payload = event.data.json();
  } catch {
    payload = { title: 'Tigers Ticket Tracker', body: event.data.text() };
  }

  const options = {
    body: payload.body,
    icon: '/Tigers_App/icons/icon-192.png',
    badge: '/Tigers_App/icons/icon-192.png',
    data: { url: payload.url || '/Tigers_App/' },
  };

  event.waitUntil(self.registration.showNotification(payload.title || 'Tigers Ticket Tracker', options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification.data && event.notification.data.url ? event.notification.data.url : '/Tigers_App/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsArr) => {
      for (const client of clientsArr) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      return self.clients.openWindow(targetUrl);
    }),
  );
});
