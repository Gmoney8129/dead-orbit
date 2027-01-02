// Dead Orbit second screen: the game's telemetry as cockpit pages, live from the desktop app.
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const key = new URLSearchParams(location.search).get('k') || '';
  const NG = window.NavGuide, NT = window.NavTime;
  const PAGES = [['deck', 'Deck'], ['screens', 'Screens'], ['map', 'Map'], ['crew', 'Crew'], ['party', 'Party'], ['flight', 'Flight'], ['power', 'Power'], ['ship', 'Ship'], ['combat', 'Combat'], ['vitals', 'On foot'], ['route', 'GPS'], ['pins', 'Mining'], ['contract', 'Contract']];
  // a window opened for one page (right-click a tab, or Dead Orbit's cockpit window) starts on it
  const askedPage = new URLSearchParams(location.search).get('page');
  const isMy = (p) => /^my[1-4]$/.test(p); // the pages you put together (layout.js)
  const isPage = (p) => PAGES.some((x) => x[0] === p) || isMy(p);
  let page = (askedPage && isPage(askedPage) && askedPage) || localStorage.getItem('mfd.page') || 'deck';
  if (!isPage(page)) page = 'deck'; // 'controls', before the Deck took its place
  let frame = null, status = {}, target = null, conn = false;
  let buttons = null; // the buttons, when they're on in Dead Orbit
  let favorites = null; // the Deck's own group, the same on every screen (null: never picked)
  let gear = null; // what you wear and carry, and your injuries (Game.log)
  let keyNote = ['', false], keyNoteT = null; // why a press did nothing, on the pages with buttons
  let pins = []; // minerals pinned in Dead Orbit (Mining › Cheat sheet), the same as over the game
  const track = NG.tracker();

  const n0 = (v) => (v == null || !isFinite(v) ? '—' : Math.round(v).toLocaleString());
  const pct = (v) => (v == null || !isFinite(v) ? '—' : Math.round(v * 100) + '%');
  const gauge = (g) => (g && g.max ? (g.current || 0) / g.max : null);
  const km = (k) => (k == null ? '—' : k < 1 ? Math.round(k * 1000) + ' m' : k < 100 ? k.toFixed(1) + ' km' : Math.round(k).toLocaleString() + ' km');
  const time = (s) => { if (s == null || !isFinite(s)) return '—'; s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}:${String(x).padStart(2, '0')}`; };
  const words = (s) => String(s || '').replace(/_/g, ' ').toLowerCase();
  // small line icons for the tiles' titles (drawn here, 24 x 24, in the theme's colour)
  const ICONS = {
    speed: '<path d="M4 16a8 8 0 1 1 16 0"/><path d="M12 16l4.5-5"/>', compass: '<circle cx="12" cy="12" r="9"/><path d="M12 6.5l2.2 5.5-2.2 5.5-2.2-5.5z"/>',
    alt: '<path d="M2.5 20l6.5-11 4 6.5 3-4 5.5 8.5z"/>', vs: '<path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4"/>', g: '<circle cx="12" cy="12" r="8.5"/><path d="M15.5 9.5A4 4 0 1 0 16 13h-3.5"/>',
    bolt: '<path d="M13 2L4.5 13.5H11L10 22l8.5-11.5H12z"/>', drop: '<path d="M12 3s6 7 6 11.5a6 6 0 0 1-12 0C6 10 12 3 12 3z"/>', star: '<path d="M12 2.5l2.6 6.9 6.9 2.6-6.9 2.6L12 21.5l-2.6-6.9L2.5 12l6.9-2.6z"/>',
    shield: '<path d="M12 3l8 3.5V12c0 4.8-3.4 8-8 9-4.6-1-8-4.2-8-9V6.5z"/>', shields: '<path d="M12 3l8 3.5V12c0 4.8-3.4 8-8 9-4.6-1-8-4.2-8-9V6.5z"/><path d="M8.5 12.5a5 5 0 0 0 7 0"/>',
    power: '<path d="M12 3v8"/><path d="M7 6.5a7.5 7.5 0 1 0 10 0"/>', aim: '<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
    heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.5 2.4C19.5 15.4 12 20 12 20z"/>', air: '<circle cx="9" cy="14" r="5"/><circle cx="17" cy="7" r="3"/><circle cx="18" cy="16" r="1.6"/>',
    temp: '<path d="M10 4.5a2 2 0 1 1 4 0v9.8a4 4 0 1 1-4 0z"/><path d="M12 10v6"/>', warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.4"/>',
    money: '<path d="M12 3v18"/><path d="M16.5 7H10a3 3 0 0 0 0 6h4a3 3 0 0 1 0 6H7.5"/>', pin: '<path d="M12 21.5s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9.5" r="2.5"/>',
    route: '<path d="M4.5 19.5L19.5 12 4.5 4.5 7.5 12z"/>', doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h7M14.5 3v4.5H19"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    crew: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.8 3.2-6 6.5-6s5.9 2.2 6.5 6"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14c3 .2 5 2.2 5.5 5.5"/>',
    log: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
    ship: '<path d="M12 2.5l4 10.5 5.5 3.5-9.5-1.5-9.5 1.5L8 13z"/><path d="M10 18.5h4"/>', modes: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    food: '<path d="M7 3v8a2.5 2.5 0 0 0 5 0V3M9.5 11v10M17 21V3c-2.5 1.5-3.5 4.5-3.5 8h3.5"/>', status: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 13h4M7 16h7"/>',
  };
  const ICON_OF = [[/speed/i, 'speed'], [/heading|head$|compass|turn/i, 'compass'], [/ground|altitude/i, 'alt'], [/vertical/i, 'vs'], [/^g$/i, 'g'], [/boost/i, 'bolt'], [/hydrogen/i, 'drop'],
    [/quantum/i, 'star'], [/^shields?$/i, 'shields'], [/hull/i, 'shield'], [/power|systems/i, 'power'], [/weapon|preset|decoy|noise|countermeasure|master|operator/i, 'aim'], [/health|heart/i, 'heart'],
    [/oxygen/i, 'air'], [/food/i, 'food'], [/water/i, 'drop'], [/temperature|outside/i, 'temp'], [/radiation|warning|crime/i, 'warn'], [/auec/i, 'money'], [/where|spot/i, 'pin'], [/distance|directions|eta/i, 'route'],
    [/contract|objective|progress/i, 'doc'], [/time/i, 'clock'], [/crew|sos/i, 'crew'], [/log/i, 'log'], [/^ship$/i, 'ship'], [/modes/i, 'modes'], [/status/i, 'status'], [/timer/i, 'clock'], [/^vitals$|injur/i, 'heart'], [/around you/i, 'temp'], [/wearing/i, 'shield'], [/emote/i, 'crew']];
  const icon = (title) => { const m = ICON_OF.find(([re]) => re.test(title)); return m ? `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[m[1]]}</svg>` : ''; };
  const tile = (title, body, cls = '') => `<div class="tile ${cls}"><h3>${icon(title)}${esc(title)}</h3>${body}</div>`;
  const bar = (f) => (f == null ? '' : `<div class="bar ${f < 0.15 ? 'bad' : f < 0.35 ? 'warn' : ''}"><b style="width:${Math.max(0, Math.min(1, f)) * 100}%"></b></div>`);
  const val = (v, unit) => `<div class="v">${v}${unit ? `<small>${unit}</small>` : ''}</div>`;
  const flag = (label, on, cls = 'on') => `<span class="flag ${on ? cls : ''}">${esc(label)}</span>`;

  function compass(h, tgt) {
    const span = 120, W = 1000;
    let s = '';
    for (let a = Math.ceil((h - span / 2) / 5) * 5; a <= h + span / 2; a += 5) {
      const x = ((a - h) / span + 0.5) * 100, d = ((a % 360) + 360) % 360;
      s += `<i style="left:${x}%;height:${d % 15 ? 8 : 16}px"></i>`;
      if (d % 15 === 0) s += `<span style="left:${x}%">${d % 90 === 0 ? 'NESW'[d / 90] : d}</span>`;
    }
    if (tgt != null && Math.abs(tgt) <= span / 2) s += `<div class="tgt" style="left:${(tgt / span + 0.5) * 100}%"></div>`;
    return `<div class="compass" data-w="${W}">${s}<div class="mid"></div></div>`;
  }

  function flight(v) {
    if (!v) return '<div class="empty">Not in a ship. Sit in a pilot seat to see flight readings.</div>';
    const i = (v.flight && v.flight.instruments) || {}, st = (v.flight && v.flight.state) || {}, se = (v.flight && v.flight.settings) || {};
    const r = NG.readings(frame);
    const d = NG.directions(track.spot, target, frame);
    const av = (a) => !!(a && a.enabled && a.active);
    return tile('Speed', val(n0(i.speed), 'm/s') + `<div class="sub">${n0((i.speed || 0) * 3.6)} km/h</div>`) +
      tile('Heading', val(r.heading == null ? '—' : Math.round(r.heading) + '°', r.heading == null ? '' : NG.compass(r.heading)) + (r.heading == null ? '<div class="sub">Only near a planet</div>' : '')) +
      tile('Above ground', val(r.ground == null ? '—' : n0(r.ground), r.ground == null ? '' : 'm') + `<div class="sub">Altitude ${r.altitude == null ? '—' : n0(r.altitude) + ' m'}</div>`) +
      tile('Vertical speed', val((i.vertical_speed || 0) > 0 ? '+' + n0(i.vertical_speed) : n0(i.vertical_speed || 0), 'm/s')) +
      tile('G', val(i.g_meter ? (i.g_meter.current || 0).toFixed(1) : '—', 'g') + (i.g_meter && i.g_meter.max ? `<div class="sub">max ${i.g_meter.max.toFixed(1)} g</div>` : '')) +
      (r.heading != null ? tile('Compass', compass(r.heading, d && d.state === 'route' ? d.turn : null), 'wide') : '') +
      tile('Boost', val(pct(i.boost && i.boost.reserves)) + bar(i.boost ? i.boost.reserves || 0 : null) + (i.boost && i.boost.engaged ? '<div class="sub ok">Boosting</div>' : '')) +
      tile('Hydrogen', val(pct(i.hydrogen_fuel || 0)) + bar(i.hydrogen_fuel || 0)) +
      tile('Quantum fuel', val(i.quantum_fuel ? pct(i.quantum_fuel) : '—') + bar(i.quantum_fuel || null)) +
      tile('Modes', `<div class="flags">${flag(st.is_landed ? 'Landed' : 'Flying', true)}${flag('Gear ' + words(st.gear || 'retracted'), st.gear === 'DEPLOYED' || st.gear === 'DEPLOYING', 'minor')}${v.master_mode && v.master_mode.mode ? flag(words(v.master_mode.mode), true) : ''}${flag('Coupled', av(se.coupled))}${flag('Cruise', av(se.cruise_mode))}${flag('G-safe', av(se.g_safe))}${flag('ESP', av(se.esp))}${flag('Speed limiter', av(se.speed_limiter))}${flag('Prox assist', av(se.proximity_assist))}${flag('Lights', v.lights_on)}</div>`, 'half');
  }

  // ---- the ship as a hologram. In 3D (holo3d.js) when Dead Orbit can read its shape from the game files
  // on its PC; else its picture (the Star Citizen Wiki's, as in Ship Shops), turning slowly inside its
  // shield bubble lit face by face (the first face at the front, on the right)
  let model = { id: '', buf: null, faces: 0 }; // the ship you're in: its shape, and how many sides its shield has
  const views = {}; // page / rail -> its 3D view (made once: a browser allows only a few)
  const three = () => !!(model.buf && window.Holo3D && views.off !== true);
  function wantModel(v) {
    const id = v ? (v.class_name || '') + '|' + (v.name || '') : '';
    if (!id || id === '|' || id === model.id || !window.Holo3D) return;
    const m = model = { id, buf: null, faces: 0 };
    fetch(`ship-model?k=${encodeURIComponent(key)}&cls=${encodeURIComponent(v.class_name || '')}&name=${encodeURIComponent(v.name || '')}`)
      .then((r) => { m.faces = +(r.headers && r.headers.get('X-Shield-Faces')) || 0; return r.status === 200 ? r.arrayBuffer() : null; })
      .then((b) => {
        if (!b && model === m) { m.none = true; soon(); }
        if (!b || model !== m) return null;
        Holo3D.unpack(b); m.buf = b; draw();
        return fetch(`ship-places?k=${encodeURIComponent(key)}&cls=${encodeURIComponent(v.class_name || '')}&name=${encodeURIComponent(v.name || '')}`).then((r) => (r.ok ? r.json() : null)).then((p) => { m.places = p; }).catch(() => {});
      })
      .catch(() => { setTimeout(() => { if (model === m && !m.buf) model = { id: '', buf: null, faces: 0 }; }, 30000); }); // asked again later
  }
  // how many power pips each system of this ship takes, asked once for each ship
  let pipsFor = '';
  function wantPips(v) {
    const id = v ? (v.class_name || '') + '|' + (v.name || '') : '';
    if (!id || id === '|' || id === pipsFor) return;
    pipsFor = id;
    fetch(`ship-pips?k=${encodeURIComponent(key)}&cls=${encodeURIComponent(v.class_name || '')}&name=${encodeURIComponent(v.name || '')}`).then((r) => (r.ok ? r.json() : null)).then((p) => { if (pipsFor === id) { powerDeck.layout(v, p); soon(); } }).catch(() => { setTimeout(() => { if (pipsFor === id) pipsFor = ''; }, 30000); });
  }
  // The shield's levels, side by side the way this ship's shield is built: most ships have one bubble, big
  // ones four sides (front, back, left, right). The game files say which; a ship they don't: the readings.
  // the game leaves a zero out: shields without a level are down, not missing
  const shieldLevel = (v) => (!v.shields ? null : v.shields.level != null ? v.shields.level : Math.max(0, ...(v.shields.faces || [])));
  function shieldFaces(v) {
    const f = (v.shields && v.shields.faces) || [], level = shieldLevel(v);
    if (level == null) return [];
    if (model.faces === 1) return [level]; // a hit anywhere takes the whole bubble down
    if (f.length) return f;
    return level || model.faces ? [level] : []; // no shield at all: no bubble
  }
  let lookCol = { of: '', c: null };
  function lookColors() {
    const of = document.documentElement.dataset.theme || '';
    if (lookCol.of !== of || !lookCol.c) {
      const s = document.createElement('i'); document.body.append(s);
      lookCol = { of, c: ['--accent', '--warn', '--bad'].map((n) => { s.style.color = `var(${n})`; const m = (getComputedStyle(s).color.match(/[\d.]+/g) || [94, 217, 245]).map(Number); return m.slice(0, 3).map((x) => x / 255); }) };
      s.remove();
    }
    return lookCol.c;
  }
  // puts the 3D view in the place holo() left for it and gives it the readings
  function show3d(root, where, v) {
    const at = root.querySelector('.gl');
    if (!at || !model.buf) return;
    let w = views[where];
    if (!w) {
      const c = document.createElement('canvas');
      let h = null; try { h = Holo3D.create(c, { controls: where !== 'rail', clear: true, above: where === 'deck' }); } catch (e) { console.warn('3D hologram: ' + e.message); }
      if (!h) { views.off = true; return draw(); } // no WebGL here: the picture
      w = views[where] = { c, h, id: '' };
    }
    if (w.c.parentNode !== at) at.replaceChildren(w.c);
    if (w.id !== model.id) { w.id = model.id; w.ill = ''; w.h.load(model.buf); }
    const l = v.lights || {}, sick = MfdPower.TROUBLE.map(([k]) => [k, MfdPower.trouble(l[k])]).filter(([, t]) => t), ill = sick.join() + (model.places ? 1 : 0);
    if (w.ill !== ill) { w.ill = ill; w.h.ills(sick.flatMap(([k, t]) => ((model.places && model.places[k]) || []).map((p) => ({ p, bad: t === 'bad' })))); }
    w.h.set({ faces: shieldFaces(v), level: shieldLevel(v), hull: v.health, colors: lookColors() });
  }
  // changes only what differs, so the 3D view stays in place (and can be turned by hand) between readings
  const PRESSED = ['busy', 'done', 'fail'];
  function patch(old, now) {
    for (const a of [...old.attributes]) if (!now.hasAttribute(a.name)) old.removeAttribute(a.name);
    for (const c of PRESSED) if (old.classList.contains(c) && (old.dataset.key || old.dataset.pips)) now.classList.add(c); // a press being shown stays shown
    for (const a of now.attributes) if (old.getAttribute(a.name) !== a.value) old.setAttribute(a.name, a.value);
    if (old.classList.contains('gl')) return;
    patchIn(old, now);
  }
  function patchIn(old, now) {
    const a = [...old.childNodes], b = [...now.childNodes];
    b.forEach((n, i) => {
      const o = a[i];
      if (!o) old.append(n);
      else if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName) o.replaceWith(n);
      else if (n.nodeType === 1) patch(o, n);
      else if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue;
    });
    a.slice(b.length).forEach((n) => n.remove());
  }
  const patchHtml = (el, html) => { const t = document.createElement('template'); t.innerHTML = html; patchIn(el, t.content); };
  const PICS = (window.SC_PICS && window.SC_PICS.ships) || {};
  const low = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  const PIC_BY = new Map(Object.keys(PICS).map((n) => [low(n), PICS[n]]));
  function picOf(name) { const w = String(name || '').split(/\s+/); for (let i = 0; i < w.length; i++) { const p = PIC_BY.get(low(w.slice(i).join(' '))); if (p) return p; } return null; }
  document.addEventListener('error', (e) => { if (e.target.matches && e.target.matches('.holo img')) e.target.remove(); }, true); // a picture that isn't there
  const lvlColor = (f) => (f == null ? 'var(--dim)' : f < 0.15 ? 'var(--bad)' : f < 0.35 ? 'var(--warn)' : 'var(--accent)');
  function holo(v, small) {
    const sh = v.shields || {}, all = shieldFaces(v);
    const faces = all.length === 4 ? [all[0], all[3], all[1], all[2]] : all; // clockwise from the front: front, right, back, left
    const W = 400, H = 220, cx = W / 2, cy = H / 2, rx = 186, ry = 98;
    // one arc per face round the ellipse, starting at the front (right), clockwise; a gap between them
    let arcs = '';
    faces.forEach((f, i) => {
      const n = faces.length, gap = n > 1 ? 0.06 : 0, a0 = (i / n) * 2 * Math.PI - Math.PI / n + gap, a1 = ((i + 1) / n) * 2 * Math.PI - Math.PI / n - gap;
      const pt = (a) => `${(cx + rx * Math.cos(a)).toFixed(1)} ${(cy + ry * Math.sin(a)).toFixed(1)}`;
      const big = a1 - a0 > Math.PI ? 1 : 0;
      const d = n === 1 ? `M ${cx - rx} ${cy} a ${rx} ${ry} 0 1 0 ${2 * rx} 0 a ${rx} ${ry} 0 1 0 ${-2 * rx} 0` : `M ${pt(a0)} A ${rx} ${ry} 0 ${big} 1 ${pt(a1)}`;
      arcs += `<path d="${d}" stroke="${lvlColor(f)}" stroke-opacity="${(0.35 + 0.65 * Math.max(0, Math.min(1, f))).toFixed(2)}" stroke-width="${small ? 4 : 5}" fill="none" stroke-linecap="round"/>`;
    });
    const p = picOf(v.name || v.class_name);
    const hull = v.health;
    if (three()) {
      return `<div class="holo three ${small ? 'small' : ''}"><div class="gl"></div>
      <div class="hv"><b>${pct(hull)}</b><small>hull</small></div>
      ${faces.length ? `<div class="hs"><b>${pct(shieldLevel(v))}</b><small>shields</small></div>` : ''}${MfdPower.illHtml(v)}
      ${small ? '' : '<i class="credit">Ship shape from your game files · © Cloud Imperium</i>'}
    </div>`;
    }
    return `<div class="holo ${small ? 'small' : ''} ${hull != null && hull < 0.25 ? 'crit' : hull != null && hull < 0.5 ? 'hurt' : ''}">
      <svg class="bubble" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" class="glass"/>${arcs}</svg>
      <div class="stage">${p ? `<img src="ship-pics/${esc(p[0])}" alt="" draggable="false">` : model.none || !window.Holo3D || views.off ? `<svg class="noship" viewBox="0 0 24 24">${ICONS.ship}</svg>` : '<small class="hload">Reading your ship from the game…</small>'}</div>
      <div class="hv"><b>${pct(hull)}</b><small>hull</small></div>
      ${faces.length ? `<div class="hs"><b>${pct(shieldLevel(v))}</b><small>shields</small></div>` : ''}${MfdPower.illHtml(v)}
      ${p && !small ? '<i class="credit">Picture: Star Citizen Wiki · © Cloud Imperium</i>' : ''}
    </div>`;
  }

  const LIGHTS = [['pwr', 'PWR'], ['wpn', 'WPN'], ['thr', 'THR'], ['shld', 'SHLD'], ['cool', 'COOL'], ['qdrv', 'QDRV'], ['radr', 'RADR'], ['prox', 'PROX'], ['hit', 'HIT'], ['misl', 'MISL']];
  function ship(v) {
    if (!v) return '<div class="empty">Not in a ship.</div>';
    const l = v.lights || {}, p = v.power || {}, sh = v.shields || {}, fc = shieldFaces(v);
    const lamp = (k, label) => { const x = l[k] || ''; const cls = /MAJOR/.test(x) ? 'major' : /MINOR/.test(x) ? 'minor' : x === 'NOMINAL' ? 'on' : ''; return `<span class="flag ${cls} ${/FLASHING/.test(x) ? 'blink' : ''}">${label}</span>`; };
    const pw = [['powerplants', 'Power plants'], ['engines', 'Engines'], ['weapons', 'Weapons'], ['coolers', 'Coolers'], ['shield_generators', 'Shield generators'], ['shield_emitters', 'Shield emitters'], ['sensors', 'Sensors'], ['life_support', 'Life support'], ['gravity_generators', 'Gravity']];
    return tile(v.name || v.class_name || 'Ship', holo(v) + `<div class="sub">${esc(v.manufacturer || '')} ${esc(words(v.type || ''))}${esc({ 1: ' · Bubble shield (one round the whole ship)', 2: ' · Front and back shields', 4: ' · Quadrant shields (one for each side)' }[fc.length] || '')}</div>`, 'wide ship-holo') +
      tile('Hull', val(pct(v.health)) + bar(v.health)) +
      tile('Shields', val(pct(shieldLevel(v))) + bar(shieldLevel(v)) + (fc.length > 1 ? `<div class="sub">${fc.map((f) => Math.round(f * 100) + '%').join(' · ')}</div>` : '')) +
      tile('Warning lights', `<div class="flags">${LIGHTS.map(([k, n]) => lamp(k, n)).join('')}</div>`, 'wide') +
      tile('Power', `<div class="list">${pw.map(([k, n]) => `<div><span>${n}</span>${v.power ? `<b class="${p[k] ? 'ok' : 'off'}">${p[k] ? 'On' : 'Off'}</b>` : '<b class="dim">—</b>'}</div>`).join('')}</div>`, 'wide');
  }

  function combat(v) {
    const w = frame && frame.weapons;
    if (!w && !v) return '<div class="empty">No weapons readings yet.</div>';
    const list = (w && w.list) || [];
    return tile('Weapons preset', val(esc(w && w.preset_name || (w && w.preset_index != null ? '#' + (w.preset_index + 1) : '—'))), 'half') +
      tile('Master mode', val(esc(words(v && v.master_mode && v.master_mode.mode || '—'))) + `<div class="sub">${v && v.master_mode && v.master_mode.spooled ? 'Spooled' : ''}</div>`) +
      tile('Operator mode', val(esc(words(frame && frame.actor && frame.actor.state && frame.actor.state.operator_mode || '—')))) +
      ((w && w.countermeasures) || []).map((c) => tile(words(c.type) || 'Countermeasure', val(n0(c.amount || 0)))).join('') +
      tile('Weapons', list.length ? `<div class="list">${list.map((x) => `<div><span>${esc(x.name || 'Weapon')}${x.in_preset ? '' : ' <span class="dim">(not in preset)</span>'}</span><b class="${x.ready ? 'ok' : x.powered ? '' : 'off'}">${x.ready ? 'Ready' : x.powered ? 'Powered' : 'Off'}</b></div>`).join('')}</div>` : '<div class="sub">None reported</div>', 'wide');
  }

  function vitals() {
    const a = frame && frame.actor;
    if (!a) return '<div class="empty">No readings yet.</div>';
    const vi = a.vitals || {}, en = a.environment || {}, st = a.state || {};
    const g = (k, label) => { const f = gauge(vi[k]); return tile(label, val(pct(f)) + bar(f)); };
    const where = st.location && st.location.hierarchy ? st.location.hierarchy.map((x) => x.name || x.id).join(' › ') : '';
    return g('health', 'Health') + g('oxygen', 'Oxygen') + g('hunger', 'Food') + g('thirst', 'Water') +
      tile('Body temperature', val(vi.body_temperature ? (vi.body_temperature.current || 0).toFixed(1) : '—', '°C')) +
      tile('Heart rate', val(n0(vi.heart_rate), 'bpm')) +
      tile('Outside', val(en.temperature == null ? '—' : en.temperature < -273 ? 'Vacuum' : Math.round(en.temperature), en.temperature == null || en.temperature < -273 ? '' : '°C') + `<div class="sub">${en.breathable ? 'Breathable air' : 'Not breathable'}</div>`) +
      tile('Radiation', val(en.radiation == null ? '0' : en.radiation.toFixed(2))) +
      tile('aUEC', val(n0(st.uec || 0))) +
      tile('Crime stat', val(n0(st.crime_stat || 0))) +
      tile('Where', `<div class="v" style="font-size:20px">${esc(where || '—')}</div><div class="sub">${st.location && st.location.armistice ? 'Armistice zone' : ''}${st.location && st.location.jurisdiction ? ' · ' + esc(st.location.jurisdiction.name || '') : ''}</div>`, 'wide');
  }

  function route(v) {
    let h = '';
    const q = v && v.quantum;
    if (q && q.state && q.state !== 'OFF' && q.state !== 'IDLE') {
      h += tile('Quantum', `<div class="v">${esc(q.destination ? q.destination.name || q.destination.id : words(q.state))}</div><div class="sub">${words(q.state)}</div>` + (q.state === 'TRAVELING' ? `<div class="sub">${time(q.eta_seconds)} · ${km((q.distance_m || 0) / 1000)}</div>` : bar(q.spool || 0)), 'wide');
    }
    const d = NG.directions(track.spot, target, frame);
    if (!target) h += '<div class="empty">No directions set. In Dead Orbit, pick a place in Locations and press "Directions over the game" (or ➤ on a saved spot).</div>';
    else if (!d) h += tile('Directions to ' + target.name, '<div class="sub">Type /showlocation in the game\'s chat to start.</div>', 'wide');
    else if (d.state !== 'route') h += tile('Directions to ' + target.name, NG.steps(d).map(([a, b, z, q], i) => `<div class="sub step ${q ? 'qtm' : ''}">${i + 1}. ${esc(a)} <b>${q ? '⌖ ' : ''}${esc(b)}</b> ${esc(z)}</div>`).join('') + `<div class="sub">${NG.hint(d)}</div>`, 'wide');
    else {
      h += tile('Distance', val(km(d.km)) + `<div class="sub">${esc(target.name)}</div>`, 'half') +
        tile('Head', val(Math.round(d.bearing) + '°', d.compass)) +
        tile('Turn', `<span class="big-arrow" style="transform:rotate(${d.turn || 0}deg)">▲</span><div class="sub">${d.turn == null ? '' : Math.abs(d.turn) < 3 ? 'Straight on' : (d.turn > 0 ? 'Right ' : 'Left ') + Math.round(Math.abs(d.turn)) + '°'}</div>`) +
        tile('ETA', val(time(d.eta))) +
        (d.refix ? tile('Estimate', '<div class="sub step">You\'re close, but this is an estimate since your last fix. Type <b>/showlocation</b> again for the exact way.</div>', 'wide') : '') +
        (d.faster ? tile('Faster', `<div class="sub step qtm">Quantum to <b>⌖ ${esc(d.faster.name)}</b>${d.faster.self ? '' : `, ${km(d.faster.km)} from it`}</div>`, 'wide') : '');
    }
    const sp = track.spot;
    if (sp && !sp.inSpace) h += tile('Your spot', `<div class="v" style="font-size:22px">${esc(sp.body)}</div><div class="sub">${sp.lat.toFixed(3)}°, ${sp.lon.toFixed(3)}°${sp.stale ? ' · before your quantum travel' : track.moved > 0.05 ? ' · estimated, ' + km(track.moved) + ' flown since /showlocation' : ''}</div>`, 'wide');
    return h;
  }

  function contract() {
    const c = frame && frame.actor && frame.actor.state && frame.actor.state.contract && frame.actor.state.contract.details;
    if (!c) return '<div class="empty">No tracked contract. Track one in the game\'s mobiGlas to see it here.</div>';
    const left = c.ends_at ? (c.ends_at - Date.now()) / 1000 : null;
    return tile('Contract', `<div class="v" style="font-size:22px">${esc(c.title || 'Contract')}</div><div class="sub">${esc(c.giver || '')}</div>`, 'wide') +
      tile('Objective', `<div style="font-size:18px">${esc(c.objective && c.objective.text || '—')}</div>`, 'wide') +
      tile('Progress', val(`${c.done || 0} / ${c.total || 0}`) + bar(c.total ? (c.done || 0) / c.total : null)) +
      tile('Time left', val(left != null && left > 0 ? time(left) : '—'));
  }

  // ---- buttons that press a key in the game (through Dead Orbit, only while the game is the window
  // in front): on the Deck (deck.js) and the Power page. Drawn once; only their state changes.
  const WHY = { notfront: 'Star Citizen isn\'t the window in front.', kdotool: 'Dead Orbit can\'t see Star Citizen\'s window. On KDE with Wayland it needs kdotool: install it, then press again.', unseen: 'Dead Orbit can\'t see Star Citizen\'s window on this desktop, so it presses nothing.', nokey: 'This button has no keyboard key. Set one in Dead Orbit.', off: 'Buttons are off in Dead Orbit (Settings › Game link).', busy: 'One at a time.', watcher: 'Dead Orbit\'s key helper isn\'t running.', timeout: 'No answer from Dead Orbit.', windows: 'Buttons need Dead Orbit on Windows or Linux.', xdotool: 'On Linux the buttons need xdotool (sudo apt install xdotool, or your distro\'s package).', linux: 'Dead Orbit couldn\'t start its Linux key helper.', key: 'This link is old. Open the new one from Dead Orbit.', id: 'Unknown button.' };
  const btn = (id) => (buttons || []).find((b) => b.id === id);
  // one key button; greyed out when buttons are off in Dead Orbit or the button has no key
  const kb = (id, text, cls = '') => {
    const b = btn(id);
    return `<button class="key ${cls}" data-key="${esc(id)}" ${!b || b.problem ? 'disabled' : ''}><b>${esc(text || (b ? b.label : id))}</b><small>${esc(!b ? '' : b.problem ? 'no key' : b.keyLabel)}</small></button>`;
  };
  function controlsState(v) {
    const on = MfdDeck.lit(v, frame);
    for (const el of document.querySelectorAll('[data-key]')) el.classList.toggle('lit', !!on[el.dataset.key]);
  }
  async function pressButton(el) {
    if (el.classList.contains('busy')) return;
    el.classList.add('busy');
    const set = el.dataset.pips ? el.dataset.pips.split(':') : null; // a height on a pip bar
    let r = { ok: false, why: 'timeout' };
    try { r = await (await fetch('/press?k=' + encodeURIComponent(key), { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Dead-Orbit': '1' }, body: JSON.stringify(set ? { id: set[0], pips: +set[1] } : { id: el.dataset.key }) })).json(); } catch {}
    if (set) powerDeck.pressed(set[0], r, +set[1]); else powerDeck.pressed(el.dataset.key, r);
    el.classList.remove('busy');
    el.classList.add(r.ok ? 'done' : 'fail');
    setTimeout(() => el.classList.remove('done', 'fail'), 700);
    if (page === 'deck') deck.say(r.ok ? '' : WHY[r.why] || 'That didn\'t work.', !r.ok);
    clearTimeout(keyNoteT); keyNote = r.ok ? ['', false] : [WHY[r.why] || 'That didn\'t work.', true]; if (!r.ok) keyNoteT = setTimeout(() => { keyNote = ['', false]; soon(); }, 6000);
    if (page === 'screens' || page === 'vitals' || page === 'power') soon();
    const note = $('keynote');
    if (note) { note.textContent = r.ok ? '' : WHY[r.why] || 'That didn\'t work.'; note.classList.toggle('bad', !r.ok); }
    if (navigator.vibrate) navigator.vibrate(r.ok ? 15 : [30, 40, 30]);
  }

  // ---- event log: what changed, worked out from the readings (kept for this browser tab) ----
  let events = []; try { events = JSON.parse(sessionStorage.getItem('mfd.events') || '[]'); } catch {}
  function logEvent(text, lvl, speak) {
    if (text === 'You died') { const m = myself(); if (m) mapPage.death({ text: m.text || '', spot: m.spot || null, system: m.system, place: m.place, at: Date.now(), spotAt: m.at || 0 }); } // the Map page marks it
    const now = Date.now();
    if (events[0] && events[0].text === text && now - events[0].t < 15000) return;
    events.unshift({ t: now, text, lvl: lvl || '' });
    events = events.slice(0, 40);
    try { sessionStorage.setItem('mfd.events', JSON.stringify(events)); } catch {}
    if (speak) say(speak);
  }
  // spoken alerts (../shared/alert-voice.js; off until switched on in the header). On the PC that runs
  // Dead Orbit the app says an alert itself when its own voice alerts are on, so this page keeps quiet.
  let appVoice = null; // { on, who, vol, off }: Settings > Voice Alerts in Dead Orbit
  const HERE = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  const appSays = (id) => HERE && appVoice && appVoice.on && !appVoice.off.some((k) => AlertVoice.KINDS[k].includes(id));
  function say(id) { if (voiceOn && !appSays(id)) AlertVoice.say(id); }
  function useVoice() { AlertVoice.set({ on: voiceOn, muted: !!(appVoice && appVoice.muted), who: (appVoice && appVoice.who) || 'emma', vol: appVoice ? appVoice.vol : 0.9, rude: !!(appVoice && appVoice.rude) }); }
  const watch = FlightWatch.create(logEvent);

  // ---- crew: who is sharing where they are (Locations › Crew in Dead Orbit), SOS calls, timers ----
  let crew = [], timers = [], crewKnown = null;
  function crewSeen(list) {
    const ids = new Set(list.map((x) => x.kind + x.name + x.updated));
    if (crewKnown) for (const x of list) if (x.kind === 'sos' && !crewKnown.has(x.kind + x.name + x.updated)) logEvent('SOS from ' + x.name + (x.note ? ': ' + x.note : ''), 'bad', 'sos');
    crewKnown = ids;
  }
  const ago = (t) => { const m = Math.round((Date.now() - t) / 60e3); return !t ? '' : m < 1 ? 'now' : m < 60 ? m + ' min ago' : Math.round(m / 60) + ' h ago'; };
  const crewWhereCache = new Map();
  function crewWay(x) {
    if (!x.text) return { where: 'no /showlocation yet', way: '' };
    const k = x.text + x.at;
    if (!crewWhereCache.has(k)) { let w = null; try { w = NT.fromGame(x.text, x.at, x.system || undefined); } catch {} crewWhereCache.set(k, w); }
    const w = crewWhereCache.get(k), spot = track.spot && !track.spot.stale ? track.spot : null, r = NG.readings(frame);
    if (!w) return { where: 'not on the maps', way: '' };
    if (w.inSpace) return { where: w.near ? `in space · ${km(w.near.km)} from ${esc(w.near.name)}` : 'in space', way: '' };
    const same = spot && !spot.inSpace && String(spot.body).toLowerCase() === String(w.body).toLowerCase();
    if (same) {
      const b = NT.body(w.body), rt = NG.route((b && b.r) || 1, spot.lat, spot.lon, w.lat, w.lon);
      if (rt.km < 0.05) return { where: 'right here', way: '' };
      const turn = r.heading == null || !r.inVehicle ? null : ((rt.bearing - r.heading + 540) % 360) - 180;
      return { where: `${km(rt.km)} · ${Math.round(rt.bearing)}° ${NG.compass(rt.bearing)}`, way: turn == null ? '' : Math.abs(turn) < 3 ? 'ahead' : `${turn > 0 ? 'right' : 'left'} ${Math.round(Math.abs(turn))}°` };
    }
    return { where: 'on ' + esc(w.body), way: '' };
  }
  function crewRows(max, list = crew) {
    if (!list.length) return '<div class="none">Nobody in the crew is sharing where they are. They share with /showlocation in Dead Orbit › Locations › Crew.</div>';
    return list.slice(0, max).map((x) => { const w = crewWay(x); return `<div class="person ${x.kind === 'sos' ? 'sos' : ''}"><i style="${x.color ? 'background:' + x.color : ''}"></i><div><b>${x.kind === 'sos' ? 'SOS · ' : ''}${esc(x.name)}</b><span>${w.where}${w.way ? ' · ' + esc(w.way) : ''}</span></div><small>${ago(x.updated)}</small></div>`; }).join('');
  }
  function timerRows() {
    const now = Date.now(), list = timers.filter((t) => t.ends > now - 10 * 60e3).slice(0, 6);
    if (!list.length) return '';
    return list.map((t) => `<div class="person"><i class="tm"></i><div><b>${esc(t.name)}</b><span>${esc(t.where || 'Refinery')}</span></div><small class="${t.ends <= now ? 'ok' : ''}">${t.ends <= now ? 'Ready' : time((t.ends - now) / 1000)}</small></div>`).join('');
  }
  function logRows(max) {
    if (!events.length) return '<div class="none">Things that happen show up here: quantum jumps, landing, damage, zones, contract steps, aUEC.</div>';
    return events.slice(0, max).map((e) => `<div class="ev ${e.lvl}"><time>${new Date(e.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time><span>${esc(e.text)}</span></div>`).join('');
  }
  function statusRows(v) {
    const a = frame && frame.actor, st = (a && a.state) || {}, en = (a && a.environment) || {};
    const loc = st.location || {}, h = loc.hierarchy || [];
    const row = (k, val, cls = '') => `<div class="kv"><span>${k}</span><b class="${cls}">${val}</b></div>`;
    return row('Where', esc(h.length ? h.slice(-2).map((x) => x.name || x.id).join(' › ') : '—')) +
      row('Zone', loc.armistice ? 'Armistice' : loc.jurisdiction ? esc(loc.jurisdiction.name || '') || 'Open' : '—', loc.armistice ? 'ok' : '') +
      row('Air', a && a.environment ? (en.breathable ? 'Breathable' : 'Not breathable') : '—', a && a.environment && !en.breathable ? 'warn' : '') +
      row('Ship', esc(v ? v.name || v.class_name || 'Ship' : 'On foot')) +
      row('aUEC', st.uec != null ? n0(st.uec) : '—') + (st.crime_stat ? row('Crime stat', st.crime_stat, 'bad') : '');
  }
  // the panel down the right on wide screens (the Crew page shows the same on phones)
  const pinCols = (p) => (p.cols && p.cols.length ? `<div class="pin-cols">${p.cols.map(([k, x]) => `<span><small>${esc(k)}</small>${esc(x)}</span>`).join('')}</div>` : '');
  function pinsPage() {
    if (!pins.length) return '<div class="empty">Nothing pinned yet. In Dead Orbit, open Mining › Cheat sheet and Shift+click a mineral: it shows here and over the game.</div>';
    return pins.map((p) => tile(p.title, (p.note ? `<div class="pin-note">${esc(p.note)}</div>` : '') + pinCols(p) + (p.text ? `<div class="sub">${esc(p.text)}</div>` : ''), 'half pin')).join('');
  }
  // the first scan numbers beside every page
  const pinRows = () => pins.slice(0, 6).map((p) => `<div class="pin-row"><b>${esc(p.title)}</b><span>${esc((p.cols || []).slice(0, 3).map((c) => c[1]).join(' · ') || p.note || '')}</span></div>`).join('');
  function rail(v) {
    const h = !conn ? '' : (v ? `<section class="panel holo-panel">${holo(v, true)}</section>` : '') + `<section class="panel"><h3>${icon('status')}Status</h3>${statusRows(v)}</section>` +
      (pins.length && page !== 'pins' ? `<section class="panel"><h3>${icon('pin')}Pinned</h3>${pinRows()}</section>` : '') +
      `<section class="panel"><h3>${icon('crew')}Crew <em>${crew.filter((x) => x.kind === 'live').length} sharing</em></h3>${crewRows(5)}${timerRows()}</section>` +
      `<section class="panel grow"><h3>${icon('log')}Event log</h3><div class="log">${logRows(14)}</div></section>`;
    if ($('rail').dataset.h !== h) { $('rail').dataset.h = h; patchHtml($('rail'), h); }
    if (v) show3d($('rail'), 'rail', v);
  }
  // ---- the Map and Crew pages (crewmap.js, crewpage.js)
  let party = { people: [], beacons: [], squads: [], dangers: [], names: {}, dangerNames: {} };
  async function crewAct(j) {
    try { const r = await (await fetch('/crew?k=' + encodeURIComponent(key), { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Dead-Orbit': '1' }, body: JSON.stringify(j) })).json(); if (r.state) { party = r.state; soon(); } return r; } catch { return { ok: false, why: 'Dead Orbit did not answer.' }; }
  }
  const shapeAsked = new Map(); // other ships' shapes, each read once
  const shape = (cls, name) => { const k = cls + '|' + name; if (!shapeAsked.has(k)) shapeAsked.set(k, fetch(`ship-model?k=${encodeURIComponent(key)}&cls=${encodeURIComponent(cls)}&name=${encodeURIComponent(name)}`).then((r) => (r.status === 200 ? r.arrayBuffer() : null)).then((b) => (b ? Holo3D.unpack(b) : null)).catch(() => { shapeAsked.delete(k); return null; })); return shapeAsked.get(k); };
  // where someone's ship glows: the places of every system of theirs in trouble, read once for each ship
  const placesAsked = new Map();
  function illsOf(p) {
    const sick = [...(p.bad || []).map((s) => [s, true]), ...(p.warn || []).map((s) => [s, false])]; if (!sick.length || !p.cls) return [];
    if (!placesAsked.has(p.cls)) { placesAsked.set(p.cls, null); fetch(`ship-places?k=${encodeURIComponent(key)}&cls=${encodeURIComponent(p.cls)}&name=${encodeURIComponent(p.ship || '')}`).then((r) => (r.ok ? r.json() : null)).then((x) => { placesAsked.set(p.cls, x); soon(); }).catch(() => { setTimeout(() => placesAsked.delete(p.cls), 30000); }); }
    const at = placesAsked.get(p.cls) || {}; return sick.flatMap(([s, bad]) => (at[s] || []).map((q) => ({ p: q, bad })));
  }
  // someone else's ship in 3D on the Party page: one view, given the ship of whoever is picked
  const hulls = new Map(); let oneShip = null;
  function shipOf(at, p) {
    if (views.off === true || !window.Holo3D) return;
    const cls = p.foot ? p.had.cls : p.cls, name = (p.foot ? p.had.name : p.ship) || '', id = cls + '|' + name;
    if (!hulls.has(id)) {
      if (hulls.size > 12) hulls.delete(hulls.keys().next().value);
      hulls.set(id, null); fetch(`ship-model?k=${encodeURIComponent(key)}&cls=${encodeURIComponent(cls)}&name=${encodeURIComponent(name)}`).then((r) => (r.status === 200 ? r.arrayBuffer() : null)).then((b) => { if (b) Holo3D.unpack(b); hulls.set(id, b); soon(); }).catch(() => { setTimeout(() => hulls.delete(id), 30000); });
    }
    if (!oneShip) {
      const c = document.createElement('canvas'); let h = null; try { h = Holo3D.create(c, { controls: true, clear: true }); } catch (e) { console.warn('3D hologram: ' + e.message); }
      if (!h) { views.off = true; return; }
      oneShip = { c, h, id: '' };
    }
    const w = oneShip, buf = hulls.get(id); if (w.c.parentNode !== at) at.replaceChildren(w.c);
    if (w.id !== (buf ? id : '')) { w.id = buf ? id : ''; w.ill = ''; w.h.load(buf || null); }
    if (!buf) return;
    const ills = p.foot ? [] : illsOf(p), ill = JSON.stringify(ills); if (w.ill !== ill) { w.ill = ill; w.h.ills(ills); }
    w.h.set({ faces: p.foot ? [] : p.faces && p.faces.length ? p.faces : p.shields != null ? [p.shields] : [], level: p.foot ? null : p.shields, hull: p.foot ? null : p.hull, colors: lookColors() });
  }
  // you, the way the crew gets the others (crew-live.js), but from this second's reading
  function myself() {
    const v = frame && frame.vehicle && frame.vehicle.state, a = frame && frame.actor; if (!frame || (!v && !a) || status.state !== 'connected') return null;
    const st = (a && a.state) || {}, vi = (a && a.vitals) || {}, loc = (st.location && st.location.hierarchy) || [], f = (v && v.flight && v.flight.instruments) || {}, q = (v && v.quantum) || {}, l = (v && v.lights) || {}, by = (t) => MfdPower.TROUBLE.map((x) => x[0]).filter((k) => MfdPower.trouble(l[k]) === t), s = track.spot, jump = q.state === 'TRAVELING';
    return { name: 'You', ship: v ? v.name || '' : '', cls: v ? v.class_name || '' : '', foot: !v, hp: gauge(vi.health), hull: v ? v.health || 0 : null, shields: v ? shieldLevel(v) : null, faces: v ? shieldFaces(v) : [], warn: by('warn'), bad: by('bad'),
      ...(s && s.inSpace && s.global && !s.stale ? { text: `Coordinates: x:${s.global[0] * 1000} y:${s.global[1] * 1000} z:${s.global[2] * 1000}`, at: 1 } : { spot: s }), system: (loc[0] && loc[0].name) || (s && s.sys) || '', place: loc.map((x) => x && x.name).filter(Boolean).join(' / '),
      hdg: f.heading, spd: null, mode: (v && v.master_mode && v.master_mode.mode) || '', dest: (q.destination && q.destination.name) || '', left: jump ? q.distance_m || 0 : null, eta: jump ? q.eta_seconds || 0 : null, updated: Date.now(), you: frame.you || null };
  }
  const contractText = () => { const c = frame && frame.actor && frame.actor.state && frame.actor.state.contract, d = c && c.details; return d ? [d.title, d.objective && d.objective.text].filter(Boolean).join('. ') : ''; };
  const crewApi = { esc, km, pct, ago: (t) => ago(t), patchHtml: (el, h) => patchHtml(el, h), shape, ills: illsOf, act: crewAct, colors: () => { const c = lookColors(); return { good: c[0], warn: c[1], bad: c[2] }; } };
  const mapPage = MfdMap.create(crewApi), toMap = (id) => { page = 'map'; draw(); mapPage.pick(id); }, partyPage = MfdParty.create({ ...crewApi, foot: () => foot2, ship3d: shipOf, map: toMap }), fleetPage = MfdCrew.create({ ...crewApi, map: toMap, party: (id) => { partyPage.pick(id); page = 'party'; draw(); } });
  setInterval(() => { if ((page === 'map' || page === 'crew') && !document.hidden) soon(); }, 1000); // ships between two readings
  // the line along the bottom: the worst thing going on, or all clear
  function alerts(v) {
    const out = [];
    if (!frame) return out;
    const w = NG.warning(frame); if (w) out.push(w);
    const vi = (frame.actor && frame.actor.vitals) || {};
    if (v && v.health != null && v.health < 0.25) out.push('HULL CRITICAL');
    if (v && v.shields && shieldLevel(v) < 0.1 && v.power && v.power.shield_generators) out.push('SHIELDS DOWN');
    for (const [k, n] of v ? MfdPower.TROUBLE : []) if (MfdPower.trouble((v.lights || {})[k]) === 'bad') out.push(n.toUpperCase() + ' FAILING');
    const o2 = gauge(vi.oxygen); if (o2 != null && o2 < 0.25) out.push('LOW OXYGEN');
    const hp = gauge(vi.health); if (hp != null && hp < 0.3) out.push('LOW HEALTH');
    if (crew.some((x) => x.kind === 'sos')) out.push('CREW SOS');
    return out;
  }
  function foot(v) {
    const a = alerts(v), sick = v ? MfdPower.TROUBLE.filter(([k]) => MfdPower.trouble((v.lights || {})[k])) : [];
    const msg = !conn ? ['', 'NO LINK TO DEAD ORBIT'] : status.state !== 'connected' ? ['wait', String(status.text || 'WAITING FOR THE GAME').toUpperCase()] : a.length ? ['bad', a.join(' · ')] : sick.length ? ['wait', sick.map(([, n]) => n.toUpperCase()).join(', ') + ': WARNING'] : ['ok', 'ALL SYSTEMS NOMINAL'];
    const q = v && v.quantum && v.quantum.state === 'TRAVELING' ? `Quantum · ${time(v.quantum.eta_seconds)} · ${km((v.quantum.distance_m || 0) / 1000)}` : '';
    const h = `<span class="sys ${msg[0]}"><i class="lamp"></i>${esc(msg[1])}</span><span class="mid">${esc(q)}</span><span class="by">DEAD ORBIT // COCKPIT</span>`;
    if ($('foot').dataset.h !== h) { $('foot').dataset.h = h; $('foot').innerHTML = h; }
  }

  // ---- the header strip and the theme
  const THEMES = [['deck', 'Deck'], ['cockpit', 'Cockpit'], ['amber', 'Amber'], ['bridge', 'Bridge'], ['night', 'Night']];
  // the Deck look is the default (1.53); an earlier pick of another look is kept from then on
  let theme = localStorage.getItem('mfd.look') || 'deck';
  const setTheme = (t) => { theme = THEMES.some((x) => x[0] === t) ? t : 'deck'; document.documentElement.dataset.theme = theme; localStorage.setItem('mfd.look', theme); };
  setTheme(theme);
  let voiceOn = localStorage.getItem('mfd.voice') === '1';
  AlertVoice.base('/alert-voices/'); useVoice();
  function head() {
    const st = !conn ? ['', 'Offline'] : status.state === 'connected' ? ['live', 'Live'] : ['wait', status.state === 'no-game' ? 'No game' : 'Waiting'];
    const clock = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const h = `<span class="chip ${st[0]}"><i class="lamp"></i>${st[1]}</span><span class="clock">${clock}</span>` +
      `<button data-voice class="${voiceOn ? 'on' : ''}" title="Spoken alerts: pull up, hull critical, shields down, low oxygen, SOS${appVoice && appVoice.muted ? '. Muted in Dead Orbit: its speaker button or mute key brings them back' : ''}">${!voiceOn ? 'Voice off' : appVoice && appVoice.muted ? 'Voice muted' : 'Voice on'}</button>` +
      (isMy(page) ? `<button data-my-edit class="${my.editing() ? 'on' : ''}" title="Add, move and resize what's on this page">${my.editing() ? 'Done' : 'Edit layout'}</button><button data-my-bare title="Hide the bars: only your layout stays (Esc brings them back)">⛶</button>` : '') +
      `<button data-pop title="Open this page in a window of its own">⧉</button>` +
      `<button data-theme-next title="Change the look">${esc((THEMES.find((x) => x[0] === theme) || THEMES[0])[1])}</button>`;
    if ($('head').dataset.h !== h) { $('head').dataset.h = h; $('head').innerHTML = h; }
  }
  setInterval(() => soon(), 15000); // the clock

  const saveFavorites = (list) => {
    favorites = list;
    fetch('/favorites?k=' + encodeURIComponent(key), { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Dead-Orbit': '1' }, body: JSON.stringify({ list }) }).then((r) => { if (!r.ok) throw 0; }).catch(() => deck.say('Dead Orbit didn\'t save that. Try again.', true));
  };
  const deck = MfdDeck.create({ esc, pct, n0, words, holo, shieldLevel, show3d, patchHtml, NG, save: saveFavorites, redraw: () => draw() });

  // the On foot page and the small screens side by side
  const keyOf = (id) => btn(id);
  const foot2 = MfdFoot.create({ esc, pct, n0, gauge, time, tile, kb, colors: lookColors, key, redraw: () => soon(), btns: () => buttons, note: () => keyNote, logRows: () => logRows(12),
    treated: (part, at) => crewAct({ do: 'treated', part, at }), post: (path, body) => fetch(`${path}?k=${encodeURIComponent(key)}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Dead-Orbit': '1' }, body: JSON.stringify(body) }).then((r) => (r.status === 200 ? r.arrayBuffer() : null)) });
  const powerDeck = MfdPower.create({ esc, pct, kb, tile, keyOf: (id) => btn(id), note: () => keyNote }), SYSTEMS = MfdPower.SYSTEMS;
  const lampRow = (v) => { const l = (v && v.lights) || {}; return `<div class="flags">${LIGHTS.map(([k, n]) => { const x = l[k] || ''; return `<span class="flag ${/MAJOR/.test(x) ? 'major' : /MINOR/.test(x) ? 'minor' : x === 'NOMINAL' ? 'on' : ''} ${/FLASHING/.test(x) ? 'blink' : ''}">${n}</span>`; }).join('')}</div>`; };
  const noShip = '<div class="none mid">Not in a ship.</div>', sw = (rows, set, plain) => MfdScreens.switches(rows, set, { keyOf, esc }, plain) + (buttons && rows.some((r) => r[2] && (btn(r[2]) || {}).problem) ? '<div class="none">Tap a switch with a key to flip it. The others have no key in Star Citizen: give them one in Options › Keybindings.</div>' : '');
  const screens = MfdScreens.create({ esc, pct, n0, shieldLevel, note: () => keyNote, pages: {
    ship: ['Ship', ({ v }) => (v ? `<b class="scr-name">${esc(v.name || v.class_name || 'Ship')}</b>${holo(v)}${lampRow(v)}` : noShip), (el, { v }) => { if (v) show3d(el, 'screens', v); }],
    power: ['Power', ({ v }) => powerDeck.pips(v) + `<div class="row-keys">${kb('power', 'Main')}${kb('pw_reset', 'Reset')}</div>`],
    sides: ['Shield sides', ({ v }) => (v ? powerDeck.sides(v, model.faces, (v.shields && v.shields.faces) || []) : noShip)],
    assist: ['Flight assists', ({ v }) => (v ? sw(MfdScreens.ASSIST, v.flight && v.flight.settings) : noShip)],
    weapons: ['Weapons', ({ v }) => { const w = frame && frame.weapons, l = (w && w.list) || []; return !v ? noShip : `<div class="kv"><span>Preset</span><b>${esc((w && w.preset_name) || '—')}</b></div>${((w && w.countermeasures) || []).map((c) => `<div class="kv"><span>${esc(words(c.type))}</span><b>${n0(c.amount || 0)}</b></div>`).join('')}<div class="list">${l.map((x) => `<div><span>${esc(x.name || 'Weapon')}</span><b class="${x.ready ? 'ok' : x.powered ? '' : 'off'}">${x.ready ? 'Ready' : x.powered ? 'Powered' : 'Off'}</b></div>`).join('')}</div>`; }],
    aim: ['Aiming', ({ v }) => (v ? sw(MfdScreens.AIM, frame && frame.weapons && (frame.weapons.settings || {}), true) + `<div class="row-keys">${kb('decoy', 'Decoy')}${kb('noise', 'Noise')}${kb('gunsmode', 'Guns')}${kb('missilemode', 'Missiles')}</div>` : noShip)],
    systems: ['Systems', ({ v }) => (v ? powerDeck.systems(v) : noShip)],
    travel: ['Travel', ({ v }) => `<div class="scr-tiles">${route(v)}</div>`],
    contract: ['Contract', () => `<div class="scr-tiles">${contract()}</div>`],
    suit: ['Suit', () => foot2.parts.suit(gear, frame && frame.actor), (el) => foot2.show(el, 'screens', gear)],
    carry: ['Weapons on you', () => foot2.parts.carry(gear) + foot2.parts.injuries(gear)],
    body: ['Vitals', () => foot2.parts.body(frame && frame.actor) + foot2.parts.around(frame && frame.actor)],
    crew: ['Crew', () => crewRows(8) + timerRows()],
    log: ['Event log', () => `<div class="log">${logRows(20)}</div>`],
  } });
  let boards = null, sent = 0;
  const my = MfdLayout.create({ esc, NG, NT, km, time, pct, n0, words, val, bar, flag, icon, kb, compass, holo, show3d, shieldLevel, patchHtml, pinCols, crewRows, timerRows, statusRows, logRows, SYSTEMS,
    pages: { flight, ship, combat, vitals }, foot: foot2,
    save(list) {
      boards = list; sent++;
      fetch('/layout?k=' + encodeURIComponent(key), { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Dead-Orbit': '1' }, body: JSON.stringify({ boards: list }) })
        .then((r) => { if (!r.ok) throw 0; }).catch(() => logEvent('Dead Orbit didn\'t save your layout. Try again.', 'bad')).finally(() => { sent--; });
      soon();
    },
    redraw: () => { $('head').dataset.h = ''; draw(); }, open: (i) => { page = 'my' + (i + 1); if (!askedPage) localStorage.setItem('mfd.page', page); draw(); } });

  // more tabs than fit: the page you are on is scrolled into sight, and an edge with more behind it fades
  let shownTab = '';
  const tabEdges = () => { const t = $('tabs'), more = t.scrollWidth - t.clientWidth; t.classList.toggle('more-l', more > 2 && t.scrollLeft > 2); t.classList.toggle('more-r', more > 2 && t.scrollLeft < more - 2); };
  function showTab(cur) {
    const t = $('tabs'), sig = cur + t.dataset.sig, b = t.querySelector('button.on');
    if (b && sig !== shownTab) { shownTab = sig; const a = b.getBoundingClientRect(), r = t.getBoundingClientRect(); if (a.left < r.left + 34 || a.right > r.right - 34) t.scrollLeft += a.left + a.width / 2 - r.left - r.width / 2; }
    tabEdges();
  }
  $('tabs').addEventListener('scroll', tabEdges, { passive: true });
  $('tabs').addEventListener('wheel', (e) => { const t = $('tabs'); if (t.scrollWidth > t.clientWidth + 2 && !e.deltaX) { e.preventDefault(); t.scrollLeft += e.deltaY; } }, { passive: false });
  window.addEventListener('resize', tabEdges);

  let staticSig = '';
  function draw() {
    // the tabs are drawn once per set (a button replaced mid-tap would lose the tap); only their state changes
    const mine = my.names().map((nm, i) => ['my' + (i + 1), nm]), pages = [PAGES[0], ...mine, ...PAGES.slice(1)];
    if (conn && isMy(page) && !mine.some((x) => x[0] === page)) page = 'my1';
    const cur = page;
    if (document.body.dataset.page !== cur) { document.body.dataset.page = cur; $('page').replaceChildren(); }
    const sig = pages.join('|');
    if ($('tabs').dataset.sig !== sig) { $('tabs').dataset.sig = sig; $('tabs').innerHTML = pages.map(([k, l]) => `<button data-p="${k}">${esc(l)}</button>`).join(''); }
    for (const b of $('tabs').children) { b.classList.toggle('on', b.dataset.p === cur); if (b.dataset.p === 'pins') b.dataset.n = pins.length || ''; }
    showTab(cur);
    const v = frame && frame.vehicle && frame.vehicle.state;
    wantModel(v); wantPips(v);
    head();
    if (!isMy(cur)) document.body.classList.remove('my-bare');
    if (cur !== 'deck' && cur !== 'vitals' && cur !== 'screens' && cur !== 'map' && cur !== 'crew' && cur !== 'party' && !isMy(cur)) rail(v); // the deck and your own pages have the whole width
    foot(v);
    if (cur === 'deck' && conn) { staticSig = ''; return deck.draw($('page'), { v, frame, status, buttons, favorites }); }
    if ((cur === 'map' || cur === 'crew' || cur === 'party') && conn) {
      staticSig = '';
      return (cur === 'map' ? mapPage : cur === 'party' ? partyPage : fleetPage).draw($('page'), { me: myself(), gear, party, target, contract: contractText(), ready: !!frame || status.state !== 'connected' });
    }
    if (isMy(cur) && conn) {
      staticSig = '';
      my.draw($('page'), +cur[2] - 1, { v, frame, status, target, track, pins, crew, buttons, gear, r: NG.readings(frame), d: NG.directions(track.spot, target, frame) });
      return controlsState(v);
    }
    // kept in place and only changed where they differ: they hold 3D views and buttons
    if ((cur === 'vitals' || cur === 'screens' || cur === 'power') && conn && (status.state === 'connected' || cur !== 'screens')) {
      staticSig = '';
      const d = { v, r: NG.readings(frame), a: frame && frame.actor, gear };
      patchHtml($('page'), cur === 'vitals' ? foot2.html(d) : cur === 'power' ? powerDeck.html(v, model.faces, (v && v.shields && v.shields.faces) || []) : screens.html(d));
      if (cur === 'vitals') foot2.show($('page'), 'page', gear); else if (cur === 'screens') screens.after($('page'), d);
      return controlsState(v);
    }
    staticSig = '';
    let h;
    if (!conn) h = '<div class="empty">Connecting to Dead Orbit…</div>';
    else if (status.state !== 'connected' && cur !== 'route' && cur !== 'pins') h = `<div class="empty">${esc(status.text || 'Waiting for the game.')}<br>${esc(status.help || '')}</div>`;
    else h = { flight, ship, combat, vitals: () => vitals(), route, contract: () => contract(), pins: () => pinsPage() }[cur](v);
    if (cur === 'ship' && $('page').querySelector('.holo')) patchHtml($('page'), h); else $('page').innerHTML = h;
    if (cur === 'ship' && v) show3d($('page'), 'page', v);
  }

  // hold a button on the Deck: on or off your favorites (letting go then presses nothing)
  let holdT = null, held = false;
  $('page').addEventListener('pointerdown', (e) => { held = false; clearTimeout(holdT); const b = page === 'deck' && e.target.closest('.dkey[data-key]'); if (b) holdT = setTimeout(() => { held = true; if (navigator.vibrate) navigator.vibrate(25); deck.star(b.dataset.key); }, 650); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) $('page').addEventListener(ev, () => clearTimeout(holdT));
  $('page').addEventListener('contextmenu', (e) => { if (e.target.closest('[data-key]')) e.preventDefault(); });
  $('page').addEventListener('click', (e) => {
    if (held) { held = false; return; }
    if (page === 'deck' && deck.tap(e.target)) return;
    if (page === 'screens' && screens.tap(e.target)) return draw();
    const tr = e.target.closest('[data-treated]'); if (tr) return foot2.treated(tr.dataset.treated, gear);
    const b = e.target.closest('[data-key], [data-pips]'); if (b && !b.disabled && !(isMy(page) && my.editing())) pressButton(b);
  });
  addEventListener('resize', () => soon());
  const popOut = (p) => window.open(`${location.pathname}?k=${encodeURIComponent(key)}&page=${encodeURIComponent(p)}`, '_blank', 'popup,width=1000,height=560');
  $('head').addEventListener('click', (e) => {
    if (e.target.closest('[data-voice]')) { voiceOn = !voiceOn; localStorage.setItem('mfd.voice', voiceOn ? '1' : '0'); useVoice(); if (voiceOn) AlertVoice.say('on', { force: true }); $('head').dataset.h = ''; head(); return; }
    if (e.target.closest('[data-pop]')) return popOut(page);
    if (e.target.closest('[data-my-edit]')) return my.edit();
    if (e.target.closest('[data-my-bare]')) return my.bars(false);
  });
  // right-click (or long-press) a tab: that page in a window of its own
  $('tabs').addEventListener('contextmenu', (e) => { const b = e.target.closest('[data-p]'); if (b) { e.preventDefault(); popOut(b.dataset.p); } });
  $('head').addEventListener('click', (e) => { if (e.target.closest('[data-theme-next]')) { const i = THEMES.findIndex((x) => x[0] === theme); setTheme(THEMES[(i + 1) % THEMES.length][0]); $('head').dataset.h = ''; draw(); } });
  $('tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) { page = b.dataset.p; if (!askedPage) localStorage.setItem('mfd.page', page); draw(); } });
  let drawT = null;
  const soon = () => { if (!drawT) drawT = setTimeout(() => { drawT = null; draw(); }, 80); };
  const fix = (l) => { if (l && l.text) { const w = NT.fromGame(l.text, l.at, l.system || undefined); track.fix(w, l.jump || ''); if (w && l.at && l.at !== lastFixAt) { lastFixAt = l.at; logEvent(w.inSpace ? 'Position fixed in space' : 'Position fixed on ' + w.body, ''); } } };
  let lastFixAt = 0;

  const es = new EventSource('/events?k=' + encodeURIComponent(key));
  es.addEventListener('open', () => { conn = true; soon(); });
  es.addEventListener('error', () => { conn = false; soon(); });
  es.addEventListener('state', (e) => { const s = JSON.parse(e.data); frame = s.frame && s.frame.frames ? s.frame : null; status = s.status || {}; target = s.target; buttons = s.buttons || null; favorites = s.favorites || null; pins = s.pins || []; gear = s.gear || null; if (!sent) my.set(s.boards); fix(s.location); conn = true; foot2.sync(gear); soon(); });
  es.addEventListener('buttons', (e) => { buttons = JSON.parse(e.data) || null; my.buttons(); soon(); });
  es.addEventListener('favorites', (e) => { favorites = JSON.parse(e.data) || null; soon(); });
  es.addEventListener('telemetry', (e) => { frame = JSON.parse(e.data); track.frame(frame); watch(frame); soon(); });
  es.addEventListener('crew', (e) => { const c = JSON.parse(e.data) || {}; crewSeen(c.crew || []); crew = c.crew || []; timers = c.timers || []; soon(); });
  es.addEventListener('party', (e) => { party = JSON.parse(e.data) || party; if (page === 'map' || page === 'crew' || page === 'party') soon(); });
  es.addEventListener('voice', (e) => { appVoice = JSON.parse(e.data) || null; useVoice(); $('head').dataset.h = ''; soon(); });
  es.addEventListener('telemetry-status', (e) => { status = JSON.parse(e.data) || {}; soon(); });
  es.addEventListener('nav-target', (e) => { target = JSON.parse(e.data); soon(); });
  es.addEventListener('layout', (e) => { if (!sent) { my.set(JSON.parse(e.data)); soon(); } });
  es.addEventListener('pins', (e) => { pins = JSON.parse(e.data) || []; soon(); });
  es.addEventListener('gear', (e) => {
    const was = (gear && gear.hurt) || {}; gear = JSON.parse(e.data) || null;
    for (const [k, h] of Object.entries((gear && gear.hurt) || {})) if ((!was[k] || was[k].at !== h.at) && Date.now() - h.at < 20e3) logEvent(`Tier ${h.tier} injury: ${(MfdFoot.PARTS.find((p) => p[0] === k) || ['', k])[1].toLowerCase()}`, h.tier === 3 ? 'warn' : 'bad', 'inj' + h.tier + k);
    foot2.sync(gear); soon();
  });
  es.addEventListener('showlocation', (e) => { fix(JSON.parse(e.data)); soon(); });
  // keep the phone's screen on while it's open, where the browser allows it
  if (navigator.wakeLock) { const lock = () => navigator.wakeLock.request('screen').catch(() => {}); lock(); document.addEventListener('visibilitychange', () => { if (!document.hidden) lock(); }); }
  draw();
})();
