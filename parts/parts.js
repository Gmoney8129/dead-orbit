// Component Finder: every Star Citizen ship component (weapons, shields, coolers,
// power plants, quantum drives, missiles, paints…), its key stats, and every shop
// that sells it with the price. Data: shared/components-data.js (erkul.games
// Component Finder, shop prices from UEX).
Views.parts = (() => {
  const { esc, icons } = UI;
  const D = window.SC_PARTS || { cats: [], terminals: {}, parts: [] };
  const n0 = (v) => Number(v || 0).toLocaleString();
  const LIMIT = 250; // rows drawn at once; search narrows it
  const PARTS = D.parts.map(([name, cat, type, size, grade, cls, maker, stats, buy, rent], id) => ({
    id, name, cat: D.cats[cat] || '', type, size, grade, cls, maker, stats, buy, rent,
    systems: [...new Set([...buy, ...rent].map(([t]) => (D.terminals[t] || [])[2]).filter(Boolean))],
    text: `${name} ${D.cats[cat] || ''} ${type} ${maker} ${cls} ${size != null ? 's' + size : ''}`.toLowerCase(),
  }));
  const SIZES = [...new Set(PARTS.map((p) => p.size).filter((s) => s != null))].sort((a, b) => a - b);
  const SYSTEMS = [...new Set(Object.values(D.terminals).map((t) => t[2]).filter(Boolean))].sort();

  let root = null;
  const st = { q: '', shops: 'in', sort: 'name', cat: 'all', size: 'all', grade: 'all', sys: 'all', part: null };
  const shop = (id) => D.terminals[id] || ['Shop', '', ''];
  // Shops for the chosen system (or all), cheapest first.
  const where = (list) => (st.sys === 'all' ? list : list.filter(([t]) => shop(t)[2] === st.sys));
  const cheapest = (p) => where(p.buy)[0];

  function render(el, params = {}) {
    root = el;
    if (params.q != null) { st.q = params.q; st.cat = 'all'; st.shops = 'all'; }
    // From the app-wide search: show that component, list narrowed to its name.
    if (params.part != null && PARTS[params.part]) Object.assign(st, { part: +params.part, q: PARTS[params.part].name, cat: 'all', shops: 'all', size: 'all', grade: 'all', sys: 'all' });
    root.innerHTML = `
      <div class="parts">
        <div class="view-head">
          <div><h1>Component Finder</h1><div class="sub">Every ship component, where to buy it and what it costs · Star Citizen ${esc(String(D.version || '').replace(/-LIVE.*$/i, ''))}</div></div>
          <span class="grow"></span>${DataSync.button('parts')}
        </div>
        <div class="mn-body">
          <section class="panel mn-list-panel" style="--i:0">
            <div class="mn-filters">
              <input class="holo mn-search" type="search" placeholder="Search ${n0(PARTS.length)} components, makers, types…" value="${esc(st.q)}" autocomplete="off">
              <div class="mn-chips" id="pt-top"></div>
              <div class="mn-chips pt-cats" id="pt-cats"></div>
              <div class="mn-chips">
                <select class="holo mn-sort pt-sel" id="pt-size"><option value="all">Any size</option>${SIZES.map((s) => `<option value="${s}" ${String(st.size) === String(s) ? 'selected' : ''}>Size ${s}</option>`).join('')}</select>
                <select class="holo mn-sort pt-sel" id="pt-grade"><option value="all">Any grade</option>${['A', 'B', 'C', 'D'].map((g) => `<option ${st.grade === g ? 'selected' : ''}>${g}</option>`).join('')}</select>
                <select class="holo mn-sort pt-sel" id="pt-sys"><option value="all">Any system</option>${SYSTEMS.map((s) => `<option ${st.sys === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
              </div>
            </div>
            <div class="mn-count" id="pt-count"></div>
            <div class="mn-list" id="pt-list"></div>
          </section>
          <section class="panel mn-detail" id="pt-detail" style="--i:1"></section>
        </div>
        <div class="mn-credit">Component list and shop prices: <b>erkul.games</b> Component Finder (prices from UEX), dated ${esc(String(D.updated || '').slice(0, 10))}. Shops restock and prices change in game.</div>
      </div>`;
    const s = root.querySelector('.mn-search');
    s.addEventListener('input', () => { st.q = s.value; paintList(); });
    root.querySelector('.mn-filters').addEventListener('click', (e) => {
      const b = e.target.closest('[data-k]');
      if (!b) return;
      st[b.dataset.k] = b.dataset.v;
      paintList();
    });
    for (const [id, k] of [['#pt-size', 'size'], ['#pt-grade', 'grade'], ['#pt-sys', 'sys']]) {
      root.querySelector(id).addEventListener('change', (e) => { st[k] = e.target.value; paintList(); });
    }
    root.querySelector('#pt-list').addEventListener('click', (e) => {
      const b = e.target.closest('[data-part]');
      if (!b) return;
      st.part = Number(b.dataset.part);
      root.querySelectorAll('.mn-row').forEach((r) => r.classList.toggle('on', Number(r.dataset.part) === st.part));
      paintPart();
      if (matchMedia('(max-width: 760px)').matches) root.querySelector('#pt-detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    root.querySelector('#pt-detail').addEventListener('click', (e) => {
      const r = e.target.closest('[data-req-part]');
      if (r) App.go('requests', { prefill: { title: r.dataset.reqPart.slice(0, 60), kind: 'item' } });
    });
    paintList();
  }

  function base() {
    const words = st.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return PARTS.filter((p) => (st.shops === 'all' || where(p.buy).length || where(p.rent).length)
      && (st.size === 'all' || String(p.size) === String(st.size))
      && (st.grade === 'all' || p.grade === st.grade)
      && words.every((w) => p.text.includes(w)));
  }

  function filtered(list) {
    let out = st.cat === 'all' ? list : list.filter((p) => p.cat === st.cat);
    if (st.sort !== 'name') {
      const pr = (p) => (cheapest(p) ? cheapest(p)[1] : st.sort === 'cheap' ? Infinity : -1);
      out = out.slice().sort((a, b) => (st.sort === 'cheap' ? pr(a) - pr(b) : pr(b) - pr(a)) || a.name.localeCompare(b.name));
    }
    return out;
  }

  function paintList() {
    const c = (k, v, l, n) => `<button class="mn-chip ${st[k] === v ? 'on' : ''}" data-k="${k}" data-v="${esc(v)}">${l}${n != null ? ` <small>${n}</small>` : ''}</button>`;
    root.querySelector('#pt-top').innerHTML = [c('shops', 'in', 'In shops'), c('shops', 'all', 'All'), '<span class="sy-sep"></span>',
      c('sort', 'name', 'A–Z'), c('sort', 'cheap', 'Cheapest'), c('sort', 'dear', 'Priciest')].join('');
    const pool = base();
    const count = (cat) => pool.filter((p) => p.cat === cat).length;
    root.querySelector('#pt-cats').innerHTML = [c('cat', 'all', 'All', pool.length), ...D.cats.filter((x) => count(x) || st.cat === x).map((x) => c('cat', x, esc(x), count(x)))].join('');
    const list = filtered(pool);
    if (st.part == null || !list.some((p) => p.id === st.part)) st.part = list.length ? list[0].id : st.part;
    root.querySelector('#pt-count').textContent = list.length > LIMIT ? `Showing ${LIMIT} of ${n0(list.length)}: search or filter to narrow it down` : `${n0(list.length)} component${list.length === 1 ? '' : 's'}`;
    root.querySelector('#pt-list').innerHTML = list.length ? list.slice(0, LIMIT).map((p) => {
      const best = cheapest(p);
      const at = best ? shop(best[0]) : null;
      const shops = where(p.buy).length;
      return `<button class="mn-row ${p.id === st.part ? 'on' : ''}" data-part="${p.id}">
        <span class="pt-size">${p.size != null ? `S${p.size}` : '–'}</span>
        <span class="mn-row-main"><b>${esc(p.name)}</b><small>${[p.maker, p.type, p.grade && `Grade ${p.grade}`].filter(Boolean).map(esc).join(' · ')}</small></span>
        <span class="mn-row-num">${best ? `<b>${n0(best[1])}</b><small>${esc((at[1] || at[0]).split(",")[0])}${shops > 1 ? ` · ${shops} shops` : ''}</small>` : `<small>${where(p.rent).length ? 'rent only' : 'not in shops'}</small>`}</span>
      </button>`;
    }).join('') : '<div class="empty"><span class="orb">Nothing found</span>Try another name or clear the filters.</div>';
    paintPart();
  }

  function shopRows(list, unit) {
    const best = list.length ? list[0][1] : 0;
    return list.map(([id, p]) => {
      const [name, at, sys] = shop(id);
      return `<div class="sy-shop"><span class="sy-shop-name"><b>${esc(name)}</b><small>${esc(at)}${sys ? ` · ${esc(sys)}` : ''}</small></span>
        <span class="sy-price ${p === best ? 'best' : ''}"><b>${n0(p)}</b><small>${unit}</small></span></div>`;
    }).join('');
  }

  function paintPart() {
    const box = root.querySelector('#pt-detail');
    const p = PARTS.find((x) => x.id === st.part);
    if (!p) { box.innerHTML = '<div class="empty">Pick a component.</div>'; return; }
    const buy = where(p.buy), rent = where(p.rent);
    const sysNote = st.sys === 'all' ? '' : ` in ${esc(st.sys)}`;
    const elsewhere = st.sys !== 'all' && !buy.length && p.buy.length;
    box.innerHTML = `
      <div class="mn-ore-head"><span class="pt-size big">${p.size != null ? `S${p.size}` : '–'}</span>
        <div class="grow"><h2>${esc(p.name)}</h2><div class="mn-tags">
          <span class="mn-tag">${esc(p.cat)}</span>${p.type && p.type !== p.cat ? `<span class="mn-tag">${esc(p.type)}</span>` : ''}${p.grade ? `<span class="mn-tag">Grade ${esc(p.grade)}</span>` : ''}${p.cls ? `<span class="mn-tag">${esc(p.cls)}</span>` : ''}${p.maker ? `<span class="mn-tag">${esc(p.maker)}</span>` : ''}
        </div></div>
        <div class="mn-price">${buy.length ? `<b>${n0(buy[0][1])}</b><small>aUEC, cheapest${sysNote}</small>` : '<small>Not sold for aUEC' + sysNote + '</small>'}</div>
      </div>
      ${p.stats.length ? `<div class="mn-stats">${p.stats.map(([l, v]) => `<div><small>${esc(l)}</small><b>${esc(v)}</b></div>`).join('')}</div>` : ''}
      <div class="mn-sec"><div class="mn-sec-h">Where to buy <span class="count">${buy.length ? `${buy.length} shop${buy.length === 1 ? '' : 's'}${sysNote} · cheapest first` : ''}</span></div>
        ${buy.length ? shopRows(buy, 'aUEC') : elsewhere ? `<div class="mn-hint">No shop${sysNote} sells it. ${p.buy.length} shop${p.buy.length === 1 ? '' : 's'} in ${esc(p.systems.join(', '))} do${p.buy.length === 1 ? 'es' : ''}: set the system filter to Any.</div>` : '<div class="mn-hint">No shop sells it for aUEC right now. It may come with a ship, be a reward, or not be in this patch.</div>'}</div>
      ${rent.length ? `<div class="mn-sec"><div class="mn-sec-h">Rent <span class="count">${rent.length} shop${rent.length === 1 ? '' : 's'}</span></div>${shopRows(rent, 'aUEC rent')}</div>` : ''}
      ${App.can('requests') ? `<div class="mn-actions"><button class="btn-secondary" data-req-part="${esc(p.name)}">${icons.requests} Ask the crew for a ${esc(p.name)}</button></div>` : ''}`;
  }

  return { render };
})();
