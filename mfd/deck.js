// The control deck, the second screen's first page: big gauges on the left, your ship in its shield in
// the middle and the buttons for what you're doing on the right, in groups, with a Favorites group of
// your own (hold a button, or Edit). mfd.js draws it and presses the buttons.
window.MfdDeck = (() => {
  'use strict';
  const GROUPS = [
    ['fav', 'Favorites', []],
    ['flight', 'Flight', ['flightready', 'power', 'gear', 'lights', 'cruise', 'decoupled', 'vtol', 'mastermode', 'quantummode', 'speedlimit', 'esp', 'transform', 'nightvision', 'camera', 'starmap', 'doors']],
    ['combat', 'Combat', ['decoy', 'noise', 'ping', 'gunsmode', 'missilemode', 'scanmode', 'tgt_hostile', 'tgt_attacker', 'tgt_sub', 'gimbal', 'aimmode', 'autotarget', 'shd_up', 'shd_down', 'tgt_unlock', 'missile_more', 'missile_reset', 'bombpoint']],
    ['landing', 'Landing', ['atc', 'gear', 'autoland', 'docking', 'vtol', 'lights', 'doors', 'doorlocks', 'portlocks', 'proxassist', 'camera', 'power']],
    ['power', 'Power', ['wpn_up', 'eng_up', 'shd_up', 'wpn_down', 'eng_down', 'shd_down', 'pw_weapons', 'pw_thrusters', 'pw_shields', 'wpn_max', 'eng_max', 'shd_max', 'thr_down', 'pw_reset', 'thr_up', 'power', 'shf_front', 'shf_back', 'shf_left', 'shf_right', 'shf_reset', 'cool_up', 'cool_down']],
    ['mining', 'Mining', ['miningmode', 'scanmode', 'ping', 'mine_one', 'mine_two', 'mine_three', 'mine_module', 'lights', 'gear', 'atc', 'cruise', 'power']],
    ['salvage', 'Salvage', ['miningmode', 'scanmode', 'ping', 'salv_left', 'salv_fracture', 'salv_right', 'salv_break', 'salv_gimbal', 'salv_center', 'salv_aimleft', 'salv_aimfrac', 'salv_aimright', 'salv_all', 'salv_closer', 'salv_wider', 'lights', 'gear', 'atc']],
    ['foot', 'On foot', ['helmet', 'flashlight', 'gun_one', 'gun_two', 'gun_side', 'holster', 'meds', 'inventory', 'mobiglas', 'starmap', 'visor']],
    ['emotes', 'Emotes', ['emo_cs_forward', 'emo_cs_stop', 'emo_cs_left', 'emo_cs_right', 'emo_cs_yes', 'emo_cs_no', 'emo_wave', 'emo_greet', 'emo_salute', 'emo_agree', 'emo_disagree', 'emo_point', 'emo_come', 'emo_wait', 'emo_cheer', 'emo_clap', 'emo_dance', 'emo_sit', 'emo_laugh', 'emo_bow', 'emo_flex', 'emo_attention', 'emo_atease', 'emo_whistle', 'emo_taunt', 'emo_chicken']],
    ['all', 'All', []],
  ];
  const START = ['gear', 'lights', 'atc', 'flightready', 'mobiglas', 'starmap', 'helmet', 'flashlight', 'visor']; // Favorites until you pick your own
  // line icons, 24 x 24, drawn for this deck
  const I = {
    gun: '<path d="M2 9h15l1-2h2v2h2v3h-8l-2 2H9l-2 5H3l2-6H2z"/>', hand: '<path d="M7 12V6a1.500 1.500 0 0 1 3 0v5V4a1.500 1.500 0 0 1 3 0v7V5a1.500 1.500 0 0 1 3 0v7V8a1.500 1.500 0 0 1 3 0v6a7 7 0 0 1-7 7c-3 0-4.500-1.500-6-4l-2.500-4a1.500 1.500 0 0 1 2.500-1.500z"/>',
    check: '<path d="M4 12.5l5 5L20 6.5"/>', power: '<path d="M12 3v8"/><path d="M7 6.5a7.5 7.5 0 1 0 10 0"/>', gear: '<path d="M12 3v9M8 6h8M7 21h10"/><circle cx="12" cy="16" r="4"/>',
    light: '<path d="M10 6a6 6 0 0 0 0 12h1V6zM15 8l5-2M15 12h6M15 16l5 2"/>', gauge: '<path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 17l4-6"/>', drift: '<path d="M4 18c6 0 4-12 10-12h6M17 3l3 3-3 3"/>',
    up: '<path d="M12 21V8M6 13l6-6 6 6M5 3h14"/>', modes: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', star4: '<path d="M12 2.5l2.6 6.9 6.9 2.6-6.9 2.6L12 21.5l-2.6-6.9L2.5 12l6.9-2.6z"/>',
    wing: '<path d="M12 4v16M12 9L3 16M12 9l9 7"/>', eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>', camera: '<rect x="3" y="7" width="13" height="10" rx="2"/><path d="M16 11l5-3v8l-5-3"/>',
    map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>', door: '<path d="M6 21V3h12v18M3 21h18M14 12v1"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    flare: '<circle cx="12" cy="12" r="2.5"/><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.9 2.9M15.5 15.5l2.9 2.9M18.4 5.6l-2.9 2.9M8.5 15.5l-2.9 2.9"/>', noise: '<path d="M3 12h3l2-6 3 12 3-9 2 5 1-2h4"/>', radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12l6-6"/>',
    aim: '<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>', missile: '<path d="M4 20l4-1L19 8c1.5-1.500 1.500-4 1-5-1-.5-3.500-.5-5 1L4 15z"/><path d="M8 19l-3-3"/>', scan: '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16"/>',
    next: '<circle cx="9" cy="12" r="5.500"/><path d="M16 7l5 5-5 5"/>', off: '<circle cx="12" cy="12" r="8.500"/><path d="M6 18L18 6"/>', shieldp: '<path d="M12 3l8 3.500V12c0 4.800-3.400 8-8 9-4.600-1-8-4.200-8-9V6.500zM12 8.500v7M8.500 12h7"/>', shieldm: '<path d="M12 3l8 3.500V12c0 4.800-3.400 8-8 9-4.600-1-8-4.200-8-9V6.500zM8.500 12h7"/>', shield: '<path d="M12 3l8 3.500V12c0 4.800-3.400 8-8 9-4.600-1-8-4.200-8-9V6.500z"/>',
    plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>', minus: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>', reset: '<path d="M5 12a7 7 0 1 0 2.500-5.400M7 3v4h4"/>', max: '<path d="M6 12l6-6 6 6M6 19l6-6 6 6"/>', min: '<path d="M6 5l6 6 6-6M6 12l6 6 6-6"/>',
    call: '<path d="M4 20h16M6 20V11l6-4 6 4v9"/><path d="M9 3.500a6 6 0 0 1 6 0"/>', land: '<path d="M12 3v11M7 10l5 5 5-5M4 20h16"/>', dock: '<path d="M3 12h6M15 12h6"/><circle cx="12" cy="12" r="3"/><path d="M9 7v10M15 7v10"/>', near: '<circle cx="12" cy="12" r="3"/><path d="M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14"/>',
    pick: '<path d="M4 8c5-5 11-5 16 0M12 5v16"/>', vial: '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7.500 15h9"/>', chip: '<rect x="7" y="7" width="10" height="10" rx="1.500"/><path d="M10 7V3M14 7V3M10 21v-4M14 21v-4M7 10H3M7 14H3M21 10h-4M21 14h-4"/>',
    beaml: '<path d="M20 4L6 18M4 13v7h7"/>', beamr: '<path d="M4 4l14 14M20 13v7h-7"/>', crack: '<path d="M13 2l-4 8 5 3-4 9"/><path d="M4 7v10M20 7v10"/>', burst: '<path d="M12 2l2 6 6-2-3 5 5 3-6 1 1 6-5-4-5 4 1-6-6-1 5-3-3-5 6 2z"/>', wide: '<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/>', close: '<path d="M2 12h7M22 12h-7M6 8l4 4-4 4M18 8l-4 4 4 4"/>',
    helmet: '<path d="M4 14a8 8 0 0 1 16 0v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path d="M8 12h8v3.500H8z"/>', torch: '<path d="M4 9h7l5-3v12l-5-3H4zM19 9l2-1M19 12h3M19 15l2 1"/>', bag: '<path d="M5 9h14l1 11H4zM9 9V7a3 3 0 0 1 6 0v2"/>', glas: '<rect x="4" y="5" width="16" height="12" rx="2"/><path d="M8 21h8M12 17v4M8 10h5M8 13h8"/>', visor: '<path d="M3 9h18v5a4 4 0 0 1-4 4h-2l-3-3-3 3H7a4 4 0 0 1-4-4z"/><path d="M8 5l8-2"/>',
  };
  const ICON = { flightready: 'check', power: 'power', gear: 'gear', lights: 'light', cabinlights: 'light', cruise: 'gauge', speedlimit: 'gauge', decoupled: 'drift', vtol: 'up', mastermode: 'modes', quantummode: 'star4', esp: 'aim', transform: 'wing', nightvision: 'eye', camera: 'camera', starmap: 'map', doors: 'door', doorlocks: 'lock', portlocks: 'lock',
    decoy: 'flare', noise: 'noise', ping: 'radar', gunsmode: 'aim', missilemode: 'missile', scanmode: 'scan', tgt_hostile: 'next', tgt_attacker: 'next', tgt_sub: 'next', tgt_unlock: 'off', gimbal: 'lock', aimmode: 'aim', autotarget: 'aim', missile_more: 'missile', missile_reset: 'reset', bombpoint: 'burst',
    shd_up: 'shieldp', shd_down: 'shieldm', wpn_up: 'plus', wpn_down: 'minus', eng_up: 'plus', eng_down: 'minus', pw_weapons: 'aim', pw_thrusters: 'gauge', pw_shields: 'shield', wpn_max: 'max', eng_max: 'max', shd_max: 'max', wpn_min: 'min', eng_min: 'min', shd_min: 'min', thr_up: 'plus', thr_down: 'minus', thr_max: 'max', thr_min: 'min', pw_reset: 'reset',
    atc: 'call', autoland: 'land', docking: 'dock', proxassist: 'near', miningmode: 'pick', mine_one: 'vial', mine_two: 'vial', mine_three: 'vial', mine_module: 'chip',
    salv_left: 'beaml', salv_right: 'beamr', salv_fracture: 'crack', salv_break: 'burst', salv_gimbal: 'modes', salv_center: 'reset', salv_all: 'aim', salv_aimleft: 'beaml', salv_aimright: 'beamr', salv_aimfrac: 'crack', salv_wider: 'wide', salv_closer: 'close', shf_front: 'shield', shf_back: 'shield', shf_left: 'shield', shf_right: 'shield', shf_reset: 'shield', cool_up: 'plus', cool_down: 'minus', helmet: 'helmet', flashlight: 'torch', inventory: 'bag', mobiglas: 'glas', visor: 'visor',
    gravcomp: 'land', windcomp: 'noise', stability: 'aim', ifcscore: 'chip', stagger: 'burst', pip_lines: 'aim', pip_fade: 'eye', pip_single: 'aim', pip_lag: 'next', gun_one: 'gun', gun_two: 'gun', gun_side: 'gun', holster: 'lock', meds: 'vial',
    emo_cs_forward: 'hand', emo_cs_stop: 'hand', emo_cs_left: 'hand', emo_cs_right: 'hand', emo_cs_yes: 'hand', emo_cs_no: 'hand', emo_wave: 'hand', emo_greet: 'hand', emo_salute: 'hand', emo_agree: 'hand', emo_disagree: 'hand', emo_point: 'hand', emo_come: 'hand', emo_wait: 'hand', emo_cheer: 'hand', emo_clap: 'hand', emo_dance: 'hand', emo_sit: 'hand', emo_laugh: 'hand', emo_bow: 'hand', emo_flex: 'hand', emo_attention: 'hand', emo_atease: 'hand', emo_whistle: 'hand', emo_taunt: 'hand', emo_chicken: 'hand' };
  const svg = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n] || I.modes}</svg>`;

  // which buttons light up, from what the game says is on
  function lit(v, frame) {
    const fl = (v && v.flight) || {}, st = fl.state || {}, se = fl.settings || {}, p = v && v.power, out = {};
    const on = (a) => !!(a && a.enabled && a.active), open = (x) => x === 'DEPLOYED' || x === 'DEPLOYING';
    const op = (frame && frame.actor && frame.actor.state && frame.actor.state.operator_mode) || '';
    if (v) {
      Object.assign(out, { gear: open(st.gear), lights: !!v.lights_on, vtol: open(st.vtol), transform: open(st.transformation), decoupled: se.coupled ? !on(se.coupled) : false, cruise: on(se.cruise_mode), speedlimit: on(se.speed_limiter), gravcomp: on(se.gravity_compensation), windcomp: on(se.wind_compensation), stability: on(se.stability), ifcscore: on(se.core), esp: on(se.esp), proxassist: on(se.proximity_assist), nightvision: !!se.light_amplification,
        gunsmode: op === 'COMBAT', missilemode: op === 'MISSILE', scanmode: op === 'SCANNING', miningmode: op === 'MINING' || op === 'SALVAGE', quantummode: op === 'QUANTUM_NAVIGATION', doors: !!(v.doors && /^OPEN/.test(v.doors.open_state || '')), doorlocks: !!(v.doors && v.doors.lock_state === 'LOCKED') });
    }
    const ws = v && frame && frame.weapons && frame.weapons.settings;
    if (ws) Object.assign(out, { gimbal: !!ws.gimbals_locked, stagger: !!ws.staggered_fire, pip_lines: !!ws.precision_lines, pip_fade: !!ws.fading_pips, pip_single: !!ws.single_pips, pip_lag: !!ws.lag_pips });
    if (p) Object.assign(out, { power: !!p.powerplants, pw_thrusters: !!p.engines, pw_shields: !!p.shield_generators, pw_weapons: !!p.weapons });
    return out;
  }
  // a group's buttons: the ones you can press first, those without a key in the game after them
  function idsOf(group, buttons, fav) {
    const has = new Map(buttons.map((b) => [b.id, b]));
    if (group === 'fav') return (fav || START).filter((id) => has.has(id));
    const g = GROUPS.find((x) => x[0] === group), ids = group === 'all' || !g ? buttons.map((b) => b.id) : g[2].filter((id) => has.has(id));
    return [...ids.filter((id) => !has.get(id).problem), ...ids.filter((id) => has.get(id).problem)];
  }

  // api: what mfd.js lends: esc, pct, n0, words, holo, shieldLevel, show3d, patchHtml, NG, press(el), save(list), redraw()
  function create(api) {
    const { esc, pct, n0 } = api, keep = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
    let group = 'fav', at = 0, edit = false, sig = '', buttons = null, fav = null, note = ['', false], noteT = null;
    try { const g = localStorage.getItem('mfd.deck'); if (GROUPS.some((x) => x[0] === g)) group = g; } catch {}
    const gauge = (icon, name, val, unit, f) => `<div class="dg"><div class="dg-h">${svg(icon)}<span>${name}</span><b>${val}${unit ? `<small>${unit}</small>` : ''}</b></div>${f === undefined ? '' : `<div class="dg-bar ${f == null ? '' : f < 0.15 ? 'bad' : f < 0.35 ? 'warn' : ''}"><i style="width:${f == null ? 0 : Math.round(Math.max(0, Math.min(1, f)) * 100)}%"></i></div>`}</div>`;
    function gauges(v, frame) {
      const i = (v && v.flight && v.flight.instruments) || null, r = v ? api.NG.readings(frame) : {};
      const f = (k) => (i ? i[k] || 0 : null), sh = v ? api.shieldLevel(v) : null;
      return `<div class="dg big"><div class="dg-h">${svg('gauge')}<span>Speed</span></div><div class="dg-v">${i ? n0(i.speed || 0) : '—'}<small>m/s</small></div>
          <div class="dg-s">HDG ${r.heading == null ? '—' : String(Math.round(r.heading) % 360).padStart(3, '0') + '°'} · ALT ${r.altitude == null ? '—' : n0(r.altitude) + ' m'}</div></div>` +
        gauge('wing', 'Hull', pct(v ? v.health : null), '', v ? v.health : null) + gauge('shield', 'Shields', pct(sh), '', sh) +
        gauge('vial', 'Hydrogen', pct(f('hydrogen_fuel')), '', f('hydrogen_fuel')) + gauge('star4', 'Quantum', pct(f('quantum_fuel')), '', f('quantum_fuel')) + gauge('max', 'Boost', pct(i && i.boost ? i.boost.reserves || 0 : null), '', i && i.boost ? i.boost.reserves || 0 : null);
    }
    function ship(v, frame, status) {
      if (!v) return `<div class="dship-none">${svg('wing')}<b>${status.state === 'connected' ? 'On foot' : esc(status.text || 'Waiting for the game')}</b><small>${status.state === 'connected' ? 'Your ship shows here once you sit in one.' : ''}</small></div>`;
      const a = (frame.actor && frame.actor.state) || {}, cm = (frame.weapons && frame.weapons.countermeasures) || [], left = (t) => { const c = cm.find((x) => x.type === t); return c ? n0(c.amount || 0) : ''; };
      const mm = v.master_mode && v.master_mode.mode, mode = [a.crew_role && api.words(a.crew_role), mm && (mm === 'SCM' ? 'SCM' : mm === 'NAVIGATION' ? 'NAV' : api.words(mm)), a.operator_mode && api.words(a.operator_mode)].filter(Boolean).join(' · ');
      const cmKey = (id, name, n) => `<button class="dcm" data-key="${id}"><span>${name}</span><b>${n || '—'}</b></button>`;
      return `<div class="dship-n"><small>${esc(v.manufacturer || '')}</small><b>${esc(v.name || v.class_name || 'Ship')}</b></div>${api.holo(v)}
        <div class="dmode">${esc(mode) || '—'}</div><div class="dcms">${cmKey('decoy', 'Decoy', left('DECOY'))}${cmKey('noise', 'Noise', left('NOISE'))}</div>`;
    }
    function strip(v) {
      const p = v && v.power, st = (v && v.flight && v.flight.state) || {}, x = (n, on, yes, no) => `<span class="${on == null ? '' : on ? 'on' : 'no'}">${n} <b>${on == null ? '—' : on ? yes : no}</b></span>`;
      const gear = st.gear ? st.gear === 'DEPLOYED' || st.gear === 'DEPLOYING' : v ? false : null;
      return x('PWR', p ? !!p.powerplants : null, 'ON', 'OFF') + x('ENG', p ? !!p.engines : null, 'ON', 'OFF') + x('GEAR', gear, 'DOWN', 'UP') + x('LIGHTS', v ? !!v.lights_on : null, 'ON', 'OFF');
    }
    // how many buttons fit: three across (more on a wide strip), as many rows as there's room for
    function room(el) { const w = el.clientWidth, h = el.clientHeight, cols = Math.max(3, Math.min(6, Math.floor(w / 185))); return { cols, rows: Math.max(2, Math.min(6, Math.floor((h + 8) / 92))) }; }
    function keys(el) {
      const g = el.querySelector('.dgrid'), fits = room(g), { cols } = fits, list = (buttons || []), mine = (fav || START).filter((id) => list.some((b) => b.id === id));
      const ids = edit ? [...mine, ...list.map((b) => b.id).filter((id) => !mine.includes(id))] : idsOf(group, list, fav), rows = Math.min(fits.rows, Math.max(3, Math.ceil(ids.length / cols))), per = cols * rows, pages = Math.max(1, Math.ceil(ids.length / per));
      at = Math.min(at, pages - 1);
      const now = JSON.stringify([group, at, edit, cols, rows, fav, buttons]); if (now === sig) return; sig = now;
      el.querySelector('.dtabs').innerHTML = GROUPS.map(([k, n]) => `<button data-g="${k}" class="${k === group ? 'on' : ''}">${k === 'fav' ? '★ ' : ''}${n}</button>`).join('');
      const on = el.querySelector('.dtabs .on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const cell = (id) => {
        const b = list.find((x) => x.id === id), name = `<b>${esc(b.label)}</b>`, i = mine.indexOf(id);
        if (edit) return `<div class="dkey edit ${i >= 0 ? 'mine' : ''}">${svg(ICON[id])}${name}<div class="ded">${i > 0 ? `<button data-mv="-1" data-id="${id}" aria-label="Move ${esc(b.label)} forward">‹</button>` : ''}<button data-star="${id}" aria-label="${i >= 0 ? 'Remove' : 'Add'} ${esc(b.label)}">${i >= 0 ? '★' : '☆'}</button>${i >= 0 && i < mine.length - 1 ? `<button data-mv="1" data-id="${id}" aria-label="Move ${esc(b.label)} back">›</button>` : ''}</div></div>`;
        return `<button class="dkey ${b.problem ? 'nokey' : ''}" data-key="${id}">${svg(ICON[id])}${name}<small>${esc(b.problem ? 'no key yet' : b.keyLabel)}</small></button>`;
      };
      g.style.gridTemplateColumns = `repeat(${cols}, 1fr)`; g.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
      g.innerHTML = !buttons ? `<div class="dempty"><b>Buttons are off</b>Switch them on in Dead Orbit: Settings › Game link › Buttons.</div>` : ids.length ? ids.slice(at * per, (at + 1) * per).map(cell).join('') : '<div class="dempty"><b>No favorites yet</b>Hold any button to add it here, or press Edit.</div>';
      el.querySelector('.dnav').innerHTML = `<button data-pg="-1" ${at ? '' : 'disabled'}>‹ Back</button><span>${at + 1} / ${pages}</span><button data-pg="1" ${at < pages - 1 ? '' : 'disabled'}>Next ›</button>${buttons && (group === 'fav' || edit) ? `<button data-edit class="${edit ? 'on' : ''}">${edit ? 'Done' : 'Edit'}</button>` : ''}`;
    }
    function say(text, bad) { note = [text, !!bad]; clearTimeout(noteT); noteT = setTimeout(() => { note = ['', false]; api.redraw(); }, 5000); const n = document.querySelector('.dnote'); if (n) { n.textContent = text; n.classList.toggle('bad', !!bad); } }
    function draw(el, d) {
      buttons = d.buttons; fav = d.favorites;
      if (!el.querySelector('.deck')) { sig = ''; el.innerHTML = '<div class="deck"><section class="dgauges"></section><section class="dship"></section><section class="dkeys"><div class="dtabs"></div><div class="dgrid"></div><div class="dnav"></div><div class="dnote" role="status"></div><div class="dstrip"></div></section></div>'; }
      const v = d.v, q = (s) => el.querySelector(s);
      api.patchHtml(q('.dgauges'), gauges(v, d.frame)); api.patchHtml(q('.dship'), ship(v, d.frame, d.status)); api.patchHtml(q('.dstrip'), strip(v));
      if (v) api.show3d(q('.dship'), 'deck', v);
      keys(el);
      const on = lit(v, d.frame); for (const b of el.querySelectorAll('.dkey[data-key]')) b.classList.toggle('lit', !!on[b.dataset.key]);
      if (q('.dnote').textContent !== note[0]) { q('.dnote').textContent = note[0]; q('.dnote').classList.toggle('bad', note[1]); }
    }
    function change(list, text) { fav = list; api.save(list); say(text); }
    const nameOf = (id) => ((buttons || []).find((b) => b.id === id) || { label: id }).label;
    const now = () => (fav || START).filter((id) => (buttons || []).some((b) => b.id === id));
    function star(id) { const l = now(); if (l.includes(id)) change(l.filter((x) => x !== id), nameOf(id) + ' is off your favorites.'); else change([...l, id], nameOf(id) + ' added to your favorites.'); api.redraw(); }
    // taps in the deck; true when one was handled here (else mfd.js presses the button)
    function tap(t) {
      const b = t.closest('button'); if (!b) return false;
      const d = b.dataset;
      if (d.g) { group = d.g; at = 0; edit = false; keep('mfd.deck', group); api.redraw(); return true; }
      if (d.pg) { at = Math.max(0, at + +d.pg); api.redraw(); return true; }
      if ('edit' in d) { edit = !edit; at = 0; api.redraw(); return true; }
      if (d.star) { star(d.star); return true; }
      if (d.mv) { const l = now(), i = l.indexOf(d.id), j = i + +d.mv; if (l[j]) { [l[i], l[j]] = [l[j], l[i]]; change(l, 'Moved ' + nameOf(d.id) + '.'); api.redraw(); } return true; }
      if (d.key && b.classList.contains('nokey')) { say(`${nameOf(d.key)} has no key in Star Citizen. Give it one in the game's Options › Keybindings and it works here too.`, true); return true; }
      return false;
    }
    return { draw, tap, star, say };
  }
  return { create, GROUPS, START, lit, idsOf, ICON };
})();
