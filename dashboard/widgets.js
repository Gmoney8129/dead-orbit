// Dashboard widgets (Events tab, ⚙ Customize): a row of small live cards you pick and put in order:
// next mission, refinery timers, crew online, best trade run, SOS calls, crew sharing their location,
// local and UTC time. You can also hide the dashboard's own sections. Saved as prefs.dash
// (src/logic/look/look.js).
window.DashWidgets = (() => {
  const { esc, fmt } = UI;
  const W = {
    next: ['Next mission', '⏳'], timers: ['Refinery timers', '⏱'], online: ['Crew online', '●'], trade: ['Best trade run', '⇄'],
    sos: ['SOS calls', '🚨'], crew: ['Crew locations', '📍'], clock: ['Clock', '◷'],
  };
  const SECTIONS = [['events', 'Upcoming Missions'], ['calendar', 'Star Calendar'], ['actions', 'Quick Actions']];
  let timers = [], shares = [], open = false, loadedAt = 0;

  const cfg = () => { const d = App.S.prefs.dash || {}; return { widgets: Array.isArray(d.widgets) ? d.widgets : ['next', 'timers', 'online', 'sos'], hidden: d.hidden || [] }; };
  const hm = (ms) => { const s = Math.max(0, Math.round(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}:${String(x).padStart(2, '0')}`; };

  // want: the widgets Home shows (src/ui/home/home.js), else this tab's own
  async function load(force, want) {
    if (!force && Date.now() - loadedAt < 20e3) return;
    loadedAt = Date.now();
    const ws = [...cfg().widgets, ...(want || [])];
    if (ws.includes('timers')) { try { timers = (((await App.call('timers.list')) || {}).list || []).filter((t) => t.kind !== 'timer'); } catch { timers = []; } }
    if (ws.includes('sos') || ws.includes('crew')) { try { shares = ((await App.call('shares.list')) || {}).list || []; } catch { shares = []; } }
  }

  function body(id) {
    const now = Date.now();
    if (id === 'next') {
      const e = App.S.events.find((x) => x.starts_at > now);
      return e ? `<b class="dw-big orb" data-dwnext="${e.starts_at}">${esc(fmt.short(e.starts_at - now))}</b><small>${esc(e.name)}</small>` : '<small>Nothing on the board.</small>';
    }
    if (id === 'timers') {
      const l = timers.filter((t) => t.ends > now - 10 * 60e3).slice(0, 3);
      return l.length ? l.map((t) => `<div class="dw-row"><span>${esc(t.name)}</span><b data-dwend="${t.ends}">${t.ends <= now ? '✓ Ready' : hm(t.ends - now)}</b></div>`).join('') : '<small>None running. Start one in Mining.</small>';
    }
    if (id === 'online') {
      const on = App.S.users.filter((u) => App.isOnline(u.id));
      return `<b class="dw-big orb">${on.length}<small> / ${App.S.users.length}</small></b><small>${on.slice(0, 4).map((u) => esc(u.name)).join(', ') || 'Nobody else right now'}${on.length > 4 ? ` +${on.length - 4}` : ''}</small>`;
    }
    if (id === 'trade') {
      const r = Views.trade && Views.trade.topRun ? Views.trade.topRun() : null;
      return r ? `<b class="dw-big orb">+${Math.round(r.profit).toLocaleString()}<small> aUEC</small></b><small>${esc(r.com)}: ${esc(r.from)} → ${esc(r.to)}</small>` : '<small>No trade prices yet: open Trade.</small>';
    }
    if (id === 'sos') {
      const l = shares.filter((x) => x.kind === 'sos' && !x.mine);
      return l.length ? l.slice(0, 3).map((s) => `<div class="dw-row dw-sos"><span>🚨 ${esc(s.fromName)}</span><small>${esc(s.note || 'needs help')}</small></div>`).join('') : '<small>No SOS calls. All quiet.</small>';
    }
    if (id === 'crew') {
      const seen = new Set(), l = shares.filter((x) => x.kind === 'live' && !x.mine).filter((x) => !seen.has(x.from) && seen.add(x.from));
      return `<b class="dw-big orb">${l.length}</b><small>${l.length ? l.slice(0, 4).map((s) => esc(s.fromName)).join(', ') : 'Nobody sharing right now'}</small>`;
    }
    if (id === 'clock') {
      const d = new Date();
      return `<b class="dw-big orb" data-dwclock>${esc(fmt.time(d.getTime()))}</b><small data-dwutc>UTC ${d.toISOString().slice(11, 16)}</small>`;
    }
    return '';
  }
  const go = { next: ['countdown'], timers: ['mining', { tab: 'timers' }], online: ['crew'], trade: ['trade'], sos: ['locations', { tool: 'crew' }], crew: ['locations', { tool: 'crew' }], clock: null };

  function editorHtml() {
    const c = cfg();
    const order = [...c.widgets, ...Object.keys(W).filter((k) => !c.widgets.includes(k))];
    return `<div class="dw-edit panel">
      <div class="panel-title">Customize the dashboard<span class="grow"></span><button class="btn-ghost" data-dwclose>Done</button></div>
      <div class="label">Widgets <small>tick to show, arrows to move</small></div>
      <div class="dw-list">${order.map((k) => { const on = c.widgets.includes(k), i = c.widgets.indexOf(k); return `<div class="dw-li ${on ? 'on' : ''}"><label class="chk"><input type="checkbox" data-dwon="${k}" ${on ? 'checked' : ''}><span class="box"><svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3L13 4.5"/></svg></span>${W[k][1]} ${esc(W[k][0])}</label>${on ? `<button class="btn-ghost" data-dwup="${k}" ${i === 0 ? 'disabled' : ''}>↑</button><button class="btn-ghost" data-dwdown="${k}" ${i === c.widgets.length - 1 ? 'disabled' : ''}>↓</button>` : ''}</div>`; }).join('')}</div>
      <div class="label" style="margin-top:12px">Sections <small>hide what you never use (one always stays)</small></div>
      <div class="dw-list">${SECTIONS.map(([k, l]) => `<label class="chk"><input type="checkbox" data-dwsec="${k}" ${c.hidden.includes(k) ? '' : 'checked'}><span class="box"><svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3L13 4.5"/></svg></span>${esc(l)}</label>`).join('')}</div>
    </div>`;
  }

  function html() {
    const ws = cfg().widgets;
    return `<div class="dash-widgets" id="dash-widgets">
      ${ws.map((id) => `<div class="dw dw-${id}" ${go[id] ? `data-dwgo="${id}"` : ''}><div class="dw-h">${W[id][1]} ${esc(W[id][0])}</div><div class="dw-b" data-dwb="${id}">${body(id)}</div></div>`).join('')}
      <button class="dw-cust" data-dwopen title="Pick widgets and sections">⚙ Customize</button>
      ${open ? editorHtml() : ''}
    </div>`;
  }

  function paint(root) {
    const box = root && root.querySelector('#dash-widgets');
    if (!box) return;
    box.outerHTML = html();
  }
  // the countdowns and the clock, every second
  function tick(root) {
    const now = Date.now();
    root.querySelectorAll('[data-dwnext]').forEach((el) => { el.textContent = fmt.short(Math.max(0, +el.dataset.dwnext - now)); });
    root.querySelectorAll('[data-dwend]').forEach((el) => { const e = +el.dataset.dwend; el.textContent = e <= now ? '✓ Ready' : hm(e - now); });
    const c = root.querySelector('[data-dwclock]'); if (c) { const d = new Date(); c.textContent = fmt.time(d.getTime()); root.querySelector('[data-dwutc]').textContent = 'UTC ' + d.toISOString().slice(11, 16); }
    if (now - loadedAt > 30e3) load(true).then(() => { for (const id of ['timers', 'sos', 'crew', 'online', 'trade']) { const b = root.querySelector(`[data-dwb="${id}"]`); if (b) b.innerHTML = body(id); } });
  }

  async function save(patch, root, rerender) {
    try { App.S.prefs = await App.call('prefs.set', { dash: { ...cfg(), ...patch } }); } catch (e) { UI.toast('Dashboard', e.message, 'error'); }
    await load(true);
    rerender();
  }

  function wire(root, rerender) {
    load(true).then(() => paint(root));
    const host = root.querySelector('.dash') || root; // made fresh on every render, so no doubled listeners
    host.addEventListener('click', (e) => {
      const t = e.target.closest('[data-dwopen],[data-dwclose],[data-dwup],[data-dwdown],[data-dwgo]');
      if (!t || !root.querySelector('#dash-widgets').contains(t)) return;
      const d = t.dataset, c = cfg();
      if ('dwopen' in d) { open = !open; paint(root); }
      else if ('dwclose' in d) { open = false; paint(root); }
      else if (d.dwup || d.dwdown) {
        const id = d.dwup || d.dwdown, l = [...c.widgets], i = l.indexOf(id), j = i + (d.dwup ? -1 : 1);
        if (i < 0 || j < 0 || j >= l.length) return;
        [l[i], l[j]] = [l[j], l[i]];
        save({ widgets: l }, root, () => paint(root));
      } else if (d.dwgo && !open && go[d.dwgo]) App.go(...go[d.dwgo]);
    });
    host.addEventListener('change', (e) => {
      const t = e.target, c = cfg();
      if (t.dataset.dwon) save({ widgets: t.checked ? [...c.widgets, t.dataset.dwon] : c.widgets.filter((x) => x !== t.dataset.dwon) }, root, () => paint(root));
      else if (t.dataset.dwsec) {
        const hidden = t.checked ? c.hidden.filter((x) => x !== t.dataset.dwsec) : [...c.hidden, t.dataset.dwsec];
        if (hidden.length > 2) { t.checked = true; return UI.toast('Dashboard', 'One section always stays.', 'info'); }
        save({ hidden }, root, rerender);
      }
    });
  }

  return { html, body, paint, tick, wire, cfg, load, keepOpen: () => open };
})();
