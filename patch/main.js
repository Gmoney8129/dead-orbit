// Dead Orbit — Electron main process. The app's actions live in src/core/api.js
// (shared with the phone/web app); this file supplies the desktop parts: window,
// encrypted file storage, LAN sync, system notifications.
const { app, BrowserWindow, ipcMain, Notification, safeStorage, nativeTheme, shell, utilityProcess, globalShortcut, screen, protocol, net, clipboard } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const { createDataUpdate } = require('./src/core/data-update');
const { createGameLog } = require('./src/core/game-log');
const { createTelemetry } = require('./src/core/telemetry');
const { createGameOverlay } = require('./src/core/game-overlay');
const { createMfdServer } = require('./src/core/mfd-server');
const { createShipModels } = require('./src/core/ship-model');
const gameKeys = require('./src/core/game-keys');
const { createUpdater } = require('./src/core/updater');
const crypto = require('crypto');

// A separate profile (DEADORBIT_PROFILE=name) keeps its own data folder, e.g. for
// screenshot runs that must not touch the real data.
if (process.env.DEADORBIT_PROFILE) {
  app.setPath('userData', path.join(app.getPath('appData'), 'DeadOrbit-' + process.env.DEADORBIT_PROFILE.replace(/\W/g, '')));
} else {
  app.setPath('userData', path.join(app.getPath('appData'), 'DeadOrbit'));
}
// The released app takes no debugger: people can't open the pages' insides to turn things on for themselves.
if (app.isPackaged) for (const s of ['remote-debugging-port', 'remote-debugging-pipe', 'remote-debugging-address', 'remote-allow-origins', 'auto-open-devtools-for-tabs']) app.commandLine.removeSwitch(s);
app.on('web-contents-created', (e, wc) => { if (app.isPackaged) wc.on('devtools-opened', () => wc.closeDevTools()); });
// Windows decides a window is "covered" when a game fills the screen, and Chromium then
// stops drawing it: the helper opened over a game came up black for some players. Occlusion
// tracking is off for the whole app (the main window's animations already stop when it
// loses focus, so nothing extra runs behind a game).
if (process.platform === 'win32') app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
// Linux: the game overlay has to be an X11 window to sit over Star Citizen (an X11 window under
// Wine / Proton); native Wayland doesn't let an app place its windows. On an X11 desktop Dead Orbit
// is one anyway. On a Wayland desktop it runs natively unless "Overlay on Wayland" (Locations ›
// Game link) is on: then it runs on XWayland. Not the default since 1.51: on a KDE Wayland PC
// Dead Orbit's window couldn't draw under XWayland and never left the loading screen (1.49, 1.50).
// It is decided before the app starts, so it is a file; a start on XWayland whose page never
// starts turns it off again by itself (see xwaylandGuard). DEADORBIT_X11=1 / DEADORBIT_WAYLAND=1
// force one or the other.
const XWAYLAND_FILE = path.join(app.getPath('userData'), 'overlay-on-xwayland');
const XWAYLAND_FAILED = path.join(app.getPath('userData'), 'overlay-on-xwayland-failed');
const linuxStart = require('./src/core/linux-start');
const linuxPlan = linuxStart.plan({ platform: process.platform, env: process.env, args: process.argv.slice(1), chosen: process.platform === 'linux' && require('fs').existsSync(XWAYLAND_FILE) });
if (linuxPlan.restart) {
  // the same program again with X11 on its command line (what it prints stays in the same terminal)
  const again = require('child_process').spawn(process.execPath, linuxPlan.restart, { detached: true, stdio: 'inherit' });
  again.on('error', () => {});
  if (again.pid) { again.unref(); process.exit(0); }
}
const linuxWayland = linuxPlan.wayland, linuxOnX11 = linuxPlan.onX11;
// Restart so that the choice in the file is read again
const restartFresh = () => { app.relaunch({ args: linuxStart.plain(process.argv.slice(1)) }); app.exit(0); };
// native Wayland: hotkeys through the desktop's global shortcuts portal
if (linuxWayland && !linuxOnX11) app.commandLine.appendSwitch('enable-features', 'GlobalShortcutsPortal');
// Settings > In-game Helper > "Draw without the graphics card": for graphics drivers that
// still show the helper black. It has to be decided before the app starts, so it is a file.
const SOFT_DRAW_FILE = path.join(app.getPath('userData'), 'draw-without-gpu');
const softDraw = require('fs').existsSync(SOFT_DRAW_FILE);
if (softDraw) app.disableHardwareAcceleration();

const { Database } = require('./src/database/db');
const users = require('./src/logic/users/users');
const { LanSync } = require('./src/logic/sync/lan');
const { CloudSync } = require('./src/logic/sync/cloud');
const { createCore } = require('./src/core/api');
const { createBrain } = require('./src/logic/ai/brain');
const { createDiscordBot, cleanToken } = require('./src/logic/discord/bot');

let win = null;
let db = null;
let lan = null;
let cloud = null;
let core = null;
let tickTimer = null;
const lastLog = [];

function log(msg) {
  lastLog.push(`${new Date().toISOString()} ${msg}`);
  if (lastLog.length > 100) lastLog.shift();
  console.log(msg);
}

function send(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
  // The helper only needs to know when data changed (search reads the missions).
  if (channel === 'changed' && helperWin && !helperWin.isDestroyed()) helperWin.webContents.send(channel, payload);
  if (channel === 'changed' && popWin && !popWin.isDestroyed()) popWin.webContents.send(channel, payload); // its theme and cursor
  // the overlay's Crew card: someone shared (or stopped sharing) where they are
  if (channel === 'share' && overlay) overlay.send('share', payload);
  // the second screen's Crew panel and Timers too
  if ((channel === 'share' || channel === 'timers') && mfd) mfdCrewSoon();
  // and its Timers card: a refinery timer was added, removed or finished
  if (channel === 'timers' && overlay) { overlay.send('timers', payload); overlay.setWant(wantOverlay()); }
}

// ---- In-game helper ----
// A small always-on-top window with search and the AI, shown and hidden with a global
// hotkey (Ctrl+Shift+Space by default). It is an ordinary window of this app: it never
// reads, injects into or draws inside a game, so anti-cheat has nothing to see. Over a
// game it shows in Borderless / Windowed mode (not exclusive full screen).
let helperWin = null;
let helperKey = null; // the hotkey registered right now
let helperErr = '';   // why the hotkey could not be registered, if it could not
const HELPER_SIZE = { width: 460, height: 660 };
let shownAt = 0;
let layered = false; // setOpacity below 100% makes it a layered window (black on some graphics drivers)
let paintCheck = null; // the "did the page draw?" check after each show
// What the helper did, for when it misbehaves over a game: kept with the app's log,
// and written to a file when DEADORBIT_HELPERLOG names one.
function hlog(msg) {
  log('helper: ' + msg);
  if (process.env.DEADORBIT_HELPERLOG) try { require('fs').appendFileSync(process.env.DEADORBIT_HELPERLOG, `[${new Date().toLocaleTimeString()}] ${msg}\n`); } catch {}
}

function helperPrefs() {
  const p = (db && db.getSetting('prefs', {})) || {};
  return {
    on: p.helper !== false,
    key: process.env.DEADORBIT_HELPERKEY || p.helperKey || 'Control+Shift+Space', // env: test copies beside the real app
    opacity: Number.isFinite(p.helperOpacity) ? p.helperOpacity : 1,
    autoHide: p.helperAutoHide !== false,
  };
}

// Saved position, kept only if it is still on a connected screen.
function helperBounds() {
  const b = db && db.getSetting('helper_bounds');
  const ok = b && [b.x, b.y, b.width, b.height].every(Number.isFinite) &&
    screen.getAllDisplays().some((d) => { const a = d.workArea; return b.x + 60 > a.x && b.x + 60 < a.x + a.width && b.y + 20 > a.y && b.y + 20 < a.y + a.height; });
  if (ok) return { x: b.x, y: b.y, width: Math.max(340, b.width), height: Math.max(380, b.height) };
  // First time: top right of the screen the mouse is on (where the game is).
  const a = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  return { x: a.x + a.width - HELPER_SIZE.width - 28, y: a.y + 28, ...HELPER_SIZE };
}

function createHelper() {
  helperWin = new BrowserWindow({
    ...helperBounds(),
    minWidth: 340,
    minHeight: 380,
    frame: false,
    show: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    backgroundColor: '#05060A',
    title: 'Dead Orbit Helper',
    icon: appIconFile(),
    // backgroundThrottling off: hidden most of the time, it must draw at once when shown.
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false },
  });
  layered = false;
  // Above borderless full-screen games too.
  helperWin.setAlwaysOnTop(true, 'screen-saver');
  helperWin.loadFile(path.join(__dirname, 'src/ui/helper/helper.html'));
  helperWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  helperWin.webContents.on('will-navigate', (e) => e.preventDefault());
  // Click back into the game and it gets out of the way (Settings can turn this off).
  helperWin.on('blur', () => {
    const ms = Date.now() - shownAt;
    hlog('blur, ' + ms + ' ms after show');
    // A game can take focus back for a moment as the helper opens: don't count that.
    if (ms > 700 && helperPrefs().autoHide && helperWin && helperWin.isVisible()) helperWin.hide();
  });
  helperWin.on('focus', () => hlog('focus, ' + (Date.now() - shownAt) + ' ms after show'));
  helperWin.on('show', () => hlog('window shown'));
  helperWin.on('hide', () => hlog('window hidden'));
  let saveT = null;
  const save = () => {
    clearTimeout(saveT);
    saveT = setTimeout(() => { if (helperWin && !helperWin.isDestroyed()) db.setSetting('helper_bounds', helperWin.getBounds()); }, 400);
  };
  helperWin.on('moved', save);
  helperWin.on('resized', save);
  helperWin.on('closed', () => (helperWin = null));
  // The page crashed or was killed (low memory, a driver reset): load it again rather than
  // leave an empty black window.
  helperWin.webContents.on('render-process-gone', (e, d) => {
    hlog('page gone: ' + (d && d.reason));
    if (helperWin && !helperWin.isDestroyed()) helperWin.webContents.reload();
  });
}

// Only a see-through setting makes the window layered; at 100% it stays an ordinary window.
function setHelperOpacity(op) {
  if (!helperWin) return;
  if (op < 1 || layered) { helperWin.setOpacity(op); layered = true; }
}

