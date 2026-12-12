// Game Log (desktop app only): Star Citizen's own log file (StarCitizen\LIVE\Game.log),
// read live. Shows what happened this session (sign-in, server, places, quantum trips,
// contracts, objectives, being downed, party, ships, shop buys, crimes), a summary, and
// the raw console lines with search. Reading: src/core/game-log.js. It only reads the
// text file the game writes; it never touches the game.
Views.gamelog = (() => {
  const { esc, icons } = UI;
  let root = null;
  let mode = 'events'; // events | console
  let cat = 'all';
  let showTips = false;
  let q = '';
  let rawLevel = '';
  let status = null;
  let events = [];
  let timer = null;
  let follow = true;
  let times = false; // console: show each line's time (the in-game console doesn't)
  let qTimer = null;
  let hits = null; // { total, more, scanned } from the last console search

  const CATS = [
    ['all', 'All'], ['mission', 'Missions'], ['travel', 'Travel'], ['ship', 'Ships'], ['health', 'Downed'], ['crime', 'Crime'],
    ['party', 'Party'], ['shop', 'Shops'], ['session', 'Session'],
  ];
  const ICON = { mission: '🎯', travel: '🧭', ship: '🚀', health: '✚', crime: '⚠', party: '👥', shop: '🛒', session: '⏻', tip: '💡', other: '•' };
  const time = (t) => (t ? (UI.fmt && UI.fmt.time ? UI.fmt.time(t) : new Date(t).toLocaleTimeString()) : '');
  const dur = (ms) => { const m = Math.max(0, Math.round(ms / 60e3)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
  const n0 = (v) => Math.round(Number(v) || 0).toLocaleString('en-US');

  async function render(el) {
    root = el;
    root.innerHTML = `
      <div class="gl">
        <div class="view-head">
          <div><h1>Game Log</h1><div class="sub">Star Citizen’s log, read live · only the text file, never the game</div></div>
          <div class="grow"></div>
          <div class="mn-tabs"><button class="mn-tab" data-mode="events">Events</button><button class="mn-tab" data-mode="console">Console</button></div>
        </div>
        <div class="gl-status panel" id="gl-status"></div>
        <div class="gl-main">
          <section class="panel gl-feed-panel">
            <div class="gl-tools" id="gl-tools"></div>
            <div class="gl-feed" id="gl-feed"></div>
          </section>
          <aside class="panel gl-sum" id="gl-sum"></aside>
        </div>
      </div>`;
    root.querySelector('.mn-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-mode]'); if (b) { mode = b.dataset.mode; paintTools(); paintFeed(); } });
    root.querySelector('#gl-tools').addEventListener('click', onTools);
    // Typing searches after a short pause (the console search reads the whole file).
    root.querySelector('#gl-tools').addEventListener('input', (e) => {
      if (e.target.id !== 'gl-q') return;
      q = e.target.value;
      clearTimeout(qTimer);
      qTimer = setTimeout(() => { follow = true; paintFeed(); }, mode === 'console' ? 250 : 80);
    });
    root.querySelector('#gl-tools').addEventListener('keydown', (e) => { if (e.target.id === 'gl-q' && e.key === 'Escape' && q) { q = ''; e.target.value = ''; paintFeed(); } });
    document.addEventListener('keydown', onKey);
    root.querySelector('#gl-status').addEventListener('click', onStatus);
    const feed = root.querySelector('#gl-feed');
    feed.addEventListener('scroll', () => { follow = feed.scrollTop + feed.clientHeight >= feed.scrollHeight - 30; });
    paintTools();
    await refresh(true);
    // Also check now and then, in case the game started or closed between messages.
    clearInterval(timer);
    timer = setInterval(() => { if (root && root.isConnected) refresh(); else clearInterval(timer); }, 5000);
  }

  async function refresh(all) {
    if (!root || !root.isConnected) return;
    status = await App.call('gamelog.status');
    if (!status.available) { root.querySelector('#gl-status').innerHTML = 'The Game Log needs the desktop app.'; return; }
    const since = !all && events.length ? events[events.length - 1].id : 0;
    const add = await App.call('gamelog.events', { since });
    if (all || (add.length && since && add[0].id !== since + 1 && add[0].id < since)) events = add;
    else events = events.concat(add);
    if (events.length > 3000) events = events.slice(-3000);
    paintStatus();
    paintSummary();
    if (all || add.length || mode === 'console') paintFeed();
  }
  // From the main process: new lines arrived, or the game started a new log.
  function onLog(g) {
    if (g && g.reset) events = [];
    refresh(!!(g && g.reset));
  }

  function paintStatus() {
    const s = status;
    const box = root.querySelector('#gl-status');
    const live = s.found && s.live;
    const where = s.found ? `<code title="${esc(s.file)}">${esc(s.file)}</code>` : 'Star Citizen’s Game.log wasn’t found.';
    box.innerHTML = `
      <span class="gl-dot ${s.viewing ? 'old' : live ? 'on' : s.found ? 'idle' : 'off'}"></span>
      <div class="gl-st-text">
        <b>${s.viewing ? 'Old session: ' + esc(s.viewing) : live ? `Game running · reading live${s.channel ? ' · ' + esc(s.channel) : ''}` : s.found ? `Game closed · last session${s.channel ? ' · ' + esc(s.channel) : ''}` : 'No log yet'}</b>
        <span>${where}${s.error ? ` · <span class="gl-err">${esc(s.error)}</span>` : ''}</span>
      </div>
      <div class="gl-st-acts">
        ${s.viewing ? '<button class="btn-secondary" data-st="live">Back to live</button>' : ''}
        <select class="holo" data-st="backup" title="Open an earlier session from logbackups"><option value="">Earlier sessions…</option></select>
        <button class="btn-ghost" data-st="path">${s.custom ? 'Change folder' : 'Set folder'}</button>
      </div>`;
    App.call('gamelog.backups').then((list) => {
      const sel = box.querySelector('[data-st="backup"]');
      if (!sel) return;
      sel.innerHTML = '<option value="">Earlier sessions…</option>' + list.map((b) => `<option value="${esc(b.name)}" ${s.viewing === b.name ? 'selected' : ''}>${esc(new Date(b.at).toLocaleString())} · ${(b.size / 1048576).toFixed(1)} MB</option>`).join('');
      sel.onchange = async () => { await App.call('gamelog.openBackup', sel.value); await refresh(true); };
    }).catch(() => {});
  }

  async function onStatus(e) {
    const b = e.target.closest('[data-st]');
    if (!b || b.tagName === 'SELECT') return;
    try {
      if (b.dataset.st === 'live') { await App.call('gamelog.openBackup', ''); await refresh(true); }
      if (b.dataset.st === 'path') {
        pathEditor(status.custom || '');
      }
    } catch {}
  }
  // Inline folder box (Electron has no window.prompt).
  function pathEditor(cur) {
    const box = root.querySelector('#gl-status .gl-st-acts');
    box.innerHTML = `<input class="holo gl-path" id="gl-path" value="${esc(cur)}" placeholder="…\\StarCitizen\\LIVE or …\\Game.log (blank = find it)" />
      <button class="btn-secondary" id="gl-path-ok">Use</button><button class="btn-ghost" id="gl-path-x">Cancel</button>`;
    const i = box.querySelector('#gl-path');
    i.focus();
    const ok = async () => { try { await App.call('gamelog.setSource', i.value); await refresh(true); } catch {} };
    box.querySelector('#gl-path-ok').onclick = ok;
    i.onkeydown = (e) => { if (e.key === 'Enter') ok(); if (e.key === 'Escape') paintStatus(); };
    box.querySelector('#gl-path-x').onclick = () => paintStatus();
  }

  // Ctrl+F jumps to the search box while this tab is open.
  function onKey(e) {
    if (!root || !root.isConnected) { document.removeEventListener('keydown', onKey); return; }
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'f') {
      const i = root.querySelector('#gl-q');
      if (i) { e.preventDefault(); i.focus(); i.select(); }
    }
  }
  function paintTools() {
    root.querySelectorAll('.mn-tab').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
    const search = (ph) => `<div class="gl-search"><span class="gl-hits" id="gl-hits"></span><input class="holo gl-q" id="gl-q" type="search" placeholder="${ph} (Ctrl+F)" value="${esc(q)}" /></div>`;
    root.querySelector('#gl-tools').innerHTML = mode === 'events'
      ? `<div class="mn-chips">${CATS.map(([k, l]) => `<button class="mn-chip ${cat === k ? 'on' : ''}" data-cat="${k}">${l}</button>`).join('')}
          <button class="mn-chip ${showTips ? 'on' : ''}" data-tips title="The game's help pop-ups">💡 Tips</button></div>${search('Search events')}`
      : `<div class="mn-chips"><button class="mn-chip ${!rawLevel ? 'on' : ''}" data-lvl="">All lines</button><button class="mn-chip ${rawLevel === 'error' ? 'on' : ''}" data-lvl="error">Errors & warnings</button>
          <button class="mn-chip ${times ? 'on' : ''}" data-times title="Show when each line was written">🕒 Times</button></div>${search('Search the whole log')}`;
  }
  // Every search word, highlighted (text is escaped first).
  function mark(text) {
    const s = esc(text);
    const words = q.trim().split(/\s+/).filter(Boolean).map((w) => esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    return words.length ? s.replace(new RegExp(`(${words.join('|')})`, 'gi'), '<mark>$1</mark>') : s;
  }
  function setHits(text) { const h = root.querySelector('#gl-hits'); if (h) h.textContent = text; }
  function onTools(e) {
    const c = e.target.closest('[data-cat]');
    if (c) { cat = c.dataset.cat; paintTools(); paintFeed(); return; }
    if (e.target.closest('[data-tips]')) { showTips = !showTips; paintTools(); paintFeed(); return; }
    const l = e.target.closest('[data-lvl]');
    if (l) { rawLevel = l.dataset.lvl; paintTools(); paintFeed(); return; }
    if (e.target.closest('[data-times]')) { times = !times; paintTools(); paintFeed(); }
  }

  let rawBusy = false;
  async function paintFeed() {
    const box = root.querySelector('#gl-feed');
    if (mode === 'console') {
      if (rawBusy) return;
      rawBusy = true;
      try {
        // The whole file, like the in-game console (~): newest at the bottom.
        const r = await App.call('gamelog.search', { q, level: rawLevel, limit: q ? 3000 : 1500 });
        hits = r;
        const lines = r.lines.map((l) => {
          const m = /^<([^>]+)>\s?(.*)$/.exec(l);
          const t = m ? m[1] : '', body = m ? m[2] : l;
          const e = /\[(Error|Warning)\]/.test(body);
          const when = times && t ? `<i>${esc(time(Date.parse(t)))}</i> ` : '';
          return `<span class="${e ? 'err' : ''}">${when}${mark(body)}</span>`;
        });
        box.innerHTML = lines.length
          ? `<pre class="gl-raw">${lines.join('\n')}</pre>`
          : `<div class="gl-empty">${!status || !status.found ? 'Start Star Citizen and its console shows up here.' : q ? `No lines with “${esc(q)}”.` : 'No lines yet.'}</div>`;
        setHits(q || rawLevel ? `${r.total.toLocaleString()} of ${r.scanned.toLocaleString()} lines${r.more ? ` · showing the newest ${r.lines.length.toLocaleString()}` : ''}` : `${r.scanned.toLocaleString()} lines`);
      } finally { rawBusy = false; }
    } else {
      const needle = q.trim().toLowerCase();
      const list = events.filter((e) => (cat === 'all' ? (showTips || e.cat !== 'tip') : e.cat === cat));
      const words = needle.split(/\s+/).filter(Boolean);
      const list2 = words.length ? events.filter((e) => (showTips || e.cat !== 'tip' || cat === 'tip') && (cat === 'all' || e.cat === cat) && words.every((w) => `${e.title} ${e.detail}`.toLowerCase().includes(w))) : list;
      box.innerHTML = list2.length
        ? list2.slice(-800).map((e) => `<div class="gl-ev c-${e.cat}"><span class="gl-t">${time(e.at)}</span><span class="gl-i">${ICON[e.cat] || '•'}</span><span class="gl-x"><b>${mark(e.title)}</b>${e.detail ? `<span>${mark(e.detail)}</span>` : ''}</span></div>`).join('')
        : `<div class="gl-empty">${!status || !status.found ? 'Start Star Citizen and what happens in game shows up here.' : words.length ? `No events with “${esc(q)}”. Try Console to search every line.` : 'Nothing here yet this session.'}</div>`;
      setHits(words.length ? `${list2.length} event${list2.length === 1 ? '' : 's'}` : '');
    }
    if (follow) box.scrollTop = box.scrollHeight;
  }

  function paintSummary() {
    const s = (status && status.summary) || {};
    const c = s.counts || {};
    const row = (k, v) => (v ? `<div class="gl-kv"><span>${k}</span><b>${v}</b></div>` : '');
    root.querySelector('#gl-sum').innerHTML = `
      <h3>This session</h3>
      ${row('Signed in as', esc(s.handle || ''))}
      ${row('Started', s.startedAt ? `${time(s.startedAt)} · ${dur((s.lastAt || Date.now()) - s.startedAt)}` : '')}
      ${row('Server', esc(s.shard || ''))}
      ${row('Ship', esc(s.ship || ''))}
      ${row('Jurisdiction', esc(s.place || ''))}
      ${s.shard ? `<div class="gl-zone">${s.zones && s.zones.armistice ? '<span class="pill c-ok">Armistice</span>' : ''}${s.zones && s.zones.monitored ? '<span class="pill c-warn">Monitored space</span>' : '<span class="pill c-off">Unmonitored</span>'}</div>` : ''}
      <div class="gl-counts">
        ${[['Contracts', `${c.contractsAccepted || 0} taken · ${c.contractsCompleted || 0} done${c.contractsFailed ? ` · ${c.contractsFailed} failed` : ''}`],
          ['Objectives done', c.objectivesDone], ['Quantum jumps', c.quantum], ['Downed', c.downed], ['Vehicles destroyed', c.vehiclesDestroyed],
          ['Bought', c.bought ? `${c.bought}${c.spent ? ' · ' + n0(c.spent) + ' aUEC' : ''}` : 0], ['Sold', c.sold], ['Crimes', c.crimes]]
          .map(([k, v]) => `<div class="gl-count"><span>${k}</span><b>${v || 0}</b></div>`).join('')}
      </div>
      ${!s.startedAt ? '<div class="gl-muted">Nothing read yet.</div>' : ''}
      <p class="gl-muted">Dead Orbit reads the text file Star Citizen writes (Game.log). It never opens or touches the game, so Easy Anti-Cheat is not involved. Nothing leaves this computer.</p>`;
  }

  return { render, refresh, onLog, leave: () => { clearInterval(timer); document.removeEventListener('keydown', onKey); } };
})();
