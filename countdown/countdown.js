// Navigation Display — the countdown reticle for one mission.
Views.countdown = (() => {
  const { esc, fmt, icons, pad, primary } = UI;
  let root = null;
  let timer = null;
  let ev = null;
  let picker = null;

  const R = 220; // progress ring radius in the 520 viewBox
  const C = 2 * Math.PI * R;

  function render(el) {
    root = el;
    ev = App.focusEvent();
    if (!ev) {
      root.innerHTML = `<div class="cd-none panel" style="--i:0"><div class="empty"><span class="orb">No mission locked</span>Create a mission to bring the navigation display online.</div>
        <div style="text-align:center">${primary(`${icons.plus} Mission Setup`, `data-go="setup" ${App.can('missions') ? '' : 'disabled'}`)}</div></div>`;
      return;
    }
    root.innerHTML = `
      <div class="nav-display">
        <section class="panel brief" style="--i:0">
          <div class="panel-title">Mission Briefing</div>
          <div class="field"><label>Locked mission</label><div id="cd-pick"></div></div>
          <div id="brief-body"></div>
        </section>

        <section class="reticle-wrap">
          <svg class="reticle" viewBox="0 0 520 520" id="reticle">
            <defs>
              <filter id="glow"><feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
            </defs>
            <g class="rt-spin slow"><circle cx="260" cy="260" r="248" class="rt-dash"/></g>
            <circle cx="260" cy="260" r="${R}" class="rt-track"/>
            <circle cx="260" cy="260" r="${R}" class="rt-progress" id="rt-progress" filter="url(#glow)" stroke-dasharray="0 ${C}" transform="rotate(-90 260 260)"/>
            <g id="rt-miles"></g>
            <g class="rt-spin rev"><circle cx="260" cy="260" r="196" class="rt-thin"/>${ticks(196, 72, 6)}</g>
            <g class="rt-cross">
              <path d="M260 20 v34 M260 466 v34 M20 260 h34 M466 260 h34"/>
              <path d="M150 150 l18 18 M370 150 l-18 18 M150 370 l18 -18 M370 370 l-18 -18" opacity=".5"/>
            </g>
            <circle cx="260" cy="260" r="170" class="rt-inner"/>
          </svg>
          <div class="rt-readout" id="rt-readout"></div>
        </section>

        <section class="panel alerts" style="--i:2">
          <div class="panel-title">T-Minus Alerts</div>
          <div id="alert-list" class="alert-list"></div>
        </section>

        <div class="cockpit-bar">
          <button class="switch" data-go="dashboard"><i></i>${icons.back}<span>Back</span></button>
          <button class="switch" data-go="supplies" data-id="${ev.id}"><i></i>${icons.supplies}<span>Supplies</span></button>
          <button class="switch" id="cd-chat"><i></i>${icons.comms}<span>Mission Chat</span></button>
          <button class="switch" id="cd-edit" ${App.can('missions') && !ev.locked ? '' : 'disabled'} ${ev.locked ? `title="Made by ${esc(ev.locked.name)}. Only they, a General or an Administrator can change it."` : ''}><i></i>${icons.edit}<span>Edit Event</span></button>
          <button class="switch" data-go="launch"><i></i>${icons.launch}<span>Launch Mode</span></button>
        </div>
      </div>`;

    picker = UI.holoSelect(root.querySelector('#cd-pick'), {
      options: App.S.events.map((e) => ({ value: e.id, label: `${e.name} — ${fmt.date(e.starts_at)}` })),
      value: ev.id,
      onChange: (id) => { App.S.eventId = id; ev = App.focusEvent(); paintStatic(); tick(); },
    });
    root.querySelector('#cd-edit').addEventListener('click', () => App.go('setup', { id: ev.id }));
    root.querySelector('#cd-chat').addEventListener('click', () => App.go('comms', { channel: ev.id }));
    paintStatic();
    tick();
    clearInterval(timer);
    timer = setInterval(tick, 250);
  }

  function ticks(r, n, len) {
    let s = '';
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const l = i % 6 === 0 ? len * 2 : len;
      const x1 = 260 + Math.cos(a) * r, y1 = 260 + Math.sin(a) * r;
      const x2 = 260 + Math.cos(a) * (r - l), y2 = 260 + Math.sin(a) * (r - l);
      s += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="rt-tick"/>`;
    }
    return s;
  }

  // Milestone markers sit where that alert falls along the progress ring; each one
  // has a small satellite orbiting it.
  function milestones() {
    const base = baselineOf(ev);
    const g = root.querySelector('#rt-miles');
    // Alerts that fell before the mission was scheduled never sit on the ring.
    g.innerHTML = ev.alerts.filter((a) => a.sec > 0 && a.at >= base).map((a) => {
      const f = ev.starts_at === base ? 1 : Math.min(1, Math.max(0, (a.at - base) / (ev.starts_at - base)));
      const ang = f * Math.PI * 2 - Math.PI / 2;
      const x = 260 + Math.cos(ang) * R, y = 260 + Math.sin(ang) * R;
      const lx = 260 + Math.cos(ang) * (R + 26), ly = 260 + Math.sin(ang) * (R + 26);
      return `<g class="mile ${a.due ? 'done' : ''}"><circle cx="${x}" cy="${y}" r="6" class="mdot"/>
        <g class="msat" style="transform-origin:${x}px ${y}px"><circle cx="${x + 12}" cy="${y}" r="2"/></g>
        <text x="${lx}" y="${ly}">${a.label}</text></g>`;
    }).join('');
  }

  // When the mission was scheduled: the progress ring runs from here to launch.
  const baselineOf = (e) => Math.min(e.baseline_at || Date.now(), e.starts_at);

  function paintStatic() {
    const b = root.querySelector('#brief-body');
    b.innerHTML = `
      <h2 class="brief-name">${esc(ev.name)}</h2>
      <div class="brief-row">${icons.clock}<div><span class="label">Date & time</span><div>${esc(fmt.date(ev.starts_at))}<br>${esc(fmt.time(ev.starts_at))}</div></div></div>
      <div class="brief-row">${icons.pin}<div><span class="label">Location</span><div>${esc(ev.location || 'Not set')}</div></div></div>
      <div class="brief-desc"><span class="label">Description</span><p>${esc(ev.description || 'No briefing notes.')}</p></div>
      <div class="brief-row">${icons.supplies}<div><span class="label">Supplies</span><div>${ev.supplies.total ? `${ev.supplies.done} of ${ev.supplies.total} complete` : 'No manifest yet'}</div></div></div>
      <div class="brief-rsvp"><span class="label">Are you coming?</span>${UI.rsvpControl(ev)}${rsvpRoster(ev)}</div>
      <div class="brief-fleet">${Fleet.panel(ev)}</div>`;
    paintAlerts();
    milestones();
  }

  // The rows are built once per mission; the per-second update only changes
  // their state and text, so nothing re-animates.
  // Who answered what, as crew chips.
  function rsvpRoster(e) {
    const r = e.rsvp;
    if (!r) return '';
    const group = (s, label) => {
      const people = r.list.filter((x) => x.status === s);
      return people.length ? `<div class="rr-group rr-${s}"><span class="rr-label">${label}</span>${people.map((p) => `<span class="rr-chip" title="${esc(p.name)}">${esc(UI.initials(p.name))}</span>`).join('')}</div>` : '';
    };
    return `<div class="rr">${group('going', 'Going')}${group('maybe', 'Maybe')}${group('no', "Can't")}${r.pending ? `<div class="rr-pending">${r.pending} haven't answered</div>` : ''}</div>`;
  }

  function paintAlerts() {
    const list = root.querySelector('#alert-list');
    const key = ev.id + '|' + ev.alerts.map((a) => a.sec + '@' + a.at).join(',');
    if (list.dataset.key === key) return updateAlerts();
    list.dataset.key = key;
    list.innerHTML = ev.alerts.map((a, k) => `
      <div class="alert-row" data-sec="${a.sec}" style="--k:${k}">
        <span class="lamp"></span>
        <div class="al-main"><b class="orb">${a.label}</b><span>${esc(fmt.full(a.at))}</span></div>
        <span class="al-state orb"></span>
      </div>`).join('') + `<div class="al-note">Alerts appear on this console and as desktop notifications while Dead Orbit is running.</div>`;
    updateAlerts();
  }

  function updateAlerts() {
    const now = Date.now();
    const next = ev.alerts.find((a) => a.at > now);
    for (const a of ev.alerts) {
      const row = root.querySelector(`.alert-row[data-sec="${a.sec}"]`);
      if (!row) continue;
      const state = a.at <= now ? 'fired' : a === next ? 'next' : 'armed';
      if (!row.classList.contains(state)) {
        row.classList.remove('fired', 'next', 'armed');
        row.classList.add(state);
      }
      const text = state === 'fired' ? 'Passed' : state === 'next' ? 'in ' + fmt.short(a.at - now) : 'Armed';
      const el = row.querySelector('.al-state');
      if (el.textContent !== text) el.textContent = text;
    }
  }

  // Same idea for the big readout: build once, then only swap the digits.
  function buildReadout() {
    const unit = (k, l) => `<div class="u"><span class="orb n" data-u="${k}">00</span><span class="l">${l}</span></div>`;
    root.querySelector('#rt-readout').innerHTML = `
      <div class="rt-label orb"></div>
      <div class="rt-units">${unit('d', 'Days')}<span class="sep">:</span>${unit('h', 'Hours')}<span class="sep">:</span>${unit('m', 'Minutes')}<span class="sep">:</span>${unit('s', 'Seconds')}</div>
      <div class="rt-status orb"></div>
      <div class="rt-pct"></div>`;
  }

  const setText = (el, t) => { if (el && el.textContent !== t) el.textContent = t; };

  let lastAlertPaint = 0;
  function tick() {
    if (!root || !root.isConnected || !ev) return;
    const now = Date.now();
    const left = ev.starts_at - now;
    const base = baselineOf(ev);
    const prog = ev.starts_at <= base ? 1 : Math.min(1, Math.max(0, (now - base) / (ev.starts_at - base)));
    const p = fmt.parts(left);
    const urgency = left <= 0 ? 'launched' : left <= 3600e3 ? 'critical' : left <= 86400e3 ? 'warning' : 'nominal';
    root.querySelector('.reticle-wrap').dataset.u = urgency;
    root.querySelector('#rt-progress').setAttribute('stroke-dasharray', `${C * prog} ${C}`);
    const ro = root.querySelector('#rt-readout');
    if (!ro.querySelector('[data-u]')) buildReadout();
    setText(ro.querySelector('.rt-label'), left <= 0 ? 'Mission elapsed · T+' : 'Time to launch · T−');
    for (const k of ['d', 'h', 'm', 's']) setText(ro.querySelector(`[data-u="${k}"]`), pad(p[k]));
    setText(ro.querySelector('.rt-status'), { nominal: 'Status nominal', warning: 'Final day', critical: 'Final hour', launched: 'Launched' }[urgency]);
    setText(ro.querySelector('.rt-pct'), `${Math.round(prog * 100)}% of approach complete`);
    if (now - lastAlertPaint > 1000) { lastAlertPaint = now; updateAlerts(); }
  }

  function refresh() {
    if (!root || !root.isConnected) return;
    const id = ev && ev.id;
    App.S.eventId = id;
    const fresh = App.focusEvent();
    if (!fresh || fresh.id !== id) return render(root);
    ev = fresh;
    picker.setOptions(App.S.events.map((e) => ({ value: e.id, label: `${e.name} — ${fmt.date(e.starts_at)}` })));
    paintStatic();
    tick();
  }

  return { render, refresh, scene: 'planet', leave: () => clearInterval(timer) };
})();
