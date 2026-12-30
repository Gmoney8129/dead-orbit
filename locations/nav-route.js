// The quickest way from where you are to a place, as the quantum jumps to make one after another.
// A quantum jump needs a clear line: a planet, moon or star in between blocks it ("Your destination is
// obstructed"). So this looks for the way with the least travel time over the stops the game lets you
// pick: stations and Lagrange points, planets and moons, the orbital markers (OM-1 to OM-6) of the one
// you are at, and the gateways between systems. Our own search over the Locations positions; the times
// use your ship's drive when it is known, else a usual one (and then no time is shown).
window.NavRoute = (() => {
  const N = () => window.NavTime, D = () => window.SC_NAV;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(a[0], a[1], a[2]), mul = (a, k) => a.map((v) => v * k);
  const USUAL = { speed: 250000, stop: 45 }; // km/s, and seconds to line up, spool and cool down at every stop
  const JUMP = 150; // seconds for a jump point tunnel

  // where something on (or around) a body is in its system right now, km
  function absOf(b, p, t) {
    if (!b) return null;
    const at = b.p || (b.t === 'Star' ? [0, 0, 0] : null);
    if (!at) return null;
    if (!p || p.length !== 3 || !p.every(Number.isFinite)) return b.r ? null : at;
    if (b.r && b.q && b.t !== 'Star') return N().toGame(b, p, t);
    return add(at, p);
  }
  const solid = (sys) => D().bodies.filter((b) => b.sys === sys && b.r && (b.p || b.t === 'Star'));
  // Is the line from a to z free? skip: the body z is on (its far side is checked on its own).
  function blockedBy(a, z, bodies, skip) {
    const d = sub(z, a), L2 = dot(d, d);
    if (!L2) return null;
    for (const b of bodies) {
      if (b === skip) continue;
      const c = b.p || [0, 0, 0], k = Math.max(0, Math.min(1, dot(sub(c, a), d) / L2)), near = len(sub(add(a, mul(d, k)), c));
      if (near < b.r * 1.005) return b;
    }
    return null;
  }
  // a spot on the ground can only be reached from above its horizon
  const above = (from, spot, b) => { const up = sub(spot, b.p), to = sub(from, spot); return dot(up, to) / (len(up) * len(to) || 1) > 0.05; };
  const omOf = (b) => b.om || b.r * 1.45;
  // OM-1 above the north pole, OM-2 below the south pole, OM-3 to OM-6 around the equator; they turn with the body
  const OMS = [[0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0]];

  // from: { sys, abs: [x,y,z] km, name? } · to: a place's name (one the quantum drive can go to) or a body's.
  // -> { stops: [{ name, km, kind: 'qt'|'om'|'body'|'jump', why? }], km, s, drive } or null (no way found / not enough known)
  function plan(from, to, { t = Date.now(), drive = null } = {}) {
    const NT = N(), p = NT.place(to), tb = p ? NT.body(p.b) : NT.body(to);
    if (!from || !from.abs || !tb) return null;
    const goalSys = p ? p.sys : tb.sys, dv = drive && drive.speed ? { ...USUAL, ...drive } : USUAL;
    const goal = p ? p.n : tb.n;
    const time = (km) => km / dv.speed + dv.stop;
    const gates = D().places.map((x) => { const m = /^(.+) Gateway \((.+)\)$/.exec(x.n); return m && { place: x, sys: m[2], to: m[1] }; }).filter(Boolean);
    const two = (x) => { const g = gates.find((y) => y.place === x); return !g || gates.some((y) => y.sys === g.to && y.to === g.sys); }; // a gateway that leads somewhere
    const cache = {};
    const world = (sys) => cache[sys] || (cache[sys] = {
      bodies: solid(sys),
      // what can be picked from anywhere in the system
      stops: D().places.filter((x) => x.sys === sys && (x.n === goal || (NT.isQt(x) && two(x) && (/station|Transit point/i.test(x.t || '') || / Gateway \(/.test(x.n))))).map((x) => ({ x, b: NT.body(x.b), abs: absOf(NT.body(x.b), x.p, t) })).filter((s) => s.abs),
    });
    const start = lift(from, world(from.sys).bodies);
    // best first; a stop is done once reached the quickest way (a planet's arrival side depends on where from)
    const open = [{ s: 0, km: 0, sys: from.sys, abs: start.abs, at: start.at, stops: [], key: 'start' }], done = new Set(), best = {};
    while (open.length && done.size < 3000) {
      let i = 0; for (let k = 1; k < open.length; k++) if (open[k].s < open[i].s) i = k;
      const c = open.splice(i, 1)[0];
      if (done.has(c.key)) continue;
      done.add(c.key);
      if (c.key === 'goal') return { stops: c.stops, km: c.km, s: c.s, drive: dv !== USUAL };
      if (c.stops.length > 6) continue;
      const w = world(c.sys);
      const go = (name, abs, kind, o = {}) => {
        const km = len(sub(abs, c.abs));
        if (km < 1 && !o.free) return;
        const s = c.s + (o.s || time(km)), key = o.key || name;
        if (done.has(key) || best[key] <= s) return; // a quicker way there is known
        best[key] = s;
        open.push({ s, km: c.km + (o.free ? 0 : km), sys: o.sys || c.sys, abs, at: o.at || null, stops: [...c.stops, { name, km: o.free ? 0 : km, kind, ...(o.sys ? { sys: o.sys } : {}), ...(c.why ? { why: c.why } : {}) }], key });
      };
      for (const s of w.stops) {
        const onGround = s.b && s.b.r && s.b.q && !NT.offGround(s.x, s.b, NT.latLon(s.b, s.x.p));
        const isGoal = s.x.n === goal && c.sys === goalSys;
        if (onGround ? !above(c.abs, s.abs, s.b) || blockedBy(c.abs, s.abs, w.bodies, s.b) : blockedBy(c.abs, s.abs, w.bodies)) continue;
        go(s.x.n, s.abs, 'qt', { key: isGoal ? 'goal' : s.x.n, at: s.b && s.b.r && s.b.t !== 'Star' ? s.b : null });
      }
      for (const b of w.bodies) {
        if (b.t === 'Star' || b === c.at) continue;
        if (blockedBy(c.abs, b.p, w.bodies, b)) continue;
        const away = sub(c.abs, b.p), abs = add(b.p, mul(away, omOf(b) / (len(away) || 1))); // you come out on the side you came from
        go(b.n, abs, 'body', { at: b, key: !p && b === tb ? 'goal' : b.n + '<' + away.map((v) => (v > 0 ? 1 : 0)).join('') });
      }
      if (c.at) OMS.forEach((v, k) => {
        const abs = NT.toGame(c.at, mul(v, omOf(c.at)), t);
        if (!blockedBy(c.abs, abs, w.bodies)) go(`${c.at.n} OM-${k + 1}`, abs, 'om', { at: c.at });
      });
      const last = c.stops[c.stops.length - 1], g = last && last.kind === 'qt' && gates.find((x) => x.place.n === last.name && x.sys === c.sys);
      const back = g && gates.find((x) => x.sys === g.to && x.to === g.sys), babs = back && absOf(NT.body(back.place.b), back.place.p, t);
      if (babs) go(g.to, babs, 'jump', { free: true, s: JUMP, sys: g.to, key: 'in ' + back.place.n });
    }
    return null;
  }
  // On the ground or low over it: the drive only works once you have climbed out, straight up from where you are.
  function lift(from, bodies) {
    for (const b of bodies) {
      if (b.t === 'Star') continue;
      const up = sub(from.abs, b.p), r = len(up);
      if (r > omOf(b) * 1.6) continue;
      const min = b.r + (omOf(b) - b.r) * 0.4;
      return { at: b, abs: r < min ? add(b.p, mul(up, min / (r || 1))) : from.abs };
    }
    return { at: null, abs: from.abs };
  }
  // the spot of a /showlocation (NavTime.fromGame) or of a place by name, as plan() wants it
  function fromSpot(l, t = Date.now()) {
    if (!l) return null;
    if (l.abs || (l.inSpace && l.global)) return l.sys ? { sys: l.sys, abs: l.abs || l.global } : null;
    const b = N().body(l.body);
    if (b && b.r && Number.isFinite(l.lat)) return { sys: b.sys, abs: absOf(b, N().fromLatLon(b, l.lat, l.lon, Math.max(0, l.alt || 0)), t), name: l.name || '' };
    return null;
  }
  function fromPlace(name, t = Date.now()) {
    const p = N().place(name), b = N().body(p ? p.b : name), abs = p ? absOf(b, p.p, t) : b && b.p && add(b.p, [omOf(b), 0, 0]);
    return abs ? { sys: b.sys, abs, name: p ? p.n : b.n } : null;
  }
  // what stands between you and it on the straight way: a planet or moon's name, or ''
  function inTheWay(from, to, t = Date.now()) {
    const NT = N(), p = NT.place(to), b = NT.body(p ? p.b : to), z = p ? absOf(b, p.p, t) : b && b.p;
    if (!from || !z || !b || b.sys !== from.sys) return '';
    const bodies = solid(b.sys), a = lift(from, bodies).abs, ground = b.r && (!p || !NT.offGround(p, b, NT.latLon(b, p.p)));
    const w = blockedBy(a, z, bodies, ground ? b : null) || (p && ground && !above(a, z, b) ? b : null);
    return w ? w.n : '';
  }
  // the stops as the game's star map names them: "CRU-L1 Ambitious Dream Station", "Pyro Gateway", "OM-3"
  function label(name) {
    const p = N().place(name), g = /^(.+ Gateway) \(/.exec(name);
    if (g) return g[1];
    return p && p.n === name && /^[A-Z]{3}-L\d$/.test(p.b || '') && !name.startsWith(p.b) ? p.b + ' ' + name : name;
  }
  // The plan as lines to show: [before, bold part, after, is it a quantum target]
  function lines(stops) {
    return stops.map((s) => {
      if (s.kind === 'jump') return ['Fly through the jump point to', s.name, '', false];
      const om = /^(.+) (OM-\d)$/.exec(s.name);
      if (s.kind === 'om' && om) return ['Quantum to', om[2], `around ${om[1]}`, true];
      return ['Quantum to', label(s.name), '', true];
    });
  }
  // One of your drive's numbers from the ship you sit in: the drive it comes with (you may have swapped it).
  function driveOf(ship) {
    const L = window.SC_LOADOUT, n = N().norm;
    if (!L || !ship || !L.ships) return null;
    const list = Array.isArray(L.ships) ? L.ships : Object.values(L.ships), k = n(ship);
    const s = list.find((x) => n(x.n) === k) || list.find((x) => n(x.n).endsWith(k) || k.endsWith(n(x.n)));
    const slot = s && s.l.find((x) => /^Quantum Drive/i.test(x[0])), q = slot && L.items[slot[5]];
    return q && q.k === 'qd' && q.x && q.x.v ? { speed: q.x.v * 1000, stop: 15 + (q.x.sp || 5) + (q.x.cd || 12), name: q.n, ship: s.n } : null;
  }

  // ---- where a quantum jump took you ----
  // The game names a destination by the name on its map (the game link) or by an inner code (Game.log).
  // -> a place's or body's name in the Locations data, or '' for one with no fixed spot (a beacon, a party
  // member, a mission marker). Codes checked against where the log says the next route started.
  const S = { 1: 'HUR', 2: 'CRU', 3: 'ARC', 4: 'MIC' }, NEAR = { hur: 'Everus Harbor', cru: 'Seraphim Station', arc: 'Baijini Point', mic: 'Port Tressler', pyro3: 'Orbituary', pyro6: 'Ruin Station' };
  const LEADS = { magnus: 'Nyx', castra: 'Stanton', stan: 'Stanton', stanton: 'Stanton', pyro: 'Pyro', nyx: 'Nyx' };
  function resolve(name, sys) {
    const NT = N(), s = String(name || '').trim();
    if (!s || /^(MISSION_|PartyMember|NavPoint_|Region|\d+$)/i.test(s) || /^(Stanton|Pyro|Nyx)( System)?$|^Error$/i.test(s)) return '';
    const on = (body) => { const p = D().places.find((x) => x.b === body && /station/i.test(x.t || '') && NT.isQt(x) && x.n !== 'INS Jericho'); return p ? p.n : ''; };
    let m;
    if ((m = /^([A-Za-z]+) Gateway$/.exec(s))) { const g = `${m[1]} Gateway (${sys || ''})`; return NT.place(g) ? g : ''; }
    if ((m = /^([A-Z]{3})[- ]L(\d)\b\s*(.*)$/.exec(s))) return (m[3] && NT.place(m[3]) ? NT.place(m[3]).n : '') || on(`${m[1]}-L${m[2]}`) || on(`PYR${m[1].slice(3)} L${m[2]}`);
    if ((m = /^PYR(\d) L(\d)$/.exec(s))) return on(s);
    if ((m = /LOC_RR_S(\d)_L(\d)/i.exec(s))) return on(`${S[m[1]]}-L${m[2]}`);
    if ((m = /rs_ext_(\w+?)[-_]leo/i.exec(s))) return NEAR[m[1].toLowerCase()] || '';
    if ((m = /rs_ext_pyro(\d)_l(\d)/i.exec(s))) return on(`PYR${m[1]} L${m[2]}`);
    if ((m = /rs_ext_([a-z]+)-([a-z]+)_jp/i.exec(s))) { const g = `${LEADS[m[2].toLowerCase()] || ''} Gateway (${LEADS[m[1].toLowerCase()] || ''})`; return NT.place(g) ? g : ''; }
    if ((m = /^OOC_[A-Za-z]+_\w+?_([A-Za-z]+)$/.exec(s))) return NT.body(m[1]) ? NT.body(m[1]).n : '';
    if ((m = /^pyro(\d)([a-f]?)$/i.exec(s))) { const d = m[2] ? `Pyro ${m[1]}${m[2].toLowerCase()}` : `Pyro ${['', 'I', 'II', 'III', 'IV', 'V', 'VI'][+m[1]]}`, b = D().bodies.find((x) => x.des === d || x.n === d); return b ? b.n : ''; }
    const c = NT.norm(s).replace(/^objectcontainer|objectcontainer$|all001$|loc$/g, '').replace(/loc$|city$/g, '');
    const p = D().places.find((x) => NT.norm(x.n) === c && (!sys || x.sys === sys)) || D().places.find((x) => NT.norm(x.n) === c);
    if (p) return p.n;
    const b = D().bodies.find((x) => NT.norm(x.n) === c && x.t !== 'Star');
    return b ? b.n : '';
  }
  // Where you come out: at a station, above a place on the ground, or in orbit on the side you came from.
  // from: { abs } of where the jump started, if known. -> { sys, abs } or null
  function arrival(name, from, t = Date.now()) {
    const NT = N(), om = /^(.+) OM-([1-6])$/.exec(name || '');
    if (om) { const b = NT.body(om[1]); return b && b.r ? { sys: b.sys, abs: NT.toGame(b, mul(OMS[om[2] - 1], omOf(b)), t) } : null; }
    const p = NT.place(name), b = NT.body(p ? p.b : name);
    if (!b) return null;
    if (p) {
      if (b.r && b.q && b.t !== 'Star' && p.p && !NT.offGround(p, b, NT.latLon(b, p.p))) { const l = NT.latLon(b, p.p); return { sys: b.sys, abs: absOf(b, NT.fromLatLon(b, l.lat, l.lon, Math.max(0, l.alt) + (omOf(b) - b.r) * 0.1), t) }; }
      const abs = absOf(b, p.p, t);
      return abs ? { sys: p.sys, abs } : null;
    }
    if (!b.p || !b.r || !from || !from.abs || from.sys !== b.sys) return b.p && !b.r ? { sys: b.sys, abs: b.p } : null;
    const away = sub(from.abs, b.p);
    return { sys: b.sys, abs: add(b.p, mul(away, omOf(b) / (len(away) || 1))) };
  }
  return { plan, fromSpot, fromPlace, absOf, blockedBy, inTheWay, lines, label, driveOf, resolve, arrival };
})();
