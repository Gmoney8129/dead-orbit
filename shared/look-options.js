// Every look you can pick, in one list: the themes, the Style Studio options (Settings), the fonts,
// starship paints and weapons, profile card looks, the ready-made looks, and which of them are for
// people who donated. The pages load this as window.LookOptions; the core (src/logic/look/look.js,
// src/logic/profiles/profiles.js, src/logic/users/users.js) requires it, so there is one list to change.
(function (root, make) { const o = make(); if (typeof module === 'object' && module.exports) module.exports = o; else root.LookOptions = o; })(typeof window !== 'undefined' ? window : globalThis, () => {
  'use strict';
  // name: [description, accent, panel rgba, nebula [[r,g,b] x3], background, extras]
  // extras: g = group, edge = panel border, urgent = alert colour, text, donor; and for donor themes
  // flow = the colours the accent walks through (lap = seconds for one round), metal = a polished-metal look
  const T = (g, desc, acc, panel, neb, bg, x = {}) => [desc, acc, `rgba(${panel})`, neb, bg, { g, ...x }];
  const THEMES = {
    // the basic colours, for everyone
    Red: T('warm', 'Plain red', '#ff4646', '64, 14, 18, 0.44', [[90, 18, 24], [50, 10, 16], [70, 24, 24]], '#080304', { urgent: '#ffb12e' }),
    Blue: T('blue', 'Plain blue', '#3d8bff', '12, 28, 70, 0.44', [[18, 44, 110], [12, 24, 70], [20, 54, 100]], '#03060c'),
    Yellow: T('warm', 'Plain yellow', '#ffd83d', '54, 46, 12, 0.44', [[86, 72, 16], [50, 40, 10], [70, 58, 20]], '#070603', { urgent: '#ff7a1a' }),
    Green: T('green', 'Plain green', '#3ddc6e', '12, 50, 26, 0.44', [[16, 76, 36], [10, 44, 24], [22, 64, 40]], '#030805'),
    // blues
    Dark: T('blue', 'Deep space, cyan instruments', '#00e5ff', '10, 30, 74, 0.34', [[58, 31, 93], [10, 30, 74], [0, 70, 110]], '#05060a'),
    'Deep Ocean': T('blue', 'Abyssal blues, bioluminescent', '#27b4ff', '4, 26, 60, 0.46', [[0, 50, 110], [0, 80, 100], [10, 20, 60]], '#020509'),
    Glacier: T('blue', 'Ice-white instruments, cold blue', '#bfe9ff', '30, 52, 74, 0.38', [[60, 100, 140], [30, 50, 90], [80, 90, 120]], '#04070b'),
    Sapphire: T('blue', 'Cut-gem blue, bright and clear', '#4d8dff', '10, 24, 78, 0.46', [[20, 50, 150], [20, 20, 90], [40, 80, 160]], '#03050d'),
    Skyline: T('blue', 'High-altitude blue at dusk', '#7cc7ff', '18, 40, 76, 0.42', [[50, 90, 150], [90, 60, 110], [20, 40, 90]], '#04070d', { urgent: '#ff9a6b' }),
    Lagoon: T('blue', 'Tropical teal over dark water', '#1fe0d0', '4, 44, 52, 0.44', [[0, 90, 95], [0, 50, 90], [10, 70, 60]], '#020808'),
    Pulsar: T('blue', 'Electric white-blue beams', '#7df9ff', '14, 34, 60, 0.4', [[30, 90, 130], [60, 40, 130], [20, 60, 90]], '#03060b', { urgent: '#ff4f9a' }),
    Midnight: T('blue', 'Indigo dark, for late nights', '#6f7dff', '16, 18, 58, 0.48', [[30, 30, 110], [20, 20, 70], [50, 30, 100]], '#03030a'),
    // greens
    Aurora: T('green', 'Polar lights, green and teal', '#3dffa8', '6, 42, 40, 0.42', [[10, 90, 70], [10, 50, 80], [40, 20, 70]], '#030807'),
    Toxic: T('green', 'Hazard lime, quarantine deck', '#b6ff2e', '22, 36, 8, 0.46', [[60, 100, 10], [20, 50, 20], [40, 40, 10]], '#040603'),
    Emerald: T('green', 'Rich jewel green', '#18d17c', '4, 40, 26, 0.48', [[0, 90, 50], [0, 50, 45], [20, 60, 20]], '#020705', { urgent: '#ffc83d' }),
    Mint: T('green', 'Soft and fresh', '#9dffd6', '20, 50, 46, 0.38', [[50, 110, 95], [30, 70, 80], [60, 80, 90]], '#040908'),
    Jungle: T('green', 'Under the canopy', '#59d66b', '14, 38, 14, 0.48', [[30, 80, 20], [50, 60, 10], [10, 50, 30]], '#030603', { urgent: '#ffa53d' }),
    Phosphor: T('green', 'An old green terminal', '#4dff6a', '2, 22, 6, 0.6', [[0, 40, 10], [0, 26, 8], [0, 34, 14]], '#000400', { text: '#c9ffd2', urgent: '#e6ff4d' }),
    'Field Ops': T('green', 'Olive drab and brass', '#b9c46a', '34, 38, 18, 0.5', [[60, 66, 26], [40, 40, 20], [50, 44, 24]], '#050604', { urgent: '#ff7a3d' }),
    // reds, oranges and golds
    Eclipse: T('warm', 'Black sun, solar-orange corona', '#ff8a00', '26, 26, 26, 0.55', [[90, 40, 10], [40, 20, 30], [20, 20, 30]], '#030304', { urgent: '#ff5a1f' }),
    Crimson: T('warm', 'Red alert, battle stations', '#ff3355', '52, 8, 18, 0.45', [[110, 10, 30], [50, 10, 40], [30, 10, 20]], '#070304', { urgent: '#ffb02e' }),
    'Solar Gold': T('warm', 'Gilded bridge, warm starlight', '#ffc83d', '44, 32, 8, 0.45', [[110, 80, 20], [60, 30, 10], [30, 20, 40]], '#070502'),
    Mars: T('warm', 'Rust dust and red sky', '#ff6a3d', '52, 20, 10, 0.46', [[120, 40, 20], [70, 30, 20], [40, 15, 15]], '#080403'),
    Ember: T('warm', 'Glowing coals, deep red-orange', '#ff7a1a', '48, 16, 6, 0.48', [[130, 40, 0], [80, 20, 10], [40, 10, 10]], '#070302', { urgent: '#ffd23f' }),
    'Red Giant': T('warm', 'A swollen, dying star', '#ff5e3a', '56, 14, 14, 0.46', [[150, 40, 20], [90, 20, 30], [60, 30, 10]], '#080302', { urgent: '#ffd23f' }),
    Sunset: T('warm', 'Peach sky over violet hills', '#ff9068', '54, 22, 48, 0.44', [[150, 60, 50], [90, 30, 90], [40, 20, 80]], '#080409', { urgent: '#ffe066' }),
    'Solar Flare': T('warm', 'White-hot amber', '#ffae00', '50, 26, 2, 0.46', [[150, 80, 0], [110, 40, 0], [60, 20, 20]], '#070401', { urgent: '#ff4d2e' }),
    Ruby: T('warm', 'Polished ruby red', '#ff2e63', '50, 6, 26, 0.48', [[130, 0, 50], [70, 0, 50], [50, 10, 30]], '#070205', { urgent: '#ffb02e' }),
    Copper: T('warm', 'Brushed copper and dark wood', '#e09a5a', '44, 26, 16, 0.5', [[100, 56, 26], [60, 34, 20], [40, 30, 34]], '#060403'),
    Hazard: T('warm', 'Warning yellow on black', '#ffd400', '24, 22, 4, 0.6', [[60, 50, 0], [30, 26, 4], [40, 30, 10]], '#040400', { urgent: '#ff5a1f' }),
    Dunes: T('warm', 'Sand, canvas and a low sun', '#e8c48a', '48, 38, 22, 0.46', [[110, 84, 46], [70, 46, 30], [60, 60, 70]], '#070604'),
    // purples and pinks
    Nebula: T('pink', 'Violet nebula glow', '#00e5ff', '58, 31, 93, 0.38', [[120, 50, 170], [58, 31, 93], [30, 60, 160]], '#07050d', { edge: 'rgba(190, 120, 255, 0.32)' }),
    Synthwave: T('pink', 'Neon pink over a violet grid', '#ff4fd8', '44, 10, 64, 0.44', [[140, 30, 140], [60, 20, 120], [20, 40, 140]], '#08030c', { urgent: '#2ee6ff' }),
    Amethyst: T('pink', 'Royal purple and silver', '#b388ff', '40, 20, 70, 0.44', [[90, 40, 150], [40, 20, 90], [70, 60, 110]], '#060409'),
    Ultraviolet: T('pink', 'Black light', '#8b5cff', '28, 8, 72, 0.5', [[80, 20, 180], [40, 0, 110], [100, 20, 140]], '#05020c', { urgent: '#c6ff3d' }),
    Orchid: T('pink', 'Bright petals in the dark', '#e07bff', '50, 16, 62, 0.44', [[130, 50, 150], [80, 30, 110], [50, 40, 120]], '#070309'),
    'Cotton Candy': T('pink', 'Pink with baby blue', '#ff9ee0', '40, 34, 84, 0.42', [[150, 70, 130], [50, 90, 160], [90, 60, 140]], '#07060e', { edge: 'rgba(140, 210, 255, 0.36)', urgent: '#7cd8ff' }),
    'Cherry Blossom': T('pink', 'Soft petals, quiet garden', '#ffb7cf', '58, 28, 44, 0.42', [[130, 70, 95], [70, 40, 70], [60, 70, 60]], '#080508', { urgent: '#ff7a7a' }),
    'Neon Nights': T('pink', 'Cyan signs, magenta rain', '#00f0ff', '58, 4, 56, 0.46', [[150, 0, 120], [20, 20, 130], [0, 90, 120]], '#08020a', { edge: 'rgba(255, 43, 214, 0.42)', urgent: '#ff2bd6' }),
    Plum: T('pink', 'Deep and muted', '#d08bc4', '46, 20, 48, 0.48', [[90, 40, 90], [50, 24, 66], [70, 40, 60]], '#060306'),
    'Dark Matter': T('pink', 'Barely there violet', '#7a6cff', '14, 10, 30, 0.62', [[30, 20, 70], [16, 10, 40], [24, 20, 56]], '#010103'),
    // calm and plain
    Void: T('calm', 'Monochrome, no colour at all', '#e6e6e6', '30, 30, 32, 0.5', [[40, 40, 44], [25, 25, 30], [55, 55, 60]], '#030303', { urgent: '#ffffff' }),
    Graphite: T('calm', 'Neutral grey-blue, easy to live with', '#a8b8cc', '32, 36, 44, 0.54', [[44, 50, 62], [30, 34, 44], [50, 52, 60]], '#050608'),
    Slate: T('calm', 'Weathered blue-grey', '#7fb0c8', '26, 38, 48, 0.52', [[40, 66, 84], [28, 42, 58], [50, 60, 70]], '#040608'),
    Moonlight: T('calm', 'Silver light on a clear night', '#dfe6ff', '34, 38, 62, 0.44', [[70, 76, 120], [40, 44, 80], [80, 84, 100]], '#050610'),
    Coffee: T('calm', 'Warm browns, low glare', '#d0a77c', '42, 30, 22, 0.54', [[70, 48, 32], [48, 34, 26], [58, 46, 40]], '#060504'),
    Blackout: T('calm', 'True black, made for OLED screens', '#58b8d0', '0, 0, 0, 0.8', [[0, 0, 0], [0, 0, 0], [0, 0, 0]], '#000000', { edge: 'rgba(88, 184, 208, 0.3)' }),
    'High Contrast': T('calm', 'Yellow and white on black, easiest to read', '#ffe600', '0, 0, 0, 0.88', [[0, 0, 0], [0, 0, 0], [0, 0, 0]], '#000000', { edge: 'rgba(255, 255, 255, 0.6)', text: '#ffffff', urgent: '#ff9a2e' }),
    // For people who donated: an Administrator turns the Donor switch on per person (users.setRainbow).
    'Rainbow RGB': T('donor', 'Every colour, always moving', '#ff4f9a', '16, 14, 34, 0.44', [[130, 20, 80], [20, 90, 80], [50, 40, 160]], '#050509', { rainbow: true, donor: true, urgent: '#ff8a00', edge: 'rgba(255, 255, 255, 0.2)' }),
    // For Super Donors: a second switch (users.setSuper)
    'Fleet Admiral': T('donor', 'White gold on navy, for Super Donors', '#ffe9b0', '14, 24, 52, 0.6', [[36, 58, 120], [90, 74, 34], [18, 30, 70]], '#03050c', { metal: ['#ffffff', '#fff0c4', '#d9b25a', '#fffaf0', '#a47c2a', '#6e5118'], urgent: '#ff5a4a', edge: 'rgba(255, 233, 176, 0.42)' }),
    Singularity: T('donor', 'Light bending into a black hole, for Super Donors', '#c8b0ff', '8, 6, 18, 0.62', [[70, 40, 150], [10, 60, 110], [120, 40, 90]], '#000001', { flow: ['#ffffff', '#b48cff', '#46d7ff', '#ff8ad2', '#ffe6a0'], lap: 11, urgent: '#ff9a3d', edge: 'rgba(200, 176, 255, 0.34)' }),
    'Donor Gold': T('donor', 'Polished gold, for donors', '#ffcf4a', '34, 25, 6, 0.5', [[150, 105, 20], [95, 55, 10], [40, 28, 8]], '#060403', { metal: ['#fff6c8', '#ffd863', '#e9a915', '#ffe27a', '#b97a06', '#8a5a04'], donor: true, urgent: '#ff7a1a', edge: 'rgba(255, 207, 74, 0.34)' }),
    Platinum: T('donor', 'Mirror-polished platinum', '#e3ecf6', '30, 35, 44, 0.52', [[90, 104, 124], [50, 58, 76], [70, 72, 90]], '#050609', { metal: ['#ffffff', '#dfe8f2', '#9fb0c4', '#eef4fa', '#73859a', '#4d5b6d'], donor: true, urgent: '#ff9a3d', edge: 'rgba(223, 232, 242, 0.36)' }),
    'Rose Gold': T('donor', 'Warm pink gold', '#ffb59e', '50, 26, 26, 0.5', [[140, 74, 66], [90, 44, 54], [50, 30, 36]], '#080505', { metal: ['#fff0e8', '#ffc4ae', '#e08d7c', '#ffd3c0', '#a85a50', '#7a3c38'], donor: true, urgent: '#ff6b6b', edge: 'rgba(255, 181, 158, 0.36)' }),
    'Emerald Crown': T('donor', 'Emerald set in gold', '#34e39a', '4, 42, 28, 0.54', [[0, 110, 66], [90, 66, 10], [0, 60, 50]], '#020705', { metal: ['#fff6c8', '#ffd863', '#e9a915', '#ffe27a', '#b97a06', '#8a5a04'], donor: true, urgent: '#ffcf4a', edge: 'rgba(255, 207, 74, 0.4)' }),
    'Black Diamond': T('donor', 'Black glass with cut-light edges', '#f2f6ff', '8, 9, 14, 0.78', [[36, 40, 60], [20, 16, 40], [16, 34, 44]], '#010103', { metal: ['#ffffff', '#c8d8ff', '#e6c8ff', '#c8fff4', '#8d98b8', '#5a6480'], donor: true, urgent: '#ff8ad8', edge: 'rgba(200, 216, 255, 0.4)' }),
    Phoenix: T('donor', 'Living fire: ember, flame, white heat', '#ff7a1f', '54, 14, 4, 0.5', [[170, 50, 0], [120, 20, 10], [90, 60, 0]], '#080301', { flow: ['#ff3b1f', '#ff7a1f', '#ffc23d', '#ffe9a0', '#ff9a1f'], lap: 14, donor: true, urgent: '#ffe066', edge: 'rgba(255, 140, 50, 0.36)' }),
    Frostfire: T('donor', 'Ice that burns', '#4ad8ff', '16, 26, 50, 0.48', [[20, 90, 150], [130, 40, 20], [30, 40, 110]], '#04050a', { flow: ['#4ad8ff', '#c4f0ff', '#8a9bff', '#ff8a5a', '#ff5a3d', '#ffb08a'], lap: 24, donor: true, urgent: '#ffcf4a', edge: 'rgba(160, 200, 255, 0.32)' }),
    'Galaxy Core': T('donor', 'Violet, rose and starlight', '#b388ff', '30, 14, 62, 0.5', [[110, 40, 180], [150, 40, 110], [30, 70, 170]], '#05030c', { flow: ['#b388ff', '#ff7ad9', '#ffc4e8', '#6be3ff', '#7a8bff'], lap: 26, donor: true, urgent: '#ffd23f', edge: 'rgba(200, 150, 255, 0.34)' }),
    'Holo Prism': T('donor', 'Pearl foil that shifts as you look', '#c8f4ff', '34, 34, 54, 0.44', [[80, 110, 140], [120, 80, 130], [90, 130, 110]], '#06070c', { flow: ['#c8f4ff', '#d8c8ff', '#ffc8ec', '#ffe8c0', '#ccffd8'], lap: 20, donor: true, holo: true, urgent: '#ff9ad0', edge: 'rgba(255, 255, 255, 0.34)' }),
    'Plasma Storm': T('donor', 'Violet and electric blue, never still', '#8a5cff', '20, 10, 60, 0.5', [[90, 20, 190], [0, 90, 170], [150, 20, 130]], '#04020c', { flow: ['#8a5cff', '#4a7dff', '#2ee6ff', '#ff4fd8'], lap: 12, donor: true, urgent: '#ffd23f', edge: 'rgba(140, 120, 255, 0.4)' }),
    'Blood Moon': T('donor', 'A slow red tide', '#ff3044', '44, 4, 10, 0.56', [[130, 6, 16], [70, 0, 20], [90, 30, 10]], '#060102', { flow: ['#ff3044', '#c8102e', '#ff5a3d', '#ff8a6b'], lap: 30, donor: true, urgent: '#ffb02e', edge: 'rgba(255, 60, 70, 0.36)' }),
    'My Flow': T('donor', 'Your own moving colours', '#39d0ff', '18, 20, 44, 0.48', [[40, 60, 140], [100, 40, 130], [20, 90, 110]], '#04050a', { flow: ['#39d0ff', '#b388ff', '#ff7ad9'], lap: 16, mine: true, donor: true, urgent: '#ff8a00', edge: 'rgba(255, 255, 255, 0.24)' }),
  };
  // The basic colours are for everyone; every other theme is for people who donated (1), these two for Super Donors (2)
  const FREE_THEMES = ['Dark', 'Red', 'Blue', 'Yellow', 'Green', 'High Contrast'], SUPER_THEMES = ['Fleet Admiral', 'Singularity'];
  for (const n of Object.keys(THEMES)) { const d = FREE_THEMES.includes(n) ? 0 : SUPER_THEMES.includes(n) ? 2 : 1; if (d) THEMES[n][5].donor = d; else delete THEMES[n][5].donor; }
  const GROUPS = [['all', 'All'], ['free', 'For everyone'], ['blue', 'Blue'], ['green', 'Green'], ['warm', 'Red & gold'], ['pink', 'Purple & pink'], ['calm', 'Calm'], ['mine', 'Yours'], ['donor', 'Moving & metal']];
  const DONOR_THEMES = Object.keys(THEMES).filter((n) => THEMES[n][5].donor);

  // My Flow: the donor's own 2 to 6 colours and how long one round takes (seconds)
  const HEX = /^#[0-9a-f]{6}$/i;
  const FLOW = { colors: ['#39d0ff', '#b388ff', '#ff7ad9'], lap: 16 };
  function cleanFlow(f) {
    f = f && typeof f === 'object' ? f : {};
    const colors = (Array.isArray(f.colors) ? f.colors : []).filter((c) => HEX.test(String(c || ''))).map((c) => c.toLowerCase()).slice(0, 6);
    return { colors: colors.length >= 2 ? colors : [...FLOW.colors], lap: Number.isFinite(+f.lap) && f.lap ? Math.min(60, Math.max(6, Math.round(+f.lap))) : FLOW.lap };
  }

  // Background (Settings › Background). [id, name, donor]
  const SCENES = [['stars', 'Stars'], ['planet', 'Planet'], ['picture', 'My picture'], ['nebula', 'Deep nebula', 1], ['galaxy', 'Spiral galaxy', 1], ['blackhole', 'Black hole', 1], ['suns', 'Twin suns', 1], ['asteroids', 'Asteroid belt', 1], ['aurora', 'Aurora', 1], ['station', 'Ring station', 1], ['moons', 'Three moons', 1], ['grid', 'Neon horizon', 1],
    ['wormhole', 'Wormhole', 1], ['supernova', 'Supernova', 1], ['phoenix', 'Phoenix nebula', 1], ['goldgalaxy', 'Golden galaxy', 1], ['goldplanet', 'Golden world', 1], ['fleet', 'Fleet battle', 2]];

  // The Style Studio (Settings): prefs.style = { id: value }, only what differs from the first choice.
  // t: pick (opts [value, name, donor]), range (min, max, step, def), color, text. css: true puts a
  // class st-<id>-<value> on <body>; the rest is read by fx.js and cursor.js.
  const STYLE = [
    { id: 'corner', sec: 'panels', name: 'Panel corners', css: true, opts: [['round', 'Rounded'], ['sharp', 'Sharp'], ['soft', 'Extra round'], ['cut', 'Cut corners'], ['tab', 'One cut corner']] },
    { id: 'panel', sec: 'panels', name: 'Panel surface', css: true, opts: [['glass', 'Glass'], ['solid', 'Solid'], ['clear', 'Clear'], ['holo', 'Hologram lines'], ['grid', 'Grid'], ['carbon', 'Carbon'], ['metal', 'Brushed metal'], ['dots', 'Dot matrix'], ['gilded', 'Gilded', 1], ['prism', 'Prism foil', 1], ['stardust', 'Stardust', 1]] },
    { id: 'edge', sec: 'panels', name: 'Panel border', css: true, opts: [['thin', 'Thin'], ['none', 'None'], ['bold', 'Bold'], ['double', 'Double'], ['dashed', 'Dashed'], ['spine', 'Side bar'], ['top', 'Top bar'], ['flow', 'Flowing light', 1]] },
    { id: 'marks', sec: 'panels', name: 'Corner marks', css: true, opts: [['two', 'Two'], ['long', 'Long'], ['dot', 'Dots'], ['off', 'Off'], ['jewel', 'Jewels', 1]] },
    { id: 'title', sec: 'panels', name: 'Panel titles', css: true, opts: [['dot', 'Dot'], ['line', 'Underlined'], ['plate', 'Name plate'], ['bracket', 'In brackets'], ['plain', 'Plain']] },
    { id: 'glow', sec: 'panels', name: 'Panel glow', css: true, opts: [['normal', 'Normal'], ['soft', 'None'], ['strong', 'Strong'], ['inner', 'Lit from inside']] },
    { id: 'room', sec: 'panels', name: 'Spacing', css: true, opts: [['normal', 'Normal'], ['tight', 'Tight'], ['roomy', 'Roomy']] },
    { id: 'enter', sec: 'panels', name: 'How pages appear', css: true, opts: [['holo', 'Hologram'], ['fade', 'Fade'], ['slide', 'Slide in'], ['zoom', 'Zoom'], ['flip', 'Flip up'], ['none', 'At once']] },

    { id: 'btn', sec: 'buttons', name: 'Main buttons', css: true, opts: [['hex', 'Hexagon'], ['pill', 'Pill'], ['square', 'Square'], ['slant', 'Slanted'], ['line', 'Outline'], ['cut', 'Cut corners']] },
    { id: 'btn2', sec: 'buttons', name: 'Small buttons', css: true, opts: [['steel', 'Steel'], ['pill', 'Pill'], ['square', 'Square'], ['flat', 'Flat'], ['tint', 'Theme colour'], ['line', 'Underlined']] },
    { id: 'tabs', sec: 'buttons', name: 'Top tabs', css: true, opts: [['steel', 'Buttons'], ['line', 'Underlined'], ['pill', 'Pills'], ['block', 'Blocks'], ['plain', 'Plain text']] },
    { id: 'bar', sec: 'buttons', name: 'Top bar', css: true, opts: [['dark', 'Dark'], ['clear', 'See-through'], ['solid', 'Solid'], ['tint', 'Theme colour'], ['line', 'Bright line']] },
    { id: 'rail', sec: 'buttons', name: 'Side menu (computer)', css: true, opts: [['left', 'Left'], ['right', 'Right']] },
    { id: 'railbtn', sec: 'buttons', name: 'Side menu buttons', css: true, opts: [['soft', 'Rounded'], ['circle', 'Round'], ['square', 'Square'], ['bar', 'Side bar']] },
    { id: 'hover', sec: 'buttons', name: 'When you point at a card', css: true, opts: [['lift', 'Lifts'], ['glow', 'Glows'], ['grow', 'Grows'], ['none', 'Nothing']] },
    { id: 'brand', sec: 'buttons', name: 'Name in the top bar', t: 'text', max: 16, ph: 'DEAD ORBIT' },

    { id: 'caps', sec: 'text', name: 'Titles', css: true, opts: [['caps', 'CAPITALS'], ['normal', 'As written']] },
    { id: 'track', sec: 'text', name: 'Title spacing', css: true, opts: [['wide', 'Wide'], ['normal', 'Normal'], ['tight', 'Tight']] },
    { id: 'ink', sec: 'text', name: 'Text brightness', css: true, opts: [['normal', 'Normal'], ['bright', 'Bright'], ['soft', 'Soft'], ['warm', 'Warm'], ['tint', 'Hint of the theme']] },
    { id: 'weight', sec: 'text', name: 'Text weight', css: true, opts: [['normal', 'Normal'], ['bold', 'Bolder'], ['light', 'Lighter']] },
    { id: 'head', sec: 'text', name: 'Page headings', css: true, opts: [['plain', 'Plain'], ['accent', 'Theme colour'], ['fade', 'Two-tone'], ['outline', 'Outlined'], ['glow', 'Glowing'], ['chrome', 'Chrome', 1], ['fire', 'On fire', 1]] },

    { id: 'starCol', sec: 'space', name: 'Star colours', opts: [['mix', 'Mixed'], ['white', 'White'], ['cool', 'Cool'], ['warm', 'Warm'], ['theme', 'Theme colour'], ['pastel', 'Pastel'], ['gold', 'Gold', 1], ['rainbow', 'Rainbow', 1]] },
    { id: 'starShape', sec: 'space', name: 'Star shape', opts: [['dot', 'Dots'], ['glint', 'Glints'], ['pixel', 'Pixels'], ['ring', 'Rings'], ['plus', 'Pluses'], ['snow', 'Snow'], ['diamond', 'Diamonds', 1], ['star', 'Five points', 1]] },
    { id: 'starMove', sec: 'space', name: 'Stars move', opts: [['left', 'Left'], ['right', 'Right'], ['up', 'Up'], ['down', 'Down'], ['out', 'Towards you'], ['spin', 'Around'], ['still', 'Not at all']] },
    { id: 'starSpeed', sec: 'space', name: 'Star speed', t: 'range', min: 0.25, max: 5, step: 0.25, def: 1, unit: '×' },
    { id: 'starSize', sec: 'space', name: 'Star size', t: 'range', min: 0.5, max: 2.5, step: 0.1, def: 1, unit: '×' },
    { id: 'nebula', sec: 'space', name: 'Nebula strength', t: 'range', min: 0, max: 2, step: 0.1, def: 1, unit: '×' },
    { id: 'comets', sec: 'space', name: 'Shooting stars', opts: [['off', 'Off'], ['some', 'Now and then'], ['many', 'Many'], ['gold', 'Golden', 1], ['rainbow', 'Rainbow', 1]] },
    { id: 'tilt', sec: 'space', name: 'Background follows the mouse', opts: [['normal', 'A little'], ['strong', 'A lot'], ['off', 'No']] },
    { id: 'screen', sec: 'space', name: 'Screen effect', css: true, opts: [['none', 'None'], ['scan', 'Scan lines'], ['vignette', 'Dark edges'], ['grid', 'Grid'], ['hex', 'Hexagons'], ['frame', 'Cockpit frame'], ['foil', 'Foil sheen', 1], ['gold', 'Gold frame', 1]] },

    { id: 'click', sec: 'mouse', name: 'When you click', opts: [['ring', 'Ring'], ['shock', 'Shockwave'], ['spark', 'Sparks'], ['square', 'Square'], ['cross', 'Target'], ['bubble', 'Bubbles'], ['pixel', 'Pixels'], ['none', 'Nothing'], ['coins', 'Gold coins', 1], ['confetti', 'Rainbow confetti', 1], ['starburst', 'Starburst', 1]] },
    { id: 'hoverFx', sec: 'mouse', name: 'Stars over buttons', opts: [['on', 'On'], ['more', 'More'], ['off', 'Off']] },
    { id: 'ret', sec: 'mouse', name: 'Aiming mark', opts: [['ring', 'Ring'], ['cross', 'Cross'], ['dot', 'Dot'], ['box', 'Brackets'], ['chev', 'Chevrons'], ['tri', 'Triangle'], ['crown', 'Crown', 1], ['orbit', 'Orbits', 1]] },
    { id: 'retCol', sec: 'mouse', name: 'Aiming mark colour', opts: [['theme', 'Theme colour'], ['white', 'White'], ['green', 'Green'], ['red', 'Red'], ['yellow', 'Yellow'], ['pink', 'Pink'], ['rainbow', 'Rainbow', 1]] },
    { id: 'retSize', sec: 'mouse', name: 'Aiming mark size', t: 'range', min: 0.7, max: 2, step: 0.1, def: 1, unit: '×' },

    { id: 'shipSize', sec: 'ship', name: 'Starship size', t: 'range', min: 0.7, max: 1.6, step: 0.1, def: 1, unit: '×' },
    { id: 'trail', sec: 'ship', name: 'Engine trail', opts: [['thin', 'Exhaust'], ['long', 'Long'], ['ribbon', 'Ribbon'], ['spark', 'Sparks'], ['smoke', 'Smoke'], ['bubble', 'Bubbles'], ['none', 'None'], ['rainbow', 'Rainbow ribbon', 1], ['gold', 'Gold dust', 1], ['fire', 'Fire', 1], ['stardust', 'Stardust', 1]] },
    { id: 'trailCol', sec: 'ship', name: 'Engine colour', t: 'color' },
    { id: 'shot', sec: 'ship', name: 'Laser shape', opts: [['beam', 'Beam'], ['bolt', 'Bolts'], ['twin', 'Twin beam'], ['pulse', 'Pulse rings'], ['thin', 'Needle'], ['lightning', 'Lightning', 1], ['helix', 'Helix', 1], ['comet', 'Comet', 1]] },
    { id: 'pew', sec: 'ship', name: 'Laser sound', opts: [['laser', 'Laser'], ['deep', 'Deep'], ['soft', 'Soft'], ['retro', 'Retro'], ['zap', 'Zap'], ['off', 'Silent']] },
    { id: 'foes', sec: 'ship', name: 'Enemy ships', opts: [['normal', 'Normal'], ['few', 'Few'], ['many', 'Many'], ['swarm', 'Swarm']] },
    { id: 'foeHp', sec: 'ship', name: 'Enemy armour', opts: [['normal', 'Normal (3 hits)'], ['weak', 'One hit'], ['tough', 'Tough (6 hits)']] },
    { id: 'killText', sec: 'ship', name: 'Kill messages', opts: [['on', 'On'], ['off', 'Off']] },
    { id: 'wing', sec: 'ship', name: 'Escort (F8As with the Odin, the Javelin and the Bengal, Stingers with the Mauler; they shoot too)', opts: [['none', 'Two fighters'], ['four', 'Four fighters', 1], ['squad', 'Six fighters', 2], ['orbs', 'Orbiting orbs, any ship', 1]] },

    { id: 'clickSnd', sec: 'more', name: 'Click sound', opts: [['click', 'Click'], ['soft', 'Soft'], ['deep', 'Deep'], ['retro', 'Retro'], ['glass', 'Glass'], ['typer', 'Key press'], ['off', 'Silent']] },
    { id: 'shuffle', sec: 'more', name: 'Change the theme by itself', opts: [['off', 'No'], ['open', 'Every start'], ['hour', 'Every hour'], ['day', 'Every day']] },
  ];
  const SECTIONS = [['panels', 'Panels'], ['buttons', 'Buttons & bars'], ['text', 'Text'], ['space', 'Space'], ['mouse', 'Mouse'], ['ship', 'Starship'], ['more', 'Sound & more']];
  const BY = Object.fromEntries(STYLE.map((s) => [s.id, s]));
  const defOf = (s) => (s.t === 'range' ? s.def : s.t ? '' : s.opts[0][0]);
  const val = (style, id) => { const s = BY[id]; return s ? (style && style[id] != null ? style[id] : defOf(s)) : ''; };
  const isDonorOpt = (id, v) => { const s = BY[id]; return !!(s && !s.t && s.opts.some((o) => o[0] === v && o[2])); };
  function cleanStyle(o) {
    const out = {};
    for (const s of STYLE) {
      let v = o && typeof o === 'object' ? o[s.id] : null;
      if (v == null || v === '') continue;
      if (s.t === 'range') { v = Math.round(Math.min(s.max, Math.max(s.min, +v)) * 100) / 100; if (!Number.isFinite(v)) continue; }
      else if (s.t === 'color') { if (!HEX.test(String(v))) continue; v = String(v).toLowerCase(); }
      else if (s.t === 'text') { v = String(v).replace(/[^\p{L}\p{N} .'&\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, s.max); if (!v) continue; }
      else if (!s.opts.some((x) => x[0] === v)) continue;
      if (v !== defOf(s)) out[s.id] = v;
    }
    return out;
  }

  // Fonts already on the computer or phone (nothing to download). [id, name, what it is, CSS font list]
  const FONTS = [['scifi', 'Sci-fi', 'Orbitron and Exo 2, the console look', ''], ['clean', 'Clean', 'A plain, easy-to-read font', "'Segoe UI Variable Text', 'Segoe UI', system-ui, -apple-system, sans-serif"], ['large', 'Large text', 'Clean, and bigger', "'Segoe UI Variable Text', 'Segoe UI', system-ui, -apple-system, sans-serif"],
    ['mono', 'Terminal', 'Every letter the same width', "'Cascadia Mono', Consolas, 'SF Mono', 'Roboto Mono', monospace"], ['road', 'Technical', 'Road-sign lettering', "Bahnschrift, 'DIN Alternate', 'Roboto Condensed', sans-serif"], ['exo', 'Soft sci-fi', 'Exo 2 everywhere, no Orbitron', "'Exo 2', 'Segoe UI', sans-serif"],
    ['serif', 'Logbook', 'A book font with serifs', "Georgia, Cambria, 'Noto Serif', serif"], ['type', 'Typewriter', 'Typed mission orders', "'Courier New', Courier, monospace"], ['round', 'Friendly', 'Rounder letters', "'Trebuchet MS', 'Arial Rounded MT Bold', sans-serif"], ['bold', 'Poster', 'Heavy and narrow titles', "'Segoe UI', system-ui, sans-serif"]];

  // Starship paint: [id, name, hull gradient [top, middle, bottom], trim "r,g,b", donor]. Moving ones have flow.
  const PAINTS = [['factory', 'Factory'], ['arctic', 'Arctic', ['#ffffff', '#dfe8f0', '#9fb0c0'], '95,200,255'], ['gunmetal', 'Gunmetal', ['#8a94a3', '#5a6370', '#2c323b'], '255,138,61'], ['desert', 'Desert', ['#efdcae', '#c2a46a', '#7a6236'], '208,72,42'], ['navy', 'Navy', ['#5a7ab8', '#24407a', '#0f1f45'], '255,210,63'],
    ['crimson', 'Crimson', ['#e86874', '#a8202f', '#5a0c16'], '255,255,255'], ['jungle', 'Jungle', ['#86a666', '#4a6a32', '#26381a'], '232,194,90'], ['hazard', 'Hazard', ['#ffe14a', '#e8b80a', '#8a6a00'], '30,30,30'], ['midnight', 'Midnight', ['#474d66', '#1c1f2e', '#0a0b12'], '179,136,255'],
    ['bubblegum', 'Bubblegum', ['#ffd0ec', '#ff8fd0', '#b04a90'], '120,220,255'], ['toxic', 'Toxic', ['#d8ff8a', '#8ad01e', '#3c5e08'], '30,30,30'], ['sunset', 'Sunset', ['#ffc48a', '#ff6a4a', '#7a1e5a'], '255,226,122'], ['ocean', 'Ocean', ['#8aeaf0', '#1a92b0', '#083c58'], '255,255,255'],
    ['copper', 'Copper', ['#ffcfa0', '#c47a42', '#5e3418'], '120,240,210'], ['bone', 'Bone', ['#fbf6e8', '#d8ceb4', '#8c8268'], '160,40,40'], ['violet', 'Violet', ['#d8b8ff', '#8a4ae0', '#3a1478'], '140,255,220'], ['blackout', 'Blackout', ['#34363c', '#121316', '#040405'], '255,60,70'], ['police', 'Patrol', ['#ffffff', '#e8edf4', '#1c2a50'], '60,130,255'], ['custom', 'Custom'],
    ['gold', 'Donor Gold', ['#fff1b8', '#e0a82e', '#7a5310'], '255,244,200', 1], ['rainbow', 'Rainbow RGB', null, '', 1], ['platinum', 'Platinum', ['#ffffff', '#c4d2e2', '#5c6c80'], '255,255,255', 1], ['rosegold', 'Rose Gold', ['#fff0e8', '#e8a08c', '#8a4a40'], '255,220,205', 1],
    ['lava', 'Molten', null, '255,230,140', 1, ['#ff3b1f', '#ff8a1f', '#ffc23d', '#c81e0a'], 6], ['galaxy', 'Galaxy', null, '255,200,250', 1, ['#5a2ad0', '#c03ab0', '#2a6ae0', '#7a3af0'], 14], ['holo', 'Holo foil', null, '255,255,255', 1, ['#a8ecff', '#d0b8ff', '#ffb8e4', '#ffe4b0', '#b8ffd0'], 8], ['obsidian', 'Obsidian & gold', ['#3a3630', '#14120e', '#050403'], '255,207,74', 1], ['admiral', 'Fleet Admiral', ['#ffffff', '#dfe6f2', '#24365e'], '255,214,110', 2]];
  // Laser colours: a hex, or a donor colour. [value, name, donor, flow colours, seconds]
  const LASERS = [['', 'Ship’s own'], ['#ff375a', 'Red'], ['#3dff8a', 'Green'], ['#39b4ff', 'Blue'], ['#b06bff', 'Purple'], ['#ffffff', 'White'], ['#ff9a2e', 'Orange'], ['#ff6fd8', 'Pink'], ['#2ee6d0', 'Teal'], ['#ffe84a', 'Yellow'],
    ['gold', 'Donor Gold', 1], ['rainbow', 'Rainbow RGB', 1], ['fire', 'Fire', 1, ['#ff3b1f', '#ff9a1f', '#ffe066'], 1.2], ['ice', 'Frost', 1, ['#ffffff', '#8ae8ff', '#4a9bff'], 1.6], ['plasma', 'Plasma storm', 1, ['#8a5cff', '#2ee6ff', '#ff4fd8'], 1.8], ['royal', 'White gold', 2, ['#ffffff', '#ffe08a', '#8ab8ff'], 1.4]];
  const BOOMS = [['classic', 'Classic fire'], ['plasma', 'Plasma'], ['firework', 'Firework'], ['nova', 'Nova'], ['ice', 'Ice'], ['toxic', 'Toxic'], ['pixel', 'Pixels'], ['smoke', 'Smoke'], ['golden', 'Gold rush', 1], ['rainbow', 'Rainbow blast', 1], ['vortex', 'Black hole', 1], ['supernova', 'Supernova', 1], ['warhead', 'Torpedo hit', 2]];
  const donorIds = (list, i) => list.filter((x) => x[i]).map((x) => x[0]);
  const DONOR_PAINTS = donorIds(PAINTS, 4), DONOR_LASERS = donorIds(LASERS, 2), DONOR_BOOMS = donorIds(BOOMS, 2), DONOR_SCENES = donorIds(SCENES, 2);

  // Starship ids (src/ui/shared/cursor.js draws them)
  const SHIPS = ['fighter', 'interceptor', 'heavy', 'racer', 'saucer', 'bomber', 'polaris', 'gunship', 'capital', 'firebird', 'crystal', 'odin', 'javelin', 'bengal'], SUPER_SHIPS = ['javelin', 'bengal'], DONOR_SHIPS = ['gunship', 'capital', 'firebird', 'crystal', 'odin', ...SUPER_SHIPS];

  // Profile cards. [id, name, donor]
  const BANNERS = [['nebula', 'Nebula'], ['sunset', 'Sunset'], ['aurora', 'Aurora'], ['crimson', 'Crimson'], ['ocean', 'Ocean'], ['gold', 'Gold'], ['void', 'Void'], ['hazard', 'Hazard'], ['synth', 'Synthwave'], ['forest', 'Forest'], ['ice', 'Ice'], ['desert', 'Desert'], ['toxic', 'Toxic'], ['candy', 'Candy'], ['steel', 'Steel'], ['stars', 'Starfield'], ['grid', 'Neon grid'], ['camo', 'Camouflage'], ['stripes', 'Racing stripes'], ['carbon', 'Carbon'],
    ['goldfoil', 'Gold foil', 1], ['holofoil', 'Holo foil', 1], ['inferno', 'Inferno', 1], ['galaxy', 'Galaxy', 1], ['rainbowfoil', 'Rainbow', 1], ['diamond', 'Black diamond', 1], ['admiral', 'Fleet Admiral', 2]];
  const NAME_COLORS = [['', 'Default'], ['cyan', 'Cyan'], ['green', 'Green'], ['gold', 'Gold'], ['orange', 'Orange'], ['red', 'Red'], ['pink', 'Pink'], ['violet', 'Violet'], ['white', 'White'], ['blue', 'Blue'], ['lime', 'Lime'], ['teal', 'Teal'], ['peach', 'Peach'], ['silver', 'Silver'],
    ['donor-gold', 'Donor Gold', 1], ['rainbow', 'Rainbow RGB', 1], ['platinum', 'Platinum', 1], ['rosegold', 'Rose Gold', 1], ['fire', 'On fire', 1], ['frost', 'Frost', 1], ['galaxy', 'Galaxy', 1], ['holo', 'Holo foil', 1], ['admiral', 'Fleet Admiral', 2]];
  const FRAMES = [['', 'Thin'], ['bold', 'Bold'], ['double', 'Double'], ['glow', 'Glowing'], ['sharp', 'Sharp corners'], ['gold', 'Gold', 1], ['rainbow', 'Rainbow', 1], ['holo', 'Holo foil', 1], ['fire', 'Fire', 1], ['admiral', 'Fleet Admiral', 2]];
  const PIN_GLYPH = { dot: '●', star: '★', ship: '✈', skull: '☠', pick: '⛏', cross: '✚', diamond: '◆', bolt: 'ϟ', crown: '♛', heart: '♥', flag: '⚑', anchor: '⚓', gear: '⚙', swords: '⚔', moon: '☾', sun: '☀', radio: '☢', triangle: '▲', hex: '⬢', music: '♪' };
  const PIN_COLORS = ['#6be3ff', '#5be89a', '#ffcf4a', '#ff8a3d', '#ff4d5e', '#ff6fd8', '#b388ff', '#ffffff', '#4d8dff', '#b6ff2e', '#2ee6d0', '#c0c8d4'];
  const ROLES = ['', 'Pilot', 'Miner', 'Medic', 'Hauler', 'Gunner', 'Engineer', 'Salvager', 'Explorer', 'Trader', 'Bounty hunter', 'Racer', 'Leader', 'Marine', 'Scout', 'Smuggler', 'Crafter', 'Navigator', 'Wing commander', 'New recruit'];

  // Ready-made looks: one press sets the theme, the background and the style together
  const LOOKS = [
    { name: 'Dead Orbit', note: 'How it comes', theme: 'Dark', scene: 'stars', font: 'scifi', style: {} },
    { name: 'Fighter cockpit', note: 'Yellow lights, metal, tight', theme: 'Yellow', scene: 'stars', font: 'road', style: { corner: 'cut', panel: 'metal', title: 'plate', btn: 'cut', btn2: 'square', tabs: 'block', room: 'tight', screen: 'frame', ret: 'chev', click: 'cross', trail: 'long' } },
    { name: 'Old terminal', note: 'Green text on black', theme: 'Green', scene: 'stars', font: 'mono', style: { corner: 'sharp', panel: 'clear', edge: 'dashed', marks: 'off', title: 'bracket', btn: 'line', btn2: 'flat', tabs: 'plain', screen: 'scan', ink: 'tint', starShape: 'pixel', starCol: 'theme', click: 'pixel', ret: 'box', clickSnd: 'typer', enter: 'none', pew: 'retro' } },
    { name: 'Red alert', note: 'Battle stations', theme: 'Red', scene: 'planet', font: 'road', style: { corner: 'cut', edge: 'spine', title: 'plate', glow: 'inner', btn: 'slant', tabs: 'block', screen: 'vignette', ret: 'cross', retCol: 'red', click: 'cross', foes: 'many' } },
    { name: 'Deep freeze', note: 'Blue ice and falling snow', theme: 'Blue', scene: 'planet', font: 'exo', style: { corner: 'tab', panel: 'holo', starShape: 'snow', starMove: 'down', starSpeed: 3, starCol: 'white', click: 'bubble', trail: 'bubble', btn2: 'tint', head: 'glow' } },
    { name: 'Quiet desk', note: 'Plain, calm, no effects', theme: 'Blue', scene: 'stars', font: 'clean', style: { corner: 'soft', panel: 'solid', marks: 'off', title: 'plain', glow: 'soft', btn: 'pill', btn2: 'pill', tabs: 'line', caps: 'normal', track: 'normal', enter: 'fade', hover: 'none', click: 'none', hoverFx: 'off', starMove: 'still', clickSnd: 'soft' } },
    { name: 'Neon arcade', note: 'Pink, bright and loud', donor: 1, theme: 'Neon Nights', scene: 'grid', font: 'scifi', style: { panel: 'grid', glow: 'strong', edge: 'bold', btn: 'slant', tabs: 'pill', head: 'fade', starCol: 'pastel', click: 'shock', trail: 'ribbon', shot: 'bolt', clickSnd: 'retro', pew: 'retro', foes: 'many' } },
    { name: 'Northern lights', note: 'Soft green sky', donor: 1, theme: 'Aurora', scene: 'aurora', font: 'exo', style: { corner: 'soft', panel: 'clear', btn: 'pill', btn2: 'tint', tabs: 'line', head: 'fade', comets: 'some', starShape: 'glint', bar: 'clear' } },
    { name: 'Explorer’s log', note: 'Paper, brass and far suns', donor: 1, theme: 'Dunes', scene: 'suns', font: 'serif', style: { corner: 'sharp', edge: 'double', marks: 'off', title: 'line', btn: 'square', btn2: 'line', tabs: 'line', caps: 'normal', track: 'normal', starCol: 'warm', ret: 'dot', clickSnd: 'typer' } },
    { name: 'Event horizon', note: 'Purple, dark, everything spins', donor: 1, theme: 'Ultraviolet', scene: 'blackhole', font: 'scifi', style: { starMove: 'spin', starSpeed: 2, panel: 'dots', title: 'line', glow: 'inner', click: 'shock', trail: 'ribbon', ret: 'tri', tilt: 'strong' } },
    { name: 'Golden throne', note: 'Gold on everything', donor: true, theme: 'Donor Gold', scene: 'goldgalaxy', font: 'scifi', style: { panel: 'gilded', edge: 'double', marks: 'jewel', head: 'chrome', starCol: 'gold', comets: 'gold', screen: 'gold', click: 'coins', trail: 'gold', ret: 'crown', shot: 'comet' } },
    { name: 'Hyperspace', note: 'Through the wormhole in full colour', donor: true, theme: 'Rainbow RGB', scene: 'wormhole', font: 'scifi', style: { panel: 'prism', edge: 'flow', starMove: 'out', starSpeed: 3, starCol: 'rainbow', comets: 'rainbow', click: 'confetti', trail: 'rainbow', retCol: 'rainbow', ret: 'orbit', shot: 'helix', wing: 'orbs' } },
    { name: 'Rise from the ashes', note: 'Fire, wings and embers', donor: true, theme: 'Phoenix', scene: 'phoenix', font: 'scifi', style: { panel: 'stardust', edge: 'flow', head: 'fire', starMove: 'up', starSpeed: 2, starCol: 'warm', click: 'starburst', trail: 'fire' }, shipModel: 'firebird' },
    { name: 'Diamond club', note: 'Black glass and light', donor: true, theme: 'Black Diamond', scene: 'supernova', font: 'exo', style: { corner: 'cut', panel: 'prism', marks: 'jewel', head: 'chrome', screen: 'foil', starShape: 'diamond', comets: 'many', click: 'starburst', trail: 'stardust', wing: 'orbs' }, shipModel: 'crystal' },
    { name: 'Fleet Admiral', note: 'A Bengal, a squadron and a battle outside', donor: 2, theme: 'Fleet Admiral', scene: 'fleet', font: 'scifi', style: { panel: 'metal', edge: 'double', marks: 'jewel', title: 'plate', head: 'chrome', screen: 'frame', click: 'starburst', trail: 'long', wing: 'squad', ret: 'crown', shot: 'comet' }, shipModel: 'bengal', weapon: { laser: 'royal', boom: 'warhead' } },
    { name: 'Edge of everything', note: 'The Javelin at the black hole', donor: 2, theme: 'Singularity', scene: 'blackhole', font: 'exo', style: { panel: 'stardust', edge: 'flow', starMove: 'spin', starSpeed: 3, comets: 'many', click: 'starburst', trail: 'stardust', ret: 'orbit', shot: 'helix' }, shipModel: 'javelin', weapon: { laser: 'royal', boom: 'vortex' } },
  ];
  const DONOR_FOR = 'for people who donated. An Administrator turns it on for you on the Crew Roster.';
  const SUPER_FOR = 'for Super Donors, not something the donated extras include. An Administrator turns it on for you on the Crew Roster.';
  const forWhom = (n) => (n === 2 ? SUPER_FOR : DONOR_FOR), mark = (n) => (n === 2 ? '★ ' : n ? '♥ ' : '');
  // Who has what: 0 everyone, 1 donated (the Donor switch), 2 Super Donor (that switch: all of the donor extras too)
  const levelOf = (u) => (u && u.superDonor ? 2 : u && u.rainbow ? 1 : 0);
  const levels = (list, i) => Object.fromEntries(list.filter((x) => x[i]).map((x) => [x[0], +x[i]]));
  const NEEDS = { theme: levels(Object.entries(THEMES).map(([n, t]) => [n, t[5].donor]), 1), scene: levels(SCENES, 2), ship: Object.fromEntries(DONOR_SHIPS.map((s) => [s, SUPER_SHIPS.includes(s) ? 2 : 1])),
    paint: levels(PAINTS, 4), laser: levels(LASERS, 2), boom: levels(BOOMS, 2), banner: levels(BANNERS, 2), nameColor: levels(NAME_COLORS, 2), frame: levels(FRAMES, 2) };
  const needs = (kind, id) => (Object.hasOwn(NEEDS[kind], id) ? NEEDS[kind][id] : 0);
  const styleNeeds = (id, v) => { const s = BY[id], o = s && !s.t && s.opts.find((x) => x[0] === v); return (o && o[2]) || 0; };

  // A colour theme that is not for you becomes the basic colour nearest to it; a moving or metal one becomes Dark
  function basicFor(name) {
    const t = THEMES[name]; if (!t || ['donor', 'calm'].includes(t[5].g)) return 'Dark';
    const [r, g, b] = rgb(t[1]), hi = Math.max(r, g, b), d = hi - Math.min(r, g, b) || 1, h = ((hi === r ? (g - b) / d : hi === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360;
    return h < 28 || h >= 318 ? 'Red' : h < 72 ? 'Yellow' : h < 165 ? 'Green' : h < 195 ? 'Dark' : 'Blue';
  }
  // Take out everything that needs more than this level (a switch was turned off again, or a shared look had some)
  function undonor(p, level = 0) {
    const o = { ...p }, no = (kind, id) => needs(kind, id) > level;
    if (no('theme', o.theme)) o.theme = basicFor(o.theme);
    if (no('scene', o.scene)) o.scene = 'stars';
    if (o.shipModel && no('ship', o.shipModel)) o.shipModel = level ? 'capital' : 'fighter';
    if (o.shipPaint && no('paint', o.shipPaint.scheme)) o.shipPaint = { scheme: 'factory' };
    if (o.weapon) o.weapon = { ...o.weapon, laser: no('laser', o.weapon.laser) ? '' : o.weapon.laser || '', boom: no('boom', o.weapon.boom) ? 'classic' : o.weapon.boom || 'classic' };
    if (o.style) o.style = Object.fromEntries(Object.entries(o.style).filter(([k, v]) => styleNeeds(k, v) <= level));
    return o;
  }
  // The first thing in a style that needs more than this level: [its name, the level it needs], or null
  const tooMuch = (style, level = 0) => { for (const [k, v] of Object.entries(style || {})) { const n = styleNeeds(k, v); if (n > level) return [`${BY[k].name}: ${BY[k].opts.find((o) => o[0] === v)[1]}`, n]; } return null; };
  const donorIn = (style) => (tooMuch(style) || [''])[0];

  // Colours that walk through a list: t seconds in, one round in lap seconds -> [r, g, b]
  const rgb = (h) => { const n = parseInt(String(h).slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  function flowAt(colors, k) {
    const n = colors.length, x = (((k % 1) + 1) % 1) * n, i = Math.floor(x) % n, f = x - Math.floor(x), a = rgb(colors[i]), b = rgb(colors[(i + 1) % n]), s = f * f * (3 - 2 * f);
    return a.map((v, j) => Math.round(v + (b[j] - v) * s));
  }

  return { THEMES, GROUPS, DONOR_THEMES, FLOW, cleanFlow, SCENES, DONOR_SCENES, STYLE, SECTIONS, val, defOf, isDonorOpt, cleanStyle, donorIn, FONTS, PAINTS, LASERS, BOOMS, DONOR_PAINTS, DONOR_LASERS, DONOR_BOOMS, SHIPS, DONOR_SHIPS, BANNERS, NAME_COLORS, FRAMES, PIN_GLYPH, PIN_COLORS, ROLES, LOOKS, DONOR_FOR, SUPER_FOR, FREE_THEMES, SUPER_THEMES, SUPER_SHIPS, forWhom, mark, levelOf, needs, styleNeeds, tooMuch, basicFor, undonor, flowAt, rgb, HEX };
});
