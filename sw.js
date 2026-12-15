// Dead Orbit — service worker for the phone/web app: keeps the app's own files
// on the device so it opens without a connection, and opens the right screen
// when a notification is tapped. Crew sync (Supabase) is never cached.
const CACHE = 'deadorbit-1.0.20-mxogi346';
const ASSETS = ["./","assets/logo/emblem-128.png","blueprints/blueprints.css","blueprints/blueprints.js","bugs/bugs.css","bugs/bugs.js","challenges/challenges.css","challenges/challenges.js","comms/comms.css","comms/comms.js","countdown/countdown.css","countdown/countdown.js","countdown/launch.js","crafting/crafting.css","crafting/crafting.js","crew/crew.css","crew/crew.js","dashboard/dashboard.css","dashboard/dashboard.js","dps/dps.css","dps/dps.js","dps/power.js","finder/finder.css","finder/finder.js","fonts/exo-2/300.css","fonts/exo-2/400.css","fonts/exo-2/600.css","fonts/exo-2/files/exo-2-latin-300-normal.woff2","fonts/exo-2/files/exo-2-latin-400-normal.woff2","fonts/exo-2/files/exo-2-latin-600-normal.woff2","fonts/orbitron/500.css","fonts/orbitron/600.css","fonts/orbitron/700.css","fonts/orbitron/800.css","fonts/orbitron/900.css","fonts/orbitron/files/orbitron-latin-500-normal.woff2","fonts/orbitron/files/orbitron-latin-600-normal.woff2","fonts/orbitron/files/orbitron-latin-700-normal.woff2","fonts/orbitron/files/orbitron-latin-800-normal.woff2","fonts/orbitron/files/orbitron-latin-900-normal.woff2","gamelog/gamelog.css","gamelog/gamelog.js","hangar/exec-cycle.js","hangar/hangar.css","hangar/hangar.js","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","index.html","locations/locations.css","locations/locations.js","locations/nav-time.js","locations/planet-tex-worker.js","locations/planet-tex.js","locations/planet-view.js","manifest.webmanifest","mining/mining.css","mining/mining.js","myfleet/myfleet.css","myfleet/myfleet.js","orbit-web.js","parts/parts.css","parts/parts.js","requests/requests.css","requests/requests.js","settings/settings.css","settings/settings.js","setup/setup.css","setup/setup.js","shared/ai-chat.css","shared/ai-chat.js","shared/app.js","shared/assistant.js","shared/blueprint-data.js","shared/bp-lib.js","shared/commodity-data.js","shared/components-data.js","shared/crafting-data.js","shared/cursor.js","shared/data-sync.js","shared/discord-answer.js","shared/fleet.js","shared/fx.js","shared/item-data.js","shared/loadout-data.js","shared/location-data.js","shared/mining-data.js","shared/mobile.css","shared/myfleet-lib.js","shared/search.css","shared/search.js","shared/ship-shops.js","shared/ships.js","shared/styles.css","shared/themes.js","shared/ui.js","shared/wikelo-data.js","shipyard/shipyard.css","shipyard/shipyard.js","sql-wasm-browser.wasm","supplies/supplies.css","supplies/supplies.js","trade/trade.css","trade/trade.js","voice/voice.js","wikelo/wikelo.css","wikelo/wikelo.js"];
// Voice engine + model: stored the first time the mic is used, kept across app updates
// until the files themselves change.
const VOICE = 'deadorbit-voice-1b17396e6e';
const isVoice = (url) => /\/voice\/(lib|models)\//.test(url.pathname);

self.addEventListener('install', (e) => {
  // cache: 'reload' skips the browser's own HTTP cache: GitHub Pages lets browsers keep files for
  // 10 minutes, so without it a new version could be saved with the old files still inside.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('deadorbit-') && k !== CACHE && k !== VOICE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (isVoice(url)) {
    e.respondWith(caches.open(VOICE).then((c) => c.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((res) => {
      if (res.ok) c.put(e.request, res.clone());
      return res;
    }))));
    return;
  }
  e.respondWith(
    caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((hit) => hit || fetch(e.request).then((res) => {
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
