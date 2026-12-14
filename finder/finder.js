// Find It: every Star Citizen item UEX lists (armor, clothing, personal weapons and
// attachments, gadgets, medical, food, decorations, ship parts…), every shop that
// sells or buys it and the price, what else each shop sells, and a shopping list that
// plans the fewest stops (or the cheapest buys). Loot and drop spots open the Citizen
// Starter Guide item finder for that item. Data: shared/item-data.js (UEX).
Views.finder = (() => {
  const { esc, icons } = UI;
  const D = window.SC_ITEMS || { sec: [], cats: [], t: {}, i: [] };
  const n0 = (v) => Number(v || 0).toLocaleString();
  const LIMIT = 250; // rows drawn at once; search narrows it
  const LOOT = 'https://quattrobaje3na-png.github.io/Star-Citizen-Loot-Item-Finder-Weapon-Armor-Drop-Rates/';
  const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/["“”'’]/g, '').replace(/[^a-z0-9.+]+/g, ' ').trim();

  const ITEMS = D.i.map(([name, cat, maker, size, slug, buy, sell], id) => {
    const c = D.cats[cat] || ['', 0];
    return {
      id, name, cat: c[0], sec: D.sec[c[1]] || '', maker, size, slug, buy, sell,
      text: norm(`${name} ${c[0]} ${D.sec[c[1]] || ''} ${maker} ${size ? 's' + size + ' size ' + size : ''}`),
      tight: norm(name).replace(/ /g, ''),
      // a game-file name ("@item_Name_…") no shop sells: kept for its id, never listed
      junk: /^@|_\w*_/.test(name) && !buy.length && !sell.length,
    };
  });
  const bySlug = new Map(ITEMS.map((x) => [x.slug, x]));
  // shop id -> [[item id, price]] (what it sells), cheapest first
  const atShop = new Map();
  for (const it of ITEMS) for (const [t, p] of it.buy) { if (!atShop.has(t)) atShop.set(t, []); atShop.get(t).push([it.id, p]); }
  const SYSTEMS = [...new Set(Object.values(D.t).map((t) => t[2]).filter(Boolean))].sort();

  let root = null;
  const st = { q: '', shops: 'in', sort: 'name', sec: 'all', cat: 'all', sys: 'all', item: null, shop: null, mode: 'item', plan: 'stops' };
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch { return d; } };
  let list = load('finder.list', []).filter((s) => bySlug.has(s)); // slugs on the shopping list
  const saveList = () => { try { localStorage.setItem('finder.list', JSON.stringify(list)); } catch {} };
  try { const s = localStorage.getItem('finder.sys'); if (s && (s === 'all' || SYSTEMS.includes(s))) st.sys = s; } catch {}

  const shop = (id) => D.t[id] || ['Shop', '', '', ''];
  const shopLine = (id) => { const [, place, sys, planet] = shop(id); return [place, planet && planet !== place ? planet : '', sys].filter(Boolean).join(' · '); };
  const inSys = (t) => st.sys === 'all' || shop(t)[2] === st.sys;
  const where = (rows) => rows.filter(([t]) => inSys(t));
  const cheapest = (it) => where(it.buy)[0];
  const open = (url) => {
    if (App.S.boot && App.S.boot.platform === 'web') window.open(url, '_blank', 'noopener');
    else App.call('app.openUrl', url).catch(() => {});
  };
  const lootUrl = (it) => `${LOOT}#q/${encodeURIComponent(it.name)}`;
  const uexUrl = (it) => `https://uexcorp.space/items/info?name=${encodeURIComponent(it.slug)}`;

  function render(el, params = {}) {
    root = el;
    if (params.q != null) Object.assign(st, { q: String(params.q), sec: 'all', cat: 'all', shops: 'all', mode: 'item', item: null });
    if (params.item != null && ITEMS[params.item]) Object.assign(st, { item: +params.item, q: ITEMS[params.item].name, sec: 'all', cat: 'all', shops: 'all', mode: 'item' });
    if (params.list) st.mode = 'list';
    const secCount = (s) => ITEMS.filter((x) => x.sec === s).length;
    root.innerHTML = `
      <div class="finder">
        <div class="view-head">
          <div><h1>Find It</h1><div class="sub">Where to buy any item, what it costs, what else that shop sells, and where it drops · Star Citizen ${esc(D.ver || '')}</div></div>
          <span class="grow"></span>
          <button class="btn-secondary fd-listbtn" id="fd-listbtn">${icons.supplies}<span>Shopping list</span><b id="fd-listn">${list.length || ''}</b></button>
          ${DataSync.button('finder')}
        </div>
        <div class="mn-body">
          <section class="panel mn-list-panel" style="--i:0">
            <div class="mn-filters">
              <input class="holo mn-search" type="search" placeholder="Search ${n0(ITEMS.filter((x) => !x.junk).length)} items: helmet, P4-AR, medpen, Pembroke…" value="${esc(st.q)}" autocomplete="off">
              <div class="mn-chips" id="fd-top"></div>
              <div class="mn-chips">
                <select class="holo mn-sort fd-sel" id="fd-sec"><option value="all">Every kind</option>${D.sec.filter(secCount).map((s) => `<option ${st.sec === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
                <select class="holo mn-sort fd-sel" id="fd-cat"></select>
                <select class="holo mn-sort fd-sel" id="fd-sys" title="The system you are in: shops there come first"><option value="all">Any system</option>${SYSTEMS.map((s) => `<option ${st.sys === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
              </div>
            </div>
            <div class="mn-count" id="fd-count"></div>
            <div class="mn-list" id="fd-list"></div>
          </section>
          <section class="panel mn-detail" id="fd-detail" style="--i:1"></section>
        </div>
        <div class="mn-credit">Items and shop prices: <b>UEX</b> (uexcorp.space), dated ${esc(new Date(D.at || 0).toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' }))}. Loot and drop spots: <b>Citizen Starter Guide</b> item finder (opens in your browser). Shops restock and prices change in game.</div>
      </div>`;
    const s = root.querySelector('.mn-search');
    s.addEventListener('input', () => { st.q = s.value; if (st.mode !== 'item') st.mode = 'item'; paintList(); });
    root.querySelector('#fd-top').addEventListener('click', (e) => {
      const b = e.target.closest('[data-k]');
      if (!b) return;
      st[b.dataset.k] = b.dataset.v;
      paintList();
    });
    root.querySelector('#fd-sec').addEventListener('change', (e) => { st.sec = e.target.value; st.cat = 'all'; paintList(); });
    root.querySelector('#fd-cat').addEventListener('change', (e) => { st.cat = e.target.value; paintList(); });
    root.querySelector('#fd-sys').addEventListener('change', (e) => { st.sys = e.target.value; try { localStorage.setItem('finder.sys', st.sys); } catch {} paintList(); });
    root.querySelector('#fd-listbtn').addEventListener('click', () => { st.mode = st.mode === 'list' ? 'item' : 'list'; paintDetail(); });
    root.querySelector('#fd-list').addEventListener('click', (e) => {
      const b = e.target.closest('[data-item]');
      if (!b) return;
      pick(Number(b.dataset.item));
    });
    root.querySelector('#fd-detail').addEventListener('click', onDetail);
    paintList();
  }

  function pick(id, scroll = true) {
    st.item = id; st.mode = 'item';
    root.querySelectorAll('#fd-list .mn-row').forEach((r) => r.classList.toggle('on', Number(r.dataset.item) === id));
    paintDetail();
    root.querySelector('#fd-detail').scrollTop = 0;
    if (scroll && matchMedia('(max-width: 760px)').matches) root.querySelector('#fd-detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // Every word must be in the item's text; a word typed without its dash ("p4ar") also counts.
  function matches(it, words, tight) {
    if (tight.length >= 3 && it.tight.startsWith(tight)) return true;
    return words.every((w) => it.text.includes(w));
  }
  function base() {
    const q = norm(st.q), words = q.split(' ').filter(Boolean), tight = q.replace(/ /g, '');
    return ITEMS.filter((it) => !it.junk && (st.shops === 'all' || where(it.buy).length)
      && (st.sec === 'all' || it.sec === st.sec)
      && (!q || matches(it, words, tight)));
  }
  function sorted(pool) {
    let out = st.cat === 'all' ? pool : pool.filter((x) => x.cat === st.cat);
    const q = norm(st.q);
    if (st.sort !== 'name') {
      const pr = (x) => (cheapest(x) ? cheapest(x)[1] : st.sort === 'cheap' ? Infinity : -1);
      out = out.slice().sort((a, b) => (st.sort === 'cheap' ? pr(a) - pr(b) : pr(b) - pr(a)) || a.name.localeCompare(b.name));
    } else if (q) {
      // Exact name first, then names that start with what was typed.
      const rank = (x) => { const n = norm(x.name); return n === q ? 0 : n.startsWith(q) || x.tight.startsWith(q.replace(/ /g, '')) ? 1 : 2; };
      out = out.slice().sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
    }
    return out;
  }

  // How many items match the search but are sold only outside the chosen system.
  function elsewhere() {
    if (st.sys === 'all' || st.shops === 'all') return 0;
    const keep = st.sys; st.sys = 'all';
    const n = sorted(base()).length;
    st.sys = keep;
    return n;
  }

  function paintList() {
    const c = (k, v, l) => `<button class="mn-chip ${st[k] === v ? 'on' : ''}" data-k="${k}" data-v="${esc(v)}">${l}</button>`;
    root.querySelector('#fd-top').innerHTML = [c('shops', 'in', 'In shops'), c('shops', 'all', 'All items'), '<span class="sy-sep"></span>',
      c('sort', 'name', 'A–Z'), c('sort', 'cheap', 'Cheapest'), c('sort', 'dear', 'Priciest')].join('');
    const pool = base();
    const cats = D.cats.map((x) => x[0]).filter((x, k) => (st.sec === 'all' || D.sec[D.cats[k][1]] === st.sec));
    const count = (cat) => pool.filter((x) => x.cat === cat).length;
    if (st.cat !== 'all' && !cats.includes(st.cat)) st.cat = 'all';
    root.querySelector('#fd-cat').innerHTML = `<option value="all">Any category (${n0(pool.length)})</option>` +
      cats.filter((x) => count(x) || st.cat === x).map((x) => `<option value="${esc(x)}" ${st.cat === x ? 'selected' : ''}>${esc(x)} (${count(x)})</option>`).join('');
    const rows = sorted(pool);
    if (st.item == null || !rows.some((x) => x.id === st.item)) st.item = rows.length ? rows[0].id : st.item;
    root.querySelector('#fd-count').textContent = rows.length > LIMIT ? `Showing ${LIMIT} of ${n0(rows.length)}: search or filter to narrow it down` : `${n0(rows.length)} item${rows.length === 1 ? '' : 's'}`;
    root.querySelector('#fd-list').innerHTML = rows.length ? rows.slice(0, LIMIT).map((it) => {
      const best = cheapest(it);
      const n = where(it.buy).length;
      return `<button class="mn-row ${it.id === st.item ? 'on' : ''}" data-item="${it.id}">
        <span class="mn-row-main"><b>${esc(it.name)}</b><small>${[it.cat, it.maker, it.size && 'S' + it.size].filter(Boolean).map(esc).join(' · ')}</small></span>
        <span class="mn-row-num">${best ? `<b>${n0(best[1])}</b><small>${esc(shop(best[0])[1] || shop(best[0])[0])}${n > 1 ? ` · ${n} shops` : ''}</small>` : `<small>${it.buy.length ? 'other systems' : 'not in shops'}</small>`}</span>
      </button>`;
    }).join('') : `<div class="empty"><span class="orb">Nothing found</span>${elsewhere() ? `${elsewhere()} match${elsewhere() === 1 ? 'es' : ''} in other systems: set the system to <b>Any system</b>.` : 'Try another name, or pick All items to include things no shop sells.'}</div>`;
    paintDetail();
  }

  function onDetail(e) {
    const t = e.target.closest('[data-a]');
    if (!t) return;
    const a = t.dataset.a, v = t.dataset.v;
    if (a === 'shop') { st.shop = Number(v); st.mode = 'shop'; paintDetail(); root.querySelector('#fd-detail').scrollTop = 0; }
    else if (a === 'item') pick(Number(v), false);
    else if (a === 'back') { st.mode = 'item'; paintDetail(); }
    else if (a === 'add') { const it = ITEMS[Number(v)]; if (!list.includes(it.slug)) list.push(it.slug); else list = list.filter((s) => s !== it.slug); saveList(); paintDetail(); }
    else if (a === 'drop') { list = list.filter((s) => s !== v); saveList(); paintDetail(); }
    else if (a === 'clear') { list = []; saveList(); paintDetail(); }
    else if (a === 'plan') { st.plan = v; paintDetail(); }
    else if (a === 'open') open(v);
    else if (a === 'copy') copyPlan();
    else if (a === 'req') App.go('requests', { prefill: { title: v.slice(0, 60), kind: 'item' } });
  }

  function shopRows(rows, unit, withLink = true) {
    const best = rows.length ? rows[0][1] : 0;
    return rows.map(([id, p]) => `<div class="sy-shop"><span class="sy-shop-name"><b>${esc(shop(id)[0])}</b><small>${esc(shopLine(id))}</small></span>
      <span class="fd-shop-r">${withLink ? `<button class="fd-link" data-a="shop" data-v="${id}" title="Everything this shop sells">Sold here</button>` : ''}
      <span class="sy-price ${p === best ? 'best' : ''}"><b>${n0(p)}</b><small>${unit}</small></span></span></div>`).join('');
  }

  function paintDetail() {
    const box = root.querySelector('#fd-detail');
    root.querySelector('#fd-listn').textContent = list.length || '';
    root.querySelector('#fd-listbtn').classList.toggle('on', st.mode === 'list');
    if (st.mode === 'list') return paintPlan(box);
    if (st.mode === 'shop' && D.t[st.shop]) return paintShop(box);
    const it = ITEMS[st.item];
    if (!it) { box.innerHTML = '<div class="empty">Pick an item.</div>'; return; }
    const buy = where(it.buy), sell = where(it.sell);
    const sysNote = st.sys === 'all' ? '' : ` in ${esc(st.sys)}`;
    // With a system picked, shops elsewhere are still listed, after a line.
    const away = st.sys === 'all' ? [] : it.buy.filter(([t]) => !inSys(t));
    const onList = list.includes(it.slug);
    box.innerHTML = `
      <div class="mn-ore-head">
        <div class="grow"><h2>${esc(it.name)}</h2><div class="mn-tags">
          ${[it.sec, it.cat !== it.sec && it.cat, it.maker, it.size && 'Size ' + it.size].filter(Boolean).map((x) => `<span class="mn-tag">${esc(x)}</span>`).join('')}
        </div></div>
        <div class="mn-price">${buy.length ? `<b>${n0(buy[0][1])}</b><small>aUEC, cheapest${sysNote}</small>` : `<small>Not sold for aUEC${sysNote}</small>`}</div>
      </div>
      <div class="fd-acts">
        <button class="btn-secondary ${onList ? 'on' : ''}" data-a="add" data-v="${it.id}">${icons.supplies} ${onList ? 'On your shopping list' : 'Add to shopping list'}</button>
        <button class="btn-secondary" data-a="open" data-v="${esc(lootUrl(it))}" title="Citizen Starter Guide item finder">${icons.search} Loot &amp; drop spots</button>
        <button class="btn-secondary" data-a="open" data-v="${esc(uexUrl(it))}">${icons.trade} Open on UEX</button>
      </div>
      <div class="mn-sec"><div class="mn-sec-h">Where to buy <span class="count">${buy.length ? `${buy.length} shop${buy.length === 1 ? '' : 's'}${sysNote} · cheapest first` : ''}</span></div>
        ${buy.length ? shopRows(buy, 'aUEC') : away.length ? '' : `<div class="mn-hint">No shop sells it for aUEC right now. It may be loot, a mission or event reward, a pledge item, or crafted: try <b>Loot &amp; drop spots</b>.</div>`}
        ${away.length ? `<div class="fd-away">${buy.length ? 'Also sold' : 'Sold'} in ${esc([...new Set(away.map(([t]) => shop(t)[2]))].join(', '))}</div>${shopRows(away, 'aUEC')}` : ''}</div>
      ${sell.length ? `<div class="mn-sec"><div class="mn-sec-h">Sell it <span class="count">${sell.length} shop${sell.length === 1 ? '' : 's'} buy${sell.length === 1 ? 's' : ''} it · best price first</span></div>${shopRows(sell, 'aUEC paid', false)}</div>` : ''}
      ${App.can('requests') ? `<div class="mn-actions"><button class="btn-secondary" data-a="req" data-v="${esc(it.name)}">${icons.requests} Ask the crew for a ${esc(it.name)}</button></div>` : ''}`;
  }

  function paintShop(box) {
    const id = st.shop, [name, place, sys, planet] = shop(id);
    const rows = (atShop.get(id) || []).map(([i, p]) => [ITEMS[i], p]);
    const groups = new Map();
    for (const [it, p] of rows.sort((a, b) => a[0].cat.localeCompare(b[0].cat) || a[0].name.localeCompare(b[0].name))) {
      if (!groups.has(it.cat)) groups.set(it.cat, []);
      groups.get(it.cat).push([it, p]);
    }
    box.innerHTML = `
      <button class="fd-link fd-back" data-a="back">‹ Back to ${esc((ITEMS[st.item] || {}).name || 'the item')}</button>
      <div class="mn-ore-head"><div class="grow"><h2>${esc(name)}</h2><div class="mn-tags">${[place, planet !== place && planet, sys].filter(Boolean).map((x) => `<span class="mn-tag">${esc(x)}</span>`).join('')}</div></div>
        <div class="mn-price"><b>${n0(rows.length)}</b><small>items sold here</small></div></div>
      ${[...groups].map(([cat, r]) => `<div class="mn-sec"><div class="mn-sec-h">${esc(cat)} <span class="count">${r.length}</span></div>
        ${r.map(([it, p]) => `<div class="sy-shop fd-pick ${it.id === st.item ? 'on' : ''}" data-a="item" data-v="${it.id}"><span class="sy-shop-name"><b>${esc(it.name)}</b><small>${esc([it.maker, it.size && 'S' + it.size].filter(Boolean).join(' · '))}</small></span>
          <span class="sy-price"><b>${n0(p)}</b><small>aUEC</small></span></div>`).join('')}</div>`).join('')}`;
  }

  // ---------- Shopping list ----------
  // Fewest stops: keep taking the shop that sells the most of what is left (the cheaper
  // total wins a tie). Cheapest: each item at its cheapest shop.
  function plan() {
    const its = list.map((s) => bySlug.get(s)).filter(Boolean);
    const sold = its.filter((it) => where(it.buy).length), none = its.filter((it) => !where(it.buy).length);
    const stops = new Map(); // shop -> [[item, price]]
    if (st.plan === 'cheap') {
      for (const it of sold) { const [t, p] = where(it.buy)[0]; if (!stops.has(t)) stops.set(t, []); stops.get(t).push([it, p]); }
    } else {
      let left = sold.slice();
      while (left.length) {
        let best = null;
        const shops = new Set(left.flatMap((it) => where(it.buy).map(([t]) => t)));
        for (const t of shops) {
          const got = left.map((it) => [it, (it.buy.find(([x]) => x === t) || [])[1]]).filter(([, p]) => p > 0);
          const sum = got.reduce((a, [, p]) => a + p, 0);
          if (!best || got.length > best.got.length || (got.length === best.got.length && sum < best.sum)) best = { t, got, sum };
        }
        stops.set(best.t, best.got);
        const done = new Set(best.got.map(([it]) => it));
        left = left.filter((it) => !done.has(it));
      }
    }
    const out = [...stops].map(([t, got]) => ({ t, got, sum: got.reduce((a, [, p]) => a + p, 0) }))
      .sort((a, b) => shop(a.t)[2].localeCompare(shop(b.t)[2]) || shop(a.t)[3].localeCompare(shop(b.t)[3]) || b.got.length - a.got.length);
    return { its, out, none, total: out.reduce((a, s) => a + s.sum, 0) };
  }

  function paintPlan(box) {
    if (!list.length) {
      box.innerHTML = `<button class="fd-link fd-back" data-a="back">‹ Back</button><div class="empty"><span class="orb">Shopping list empty</span>Open an item and press <b>Add to shopping list</b>. The list plans where to buy everything in the fewest stops.</div>`;
      return;
    }
    const p = plan();
    const sysNote = st.sys === 'all' ? '' : ` in ${esc(st.sys)}`;
    const c = (v, l) => `<button class="mn-chip ${st.plan === v ? 'on' : ''}" data-a="plan" data-v="${v}">${l}</button>`;
    box.innerHTML = `
      <button class="fd-link fd-back" data-a="back">‹ Back to the item</button>
      <div class="mn-ore-head"><div class="grow"><h2>Shopping list</h2><div class="mn-tags"><span class="mn-tag">${p.its.length} item${p.its.length === 1 ? '' : 's'}</span><span class="mn-tag">${p.out.length} stop${p.out.length === 1 ? '' : 's'}${sysNote}</span></div></div>
        <div class="mn-price">${p.out.length ? `<b>${n0(p.total)}</b><small>aUEC in all</small>` : '<small>Nothing on it is sold' + sysNote + '</small>'}</div></div>
      <div class="mn-chips fd-plan">${c('stops', 'Fewest stops')}${c('cheap', 'Cheapest')}<span class="grow"></span>
        <button class="fd-link" data-a="copy">Copy</button><button class="fd-link" data-a="clear">Empty list</button></div>
      ${p.out.map((s, k) => `<div class="mn-sec"><div class="mn-sec-h">Stop ${k + 1} · ${esc(shop(s.t)[0])} <span class="count">${esc(shopLine(s.t))} · ${n0(s.sum)} aUEC</span></div>
        ${s.got.map(([it, pr]) => `<div class="sy-shop"><span class="sy-shop-name fd-pick" data-a="item" data-v="${it.id}"><b>${esc(it.name)}</b><small>${esc(it.cat)}</small></span>
          <span class="fd-shop-r"><button class="fd-link" data-a="drop" data-v="${esc(it.slug)}" title="Take it off the list">Remove</button><span class="sy-price"><b>${n0(pr)}</b><small>aUEC</small></span></span></div>`).join('')}</div>`).join('')}
      ${p.none.length ? `<div class="mn-sec"><div class="mn-sec-h">Not sold${sysNote} <span class="count">loot, rewards or other systems</span></div>
        ${p.none.map((it) => `<div class="sy-shop"><span class="sy-shop-name fd-pick" data-a="item" data-v="${it.id}"><b>${esc(it.name)}</b><small>${esc(it.cat)}</small></span>
          <span class="fd-shop-r"><button class="fd-link" data-a="open" data-v="${esc(lootUrl(it))}">Loot spots</button><button class="fd-link" data-a="drop" data-v="${esc(it.slug)}">Remove</button></span></div>`).join('')}</div>` : ''}`;
  }

  function copyPlan() {
    const p = plan();
    const lines = ['Dead Orbit shopping list'];
    p.out.forEach((s, k) => {
      lines.push(`Stop ${k + 1}: ${shop(s.t)[0]}, ${shopLine(s.t)} (${n0(s.sum)} aUEC)`);
      for (const [it, pr] of s.got) lines.push(`  ${it.name}: ${n0(pr)} aUEC`);
    });
    if (p.none.length) lines.push(`Not in shops: ${p.none.map((it) => it.name).join(', ')}`);
    lines.push(`Total: ${n0(p.total)} aUEC`);
    navigator.clipboard.writeText(lines.join('\n')).then(() => UI.toast('Copied', `${p.out.length} stop${p.out.length === 1 ? '' : 's'}, ${n0(p.total)} aUEC`)).catch(() => {});
  }

  return { render };
})();
