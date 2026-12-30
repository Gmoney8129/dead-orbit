// The Screens page (window.MfdScreens): several small cockpit screens side by side, like the ones in a
// ship. Each has its own page, changed with its arrows or by tapping its name; the choice is kept on this
// device. What is on a screen is made by mfd.js and onfoot.js, so a reading is the same everywhere.
window.MfdScreens = (() => {
  'use strict';
  const START = ['ship', 'power', 'assist', 'weapons'], MAX = 4;
  // the flight computer's switches: name, what the game calls it, the button that flips it
  const ASSIST = [['Coupled', 'coupled', 'decoupled'], ['ESP', 'esp', 'esp'], ['Gravity compensation', 'gravity_compensation', 'gravcomp'], ['Wind compensation', 'wind_compensation', 'windcomp'], ['Stability', 'stability', 'stability'], ['G-Safe', 'g_safe', ''],
    ['Speed limiter', 'speed_limiter', 'speedlimit'], ['Cruise mode', 'cruise_mode', 'cruise'], ['Proximity assist', 'proximity_assist', 'proxassist'], ['IFCS core', 'core', 'ifcscore']];
  const AIM = [['Gimbals locked', 'gimbals_locked', 'gimbal'], ['Staggered fire', 'staggered_fire', 'stagger'], ['Precision lines', 'precision_lines', 'pip_lines'], ['Fading pips', 'fading_pips', 'pip_fade'], ['One pip per weapon', 'single_pips', 'pip_single'], ['Lag pips', 'lag_pips', 'pip_lag']];

  // api: esc, pct, n0, words, val, bar, kb, keyOf(id), pages: { id: [name, (d) => html, (el, d) => after] }
  function create(api) {
    const { esc } = api, ids = Object.keys(api.pages);
    let on = START.slice(); try { const l = JSON.parse(localStorage.getItem('mfd.screens') || 'null'); if (Array.isArray(l)) on = clean(l, ids); } catch {}
    let menu = -1;
    const keep = () => { try { localStorage.setItem('mfd.screens', JSON.stringify(on)); } catch {} };
    // a screen shows a page nothing else shows: picking one that is up swaps the two
    function pick(i, id) { const j = on.indexOf(id); if (j >= 0 && j !== i) on[j] = on[i]; on[i] = id; menu = -1; keep(); }
    function step(i, by) { let n = ids.indexOf(on[i]); do n = (n + by + ids.length) % ids.length; while (on.includes(ids[n]) && ids[n] !== on[i]); on[i] = ids[n]; menu = -1; keep(); }
    function strip(d) {
      const v = d.v, i = (v && v.flight && v.flight.instruments) || null, r = d.r || {}, x = (name, val, unit, f) => `<div class="sg ${f == null ? '' : f < 0.15 ? 'bad' : f < 0.35 ? 'warn' : ''}"><span>${name}</span><b>${val}${unit ? `<small>${unit}</small>` : ''}</b>${f === undefined ? '' : `<i><u style="width:${f == null ? 0 : Math.round(Math.max(0, Math.min(1, f)) * 100)}%"></u></i>`}</div>`;
      const f = (k) => (i ? i[k] || 0 : null), sh = v ? api.shieldLevel(v) : null, b = i ? (i.boost && i.boost.reserves) || 0 : null;
      return x('Speed', i ? api.n0(i.speed || 0) : '—', 'm/s') + x('Heading', r.heading == null ? '—' : String(Math.round(r.heading) % 360).padStart(3, '0') + '°', '') + x('Above ground', r.ground == null ? '—' : api.n0(r.ground), r.ground == null ? '' : 'm') +
        x('Hull', api.pct(v ? v.health : null), '', v ? v.health : null) + x('Shields', api.pct(sh), '', sh) + x('Boost', api.pct(b), '', b) + x('Hydrogen', api.pct(f('hydrogen_fuel')), '', f('hydrogen_fuel')) + x('Quantum', api.pct(f('quantum_fuel')), '', f('quantum_fuel'));
    }
    function html(d) {
      return `<div class="scr"><div class="scr-top">${strip(d)}</div><div class="scr-row">${on.map((id, i) => `<section class="mfdp" data-scr="${i}"><div class="mfdp-in" data-of="${id}">${menu === i ? `<div class="mfdp-menu">${ids.map((k) => `<button type="button" data-pick="${k}" class="${k === id ? 'on' : on.includes(k) ? 'up' : ''}">${esc(api.pages[k][0])}</button>`).join('')}</div>` : api.pages[id][1](d)}</div>
        <div class="mfdp-bar"><button type="button" data-step="-1" aria-label="Back">‹</button><button type="button" data-menu class="mfdp-n">${esc(api.pages[id][0])}</button><button type="button" data-step="1" aria-label="Next">›</button></div></section>`).join('')}</div><div class="keynote ${api.note()[1] ? 'bad' : ''}">${esc(api.note()[0])}</div></div>`;
    }
    function after(root, d) { on.forEach((id, i) => { const f = api.pages[id][2]; if (f && menu !== i) f(root.querySelector(`[data-scr="${i}"]`), d); }); }
    // a tap on a screen's own buttons; true when it was one
    function tap(t) {
      const b = t.closest('button'), s = t.closest('[data-scr]'); if (!b || !s) return false;
      const i = +s.dataset.scr, d = b.dataset;
      if (d.step) { step(i, +d.step); return true; }
      if ('menu' in d) { menu = menu === i ? -1 : i; return true; }
      if (d.pick) { pick(i, d.pick); return true; }
      return false;
    }
    return { html, after, tap, on: () => on.slice(), pick, step };
  }
  const clean = (list, ids) => { const out = [...new Set(list.filter((x) => ids.includes(x)))].slice(0, MAX); for (const x of [...START, ...ids]) if (out.length < MAX && ids.includes(x) && !out.includes(x)) out.push(x); return out; };
  // rows of switches: on, off or not on this ship; a button when it has a key
  const state = (x) => (x == null ? null : typeof x === 'object' ? (x.enabled ? !!x.active : null) : !!x);
  function switches(rows, set, api, plain) {
    return `<div class="sws">${rows.map(([name, k, id]) => {
      const s = !set ? null : plain ? !!set[k] : state(set[k]), b = id && api.keyOf(id), key = b && !b.problem;
      return `<${key ? `button type="button" data-key="${id}"` : 'div'} class="sw ${s ? 'on' : s == null ? 'na' : ''}"><span>${name}</span>${key ? `<small>${api.esc(b.keyLabel)}</small>` : ''}<b>${s == null ? '—' : s ? 'On' : 'Off'}</b></${key ? 'button' : 'div'}>`;
    }).join('')}</div>`;
  }
  return { create, clean, switches, state, ASSIST, AIM, START };
})();
