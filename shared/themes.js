// The colour themes (listed in look-options.js): the accent and panels (CSS variables set on
// <body>), the starfield's nebula clouds (FX) and the little preview in Settings.
// A custom accent from Settings overrides the theme's accent.
window.Themes = (() => {
  // name: [description, accent, panel rgba, nebula [[r,g,b] x3], background, extras]
  const LIST = LookOptions.THEMES;
  // Themes for people who donated: one Donor switch on the Crew Roster unlocks them all.
  const DONORS = LookOptions.DONOR_THEMES;
  const isDonor = (n) => DONORS.includes(n);

  const { rgb } = LookOptions;
  // Your own themes (Settings › Make your own): { name, accent, bg, panel, alpha, nebula, nebula2, edge, urgent, text }
  let CUSTOM = {};
  const mix = (c, k) => c.map((v) => Math.max(0, Math.min(255, Math.round(v * k))));
  function fromCustom(t) {
    const [pr, pg, pb] = rgb(t.panel), neb = rgb(t.nebula || t.accent), acc = rgb(t.accent);
    const x = { custom: true, text: t.text || '' };
    if (t.edge) x.edge = `rgba(${rgb(t.edge).join(', ')}, 0.42)`;
    if (t.urgent) x.urgent = t.urgent;
    return ['Your own theme', t.accent, `rgba(${pr}, ${pg}, ${pb}, ${t.alpha ?? 0.4})`, [mix(neb, 0.75), t.nebula2 ? mix(rgb(t.nebula2), 0.75) : mix(neb, 0.4), mix(acc, 0.35)], t.bg, x];
  }
  function setCustom(list) { CUSTOM = {}; for (const t of Array.isArray(list) ? list : []) if (t && t.name && !LIST[t.name]) CUSTOM[t.name] = fromCustom(t); }
  const get = (name) => LIST[name] || CUSTOM[name] || LIST.Dark;
  const known = (name) => !!(LIST[name] || CUSTOM[name]);
  // My Flow (for donors): your own colours, moving
  let mine = LookOptions.cleanFlow(null);
  function setFlow(f) { mine = LookOptions.cleanFlow(f); }
  const flowOf = (x) => (x.mine ? mine.colors : x.flow), lapOf = (x) => (x.mine ? mine.lap : x.lap || 16);

  // Rainbow RGB: the accent walks slowly round the colour wheel (no flashing); the other moving
  // themes walk through their own colours the same way. Moving is the point of it, so it moves
  // whenever the window can be seen (focused or not), and stops with Animations off or when
  // Windows reports the window hidden: minimized, or covered (e.g. by a full-screen game).
  const TICK = 300, LAP = 15e3; // Rainbow: once round every 15 s, 7 degrees a step
  let timer = 0, hue = 330, moves = null; // moves: { colors, lap } or null for the rainbow
  function wheel(h) { // evenly bright: blue and violet are lifted
    h = ((h % 360) + 360) % 360;
    const l = 0.6 + 0.12 * Math.max(0, Math.cos(((h - 250) * Math.PI) / 180)), a = Math.min(l, 1 - l);
    const f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
    return [f(0), f(8), f(4)];
  }
  function paintHue() {
    const b = document.body.style;
    const c = moves ? LookOptions.flowAt(moves.colors, hue / 360) : wheel(hue), c2 = moves ? LookOptions.flowAt(moves.colors, hue / 360 + 0.4) : wheel(hue + 130);
    b.setProperty('--accent', `rgb(${c.join(', ')})`);
    b.setProperty('--accent-rgb', c.join(', '));
    b.setProperty('--accent-2', `rgb(${c2.join(', ')})`);
    b.setProperty('--rb-x', `${Math.round((hue / 360) * 840)}px`); // slides the gradients (840px = two repeats of 420)
    if (window.ShipCursor && ShipCursor.tint) ShipCursor.tint(c.join(', '));
  }
  // ...and holds its colour while Star Citizen runs (Settings › Performance, "Go easy")
  const moving = () => !document.hidden && !document.body.classList.contains('no-motion') && !(window.Perf && Perf.game);
  function step() {
    if (!moving()) return;
    hue = (hue + (360 * TICK) / (moves ? moves.lap * 1000 : LAP)) % 360;
    // Without this every button with a hover fade would fade to the new colour each step,
    // which cost far more than the step itself (DPS tab: about 30% of a CPU core instead of 5%).
    const b = document.body;
    b.classList.add('rb-step');
    paintHue();
    void b.offsetWidth;
    b.classList.remove('rb-step');
  }
  function flow(on, m) {
    clearInterval(timer); timer = 0;
    if (m && JSON.stringify(m) !== JSON.stringify(moves)) hue = 0; // a new set of colours starts at its first
    moves = m || null;
    if (on) { paintHue(); timer = setInterval(step, TICK); step(); }
    else { document.body.style.removeProperty('--accent-2'); document.body.style.removeProperty('--rb-x'); }
  }
  const strip = (cols, deg = 90) => `linear-gradient(${deg}deg, ${[...cols, cols[0]].join(', ')})`; // starts and ends on one colour, so it repeats
  const RAINBOW = ['#ff4f7d', '#ff9f2e', '#ffe84a', '#46ff8e', '#2ee6ff', '#8a93ff', '#e06bff'];
  const plate = (m) => `linear-gradient(180deg, ${m[0]} 0%, ${m[1]} 28%, ${m[2]} 52%, ${m[3]} 70%, ${m[4]} 100%)`;
  const plateX = (m) => `linear-gradient(90deg, ${m[5]}, ${m[1]} 30%, ${m[0]} 50%, ${m[1]} 70%, ${m[5]})`;

  // Apply a theme (plus optional custom accent and panel opacity 0..1) to <body>.
  function apply(name, { accent = '', opacity = null } = {}) {
    const t = get(name), b = document.body.style, cl = document.body.classList;
    const x = t[5] || {};
    if (x.donor) accent = ''; // donor themes keep their own colours
    const acc = /^#[0-9a-f]{6}$/i.test(accent) ? accent : t[1];
    const [r, g, bl] = rgb(acc);
    b.setProperty('--accent', acc);
    b.setProperty('--accent-rgb', `${r}, ${g}, ${bl}`);
    b.setProperty('--ok', x.rainbow || x.flow ? '#3dffa8' : acc); // "all good" stays green
    b.setProperty('--urgent', x.urgent || '#ff8a00');
    b.setProperty('--panel', t[2]);
    b.setProperty('--panel-edge', accent ? `rgba(${r}, ${g}, ${bl}, 0.3)` : x.edge || `rgba(${r}, ${g}, ${bl}, 0.28)`);
    b.setProperty('--bg', t[4]);
    if (opacity == null) b.removeProperty('--panel-floor');
    else b.setProperty('--panel-floor', `rgba(5, 6, 10, ${(0.15 + opacity * 0.8).toFixed(2)})`);
    cl.remove(...[...cl].filter((c) => c.startsWith('theme-') || c.startsWith('tx-')));
    cl.add('theme-' + (LIST[name] ? name : CUSTOM[name] ? 'custom' : 'Dark').toLowerCase().replace(/\s+/g, '-'));
    // the donor themes' shared parts (styles.css): moving colours, polished metal
    if (x.rainbow || x.flow) { cl.add('tx-flow'); b.setProperty('--rb', strip(x.rainbow ? RAINBOW : flowOf(x))); } else b.removeProperty('--rb');
    if (x.holo) cl.add('tx-holo');
    if (x.metal) { cl.add('tx-metal'); b.setProperty('--gd', plate(x.metal)); b.setProperty('--gd-x', plateX(x.metal)); b.setProperty('--gd-1', x.metal[1]); b.setProperty('--gd-1-rgb', rgb(x.metal[1]).join(', ')); b.setProperty('--gd-0-rgb', rgb(x.metal[0]).join(', ')); }
    else for (const k of ['--gd', '--gd-x', '--gd-1', '--gd-1-rgb', '--gd-0-rgb']) b.removeProperty(k);
    if (x.text) b.setProperty('--text', x.text); else b.removeProperty('--text');
    let neb = t[3];
    if (x.mine) neb = [0, 1, 2].map((i) => mix(rgb(mine.colors[i % mine.colors.length]), 0.5));
    if (window.FX && FX.setNebula) FX.setNebula(neb, t[4], [r, g, bl]);
    flow(!!(x.rainbow || x.flow), x.flow ? { colors: flowOf(x), lap: lapOf(x) } : null);
  }

  // A small live preview for Settings.
  function preview(name) {
    const t = get(name), [r, g, b] = rgb(t[1]), x = t[5] || {};
    if (x.rainbow) return '<span class="theme-prev rb-prev"><i></i><i></i><i></i><b></b></span>';
    if (x.metal) return `<span class="theme-prev gd-prev" style="--g0:${x.metal[0]};--g1:${x.metal[1]};--gr:${rgb(x.metal[1]).join(',')};--ga:${t[1]};--gbg:${t[4]};--gp:${t[2].replace(/[\d.]+\)$/, '0.92)')}"><i></i><i></i><i></i><b></b></span>`;
    if (x.flow) return `<span class="theme-prev fl-prev" style="--fl:${strip(flowOf(x), 100)};--gbg:${t[4]}"><i></i><i></i><i></i><b></b></span>`;
    const neb = t[3].map(([a, c, d]) => `rgb(${a},${c},${d})`), p = t[2].replace(/[\d.]+\)$/, '0.85)'), e = x.edge || `rgba(${r},${g},${b},0.5)`;
    return `<span class="theme-prev" style="background:radial-gradient(circle at 15% 90%, ${neb[1]}, transparent 55%), ${t[4]}">
      <i style="background:${p};border:1px solid ${t[1]}"></i><i style="background:${p};border:1px solid ${t[1]}"></i><i style="background:${p};border:1px solid ${e}"></i>
      <b style="background:${neb[0]}"></b></span>`;
  }

  return { LIST, names: () => Object.keys(LIST), customNames: () => Object.keys(CUSTOM), get, known, setCustom, setFlow, apply, preview, rgb, DONORS, isDonor, wheel };
})();
