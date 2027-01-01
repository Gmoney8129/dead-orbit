// Dead Orbit — shared UI helpers and animated controls.
window.UI = (() => {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const pad = (n, w = 2) => String(n).padStart(w, '0');

  // ---------- Formatting ----------
  let clock24 = false; // Settings → 24-hour clock
  const fmt = {
    date: (ms) => new Date(ms).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }),
    time: (ms) => new Date(ms).toLocaleTimeString(undefined, clock24 ? { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } : { hour: 'numeric', minute: '2-digit', hour12: true }),
    get clock24() { return clock24; },
    setClock24(on) { clock24 = !!on; },
    full: (ms) => `${fmt.date(ms)} · ${fmt.time(ms)}`,
    parts(ms) {
      const past = ms < 0;
      let s = Math.floor(Math.abs(ms) / 1000);
      const d = Math.floor(s / 86400); s -= d * 86400;
      const h = Math.floor(s / 3600); s -= h * 3600;
      const m = Math.floor(s / 60);
      return { past, d, h, m, s: s - m * 60 };
    },
    short(ms) {
      const p = fmt.parts(ms);
      if (p.past) return 'Launched';
      if (p.d > 0) return `${p.d}d ${p.h}h`;
      if (p.h > 0) return `${p.h}h ${pad(p.m)}m`;
      return `${p.m}m ${pad(p.s)}s`;
    },
    label(sec) {
      if (sec === 0) return 'Launch';
      if (sec % 86400 === 0) return `T-${sec / 86400}d`;
      if (sec % 3600 === 0) return `T-${sec / 3600}h`;
      return `T-${Math.round(sec / 60)}m`;
    },
  };
  const initials = (name) => String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';

  // ---------- Icons ----------
  const P = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
  const icons = {
    discord: P('<path d="M4 5h16a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 17h-7l-5 4v-4H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 5z"/><circle cx="9" cy="11" r="1.3" fill="currentColor"/><circle cx="15" cy="11" r="1.3" fill="currentColor"/>'),
    home: P('<path d="M3.5 11.5L12 4l8.5 7.5"/><path d="M6 10v10h12V10"/><path d="M10 20v-5.5h4V20"/>'),
    dashboard: P('<circle cx="12" cy="12" r="3"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-25 12 12)"/><circle cx="20" cy="7" r="1" fill="currentColor"/>'),
    countdown: P('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6M12 2v3"/><path d="M4 13h2M18 13h2"/>'),
    supplies: P('<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>'),
    setup: P('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'),
    crew: P('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17.5" cy="9" r="2.4"/><path d="M16.5 14.2c2.6.3 4.5 2.6 4.5 5.3"/>'),
    settings: P('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>'),
    launch: P('<path d="M12 2c3 2.5 4.5 6 4.5 10l-1.8 3.5H9.3L7.5 12C7.5 8 9 4.5 12 2z"/><circle cx="12" cy="9" r="1.6"/><path d="M9.3 15.5L7 19l2.6-.6M14.7 15.5L17 19l-2.6-.6M12 17v4"/>'),
    plus: P('<path d="M12 5v14M5 12h14"/>'),
    duel: P('<path d="M4 4l9.5 9.5M4 4v3.2M4 4h3.2M20 4l-9.5 9.5M20 4v3.2M20 4h-3.2"/><path d="M7.5 15.5l1 1M16.5 15.5l-1 1M6 18l2-2 2 2-2 2zM18 18l-2-2-2 2 2 2z"/>'),
    bug: P('<ellipse cx="12" cy="14" rx="5" ry="6.5"/><path d="M12 7.5v13M9 6.2a3 3 0 0 1 6 0M7 11H3.5M7 15.5H3.5M8 19.5l-2.5 2M17 11h3.5M17 15.5h3.5M16 19.5l2.5 2M9.5 4.5L8 3M14.5 4.5L16 3"/>'),
    log: P('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12.5 15H17"/>'),
    edit: P('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'),
    trash: P('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
    lock: P('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    back: P('<path d="M15 5l-7 7 7 7"/>'),
    chevL: P('<path d="M15 5l-7 7 7 7"/>'),
    chevR: P('<path d="M9 5l7 7-7 7"/>'),
    bell: P('<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"/><path d="M10 21h4"/>'),
    pin: P('<path d="M12 21s-7-6.2-7-11.5A7 7 0 0112 2.5a7 7 0 017 7C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
    clock: P('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    sync: P('<path d="M20 11a8 8 0 00-14-4.5L4 9M4 13a8 8 0 0014 4.5l2-2.5"/><path d="M4 4v5h5M20 20v-5h-5"/>'),
    expand: P('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
    ammo: P('<path d="M4 20v-9c0-2.5 1-4.5 2-6 1 1.5 2 3.5 2 6v9zM10 20v-9c0-2.5 1-4.5 2-6 1 1.5 2 3.5 2 6v9zM16 20v-9c0-2.5 1-4.5 2-6 1 1.5 2 3.5 2 6v9z"/><path d="M4 16h4M10 16h4M16 16h4"/>'),
    container: P('<rect x="3" y="6" width="18" height="14" rx="1.5"/><path d="M3 10h18M8 6v14M16 6v14"/>'),
    tool: P('<path d="M14.5 6.5a4 4 0 005 5L13 18a2.1 2.1 0 01-3-3z"/><path d="M14.5 6.5L17 4l3 3-2.5 2.5"/><path d="M4 20l5-5"/>'),
    food: P('<path d="M6 3v8a2 2 0 004 0V3M8 11v10M16 21V3c2.5 1.5 3 5 3 8h-3"/>'),
    tech: P('<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>'),
    medical: P('<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M9 6V4h6v2M12 9.5v6M9 12.5h6"/>'),
    fuel: P('<path d="M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z"/><path d="M12 18a3 3 0 01-3-3"/>'),
    other: P('<circle cx="12" cy="12" r="8"/><circle cx="8.5" cy="12" r=".8" fill="currentColor"/><circle cx="12" cy="12" r=".8" fill="currentColor"/><circle cx="15.5" cy="12" r=".8" fill="currentColor"/>'),
    comms: P('<path d="M4 5h16v10H9l-5 4z"/><path d="M8 9h8M8 12h5"/>'),
    send: P('<path d="M4 12l16-8-6 16-2.5-6.5z"/><path d="M11.5 13.5L20 4"/>'),
    invite: P('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M18 8v6M15 11h6"/>'),
    copy: P('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3"/>'),
    mining: P('<g transform="rotate(-35 12 12)"><path d="M3.5 9.5c5-4.8 12-4.8 17 0"/><path d="M12 6v15.5"/></g>'),
    requests: P('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5V3h6v1.5"/><path d="M8.5 10.5l1.6 1.6 3.4-3.4M8.5 16h7"/>'),
    ore: P('<path d="M12 3l6 5-2.5 11h-7L6 8z"/><path d="M6 8h12M10 8l2 11 2-11"/>'),
    crafting: P('<path d="M4 11h11l2-3h3v3l-3 2v2H8l-1 5H5l1-5H4z"/><path d="M9 4l2 3M14 3.5l-.5 3.5"/>'),
    fleet: P('<path d="M12 3l2.6 6.2 5.4 2.3-5.4 2.3L12 20l-2.6-6.2L4 11.5l5.4-2.3z"/><path d="M19 3v4M17 5h4"/>'),
    blueprints: P('<path d="M5 3h10l4 4v14H5z"/><path d="M15 3v4h4"/><path d="M8 11h8M8 14h8M8 17h5"/><circle cx="16" cy="17.5" r="1.3"/>'),
    wikelo: P('<path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z"/><circle cx="12" cy="11.5" r="1.6"/>'),
    gear: P('<path d="M5 13a7 7 0 0 1 14 0v4l-3 3.5H8L5 17z"/><path d="M7.5 12.5h9v3l-2 1.5h-5l-2-1.5z"/><path d="M12 6v2.5"/>'),
    planet: P('<circle cx="12" cy="12" r="5.5"/><path d="M3.5 15.5c-1.6 2 .4 3 4.2 2.1 2.8-.6 6.2-2.1 9-4.1 3.3-2.3 5-4.6 3.8-5.6-.6-.5-1.8-.5-3.3-.1"/><circle cx="19" cy="4.5" r="1"/>'),
    hangar: P('<path d="M3 20V9l9-5 9 5v11"/><path d="M7 20v-7h10v7"/><circle cx="8" cy="10" r=".6" fill="currentColor"/><circle cx="12" cy="10" r=".6" fill="currentColor"/><circle cx="16" cy="10" r=".6" fill="currentColor"/>'),
    trade: P('<path d="M3 7h13l-3-3M21 17H8l3 3"/><rect x="4" y="10" width="6" height="4" rx="1"/><rect x="14" y="10" width="6" height="4" rx="1"/>'),
    target: P('<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="3"/><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4"/>'),
    shipyard: P('<path d="M3 20V10l9-6 9 6v10"/><path d="M7 20v-5.5h10V20"/><path d="M9.5 14.5L12 11l2.5 3.5"/>'),
    search: P('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>'),
    find: P('<path d="M4 7l6-3 6 3v4"/><path d="M4 7v8l6 3"/><path d="M10 10L4 7M10 10l6-3M10 10v3"/><circle cx="16" cy="16" r="3.5"/><path d="M18.5 18.5L21 21"/>'),
    ai: P('<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/><path d="M18.5 15l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z"/>'),
    link: P('<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>'),
  };

  // The Dead Orbit emblem (skull, compass and orbit), from src/assets/logo.
  const LOGO_SRC = (() => { try { return new URL('../assets/logo/emblem-128.png', document.currentScript.src).href; } catch { return '../assets/logo/emblem-128.png'; } })();
  function logo() {
    return `<img class="app-logo" src="${LOGO_SRC}" alt="Dead Orbit" draggable="false">`;
  }
  // The old ringed planet emblem (the cyan ring doubles as a countdown arc, 0..1).
  function ringLogo(progress = 0.72, id = 'lg') {
    const r = 15, c = 2 * Math.PI * r;
    return `<svg viewBox="0 0 48 48">
      <defs>
        <radialGradient id="${id}p" cx="38%" cy="32%" r="70%"><stop offset="0" stop-color="#2a3d6e"/><stop offset=".6" stop-color="#0a1e4a"/><stop offset="1" stop-color="#05060a"/></radialGradient>
      </defs>
      <g transform="rotate(-22 24 24)">
        <ellipse cx="24" cy="24" rx="21" ry="7" fill="none" stroke="rgba(var(--accent-rgb),.25)" stroke-width="1.4"/>
        <path d="M3 24a21 7 0 0 1 42 0" fill="none" stroke="rgba(var(--accent-rgb),.25)" stroke-width="1.4"/>
      </g>
      <circle cx="24" cy="24" r="11" fill="url(#${id}p)" stroke="rgba(var(--accent-rgb),.35)" stroke-width=".6"/>
      <g transform="rotate(-22 24 24)">
        <path d="M3 24a21 7 0 0 0 42 0" fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linecap="round"/>
      </g>
      <circle cx="24" cy="24" r="${r}" fill="none" stroke="var(--accent)" stroke-width="1.6" stroke-linecap="round"
        stroke-dasharray="${c * progress} ${c}" transform="rotate(-90 24 24)" opacity=".85"/>
    </svg>`;
  }

  // Primary hex button markup with orbit particles.
  const orbitDots = '<span class="orbits">' + [0, 1, 2, 3].map((k) => `<i style="--k:${k};--r:${52 + k * 6}px"></i>`).join('') + '</span>';
  const primary = (label, attrs = '') => `<button class="btn-primary" ${attrs}>${orbitDots}${label}</button>`;

  // ---------- Toasts ----------
  function toast(title, text = '', level = 'info', onClick = null, ms = 5200, quiet = false) {
    const box = $('#toasts');
    const el = document.createElement('div');
    el.className = `toast ${level}`;
    el.innerHTML = `<b>${esc(title)}</b>${text ? `<span>${esc(text)}</span>` : ''}`;
    const close = () => {
      if (el.classList.contains('out')) return;
      el.classList.add('out');
      setTimeout(() => el.remove(), 460);
    };
    el.addEventListener('click', () => { if (onClick) onClick(); close(); });
    box.prepend(el);
    while (box.children.length > 5) box.lastChild.remove();
    setTimeout(close, ms);
    if (!quiet) FX.sound(level === 'error' ? 'error' : level === 'alert' ? 'alert' : 'tick');
  }

  // ---------- Modal confirm ----------
  function confirm({ title, text, ok = 'Confirm', danger = false }) {
    return new Promise((resolve) => {
      const back = document.createElement('div');
      back.className = 'modal-back';
      back.innerHTML = `<div class="panel modal"><div class="panel-title">${esc(title)}</div><p>${esc(text)}</p>
        <div class="actions"><button class="btn-secondary" data-no>Cancel</button>
        ${danger ? `<button class="btn-danger" data-yes>${esc(ok)}</button>` : primary(esc(ok), 'data-yes')}</div></div>`;
      const done = (v) => { back.remove(); removeEventListener('keydown', onKey); resolve(v); };
      const onKey = (e) => { if (e.key === 'Escape') done(false); if (e.key === 'Enter') done(true); };
      back.addEventListener('click', (e) => {
        if (e.target === back || e.target.closest('[data-no]')) done(false);
        else if (e.target.closest('[data-yes]')) done(true);
      });
      addEventListener('keydown', onKey);
      document.body.appendChild(back);
    });
  }

  function shake(el) {
    if (!el) return;
    el.classList.remove('error-shake');
    void el.offsetWidth;
    el.classList.add('error-shake');
    setTimeout(() => el.classList.remove('error-shake'), 600);
    FX.sound('error');
  }

  // ---------- Hologram dropdown ----------
  // options: [{ value, label }]
  function holoSelect(host, { options, value, onChange, placeholder = 'Select…', up = false }) {
    host.classList.add('hsel');
    let cur = value;
    let opts = options;
    host.innerHTML = '<button type="button" class="hsel-btn"></button>';
    const btn = host.firstChild;
    const paint = () => {
      const o = opts.find((x) => String(x.value) === String(cur));
      btn.textContent = o ? o.label : placeholder;
      btn.style.color = o ? '' : 'rgba(242,242,242,.35)';
    };
    const close = () => {
      host.classList.remove('open');
      const m = host.querySelector('.hsel-menu');
      if (m) m.remove();
      document.removeEventListener('pointerdown', outside, true);
    };
    const outside = (e) => { if (!host.contains(e.target)) close(); };
    btn.addEventListener('click', () => {
      if (host.classList.contains('open')) return close();
      host.classList.add('open');
      const m = document.createElement('div');
      m.className = 'hsel-menu' + (up ? ' up' : '');
      m.innerHTML = opts.map((o, k) => `<div class="hsel-opt ${String(o.value) === String(cur) ? 'sel' : ''}" data-v="${esc(o.value)}" style="--k:${k}">${esc(o.label)}</div>`).join('') || '<div class="hsel-opt">Nothing here yet</div>';
      m.addEventListener('mousemove', (e) => {
        const o = e.target.closest('.hsel-opt');
        if (o) o.style.setProperty('--mx', ((e.clientX - o.getBoundingClientRect().left) / o.offsetWidth) * 100 + '%');
      });
      m.addEventListener('click', (e) => {
        const o = e.target.closest('.hsel-opt[data-v]');
        if (!o) return;
        o.classList.add('beam');
        cur = o.dataset.v;
        paint();
        setTimeout(close, 160);
        onChange && onChange(cur);
      });
      host.appendChild(m);
      document.addEventListener('pointerdown', outside, true);
    });
    paint();
    return {
      get value() { return cur; },
      set value(v) { cur = v; paint(); },
      setOptions(o) { opts = o; paint(); },
    };
  }

  // ---------- Number stepper with thrusters ----------
  function stepper(host, { value = 1, min = 0, max = 99999, onChange }) {
    host.classList.add('stepper');
    host.innerHTML = '<button type="button" class="down" aria-label="Decrease">−</button><input type="number"><button type="button" class="up" aria-label="Increase">+</button>';
    const input = host.querySelector('input');
    const clamp = (v) => Math.min(max, Math.max(min, Math.round(Number(v) || 0)));
    input.value = clamp(value);
    const bump = (d, b) => {
      input.value = clamp(Number(input.value) + d);
      b.classList.remove('fire'); void b.offsetWidth; b.classList.add('fire');
      onChange && onChange(Number(input.value));
    };
    host.querySelector('.down').addEventListener('click', (e) => bump(-1, e.currentTarget));
    host.querySelector('.up').addEventListener('click', (e) => bump(1, e.currentTarget));
    input.addEventListener('change', () => { input.value = clamp(input.value); onChange && onChange(Number(input.value)); });
    return { get value() { return clamp(input.value); }, set value(v) { input.value = clamp(v); } };
  }

  // ---------- Star-map date/time picker ----------
  // A month grid drawn as a star chart (hovering a date draws a constellation line
  // from the chosen date) plus hour and minute rings that rotate with inertia.
  function starPicker(host, { value, onChange }) {
    let sel = new Date(value || Date.now() + 86400e3);
    sel.setSeconds(0, 0);
    let view = new Date(sel.getFullYear(), sel.getMonth(), 1);
    host.classList.add('starpick');
    host.innerHTML = `
      <div class="sp-cal">
        <div class="sp-head"><button type="button" class="btn-ghost" data-m="-1">${icons.chevL}</button><span class="orb sp-month"></span><button type="button" class="btn-ghost" data-m="1">${icons.chevR}</button></div>
        <div class="sp-dows">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d) => `<span>${d}</span>`).join('')}</div>
        <div class="sp-grid"><svg class="sp-lines"></svg></div>
      </div>
      <div class="sp-time">
        <div class="sp-rings">
          <svg viewBox="0 0 220 220" class="sp-svg">
            <g class="ring-h"></g><g class="ring-m"></g>
            <circle cx="110" cy="110" r="44" class="sp-core"/>
          </svg>
          <div class="sp-readout"><span class="orb sp-hm"></span><button type="button" class="sp-ampm orb"></button></div>
        </div>
        <div class="sp-hint">Outer ring: hour · inner ring: minute</div>
      </div>`;
    const grid = host.querySelector('.sp-grid');
    const lines = host.querySelector('.sp-lines');
    const ringH = host.querySelector('.ring-h');
    const ringM = host.querySelector('.ring-m');
    let rotH = 0, rotM = 0;

    const emit = () => onChange && onChange(sel.getTime());

    function paintCal() {
      host.querySelector('.sp-month').textContent = view.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }).toUpperCase();
      grid.querySelectorAll('.day, .blank').forEach((n) => n.remove());
      const first = view.getDay();
      const days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
      const today = new Date(); today.setHours(0, 0, 0, 0);
      for (let i = 0; i < first; i++) grid.insertAdjacentHTML('beforeend', '<span class="blank"></span>');
      for (let d = 1; d <= days; d++) {
        const dt = new Date(view.getFullYear(), view.getMonth(), d);
        const isSel = dt.toDateString() === sel.toDateString();
        const cls = ['day', isSel ? 'sel' : '', dt < today ? 'past' : '', dt.getTime() === today.getTime() ? 'today' : ''].join(' ');
        grid.insertAdjacentHTML('beforeend', `<button type="button" class="${cls}" data-d="${d}"><i></i><span>${d}</span></button>`);
      }
      lines.innerHTML = '';
    }

    function centre(el) {
      const g = grid.getBoundingClientRect(), r = el.getBoundingClientRect();
      return [r.left - g.left + r.width / 2, r.top - g.top + r.height / 2];
    }

    grid.addEventListener('mouseover', (e) => {
      const d = e.target.closest('.day');
      const s = grid.querySelector('.day.sel');
      if (!d || !s || d === s) { lines.innerHTML = ''; return; }
      const [x1, y1] = centre(s), [x2, y2] = centre(d);
      // A little constellation: chosen date → midpoint star → hovered date.
      const mx = (x1 + x2) / 2 + (y2 - y1) * 0.18, my = (y1 + y2) / 2 - (x2 - x1) * 0.18;
      lines.innerHTML = `<polyline points="${x1},${y1} ${mx},${my} ${x2},${y2}" class="cl"/><circle cx="${mx}" cy="${my}" r="2.2" class="cs"/>`;
    });
    grid.addEventListener('mouseleave', () => (lines.innerHTML = ''));
    grid.addEventListener('click', (e) => {
      const d = e.target.closest('.day');
      if (!d) return;
      sel = new Date(view.getFullYear(), view.getMonth(), Number(d.dataset.d), sel.getHours(), sel.getMinutes());
      paintCal(); emit();
    });
    host.querySelectorAll('[data-m]').forEach((b) =>
      b.addEventListener('click', () => { view = new Date(view.getFullYear(), view.getMonth() + Number(b.dataset.m), 1); paintCal(); })
    );

    // Rings: 12 hour stars on the outside, 12 five-minute stars inside. The ring
    // rotates so the chosen star sits at the top marker.
    function ring(g, n, radius, labels, cls) {
      g.innerHTML = `<circle cx="110" cy="110" r="${radius}" class="sp-orbit"/>` + labels.map((lab, i) => {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2;
        const x = 110 + Math.cos(a) * radius, y = 110 + Math.sin(a) * radius;
        return `<g class="${cls}" data-i="${i}"><circle cx="${x}" cy="${y}" r="13" class="hit"/><circle cx="${x}" cy="${y}" r="3" class="st"/><text x="${x}" y="${y - 10}" data-cx="${x}" data-cy="${y}">${lab}</text></g>`;
      }).join('');
    }
    // 24-hour clock: the hour ring shows the half of the day in use (00-11 or 12-23).
    let ringKey = '';
    function paintHourRing() {
      const pm = sel.getHours() >= 12;
      const key = fmt.clock24 ? (pm ? '24pm' : '24am') : '12';
      if (key === ringKey) return;
      ringKey = key;
      ring(ringH, 12, 92, Array.from({ length: 12 }, (_, i) => (fmt.clock24 ? pad(i + (pm ? 12 : 0)) : String(i === 0 ? 12 : i))), 'hs');
    }
    paintHourRing();
    ring(ringM, 12, 64, Array.from({ length: 12 }, (_, i) => pad(i * 5)), 'ms');

    // Turn by the shortest way round so motion keeps its inertia feel.
    const toward = (cur, idx) => {
      const target = -idx * 30;
      let delta = ((target - cur) % 360 + 540) % 360 - 180;
      return cur + delta;
    };
    function paintTime() {
      const h12 = sel.getHours() % 12;
      const m5 = Math.round(sel.getMinutes() / 5) % 12;
      paintHourRing();
      rotH = toward(rotH, h12);
      rotM = toward(rotM, m5);
      ringH.style.transform = `rotate(${rotH}deg)`;
      ringM.style.transform = `rotate(${rotM}deg)`;
      // Keep labels upright and above their star.
      ringH.querySelectorAll('text').forEach((t) => t.setAttribute('transform', `rotate(${-rotH} ${t.dataset.cx} ${t.dataset.cy})`));
      ringM.querySelectorAll('text').forEach((t) => t.setAttribute('transform', `rotate(${-rotM} ${t.dataset.cx} ${t.dataset.cy})`));
      ringH.querySelectorAll('.hs').forEach((g) => g.classList.toggle('on', Number(g.dataset.i) === h12));
      ringM.querySelectorAll('.ms').forEach((g) => g.classList.toggle('on', Number(g.dataset.i) === m5));
      const pmNow = sel.getHours() >= 12;
      const ap = host.querySelector('.sp-ampm');
      if (fmt.clock24) {
        host.querySelector('.sp-hm').textContent = `${pad(sel.getHours())}:${pad(sel.getMinutes())}`;
        ap.textContent = pmNow ? '12-23' : '00-11';
        ap.title = 'Switch the hour ring to ' + (pmNow ? '00-11' : '12-23');
      } else {
        host.querySelector('.sp-hm').textContent = `${sel.getHours() % 12 || 12}:${pad(sel.getMinutes())}`;
        ap.textContent = pmNow ? 'PM' : 'AM';
        ap.title = 'Switch AM / PM';
      }
    }
    ringH.addEventListener('click', (e) => {
      const g = e.target.closest('.hs'); if (!g) return;
      const pm = sel.getHours() >= 12;
      sel.setHours(Number(g.dataset.i) + (pm ? 12 : 0)); paintTime(); emit(); FX.sound('tick');
    });
    ringM.addEventListener('click', (e) => {
      const g = e.target.closest('.ms'); if (!g) return;
      sel.setMinutes(Number(g.dataset.i) * 5); paintTime(); emit(); FX.sound('tick');
    });
    host.querySelector('.sp-ampm').addEventListener('click', () => {
      sel.setHours((sel.getHours() + 12) % 24); paintTime(); emit();
    });
    // Mouse wheel over the rings nudges by one step.
    host.querySelector('.sp-rings').addEventListener('wheel', (e) => {
      e.preventDefault();
      const box = e.currentTarget.getBoundingClientRect();
      const inner = Math.hypot(e.clientX - box.left - box.width / 2, e.clientY - box.top - box.height / 2) < box.width * 0.355;
      if (inner) sel.setMinutes(sel.getMinutes() + (e.deltaY > 0 ? 5 : -5) - (sel.getMinutes() % 5));
      else sel.setHours(sel.getHours() + (e.deltaY > 0 ? 1 : -1));
      view = new Date(sel.getFullYear(), sel.getMonth(), 1);
      paintCal(); paintTime(); emit();
    }, { passive: false });

    paintCal();
    paintTime();
    return {
      get value() { return sel.getTime(); },
      set value(v) { sel = new Date(v); view = new Date(sel.getFullYear(), sel.getMonth(), 1); paintCal(); paintTime(); },
    };
  }

  // ---------- Ranks ----------
  const rankSlug = (r) => String(r || 'Recruit').toLowerCase().replace(/\s+/g, '-');
  const INSIGNIA = {
    recruit: '<path d="M5 9l7 5 7-5"/>',
    'squad-leader': '<path d="M5 6l7 5 7-5M5 12l7 5 7-5"/>',
    captain: '<path d="M8 5v14M16 5v14"/>',
    commander: '<path d="M12 3.5l2.5 5.3 5.8.7-4.3 4 1.1 5.7L12 16.4 6.9 19.2 8 13.5 3.7 9.5l5.8-.7z"/>',
    general: '<path d="M6 4l1.2 2.5 2.7.3-2 1.9.5 2.7L6 10.1 3.6 11.4l.5-2.7-2-1.9 2.7-.3zM18 4l1.2 2.5 2.7.3-2 1.9.5 2.7-2.4-1.3-2.4 1.3.5-2.7-2-1.9 2.7-.3zM6 13l1.2 2.5 2.7.3-2 1.9.5 2.7L6 19.1l-2.4 1.3.5-2.7-2-1.9 2.7-.3zM18 13l1.2 2.5 2.7.3-2 1.9.5 2.7-2.4-1.3-2.4 1.3.5-2.7-2-1.9 2.7-.3z"/>',
    administrator: '<path d="M12 2.5l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6z"/><circle cx="12" cy="11" r="2.6"/><path d="M12 13.6V17"/>',
  };
  const insignia = (rank) => `<svg class="insignia i-${rankSlug(rank)}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${INSIGNIA[rankSlug(rank)] || INSIGNIA.recruit}</svg>`;
  const rankBadge = (rank) => `<span class="rank r-${rankSlug(rank)}">${insignia(rank)}<span>${esc(rank)}</span></span>`;

  // ---------- RSVP ----------
  const RSVP = [['going', 'Going', '✓'], ['maybe', 'Maybe', '?'], ['no', "Can't go", '✕']];
  function rsvpControl(ev, { compact = false } = {}) {
    const r = ev.rsvp || { going: 0, maybe: 0, no: 0, mine: null };
    const allowed = App.can('rsvp');
    return `<div class="rsvp ${compact ? 'compact' : ''}" data-ev="${ev.id}">
      ${RSVP.map(([k, label, sym]) => `<button class="rsvp-btn r-${k} ${r.mine === k ? 'on' : ''}" data-rsvp="${k}" ${allowed ? '' : 'disabled title="Needs the RSVP permission"'}>
        <span class="sym">${sym}</span><span class="lbl">${compact ? '' : label}</span><b class="n">${r[k] || 0}</b></button>`).join('')}
    </div>`;
  }
  const rsvpSummary = (ev) => {
    const r = ev.rsvp;
    if (!r) return '';
    return `<span class="rsvp-sum" title="${r.going} going · ${r.maybe} maybe · ${r.no} can't make it · ${r.pending} no answer"><i class="g"></i>${r.going} going</span>`;
  };

  // Letters fade in as you type.
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (!t.classList || !t.classList.contains('holo')) return;
    t.classList.remove('type-in', 'error');
    void t.offsetWidth;
    t.classList.add('type-in');
  });

  return { esc, $, $$, pad, fmt, initials, icons, logo, primary, toast, confirm, shake, holoSelect, stepper, starPicker, rankSlug, insignia, rankBadge, rsvpControl, rsvpSummary };
})();