// After each show the page says when it has drawn a frame. No answer in time: ask Chromium
// to draw again, then reload the page, so the player never sits looking at a black box.
function checkHelperPainted() {
  clearTimeout(paintCheck);
  let step = 0;
  const next = () => {
    paintCheck = setTimeout(() => {
      if (!helperWin || helperWin.isDestroyed() || !helperWin.isVisible()) return;
      step++;
      hlog(`no frame from the page ${step === 1 ? '1.5 s after show: redrawing' : 'after a redraw: reloading it'}`);
      if (step === 1) { helperWin.webContents.invalidate(); next(); }
      else {
        helperWin.webContents.once('did-finish-load', () => helperWin && helperWin.isVisible() && helperWin.webContents.send('helper-shown'));
        helperWin.webContents.reload();
      }
    }, 1500);
  };
  next();
}
// The graphics process crashed (a driver reset, a game grabbing the GPU): Chromium starts a
// new one, but a window that is up may keep the black it was left with until it draws again.
app.on('child-process-gone', (e, d) => {
  if (!d || d.type !== 'GPU') return;
  hlog('graphics process gone: ' + d.reason);
  if (helperWin && !helperWin.isDestroyed() && helperWin.isVisible()) { helperWin.webContents.invalidate(); checkHelperPainted(); }
});
function helperPainted() {
  clearTimeout(paintCheck);
  paintCheck = null;
  return true;
}

function showHelper() {
  if (!helperWin) return;
  shownAt = Date.now();
  setHelperOpacity(helperPrefs().opacity);
  helperWin.show();
  helperWin.moveTop();
  helperWin.focus();
  helperWin.webContents.invalidate();
  helperWin.webContents.send('helper-shown');
  checkHelperPainted();
  // Opened from inside a game, Windows may refuse to hand over the keyboard: the key
  // watcher brings the window forward properly.
  setTimeout(() => { if (helperWin && helperWin.isVisible() && !helperWin.isFocused()) focusViaWatcher(); }, 80);
  setTimeout(restoreCaps, 220);
  for (const ms of [300, 1500, 3000]) setTimeout(() => {
    if (!helperWin) return;
    hlog(`after ${ms} ms: visible ${helperWin.isVisible()}, focused ${helperWin.isFocused()}, on top ${helperWin.isAlwaysOnTop()}`);
    if (process.env.DEADORBIT_KEYDEBUG && watcher) { const h = helperWin.getNativeWindowHandle(); try { watcher.stdin.write('FG ' + (h.length >= 8 ? h.readBigUInt64LE(0) : h.readUInt32LE(0)) + '\n'); } catch {} }
  }, ms);
}

let lastToggle = 0;
function toggleHelper(from = 'hotkey') {
  if (cloud && cloud.gate) return; // the app is locked (blocked, signed out, too old)
  // The Windows hotkey and the key watcher both see one press outside games: act once.
  if (Date.now() - lastToggle < 350) return !!(helperWin && helperWin.isVisible());
  lastToggle = Date.now();
  hlog(from + ' pressed' +(helperWin ? `; visible ${helperWin.isVisible()}, focused ${helperWin.isFocused()}` : '; first time'));
  if (!helperWin) {
    createHelper();
    helperWin.once('ready-to-show', showHelper);
    return true;
  }
  if (helperWin.isVisible()) {
    // Caps Lock key: fix the capitals while the helper still has the keyboard, then hide.
    if (isCaps(helperPrefs().key) && helperWin.isFocused()) { restoreCaps(); setTimeout(() => helperWin && helperWin.hide(), 120); }
    else helperWin.hide();
    return false;
  }
  showHelper();
  return true;
}

// (Re)register the hotkey after Settings change it.
function applyHelper() {
  if (process.env.DEADORBIT_CAPTURE) { helperErr = 'Test run: no hotkey.'; return; } // test runs never grab a system-wide key
  const h = helperPrefs();
  const want = h.on ? h.key : null;
  if (want !== helperKey) {
    if (helperKey) globalShortcut.unregister(helperKey);
    helperKey = null;
    helperErr = '';
    // Caps Lock keys on Windows go through the key watcher only: a Windows hotkey on
    // Caps Lock would take it away from every other program.
    if (want && isCaps(want) && process.platform === 'win32') {
      hlog(`hotkey ${want}: key watcher only`);
    } else if (want) {
      let ok = false;
      try { ok = globalShortcut.register(want, () => toggleHelper('hotkey')); } catch (e) { helperErr = e.message; }
      if (ok) helperKey = want;
      else helperErr = helperErr || 'Another program is already using that key. Pick a different one.';
      hlog(ok ? `hotkey ${want} ready` : `hotkey ${want} NOT registered: ${helperErr}`);
    }
  }
  watchKeys(want);
  if (helperWin) {
    if (!h.on) helperWin.hide();
    else setHelperOpacity(h.opacity);
  }
}

// ---- Key watcher (Windows, native/keywatch.cs) ----
// Games like Star Citizen keep ordinary hotkeys from reaching other programs while they
// have focus. This small program only checks whether the helper's own keys are held down
// and says HIT; it never reads other keys or touches the game.
let watcher = null;
const VK = { Control: 0x11, Shift: 0x10, Alt: 0x12, Space: 0x20, Capslock: 0x14 };
const isCaps = (accel) => /(^|\+)Capslock$/.test(accel || '');
// Caps Lock as the key: once the helper has the keyboard, put Caps Lock back the way it was.
function restoreCaps() {
  if (watcher && isCaps(helperPrefs().key) && helperWin && helperWin.isFocused()) try { watcher.stdin.write('CAPS\n'); } catch {}
}
const vkCodes = (accel) => String(accel || '').split('+')
  .map((k) => VK[k] || (/^F([1-9]|1[0-2])$/.test(k) ? 0x6f + Number(k.slice(1)) : /^[A-Z0-9]$/.test(k) ? k.charCodeAt(0) : 0))
  .filter(Boolean);
function watchKeys(accel) {
  if (process.platform === 'linux') return linuxWatch();
  if (process.platform !== 'win32' || process.env.DEADORBIT_CAPTURE) return;
  const codes = accel ? vkCodes(accel) : [];
  if (watcher) { try { watcher.stdin.write('KEYS ' + codes.join(' ') + '\n'); } catch {} watchFront(); return; }
  if (!codes.length && !overlayPrefs().on && !overlayPrefs().cardKeys.all && !mfdButtonsOn()) return;
  const exe = app.isPackaged ? path.join(process.resourcesPath, 'keywatch.exe') : path.join(__dirname, 'native', 'keywatch.exe');
  try {
    const p = require('child_process').spawn(exe, codes.map(String), { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
    p.on('error', (e) => { hlog('key watcher failed: ' + e.message); if (watcher === p) watcher = null; });
    p.on('exit', (c) => { hlog('key watcher stopped (' + c + ')'); if (watcher === p) watcher = null; });
    let buf = '';
    p.stdout.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (line === 'HIT') toggleHelper('key watcher');
        else if (line === 'HIT2') { if (overlay) overlay.toggleHidden(); }
        else if (line.startsWith('FRONT ')) { if (overlay) overlay.front(line); }
        else if (line.startsWith('HITN ')) cardKey(line.slice(5).trim());
        else if (line.startsWith('PRESSED ')) { const [, n, ok, why] = line.split(' '); const w = pressWait.get(n); if (w) { pressWait.delete(n); w({ ok: ok === '1', why: why || '' }); } }
        else if (line === 'READY') hlog('key watcher ready');
        else if (line.startsWith('KEY ')) hlog('watched key down: ' + line.slice(4)); // DEADORBIT_KEYDEBUG only
        else if (line.startsWith('FG ')) hlog(line); // DEADORBIT_KEYDEBUG only
      }
    });
    watcher = p;
    watchFront();
  } catch (e) { hlog('key watcher failed: ' + e.message); }
}
// The game overlay asks the key watcher which window is in front, and for its hide/show key.
function watchFront() {
  if (process.platform === 'linux') return linuxWatch();
  if (!watcher) return;
  const o = overlayPrefs();
  try {
    watcher.stdin.write('FRONT ' + (o.on ? 'on' : 'off') + '\n');
    watcher.stdin.write('KEYS2 ' + (o.on && o.hideKey ? vkCodes(o.hideKey).join(' ') : '') + '\n');
    // card keys work while the overlay is on; Show all also turns it back on
    const named = Object.entries(o.cardKeys).filter(([k, v]) => v && (o.on || k === 'all' || k === 'mute')).map(([k, v]) => k + ':' + vkCodes(v).join(','));
    watcher.stdin.write('KEYSN ' + named.join(' ') + '\n');
  } catch {}
}

