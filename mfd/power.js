// The Power page (window.MfdPower): pips you tap to the height you want, the switches of the ship's
// systems and, on a ship with shield sides, which side gets more. Everything is a key press in the game.
// Each bar is as tall as this ship's own (src/core/ship-pips.js, with its stock parts); the top one is the
// game's own "max" key, so it is right with other parts too. The game never says how many pips are set: a bar
// shows what was set from here, and goes blank when that can't be known (another ship, a reset, a failed press).
// The game has pip keys for weapons, engines and shields only; the other systems are listed with their pips.
window.MfdPower = (() => {
  'use strict';
  const PIPS = [['Weapons', 'wpn', 'pw_weapons', 'weapons'], ['Engines', 'eng', 'pw_thrusters', 'engines'], ['Shields', 'shd', 'pw_shields', 'shield_generators']];
  // [its reading, name, the button that switches it]; no button: the game has no key for it
  const SYSTEMS = [['powerplants', 'Power plants', 'power'], ['weapons', 'Weapons', 'pw_weapons'], ['engines', 'Engines', 'pw_thrusters'], ['shield_generators', 'Shield generators', 'pw_shields'],
    ['shield_emitters', 'Shield emitters'], ['coolers', 'Coolers'], ['sensors', 'Sensors'], ['life_support', 'Life support'], ['gravity_generators', 'Gravity']];
  // the sides as the readings list them
  const SIDES = [['front', 'Front'], ['back', 'Back'], ['left', 'Left'], ['right', 'Right']];
  const TOP = 8; // the bars' height on a ship we have no data for
  // the ship's warning lights that belong to a place on it: amber for a warning, red for failing
  const TROUBLE = [['pwr', 'Power plant'], ['wpn', 'Weapons'], ['thr', 'Engines'], ['shld', 'Shield generators'], ['cool', 'Coolers'], ['qdrv', 'Quantum drive'], ['radr', 'Radar']];
  const trouble = (x) => (/MAJOR/.test(x || '') ? 'bad' : /MINOR/.test(x || '') ? 'warn' : '');
  // what is wrong, in words, under the 3D ship
  const illHtml = (v) => { const l = (v && v.lights) || {}, now = TROUBLE.map(([k, n]) => [n, trouble(l[k])]).filter((x) => x[1]); return now.length ? `<div class="ills">${now.map(([n, t]) => `<span class="${t}">${n}: ${t === 'bad' ? 'failing' : 'warning'}</span>`).join('')}</div>` : ''; };

  // api: esc, pct, kb, keyOf(id), tile, note()
  function create(api) {
    const { esc, pct, kb, tile } = api;
    let ship = '', fit = null, set = {};
    const fits = new Map(), idOf = (v) => (v && (v.class_name || v.name)) || ''; // set from here: { wpn: 4 | 'max' }
    const ok = (id) => { const b = api.keyOf(id); return !!(b && !b.problem); };
    const pipsOk = (k) => ok(k + '_min') && ok(k + '_up');
    // a press that went through: what the bars know now
    // what one press after another adds: [2, 1, 1] is 4 pips in 3 presses (a part can need 2 at once)
    const blocks = (k) => { if (!fit) return Array(TOP).fill(1); const c = fit.cols.find((x) => x.k === k); return c ? c.blocks : []; };
    const sum = (l, n = l.length) => l.slice(0, n).reduce((a, b) => a + b, 0);
    function pressed(id, r, pips) {
      const m = /^(wpn|eng|shd)_(up|down|max|min)$/.exec(id);
      if (pips != null) { set[id] = r.ok ? pips : null; return; }
      if (id === 'pw_reset') { if (r.ok) set = {}; return; }
      if (!m || !r.ok) return;
      const [, k, what] = m, now = set[k];
      set[k] = what === 'max' ? 'max' : what === 'min' ? 0 : now == null || now === 'max' ? null : Math.max(0, Math.min(blocks(k).length, now + (what === 'up' ? 1 : -1)));
    }
    function seen(v) { const id = idOf(v); if (id !== ship) { ship = id; set = {}; } fit = fits.get(id) || null; }
    // the ship's own pips, when the page has them
    function layout(v, x) { if (x && x.cols && x.cols.length) fits.set(idOf(v), x); }
    const state = (p, k) => (p ? !!p[k] : null), word = (on) => (on == null ? '—' : on ? 'On' : 'Off');
    function column([name, k, sw, sys], p) {
      const on = state(p, sys), n = set[k], can = pipsOk(k), bl = blocks(k), top = bl.length;
      if (!top) return `<div class="pcol"><div class="pipname">${name}</div><div class="none">None on this ship.</div></div>`;
      let bars = ''; for (let i = top; i >= 1; i--) { const max = i === top && ok(k + '_max'); bars += `<button type="button" ${max ? `data-key="${k}_max"` : `data-pips="${k}:${i}"`} ${max || can ? '' : 'disabled'} class="${n === 'max' || (n != null && i <= n) ? 'on' : ''}" style="flex-grow:${bl[i - 1]}" aria-label="${name}: ${max ? 'max' : sum(bl, i)}"></button>`; }
      return `<div class="pcol"><div class="pipname">${name}</div><div class="pipstate ${on ? 'on' : on === false ? 'off' : ''}">${word(on)}</div>
        <div class="pbar ${n == null ? 'blank' : ''}">${bars}</div><div class="pnum">${n == null ? (fit ? `Up to ${sum(bl)}` : 'Tap a height') : n === 'max' || n >= top ? (fit ? `Max (${sum(bl)})` : 'Max') : (fit ? `${sum(bl, n)} of ${sum(bl)}` : n + (n === 1 ? ' pip' : ' pips'))}</div>
        <div class="ppair">${kb(k + '_down', '−', 'minus')}${kb(k + '_up', '+', 'plus')}</div><div class="ppair">${kb(k + '_min', 'Min')}${kb(k + '_max', 'Max')}</div>${kb(sw, 'On / off')}</div>`;
    }
    const pips = (v) => { seen(v); const p = v && v.power; return `<div class="pcols">${PIPS.map((x) => column(x, p)).join('')}</div>${others()}`; };
    // the systems the game has no pip keys for: how many each takes, to set on the ship's own screen
    function others() {
      const l = fit ? fit.cols.filter((x) => !x.k) : [];
      if (!l.length) return '';
      return `<div class="poth">${l.map((x) => `<div><span>${esc(x.name)}</span><i>${x.blocks.map((b) => `<u style="flex-grow:${b}"></u>`).join('')}</i><b>${sum(x.blocks)}</b></div>`).join('')}</div><div class="none">${esc(fit.ship)} makes ${fit.total} pips with its stock parts. Star Citizen has pip keys only for weapons, engines and shields: set the ones above on the ship’s own power screen.</div>`;
    }
    // faces: how many sides the ship's shield has (0 not known); list: how strong each is
    function sides(v, faces, list) {
      if (!v || !v.shields) return '<div class="none">No shields on this ship.</div>';
      const quad = faces === 4 || (faces !== 1 && list.length === 4);
      if (!quad) return `<div class="none">${faces === 1 || list.length === 1 ? 'This ship has one shield bubble: it has no sides to favor.' : 'This ship\'s shield sides aren\'t known yet.'}</div>`;
      const none = !SIDES.some(([k]) => ok('shf_' + k));
      const one = ([k, name], i) => { const f = list[i], b = ok('shf_' + k); return `<button type="button" class="pside ${k} ${f == null ? '' : f < 0.15 ? 'bad' : f < 0.4 ? 'warn' : ''}" data-key="shf_${k}" ${b ? '' : 'disabled'} style="--f:${Math.round(Math.max(0, Math.min(1, f || 0)) * 100)}%"><span>${name}</span><b>${pct(f)}</b><small>${b ? 'Tap for more' : 'no key'}</small></button>`; };
      return `<div class="psides">${SIDES.map(one).join('')}<button type="button" class="pside mid" data-key="shf_reset" ${ok('shf_reset') ? '' : 'disabled'}><span>Even out</span><small>${ok('shf_reset') ? esc(api.keyOf('shf_reset').keyLabel) : 'no key'}</small></button></div>` +
        (none ? '<div class="none">Star Citizen has these controls but gives them no key. In its Options › Keybindings › Flight - Shields, give “Shield raise level” front, back, left, right and “Shield reset levels” a key each. Free ones: Right Alt with Num 8, 2, 4, 6 and 5. They work here right after.</div>' : '');
    }
    function systems(v) {
      const p = v && v.power;
      return `<div class="sws">${SYSTEMS.map(([k, name, id]) => { const on = state(p, k), key = id && ok(id); return `<${key ? `button type="button" data-key="${id}"` : 'div'} class="sw ${on ? 'on' : on == null ? 'na' : ''}"><span>${name}</span>${key ? `<small>${esc(api.keyOf(id).keyLabel)}</small>` : ''}<b>${word(on)}</b></${key ? 'button' : 'div'}>`; }).join('')}</div>`;
    }
    function html(v, faces, list) {
      const [note, bad] = api.note(), off = !api.keyOf('power');
      return `<div class="pw">${tile('Power pips', pips(v) + `<div class="row-keys">${kb('pw_reset', 'Reset pips')}${kb('thr_down', 'Throttle −')}${kb('thr_up', 'Throttle +')}</div>`, 'pw-a')}
        ${tile('Shield sides', sides(v, faces, list), 'pw-b')}
        ${tile('Systems', systems(v) + `<div class="row-keys">${kb('flightready')}${kb('cool_down')}${kb('cool_up')}</div><div class="none">The ones without a key here can only be switched on the ship's own engineering screen.</div>`, 'pw-c')}
        <div class="keynote pw-n ${bad ? 'bad' : ''}">${esc(note || (off ? 'Buttons are off: switch them on in Dead Orbit › Settings › Game link to change power from here.' : 'The game doesn\'t say how many pips you have, so the bars show what you set here.'))}</div></div>`;
    }
    return { html, layout, pips, sides, systems, pressed, set: () => ({ ...set }) };
  }
  return { create, SYSTEMS, SIDES, TOP, TROUBLE, trouble, illHtml };
})();
