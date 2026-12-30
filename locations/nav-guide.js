// Directions on a planet or moon (window.NavGuide), for the overlay, the Locations tab and the
// second-screen MFD. Needs NavTime (nav-time.js).
//
// The game's telemetry has no position, only speed, vertical speed and heading. So: the last
// /showlocation is a fix, and each telemetry reading moves it on along the heading by the
// ground speed (dead reckoning). Bearings and distances are great circles on the body.
(function () {
  const RAD = Math.PI / 180, DEG = 180 / Math.PI;
  const mod = (a, n) => ((a % n) + n) % n;
  const NONE = 1e30; // the game sends 3.4e38 for an altitude/heading it doesn't have (away from a planet)

  // Great-circle distance (km) and the bearing to set off on (degrees from north, clockwise).
  function route(r, lat1, lon1, lat2, lon2) {
    const p1 = lat1 * RAD, p2 = lat2 * RAD, dl = (lon2 - lon1) * RAD;
    const a = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
    const km = 2 * r * Math.asin(Math.min(1, Math.sqrt(a)));
    const y = Math.sin(dl) * Math.cos(p2);
    const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
    return { km, bearing: mod(Math.atan2(y, x) * DEG, 360) };
  }
  // Where you get to from (lat, lon) going km along a bearing on a sphere of radius r.
  function travel(r, lat, lon, bearing, km) {
    const d = km / r, b = bearing * RAD, p1 = lat * RAD, l1 = lon * RAD;
    const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
    const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
    return { lat: p2 * DEG, lon: mod(l2 * DEG + 180, 360) - 180 };
  }
  const compass = (h) => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(mod(h, 360) / 45) % 8];

  // The useful flight readings from a telemetry frame (null where the game has none).
  function readings(f) {
    const v = f && f.vehicle && f.vehicle.state;
    const i = (v && v.flight && v.flight.instruments) || {};
    const ok = (x) => (Number.isFinite(x) && Math.abs(x) < NONE ? x : null);
    const alt = ok(i.altitude);
    return {
      inVehicle: !!v,
      speed: i.speed || 0,
      vs: i.vertical_speed || 0,
      altitude: alt,
      ground: ok(i.radar_altitude),
      heading: alt == null ? null : mod(i.heading || 0, 360), // frozen away from a planet
      landed: !!(v && v.flight && v.flight.state && v.flight.state.is_landed),
      gear: (v && v.flight && v.flight.state && v.flight.state.gear) || '',
    };
  }

  // A tracker: fix(fromGame result) sets the spot, frame(telemetry) moves it on: spot.moved is how far (km), so
  // how much of it is an estimate. Quantum travel can't be followed: the spot is stale after it (spot.went: where to).
  function tracker() {
    let spot = null, last = 0, moved = 0, prev = null;
    return {
      // jump: the place a quantum jump just took you to, when that is where the fix comes from (rough: you came out near it)
      fix(loc, jump = '') {
        prev = null;
        if (!loc || loc.inSpace || !loc.body) { spot = loc && loc.inSpace ? { ...loc, jump } : null; last = 0; moved = 0; return spot; }
        spot = { body: loc.body, sys: loc.sys, lat: loc.lat, lon: loc.lon, alt: loc.alt, fixAt: loc.t || Date.now(), at: loc.t || Date.now(), jump };
        last = 0; moved = 0;
        return spot;
      },
      frame(f, now = Date.now()) {
        const q = spot && f && f.vehicle && f.vehicle.state && f.vehicle.state.quantum;
        if (q && q.state === 'TRAVELING') { spot = { ...spot, stale: true, went: (q.destination && q.destination.name) || spot.went || '' }; prev = null; last = 0; return spot; }
        if (!spot || spot.inSpace || spot.stale) return spot;
        const r = readings(f);
        // the time between two readings by the game's own clock (when it says), not by when they got here
        const t = +(f && f.header && f.header.game_time_unix_ms) || now;
        const dt = last ? (t - last) / 1000 : 0;
        if (last && dt === 0) return spot; // the same frame again
        last = t;
        if (r.heading == null || !r.inVehicle || r.landed) { prev = null; return spot; }
        const gs = Math.sqrt(Math.max(0, r.speed * r.speed - r.vs * r.vs)); // m/s along the ground
        const here = { n: gs * Math.cos(r.heading * RAD), e: gs * Math.sin(r.heading * RAD) }, was = prev || here;
        prev = here;
        const b = window.NavTime && window.NavTime.body(spot.body);
        if (!b || !b.r || dt <= 0) return spot;
        // halfway between the two readings, so turns, braking and a missed second don't add up
        const n = (here.n + was.n) / 2, e = (here.e + was.e) / 2, v = Math.hypot(n, e);
        if (v < 0.5) return spot;
        const km = (v * Math.min(15, dt)) / 1000;
        const alt = r.altitude != null ? r.altitude / 1000 : spot.alt;
        const to = travel(b.r + Math.max(0, alt || 0), spot.lat, spot.lon, mod(Math.atan2(e, n) * DEG, 360), km);
        moved += km;
        spot = { ...spot, lat: to.lat, lon: to.lon, alt: alt != null ? alt : spot.alt, at: now, moved };
        return spot;
      },
      get spot() { return spot; },
      get moved() { return moved; }, // km dead-reckoned since the fix
    };
  }

  // The quantum part of the way to a target: { self: true } when it has a marker itself, else the closest
  // marker { name, km, bearing, compass } with how far and which way to fly from there. null: none on that body.
  function hop(target) {
    const NT = window.NavTime, tb = target && target.p && NT.body(target.body);
    if (!tb) return null;
    const p = NT.place(target.name);
    if (p && p.b === tb.n && NT.isQt(p)) return { name: p.n, self: true };
    if (!tb.r) return null;
    const n = NT.qtNear(tb, target.p, target.name);
    if (!n) return null;
    const a = NT.latLon(tb, n.p.p), z = NT.latLon(tb, target.p), rt = route(tb.r, a.lat, a.lon, z.lat, z.lon);
    return { name: n.p.n, km: rt.km, bearing: rt.bearing, compass: compass(rt.bearing) };
  }
  let lastHop = null; // the overlay asks many times a second: work it out once for each target
  function hopFor(target) {
    const k = [target.name, target.body, target.p].join('|');
    if (!lastHop || lastHop.k !== k) lastHop = { k, h: hop(target) };
    return lastHop.h;
  }
  const kmText = (k) => (k < 1 ? Math.round(k * 1000) + ' m' : k < 100 ? k.toFixed(1) + ' km' : Math.round(k).toLocaleString() + ' km');
  // What to do before the arrow can take over (no spot yet, in space, on another planet), one line each:
  // [before, bold part, after, is it a quantum target]
  function steps(d) {
    if (!d || d.state === 'route') return [];
    const out = [], q = d.qt;
    if (d.plan) {
      out.push(...window.NavRoute.lines(d.plan.stops));
      if (q && !q.self) out.push(['Then fly', kmText(q.km), `heading ${Math.round(q.bearing) % 360}° ${q.compass} to ${d.name}`, false]);
      else if (!q) out.push(['Then fly down to', d.name, '', false]);
      return out;
    }
    if (d.jump) out.push(['Jump to', d.jump, d.gate ? `through the ${d.gate}` : '', false]);
    const there = q && d.went && window.NavTime.norm(d.went) === window.NavTime.norm(q.name); // you just quantum travelled to it
    if (q && q.self) { if (!there) out.push(['Quantum to', q.name, '', true]); }
    else if (q) out.push(...(there ? [] : [['Quantum to', q.name, '', true]]), [there ? 'From here fly' : 'Then fly', kmText(q.km), `heading ${Math.round(q.bearing) % 360}° ${q.compass} to ${d.name}`, false]);
    else out.push(['Quantum to', d.body, '', true], ['Then fly down to', d.name, '', false]);
    return out;
  }

  // The quickest way there from a known spot (nav-route.js), kept for a minute: the overlay asks many times a second.
  let lastPlan = null;
  function planFor(spot, target, qt) {
    const R = window.NavRoute, from = R && spot && !spot.stale && R.fromSpot(spot);
    if (!from) return null;
    const goal = qt ? qt.name : target.body, k = [goal, spot.fixAt || spot.t, spot.body || ''].join('|');
    if (!lastPlan || lastPlan.k !== k || Date.now() - lastPlan.at > 60e3) { let p = null; try { p = R.plan(from, goal); } catch {} lastPlan = { k, at: Date.now(), p: p && p.stops.length ? p : null }; }
    return lastPlan.p;
  }

  // ...and what makes the arrow start.
  const hint = (d) => (d.state === 'nofix' ? 'Already there? Type /showlocation in chat and the arrow takes over.' : d.state === 'stale' ? 'You used quantum travel: type /showlocation again and the arrow takes over.' : d.plan ? 'Your spot updates after every jump.' : 'When you arrive, type /showlocation in chat and the arrow takes over.');

  // Directions from a spot to a target { name, body, p } with the current readings. state: 'nofix' (no
  // spot yet), 'stale' (quantum travel since), 'space', 'otherbody' (these have steps() and hint()) or
  // 'route' (the arrow; `faster` when quantum travel to a marker near the place beats flying all the way;
  // `refix` when you're close but the spot is an estimate: a fresh /showlocation for the last bit).
  function directions(spot, target, f) {
    if (!target) return null;
    const NT = window.NavTime;
    const tb = NT && NT.body(target.body);
    if (!tb) return null;
    const tll = NT.latLon(tb, target.p);
    const qt = hopFor(target);
    const out = { name: target.name, body: tb.n, targetAlt: tll.alt, qt, went: (spot && spot.went) || '' };
    if (spot && spot.stale && !spot.inSpace) return { ...out, state: 'stale' };
    if (spot && !spot.stale && spot.sys && tb.sys && spot.sys !== tb.sys) {
      out.jump = tb.sys;
      const g = NT.place(`${tb.sys} Gateway (${spot.sys})`);
      if (g) out.gate = `${tb.sys} Gateway`;
    }
    if (!spot) return { ...out, state: 'nofix' };
    // a station, a gateway or Levski: no surface to fly over, so it is the jumps there, then "you're there"
    const goal = window.NavRoute && NT.place(target.name);
    if (goal && goal.b === tb.n && (!tb.r || !tb.q || tb.t === 'Star' || NT.offGround(goal, tb, tll))) {
      const from = window.NavRoute.fromSpot(spot), z = from && from.sys === tb.sys && window.NavRoute.absOf(tb, goal.p, Date.now());
      const far = z ? Math.hypot(z[0] - from.abs[0], z[1] - from.abs[1], z[2] - from.abs[2]) : null;
      if (far != null && far < 60) return { ...out, state: 'route', arrived: true, km: far, bearing: 0, compass: '', turn: null, eta: null };
      return { ...out, state: 'space', from: spot.near ? spot.near.name : spot.body || '', plan: planFor(spot, target, qt) };
    }
    if (spot.inSpace) return { ...out, state: 'space', from: spot.near ? spot.near.name : '', plan: planFor(spot, target, qt) };
    if (NT.norm(spot.body) !== NT.norm(tb.n)) return { ...out, state: 'otherbody', from: spot.body, plan: planFor(spot, target, qt) };
    const rt = route(tb.r || 1, spot.lat, spot.lon, tll.lat, tll.lon);
    const r = readings(f);
    const gs = Math.sqrt(Math.max(0, r.speed * r.speed - r.vs * r.vs));
    const turn = r.heading == null ? null : mod(rt.bearing - r.heading + 180, 360) - 180; // + = turn right
    // far off, or up in orbit: a marker much closer to it than you are is the quick way
    const faster = qt && rt.km > 100 && (qt.self || qt.km < rt.km / 2) ? qt : null;
    const refix = ((spot.moved || 0) > 5 || !!spot.jump) && rt.km < 15;
    return { ...out, state: 'route', faster, refix, km: rt.km, bearing: rt.bearing, compass: compass(rt.bearing), turn, eta: gs > 5 ? (rt.km * 1000) / gs : null, arrived: rt.km < 0.25 && !refix };
  }

  // Hover bikes, cars and tanks belong on the ground. The game says what kind it is; the bikes are known by name too,
  // in case it calls one a spaceship.
  const BIKES = /(^|[\s_])(nox|dragonfly|hoverquad|x1|pulse)([\s_]|$)/i;
  function onGround(f) {
    const v = (f && f.vehicle && f.vehicle.state) || {};
    return /^(GROUND|GRAVLEV|BOAT)$/.test(v.type || '') || BIKES.test(v.name || '') || BIKES.test(v.class_name || '');
  }

  // Ground warnings from the readings: the most urgent one, or ''. Only for ships.
  function warning(f) {
    const r = readings(f);
    if (!r.inVehicle || onGround(f) || r.landed || r.ground == null) return '';
    const down = -r.vs;
    if (down > 2 && r.ground / down < 6 && r.ground < 1500) return 'PULL UP';
    if (down > 40 && r.ground < 1000) return 'SINK RATE';
    if (r.ground < 25 && r.speed > 30 && r.gear !== 'DEPLOYED' && r.gear !== 'DEPLOYING') return 'TOO LOW';
    return '';
  }

  // ---- bookmarks: the Locations tab's Saved spots (localStorage 'nav.spots'), shared by the
  // app, the in-game helper and the in-game keys. A spot: { id, name, body, p: [x,y,z] (km, on
  // the body), place? }.
  const KEY = 'nav.spots';
  const bookmarks = {
    list() { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } },
    save(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {} },
    // where you are on a planet or moon from a fix { body, lat, lon } (a tracker spot or fromGame)
    add(fix, name) {
      const NT = window.NavTime, b = NT && fix && !fix.inSpace && fix.body && NT.body(fix.body);
      if (!b || !b.r || !Number.isFinite(fix.lat) || !Number.isFinite(fix.lon)) return null;
      const list = bookmarks.list();
      const n = list.filter((x) => !x.place).length + 1;
      const t = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      const spot = { id: 'c' + Date.now().toString(36), name: String(name || '').trim().slice(0, 60) || `Bookmark ${n} on ${b.n} (${t})`, body: b.n, p: NT.fromLatLon(b, fix.lat, fix.lon, 0).map((v) => Math.round(v * 1000) / 1000) };
      list.push(spot); bookmarks.save(list);
      return spot;
    },
    // a bookmark by name: exact, then the words in it, then "bookmark 2", "last bookmark", "my spot"
    find(q) {
      const NT = window.NavTime, norm = (x) => NT.norm(x), list = bookmarks.list().filter((x) => x.p && x.body);
      const t = String(q || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^(my|the) /, '');
      if (!t) return null;
      const own = list.filter((x) => !x.place);
      if (/^(last|latest|newest|recent|saved|last saved) ?(bookmark|spot|saved spot|location|waypoint)?$|^(bookmark|spot|saved spot|waypoint|bookmarked spot|bookmarked location)$/.test(t)) return own[own.length - 1] || list[list.length - 1] || null;
      const k = t.match(/^(?:bookmark|spot|waypoint) ?(\d+)$/);
      if (k) return own[+k[1] - 1] || own.find((x) => new RegExp('^bookmark ' + k[1] + '\\b', 'i').test(x.name)) || null;
      const c = norm(t);
      return list.find((x) => norm(x.name) === c) || (c.length >= 3 && list.find((x) => norm(x.name).startsWith(c))) || null;
    },
    // the bookmark after `current` (a name), on `body` when you have some there; nearest-first order is not
    // needed: newest first, so the one you just saved comes up first
    next(current, body) {
      const NT = window.NavTime, list = bookmarks.list().filter((x) => x.p && NT.body(x.body)).reverse();
      const here = body ? list.filter((x) => NT.norm(x.body) === NT.norm(body)) : [];
      const pool = here.length ? here : list;
      if (!pool.length) return null;
      const i = pool.findIndex((x) => x.name === current);
      return pool[(i + 1) % pool.length];
    },
    target(spot) { const NT = window.NavTime, b = spot && NT.body(spot.body); return b ? { name: spot.name, body: b.n, sys: b.sys, p: spot.p } : null; },
  };

  window.NavGuide = { route, travel, compass, readings, tracker, hop, steps, hint, directions, warning, bookmarks };
})();
