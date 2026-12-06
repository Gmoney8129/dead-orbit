// Dead Orbit — service worker for the phone/web app: keeps the app's own files
// on the device so it opens without a connection, and opens the right screen
// when a notification is tapped. Crew sync (Supabase) is never cached.
const CACHE = 'deadorbit-1.0.0-mxb7n39l';
const ASSETS = ["./","comms/comms.css","comms/comms.js","countdown/countdown.css","countdown/countdown.js","countdown/launch.js","crew/crew.css","crew/crew.js","dashboard/dashboard.css","dashboard/dashboard.js","fonts/exo-2/300.css","fonts/exo-2/400.css","fonts/exo-2/600.css","fonts/exo-2/files/exo-2-latin-300-normal.woff2","fonts/exo-2/files/exo-2-latin-400-normal.woff2","fonts/exo-2/files/exo-2-latin-600-normal.woff2","fonts/orbitron/500.css","fonts/orbitron/600.css","fonts/orbitron/700.css","fonts/orbitron/800.css","fonts/orbitron/900.css","fonts/orbitron/files/orbitron-latin-500-normal.woff2","fonts/orbitron/files/orbitron-latin-600-normal.woff2","fonts/orbitron/files/orbitron-latin-700-normal.woff2","fonts/orbitron/files/orbitron-latin-800-normal.woff2","fonts/orbitron/files/orbitron-latin-900-normal.woff2","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","index.html","manifest.webmanifest","orbit-web.js","settings/settings.css","settings/settings.js","setup/setup.css","setup/setup.js","shared/app.js","shared/fleet.js","shared/fx.js","shared/mobile.css","shared/ships.js","shared/styles.css","shared/ui.js","sql-wasm-browser.wasm","supplies/supplies.css","supplies/supplies.js"];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('deadorbit-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
      }
      return res;
    }))
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const open = e.notification.data;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const c = list[0];
      if (c) {
        c.postMessage({ type: 'open', open });
        return c.focus();
      }
      return self.clients.openWindow('./');
    })
  );
});
