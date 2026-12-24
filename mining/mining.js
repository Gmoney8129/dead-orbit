// Mining Survey: where every Star Citizen ore is, what it's worth, how to break
// it, plus lasers, modules and gadgets. Data: shared/mining-data.js (SCMINER,
// scminer.rocks) and a few extras from the crew's cheat sheet image
// (Ironanvil Gaming) below.
Views.mining = (() => {
  const { esc, icons } = UI;
  const D = window.SC_MINING || { ores: [], places: {}, refineries: [], heads: [], modules: [], ships: [] };

  // ---------- From the crew's cheat sheet (Ironanvil Gaming) ----------
  const SHEET = {
    hotspots: {
      Quantainium: 'Aberdeen, Daymar, Clio, Wala, Lyria', Stileron: 'Monox', Savrilium: 'QV Breaker mission in Nyx, Glaciem Ring',
      Ouratite: 'Aberdeen', Riccite: 'Ignis', Lindinium: 'Glaciem Ring', Beryl: 'Wala', Taranite: 'Yela, Clio', Borase: 'Fuego, Adir',
      Gold: 'Terminus, Ignis, Vatra', Bexalite: 'Glaciem Ring', Laranite: 'Wala, Lyria', Aslarite: 'Fuego', Titanium: 'Aberdeen',
      Tungsten: 'Fairo', Agricium: 'Vuur, Terminus', Torite: 'Glaciem Ring', Hephaestanite: 'Fuego, Vuur, Monox', Tin: 'Pyro I, Aberdeen, Arial, Ita',
      Quartz: 'Daymar, Cellin, Yela', Corundum: 'Arial', Copper: 'Terminus, Clio, Euterpe', Silicon: 'Daymar, Ignis',
      Iron: 'Fuego, Calliope, Lyria, Wala, Glaciem Ring', Aluminium: 'Aberdeen, Arial, Ita, Magda, Glaciem Ring', Ice: 'Terminus, Clio, Euterpe, Glaciem Ring',
      Hadanite: 'Ignis, Fairo, Cellin, Daymar, Pyro I, Monox', Dolivine: 'Pyro I, Monox, Ignis, Fuego, Wala, Clio, Ita',
      Aphorite: 'All Pyro and Stanton planets and moons', Janalite: 'Caves: Hurston, Cellin, Daymar, Ignis, Fuego',
      Glacosite: 'Yela, Monox', Beradom: 'Pyro I, Bloom', Feynmaline: 'Pyro IV',
      Carinite: 'Hathor (event)', Saldynium: 'Hathor (event)', Jaclium: 'Hathor (event)', Sadaryx: 'QV Breaker Stations (event)',
    },
    levski: {
      Quantainium: 5, Stileron: 0, Savrilium: 1, Ouratite: 0, Riccite: 0, Lindinium: 4, Beryl: 8, Taranite: 8, Borase: 8, Gold: 5, Bexalite: 8,
      Laranite: 7, Aslarite: 0, Titanium: 8, Tungsten: 8, Agricium: 8, Torite: 1, Hephaestanite: 8, Tin: 9, Quartz: 8, Corundum: 8, Copper: 8,
      Silicon: 8, Iron: 8, Aluminium: 8, Ice: 1,
    },
    signatures: [['Harvestables', 2000], ['FPS (hand) nodes', 3000], ['ROC / GEO nodes', 4000], ['Debris (salvage)', 2000]],
    events: [['Carinite, Saldynium, Jaclium', 'Hathor'], ['Sadaryx', 'QV Breaker Stations']],
  };
  const NOTES = {
    Quantainium: 'Volatile: about 15 minutes in your hold before it goes critical. Fly straight to a refinery.',
  };

  const TIERS = ['legendary', 'epic', 'rare', 'uncommon', 'common'];
  const TIER_C = { legendary: '#ffd23f', epic: '#e255ff', rare: '#4da3ff', uncommon: '#39e07a', common: '#ff9b3d' };
  // Ship ores are big rocks you crack with a ship laser and scoop up, sold per SCU.
  // Gems are small rocks you pick up (by hand with a multi-tool, or with a ROC), counted in pieces.
  // Three ways to mine (checked against scminer and the Star Citizen Wiki):
  //   ship    big rocks: crack with a ship laser, scoop, sold per SCU
  //   vehicle ROC / ATLS GEO only: Beradom, Feynmaline, Glacosite
  //   hand    multi-tool, pick it up; Hadanite, Aphorite and Dolivine also come in deposits that need a ROC/GEO
  const TOOL = { ship: 'Ship mining', roc: 'ROC/GEO', hand: 'Hand' };
  const GROUP = {
    ship: 'Ship ores · crack and scoop with a ship · per SCU',
    vehicle: 'ROC / GEO gems · need a mining vehicle · per piece',
    hand: 'Hand gems · multi-tool, pick them up · per piece',
  };
  const groupOf = (o) => (toolsOf(o).includes('ship') ? 'ship' : toolsOf(o).includes('hand') ? 'hand' : 'vehicle');
  const GROUP_ORDER = ['ship', 'vehicle', 'hand'];
  const toolsOf = (o) => o.tools || (o.cat === 'ship' ? ['ship'] : o.cat === 'vehicle' ? ['roc'] : ['hand']);
  const isGem = (o) => !toolsOf(o).includes('ship');
  const toolText = (o) => ({ ship: 'Ship ore', vehicle: 'ROC/GEO gem', hand: toolsOf(o).includes('roc') ? 'Hand gem (ROC/GEO too)' : 'Hand gem' })[groupOf(o)];
  const METHOD = (o) => ({ ship: 'Ship laser · crack and scoop', vehicle: 'ROC or ATLS GEO only', hand: toolsOf(o).includes('roc') ? 'Hand multi-tool or ROC/GEO' : 'Hand multi-tool only' })[groupOf(o)];
  const perUnit = (o) => (isGem(o) ? 'piece' : 'SCU');
  const SYSTEMS = ['Stanton', 'Pyro', 'Nyx'];
  const n0 = (v) => Number(v || 0).toLocaleString();
  const pct = (v) => `${Math.round(v * 10) / 10}%`;
  const signed = (v) => (v > 0 ? `+${v}` : `${v}`);

  // Places, built from the ore list (a place exists if something is mined there).
  const PLACES = (() => {
    const m = new Map();
    for (const o of D.ores) {
      for (const [name, sys, ab] of o.locs) {
        if (!m.has(name)) m.set(name, { name, sys, env: D.places[name] || null, ores: [] });
        m.get(name).ores.push({ ore: o, ab });
      }
    }
    for (const p of m.values()) p.ores.sort((a, b) => b.ab - a.ab);
    return [...m.values()].sort((a, b) => SYSTEMS.indexOf(a.sys) - SYSTEMS.indexOf(b.sys) || a.name.localeCompare(b.name));
  })();
  const placeByName = (n) => PLACES.find((p) => p.name === n);

  // Refinery yield bonus per ore, best first.
  const refineFor = (ore) => D.refineries
    .map((r) => ({ name: r.name, pct: r.bonus[ore] ? Math.round((r.bonus[ore] - 1) * 100) : null }))
    .filter((r) => r.pct !== null)
    .sort((a, b) => b.pct - a.pct);

  let root = null;
  const st = { tab: 'ores', q: '', sys: 'all', method: 'all', sort: 'value', ore: null, place: null, gearOpen: null };

  function render(el, params = {}) {
    root = el;
    if (params.tab) st.tab = params.tab;
    if (params.ore) { st.tab = 'ores'; st.ore = params.ore; }
    if (params.place) { st.tab = 'places'; st.place = params.place; }
    root.innerHTML = `
      <div class="mining">
        <div class="view-head">
          <div><h1>Mining Survey</h1><div class="sub">Star Citizen ${esc(String(D.version || '').replace(/-(live|ptu).*$/i, ''))} · ${D.ores.length} ores · ${PLACES.length} locations</div></div>
          <div class="grow"></div>
          <div class="mn-tabs" role="tablist">
            ${[['ores', 'Ores'], ['places', 'Locations'], ['gear', 'Lasers & gear'], ['scan', 'What did I scan?'], ['sheet', 'Cheat sheet'], ['timers', 'Refinery timers']].map(([k, l]) => `<button class="mn-tab ${st.tab === k ? 'on' : ''}" data-mtab="${k}">${l}</button>`).join('')}
          </div>
          ${DataSync.button('mining')}
        </div>
        <div class="mn-body" id="mn-body"></div>
        <div class="mn-credit">Ore, location, laser and refinery data: <b>SCMINER</b> (scminer.rocks), patch ${esc(D.version || '')}. Cheat sheet extras: Ironanvil Gaming. Prices are terminal sell prices and move around in game.</div>
      </div>`;
    root.querySelector('.mn-tabs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-mtab]');
      if (!b) return;
      st.tab = b.dataset.mtab;
      root.querySelectorAll('.mn-tab').forEach((x) => x.classList.toggle('on', x === b));
      paint();
    });
    root.querySelector('#mn-body').addEventListener('click', onClick);
    root.querySelector('#mn-body').addEventListener('mousedown', (e) => { if (e.shiftKey && e.target.closest('.mn-sheet [data-ore], .mn-sheet [data-pin]')) e.preventDefault(); });
    paint();
  }

  function paint() {
    const body = root.querySelector('#mn-body');
    body.className = `mn-body mn-${st.tab}`;
    if (st.tab === 'ores') paintOres(body);
    else if (st.tab === 'places') paintPlaces(body);
    else if (st.tab === 'gear') paintGear(body);
    else if (st.tab === 'scan') paintScan(body);
    else if (st.tab === 'timers') paintTimers(body);
    else paintSheet(body);
  }

  // ---------- refinery timers (src/logic/timers): start one when you drop ore off, get told when it's done ----------
  let timerList = [], timerClock = null, timerCan = true;
  const hms = (ms) => { const s = Math.max(0, Math.round(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return d ? `${d}d ${h}h ${String(m).padStart(2, '0')}m` : h ? `${h}h ${String(m).padStart(2, '0')}m ${String(x).padStart(2, '0')}s` : `${m}m ${String(x).padStart(2, '0')}s`; };
  async function loadTimers() {
    try { timerList = (((await App.call('timers.list')) || {}).list || []).filter((t) => t.kind !== 'timer'); timerCan = true; } catch { timerList = []; timerCan = false; }
    if (root && root.isConnected && st.tab === 'timers') paintTimerList();
  }
  window.addEventListener('timers', () => loadTimers());
  function paintTimerList() {
    const box = root && root.querySelector('#mn-timer-list');
    if (!box) { clearInterval(timerClock); timerClock = null; return; }
    const now = Date.now();
    box.innerHTML = timerList.length ? timerList.map((t) => {
      const done = t.ends <= now, pct = Math.min(100, Math.max(0, ((now - t.start) / Math.max(1, t.ends - t.start)) * 100));
      return `<div class="mn-timer ${done ? 'done' : ''}"><div class="mn-timer-main"><b>${esc(t.name)}</b><small>${t.where ? esc(t.where) + ' · ' : ''}${done ? 'ready since ' + new Date(t.ends).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'done at ' + new Date(t.ends).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}</small><div class="mn-timer-bar"><i style="width:${pct.toFixed(1)}%"></i></div></div>
        <div class="mn-timer-left">${done ? '✓ Ready' : hms(t.ends - now)}</div><button class="mn-chip" data-timer-x="${esc(t.id)}" title="Remove">✕</button></div>`;
    }).join('') + (timerList.some((t) => t.ends <= now) ? '<button class="btn-secondary" data-timer-clear>Clear finished</button>' : '')
      : '<p class="hint">No timers yet. When you drop ore off at a refinery, start one with the time the refinery shows.</p>';
    if (!timerClock) timerClock = setInterval(paintTimerList, 1000);
  }
  function paintTimers(body) {
    const refs = (D.refineries || []).map((r) => r.name);
    body.innerHTML = `<div class="panel mn-timers">
      <div class="panel-title">Refinery timers</div>
      <p class="hint">Start one when you drop ore off: type the time the refinery terminal shows. Dead Orbit tells you when it's done (a notification, a note over the game, and the <b>Timers</b> card while you play, ${esc('Ctrl+Shift+9')}). Or ask the AI: “refinery timer 2h 30m at ARC-L1”.</p>
      <form class="mn-timer-form" id="mn-timer-form">
        <label><span>What</span><input class="holo" name="name" maxlength="60" placeholder="Quantainium, Gold, crew job…" /></label>
        <label><span>Where</span><input class="holo" name="where" maxlength="60" list="mn-refs" placeholder="Refinery" /><datalist id="mn-refs">${refs.map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist></label>
        <label><span>Time left</span><input class="holo" name="time" maxlength="20" placeholder="2h 30m" required /></label>
        <button class="btn-primary" type="submit">Start timer</button>
      </form>
      <div id="mn-timer-list" class="mn-timer-list"></div>
    </div>`;
    body.querySelector('#mn-timer-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      try { const t = await App.call('timers.add', f); UI.toast('Timer started', `${t.name}: done at ${new Date(t.ends).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`, 'success'); e.target.reset(); loadTimers(); }
      catch (er) { UI.toast('Refinery timer', er.message, 'error'); }
    });
    body.querySelector('#mn-timer-list').addEventListener('click', async (e) => {
      const x = e.target.closest('[data-timer-x]'), c = e.target.closest('[data-timer-clear]');
      try {
        if (x) { await App.call('timers.remove', x.dataset.timerX); loadTimers(); }
        else if (c) { await App.call('timers.clearDone'); loadTimers(); }
      } catch (er) { UI.toast('Refinery timer', er.message, 'error'); }
    });
    paintTimerList();
    loadTimers();
  }

  // ---------- filters shared by Ores and Locations ----------
  function filterBar(kind) {
    const sysBtns = ['all', ...SYSTEMS].map((s) => `<button class="mn-chip ${st.sys === s ? 'on' : ''}" data-sys="${s}">${s === 'all' ? 'All systems' : s}</button>`).join('');
    const methBtns = [['all', 'Any method'], ['ship', 'Ship'], ['roc', 'ROC/GEO'], ['hand', 'Hand']].map(([m, l]) => `<button class="mn-chip ${st.method === m ? 'on' : ''}" data-meth="${m}">${l}</button>`).join('');
    const sorts = kind === 'ores'
      ? `<select class="holo mn-sort" data-sort>${[['value', 'Value: high → low'], ['name', 'Name A–Z'], ['rs', 'Radar signature'], ['tier', 'Rarity']].map(([v, l]) => `<option value="${v}" ${st.sort === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`
      : '';
    return `<div class="mn-filters">
      <input class="holo mn-search" type="search" placeholder="${kind === 'ores' ? 'Search ore, place or role…' : 'Search a planet, moon, belt or ore…'}" value="${esc(st.q)}" autocomplete="off">
      <div class="mn-chips">${sysBtns}</div>
      <div class="mn-chips">${methBtns}${sorts}</div>
    </div>`;
  }

  function wireFilters(box, repaint) {
    const s = box.querySelector('.mn-search');
    s.addEventListener('input', () => { st.q = s.value; repaint(true); });
    const sort = box.querySelector('[data-sort]');
    if (sort) sort.addEventListener('change', () => { st.sort = sort.value; repaint(true); });
  }

  const matchQ = (text) => !st.q.trim() || text.toLowerCase().includes(st.q.trim().toLowerCase());

  // ---------- Ores ----------
  function oreList() {
    let list = D.ores.filter((o) => {
      if (st.method !== 'all' && !toolsOf(o).includes(st.method)) return false;
      if (st.sys !== 'all' && !o.locs.some((l) => l[1] === st.sys)) return false;
      return matchQ(`${o.name} ${o.tier} ${toolText(o)} ${isGem(o) ? 'gem fps' : ''} ${o.locs.map((l) => l[0]).join(' ')} ${SHEET.hotspots[o.name] || ''}`);
    });
    const by = {
      value: (a, b) => b.price - a.price,
      name: (a, b) => a.name.localeCompare(b.name),
      rs: (a, b) => (a.rs || 1e9) - (b.rs || 1e9),
      tier: (a, b) => TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier) || b.price - a.price,
    }[st.sort];
    // Ship ores first, then gems: they are mined and counted differently.
    return list.sort((a, b) => GROUP_ORDER.indexOf(groupOf(a)) - GROUP_ORDER.indexOf(groupOf(b)) || by(a, b));
  }

  function paintOres(body) {
    body.innerHTML = `<section class="panel mn-list-panel" style="--i:0">${filterBar('ores')}<div class="mn-list" id="mn-list"></div></section>
      <section class="panel mn-detail" id="mn-detail" style="--i:1"></section>`;
    wireFilters(body, () => paintOreRows());
    paintOreRows();
  }

  function paintOreRows() {
    const list = oreList();
    if (!st.ore || !list.find((o) => o.name === st.ore)) st.ore = (list[0] || D.ores.find((o) => o.name === st.ore) || D.ores[0] || {}).name;
    const box = root.querySelector('#mn-list');
    let head = null;
    box.innerHTML = list.length ? list.map((o) => {
      const best = o.locs.filter((l) => st.sys === 'all' || l[1] === st.sys)[0];
      const group = groupOf(o);
      const h = group !== head ? `<div class="mn-sys mn-group">${GROUP[group]}</div>` : '';
      head = group;
      return `${h}<button class="mn-row ${o.name === st.ore ? 'on' : ''}" data-ore="${esc(o.name)}" style="--tc:${TIER_C[o.tier] || '#999'}">
        <span class="mn-gem"></span>
        <span class="mn-row-main"><b>${esc(o.name)}</b><small>${toolText(o)} · ${esc(o.tier)}${best ? ` · best ${esc(best[0])} ${pct(best[2])}` : ''}</small></span>
        <span class="mn-row-num">${o.price ? `<b>${n0(o.price)}</b><small>aUEC/${perUnit(o)}</small>` : '<small>event</small>'}</span>
      </button>`;
    }).join('') : '<div class="empty"><span class="orb">Nothing found</span>Try another name or clear the filters.</div>';
    paintOre();
  }

  function paintOre() {
    const box = root.querySelector('#mn-detail');
    const o = D.ores.find((x) => x.name === st.ore);
    if (!o) { box.innerHTML = '<div class="empty">Pick an ore.</div>'; return; }
    const groups = SYSTEMS.map((sys) => [sys, o.locs.filter((l) => l[1] === sys)]).filter(([sys, l]) => l.length && (st.sys === 'all' || sys === st.sys));
    const max = Math.max(1, ...o.locs.map((l) => l[2]));
    const ref = refineFor(o.name).slice(0, 6);
    const canReq = App.can('requests');
    box.innerHTML = `
      <div class="mn-ore-head" style="--tc:${TIER_C[o.tier] || '#999'}">
        <span class="mn-gem big"></span>
        <div class="grow"><h2>${esc(o.name)}</h2><div class="mn-tags"><span class="mn-tag tier">${esc(o.tier)}</span><span class="mn-tag plain">${METHOD(o)}</span>${o.price === 0 ? '<span class="mn-tag">event</span>' : ''}</div></div>
        <div class="mn-price">${o.price ? `<b>${n0(o.price)}</b><small>aUEC per ${perUnit(o)}</small>` : '<small>No market price</small>'}</div>
      </div>
      ${isGem(o) ? `<div class="mn-gemnote">${groupOf(o) === 'vehicle'
        ? 'Too big for a hand tool and too small for a ship laser: mine it with a Greycat ROC (or ROC-DS) or an ARGO ATLS GEO and it goes into the vehicle’s hold.'
        : `A small rock you pick up: break it loose with a multi-tool and its mining attachment, and carry it out in your backpack.${toolsOf(o).includes('roc') ? ' Bigger deposits need a ROC or ATLS GEO.' : ''}`} Counted and sold per piece, not SCU, and sold as is (no refinery).</div>` : ''}
      ${NOTES[o.name] ? `<div class="mn-warn">${esc(NOTES[o.name])}</div>` : ''}
      <div class="mn-stats">
        ${o.rs ? `<div><small>Radar signature</small><b>${n0(o.rs)}</b></div>` : ''}
        ${o.instability ? `<div><small>Instability</small><b>${esc(o.instability)}</b></div>` : ''}
        ${o.resistance ? `<div><small>Resistance</small><b>${esc(o.resistance)}</b></div>` : ''}
        ${o.density ? `<div><small>Density</small><b>${esc(o.density)}</b></div>` : ''}
        ${o.secondary ? `<div><small>Found with</small><b>${esc(o.secondary)}${o.tertiary ? ', ' + esc(o.tertiary) : ''}</b></div>` : ''}
      </div>
      ${o.rs ? `<div class="mn-sec"><div class="mn-sec-h">Radar signature by number of ${isGem(o) ? 'gems' : 'rocks'}<button class="btn-ghost mn-copy" data-copy-rs="${esc(o.name)}" title="Copy for in-game chat">${icons.copy}<span>Copy for chat</span></button></div>
        <div class="mn-rs">${Array.from({ length: 10 }, (_, i) => `<span><small>${i + 1}×</small>${n0(o.rs * (i + 1))}</span>`).join('')}</div></div>` : ''}
      ${SHEET.hotspots[o.name] ? `<div class="mn-sec"><div class="mn-sec-h">Crew cheat sheet hotspots</div><div class="mn-hot">${esc(SHEET.hotspots[o.name])}${SHEET.levski[o.name] != null ? ` <span class="mn-tag">Levski refinery ${signed(SHEET.levski[o.name])}%</span>` : ''}</div></div>` : ''}
      <div class="mn-sec"><div class="mn-sec-h">Where to find it <span class="count">${o.locs.length} location${o.locs.length === 1 ? '' : 's'} · % = share of deposits there</span></div>
        ${groups.length ? groups.map(([sys, list]) => `<div class="mn-sys">${sys}</div>${list.map((l) => {
          const env = D.places[l[0]];
          return `<button class="mn-loc" data-place="${esc(l[0])}">
            <span class="mn-loc-name"><b>${esc(l[0])}</b><small>${env ? `${esc(env.hazard)}${env.gravity ? ' · ' + esc(env.gravity) : ''}` : ''}</small></span>
            <span class="mn-bar"><i style="width:${Math.max(3, (l[2] / max) * 100)}%"></i></span><span class="mn-pct">${pct(l[2])}</span></button>`;
        }).join('')}`).join('') : `<div class="empty">Not found in ${esc(st.sys)}.</div>`}
      </div>
      ${ref.length && !isGem(o) ? `<div class="mn-sec"><div class="mn-sec-h">Best refineries for ${esc(o.name)}</div><div class="mn-ref">${ref.map((r) => `<span class="${r.pct > 0 ? 'good' : r.pct < 0 ? 'bad' : ''}">${esc(r.name)} <b>${signed(r.pct)}%</b></span>`).join('')}</div></div>` : ''}
      ${canReq ? `<div class="mn-actions"><button class="btn-secondary" data-req-ore="${esc(o.name)}">${icons.requests} Request ${esc(o.name)} from the crew</button></div>` : ''}`;
  }

  // ---------- Locations ----------
  function paintPlaces(body) {
    body.innerHTML = `<section class="panel mn-list-panel" style="--i:0">${filterBar('places')}<div class="mn-list" id="mn-list"></div></section>
      <section class="panel mn-detail" id="mn-detail" style="--i:1"></section>`;
    wireFilters(body, () => paintPlaceRows());
    paintPlaceRows();
  }

  function placeList() {
    return PLACES.filter((p) => {
      if (st.sys !== 'all' && p.sys !== st.sys) return false;
      if (st.method !== 'all' && !p.ores.some((x) => toolsOf(x.ore).includes(st.method))) return false;
      return matchQ(`${p.name} ${p.env ? p.env.parent : ''} ${p.ores.map((x) => x.ore.name).join(' ')}`);
    });
  }

  function paintPlaceRows() {
    const list = placeList();
    if (!st.place || !list.find((p) => p.name === st.place)) st.place = (list[0] || placeByName(st.place) || PLACES[0] || {}).name;
    const q = st.q.trim().toLowerCase();
    const box = root.querySelector('#mn-list');
    let lastSys = '';
    box.innerHTML = list.length ? list.map((p) => {
      const head = p.sys !== lastSys ? `<div class="mn-sys">${p.sys}</div>` : '';
      lastSys = p.sys;
      // When searching for an ore, show its share here.
      const hit = q && p.ores.find((x) => x.ore.name.toLowerCase().includes(q));
      const top = p.ores.filter((x) => !isGem(x.ore)).sort((a, b) => b.ore.price - a.ore.price)[0];
      return `${head}<button class="mn-row ${p.name === st.place ? 'on' : ''}" data-place="${esc(p.name)}">
        <span class="mn-planet"></span>
        <span class="mn-row-main"><b>${esc(p.name)}</b><small>${p.env ? esc(p.env.hazard) : esc(p.sys)} · ${p.ores.length} ore${p.ores.length === 1 ? '' : 's'}${top ? ` · top value ${esc(top.ore.name)}` : ''}</small></span>
        <span class="mn-row-num">${hit ? `<b>${pct(hit.ab)}</b><small>${esc(hit.ore.name)}</small>` : p.env && p.env.gravity ? `<small>${esc(p.env.gravity)}</small>` : ''}</span>
      </button>`;
    }).join('') : '<div class="empty"><span class="orb">Nothing found</span>Try another name or clear the filters.</div>';
    paintPlace();
  }

  function paintPlace() {
    const box = root.querySelector('#mn-detail');
    const p = placeByName(st.place);
    if (!p) { box.innerHTML = '<div class="empty">Pick a location.</div>'; return; }
    const e = p.env || {};
    const byMethod = GROUP_ORDER.map((g) => [GROUP[g], p.ores.filter((x) => groupOf(x.ore) === g)]).filter(([, l]) => l.length);
    box.innerHTML = `
      <div class="mn-ore-head"><span class="mn-planet big"></span>
        <div class="grow"><h2>${esc(p.name)}</h2><div class="mn-tags"><span class="mn-tag">${esc(p.sys)}</span>${e.parent ? `<span class="mn-tag">orbits ${esc(e.parent)}</span>` : ''}${e.hazard ? `<span class="mn-tag haz">${esc(e.hazard)}</span>` : ''}</div></div>
      </div>
      ${p.env ? `<div class="mn-stats">
        ${e.gravity ? `<div><small>Gravity</small><b>${esc(e.gravity)}</b></div>` : ''}
        ${e.air ? `<div><small>Atmosphere</small><b>${esc(e.air)}</b></div>` : ''}
        ${e.gear ? `<div><small>Suit</small><b>${esc(e.gear)}</b></div>` : ''}
      </div>${e.notes ? `<div class="mn-hot">${esc(e.notes)}</div>` : ''}` : ''}
      ${byMethod.map(([m, list]) => `<div class="mn-sec"><div class="mn-sec-h">${m} <span class="count">${list.length}</span></div>
        ${list.map((x) => `<button class="mn-loc" data-ore="${esc(x.ore.name)}" style="--tc:${TIER_C[x.ore.tier] || '#999'}">
          <span class="mn-loc-name"><b><span class="mn-gem sm"></span>${esc(x.ore.name)}</b><small>${isGem(x.ore) ? `${toolText(x.ore)} · ` : ''}${esc(x.ore.tier)}${x.ore.price ? ` · ${n0(x.ore.price)} aUEC/${perUnit(x.ore)}` : ''}</small></span>
          <span class="mn-bar"><i style="width:${Math.max(3, x.ab)}%"></i></span><span class="mn-pct">${pct(x.ab)}</span></button>`).join('')}</div>`).join('')}`;
  }

  // ---------- Lasers & gear ----------
  const GOOD_UP = { power: 1, extractPower: 1, chargeRate: 1, greenZone: 1, clustering: 1 }; // higher is better
  const MOD_LABEL = { power: 'Laser power', resistance: 'Resistance', instability: 'Instability', greenZone: 'Charge window', chargeRate: 'Charge rate', overchargeRate: 'Overcharge rate', extractPower: 'Extract power', inert: 'Inert materials', shatter: 'Shatter damage', clustering: 'Clustering' };
  const tone = (k, v) => (!v ? '' : (v > 0) === !!GOOD_UP[k] ? 'good' : 'bad');
  const modCell = (k, v) => (v == null || v === 0 ? '<td class="dim">—</td>' : `<td class="${tone(k, v)}">${signed(v)}%</td>`);
  const fits = (size) => D.ships.filter((s) => s.turrets.some((t) => t[1] === size)).map((s) => s.name).join(', ');

  function buyList(buy) {
    if (!buy || !buy.length) return '<small class="dim">Not sold in shops (blueprint / crafting or mission reward).</small>';
    return `<div class="mn-buy">${buy.map((b) => `<span><b>${esc(b[0])}</b> <small>${esc(b[1])} · ${esc(b[2])}${b[3] ? ` · ${n0(b[3])} aUEC` : ''}</small></span>`).join('')}</div>`;
  }

  function paintGear(body) {
    const heads = (size) => D.heads.filter((h) => h.size === size);
    const headRows = (list) => list.map((h) => `
      <tr class="mn-tr ${st.gearOpen === h.id ? 'open' : ''}" data-gear="${h.id}">
        <th>${esc(h.name)}${h.price === 0 ? ' <small>(default)</small>' : ''}</th><td>${h.slots}</td><td>${h.optRange}<small> / ${h.maxRange} m</small></td>
        <td>${n0(h.minPower)}<small>–</small>${n0(h.maxPower)}</td><td>${n0(h.extractPower)}</td>
        ${modCell('resistance', h.resistance)}${modCell('instability', h.instability)}${modCell('chargeRate', h.chargeRate)}${modCell('inert', h.inert)}${modCell('greenZone', h.greenZone)}
        <td>${h.price ? n0(h.price) : '—'}</td>
      </tr>
      ${st.gearOpen === h.id ? `<tr class="mn-more"><td colspan="11">
        <p>${esc(h.about)}</p>
        <div class="mn-pc">${h.pros.map((x) => `<span class="good">+ ${esc(x)}</span>`).join('')}${h.cons.map((x) => `<span class="bad">− ${esc(x)}</span>`).join('')}</div>
        <p><small>Maker</small> ${esc(h.maker)}${h.soloMax ? ` · <small>Breaks up to about</small> ${n0(h.soloMax)} kg solo · ` : ' · '}<small>Fits</small> ${esc(fits(h.size)) || '—'}</p>
        ${buyList(h.buy)}</td></tr>` : ''}`).join('');
    const headTable = (size) => `<div class="mn-sec"><div class="mn-sec-h">Size ${size} lasers <span class="count">${size === 1 ? 'Prospector, Golem, Hyūn' : 'ARGO MOLE'}</span></div>
      <div class="mn-tw"><table class="mn-table"><thead><tr><th>Laser</th><th>Slots</th><th>Range opt / max</th><th>Power min–max</th><th>Extract</th><th>Resistance</th><th>Instability</th><th>Charge rate</th><th>Inert</th><th>Charge window</th><th>Price</th></tr></thead>
      <tbody>${headRows(heads(size))}</tbody></table></div></div>`;

    const modTable = (type, title, hint) => {
      const list = D.modules.filter((m) => m.type === type);
      const keys = Object.keys(MOD_LABEL).filter((k) => list.some((m) => m.modifiers[k]));
      return `<div class="mn-sec"><div class="mn-sec-h">${title} <span class="count">${hint}</span></div>
        <div class="mn-tw"><table class="mn-table"><thead><tr><th>${type === 'Gadget' ? 'Gadget' : 'Module'}</th>${keys.map((k) => `<th>${MOD_LABEL[k]}</th>`).join('')}<th>Price</th></tr></thead><tbody>
        ${list.map((m) => `<tr class="mn-tr ${st.gearOpen === m.id ? 'open' : ''}" data-gear="${m.id}"><th>${esc(m.name)}</th>${keys.map((k) => modCell(k, m.modifiers[k])).join('')}<td>${m.price ? n0(m.price) : '—'}</td></tr>
          ${st.gearOpen === m.id ? `<tr class="mn-more"><td colspan="${keys.length + 2}">${m.about ? `<p>${esc(m.about)}</p>` : ''}
            ${m.pros.length || m.cons.length ? `<div class="mn-pc">${m.pros.map((x) => `<span class="good">+ ${esc(x)}</span>`).join('')}${m.cons.map((x) => `<span class="bad">− ${esc(x)}</span>`).join('')}</div>` : ''}
            ${m.uses || m.maker ? `<p>${m.maker ? `<small>Maker</small> ${esc(m.maker)}` : ''}${m.uses ? ` · <small>Uses</small> ${esc(m.uses)}` : ''}</p>` : ''}${buyList(m.buy)}</td></tr>` : ''}`).join('')}
        </tbody></table></div></div>`;
    };
    body.innerHTML = `<section class="panel mn-gear" style="--i:0">
      <div class="mn-hint">Green is good for cracking, red is a drawback. Tap a row for what it does and where to buy it.</div>
      ${headTable(1)}${headTable(2)}
      ${modTable('Passive', 'Passive modules', 'always on while fitted')}
      ${modTable('Consumable', 'Active modules', 'used up when you fire them')}
      ${modTable('Gadget', 'Gadgets', 'attach to the rock on foot')}
    </section>`;
  }

  // ---------- Cheat sheet ----------
  // ---------- What did I scan? A radar signature number -> what it is ----------
  function scanAnswer(v) {
    const n = ScanMatch.parse(v);
    if (!String(v || '').trim()) return '';
    if (!n) return '<p class="hint">Type the number a ping shows next to a contact, like 7770.</p>';
    const m = ScanMatch.match(n);
    if (m.length) return `<div class="mn-scan-res"><b>${n0(n)}</b><ul>${m.map((x) => `<li>${esc(ScanMatch.say(x))} <small>(${n0(x.rs)} each)</small></li>`).join('')}</ul></div>`;
    const near = ScanMatch.near(n);
    return `<p class="hint">${n0(n)} isn't a rock or gem signature in the data.${near.length ? ' Closest: ' + near.map((x) => `${n0(x.n)} = ${x.count} × ${esc(x.name)}`).join(', ') + ' (a misread digit?).' : ' It may be a ship, salvage or something else the Mining data doesn\'t cover.'}</p>`;
  }
  function paintScan(body) {
    body.innerHTML = `<div class="mn-sec">
        <div class="mn-sec-h">What did I scan?</div>
        <p class="hint">Ping (scan), then look at the number next to an unknown contact: it's one kind of rock or gem's radar signature times how many there are. Type it here, or ask the AI "I scanned 7770".</p>
        <input class="holo" id="mn-scan-q" inputmode="numeric" placeholder="e.g. 7770" value="${esc(st.scanQ || '')}" autocomplete="off"/>
        <div id="mn-scan-a">${scanAnswer(st.scanQ)}</div>
        ${deskPins() ? '<p class="hint">To keep the numbers you\'re looking for in view while you scan, pin them over the game: <b>Shift+click</b> a row in the <b>Cheat sheet</b>.</p>' : ''}
      </div>
      <div class="mn-sec"><div class="mn-sec-h">Signatures</div><div class="mn-scan-table">${D.ores.filter((o) => o.rs).sort((a, b) => a.rs - b.rs).map((o) => `<span><small>${esc(o.name)}</small>${n0(o.rs)}</span>`).join('')}</div>
        <p class="hint">One of each; a ping adds up all of one kind in a cluster (2 Agricium rocks = 7,770). Gems (3,000 and 4,000) share numbers, so several are listed.</p></div>`;
    const q = body.querySelector('#mn-scan-q');
    q.addEventListener('input', () => { st.scanQ = q.value; body.querySelector('#mn-scan-a').innerHTML = scanAnswer(q.value); });
  }

  function paintSheet(body) {
    const ship = D.ores.filter((o) => o.cat === 'ship' && o.rs).sort((a, b) => a.rs - b.rs);
    const hand = D.ores.filter((o) => groupOf(o) === 'hand' && SHEET.hotspots[o.name] && !/event/.test(SHEET.hotspots[o.name]));
    const roc = D.ores.filter((o) => groupOf(o) === 'vehicle');
    body.innerHTML = `<section class="panel mn-sheet" style="--i:0">
      ${deskPins() ? '<p class="hint mn-pinhint">📌 <b>Shift+click</b> any row to pin it over the game, on the right side of the screen, so it\'s always there while you look (again to unpin; <b>Ctrl+Shift+P</b> hides or shows them in game). <span data-pincount></span></p>' : ''}
      <div class="mn-crewpins" data-crewpins></div>
      <div class="mn-sec"><div class="mn-sec-h">Ship ore radar signatures <span class="count">signature × number of rocks · crack and scoop · per SCU</span></div>
        <div class="mn-tw"><table class="mn-table sheet"><thead><tr><th>Mineral</th>${[1, 2, 3, 4, 5, 6].map((n) => `<th>${n}</th>`).join('')}<th>Rarity</th><th class="l">Hotspots</th><th>Levski</th></tr></thead><tbody>
          ${ship.map((o) => `<tr class="mn-tr" data-ore="${esc(o.name)}" style="--tc:${TIER_C[o.tier]}"><th class="tc">${esc(o.name)}</th>${[1, 2, 3, 4, 5, 6].map((n) => `<td>${n0(o.rs * n)}</td>`).join('')}
            <td class="tc">${esc(o.tier)}</td><td class="mn-wrap">${esc(SHEET.hotspots[o.name] || '')}</td><td>${SHEET.levski[o.name] != null ? signed(SHEET.levski[o.name]) + '%' : ''}</td></tr>`).join('')}
        </tbody></table></div></div>
      <div class="mn-sheet-grid">
        <div class="mn-sec"><div class="mn-sec-h">Other signatures</div>
          <table class="mn-table small"><tbody>${SHEET.signatures.map(([k, v]) => `<tr class="mn-tr" data-pin="sig:${esc(k)}"><th>${k}</th><td>${n0(v)}</td></tr>`).join('')}</tbody></table>
          <p class="mn-hint">A signature that is a multiple of these means that many nodes in one spot, so the number can get very high.</p></div>
        <div class="mn-sec"><div class="mn-sec-h">Hand mining (multi-tool) <span class="count">gems you pick up · per piece</span></div>
          <table class="mn-table small"><tbody>${hand.map((o) => `<tr class="mn-tr" data-ore="${esc(o.name)}"><th>${esc(o.name)}</th><td class="mn-wrap">${esc(SHEET.hotspots[o.name])}</td></tr>`).join('')}</tbody></table></div>
        <div class="mn-sec"><div class="mn-sec-h">Vehicle mining (ROC / ATLS GEO) <span class="count">gems · per piece</span></div>
          <table class="mn-table small"><tbody>${roc.map((o) => `<tr class="mn-tr" data-ore="${esc(o.name)}"><th>${esc(o.name)}</th><td class="mn-wrap">${esc(SHEET.hotspots[o.name] || '')}</td></tr>`).join('')}</tbody></table></div>
        <div class="mn-sec"><div class="mn-sec-h">Event minables</div>
          <table class="mn-table small"><tbody>${SHEET.events.map(([k, v]) => `<tr class="mn-tr" data-pin="ev:${esc(k)}"><th>${k}</th><td>${v}</td></tr>`).join('')}</tbody></table></div>
      </div>
    </section>`;
    loadPins();
  }

  // ---------- pins: shift+click a cheat sheet row to keep it over the game (right side) ----------
  const deskPins = () => !!(App.S.boot && ['win32', 'linux'].includes(App.S.boot.platform) && window.orbit && window.orbit.on && App.call);
  let pinned = []; // the overlay's pins (main.js overlayPrefs().pins)
  const nx = (rs) => [1, 2, 3, 4, 5, 6].map((n) => [String(n), n0(rs * n)]);
  function pinFor(row) {
    const ore = row.dataset.ore && D.ores.find((x) => x.name === row.dataset.ore);
    if (ore) return { id: 'ore:' + ore.name, title: ore.name, note: ore.rs ? `${ore.tier || ''} · × rocks`.replace(/^ · /, '') : ore.tier || '', cols: ore.rs ? nx(ore.rs) : [], text: SHEET.hotspots[ore.name] || '' };
    const k = row.dataset.pin || '';
    const sig = k.startsWith('sig:') && SHEET.signatures.find(([n]) => n === k.slice(4));
    if (sig) return { id: k, title: sig[0], note: '× nodes', cols: nx(sig[1]), text: '' };
    const ev = k.startsWith('ev:') && SHEET.events.find(([n]) => n === k.slice(3));
    if (ev) return { id: k, title: ev[0], note: 'event', cols: [], text: ev[1] };
    return null;
  }
  const pinId = (row) => (row.dataset.ore ? 'ore:' + row.dataset.ore : row.dataset.pin || '');
  function markPins() {
    if (!root) return;
    const ids = new Set(pinned.map((p) => p.id));
    root.querySelectorAll('.mn-sheet [data-ore], .mn-sheet [data-pin]').forEach((r) => r.classList.toggle('pinned', ids.has(pinId(r))));
    const c = root.querySelector('[data-pincount]');
    if (c) c.innerHTML = pinned.length ? `${pinned.length} pinned · <button class="btn-ghost mn-copy" data-pinshare title="Everyone in the crew sees them here and can pin them too">Share with the crew</button> · <button class="btn-ghost mn-copy" data-pinclear>Clear pins</button>` : 'Nothing pinned yet';
    paintCrewPins();
  }
  // ---------- pins shared with the crew (src/logic/shares): everyone sees them; Pin these adds them to yours ----------
  let crewPins = [], crewPinsLoaded = false;
  async function loadCrewPins() {
    try { crewPins = ((await App.call('shares.list')).list || []).filter((x) => x.kind === 'pins'); } catch { crewPins = []; }
    crewPinsLoaded = true;
    paintCrewPins();
  }
  window.addEventListener('crew-share', () => { if (root && root.isConnected) loadCrewPins(); else crewPinsLoaded = false; });
  const ago = (t) => { const m = Math.round((Date.now() - t) / 60e3); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric' }); };
  function paintCrewPins() {
    const el = root && root.querySelector('[data-crewpins]');
    if (!el) return;
    if (!crewPinsLoaded) { loadCrewPins(); return; }
    if (!crewPins.length) { el.innerHTML = ''; return; }
    const have = new Set(pinned.map((p) => p.id));
    el.innerHTML = `<div class="mn-sec-h">Pins shared with the crew <span class="count">what people are looking for</span></div>
      ${crewPins.map((x) => `<div class="mn-crewpin"><div><b>${esc(x.mine ? 'You' : x.fromName)}</b> <small>${ago(x.created_at)}${x.note ? ' · ' + esc(x.note) : ''}</small>
        <div class="mn-crewpin-l">${x.pins.map((p) => `<span class="mn-chip${have.has(p.id) ? ' on' : ''}">📌 ${esc(p.title)}</span>`).join('')}</div></div>
        <span class="grow"></span>
        ${deskPins() && x.pins.some((p) => !have.has(p.id)) ? `<button class="btn-secondary" data-pinthese="${esc(x.id)}">Pin these</button>` : ''}
        ${x.canRemove ? `<button class="btn-ghost" data-unsharepins="${esc(x.id)}" title="${x.mine ? 'Stop sharing' : 'Take it down'}">✕</button>` : ''}</div>`).join('')}`;
  }
  async function loadPins() {
    if (!deskPins()) { paintCrewPins(); return; }
    try { pinned = ((await App.call('game.overlayPrefs')) || {}).pins || []; } catch { pinned = []; }
    markPins();
  }
  async function togglePin(row) {
    const p = pinFor(row);
    if (!p) return;
    const had = pinned.some((x) => x.id === p.id);
    let next = had ? pinned.filter((x) => x.id !== p.id) : [...pinned, p];
    if (next.length > 10) { UI.toast('Pins', 'Up to 10 pins: unpin one first.', 'error'); return; }
    try { pinned = ((await App.call('game.overlayPrefs', { pins: next })) || {}).pins || next; } catch (err) { UI.toast('Pins', err.message, 'error'); return; }
    markPins();
    UI.toast(had ? 'Unpinned' : 'Pinned over the game', had ? p.title : `${p.title} shows on the right side of Star Citizen while the game is in front.`);
  }

  // ---------- clicks ----------
  async function onClick(e) {
    const t = e.target;
    // shift+click a cheat sheet row: pin it over the game
    if (e.shiftKey && deskPins() && t.closest('.mn-sheet')) { const row = t.closest('[data-ore],[data-pin]'); if (row) { e.preventDefault(); return togglePin(row); } }
    if (t.closest('[data-pinshare]')) {
      try { await App.call('shares.add', { kind: 'pins', pins: pinned }); UI.toast('Shared with the crew', `Your ${pinned.length} pin${pinned.length === 1 ? '' : 's'} show for everyone in Mining › Cheat sheet.`); loadCrewPins(); }
      catch (err) { UI.toast('Share', err.message, 'error'); }
      return;
    }
    const pt = t.closest('[data-pinthese]');
    if (pt) {
      const x = crewPins.find((c) => c.id === pt.dataset.pinthese);
      if (!x) return;
      const ids = new Set(pinned.map((p) => p.id)), add = x.pins.filter((p) => !ids.has(p.id));
      const next = [...pinned, ...add].slice(0, 10);
      try { pinned = ((await App.call('game.overlayPrefs', { pins: next })) || {}).pins || next; } catch (err) { UI.toast('Pins', err.message, 'error'); return; }
      markPins();
      UI.toast('Pinned over the game', pinned.length >= 10 && next.length < pinned.length + add.length ? 'Up to 10 pins: some didn\'t fit.' : `${add.map((p) => p.title).join(', ')} show on the right side of Star Citizen.`);
      return;
    }
    const us = t.closest('[data-unsharepins]');
    if (us) {
      try { await App.call('shares.remove', us.dataset.unsharepins); crewPins = crewPins.filter((c) => c.id !== us.dataset.unsharepins); paintCrewPins(); UI.toast('Share removed', 'It no longer shows for the crew.'); }
      catch (err) { UI.toast('Share', err.message, 'error'); }
      return;
    }
    if (t.closest('[data-pinclear]')) { try { pinned = ((await App.call('game.overlayPrefs', { pins: [] })) || {}).pins || []; } catch {} markPins(); UI.toast('Pins', 'Cleared: nothing pinned over the game.'); return; }
    const sys = t.closest('[data-sys]');
    if (sys) { st.sys = sys.dataset.sys; return paint(); }
    const meth = t.closest('[data-meth]');
    if (meth) { st.method = meth.dataset.meth; return paint(); }
    const copy = t.closest('[data-copy-rs]');
    if (copy) {
      const o = D.ores.find((x) => x.name === copy.dataset.copyRs);
      const text = `${o.name} RS: ${Array.from({ length: 6 }, (_, i) => o.rs * (i + 1)).join(', ')}`;
      try { await navigator.clipboard.writeText(text); UI.toast('Copied', text); } catch { UI.toast('Copy failed', text, 'error'); }
      return;
    }
    const req = t.closest('[data-req-ore]');
    if (req) { const o = D.ores.find((x) => x.name === req.dataset.reqOre); return App.go('requests', { prefill: { title: req.dataset.reqOre, kind: 'ore', unit: o && isGem(o) ? 'pieces' : 'SCU' } }); }
    const gear = t.closest('[data-gear]');
    if (gear) {
      // Redraw in place: keep the scroll position and skip the panel's entry animation.
      const old = root.querySelector('section.mn-gear');
      const top = old ? old.scrollTop : 0;
      st.gearOpen = st.gearOpen === gear.dataset.gear ? null : gear.dataset.gear;
      paint();
      const now = root.querySelector('section.mn-gear');
      if (now) { now.style.animation = 'none'; now.scrollTop = top; }
      return;
    }
    const ore = t.closest('[data-ore]');
    if (ore) {
      const switching = st.tab !== 'ores';
      st.ore = ore.dataset.ore;
      if (switching) { st.tab = 'ores'; st.q = ''; render(root); return; }
      root.querySelectorAll('.mn-row').forEach((r) => r.classList.toggle('on', r.dataset.ore === st.ore));
      paintOre();
      if (matchMedia('(max-width: 760px)').matches) root.querySelector('#mn-detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const place = t.closest('[data-place]');
    if (place) {
      const switching = st.tab !== 'places';
      st.place = place.dataset.place;
      if (switching) { st.tab = 'places'; st.q = ''; render(root); return; }
      root.querySelectorAll('.mn-row').forEach((r) => r.classList.toggle('on', r.dataset.place === st.place));
      paintPlace();
      if (matchMedia('(max-width: 760px)').matches) root.querySelector('#mn-detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  return { render, PLACES };
})();
