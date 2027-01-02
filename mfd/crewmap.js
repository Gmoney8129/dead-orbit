// Where everyone is, and the Map page: Stanton, Pyro and Nyx in 3D with your ship and the crew's as
// holograms, your jump drawn, warnings, beacons, contract stops and the nearest help (window.MfdWhere,
// window.MfdMap). Positions come from /showlocation moved on by the game's readings, else from the name of
// the place the game says you are at; nothing is read from the game itself.
window.MfdWhere = (() => {
  'use strict';
  const NT = window.NavTime, RAD = Math.PI / 180;
  // a planet's own axes in the system's frame, at a time: columns for the globe and for headings
  function axes(b, now) {
    if (!b.q || !b.r) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
    return [[b.r, 0, 0], [0, b.r, 0], [0, 0, b.r]].flatMap((e) => { const g = NT.toGame(b, e, now); return [0, 1, 2].map((i) => (g[i] - b.p[i]) / b.r); });
  }
  // a place or planet by name -> { name, sys, body, p: on the body, g: in the system, km } or null
  function named(name, now, sys) {
    let pl = NT.place(name);
    if (!pl && !NT.body(name) && window.NavRoute) { const n = window.NavRoute.resolve(name, sys); if (n) return named(n, now); } // the game's own name for it: "CRU-L1 ...", "Stanton Gateway"
    const b = pl ? NT.body(pl.b) : NT.body(name);
    if (!b || !b.p) return null;
    if (!pl || !pl.p) return { name: pl ? pl.n : b.n, sys: b.sys, body: b.n, whole: !pl, g: b.p.slice(), p: null };
    const g = b.r && b.q ? NT.toGame(b, pl.p, now) : [0, 1, 2].map((i) => b.p[i] + pl.p[i]);
    return { name: pl.n, sys: b.sys, body: b.n, p: pl.p, g, place: pl };
  }
  // the deepest name we know of "Stanton / Hurston / Lorville"
  function fromNames(text, now) { for (const n of String(text || '').split(/\s*\/\s*/).reverse()) { const w = n && NT.systemFrom(n) !== n ? named(n, now) : null; if (w) return w; } return null; }
  // someone's place now -> { sys, g, body, p, lat, lon, up, fwd, how: 'spot' | 'place' | 'jump', name }
  const found = new Map();
  function of(x, now = Date.now()) {
    const sys = NT.systemFrom(x.system || x.place || '') || ''; let to = x.dest ? named(x.dest, now, sys) : null;
    let w = null;
    if (x.text) {
      const k = x.text + x.at; let f = found.get(k);
      if (f === undefined) { try { f = NT.fromGame(x.text, x.at, x.system || undefined); } catch { f = null; } if (found.size > 300) found.clear(); found.set(k, f); }
      if (f && f.body) w = { sys: f.sys, body: f.body, lat: f.lat, lon: f.lon, alt: Math.max(0, f.alt), how: 'spot' };
      else if (f && f.global) w = { sys: f.sys || sys, body: '', g: f.global, how: 'spot' };
    } else if (x.spot && x.spot.body && !x.spot.stale) w = { sys: x.spot.sys, body: x.spot.body, lat: x.spot.lat, lon: x.spot.lon, alt: Math.max(0, x.spot.alt || 0), how: 'spot' };
    // the name of the place wins over a spot on another planet: they have moved on since
    const at = fromNames(x.place, now);
    if (at && at.body && (!w || (w.body && w.body !== at.body && !(NT.body(at.body) || {}).r === false) || (w.sys && at.sys !== w.sys))) w = { sys: at.sys, body: at.body, p: at.p, g: at.g, whole: at.whole, how: 'place', name: at.name };
    if (w && w.body && w.lat != null) {
      const b = NT.body(w.body), dt = Math.max(0, Math.min(40, (now - (x.updated || now)) / 1000)), km = ((x.spd || 0) / 1000) * dt, R = b.r + w.alt; // on along their heading since we last heard
      if (km > 0.01 && x.hdg != null) { const d = km / R / RAD; w.lat = Math.max(-89, Math.min(89, w.lat + d * Math.cos(x.hdg * RAD))); w.lon += (d * Math.sin(x.hdg * RAD)) / Math.max(0.05, Math.cos(w.lat * RAD)); }
      w.p = NT.fromLatLon(b, w.lat, w.lon, w.alt); w.g = NT.toGame(b, w.p, now);
    }
    // jumping: on the line to where they go, as far along as the game says
    if (to && x.left != null && (!w || w.sys === to.sys)) {
      const from = w && w.g ? w.g : null, dt = Math.max(0, (now - (x.updated || now)) / 1000), left = x.eta > 0 ? (x.left / 1000) * Math.max(0, 1 - dt / x.eta) : x.left / 1000;
      if (from) { const d = Math.hypot(...[0, 1, 2].map((i) => from[i] - to.g[i])) || 1; w = { sys: to.sys, body: '', g: [0, 1, 2].map((i) => to.g[i] + ((from[i] - to.g[i]) / d) * Math.min(d, left)), how: 'jump', from }; }
    }
    // your own ship: the app worked it out from the readings (src/core/jump-track.js), also in quantum travel
    const y = x.you;
    if (y && y.how === 'jump' && y.g && y.toG) {
      const k = y.eta > 0 ? Math.max(0, 1 - Math.max(0, now - (y.at || now)) / 1000 / y.eta) : 1; // on between two readings
      to = { name: y.to, sys: y.sys, body: '', g: y.toG }; w = { sys: y.sys, body: '', g: [0, 1, 2].map((i) => y.toG[i] + (y.g[i] - y.toG[i]) * k), how: 'jump', from: y.from };
    } else if (y && y.g && ((y.how === 'lost' && !(w && w.how === 'jump')) || (y.how === 'about' && !w))) w = { sys: y.sys, body: '', g: y.g, how: y.how };
    if (!w || !w.g) return null;
    const b = w.body && NT.body(w.body);
    if (b && b.r && w.p) {
      const m = axes(b, now), ll = NT.latLon(b, w.p), la = ll.lat * RAD, lo = ll.lon * RAD, h = (x.hdg || 0) * RAD, turn = (v) => [0, 1, 2].map((i) => m[i] * v[0] + m[3 + i] * v[1] + m[6 + i] * v[2]);
      const n = [-Math.sin(la) * Math.cos(lo), -Math.sin(la) * Math.sin(lo), Math.cos(la)], e = [-Math.sin(lo), Math.cos(lo), 0];
      w.up = turn([Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)]); w.fwd = turn([0, 1, 2].map((i) => n[i] * Math.cos(h) + e[i] * Math.sin(h)));
    } else if (to) w.fwd = [0, 1, 2].map((i) => to.g[i] - w.g[i]);
    w.to = to && (x.dest || y) && to.sys === w.sys ? to : null;
    return w;
  }
  const names = (w) => (!w ? 'somewhere' : w.how === 'jump' || w.how === 'lost' ? 'in quantum' : w.how === 'about' ? 'about here, after your jump' : w.name || w.body || 'in space');

  // a spot on a planet as a short code to paste in any chat: which body, where on it, how high -> "DO-ABC-DEFG-HIJK-LMN"
  const hash = (s) => { let x = 2166136261; for (const c of String(s).toLowerCase().replace(/[^a-z0-9]+/g, '')) x = Math.imul(x ^ c.charCodeAt(0), 16777619) >>> 0; return x % 46656; };
  const b36 = (v, n) => Math.max(0, Math.min(36 ** n - 1, Math.round(v))).toString(36).padStart(n, '0').toUpperCase();
  function code(body, p) { const b = NT.body(body); if (!b || !b.r || !p) return ''; const l = NT.latLon(b, p); return `DO-${b36(hash(b.n), 3)}-${b36(((l.lat + 90) / 180) * (36 ** 4 - 1), 4)}-${b36(((l.lon + 180) / 360) * (36 ** 4 - 1), 4)}-${b36(Math.max(0, l.alt) * 100, 3)}`; }
  function decode(text) {
    const m = /DO-?([0-9A-Z]{3})-?([0-9A-Z]{4})-?([0-9A-Z]{4})-?([0-9A-Z]{3})\b/i.exec(String(text || '').replace(/\s/g, '')); if (!m) return null;
    const n = m.slice(1).map((x) => parseInt(x, 36)), b = window.SC_NAV.bodies.find((x) => x.r && hash(x.n) === n[0]); if (!b) return null;
    return { body: b.n, sys: b.sys, p: NT.fromLatLon(b, (n[1] / (36 ** 4 - 1)) * 180 - 90, (n[2] / (36 ** 4 - 1)) * 360 - 180, n[3] / 100) };
  }
  // the places a contract's words name, the longest names first
  function stops(text) {
    let t = ' ' + String(text || '').replace(/\s+/g, ' ') + ' '; const out = [];
    for (const p of [...window.SC_NAV.places].filter((x) => x.n.length > 4 && x.p).sort((a, b) => b.n.length - a.n.length)) { const i = t.toLowerCase().indexOf(p.n.toLowerCase()); if (i > 0 && !/[a-z0-9]/i.test(t[i - 1]) && !/[a-z0-9]/i.test(t[i + p.n.length] || ' ')) { out.push([i, p]); t = t.slice(0, i) + '~'.repeat(p.n.length) + t.slice(i + p.n.length); if (out.length > 7) break; } }
    return out.sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  }
  // stops in the order that makes the shortest way (every order for up to seven of them)
  function shortest(from, list) {
    const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); let best = null, bestKm = Infinity;
    const go = (at, left, done, km) => { if (km >= bestKm) return; if (!left.length) { best = done; bestKm = km; return; } for (const x of left) go(x.g, left.filter((y) => y !== x), [...done, x], km + (at ? d(at, x.g) : 0)); };
    go(from, list.slice(0, 7), [], 0); return { list: best || [], km: bestKm === Infinity ? 0 : bestKm };
  }
  // the closest place with a service, over the ground on this planet, else straight through the system
  function nearest(w, letter, now) {
    let best = null;
    for (const p of window.SC_NAV.places) { if (!String(p.s || '').includes(letter) || !p.p) continue; const b = NT.body(p.b); if (!b || !b.p || b.sys !== w.sys) continue; const rough = Math.hypot(...[0, 1, 2].map((i) => b.p[i] - w.g[i])) - (b.r || 0) * 3; if (best && rough > best.km) continue; const x = named(p.n, now); if (!x) continue; const km = Math.hypot(...[0, 1, 2].map((i) => x.g[i] - w.g[i])); if (!best || km < best.km) best = { ...x, km }; }
    return best;
  }
  return { of, named, fromNames, axes, names, code, decode, stops, shortest, nearest, hash };
})();

