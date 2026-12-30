// Every hotkey in one place (window.Keys; also used by main.js and src/core/api.js): which keys can be
// picked, their names, what a key press on the keyboard is called, and what each hotkey is set to now.
// A key is written the way Electron writes it: 'Control+Shift+Space', 'F9', 'num7', and 'Mouse4' for a
// mouse's side button (Windows only).
(function (root) {
  'use strict';
  const MODS = ['Control', 'Alt', 'Shift'], VK = { Control: 0x11, Alt: 0x12, Shift: 0x10 };
  // name -> [Windows key code, how it is shown]
  const KEYS = {};
  for (let i = 0; i < 26; i++) { const c = String.fromCharCode(65 + i); KEYS[c] = [65 + i, c]; }
  for (let i = 0; i < 10; i++) { KEYS[i] = [48 + i, String(i)]; KEYS['num' + i] = [0x60 + i, 'Num ' + i]; }
  for (let i = 1; i <= 24; i++) KEYS['F' + i] = [0x6f + i, 'F' + i];
  Object.assign(KEYS, {
    Space: [0x20, 'Space'], Tab: [0x09, 'Tab'], Backspace: [0x08, 'Backspace'], Capslock: [0x14, 'Caps Lock'], Scrolllock: [0x91, 'Scroll Lock'], Pause: [0x13, 'Pause'],
    Insert: [0x2d, 'Insert'], Delete: [0x2e, 'Delete'], Home: [0x24, 'Home'], End: [0x23, 'End'], PageUp: [0x21, 'Page Up'], PageDown: [0x22, 'Page Down'],
    Up: [0x26, 'Up'], Down: [0x28, 'Down'], Left: [0x25, 'Left'], Right: [0x27, 'Right'],
    nummult: [0x6a, 'Num *'], numadd: [0x6b, 'Num +'], numsub: [0x6d, 'Num -'], numdec: [0x6e, 'Num .'], numdiv: [0x6f, 'Num /'],
    ';': [0xba, ';'], '=': [0xbb, '='], ',': [0xbc, ','], '-': [0xbd, '-'], '.': [0xbe, '.'], '/': [0xbf, '/'], '`': [0xc0, '`'], '[': [0xdb, '['], '\\': [0xdc, '\\'], ']': [0xdd, ']'], "'": [0xde, "'"],
    Mouse3: [0x04, 'Middle mouse'], Mouse4: [0x05, 'Mouse 4'], Mouse5: [0x06, 'Mouse 5'],
  });
  const BY_CODE = new Map(Object.entries(KEYS).map(([k, v]) => [v[0], k]));
  // Windows and copy / paste need these
  const KEPT = { 'Alt+F4': 'closes programs', 'Alt+Tab': 'switches windows', 'Alt+Shift+Tab': 'switches windows', 'Control+Alt+Delete': 'belongs to Windows', 'Control+C': 'copies', 'Control+V': 'pastes', 'Control+X': 'cuts', 'Control+Z': 'undoes', 'Control+A': 'selects everything' };

  const split = (a) => { const s = String(a || ''), i = s.endsWith('++') ? s.length - 2 : s.lastIndexOf('+'); return [i < 0 ? [] : s.slice(0, i).split('+'), s.slice(i + 1)]; };
  // the same key written one way, or '' when it is no key we know
  function clean(a) {
    const [mods, key] = split(a);
    if (!KEYS[key] || mods.some((m) => !MODS.includes(m)) || new Set(mods).size !== mods.length) return '';
    const out = [...MODS.filter((m) => mods.includes(m)), key].join('+');
    return KEPT[out] ? '' : out;
  }
  const label = (a, none = 'None') => { const c = clean(a); if (!c) return none; const [mods, key] = split(c); return [...mods.map((m) => (m === 'Control' ? 'Ctrl' : m)), KEYS[key][1]].join('+'); };
  const codes = (a) => { const c = clean(a); if (!c) return []; const [mods, key] = split(c); return [...mods.map((m) => VK[m]), KEYS[key][0]]; };
  // without Ctrl or Alt the key does its own thing in every program too: it is only watched, never taken
  const bare = (a) => !/(^|\+)(Control|Alt)\+/.test(clean(a));
  // … and one you type with only counts while the game is in front (native/keywatch.cs has the same rule)
  const typing = (a) => { const v = codes(a).pop() || 0; return bare(a) && ((v >= 0x30 && v <= 0x5a) || (v >= 0x60 && v <= 0x6f) || v >= 0xba || [0x20, 0x08, 0x09].includes(v)); };
  const mouse = (a) => /Mouse\d$/.test(clean(a));

  // What was pressed: { key } a whole hotkey, { why } one that can't be used, or null (only Ctrl, Alt or Shift so far)
  function fromEvent(e) {
    const mods = [e.ctrlKey && 'Control', e.altKey && 'Alt', e.shiftKey && 'Shift'].filter(Boolean);
    let k;
    if (e.type === 'mousedown') { k = { 1: 'Mouse3', 3: 'Mouse4', 4: 'Mouse5' }[e.button]; if (!k) return null; } else {
      if (['Control', 'Alt', 'Shift', 'AltGraph'].includes(e.key)) return null;
      if (e.metaKey || e.key === 'Meta') return { why: 'The Windows key can\'t be part of a hotkey.' };
      const pad = /^Numpad(\d)$/.exec(e.code || '');
      if (e.shiftKey && /^Numpad(\d|Decimal)$/.test(e.code || '')) return { why: 'Shift turns the number pad into arrow keys: use Ctrl or Alt with it.' };
      k = pad ? 'num' + pad[1] : BY_CODE.get(e.keyCode);
    }
    if (!k) return { why: 'That key can\'t be used. Pick another one.' };
    const a = [...mods, k].join('+');
    return KEPT[a] ? { why: `${[...mods.map((m) => (m === 'Control' ? 'Ctrl' : m)), KEYS[k][1]].join('+')} ${KEPT[a]}: pick another one.` } : { key: a };
  }

  // Hotkeys that only work inside Dead Orbit's own windows (saved as prefs.appKeys)
  const APP = { search: ['Search everything', 'Control+K'], chat: ['Open the AI chat', 'Control+J'], mic: ['Ask the AI out loud in the chat', 'Control+M'], setup: ['New mission', 'Control+N'], launch: ['Launch screen', 'F11'] };
  const cleanApp = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, v]) => APP[k] && typeof v === 'string' && (v === '' || clean(v)) && !mouse(v)).map(([k, v]) => [k, clean(v)]));

  // What is set now: { id: key } for every hotkey (the desktop app tells; before that, and on a phone, the first ones)
  const FIRST = { helper: 'Control+Shift+Space', hide: 'Control+Shift+N', talk: 'Control+Shift+A', location: 'Control+Shift+1', nav: 'Control+Shift+2', guide: 'Control+Shift+3', quantum: 'Control+Shift+4', alerts: 'Control+Shift+5', vitals: 'Control+Shift+6', diamond: 'Control+Shift+7', crew: 'Control+Shift+8', timers: 'Control+Shift+9', all: 'Control+Shift+0', pins: 'Control+Shift+P', sos: 'Control+Shift+H', profile: 'Control+Shift+K', mark: 'Control+Shift+B', goto: 'Control+Shift+G', clear: 'Control+Shift+X', mute: 'Control+Shift+M', cockpit: 'Control+Shift+J', ...Object.fromEntries(Object.entries(APP).map(([k, v]) => [k, v[1]])) };
  let now = { ...FIRST };
  const use = (list) => { for (const x of Array.isArray(list) ? list : []) if (x && x.id in FIRST) now[x.id] = clean(x.key); return now; };
  const text = (id) => label(now[id], 'no key');
  // words written with the first keys, with the keys that are set now
  const BY_LABEL = new Map(Object.entries(FIRST).map(([id, k]) => [label(k), id]));
  const fill = (t) => String(t == null ? '' : t).replace(/\bCtrl\+(?:Shift\+(?:Space|[A-Z0-9])|[KJMN])\b/g, (m) => { const id = BY_LABEL.get(m); return id && now[id] !== FIRST[id] ? label(now[id], '(no key set)') : m; });
  // did this key press inside the app mean that hotkey? (⌘ counts as Ctrl on a Mac)
  function hit(e, id) {
    const want = clean(now[id]); if (!want || e.repeat) return false;
    const r = fromEvent(e.metaKey && !e.ctrlKey ? { type: e.type, key: e.key, code: e.code, keyCode: e.keyCode, ctrlKey: true, altKey: e.altKey, shiftKey: e.shiftKey } : e);
    return !!(r && r.key === want);
  }

  const api = { KEYS, APP, FIRST, clean, label, codes, bare, typing, mouse, fromEvent, cleanApp, use, text, fill, hit };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.Keys = api;
})(typeof window !== 'undefined' ? window : null);
