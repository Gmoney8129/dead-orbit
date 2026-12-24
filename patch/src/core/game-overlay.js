// The game overlay (Windows desktop app): cards drawn over Star Citizen with where you are,
// directions to a place you picked, a heading guide and quantum travel, from the game's own
// telemetry and /showlocation (src/core/telemetry.js).
//
// It is an ordinary see-through window of this app laid over the game's window: it can't be
// clicked (clicks go through to the game), never takes the keyboard, and shows only while the
// game's window is in front (the key watcher says so, native/keywatch.cs), unless "Always up
// front" is on: then it stays where the game is, or on the main screen, whatever is in front.
// It never draws inside, reads or touches the game. Over the game it needs Borderless or Windowed mode.
'use strict';

function createGameOverlay({ BrowserWindow, screen, preload, page, log = () => {}, prefs = () => ({ on: true }), isTest = false, linux = () => null, home = () => null, busy = () => false }) {
  let win = null, ready = false;
  let gameRect = null;       // the game's window on screen (physical pixels) while it is in front
  let realRect = null;       // the same, kept while a test shows the overlay somewhere else
  let lastRect = null;       // where the game's window was last seen in front (for "Always up front")
  let raise = null;          // keeps it above other windows that ask to be on top, while "Always up front" is on
  let hidden = false;        // hidden with the hotkey
  let want = false;          // something worth showing (telemetry, a location or a target)
  let testing = false;       // a test run's picture (main.js DEADORBIT_OVERLAYTEST)
  const queue = new Map();   // the newest message on each channel, for a window that is still loading

  // Clicks go through to the game. On X11 Electron drops this when the window is shown, moved or resized
  // (fixed in Electron 43.7 / 44.5), and then the overlay swallows every click: say it again after each.
  const LINUX = process.platform === 'linux'; let again = [], keepThrough = null;
  const through = () => { if (win && !win.isDestroyed()) win.setIgnoreMouseEvents(true); };
  function throughAgain() {
    if (!LINUX) return;
    again.forEach(clearTimeout);
    through();
    again = [60, 300, 1000].map((ms) => setTimeout(through, ms));
    // the desktop can also restyle the window by itself, so check back while it shows
    if (!keepThrough) { keepThrough = setInterval(() => { if (win && !win.isDestroyed() && win.isVisible()) through(); }, 2000); if (keepThrough.unref) keepThrough.unref(); }
  }

  function create() {
    win = new BrowserWindow({
      x: 0, y: 0, width: 800, height: 600,
      show: false, frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false,
      focusable: false, skipTaskbar: true, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false,
      alwaysOnTop: true, title: 'Dead Orbit Overlay',
      webPreferences: { preload, contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false },
    });
    win.setAlwaysOnTop(true, 'screen-saver');
    through();
    if (LINUX) for (const e of ['show', 'resize', 'move', 'restore', 'always-on-top-changed']) win.on(e, throughAgain);
    protect(); // left out of screen pictures, streams and recordings unless "Show on streams" is on
    win.setVisibleOnAllWorkspaces && win.setVisibleOnAllWorkspaces(true);
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (e) => e.preventDefault());
    win.webContents.on('did-finish-load', () => {
      ready = true;
      for (const [ch, p] of queue) win.webContents.send(ch, p);
    });
    win.webContents.on('render-process-gone', () => { ready = false; if (win && !win.isDestroyed()) win.webContents.reload(); });
    win.on('closed', () => { win = null; ready = false; });
    win.loadFile(page);
    // Linux, Steam Deck Game Mode: gamescope draws windows marked as its external overlay over the game;
    // KDE: marked as an on-screen display, which KWin keeps above a full-screen game
    const L = linux();
    if (L && L.markOverlay) try { const h = win.getNativeWindowHandle(); if (L.markOverlay(h.length >= 4 ? h.readUInt32LE(0) : 0) === false) { const w = win; win = null; w.destroy(); } } catch {}
  }

  // Locations › Game link › "Show on streams and recordings": off = content protection on
  function protect() {
    if (!win || win.isDestroyed() || isTest) return;
    try { win.setContentProtection(!(prefs() || {}).onStream); } catch {}
  }

  // where to draw it: over the game in front, or (Always up front) where the game was, or the main screen
  function where(p) {
    if (linux() && linux().noOverlay) return null; // native Wayland can't place it anywhere, and it would take the clicks
    if (gameRect || testing || !p.front) return gameRect;
    return lastRect || home() || null;
  }

  function place() {
    const p = prefs(), rect = where(p);
    // a test (Locations › Game link › Test, or a test run) shows it whatever the rest says
    const show = testing ? !!rect : !isTest && p.on && want && !hidden && !!rect;
    const keep = show && !testing && !!p.front;
    if (keep && !raise) raise = setInterval(() => { if (win && !win.isDestroyed() && win.isVisible() && !busy()) win.setAlwaysOnTop(true, 'screen-saver'); }, 2000);
    if (!keep && raise) { clearInterval(raise); raise = null; }
    if (!show) { if (win && win.isVisible()) win.hide(); return; }
    if (!win) create();
    if (!win) return; // it turned out not to be an X11 window
    const [x, y, w, h] = rect;
    let r = { x, y, width: w, height: h };
    try {
      if (process.platform === 'win32') r = screen.screenToDipRect(null, r);
      // X11 reports screen pixels; Electron places windows in its own units (pixels / scale)
      else { const k = screen.getPrimaryDisplay().scaleFactor || 1; if (k !== 1) r = { x: Math.round(x / k), y: Math.round(y / k), width: Math.round(w / k), height: Math.round(h / k) }; }
    } catch {}
    const b = win.getBounds();
    if (b.x !== r.x || b.y !== r.y || b.width !== r.width || b.height !== r.height) { win.setBounds(r); throughAgain(); }
    if (!win.isVisible()) { win.showInactive(); win.setAlwaysOnTop(true, 'screen-saver'); throughAgain(); }
  }

  return {
    // "FRONT 1 x y w h" / "FRONT 0" from the key watcher
    front(line) {
      const m = /^FRONT 1 (-?\d+) (-?\d+) (\d+) (\d+)/.exec(line || '');
      realRect = m && +m[3] > 100 && +m[4] > 100 ? [+m[1], +m[2], +m[3], +m[4]] : null;
      if (realRect) lastRect = realRect;
      if (testing) return;
      gameRect = realRect;
      place();
    },
    setWant(on) { if (want !== !!on) { want = !!on; place(); } },
    gameRect: () => gameRect,
    lastRect: () => lastRect,
    unhide() { if (hidden) { hidden = false; place(); } },
    toggleHidden() { hidden = !hidden; log('overlay ' + (hidden ? 'hidden' : 'shown') + ' with the hotkey'); place(); return hidden; },
    apply() { protect(); place(); if (win && ready) win.webContents.send('overlay', prefs()); queue.set('overlay', prefs()); },
    send(channel, payload) {
      queue.set(channel, payload);
      if (win && ready && !win.isDestroyed()) win.webContents.send(channel, payload);
    },
    // it follows the game window with native/keywatch.exe on Windows, X11 on Linux (src/core/linux-front.js)
    status: () => ({ available: process.platform === 'win32' || !!(linux() && linux().ready() && !linux().noOverlay), linux: linux() ? { why: linux().noOverlay || linux().why(), wayland: !!linux().noOverlay, gamescope: linux().gamescope, kde: !!linux().kde, kwin: linux().kwin ? linux().kwin() : '', seen: linux().seen ? linux().seen() : null } : null,
      on: !!prefs().on, gameInFront: !!gameRect, hidden, visible: !!(win && win.isVisible()) }),
    // false: it can't show on this desktop (status().linux.why says why)
    testShow(rect) { if (linux() && linux().noOverlay) return false; testing = true; gameRect = rect; place(); return !!win; },
    endTest() { testing = false; gameRect = realRect; place(); },
    capture: () => (win && !win.isDestroyed() ? win.webContents.capturePage() : null),
    destroy() { again.forEach(clearTimeout); if (keepThrough) { clearInterval(keepThrough); keepThrough = null; } if (raise) { clearInterval(raise); raise = null; } if (win && !win.isDestroyed()) win.destroy(); },
  };
}

module.exports = { createGameOverlay };
