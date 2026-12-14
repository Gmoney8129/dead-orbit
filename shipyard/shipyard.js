// Ship Shops: where to buy or rent every Star Citizen ship and ground vehicle.
// Data: shared/ship-shops.js (erkul.games, shop prices from UEX).
Views.shipyard = (() => {
  const { esc, icons } = UI;
  const D = window.SC_SHOPS || { terminals: {}, ships: [] };
  const n0 = (v) => Number(v || 0).toLocaleString();
  const SHIPS = D.ships.map(([name, maker, type, role, career, size, crew, cargo, buy, rent]) => ({ name, maker, type, role, career, size, crew, cargo, buy, rent }));

  let root = null;
  const st = { q: '', shops: 'in', mode: 'buy', sort: 'name', type: 'all', ship: null };

  const price = (s) => (st.mode === 'buy' ? s.buy : s.rent)[0];
  const shop = (id) => D.terminals[id] || ['Shop', '', ''];

  function render(el, params = {}) {
    root = el;
    if (params.ship) { st.ship = params.ship; st.q = ''; st.shops = 'all'; }
    root.innerHTML = `
      <div class="shipyard">
        <div class="view-head">
          <div><h1>Ship Shops</h1><div class="sub">Where to buy or rent any ship · Star Citizen ${esc(String(D.version || '').replace(/-LIVE.*$/i, ''))}</div></div>
          <span class="grow"></span>${DataSync.button('ships')}
        </div>
        <div class="mn-body">
          <section class="panel mn-list-panel" style="--i:0">
            <div class="mn-filters">
              <input class="holo mn-search" type="search" placeholder="Search ${SHIPS.length} ships: name, maker, role…" value="${esc(st.q)}" autocomplete="off">
              <div class="mn-chips" id="sy-chips"></div>
            </div>
            <div class="mn-count" id="sy-count"></div>
            <div class="mn-list" id="sy-list"></div>
          </section>
          <section class="panel mn-detail" id="sy-detail" style="--i:1"></section>
        </div>
        <div class="mn-credit">Ship list and shop prices: <b>erkul.games</b> (prices from UEX), dated ${esc(String(D.updated || '').slice(0, 10))}. Shops restock and prices change in game.</div>
      </div>`;
    const s = root.querySelector('.mn-search');
    s.addEventListener('input', () => { st.q = s.value; paintList(); });
    root.querySelector('#sy-chips').addEventListener('click', (e) => {
      const b = e.target.closest('[data-k]');
      if (!b) return;
      st[b.dataset.k] = b.dataset.v;
      paintList();
    });
    root.querySelector('#sy-list').addEventListener('click', (e) => {
      const b = e.target.closest('[data-ship]');
      if (!b) return;
      st.ship = b.dataset.ship;
      root.querySelectorAll('.mn-row').forEach((r) => r.classList.toggle('on', r.dataset.ship === st.ship));
      paintShip();
      if (matchMedia('(max-width: 760px)').matches) root.querySelector('#sy-detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    root.querySelector('#sy-detail').addEventListener('click', (e) => {
      const r = e.target.closest('[data-req-ship]');
      if (r) App.go('requests', { prefill: { title: r.dataset.reqShip, kind: 'ship' } });
    });
    paintList();
  }

  function chips() {
    const c = (k, v, l) => `<button class="mn-chip ${st[k] === v ? 'on' : ''}" data-k="${k}" data-v="${v}">${l}</button>`;
    return [c('shops', 'in', 'In shops'), c('shops', 'all', 'All'), '<span class="sy-sep"></span>', c('mode', 'buy', 'Buy'), c('mode', 'rent', 'Rent'),
      '<span class="sy-sep"></span>', c('type', 'all', 'Any'), c('type', 'ship', 'Ships'), c('type', 'ground', 'Ground'),
      '<span class="sy-sep"></span>', c('sort', 'name', 'A–Z'), c('sort', 'cheap', 'Cheapest'), c('sort', 'dear', 'Priciest')].join('');
  }

  function filtered() {
    const q = st.q.trim().toLowerCase();
    let list = SHIPS.filter((s) => {
      if (st.type !== 'all' && s.type !== st.type) return false;
      if (st.shops === 'in' && !(st.mode === 'buy' ? s.buy : s.rent).length) return false;
      return !q || `${s.name} ${s.maker} ${s.role} ${s.career}`.toLowerCase().includes(q);
    });
    if (st.sort !== 'name') {
      const p = (s) => (price(s) ? price(s)[1] : st.sort === 'cheap' ? Infinity : -1);
      list = list.slice().sort((a, b) => (st.sort === 'cheap' ? p(a) - p(b) : p(b) - p(a)) || a.name.localeCompare(b.name));
    }
    return list;
  }

  function paintList() {
    root.querySelector('#sy-chips').innerHTML = chips();
    const list = filtered();
    if (!st.ship || !list.find((s) => s.name === st.ship)) st.ship = (list[0] || SHIPS.find((s) => s.name === st.ship) || SHIPS[0] || {}).name;
    root.querySelector('#sy-count').textContent = `${list.length} ${list.length === 1 ? 'vehicle' : 'vehicles'}${st.shops === 'in' ? ` you can ${st.mode}` : ''}`;
    root.querySelector('#sy-list').innerHTML = list.length ? list.map((s) => {
      const p = price(s);
      const where = p ? shop(p[0]) : null;
      return `<button class="mn-row ${s.name === st.ship ? 'on' : ''}" data-ship="${esc(s.name)}">
        <span class="sy-ico">${s.type === 'ground' ? icons.supplies : icons.launch}</span>
        <span class="mn-row-main"><b>${esc(s.name)}</b><small>${esc(s.maker)}${s.role ? ' · ' + esc(s.role) : ''}</small></span>
        <span class="mn-row-num">${p ? `<b>${n0(p[1])}</b><small>${esc(where[1] || where[0])}</small>` : `<small>${st.mode === 'buy' ? 'not in shops' : 'no rentals'}</small>`}</span>
      </button>`;
    }).join('') : '<div class="empty"><span class="orb">Nothing found</span>Try another name or show All.</div>';
    paintShip();
  }

  function shopRows(list, unit) {
    const best = list.length ? list[0][1] : 0;
    return list.map(([id, p]) => {
      const [name, where, sys] = shop(id);
      return `<div class="sy-shop"><span class="sy-shop-name"><b>${esc(name)}</b><small>${esc(where)}${sys ? ` · ${esc(sys)}` : ''}</small></span>
        <span class="sy-price ${p === best ? 'best' : ''}"><b>${n0(p)}</b><small>${unit}</small></span></div>`;
    }).join('');
  }

  function paintShip() {
    const box = root.querySelector('#sy-detail');
    const s = SHIPS.find((x) => x.name === st.ship);
    if (!s) { box.innerHTML = '<div class="empty">Pick a ship.</div>'; return; }
    box.innerHTML = `
      <div class="mn-ore-head"><span class="sy-ico big">${s.type === 'ground' ? icons.supplies : icons.launch}</span>
        <div class="grow"><h2>${esc(s.name)}</h2><div class="mn-tags"><span class="mn-tag">${esc(s.maker)}</span>${s.career ? `<span class="mn-tag">${esc(s.career)}</span>` : ''}${s.type === 'ground' ? '<span class="mn-tag">Ground vehicle</span>' : ''}</div></div>
        <div class="mn-price">${s.buy.length ? `<b>${n0(s.buy[0][1])}</b><small>aUEC to buy</small>` : '<small>Not sold for aUEC</small>'}</div>
      </div>
      <div class="mn-stats">
        ${s.role ? `<div><small>Role</small><b>${esc(s.role)}</b></div>` : ''}
        ${s.size ? `<div><small>Size</small><b>S${s.size}</b></div>` : ''}
        <div><small>Crew</small><b>${s.crew || 1}</b></div>
        <div><small>Cargo</small><b>${n0(s.cargo)} SCU</b></div>
      </div>
      <div class="mn-sec"><div class="mn-sec-h">Buy <span class="count">${s.buy.length ? `${s.buy.length} shop${s.buy.length === 1 ? '' : 's'} · cheapest first` : ''}</span></div>
        ${s.buy.length ? shopRows(s.buy, 'aUEC') : '<div class="mn-hint">No shop sells it for aUEC right now. It may be pledge-only, a reward, or not in this patch.</div>'}</div>
      <div class="mn-sec"><div class="mn-sec-h">Rent <span class="count">${s.rent.length ? `${s.rent.length} shop${s.rent.length === 1 ? '' : 's'} · cheapest first` : ''}</span></div>
        ${s.rent.length ? shopRows(s.rent, 'aUEC rent') : '<div class="mn-hint">No rental counters list it.</div>'}</div>
      ${App.can('requests') ? `<div class="mn-actions"><button class="btn-secondary" data-req-ship="${esc(s.name)}">${icons.requests} Ask the crew for a ${esc(s.name)}</button></div>` : ''}`;
  }

  return { render };
})();
