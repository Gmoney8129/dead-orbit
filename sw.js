// Dead Orbit — service worker for the phone/web app: keeps the app's own files
// on the device so it opens without a connection, and opens the right screen
// when a notification is tapped. Crew sync (Supabase) is never cached.
const CACHE = 'deadorbit-1.0.33-mxvfru1t';
const ASSETS = ["./","assets/logo/emblem-128.png","blueprints/blueprints.css","blueprints/blueprints.js","bugs/bugs.css","bugs/bugs.js","challenges/challenges.css","challenges/challenges.js","comms/comms.css","comms/comms.js","countdown/countdown.css","countdown/countdown.js","countdown/launch.js","crafting/crafting.css","crafting/crafting.js","crew/crew.css","crew/crew.js","dashboard/dashboard.css","dashboard/dashboard.js","dps/dps.css","dps/dps.js","dps/power.js","finder/finder.css","finder/finder.js","fonts/exo-2/300.css","fonts/exo-2/400.css","fonts/exo-2/600.css","fonts/exo-2/files/exo-2-latin-300-normal.woff2","fonts/exo-2/files/exo-2-latin-400-normal.woff2","fonts/exo-2/files/exo-2-latin-600-normal.woff2","fonts/orbitron/500.css","fonts/orbitron/600.css","fonts/orbitron/700.css","fonts/orbitron/800.css","fonts/orbitron/900.css","fonts/orbitron/files/orbitron-latin-500-normal.woff2","fonts/orbitron/files/orbitron-latin-600-normal.woff2","fonts/orbitron/files/orbitron-latin-700-normal.woff2","fonts/orbitron/files/orbitron-latin-800-normal.woff2","fonts/orbitron/files/orbitron-latin-900-normal.woff2","gamelog/gamelog.css","gamelog/gamelog.js","hangar/exec-cycle.js","hangar/hangar.css","hangar/hangar.js","icons/apple-touch-icon.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable-512.png","index.html","locations/locations.css","locations/locations.js","locations/nav-time.js","locations/planet-tex-worker.js","locations/planet-tex.js","locations/planet-view.js","manifest.webmanifest","mining/mining.css","mining/mining.js","myfleet/myfleet.css","myfleet/myfleet.js","orbit-web.js","parts/parts.css","parts/parts.js","requests/requests.css","requests/requests.js","settings/settings.css","settings/settings.js","setup/setup.css","setup/setup.js","shared/ai-chat.css","shared/ai-chat.js","shared/app.js","shared/assistant.js","shared/blueprint-data.js","shared/bp-lib.js","shared/commodity-data.js","shared/components-data.js","shared/crafting-data.js","shared/cursor.js","shared/data-sync.js","shared/discord-answer.js","shared/fleet.js","shared/fx.js","shared/item-data.js","shared/loadout-data.js","shared/location-data.js","shared/lock.css","shared/lock.js","shared/mining-data.js","shared/mobile.css","shared/myfleet-lib.js","shared/search.css","shared/search.js","shared/ship-pic.css","shared/ship-pic.js","shared/ship-pics.js","shared/ship-shops.js","shared/ships.js","shared/styles.css","shared/themes.js","shared/ui.js","shared/wikelo-data.js","shipyard/shipyard.css","shipyard/shipyard.js","sql-wasm-browser.wasm","supplies/supplies.css","supplies/supplies.js","trade/trade.css","trade/trade.js","voice/voice.js","wikelo/wikelo.css","wikelo/wikelo.js"];
// Voice engine + model: stored the first time the mic is used, kept across app updates
// until the files themselves change.
const VOICE = 'deadorbit-voice-1b17396e6e';
// Ship pictures (~10 MB): stored once a tab that shows them is opened, kept across app updates
// until the pictures change.
const PICS = 'deadorbit-pics-ed66bbcb64';
const PICTURES = ["shared/ship-pics/100i.webp","shared/ship-pics/125a.webp","shared/ship-pics/135c.webp","shared/ship-pics/300i.webp","shared/ship-pics/315p.webp","shared/ship-pics/325a.webp","shared/ship-pics/350r.webp","shared/ship-pics/400i.webp","shared/ship-pics/600i-executive-edition.webp","shared/ship-pics/600i-touring.webp","shared/ship-pics/600i.webp","shared/ship-pics/85x-limited.webp","shared/ship-pics/890-jump.webp","shared/ship-pics/a1-spirit.webp","shared/ship-pics/a2-hercules-starlifter.webp","shared/ship-pics/apollo-medivac.webp","shared/ship-pics/apollo-triage.webp","shared/ship-pics/ares-star-fighter-inferno.webp","shared/ship-pics/ares-star-fighter-ion.webp","shared/ship-pics/arrow.webp","shared/ship-pics/asgard.webp","shared/ship-pics/aurora-mk-i-cl.webp","shared/ship-pics/aurora-mk-i-es.webp","shared/ship-pics/aurora-mk-i-ln.webp","shared/ship-pics/aurora-mk-i-lx.webp","shared/ship-pics/aurora-mk-i-mr.webp","shared/ship-pics/aurora-mk-i-se.webp","shared/ship-pics/aurora-mk-ii.webp","shared/ship-pics/avenger-stalker.webp","shared/ship-pics/avenger-titan-renegade.webp","shared/ship-pics/avenger-titan.webp","shared/ship-pics/avenger-warlock.webp","shared/ship-pics/basher.webp","shared/ship-pics/blade.webp","shared/ship-pics/buccaneer.webp","shared/ship-pics/c1-spirit.webp","shared/ship-pics/c2-hercules-starlifter.webp","shared/ship-pics/c8-pisces.webp","shared/ship-pics/c8r-pisces-rescue.webp","shared/ship-pics/c8x-pisces-expedition.webp","shared/ship-pics/carrack-expedition.webp","shared/ship-pics/carrack.webp","shared/ship-pics/caterpillar-pirate.webp","shared/ship-pics/caterpillar.webp","shared/ship-pics/clipper.webp","shared/ship-pics/command-module.webp","shared/ship-pics/constellation-mk-iv-andromeda.webp","shared/ship-pics/constellation-mk-iv-aquila.webp","shared/ship-pics/constellation-mk-iv-phoenix.webp","shared/ship-pics/constellation-mk-iv-taurus.webp","shared/ship-pics/constellation-mk-v-centaurus.webp","shared/ship-pics/corsair.webp","shared/ship-pics/csv-sm.webp","shared/ship-pics/cutlass-black.webp","shared/ship-pics/cutlass-blue.webp","shared/ship-pics/cutlass-red.webp","shared/ship-pics/cutlass-steel.webp","shared/ship-pics/cutter-rambler.webp","shared/ship-pics/cutter-scout.webp","shared/ship-pics/cutter.webp","shared/ship-pics/cyclone-aa.webp","shared/ship-pics/cyclone-mt.webp","shared/ship-pics/cyclone-rc.webp","shared/ship-pics/cyclone-rn.webp","shared/ship-pics/cyclone-tr.webp","shared/ship-pics/cyclone.webp","shared/ship-pics/defender.webp","shared/ship-pics/dragonfly-star-kitten.webp","shared/ship-pics/dragonfly-yellowjacket.webp","shared/ship-pics/dragonfly.webp","shared/ship-pics/eclipse.webp","shared/ship-pics/f7a-hornet-mk-i.webp","shared/ship-pics/f7a-hornet-mk-ii.webp","shared/ship-pics/f7c-hornet-mk-i.webp","shared/ship-pics/f7c-hornet-mk-ii.webp","shared/ship-pics/f7c-hornet-wildfire-mk-i.webp","shared/ship-pics/f7c-m-hornet-heartseeker-mk-i.webp","shared/ship-pics/f7c-m-hornet-heartseeker-mk-ii.webp","shared/ship-pics/f7c-m-super-hornet-mk-i.webp","shared/ship-pics/f7c-m-super-hornet-mk-ii.webp","shared/ship-pics/f7c-r-hornet-tracker-mk-i.webp","shared/ship-pics/f7c-r-hornet-tracker-mk-ii.webp","shared/ship-pics/f7c-s-hornet-ghost-mk-i.webp","shared/ship-pics/f7c-s-hornet-ghost-mk-ii.webp","shared/ship-pics/f8a-lightning.webp","shared/ship-pics/f8c-lightning.webp","shared/ship-pics/fortune.webp","shared/ship-pics/freelancer-dur.webp","shared/ship-pics/freelancer-max.webp","shared/ship-pics/freelancer-mis.webp","shared/ship-pics/freelancer.webp","shared/ship-pics/fury-lx.webp","shared/ship-pics/fury-mx.webp","shared/ship-pics/fury.webp","shared/ship-pics/galaxy.webp","shared/ship-pics/gladiator.webp","shared/ship-pics/gladius-dunlevy.webp","shared/ship-pics/gladius-pirate.webp","shared/ship-pics/gladius-valiant.webp","shared/ship-pics/gladius.webp","shared/ship-pics/glaive.webp","shared/ship-pics/golem-ox.webp","shared/ship-pics/golem.webp","shared/ship-pics/guardian-mx.webp","shared/ship-pics/guardian-qi.webp","shared/ship-pics/guardian.webp","shared/ship-pics/hammerhead.webp","shared/ship-pics/hawk.webp","shared/ship-pics/herald.webp","shared/ship-pics/hermes.webp","shared/ship-pics/hm6-auxilia.webp","shared/ship-pics/hm6-ballista.webp","shared/ship-pics/hm6-centurion.webp","shared/ship-pics/hm6-spartan.webp","shared/ship-pics/hoverquad.webp","shared/ship-pics/hull-a.webp","shared/ship-pics/hull-b.webp","shared/ship-pics/hull-c.webp","shared/ship-pics/hurricane.webp","shared/ship-pics/hyun.webp","shared/ship-pics/idris-m.webp","shared/ship-pics/idris-p.webp","shared/ship-pics/intrepid.webp","shared/ship-pics/ironclad-assault.webp","shared/ship-pics/ironclad.webp","shared/ship-pics/khartu-al.webp","shared/ship-pics/l-21-wolf.webp","shared/ship-pics/l-22-alpha-wolf.webp","shared/ship-pics/liberator.webp","shared/ship-pics/lynx.webp","shared/ship-pics/m2-hercules-starlifter.webp","shared/ship-pics/m50-interceptor.webp","shared/ship-pics/m60.webp","shared/ship-pics/m80.webp","shared/ship-pics/mantis.webp","shared/ship-pics/marauder.webp","shared/ship-pics/mdc.webp","shared/ship-pics/mercury-star-runner.webp","shared/ship-pics/meteor.webp","shared/ship-pics/mfc.webp","shared/ship-pics/mole.webp","shared/ship-pics/moth.webp","shared/ship-pics/mpuv-cargo.webp","shared/ship-pics/mpuv-personnel.webp","shared/ship-pics/mpuv.webp","shared/ship-pics/mtc.webp","shared/ship-pics/mule.webp","shared/ship-pics/mustang-alpha.webp","shared/ship-pics/mustang-beta.webp","shared/ship-pics/mustang-delta.webp","shared/ship-pics/mustang-gamma.webp","shared/ship-pics/mustang-omega.webp","shared/ship-pics/nomad.webp","shared/ship-pics/nova.webp","shared/ship-pics/nox.webp","shared/ship-pics/p-52-merlin.webp","shared/ship-pics/p-72-archimedes-emerald.webp","shared/ship-pics/p-72-archimedes.webp","shared/ship-pics/paladin.webp","shared/ship-pics/perseus.webp","shared/ship-pics/pitbull.webp","shared/ship-pics/polaris.webp","shared/ship-pics/prospector.webp","shared/ship-pics/prowler-utility.webp","shared/ship-pics/prowler.webp","shared/ship-pics/ptv.webp","shared/ship-pics/pulse-lx.webp","shared/ship-pics/pulse.webp","shared/ship-pics/raft.webp","shared/ship-pics/railen.webp","shared/ship-pics/raptor.webp","shared/ship-pics/razor-ex.webp","shared/ship-pics/razor-lx.webp","shared/ship-pics/razor.webp","shared/ship-pics/reclaimer.webp","shared/ship-pics/redeemer.webp","shared/ship-pics/reliant-kore.webp","shared/ship-pics/reliant-mako.webp","shared/ship-pics/reliant-sen.webp","shared/ship-pics/reliant-tana.webp","shared/ship-pics/retaliator.webp","shared/ship-pics/roc-ds.webp","shared/ship-pics/roc.webp","shared/ship-pics/s-65-stingray.webp","shared/ship-pics/sabre-comet.webp","shared/ship-pics/sabre-firebird.webp","shared/ship-pics/sabre-peregrine.webp","shared/ship-pics/sabre-raven-ex.webp","shared/ship-pics/sabre-raven.webp","shared/ship-pics/sabre.webp","shared/ship-pics/salvation.webp","shared/ship-pics/san-tok-yai.webp","shared/ship-pics/scorpius-antares.webp","shared/ship-pics/scorpius.webp","shared/ship-pics/scythe.webp","shared/ship-pics/shiv.webp","shared/ship-pics/skylark.webp","shared/ship-pics/srv.webp","shared/ship-pics/starfarer-gemini.webp","shared/ship-pics/starfarer.webp","shared/ship-pics/starlancer-max.webp","shared/ship-pics/starlancer-tac.webp","shared/ship-pics/starlite.webp","shared/ship-pics/stinger.webp","shared/ship-pics/storm-aa.webp","shared/ship-pics/storm.webp","shared/ship-pics/stv.webp","shared/ship-pics/syulen.webp","shared/ship-pics/talon-shrike.webp","shared/ship-pics/talon.webp","shared/ship-pics/terrapin-medic.webp","shared/ship-pics/terrapin.webp","shared/ship-pics/tiburon.webp","shared/ship-pics/tyilui.webp","shared/ship-pics/ursa-fortuna.webp","shared/ship-pics/ursa-medivac.webp","shared/ship-pics/ursa.webp","shared/ship-pics/utv.webp","shared/ship-pics/valkyrie.webp","shared/ship-pics/vanguard-harbinger.webp","shared/ship-pics/vanguard-hoplite.webp","shared/ship-pics/vanguard-sentinel.webp","shared/ship-pics/vanguard-warden.webp","shared/ship-pics/vulture.webp","shared/ship-pics/x1-force.webp","shared/ship-pics/x1-velocity.webp","shared/ship-pics/x1.webp","shared/ship-pics/zeus-mk-ii-cl.webp","shared/ship-pics/zeus-mk-ii-es.webp"];
const isPic = (url) => /\/shared\/ship-pics\//.test(url.pathname);
const isVoice = (url) => /\/voice\/(lib|models)\//.test(url.pathname);

self.addEventListener('install', (e) => {
  // cache: 'reload' skips the browser's own HTTP cache: GitHub Pages lets browsers keep files for
  // 10 minutes, so without it a new version could be saved with the old files still inside.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('deadorbit-') && k !== CACHE && k !== VOICE && k !== PICS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (isVoice(url) || isPic(url)) {
    e.respondWith(caches.open(isPic(url) ? PICS : VOICE).then((c) => c.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((res) => {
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

// The page asks for every picture to be kept (shared/ship-pic.js): a few at a time, the missing
// ones only, so the tabs work without a connection and an interrupted download carries on next time.
self.addEventListener('message', (e) => {
  if (!e.data || e.data.type !== 'keep-pictures') return;
  e.waitUntil(caches.open(PICS).then(async (c) => {
    const have = new Set((await c.keys()).map((r) => new URL(r.url).pathname));
    const want = PICTURES.filter((u) => !have.has(new URL(u, location.href).pathname));
    for (let i = 0; i < want.length; i += 6) await c.addAll(want.slice(i, i + 6));
  }).catch(() => {}));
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
