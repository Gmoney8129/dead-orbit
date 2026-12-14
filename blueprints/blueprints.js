// Blueprints: every crafting blueprint and how to get it: the missions that pay it out,
// who gives them, the rank (and reputation) needed and where. A second view goes the
// other way: pick a contractor and see what each rank with them opens up. Mark the
// blueprints you own (kept on this PC, localStorage 'bp.own').
// Data: shared/blueprint-data.js via shared/bp-lib.js (window.BP).
Views.blueprints = (() => {
  const { esc } = UI;
  const D = BP.D;
  const n0 = (v) => Math.round(Number(v) || 0).toLocaleString();
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const own = new Set(load('bp.own', []));
  const st = { mode: 'bps', q: '', type: 'all', fac: 'all', sys: 'all', earn: true, lawful: false, mine: false, sort: 'name', sel: null, rfac: null, ...load('bp.opt', {}) };
  const keep = () => { const { q, sel, ...o } = st; save('bp.opt', o); };
  const TYPES = [...new Set(BP.all.map((b) => b.ty))].filter(Boolean);
  const FACS = BP.factions();
  const SYS = [...new Set(D.ms.flatMap((m) => m.sys))].filter(Boolean).sort();
  const time = (s) => (s >= 3600 ? `${Math.floor(s / 3600)}h ${Math.round((s % 3600) / 60)}m` : s >= 60 ? `${Math.round(s / 60)}m` : `${s}s`);
  const sizeTag = (b) => [b.sz != null && b.sz !== '' ? 'S' + b.sz : '', b.g, b.cl].filter(Boolean).join(' · ');
  // Cached per blueprint: its routes and a text to search.
  const R = new Map();
  const routes = (b) => R.get(b.i) || (R.set(b.i, BP.routes(b)), R.get(b.i));
  const TEXT = new Map(BP.all.map((b) => [b.i, `${b.n} ${b.mf} ${BP.typeLabel(b.ty)} ${b.mat.map((x) => x[0]).join(' ')} ${[...new Set(b.m.map(([i]) => D.ms[i].c + ' ' + D.ms[i].f))].join(' ')}`.toLowerCase()]));
  const easiestRep = (b) => { const r = routes(b)[0]; return r ? r.rep ?? 1e9 : 2e9; };

  let root = null;
  function render(el, params = {}) {
    root = el;
    if (params.q != null) { st.mode = 'bps'; st.q = params.q; st.type = 'all'; st.fac = 'all'; st.sys = 'all'; st.mine = false; st.earn = false; st.sel = null; }
    if (params.bp) { st.mode = 'bps'; const b = BP.find(params.bp); if (b) { st.sel = b.i; if (!visible(b)) { st.q = ''; st.type = 'all'; st.fac = 'all'; st.sys = 'all'; st.mine = false; st.earn = false; st.lawful = false; } } }
    if (params.faction) { const f = BP.faction(params.faction); if (f) { st.mode = 'rep'; st.rfac = f; } }
    root.innerHTML = `
      <div class="bp">
        <div class="view-head">
          <div><h1>Blueprints</h1><div class="sub">How to get every crafting blueprint: the missions, who gives them and the rank you need</div></div>
          <span class="grow"></span>
          <div class="mn-tabs">
            <button class="mn-tab" data-mode="bps">Blueprints</button>
            <button class="mn-tab" data-mode="rep">By contractor &amp; rank</button>
          </div>
          ${DataSync.button('blueprints')}
        </div>
        <div class="bp-main" id="bp-main"></div>
        <div class="mn-credit">Blueprints and missions: <b>sc-toolbox.com</b> and <b>sc-craft.tools</b>, cross-checked (${esc((D.sources || []).join(' · '))}). Reputation per rank from sc-craft.tools. Missions rotate and patches change rewards: check in game.</div>
      </div>`;
    const box = root.querySelector('.bp');
    box.addEventListener('click', onClick);
    box.addEventListener('input', onInput);
    box.addEventListener('change', onChange);
    paint();
  }

  function paint() {
    root.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === st.mode));
    const main = root.querySelector('#bp-main');
    if (st.mode === 'rep') { main.innerHTML = repHtml(); return; }
    const opt = (v, l, cur) => `<option value="${esc(v)}" ${cur === v ? 'selected' : ''}>${esc(l)}</option>`;
    main.innerHTML = `<div class="mn-body">
      <section class="panel mn-list-panel" style="--i:0">
        <div class="mn-filters">
          <input class="holo mn-search" type="search" data-q placeholder="Blueprint, maker, material, contractor…" value="${esc(st.q)}" autocomplete="off">
          <div class="mn-chips">${[['all', 'All'], ...TYPES.map((t) => [t, BP.typeLabel(t)])].map(([v, l]) => `<button class="mn-chip ${st.type === v ? 'on' : ''}" data-type="${esc(v)}">${esc(l)}</button>`).join('')}</div>
          <div class="bp-sel">
            <select class="holo" data-fac>${opt('all', 'Any contractor', st.fac)}${FACS.map((f) => opt(f, f, st.fac)).join('')}</select>
            <select class="holo" data-sys>${opt('all', 'Any system', st.sys)}${SYS.map((s) => opt(s, s, st.sys)).join('')}</select>
          </div>
          <div class="mn-chips">
            <button class="mn-chip ${st.earn ? 'on' : ''}" data-flag="earn">Can be earned</button>
            <button class="mn-chip ${st.lawful ? 'on' : ''}" data-flag="lawful">Lawful missions</button>
            <button class="mn-chip ${st.mine ? 'on' : ''}" data-flag="mine">✓ Mine</button>
            <span class="grow"></span>
            <select class="holo mn-sort" data-sort>${[['name', 'A–Z'], ['rank', 'Lowest rank first'], ['missions', 'Most missions']].map(([v, l]) => opt(v, l, st.sort)).join('')}</select>
          </div>
        </div>
        <div class="mn-count" id="bp-count"></div>
        <div class="mn-list" id="bp-list"></div>
      </section>
      <section class="panel mn-detail" id="bp-detail" style="--i:1"></section>
    </div>`;
    paintList();
    paintDetail();
  }

  function visible(b, words = st.q.trim().toLowerCase().split(/\s+/).filter(Boolean)) {
    if (st.type !== 'all' && b.ty !== st.type) return false;
    if (st.mine && !own.has(b.n)) return false;
    if (st.earn && !b.m.length && b.how !== 'default' && b.how !== 'event') return false;
    if (st.fac !== 'all' || st.sys !== 'all' || st.lawful) {
      const ok = b.m.some(([i]) => { const m = D.ms[i]; return (st.fac === 'all' || m.f === st.fac) && (st.sys === 'all' || m.sys.includes(st.sys)) && (!st.lawful || !m.il); });
      if (!ok) return false;
    }
    const t = TEXT.get(b.i);
    return words.every((w) => t.includes(w));
  }
  function filtered() {
    const words = st.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const list = BP.all.filter((b) => visible(b, words));
    const by = {
      name: (a, b) => a.n.localeCompare(b.n),
      rank: (a, b) => easiestRep(a) - easiestRep(b) || a.n.localeCompare(b.n),
      missions: (a, b) => b.m.length - a.m.length || a.n.localeCompare(b.n),
    }[st.sort];
    return by ? list.sort(by) : list;
  }

  function paintList() {
    const list = filtered();
    if (!list.some((b) => b.i === st.sel)) st.sel = list.length ? list[0].i : null;
    root.querySelector('#bp-count').textContent = `${n0(list.length)} blueprint${list.length === 1 ? '' : 's'} · ${own.size} marked mine`;
    // Long lists: draw the first 400 (search narrows it).
    root.querySelector('#bp-list').innerHTML = list.slice(0, 400).map((b) => {
      const r = routes(b)[0];
      const how = r ? `${esc(r.faction)} · ${esc(r.rank)}${r.rep ? ` (${n0(r.rep)})` : ''}` : b.how === 'default' ? 'Default blueprint' : b.how === 'event' ? 'Event reward' : 'Not earnable yet';
      return `<button class="mn-row ${b.i === st.sel ? 'on' : ''}" data-pick="${b.i}">
        <span class="bp-ico t-${esc(b.ty)}">${esc(BP.typeLabel(b.ty).slice(0, 1))}</span>
        <span class="mn-row-main"><b>${own.has(b.n) ? '<i class="bp-own">✓</i> ' : ''}${esc(b.n)}</b><small>${esc(how)}</small></span>
        <span class="mn-row-num">${b.m.length ? `<b>${b.m.length}</b><small>mission${b.m.length === 1 ? '' : 's'}</small>` : `<small>${esc(sizeTag(b))}</small>`}</span>
      </button>`;
    }).join('') + (list.length > 400 ? `<div class="mn-hint">Showing 400 of ${n0(list.length)}: search to narrow it down.</div>` : '')
      || '<div class="empty"><span class="orb">Nothing found</span>Try another word or clear the filters.</div>';
  }

  function missionRow(m) {
    return `<tr>
      <th class="l">${esc(m.t)}${m.once ? ' <small class="bp-tag">once</small>' : ''}${m.il ? ' <small class="bp-tag il">illegal</small>' : ''}${m.cs ? ' <small class="bp-tag il">crimestat</small>' : ''}</th>
      <td class="l">${esc(m.ty || '—')}</td>
      <td class="l"><b>${esc(m.r || 'None')}</b>${m.rep ? `<small class="tr-sub">${n0(m.rep)} rep</small>` : ''}</td>
      <td class="l"><small>${esc(m.sys.join(', ') || '—')}${m.pl.length ? `<br>${esc(m.pl.slice(0, 4).join(', '))}${m.pl.length > 4 ? '…' : ''}` : ''}</small></td>
      <td>${m.pay ? n0(m.pay) : '—'}</td>
      <td>${m.dc < 100 ? `${m.dc}%` : '100%'}</td>
    </tr>`;
  }
  function paintDetail() {
    const box = root.querySelector('#bp-detail');
    const b = BP.all[st.sel];
    if (!b) { box.innerHTML = '<div class="empty">Pick a blueprint.</div>'; return; }
    const rs = routes(b), mine = own.has(b.n), how = BP.howText(b);
    const crafting = window.SC_CRAFT && SC_CRAFT.blueprints ? SC_CRAFT.blueprints.findIndex((x) => BP.norm(x[0]) === b.key) : -1;
    box.innerHTML = `
      <div class="mn-ore-head"><span class="bp-ico big t-${esc(b.ty)}">${esc(BP.typeLabel(b.ty).slice(0, 1))}</span>
        <div class="grow"><h2>${esc(b.n)}</h2><div class="mn-tags"><span class="mn-tag">${esc(BP.typeLabel(b.ty))}</span>${sizeTag(b) ? `<span class="mn-tag">${esc(sizeTag(b))}</span>` : ''}${b.mf ? `<span class="mn-tag">${esc(b.mf)}</span>` : ''}</div></div>
        <button class="btn-secondary bp-mine ${mine ? 'on' : ''}" data-own="${b.i}">${mine ? '✓ I have it' : 'Mark as mine'}</button>
      </div>
      <div class="mn-stats">
        <div><small>Craft time</small><b>${b.s ? time(b.s) : '—'}</b></div>
        <div><small>Missions</small><b>${b.m.length || '—'}</b></div>
        <div><small>Contractors</small><b>${rs.length || '—'}</b></div>
        <div><small>Lowest rank</small><b>${rs[0] ? esc(rs[0].rank) : '—'}</b>${rs[0] && rs[0].rep ? `<span class="tr-sub">${n0(rs[0].rep)} rep with ${esc(rs[0].faction)}</span>` : rs[0] ? `<span class="tr-sub">${esc(rs[0].faction)}</span>` : ''}</div>
      </div>
      ${b.mat.length ? `<div class="mn-sec"><div class="mn-sec-h">Materials${crafting >= 0 ? `<button class="btn-secondary mn-copy" data-craft="${crafting}">Open in Crafting</button>` : ''}</div>
        <div class="bp-mats">${b.mat.map(([n, q]) => `<span class="wk-chip">${esc(n)} <b>${q < 1 ? `${Math.round(q * 100)} cSCU` : `${+q.toFixed(2)} SCU`}</b></span>`).join('')}</div></div>` : ''}
      <div class="mn-sec"><div class="mn-sec-h">How to get it</div>
        ${how ? `<div class="mn-hint">${esc(how)}</div>` : ''}
        ${rs.map((r) => `<div class="bp-route">
          <div class="bp-route-h"><b>${esc(r.faction)}</b>${r.contractors.length && r.contractors.join() !== r.faction ? `<small>${esc(r.contractors.join(', '))}</small>` : ''}
            <span class="grow"></span><span class="mn-tag ${r.rep ? 'haz' : ''}">From ${esc(r.rank)}${r.rep ? ` · ${n0(r.rep)} rep` : ''}</span>
            <button class="btn-ghost bp-link" data-rfac="${esc(r.faction)}">All their ranks →</button></div>
          <div class="mn-tw"><table class="mn-table bp-table"><thead><tr><th class="l">Mission</th><th class="l">Type</th><th class="l">Rank needed</th><th class="l">Where</th><th>Payout</th><th>Drop</th></tr></thead>
          <tbody>${r.missions.map(missionRow).join('')}</tbody></table></div>
        </div>`).join('')}
      </div>`;
  }

  // ---- by contractor & rank ----
  function repHtml() {
    const fac = st.rfac && FACS.includes(st.rfac) ? st.rfac : FACS[0];
    st.rfac = fac;
    const f = D.factions[fac] || { ladders: {}, contractors: [] };
    const tiers = BP.unlocks(fac);
    const count = (x) => BP.all.filter((b) => routes(b).some((r) => r.faction === x)).length;
    return `<div class="mn-body">
      <section class="panel mn-list-panel" style="--i:0">
        <div class="mn-count">${FACS.length} contractors that pay out blueprints</div>
        <div class="mn-list">${FACS.map((x) => `<button class="mn-row ${x === fac ? 'on' : ''}" data-rfac="${esc(x)}">
          <span class="mn-row-main"><b>${esc(x)}</b><small>${esc(Object.keys(D.factions[x].ladders).join(' · ') || 'No rank ladder')}</small></span>
          <span class="mn-row-num"><b>${count(x)}</b><small>blueprints</small></span></button>`).join('')}</div>
      </section>
      <section class="panel mn-detail" style="--i:1">
        <div class="mn-ore-head"><div class="grow"><h2>${esc(fac)}</h2><div class="mn-tags">${f.contractors.map((c) => `<span class="mn-tag">${esc(c)}</span>`).join('')}</div></div></div>
        ${Object.entries(f.ladders).map(([lad, ranks]) => `<div class="mn-sec"><div class="mn-sec-h">${esc(lad)} ranks <span class="count">reputation needed for each</span></div>
          <div class="bp-ladder">${ranks.map((r) => `<div class="bp-rung"><b>${esc(r[1])}</b><small>${r[2] == null ? 'rep not known' : r[2] === 0 ? 'start' : n0(r[2]) + ' rep'}</small></div>`).join('')}</div></div>`).join('')}
        <div class="mn-sec"><div class="mn-sec-h">What each rank opens up <span class="count">blueprints whose easiest ${esc(fac)} mission needs that rank</span></div>
          ${tiers.map((t) => `<div class="bp-tier">
            <div class="bp-tier-h"><b>${esc(t.rank)}</b><span class="mn-tag ${t.rep ? 'haz' : ''}">${t.rep == null ? 'rep not known' : t.rep === 0 ? 'no rep needed' : n0(t.rep) + ' rep'}</span><small>${t.bps.length} blueprint${t.bps.length === 1 ? '' : 's'} · ${t.missions.size} mission${t.missions.size === 1 ? '' : 's'}</small></div>
            <div class="bp-chips">${t.bps.sort((a, b) => a.n.localeCompare(b.n)).map((b) => `<button class="wk-chip bp-go ${own.has(b.n) ? 'mine' : ''}" data-bp="${b.i}">${own.has(b.n) ? '✓ ' : ''}${esc(b.n)}</button>`).join('')}</div>
          </div>`).join('') || '<div class="empty">No blueprints from this contractor.</div>'}
        </div>
      </section>
    </div>`;
  }

  // ---- events ----
  function onClick(e) {
    const t = e.target.closest('button, a');
    if (!t) return;
    if (t.dataset.mode) { st.mode = t.dataset.mode; keep(); paint(); return; }
    if (t.dataset.type) { st.type = t.dataset.type; keep(); paint(); return; }
    if (t.dataset.flag) { st[t.dataset.flag] = !st[t.dataset.flag]; keep(); paint(); return; }
    if (t.dataset.pick) { st.sel = +t.dataset.pick; root.querySelectorAll('#bp-list .mn-row').forEach((r) => r.classList.toggle('on', r === t)); paintDetail(); return; }
    if (t.dataset.own) {
      const b = BP.all[+t.dataset.own];
      if (own.has(b.n)) own.delete(b.n); else own.add(b.n);
      save('bp.own', [...own]);
      FX.sound('confirm');
      paintList(); paintDetail();
      return;
    }
    if (t.dataset.rfac) { st.mode = 'rep'; st.rfac = t.dataset.rfac; keep(); paint(); root.querySelector('.mn-detail').scrollTop = 0; return; }
    if (t.dataset.bp) {
      const b = BP.all[+t.dataset.bp];
      st.mode = 'bps'; st.sel = b.i;
      if (!visible(b)) { st.q = ''; st.type = 'all'; st.fac = 'all'; st.sys = 'all'; st.mine = false; st.earn = false; st.lawful = false; }
      keep(); paint();
      const row = root.querySelector(`#bp-list [data-pick="${b.i}"]`);
      if (row) row.scrollIntoView({ block: 'center' });
      return;
    }
    if (t.dataset.craft) { App.go('crafting', { bp: +t.dataset.craft }); return; }
  }
  function onInput(e) {
    if (e.target.matches('[data-q]')) { st.q = e.target.value; paintList(); paintDetail(); }
  }
  function onChange(e) {
    const t = e.target;
    if (t.matches('[data-fac]')) st.fac = t.value;
    else if (t.matches('[data-sys]')) st.sys = t.value;
    else if (t.matches('[data-sort]')) st.sort = t.value;
    else return;
    keep(); paintList(); paintDetail();
  }

  return { render, owned: () => own };
})();
