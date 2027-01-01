// Mission Control Panel — upcoming missions, holographic calendar, quick actions.
Views.dashboard = (() => {
  const { esc, fmt, icons, primary } = UI;
  let root = null;
  let timer = null;
  let month = null; // first day of the shown month
  let selected = null; // Date (midnight) chosen on the calendar

  const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

  function render(el) {
    root = el;
    const now = new Date();
    month = month || new Date(now.getFullYear(), now.getMonth(), 1);
    selected = selected || new Date(now.getFullYear(), now.getMonth(), now.getDate());
    // Customize: widgets row on top, and the sections you kept (src/ui/dashboard/widgets.js)
    const hid = window.DashWidgets ? DashWidgets.cfg().hidden : [];
    const show = (k) => !hid.includes(k);
    const colW = { events: 'var(--dc-events)', calendar: 'minmax(0, 1fr)', actions: 'var(--dc-actions)' };
    const vis = ['events', 'calendar', 'actions'].filter(show);
    const cols = vis.length === 1 ? '1fr' : vis.map((k, i) => (!show('calendar') && i === 0 ? '1fr' : colW[k])).join(' ');
    root.innerHTML = `
      <div class="dash ${hid.length ? 'dash-trim' : ''}" style="grid-template-columns:${cols}">
        <svg class="constellation" id="dash-links"></svg>
        ${window.DashWidgets ? DashWidgets.html() : ''}
        ${show('events') ? `<section class="panel dash-events" style="--i:0">
          <div class="panel-title">Upcoming Missions<span class="grow"></span><span class="count" id="ev-count"></span></div>
          <div class="scroll ev-list" id="ev-list"></div>
        </section>` : ''}
        ${show('calendar') ? `<section class="panel dash-cal" style="--i:1">
          <div class="panel-title">Star Calendar<span class="grow"></span>
            <button class="btn-ghost" data-mon="-1" aria-label="Previous month">${icons.chevL}</button>
            <span class="orb cal-month" id="cal-month"></span>
            <button class="btn-ghost" data-mon="1" aria-label="Next month">${icons.chevR}</button>
            <button class="btn-ghost" data-mon="0">Today</button>
          </div>
          <div class="cal-dows">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => `<span>${d}</span>`).join('')}</div>
          <div class="cal-grid" id="cal-grid"></div>
          <div class="cal-detail" id="cal-detail"></div>
          <div class="cal-tip" id="cal-tip"></div>
        </section>` : ''}
        ${show('actions') ? `<section class="panel dash-actions" style="--i:2">
          <div class="panel-title">Quick Actions</div>
          <div class="qa">
            <div class="qa-ring">${primary(`${icons.plus} Create Event`, `data-go="setup" ${App.can('missions') ? '' : 'disabled title="Needs the missions permission"'}`)}</div>
            <button class="qa-btn" data-go="countdown"><span class="qa-orbit"></span>${icons.countdown}<span>View Countdown</span></button>
            <button class="qa-btn" data-go="supplies"><span class="qa-orbit"></span>${icons.supplies}<span>Open Supply Tracker</span></button>
            <button class="qa-btn" data-go="launch"><span class="qa-orbit"></span>${icons.launch}<span>Launch Mode</span></button>
            <button class="qa-btn" data-go="crew"><span class="qa-orbit"></span>${icons.crew}<span>Crew Roster</span></button>
          </div>
          <div class="next-launch" id="next-launch"></div>
        </section>` : ''}
      </div>`;
    if (window.DashWidgets) DashWidgets.wire(root, () => render(root));

    root.querySelectorAll('[data-mon]').forEach((b) =>
      b.addEventListener('click', () => {
        const d = Number(b.dataset.mon);
        if (d === 0) {
          const n = new Date();
          month = new Date(n.getFullYear(), n.getMonth(), 1);
          selected = new Date(n.getFullYear(), n.getMonth(), n.getDate());
        } else month = new Date(month.getFullYear(), month.getMonth() + d, 1);
        paintCalendar();
      })
    );
    const grid = root.querySelector('#cal-grid') || document.createElement('div'); // the calendar can be hidden (Customize)
    grid.addEventListener('click', (e) => {
      const d = e.target.closest('.day');
      if (!d) return;
      selected = new Date(Number(d.dataset.t));
      paintCalendar();
    });
    grid.addEventListener('mousemove', (e) => {
      const d = e.target.closest('.day');
      const tip = root.querySelector('#cal-tip');
      const evs = d ? eventsOn(new Date(Number(d.dataset.t))) : [];
      if (!evs.length) return tip.classList.remove('show');
      tip.innerHTML = evs.map((x) => `<div><b>${esc(x.name)}</b><span>${x.remaining > 0 ? 'T-minus ' + fmt.short(x.starts_at - Date.now()) : 'Launched'}</span></div>`).join('');
      const box = root.querySelector('.dash-cal').getBoundingClientRect();
      tip.style.left = Math.min(e.clientX - box.left + 14, box.width - 230) + 'px';
      tip.style.top = e.clientY - box.top + 14 + 'px';
      tip.classList.add('show');
    });
    grid.addEventListener('mouseleave', () => root.querySelector('#cal-tip').classList.remove('show'));
    if (root.querySelector('#ev-list')) root.querySelector('#ev-list').addEventListener('click', (e) => {
      const c = e.target.closest('.card');
      if (c) App.go('countdown', { id: c.dataset.id });
    });

    refresh();
    clearInterval(timer);
    timer = setInterval(tick, 1000);
    requestAnimationFrame(() => setTimeout(drawLinks, 750));
  }

  function eventsOn(day) {
    return App.S.events.filter((e) => dayKey(new Date(e.starts_at)) === dayKey(day));
  }

  function miniRing(e) {
    const r = 19, c = 2 * Math.PI * r;
    const left = e.starts_at - Date.now();
    // Ring shows how much of the final 30 days is left; full = 30+ days away.
    const frac = left <= 0 ? 0 : Math.min(1, left / (30 * 86400e3));
    const p = fmt.parts(left);
    const big = left <= 0 ? '✓' : p.d > 0 ? p.d : p.h;
    const unit = left <= 0 ? 'done' : p.d > 0 ? 'days' : 'hrs';
    return `<div class="mini-ring ${e.urgency}"><svg viewBox="0 0 46 46"><circle cx="23" cy="23" r="${r}" class="track"/>
      <circle cx="23" cy="23" r="${r}" class="arc" stroke-dasharray="${c * frac} ${c}" transform="rotate(-90 23 23)"/></svg>
      <span class="n orb" data-n="${e.id}">${big}</span><span class="u">${unit}</span></div>`;
  }

  function paintEvents() {
    const list = root.querySelector('#ev-list');
    if (!list) return;
    const upcoming = App.S.events.filter((e) => e.starts_at > Date.now());
    const recent = App.S.events.filter((e) => e.starts_at <= Date.now()).slice(-3).reverse();
    root.querySelector('#ev-count').textContent = `${upcoming.length} scheduled`;
    if (!App.S.events.length) {
      list.innerHTML = `<div class="empty"><span class="orb">No missions scheduled</span>Plot your first mission and its countdown starts here.</div>`;
      return;
    }
    const card = (e, k) => `
      <div class="card ${e.urgency}" data-id="${e.id}" style="--k:${k}">
        ${miniRing(e)}
        <div class="card-body">
          <div class="card-name">${esc(e.name)}</div>
          <div class="card-when">${esc(fmt.date(e.starts_at))} · ${esc(fmt.time(e.starts_at))}</div>
          <div class="card-meta"><span class="t" data-t="${e.id}">${e.remaining > 0 ? 'T-' + fmt.short(e.remaining) : 'Launched'}</span>
            ${e.rsvp && (e.rsvp.going || e.rsvp.maybe) ? UI.rsvpSummary(e) : ''}
            ${e.supplies.total ? `<span>${icons.supplies}${e.supplies.done}/${e.supplies.total}</span>` : ''}
            ${e.location ? `<span>${icons.pin}${esc(e.location)}</span>` : ''}</div>
        </div>
        <div class="card-stamp orb">${e.urgency === 'launched' ? 'COMPLETE' : 'BRIEFING'}</div>
      </div>`;
    list.innerHTML = upcoming.map(card).join('') +
      (recent.length ? `<div class="ev-sep orb">Recent missions</div>` + recent.map((e, k) => card(e, k + upcoming.length)).join('') : '');
  }

  // A rotating planet marks a day with missions. Each day gets its own kind of
  // planet; the glow around it shows the most urgent mission that day, and each
  // extra mission adds a moon.
  const PLANETS = ['gas', 'rocky', 'ice', 'lava', 'terran', 'storm', 'icegiant', 'toxic'];
  const RINGED = new Set(['gas', 'icegiant', 'toxic']);
  function planetFor(evs, day) {
    const order = { critical: 0, warning: 1, nominal: 2, launched: 3 };
    const lead = evs.slice().sort((a, b) => order[a.urgency] - order[b.urgency])[0];
    const born = evs.some((e) => App.S.fresh.has(e.id));
    evs.forEach((e) => App.S.fresh.delete(e.id));
    // Step 3 through the 8 kinds per day: neighbouring days (and the same weekday
    // a week apart) never share a planet.
    const n = Math.floor(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) / 864e5);
    const kind = PLANETS[(((n * 3) % 8) + 8) % 8];
    // Vary the spin per mission so neighbouring planets don't turn in lockstep.
    let h = 0; for (const ch of lead.id) h = (h * 31 + ch.charCodeAt(0)) | 0;
    const spin = 7 + (Math.abs(h) % 6);
    const tilt = kind === 'icegiant' ? -72 : -14 - (Math.abs(h) % 16);
    const moons = evs.slice(1, 4).map((_, k) => `<i class="moon-dot" style="--m:${k}"></i>`).join('');
    const more = evs.length > 1 ? `<small>+${evs.length - 1}</small>` : '';
    const ring = RINGED.has(kind);
    return `<span class="cal-mark ${lead.urgency} ${born ? 'born' : ''}">
      <span class="cplanet pk-${kind}" style="--spin:${spin}s;--tilt:${tilt}deg">
        ${ring ? '<i class="ring back"></i>' : ''}<i class="globe"><i class="surf"></i><i class="feat"></i></i>${ring ? '<i class="ring front"></i>' : ''}${moons}
        ${born ? '<i class="shock"></i>' : ''}
      </span>
      <span class="cal-ev-name">${esc(lead.name)}${more}</span>
    </span>`;
  }

  function paintCalendar() {
    if (!root.querySelector('#cal-month')) return;
    root.querySelector('#cal-month').textContent = month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }).toUpperCase();
    const grid = root.querySelector('#cal-grid');
    const start = new Date(month);
    start.setDate(1 - month.getDay());
    const todayKey = dayKey(new Date());
    let html = '';
    for (let i = 0; i < 42; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const evs = eventsOn(d);
      const cls = ['day', d.getMonth() !== month.getMonth() ? 'other' : '', dayKey(d) === todayKey ? 'today' : '', dayKey(d) === dayKey(selected) ? 'sel' : '', evs.length ? 'has' : ''].join(' ');
      html += `<button class="${cls}" data-t="${d.getTime()}"><span class="dn">${d.getDate()}</span>${evs.length ? planetFor(evs, d) : ''}</button>`;
    }
    grid.innerHTML = html;
    paintDetail();
  }

  function paintDetail() {
    const box = root.querySelector('#cal-detail');
    if (!box) return;
    const evs = eventsOn(selected);
    const label = selected.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
    if (!evs.length) {
      const t = new Date(selected); t.setHours(13, 0, 0, 0);
      box.innerHTML = `<div class="cd-head orb">${esc(label)}</div><div class="cd-empty">No missions on this date.
        ${App.can('missions') ? `<button class="btn-ghost" data-plot="${t.getTime()}">${icons.plus} Plot one</button>` : ''}</div>`;
      const b = box.querySelector('[data-plot]');
      if (b) b.addEventListener('click', () => App.go('setup', { at: Number(b.dataset.plot) }));
      return;
    }
    box.innerHTML = `<div class="cd-head orb">${esc(label)}</div>` + evs.map((e) => `
      <div class="cd-ev">
        <div><b>${esc(e.name)}</b><span>${esc(fmt.time(e.starts_at))}${e.location ? ' · ' + esc(e.location) : ''}</span>
        ${e.description ? `<p>${esc(e.description)}</p>` : ''}</div>
        <div class="cd-btns">${UI.rsvpControl(e, { compact: true })}<button class="btn-secondary" data-go="countdown" data-id="${e.id}">Countdown</button>
        <button class="btn-secondary" data-go="supplies" data-id="${e.id}">Supplies</button></div>
      </div>`).join('');
  }

  function paintNext() {
    const next = App.S.events.find((e) => e.starts_at > Date.now());
    const box = root.querySelector('#next-launch');
    if (!box) return;
    if (!next) { box.innerHTML = `<div class="nl-label orb">Next launch</div><div class="nl-none">Nothing on the board.</div>`; return; }
    const p = fmt.parts(next.starts_at - Date.now());
    box.innerHTML = `<div class="nl-label orb">Next launch</div><div class="nl-name">${esc(next.name)}</div>
      <div class="nl-clock orb" id="nl-clock">${p.d}<small>d</small> ${UI.pad(p.h)}<small>h</small> ${UI.pad(p.m)}<small>m</small> ${UI.pad(p.s)}<small>s</small></div>`;
  }

  function tick() {
    if (!root || !root.isConnected) return;
    if (window.DashWidgets) DashWidgets.tick(root);
    const now = Date.now();
    for (const e of App.S.events) {
      const t = root.querySelector(`[data-t="${e.id}"]`);
      if (t) t.textContent = e.starts_at > now ? 'T-' + fmt.short(e.starts_at - now) : 'Launched';
    }
    const next = App.S.events.find((e) => e.starts_at > now);
    const clock = root.querySelector('#nl-clock');
    if (next && clock) {
      const p = fmt.parts(next.starts_at - now);
      clock.innerHTML = `${p.d}<small>d</small> ${UI.pad(p.h)}<small>h</small> ${UI.pad(p.m)}<small>m</small> ${UI.pad(p.s)}<small>s</small>`;
    } else if (!next && clock) paintNext();
  }

  // Constellation line art linking the three panels.
  function drawLinks() {
    // Runs 0.75 s after the screen opens (and on resize): by then another tab may be
    // showing in the same #view, so draw only while Mission Control's panels are there.
    if (!root || !root.isConnected || ['#dash-links', '.dash', '.dash-events', '.dash-cal', '.dash-actions'].some((s) => !root.querySelector(s))) return;
    const svg = root.querySelector('#dash-links');
    const host = root.querySelector('.dash').getBoundingClientRect();
    const r = (sel) => root.querySelector(sel).getBoundingClientRect();
    const a = r('.dash-events'), b = r('.dash-cal'), c = r('.dash-actions');
    const pts = [
      [a.right - host.left, a.top - host.top + 40], [(a.right + b.left) / 2 - host.left, a.top - host.top + 18], [b.left - host.left, b.top - host.top + 60],
      [b.right - host.left, b.bottom - host.top - 80], [(b.right + c.left) / 2 - host.left, b.bottom - host.top - 40], [c.left - host.left, c.bottom - host.top - 120],
      [a.right - host.left, a.bottom - host.top - 60], [(a.right + b.left) / 2 - host.left, a.bottom - host.top - 24], [b.left - host.left, b.bottom - host.top - 30],
      [b.right - host.left, b.top - host.top + 30], [(b.right + c.left) / 2 - host.left, b.top - host.top + 12], [c.left - host.left, c.top - host.top + 46],
    ];
    const seg = (i) => `<polyline points="${pts.slice(i, i + 3).map((p) => p.join(',')).join(' ')}"/>`;
    svg.setAttribute('viewBox', `0 0 ${host.width} ${host.height}`);
    svg.innerHTML = `<g class="cl">${seg(0)}${seg(3)}${seg(6)}${seg(9)}</g><g class="cs">${pts.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 === 1 ? 2.6 : 1.8}" style="--k:${i}"/>`).join('')}</g>`;
  }

  function refresh() {
    if (!root || !root.isConnected) return;
    paintEvents();
    paintCalendar();
    paintNext();
  }

  addEventListener('resize', () => { if (App.S.view === 'dashboard') drawLinks(); });

  return { render, refresh, leave: () => clearInterval(timer) };
})();
