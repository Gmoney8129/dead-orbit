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
  };

  const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const get = (name) => LIST[name] || LIST.Dark;

  const SET = ['--accent', '--accent-rgb', '--ok', '--urgent', '--panel', '--panel-edge', '--bg', '--panel-floor'];
  // Apply a theme (plus optional custom accent and panel opacity 0..1) to <body>.
  function apply(name, { accent = '', opacity = null } = {}) {
    const t = get(name), b = document.body.style;
    const acc = /^#[0-9a-f]{6}$/i.test(accent) ? accent : t[1];
    const [r, g, bl] = rgb(acc);
    const x = t[5] || {};
    b.setProperty('--accent', acc);
    b.setProperty('--accent-rgb', `${r}, ${g}, ${bl}`);
    b.setProperty('--ok', acc);
    b.setProperty('--urgent', x.urgent || '#ff8a00');
    b.setProperty('--panel', t[2]);
    b.setProperty('--panel-edge', accent ? `rgba(${r}, ${g}, ${bl}, 0.3)` : x.edge || `rgba(${r}, ${g}, ${bl}, 0.28)`);
    b.setProperty('--bg', t[4]);
    if (opacity == null) b.removeProperty('--panel-floor');
    else b.setProperty('--panel-floor', `rgba(5, 6, 10, ${(0.15 + opacity * 0.8).toFixed(2)})`);
    document.body.classList.remove(...[...document.body.classList].filter((c) => c.startsWith('theme-')));
    document.body.classList.add('theme-' + (LIST[name] ? name : 'Dark').toLowerCase().replace(/\s+/g, '-'));
    if (window.FX && FX.setNebula) FX.setNebula(t[3], t[4], [r, g, bl]);
  }

  // A small live preview for Settings.
  function preview(name) {
    const t = get(name), [r, g, b] = rgb(t[1]);
    const neb = t[3].map(([a, c, d]) => `rgb(${a},${c},${d})`);
    return `<span class="theme-prev" style="background:${t[4]}">
      <i style="background:${t[2].replace(/[\d.]+\)$/, '0.85)')};border:1px solid ${t[1]}"></i><i style="background:${t[2].replace(/[\d.]+\)$/, '0.85)')};border:1px solid ${t[1]}"></i><i style="background:${t[2].replace(/[\d.]+\)$/, '0.85)')};border:1px solid rgba(${r},${g},${b},0.5)"></i>
      <b style="background:${neb[0]}"></b></span>`;
  }

  return { LIST, names: () => Object.keys(LIST), get, apply, preview, rgb };
})();
