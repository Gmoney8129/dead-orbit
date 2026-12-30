// My layout: second-screen pages you put together yourself. Anything the HUD shows over the game,
// every single reading, the 3D ship and the game's buttons go on a 24 x 16 grid that fills the
// window: drag to move, the corner to resize. Kept on the PC (mfd-server.js /layout), so every
// screen has the same ones. Narrow screens (phones) stack them in reading order.
(function (root) {
  'use strict';
  const COLS = 24, ROWS = 16, MIN_C = 3, MIN_R = 2, MAX_ITEMS = 48, MAX_BOARDS = 4;
  // id, group, name, how wide and tall it starts
  const LIST = [
    ['spot', 'hud', 'Your spot', 7, 4], ['nav', 'hud', 'Directions', 7, 5], ['marker', 'hud', 'Direction arrow', 4, 5], ['tape', 'hud', 'Heading tape', 10, 3], ['quantum', 'hud', 'Quantum travel', 7, 4],
    ['alerts', 'hud', 'Flight warnings', 6, 3], ['vitals', 'hud', 'Low vitals and fuel', 6, 4], ['pins', 'hud', 'Pinned minerals', 8, 8], ['crew', 'hud', 'Crew locations', 7, 5], ['sos', 'hud', 'SOS calls', 6, 4], ['timers', 'hud', 'Refinery timers', 6, 5],
    ['flight', 'hud', 'Flight card', 7, 7], ['ship', 'hud', 'Ship card', 7, 6], ['power', 'hud', 'Power card', 7, 5], ['combat', 'hud', 'Combat card', 7, 6], ['body', 'hud', 'Character card', 7, 6], ['contract', 'hud', 'Contract', 8, 5],
    ['speed', 'fly', 'Speed', 4, 4], ['heading', 'fly', 'Heading', 4, 4], ['ground', 'fly', 'Above ground', 4, 4], ['vs', 'fly', 'Vertical speed', 4, 4], ['g', 'fly', 'G', 4, 4], ['boost', 'fly', 'Boost', 4, 4], ['hydrogen', 'fly', 'Hydrogen', 4, 4], ['qfuel', 'fly', 'Quantum fuel', 4, 4], ['modes', 'fly', 'Modes', 8, 3],
    ['ship3d', 'ship', '3D ship and shields', 9, 8], ['hull', 'ship', 'Hull', 4, 4], ['shields', 'ship', 'Shields', 4, 4], ['lights', 'ship', 'Warning lights', 8, 3], ['systems', 'ship', 'Systems on and off', 6, 8],
    ['weapons', 'fight', 'Weapons', 7, 7], ['preset', 'fight', 'Weapons preset', 5, 3], ['mode', 'fight', 'Master mode', 4, 3], ['counter', 'fight', 'Countermeasures', 5, 4],
    ['health', 'you', 'Health', 4, 4], ['oxygen', 'you', 'Oxygen', 4, 4], ['food', 'you', 'Food', 4, 4], ['water', 'you', 'Water', 4, 4], ['temp', 'you', 'Body temperature', 4, 4], ['heart', 'you', 'Heart rate', 4, 4], ['outside', 'you', 'Outside', 4, 4], ['rad', 'you', 'Radiation', 4, 4], ['auec', 'you', 'aUEC', 5, 3], ['crime', 'you', 'Crime stat', 4, 3], ['where', 'you', 'Where', 7, 3],
    ['suit3d', 'you', 'Suit hologram', 6, 11], ['carry', 'you', 'Weapons on you', 7, 7], ['wear', 'you', 'What you wear', 7, 7], ['injuries', 'you', 'Injuries', 7, 5],
    ['clock', 'app', 'Clock', 4, 3], ['status', 'app', 'Status', 6, 5], ['log', 'app', 'Event log', 7, 7],
  ];
  const GROUPS = [['hud', 'From the HUD'], ['fly', 'Flying'], ['ship', 'Ship'], ['fight', 'Combat'], ['you', 'You'], ['app', 'Dead Orbit'], ['key', 'Game buttons']];
  const BY = new Map(LIST.map((x) => [x[0], x]));
  const isKey = (id) => /^key:[a-z_]{2,20}$/.test(id);
  const known = (id) => typeof id === 'string' && (BY.has(id) || isKey(id));
  const sizeOf = (id) => (BY.has(id) ? BY.get(id).slice(3, 5) : [4, 3]);
  const at = (s) => s.split(' ').map((q) => { const [w, p] = q.split('@'), [x, y, c, r] = p.split(',').map(Number); return { w, x, y, c, r }; });
  const PRESETS = [
    ['flying', 'Flying', 'speed@0,0,4,4 ground@4,0,4,4 vs@0,4,4,4 g@4,4,4,4 boost@0,8,4,4 hydrogen@4,8,4,4 qfuel@0,12,4,4 hull@4,12,4,4 ship3d@8,0,9,9 tape@8,9,9,3 modes@8,12,9,4 nav@17,0,7,5 spot@17,5,7,4 quantum@17,9,7,4 alerts@17,13,7,3'],
    ['mining', 'Mining', 'pins@0,0,10,16 spot@10,0,7,5 nav@17,0,7,5 timers@10,5,7,6 crew@17,5,7,6 speed@10,11,5,5 ground@15,11,4,5 hydrogen@19,11,5,5'],
    ['combat', 'Combat', 'hull@0,0,4,5 shields@4,0,4,5 weapons@0,5,8,11 ship3d@8,0,9,9 lights@8,9,9,3 counter@8,12,5,4 mode@13,12,4,4 alerts@17,0,7,4 speed@17,4,4,4 boost@21,4,3,4 body@17,8,7,8'],
    ['hud', 'The HUD’s cards', 'spot@0,0,6,5 nav@6,0,6,5 tape@12,0,12,3 marker@12,3,4,5 quantum@16,3,8,3 alerts@16,6,8,2 flight@0,5,6,7 ship@6,5,6,6 power@12,8,6,4 combat@18,8,6,4 body@0,12,6,4 contract@6,11,6,5 pins@12,12,6,4 crew@18,12,6,4'],
  ].map(([id, name, s]) => ({ id, name, items: at(s) }));

  const hits = (a, b) => a.x < b.x + b.c && b.x < a.x + a.c && a.y < b.y + b.r && b.y < a.y + a.r;
  const inside = (i) => { const c = Math.max(MIN_C, Math.min(COLS, Math.round(+i.c) || 0)), r = Math.max(MIN_R, Math.min(ROWS, Math.round(+i.r) || 0)); return { w: i.w, x: Math.max(0, Math.min(COLS - c, Math.round(+i.x) || 0)), y: Math.max(0, Math.min(ROWS - r, Math.round(+i.y) || 0)), c, r }; };
  // the first free place for something this big, smaller when it has to be
  function place(items, w, c, r) {
    for (let k = 0; k < 8; k++) {
      for (let y = 0; y + r <= ROWS; y++) for (let x = 0; x + c <= COLS; x++) { const t = { w, x, y, c, r }; const o = items.find((i) => hits(i, t)); if (!o) return t; x = o.x + o.c - 1; }
      if (c <= MIN_C && r <= MIN_R) return null;
      if (c > MIN_C && (c >= r || r <= MIN_R)) c--; else r--;
    }
    return null;
  }
  // put one where it was dropped; what it lands on moves to the nearest room, or it's refused
  function drop(items, item) {
    const me = inside(item), out = [me], moved = [];
    for (const i of items) if (i.w !== me.w) (hits(i, me) ? moved : out).push(i);
    for (const i of moved) { const t = place(out, i.w, i.c, i.r); if (!t) return null; out.push(t); }
    return items.map((i) => out.find((o) => o.w === i.w));
  }
  function cleanItems(list) {
    const out = [];
    for (const i of (Array.isArray(list) ? list : []).slice(0, MAX_ITEMS)) { if (!i || !known(i.w) || out.some((o) => o.w === i.w)) continue; const t = inside(i); if (!out.some((o) => hits(o, t))) out.push(t); }
    return out;
  }
  const cleanName = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 18) || (n ? 'My layout ' + (n + 1) : 'My layout');
  function clean(boards) {
    const out = (Array.isArray(boards) ? boards : []).filter((b) => b && typeof b === 'object').slice(0, MAX_BOARDS).map((b, n) => ({ name: cleanName(b.name, n), items: cleanItems(b.items) }));
    return out.length ? out : [{ name: 'My layout', items: [] }];
  }
  const pure = { COLS, ROWS, LIST, GROUPS, PRESETS, MAX_BOARDS, clean, place, drop, hits, known };
  if (typeof module === 'object' && module.exports) { module.exports = pure; return; }

  // ---- the page itself. h: what mfd.js lends (readings, tiles, buttons)
  function create(h) {
    const { esc, NG, NT, km, time, pct, n0, words, val, bar, flag } = h;
    const el = document.createElement('div'); el.className = 'my';
    el.innerHTML = '<div class="my-bar" hidden></div><div class="my-main"><div class="my-grid"></div><div class="my-add" hidden></div></div><div class="my-say" hidden></div><button class="my-out" type="button" data-my="bars">Show the bars</button>';
    const grid = el.querySelector('.my-grid'), barEl = el.querySelector('.my-bar'), addEl = el.querySelector('.my-add'), sayEl = el.querySelector('.my-say');
    let boards = clean(null), n = 0, editing = false, c = {}, drag = null, sure = 0; const els = new Map();
    const narrow = () => innerWidth < 700;

    const row = (a, b, cls = '') => `<div class="kv"><span>${a}</span><b class="${cls}">${b}</b></div>`;
    const none = (t) => `<div class="none">${t}</div>`;
    const meter = (name, f) => row(name, pct(f)) + bar(f);
    // one tile of an ordinary page, by its title: the same reading, never a second version of it
    let pages = {};
    function from(page, title) {
      if (!pages[page]) { const t = document.createElement('template'); t.innerHTML = h.pages[page](c.v); pages[page] = t.content; }
      const t = [...pages[page].querySelectorAll('.tile')].find((x) => x.querySelector('h3').textContent === title);
      if (!t) return none(page === 'vitals' ? 'No readings yet' : 'Not in a ship');
      const q = t.cloneNode(true); q.querySelector('h3').remove(); return q.innerHTML;
    }
    const turnText = (d) => (d.turn == null ? '' : Math.abs(d.turn) < 3 ? 'straight on' : `${d.turn > 0 ? 'right' : 'left'} ${Math.round(Math.abs(d.turn))}°`);
    const R = {
      spot() {
        const s = c.track.spot, r = c.r;
        if (!s) return none('Type /showlocation in the game’s chat.');
        if (s.inSpace) return '<div class="v">In space</div>' + (s.near ? `<div class="sub">${km(s.near.km)} from ${esc(s.near.name)}</div>` : '');
        const p = NT.fromLatLon(s.body, s.lat, s.lon, 0), lt = NT.at(s.body, Date.now(), p), near = NT.nearest(s.body, p, 1)[0], age = Math.round((Date.now() - s.fixAt) / 60000);
        return `<div class="v">${esc(s.body)}</div>` + row(`${Math.abs(s.lat).toFixed(3)}° ${s.lat >= 0 ? 'N' : 'S'}`, `${Math.abs(s.lon).toFixed(3)}° ${s.lon >= 0 ? 'E' : 'W'}`) +
          (lt && lt.local != null ? row('Local time', NT.clock(lt.local) + ' · ' + esc(lt.phase)) : '') + (r.ground != null ? row('Above ground', n0(r.ground) + ' m') : '') + (near ? row('Nearest', `${esc(near.p.n)} · ${km(near.km)}`) : '') +
          `<div class="sub">${s.stale ? 'Before your quantum travel' : s.jump && !(c.track.moved > 0.05) ? 'After your jump' : c.track.moved > 0.05 ? `Estimated, ${km(c.track.moved)} since /showlocation` : age ? age + ' min ago' : 'Just now'}</div>`;
      },
      nav() {
        const d = c.d, t = c.target;
        if (!t) return none('No directions set. Say “take me to …” to Dead Orbit, or press “Directions over the game” on a place.');
        const name = `<div class="v">${esc(t.name)}</div>`;
        if (!d) return name + `<div class="sub">On ${esc(t.body)}. Type /showlocation to start.</div>`;
        if (d.state !== 'route') return name + window.NavGuide.steps(d).map(([a, b, z, q], i) => `<div class="sub step ${q ? 'qtm' : ''}">${i + 1}. ${esc(a)} <b>${q ? '⌖ ' : ''}${esc(b)}</b> ${esc(z)}</div>`).join('') + `<div class="sub">${window.NavGuide.hint(d)}</div>`;
        if (d.arrived) return name + '<div class="sub">You’re there.</div>';
        return name + row('Distance', km(d.km)) + row('Head', `${Math.round(d.bearing)}° ${d.compass}`) + (d.turn == null ? '' : row('Turn', turnText(d))) + row('ETA', time(d.eta)) + (d.refix ? '<div class="sub step">Estimated: type <b>/showlocation</b> again for the exact way.</div>' : '') + (d.faster ? `<div class="sub step qtm">Faster: quantum to <b>⌖ ${esc(d.faster.name)}</b></div>` : '');
      },
      marker() {
        const d = c.d; if (!c.target) return none('No directions set');
        if (!d || d.state !== 'route' || d.arrived) return none(d && d.arrived ? 'You’re there' : esc(c.target.name));
        return `<div class="my-mid"><span class="big-arrow" style="transform:rotate(${Math.round(d.turn == null ? d.bearing : d.turn)}deg)">▲</span><div class="sub">${d.turn == null ? `${Math.round(d.bearing)}° ${d.compass}` : turnText(d)} · ${km(d.km)}</div></div>`;
      },
      tape: () => (c.r.heading == null ? none('Only near a planet, in a ship') : h.compass(c.r.heading, c.d && c.d.state === 'route' && !c.d.arrived ? c.d.turn : null)),
      quantum() {
        const q = c.v && c.v.quantum; if (!q || !['ALIGNING', 'TRAVELING', 'COOLDOWN'].includes(q.state)) return none('Not travelling');
        const to = q.destination ? q.destination.name || q.destination.id : '';
        return (q.state === 'TRAVELING' ? val(time(q.eta_seconds)) + row('To go', km((q.distance_m || 0) / 1000)) : q.state === 'ALIGNING' ? row('Spool', pct(q.spool || 0)) + bar(q.spool || 0) + row('Calibrated', pct(q.calibration || 0)) : '<div class="v">Cooling down</div>') + (to ? `<div class="sub">${esc(to)}</div>` : '');
      },
      alerts() { const w = NG.warning(c.frame); return w ? `<div class="v off my-blink">${esc(w)}</div>` : none('No warnings'); },
      vitals() {
        const a = [], vi = (c.frame && c.frame.actor && c.frame.actor.vitals) || {}, g = (x) => (x && x.max ? (x.current || 0) / x.max : null), i = c.v && c.v.flight && c.v.flight.instruments;
        const low = (name, f, under) => { if (f != null && f < under) a.push(row(name, pct(f), 'bad')); };
        low('Oxygen', g(vi.oxygen), 0.25); low('Health', g(vi.health), 0.35); if (c.v && c.v.health > 0) low('Hull', c.v.health, 0.35); if (i && i.hydrogen_fuel > 0) low('Hydrogen', i.hydrogen_fuel, 0.15);
        return a.join('') || none('All good');
      },
      pins: () => (c.pins.length ? `<div class="my-pins">${c.pins.map((p) => `<div><b>${esc(p.title)}</b>${p.note ? ` <span class="dim">${esc(p.note)}</span>` : ''}${h.pinCols(p)}${p.text ? `<div class="sub">${esc(p.text)}</div>` : ''}</div>`).join('')}</div>` : none('Shift+click a mineral in Mining › Cheat sheet to pin it.')),
      crew: () => h.crewRows(8), sos: () => { const l = c.crew.filter((x) => x.kind === 'sos'); return l.length ? h.crewRows(4, l) : none('No SOS calls'); },
      timers: () => h.timerRows() || none('None running'), status: () => h.statusRows(c.v), log: () => h.logRows(16),
      clock: () => val(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })),
      flight() {
        const v = c.v, r = c.r; if (!v) return none('Not in a ship'); const i = (v.flight && v.flight.instruments) || {};
        return val(n0(i.speed), 'm/s') + row('Heading', r.heading == null ? '—' : `${Math.round(r.heading)}° ${NG.compass(r.heading)}`) + row('Altitude', r.altitude == null ? '—' : n0(r.altitude) + ' m') + row('Above ground', r.ground == null ? '—' : n0(r.ground) + ' m') + row('Vertical speed', n0(i.vertical_speed || 0) + ' m/s') +
          row('G', i.g_meter ? (i.g_meter.current || 0).toFixed(1) : '—') + row('Boost', pct(i.boost && i.boost.reserves)) + row('Hydrogen', pct(i.hydrogen_fuel || 0)) + (i.quantum_fuel != null ? row('Quantum fuel', pct(i.quantum_fuel)) : '');
      },
      ship: () => (!c.v ? none('Not in a ship') : `<div class="my-name">${esc(c.v.name || c.v.class_name || 'Ship')}</div>` + meter('Hull', c.v.health) + meter('Shields', h.shieldLevel(c.v)) + from('ship', 'Warning lights')),
      power: () => (c.v && c.v.power ? `<div class="flags">${h.SYSTEMS.map(([k, name]) => flag(name, !!c.v.power[k])).join('')}</div>` : none('Not in a ship')),
      combat() {
        const w = c.frame && c.frame.weapons, mm = c.v && c.v.master_mode; if (!w && !c.v) return none('No weapons readings');
        return row('Mode', esc(words((mm && mm.mode) || '—'))) + row('Preset', esc((w && w.preset_name) || (w && w.preset_index != null ? '#' + (w.preset_index + 1) : '—'))) + ((w && w.countermeasures) || []).map((x) => row(esc(words(x.type) || 'Countermeasure'), n0(x.amount || 0))).join('') +
          ((w && w.list) || []).slice(0, 8).map((x) => row(esc(x.name || 'Weapon'), x.ready ? 'Ready' : x.powered ? 'Powered' : 'Off', x.ready ? 'ok' : x.powered ? '' : 'bad')).join('');
      },
      body() {
        const a = c.frame && c.frame.actor; if (!a) return none('No readings yet'); const vi = a.vitals || {}, en = a.environment || {}, st = a.state || {}, g = (x) => (x && x.max ? (x.current || 0) / x.max : null);
        return meter('Health', g(vi.health)) + meter('Oxygen', g(vi.oxygen)) + row('Food', pct(g(vi.hunger))) + row('Water', pct(g(vi.thirst))) + row('Heart rate', n0(vi.heart_rate) + ' bpm') + row('Outside', en.temperature == null ? '—' : en.temperature < -273 ? 'Vacuum' : Math.round(en.temperature) + ' °C') + row('Air', en.breathable ? 'Breathable' : 'Not breathable', en.breathable ? '' : 'warn') + row('aUEC', n0(st.uec || 0)) + (st.crime_stat ? row('Crime stat', n0(st.crime_stat), 'bad') : '');
      },
      contract() {
        const k = c.frame && c.frame.actor && c.frame.actor.state && c.frame.actor.state.contract && c.frame.actor.state.contract.details; if (!k) return none('No tracked contract');
        const left = k.ends_at ? (k.ends_at - Date.now()) / 1000 : 0;
        return `<div class="my-name">${esc(k.title || 'Contract')}</div><div class="sub">${esc((k.objective && k.objective.text) || '')}</div>` + row('Progress', `${k.done || 0} / ${k.total || 0}`) + (left > 0 ? row('Time left', time(left)) : '');
      },
      suit3d: () => h.foot.parts.suit(c.gear, c.frame && c.frame.actor), carry: () => h.foot.parts.carry(c.gear), wear: () => h.foot.parts.wear(c.gear), injuries: () => h.foot.parts.injuries(c.gear),
      ship3d: () => (c.v ? h.holo(c.v) : none('Not in a ship')),
      counter: () => { const l = (c.frame && c.frame.weapons && c.frame.weapons.countermeasures) || []; return l.map((x) => row(esc(words(x.type) || 'Countermeasure'), n0(x.amount || 0))).join('') || none('None reported'); },
    };
    const TILE = { speed: ['flight', 'Speed'], heading: ['flight', 'Heading'], ground: ['flight', 'Above ground'], vs: ['flight', 'Vertical speed'], g: ['flight', 'G'], boost: ['flight', 'Boost'], hydrogen: ['flight', 'Hydrogen'], qfuel: ['flight', 'Quantum fuel'], modes: ['flight', 'Modes'],
      hull: ['ship', 'Hull'], shields: ['ship', 'Shields'], lights: ['ship', 'Warning lights'], systems: ['ship', 'Power'], weapons: ['combat', 'Weapons'], preset: ['combat', 'Weapons preset'], mode: ['combat', 'Master mode'],
      health: ['vitals', 'Health'], oxygen: ['vitals', 'Oxygen'], food: ['vitals', 'Food'], water: ['vitals', 'Water'], temp: ['vitals', 'Body temperature'], heart: ['vitals', 'Heart rate'], outside: ['vitals', 'Outside'], rad: ['vitals', 'Radiation'], auec: ['vitals', 'aUEC'], crime: ['vitals', 'Crime stat'], where: ['vitals', 'Where'] };
    const nameOf = (id) => (BY.has(id) ? BY.get(id)[2] : ((c.buttons || []).find((b) => 'key:' + b.id === id) || { label: 'Button' }).label);
    const bodyOf = (id) => (isKey(id) ? h.kb(id.slice(4)) : R[id] ? R[id]() : from(...TILE[id]));

    // the text as big as its box allows; worked out again only when the box or the wording changes
    function fit(e) {
      const sig = e.box.clientWidth + 'x' + e.box.clientHeight + '|' + e.html.replace(/[\d.,:%]+/g, '0').length;
      if (e.sig === sig || !e.box.clientHeight) return; e.sig = sig;
      if (e.id === 'ship3d' || e.id === 'suit3d' || isKey(e.id)) { e.inn.style.zoom = ''; return; }
      const ok = (z) => { e.inn.style.zoom = z; return e.inn.getBoundingClientRect().height <= e.box.clientHeight + 1 && e.inn.scrollWidth <= e.inn.clientWidth + 1; };
      if (narrow()) { e.inn.style.zoom = ''; return; }
      const best = () => { let a = 0.5, b = 2.8; for (let k = 0; k < 6; k++) { const m = (a + b) / 2; if (ok(m)) a = m; else b = m; } return a; };
      // a long list in a low, wide box: two columns when that makes it bigger
      e.inn.classList.remove('two'); let z = best();
      if (z < 1 && e.inn.childElementCount > 4) { e.inn.classList.add('two'); const y = best(); if (y > z * 1.1) z = y; else e.inn.classList.remove('two'); }
      e.inn.style.zoom = z.toFixed(2);
    }
    function paint() {
      const items = (boards[n] || boards[0]).items; pages = {};
      for (const [id, e] of els) if (!items.some((i) => i.w === id)) { e.el.remove(); els.delete(id); }
      const order = [...items].sort((a, b) => a.y - b.y || a.x - b.x);
      order.forEach((i, k) => {
        let e = els.get(i.w);
        if (!e) {
          e = { id: i.w, el: document.createElement('section'), html: '', sig: '' }; e.el.className = 'my-it' + (isKey(i.w) ? ' my-key' : ''); e.el.dataset.w = i.w;
          e.el.innerHTML = `<h3>${h.icon(nameOf(i.w))}<span></span></h3><div class="my-box"><div class="my-in"></div></div><button class="my-x" type="button" data-my="x" title="Take it off">✕</button><i class="my-size" title="Drag to resize"></i>`;
          e.box = e.el.querySelector('.my-box'); e.inn = e.el.querySelector('.my-in'); els.set(i.w, e); grid.append(e.el);
        }
        const t = nameOf(i.w), s = e.el.querySelector('h3 span'); if (s.textContent !== t) s.textContent = t;
        e.el.style.gridArea = narrow() ? '' : `${i.y + 1} / ${i.x + 1} / span ${i.r} / span ${i.c}`; e.el.style.order = k; e.el.classList.toggle('one', i.c <= 6);
        const html = bodyOf(i.w); if (html !== e.html) { e.html = html; h.patchHtml(e.inn, html); }
        fit(e);
      });
      if (els.has('ship3d') && c.v) h.show3d(els.get('ship3d').inn, 'my', c.v);
      if (els.has('suit3d')) h.foot.show(els.get('suit3d').inn, 'my', c.gear);
      const hint = grid.querySelector('.my-empty');
      if (items.length || editing) { if (hint) hint.remove(); } else if (!hint) grid.insertAdjacentHTML('beforeend', `<div class="my-empty"><b>Your own page</b><p>Put anything the HUD shows on it, every reading, the 3D ship and the game’s buttons, wherever you want. Start from one of these or from nothing.</p>${presetBtns()}<button type="button" data-my="edit">Start empty</button></div>`);
    }
    const presetBtns = () => PRESETS.map((p) => `<button type="button" data-my="preset" data-id="${p.id}">${p.name}</button>`).join('');
    function tools() {
      el.classList.toggle('editing', editing); barEl.hidden = addEl.hidden = !editing; if (!editing) return;
      const b = boards[n];
      barEl.innerHTML = `<input maxlength="18" value="${esc(b.name)}" aria-label="Name of this layout" title="Name of this layout"><span>${narrow() ? 'Add and remove here; arrange it on a wider window.' : 'Drag to move, the corner to resize.'}</span><i></i><span>Start from</span>${presetBtns()}<button type="button" data-my="empty">Empty</button>` +
        (boards.length < MAX_BOARDS ? '<button type="button" data-my="new">+ New layout</button>' : '') + (boards.length > 1 ? `<button type="button" data-my="del">${sure === 'del' ? 'Delete it?' : 'Delete'}</button>` : '') + '<button type="button" class="go" data-my="done">Done</button>';
      const has = new Set(b.items.map((i) => i.w)), keys = (c.buttons || []).filter((k) => !k.problem);
      const chip = (id, name) => `<button type="button" data-my="add" data-id="${esc(id)}" class="${has.has(id) ? 'on' : ''}">${has.has(id) ? '✓' : '+'} ${esc(name)}</button>`;
      const top = addEl.scrollTop;
      addEl.innerHTML = GROUPS.map(([g, name]) => `<h4>${name}</h4><div>${g === 'key' ? (keys.length ? keys.map((k) => chip('key:' + k.id, k.label)).join('') : '<p>Switch on Buttons in Dead Orbit › Settings › Game link to put them here.</p>') : LIST.filter((x) => x[1] === g).map((x) => chip(x[0], x[2])).join('')}</div>`).join('');
      addEl.scrollTop = top;
    }
    let sayT = 0; const say = (t) => { sayEl.textContent = t; sayEl.hidden = !t; clearTimeout(sayT); sayT = setTimeout(() => { sayEl.hidden = true; }, 3000); };
    const change = (items) => { boards[n] = { ...boards[n], items }; h.save(boards); tools(); paint(); };
    const go = (k) => { n = k; for (const e of els.values()) e.el.remove(); els.clear(); };
    function edit(on) { editing = on; sure = 0; if (on) bars(true); tools(); requestAnimationFrame(paint); h.redraw(); }
    const bars = (on) => { document.body.classList.toggle('my-bare', !on); requestAnimationFrame(paint); };

    el.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-my]'); if (!b) return; const a = b.dataset.my, items = boards[n].items; if (!/^(del|empty|preset)$/.test(a)) sure = 0;
      if (a === 'edit') edit(true); else if (a === 'done') edit(false); else if (a === 'bars') bars(true);
      else if (a === 'x') change(items.filter((i) => i.w !== b.closest('.my-it').dataset.w));
      else if (a === 'add') {
        const id = b.dataset.id; if (items.some((i) => i.w === id)) return change(items.filter((i) => i.w !== id));
        const t = items.length < MAX_ITEMS && place(items, id, ...sizeOf(id)); if (!t) return say('No room left: make something smaller or take it off first.');
        change([...items, t]);
      } else if (a === 'preset' || a === 'empty') {
        const p = PRESETS.find((x) => x.id === b.dataset.id);
        // replacing something you made takes a second click
        if (items.length && sure !== a + (b.dataset.id || '')) { sure = a + (b.dataset.id || ''); return say(`Click ${p ? p.name : 'Empty'} again to replace this layout.`); }
        sure = 0; say(''); change(p ? p.items.map((i) => ({ ...i })) : []); if (!editing) h.redraw();
      } else if (a === 'new') { boards.push({ name: cleanName('', boards.length), items: [] }); go(boards.length - 1); h.save(boards); h.open(n); tools(); paint(); }
      else if (a === 'del') { if (sure !== 'del') { sure = 'del'; return tools(); } sure = 0; boards.splice(n, 1); go(0); h.save(boards); h.open(0); tools(); paint(); }
    });
    el.addEventListener('change', (ev) => { if (ev.target.matches('.my-bar input')) { boards[n].name = cleanName(ev.target.value, n); h.save(boards); h.redraw(); } });

    // ---- drag to move or resize, a cell at a time, with the place it would go to outlined
    const ghost = document.createElement('div'); ghost.className = 'my-ghost';
    grid.addEventListener('pointerdown', (ev) => {
      const it = editing && !narrow() && !ev.target.closest('.my-x') && ev.target.closest('.my-it'); if (!it) return;
      ev.preventDefault(); const i = boards[n].items.find((q) => q.w === it.dataset.w), g = grid.getBoundingClientRect();
      drag = { it, i, size: !!ev.target.closest('.my-size'), x: ev.clientX, y: ev.clientY, cw: g.width / COLS, ch: g.height / ROWS, to: i, id: ev.pointerId };
      it.setPointerCapture(ev.pointerId); it.classList.add('drag'); grid.append(ghost); ghost.style.gridArea = it.style.gridArea;
    }, true);
    grid.addEventListener('pointermove', (ev) => {
      if (!drag || ev.pointerId !== drag.id) return; const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y, q = drag.i, cx = Math.round(dx / drag.cw), cy = Math.round(dy / drag.ch);
      drag.to = inside(drag.size ? { ...q, c: Math.min(COLS - q.x, q.c + cx), r: Math.min(ROWS - q.y, q.r + cy) } : { ...q, x: q.x + cx, y: q.y + cy });
      if (!drag.size) drag.it.style.transform = `translate(${dx}px, ${dy}px)`;
      ghost.style.gridArea = `${drag.to.y + 1} / ${drag.to.x + 1} / span ${drag.to.r} / span ${drag.to.c}`; ghost.classList.toggle('no', !drop(boards[n].items, drag.to));
    });
    const end = (ok) => (ev) => {
      if (!drag || ev.pointerId !== drag.id) return; const d = drag; drag = null; ghost.remove(); d.it.classList.remove('drag'); d.it.style.transform = '';
      if (!ok || ['x', 'y', 'c', 'r'].every((k) => d.to[k] === d.i[k])) return;
      const next = drop(boards[n].items, d.to); if (next) change(next); else say('No room there: make something smaller first.');
    };
    grid.addEventListener('pointerup', end(true)); grid.addEventListener('pointercancel', end(false));
    addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && el.isConnected) { if (editing) edit(false); else bars(true); } });

    return {
      set(list) { if (drag) return; boards = clean(list); if (n >= boards.length) go(0); tools(); },
      names: () => boards.map((b) => b.name), editing: () => editing, edit: () => edit(!editing), bars,
      draw(into, k, ctx) { c = ctx; if (k !== n) { go(k); if (editing) tools(); } if (into.firstChild !== el) { into.replaceChildren(el); for (const e of els.values()) e.sig = ''; } if (!drag) paint(); },
      buttons() { if (editing) tools(); },
    };
  }
  root.MfdLayout = { ...pure, create };
})(typeof window === 'object' ? window : globalThis);
