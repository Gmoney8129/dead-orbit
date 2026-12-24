// Linux: what native/keywatch.exe does on Windows, for the game overlay and the second screen.
//
// - Which window is in front, and where: X11 tools (xprop + xwininfo, from x11-utils / xorg-xprop
//   + xorg-xwininfo). This works on an X11 desktop and on Wayland desktops too, because Star
//   Citizen under Wine / Proton is an X11 (XWayland) window and Dead Orbit runs on XWayland as well
//   (main.js). Steam Deck Game Mode (gamescope) has no "window in front": there it looks for the
//   game's window by name and marks the overlay as gamescope's external overlay.
// - KDE Plasma on Wayland: those tools can't see a native Wayland window (Star Citizen on Wine's Wayland
//   driver), so there KWin itself is asked, through kdotool when it is installed. Found and first written
//   by a player on CachyOS; the X11 tools stay as the fallback.
// - Second-screen buttons: xdotool presses the button's key, only while the game is in front.
// The HUD hotkeys themselves are ordinary Electron global shortcuts on Linux (main.js).
// It only asks the window system about windows; it never reads or touches the game.
'use strict';
const { execFile } = require('child_process');
const fs = require('fs');

// Star Citizen's own window (not the RSI Launcher's)
const isGame = (cls, name) => /(^|[",\s])starcitizen(\.exe)?([",\s]|$)/i.test(cls || '') || /^"?Star Citizen"?$/i.test((name || '').trim());

// xprop -root _NET_ACTIVE_WINDOW -> "0x3a00007" or null
function parseActive(out) {
  const m = /window id # (0x[0-9a-f]+)/i.exec(out || '');
  return m && parseInt(m[1], 16) ? m[1] : null;
}
// xprop -id <id> WM_CLASS _NET_WM_NAME WM_NAME _NET_WM_PID -> { cls, name, pid }
function parseProps(out) {
  const cls = (/WM_CLASS\(STRING\) = (.*)/.exec(out || '') || [])[1] || '';
  const name = (/_NET_WM_NAME\(UTF8_STRING\) = "(.*)"/.exec(out || '') || /WM_NAME\(\w+\) = "(.*)"/.exec(out || '') || [])[1] || '';
  const pid = Number((/_NET_WM_PID\(CARDINAL\) = (\d+)/.exec(out || '') || [])[1]) || 0;
  return { cls, name, pid };
}
// Wine / Proton run the game as a process whose command line names StarCitizen.exe, whatever
// the window's class or title say (some setups give it the launcher's or wine's class)
function pidIsGame(pid, read = (f) => fs.readFileSync(f, 'utf8')) {
  if (!pid) return false;
  try { return /starcitizen\.exe/i.test(read('/proc/' + pid + '/cmdline').replace(/\0/g, ' ')); } catch { return false; }
}
// xwininfo -id <id> -> [x, y, w, h] in screen pixels, or null
function parseGeom(out) {
  const n = (re) => { const m = re.exec(out || ''); return m ? Number(m[1]) : NaN; };
  const g = [n(/Absolute upper-left X:\s*(-?\d+)/), n(/Absolute upper-left Y:\s*(-?\d+)/), n(/Width:\s*(\d+)/), n(/Height:\s*(\d+)/)];
  if (/Map State:\s*IsUnMapped/.test(out || '')) return null;
  return g.every(Number.isFinite) ? g : null;
}
// kdotool getactivewindow getwindowclassname getwindowname getwindowpid getwindowgeometry ->
// { id, cls, name, pid, rect } or null. The rect is in the desktop's units, not screen pixels.
const KDOTOOL = ['getactivewindow', 'getwindowclassname', 'getwindowname', 'getwindowpid', 'getwindowgeometry'];
function parseKdotool(out) {
  const lines = String(out || '').replace(/\r/g, '').split('\n');
  const i = lines.findIndex((l) => /^Window \{[^}]+\}$/.test(l));
  if (i < 3) return null;
  const pos = /Position:\s*(-?[\d.]+),(-?[\d.]+)/.exec(lines[i + 1] || ''), size = /Geometry:\s*([\d.]+)x([\d.]+)/.exec(lines[i + 2] || '');
  if (!pos || !size) return null;
  return { id: lines[i].slice(7), cls: lines[i - 3], name: lines[i - 2], pid: Number(lines[i - 1]) || 0, rect: [+pos[1], +pos[2], +size[1], +size[2]] };
}
// kdotool search ... getwindowgeometry -> the biggest window's rect in the desktop's units, or null
function parseKdoRects(out) {
  let best = null; const re = /Position:\s*(-?[\d.]+),(-?[\d.]+)[^\n]*\n\s*Geometry:\s*([\d.]+)x([\d.]+)/g;
  for (let m; (m = re.exec(String(out || '').replace(/\r/g, '')));) if (+m[3] >= 100 && +m[4] >= 100 && (!best || +m[3] * +m[4] > best[2] * best[3])) best = m.slice(1, 5).map(Number);
  return best;
}
// KWin's own description of its screens -> the size of the whole desktop in its units, [w, h] or null
// (gdbus prints the text on one line with \n written out)
function parseKwinDesk(out) {
  let w = 0, h = 0; const re = /Geometry:\s*(-?\d+),\s*(-?\d+),\s*(\d+)x(\d+)/g;
  for (let m; (m = re.exec(out || ''));) { w = Math.max(w, +m[1] + +m[3]); h = Math.max(h, +m[2] + +m[4]); }
  return w && h ? [w, h] : null;
}
// xwininfo -root -tree -> the biggest Star Citizen window: { id, rect }
function parseTree(out) {
  let best = null;
  for (const line of String(out || '').split('\n')) {
    const m = /^\s*(0x[0-9a-f]+)\s+(".*?"|\(has no name\))?:?\s*(\(.*?\))?\s+(\d+)x(\d+)\+(-?\d+)\+(-?\d+)\s+\+(-?\d+)\+(-?\d+)/i.exec(line);
    if (!m) continue;
    const name = (m[2] || '').replace(/^"|"$/g, ''), cls = m[3] || '';
    if (!isGame(cls, name)) continue;
    const w = +m[4], h = +m[5];
    if (w < 100 || h < 100) continue;
    if (!best || w * h > best.rect[2] * best.rect[3]) best = { id: m[1], rect: [+m[8], +m[9], w, h] };
  }
  return best;
}

