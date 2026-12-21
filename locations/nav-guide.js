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

  // A tracker: fix(fromGame result) sets the spot, frame(telemetry) moves it on.
  function tracker() {
    let spot = null, last = 0, moved = 0;
    return {
      fix(loc) {
        if (!loc || loc.inSpace || !loc.body) { spot = loc && loc.inSpace ? { ...loc } : null; last = 0; moved = 0; return spot; }
        spot = { body: loc.body, sys: loc.sys, lat: loc.lat, lon: loc.lon, alt: loc.alt, fixAt: loc.t || Date.now(), at: loc.t || Date.now() };
        last = 0; moved = 0;
        return spot;
      },
      frame(f, now = Date.now()) {
        if (!spot || spot.inSpace) return spot;
        const r = readings(f);
        const dt = last ? Math.min(2, (now - last) / 1000) : 0;
        last = now;
        if (r.heading == null || !r.inVehicle || r.landed || dt <= 0) return spot;
        const gs = Math.sqrt(Math.max(0, r.speed * r.speed - r.vs * r.vs)); // m/s along the ground
        const b = window.NavTime && window.NavTime.body(spot.body);
        if (!b || !b.r || gs < 0.5) return spot;
        const km = (gs * dt) / 1000;
        const alt = r.altitude != null ? r.altitude / 1000 : spot.alt;
        const to = travel(b.r + Math.max(0, alt || 0), spot.lat, spot.lon, r.heading, km);
        moved += km;
        spot = { ...spot, lat: to.lat, lon: to.lon, alt: alt != null ? alt : spot.alt, at: now };
        return spot;
      },
      get spot() { return spot; },
      get moved() { return moved; }, // km dead-reckoned since the fix
    };
  }

  // Directions from a spot to a target { name, body, p } with the current readings.
  function directions(spot, target, f) {
    if (!target) return null;
    const NT = window.NavTime;
    const tb = NT && NT.body(target.body);
    if (!tb) return null;
    const tll = NT.latLon(tb, target.p);
    const out = { name: target.name, body: tb.n, targetAlt: tll.alt };
    if (!spot || spot.inSpace) return { ...out, state: 'nofix' };
    if (NT.norm(spot.body) !== NT.norm(tb.n)) return { ...out, state: 'otherbody', from: spot.body };
    const rt = route(tb.r || 1, spot.lat, spot.lon, tll.lat, tll.lon);
    const r = readings(f);
    const gs = Math.sqrt(Math.max(0, r.speed * r.speed - r.vs * r.vs));
    const turn = r.heading == null ? null : mod(rt.bearing - r.heading + 180, 360) - 180; // + = turn right
    return { ...out, state: 'route', km: rt.km, bearing: rt.bearing, compass: compass(rt.bearing), turn, eta: gs > 5 ? (rt.km * 1000) / gs : null, arrived: rt.km < 0.25 };
  }

  // Ground warnings from the readings: the most urgent one, or ''.
  function warning(f) {
    const r = readings(f);
    if (!r.inVehicle || r.landed || r.ground == null) return '';
    const down = -r.vs;
    if (down > 2 && r.ground / down < 6 && r.ground < 1500) return 'PULL UP';
    if (down > 40 && r.ground < 1000) return 'SINK RATE';
    if (r.ground < 25 && r.speed > 30 && r.gear !== 'DEPLOYED' && r.gear !== 'DEPLOYING') return 'TOO LOW';
    return '';
  }

  window.NavGuide = { route, travel, compass, readings, tracker, directions, warning };
})();
