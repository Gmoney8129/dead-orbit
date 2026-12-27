// Settings › Game link (desktop app): the overlay over the game and its hotkeys, the Linux choices, the
// cockpit in its own window and on a phone or tablet, and which key each of its buttons presses.
// The live readings, your spot and directions are in Locations › Game link.
// Saved by main.js: game.overlayPrefs, game.mfd, game.setKey.
window.GameLink = (() => {
  const { esc } = UI;
  let root = null, open = new Set();
  const game = { status: null, xw: null };
  const on = () => !!(App.S.boot && App.S.boot.platform !== 'web');
  const prefs = (x) => { game.status = { ...(game.status || {}), overlay: { ...((game.status || {}).overlay || {}), prefs: x } }; if (window.OverlayLook && OverlayLook.reload) OverlayLook.reload(); };

  const html = () => (on() ? `<section class="panel nv gk-panel" style="--i:1" id="gamelink"><div class="panel-title">Game link</div><div id="gk-body" class="gk-body"><p class="hint">Loading…</p></div></section>` : '');

  function body() {
    const o = (game.status && game.status.overlay && game.status.overlay.prefs) || {};
    const cards = o.cards || {};
    const ck = o.cardKeys || {};
    const keyName = (k) => (k ? k.replace('Control', 'Ctrl') : 'None');
    const card = (k, l) => `<button class="mn-chip nv-sm ${cards[k] !== false ? 'on' : ''}" data-ocard="${k}" title="Show or hide it (in game: ${esc(keyName(ck[k]))})">${l}${ck[k] ? ` <small>${esc(keyName(ck[k]))}</small>` : ''}</button>`;
    const keySel = (k) => `<label><small>${esc((o.cardNames || {})[k] || k)}</small> <select data-ockey="${k}">${(o.cardKeyChoices || ['']).map((v) => `<option ${ck[k] === v ? 'selected' : ''} value="${esc(v)}">${esc(keyName(v))}</option>`).join('')}</select></label>`;
    return `${App.S.boot && !['win32', 'linux'].includes(App.S.boot.platform) ? `<div class="nv-cbox"><b>Overlay over the game</b><p class="hint">The cards over the game and their hotkeys need the Windows or Linux desktop app. The rest works: your spot from /showlocation, directions and distances, and the second screen's readings below (its buttons press keys, which needs the Windows or Linux app too).</p></div>` : `<div class="nv-cbox">
        <b>Overlay over the game</b>
        <p class="hint">Small cards over Star Citizen: your spot, directions to the place you picked with a diamond in the direction to fly, (➤ or "Directions over the game" on any place), rows you pinned from Mining › Cheat sheet (Shift+click), a heading tape, quantum travel and warnings (PULL UP, SINK RATE, TOO LOW, low oxygen). Turn on <b>telemetry cards</b> for the game's readings too: speed, heading, altitude, fuel, hull, shields, power, weapons, your health and your tracked contract. Clicks go straight through to the game, and it only shows while the game is in front, unless you turn on <b>Always up front</b>. Play in Borderless or Windowed mode.</p>
        <div class="nv-acts">
          <button class="mn-chip ${o.on !== false ? 'on' : ''}" data-oon>${o.on !== false ? 'On' : 'Off'}</button>
          <button class="mn-chip nv-sm ${o.front ? 'on' : ''}" data-ofront="${o.front ? 0 : 1}" aria-pressed="${!!o.front}" title="Off: the cards hide when another window is in front of the game. On: they stay up in front of every window, where the game is (or on your main screen when it isn't running). Clicks still go through them.">${o.front ? '✓ ' : ''}Always up front</button>
          <button class="mn-chip nv-sm ${o.onStream ? 'on' : ''}" data-ostream="${o.onStream ? 0 : 1}" title="Off: Windows leaves the overlay out of screenshots, recordings and screen shares (Discord, OBS, Game Bar), so viewers don't see your spot or the crew's. On: they see it like you do.">${o.onStream ? '✓ ' : ''}Show on streams and recordings</button>
          <button class="btn-ghost nv-sm" data-otest title="Shows the overlay for 10 seconds, game or not: over the game's screen if it was seen, else your main screen. If you see it, drawing works and the problem is finding the game's window.">Test: show it for 10 s</button>
          <label><small>Corner</small> <select data-opref="corner">${['top-right', 'top-left', 'bottom-right', 'bottom-left'].map((c) => `<option ${o.corner === c ? 'selected' : ''} value="${c}">${c.replace('-', ' ')}</option>`).join('')}</select></label>
          <label><small>Size</small> <select data-opref="scale">${[[0.8, 'Small'], [1, 'Normal'], [1.25, 'Large'], [1.5, 'Huge']].map(([v, l]) => `<option ${Math.abs((o.scale || 1) - v) < 0.01 ? 'selected' : ''} value="${v}">${l}</option>`).join('')}</select></label>
          <label><small>Hide / show key</small> <select data-opref="hideKey">${(o.keys || ['Control+Shift+N']).map((k) => `<option ${o.hideKey === k ? 'selected' : ''} value="${esc(k)}">${k ? esc(k.replace('Control', 'Ctrl')) : 'None'}</option>`).join('')}</select></label>
        </div>
        <div class="mn-chips">${card('location', 'Your spot')}${card('nav', 'Directions')}${card('diamond', 'Diamond')}${card('pins', 'Pinned')}${card('crew', 'Crew')}${card('timers', 'Timers')}${card('guide', 'Heading tape')}${card('quantum', 'Quantum')}${card('alerts', 'Ground warnings')}${card('vitals', 'Low oxygen, health, fuel')}</div>
        <div class="label" style="margin-top:8px">Telemetry cards <small>the game's readings over the game, like the second screen</small></div>
        <div class="mn-chips">${card('flight', 'Flight')}${card('ship', 'Ship')}${card('power', 'Power')}${card('combat', 'Combat')}${card('body', 'Character')}${card('contract', 'Contract')}<button class="btn-secondary nv-sm" data-oall title="Turn the overlay and every card on${ck.all ? ' (in game: ' + esc(keyName(ck.all)) + ')' : ''}">Show all${ck.all ? ` <small>${esc(keyName(ck.all))}</small>` : ''}</button></div>
        ${App.S.boot && App.S.boot.platform === 'linux' ? `<p class="hint nv-linux" id="nv-linux"><b>On Linux:</b> it follows Star Citizen's window with the X11 tools <b>xprop</b> and <b>xwininfo</b> (package <b>x11-utils</b>; Arch: <b>xorg-xprop</b>, <b>xorg-xwininfo</b>), on X11 and on Wayland desktops (the game runs on XWayland under Wine / Proton). The second screen's buttons also need <b>xdotool</b>. Run the game in <b>Borderless</b> or <b>Windowed</b> mode. Steam Deck Game Mode: best effort.${(() => { const L = game.status && game.status.overlay && game.status.overlay.linux; const K = !L ? '' : L.kwin === 'on' ? '<br>KDE: the window in front comes from <b>kdotool</b> ✓' : L.kwin === 'missing' ? '<br>KDE on Wayland: if Star Citizen runs on Wine\'s Wayland driver, also install <b>kdotool</b> (Arch / CachyOS: AUR) and restart Dead Orbit, so its window can be found.' : L.kwin === 'try' ? '<br>KDE on Wayland: waiting for an answer from <b>kdotool</b>.' : ''; return K + (L && L.why ? `<br><b class="nv-linux-why">Not working right now: ${esc(L.why)}.</b>` : (L && L.gamescope ? '<br>Gamescope found: the overlay is marked for Game Mode.' : '') + (L && L.seen ? `<br>Window in front last: <b>${esc((L.seen.name || L.seen.cls || 'no name').slice(0, 60))}</b>${L.seen.game ? ' (Star Citizen ✓)' : ' (not Star Citizen)'}` : '')); })()}</p>
        <div class="mn-chips">${game.xw && game.xw.wayland ? `<button class="mn-chip nv-sm ${game.xw.chosen ? 'on' : ''}" data-oxw="${game.xw.chosen ? 0 : 1}" title="Wayland doesn't let an app place its windows, so the overlay needs Dead Orbit on XWayland. On a few PCs Dead Orbit's window can't draw there: if it doesn't start, this turns itself off again.">${game.xw.chosen ? '✓ Overlay on Wayland (Dead Orbit runs on XWayland)' : 'Overlay on Wayland: run Dead Orbit on XWayland (restarts)'}</button>` : ''}${!game.xw || !game.xw.wayland || game.xw.onX11 ? `<button class="mn-chip nv-sm ${o.fullScreen ? 'on' : ''}" data-ofull="${o.fullScreen ? 0 : 1}" title="If Dead Orbit can't find Star Citizen's window: the overlay covers your main screen whenever Game Telemetry says the game is running">${o.fullScreen ? '✓ ' : ''}Can't find the game? Show it over the whole main screen while the game runs</button>` : ''}</div>${game.xw && game.xw.failed && !game.xw.chosen ? `<p class="hint nv-linux-why">Overlay on Wayland was turned off by itself: on XWayland Dead Orbit's window couldn't start on this PC.</p>` : ''}` : ''}
        <details class="nv-keys"><summary>Hotkeys for each card</summary>
          <p class="hint">Press a card's key in game to show or hide it; <b>Show all</b> brings the overlay and every card back. They work while Star Citizen is in front too. Pick keys your game controls don't use.</p>
          <div class="nv-acts">${['location', 'nav', 'diamond', 'pins', 'crew', 'mark', 'goto', 'clear', 'guide', 'quantum', 'alerts', 'vitals', 'timers', 'flight', 'ship', 'power', 'combat', 'body', 'contract', 'sos', 'profile', 'mute', 'cockpit', 'all'].map(keySel).join('')}</div>
        </details>
      </div>`}
      <div class="nv-cbox">
        <b>Cockpit screens and second screen</b>
        <p class="hint">Open the cockpit in a window on this PC${ck.cockpit ? ` (or press <b>${esc(keyName(ck.cockpit))}</b>, also in game; each press opens one more)` : ''}: right-click a tab in it for that page in another window.</p>
        <div class="nv-acts"><button class="btn-primary" data-cockpit>Open cockpit window</button><button class="btn-secondary" data-cockpit="my1">My layout</button><button class="btn-ghost" data-goloc>Live readings and your spot</button></div>
        <div id="gk-buttons"></div>
        <p class="hint">On a phone, tablet or another PC on your home Wi-Fi: switch this on and open the link in its browser. Only someone with the link can see it. The first time, Windows may ask whether Dead Orbit may use the network: allow it on private networks.</p>
        <div id="nv-mfd"></div>
      </div>`;
  }
  function paint() {
    const el = root && root.querySelector('#gk-body');
    if (!el || !el.isConnected) return;
    el.querySelectorAll('details').forEach((d) => open[d.open ? 'add' : 'delete'](d.className));
    el.innerHTML = body();
    el.querySelectorAll('details').forEach((d) => { d.open = open.has(d.className); });
    paintMfd();
  }
  function paintMfd(m) {
    const el = root && root.querySelector('#nv-mfd');
    if (!el) return;
    if (!m) { App.call('game.mfd').then(paintMfd).catch(() => { el.innerHTML = ''; }); return; }
    el.innerHTML = `<div class="nv-acts"><b style="margin-right:6px">Phone or tablet link</b><button class="mn-chip ${m.on ? 'on' : ''}" data-mfdon>${m.on ? 'On' : 'Off'}</button>${m.on ? ` <button class="btn-secondary" data-mfdkey>New link</button> <small class="hint">${m.screens} screen${m.screens === 1 ? '' : 's'} open</small>` : ''}</div>
      ${m.error ? `<p class="hint" style="color:#ff8a8a">${esc(m.error)}</p>` : ''}
      ${m.on && m.urls.length ? `${window.QR ? `<div class="nv-qr"><span class="nv-qr-c">${QR.svg(m.urls[0])}</span><small class="hint">Scan this with your phone or tablet's camera. It has to be on the same home network. Only show it to people who may see your readings${m.buttons ? ' and press your buttons' : ''}: <b>New link</b> shuts the old one out.</small></div>` : ''}<div class="nv-kv">${m.urls.map((u) => `<small>Open this</small><span><code class="nv-url" data-copy="${esc(u)}" title="Click to copy">${esc(u)}</code></span>`).join('')}</div>` : m.on ? '<p class="hint">Starting… (no home network found yet)</p>' : ''}`;
    const bt = root.querySelector('#gk-buttons');
    if (bt) bt.innerHTML = `<div class="nv-acts"><b style="margin-right:6px">Buttons</b><button class="mn-chip ${m.buttons ? 'on' : ''}" data-mfdbtn aria-pressed="${!!m.buttons}">${m.buttons ? 'On' : 'Off'}</button></div>
      <p class="hint">The <b>Deck</b> page's buttons press a key in Star Citizen: flight, combat, landing, power, mining, salvage and on foot, plus <b>Favorites</b> of your own (hold a button on the deck to add it). They work in a cockpit window here and on your phone or tablet. From a phone they need Star Citizen to be the window in front; a click in a cockpit window on this PC goes back to the game first. Self-destruct and eject are left out.</p>
      ${m.buttons ? '<details class="nv-keys-box"><summary>Button keys</summary><div id="nv-keys"><p class="hint">Loading…</p></div></details>' : ''}`;
    if (m.buttons) paintKeys();
  }
  // The key each button presses: yours from the game, the game's default, or one set here.
  function paintKeys(list) {
    const el = root && root.querySelector('#nv-keys');
    if (!el) return;
    if (!list) { App.call('game.keys').then(paintKeys).catch((err) => { el.innerHTML = `<p class="hint">${esc(err.message)}</p>`; }); return; }
    const groups = {};
    for (const b of list) (groups[b.page] = groups[b.page] || []).push(b);
    el.innerHTML = '<p class="hint">Keys come from your bindings in the game (Options › Keybindings), else the game\'s default. Click a key and press the one you use to change it here.</p>' +
      Object.entries(groups).map(([g, bs]) => `<div class="nv-keys"><small class="nv-keys-g">${esc(g)}</small>${bs.map((b) => `<div class="nv-key-row"><span>${esc(b.label)}</span><button class="btn-secondary nv-keycap ${b.problem ? 'bad' : ''}" data-gkey="${esc(b.id)}" title="Click, then press the key">${esc(b.problem ? 'No key (' + b.problem + ')' : b.keyLabel)}</button><small class="hint">${esc(b.from)}</small>${b.from === 'set in Dead Orbit' ? `<button class="btn-ghost" data-gkeyreset="${esc(b.id)}" title="Back to the game's key">↺</button>` : ''}</div>`).join('')}</div>`).join('');
  }
  // "Press the key": the browser's key code -> Star Citizen's key name.
  const SC_CODES = { AltLeft: 'lalt', AltRight: 'ralt', ControlLeft: 'lctrl', ControlRight: 'rctrl', ShiftLeft: 'lshift', ShiftRight: 'rshift', Space: 'space', Tab: 'tab', Backspace: 'backspace', Enter: 'enter', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Insert: 'insert', Delete: 'delete', Home: 'home', End: 'end', PageUp: 'pgup', PageDown: 'pgdn', NumpadAdd: 'np_add', NumpadSubtract: 'np_subtract', NumpadMultiply: 'np_multiply', NumpadDivide: 'np_divide', NumpadDecimal: 'np_period', NumpadEnter: 'np_enter', Minus: 'minus', Equal: 'equals', BracketLeft: 'lbracket', BracketRight: 'rbracket', Semicolon: 'semicolon', Quote: 'apostrophe', Comma: 'comma', Period: 'period', Slash: 'slash', Backslash: 'backslash', Backquote: 'grave', CapsLock: 'capslock' };
  const scKey = (c) => (/^Key[A-Z]$/.test(c) ? c[3].toLowerCase() : /^Digit\d$/.test(c) ? c[5] : /^F([1-9]|1[0-2])$/.test(c) ? c.toLowerCase() : /^Numpad\d$/.test(c) ? 'np_' + c[6] : SC_CODES[c] || '');
  function captureKey(btn) {
    const id = btn.dataset.gkey, mods = [];
    const was = btn.textContent;
    btn.textContent = 'Press a key… (Esc cancels)';
    btn.classList.add('on');
    const isMod = (k) => /^(l|r)(alt|ctrl|shift)$/.test(k);
    const finish = (key) => {
      window.removeEventListener('keydown', down, true);
      window.removeEventListener('keyup', up, true);
      btn.classList.remove('on');
      if (!key) { btn.textContent = was; return; }
      App.call('game.setKey', id, key).then(paintKeys).catch((err) => { btn.textContent = was; UI.toast('Button key', err.message, 'error'); });
    };
    const down = (e) => {
      e.preventDefault(); e.stopPropagation();
      if (e.code === 'Escape') return finish('');
      const k = scKey(e.code);
      if (!k) return;
      if (isMod(k)) { if (!mods.includes(k)) mods.push(k); return; }
      finish([...mods, k].join('+'));
    };
    const up = (e) => { e.preventDefault(); e.stopPropagation(); const k = scKey(e.code); if (isMod(k) && mods.length === 1 && mods[0] === k) finish(k); };
    window.addEventListener('keydown', down, true);
    window.addEventListener('keyup', up, true);
  }

  function onClick(e) {
    const t = e.target.closest('[data-oon],[data-ocard],[data-oall],[data-mfdon],[data-cockpit],[data-goloc],[data-mfdkey],[data-mfdbtn],[data-gkey],[data-gkeyreset],[data-copy],[data-otest],[data-ofull],[data-oxw],[data-ostream],[data-ofront]');
    if (!t) return;
    const d = t.dataset;
    if (d.goloc != null) { App.go('locations', { tool: 'game' }); return; }
    if (d.cockpit != null) {
      App.call('game.cockpitWindow', { page: d.cockpit || '' }).then((r) => { if (r && !r.ok) UI.toast('Cockpit window', r.why || 'It did not open.', 'error'); }).catch((err) => UI.toast('Cockpit window', err.message, 'error'));
      return;
    }
    if (d.mfdon != null || d.mfdkey != null) {
      App.call('game.mfd').then((m) => App.call('game.mfd', d.mfdkey != null ? { newKey: true } : { on: !m.on })).then(paintMfd).catch((err) => UI.toast('Second screen', err.message, 'error'));
      return;
    }
    if (d.mfdbtn != null) {
      App.call('game.mfd').then((m) => App.call('game.mfd', { buttons: !m.buttons })).then(paintMfd).catch((err) => UI.toast('Buttons', err.message, 'error'));
      return;
    }
    if (d.gkey) { captureKey(t); return; }
    if (d.gkeyreset) { App.call('game.setKey', d.gkeyreset, '').then(paintKeys).catch((err) => UI.toast('Button key', err.message, 'error')); return; }
    if (d.copy) { try { navigator.clipboard.writeText(d.copy); UI.toast('Copied', 'Open it in the browser on your phone or tablet.'); } catch {} return; }
    if (d.oall != null) {
      App.call('game.overlayPrefs', { showAll: true }).then((x) => { prefs(x); paint(); UI.toast('Overlay', 'Every card is on.', 'success'); }).catch((err) => UI.toast('Overlay', err.message, 'error'));
      return;
    }
    if (d.otest != null) {
      App.call('game.overlayTest').then((ok) => ok && ok.ok === false ? UI.toast('Overlay test', 'It can’t show yet: ' + (ok.why || 'this desktop doesn’t let Dead Orbit place it') + '.', 'error', 12000) : UI.toast('Overlay test', ok ? 'Showing for 10 seconds, over the game’s screen if it was seen, else your main screen. If you see the cards, drawing works: if it still doesn’t show over the game, Dead Orbit isn’t finding the game’s window (the line under “On Linux” says which window it saw).' : 'The overlay isn’t running in this copy.', ok ? 'info' : 'error', 9000)).catch((err) => UI.toast('Overlay test', err.message, 'error'));
      return;
    }
    if (d.oxw != null) {
      const on = d.oxw === '1';
      App.call('game.linuxXwayland', on).then(async (x) => {
        game.xw = x; paint();
        const ok = await UI.confirm({ title: on ? 'Overlay on Wayland' : 'Back to native Wayland', text: on ? 'Dead Orbit restarts on XWayland so the overlay can sit over the game. If its window doesn’t start within 25 seconds, it turns this off and starts again natively.' : 'Dead Orbit restarts natively on Wayland. The overlay is off then.', ok: 'Restart now' });
        if (ok) App.call('game.restartApp');
      }).catch((err) => UI.toast('Overlay', err.message, 'error'));
      return;
    }
    if (d.ostream != null) {
      const on = d.ostream === '1';
      App.call('game.overlayPrefs', { onStream: on }).then((x) => { prefs(x); paint(); UI.toast('Overlay', on ? 'Your stream and recordings now show the overlay, with your location and the crew’s.' : 'The overlay is left out of streams and recordings again.'); }).catch((err) => UI.toast('Overlay', err.message, 'error'));
      return;
    }
    if (d.ofront != null) {
      const on = d.ofront === '1';
      App.call('game.overlayPrefs', { front: on }).then((x) => {
        prefs(x); paint();
        UI.toast('Overlay', on ? `The cards now stay in front of every window${x.on === false ? ' once the overlay is on' : ''}. They show as soon as there is something to show: game readings, your spot or directions.${x.hideKey ? ' Hide them with ' + x.hideKey.replace('Control', 'Ctrl') + '.' : ''}` : 'The cards hide again when the game isn’t the window in front.');
      }).catch((err) => UI.toast('Overlay', err.message, 'error'));
      return;
    }
    if (d.ofull != null) {
      App.call('game.overlayPrefs', { fullScreen: d.ofull === '1' }).then((x) => { prefs(x); paint(); }).catch((err) => UI.toast('Overlay', err.message, 'error'));
      return;
    }
    if (d.oon != null || d.ocard) {
      const o = (game.status && game.status.overlay && game.status.overlay.prefs) || {};
      const p = d.oon != null ? { on: o.on === false } : { cards: { [d.ocard]: !((o.cards || {})[d.ocard] !== false) } };
      App.call('game.overlayPrefs', p).then((x) => { prefs(x); paint(); }).catch((err) => UI.toast('Overlay', err.message, 'error'));
      return;
    }
  }
  function onChange(e) {
    const t = e.target;
    if (t.dataset.ockey && e.type === 'change') {
      App.call('game.overlayPrefs', { cardKeys: { [t.dataset.ockey]: t.value } }).then((x) => { prefs(x); paint(); }).catch((err) => UI.toast('Overlay', err.message, 'error'));
      return;
    }
    if (t.dataset.opref && e.type === 'change') {
      const k = t.dataset.opref;
      App.call('game.overlayPrefs', { [k]: k === 'scale' ? +t.value : t.value }).then((x) => { prefs(x); }).catch(() => {});
      return;
    }
  }
  let listening = false;
  function wire(el) {
    root = el;
    const box = root.querySelector('#gamelink');
    if (!box) return;
    box.addEventListener('click', onClick);
    box.addEventListener('change', onChange);
    App.call('game.status').then((s) => { if (s && s.available !== false) game.status = s; paint(); }).catch(() => paint());
    if (App.S.boot.platform === 'linux') App.call('game.linuxXwayland').then((x) => { game.xw = x; paint(); }).catch(() => {});
    if (listening) return;
    listening = true;
    window.orbit.on('overlay-prefs', (p) => { prefs(p); paint(); }); // a card's key pressed in game
  }
  // switched in Settings › Game Overlay Look: show it here too
  const take = (p) => { game.status = { ...(game.status || {}), overlay: { ...((game.status || {}).overlay || {}), prefs: p } }; paint(); };
  return { html, wire, take };
})();