// Star Citizen key names (src/core/game-keys.js SCAN) -> X keysyms for xdotool
const KEYSYM = {
  escape: 'Escape', minus: 'minus', equals: 'equal', backspace: 'BackSpace', tab: 'Tab', lbracket: 'bracketleft', rbracket: 'bracketright',
  enter: 'Return', lctrl: 'Control_L', semicolon: 'semicolon', apostrophe: 'apostrophe', grave: 'grave', lshift: 'Shift_L', backslash: 'backslash',
  comma: 'comma', period: 'period', slash: 'slash', rshift: 'Shift_R', np_multiply: 'KP_Multiply', lalt: 'Alt_L', space: 'space', capslock: 'Caps_Lock',
  numlock: 'Num_Lock', scrolllock: 'Scroll_Lock', np_subtract: 'KP_Subtract', np_add: 'KP_Add', np_period: 'KP_Decimal', np_enter: 'KP_Enter',
  rctrl: 'Control_R', np_divide: 'KP_Divide', ralt: 'Alt_R', home: 'Home', up: 'Up', pgup: 'Prior', left: 'Left', right: 'Right', end: 'End',
  down: 'Down', pgdn: 'Next', insert: 'Insert', delete: 'Delete',
};
function keysymOf(name) {
  if (KEYSYM[name]) return KEYSYM[name];
  if (/^[a-z0-9]$/.test(name)) return name;
  if (/^f([1-9]|1[0-2])$/.test(name)) return 'F' + name.slice(1);
  if (/^np_\d$/.test(name)) return 'KP_' + name.slice(3);
  return null;
}

