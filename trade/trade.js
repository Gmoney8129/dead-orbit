// Trade: commodity cargo routes like uexcorp.space/commodities. Where to buy each
// commodity, where to sell it, the most profitable runs for your ship, cargo space
// and budget, and a full-load simulation per vehicle. Prices: UEX public API,
// fetched live by the main process (src/logic/trade/uex.js) with the bundled
// snapshot (shared/commodity-data.js) as the fallback.
Views.trade = (() => {
  const { esc } = UI;
  const n0 = (v) => Math.round(Number(v) || 0).toLocaleString();
  const kfmt = (v) => {
    const a = Math.abs(v), s = v < 0 ? '-' : '';
    if (a >= 1e6) return s + (a >= 1e8 ? Math.round(a / 1e6) : (a / 1e6).toFixed(a >= 1e7 ? 0 : 1)) + 'M';
    if (a >= 1e4) return s + Math.round(a / 1e3) + 'K';
    if (a >= 1e3) return s + (a / 1e3).toFixed(1) + 'K';
    return s + Math.round(a);
  };
  const ago = (sec) => {
    const d = Date.now() / 1000 - sec;
    if (d < 3600) return Math.max(1, Math.round(d / 60)) + 'm';
    if (d < 86400) return Math.round(d / 3600) + 'h';
    return Math.round(d / 86400) + 'd';
  };
  const LIVE_TTL = 30 * 60e3; // fetch fresh prices when the copy we have is older than this

  // ---- data ----
  let D = null, IX = null;
  // Stock ranges (lowest / highest each terminal reported) per commodity: { id: { at, t: { terminal: [stock min, stock max, demand min, demand max, inventory avg] } } }
  let X = {};
  const xPending = new Set();
  function loadRanges() {
    const S = window.SC_TRADE || {};
    for (const [id, t] of Object.entries(S.x || {})) X[id] = { at: S.xat || S.at || 0, t };
    try { for (const [id, v] of Object.entries(JSON.parse(localStorage.getItem('trade.det') || '{}'))) if (v && v.t && (!X[id] || v.at > X[id].at)) X[id] = v; } catch {}
  }
  const rangeOf = (r) => { const x = X[r.c.id] && X[r.c.id].t[r.t.id]; return x ? (r.side === 'buy' ? [x[0], x[1]] : [x[2], x[3], x[4]]) : null; };
  // Fetch one commodity's ranges when its prices are opened (if ours are over 30 min old).
  function ensureRanges(c) {
    if (xPending.has(c.id) || (X[c.id] && Date.now() - X[c.id].at < LIVE_TTL)) return;
    xPending.add(c.id);
    window.orbit.call('trade.detail', c.id).then((d) => {
      if (!d || !d.t) return;
      X[c.id] = d;
      try {
        const saved = JSON.parse(localStorage.getItem('trade.det') || '{}');
        saved[c.id] = d;
        localStorage.setItem('trade.det', JSON.stringify(saved));
      } catch {}
      if (root && root.isConnected && st.mode === 'goods' && st.com === c.id) paintGoods();
    }).catch(() => {}).finally(() => xPending.delete(c.id));
  }
  function loadData() {
    loadRanges();
    let best = window.SC_TRADE || { at: 0, c: {}, t: {}, p: [], v: [] };
    try {
      const saved = JSON.parse(localStorage.getItem('trade.data') || 'null');
      if (saved && saved.at > best.at && Array.isArray(saved.p)) best = saved;
    } catch {}
    setData(best);
  }
  function setData(d) {
    D = d;
    const T = {};
    for (const [id, [name, place, sys, faction, maxc, orbit]] of Object.entries(D.t)) T[id] = { id: +id, name, place, sys, faction, maxc, orbit };
    const C = {};
    for (const [id, [name, code, kind, f]] of Object.entries(D.c)) C[id] = { id: +id, name, code, kind, illegal: !!(f & 1), buys: [], sells: [] };
    for (const r of D.p) {
      const [c, t, buy, buyAvg, stock, stockAvg, sell, sellAvg, demand, demandAvg, inv, upd, cs, lvlBuy = 0, lvlSell = 0] = r;
      const com = C[c], term = T[t];
      if (!com || !term) continue;
      const row = { c: com, t: term, upd, cs };
      if (buy > 0) com.buys.push({ ...row, side: 'buy', price: buy, avg: buyAvg || buy, scu: stock, scuAvg: stockAvg, lvl: lvlBuy });
      if (sell > 0) com.sells.push({ ...row, side: 'sell', price: sell, avg: sellAvg || sell, scu: demand, scuAvg: demandAvg, inv, lvl: lvlSell });
    }
    for (const com of Object.values(C)) {
      com.buys.sort((a, b) => a.price - b.price);
      com.sells.sort((a, b) => b.price - a.price);
    }
    const list = Object.values(C).filter((x) => x.buys.length || x.sells.length).sort((a, b) => a.name.localeCompare(b.name));
    const systems = [...new Set(Object.values(T).map((t) => t.sys).filter(Boolean))].sort();
    IX = { T, C, list, systems };
  }

  // ---- settings (kept on this PC) ----
  const DEF = { mode: 'routes', ship: 'Cutlass Black', scu: 46, budget: 0, sys: 'all', one: true, from: '', to: '', age: 14, illegal: true, uniq: true, sort: 'profit', com: null, tab: 'overview', q: '', lsort: 'name', vq: '', tsys: 'all' };
  const st = (() => { try { return { ...DEF, ...JSON.parse(localStorage.getItem('trade.opt') || '{}') }; } catch { return { ...DEF }; } })();
  const save = () => { try { const { q, vq, ...keep } = st; localStorage.setItem('trade.opt', JSON.stringify(keep)); } catch {} };

  let root = null, busy = false, err = '';

  // ---- maths ----
  const known = (r) => (r.scu > 0 ? r.scu : r.scuAvg > 0 ? r.scuAvg : null); // stock / demand, if anyone reported it
  const isEmpty = (r) => r.side === 'buy' && r.lvl === 1 && !(r.scu > 0); // out of stock when last reported
  // UEX inventory levels: how full the terminal's own store is.
  const LEVEL = ['', 'Out of stock', 'Very low', 'Low', 'Medium', 'High', 'Very high', 'Full'];
  const PCT = ['', '0–14%', '15–28%', '29–43%', '44–57%', '58–71%', '72–85%', '86–100%'];
  // Buying: a full store is good for you. Selling: an empty store has room for your cargo.
  function levelHtml(lvl, side) {
    if (!lvl) return '<span class="dim">—</span>';
    const good = side === 'buy' ? lvl : 8 - lvl;
    const tone = good >= 6 ? 'g' : good >= 4 ? 'b' : good >= 3 ? 'o' : 'r';
    const name = side === 'sell' && lvl === 1 ? 'Empty' : LEVEL[lvl];
    return `<span class="tr-lvl ${tone}" title="${name} inventory: ${PCT[lvl]} full${side === 'sell' ? (lvl >= 6 ? '. Nearly full: it may not take much more' : '. Room for your cargo') : ''}">
      <span class="tr-lvl-bar">${[1, 2, 3, 4, 5, 6, 7].map((i) => `<i class="${i <= lvl ? 'on' : ''}"></i>`).join('')}</span>${name}</span>`;
  }
  const maxNote = (r) => { const g = rangeOf(r); return g && g[1] ? ` · max ${n0(g[1])}` : ''; };
  const fresh = (r) => !st.age || Date.now() / 1000 - r.upd <= st.age * 86400;
  const where = (val, t) => {
    if (!val) return true;
    const [k, v] = [val[0], val.slice(2)];
    return k === 't' ? String(t.id) === v : k === 'p' ? t.place === v : k === 's' ? t.sys === v : true;
  };
  const inSys = (t) => st.sys === 'all' || t.sys === st.sys;

  function routesFor(coms, limit = 60) {
    const out = [];
    const cargo = Math.max(1, Number(st.scu) || 1), budget = Number(st.budget) || 0;
    for (const c of coms) {
      if (!st.illegal && c.illegal) continue;
      const buys = c.buys.filter((a) => fresh(a) && inSys(a.t) && where(st.from, a.t));
      const sells = c.sells.filter((b) => fresh(b) && where(st.to, b.t) && (st.sys === 'all' || st.one === false || b.t.sys === st.sys));
      for (const a of buys) for (const b of sells) {
        if (a.t.id === b.t.id) continue;
        if (st.one && a.t.sys !== b.t.sys) continue;
        const margin = b.price - a.price;
        if (margin <= 0) continue;
        const stock = known(a), demand = known(b), afford = budget > 0 ? Math.floor(budget / a.price) : Infinity;
        const caps = [['cargo', cargo], ['stock', stock == null ? Infinity : stock], ['demand', demand == null ? Infinity : demand], ['budget', afford]];
        const [limit_, units] = caps.reduce((m, x) => (x[1] < m[1] ? x : m));
        if (units <= 0) continue;
        out.push({ c, a, b, margin, units, by: limit_, invest: units * a.price, profit: units * margin, roi: margin / a.price, unknown: stock == null || demand == null });
      }
    }
    const key = { profit: (r) => r.profit, margin: (r) => r.margin, roi: (r) => r.roi }[st.sort] || ((r) => r.profit);
    // A shop that was out of stock can't be the best run: those come last.
    out.sort((x, y) => isEmpty(x.a) - isEmpty(y.a) || key(y) - key(x) || y.profit - x.profit);
    if (st.uniq && coms.length > 1) { // best run per commodity only
      const seen = new Set();
      return out.filter((r) => !seen.has(r.c.id) && seen.add(r.c.id)).slice(0, limit);
    }
    return out.slice(0, limit);
  }

  function bestMargin(c) {
    const b = c.buys.filter(fresh), s = c.sells.filter(fresh);
    if (!b.length || !s.length) return null;
    return Math.max(...s.map((x) => x.price)) - Math.min(...b.map((x) => x.price));
  }

  // ---- live prices ----
  // new prices while you type in a box: they show once you're done, so the box isn't drawn again under you
  let later = false;
  const typing = () => { const a = document.activeElement; return !!(a && root && root.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)); };
  const showLater = () => setTimeout(() => { if (later && root && root.isConnected && root.querySelector('#tr-main') && !typing()) paint(); }, 250);
  async function refresh(manual) {
    if (busy) return;
    busy = true; err = ''; paintStatus();
    try {
      const d = await (manual ? App.call('trade.refresh') : window.orbit.call('trade.refresh'));
      if (!d || !Array.isArray(d.p)) throw new Error('no data');
      try { localStorage.setItem('trade.data', JSON.stringify(d)); } catch {}
      setData(d);
      if (manual) UI.toast('Prices updated', `Live from UEX: ${n0(d.p.length)} prices at ${n0(Object.keys(d.t).length)} terminals.`);
    } catch (e) {
      err = 'Couldn\'t reach UEX, showing the last prices we have.';
      if (manual) UI.toast('UEX unreachable', String(e && e.message || e).replace(/^Error:\s*/, ''), 'error');
    }
    busy = false;
    if (root && root.isConnected) { if (typing()) { later = true; paintStatus(); } else paint(); }
  }

  // ---- shell ----
  function render(el, params = {}) {
    root = el;
    if (!D) loadData();
    if (params.com != null) { st.mode = 'goods'; st.com = +params.com; }
    root.innerHTML = `
      <div class="trade">
        <div class="view-head">
          <div><h1>Trade Routes</h1><div class="sub">Where to buy commodities, where to sell them, and what a full hold earns</div></div>
          <span class="grow"></span>
          <div class="tr-head-r">
            <div class="mn-tabs">
              <button class="mn-tab" data-mode="routes">Route planner</button>
              <button class="mn-tab" data-mode="goods">Commodities</button>
            </div>
            <div class="tr-status" id="tr-status"></div>
          </div>
        </div>
        <div id="tr-main" class="tr-main"></div>
        <div class="mn-credit">Prices, stock and demand: <b>UEX</b> (uexcorp.space), reported by players. Terminals restock and prices drift in game: check the terminal before you buy.</div>
      </div>`;
    const box = root.querySelector('.trade'); // root is the shared view slot: listen inside this screen only
    box.addEventListener('click', onClick);
    box.addEventListener('input', onInput);
    box.addEventListener('change', onChange);
    box.addEventListener('focusout', showLater);
    // Ship search box: open on focus, keys move through the list, closes on blur.
    box.addEventListener('focusin', (e) => { if (e.target.matches('[data-shipq]')) { e.target.select(); e.target.value = ''; shipMenu(e.target, true); } });
    box.addEventListener('focusout', (e) => { if (e.target.matches('[data-shipq]')) { e.target.value = st.ship || ''; shipMenu(e.target, false); } });
    box.addEventListener('mousedown', (e) => { if (e.target.closest('.tr-menu')) e.preventDefault(); }); // keep focus while clicking a ship
    box.addEventListener('keydown', (e) => {
      const t = e.target;
      if (!t.matches('[data-shipq]')) return;
      const menu = t.parentElement.querySelector('.tr-menu');
      const opts = [...menu.querySelectorAll('.tr-opt')];
      let i = opts.findIndex((o) => o.classList.contains('act'));
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (menu.hidden) shipMenu(t, true);
        i = Math.max(0, Math.min(opts.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)));
        opts.forEach((o, k) => o.classList.toggle('act', k === i));
        if (opts[i]) opts[i].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const o = opts[i] || opts[0];
        if (o) pickShip(o.dataset.setship);
      } else if (e.key === 'Escape') { e.preventDefault(); t.blur(); }
    });
    paint();
    if (Date.now() - (D.at || 0) > LIVE_TTL) refresh(false);
  }

  function paintStatus() {
    const box = root && root.querySelector('#tr-status');
    if (!box) return;
    const when = D.at ? ago(D.at / 1000) : '';
    box.innerHTML = `<span class="tr-dot ${busy ? 'busy' : err ? 'bad' : Date.now() - D.at < 2 * LIVE_TTL ? 'ok' : ''}"></span>
      <span>${busy ? 'Fetching live prices…' : err ? esc(err) : `Prices from ${when} ago`}</span>
      <button class="btn-secondary tr-refresh" data-refresh ${busy ? 'disabled' : ''}>Refresh</button>`;
  }

  function paint() {
    later = false;
    root.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === st.mode));
    paintStatus();
    const main = root.querySelector('#tr-main');
    if (!main) return; // prices came in after you left the Trade tab (its box now shows another tab)
    main.innerHTML = st.mode === 'goods' ? goodsHtml() : plannerHtml();
    if (st.mode === 'goods') { paintList(); paintGoods(); } else paintRoutes();
  }

  // ---- shared controls ----
  function placeOptions(cur, label) {
    const bySys = {};
    for (const t of Object.values(IX.T)) (bySys[t.sys || 'Other'] = bySys[t.sys || 'Other'] || { places: new Set(), terms: [] }), bySys[t.sys || 'Other'].places.add(t.place), bySys[t.sys || 'Other'].terms.push(t);
    const o = (v, l) => `<option value="${esc(v)}" ${cur === v ? 'selected' : ''}>${esc(l)}</option>`;
    return `<option value="">${label}</option>` + Object.keys(bySys).sort().map((s) => {
      const g = bySys[s];
      return `<optgroup label="${esc(s)}">${o('s:' + s, `Anywhere in ${s}`)}${[...g.places].filter(Boolean).sort().map((p) => o('p:' + p, `${p} (any terminal)`)).join('')}${g.terms.sort((a, b) => a.name.localeCompare(b.name)).map((t) => o('t:' + t.id, `${t.name}${t.place && t.place !== t.name ? ` · ${t.place}` : ''}`)).join('')}</optgroup>`;
    }).join('');
  }

  // Ship picker: a search box with an A–Z list under it. Type any part of the
  // name (words in any order); arrow keys and Enter pick, Esc puts it back.
  const byName = () => (D.v || []).slice().sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true, sensitivity: 'base' }));
  function shipBar() {
    const n = (D.v || []).length;
    return `<div class="tr-ship">
      <div class="tr-f"><span>Ship</span><div class="tr-combo">
        <input class="holo" type="search" data-shipq placeholder="Search ${n} cargo ships…" value="${esc(st.ship || '')}" autocomplete="off" spellcheck="false">
        <span class="tr-combo-scu">${st.ship ? '' : 'Custom cargo'}</span>
        <div class="tr-menu" hidden></div>
      </div></div>
      <label class="tr-f sm"><span>Cargo SCU</span><input class="holo" type="number" min="1" max="100000" step="1" data-num="scu" value="${esc(st.scu)}"></label>
      <label class="tr-f sm"><span>Budget aUEC</span><input class="holo" type="number" min="0" step="1000" data-num="budget" value="${st.budget || ''}" placeholder="No limit"></label>
    </div>`;
  }

  function shipMenu(input, show) {
    const menu = input.parentElement.querySelector('.tr-menu');
    if (!show) { menu.hidden = true; return; }
    const words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const list = byName().filter(([n]) => words.every((w) => n.toLowerCase().includes(w)));
    const opt = (name, label, scu) => `<button type="button" class="tr-opt ${name === st.ship ? 'cur' : ''}" data-setship="${esc(name)}"><span>${label}</span><small>${scu}</small></button>`;
    menu.innerHTML = (words.length ? '' : opt('', 'Custom cargo', 'type the SCU')) +
      (list.map(([n, s]) => opt(n, esc(n), `${n0(s)} SCU`)).join('') || '<div class="tr-none">No ship matches</div>');
    menu.hidden = false;
    const act = menu.querySelector('.tr-opt.cur') || (words.length && menu.querySelector('.tr-opt'));
    menu.querySelectorAll('.tr-opt').forEach((o) => o.classList.toggle('act', o === act));
    if (act) act.scrollIntoView({ block: 'nearest' });
  }
  function pickShip(name) {
    if (name) setShip(name); else { st.ship = ''; save(); }
    paint();
    if (!name) { const s = root.querySelector('[data-num="scu"]'); if (s) { s.focus(); s.select(); } }
  }

  // ---- route planner ----
  function plannerHtml() {
    const sysOpts = `<option value="all">Any system</option>${IX.systems.map((s) => `<option ${st.sys === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}`;
    return `<div class="tr-planner">
      <section class="panel tr-controls" style="--i:0">
        ${shipBar()}
        <div class="tr-ship">
          <label class="tr-f"><span>System</span><select class="holo tr-sel" data-opt="sys">${sysOpts}</select></label>
          <label class="tr-f"><span>Buy at</span><select class="holo tr-sel" data-opt="from">${placeOptions(st.from, 'Anywhere')}</select></label>
          <label class="tr-f"><span>Sell at</span><select class="holo tr-sel" data-opt="to">${placeOptions(st.to, 'Anywhere')}</select></label>
          <label class="tr-f sm"><span>Prices newer than</span><select class="holo tr-sel" data-opt="age">${[[1, '1 day'], [3, '3 days'], [7, '7 days'], [14, '14 days'], [30, '30 days'], [0, 'Any age']].map(([v, l]) => `<option value="${v}" ${+st.age === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        </div>
        <div class="mn-chips">
          <button class="mn-chip ${st.one ? 'on' : ''}" data-tog="one">Stay in one system</button>
          <button class="mn-chip ${st.illegal ? 'on' : ''}" data-tog="illegal">Include illegal cargo</button>
          <button class="mn-chip ${st.uniq ? 'on' : ''}" data-tog="uniq">Best run per commodity</button>
          <span class="tr-sortl">Rank by</span>
          ${[['profit', 'Profit per run'], ['margin', 'Profit per SCU'], ['roi', 'Return on investment']].map(([k, l]) => `<button class="mn-chip ${st.sort === k ? 'on' : ''}" data-sort="${k}">${l}</button>`).join('')}
        </div>
      </section>
      <section class="panel tr-results" style="--i:1"><div id="tr-routes"></div></section>
    </div>`;
  }

  const LIM = { cargo: 'hold full', stock: 'all their stock', demand: 'all they\'ll buy', budget: 'all you can afford' };
  function routeRows(routes, showCom = true) {
    if (!routes.length) return '<div class="empty"><span class="orb">No profitable runs</span>Try another system, allow older prices, or clear the Buy at / Sell at filters.</div>';
    return `<div class="mn-tw"><table class="mn-table tr-table"><thead><tr><th>#</th>${showCom ? '<th class="l">Commodity</th>' : ''}<th class="l">Buy at</th><th class="l">Sell at</th><th>Load</th><th>Invest</th><th>Profit</th><th>Per SCU</th><th>ROI</th></tr></thead><tbody>
      ${routes.map((r, i) => `<tr class="mn-tr" data-com="${r.c.id}">
        <td class="tr-rank">${i + 1}</td>
        ${showCom ? `<th><b>${esc(r.c.name)}</b>${r.c.illegal ? ' <span class="tr-ill">Illegal</span>' : ''}<small class="b tr-code">${esc(r.c.code)}</small></th>` : ''}
        <td class="l">${termCell(r.a.t, r.a.price, r.a.upd)}<small class="b">${isEmpty(r.a) ? 'last reported' : known(r.a) != null ? `${n0(known(r.a))} SCU in stock${maxNote(r.a)}` : 'stock unknown'}${r.a.lvl ? ` · ${LEVEL[r.a.lvl].toLowerCase()}` : ''}</small></td>
        <td class="l">${termCell(r.b.t, r.b.price, r.b.upd)}<small class="b">${known(r.b) != null ? `buys ${n0(known(r.b))} SCU${maxNote(r.b)}` : 'demand unknown'}</small></td>
        <td><b>${n0(r.units)}</b> SCU<small class="b tr-lim">${LIM[r.by]}</small></td>
        <td>${kfmt(r.invest)}</td>
        <td class="tr-profit">+${kfmt(r.profit)}</td>
        <td>${n0(r.margin)}</td>
        <td>${Math.round(r.roi * 100)}%</td>
      </tr>`).join('')}
    </tbody></table></div>`;
  }
  const termCell = (t, price, upd) => `<span class="tr-term"><b>${esc(t.name)}</b> <span class="tr-px">${n0(price)}</span></span><small class="b">${esc([t.place !== t.name ? t.place : '', t.sys].filter(Boolean).join(' · '))} · ${ago(upd)} old</small>`;

  function paintRoutes() {
    const box = root.querySelector('#tr-routes');
    const routes = routesFor(IX.list);
    const best = routes[0];
    box.innerHTML = `${best ? `<div class="tr-best">
        <div><small>Best run for ${esc(n0(st.scu))} SCU${st.budget ? ` and ${kfmt(st.budget)} aUEC` : ''}</small>
          <b>${esc(best.c.name)}</b>: buy at <b>${esc(best.a.t.name)}</b> for ${n0(best.a.price)}, sell at <b>${esc(best.b.t.name)}</b> for ${n0(best.b.price)}</div>
        <div class="tr-best-n"><b>+${kfmt(best.profit)}</b><small>aUEC profit · ${n0(best.units)} SCU</small></div>
      </div>` : ''}
      <div class="mn-sec-h">Top runs <span class="count">${routes.length} shown · click one for that commodity's prices${routes.some((r) => r.unknown) ? ' · stock or demand not reported on some, check in game' : ''}</span></div>
      ${routeRows(routes)}`;
  }

  // ---- commodities ----
  function goodsHtml() {
    return `<div class="mn-body">
      <section class="panel mn-list-panel" style="--i:0">
        <div class="mn-filters">
          <input class="holo mn-search" type="search" data-q placeholder="Search ${IX.list.length} commodities…" value="${esc(st.q)}" autocomplete="off">
          <div class="mn-chips">${[['name', 'A–Z'], ['margin', 'Best margin'], ['sell', 'Sell price']].map(([k, l]) => `<button class="mn-chip ${st.lsort === k ? 'on' : ''}" data-lsort="${k}">${l}</button>`).join('')}</div>
        </div>
        <div class="mn-list" id="tr-list"></div>
      </section>
      <section class="panel mn-detail" id="tr-detail" style="--i:1"></section>
    </div>`;
  }

  function paintList() {
    const q = st.q.trim().toLowerCase();
    let list = IX.list.filter((c) => !q || `${c.name} ${c.code} ${c.kind}`.toLowerCase().includes(q));
    const top = (c) => (c.sells[0] ? c.sells[0].price : 0);
    if (st.lsort === 'margin') list = list.slice().sort((a, b) => (bestMargin(b) || -1) - (bestMargin(a) || -1));
    if (st.lsort === 'sell') list = list.slice().sort((a, b) => top(b) - top(a));
    if (st.com == null || !IX.C[st.com]) st.com = (list[0] || IX.list[0] || {}).id;
    root.querySelector('#tr-list').innerHTML = list.map((c) => {
      const m = bestMargin(c);
      return `<button class="mn-row ${c.id === st.com ? 'on' : ''}" data-pick="${c.id}">
        <span class="tr-code-b">${esc(c.code)}</span>
        <span class="mn-row-main"><b>${esc(c.name)}</b><small>${esc(c.kind)}${c.illegal ? ' · illegal' : ''} · ${c.buys.length} buy · ${c.sells.length} sell</small></span>
        <span class="mn-row-num">${st.lsort === 'sell' ? (top(c) ? `<b>${n0(top(c))}</b><small>best sell</small>` : '<small>—</small>') : m != null ? `<b>${m > 0 ? '+' : ''}${n0(m)}</b><small>best margin</small>` : `<small>${c.buys.length ? 'buy only' : 'sell only'}</small>`}</span>
      </button>`;
    }).join('') || '<div class="empty">Nothing found.</div>';
  }

  const TABS = [['overview', 'Overview'], ['buy', 'Where to buy'], ['sell', 'Where to sell'], ['sim', 'Simulate'], ['routes', 'Routes']];
  function paintGoods() {
    const box = root.querySelector('#tr-detail');
    const c = IX.C[st.com];
    if (!c) { box.innerHTML = '<div class="empty">Pick a commodity.</div>'; return; }
    ensureRanges(c);
    const sysF = (r) => st.tsys === 'all' || r.t.sys === st.tsys;
    const buys = c.buys.filter(sysF), sells = c.sells.filter(sysF);
    const head = `<div class="mn-ore-head"><span class="tr-code-b big">${esc(c.code)}</span>
      <div class="grow"><h2>${esc(c.name)}</h2><div class="mn-tags"><span class="mn-tag">${esc(c.kind)}</span>${c.illegal ? '<span class="mn-tag haz">Illegal: watch for scans</span>' : ''}</div></div>
      <div class="mn-price">${sells.length ? `<b>${n0(sells[0].price)}</b><small>best sell, aUEC / SCU</small>` : '<small>No one buys it here</small>'}</div></div>
      <div class="mn-tabs tr-subtabs">${TABS.map(([k, l]) => `<button class="mn-tab ${st.tab === k ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}
        <span class="grow"></span><select class="holo mn-sort" data-tsys><option value="all">All systems</option>${IX.systems.map((s) => `<option ${st.tsys === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></div>`;
    box.innerHTML = head + ({ overview, buy: buyTable, sell: sellTable, sim, routes: comRoutes }[st.tab] || overview)(c, buys, sells);
  }

  const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
  function overview(c, buys, sells) {
    const bp = buys.map((x) => x.price), sp = sells.map((x) => x.price);
    const card = (l, v, sub) => `<div><small>${l}</small><b>${v}</b>${sub ? `<span class="tr-sub">${sub}</span>` : ''}</div>`;
    const r = routesFor([c], 5);
    return `<div class="mn-stats">
        ${card('Cheapest buy', bp.length ? n0(bp[0]) : '—', buys[0] ? esc(buys[0].t.name) : '')}
        ${card('Average buy', bp.length ? n0(avg(bp)) : '—', `${buys.length} terminal${buys.length === 1 ? '' : 's'}`)}
        ${card('Best sell', sp.length ? n0(sp[0]) : '—', sells[0] ? esc(sells[0].t.name) : '')}
        ${card('Average sell', sp.length ? n0(avg(sp)) : '—', `${sells.length} terminal${sells.length === 1 ? '' : 's'}`)}
        ${card('Best margin', bp.length && sp.length ? `${sp[0] - bp[0] > 0 ? '+' : ''}${n0(sp[0] - bp[0])}` : '—', 'per SCU')}
        ${card(`Full ${esc(n0(st.scu))} SCU`, bp.length && sp.length ? `+${kfmt(Math.max(0, sp[0] - bp[0]) * st.scu)}` : '—', 'best case')}
      </div>
      <div class="mn-sec"><div class="mn-sec-h">Best runs for your ship <span class="count">${esc(st.ship || 'Custom')} · ${n0(st.scu)} SCU · planner settings</span></div>${routeRows(r, false)}</div>
      <div class="tr-two">
        <div class="mn-sec"><div class="mn-sec-h">Cheapest to buy</div>${miniList(buys.slice(0, 5), 'buy')}</div>
        <div class="mn-sec"><div class="mn-sec-h">Best to sell</div>${miniList(sells.slice(0, 5), 'sell')}</div>
      </div>`;
  }
  const miniList = (rows, kind) => rows.length ? rows.map((r) => `<div class="sy-shop"><span class="sy-shop-name"><b>${esc(r.t.name)}</b><small>${esc([r.t.place !== r.t.name ? r.t.place : '', r.t.sys].filter(Boolean).join(' · '))} · ${ago(r.upd)} old</small></span>
      <span class="sy-price"><b>${n0(r.price)}</b><small>${kind === 'buy' ? (known(r) != null ? `${n0(known(r))} SCU stock${maxNote(r)}` : 'stock ?') : (known(r) != null ? `buys ${n0(known(r))} SCU${maxNote(r)}` : 'demand ?')}</small></span></div>`).join('') : `<div class="mn-hint">No terminal ${kind === 'buy' ? 'sells' : 'buys'} it${st.tsys === 'all' ? '' : ' in ' + esc(st.tsys)}.</div>`;

  function locTable(rows, kind) {
    if (!rows.length) return `<div class="mn-hint">No terminal ${kind === 'buy' ? 'sells' : 'buys'} it${st.tsys === 'all' ? '' : ' in ' + esc(st.tsys)}.</div>`;
    const best = rows[0].price;
    const rg = (r, i) => { const g = rangeOf(r); return g && g[i] ? n0(g[i]) : '<span class="dim">—</span>'; };
    return `<div class="mn-tw"><table class="mn-table tr-table"><thead>
      <tr><th rowspan="2">Location</th><th rowspan="2" class="l">System</th><th colspan="4" class="tr-grp">${kind === 'buy' ? 'Stock you can buy, SCU' : 'Demand: SCU they\'ll buy'}</th>
        <th rowspan="2" class="l">${kind === 'buy' ? 'Stock level' : 'Their inventory'}</th><th rowspan="2">Price <small>last / avg</small></th><th rowspan="2">Containers</th><th rowspan="2">Updated</th></tr>
      <tr><th>Now</th><th>Avg</th><th>Min</th><th>Max</th></tr></thead><tbody>
      ${rows.map((r) => `<tr class="${fresh(r) ? '' : 'tr-old'}">
        <th>${esc(r.t.name)}<small class="b">${esc([r.t.place !== r.t.name ? r.t.place : r.t.orbit, r.t.faction].filter(Boolean).join(' · '))}</small></th><td class="l">${esc(r.t.sys)}</td>
        <td><b>${r.scu ? n0(r.scu) : '<span class="dim">0</span>'}</b></td><td>${n0(r.scuAvg)}</td><td>${rg(r, 0)}</td><td class="tr-max">${rg(r, 1)}</td>
        <td class="l">${kind === 'sell' ? `<span class="tr-inv">${n0(r.inv)} SCU</span>` : ''}${levelHtml(r.lvl, kind)}</td>
        <td><b class="${r.price === best ? 'tr-bestpx' : ''}">${n0(r.price)}</b> <small>/ ${n0(r.avg)}</small></td>
        <td><small>${esc(containers(r.cs))}</small></td><td><small>${ago(r.upd)}</small></td></tr>`).join('')}
    </tbody></table></div>`;
  }
  const containers = (cs) => { const a = String(cs || '').split(',').map(Number).filter((x) => x > 0); return a.length ? `${Math.min(...a)}–${Math.max(...a)} SCU` : '—'; };
  const rangeNote = (c) => (xPending.has(c.id) ? ' · fetching stock ranges…' : X[c.id] ? ` · min / max = lowest and highest UEX has had reported (${ago(X[c.id].at / 1000)} ago)` : '');
  const buyTable = (c, buys) => `<div class="mn-sec"><div class="mn-sec-h">Where to buy <span class="count">${buys.length} terminal${buys.length === 1 ? '' : 's'} · cheapest first${st.age ? ` · faded = older than ${st.age} days` : ''}${rangeNote(c)}</span></div>${locTable(buys, 'buy')}</div>`;
  const sellTable = (c, buys, sells) => `<div class="mn-sec"><div class="mn-sec-h">Where to sell <span class="count">${sells.length} terminal${sells.length === 1 ? '' : 's'} · best price first${st.age ? ` · faded = older than ${st.age} days` : ''}${rangeNote(c)}</span></div>${locTable(sells, 'sell')}</div>`;

  // Full-load simulation per vehicle, like UEX's: investment from the average,
  // cheapest and dearest buy price, profit from the average spread, the worst
  // (cheapest sell after the dearest buy) and the best (dearest sell after the
  // cheapest buy). Current prices at every terminal, not limited by stock.
  function sim(c, buys, sells) {
    const bp = buys.filter(fresh).map((x) => x.price), sp = sells.filter(fresh).map((x) => x.price);
    if (!bp.length || !sp.length) return `<div class="mn-hint" style="margin-top:14px">${!bp.length ? 'No terminal sells it' : 'No terminal buys it'}${st.tsys === 'all' ? '' : ' in ' + esc(st.tsys)} with recent prices, so there's nothing to simulate.</div>`;
    const bAvg = avg(bp), bMin = Math.min(...bp), bMax = Math.max(...bp), sAvg = avg(sp), sMin = Math.min(...sp), sMax = Math.max(...sp);
    const q = st.vq.trim().toLowerCase();
    const custom = !(D.v || []).some(([n]) => n === st.ship);
    const rows = [...(custom ? [[`Your cargo`, Number(st.scu) || 0, true]] : []), ...(D.v || []).map(([n, s]) => [n, s, n === st.ship])].filter(([n, , me]) => me || !q || n.toLowerCase().includes(q));
    const pc = (v) => `<td class="${v > 0 ? 'tr-pos' : v < 0 ? 'tr-neg' : ''}">${v > 0 ? '+' : ''}${kfmt(v)}</td>`;
    return `<div class="mn-sec"><div class="mn-sec-h">Full load per vehicle <span class="count">${bp.length} buy and ${sp.length} sell prices${st.tsys === 'all' ? '' : ' in ' + esc(st.tsys)} · ignores stock limits</span>
        <input class="holo tr-vq" type="search" data-vq placeholder="Find a ship…" value="${esc(st.vq)}"></div>
      <div class="tr-simkey"><span>Buy <b>${n0(bMin)}</b> – <b>${n0(bMax)}</b> (avg ${n0(bAvg)})</span><span>Sell <b>${n0(sMin)}</b> – <b>${n0(sMax)}</b> (avg ${n0(sAvg)})</span><span>aUEC per SCU</span></div>
      <div class="mn-tw"><table class="mn-table tr-table tr-sim"><thead>
        <tr><th rowspan="2">Vehicle</th><th rowspan="2">SCU</th><th colspan="3" class="tr-grp">Investment</th><th colspan="3" class="tr-grp">Profit</th></tr>
        <tr><th>Average</th><th>Minimum</th><th>Maximum</th><th>Average</th><th>Worst</th><th>Best</th></tr></thead><tbody>
        ${rows.map(([n, s, me]) => `<tr class="${me ? 'tr-me' : ''}" ${me ? '' : `data-useship="${esc(n)}"`}><th>${esc(n)}${me ? ' <span class="tr-you">your ship</span>' : ''}</th><td>${n0(s)}</td>
          <td>${kfmt(s * bAvg)}</td><td>${kfmt(s * bMin)}</td><td>${kfmt(s * bMax)}</td>
          ${pc(s * (sAvg - bAvg))}${pc(s * (sMin - bMax))}${pc(s * (sMax - bMin))}</tr>`).join('')}
      </tbody></table></div>
      <div class="mn-hint" style="margin-top:8px">Click a ship to use it in the planner.</div></div>`;
  }

  const comRoutes = (c) => `<div class="mn-sec"><div class="mn-sec-h">Routes <span class="count">${esc(st.ship || 'Custom')} · ${n0(st.scu)} SCU · uses the planner's filters</span></div>${routeRows(routesFor([c], 40), false)}</div>`;

  // ---- events ----
  function setShip(name) {
    const s = (D.v || []).find(([n]) => n === name);
    st.ship = s ? s[0] : '';
    if (s) st.scu = s[1];
    save();
  }
  function onClick(e) {
    const t = e.target.closest('[data-mode],[data-refresh],[data-tog],[data-sort],[data-lsort],[data-pick],[data-tab],[data-com],[data-useship],[data-setship]');
    if (!t || !root.contains(t)) return;
    if (t.dataset.mode) { st.mode = t.dataset.mode; save(); paint(); }
    else if (t.hasAttribute('data-refresh')) refresh(true);
    else if (t.dataset.tog) { st[t.dataset.tog] = !st[t.dataset.tog]; save(); paint(); }
    else if (t.dataset.sort) { st.sort = t.dataset.sort; save(); paint(); }
    else if (t.dataset.lsort) { st.lsort = t.dataset.lsort; save(); paintList(); }
    else if (t.dataset.pick) { st.com = +t.dataset.pick; save(); paintList(); paintGoods(); }
    else if (t.dataset.tab) { st.tab = t.dataset.tab; save(); paintGoods(); }
    else if (t.dataset.setship != null) pickShip(t.dataset.setship);
    else if (t.dataset.useship) { setShip(t.dataset.useship); paintGoods(); UI.toast('Ship set', `${st.ship}: ${n0(st.scu)} SCU`); }
    else if (t.dataset.com) { st.com = +t.dataset.com; st.mode = 'goods'; if (st.tab === 'overview' || st.tab === 'routes') st.tab = 'overview'; save(); paint(); }
  }
  let qT = 0;
  function onInput(e) {
    const t = e.target;
    if (t.matches('[data-q]')) { st.q = t.value; paintList(); }
    else if (t.matches('[data-shipq]')) shipMenu(t, true);
    else if (t.matches('[data-vq]')) {
      st.vq = t.value;
      clearTimeout(qT);
      qT = setTimeout(() => { const pos = t.selectionStart; paintGoods(); const n = root.querySelector('[data-vq]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } }, 150);
    }
  }
  function onChange(e) {
    const t = e.target;
    if (t.matches('[data-num]')) {
      const v = Math.max(0, Math.round(Number(t.value) || 0));
      st[t.dataset.num] = t.dataset.num === 'scu' ? Math.max(1, v) : v;
      if (t.dataset.num === 'scu') { const s = (D.v || []).find(([n]) => n === st.ship); if (!s || s[1] !== st.scu) st.ship = ''; }
      save(); paint();
    }
    else if (t.matches('[data-opt]')) { const k = t.dataset.opt; st[k] = k === 'age' ? +t.value : t.value; save(); paint(); }
    else if (t.matches('[data-tsys]')) { st.tsys = t.value; save(); paintGoods(); }
  }

  // the dashboard's Trade route widget: the best run with the planner's current filters
  function topRun() { if (!D) loadData(); if (!IX) return null; const r = routesFor(IX.list, 1)[0]; return r ? { com: r.c.name, from: r.a.t.name, fromSys: r.a.t.sys, to: r.b.t.name, toSys: r.b.t.sys, margin: r.margin, units: r.units, profit: r.profit, id: r.c.id } : null; }
  return { render, topRun };
})();
