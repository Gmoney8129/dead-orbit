// Dead Orbit — app shell: state, data, router, navigation.
window.Views = {};

window.App = (() => {
  const { $, $$, esc, icons, initials, toast } = UI;
  // ?solo=<tab>: this page is one tab in a window of its own (App.tabWindow, main.js openTabWin). It shows
  // that tab only; pop-ups, sounds and every other screen stay with the main window.
  const SOLO = (/^[a-z]{2,20}$/.exec(new URLSearchParams(location.search).get('solo') || '') || [''])[0];
  const S = {
    boot: null,
    me: null,
    users: [],
    events: [],
    prefs: {},
    lan: { peers: [] },
    cloud: {},
    view: null,
    params: {},
    eventId: null, // mission in focus for Countdown and Supplies
    fresh: new Set(), // missions just created here: their planet plays a birth animation
  };

  // The last errors this window saw, attached to bug reports (Bug Reports tab).
  const errors = [];
  const noteError = (msg) => {
    const m = String(msg || '').replace(/\s+/g, ' ').trim().slice(0, 300);
    if (!m) return;
    errors.push(`${new Date().toISOString().slice(11, 19)} [${S.view || '?'}] ${m}`);
    if (errors.length > 15) errors.shift();
  };
  window.addEventListener('error', (e) => noteError(e.message + (e.filename ? ` (${String(e.filename).split('/').pop()}:${e.lineno})` : '')));
  window.addEventListener('unhandledrejection', (e) => noteError('Unhandled: ' + ((e.reason && e.reason.message) || e.reason)));

  const call = async (method, ...args) => {
    try {
      return await window.orbit.call(method, ...args);
    } catch (e) {
      noteError(`${method}: ${e.message}`);
      // Blocked: the locked screen already says so (lock.js).
      if (!e.message.includes('Dead Orbit is locked:')) toast('Command refused', e.message, 'error');
      throw e;
    }
  };

  const can = (action) => {
    return !!S.me && (action === 'view' || (S.me.can || []).includes(action));
  };

  const userName = (id) => {
    const u = S.users.find((x) => x.id === id);
    return u ? u.name : '';
  };

  // Focused mission: the chosen one, else the next upcoming, else the latest.
  function focusEvent() {
    let e = S.events.find((x) => x.id === S.eventId);
    if (!e) e = S.events.find((x) => x.remaining > 0) || S.events[S.events.length - 1] || null;
    if (e) S.eventId = e.id;
    return e;
  }

  async function load() {
    const [boot, events] = await Promise.all([window.orbit.call('bootstrap'), window.orbit.call('events.list')]);
    S.boot = boot;
    S.me = boot.me;
    S.users = boot.users;
    S.prefs = boot.prefs;
    if (window.ProfileUI) ProfileUI.load(); // crew profile cards: name colours, badges, map pins
    S.lan = boot.lan;
    S.cloud = boot.cloud;
    S.events = events;
    S.unread = boot.unread || {};
    S.requestsNew = boot.requestsNew || 0;
    S.presence = boot.presence || { mode: 'online', list: [] };
    applyPrefs();
    paintTabs();
    paintBadge();
    paintPresence();
    paintUnread();
    setRequestBadge(S.requestsNew);
    refreshBugBadge();
    if (SOLO) return;
    checkAnnouncements();
    rainbowNews();
  }

  // Tell someone once when an Administrator gives them the donor themes (Donor Gold came in 1.27,
  // and the big pile of donor looks after 1.60, so the key changed: everyone hears about it once more).
  function rainbowNews() {
    const me = S.me;
    if (!me) return;
    if (me.superDonor) return superNews(me);
    const key = 'donor-told-3:' + me.id;
    try {
      if (!me.rainbow) { localStorage.removeItem(key); localStorage.removeItem('super-told-1:' + me.id); return; }
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, '1');
    } catch { return; }
    toast('Donor extras unlocked', `Thank you for supporting Dead Orbit! ${Themes.DONORS.length - LookOptions.SUPER_THEMES.length} donor themes, 14 backgrounds, four donor starships, orbs, gold and rainbow effects and card frames are in Settings: look for the ♥.`, 'info', () => go('settings'), 12000);
  }

  function superNews(me) {
    const key = 'super-told-1:' + me.id;
    try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); localStorage.setItem('donor-told-3:' + me.id, '1'); } catch { return; }
    toast('You are a Super Donor', 'Thank you! The Javelin and the Bengal are yours to fly, with a fighter squadron, a fleet battle background, two themes and a Fleet Admiral card. They are in Settings: look for the ★, and every ♥ is yours too.', 'info', () => go('settings'), 15000);
  }

  // ---------- Announcements: in the middle of the app until acknowledged ----------
  // A General or Administrator posts one (Comms → Announcements); it covers whatever
  // screen each person is on, and only the Acknowledge button closes it (no Esc, no
  // clicking outside). Several queue up, oldest first.
  const annQueue = [];
  let annShown = null;
  async function checkAnnouncements() {
    let list = [];
    try { list = (await window.orbit.call('announce.pending')) || []; } catch { return; }
    for (const a of list) queueAnnouncement(a);
  }
  function queueAnnouncement(a) {
    if (!a || !a.id || (S.me && a.user_id === S.me.id)) return;
    if ((annShown && annShown.id === a.id) || annQueue.some((x) => x.id === a.id)) return;
    annQueue.push(a);
    AlertVoice.say('announce');
    if (!annShown) showAnnouncement();
  }
  function showAnnouncement() {
    annShown = annQueue.shift() || null;
    const old = document.getElementById('announce');
    if (old) old.remove();
    if (!annShown) return;
    const a = annShown;
    const box = document.createElement('div');
    box.id = 'announce';
    box.className = 'ann-back';
    box.setAttribute('role', 'alertdialog');
    box.setAttribute('aria-modal', 'true');
    box.innerHTML = `<div class="panel ann">
        <div class="ann-head"><span class="ann-icon">${UI.icons.bell}</span><div><div class="ann-kicker orb">Crew announcement</div>
          <div class="ann-from"><b>${esc(a.from)}</b>${a.role ? UI.rankBadge(a.role) : ''}<time>${esc(UI.fmt.full ? UI.fmt.full(a.at) : new Date(a.at).toLocaleString())}</time></div></div></div>
        <div class="ann-body">${esc(a.body)}</div>
        <div class="ann-foot"><small>${annQueue.length ? `${annQueue.length} more after this` : 'Press Acknowledge to close it.'}</small><button class="btn-primary ann-ok" data-ack>Acknowledge</button></div>
      </div>`;
    document.body.appendChild(box);
    FX.sound('alert');
    const ok = box.querySelector('[data-ack]');
    ok.addEventListener('click', async () => {
      ok.disabled = true;
      try { await window.orbit.call('announce.ack', a.id); } catch { ok.disabled = false; return; }
      showAnnouncement();
    });
    // Keep the keyboard in the box: Esc does nothing, Tab stays on the button.
    box.addEventListener('keydown', (e) => { if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); ok.focus(); } }, true);
    setTimeout(() => ok.focus(), 50);
  }

  let zoom = 1;
  // Settings › Background › My picture: loaded once from the data folder, then kept
  let bgPic = undefined;
  async function paintPicture(p) {
    const el = document.getElementById('bg-pic');
    const want = p.scene === 'picture' && S.boot && S.boot.platform !== 'web';
    if (want && bgPic === undefined) { bgPic = null; try { bgPic = await call('app.background'); } catch { bgPic = null; } }
    const on = want && !!bgPic;
    if (el) {
      el.hidden = !on;
      if (on) {
        el.style.backgroundImage = `url("${bgPic}")`;
        el.style.filter = `blur(${+p.bgBlur || 0}px)`;
        el.style.setProperty('--dim', p.bgDim == null ? 0.35 : p.bgDim);
      }
    }
    if (FX.setPicture) FX.setPicture(on);
  }
  // the speaker in the top bar (when voice alerts are on): mutes them until pressed again
  function paintVoice() {
    const b = document.getElementById('va-btn'), v = S.prefs.voice || {}; if (!b) return;
    b.hidden = !v.on; b.classList.toggle('muted', !!v.muted); b.setAttribute('aria-pressed', String(!!v.muted));
    b.title = v.muted ? 'Voice alerts are muted: click to hear them again' : 'Mute voice alerts'; b.setAttribute('aria-label', b.title);
    b.innerHTML = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/>${v.muted ? '<path d="M16 9.5l5 5M21 9.5l-5 5"/>' : '<path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.5a8 8 0 0 1 0 11"/>'}</svg>`;
  }
  async function muteVoice() {
    try { S.prefs = await call('prefs.set', { voice: { ...(S.prefs.voice || {}), muted: !(S.prefs.voice || {}).muted } }); applyPrefs(); if (!S.prefs.voice.muted) AlertVoice.say('on', { force: true }); } catch (e) { toast('Voice alerts', e.message, 'error'); }
  }
  // the raider in the top bar: enemy ships on or off (they come to the starship cursor, so with a mouse only)
  const foesOn = () => S.prefs.enemies !== false && S.prefs.shipCursor !== false && S.prefs.motion !== false;
  function paintFoes() {
    const b = document.getElementById('foe-btn'), on = foesOn(); if (!b) return;
    b.hidden = !window.ShipCursor || !matchMedia('(pointer: fine)').matches; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
    b.title = on ? 'Enemy ships are on: click to turn them off' : 'Enemy ships are off: click to turn them on'; b.setAttribute('aria-label', 'Enemy ships');
    b.innerHTML = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5l2.4 7.2 6.1 4.3v4.5l-5.2-2.6L12 20.5l-3.3-3.6-5.2 2.6V15l6.1-4.3z"/>${on ? '' : '<path d="M3.5 3.5l17 17"/>'}</svg>`;
    const t = document.querySelector('#p-foes'); if (t) t.checked = S.prefs.enemies !== false; // the same switch in Settings
  }
  async function switchFoes() {
    try {
      const want = !foesOn();
      S.prefs = await call('prefs.set', { enemies: want }); applyPrefs();
      if (want && foesOn()) ShipCursor.comeNow();
      else if (want) UI.toast('Enemy ships', `They also need ${S.prefs.shipCursor === false ? 'the starship cursor' : 'Animations'}: turn ${S.prefs.shipCursor === false ? 'it' : 'them'} on in Settings › Display & Controls.`);
    } catch (e) { UI.toast('Enemy ships', e.message, 'error'); }
  }
  // Settings › Style Studio: a class on <body> per choice (style-studio.css); the stars, clicks,
  // sounds and the starship get theirs handed over. Donor choices only for donors.
  function applyStyle(o) {
    const L = LookOptions, level = L.levelOf(S.me), st = L.undonor({ style: L.cleanStyle(o) }, level).style, b = document.body;
    b.classList.remove(...[...b.classList].filter((c) => c.startsWith('st-')));
    for (const s of L.STYLE) if (s.css && st[s.id]) b.classList.add(`st-${s.id}-${st[s.id]}`);
    if (FX.setStyle) FX.setStyle(Object.fromEntries(L.STYLE.filter((s) => !s.css && !s.t || s.t === 'range').map((s) => [s.id, L.val(st, s.id)])));
    if (window.ShipCursor && ShipCursor.style) ShipCursor.style(st, level);
    const name = $('.brand .name'), words = (st.brand || 'DEAD ORBIT').split(' ');
    if (name) name.innerHTML = words.length > 1 ? `${esc(words[0])} <b>${esc(words.slice(1).join(' '))}</b>` : `<b>${esc(words[0])}</b>`;
  }
  // The theme to show: the one you picked, or with "Change the theme by itself" one for this start, hour or day
  const thisStart = Math.floor(Math.random() * 1e9);
  let shownTheme = '';
  function themeNow() {
    const p = S.prefs, how = (p.style || {}).shuffle;
    if (!how) return Themes.known(p.theme) ? p.theme : 'Dark';
    const names = Themes.names().filter((n) => n !== 'My Flow' && n !== 'High Contrast' && LookOptions.needs('theme', n) <= LookOptions.levelOf(S.me)), d = new Date();
    const k = how === 'open' ? thisStart : how === 'hour' ? Math.floor(d / 36e5) : Math.floor((d - d.getTimezoneOffset() * 6e4) / 864e5);
    return names[(Math.imul(k, 2654435761) >>> 0) % names.length];
  }
  setInterval(() => { if (S.prefs && (S.prefs.style || {}).shuffle && themeNow() !== shownTheme) applyPrefs(); }, 60e3);
  function applyPrefs() {
    const p = S.prefs;
    Themes.setCustom(p.customThemes || []);
    Themes.setFlow(p.flow);
    Themes.apply(shownTheme = themeNow(), { accent: p.accent || '', opacity: p.opacity == null ? null : p.opacity });
    // the font (Settings › Font) and a sound per alert (Settings › Sounds)
    document.body.classList.toggle('font-clean', p.font === 'clean' || p.font === 'large');
    const ff = LookOptions.FONTS.find((f) => f[0] === p.font), alt = !!(ff && ff[3] && !['clean', 'large'].includes(ff[0]));
    document.body.classList.remove(...[...document.body.classList].filter((c) => /^font-(alt|mono|road|exo|serif|type|round|bold)$/.test(c)));
    if (alt) { document.body.classList.add('font-alt', 'font-' + ff[0]); document.body.style.setProperty('--ff', ff[3]); }
    applyStyle(p.style);
    document.body.classList.toggle('font-large', p.font === 'large');
    if (FX.setCues) FX.setCues(p.sounds || {});
    AlertVoice.set({ on: false, muted: false, who: 'emma', vol: 0.9, off: [], ...(p.voice || {}), rude: LookOptions.levelOf(S.me) > 0 && !(p.voice || {}).clean });
    paintVoice();
    paintFoes();
    paintPicture(p);
    if (window.Perf) { Perf.set(p.perf || 'auto'); Perf.play(null, p.easy !== false); }
    FX.setMotion(p.motion !== false);
    FX.setSound(p.sound !== false);
    FX.setStars(p.stars == null ? 1 : p.stars);
    if (FX.setScene) FX.setScene(p.scene || 'stars');
    FX.setVolume(p.volume == null ? 0.7 : p.volume);
    document.body.classList.toggle('glow-off', p.glow === false);
    // Interface size (the whole window zooms, like Ctrl + / -).
    const z = Number(p.scale) || 1;
    if (z !== zoom) { zoom = z; window.orbit.call('app.setZoom', z).catch(() => {}); }
    if (window.ShipCursor) {
      ShipCursor.enemies(p.enemies !== false);
      if (ShipCursor.model) ShipCursor.model(LookOptions.needs('ship', p.shipModel) > LookOptions.levelOf(S.me) ? 'fighter' : p.shipModel || 'fighter');
      if (ShipCursor.paint) ShipCursor.paint(p.shipPaint || {}, p.weapon || {}, LookOptions.levelOf(S.me));
      ShipCursor.set(p.shipCursor !== false);
    }
    if (window.QuickBar) QuickBar.paint();
    if (window.Music && !SOLO) Music.init();
    UI.fmt.setClock24(!!p.clock24);
  }

  // ---------- The tab bar: order and hidden tabs from Settings, drag to reorder ----------
  const TABS = [['home', 'Home'], ['dashboard', 'Events'], ['countdown', 'Countdown'], ['supplies', 'Supplies'], ['comms', 'Comms'], ['requests', 'Requests'], ['challenges', 'Challenges'], ['bugs', 'Bug Reports'], ['mining', 'Mining'],
    ['shipyard', 'Ships'], ['parts', 'Parts'], ['finder', 'Find It'], ['dps', 'DPS'], ['gear', 'Gear'], ['fleet', 'My Fleet'], ['trade', 'Trade'], ['locations', 'Locations'], ['hangar', 'Exec Hangar'], ['wikelo', 'Wikelo'], ['crafting', 'Crafting'], ['blueprints', 'Blueprints'], ['gamelog', 'Game Log'], ['settings', 'Settings']];
  // Game Log reads Star Citizen's log file: the desktop app only.
  const DESKTOP_ONLY = new Set(['gamelog']);
  const shown = (id) => !(DESKTOP_ONLY.has(id) && S.boot && S.boot.platform === 'web');
  // Saved order first, then any tab added since (so new tabs always show up); Home goes in front.
  function tabOrder() {
    const saved = (S.prefs.tabOrder || []).filter((id) => TABS.some(([t]) => t === id));
    const rest = TABS.map(([t]) => t).filter((t) => !saved.includes(t));
    return [...rest.filter((t) => t === 'home'), ...saved, ...rest.filter((t) => t !== 'home')].filter(shown);
  }
  function paintTabs() {
    const hidden = new Set(S.prefs.hiddenTabs || []);
    const label = Object.fromEntries(TABS);
    $('nav.tabs').innerHTML = tabOrder().filter((id) => !hidden.has(id) || id === 'settings')
      .map((id) => `<button class="btn-secondary" data-go="${id}" data-tabid="${id}">${esc(label[id])}</button>`).join('');
    markNav();
    paintUnread();
    setRequestBadge(S.requestsNew || 0);
    paintBugBadge(S.bugsWaiting);
    showActiveTab();
  }

  // ---------- A tab bar wider than the window scrolls sideways ----------
  // A slim scroll bar under the tabs (styles.css .tabs); the mouse wheel scrolls it too,
  // and the open tab is scrolled into view.
  function showActiveTab() {
    const b = $('nav.tabs .active');
    if (b) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const rail = $('#rail'), r = $('#rail .rail-btn.active');
    if (rail && r && rail.scrollWidth > rail.clientWidth + 2) {
      const want = r.offsetLeft - (rail.clientWidth - r.offsetWidth) / 2;
      rail.scrollTo({ left: Math.max(0, want), behavior: 'smooth' });
      rail.dispatchEvent(new Event('scroll'));
    }
  }
  function wireTabScroll() {
    const nav = $('nav.tabs');
    nav.addEventListener('wheel', (e) => {
      if (nav.scrollWidth <= nav.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      nav.scrollLeft += e.deltaY;
      e.preventDefault();
    }, { passive: false });
  }
  // Press, hold and drag a tab sideways; a press without movement is still a click.
  function wireTabDrag() {
    const nav = $('nav.tabs');
    let drag = null, dragEnded = 0;
    // The click that ends a drag doesn't open the tab.
    nav.addEventListener('click', (e) => { if (Date.now() - dragEnded < 400) { e.stopPropagation(); e.preventDefault(); } }, true);
    nav.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('[data-tabid]');
      if (!b || e.button !== 0) return;
      drag = { b, x0: e.clientX, moved: false, id: e.pointerId };
    });
    nav.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.moved) {
        if (Math.abs(e.clientX - drag.x0) < 6) return;
        drag.moved = true;
        try { nav.setPointerCapture(e.pointerId); } catch {}
        drag.b.classList.add('tab-dragging');
        nav.classList.add('tabs-dragging');
      }
      // Move the dragged tab past whichever neighbour the pointer is over.
      const sibs = [...nav.querySelectorAll('[data-tabid]')].filter((x) => x !== drag.b);
      const after = sibs.find((x) => { const r = x.getBoundingClientRect(); return e.clientX < r.left + r.width / 2; });
      if (after) { if (drag.b.nextElementSibling !== after) nav.insertBefore(drag.b, after); }
      else if (nav.lastElementChild !== drag.b) nav.appendChild(drag.b);
      // Scroll the bar when dragging near its edges.
      const r = nav.getBoundingClientRect();
      if (e.clientX < r.left + 30) nav.scrollLeft -= 12; else if (e.clientX > r.right - 30) nav.scrollLeft += 12;
    });
    const end = async (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      if (!d.moved) return;
      d.b.classList.remove('tab-dragging');
      nav.classList.remove('tabs-dragging');
      dragEnded = Date.now();
      const shown = [...nav.querySelectorAll('[data-tabid]')].map((x) => x.dataset.tabid);
      const rest = tabOrder().filter((t) => !shown.includes(t)); // hidden ones keep their place at the end
      try { S.prefs = await call('prefs.set', { tabOrder: [...shown, ...rest] }); FX.sound('confirm'); } catch {}
      if (Views[S.view] && Views[S.view].onPrefs) Views[S.view].onPrefs();
    };
    nav.addEventListener('pointerup', end);
    nav.addEventListener('pointercancel', end);
  }

  // ---------- A tab in a window of its own (desktop): right-click a tab, Ctrl+click it, or ⧉ on Home ----------
  const canWindow = (id) => !!(id && id !== 'launch' && Views[id] && !SOLO && S.boot && S.boot.platform !== 'web');
  function tabWindow(id) { if (canWindow(id)) call('app.tabWindow', id).catch(() => {}); }
  function wireTabMenu() {
    let menu = null;
    const close = () => { if (menu) { menu.remove(); menu = null; } };
    const tabOf = (e) => { const b = e.target.closest && e.target.closest('nav.tabs [data-go], #rail [data-go]'); return b && canWindow(b.dataset.go) ? b : null; };
    document.addEventListener('contextmenu', (e) => {
      close();
      const b = tabOf(e);
      if (!b) return;
      e.preventDefault();
      const id = b.dataset.go;
      menu = document.createElement('div');
      menu.className = 'tab-menu';
      menu.setAttribute('role', 'menu');
      menu.innerHTML = '<button role="menuitem" data-mopen>Open</button><button role="menuitem" data-mwin>Open in its own window</button>';
      document.body.appendChild(menu);
      const r = menu.getBoundingClientRect(), at = e.clientX || e.clientY ? [e.clientX, e.clientY] : [b.getBoundingClientRect().left, b.getBoundingClientRect().bottom]; // the menu key has no pointer
      menu.style.left = Math.max(6, Math.min(at[0], innerWidth - r.width - 6)) + 'px';
      menu.style.top = Math.max(6, Math.min(at[1], innerHeight - r.height - 6)) + 'px';
      menu.addEventListener('click', (x) => { const own = x.target.closest('[data-mwin]'), here = x.target.closest('[data-mopen]'); close(); if (own) tabWindow(id); else if (here) go(id); });
      menu.addEventListener('keydown', (x) => {
        const l = [...menu.querySelectorAll('button')], i = l.indexOf(document.activeElement);
        if (x.key === 'Escape') { x.stopPropagation(); close(); b.focus(); }
        if (x.key === 'ArrowDown' || x.key === 'ArrowUp') { x.preventDefault(); l[(i + 1) % l.length].focus(); }
      });
      menu.querySelector('button').focus({ preventScroll: true });
    });
    document.addEventListener('pointerdown', (e) => { if (menu && !menu.contains(e.target)) close(); }, true);
    addEventListener('blur', close);
    document.addEventListener('click', (e) => { const b = (e.ctrlKey || e.metaKey) && tabOf(e); if (b) { e.preventDefault(); e.stopPropagation(); tabWindow(b.dataset.go); } }, true);
  }

  // ---------- Online / Offline ----------
  const presenceOf = (userId) => (S.presence.list || []).find((r) => r.user_id === userId) || null;
  // Online only while the heartbeat is fresh, checked against this clock now (rows age between refreshes).
  function isOnline(userId) {
    const r = presenceOf(userId);
    return !!r && r.status === 'online' && Date.now() - r.last_seen < (S.presence.fresh || 150e3);
  }
  function lastSeen(userId) {
    const r = presenceOf(userId);
    if (!r) return 'Never seen online';
    if (isOnline(userId)) return 'Online now';
    const m = Math.round((Date.now() - r.last_seen) / 60e3);
    return `Last seen ${m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'}`;
  }
  function paintPresence() {
    const btn = $('#presence-btn');
    if (!btn) return;
    const on = S.presence.mode !== 'offline';
    const others = S.users.filter((u) => S.me && u.id !== S.me.id && isOnline(u.id));
    btn.classList.toggle('off', !on);
    btn.innerHTML = `<span class="pres-dot"></span><span class="pres-me">${on ? 'Online' : 'Offline'}</span><span class="pres-n" title="Crew online">${others.length}</span>`;
    btn.title = `${on ? 'Your crew sees you as Online. Click to appear Offline.' : 'You appear Offline to your crew. Click to go Online.'}\n${others.length ? 'Online now: ' + others.map((u) => u.name).join(', ') : 'Nobody else is online right now.'}`;
    if (Views[S.view] && Views[S.view].onPresence) Views[S.view].onPresence();
  }
  async function refreshPresence() {
    try { S.presence = await window.orbit.call('presence.list'); } catch {}
    paintPresence();
  }
  async function togglePresence() {
    const next = S.presence.mode === 'offline' ? 'online' : 'offline';
    try {
      S.presence = await call('presence.set', next);
      paintPresence();
      FX.sound(next === 'online' ? 'confirm' : 'click');
      toast(next === 'online' ? 'You are Online' : 'You appear Offline', next === 'online' ? 'Your crew can see you are here.' : 'Your crew sees you as offline until you switch back.');
    } catch {}
  }

  // The Dead Orbit Discord server: the top bar button and the Settings panel open this invite.
  const DISCORD_URL = 'https://discord.gg/G2WUBvhUda';
  const DONATE_URL = 'https://www.paypal.com/pool/9vioxWbB61';
  // In the person's own browser (main.js lists which addresses may open).
  // platform: from the locked screen, where nothing else has loaded yet
  function openLink(url, platform = S.boot && S.boot.platform) {
    if (platform === 'web') window.open(url, '_blank', 'noopener');
    else call('app.openUrl', url).catch(() => {});
  }
  const openDiscord = (platform) => openLink(DISCORD_URL, typeof platform === 'string' ? platform : undefined);
  const openDonate = () => openLink(DONATE_URL);

  function paintBadge() {
    const me = S.me;
    const syncing = (S.lan && S.lan.running) || (S.cloud && S.cloud.enabled && S.cloud.signedIn);
    $('#crew-badge').innerHTML = me
      ? `<span class="sync-dot ${syncing ? 'on' : ''}" title="${syncing ? 'Sync active' : 'Offline'}"></span>
         <span class="avatar">${esc(initials(me.name))}</span>
         <span class="who">${esc(me.name)}<small>${esc(me.role)}</small></span>${UI.insignia(me.role)}`
      : '';
    // After "Use console": a way back to whoever handed this computer over.
    const owner = S.boot && S.boot.consoleOwner;
    const back = $('#console-back');
    back.hidden = !owner || !me;
    if (owner && me) {
      back.textContent = `↩ Back to ${owner.name}`;
      back.title = `This computer is acting as ${me.name}. Click to switch back to ${owner.name} (${owner.role}).`;
    }
  }

  // Return the console to whoever handed it over (the app reloads on the change).
  async function switchBack() {
    const owner = S.boot && S.boot.consoleOwner;
    if (!owner) return;
    try {
      await call('users.switchBack');
      scheduleReload(); // a setting change sends no 'changed' event
      UI.toast('Welcome back', `This computer acts as ${owner.name} again`);
    } catch {}
  }

  const RAIL = [
    ['@search', 'Search everything (Ctrl+K)', icons.search],
    ['@ai', 'Ask the AI (Ctrl+J)', icons.ai],
    ['home', 'Home', icons.home],
    ['dashboard', 'Mission Control', icons.dashboard],
    ['countdown', 'Navigation Display', icons.countdown],
    ['supplies', 'Cargo Manifest', icons.supplies],
    ['comms', 'Comms', icons.comms],
    ['requests', 'Crew Requests', icons.requests],
    ['challenges', 'Challenges · ship battles & PvP', icons.duel],
    ['bugs', 'Bug Reports · tell us what’s broken', icons.bug],
    ['mining', 'Mining Survey', icons.mining],
    ['shipyard', 'Ship Shops', icons.shipyard],
    ['parts', 'Component Finder', icons.tech],
    ['finder', 'Find It · where to buy any item', icons.find],
    ['dps', 'DPS Calculator', icons.target],
    ['gear', 'Gear · handheld guns and armor', icons.gear],
    ['fleet', 'My Fleet', icons.fleet],
    ['trade', 'Trade Routes', icons.trade],
    ['locations', 'Locations · places, day and night', icons.planet],
    ['hangar', 'Executive Hangar', icons.hangar],
    ['wikelo', 'Wikelo Emporium', icons.wikelo],
    ['crafting', 'Crafting', icons.crafting],
    ['blueprints', 'Blueprints & Reputation', icons.blueprints],
    ['gamelog', 'Star Citizen Game Log', icons.log],
    ['setup', 'Mission Setup', icons.setup],
    ['crew', 'Crew Roster', icons.crew],
    ['launch', 'Launch Mode', icons.launch],
    null,
    ['settings', 'Command Console', icons.settings],
  ];

  const SHORT = { '@search': 'Search', '@ai': 'AI', crew: 'Crew', setup: 'New', launch: 'Launch', challenges: 'Duels', gamelog: 'Log', bugs: 'Bugs' };
  const shortName = (id) => SHORT[id] || (TABS.find(([t]) => t === id) || [0, id])[1];
  function paintRail() {
    $('#rail').innerHTML = RAIL.map((r) => r && [r[0], Keys.fill(r[1]), r[2]]).filter((r) => !r || shown(r[0])).map((r) =>
      !r ? '<div class="spacer"></div>'
        : r[0][0] === '@' ? `<button class="rail-btn rail-${r[0].slice(1)}">${r[2]}<span class="tip">${r[1]}</span><span class="rl">${shortName(r[0])}</span></button>`
        : `<button class="rail-btn" data-go="${r[0]}">${r[2]}<span class="tip">${r[1]}</span><span class="rl">${shortName(r[0])}</span></button>`
    ).join('');
    // Phone bottom bar: it scrolls sideways; fade whichever edge has more screens past it.
    const rail = $('#rail');
    const edges = () => {
      const more = rail.scrollWidth > rail.clientWidth + 2;
      rail.classList.toggle('more-l', more && rail.scrollLeft > 4);
      rail.classList.toggle('more-r', more && rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 4);
    };
    rail.addEventListener('scroll', edges, { passive: true });
    addEventListener('resize', edges);
    setTimeout(edges, 50);
    const sb = $('#rail .rail-search');
    if (sb) sb.addEventListener('click', () => window.Search && Search.open());
    const ab = $('#rail .rail-ai');
    if (ab) ab.addEventListener('click', () => window.AIChat && AIChat.toggle());
  }

  // Unread message count on the Comms rail icon and tab.
  function paintUnread() {
    const n = Object.values(S.unread || {}).reduce((a, b) => a + b, 0);
    for (const b of $$('[data-go="comms"]')) {
      let badge = b.querySelector('.badge');
      if (!n) { if (badge) badge.remove(); continue; }
      if (!badge) { badge = document.createElement('span'); badge.className = 'badge'; b.appendChild(badge); }
      badge.textContent = n > 99 ? '99+' : n;
    }
  }

  // Generals and Administrators: bug reports nobody has set a status on yet.
  function paintBugBadge(n) {
    S.bugsWaiting = n || 0;
    for (const b of $$('[data-go="bugs"]')) {
      let badge = b.querySelector('.badge');
      if (!S.bugsWaiting) { if (badge) badge.outerHTML = ''; continue; }
      if (!badge) { badge = document.createElement('span'); badge.className = 'badge'; b.appendChild(badge); }
      badge.textContent = S.bugsWaiting > 99 ? '99+' : S.bugsWaiting;
    }
  }
  const refreshBugBadge = () => window.orbit.call('bugs.waiting').then(paintBugBadge).catch(() => {});

  // New open requests from others since this person last looked.
  function setRequestBadge(n) {
    S.requestsNew = S.view === 'requests' ? 0 : n;
    for (const b of $$('[data-go="requests"]')) {
      let badge = b.querySelector('.badge');
      if (!S.requestsNew) { if (badge) badge.remove(); continue; }
      if (!badge) { badge = document.createElement('span'); badge.className = 'badge'; b.appendChild(badge); }
      badge.textContent = S.requestsNew > 99 ? '99+' : S.requestsNew;
    }
  }

  function markNav() {
    const active = S.view === 'setup' && S.params.id ? 'setup' : S.view;
    $$('[data-go]').forEach((b) => b.classList.toggle('active', b.dataset.go === active || (b.dataset.go === 'dashboard' && active === 'dashboard')));
    showActiveTab();
  }

  let leaving = false;
  async function go(view, params = {}) {
    if (SOLO && view !== SOLO) { window.orbit.call('helper.openMain', view, params).catch(() => {}); return; } // the main window's job
    if (view === 'launch') return Launch.open(params.id || (focusEvent() || {}).id);
    if (!Views[view] || leaving) return;
    const root = $('#view');
    const prev = Views[S.view];
    if (prev && prev.leave) prev.leave();
    if (S.view && S.view !== view) {
      leaving = true;
      root.classList.add('view-leave');
      await new Promise((r) => setTimeout(r, 180));
      root.classList.remove('view-leave');
      leaving = false;
    }
    if (params.id && view !== 'setup') S.eventId = params.id;
    if (S.view !== view) S.prevView = S.view; // Bug Reports guesses the screen from it
    S.view = view;
    S.params = params;
    markNav();
    setScene(Views[view].scene || null);
    root.innerHTML = '';
    root.scrollTop = 0;
    drawnMay = mayDo();
    Views[view].render(root, params);
  }

  // Per-screen background art behind the panels.
  function setScene(kind) {
    const bg = $('#scene-bg');
    if (bg.dataset.kind === (kind || '')) return;
    bg.dataset.kind = kind || '';
    bg.style.opacity = 0;
    setTimeout(() => {
      bg.innerHTML = kind ? Scenes[kind]() : '';
      bg.style.opacity = 1;
    }, kind ? 200 : 0);
  }

  const Scenes = {
    planet: () => `<div class="scene-planet"><div class="planet-body"><div class="planet-surface"></div><div class="planet-shade"></div></div><div class="planet-atmo"></div><div class="moon"></div></div><div class="scene-dim"></div>`,
    cargo: () => {
      // Silhouettes of crates, drums and a gantry in a dim cargo bay.
      const crates = [[40, 610, 150, 120], [180, 650, 110, 80], [120, 560, 90, 70], [1180, 600, 170, 130], [1330, 640, 120, 90], [1250, 540, 100, 70], [980, 680, 90, 50]];
      return `<svg class="scene-cargo" viewBox="0 0 1600 760" preserveAspectRatio="xMidYMax slice">
        <defs><linearGradient id="bay" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1e4a" stop-opacity="0"/><stop offset="1" stop-color="#0a1e4a" stop-opacity=".55"/></linearGradient></defs>
        <rect width="1600" height="760" fill="url(#bay)"/>
        <g stroke="rgba(0,229,255,.08)" stroke-width="2" fill="none">
          <path d="M0 130 L1600 130 M0 140 L1600 140"/>${Array.from({ length: 9 }, (_, i) => `<path d="M${i * 200} 130 L${i * 200 + 40} 760"/>`).join('')}
        </g>
        <g fill="#04050a" stroke="rgba(0,229,255,.12)" stroke-width="1.5">
          ${crates.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4"/><path d="M${x} ${y} L${x + w} ${y + h} M${x + w} ${y} L${x} ${y + h}" opacity=".5"/>`).join('')}
          <rect x="1460" y="600" width="46" height="130" rx="20"/><rect x="1510" y="620" width="46" height="110" rx="20"/>
          <path d="M520 130 v90 h40 v-90 M540 220 v80" /><rect x="500" y="300" width="80" height="30" rx="4"/>
        </g>
        <rect y="730" width="1600" height="30" fill="#030409"/>
        <circle cx="300" cy="180" r="3" fill="#ff8a00" opacity=".6" class="beacon"/><circle cx="1300" cy="180" r="3" fill="#ff8a00" opacity=".6" class="beacon b2"/>
      </svg>`;
    },
  };

  // ---------- events from the main process ----------
  let reloadTimer = null, drawnMay = '';
  const mayDo = () => { const m = S.me || {}; return JSON.stringify([m.id, m.role, m.can]); };
  const typingInView = () => { const a = document.activeElement; return !!(a && a.closest && a.closest('#view') && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)); };
  function scheduleReload() {
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(async () => {
      await load();
      const v = Views[S.view];
      if (v && v.refresh) v.refresh();
      // a tab without a refresh shows nothing of the crew's that it doesn't follow itself ('share',
      // 'timers'…): drawing it again would wipe what you're typing and jump to the top. Only your
      // own rank or permissions change it (its buttons), and that waits until you're done typing.
      else if (v && mayDo() !== drawnMay && !typingInView()) go(S.view, S.params);
      if (Launch.isOpen()) Launch.refresh();
    }, 60);
  }

  function wire() {
    // a tab's own window stays quiet: the main window shows and says these
    const toast = SOLO ? () => {} : UI.toast;
    const FX = SOLO ? { ...window.FX, cue: () => {} } : window.FX;
    const AlertVoice = SOLO ? { ...window.AlertVoice, say: () => {} } : window.AlertVoice;
    window.orbit.on('changed', scheduleReload);
    { const b = document.getElementById('va-btn'); if (b) b.onclick = muteVoice; }
    { const b = document.getElementById('foe-btn'); if (b) b.onclick = switchFoes; }
    // muted or changed with the in-game key
    window.orbit.on('voice', (v) => { if (!v || !S.prefs) return; S.prefs = { ...S.prefs, voice: v }; AlertVoice.set(v); paintVoice(); window.dispatchEvent(new CustomEvent('voice-prefs')); });
    window.orbit.on('alert', (a) => {
      FX.cue('countdown');
      if (a.sec !== 0) AlertVoice.say(AlertVoice.LINES['t' + a.sec] ? 't' + a.sec : 'countdown'); else if (!Launch.isOpen()) AlertVoice.say('launch'); // Launch mode counts down itself
      toast(a.title, a.body, 'alert', a.eventId ? () => go('countdown', { id: a.eventId }) : null, 9000, true);
      const v = Views[S.view];
      if (v && v.onAlert) v.onAlert(a);
    });
    window.orbit.on('toast', (t) => toast(t.level === 'error' ? 'Sync problem' : 'Transmission received', t.text, t.level));
    window.orbit.on('open', (o) => go(o.view, o.params || { id: o.eventId, channel: o.channel }));
    // refinery timers (src/logic/timers): Mining refreshes its list; a finished one pops up
    window.orbit.on('timers', (x) => {
      window.dispatchEvent(new CustomEvent('timers', { detail: x }));
      if (x && x.done && x.done.kind === 'timer') { FX.cue('timers'); toast(x.title, x.body, 'alert', () => go('home'), 10000, true); return; }
      if (x && x.done) { FX.cue('timers'); AlertVoice.say('refinery'); toast(x.title, x.body, 'alert', () => go('mining', { tab: 'timers' }), 10000, true); }
    });
    // "Open in …" pressed in the in-game helper.
    window.orbit.on('goto', (o) => { if (o && o.view) go(o.view, o.params || {}); });
    window.orbit.on('message', (m) => {
      const v = Views[S.view];
      if (S.view === 'comms' && v.onMessage && v.onMessage(m)) return; // already looking at it
      S.unread[m.channel] = (S.unread[m.channel] || 0) + 1;
      paintUnread();
      FX.cue('messages');
      AlertVoice.say('message');
      toast(`${m.from} · ${m.channelName}`, m.body, 'info', () => go('comms', { channel: m.channel }), 6000, true);
    });
    window.orbit.on('announce', (a) => queueAnnouncement(a));
    window.orbit.on('bug', (b) => {
      if (S.view === 'bugs' && Views.bugs && Views.bugs.refresh) Views.bugs.refresh();
      refreshBugBadge();
      toast(b.title, b.body, 'alert', () => go('bugs', { bug: b.id }), 8000);
    });
    // a saved spot or HUD pins shared with the crew (src/logic/shares): screens showing the crew lists refresh
    window.orbit.on('share', (x) => {
      window.dispatchEvent(new CustomEvent('crew-share', { detail: x }));
      if (x && x.kind === 'sos' && x.title) { FX.cue('sos'); AlertVoice.say('sos'); }
      if (x && x.title) toast(x.title, x.body, x.kind === 'sos' ? 'alert' : 'info', () => go(x.kind === 'pins' ? 'mining' : 'locations', x.kind === 'spot' ? { tool: 'saved' } : ['live', 'sos', 'route'].includes(x.kind) ? { tool: 'crew' } : {}), x.kind === 'sos' ? 15000 : 8000, x.kind === 'sos');
    });
    window.orbit.on('challenge', (c) => {
      if (S.view === 'challenges' && Views.challenges.refresh) Views.challenges.refresh();
      AlertVoice.say('challenge');
      toast(c.title, c.body, 'alert', () => go('challenges'), 8000);
    });
    // the game's readings (Locations › Game link): hull, shields, ground, oxygen, said out loud
    // armistice zones come from the readings and from the game's log: whichever notices first, said once
    const zone = FlightWatch.zones((id) => AlertVoice.say(id, { again: 0 }));
    const flying = FlightWatch.create((text, level, line) => { if (line === 'armIn' || line === 'armOut') zone(line); else if (line) AlertVoice.say(line, line === 'scm' || line === 'nav' ? { again: 4000 } : {}); });
    if (!SOLO) window.orbit.on('telemetry', flying);
    // the party, invites, friend requests, shared missions and zones, from the game's own log. Each one is said,
    // one after the other; only the same line within 3 seconds is said once (a handful of missions at a time)
    window.orbit.on('game-social', (x) => {
      if (!x || !AlertVoice.LINES[x.say]) return;
      if (x.say === 'armIn' || x.say === 'armOut') zone(x.say); else AlertVoice.say(x.say, { again: 3000 });
    });
    // Star Citizen started or closed: the app draws less while it runs (Settings › Performance)
    window.orbit.on('game-running', (on) => { if (window.Perf) Perf.play(on); });
    if (window.Perf && window.orbit.ai) call('game.status').then((s) => Perf.play(!!(s && s.running))).catch(() => {});
    window.orbit.on('gamelog', (g) => { if (S.view === 'gamelog' && Views.gamelog.onLog) Views.gamelog.onLog(g); });
    window.orbit.on('request', (r) => {
      if (S.view === 'requests') { const v = Views.requests; if (v && v.refresh) v.refresh(); if (r.kind === 'new') call('requests.seen').catch(() => {}); }
      else if (r.kind === 'new') setRequestBadge((S.requestsNew || 0) + 1);
      if (r.kind === 'new') AlertVoice.say('request');
      toast(r.title, r.body, r.kind === 'new' ? 'info' : 'alert', () => go('requests'), 7000);
    });
    window.orbit.on('lan-peers', (peers) => {
      S.lan = { ...S.lan, peers };
      paintBadge();
      if (Views[S.view] && Views[S.view].onSync) Views[S.view].onSync();
    });
    window.orbit.on('cloud-status', (c) => {
      S.cloud = { ...S.cloud, ...c };
      paintBadge();
      if (Views[S.view] && Views[S.view].onSync) Views[S.view].onSync();
    });
    // Auto update: say when a new version is downloaded (once), or out but not installable.
    let updSaid = '';
    window.orbit.on('update', async (u) => {
      if (Views.settings && Views.settings.paintUpdate && S.view === 'settings') Views.settings.paintUpdate(u);
      if (!u || updSaid === u.state + u.latest) return;
      if (u.state === 'ready') {
        updSaid = u.state + u.latest;
        const ok = await UI.confirm({ title: `Dead Orbit ${u.latest} is ready`, text: `The update is downloaded. Restart now to use it, or it installs the next time you close Dead Orbit.`, ok: 'Restart now' });
        if (ok) call('update.restart').catch(() => {});
      } else if (u.state === 'available') {
        updSaid = u.state + u.latest;
        toast(`Dead Orbit ${u.latest} is out`, u.canInstall ? 'Open Settings → Data Vault to download it.' : 'Click to open the download page.', 'info', () => (u.canInstall ? go('settings') : call('app.openUrl', u.page).catch(() => {})), 10000);
      }
    });
    window.orbit.on('fullscreen', (on) => { if (!on && Launch.isOpen()) Launch.close(true); });

    document.addEventListener('click', async (e) => {
      const r = e.target.closest('[data-rsvp]');
      if (r && !r.disabled) {
        const box = r.closest('.rsvp');
        const ev = S.events.find((x) => x.id === box.dataset.ev);
        const next = ev && ev.rsvp && ev.rsvp.mine === r.dataset.rsvp ? null : r.dataset.rsvp; // click again to clear
        try {
          const res = await call('rsvp.set', box.dataset.ev, next);
          if (ev) ev.rsvp = res;
          UI.$$(`.rsvp[data-ev="${box.dataset.ev}"]`).forEach((el) => el.outerHTML = UI.rsvpControl(ev, { compact: el.classList.contains('compact') }));
          if (window.Fleet) Fleet.repaint(box.dataset.ev);
          if (next) FX.spark(e.clientX, e.clientY, 8, 34);
        } catch {}
        return;
      }
      const g = e.target.closest('[data-go]');
      if (g) go(g.dataset.go, { ...(g.dataset.id ? { id: g.dataset.id } : {}), ...(g.dataset.tab ? { tab: g.dataset.tab } : {}) });
    });
    $('#crew-badge').addEventListener('click', () => go('crew'));
    $('#console-back').addEventListener('click', switchBack);
    $('#presence-btn').addEventListener('click', togglePresence);
    $('#discord-btn').innerHTML = UI.icons.discord;
    $('#discord-btn').addEventListener('click', openDiscord);
    if (!SOLO) { wireTabDrag(); wireTabScroll(); wireTabMenu(); }
    // Someone's heartbeat arrived (or ours changed): refresh the dots, not the whole screen.
    window.orbit.on('presence', refreshPresence);
    setInterval(refreshPresence, 30e3); // others drop to offline when their heartbeat goes stale
    // the hotkeys set on this PC (Settings › Hotkeys), here and in every tooltip
    const gotKeys = (l) => { Keys.use(l); paintRail(); };
    call('game.hotkeys').then(gotKeys).catch(() => {}); window.orbit.on('hotkeys', gotKeys);
    document.addEventListener('keydown', (e) => {
      if (e.target.matches('input, textarea')) return;
      if (e.key === 'Escape' && Launch.isOpen()) Launch.close();
      if (Keys.hit(e, 'setup')) { e.preventDefault(); go('setup'); }
      if (Keys.hit(e, 'launch')) { e.preventDefault(); go('launch'); }
    });
  }

  async function boot() {
    // Room for the desktop window buttons (not in the phone/web app).
    if (!document.body.classList.contains('web')) document.body.classList.add(navigator.userAgent.includes('Mac') ? 'mac' : 'win');
    if (SOLO) { document.body.classList.add('solo'); document.title = `${(TABS.find(([t]) => t === SOLO) || RAIL.find((r) => r && r[0] === SOLO) || [0, 'Dead Orbit'])[1]} · Dead Orbit`; }
    $('#brand-logo').innerHTML = UI.logo(0.72, 'brand');
    paintRail();
    $('#view').innerHTML = '<div class="loader"><div class="planet"></div><div class="ring"></div></div><p class="boot-step" id="boot-step" hidden></p>';
    // Start-up never just spins: after a few seconds it says which step it is waiting on, and an
    // error shows on screen (and in the terminal, through main.js) with a Try again button.
    let step = 'starting';
    const stepped = (s) => { step = s; console.log('start-up: ' + s); };
    const slow = setTimeout(() => { const el = $('#boot-step'); if (el) { el.hidden = false; el.textContent = `Still starting… waiting for: ${step}`; } console.error('start-up: still waiting for ' + step); }, 6000);
    try {
      // Nobody signed in, blocked, or too old for the crew: the locked screen is all there is (lock.js).
      stepped('the crew login check');
      const lock = await window.orbit.call('app.lock').catch((e) => { console.error('start-up: login check failed: ' + (e && e.message)); return null; });
      window.orbit.on('cloud-status', (c) => LockScreen.follow(c.gate));
      if (lock) { clearTimeout(slow); S.prefs = lock.prefs || {}; applyPrefs(); LockScreen.show(lock); return; }
      stepped('setting up');
      wire();
      stepped('your crew data');
      await load();
      const start = SOLO && Views[SOLO] ? SOLO : S.prefs.startTab;
      stepped('the first tab (' + (start && Views[start] ? start : 'dashboard') + ')');
      await go(start && Views[start] ? start : 'dashboard');
      clearTimeout(slow);
      stepped('done');
      // Linux: "Overlay on Wayland" turned itself off last start (the window couldn't draw on XWayland)
      if (S.boot && S.boot.platform === 'linux') window.orbit.call('game.linuxXwayland').then((x) => {
        if (!x || !x.failed || x.chosen) return;
        try { if (localStorage.getItem('xw-told') === '1') return; localStorage.setItem('xw-told', '1'); } catch {}
        toast('Overlay on Wayland turned off', 'Dead Orbit’s window couldn’t start on XWayland on this PC, so it runs natively on Wayland again. The overlay is off; the rest works.', 'info', () => go('settings', { panel: 'gamelink' }), 12000);
      }).catch(() => {});
    } catch (e) {
      clearTimeout(slow);
      const msg = (e && (e.stack || e.message)) || String(e);
      console.error('start-up: failed at ' + step + ': ' + msg);
      $('#view').innerHTML = `<div class="boot-fail"><h2>Dead Orbit couldn’t finish starting</h2><p>It stopped at: <b>${UI.esc(step)}</b></p><pre>${UI.esc(String(msg).slice(0, 1500))}</pre><p><button class="btn" id="boot-retry">Try again</button> <button class="btn-ghost" id="boot-tab">Open the Dashboard anyway</button></p><p class="muted">Please send this text in a Bug Report or to the crew.</p></div>`;
      const r = $('#boot-retry'); if (r) r.onclick = () => location.reload();
      const t = $('#boot-tab'); if (t) t.onclick = () => go('dashboard').catch((x) => UI.toast('Dashboard', x.message, 'error'));
      return;
    }
    if (!SOLO) setTimeout(linkReminder, LINK_REMIND_AFTER);
  }

  // Joined the crew with just the invite code: after 5 minutes in the app, remind them to
  // save an email login (Settings → Internet Crew Link). The crew server removes a
  // code-only login 24 hours after it joined.
  const LINK_REMIND_AFTER = 5 * 60e3;
  function linkLeft(c) {
    const ms = (c && c.linkBy) - Date.now();
    if (!(ms > 0)) return '';
    const h = Math.floor(ms / 3600e3), m = Math.max(1, Math.ceil((ms % 3600e3) / 60e3));
    return h ? `${h} h ${m} min` : `${m} min`;
  }
  async function linkReminder() {
    const c = S.cloud || {};
    if (c.removed) { toast('Removed from the crew', 'No email login was saved within 24 hours. Ask for an invite code and join again (Crew → Join).', 'error', () => go('settings'), 12000); return; }
    if (!c.signedIn || !c.anonymous || !c.member) return;
    const left = linkLeft(c);
    const ok = await UI.confirm({
      title: 'Save your login',
      text: `You joined the crew with just an invite code, so you have no login saved. Save an email and password in Settings → Internet Crew Link, or you will be removed from the crew automatically ${left ? `in ${left}` : '24 hours after joining'}.`,
      ok: 'Open Settings',
    });
    if (!ok) return;
    await go('settings');
    setTimeout(() => {
      const box = document.querySelector('.cl-save');
      if (!box) return;
      box.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const em = box.querySelector('#cl-email');
      if (em) em.focus();
    }, 300);
  }

  addEventListener('DOMContentLoaded', boot);

  return { S, call, can, go, load, reload: scheduleReload, focusEvent, linkLeft, linkReminder, userName, applyPrefs, applyStyle, themeNow, setPicture: (d) => { bgPic = d || null; paintPicture(S.prefs); }, paintBadge, paintUnread, setRequestBadge, refreshBugBadge, recentErrors: () => errors.slice(),
    TABS, tabOrder, paintTabs, tabWindow, SOLO, isOnline, lastSeen, paintPresence, DISCORD_URL, openDiscord, DONATE_URL, openDonate };
})();