function createLinuxFront({ log = () => {}, onFront = () => {}, env = process.env, run = execFile, every = 500, readProc, noOverlay = '', scale = () => 1, retry = 5000 } = {}) {
  const gamescope = !!(env.GAMESCOPE_WAYLAND_DISPLAY || /gamescope/i.test(env.XDG_CURRENT_DESKTOP || ''));
  // KDE Plasma: KWin keeps a full-screen window (Star Citizen in Borderless counts) above every
  // "always on top" window, but on-screen displays (the volume popup's window type) go above it.
  const kde = /kde|plasma/i.test(env.XDG_CURRENT_DESKTOP || '') || !!env.KDE_FULL_SESSION;
  // KDE on Wayland: '' not used, 'try' no answer yet, 'on' it answers, 'missing' kdotool isn't installed
  let kwin = kde && !gamescope && (env.WAYLAND_DISPLAY || env.XDG_SESSION_TYPE === 'wayland') ? 'try' : '';
  let misses = 0, nextTry = 0, sure = true, ticks = 0;
  let xk = 0, xkAt = 0, xkFor = ''; // X11 pixels per desktop unit, as measured; when, and for which window place
  let timer = null, busy = false, lastLine = '', why = '', tools = null, xdotool = null, front = null;
  let treeMode = gamescope;  // no _NET_ACTIVE_WINDOW from the window manager: look for the game's window instead
  let seen = null, seenId = '', logged = 0; // the window in front, for Locations › Game link and the log
  const props = new Map(); // window id -> is it the game (its class / name don't change)

  const sh = (cmd, args) => new Promise((res) => run(cmd, args, { timeout: 2500, env }, (e, out) => res(e ? { e, out: String(out || '') } : { out: String(out || '') })));

  async function check() {
    if (tools !== null) return tools;
    if (!env.DISPLAY) { why = 'no X display (start Dead Orbit from a normal desktop session)'; return (tools = false); }
    const a = await sh('xprop', ['-root', '_NET_ACTIVE_WINDOW']);
    const b = await sh('xwininfo', ['-version']);
    if (a.e && a.e.code === 'ENOENT') why = 'xprop is not installed (package x11-utils, or xorg-xprop)';
    else if (b.e && b.e.code === 'ENOENT') why = 'xwininfo is not installed (package x11-utils, or xorg-xwininfo)';
    else why = '';
    tools = !why;
    log('linux overlay: ' + (tools ? 'ready' + (gamescope ? ' (gamescope)' : '') : why));
    return tools;
  }

  function say(rect) {
    front = rect;
    const line = rect ? `FRONT 1 ${rect.join(' ')}` : 'FRONT 0';
    if (line !== lastLine) { lastLine = line; onFront(line); }
  }

  // the window in front, for Locations › Game link and the log
  function note(id, p) {
    if (id === seenId) return;
    seenId = id; seen = { cls: p.cls, name: p.name, game: p.game };
    if (logged++ < 40) log(`linux overlay: window in front: ${p.cls || '(no class)'} "${(p.name || '').slice(0, 60)}"${p.game ? ' = Star Citizen' : ''}`);
  }
  function over(g) {
    if (g && lastLine !== `FRONT 1 ${g.join(' ')}` && logged < 60) { logged++; log(`linux overlay: over the game at ${g[2]}x${g[3]}+${g[0]}+${g[1]}`); }
    say(g);
  }

  // KWin gives places in the desktop's units; X11 windows are placed in pixels. With screens at different
  // scales Electron's own scale can be another number than the one KWin uses (then the overlay landed on
  // the wrong screen), so measure it: the size of the X11 screen against the size of KWin's desktop.
  async function xscale(rect) {
    const now = Date.now(), at = rect.join(' ');
    if (xkAt && at === xkFor && now - xkAt < 15000) return xk || scale() || 1;
    xkAt = now; xkFor = at;
    const [a, b] = await Promise.all([sh('xwininfo', ['-root']), sh('gdbus', ['call', '--session', '--dest', 'org.kde.KWin', '--object-path', '/KWin', '--method', 'org.kde.KWin.supportInformation'])]);
    const root = parseGeom(a.out), desk = parseKwinDesk(b.out);
    let k = 0;
    if (root && desk) { const kw = root[2] / desk[0], kh = root[3] / desk[1]; if (kw >= 0.4 && kw <= 5 && Math.abs(kw - kh) < 0.03) k = desk[0] >= desk[1] ? kw : kh; }
    if (k !== xk || !k) if (logged < 60) { logged++; log(k ? `linux overlay: desktop ${desk.join('x')}, X11 screen ${root[2]}x${root[3]}: scale ${k.toFixed(3)} (Electron says ${scale()})` : 'linux overlay: could not measure the X11 scale, using ' + (scale() || 1)); }
    xk = k;
    return k || scale() || 1;
  }

  // Ask KWin. true: it answered (or it usually does, and this was one miss); false: use the X11 tools.
  // No answer at the start isn't final: it is asked again every few seconds.
  async function askKwin() {
    if (kwin !== 'on' && (kwin !== 'try' || Date.now() < nextTry)) return false;
    const r = await sh('kdotool', KDOTOOL), w = r.e ? null : parseKdotool(r.out);
    if (!w) {
      if (r.e && r.e.code === 'ENOENT') { kwin = 'missing'; log('linux overlay: kdotool is not installed: a game window on native Wayland can\'t be seen'); return false; }
      if (!misses++) log('linux overlay: kdotool gave no window' + (r.e ? ' (' + String(r.e.message || r.e).split('\n')[0].slice(0, 160) + ')' : ''));
      sure = false; // one miss doesn't blink the cards away, but no key is pressed on it
      if (kwin === 'on') { if (misses > 1) say(null); return true; }
      nextTry = Date.now() + retry;
      return false;
    }
    if (kwin !== 'on') { kwin = 'on'; log('linux overlay: ready (KDE, through kdotool)'); }
    misses = 0; sure = true;
    if (!props.has(w.id)) {
      if (props.size > 200) props.clear();
      props.set(w.id, { game: isGame(w.cls, w.name) || pidIsGame(w.pid, readProc), cls: w.cls, name: w.name });
    }
    const p = props.get(w.id), k = p.game ? await xscale(w.rect) : 1;
    note(w.id, p);
    // in screen pixels like the X11 tools; game-overlay.js divides by the same scale again
    over(p.game ? w.rect.map((n) => Math.round(n * k)) : null);
    return true;
  }

  async function poll() {
    if (busy) return;
    busy = true;
    try {
      if (await askKwin()) return;
      sure = true;
      if (!(await check())) return say(null);
      if (treeMode) { const g = parseTree((await sh('xwininfo', ['-root', '-tree'])).out); return say(g ? g.rect : null); }
      const root = (await sh('xprop', ['-root', '_NET_ACTIVE_WINDOW'])).out;
      if (/not found|no such atom/i.test(root)) { treeMode = true; log('linux overlay: the window manager does not say which window is in front; looking for the game window instead'); return; }
      const id = parseActive(root);
      if (!id) return say(null);
      if (!props.has(id)) {
        const p = parseProps((await sh('xprop', ['-id', id, 'WM_CLASS', '_NET_WM_NAME', 'WM_NAME', '_NET_WM_PID'])).out);
        if (props.size > 200) props.clear();
        props.set(id, { game: isGame(p.cls, p.name) || pidIsGame(p.pid, readProc), cls: p.cls, name: p.name });
      }
      const p = props.get(id);
      note(id, p);
      if (!p.game) return say(null);
      over(parseGeom((await sh('xwininfo', ['-id', id])).out));
    } catch (e) { log('linux overlay: ' + e.message); }
    finally { busy = false; }
  }

  return {
    gamescope,
    kde,
    get noOverlay() { return noOverlay; },   // why the overlay can't show (native Wayland); the second-screen buttons still work
    start() { if (!timer) { timer = setInterval(() => { if (kwin === 'on' && ticks++ % 2) return; poll(); }, every); poll(); } },
    stop() { if (timer) { clearInterval(timer); timer = null; } say(null); },
    running: () => !!timer,
    ready: () => kwin === 'on' || tools !== false,
    kwin: () => kwin,
    // where the game's window is even while it isn't in front (the Test button), or null
    async find() {
      if (kwin === 'on') {
        for (const by of [['--class', '^starcitizen'], ['--name', '^Star Citizen$']]) {
          const r = parseKdoRects((await sh('kdotool', ['search', ...by, 'getwindowgeometry'])).out);
          if (r) { const k = await xscale(r); return r.map((n) => Math.round(n * k)); }
        }
      }
      if (!(await check())) return null;
      const g = parseTree((await sh('xwininfo', ['-root', '-tree'])).out);
      return g ? g.rect : null;
    },
    seen: () => seen,
    last: () => lastLine || 'FRONT 0',
    why: () => (kwin === 'on' ? '' : why),
    inFront: () => !!front,
    status: async () => ({ available: kwin === 'on' || await check(), why: kwin === 'on' ? '' : why, gamescope }),
    // gamescope draws a window with this mark over the game (as it does for MangoHud's mangoapp)
    // false: the window isn't an X11 one after all. Then it must never show: on native Wayland it lands on
    // any screen and takes every click.
    markOverlay(xid) {
      if (!xid) return true;
      if (xid < 0x10000) { noOverlay = noOverlay || 'Dead Orbit was started for X11 but its windows are on Wayland, so it can\'t place the overlay over the game'; log('linux overlay: window ' + xid + ' is not an X11 window, Dead Orbit runs on Wayland: overlay off'); return false; }
      if (gamescope) sh('xprop', ['-id', String(xid), '-f', 'GAMESCOPE_EXTERNAL_OVERLAY', '32c', '-set', 'GAMESCOPE_EXTERNAL_OVERLAY', '1']);
      // KDE: an on-screen display (notification where that type isn't known), set before it is first shown
      if (kde) sh('xprop', ['-id', String(xid), '-f', '_NET_WM_WINDOW_TYPE', '32a', '-set', '_NET_WM_WINDOW_TYPE', '_KDE_NET_WM_WINDOW_TYPE_ON_SCREEN_DISPLAY,_NET_WM_WINDOW_TYPE_NOTIFICATION']).then((r) => log(r && r.e ? 'linux overlay: KDE window type not set (' + (r.e.message || r.e) + ')' : 'linux overlay: KDE: marked as an on-screen display so it stays over a full-screen game'));
      return true;
    },
    // a second-screen button: its keys down, held, up again (like keywatch's PRESS), game in front only
    async press(b, names) {
      if (xdotool === null) xdotool = !((await sh('xdotool', ['version'])).e);
      if (!xdotool) return { ok: false, why: 'xdotool' };
      const syms = (names || []).map(keysymOf);
      if (!syms.length || syms.some((s) => !s)) return { ok: false, why: 'nokey' };
      const hold = Math.max(20, Math.min(2000, Number(b.hold) || 60)), taps = Math.max(1, Math.min(3, Number(b.taps) || 1));
      for (let t = 0; t < taps; t++) {
        await poll();
        if (!front || !sure) return { ok: false, why: 'notfront' };
        await sh('xdotool', ['keydown', '--delay', '15', ...syms]);
        await new Promise((r) => setTimeout(r, hold));
        await sh('xdotool', ['keyup', '--delay', '10', ...syms.slice().reverse()]);
        if (t + 1 < taps) await new Promise((r) => setTimeout(r, 90));
      }
      return { ok: true, why: '' };
    },
  };
}

module.exports = { createLinuxFront, parseActive, parseProps, parseGeom, parseTree, parseKdotool, parseKdoRects, parseKwinDesk, isGame, pidIsGame, keysymOf };
