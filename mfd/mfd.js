// Dead Orbit second screen: the game's telemetry as cockpit pages, live from the desktop app.
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const key = new URLSearchParams(location.search).get('k') || '';
  const NG = window.NavGuide, NT = window.NavTime;
  const PAGES = [['flight', 'Flight'], ['power', 'Power'], ['ship', 'Ship'], ['combat', 'Combat'], ['vitals', 'Vitals'], ['route', 'Route'], ['contract', 'Contract']];
  let page = localStorage.getItem('mfd.page') || 'flight';
  let frame = null, status = {}, target = null, conn = false;
  let buttons = null; // the Controls page's buttons when they're on in Dead Orbit
  const track = NG.tracker();

  const n0 = (v) => (v == null || !isFinite(v) ? '—' : Math.round(v).toLocaleString());
  const pct = (v) => (v == null || !isFinite(v) ? '—' : Math.round(v * 100) + '%');
  const gauge = (g) => (g && g.max ? (g.current || 0) / g.max : null);
  const km = (k) => (k == null ? '—' : k < 1 ? Math.round(k * 1000) + ' m' : k < 100 ? k.toFixed(1) + ' km' : Math.round(k).toLocaleString() + ' km');
  const time = (s) => { if (s == null || !isFinite(s)) return '—'; s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}:${String(x).padStart(2, '0')}`; };
  const words = (s) => String(s || '').replace(/_/g, ' ').toLowerCase();
  const tile = (title, body, cls = '') => `<div class="tile ${cls}"><h3>${esc(title)}</h3>${body}</div>`;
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
      (r.heading != null ? tile('Compass', compass(r.heading, d && d.state === 'route' ? d.turn : null), 'wide') : '') +
      tile('G', val(i.g_meter ? (i.g_meter.current || 0).toFixed(1) : '—', 'g') + (i.g_meter && i.g_meter.max ? `<div class="sub">max ${i.g_meter.max.toFixed(1)} g</div>` : '')) +
      tile('Boost', val(pct(i.boost && i.boost.reserves)) + bar(i.boost ? i.boost.reserves || 0 : null) + (i.boost && i.boost.engaged ? '<div class="sub ok">Boosting</div>' : '')) +
      tile('Hydrogen', val(pct(i.hydrogen_fuel || 0)) + bar(i.hydrogen_fuel || 0)) +
      tile('Quantum fuel', val(i.quantum_fuel ? pct(i.quantum_fuel) : '—') + bar(i.quantum_fuel || null)) +
      tile('Modes', `<div class="flags">${flag(st.is_landed ? 'Landed' : 'Flying', true)}${flag('Gear ' + words(st.gear || 'retracted'), st.gear === 'DEPLOYED' || st.gear === 'DEPLOYING', 'minor')}${v.master_mode && v.master_mode.mode ? flag(words(v.master_mode.mode), true) : ''}${flag('Coupled', av(se.coupled))}${flag('Cruise', av(se.cruise_mode))}${flag('G-safe', av(se.g_safe))}${flag('ESP', av(se.esp))}${flag('Speed limiter', av(se.speed_limiter))}${flag('Prox assist', av(se.proximity_assist))}${flag('Lights', v.lights_on)}</div>`, 'wide');
  }

  const LIGHTS = [['pwr', 'PWR'], ['wpn', 'WPN'], ['thr', 'THR'], ['shld', 'SHLD'], ['cool', 'COOL'], ['qdrv', 'QDRV'], ['radr', 'RADR'], ['prox', 'PROX'], ['hit', 'HIT'], ['misl', 'MISL']];
  function ship(v) {
    if (!v) return '<div class="empty">Not in a ship.</div>';
    const l = v.lights || {}, p = v.power || {}, sh = v.shields || {};
    const lamp = (k, label) => { const x = l[k] || ''; const cls = /MAJOR/.test(x) ? 'major' : /MINOR/.test(x) ? 'minor' : x === 'NOMINAL' ? 'on' : ''; return `<span class="flag ${cls} ${/FLASHING/.test(x) ? 'blink' : ''}">${label}</span>`; };
    const pw = [['powerplants', 'Power plants'], ['engines', 'Engines'], ['weapons', 'Weapons'], ['coolers', 'Coolers'], ['shield_generators', 'Shield generators'], ['shield_emitters', 'Shield emitters'], ['sensors', 'Sensors'], ['life_support', 'Life support'], ['gravity_generators', 'Gravity']];
    return tile('Ship', `<div class="v" style="font-size:24px">${esc(v.name || v.class_name || 'Ship')}</div><div class="sub">${esc(v.manufacturer || '')} ${esc(words(v.type || ''))}</div>`, 'half') +
      tile('Hull', val(pct(v.health)) + bar(v.health)) +
      tile('Shields', val(pct(sh.level)) + bar(sh.level) + (sh.faces && sh.faces.length ? `<div class="sub">${sh.faces.map((f) => Math.round(f * 100) + '%').join(' · ')}</div>` : '')) +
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
    else if (!d || d.state === 'nofix') h += tile('Directions to ' + target.name, '<div class="sub">Type /showlocation in the game\'s chat to start.</div>', 'wide');
    else if (d.state === 'otherbody') h += tile('Directions to ' + target.name, `<div class="sub">It's on ${esc(d.body)}; your last spot was on ${esc(d.from)}. Quantum there first.</div>`, 'wide');
    else {
      h += tile('Distance', val(km(d.km)) + `<div class="sub">${esc(target.name)}</div>`, 'half') +
        tile('Head', val(Math.round(d.bearing) + '°', d.compass)) +
        tile('Turn', `<span class="big-arrow" style="transform:rotate(${d.turn || 0}deg)">▲</span><div class="sub">${d.turn == null ? '' : Math.abs(d.turn) < 3 ? 'Straight on' : (d.turn > 0 ? 'Right ' : 'Left ') + Math.round(Math.abs(d.turn)) + '°'}</div>`) +
        tile('ETA', val(time(d.eta)));
    }
    const sp = track.spot;
    if (sp && !sp.inSpace) h += tile('Your spot', `<div class="v" style="font-size:22px">${esc(sp.body)}</div><div class="sub">${sp.lat.toFixed(3)}°, ${sp.lon.toFixed(3)}°${track.moved > 0.05 ? ' · estimated, ' + km(track.moved) + ' flown since /showlocation' : ''}</div>`, 'wide');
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

  // ---- Controls: buttons that press a key in the game (through Dead Orbit, only while the
  // game is the window in front). Drawn once per set of buttons; only their state changes.
  const WHY = { notfront: 'Star Citizen isn\'t the window in front.', nokey: 'This button has no keyboard key. Set one in Dead Orbit.', off: 'Buttons are off in Dead Orbit (Locations › Game link).', busy: 'One at a time.', watcher: 'Dead Orbit\'s key helper isn\'t running.', timeout: 'No answer from Dead Orbit.', windows: 'Buttons need Dead Orbit on Windows or Linux.', xdotool: 'On Linux the buttons need xdotool (sudo apt install xdotool, or your distro\'s package).', linux: 'Dead Orbit couldn\'t start its Linux key helper.', key: 'This link is old. Open the new one from Dead Orbit.', id: 'Unknown button.' };
  const btn = (id) => (buttons || []).find((b) => b.id === id);
  // one key button; greyed out when buttons are off in Dead Orbit or the button has no key
  const kb = (id, text, cls = '') => {
    const b = btn(id);
    return `<button class="key ${cls}" data-key="${esc(id)}" ${!b || b.problem ? 'disabled' : ''}><b>${esc(text || (b ? b.label : id))}</b><small>${esc(!b ? '' : b.problem ? 'no key' : b.keyLabel)}</small></button>`;
  };
  function controlsHtml() {
    const groups = {};
    for (const b of buttons) if (b.page !== 'Power') (groups[b.page] = groups[b.page] || []).push(b); // power keys live on the Power page
    return Object.entries(groups).map(([g, list]) => tile(g, `<div class="keys">${list.map((b) => `<button class="key" data-key="${esc(b.id)}" ${b.problem ? 'disabled' : ''}><b>${esc(b.label)}</b><small>${esc(b.problem ? 'no key' : b.keyLabel)}</small></button>`).join('')}</div>`, 'wide')).join('') +
      '<div class="keynote" id="keynote">Presses the key in Star Citizen while it\'s the window in front. Keys come from your game bindings; change them in Dead Orbit › Locations › Game link.</div>';
  }
  // ---- Power: the weapons / engines / shields pips, the power plant and every system's switch.
  // The game says which systems are on, not how many pips each has: watch those in the cockpit.
  const PIPS = [['Weapons', 'wpn', 'pw_weapons', 'weapons'], ['Engines', 'eng', 'pw_thrusters', 'engines'], ['Shields', 'shd', 'pw_shields', 'shield_generators']];
  const SYSTEMS = [['powerplants', 'Power plants'], ['engines', 'Engines'], ['weapons', 'Weapons'], ['shield_generators', 'Shield generators'], ['shield_emitters', 'Shield emitters'], ['coolers', 'Coolers'], ['sensors', 'Sensors'], ['life_support', 'Life support'], ['gravity_generators', 'Gravity']];
  function powerHtml() {
    return tile('Power pips', `<div class="pips">${PIPS.map(([name, k, sw, sys]) => `<div class="pipcol">
        <div class="pipname">${name}</div><div class="pipstate" data-pstate="${sys}">—</div>
        ${kb(k + '_max', 'Max')}${kb(k + '_up', '+', 'plus')}${kb(k + '_down', '−', 'minus')}${kb(k + '_min', 'Min')}${kb(sw, 'On / off')}
      </div>`).join('')}</div>`, 'wide') +
      tile('Power plant', `<div class="pips" style="grid-template-columns:auto 1fr;align-items:center;margin-bottom:10px"><div class="pipname">Main power</div><div class="pipstate" data-pstate="powerplants">—</div></div>
        <div class="row-keys">${kb('power', 'Power on / off')}${kb('flightready')}${kb('pw_reset')}${kb('thr_down', 'Throttle −')}${kb('thr_up', 'Throttle +')}${kb('thr_min')}${kb('thr_max')}</div>`, 'wide') +
      tile('Systems', `<div class="list">${SYSTEMS.map(([k, n]) => `<div><span>${n}</span><b data-psys="${k}" class="dim">—</b></div>`).join('')}</div>`, 'wide') +
      `<div class="keynote" id="keynote">${buttons ? 'Tap + or − to move a pip; Max and Min send them all. The game shares which systems are on, not the pip count: check the pips in your cockpit.' : 'Buttons are off: switch them on in Dead Orbit › Locations › Game link to move pips from here.'}</div>`;
  }
  function powerState(v) {
    const p = (v && v.power) || null;
    for (const el of document.querySelectorAll('[data-pstate]')) {
      const on = p ? !!p[el.dataset.pstate] : null;
      el.textContent = on == null ? '—' : on ? 'On' : 'Off';
      el.classList.toggle('on', on === true);
      el.classList.toggle('off', on === false);
    }
    for (const el of document.querySelectorAll('[data-psys]')) {
      const on = p ? !!p[el.dataset.psys] : null;
      el.textContent = on == null ? '—' : on ? 'On' : 'Off';
      el.className = on == null ? 'dim' : on ? 'ok' : 'off';
    }
  }
  function controlsState(v) {
    const fl = (v && v.flight) || {}, st = fl.state || {}, se = fl.settings || {}, p = (v && v.power) || null;
    const av = (a) => !!(a && a.enabled && a.active);
    const on = { gear: st.gear === 'DEPLOYED' || st.gear === 'DEPLOYING', lights: !!(v && v.lights_on), decoupled: se.coupled ? !av(se.coupled) : false, cruise: av(se.cruise_mode) };
    if (p) Object.assign(on, { power: !!p.powerplants, pw_thrusters: !!p.engines, pw_shields: !!p.shield_generators, pw_weapons: !!p.weapons });
    for (const el of document.querySelectorAll('[data-key]')) el.classList.toggle('lit', !!on[el.dataset.key]);
  }
  async function pressButton(el) {
    if (el.classList.contains('busy')) return;
    el.classList.add('busy');
    let r = { ok: false, why: 'timeout' };
    try { r = await (await fetch('/press?k=' + encodeURIComponent(key), { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Dead-Orbit': '1' }, body: JSON.stringify({ id: el.dataset.key }) })).json(); } catch {}
    el.classList.remove('busy');
    el.classList.add(r.ok ? 'done' : 'fail');
    setTimeout(() => el.classList.remove('done', 'fail'), 700);
    const note = $('keynote');
    if (note) { note.textContent = r.ok ? '' : WHY[r.why] || 'That didn\'t work.'; note.classList.toggle('bad', !r.ok); }
    if (navigator.vibrate) navigator.vibrate(r.ok ? 15 : [30, 40, 30]);
  }

  // ---- the header strip and the theme
  const THEMES = [['cockpit', 'Cockpit'], ['amber', 'Amber'], ['bridge', 'Bridge'], ['night', 'Night']];
  let theme = localStorage.getItem('mfd.theme') || 'cockpit';
  const setTheme = (t) => { theme = THEMES.some((x) => x[0] === t) ? t : 'cockpit'; document.documentElement.dataset.theme = theme; localStorage.setItem('mfd.theme', theme); };
  setTheme(theme);
  function head(cur, pages) {
    const st = !conn ? ['', 'Offline'] : status.state === 'connected' ? ['live', 'Live'] : ['wait', status.state === 'no-game' ? 'No game' : 'Waiting'];
    const name = (pages.find((x) => x[0] === cur) || [0, ''])[1];
    const clock = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const h = `<span class="brand">Dead Orbit MFD</span><span class="title">${esc(name)}</span><span class="${st[0]}"><i class="lamp"></i>${st[1]}</span><span class="clock">${clock}</span><button data-theme-next>${esc((THEMES.find((x) => x[0] === theme) || THEMES[0])[1])}</button>`;
    if ($('head').dataset.h !== h) { $('head').dataset.h = h; $('head').innerHTML = h; }
  }
  setInterval(() => soon(), 15000); // the clock

  let staticSig = '';
  function draw() {
    // the tabs are drawn once per set (a button replaced mid-tap would lose the tap); only their state changes
    const pages = buttons ? [...PAGES.slice(0, 2), ['controls', 'Controls'], ...PAGES.slice(2)] : PAGES;
    // the page you picked stays picked; Controls shows Flight only while there are no buttons
    const cur = page === 'controls' && !buttons ? 'flight' : page;
    const sig = pages.map((x) => x[0]).join();
    if ($('tabs').dataset.sig !== sig) { $('tabs').dataset.sig = sig; $('tabs').innerHTML = pages.map(([k, l]) => `<button data-p="${k}">${l}</button>`).join(''); }
    for (const b of $('tabs').children) b.classList.toggle('on', b.dataset.p === cur);
    const v = frame && frame.vehicle && frame.vehicle.state;
    head(cur, pages);
    // pages with buttons are drawn once (per set of buttons); then only their lights change
    if ((cur === 'controls' || cur === 'power') && conn) {
      const ssig = cur + JSON.stringify(buttons);
      if (staticSig !== ssig) { staticSig = ssig; $('page').innerHTML = cur === 'power' ? powerHtml() : controlsHtml(); }
      powerState(v);
      return controlsState(v);
    }
    staticSig = '';
    let h;
    if (!conn) h = '<div class="empty">Connecting to Dead Orbit…</div>';
    else if (status.state !== 'connected' && cur !== 'route') h = `<div class="empty">${esc(status.text || 'Waiting for the game.')}<br>${esc(status.help || '')}</div>`;
    else h = { flight, ship, combat, vitals: () => vitals(), route, contract: () => contract() }[cur](v);
    $('page').innerHTML = h;
  }

  $('page').addEventListener('click', (e) => { const b = e.target.closest('[data-key]'); if (b && !b.disabled) pressButton(b); });
  $('head').addEventListener('click', (e) => { if (e.target.closest('[data-theme-next]')) { const i = THEMES.findIndex((x) => x[0] === theme); setTheme(THEMES[(i + 1) % THEMES.length][0]); $('head').dataset.h = ''; draw(); } });
  $('tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) { page = b.dataset.p; localStorage.setItem('mfd.page', page); draw(); } });
  let drawT = null;
  const soon = () => { if (!drawT) drawT = setTimeout(() => { drawT = null; draw(); }, 80); };
  const fix = (l) => { if (l && l.text) track.fix(NT.fromGame(l.text, l.at, l.system || undefined)); };

  const es = new EventSource('/events?k=' + encodeURIComponent(key));
  es.addEventListener('open', () => { conn = true; soon(); });
  es.addEventListener('error', () => { conn = false; soon(); });
  es.addEventListener('state', (e) => { const s = JSON.parse(e.data); frame = s.frame && s.frame.frames ? s.frame : null; status = s.status || {}; target = s.target; buttons = s.buttons || null; fix(s.location); conn = true; soon(); });
  es.addEventListener('buttons', (e) => { buttons = JSON.parse(e.data) || null; soon(); });
  es.addEventListener('telemetry', (e) => { frame = JSON.parse(e.data); track.frame(frame); soon(); });
  es.addEventListener('telemetry-status', (e) => { status = JSON.parse(e.data) || {}; soon(); });
  es.addEventListener('nav-target', (e) => { target = JSON.parse(e.data); soon(); });
  es.addEventListener('showlocation', (e) => { fix(JSON.parse(e.data)); soon(); });
  // keep the phone's screen on while it's open, where the browser allows it
  if (navigator.wakeLock) { const lock = () => navigator.wakeLock.request('screen').catch(() => {}); lock(); document.addEventListener('visibilitychange', () => { if (!document.hidden) lock(); }); }
  draw();
})();