// ---- Linux (src/core/linux-front.js): the game window in front from X11, HUD keys as global shortcuts ----
let lin = null, linKeys = [];
function linuxFront() {
  if (!lin && process.platform === 'linux' && !process.env.DEADORBIT_CAPTURE) {
    // native Wayland: the second-screen buttons still work (xdotool reaches the game), the overlay can't
    const noOverlay = linuxOnX11 ? '' : 'Dead Orbit runs natively on Wayland, so it can\'t place the overlay over the game. Turn on "Overlay on Wayland" below (Dead Orbit restarts on XWayland)';
    lin = require('./src/core/linux-front').createLinuxFront({ log: hlog, noOverlay, scale: () => screen.getPrimaryDisplay().scaleFactor || 1, onFront: (l) => { if (overlay && linuxOnX11 && !overlayPrefs().fullScreen) overlay.front(l); } }); // the whole-screen choice ignores it
    if (noOverlay) hlog('linux overlay: off, Dead Orbit runs natively on Wayland (Locations › Game link › Overlay on Wayland)');
  }
  return lin;
}
// "Overlay on Wayland" on, and the window's page never started (it couldn't draw under XWayland on
// that PC): turn the choice off, say why next time, and start again natively.
let pageStarted = false;
function xwaylandGuard() {
  if (!linuxWayland || !linuxOnX11 || process.env.DEADORBIT_X11 || !fs.existsSync(XWAYLAND_FILE)) return;
  setTimeout(() => {
    if (pageStarted) return;
    log('xwayland: the window didn\'t start in 25 s on XWayland: turning "Overlay on Wayland" off and restarting natively');
    try { fs.rmSync(XWAYLAND_FILE, { force: true }); fs.writeFileSync(XWAYLAND_FAILED, String(Date.now())); } catch (e) { log('xwayland: ' + e.message); return; }
    restartFresh();
  }, 25000);
}
// the main screen in screen pixels, as a "FRONT" rect
let overlayTestTimer = null;
function primaryRect() {
  const d = screen.getPrimaryDisplay(), b = d.bounds, k = d.scaleFactor || 1;
  return [Math.round(b.x * k), Math.round(b.y * k), Math.round(b.width * k), Math.round(b.height * k)];
}
// Linux "whole screen" choice: the overlay covers the main screen while the game runs (telemetry connected)
function linuxFullFront() {
  if (process.platform !== 'linux' || !linuxOnX11 || !overlay || !overlayPrefs().fullScreen) return;
  const up = telemetry && telemetry.status().state === 'connected';
  overlay.front(up ? 'FRONT 1 ' + primaryRect().join(' ') : 'FRONT 0');
}
function linuxWatch() {
  const L = linuxFront();
  if (!L) return;
  const o = overlayPrefs();
  if (o.fullScreen && !mfdButtonsOn()) L.stop();
  else if (o.on || mfdButtonsOn()) L.start(); else L.stop();
  linuxFullFront();
  // X11 key grabs: they reach Dead Orbit while the game (an X11 window under Wine / Proton) is in front
  for (const k of linKeys) try { globalShortcut.unregister(k); } catch {}
  linKeys = [];
  const reg = (accel, fn) => {
    if (!accel || accel === helperKey || linKeys.includes(accel)) return;
    try { if (globalShortcut.register(accel, fn)) linKeys.push(accel); else hlog('linux hotkey ' + accel + ' is taken by another program'); } catch (e) { hlog('linux hotkey ' + accel + ': ' + e.message); }
  };
  if (o.on && o.hideKey) reg(o.hideKey, () => { if (overlay) overlay.toggleHidden(); });
  for (const [k, v] of Object.entries(o.cardKeys)) if (v && (o.on || k === 'all' || k === 'mute')) reg(v, () => cardKey(k));
}

// A card's show / hide key (or Show all) was pressed: change it and say so on the overlay.
function cardKey(id) {
  if (!game) return;
  // bookmark keys: the app's window keeps the bookmarks (Locations › Saved spots) and works out your spot
  if (id === 'mark' || id === 'goto') { log('overlay key: ' + CARD_NAMES[id]); if (win && !win.isDestroyed()) win.webContents.send('bookmark-key', { id }); return; }
  // SOS: send one (with where you are), or cancel yours
  // overlay profiles (Settings › Game Overlay Look): swap to the next one
  if (id === 'profile') { const r = game.nextOverlayProfile(); log('overlay key: profile ' + (r ? r.name : 'none')); game.note(r ? `Overlay: ${r.name}` : 'No overlay profiles yet: save one in Settings › Game Overlay Look'); return; }
  if (id === 'sos') { try { const r = core.api['shares.sosToggle'](); log('overlay key: SOS ' + (r.on ? 'sent' : 'cancelled')); game.note(r.on ? '🚨 SOS sent to the crew · press again to cancel' : 'SOS cancelled'); } catch (e) { game.note('SOS: ' + e.message); } return; }
  // spoken alerts: quiet, or heard again (the app and the cockpit screens)
  if (id === 'mute') { ask('prefs.voice').then((v) => { if (!v.on) { game.note('Voice alerts are off: switch them on in Settings'); return null; } return ask('prefs.set', { voice: { ...v, muted: !v.muted } }).then(() => { log('overlay key: voice alerts ' + (v.muted ? 'on' : 'muted')); game.note(v.muted ? '🔊 Voice alerts on' : '🔇 Voice alerts muted'); }); }).catch(() => {}); return; }
  // clear the directions (you made it, or changed your mind)
  if (id === 'clear') { const had = game.navTarget(); game.setNavTarget(null); log('overlay key: Clear directions'); game.note(had ? 'Directions cleared' : 'No directions to clear'); return; }
  if (!(id === 'all' || CARD_IDS.includes(id))) return;
  const o = overlayPrefs();
  const next = id === 'all' ? game.setOverlayPrefs({ showAll: true }) : game.setOverlayPrefs({ cards: { [id]: !(o.cards[id] !== false) } });
  const note = id === 'all' ? 'All overlay cards shown' : CARD_NAMES[id] + (next.cards[id] ? ' shown' : ' hidden');
  log('overlay key: ' + note);
  if (overlay) overlay.send('overlay-note', { text: note, at: Date.now() });
  if (win && !win.isDestroyed()) win.webContents.send('overlay-prefs', next);
}

// Second-screen buttons: the key watcher presses a button's key, only into Star Citizen.
let pressN = 0;
const pressWait = new Map();
const mfdPrefs = () => ({ on: false, port: 8742, key: '', buttons: false, ...((db && db.getSetting('mfd_prefs', null)) || {}) });
const mfdButtonsOn = () => { const p = mfdPrefs(); return !!(p.on && p.buttons); };
function pressKey(b) {
  return new Promise((resolve) => {
    if (process.env.DEADORBIT_PRESSTEST) return resolve({ ok: true, why: 'test', sent: gameKeys.command(b, 0) }); // test runs press nothing
    if (process.platform === 'linux') {
      const L = linuxFront();
      if (!L) return resolve({ ok: false, why: 'linux' });
      if (!L.running()) linuxWatch();
      return L.press(b, b.codes ? String(b.key || '').split('+') : []).then(resolve, () => resolve({ ok: false, why: 'xdotool' }));
    }
    if (process.platform !== 'win32') return resolve({ ok: false, why: 'windows' });
    if (!watcher) watchKeys(helperPrefs().on ? helperPrefs().key : null);
    const cmd = gameKeys.command(b, String(pressN + 1));
    if (!cmd) return resolve({ ok: false, why: 'nokey' });
    if (!watcher) return resolve({ ok: false, why: 'watcher' });
    const n = String(++pressN);
    const t = setTimeout(() => { pressWait.delete(n); resolve({ ok: false, why: 'timeout' }); }, 4000);
    pressWait.set(n, (r) => { clearTimeout(t); resolve(r); });
    try { watcher.stdin.write(cmd + '\n'); } catch { clearTimeout(t); pressWait.delete(n); resolve({ ok: false, why: 'watcher' }); }
  });
}

