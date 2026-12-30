// The game overlay's page: where you are, directions to the place you picked, a heading tape,
// quantum travel and warnings, from the game's telemetry and your last /showlocation.
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const NT = window.NavTime, NG = window.NavGuide;
  const km = (k) => (k == null ? '—' : k < 1 ? Math.round(k * 1000) + ' m' : k < 100 ? k.toFixed(1) + ' km' : k < 1e6 ? Math.round(k).toLocaleString() + ' km' : (k / 1e6).toFixed(2) + ' Gm');
  const time = (s) => { if (s == null || !isFinite(s)) return '—'; s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}:${String(x).padStart(2, '0')}`; };
  const deg = (v, p, n) => `${Math.abs(v).toFixed(3)}° ${v >= 0 ? p : n}`;

  let prefs = { on: true, cards: {}, scale: 1, corner: 'top-right', hideKey: 'Control+Shift+N' };
  let frame = null, status = {}, target = null, fixText = null;
  const track = NG.tracker();

  function fix(l) {
    if (!l || !l.text) return;
    fixText = l;
    track.fix(NT.fromGame(l.text, l.at, l.system || undefined), l.jump || '');
  }

  // ---- crew locations (Locations › Crew in the app): who is sharing, how far and which way ----
  let crewLive = [], crewSos = [];
  // refinery timers (Mining › Refinery timers): running ones count down here
  let timerList = [];
  async function loadTimers() { try { timerList = ((await window.orbit.call('timers.list')) || {}).list || []; } catch { timerList = []; } soon(); }
  const hm = (ms) => { const s = Math.max(0, Math.round(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}:${String(x).padStart(2, '0')}`; };
  function timersCard() {
    const now = Date.now(), list = timerList.filter((t) => t.ends > now - 10 * 60e3).slice(0, 5); // finished ones stay 10 minutes
    if (!list.length) return '';
    return card('timers', 'Timers', `${list.filter((t) => t.ends > now).length} running`, list.map((t) => `<div class="row"><span><b>${esc(t.name)}</b></span><span class="${t.ends <= now ? 'ready' : ''}">${t.ends <= now ? '✓ Ready' : hm(t.ends - now)}</span></div>${t.where ? `<div class="dim">${esc(t.where)}</div>` : ''}`).join(''));
  }
  const crewCache = new Map();
  const crewWhere = (s) => {
    const k = s.id + '|' + s.at;
    if (!crewCache.has(k)) { let w = null; try { w = NT.fromGame(s.text, s.at, s.system || undefined); } catch {} crewCache.set(k, w); }
    return crewCache.get(k);
  };
  // each person's map pin (Settings › Your Profile Card): its icon and colour before their name
  let cardsOf = {};
  const GLYPH = { dot: '●', star: '★', ship: '✈', skull: '☠', pick: '⛏', cross: '✚', diamond: '◆', bolt: 'ϟ', crown: '♛', heart: '♥' };
  const who = (s) => { const c = cardsOf[s.from], p = (c && c.pin) || {}; return `<i class="pin-g" style="color:${/^#[0-9a-f]{6}$/i.test(p.color || '') ? p.color : '#6be3ff'}">${GLYPH[p.icon] || '●'}</i> <b>${esc(s.fromName)}</b>`; };
  async function loadCrew() {
    let list = [];
    try { list = ((await window.orbit.call('shares.list')) || {}).list || []; } catch { list = []; }
    try { cardsOf = ((await window.orbit.call('profiles.all')) || {}).cards || {}; } catch {}
    const seen = new Set();
    crewSos = list.filter((x) => x.kind === 'sos' && !x.mine).slice(0, 4);
    crewLive = list.filter((x) => x.kind === 'live' && !x.mine).sort((a, b) => b.updated_at - a.updated_at).filter((x) => !seen.has(x.from) && seen.add(x.from)).slice(0, 6);
    soon();
  }
  const ago = (t) => { const m = Math.round((Date.now() - t) / 60e3); return m < 1 ? 'now' : m < 60 ? m + ' min' : Math.round(m / 60) + ' h'; };
  // how far and which way to someone's spot from yours (same planet or moon), or where they are
  function wayTo(w, spot, r) {
    if (!w) return { where: 'not on the maps', way: '' };
    if (w.inSpace) return { where: w.near ? `in space · ${km(w.near.km)} from ${esc(w.near.name)}` : 'in space', way: '' };
    if (spot && !spot.inSpace && NT.norm(spot.body) === NT.norm(w.body)) {
      const b = NT.body(w.body), rt = NG.route((b && b.r) || 1, spot.lat, spot.lon, w.lat, w.lon);
      const turn = r.heading == null || !r.inVehicle ? null : ((rt.bearing - r.heading + 540) % 360) - 180;
      if (rt.km < 0.05) return { where: '<b>right here</b>', way: '' };
      return { where: `<b>${km(rt.km)}</b> · ${Math.round(rt.bearing)}° ${NG.compass(rt.bearing)}`, way: turn == null ? '' : Math.abs(turn) < 3 ? 'ahead' : `${turn > 0 ? 'right' : 'left'} ${Math.round(Math.abs(turn))}°` };
    }
    return { where: `on ${esc(w.body)}`, way: '' };
  }
  // SOS calls from the crew: always shown, red, on top
  function sosCard(spot, r) {
    const rows = crewSos.map((s) => {
      const x = s.text ? wayTo(crewWhere(s), spot, r) : { where: 'no /showlocation yet', way: '' };
      return `<div class="row"><span><b>${esc(s.fromName)}</b></span><span>${x.where}</span></div><div class="row dim"><span>${ago(s.created_at)}${s.note ? ' · ' + esc(s.note) : ''}</span><span>${esc(x.way)}</span></div>`;
    }).join('');
    return card('sos', '🚨 SOS', crewSos.length === 1 ? 'needs help' : crewSos.length + ' need help', rows + '<div class="dim">Say “take me to” their name for directions</div>');
  }
  function crewCard(spot, r) {
    const rows = crewLive.map((s) => {
      const w = crewWhere(s);
      let where = '', way = '';
      if (!w) where = 'not on the maps';
      else if (w.inSpace) where = w.near ? `in space · ${km(w.near.km)} from ${esc(w.near.name)}` : 'in space';
      else if (spot && !spot.inSpace && NT.norm(spot.body) === NT.norm(w.body)) {
        const b = NT.body(w.body), rt = NG.route((b && b.r) || 1, spot.lat, spot.lon, w.lat, w.lon);
        const turn = r.heading == null || !r.inVehicle ? null : ((rt.bearing - r.heading + 540) % 360) - 180;
        where = `<b>${km(rt.km)}</b> · ${Math.round(rt.bearing)}° ${NG.compass(rt.bearing)}`;
        if (turn != null) way = Math.abs(turn) < 3 ? 'ahead' : `${turn > 0 ? 'right' : 'left'} ${Math.round(Math.abs(turn))}°`;
      } else where = `on ${esc(w.body)}`;
      return `<div class="row"><span>${who(s)}</span><span>${where}</span></div><div class="row dim"><span>${ago(s.updated_at)}</span><span>${esc(way)}</span></div>`;
    }).join('');
    return card('crew', 'Crew', `${crewLive.length} sharing`, rows + '<div class="dim">Say “take me to” a name for directions</div>');
  }


  // ---- telemetry cards (off until turned on): the second screen's pages over the game ----
  const n0 = (v) => (v == null || !isFinite(v) ? '—' : Math.round(v).toLocaleString());
  const pc = (v) => (v == null || !isFinite(v) ? '—' : Math.round(v * 100) + '%');
  const gauge = (g) => (g && g.max ? (g.current || 0) / g.max : null);
  const words = (s) => String(s || '').replace(/_/g, ' ').toLowerCase();
  const mbar = (f, col) => (f == null ? '' : `<div class="bar tb ${f < 0.15 ? 'bad' : f < 0.35 ? 'warn' : ''}"><b style="width:${Math.max(0, Math.min(1, f)) * 100}%${col ? ';background:' + col : ''}"></b></div>`);
  const flag = (label, on, cls = 'on') => `<span class="fl ${on ? cls : ''}">${esc(label)}</span>`;
  const meter = (label, f, col) => `<div class="row"><span>${esc(label)}</span><span>${pc(f)}</span></div>${mbar(f, col)}`;
  function flightCard(v, r) {
    if (!v) return card('flight', 'Flight', 'not in a ship', '<div class="dim">Sit in a pilot seat for flight readings.</div>');
    const i = (v.flight && v.flight.instruments) || {}, st = (v.flight && v.flight.state) || {}, se = (v.flight && v.flight.settings) || {};
    const av = (a) => !!(a && a.enabled && a.active), vs = i.vertical_speed || 0;
    return card('flight', 'Flight', v.master_mode && v.master_mode.mode ? words(v.master_mode.mode) : (st.is_landed ? 'landed' : 'flying'),
      `<div class="row"><span class="big">${n0(i.speed)}<small> m/s</small></span><span>${n0((i.speed || 0) * 3.6)} km/h</span></div>` +
      `<div class="row"><span>Heading ${r.heading == null ? '—' : Math.round(r.heading) + '° ' + NG.compass(r.heading)}</span><span>${r.ground == null ? '' : n0(r.ground) + ' m AGL'}</span></div>` +
      `<div class="row dim"><span>Alt ${r.altitude == null ? '—' : n0(r.altitude) + ' m'}</span><span>VS ${vs > 0 ? '+' : ''}${n0(vs)} m/s</span></div>` +
      `<div class="row dim"><span>G ${i.g_meter ? (i.g_meter.current || 0).toFixed(1) : '—'}${i.g_meter && i.g_meter.max ? ' / ' + i.g_meter.max.toFixed(1) : ''}</span><span>Boost ${pc(i.boost && i.boost.reserves)}${i.boost && i.boost.engaged ? ' ⚡' : ''}</span></div>` +
      meter('Hydrogen', i.hydrogen_fuel || 0, '#36c6ff') + (i.quantum_fuel != null ? meter('Quantum fuel', i.quantum_fuel, '#b48cff') : '') +
      `<div class="fls">${flag('Gear ' + words(st.gear || 'up'), st.gear === 'DEPLOYED' || st.gear === 'DEPLOYING', 'minor')}${flag('Coupled', av(se.coupled))}${flag('Cruise', av(se.cruise_mode))}${flag('G-safe', av(se.g_safe))}${flag('ESP', av(se.esp))}${flag('Limiter', av(se.speed_limiter))}${flag('Prox', av(se.proximity_assist))}${flag('Lights', v.lights_on)}</div>`);
  }
  const LAMPS = [['pwr', 'PWR'], ['wpn', 'WPN'], ['thr', 'THR'], ['shld', 'SHLD'], ['cool', 'COOL'], ['qdrv', 'QDRV'], ['radr', 'RADR'], ['prox', 'PROX'], ['hit', 'HIT'], ['misl', 'MISL']];
  function shipCard(v) {
    if (!v) return card('ship', 'Ship', 'not in a ship', '<div class="dim">No ship readings.</div>');
    const l = v.lights || {}, sh = v.shields || {};
    const lamps = LAMPS.filter(([k]) => /MINOR|MAJOR/.test(l[k] || '')).map(([k, n]) => `<span class="fl ${/MAJOR/.test(l[k]) ? 'major' : 'minor'} ${/FLASHING/.test(l[k]) ? 'blink' : ''}">${n}</span>`).join('');
    return card('ship', v.name || v.class_name || 'Ship', esc(words(v.manufacturer || '')),
      meter('Hull', v.health, '#5be89a') + meter('Shields', sh.level, '#36c6ff') +
      (sh.faces && sh.faces.length ? `<div class="dim">Faces ${sh.faces.map((f) => Math.round(f * 100) + '%').join(' · ')}</div>` : '') +
      `<div class="fls">${lamps || '<span class="dim">No warning lights</span>'}</div>`);
  }
  const SYS = [['powerplants', 'Power'], ['engines', 'Engines'], ['weapons', 'Weapons'], ['shield_generators', 'Shields'], ['shield_emitters', 'Emitters'], ['coolers', 'Coolers'], ['sensors', 'Sensors'], ['life_support', 'Life support'], ['gravity_generators', 'Gravity']];
  function powerCard(v) {
    const p = v && v.power;
    if (!p) return card('power', 'Power', '', '<div class="dim">No power readings (not in a ship).</div>');
    const off = SYS.filter(([k]) => !p[k]).map(([, n]) => n);
    return card('power', 'Power', `${SYS.length - off.length}/${SYS.length} on`, `<div class="fls">${SYS.map(([k, n]) => flag(n, !!p[k])).join('')}</div>` + (off.length ? `<div class="dim">Off: ${esc(off.join(', '))}</div>` : ''));
  }
  function combatCard(v) {
    const w = frame && frame.weapons;
    if (!w && !v) return card('combat', 'Combat', '', '<div class="dim">No weapons readings.</div>');
    const list = ((w && w.list) || []).slice(0, 8), mm = v && v.master_mode;
    return card('combat', 'Combat', mm && mm.mode ? words(mm.mode) + (mm.spooled ? ' · spooled' : '') : '',
      `<div class="row"><span>Preset</span><span>${esc(w && w.preset_name || (w && w.preset_index != null ? '#' + (w.preset_index + 1) : '—'))}</span></div>` +
      `<div class="row dim"><span>Operator</span><span>${esc(words(frame && frame.actor && frame.actor.state && frame.actor.state.operator_mode || '—'))}</span></div>` +
      ((w && w.countermeasures) || []).map((c) => `<div class="row"><span>${esc(words(c.type) || 'Countermeasure')}</span><span>${n0(c.amount || 0)}</span></div>`).join('') +
      list.map((x) => `<div class="row dim"><span>${esc(x.name || 'Weapon')}${x.in_preset ? '' : ' (off preset)'}</span><b class="${x.ready ? 'ok' : x.powered ? '' : 'off'}">${x.ready ? 'Ready' : x.powered ? 'Powered' : 'Off'}</b></div>`).join(''));
  }
  // the Health page of the mobiGlas, as far as the game sends it (it doesn't send the lists of
  // conditions and active drugs). Pressure comes in atmospheres, drugs as a level from 0 to 3.
  const DRUGS = ['none', 'mild', 'high', 'overdose'];
  const cell = (label, v, cls) => `<div class="row"><span>${esc(label)}</span><span class="${cls || ''}">${esc(v)}</span></div>`;
  function bodyCard() {
    const a = frame && frame.actor;
    if (!a) return '';
    const vi = a.vitals || {}, en = a.environment || {}, st = a.state || {};
    const where = st.location && st.location.hierarchy ? st.location.hierarchy.map((x) => x.name || x.id).slice(-2).join(' › ') : '';
    return card('body', 'Character', st.location && st.location.armistice ? 'armistice' : '',
      `<div class="cells">` +
      [['Health', vi.health, '#5be89a'], ['Water', vi.thirst, '#4aa8ff'], ['Oxygen', vi.oxygen, '#36c6ff'], ['Food', vi.hunger, '#ffb547']].map(([l, g, col]) => `<div>${meter(l, gauge(g), col)}</div>`).join('') +
      cell('Heart', vi.heart_rate ? n0(vi.heart_rate) + ' bpm' : '—') + cell('Body', vi.body_temperature ? (vi.body_temperature.current || 0).toFixed(1) + '°C' : '—') +
      cell('Drugs', DRUGS[vi.intoxication || 0] || 'level ' + vi.intoxication, vi.intoxication >= 2 ? 'bad' : vi.intoxication ? 'warn' : '') + cell('Radiation', (en.radiation || 0).toFixed(en.radiation ? 2 : 0) + ' R/s', en.radiation > 0 ? 'warn' : '') +
      cell('Air', en.breathable ? 'safe' : 'not safe', en.breathable ? 'ok' : 'bad') + cell('Outside', en.temperature == null ? '—' : en.temperature < -273 ? 'vacuum' : Math.round(en.temperature) + '°C') +
      cell('Gravity', (vi.gravity || 0).toFixed(2) + ' G') + cell('Pressure', Math.round((vi.pressure || 0) * 1013.25) + ' hPa') +
      '</div>' +
      `<div class="row"><span>${n0(st.uec || 0)} aUEC</span><span>${st.crime_stat ? 'Crime stat ' + n0(st.crime_stat) : ''}</span></div>` +
      (where ? `<div class="dim">${esc(where)}</div>` : ''));
  }
  function contractCard() {
    const c = frame && frame.actor && frame.actor.state && frame.actor.state.contract && frame.actor.state.contract.details;
    if (!c) return '';
    const left = c.ends_at ? (c.ends_at - Date.now()) / 1000 : null;
    return card('contract', c.title || 'Contract', c.giver || '',
      `<div>${esc(c.objective && c.objective.text || '—')}</div>` +
      `<div class="row dim"><span>${c.done || 0} / ${c.total || 0}</span><span>${left != null && left > 0 ? time(left) + ' left' : ''}</span></div>` + mbar(c.total ? (c.done || 0) / c.total : null, '#ffb547'));
  }

  // which Settings card each card is (for its spot and look): Settings › Game Overlay Look
  const CARD_OF = { '': 'location', nav: 'nav', hint: 'nav', qt: 'quantum', alert: 'vitals', crew: 'crew', timers: 'timers', sos: 'sos' };
  function card(cls, title, note, body) { return `<div class="card ${cls}" data-id="${CARD_OF[cls] || cls}"><h4>${esc(title)}<i>${esc(note || '')}</i></h4>${body}</div>`; }
  // a card's own look: colour (left edge and title), see-through, size, compact
  const rgbOf = (h) => { const n = parseInt(h.slice(1), 16); return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`; };
  // the size of everything: the overlay's own, times every card's (Settings › Game Overlay Look)
  const base = () => (prefs.scale || 1) * (((prefs.style || {})['*'] || {}).size || 1);
  function lookFor(id) { const s = prefs.style || {}; return { ...(s['*'] || {}), ...(s[id] || {}) }; }
  function dress(el, id) {
    const k = lookFor(id), st = el.style;
    el.classList.toggle('compact', !!k.compact);
    if (k.size) st.setProperty('--s', ((prefs.scale || 1) * k.size).toFixed(3)); else st.removeProperty('--s');
    if (k.color) { st.borderLeftColor = k.color; st.setProperty('--cc', k.color); el.classList.add('tinted'); } else { st.borderLeftColor = ''; st.removeProperty('--cc'); el.classList.remove('tinted'); }
    if (k.alpha != null) st.background = el.classList.contains('sos') ? `rgba(60, 8, 14, ${k.alpha})` : `rgba(4, 10, 18, ${k.alpha})`; else st.background = '';
    if (k.color && k.alpha != null) st.borderColor = `rgba(${rgbOf(k.color)}, 0.35)`;
  }
  // a card dragged to its own spot (fractions of the game window)
  function placeAt(el, id) {
    const p = (prefs.layout || {})[id];
    if (!p) return false;
    el.style.position = 'absolute'; el.style.left = (p.x * 100).toFixed(3) + '%'; el.style.top = (p.y * 100).toFixed(3) + '%';
    el.style.right = 'auto'; el.style.bottom = 'auto'; el.style.transform = 'none';
    return true;
  }

  // a card with its own spot near an edge, grown since (more readings, a bigger size): back inside the game's window
  function keepIn(el) {
    const r = el.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight;
    if (r.bottom > H) el.style.top = Math.max(0, H - r.height) + 'px';
    if (r.right > W) el.style.left = Math.max(0, W - r.width) + 'px';
  }

  // with the grid on, a card with its own spot fills whole squares, so both its sides and its middle sit on the lines
  const square = () => OverlayGrid.cell(window.innerWidth, window.innerHeight, prefs.grid, base());
  const gridOn = (id) => !!(prefs.grid && prefs.snap !== false && id !== 'foot' && (prefs.layout || {})[id]);
  // How big a card with its own spot is. wide: its usual width at 100%. Resized in Settings, it is just that big: wider makes
  // the words bigger too, and they shrink when they need more height than it has (to half; then it grows instead).
  function fitCard(el, box, id, wide) {
    const z = (prefs.scale || 1) * (lookFor(id).size || 1);
    const p = (prefs.layout || {})[id] || {}, usual = gridOn(id) ? OverlayGrid.fit(wide * z, 1, square()).w : wide * z;
    const w = p.w ? p.w * window.innerWidth : usual, words = id === 'pins' ? [...el.children] : [el];
    const s0 = z * (w / usual);
    let s = s0;
    const say = () => words.forEach((e) => e.style.setProperty('--s', s.toFixed(3)));
    el.style.minHeight = ''; el.style.boxSizing = 'border-box'; box.style.width = w + 'px';
    if (p.w) say();
    if (id === 'pins') return; // a list of cards: only its width
    if (!p.h) { if (gridOn(id)) el.style.minHeight = OverlayGrid.fit(w, el.offsetHeight, square()).h + 'px'; return; }
    const h = p.h * window.innerHeight;
    for (let i = 0; i < 6 && el.offsetHeight > h + 0.5 && s > s0 / 2; i++) { s = Math.max(s0 / 2, s * Math.max(0.75, Math.min(0.97, h / el.offsetHeight))); say(); }
    el.style.minHeight = h + 'px';
  }
  // the heading tape and the hide key's hint, resized
  function fitTape(tape) {
    const p = (prefs.layout || {}).guide || {}, s = base(), u = gridOn('guide') ? OverlayGrid.fit(420 * s, 38 * s, square()) : { w: 420 * s, h: 38 * s };
    const w = p.w ? p.w * window.innerWidth : u.w, h = p.h ? p.h * window.innerHeight : u.h;
    tape.style.boxSizing = 'border-box'; tape.style.width = w + 'px'; tape.style.height = h + 'px';
    if (p.w || p.h) tape.style.setProperty('--s', (s * Math.min(w / u.w, h / u.h)).toFixed(3));
  }
  function fitHint(el) {
    const p = (prefs.layout || {}).foot || {}, now = el.offsetWidth;
    if (p.w && now) el.style.setProperty('--s', (base() * p.w * window.innerWidth / now).toFixed(3));
  }

  // cards being moved from Settings: the picked one is outlined, and every card with nothing to say now shows as an
  // empty one, just where and as big as the little screen in Settings has it
  let moving = null, movingT = null;
  const cardEl = (id) => (id === 'pins' || id === 'guide' ? (() => { const e = $(id === 'pins' ? 'pins' : 'tape'); return e.hidden ? null : e; })() : document.querySelector(id === 'foot' ? '.foot' : `.card[data-id="${id}"]:not(.stand-in)`));
  window.cardSpot = (id) => { const e = cardEl(id); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? { x: r.left / window.innerWidth, y: r.top / window.innerHeight } : null; };
  // every card showing now, [x, y, width, height] in pixels: Settings › Game Overlay Look draws its little screen from it
  window.cardRects = () => {
    const out = {};
    for (const id of prefs.layoutIds || []) { const e = cardEl(id), r = e && e.getBoundingClientRect(); if (r && r.width) out[id] = [r.left, r.top, r.width, r.height].map((n) => Math.round(n * 10) / 10); }
    return { w: window.innerWidth, h: window.innerHeight, cards: out };
  };
  function paintMoving() {
    document.querySelectorAll('.moving').forEach((e) => e.classList.remove('moving'));
    document.querySelectorAll('.stand-in').forEach((e) => e.remove());
    // the grid from Settings, over the game while a card is moved there
    $('grid').hidden = !moving || !prefs.grid;
    if (prefs.grid) { const c = square(); $('grid').style.setProperty('--gx', c.x + 'px'); $('grid').style.setProperty('--gy', c.y + 'px'); }
    if (!moving) return;
    const el = cardEl(moving.id);
    if (el) el.classList.add('moving');
    for (const g of moving.ghosts || []) {
      if (cardEl(g.id)) continue;
      const w = document.createElement('div');
      w.className = 'card stand-in' + (g.id === moving.id ? ' moving' : '');
      w.innerHTML = `<h4>${esc(g.name)}</h4>`;
      if (g.id !== 'guide' && g.id !== 'foot') dress(w, g.id);
      for (const [k, v] of [['left', g.x], ['top', g.y], ['width', g.w], ['height', g.h]]) w.style[k] = v + 'px';
      $('free').appendChild(w);
    }
  }

  // Ten readings a second come in. The tape and the diamond follow each one; the cards are written at most four
  // times a second, and only when they say something new: every change makes Windows put the game's picture together again.
  const CARDS_MS = 240;
  let cardsAt = 0, cardsWere = '', full = true;
  function draw(all) {
    const c = prefs.cards || {};
    const r = NG.readings(frame);
    const spot = track.spot, sure = spot && !spot.stale ? spot : null;
    const d = NG.directions(spot, target, frame);
    if (all !== false) full = true;
    if (full || Date.now() - cardsAt >= CARDS_MS) { drawCards(c, r, spot, sure, d); cardsAt = Date.now(); }
    drawGuide(c, r, d);
    full = false;
    flash();
  }
  // Warnings, flashing ship lights and the arrow to a place behind you: on and off, only while there is one.
  let flashT = 0;
  const flashing = () => !$('warn').hidden || (!$('diamond').hidden && $('diamond').classList.contains('off')) || !!document.querySelector('.fl.blink');
  function flash() {
    if (flashT || !flashing()) return;
    flashT = setInterval(() => { if (flashing()) document.body.classList.toggle('dim'); else { clearInterval(flashT); flashT = 0; document.body.classList.remove('dim'); } }, 400);
  }

  function drawCards(c, r, spot, sure, d) {
    const out = [];
    // where you are
    const you = frame && frame.you;
    if (c.location !== false && you && you.how === 'jump') out.push(card('', 'Your spot', 'in quantum', `<div class="big">To ${esc(you.to)}</div><div class="dim">${km(you.left)} to go</div>`));
    else if (c.location !== false && spot) {
      if (spot.inSpace) {
        out.push(card('', 'Your spot', spot.jump ? 'after your jump' : '/showlocation', `<div class="big">In space</div>${spot.near ? `<div class="dim">${km(spot.near.km)} from ${esc(spot.near.name)}</div>` : ''}`));
      } else {
        const lt = NT.at(spot.body, Date.now(), NT.fromLatLon(spot.body, spot.lat, spot.lon, Math.max(0, spot.alt || 0)));
        const near = NT.nearest(spot.body, NT.fromLatLon(spot.body, spot.lat, spot.lon, 0), 1)[0];
        const age = Math.round((Date.now() - spot.fixAt) / 60000);
        const est = spot.stale ? 'before your quantum travel' : spot.jump && track.moved <= 0.05 ? 'after your jump' : track.moved > 0.05 ? `estimated, ${km(track.moved)} flown since` : age ? `${age} min ago` : 'just now';
        out.push(card('', spot.body, est,
          `<div class="row"><span>${deg(spot.lat, 'N', 'S')}</span><span>${deg(spot.lon, 'E', 'W')}</span></div>` +
          `<div class="row dim"><span>${lt && lt.local != null ? 'Local ' + NT.clock(lt.local) + ' · ' + esc(lt.phase) : ''}</span><span>${r.ground != null ? Math.round(r.ground).toLocaleString() + ' m AGL' : ''}</span></div>` +
          (near ? `<div class="dim">Nearest: ${esc(near.p.n)} · ${km(near.km)}</div>` : '') +
          (track.moved > 150 || age > 45 ? '<div class="dim">Type /showlocation again for a fresh fix</div>' : '')));
      }
    }
    // directions
    if (c.nav !== false && target) {
      let body;
      if (!d) body = `<div class="big">${esc(target.name)}</div><div class="dim">On ${esc(target.body)}. Type /showlocation in chat to start the directions.</div>`;
      else if (d.state !== 'route') {
        // not on that planet or moon yet: which marker to quantum to, and the way from there
        body = `<div class="big">${esc(target.name)}</div>` + NG.steps(d).map(([a, b, z, q], i) => `<div class="step ${q ? 'qtm' : ''}">${i + 1}. ${esc(a)} <b>${q ? '⌖ ' : ''}${esc(b)}</b> ${esc(z)}</div>`).join('') +
          `<div class="${d.state === 'stale' ? 'step fix' : 'dim'}">${NG.hint(d)}</div>`;
      }
      else if (d.arrived) {
        // you made it: the directions clear by themselves after a minute there (or now with the clear key)
        if (!arrivedAt || arrivedFor !== target.at) { arrivedAt = Date.now(); arrivedFor = target.at; }
        const left = Math.max(0, Math.ceil((ARRIVE_CLEAR - (Date.now() - arrivedAt)) / 1000));
        if (!left && !clearing) { clearing = true; o.call('game.setTarget', null).catch(() => {}).finally(() => { clearing = false; }); }
        body = `<div class="big">${esc(target.name)}</div><div>You're there.</div><div class="dim">Directions clear in ${left} s${clearKey() ? ` · <b>${esc(clearKey())}</b> clears now` : ''}</div>`;
      }
      else {
        const turn = d.turn == null ? '' : Math.abs(d.turn) < 3 ? 'straight on' : `turn ${d.turn > 0 ? 'right' : 'left'} ${Math.round(Math.abs(d.turn))}°`;
        body = `<div class="row"><span class="big">${km(d.km)}</span>${d.turn == null ? '' : `<span class="arrow" style="transform:rotate(${Math.round(d.turn)}deg)"><svg viewBox="0 0 20 20"><path d="M10 1 L18 18 L10 13.5 L2 18 Z"/></svg></span>`}</div>` +
          `<div class="row"><span>Head ${Math.round(d.bearing)}° ${d.compass}</span><span>${esc(turn)}</span></div>` +
          `<div class="row dim"><span>${esc(target.name)}</span><span>${d.eta != null ? 'ETA ' + time(d.eta) : ''}</span></div>` +
          (d.faster ? `<div class="step qtm">Faster: quantum to <b>⌖ ${esc(d.faster.name)}</b>${d.faster.self ? '' : `, ${km(d.faster.km)} from it`}</div>` : '') +
          (d.refix ? `<div class="step fix">Close, but this is an estimate${spot.jump ? ' since your quantum jump' : ` after ${km(spot.moved)} of flying`}. Type <b>/showlocation</b> again for the exact way.</div>` : '') +
          // on foot the game sends no heading: say how to follow it with the visor's compass
          (!r.inVehicle ? `<div class="dim">On foot: face <b>${Math.round(d.bearing)}° ${d.compass}</b> on your visor's compass. Type /showlocation again to update the distance.</div>` : '');
      }
      if (!(d && d.arrived)) arrivedAt = 0;
      if (clearKey() && !(d && d.arrived)) body += `<div class="dim">${esc(clearKey())}: clear directions</div>`;
      out.push(card('nav', 'Directions', target.body, body));
    }
    // refinery timers
    if (c.timers !== false) { const tc = timersCard(); if (tc) out.push(tc); }
    // SOS calls (always), then crew members sharing where they are
    if (crewSos.length) out.unshift(sosCard(sure, r));
    if (c.crew !== false && crewLive.length) out.push(crewCard(sure, r));
    // no destination yet: say how to get directions, so the overlay never looks dead
    if (c.nav !== false && !target && (status.state === 'connected' || spot)) {
      const hk = String(prefs.helperKey || '').replace(/Control/g, 'Ctrl').replace(/CapsLock|Capslock/g, 'Caps Lock');
      out.push(card('hint', 'Directions', 'no destination',
        `<div>${hk ? `Press <b>${esc(hk)}</b> for Dead Orbit's helper and say` : "Ask Dead Orbit's AI (in its AI chat)"} <b>"take me to …"</b> a place on a planet or moon.</div>` +
        (spot ? '' : '<div class="dim">Then type /showlocation in chat so it knows where you are.</div>')));
    }
    // quantum travel
    const v = frame && frame.vehicle && frame.vehicle.state;
    const q = v && v.quantum;
    if (c.quantum !== false && q && ['ALIGNING', 'TRAVELING', 'COOLDOWN'].includes(q.state)) {
      const dest = q.destination ? q.destination.name || q.destination.id : '';
      const body = q.state === 'TRAVELING'
        ? `<div class="row"><span class="big">${time(q.eta_seconds)}</span><span>${km((q.distance_m || 0) / 1000)}</span></div>`
        : q.state === 'ALIGNING' ? `<div>Spooling ${Math.round((q.spool || 0) * 100)}% · calibrated ${Math.round((q.calibration || 0) * 100)}%</div><div class="bar"><b style="width:${Math.round((q.spool || 0) * 100)}%"></b></div>` : '<div>Cooling down</div>';
      out.push(card('qt', 'Quantum', dest, body));
    }
    // telemetry cards: on only when turned on (Settings › Game link, a card key, Show all, a profile)
    if (status.state === 'connected' || frame) {
      if (c.flight === true) out.push(flightCard(v, r));
      if (c.ship === true) out.push(shipCard(v));
      if (c.power === true) out.push(powerCard(v));
      if (c.combat === true) out.push(combatCard(v));
      if (c.body === true) { const b = bodyCard(); if (b) out.push(b); }
      if (c.contract === true) { const k = contractCard(); if (k) out.push(k); }
    }
    // vitals and ship warnings
    if (c.vitals !== false) {
      const a = [];
      const vit = frame && frame.actor && frame.actor.vitals;
      const pct = (g) => (g && g.max ? (g.current || 0) / g.max : null);
      const o2 = pct(vit && vit.oxygen), hp = pct(vit && vit.health);
      if (o2 != null && o2 < 0.25) a.push(`Oxygen ${Math.round(o2 * 100)}%`);
      if (hp != null && hp < 0.35) a.push(`Health ${Math.round(hp * 100)}%`);
      if (v && v.health != null && v.health > 0 && v.health < 0.35) a.push(`Hull ${Math.round(v.health * 100)}%`);
      const fuel = v && v.flight && v.flight.instruments && v.flight.instruments.hydrogen_fuel;
      if (fuel != null && fuel > 0 && fuel < 0.15) a.push(`Hydrogen ${Math.round(fuel * 100)}%`);
      if (a.length) out.push(card('alert', 'Warning', '', a.map((x) => `<div>${esc(x)}</div>`).join('')));
    }
    if (out.length) out.push(`<div class="foot" data-id="foot">Dead Orbit${prefs.hideKey ? ' · ' + esc(prefs.hideKey.replace(/Control/, 'Ctrl').replace(/\+/g, '+')) + ' hides' : ''}</div>`);
    const now = out.join('');
    if (!full && now === cardsWere) return;
    cardsWere = now;
    const cards = $('cards');
    cards.className = 'cards ' + (prefs.corner || 'top-right');
    cards.innerHTML = now;
    // cards with their own spot leave the stack; every card gets its look
    const free = $('free');
    free.innerHTML = '';
    for (const el of [...cards.querySelectorAll('.card[data-id], .foot')]) {
      const id = el.dataset.id;
      if (id !== 'foot') dress(el, id);
      if ((prefs.layout || {})[id]) { const w = document.createElement('div'); w.className = id === 'foot' ? 'free-card fit' : 'free-card'; free.appendChild(w); w.appendChild(el); placeAt(w, id); if (id === 'foot') fitHint(el); else fitCard(el, w, id, 290); keepIn(w); }
    }

    // pinned rows (Mining › Cheat sheet, shift+click in the app): always up on the right side
    const pins = $('pins'), list = prefs.pins || [];
    if (c.pins !== false && list.length) {
      pins.hidden = false;
      pins.innerHTML = list.map((p) => `<div class="card pin"><h4>${esc(p.title)}<i>${esc(p.note || '')}</i></h4>${p.cols && p.cols.length ? `<div class="pin-cols" style="--n:${p.cols.length}">${p.cols.map(([k, v]) => `<span><small>${esc(k)}</small>${esc(v)}</span>`).join('')}</div>` : ''}${p.text ? `<div class="dim">${esc(p.text)}</div>` : ''}</div>`).join('');
      // halfway down; with the cards on the right too, just under them so they never overlap
      pins.style.top = pins.style.left = pins.style.right = pins.style.bottom = pins.style.transform = pins.style.width = '';
      pins.style.setProperty('--s', (prefs.scale || 1) * (lookFor('pins').size || 1));
      if (/right/.test(prefs.corner || 'top-right')) {
        const cb = cards.getBoundingClientRect(), pb = pins.getBoundingClientRect(), gap = 10;
        if (cards.children.length && cb.bottom + gap > pb.top && !/bottom/.test(prefs.corner)) {
          // under a stack that fills the window there is no room: beside it then
          if (cb.bottom + gap + pb.height > window.innerHeight) pins.style.right = window.innerWidth - cb.left + gap + 'px';
          else { pins.style.top = (cb.bottom + gap) + 'px'; pins.style.transform = 'none'; }
        }
        if (cards.children.length && /bottom/.test(prefs.corner) && pb.bottom + gap > cb.top) { pins.style.top = Math.max(8, cb.top - gap - pb.height) + 'px'; pins.style.transform = 'none'; }
      }
      pins.querySelectorAll('.card').forEach((el) => dress(el, 'pins'));
      if (placeAt(pins, 'pins')) { fitCard(pins, pins, 'pins', 360); keepIn(pins); }
    } else { pins.hidden = true; pins.innerHTML = ''; }
  }

  let tapeWas = '';
  function drawGuide(c, r, d) {
    // heading tape (near a planet, with a heading)
    const tape = $('tape');
    if (c.guide !== false && r.heading != null && r.inVehicle) {
      const fresh = full || tape.hidden;
      tape.hidden = false;
      if (fresh) tape.style.width = tape.style.height = ''; if (fresh) tape.style.removeProperty('--s');
      if (fresh) if (placeAt(tape, 'guide')) { fitTape(tape); keepIn(tape); } else for (const k of ['position', 'left', 'top', 'right', 'bottom', 'transform']) tape.style[k] = '';
      const w = tape.clientWidth || 420, span = 90; // degrees across
      let h = '';
      for (let a = Math.ceil((r.heading - span / 2) / 5) * 5; a <= r.heading + span / 2; a += 5) {
        const x = Math.round(((a - r.heading) / span + 0.5) * w * 2) / 2;
        const n = ((a % 360) + 360) % 360;
        h += `<div class="tick" style="left:${x}px;height:${n % 15 ? 6 : 12}px"></div>`;
        if (n % 15 === 0) h += `<div class="lab" style="left:${x}px">${n % 90 === 0 ? ['N', 'E', 'S', 'W'][n / 90] : n}</div>`;
      }
      h += '<div class="mid"></div>';
      if (d && d.state === 'route' && !d.arrived && d.turn != null) {
        if (Math.abs(d.turn) <= span / 2) h += `<div class="tgt" style="left:${Math.round((d.turn / span + 0.5) * w * 2) / 2}px"></div>`;
        else h += `<div class="tgt off" style="left:${d.turn > 0 ? w - 14 : 14}px"><svg viewBox="0 0 20 20"><path d="${d.turn > 0 ? 'M3 2 L18 10 L3 18 Z' : 'M17 2 L2 10 L17 18 Z'}"/></svg></div>`;
      }
      if (fresh || h !== tapeWas) tape.innerHTML = tapeWas = h;
    } else tape.hidden = true;

    // the diamond: where the place is on screen, from the heading and the game's field of view
    paintMoving();
    paintDiamond(c.diamond !== false && d && d.state === 'route' && !d.arrived && d.turn != null && r.inVehicle ? d : null, r);

    const warn = c.alerts !== false ? NG.warning(frame) : '';
    if ($('warn').hidden !== !warn) $('warn').hidden = !warn;
    if ($('warn').textContent !== warn) $('warn').textContent = warn;
  }

  // The game sends the ship's heading but not its pitch, roll or the camera, so the diamond goes
  // left or right by the turn (spread by the field of view in the game's settings) and up or down
  // as the place looks from a ship flying level. Behind you, or off screen, it waits at the edge
  // as an arrow pointing the way to turn.
  let diamondWas = '';
  function paintDiamond(d, r) {
    const el = $('diamond');
    if (!d) { el.hidden = true; return; }
    const W = window.innerWidth, H = window.innerHeight;
    const hf = ((status.fov || 90) * Math.PI) / 180 / 2;            // half the horizontal field of view
    const vf = Math.atan(Math.tan(hf) * (H / W));                    // half the vertical one
    const t = (d.turn * Math.PI) / 180;
    const tb = NT.body(d.body);
    const dist = Math.max(1, d.km * 1000);
    const R = ((tb && tb.r) || 1000) * 1000;
    const drop = (r.altitude != null ? r.altitude : 0) - (d.targetAlt || 0) * 1000 + (dist * dist) / (2 * R); // metres below a level line
    const elev = -Math.atan2(drop, dist);
    const m = 46 * base();                                  // keep clear of the edges
    let x, y, off = '';
    if (Math.abs(t) < hf * 1.02) x = W / 2 + (Math.tan(t) / Math.tan(hf)) * (W / 2);
    else { x = t > 0 ? W - m : m; off = t > 0 ? 'right' : 'left'; }
    y = H / 2 - (Math.tan(Math.max(-vf * 1.5, Math.min(vf * 1.5, elev))) / Math.tan(vf)) * (H / 2);
    x = Math.max(m, Math.min(W - m, x)); y = Math.max(m, Math.min(H - m * 1.6, y));
    const turn = Math.abs(d.turn) < 3 ? '' : ` · ${d.turn > 0 ? 'right' : 'left'} ${Math.round(Math.abs(d.turn))}°`;
    const cls = 'diamond' + (off ? ' off ' + off : ''); if (el.className !== cls) el.className = cls;
    el.style.left = Math.round(x * 2) / 2 + 'px'; el.style.top = Math.round(y * 2) / 2 + 'px';
    const h = (off ? `<svg viewBox="0 0 20 20"><path d="${off === 'right' ? 'M4 2 L18 10 L4 18 L8 10 Z' : 'M16 2 L2 10 L16 18 L12 10 Z'}"/></svg>` : '<svg viewBox="0 0 20 20"><path d="M10 1 L19 10 L10 19 L1 10 Z M10 5.5 L14.5 10 L10 14.5 L5.5 10 Z" fill-rule="evenodd"/></svg>') +
      `<b>${esc(target.name)}</b><i>${km(d.km)}${d.eta != null ? ' · ' + time(d.eta) : ''}${off ? turn : ''}</i>`;
    if (h !== diamondWas || !el.firstChild) el.innerHTML = diamondWas = h;
    if (el.hidden) el.hidden = false;
  }

  // clear directions: the key named on the card, and by themselves a minute after you arrive
  const ARRIVE_CLEAR = 60e3;
  let arrivedAt = 0, arrivedFor = null, clearing = false;
  const clearKey = () => String(((prefs && prefs.cardKeys) || {}).clear || '').replace(/Control/g, 'Ctrl');
  setInterval(() => { if (arrivedAt) soon(); }, 1000); // the countdown

  let drawT = null;
  const soon = (all) => { if (all !== false) full = true; if (!drawT) drawT = setTimeout(() => { drawT = null; draw(false); }, 50); };
  addEventListener('resize', () => soon());
  const o = window.orbit;
  o.on('telemetry', (f) => { frame = f; track.frame(f); soon(false); });
  o.on('telemetry-status', (s) => { status = s || {}; if (status.state !== 'connected') frame = null; soon(); });
  o.on('showlocation', (l) => { fix(l); soon(); });
  o.on('nav-target', (t) => { target = t; soon(); });
  o.on('share', (x) => { if (!x || !x.kind || x.kind === 'live' || x.kind === 'sos') loadCrew(); });
  loadCrew();
  setInterval(loadCrew, 30e3); // rows synced from the crew, and the "min ago" times
  o.on('timers', () => loadTimers());
  loadTimers();
  setInterval(() => { if (timerList.length) soon(); }, 1000); // the countdowns
  // a card key was pressed: say what it did for two seconds
  let noteT = null;
  o.on('overlay-note', (n) => {
    const el = $('note');
    el.textContent = (n && n.text) || '';
    el.hidden = !el.textContent;
    clearTimeout(noteT);
    noteT = setTimeout(() => { el.hidden = true; }, Math.min(20000, (n && n.ms) || 2200));
  });
  o.on('overlay-adjust', (m) => {
    moving = m && m.id ? m : null;
    clearTimeout(movingT);
    if (moving) movingT = setTimeout(() => { moving = null; soon(); }, m.ms || 6000);
    soon();
  });
  o.on('overlay', (p) => { prefs = p || prefs; document.body.style.setProperty('--s', base()); soon(); });
  o.call('game.status').then((s) => {
    if (!s) return;
    status = s;
    target = s.target || null;
    if (s.location) fix(s.location);
    if (s.overlay && s.overlay.prefs) { prefs = s.overlay.prefs; document.body.style.setProperty('--s', base()); }
    draw();
  }).catch(() => {});
  setInterval(draw, 5000); // the clock and "x min ago"
})();
