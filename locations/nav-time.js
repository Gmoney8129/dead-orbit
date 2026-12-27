// Local time, day and night, and distances for places in Star Citizen (window.NavTime).
// Shared by the Locations tab, Search and the AI. Data: shared/location-data.js (SC_NAV).
//
// How it works: every planet and moon sits still in its system and turns at a fixed rate
// (its day length), counted from 1 January 2020 UTC. From the body's position, the way it
// is turned and its star's position we get where the star stands over the body; from a
// place's position on the body we get its latitude and longitude, then the star's hour
// angle there (local time) and the usual sun-altitude formulas give day, night, starrise
// and starset.
(function () {
  const D = () => window.SC_NAV || { systems: [], bodies: [], places: [] };
  const RAD = Math.PI / 180, DEG = 180 / Math.PI;
  const EPOCH = Date.UTC(2020, 0, 1);
  const mod = (a, n) => ((a % n) + n) % n;
  const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '');

  let idx = null;
  function index() {
    const d = D();
    if (idx && idx.d === d) return idx;
    const bodies = new Map(), places = new Map();
    for (const b of d.bodies) bodies.set(norm(b.n), b);
    for (const p of d.places) if (!places.has(norm(p.n))) places.set(norm(p.n), p);
    idx = { d, bodies, places };
    return idx;
  }
  const body = (n) => (n && typeof n === 'object' ? n : index().bodies.get(norm(n))) || null;
  const place = (n) => (n && typeof n === 'object' ? n : index().places.get(norm(n))) || null;
  const starOf = (b) => { b = body(b); return b ? D().bodies.find((s) => s.t === 'Star' && s.sys === b.sys && s.p) || null : null; };

  // Turn a vector by the body's rotation (unit quaternion w, x, y, z).
  function rotate(q, v) {
    const [w, x, y, z] = q;
    return [
      (1 - 2 * y * y - 2 * z * z) * v[0] + (2 * x * y - 2 * z * w) * v[1] + (2 * x * z + 2 * y * w) * v[2],
      (2 * x * y + 2 * z * w) * v[0] + (1 - 2 * x * x - 2 * z * z) * v[1] + (2 * y * z - 2 * x * w) * v[2],
      (2 * x * z - 2 * y * w) * v[0] + (2 * y * z + 2 * x * w) * v[1] + (1 - 2 * x * x - 2 * y * y) * v[2],
    ];
  }

  // Where the star stands over a body: declination (degrees north of the equator), the
  // longitude under it before the body turns, its distance and how big it looks.
  function starOver(b) {
    b = body(b);
    const s = starOf(b);
    if (!b || !s || !b.p || !b.q) return null;
    const v = rotate(b.q, [s.p[0] - b.p[0], s.p[1] - b.p[1], s.p[2] - b.p[2]]);
    const dist = Math.hypot(v[0], v[1], v[2]);
    return {
      dec: Math.asin(v[2] / dist) * DEG,
      lon0: mod(Math.atan2(v[1], v[0]) * DEG - 90, 360),
      dist,
      radius: POINT_STARS.has(s.n) ? 0 : s.r ? Math.asin(Math.min(1, s.r / dist)) * DEG : 0.5,
    };
  }
  // VerseGuide times Pyro's starrise and starset from the middle of the star, not its edge
  // (checked against its live readings for Monox and Bloom: within 0.2 min this way, 1.5-2 min off otherwise).
  const POINT_STARS = new Set(['Pyro']);

  // How far the body has turned at time t (degrees).
  function turn(b, t) {
    if (!b.day) return mod(360 - (b.corr || 0), 360); // one that doesn't turn still stands at its correction (Fuego)
    const cycles = (t - EPOCH) / 86400000 / (b.day / 24);
    return mod(360 - mod(cycles, 1) * 360 - (b.corr || 0), 360);
  }

  // Latitude, longitude and height above the surface of a point on a body (x, y, z in km).
  function latLon(b, p) {
    const r = Math.hypot(p[0], p[1], p[2]);
    const lat = Math.atan2(p[2], Math.hypot(p[0], p[1])) * DEG;
    const lon = Math.abs(lat) > 89.999 ? 0 : Math.atan2(p[1], p[0]) * DEG;
    return { lat, lon, lon360: mod(lon, 360), r, alt: r - (b.r || 0) };
  }
  // ...and back: a point from latitude, longitude and height.
  function fromLatLon(b, lat, lon, alt = 0) {
    b = body(b);
    const r = (b.r || 0) + (+alt || 0);
    return [r * Math.cos(lat * RAD) * Math.cos(lon * RAD), r * Math.cos(lat * RAD) * Math.sin(lon * RAD), r * Math.sin(lat * RAD)];
  }

  const PHASES = ['Night', 'Dawn', 'Starrise', 'Morning', 'Noon', 'Afternoon', 'Evening', 'Starset', 'Dusk', 'Polar day', 'Polar night', 'Permanent day', 'Permanent night', 'In space'];

  // Everything about the light at a place: { lat, lon, alt, inSpace, local (hours 0-24),
  // phase, sunAlt, rise, set (local hours), riseAt, setAt (ms timestamps of the next ones),
  // dayLen (real hours per day), light (hours of daylight) }.
  // Stations, comm arrays and the like orbit the body; Orison floats in Crusader's clouds, so height alone can't say.
  const SPACE_TYPES = /station|CommArray|Asteroid base|laser platform|Racetrack/i;
  function offGround(p, b, ll) { return (p && SPACE_TYPES.test(p.t || '')) || ll.alt > Math.max(30, b.r * 0.15); }
  function at(where, t = Date.now(), pos) {
    const p = pos ? { b: where, p: pos } : place(where);
    if (!p) return null;
    const b = body(p.b);
    if (!b || !p.p) return { body: b ? b.n : '', inSpace: true, phase: 'In space', noData: true };
    const ll = latLon(b, p.p);
    const out = { body: b.n, lat: ll.lat, lon: ll.lon, alt: ll.alt, dayLen: b.day || 0 };
    // On a Lagrange point, a station in orbit or a body that has no surface data: no local day.
    if (!b.r || !b.q || offGround(pos ? null : p, b, ll)) return { ...out, inSpace: true, phase: 'In space' };
    const s = starOver(b);
    if (!s) return { ...out, noData: true, phase: 'In space', inSpace: true };
    const H = mod(turn(b, t) - mod(ll.lon360 - s.lon0, 360) + 180, 360) - 180; // star's hour angle, + in the morning
    const local = mod(12 - H / 15, 24);
    const lat = ll.lat * RAD, dec = s.dec * RAD;
    const sunAlt = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H * RAD)) * DEG;
    const dip = ll.alt > 0 ? Math.acos(b.r / (b.r + ll.alt)) * DEG : 0;
    const h0 = -(s.radius + dip) * RAD;
    const cosH0 = (Math.sin(h0) - Math.sin(lat) * Math.sin(dec)) / (Math.cos(lat) * Math.cos(dec));
    Object.assign(out, { local, sunAlt, dec: s.dec });
    if (!b.day) return { ...out, phase: sunAlt > 0 ? 'Permanent day' : 'Permanent night' };
    if (cosH0 > 1) return { ...out, phase: 'Polar night', light: 0 };
    if (cosH0 < -1) return { ...out, phase: 'Polar day', light: b.day };
    const H0 = Math.acos(cosH0) * DEG;
    const rise = mod(12 - H0 / 15, 24), set = mod(12 + H0 / 15, 24);
    const real = (fromLocal, toLocal) => (mod(toLocal - fromLocal, 24) / 24) * b.day * 3600e3;
    const am = local < 12;
    const seen = sunAlt + (s.radius + dip); // above the horizon you actually see (lower when you're high up)
    let phase;
    if (seen < -6) phase = 'Night';
    else if (seen < 0) phase = am ? 'Dawn' : 'Dusk';
    else if (seen < 5) phase = am ? 'Starrise' : 'Starset';
    else if (Math.abs(local - 12) < 0.5) phase = 'Noon';
    else if (am) phase = 'Morning';
    else phase = sunAlt < 20 ? 'Evening' : 'Afternoon';
    return { ...out, phase, rise, set, riseAt: t + real(local, rise), setAt: t + real(local, set), light: (2 * H0 / 360) * b.day };
  }
  // The point straight under the star at time t (for drawing day and night on a map or globe),
  // and how high the star stands at any latitude/longitude from it (degrees).
  function subStar(b, t = Date.now()) {
    b = body(b);
    const s = b && starOver(b);
    if (!s) return null;
    return { lat: s.dec, lon: mod(s.lon0 + turn(b, t) + 180, 360) - 180, radius: s.radius };
  }
  function starAlt(sub, lat, lon) {
    const c = Math.sin(lat * RAD) * Math.sin(sub.lat * RAD) + Math.cos(lat * RAD) * Math.cos(sub.lat * RAD) * Math.cos((lon - sub.lon) * RAD);
    return Math.asin(Math.max(-1, Math.min(1, c))) * DEG;
  }
  const isDay = (x) => !!x && /Starrise|Morning|Noon|Afternoon|Evening|Starset|day/i.test(x.phase) && !/night/i.test(x.phase);

  // Local clock text: "14:05"
  const clock = (h) => { if (h == null) return ''; const m = Math.floor(mod(h, 24) * 60); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

  // Distance between two places in km: around the surface when both are on the same body,
  // otherwise straight between their bodies (planets and moons don't move in the game).
  function between(a, b2) {
    a = place(a); b2 = place(b2);
    if (!a || !b2) return null;
    const A = body(a.b), B = body(b2.b);
    if (!A || !B) return null;
    if (A === B && a.p && b2.p && A.r) {
      const x = latLon(A, a.p), y = latLon(A, b2.p);
      const c = Math.sin(x.lat * RAD) * Math.sin(y.lat * RAD) + Math.cos(x.lat * RAD) * Math.cos(y.lat * RAD) * Math.cos((x.lon - y.lon) * RAD);
      return { km: Math.acos(Math.max(-1, Math.min(1, c))) * A.r, surface: true };
    }
    const pa = A.p || (body(A.parent) || {}).p, pb = B.p || (body(B.parent) || {}).p;
    if (!pa || !pb || A.sys !== B.sys) return { km: null, otherSystem: A.sys !== B.sys };
    return { km: Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]), surface: false };
  }

  // Places nearest a point on a body (km over the surface).
  function nearest(b, pos, n = 5, filter = () => true) {
    b = body(b);
    if (!b || !b.r) return [];
    const me = latLon(b, pos);
    return D().places.filter((p) => p.b === b.n && p.p && filter(p)).map((p) => {
      const o = latLon(b, p.p);
      const c = Math.sin(me.lat * RAD) * Math.sin(o.lat * RAD) + Math.cos(me.lat * RAD) * Math.cos(o.lat * RAD) * Math.cos((me.lon - o.lon) * RAD);
      return { p, km: Math.acos(Math.max(-1, Math.min(1, c))) * b.r };
    }).sort((x, y) => x.km - y.km).slice(0, n);
  }

  // Places the quantum drive can go to, and the closest one on the ground to a point on a body: where to
  // quantum to first for a place without a marker (never a station in orbit above it). null: none there.
  const isQt = (p) => { p = place(p); return !!p && !!(p.qt || /Q/.test(p.s || '')); };
  function qtNear(b, pos, not) {
    b = body(b);
    return (b && b.r && b.q && nearest(b, pos, 1, (x) => isQt(x) && norm(x.n) !== norm(not) && !offGround(x, b, latLon(b, x.p)))[0]) || null;
  }

  const SERVICES = { F: 'Refuel', R: 'Repair', S: 'Shops', T: 'Trade terminal', C: 'Clinic', H: 'Habitation', E: 'Food', N: 'Refinery', G: 'Cargo center', A: 'Armistice zone', L: 'Landing pad', Q: 'Quantum marker' };
  const services = (p) => String((place(p) || {}).s || '').split('').filter((c) => SERVICES[c]).map((c) => SERVICES[c]);

  // ---- Star Citizen's /showlocation ----
  // In the game's chat, /showlocation copies "Coordinates: x:… y:… z:…" (metres, the star
  // system's own frame) to the clipboard. From it: the planet or moon you're at, the spot on it
  // (latitude, longitude, height, and x, y, z on the body as the places use) at time t.
  // The body turns, so the time matters: take it when the text was copied.
  function parseShowLocation(text) {
    const m = /Coordinates:\s*x:\s*(-?\d+(?:\.\d+)?)\s+y:\s*(-?\d+(?:\.\d+)?)\s+z:\s*(-?\d+(?:\.\d+)?)/.exec(String(text || ''));
    return m ? [+m[1] / 1000, +m[2] / 1000, +m[3] / 1000] : null;
  }
  // the inverse of rotate(q, v) for a unit quaternion
  const unrotate = (q, v) => rotate([q[0], -q[1], -q[2], -q[3]], v);
  // Which body a point in a system belongs to: the closest one (by how many radii away) within
  // its orbital markers' reach. sys narrows it (the game's telemetry says which system you're in).
  // The game's name for where you are (telemetry's location names, e.g. "Nyx", "Nyx I",
  // "Stanton / Crusader / Daymar") turned into one of our systems, or '' when none match.
  function systemFrom(sys) {
    const names = (Array.isArray(sys) ? sys : String(sys || '').split(/\s*[\/›>|]\s*/)).map(norm).filter(Boolean);
    const systems = D().systems.map((s) => s.n);
    for (const n of names) { const s = systems.find((x) => norm(x) === n); if (s) return s; }
    for (const n of names) { const b = D().bodies.find((x) => norm(x.n) === n); if (b && b.sys) return b.sys; }
    for (const n of names) { const s = systems.find((x) => n.startsWith(norm(x)) || n.includes(norm(x))); if (s) return s; }
    return '';
  }
  function bodyAt(km, sys) {
    let best = null;
    for (const b of D().bodies) {
      if (!b.p || !b.r || !b.q || b.t === 'Star' || (sys && norm(b.sys) !== norm(sys))) continue;
      const d = Math.hypot(km[0] - b.p[0], km[1] - b.p[1], km[2] - b.p[2]);
      const reach = Math.max(b.om || b.r * 1.47, b.r + 50) * 1.6;
      if (d <= reach && (!best || d / b.r < best.k)) best = { b, d, k: d / b.r };
    }
    return best && best.b;
  }
  function fromGame(text, t = Date.now(), sys) {
    const km = Array.isArray(text) ? text : parseShowLocation(text);
    if (!km) return null;
    // the system narrows it; a name we can't place (or a stale one) never puts you in space
    sys = systemFrom(sys);
    const b = (sys && bodyAt(km, sys)) || bodyAt(km);
    if (!b) {
      // out in space: the closest station, Lagrange point or other marker in open space (they don't turn)
      let near = null;
      for (const pl of D().places) {
        const lb = body(pl.b);
        if (!pl.p || !lb || !lb.p || (lb.r && lb.day) || (sys && lb.sys !== sys)) continue;
        const g = [lb.p[0] + pl.p[0], lb.p[1] + pl.p[1], lb.p[2] + pl.p[2]];
        const d = Math.hypot(km[0] - g[0], km[1] - g[1], km[2] - g[2]);
        if (!near || d < near.km) near = { name: pl.n, km: d, sys: pl.sys };
      }
      for (const lb of D().bodies) {
        if (!lb.p || lb.r || lb.t === 'Star' || (sys && lb.sys !== sys)) continue;
        const d = Math.hypot(km[0] - lb.p[0], km[1] - lb.p[1], km[2] - lb.p[2]);
        if (!near || d < near.km) near = { name: lb.n, km: d, sys: lb.sys };
      }
      // every system counts from its own star, so a spot far from everything says nothing about which one it is in
      return { inSpace: true, global: km, t, near: near && near.km < (sys ? 2e6 : 2e4) ? near : null, sys: sys || (near && near.km < 2e4 ? near.sys : '') };
    }
    // into the body's frame: its tilt, then its spin at time t (the reverse of subStar's turn)
    const v = rotate(b.q, [km[0] - b.p[0], km[1] - b.p[1], km[2] - b.p[2]]);
    const r = Math.hypot(v[0], v[1], v[2]);
    const lat = Math.asin(Math.max(-1, Math.min(1, v[2] / r))) * DEG;
    const lon = mod(Math.atan2(v[1], v[0]) * DEG - 90 + turn(b, t) + 180, 360) - 180;
    const p = fromLatLon(b, lat, lon, r - b.r);
    return { body: b.n, sys: b.sys, lat, lon, alt: r - b.r, p, t, global: km, onGround: r - b.r < Math.max(30, b.r * 0.15) };
  }
  // ...and back (to check it, and to put a spot in the game's frame): where a body spot is at time t.
  function toGame(b, p, t = Date.now()) {
    b = body(b);
    if (!b || !b.p || !b.q) return null;
    const ll = latLon(b, p);
    const L = (ll.lon + 90 - turn(b, t)) * RAD, la = ll.lat * RAD;
    const v = [ll.r * Math.cos(la) * Math.cos(L), ll.r * Math.cos(la) * Math.sin(L), ll.r * Math.sin(la)];
    const g = unrotate(b.q, v);
    return [b.p[0] + g[0], b.p[1] + g[1], b.p[2] + g[2]];
  }

  window.NavTime = { parseShowLocation, fromGame, toGame, bodyAt, systemFrom, body, place, starOf, starOver, latLon, fromLatLon, at, offGround, subStar, starAlt, isDay, clock, between, nearest, isQt, qtNear, services, SERVICES, PHASES, norm };
})();