// ---- Game telemetry, /showlocation and the overlay (src/core/telemetry.js, game-overlay.js) ----
let telemetry = null;
let overlay = null;
const OVERLAY_KEYS = ['Control+Shift+N', 'Control+Shift+O', 'Alt+Shift+N', ''];
// Show / hide keys for each overlay card, and one that shows every card again.
let liveSent = { moved: -1, at: 0 };
let sosUntil = 0; // an SOS came in: keep the overlay up until then
// refinery timers still running: the overlay's Timers card stays up over the game
const timersLeft = () => { try { return db ? require('./src/logic/timers/timers').left(db.getSetting('timers', [])) : 0; } catch { return 0; } };
let liveTrack = { fix() {}, frame() {}, estimate: () => null }; // replaced once the app is ready
// flight … contract: the game's telemetry as cards (the second screen's pages), off until turned on
const TELEMETRY_CARDS = ['flight', 'ship', 'power', 'combat', 'body', 'contract'];
const CARD_IDS = ['location', 'nav', 'diamond', 'pins', 'crew', 'timers', 'guide', 'quantum', 'alerts', 'vitals', ...TELEMETRY_CARDS];
const CARD_NAMES = { location: 'Your spot', nav: 'Directions', diamond: 'Diamond', pins: 'Pinned', crew: 'Crew locations', timers: 'Refinery timers', sos: 'SOS (send / cancel)', profile: 'Next overlay profile', mark: 'Bookmark my spot', goto: 'Directions to my bookmarks', clear: 'Clear directions', mute: 'Mute voice alerts', guide: 'Heading tape', quantum: 'Quantum', alerts: 'Ground warnings', vitals: 'Low oxygen, health, fuel', flight: 'Flight', ship: 'Ship', power: 'Power', combat: 'Combat', body: 'Character', contract: 'Contract', all: 'Show all' };
const CARD_KEY_CHOICES = ['', ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n) => 'Control+Shift+' + n), ...'BGHJKLMPUXY'.split('').map((n) => 'Control+Shift+' + n), ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n) => 'Alt+Shift+' + n)];
const CARD_KEY_DEFAULTS = { location: 'Control+Shift+1', nav: 'Control+Shift+2', guide: 'Control+Shift+3', quantum: 'Control+Shift+4', alerts: 'Control+Shift+5', vitals: 'Control+Shift+6', diamond: 'Control+Shift+7', pins: 'Control+Shift+P', crew: 'Control+Shift+8', timers: 'Control+Shift+9', sos: 'Control+Shift+H', profile: 'Control+Shift+K', mark: 'Control+Shift+B', goto: 'Control+Shift+G', clear: 'Control+Shift+X', mute: 'Control+Shift+M', all: 'Control+Shift+0', flight: '', ship: '', power: '', combat: '', body: '', contract: '' };
// Pinned rows: [{ id, title, note, cols: [[label, value]…], text }], a few short strings each.
function cleanPins(list) {
  const str = (v, n) => String(v == null ? '' : v).slice(0, n);
  return (Array.isArray(list) ? list : []).filter((x) => x && typeof x === 'object' && x.id && x.title).slice(0, 10).map((x) => ({
    id: str(x.id, 80), title: str(x.title, 60), note: str(x.note, 30), text: str(x.text, 200),
    cols: (Array.isArray(x.cols) ? x.cols : []).slice(0, 8).filter((c) => Array.isArray(c)).map((c) => [str(c[0], 14), str(c[1], 14)]),
  }));
}
// a key picked for something else before muting came (1.58) stays with it
const freeMute = (keys, saved) => (!(saved && 'mute' in saved) && Object.entries(keys).some(([k, v]) => k !== 'mute' && v === keys.mute) ? { ...keys, mute: '' } : keys);
function overlayPrefs() {
  const o = (db && db.getSetting('overlay_prefs', null)) || {};
  return {
    on: o.on !== false,
    hideKey: OVERLAY_KEYS.includes(o.hideKey) ? o.hideKey : OVERLAY_KEYS[0],
    cards: { location: true, nav: true, diamond: true, pins: true, crew: true, timers: true, guide: true, quantum: true, alerts: true, vitals: true, flight: false, ship: false, power: false, combat: false, body: false, contract: false, ...(o.cards || {}) },
    scale: Math.min(1.6, Math.max(0.7, +o.scale || 1)),
    corner: ['top-left', 'top-right', 'bottom-left', 'bottom-right'].includes(o.corner) ? o.corner : 'top-right',
    keys: OVERLAY_KEYS,
    cardKeys: freeMute(Object.fromEntries(Object.keys(CARD_KEY_DEFAULTS).map((k) => [k, CARD_KEY_CHOICES.includes((o.cardKeys || {})[k]) ? o.cardKeys[k] : CARD_KEY_DEFAULTS[k]])), o.cardKeys),
    cardKeyChoices: CARD_KEY_CHOICES,
    cardNames: CARD_NAMES,
    helperKey: helperPrefs().on ? helperPrefs().key : '', // named on the overlay's hint card
    pins: cleanPins(o.pins), // rows pinned from the app (Mining › Cheat sheet, shift+click) shown on the right of the game
    // Settings › Game Overlay Look (src/core/overlay-style.js)
    layout: OS.cleanLayout(o.layout),
    style: OS.cleanStyle(o.style),
    // Linux: when the game's window can't be found, cover the whole main screen while the game runs
    fullScreen: !!o.fullScreen,
    // show it on streams, screen shares and recordings (off: left out of them, so your spot stays private)
    onStream: !!o.onStream,
    // "Always up front": it stays up when another window is in front of the game, or the game isn't running
    front: !!o.front,
    profiles: OS.cleanProfiles(o.profiles, CARD_IDS),
    profile: typeof o.profile === 'string' ? o.profile.slice(0, 40) : '',
    layoutIds: OS.LAYOUT_IDS,
  };
}
const OS = require('./src/core/overlay-style');
function navTarget() { return (db && db.getSetting('nav_target', null)) || null; }
// One update to every window that shows the game's readings.
function sendGame(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
  if (overlay) overlay.send(channel, payload);
  if (mfd) mfd.push(channel, payload);
}
let mfd = null;
// cockpit windows (the second screen on this PC); the server stays up on 127.0.0.1 while one is open
const cockpitWins = new Set();
function openCockpitWin(url) {
  const n = cockpitWins.size;
  const w = new BrowserWindow({
    width: 1600, height: 640, minWidth: 480, minHeight: 320, backgroundColor: '#04080d', autoHideMenuBar: true, title: 'Dead Orbit Cockpit',
    icon: path.join(__dirname, 'src/assets/logo/icon.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  if (n) { const [x, y] = w.getPosition(); w.setPosition(x + 30 * n, y + 30 * n); }
  const base = new URL(url);
  const same = (u) => { try { const x = new URL(u); return x.origin === base.origin && x.pathname === '/mfd.html'; } catch { return false; } };
  // a tab popped out from the window (right-click): another cockpit window, same server only
  w.webContents.setWindowOpenHandler(({ url: u }) => { if (same(u)) openCockpitWin(u); return { action: 'deny' }; });
  w.webContents.on('will-navigate', (e, u) => { if (!same(u)) e.preventDefault(); });
  cockpitWins.add(w);
  w.on('closed', () => { cockpitWins.delete(w); if (!cockpitWins.size && mfd) mfd.setLocal(false); });
  w.loadURL(url);
  return w;
}
// The DPS Calculator's 3D ship in a window of its own. The calculator sends what it shows after every
// swap; the window keeps its size and place, and can stay in front.
let popWin = null, popState = null;
function popBounds() {
  const b = db && db.getSetting('pop3d_bounds');
  const ok = b && [b.x, b.y, b.width, b.height].every(Number.isFinite) && screen.getAllDisplays().some((d) => { const a = d.workArea; return b.x + 80 > a.x && b.x + 80 < a.x + a.width && b.y + 10 >= a.y && b.y + 20 < a.y + a.height; });
  return ok ? { x: b.x, y: b.y, width: Math.max(420, b.width), height: Math.max(300, b.height) } : { width: 1100, height: 720 };
}
function openPop3d() {
  const w = popWin = new BrowserWindow({
    ...popBounds(), minWidth: 420, minHeight: 300, backgroundColor: '#05060a', autoHideMenuBar: true, title: 'Dead Orbit 3D ship', icon: appIconFile(), show: !process.env.DEADORBIT_CAPTURE,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, offscreen: !!process.env.DEADORBIT_CAPTURE },
  });
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  w.webContents.on('will-navigate', (e) => e.preventDefault());
  let t = null;
  const save = () => { clearTimeout(t); t = null; if (!w.isDestroyed() && !w.isMinimized() && !w.isMaximized()) db.setSetting('pop3d_bounds', w.getBounds()); };
  const soon = () => { clearTimeout(t); t = setTimeout(save, 400); };
  w.on('move', soon); w.on('resize', soon); w.on('close', () => { if (t) save(); });
  w.on('closed', () => { clearTimeout(t); if (popWin === w) popWin = null; send('pop3d', { open: false }); });
  w.loadFile(path.join(__dirname, 'src/ui/dps/pop3d.html'));
  send('pop3d', { open: true });
}
const pop3d = {
  // follow: only when the window is open already
  show({ follow, ...s }) {
    popState = s;
    if (popWin && !popWin.isDestroyed()) { popWin.webContents.send('pop3d-ship', s); if (!follow) { if (popWin.isMinimized()) popWin.restore(); popWin.focus(); } return true; }
    if (follow) return false;
    openPop3d(); return true;
  },
  state: () => popState,
  pin(on) { if (!popWin || popWin.isDestroyed()) return false; popWin.setAlwaysOnTop(!!on); return !!on; },
  close() { if (popWin && !popWin.isDestroyed()) popWin.close(); return true; },
};
// The second screen's Crew panel: who in the crew is sharing where they are (and SOS calls),
// and the refinery timers. Only what the panel shows: names, pin colours, /showlocation text.
// core.call answers { ok } or { error }, for the windows: this gives the answer itself, or throws
async function ask(method, ...args) { const r = await core.call(method, args); if (r.error) throw new Error(r.error); return r.ok; }
async function mfdCrew() {
  if (!core) return { crew: [], timers: [] };
  let list = [], cards = {}, timers = [];
  try { list = ((await ask('shares.list')) || {}).list || []; } catch {}
  try { cards = ((await ask('profiles.all')) || {}).cards || {}; } catch {}
  try { timers = ((await ask('timers.list')) || {}).list || []; } catch {}
  const seen = new Set();
  const crew = list.filter((x) => !x.mine && (x.kind === 'live' || x.kind === 'sos')).sort((a, b) => (b.updated_at || 0) - (a.updated_at || 0))
    .filter((x) => x.kind === 'sos' || (!seen.has(x.from) && seen.add(x.from))).slice(0, 10)
    .map((x) => { const p = (cards[x.from] && cards[x.from].pin) || {}; return { kind: x.kind, name: x.fromName, color: /^#[0-9a-f]{6}$/i.test(p.color || '') ? p.color : '', text: x.text || '', at: x.at || 0, system: x.system || '', updated: x.updated_at || x.created_at || 0, note: x.note || '' }; });
  return { crew, timers: timers.map((t) => ({ name: t.name, where: t.where || '', ends: t.ends })) };
}
let mfdCrewT = null;
function mfdCrewSoon() { if (!mfdCrewT) mfdCrewT = setTimeout(async () => { mfdCrewT = null; if (mfd) mfd.push('crew', await mfdCrew()); }, 300); }
const game = {
  get telemetry() { return telemetry; },
  overlayStatus: () => (overlay ? { ...overlay.status(), prefs: overlayPrefs() } : { available: false }),
  overlayPrefs,
  setOverlayPrefs(p = {}) {
    const cur = overlayPrefs();
    const next = { on: 'on' in p ? p.on !== false : cur.on, hideKey: OVERLAY_KEYS.includes(p.hideKey) ? p.hideKey : cur.hideKey, cards: { ...cur.cards }, cardKeys: { ...cur.cardKeys }, scale: 'scale' in p ? Math.min(1.6, Math.max(0.7, +p.scale || 1)) : cur.scale, corner: OS.CORNERS.includes(p.corner) ? p.corner : cur.corner, pins: 'pins' in p ? cleanPins(p.pins) : cur.pins,
      layout: 'layout' in p ? OS.cleanLayout(p.layout) : cur.layout, style: 'style' in p ? OS.cleanStyle(p.style) : cur.style, profiles: 'profiles' in p ? OS.cleanProfiles(p.profiles, CARD_IDS) : cur.profiles, profile: cur.profile, fullScreen: 'fullScreen' in p ? !!p.fullScreen : cur.fullScreen, onStream: 'onStream' in p ? !!p.onStream : cur.onStream, front: 'front' in p ? !!p.front : cur.front };
    // a card moved or restyled by hand: the overlay no longer matches the profile that was picked
    if ('layout' in p || 'style' in p || 'cards' in p || 'corner' in p) next.profile = '';
    // save what shows now as a profile (a new name, or the same name to update it)
    if (p.saveProfile) {
      const name = String(p.saveProfile).replace(/\s+/g, ' ').trim().slice(0, 24);
      if (!name) throw new Error('Give the profile a name.');
      const id = OS.slug(name), prof = { id, name, cards: { ...next.cards }, layout: next.layout, style: next.style, corner: next.corner };
      const i = next.profiles.findIndex((x) => x.id === id);
      if (i < 0 && next.profiles.length >= OS.MAX_PROFILES) throw new Error(`Up to ${OS.MAX_PROFILES} profiles: delete one first.`);
      if (i < 0) next.profiles.push(prof); else next.profiles[i] = prof;
      next.profile = id;
    }
    if (p.addPreset) { const pr = OS.presets(CARD_IDS).find((x) => x.id === p.addPreset); if (pr && !next.profiles.some((x) => x.id === pr.id) && next.profiles.length < OS.MAX_PROFILES) next.profiles.push(pr); }
    if (p.deleteProfile) { next.profiles = next.profiles.filter((x) => x.id !== p.deleteProfile); if (next.profile === p.deleteProfile) next.profile = ''; }
    // use a profile: its cards, layout, look and corner
    if (p.useProfile) {
      const pr = next.profiles.find((x) => x.id === p.useProfile);
      if (pr) { next.cards = { ...next.cards, ...pr.cards }; next.layout = pr.layout; next.style = pr.style; next.corner = pr.corner; next.profile = pr.id; }
    }
    if (p.cards && typeof p.cards === 'object') for (const k of Object.keys(next.cards)) if (k in p.cards) next.cards[k] = !!p.cards[k];
    if (p.cardKeys && typeof p.cardKeys === 'object') {
      for (const k of Object.keys(next.cardKeys)) if (k in p.cardKeys && CARD_KEY_CHOICES.includes(p.cardKeys[k])) {
        // one key does one thing: a key taken from another card leaves that card without one
        if (p.cardKeys[k]) for (const j of Object.keys(next.cardKeys)) if (j !== k && next.cardKeys[j] === p.cardKeys[k]) next.cardKeys[j] = '';
        next.cardKeys[k] = p.cardKeys[k];
      }
    }
    if (p.showAll) { next.on = true; for (const k of Object.keys(next.cards)) next.cards[k] = true; }
    db.setSetting('overlay_prefs', next);
    if (mfd && 'pins' in p) mfd.push('pins', next.pins); // the second screen shows them too
    if (p.showAll && overlay) overlay.unhide();
    if (overlay) { overlay.apply(); overlay.setWant(wantOverlay()); }
    if (watcher) watchFront(); else watchKeys(helperPrefs().on ? helperPrefs().key : null);
    return overlayPrefs();
  },
  // the Next overlay profile key
  nextOverlayProfile() {
    const cur = overlayPrefs(), n = OS.nextProfile(cur.profiles, cur.profile);
    if (!n) return null;
    game.setOverlayPrefs({ useProfile: n.id });
    if (win && !win.isDestroyed()) win.webContents.send('overlay-prefs', overlayPrefs());
    return n;
  },
  navTarget,
  // where you are now for an SOS: the telemetry estimate, else your last /showlocation
  whereNow: () => liveTrack.estimate() || (telemetry && telemetry.location()) || null,
  setNavTarget(t) {
    const ok = t && typeof t === 'object' && typeof t.name === 'string' && typeof t.body === 'string' && Array.isArray(t.p) && t.p.length === 3 && t.p.every((v) => Number.isFinite(+v));
    const next = ok ? { name: t.name.slice(0, 80), body: t.body.slice(0, 40), sys: String(t.sys || '').slice(0, 20), p: t.p.map(Number), at: Date.now() } : null;
    db.setSetting('nav_target', next);
    sendGame('nav-target', next);
    if (overlay) overlay.setWant(wantOverlay());
    return next;
  },
  overlayToggle: () => (overlay ? overlay.toggleHidden() : false),
  // Linux on a Wayland desktop: run on XWayland for the overlay (takes a restart)
  linuxXwayland(on) {
    if (on !== undefined) {
      try { if (on) { fs.writeFileSync(XWAYLAND_FILE, 'on'); fs.rmSync(XWAYLAND_FAILED, { force: true }); } else fs.rmSync(XWAYLAND_FILE, { force: true }); } catch (e) { log('xwayland choice: ' + e.message); }
    }
    return { wayland: linuxWayland, onX11: linuxOnX11, chosen: fs.existsSync(XWAYLAND_FILE), failed: fs.existsSync(XWAYLAND_FAILED) };
  },
  restartApp: () => { setTimeout(restartFresh, 200); return true; },
  // Locations › Game link › Test: the overlay over the game's screen (or the main one) for 10 s, game or not,
  // to tell "it can't find the game" apart from "it can't draw over it"
  async overlayTest() {
    if (!overlay) return false;
    // the game's window: where it is now (Linux), or was last seen in front
    const L = linuxFront(), at = L && !L.noOverlay ? await L.find().catch(() => null) : null;
    if (!overlay) return false;
    if (!overlay.testShow(at || overlay.lastRect() || primaryRect())) return { ok: false, why: ((overlay.status().linux || {}).why) || '' };
    clearTimeout(overlayTestTimer);
    overlayTestTimer = setTimeout(() => overlay && overlay.endTest(), 10000);
    log('overlay: test for 10 s');
    return true;
  },
  // Locations › Game link › Open cockpit window: the second screen in a window of its own on
  // this PC, on any screen (a page id opens just that page). The server then also runs on
  // 127.0.0.1 only, while a window is open; the phone link stays as you set it.
  async cockpitWindow(pageId) {
    if (!mfd) return { ok: false, why: 'The cockpit needs the desktop app.' };
    if (!mfdPrefs().key) await mfd.set({});
    mfd.setLocal(true);
    let url = null;
    for (let i = 0; i < 30 && !(url = mfd.localUrl(pageId)); i++) await new Promise((r) => setTimeout(r, 100));
    if (!url) { if (!cockpitWins.size) mfd.setLocal(false); return { ok: false, why: mfd.status().error || 'The cockpit server did not start.' }; }
    openCockpitWin(url);
    return { ok: true };
  },
  // an SOS from the crew: the overlay stays up over the game (with its SOS card) for 30 minutes
  sosAlert(text) { sosUntil = Date.now() + 30 * 60e3; game.note(text); if (overlay) overlay.setWant(wantOverlay()); setTimeout(() => overlay && overlay.setWant(wantOverlay()), 30 * 60e3 + 1000); },
  // a short note over the game (a bookmark saved, directions set from a key)
  note(text) { const t = String(text || '').slice(0, 160); if (t && overlay) { overlay.setWant(true); overlay.send('overlay-note', { text: t, at: Date.now() }); setTimeout(() => overlay && overlay.setWant(wantOverlay()), 4500); } return !!t; },
  get mfd() { return mfd; },
  keys: null, // { list(), set(id, key) } once the game folder is known (whenReady)
};
function wantOverlay() {
  const st = telemetry ? telemetry.status() : {};
  return st.state === 'connected' || !!navTarget() || !!(telemetry && telemetry.location()) || (overlayPrefs().pins.length > 0 && overlayPrefs().cards.pins !== false) || Date.now() < sosUntil || timersLeft() > 0;
}
function focusViaWatcher() {
  if (!watcher || !helperWin) return;
  const h = helperWin.getNativeWindowHandle();
  const id = h.length >= 8 ? h.readBigUInt64LE(0) : BigInt(h.readUInt32LE(0));
  hlog('asking the key watcher to bring the helper forward');
  try { watcher.stdin.write('FOCUS ' + id + '\n'); } catch {}
}

const helper = {
  apply: applyHelper,
  status: () => {
    const h = helperPrefs();
    return { available: true, on: h.on, key: h.key, registered: (!!helperKey && helperKey === h.key) || !!watcher, error: h.on && !watcher ? helperErr : '', visible: !!(helperWin && helperWin.isVisible()) };
  },
  toggle: () => toggleHelper('button'),
  hide: () => { if (helperWin) helperWin.hide(); return true; },
  painted: helperPainted,
  softDraw: (on) => {
    if (on === undefined) return softDraw;
    const fs = require('fs');
    try { if (on) fs.writeFileSync(SOFT_DRAW_FILE, 'on'); else if (fs.existsSync(SOFT_DRAW_FILE)) fs.unlinkSync(SOFT_DRAW_FILE); } catch (e) { log('soft draw: ' + e.message); }
    return !!on;
  },
  resetPosition: () => {
    db.setSetting('helper_bounds', null);
    if (helperWin) helperWin.setBounds(helperBounds());
    return true;
  },
  openMain: (view, params) => {
    if (helperWin) helperWin.hide();
    if (!win) return false;
    if (process.env.DEADORBIT_CAPTURE) return send('goto', { view, params }), true; // test runs stay off screen
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
    send('goto', { view, params });
    return true;
  },
};

const host = {
  send,
  notify(title, body, { silent, open } = {}) {
    if (!Notification.isSupported() || process.env.DEADORBIT_CAPTURE) return;
    const n = new Notification({ title, body, silent: !!silent });
    n.on('click', () => {
      if (!win) return;
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
      if (open) send('open', open);
    });
    n.show();
  },
  isFocused: () => !!(win && win.isFocused()),
  storage: () => ({ dir: app.getPath('userData'), encrypted: db.encrypted }),
  get platform() { return process.platform; },
  // The name people see ("1.02"); package.json "version" stays three-part for the builders.
  get version() { const pk = require('./package.json'); return pk.displayVersion || app.getVersion(); },
  // "Experimental 1" in a test build. Apart from the version: the crew server compares that one.
  get edition() { return require('./package.json').edition || ''; },
  // Interface scale from Settings: real browser zoom, so clicks and the cursor stay exact.
  setZoom: (f) => { if (win && !win.isDestroyed()) win.webContents.setZoomFactor(f); },
  launchMode: (on) => { if (win && !process.env.DEADORBIT_CAPTURE) win.setFullScreen(!!on); },
  openDataFolder: () => shell.openPath(app.getPath('userData')),
  // Settings › Star Citizen Folder
  async pickGameFolder() {
    const { dialog } = require('electron');
    const r = await dialog.showOpenDialog(win, { title: 'Choose the Star Citizen folder (or the Wine prefix it is in)', defaultPath: (gameLog && gameLog.dir()) || app.getPath('home'), buttonLabel: 'Use this folder', properties: ['openDirectory', 'showHiddenFiles'] });
    return r.canceled ? '' : r.filePaths[0] || '';
  },
  // Settings › Background › My picture: a copy of the picture you pick, kept in the app's data folder
  async pickBackground() {
    const { dialog } = require('electron');
    const r = await dialog.showOpenDialog(win, { title: 'Pick a background picture', properties: ['openFile'], filters: [{ name: 'Pictures', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }] });
    if (r.canceled || !r.filePaths[0]) return null;
    const src = r.filePaths[0], ext = path.extname(src).toLowerCase().replace('jpeg', 'jpg');
    if (!['.png', '.jpg', '.webp', '.gif'].includes(ext)) throw new Error('Pick a PNG, JPG, WebP or GIF picture.');
    if (fs.statSync(src).size > 25 * 1024 * 1024) throw new Error('That picture is over 25 MB: pick a smaller one.');
    const dir = app.getPath('userData');
    for (const f of fs.readdirSync(dir)) if (/^background\.(png|jpg|webp|gif)$/.test(f)) fs.rmSync(path.join(dir, f), { force: true });
    fs.copyFileSync(src, path.join(dir, 'background' + ext));
    return host.background();
  },
  background() {
    const dir = app.getPath('userData'), f = ['png', 'jpg', 'webp', 'gif'].map((e) => path.join(dir, 'background.' + e)).find((p) => fs.existsSync(p));
    if (!f) return null;
    const mime = { '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' }[path.extname(f)];
    return `data:${mime};base64,${fs.readFileSync(f).toString('base64')}`;
  },
  // Music player (src/ui/shared/music.js): songs you add are copied into the app's data folder
  // (userData/music) and stay on this PC; nothing is uploaded or put in a release.
  music: {
    EXT: ['.ogg', '.mp3', '.m4a', '.wav', '.flac', '.opus', '.webm'],
    dir() { const d = path.join(app.getPath('userData'), 'music'); fs.mkdirSync(d, { recursive: true }); return d; },
    list() {
      const d = this.dir();
      return fs.readdirSync(d).filter((f) => this.EXT.includes(path.extname(f).toLowerCase()) && fs.statSync(path.join(d, f)).isFile())
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).map((f) => ({ file: f, name: path.basename(f, path.extname(f)) }));
    },
    // only a file that is in the music folder's list, never a path
    read(file) {
      if (!this.list().some((x) => x.file === file)) throw new Error('That song is not in your music folder.');
      const mime = { '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.flac': 'audio/flac', '.webm': 'audio/webm' }[path.extname(file).toLowerCase()];
      return { mime, bytes: new Uint8Array(fs.readFileSync(path.join(this.dir(), file))) };
    },
    async add() {
      const { dialog } = require('electron');
      const r = await dialog.showOpenDialog(win, { title: 'Add songs', properties: ['openFile', 'multiSelections'], filters: [{ name: 'Music', extensions: this.EXT.map((e) => e.slice(1)) }] });
      if (r.canceled) return { added: 0, list: this.list() };
      let added = 0;
      for (const src of r.filePaths) {
        if (!this.EXT.includes(path.extname(src).toLowerCase())) continue;
        if (fs.statSync(src).size > 150 * 1024 * 1024) continue; // over 150 MB is not a song
        fs.copyFileSync(src, path.join(this.dir(), path.basename(src)));
        added++;
      }
      return { added, list: this.list() };
    },
    remove(file) { if (this.list().some((x) => x.file === file)) fs.rmSync(path.join(this.dir(), file), { force: true }); return this.list(); },
    openFolder() { return shell.openPath(this.dir()); },
  },
  clearBackground() { const dir = app.getPath('userData'); for (const e of ['png', 'jpg', 'webp', 'gif']) fs.rmSync(path.join(dir, 'background.' + e), { force: true }); return true; },
  // Auto update (src/core/updater.js): the newest GitHub release, swapped in on close.
  get updater() { return updater; },
  restartToUpdate: () => { if (updater && updater.restartNow()) { app.quit(); return true; } return false; },
  // Only the reference sites the app credits open in the browser.
  openUrl: (url) => {
    const u = String(url || '');
    if (/^https:\/\/(www\.citadelsc\.com|uexcorp\.space|starcitizen\.tools\/|quattrobaje3na-png\.github\.io\/Star-Citizen-Loot-Item-Finder|exec\.redline-arsenal\.net|discord\.com\/(oauth2\/authorize|developers\/applications)|discord\.gg\/G2WUBvhUda$|www\.paypal\.com\/pool\/9vioxWbB61$|github\.com\/Gmoney8129\/dead-orbit\/releases)/.test(u)) shell.openExternal(u);
  },
  helper,
  // Star Citizen's Game.log, read live (src/core/game-log.js). Only the text file, never the game.
  get gameLog() { return gameLog; },
  // Game telemetry, /showlocation, the overlay over the game and the second-screen MFD.
  game,
  // One-click data updates (src/core/data-update.js); every window reloads to use them.
  dataUpdate: (key) => dataUpd.update(key),
  dataStatus: () => dataUpd.status(),
  get discord() { return discordHost; },
  dataReset: () => dataUpd.reset(),
  reloadWindows: () => setTimeout(() => BrowserWindow.getAllWindows().forEach((w) => { if (!w.isDestroyed()) w.webContents.reloadIgnoringCache(); }), 150),
};
let dataUpd = null;
let gameLog = null;
let updater = null;

// Discord bot (src/logic/discord/bot.js): answers /ask in Discord with the AI while the app is
// open. The token is pasted in Settings and kept in the encrypted database; the window never
// gets it back. Test runs only connect when DEADORBIT_DISCORD_API points at a fake server.
let discordBot = null;
const discordTest = process.env.DEADORBIT_DISCORD_API || '';
function discord() {
  if (discordBot) return discordBot;
  discordBot = createDiscordBot({
    getToken: () => db.getSetting('discord_token', '') || '',
    // The answer comes from the main window's assistant (shared/discord-answer.js).
    ask: async (q, key) => {
      if (!win || win.isDestroyed()) return 'Dead Orbit is closing. Ask again later.';
      return win.webContents.executeJavaScript(`window.DiscordAnswer ? window.DiscordAnswer(${JSON.stringify(String(q))}, ${JSON.stringify(String(key))}) : 'The app is still starting. Ask again in a moment.'`);
    },
    log: (m) => log(m),
    onStatus: (st) => send('discord', st),
    ...(discordTest ? { api: discordTest } : {}),
  });
  return discordBot;
}
const discordHost = {
  status: () => ({ ...discord().status(), hasToken: !!db.getSetting('discord_token', ''), autostart: !!db.getSetting('discord_on', false) }),
  setToken: (t) => {
    const { token, error } = cleanToken(t);
    if (error) throw new Error(error);
    const was = discord().status().on;
    discord().stop();
    db.setSetting('discord_token', token);
    if (was || db.getSetting('discord_on', false)) discord().start();
    return discordHost.status();
  },
  clearToken: () => { discord().stop(); db.setSetting('discord_token', null); db.setSetting('discord_on', false); return discordHost.status(); },
  setOn: async (on) => {
    db.setSetting('discord_on', !!on);
    if (on) await discord().start(); else discord().stop();
    return discordHost.status();
  },
};

ipcMain.handle('api', (_e, method, args) => core.call(method, args));

// Built-in assistant (src/logic/ai/brain.js): meaning vectors only, from the model inside the app.
const brain = createBrain({ appPath: __dirname, resourcesPath: process.resourcesPath, log: (m) => log(m) });
// The voice that reads its answers aloud (src/core/answer-voice.js), in a process of its own
const { createAnswerVoice, voiceFiles } = require('./src/core/answer-voice');
const answerVoice = createAnswerVoice({
  files: voiceFiles({ resourcesPath: process.resourcesPath, appPath: __dirname }), log: (m) => log(m),
  fork: ({ engine, model }) => utilityProcess.fork(path.join(__dirname, 'src/voice-engine/speaker.js'), [engine, model], { serviceName: 'Dead Orbit voice', stdio: 'ignore' }),
});
ipcMain.handle('ai', async (_e, method, args = []) => {
  try {
    if (method === 'voice-parts') return { ok: answerVoice.parts(args[0]) };
    if (method === 'voice-say') return { ok: await answerVoice.say(args[0], args[1]) };
    if (method === 'voice-warm') return { ok: answerVoice.warm() };
    if (method === 'status') return { ok: brain.status() };
    if (method === 'embed') return { ok: await brain.embed((Array.isArray(args[0]) ? args[0] : []).slice(0, 80).map(String)) };
    return { error: 'unknown' };
  } catch (e) {
    return { error: e.message || String(e) };
  }
});

// The app icon as a real file outside the asar, named after its contents. Windows
// caches icons by file path, and the portable exe always unpacks to the same folder,
// so a new logo under a new name is the only way the taskbar can't show a stale one.
let iconFile = null;
// The taskbar groups and caches the icon by this id. 'com.deadorbit.app' got a blank
// icon stuck in Windows' cache (from a loose .ico), so the desktop app uses a fresh one.
const WIN_APP_ID = 'com.deadorbit.desktop';
function appIconFile() {
  if (iconFile !== null) return iconFile;
  iconFile = path.join(__dirname, 'src/assets/logo/icon.png');
  try {
    const fs = require('fs');
    const src = path.join(__dirname, 'src/assets/logo', process.platform === 'win32' ? 'icon.ico' : 'icon.png');
    const buf = fs.readFileSync(src);
    const dir = path.join(app.getPath('userData'), 'icons');
    const f = path.join(dir, `dead-orbit-${crypto.createHash('sha1').update(buf).digest('hex').slice(0, 10)}${path.extname(src)}`);
    if (!fs.existsSync(f)) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, buf); }
    iconFile = f;
  } catch (e) { log('icon: ' + e.message); }
  return iconFile;
}
// The taskbar button: this icon, and pinning relaunches the exe you opened (the
// portable one, not the copy it unpacks into Temp).
function taskbarDetails(w) {
  if (process.platform !== 'win32' || process.env.DEADORBIT_CAPTURE) return;
  // The icon comes from the exe you opened (an icon inside an exe, the form Windows
  // always reads); a loose .ico here gave the taskbar Windows' blank default icon.
  const exe = process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
  try { w.setAppDetails({ appId: WIN_APP_ID, appIconPath: exe, appIconIndex: 0, relaunchCommand: `"${exe}"`, relaunchDisplayName: 'Dead Orbit' }); } catch (e) { log('taskbar: ' + e.message); }
  fixStartShortcuts(exe);
}

// The taskbar takes its icon from the Start menu shortcut that has the app's id. One made while
// an older copy ran points at that copy's unpacked exe in Temp, which is gone after an update:
// the taskbar then shows a broken icon. Point such shortcuts at the exe that is running now.
// Only shortcuts with this app's id whose target no longer exists are touched.
function fixStartShortcuts(exe) {
  try {
    const fs = require('fs');
    const dir = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs');
    for (const name of fs.readdirSync(dir)) {
      if (!/\.lnk$/i.test(name)) continue;
      const file = path.join(dir, name);
      let l;
      try { l = shell.readShortcutLink(file); } catch { continue; }
      if (l.appUserModelId !== WIN_APP_ID || !l.target || fs.existsSync(l.target)) continue;
      shell.writeShortcutLink(file, 'update', { target: exe, cwd: path.dirname(exe), icon: exe, iconIndex: 0, appUserModelId: WIN_APP_ID });
      log('taskbar: repointed ' + name + ' at ' + exe);
    }
  } catch (e) { log('taskbar shortcut: ' + e.message); }
}

// ---- Window ----
function createWindow() {
  const isMac = process.platform === 'darwin';
  // Test runs (their own profile) open on a screen that isn't the main one, so they stay out of the way.
  const testSpot = (() => {
    if (!process.env.DEADORBIT_PROFILE && !process.env.DEADORBIT_CAPTURE) return {};
    const { screen } = require('electron'), prim = screen.getPrimaryDisplay();
    const other = screen.getAllDisplays().find((d) => d.id !== prim.id);
    if (!other) return {};
    const w = other.workArea;
    return { x: w.x + Math.max(0, Math.round((w.width - 1440) / 2)), y: w.y + Math.max(0, Math.round((w.height - 900) / 2)) };
  })();
  win = new BrowserWindow({
    ...testSpot,
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    backgroundColor: '#05060A',
    title: 'Dead Orbit' + (host.edition ? ' · ' + host.edition : ''),
    icon: appIconFile(),
    titleBarStyle: 'hidden',
    ...(isMac ? { trafficLightPosition: { x: 16, y: 18 } } : { titleBarOverlay: { color: '#05060A', symbolColor: '#00E5FF', height: 56 } }),
    show: false,
    ...(process.env.DEADORBIT_CAPTURE ? { width: 1600, height: 960, ...(/^\d+x\d+$/.test(process.env.DEADORBIT_SIZE || '') ? { width: +process.env.DEADORBIT_SIZE.split('x')[0], height: +process.env.DEADORBIT_SIZE.split('x')[1], minWidth: 300, minHeight: 500 } : {}), frame: false, useContentSize: true } : {}),
    webPreferences: {
      // Screenshot runs render off screen so nothing appears on the desktop.
      offscreen: !!process.env.DEADORBIT_CAPTURE && !process.env.DEADORBIT_REAL,
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      devTools: !app.isPackaged,
    },
  });
  // Screenshot runs can show the helper page in this window (DEADORBIT_PAGE=helper).
  const helperShot = process.env.DEADORBIT_CAPTURE && process.env.DEADORBIT_PAGE === 'helper';
  taskbarDetails(win);
  win.loadFile(path.join(__dirname, helperShot ? 'src/ui/helper/helper.html' : 'src/ui/index.html'));
  if (!process.env.DEADORBIT_CAPTURE) win.once('ready-to-show', () => win.show());
  else if (process.env.DEADORBIT_REAL) win.once('ready-to-show', () => { win.setSkipTaskbar(true); win.setPosition(-9000, 0); win.showInactive(); win.setPosition(-9000, 0); });
  if (host.edition) win.on('page-title-updated', (e) => e.preventDefault()); // keep the test build's name in the title
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  // Page errors and start-up steps in the terminal / log too: a player whose window never got
  // past the loading screen could only send what the terminal showed.
  win.webContents.on('console-message', (e) => {
    const lvl = e && e.level;
    const msg = String((e && e.message) || '');
    if (/^start-up:/.test(msg)) pageStarted = true;
    if (lvl === 'error' || lvl === 3 || /^start-up:/.test(msg)) log('page: ' + msg.slice(0, 500) + (e.sourceId && lvl !== 'info' && lvl !== 1 ? ` (${path.basename(String(e.sourceId))}:${e.lineNumber || 0})` : ''));
  });
  win.webContents.on('render-process-gone', (_e, d) => log('page: the window\'s page stopped (' + (d && d.reason) + ')'));
  win.webContents.on('did-fail-load', (_e, code, desc) => log(`page: failed to load (${code} ${desc})`));
  win.on('unresponsive', () => log('page: the window stopped responding'));
  // Never leave the app's page; only the page reloading itself is fine (a block came or went).
  win.webContents.on('will-navigate', (e, to) => { if (to !== win.webContents.getURL()) e.preventDefault(); });
  win.on('leave-full-screen', () => send('fullscreen', false));
  win.on('enter-full-screen', () => send('fullscreen', true));
  // Closing the main window closes the hidden helper too, so the app really quits.
  win.on('closed', () => {
    pop3d.close();
    win = null;
    if (helperWin && !helperWin.isDestroyed()) helperWin.destroy();
    if (overlay) overlay.destroy();
  });
}

app.whenReady().then(async () => {
  nativeTheme.themeSource = 'dark';
  if (process.platform === 'win32') app.setAppUserModelId(WIN_APP_ID);
  db = await new Database(app.getPath('userData'), safeStorage).open();
  // Data files a one-click update downloaded load in place of the bundled snapshots.
  dataUpd = createDataUpdate({ appDir: __dirname, userData: app.getPath('userData'), log });
  protocol.handle('file', (req) => {
    const p = dataUpd.redirect(req.url);
    return net.fetch(p ? pathToFileURL(p).toString() : req, { bypassCustomProtocolHandlers: true });
  });
  users.ensureSeed(db);
  if (!db.getSetting('instance_id')) db.setSetting('instance_id', crypto.randomUUID());

  core = createCore({ db, getCloud: () => cloud, getLan: () => lan, host, log });

  // Presence heartbeats: tell the window, and share them quickly, without the full
  // reload a data change causes.
  let presTimer = null;
  db.onPresence(() => {
    clearTimeout(presTimer);
    presTimer = setTimeout(() => {
      send('presence');
      if (cloud) cloud.syncNow(['presence']).catch(() => {});
      if (lan && lan.running) lan.syncAll().catch(() => {});
    }, 300);
  });

  let changeTimer = null;
  db.onChange(() => {
    clearTimeout(changeTimer);
    changeTimer = setTimeout(() => send('changed'), 80);
    cloud && cloud.changed();
  });

  lan = new LanSync(db, {
    instanceId: db.getSetting('instance_id'),
    getName: () => {
      const u = core.me();
      return u ? `${u.name}${u.callsign ? ' (' + u.callsign + ')' : ''}` : 'Dead Orbit';
    },
    onPeers: (peers) => send('lan-peers', peers),
    onNew: (t, r, before) => core.onNewRow(t, r, before),
    hasServer: () => !!(cloud && cloud.cfg.url && cloud.member),
    blocked: () => (cloud && cloud.gate ? 'Dead Orbit is locked.' : cloud && cloud.enforcing ? 'The internet crew link is on and its server checks ranks, so LAN sync is paused (everyone syncs through the crew server instead).' : ''),
    log,
  });
  cloud = new CloudSync(db, {
    onStatus: (s) => {
      send('cloud-status', s);
      if (s.gate && helperWin && !helperWin.isDestroyed() && helperWin.isVisible()) helperWin.hide();
    },
    onNew: (t, r, before) => core.onNewRow(t, r, before),
    log,
    version: host.version,
    // The screenshot tool (from source only) runs without a login.
    requireLogin: app.isPackaged || !process.env.DEADORBIT_CAPTURE,
  });

  // Game Log tab: follows Game.log while the app runs (a size check every 1.5 s). Test runs
  // read only DEADORBIT_GAMELOG when it is set, never the real install.
  let glTimer = null;
  gameLog = createGameLog({
    getPath: () => process.env.DEADORBIT_GAMELOG || (process.env.DEADORBIT_CAPTURE ? '' : db.getSetting('gamelog_path', '')),
    setPath: (p) => db.setSetting('gamelog_path', p),
    // Many lines at once (the first read of a session): one message with the newest few.
    onEvents: (x) => { clearTimeout(glTimer); glTimer = setTimeout(() => send('gamelog', { reset: !!x.reset, summary: x.summary || null }), 120); },
    log,
  });
  if (!process.env.DEADORBIT_CAPTURE || process.env.DEADORBIT_GAMELOG) gameLog.start();

  // Game telemetry and /showlocation. Test runs read only DEADORBIT_GAME_DIR when it is set.
  const gameDir = () => {
    if (process.env.DEADORBIT_GAME_DIR) return process.env.DEADORBIT_GAME_DIR;
    if (process.env.DEADORBIT_CAPTURE) return '';
    return gameLog.dir();
  };
  overlay = createGameOverlay({ BrowserWindow, screen, preload: path.join(__dirname, 'preload.js'), page: path.join(__dirname, 'src/ui/overlay/overlay.html'), log, prefs: overlayPrefs, isTest: !!process.env.DEADORBIT_CAPTURE, linux: linuxFront, home: primaryRect, busy: () => !!(helperWin && !helperWin.isDestroyed() && helperWin.isVisible()) });
  if (process.platform === 'linux') linuxWatch();
  liveTrack = require('./src/core/live-track').createLiveTrack({ appDir: __dirname, dataFile: () => { const f = path.join(__dirname, 'src/ui/shared/location-data.js'); const u = dataUpd.redirect(pathToFileURL(f).toString()); return u ? (u.startsWith('file:') ? require('url').fileURLToPath(u) : u) : f; }, log });
  telemetry = createTelemetry({
    findDir: gameDir,
    // a test game folder counts as running while its Game.log is being written
    isWin: process.env.DEADORBIT_GAME_DIR ? false : process.platform === 'win32',
    readClipboard: () => clipboard.readText(),
    log,
    onFrame: (f) => { sendGame('telemetry', f); liveTrack.frame(f); },
    onStatus: (st) => { sendGame('telemetry-status', st); overlay.setWant(wantOverlay()); linuxFullFront(); },
    onLocation: (l) => { sendGame('showlocation', l); overlay.setWant(wantOverlay()); liveTrack.fix(l); liveSent = { moved: -1, at: Date.now() }; try { core.liveFix(l); } catch (e) { log('live share: ' + e.message); } },
  });
  if (!process.env.DEADORBIT_CAPTURE || process.env.DEADORBIT_GAME_DIR) telemetry.start();
  // "Keep my location updated" (Locations › Crew): every 30 s while sharing, the telemetry estimate
  // of where you are now goes to the crew when it moved (or every 2 minutes so they know it's live)
  setInterval(() => {
    try {
      const c = core.liveCfg();
      if (!c.on || !c.auto || (telemetry.status().state !== 'connected' && !process.env.DEADORBIT_LIVETRACK_MS)) return;
      const e = liveTrack.estimate();
      if (!e || (Math.abs(e.moved - liveSent.moved) < 0.02 && Date.now() - liveSent.at < 120e3)) return;
      if (core.liveFix({ ...e, est: true })) liveSent = { moved: e.moved, at: Date.now() };
    } catch (err) { log('live track: ' + err.message); }
  }, Number(process.env.DEADORBIT_LIVETRACK_MS) || 30e3);
  // test runs: a /showlocation line as if it was copied in game
  if (process.env.DEADORBIT_CAPTURE && process.env.DEADORBIT_SHOWLOCATION) setTimeout(() => telemetry.setLocation(process.env.DEADORBIT_SHOWLOCATION), 4000);
  // test runs: in-game card keys pressed in turn (e.g. mark,goto), 2 s apart after 7 s
  if (process.env.DEADORBIT_CAPTURE && process.env.DEADORBIT_CARDKEYS) process.env.DEADORBIT_CARDKEYS.split(',').forEach((k, i) => setTimeout(() => cardKey(k.trim()), 7000 + i * 2000));
  overlay.send('overlay', overlayPrefs());
  overlay.send('nav-target', navTarget());

  // Second screen: the readings as cockpit screens on a phone or tablet on the home network.
  // Its buttons press keys from your game bindings (src/core/game-keys.js).
  const keyList = () => gameKeys.resolve(gameKeys.readBindings(gameDir()), db.getSetting('game_keys', null) || {});
  const buttonsState = () => (mfdButtonsOn() ? keyList().map(({ id, page, label, keyLabel, problem }) => ({ id, page, label, keyLabel, problem })) : null);
  const ui = (p) => path.join(__dirname, 'src/ui', p);
  const dataFile = (p) => () => { const f = ui(p); return dataUpd.redirect(pathToFileURL(f).toString()) || f; };
  // the cockpit's 3D ship: its shape read from the player's own game files, kept in the app's data folder
  const shipModels = createShipModels({ findDir: gameDir, cacheDir: path.join(app.getPath('userData'), 'ship-shapes'), table: require('./src/core/ship-models.json'), partTable: require('./src/core/part-models.json'), capitals: require('./src/core/capital-parts.json'), log });
  game.hullPic = (name) => shipModels.pic(name);
  game.shipShape = async (name) => { const data = await shipModels.get('', name, true); return data && { data, faces: shipModels.facesOf('', name) }; };
  game.shipFit = (p) => shipModels.fit(p.cls, p.name, p.list);
  game.partShape = (n) => shipModels.partShape(n);
  game.pop3d = pop3d;
  const alertVoice = require('./src/ui/shared/alert-voice.js');
  // the cockpit screens speak with the voice picked in Settings
  game.voice = () => { if (core) ask('prefs.voice').then((v) => { if (mfd) mfd.push('voice', v); send('voice', v); }).catch(() => {}); };
  mfd = createMfdServer({
    getModel: (cls, name) => shipModels.get(cls, name),
    getFaces: (cls, name) => shipModels.facesOf(cls, name),
    files: { '/mfd.html': ui('mfd/mfd.html'), '/mfd.css': ui('mfd/mfd.css'), '/mfd.js': ui('mfd/mfd.js'), '/deck.js': ui('mfd/deck.js'), '/layout.js': ui('mfd/layout.js'), '/holo3d.js': ui('mfd/holo3d.js'), '/nav-time.js': ui('locations/nav-time.js'), '/nav-guide.js': ui('locations/nav-guide.js'), '/location-data.js': dataFile('shared/location-data.js'), '/ship-pics.js': ui('shared/ship-pics.js'), '/flight-watch.js': ui('mfd/flight-watch.js'), '/alert-voice.js': ui('shared/alert-voice.js'),
      ...Object.fromEntries(alertVoice.VOICES.flatMap(([who]) => Object.keys(alertVoice.LINES).map((id) => [`/alert-voices/${who}/${id}.aac`, ui(`shared/alert-voices/${who}/${id}.aac`)]))) },
    pics: ui('shared/ship-pics'),
    getState: () => ({ frame: telemetry.latest(), status: telemetry.status(), target: navTarget(), location: telemetry.location(), buttons: buttonsState(), favorites: mfdPrefs().favorites || null, pins: overlayPrefs().pins, boards: mfdPrefs().boards || null }),
    getPrefs: mfdPrefs,
    setPrefs: (p) => db.setSetting('mfd_prefs', p),
    onPress: async (id) => {
      const b = keyList().find((x) => x.id === id);
      if (!b) return { ok: false, why: 'id' };
      if (!b.codes) return { ok: false, why: 'nokey' };
      const r = await pressKey(b);
      log('second screen button ' + id + ': ' + (r.ok ? 'pressed' : r.why));
      return r;
    },
    onClient: () => { mfdCrewSoon(); game.voice(); },
    log,
  });
  // Buttons switched on or off, or a key changed: tell the screens, and start the key watcher.
  const mfdSet = mfd.set.bind(mfd);
  mfd.set = async (p) => {
    const st = await mfdSet(p);
    mfd.push('buttons', buttonsState());
    if (mfdButtonsOn() && !watcher) watchKeys(helperPrefs().on ? helperPrefs().key : null);
    return st;
  };
  game.keys = {
    list: keyList,
    set(id, key) {
      const b = gameKeys.BUTTONS.find((x) => x.id === id);
      if (!b) throw new Error('No such button.');
      const custom = { ...(db.getSetting('game_keys', null) || {}) };
      const k = String(key || '').trim();
      if (!k) delete custom[id];
      else {
        const parsed = gameKeys.parseKey(k);
        if (parsed.problem) throw new Error('That key can\'t be pressed: ' + parsed.problem + '.');
        custom[id] = parsed.keys.join('+');
      }
      db.setSetting('game_keys', custom);
      mfd.push('buttons', buttonsState());
      return keyList();
    },
  };
  if (!process.env.DEADORBIT_CAPTURE || process.env.DEADORBIT_MFDTEST) mfd.apply();

  createWindow();
  xwaylandGuard();
  // The assistant's model loads in the background (a fraction of a second). On a weak PC, or with
  // Settings › Performance on Low, it waits for the first question: about 100 MB less memory until then.
  { const v = (db.getSetting('prefs', {}) || {}).perf || 'auto', os = require('os'); if (!(v === 'low' || (v === 'auto' && (os.cpus().length <= 4 || os.totalmem() < 9e9)))) brain.start(); }
  updater = createUpdater({
    version: host.version,
    fetch: (url, opts) => net.fetch(url, opts),
    getAuto: () => db.getSetting('auto_update', true) !== false,
    onStatus: (st) => send('update', st),
    log,
  });
  if (!process.env.DEADORBIT_CAPTURE || process.env.DEADORBIT_UPDATE_URL) updater.start();
  if (db.getSetting('discord_on', false) && !cloud.gate && db.getSetting('discord_token', '') && (!process.env.DEADORBIT_CAPTURE || discordTest)) {
    win.webContents.once('did-finish-load', () => setTimeout(() => discord().start(), 1500));
  }
  if (process.env.DEADORBIT_CAPTURE) {
    // DEADORBIT_HELPERTEST=1: build the real helper window, parked off screen and never
    // focused, and save a picture of it plus where it would have opened.
    if (process.env.DEADORBIT_HELPERTEST) {
      const where = helperBounds();
      createHelper();
      helperWin.setPosition(-9000, 0);
      helperWin.once('ready-to-show', () => { helperWin.showInactive(); helperWin.setPosition(-9000, 0); helperWin.webContents.send('helper-shown'); checkHelperPainted(); });
      setTimeout(async () => {
        const fs = require('fs');
        fs.mkdirSync(process.env.DEADORBIT_CAPTURE, { recursive: true });
        const img = await helperWin.webContents.capturePage();
        fs.writeFileSync(path.join(process.env.DEADORBIT_CAPTURE, 'helper-window.png'), img.toPNG());
        const title = await helperWin.webContents.executeJavaScript('JSON.stringify({ai: !!window.AIChat, search: !!window.Search, key: document.querySelector("#hp-key").textContent})');
        fs.writeFileSync(path.join(process.env.DEADORBIT_CAPTURE, 'helper-window.txt'), JSON.stringify({ where, opacity: helperWin.getOpacity(), onTop: helperWin.isAlwaysOnTop(), page: JSON.parse(title), status: helper.status() }, null, 1));
        app.quit();
      }, 6000);
      return;
    }
    // DEADORBIT_OVERLAYTEST=1: lay the overlay over a pretend game window off screen and save a picture of it.
    if (process.env.DEADORBIT_OVERLAYTEST) {
      setTimeout(async () => {
        overlay.testShow([-9000, 0, 1600, 900]);
        await new Promise((r) => setTimeout(r, 4000));
        const fs = require('fs');
        fs.mkdirSync(process.env.DEADORBIT_CAPTURE, { recursive: true });
        const img = await overlay.capture();
        if (img) fs.writeFileSync(path.join(process.env.DEADORBIT_CAPTURE, 'overlay.png'), img.toPNG());
        fs.writeFileSync(path.join(process.env.DEADORBIT_CAPTURE, 'overlay.txt'), JSON.stringify({ overlay: overlay.status(), telemetry: telemetry.status(), mfd: mfd.status() }, null, 1));
      }, Number(process.env.DEADORBIT_OVERLAYTEST) > 1 ? Number(process.env.DEADORBIT_OVERLAYTEST) : 9000);
    }
    require('./scripts/capture')(win, process.env.DEADORBIT_CAPTURE);
  }
  applyHelper();
  core.startLan();
  cloud.start();
  core.tick();
  tickTimer = setInterval(() => core.tick(), 5000);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('will-quit', () => {
  answerVoice.close();
  globalShortcut.unregisterAll();
  if (telemetry) telemetry.stop();
  if (mfd) mfd.stop();
  if (watcher) try { watcher.kill(); } catch {}
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Before closing, say "offline" to the crew (up to 2.5 s), then quit for real.
let leaving = 0; // 0 = not yet, 1 = telling the crew, 2 = done
app.on('before-quit', (e) => {
  if (leaving === 0 && core && db) {
    leaving = 1;
    e.preventDefault();
    try { core.goingAway(); } catch {}
    const shares = [cloud && cloud.syncNow(['presence']), lan && lan.running && lan.syncAll()].filter(Boolean).map((p) => Promise.resolve(p).catch(() => {}));
    Promise.race([Promise.all(shares), new Promise((r) => setTimeout(r, 2500))]).then(() => { leaving = 2; app.quit(); });
    return;
  }
  if (leaving === 1) { e.preventDefault(); return; }
  clearInterval(tickTimer);
  try { updater && (updater.stop(), updater.onQuit()); } catch {}
  try { discordBot && discordBot.stop(); } catch {}
  try { lan && lan.stop(); } catch {}
  try { cloud && cloud.stop(); } catch {}
  try { db && db.close(); } catch (e2) { console.error(e2); }
});
