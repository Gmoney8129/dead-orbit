// Every colour theme in one place: the accent and panels (CSS variables set on
// <body>), the starfield's nebula clouds (FX) and the little preview in Settings.
// A custom accent from Settings overrides the theme's accent.
window.Themes = (() => {
  // name: [description, accent, panel rgba, nebula [[r,g,b] x3], background, extras]
  const LIST = {
    Dark: ['Deep space, cyan instruments', '#00e5ff', 'rgba(10, 30, 74, 0.34)', [[58, 31, 93], [10, 30, 74], [0, 70, 110]], '#05060a'],
    Nebula: ['Violet nebula glow', '#00e5ff', 'rgba(58, 31, 93, 0.38)', [[120, 50, 170], [58, 31, 93], [30, 60, 160]], '#07050d', { edge: 'rgba(190, 120, 255, 0.32)' }],
    Eclipse: ['Black sun, solar-orange corona', '#ff8a00', 'rgba(26, 26, 26, 0.55)', [[90, 40, 10], [40, 20, 30], [20, 20, 30]], '#030304', { urgent: '#ff5a1f' }],
    Aurora: ['Polar lights, green and teal', '#3dffa8', 'rgba(6, 42, 40, 0.42)', [[10, 90, 70], [10, 50, 80], [40, 20, 70]], '#030807'],
    Crimson: ['Red alert, battle stations', '#ff3355', 'rgba(52, 8, 18, 0.45)', [[110, 10, 30], [50, 10, 40], [30, 10, 20]], '#070304', { urgent: '#ffb02e' }],
    'Solar Gold': ['Gilded bridge, warm starlight', '#ffc83d', 'rgba(44, 32, 8, 0.45)', [[110, 80, 20], [60, 30, 10], [30, 20, 40]], '#070502'],
    Synthwave: ['Neon pink over a violet grid', '#ff4fd8', 'rgba(44, 10, 64, 0.44)', [[140, 30, 140], [60, 20, 120], [20, 40, 140]], '#08030c', { urgent: '#2ee6ff' }],
    'Deep Ocean': ['Abyssal blues, bioluminescent', '#27b4ff', 'rgba(4, 26, 60, 0.46)', [[0, 50, 110], [0, 80, 100], [10, 20, 60]], '#020509'],
    Toxic: ['Hazard lime, quarantine deck', '#b6ff2e', 'rgba(22, 36, 8, 0.46)', [[60, 100, 10], [20, 50, 20], [40, 40, 10]], '#040603'],
    Glacier: ['Ice-white instruments, cold blue', '#bfe9ff', 'rgba(30, 52, 74, 0.38)', [[60, 100, 140], [30, 50, 90], [80, 90, 120]], '#04070b'],
    Mars: ['Rust dust and red sky', '#ff6a3d', 'rgba(52, 20, 10, 0.46)', [[120, 40, 20], [70, 30, 20], [40, 15, 15]], '#080403'],
    Void: ['Monochrome, no colour at all', '#e6e6e6', 'rgba(30, 30, 32, 0.5)', [[40, 40, 44], [25, 25, 30], [55, 55, 60]], '#030303', { urgent: '#ffffff' }],
    Amethyst: ['Royal purple and silver', '#b388ff', 'rgba(40, 20, 70, 0.44)', [[90, 40, 150], [40, 20, 90], [70, 60, 110]], '#060409'],
    Ember: ['Glowing coals, deep red-orange', '#ff7a1a', 'rgba(48, 16, 6, 0.48)', [[130, 40, 0], [80, 20, 10], [40, 10, 10]], '#070302', { urgent: '#ffd23f' }],
    // For people who donated: an Administrator turns it on per person (users.setRainbow).
    'Rainbow RGB': ['Every colour, always moving', '#ff4f9a', 'rgba(16, 14, 34, 0.44)', [[130, 20, 80], [20, 90, 80], [50, 40, 160]], '#050509', { rainbow: true, donor: true, urgent: '#ff8a00', edge: 'rgba(255, 255, 255, 0.2)' }],
    'Donor Gold': ['Polished gold, for donors', '#ffcf4a', 'rgba(34, 25, 6, 0.5)', [[150, 105, 20], [95, 55, 10], [40, 28, 8]], '#060403', { gold: true, donor: true, urgent: '#ff7a1a', edge: 'rgba(255, 207, 74, 0.34)' }],
  };
  // Themes for people who donated: one Donor switch on the Crew Roster unlocks them all.
  const DONORS = Object.keys(LIST).filter((n) => LIST[n][5] && LIST[n][5].donor);
  const isDonor = (n) => DONORS.includes(n);

  const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  // Your own themes (Settings › Make your own): { name, accent, bg, panel, alpha, nebula }
  let CUSTOM = {};
  const mix = (c, k) => c.map((v) => Math.max(0, Math.min(255, Math.round(v * k))));
  function fromCustom(t) {
    const [pr, pg, pb] = rgb(t.panel), neb = rgb(t.nebula || t.accent), acc = rgb(t.accent);
    return ['Your own theme', t.accent, `rgba(${pr}, ${pg}, ${pb}, ${t.alpha ?? 0.4})`, [mix(neb, 0.75), mix(neb, 0.4), mix(acc, 0.35)], t.bg, { custom: true, text: t.text || '' }];
  }
  function setCustom(list) { CUSTOM = {}; for (const t of Array.isArray(list) ? list : []) if (t && t.name && !LIST[t.name]) CUSTOM[t.name] = fromCustom(t); }
  const get = (name) => LIST[name] || CUSTOM[name] || LIST.Dark;
  const known = (name) => !!(LIST[name] || CUSTOM[name]);

  const SET = ['--accent', '--accent-rgb', '--ok', '--urgent', '--panel', '--panel-edge', '--bg', '--panel-floor'];
  // Rainbow RGB: the accent walks slowly round the colour wheel (no flashing). Moving is the
  // point of it, so it moves whenever the window can be seen (focused or not), and stops with
  // Animations off or when Windows reports the window hidden: minimized, or covered (e.g. by
  // a full-screen game).
  const TICK = 300, LAP = 15e3; // once round the rainbow every 15 s, 7 degrees a step
  let timer = 0, hue = 330;
  function wheel(h) { // evenly bright: blue and violet are lifted
    h = ((h % 360) + 360) % 360;
    const l = 0.6 + 0.12 * Math.max(0, Math.cos(((h - 250) * Math.PI) / 180)), a = Math.min(l, 1 - l);
    const f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
    return [f(0), f(8), f(4)];
  }
  function paintHue() {
    const b = document.body.style, c = wheel(hue), c2 = wheel(hue + 130);
    b.setProperty('--accent', `rgb(${c.join(', ')})`);
    b.setProperty('--accent-rgb', c.join(', '));
    b.setProperty('--accent-2', `rgb(${c2.join(', ')})`);
    b.setProperty('--rb-x', `${Math.round((hue / 360) * 840)}px`); // slides the gradients (840px = two repeats of 420)
    if (window.ShipCursor && ShipCursor.tint) ShipCursor.tint(c.join(', '));
  }
  const moving = () => !document.hidden && !document.body.classList.contains('no-motion');
  function step() {
    if (!moving()) return;
    hue = (hue + (360 * TICK) / LAP) % 360;
    // Without this every button with a hover fade would fade to the new colour each step,
    // which cost far more than the step itself (DPS tab: about 30% of a CPU core instead of 5%).
    const b = document.body;
    b.classList.add('rb-step');
    paintHue();
    void b.offsetWidth;
    b.classList.remove('rb-step');
  }
  function rainbow(on) {
    clearInterval(timer); timer = 0;
    if (on) { paintHue(); timer = setInterval(step, TICK); step(); }
    else { document.body.style.removeProperty('--accent-2'); document.body.style.removeProperty('--rb-x'); }
  }

  // Apply a theme (plus optional custom accent and panel opacity 0..1) to <body>.
  function apply(name, { accent = '', opacity = null } = {}) {
    const t = get(name), b = document.body.style;
    const x = t[5] || {};
    if (x.donor) accent = ''; // donor themes keep their own colours
    const acc = /^#[0-9a-f]{6}$/i.test(accent) ? accent : t[1];
    const [r, g, bl] = rgb(acc);
    b.setProperty('--accent', acc);
    b.setProperty('--accent-rgb', `${r}, ${g}, ${bl}`);
    b.setProperty('--ok', x.rainbow ? '#3dffa8' : acc); // "all good" stays green
    b.setProperty('--urgent', x.urgent || '#ff8a00');
    b.setProperty('--panel', t[2]);
    b.setProperty('--panel-edge', accent ? `rgba(${r}, ${g}, ${bl}, 0.3)` : x.edge || `rgba(${r}, ${g}, ${bl}, 0.28)`);
    b.setProperty('--bg', t[4]);
    if (opacity == null) b.removeProperty('--panel-floor');
    else b.setProperty('--panel-floor', `rgba(5, 6, 10, ${(0.15 + opacity * 0.8).toFixed(2)})`);
    document.body.classList.remove(...[...document.body.classList].filter((c) => c.startsWith('theme-')));
    document.body.classList.add('theme-' + (LIST[name] ? name : CUSTOM[name] ? 'custom' : 'Dark').toLowerCase().replace(/\s+/g, '-'));
    if (x.text) b.setProperty('--text', x.text); else b.removeProperty('--text');
    if (window.FX && FX.setNebula) FX.setNebula(t[3], t[4], [r, g, bl]);
    rainbow(!!x.rainbow);
  }

  // A small live preview for Settings.
  function preview(name) {
    const t = get(name), [r, g, b] = rgb(t[1]);
    if (t[5] && t[5].rainbow) return '<span class="theme-prev rb-prev"><i></i><i></i><i></i><b></b></span>';
    if (t[5] && t[5].gold) return '<span class="theme-prev gd-prev"><i></i><i></i><i></i><b></b></span>';
    const neb = t[3].map(([a, c, d]) => `rgb(${a},${c},${d})`);
    return `<span class="theme-prev" style="background:${t[4]}">
      <i style="background:${t[2].replace(/[\d.]+\)$/, '0.85)')};border:1px solid ${t[1]}"></i><i style="background:${t[2].replace(/[\d.]+\)$/, '0.85)')};border:1px solid ${t[1]}"></i><i style="background:${t[2].replace(/[\d.]+\)$/, '0.85)')};border:1px solid rgba(${r},${g},${b},0.5)"></i>
      <b style="background:${neb[0]}"></b></span>`;
  }

  return { LIST, names: () => Object.keys(LIST), customNames: () => Object.keys(CUSTOM), get, known, setCustom, apply, preview, rgb, DONORS, isDonor, wheel };
})();