window.MfdMap = (() => {
  'use strict';
  const W = window.MfdWhere, NT = window.NavTime;
  const SYS = ['Stanton', 'Pyro', 'Nyx'], BIG = /City|Landing zone|Space station|Spaceport|Asteroid base/, KEEP = 'mfd.marks', DEATH = 'mfd.death';
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } }, save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const hex = (c) => { const m = /^#(..)(..)(..)$/.exec(c || ''); return m ? m.slice(1).map((x) => parseInt(x, 16) / 255) : null; };

  // api: esc, km, pct, ago, patchHtml, shape(cls, name), colors(), act(request) -> Promise<{ ok, why }>, facesOf(cls, ship) , open(page)
  function create(api) {
    const { esc, km, pct, ago } = api;
    let root = null, view = null, sys = '', focus = 'sys', follow = true, note = '', noteT = null, last = null, sent = '', started = false, places = new Map();
    const say = (t) => { note = t; clearTimeout(noteT); noteT = setTimeout(() => { note = ''; redraw(); }, 5000); redraw(); };
    // while you type in a box, the panels stay as they are; a tap on a button leaves the box
    const typing = () => { const a = document.activeElement; return !!(a && a.tagName === 'INPUT' && root && root.contains(a)); };
    const redraw = () => { if (last && root && root.isConnected) draw(root.parentNode, last); };
    const death = (g) => { save(DEATH, g); };

    function mount(page) {
      if (!root) {
        root = document.createElement('div'); root.className = 'cm';
        root.innerHTML = '<div class="cm-view"><canvas></canvas><div class="cm-tags"></div><div class="cm-top"></div><div class="cm-note"></div><i class="credit">Planet maps: VerseGuide · ship shapes from your game files · © Cloud Imperium</i></div><div class="cm-side"></div>';
        view = window.Scene3D && Scene3D.create(root.querySelector('canvas'), root.querySelector('.cm-tags'), { shape: api.shape, onPick: (id) => pick(id) });
        root.addEventListener('click', tap);
      }
      if (root.parentNode !== page) { page.replaceChildren(root); if (view) view.wake(); }
    }
    // far enough back to see the whole jump: where it began and where it goes
    const jumpFar = (w) => (w.from && w.to ? Math.max(3e4, Math.hypot(...[0, 1, 2].map((i) => w.from[i] - w.to.g[i])) * 1.5) : 1.5e6);
    function pick(id) { focus = id; follow = false; sent = ''; redraw(); }

    // where a thing with an id is, and how close to look at it
    function goal(id, all, now) {
      if (id.startsWith('b:')) { const b = NT.body(id.slice(2)); return b && { g: b.p, dist: Math.max(b.r || 0, 300) * 5.2, sys: b.sys }; }
      const x = all.find((o) => o.id === id); if (!x || !x.w) return null;
      const b = x.w.body && NT.body(x.w.body); return { g: x.w.g, dist: b && b.r ? b.r * 1.5 : x.w.how === 'jump' ? jumpFar(x.w) : 4e4, sys: x.w.sys, jump: x.w.how === 'jump' };
    }

    function draw(page, d) {
      last = d; const now = Date.now(); mount(page);
      if (!view) { root.querySelector('.cm-note').textContent = 'The 3D map needs WebGL, which this browser does not have.'; return; }
      const party = d.party || {}, me = d.me ? { ...d.me, id: 'p:me', mine: true } : null, people = [...(me ? [me] : []), ...(party.people || []).filter((x) => !(x.mine && me)).map((x) => ({ ...x, id: 'p:' + x.id }))];
      for (const p of people) p.w = W.of(p, now);
      const my = me && me.w, start = (my && my.sys) || NT.systemFrom((me && me.system) || '');
      if (!started && (start || d.ready)) { started = true; sys = start || 'Stanton'; focus = my ? 'p:me' : 'sys'; }
      if (!sys) sys = start || 'Stanton'; if (follow && start && start !== sys) { sys = start; sent = ''; }
      const beacons = (party.beacons || []).map((b) => ({ ...b, id: 'k:' + b.id, raw: b.id, w: W.of({ ...b, updated: now }, now) })), dangers = (party.dangers || []).map((x) => ({ ...x, id: 'd:' + x.id, raw: x.id, w: W.of({ ...x, updated: now }, now) }));
      const marks = load(KEEP, []).map((m, i) => ({ id: 'm:' + i, i, name: m.name, w: { sys: m.sys, body: m.body, p: m.p, g: NT.toGame(NT.body(m.body), m.p, now), how: 'spot' } })), dead = load(DEATH, null), deadAt = dead && now - dead.at < 6 * 3600e3 ? { id: 'x:death', w: W.of({ ...dead, at: dead.spotAt || dead.at, updated: now }, now), at: dead.at } : null;
      const contract = d.contract || '', stopKey = contract + '|' + ((my && my.sys) || '');
      if (!places.has(stopKey)) { places.clear(); places.set(stopKey, W.shortest(my ? my.g : null, W.stops(contract).map((p) => W.named(p.n, now)).filter(Boolean))); }
      const route = places.get(stopKey), target = d.target ? { id: 't:nav', name: d.target.name, w: { ...(NT.body(d.target.body) ? { sys: NT.body(d.target.body).sys, body: d.target.body, p: d.target.p, g: NT.body(d.target.body).q && NT.body(d.target.body).r ? NT.toGame(d.target.body, d.target.p, now) : [0, 1, 2].map((i) => NT.body(d.target.body).p[i] + d.target.p[i]) } : { sys: '', g: [0, 0, 0] }) } } : null;
      const all = [...people, ...beacons, ...dangers, ...marks, ...(deadAt ? [deadAt] : []), ...(target ? [target] : []), ...route.list.map((s, i) => ({ id: 's:' + i, name: s.name, w: s }))];

      // ---- the system: the star, planets on their rings, moons
      const nav = window.SC_NAV, bodies = nav.bodies.filter((b) => b.sys === sys && b.p && b.r), star = bodies.find((b) => b.t === 'Star'), far = Math.max(...bodies.map((b) => Math.hypot(b.p[0], b.p[1]))) || 4e7, S = Scene3D;
      const goalNow = focus === 'sys' ? { g: [0, 0, 0], dist: far * 2.6, sys } : goal(focus, all, now) || (focus = 'sys', { g: [0, 0, 0], dist: far * 2.6, sys });
      if (goalNow.sys && goalNow.sys !== sys) { sys = goalNow.sys; sent = ''; return draw(page, d); }
      const at = focus + '|' + sys + (goalNow.jump ? '|jump' : '');
      if (sent !== at) { view.look(goalNow.g, goalNow.dist, { min: 60, max: far * 5, pitch: focus === 'sys' ? 0.85 : 0.45 }); sent = at; } else view.look(goalNow.g);
      view.colors(api.colors());
      const sunOf = (b) => (star ? S.unit(S.sub(star.p, b.p)) : [0, 0, 1]), closeTo = (g, k) => view.dist < k && S.len(S.sub(g, view.at)) < k * 1.5, focused = goalNow.g;
      const ring = (c, r, z) => Array.from({ length: 129 }, (_, i) => [c[0] + r * Math.cos((i / 128) * 6.28318), c[1] + r * Math.sin((i / 128) * 6.28318), z]);
      const scene = { bodies: [], ships: [], lines: [], marks: [] };
      for (const b of bodies) {
        const moon = b.t === 'Moon' || (b.parent && b.parent !== star?.n), home = moon ? NT.body(b.parent) : null, near = closeTo(b.p, 3e6);
        scene.bodies.push({ id: 'b:' + b.n, name: b.n, p: b.p, r: b.r, col: b.t === 'Star' ? (sys === 'Pyro' ? [1, 0.55, 0.25] : [1, 0.86, 0.6]) : (b.c || b.col || [150, 160, 170]).map((x) => x / 255), star: b.t === 'Star', min: b.t === 'Star' ? 9 : moon ? 2 : 5, m: W.axes(b, now), sun: sunOf(b), label: `<b>${esc(b.n)}</b>`, cls: moon ? 'body moon' : 'body', order: b.t === 'Star' ? 15 : moon ? (near ? 14 : 4) : 30 });
        if (b.t !== 'Star') { const c = home ? home.p : [0, 0, 0]; if (!home || closeTo(home.p, 6e5)) scene.lines.push({ pts: ring(c, Math.hypot(b.p[0] - c[0], b.p[1] - c[1]), b.p[2]), alpha: home ? 0.22 : 0.2 }); }
      }
      // ---- places: the big ones of the planet you look at, and the way to other systems
      const watch = bodies.filter((b) => b.t !== 'Star').sort((a, b) => S.len(S.sub(a.p, focused)) - S.len(S.sub(b.p, focused)))[0];
      if (watch && closeTo(watch.p, watch.r * 14)) for (const p of nav.places.filter((x) => x.b === watch.n && x.p && (BIG.test(x.t) || (view.dist < watch.r * 2.2 && NT.isQt(x)))).slice(0, 60)) scene.marks.push({ id: 'l:' + p.n, p: NT.toGame(watch, p.p, now), label: `<i></i>${esc(p.n)}`, cls: 'spot', order: BIG.test(p.t) ? 9 : 6 });
      for (const b of nav.bodies.filter((x) => x.sys === sys && /Jump point/.test(x.t) && x.p)) scene.marks.push({ id: 'j:' + b.n, p: b.p, label: `<i></i>${esc(b.n.replace(/ JP$/, ''))}`, cls: 'jump', order: 8 });
      // ---- everyone, with their jump
      for (const p of people) {
        const w = p.w; if (!w || w.sys !== sys) continue;
        const c = hex(p.color), ills = p.foot ? [] : api.ills(p), hurt = p.bad && p.bad.length && !ills.length ? 'bad' : p.hull != null && p.hull < 0.25 ? 'bad' : p.hull != null && p.hull < 0.6 ? 'warn' : '', bars = p.foot ? '' : `<span class="hb"><u style="--v:${Math.round((p.hull || 0) * 100)}%" class="${hurt}"></u>${p.shields == null ? '' : `<u style="--v:${Math.round(p.shields * 100)}%" class="sh"></u>`}</span>`;
        const label = `<b style="${c ? 'color:' + p.color : ''}">${esc(p.mine ? 'You' : p.name)}</b><small>${esc(p.foot ? 'On foot' : p.ship || 'Ship')}</small>${bars}`;
        if (p.foot || (!p.cls && !p.ship)) scene.marks.push({ id: p.id, p: w.g, label: `<i></i>${label}`, cls: 'who walk' + (p.mine ? ' me' : ''), order: p.mine ? 99 : 96 });
        else scene.ships.push({ id: p.id, cls: p.cls, ship: p.ship, p: w.g, up: w.up, fwd: w.fwd, px: p.mine ? 40 : 34, col: c || undefined, hurt, ills, faces: p.faces && p.faces.length ? p.faces : p.shields != null ? [p.shields] : [], label, tag: 'who' + (p.mine ? ' me' : ''), order: p.mine ? 99 : 96, old: !p.mine && now - (p.updated || now) > 90e3 });
        if (w.from && w.how === 'jump') scene.lines.push({ pts: [w.from, w.g], alpha: 0.25, col: c || undefined }); // the way behind it
        if (w.to) scene.lines.push({ pts: Array.from({ length: 65 }, (_, i) => S.add(w.g, S.sub(w.to.g, w.g), i / 64)), alpha: p.mine ? 0.9 : 0.55, dash: 26, run: w.how === 'jump' ? 0.9 : 0.15, col: c || undefined });
      }
      const line = (list, o) => scene.lines.push({ pts: list, ...o }), C = api.colors() || {};
      if (route.list.length && my && my.sys === sys) { let g = my.g; route.list.filter((s) => s.sys === sys).forEach((s) => { line([g, s.g], { alpha: 0.5, dash: 12, run: 0.1, col: C.warn }); g = s.g; }); }
      if (target && my && target.w.sys === sys && my.sys === sys) line([my.g, target.w.g], { alpha: 0.7, dash: 18, run: 0.25, col: [0.72, 0.55, 1] });
      const mark = (list, cls, text, order) => { for (const m of list) if (m.w && m.w.sys === sys) scene.marks.push({ id: m.id, p: m.w.g, label: text(m), cls, order }); };
      mark(beacons, 'beacon', (m) => `<i></i><b>${esc(party.names[m.type] || 'Beacon')}</b><small>${esc(m.by.name)}</small>`, 94); mark(dangers, 'danger', (m) => `<i></i><b>${esc(party.dangerNames[m.what] || 'Danger')}</b><small>${ago(m.made)}</small>`, 93);
      mark(marks, 'mine', (m) => `<i></i>${esc(m.name)}`, 60); mark(route.list.map((s, i) => ({ id: 's:' + i, w: s, n: i + 1 })), 'stop', (m) => `<b>${m.n}</b>${esc(m.w.name)}`, 80); if (target) mark([target], 'nav', (m) => `<i></i>${esc(m.name)}`, 85); if (deadAt) mark([deadAt], 'death', () => '<i></i><b>Last death</b>', 70);
      view.set(scene);

      // ---- the panel
      const help = my ? [['F', 'Fuel'], ['R', 'Repair'], ['C', 'Clinic']].map(([l, n]) => { const x = W.nearest(my, l, now); return x ? `<div class="cm-row"><div><small>${n}</small><b>${esc(x.name)}</b></div><span>${km(x.km)}</span><button type="button" data-go="${esc(x.name)}">Go</button></div>` : ''; }).join('') : '';
      const who = (p) => `<div class="cm-row pick ${focus === p.id ? 'on' : ''}" data-look="${esc(p.id)}"><i style="${p.color ? 'background:' + p.color : ''}"></i><div><b>${esc(p.mine ? 'You' : p.name)}</b><small>${esc(p.foot ? 'On foot' : p.ship || 'Ship')} · ${esc(W.names(p.w))}${p.w && p.w.how === 'place' ? ' (about)' : ''}</small></div><span>${p.mine || !my || !p.w || p.w.sys !== my.sys ? '' : km(S.len(S.sub(p.w.g, my.g)))}</span>${!p.mine && p.w && p.w.body && p.w.p ? `<button type="button" data-goto="${esc(p.id)}">Go</button>` : ''}</div>`;
      const sel = all.find((x) => x.id === focus), spotCode = sel && sel.w && sel.w.body && sel.w.p ? W.code(sel.w.body, sel.w.p) : '';
      const html = `<section class="panel"><h3>Crew <span class="hint">${people.filter((x) => !x.mine).length} on the map</span></h3>${people.map(who).join('') || '<div class="none">Nobody shares their ship right now.</div>'}
          <button type="button" class="wide ${party.sharing ? 'on' : ''}" data-do='{"do":"share","on":${!party.sharing}}'>${party.sharing ? 'The crew sees your ship · stop' : 'Show the crew my ship'}</button>${my ? '' : '<div class="none">Type /showlocation in the game chat for your exact spot.</div>'}</section>
        ${spotCode ? `<section class="panel"><h3>This spot</h3><div class="cm-code">${spotCode}</div><div class="cm-btns"><button type="button" data-copy="${spotCode}">Copy the code</button>${focus.startsWith('m:') ? `<button type="button" data-unmark="${focus.slice(2)}">Remove</button>` : `<button type="button" data-keep="${esc(focus)}">Keep it</button>`}</div></section>` : ''}
        ${route.list.length ? `<section class="panel"><h3>Contract stops <span class="hint">shortest way</span></h3>${route.list.map((s, i) => `<div class="cm-row pick" data-look="s:${i}"><em>${i + 1}</em><div><b>${esc(s.name)}</b><small>${esc(s.body)}</small></div><button type="button" data-go="${esc(s.name)}">Go</button></div>`).join('')}</section>` : ''}
        ${help ? `<section class="panel"><h3>Nearest</h3>${help}</section>` : ''}
        <section class="panel"><h3>Warnings <span class="hint">for an hour</span></h3>${dangers.map((x) => `<div class="cm-row pick" data-look="${esc(x.id)}"><i class="bad"></i><div><b>${esc(party.dangerNames[x.what])}</b><small>${esc([W.names(x.w), x.note, x.by, ago(x.made)].filter(Boolean).join(' · '))}</small></div>${x.mine ? `<button type="button" data-do='${JSON.stringify({ do: 'safe', id: x.raw })}'>Clear</button>` : ''}</div>`).join('') || '<div class="none">Nothing reported.</div>'}
          ${party.can ? `<div class="cm-chips">${Object.entries(party.dangerNames || {}).map(([k, n]) => `<button type="button" data-danger="${k}">${esc(n)}</button>`).join('')}</div><div class="none">Tap one to warn the crew about where you are now.</div>` : ''}</section>
        <section class="panel"><h3>A code from someone</h3><div class="cm-in"><input type="text" data-code maxlength="40" placeholder="DO-ABC-DEFG-HIJK-LMN" aria-label="Spot code"><button type="button" data-codego>Show</button></div></section>`;
      if (!typing()) api.patchHtml(root.querySelector('.cm-side'), html);
      api.patchHtml(root.querySelector('.cm-top'), SYS.map((s) => `<button type="button" data-sys="${s}" class="${s === sys ? 'on' : ''}">${s}</button>`).join('') + `<button type="button" data-follow class="${follow && focus === 'p:me' ? 'on' : ''}" ${my ? '' : 'disabled'}>Follow me</button><button type="button" data-zoom="0.6" aria-label="Closer">+</button><button type="button" data-zoom="1.7" aria-label="Further">−</button>`);
      const n = root.querySelector('.cm-note'); if (n.textContent !== note) n.textContent = note;
    }

    async function send(j, done) { const r = await api.act(j); say(r.ok ? done || '' : r.why || 'That didn\'t work.'); }
    function goTo(w, name) { if (!w || !w.body || !w.p) return say('There are no directions to that yet.'); send({ do: 'goto', name, body: w.body, sys: w.sys, p: w.p }, `Directions to ${name} are on your screens and the overlay.`); }
    function tap(e) {
      const b = e.target.closest('button, [data-look]'); if (!b || b.disabled) return; const x = b.dataset; if (typing()) document.activeElement.blur();
      if (x.sys) { sys = x.sys; focus = 'sys'; follow = false; sent = ''; return redraw(); }
      if ('follow' in x) { follow = true; focus = 'p:me'; sent = ''; return redraw(); }
      if (x.zoom) return view.zoomBy(+x.zoom);
      if (x.do) return send(JSON.parse(x.do));
      if (x.danger) return send({ do: 'danger', what: x.danger }, 'The crew has been warned.');
      if (x.go) return goTo(W.named(x.go, Date.now()), x.go);
      if (x.goto) { const p = ((last.party || {}).people || []).find((o) => 'p:' + o.id === x.goto); return p && goTo(W.of(p), p.name); }
      if (x.copy) { const ok = () => say('Copied. Anyone with Dead Orbit can paste it here.'); return navigator.clipboard ? navigator.clipboard.writeText(x.copy).then(ok, () => say('Write it down: ' + x.copy)) : say('Write it down: ' + x.copy); }
      if ('codego' in x) { const i = root.querySelector('[data-code]'), c = W.decode(i.value); if (!c) return say('That isn\'t a Dead Orbit code.'); const l = load(KEEP, []); l.push({ ...c, name: 'Spot on ' + c.body }); save(KEEP, l.slice(-20)); i.value = ''; focus = 'm:' + (Math.min(20, l.length) - 1); follow = false; sent = ''; return redraw(); }
      if (x.keep) { const m = /^p:/.test(x.keep) ? W.of(x.keep === 'p:me' ? last.me : ((last.party || {}).people || []).find((o) => 'p:' + o.id === x.keep) || {}) : W.decode(root.querySelector('.cm-code').textContent); if (!m || !m.p) return; const l = load(KEEP, []); l.push({ name: 'Marker ' + (l.length + 1), body: m.body, sys: m.sys, p: m.p }); save(KEEP, l.slice(-20)); return say('Kept on this screen.'); }
      if (x.unmark) { const l = load(KEEP, []); l.splice(+x.unmark, 1); save(KEEP, l); focus = 'sys'; sent = ''; return redraw(); }
      if (x.look) pick(x.look);
    }
    return { draw, death, pick(id) { pick(id); }, get view() { return view; } };
  }
  return { create };
})();
