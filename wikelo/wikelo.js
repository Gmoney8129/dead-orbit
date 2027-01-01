// Wikelo: every Wikelo Emporium trade (the reward, favors, reputation, what it
// needs first) and the items to bring back, with how and where to get each one,
// plus your own tracker: star the trades you're working on, count what you have,
// and see what's left across all of them. Data: shared/wikelo-data.js (Citadel,
// citadelsc.com/en/wikelo). Tracking is kept on this PC.
Views.wikelo = (() => {
  const { esc } = UI;
  const D = window.SC_WIKELO || { at: 0, trades: [], items: {} };
  const TRADES = D.trades.map((t, i) => ({ ...t, i, text: `${t.name} ${t.contract} ${t.reward} ${t.cat} ${(t.gets || []).map(([x]) => x).join(' ')} ${t.items.map(([k]) => (D.items[k] || {}).name || k).join(' ')}`.toLowerCase() }));
  const USED = {}; // item -> trades that ask for it
  for (const t of TRADES) for (const [k] of t.items) (USED[k] = USED[k] || []).push(t);
  const CATS = [...new Set(TRADES.map((t) => t.cat).filter(Boolean))];
  const n0 = (v) => Math.round(Number(v) || 0).toLocaleString();

  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const inv = load('wikelo.inv', {}); // item -> how many you have
  const tracked = new Set(load('wikelo.track', []));
  const st = { mode: 'trades', q: '', cat: 'all', only: false, sort: 'name', sel: null, ...load('wikelo.opt', {}) };
  const keep = () => { const { q, ...o } = st; save('wikelo.opt', o); };

  const have = (k) => Math.max(0, Number(inv[k]) || 0);
  function progress(t) {
    let need = 0, got = 0, done = 0;
    for (const [k, q] of t.items) { need += q; got += Math.min(q, have(k)); if (have(k) >= q) done++; }
    return { pct: need ? got / need : 0, done, total: t.items.length };
  }

  let root = null;
  function render(el, params = {}) {
    root = el;
    if (params.trade) { st.mode = 'trades'; st.sel = params.trade; }
    if (params.q != null) { st.mode = 'trades'; st.q = params.q; st.cat = 'all'; st.only = false; st.sel = null; }
    root.innerHTML = `
      <div class="wk">
        <div class="view-head">
          <div><h1>Wikelo Emporium</h1><div class="sub">Wikelo's trades, what to bring back, and your tracker · Dasi, Selo and Kinga stations</div></div>
          <span class="grow"></span>
          <div class="mn-tabs">
            <button class="mn-tab" data-mode="trades">Trades</button>
            <button class="mn-tab" data-mode="inv">My inventory <span class="wk-badge" id="wk-tcount"></span></button>
          </div>
          ${DataSync.button('wikelo')}
        </div>
        <div class="wk-main" id="wk-main"></div>
        <div class="mn-credit">Trades and items: <b>Citadel</b> (citadelsc.com/en/wikelo), dated ${esc(D.at ? new Date(D.at).toLocaleDateString() : '—')}${D.game ? `, checked against the Star Citizen game files (${esc(D.game)}): where they differ the game wins, and trades the game has that Citadel doesn't list yet are added` : ''}. Wikelo's recipes change between patches: check in game.</div>
      </div>`;
    const box = root.querySelector('.wk');
    box.addEventListener('click', onClick);
    box.addEventListener('input', onInput);
    box.addEventListener('change', onChange);
    paint();
  }

  function paint() {
    root.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === st.mode));
    root.querySelector('#wk-tcount').textContent = tracked.size ? tracked.size : '';
    const main = root.querySelector('#wk-main');
    if (st.mode === 'inv') { main.innerHTML = invHtml(); return; }
    main.innerHTML = `<div class="mn-body">
      <section class="panel mn-list-panel" style="--i:0">
        <div class="mn-filters">
          <input class="holo mn-search" type="search" data-q placeholder="Ship, armor, requested item…" value="${esc(st.q)}" autocomplete="off">
          <div class="mn-chips">${[['all', 'All'], ...CATS.map((c) => [c, c])].map(([v, l]) => `<button class="mn-chip ${st.cat === v ? 'on' : ''}" data-cat="${esc(v)}">${esc(l)} <small>${v === 'all' ? TRADES.length : TRADES.filter((t) => t.cat === v).length}</small></button>`).join('')}</div>
          <div class="mn-chips">
            <button class="mn-chip ${st.only ? 'on' : ''}" data-only>★ Tracked only</button>
            <span class="grow"></span>
            <select class="holo mn-sort" data-sort>${[['name', 'A–Z'], ['close', 'Closest to done'], ['items', 'Fewest items'], ['favors', 'Fewest favors']].map(([v, l]) => `<option value="${v}" ${st.sort === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
          </div>
        </div>
        <div class="mn-count" id="wk-count"></div>
        <div class="mn-list" id="wk-list"></div>
      </section>
      <section class="panel mn-detail" id="wk-detail" style="--i:1"></section>
    </div>`;
    paintList();
    paintTrade();
  }

  function filtered() {
    const words = st.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let list = TRADES.filter((t) => (st.cat === 'all' || t.cat === st.cat) && (!st.only || tracked.has(t.slug)) && words.every((w) => t.text.includes(w)));
    const by = {
      name: (a, b) => a.name.localeCompare(b.name),
      close: (a, b) => progress(b).pct - progress(a).pct || a.name.localeCompare(b.name),
      items: (a, b) => a.items.reduce((s, x) => s + x[1], 0) - b.items.reduce((s, x) => s + x[1], 0) || a.name.localeCompare(b.name),
      favors: (a, b) => a.favors - b.favors || a.name.localeCompare(b.name),
    }[st.sort];
    return by ? list.slice().sort(by) : list;
  }

  function paintList() {
    const list = filtered();
    if (!list.some((t) => t.slug === st.sel)) st.sel = list.length ? list[0].slug : st.sel;
    root.querySelector('#wk-count').textContent = `${list.length} trade${list.length === 1 ? '' : 's'}${tracked.size ? ` · ${tracked.size} tracked` : ''}`;
    root.querySelector('#wk-list').innerHTML = list.map((t) => {
      const p = progress(t), on = tracked.has(t.slug);
      return `<button class="mn-row wk-row ${t.slug === st.sel ? 'on' : ''}" data-pick="${esc(t.slug)}">
        <span class="wk-cat c-${esc(t.cat.toLowerCase())}">${esc(t.cat.slice(0, 1))}</span>
        <span class="mn-row-main"><b>${on ? '<i class="wk-star">★</i> ' : ''}${esc(t.name)}</b><small>“${esc(t.contract)}” · ${t.items.length} item${t.items.length === 1 ? '' : 's'}${t.favors ? ` · ${t.favors} favor${t.favors === 1 ? '' : 's'}` : ''}</small>
          ${p.pct > 0 ? `<span class="wk-mini"><i style="width:${Math.round(p.pct * 100)}%"></i></span>` : ''}</span>
        <span class="mn-row-num">${p.pct > 0 ? `<b>${Math.round(p.pct * 100)}%</b><small>${p.done}/${p.total} done</small>` : `<small>${esc(t.rewardType || t.cat)}</small>`}</span>
      </button>`;
    }).join('') || '<div class="empty"><span class="orb">Nothing found</span>Try another word or clear the filters.</div>';
  }

  function stepper(k, sz = '') {
    return `<span class="wk-step ${sz}"><button type="button" data-inc="${esc(k)}" data-d="-1" ${have(k) ? '' : 'disabled'}>−</button><input inputmode="numeric" data-have="${esc(k)}" value="${have(k)}" aria-label="How many you have"><button type="button" data-inc="${esc(k)}" data-d="1">+</button></span>`;
  }
  function getHtml(it) {
    const chip = (c, cls) => `<span class="wk-chip ${cls}">${esc(c)}</span>`;
    const parts = [];
    if (it.how.length) parts.push(`<div class="wk-get"><span>How</span>${it.how.map((c) => chip(c, 'g')).join('')}</div>`);
    if (it.where.length) parts.push(`<div class="wk-get"><span>Where</span>${it.where.map((c) => chip(c, 'c')).join('')}</div>`);
    for (const [label, spots] of it.spots) parts.push(`<div class="wk-get"><span>${esc(label)}</span>${spots.map((c) => chip(c, '')).join('')}</div>`);
    for (const [kind, chips] of it.src) parts.push(`<div class="wk-get"><span>${esc(kind)}</span>${chips.map((c) => chip(c, 'c')).join('')}</div>`);
    return parts.join('') || '<div class="wk-get"><span>How</span><span class="dim">not listed</span></div>';
  }

  function paintTrade() {
    const box = root.querySelector('#wk-detail');
    const t = TRADES.find((x) => x.slug === st.sel);
    if (!t) { box.innerHTML = '<div class="empty">Pick a trade.</div>'; return; }
    const p = progress(t), on = tracked.has(t.slug), ship = window.Special && /^(Ships|Vehicles)$/.test(t.cat) ? Special.find(t.name) : null;
    box.innerHTML = `
      <div class="mn-ore-head"><span class="wk-cat big c-${esc(t.cat.toLowerCase())}">${esc(t.cat.slice(0, 1))}</span>
        <div class="grow"><h2>${esc(t.name)}</h2><div class="mn-tags"><span class="mn-tag">“${esc(t.contract)}” contract</span><span class="mn-tag">${esc(t.cat)}</span>${t.rank ? `<span class="mn-tag haz">Needs rank: ${esc(t.rank)}</span>` : ''}${t.game === 'added' ? '<span class="mn-tag">New in the game files</span>' : t.game === 'fixed' ? '<span class="mn-tag">Corrected from the game files</span>' : ''}</div></div>
        ${ship ? `<button class="btn-secondary" data-seeship="${esc(ship.n)}" title="Its parts, its paint and the ship in 3D, in the DPS Calculator">See the ship</button>` : ''}
        <button class="btn-secondary wk-track ${on ? 'on' : ''}" data-track="${esc(t.slug)}">${on ? '★ Tracking' : '☆ Track this trade'}</button>
      </div>
      <div class="mn-stats">
        <div><small>Items</small><b>${t.items.length}</b></div>
        <div><small>Favors</small><b class="wk-amber">${t.favors || '—'}</b></div>
        <div><small>Reputation</small><b>${t.rep ? `+${t.rep}` : '—'}</b></div>
        <div><small>Reward</small><b>${esc(t.reward || 'Wikelo\'s thanks')}</b>${t.rewardType ? `<span class="tr-sub">${esc(t.rewardType)}</span>` : ''}</div>
        ${t.stats.filter(([, v]) => v && v !== '—').map(([l, v]) => `<div><small>${esc(l)}</small><b>${esc(v)}</b></div>`).join('')}
      </div>
      ${t.prereq.length ? `<div class="mn-hint">Needs first: ${t.prereq.map(esc).join(', ')}</div>` : ''}
      <div class="wk-prog"><div class="wk-bar"><i style="width:${Math.round(p.pct * 100)}%"></i></div><span><b>${Math.round(p.pct * 100)}%</b> · ${p.done}/${p.total} items gathered</span></div>
      ${t.gets ? `<div class="mn-sec"><div class="mn-sec-h">You get all of this</div><div class="wk-gets">${t.gets.map(([x, q]) => `<span class="wk-chip g">${q > 1 ? `${n0(q)}× ` : ''}${esc(x)}</span>`).join('')}</div></div>` : ''}
      <div class="mn-sec"><div class="mn-sec-h">To bring back <span class="count">counts are shared across trades: set what you're holding</span>
        ${t.game === 'added' ? '' : `<button class="btn-secondary mn-copy" data-open="${esc('https://www.citadelsc.com/en/wikelo/' + t.slug)}">Open on Citadel ↗</button>`}</div>
        ${t.items.map(([k, q]) => {
          const it = D.items[k] || { name: k, how: [], where: [], spots: [], src: [] };
          const h = have(k), left = Math.max(0, q - h), others = (USED[k] || []).filter((x) => x.slug !== t.slug);
          return `<div class="wk-item ${left ? '' : 'done'}">
            <div class="wk-qty">${(t.scu || []).includes(k) ? `${n0(q)} SCU` : `×${n0(q)}`}</div>
            <div class="wk-item-main"><b>${esc(it.name)}</b>${getHtml(it)}
              ${others.length ? `<small class="wk-also">Also asked for in ${others.length} other trade${others.length === 1 ? '' : 's'}: ${others.slice(0, 4).map((x) => `<a data-pick="${esc(x.slug)}">${esc(x.name)}</a>`).join(', ')}${others.length > 4 ? '…' : ''}</small>` : ''}</div>
            <div class="wk-have"><small>I have</small>${stepper(k)}<span class="wk-left">${left ? `${n0(left)} left` : '✓ enough'}</span></div>
          </div>`;
        }).join('')}
      </div>`;
  }

  // ---- inventory: what the tracked trades need, all together ----
  function invHtml() {
    const list = tracked.size ? TRADES.filter((t) => tracked.has(t.slug)) : [];
    if (!list.length) return `<section class="panel wk-inv"><div class="empty"><span class="orb">Nothing tracked yet</span>Star a trade with “☆ Track this trade” and everything it needs shows up here, added up across all your tracked trades.</div></section>`;
    const need = {};
    for (const t of list) for (const [k, q] of t.items) need[k] = (need[k] || 0) + q;
    const rows = Object.entries(need).map(([k, q]) => ({ k, q, it: D.items[k] || { name: k, how: [], where: [], spots: [], src: [] }, left: Math.max(0, q - have(k)) }))
      .sort((a, b) => (b.left > 0) - (a.left > 0) || b.left - a.left || a.it.name.localeCompare(b.it.name));
    const all = rows.reduce((s, r) => s + r.q, 0), got = rows.reduce((s, r) => s + Math.min(r.q, have(r.k)), 0);
    return `<div class="wk-inv-wrap">
      <section class="panel wk-inv" style="--i:0">
        <div class="wk-inv-head">
          <div><b>${list.length} tracked trade${list.length === 1 ? '' : 's'}</b><small>${list.map((t) => `<a data-goto="${esc(t.slug)}">${esc(t.name)}</a>`).join(' · ')}</small></div>
          <div class="wk-prog big"><div class="wk-bar"><i style="width:${Math.round((all ? got / all : 0) * 100)}%"></i></div><span><b>${Math.round((all ? got / all : 0) * 100)}%</b> · ${rows.filter((r) => !r.left).length}/${rows.length} items done</span></div>
          <button class="btn-secondary mn-copy" data-copy>Copy shopping list</button>
        </div>
        <div class="mn-tw"><table class="mn-table wk-table"><thead><tr><th>Item</th><th class="l">How to get it</th><th>Needed</th><th>I have</th><th>Left</th><th class="l">For</th></tr></thead><tbody>
          ${rows.map((r) => `<tr class="${r.left ? '' : 'wk-done'}"><th>${esc(r.it.name)}</th><td class="l wk-gettd">${getHtml(r.it)}</td><td>${n0(r.q)}</td><td>${stepper(r.k, 'sm')}</td>
            <td class="${r.left ? 'wk-amber' : 'tr-pos'}">${r.left ? n0(r.left) : '✓'}</td>
            <td class="l"><small>${list.filter((t) => t.items.some(([k]) => k === r.k)).map((t) => esc(t.name)).join(', ')}</small></td></tr>`).join('')}
        </tbody></table></div>
      </section></div>`;
  }

  // ---- events ----
  function setHave(k, v) {
    const n = Math.max(0, Math.min(99999, Math.round(Number(v) || 0)));
    if (n) inv[k] = n; else delete inv[k];
    save('wikelo.inv', inv);
  }
  function refresh() {
    if (st.mode === 'inv') { const y = root.querySelector('.wk-inv-wrap .mn-tw'); const top = y ? y.scrollTop : 0; root.querySelector('#wk-main').innerHTML = invHtml(); const n = root.querySelector('.wk-inv-wrap .mn-tw'); if (n) n.scrollTop = top; }
    else { const d = root.querySelector('#wk-detail'); const top = d ? d.scrollTop : 0; paintList(); paintTrade(); root.querySelector('#wk-detail').scrollTop = top; }
  }
  function onClick(e) {
    const t = e.target.closest('[data-mode],[data-cat],[data-only],[data-pick],[data-track],[data-inc],[data-open],[data-copy],[data-goto],[data-seeship]');
    if (!t) return;
    if (t.dataset.seeship) { App.go('dps', { ship: t.dataset.seeship }); return; }
    if (t.dataset.mode) { st.mode = t.dataset.mode; keep(); paint(); }
    else if (t.dataset.cat) { st.cat = t.dataset.cat; keep(); paint(); }
    else if (t.hasAttribute('data-only')) { st.only = !st.only; keep(); paint(); }
    else if (t.dataset.pick) { st.sel = t.dataset.pick; keep(); paintList(); paintTrade(); root.querySelector('#wk-detail').scrollTop = 0; }
    else if (t.dataset.goto) { st.mode = 'trades'; st.sel = t.dataset.goto; keep(); paint(); }
    else if (t.dataset.track) {
      const s = t.dataset.track;
      if (tracked.has(s)) tracked.delete(s); else tracked.add(s);
      save('wikelo.track', [...tracked]);
      root.querySelector('#wk-tcount').textContent = tracked.size || '';
      refresh();
    } else if (t.dataset.inc) { setHave(t.dataset.inc, have(t.dataset.inc) + Number(t.dataset.d)); refresh(); }
    else if (t.dataset.open) App.call('app.openUrl', t.dataset.open).catch(() => {});
    else if (t.hasAttribute('data-copy')) {
      const need = {};
      for (const tr of TRADES.filter((x) => tracked.has(x.slug))) for (const [k, q] of tr.items) need[k] = (need[k] || 0) + q;
      const lines = Object.entries(need).map(([k, q]) => [D.items[k] ? D.items[k].name : k, Math.max(0, q - have(k))]).filter(([, l]) => l > 0).map(([n, l]) => `${l} × ${n}`);
      navigator.clipboard.writeText(`Wikelo shopping list\n${lines.join('\n') || 'All gathered!'}`).then(() => UI.toast('Copied', `${lines.length} item${lines.length === 1 ? '' : 's'} still to get.`)).catch(() => {});
    }
  }
  function onInput(e) {
    if (e.target.matches('[data-q]')) { st.q = e.target.value; paintList(); paintTrade(); }
  }
  function onChange(e) {
    const t = e.target;
    if (t.matches('[data-have]')) { setHave(t.dataset.have, t.value); refresh(); }
    else if (t.matches('[data-sort]')) { st.sort = t.value; keep(); paintList(); }
  }

  return { render };
})();
