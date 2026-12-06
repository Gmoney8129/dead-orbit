// Dead Orbit — app shell: state, data, router, navigation.
window.Views = {};

window.App = (() => {
  const { $, $$, esc, icons, initials, toast } = UI;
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

  const call = async (method, ...args) => {
    try {
      return await window.orbit.call(method, ...args);
    } catch (e) {
      toast('Command refused', e.message, 'error');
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
    S.lan = boot.lan;
    S.cloud = boot.cloud;
    S.events = events;
    S.unread = boot.unread || {};
    applyPrefs();
    paintBadge();
    paintUnread();
  }

  function applyPrefs() {
    const p = S.prefs;
    document.body.classList.remove('theme-dark', 'theme-nebula', 'theme-eclipse');
    document.body.classList.add('theme-' + (p.theme || 'Dark').toLowerCase());
    FX.setTheme(p.theme);
    FX.setMotion(p.motion !== false);
    FX.setSound(p.sound !== false);
    UI.fmt.setClock24(!!p.clock24);
  }

  function paintBadge() {
    const me = S.me;
    const syncing = (S.lan && S.lan.running) || (S.cloud && S.cloud.enabled && S.cloud.signedIn);
    $('#crew-badge').innerHTML = me
      ? `<span class="sync-dot ${syncing ? 'on' : ''}" title="${syncing ? 'Sync active' : 'Offline'}"></span>
         <span class="avatar">${esc(initials(me.name))}</span>
         <span class="who">${esc(me.name)}<small>${esc(me.role)}</small></span>${UI.insignia(me.role)}`
      : '';
  }

  const RAIL = [
    ['dashboard', 'Mission Control', icons.dashboard],
    ['countdown', 'Navigation Display', icons.countdown],
    ['supplies', 'Cargo Manifest', icons.supplies],
    ['comms', 'Comms', icons.comms],
    ['setup', 'Mission Setup', icons.setup],
    ['crew', 'Crew Roster', icons.crew],
    ['launch', 'Launch Mode', icons.launch],
    null,
    ['settings', 'Command Console', icons.settings],
  ];

  function paintRail() {
    $('#rail').innerHTML = RAIL.map((r) =>
      r ? `<button class="rail-btn" data-go="${r[0]}">${r[2]}<span class="tip">${r[1]}</span></button>` : '<div class="spacer"></div>'
    ).join('');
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

  function markNav() {
    const active = S.view === 'setup' && S.params.id ? 'setup' : S.view;
    $$('[data-go]').forEach((b) => b.classList.toggle('active', b.dataset.go === active || (b.dataset.go === 'dashboard' && active === 'dashboard')));
  }

  let leaving = false;
  async function go(view, params = {}) {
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
    S.view = view;
    S.params = params;
    markNav();
    setScene(Views[view].scene || null);
    root.innerHTML = '';
    root.scrollTop = 0;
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
  let reloadTimer = null;
  function scheduleReload() {
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(async () => {
      await load();
      const v = Views[S.view];
      if (v && v.refresh) v.refresh();
      else if (v) go(S.view, S.params);
      if (Launch.isOpen()) Launch.refresh();
    }, 60);
  }

  function wire() {
    window.orbit.on('changed', scheduleReload);
    window.orbit.on('alert', (a) => {
      toast(a.title, a.body, 'alert', a.eventId ? () => go('countdown', { id: a.eventId }) : null, 9000);
      const v = Views[S.view];
      if (v && v.onAlert) v.onAlert(a);
    });
    window.orbit.on('toast', (t) => toast(t.level === 'error' ? 'Sync problem' : 'Transmission received', t.text, t.level));
    window.orbit.on('open', (o) => go(o.view, { id: o.eventId, channel: o.channel }));
    window.orbit.on('message', (m) => {
      const v = Views[S.view];
      if (S.view === 'comms' && v.onMessage && v.onMessage(m)) return; // already looking at it
      S.unread[m.channel] = (S.unread[m.channel] || 0) + 1;
      paintUnread();
      toast(`${m.from} · ${m.channelName}`, m.body, 'info', () => go('comms', { channel: m.channel }), 6000);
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
    document.addEventListener('keydown', (e) => {
      if (e.target.matches('input, textarea')) return;
      if (e.key === 'Escape' && Launch.isOpen()) Launch.close();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') { e.preventDefault(); go('setup'); }
      if (e.key === 'F11') { e.preventDefault(); go('launch'); }
    });
  }

  async function boot() {
    // Room for the desktop window buttons (not in the phone/web app).
    if (!document.body.classList.contains('web')) document.body.classList.add(navigator.userAgent.includes('Mac') ? 'mac' : 'win');
    $('#brand-logo').innerHTML = UI.logo(0.72, 'brand');
    paintRail();
    $('#view').innerHTML = '<div class="loader"><div class="planet"></div><div class="ring"></div></div>';
    wire();
    await load();
    await go('dashboard');
  }

  addEventListener('DOMContentLoaded', boot);

  return { S, call, can, go, load, focusEvent, userName, applyPrefs, paintBadge, paintUnread };
})();
