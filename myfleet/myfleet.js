// My Fleet: the ships you own and what is fitted on each. Add ships (two of the same is
// fine), give them a name, note how you got them, the insurance and where they are
// parked, and keep each one's loadout: fit it in the DPS Calculator and save it back, or
// put a crew build on it. Kept on this PC per person (api 'fleet.*'); the DPS tab's
// "my hangar" list is the ships in here.
Views.fleet = (() => {
  const { esc } = UI;
  const n0 = (v) => Math.round(Number(v) || 0).toLocaleString();
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch { return d; } };
  const st = { list: null, builds: [], sel: null, q: '', sort: load('fleet.sort', 'added') };
  const SORTS = [['added', 'Newest first'], ['name', 'A–Z'], ['role', 'Role'], ['dps', 'Most DPS'], ['cargo', 'Biggest hold']];
  let root = null;
  let saveT = null;

  const entry = (id) => (st.list || []).find((e) => e.id === id) || null;
  const dpsOf = (e) => { const l = MyFleet.loadout(e); return l ? l.stats.s : 0; };

  function render(el, params = {}) {
    root = el;
    root.innerHTML = `
      <div class="mf">
        <div class="view-head">
          <div><h1>My Fleet</h1><div class="sub">Your ships and what is fitted on each · kept on this PC</div></div>
          <span class="grow"></span>
          <button class="btn-primary" data-add>+ Add a ship</button>
        </div>
        <div class="mf-sum" id="mf-sum"></div>
        <div class="mn-body">
          <section class="panel mn-list-panel" style="--i:0">
            <div class="mn-filters">
              <input class="holo mn-search" type="search" data-q placeholder="Search your ships, names, places…" value="${esc(st.q)}" autocomplete="off">
              <div class="mn-chips"><span class="mf-sort-l">Sort</span>${SORTS.map(([v, l]) => `<button class="mn-chip" data-sort="${v}">${l}</button>`).join('')}</div>
            </div>
            <div class="mn-count" id="mf-count"></div>
            <div class="mn-list" id="mf-list"></div>
          </section>
          <section class="panel mn-detail" id="mf-detail" style="--i:1"></section>
        </div>
        <div class="mn-credit">Loadouts use the DPS Calculator's data and maths (erkul.games); holds and prices from the ship lists in the app. Your fleet stays on this PC.</div>
      </div>`;
    const box = root.querySelector('.mf');
    box.addEventListener('click', onClick);
    box.addEventListener('input', onInput);
    box.addEventListener('change', onChange);
    // Always fetch again: the DPS tab may have just saved a loadout.
    reload().then(() => {
      if (params.id && entry(params.id)) st.sel = params.id;
      else if (params.ship) { const e = st.list.find((x) => x.ship === params.ship); if (e) st.sel = e.id; }
      if (!entry(st.sel)) st.sel = st.list[0] ? st.list[0].id : null;
      if (root === el && el.isConnected) paint();
    });
    if (st.list) paint();
  }

  async function reload() {
    const [list, builds] = await Promise.all([App.call('fleet.get').catch(() => []), App.call('loadouts.list').catch(() => [])]);
    st.list = list || [];
    st.builds = builds || [];
  }
  // Save the whole fleet (shortly after typing stops, at once otherwise).
  function save(now = true) {
    clearTimeout(saveT);
    const go = () => App.call('fleet.set', st.list).then((l) => { if (Array.isArray(l)) st.list = l; }).catch(() => {});
    if (now) return go();
    saveT = setTimeout(go, 500);
    return null;
  }

  function sorted() {
    const words = st.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const list = st.list.filter((e) => {
      const i = MyFleet.info(e.ship);
      const text = `${e.ship} ${e.name} ${e.at} ${e.note} ${e.ins} ${MyFleet.HOW[e.how] || ''} ${i.role} ${i.career}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
    const by = {
      added: (a, b) => b.added - a.added,
      name: (a, b) => MyFleet.label(a).localeCompare(MyFleet.label(b)),
      role: (a, b) => MyFleet.info(a.ship).role.localeCompare(MyFleet.info(b.ship).role) || MyFleet.label(a).localeCompare(MyFleet.label(b)),
      dps: (a, b) => dpsOf(b) - dpsOf(a),
      cargo: (a, b) => MyFleet.info(b.ship).cargo - MyFleet.info(a.ship).cargo,
    }[st.sort] || (() => 0);
    return list.sort(by);
  }

  function paint() {
    if (!root || !st.list) return;
    paintSum();
    paintList();
    paintDetail();
  }

  function paintSum() {
    const l = st.list;
    const infos = l.map((e) => MyFleet.info(e.ship));
    const cargo = infos.reduce((t, i) => t + (i.cargo || 0), 0);
    const crew = infos.reduce((t, i) => t + (Number(i.crew) || 0), 0);
    const priced = infos.filter((i) => i.price);
    const value = priced.reduce((t, i) => t + i.price, 0);
    const dps = l.reduce((t, e) => t + dpsOf(e), 0);
    const custom = l.filter((e) => (e.fit || []).length).length;
    const box = (k, v, s = '') => `<div class="mf-stat"><small>${k}</small><b>${v}</b>${s ? `<span>${s}</span>` : ''}</div>`;
    root.querySelector('#mf-sum').innerHTML = l.length ? [
      box('Ships', n0(l.length), `${custom} with custom parts`),
      box('Cargo hold', `${n0(cargo)} <em>SCU</em>`, 'all ships together'),
      box('Crew seats', n0(crew), 'to fly everything'),
      box('Sustained DPS', n0(dps), 'every ship’s guns'),
      box('In-game value', value ? `${n0(value)} <em>aUEC</em>` : '—', priced.length < l.length ? `${priced.length} of ${l.length} sold in game` : 'cheapest shop prices'),
    ].join('') : '';
  }

  function paintList() {
    root.querySelectorAll('[data-sort]').forEach((b) => b.classList.toggle('on', b.dataset.sort === st.sort));
    const list = sorted();
    root.querySelector('#mf-count').textContent = st.list.length ? `${list.length} of ${st.list.length} ship${st.list.length === 1 ? '' : 's'}` : '';
    root.querySelector('#mf-list').innerHTML = !st.list.length
      ? '<div class="empty"><span class="orb">No ships yet</span>Press “+ Add a ship” to start your fleet. Ships marked “+ My Fleet” on the DPS tab show up here too.</div>'
      : !list.length ? '<div class="empty"><span class="orb">Nothing found</span>Try another word.</div>'
        : list.map((e) => {
          const i = MyFleet.info(e.ship);
          const d = dpsOf(e);
          return `<button class="mn-row ${e.id === st.sel ? 'on' : ''}" data-sel="${esc(e.id)}">
            <span class="mn-row-main"><b>${esc(MyFleet.label(e))}</b><small>${e.name ? `${esc(i.short)} · ` : ''}${esc(i.role || i.career || i.maker)}${e.at ? ` · ${esc(e.at)}` : ''} · <em class="${(e.fit || []).length ? 'mf-custom' : ''}">${esc(MyFleet.fitText(e))}</em></small></span>
            <span class="mn-row-num">${d ? `<b>${n0(d)}</b><small>sustained dps</small>` : i.cargo ? `<b>${n0(i.cargo)}</b><small>SCU</small>` : ''}</span>
          </button>`;
        }).join('');
  }

  function paintDetail() {
    const box = root.querySelector('#mf-detail');
    const e = entry(st.sel);
    if (!e) { box.innerHTML = `<div class="empty"><span class="orb">My Fleet</span>${st.list.length ? 'Pick a ship.' : 'Add the ships you own to keep track of them and their loadouts.'}</div>`; return; }
    const i = MyFleet.info(e.ship);
    const lo = MyFleet.loadout(e);
    const builds = st.builds.filter((b) => b.ship === e.ship);
    const opt = (v, l, cur) => `<option value="${esc(v)}" ${cur === v ? 'selected' : ''}>${esc(l)}</option>`;
    const ins = MyFleet.INS.includes(e.ins) ? MyFleet.INS : [...MyFleet.INS, e.ins];
    const same = st.list.filter((x) => x.ship === e.ship).length;
    const card = (k, v, s = '', cls = '') => `<div class="dp-card ${cls}"><small>${k}</small><b>${v}</b><span>${s}</span></div>`;
    box.innerHTML = `
      <div class="mn-ore-head">
        <div class="grow"><h2>${esc(MyFleet.label(e))}</h2><div class="mn-tags">
          ${e.name ? `<span class="mn-tag">${esc(e.ship)}</span>` : i.maker ? `<span class="mn-tag">${esc(i.maker)}</span>` : ''}
          ${i.role ? `<span class="mn-tag">${esc(i.role)}</span>` : ''}${i.career && i.career !== i.role ? `<span class="mn-tag">${esc(i.career)}</span>` : ''}
          ${i.crew ? `<span class="mn-tag plain">${esc(i.crew)} crew</span>` : ''}${i.size ? `<span class="mn-tag plain">Size ${esc(i.size)}</span>` : ''}
          ${i.cargo ? `<span class="mn-tag plain">${n0(i.cargo)} SCU hold</span>` : ''}${i.price ? `<span class="mn-tag plain" title="Cheapest in-game shop price">${n0(i.price)} aUEC</span>` : ''}
          ${same > 1 ? `<span class="mn-tag plain">You have ${same}</span>` : ''}
        </div></div>
      </div>
      <div class="mf-form">
        <div class="field"><label for="mf-name">Name</label><input id="mf-name" class="holo" data-f="name" maxlength="40" value="${esc(e.name)}" placeholder="${esc(i.short)}"></div>
        <div class="field"><label for="mf-how">How you got it</label><select id="mf-how" class="holo" data-f="how">${Object.entries(MyFleet.HOW).map(([v, l]) => opt(v, l, e.how)).join('')}</select></div>
        <div class="field"><label for="mf-ins">Insurance</label><select id="mf-ins" class="holo" data-f="ins">${ins.map((v) => opt(v, v || 'Not set', e.ins)).join('')}</select></div>
        <div class="field"><label for="mf-at">Where it is</label><input id="mf-at" class="holo" data-f="at" maxlength="60" value="${esc(e.at)}" placeholder="e.g. Area18, Port Olisar, Pyro"></div>
        <div class="field mf-note"><label for="mf-note">Notes</label><textarea id="mf-note" class="holo" data-f="note" maxlength="500" rows="2" placeholder="Paint, upgrades, what you use it for…">${esc(e.note)}</textarea></div>
      </div>
      <div class="mn-sec"><div class="mn-sec-h">Loadout <span class="count">${esc(MyFleet.fitText(e))}</span>
        <span class="grow"></span>
        ${lo ? `${builds.length ? `<select class="holo mf-build" data-build><option value="">Put a crew build on it…</option>${builds.map((b) => `<option value="${esc(b.id)}">${esc(b.name)} · ${esc(b.mine ? 'you' : b.by)}</option>`).join('')}</select>` : ''}
        ${(e.fit || []).length ? '<button class="btn-ghost" data-stock>Back to stock</button>' : ''}
        <button class="btn-primary" data-dps>Fit it in the DPS Calculator</button>` : ''}</div>
        ${!lo ? '<div class="mn-hint">The app has no loadout data for this ship, so only its details are kept.</div>' : `
        ${lo.miss ? `<div class="mn-hint warn">${lo.miss} saved part${lo.miss === 1 ? '' : 's'} no longer fit${lo.miss === 1 ? 's' : ''} this ship (the game data changed): fit it again in the DPS Calculator.</div>` : ''}
        <div class="dp-cards mf-cards">
          ${card('Σ Alpha', n0(lo.stats.a), 'one volley')}
          ${card('Sustained DPS', n0(lo.stats.s), 'with heat and recharge', 'hi')}
          ${card('Burst DPS', n0(lo.stats.b), 'until it overheats')}
          ${card('Missiles', n0(lo.stats.mis), lo.stats.misN ? `${lo.stats.misN} missile${lo.stats.misN === 1 ? '' : 's'}` : 'none')}
          ${card('Shield HP', n0(lo.stats.hp), lo.stats.hp ? `${n0(lo.stats.rg)} hp/s regen` : 'no shields')}
        </div>
        <div class="mf-groups">${lo.groups.map((g) => `<div class="mf-group"><div class="mf-group-h">${esc(g.title)}</div>
          ${g.items.map((p) => `<div class="mf-part ${p.changed ? 'changed' : ''}"><span class="mf-n">${p.n > 1 ? `<b>${p.n}×</b> ` : ''}${esc(p.name)}</span>
            <span class="mf-meta">S${esc(p.size)}${p.grade ? ` · ${esc(p.grade)}` : ''}${p.maker ? ` · ${esc(p.maker)}` : ''}${p.changed ? ' <span class="dp-new">changed</span>' : ''}${p.crafted ? ' <span class="dp-new">crafted</span>' : ''}</span></div>`).join('')}
        </div>`).join('')}</div>`}
      </div>
      <div class="mf-foot">
        <span class="mf-dates">Added ${new Date(e.added).toLocaleDateString()}${e.upd && e.upd - e.added > 60e3 ? ` · changed ${new Date(e.upd).toLocaleDateString()}` : ''}</span>
        <span class="grow"></span>
        <button class="btn-ghost" data-copy title="Add another one of this ship, with the same parts">+ Another one</button>
        <button class="btn-ghost mf-del" data-del>Remove from fleet</button>
      </div>`;
  }

  async function onClick(ev) {
    const t = ev.target;
    if (t.closest('[data-add]')) { addShip(); return; }
    const so = t.closest('[data-sort]');
    if (so) { st.sort = so.dataset.sort; try { localStorage.setItem('fleet.sort', JSON.stringify(st.sort)); } catch {} paintList(); return; }
    const s = t.closest('[data-sel]');
    if (s) {
      st.sel = s.dataset.sel;
      root.querySelectorAll('#mf-list .mn-row').forEach((r) => r.classList.toggle('on', r.dataset.sel === st.sel));
      paintDetail();
      if (matchMedia('(max-width: 760px)').matches) root.querySelector('#mf-detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const e = entry(st.sel);
    if (!e) return;
    if (t.closest('[data-dps]')) { await save(); App.go('dps', { ship: e.ship, fleet: e.id, fit: e.fit, name: MyFleet.label(e) }); return; }
    if (t.closest('[data-stock]')) { Object.assign(e, { fit: [], build: '', stats: null, upd: Date.now() }); await save(); paint(); return; }
    if (t.closest('[data-copy]')) {
      const c = { ...e, id: undefined, name: e.name ? `${e.name} II` : '', added: Date.now(), upd: Date.now() };
      st.list.push(c);
      await save();
      st.sel = st.list[st.list.length - 1].id;
      paint();
      return;
    }
    if (t.closest('[data-del]')) {
      const ok = await UI.confirm({ title: 'Remove from My Fleet?', text: `${MyFleet.label(e)} and its loadout will be taken out of your fleet.`, ok: 'Remove', danger: true });
      if (!ok) return;
      st.list = st.list.filter((x) => x.id !== e.id);
      await save();
      st.sel = st.list[0] ? st.list[0].id : null;
      paint();
    }
  }

  function onInput(ev) {
    const q = ev.target.closest('[data-q]');
    if (q) { st.q = q.value; paintList(); return; }
    const f = ev.target.closest('[data-f]');
    const e = entry(st.sel);
    if (!f || !e || f.tagName === 'SELECT') return;
    e[f.dataset.f] = f.value;
    e.upd = Date.now();
    save(false);
    if (f.dataset.f === 'name' || f.dataset.f === 'at') { paintList(); root.querySelector('#mf-detail h2').textContent = MyFleet.label(e); }
  }

  async function onChange(ev) {
    const e = entry(st.sel);
    if (!e) return;
    const f = ev.target.closest('select[data-f]');
    if (f) { e[f.dataset.f] = f.value; e.upd = Date.now(); save(); return; }
    const b = ev.target.closest('[data-build]');
    if (b && b.value) {
      const build = st.builds.find((x) => x.id === b.value);
      if (!build) return;
      Object.assign(e, { fit: build.fit, build: build.name, stats: build.stats || null, upd: Date.now() });
      await save();
      paint();
      UI.toast('Build fitted', `${MyFleet.label(e)} now has “${build.name}”.`);
    }
  }

  // Pick a ship to add: type to search every ship the app knows.
  function addShip() {
    const back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = `<div class="panel modal mf-add"><div class="panel-title">Add a ship to My Fleet</div>
      <input class="holo" data-aq placeholder="Ship name, maker or role… e.g. cutlass, carrack, mining" autocomplete="off">
      <div class="mf-add-list" data-al></div>
      <div class="actions"><button class="btn-secondary" data-no>Close</button></div></div>`;
    const q = back.querySelector('[data-aq]'), out = back.querySelector('[data-al]');
    const cat = MyFleet.catalog();
    const draw = () => {
      const words = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const hits = cat.filter((s) => words.every((w) => `${s.n} ${s.role} ${s.career}`.toLowerCase().includes(w))).slice(0, 80);
      out.innerHTML = hits.length ? hits.map((s) => {
        const have = st.list.filter((e) => e.ship === s.n).length;
        return `<button class="mn-row" data-pick="${esc(s.n)}"><span class="mn-row-main"><b>${esc(MyFleet.short(s.n, s.maker))}</b><small>${esc([s.maker, s.role || s.career].filter(Boolean).join(' · '))}${s.fit ? '' : ' · no loadout data'}${have ? ` · <em class="mf-custom">you have ${have}</em>` : ''}</small></span><span class="mn-row-num">+</span></button>`;
      }).join('') : '<div class="empty">No ship by that name.</div>';
    };
    const close = () => { back.remove(); removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    back.addEventListener('input', draw);
    back.addEventListener('click', async (e) => {
      if (e.target === back || e.target.closest('[data-no]')) { close(); return; }
      const p = e.target.closest('[data-pick]');
      if (!p) return;
      close();
      st.list.push({ ship: p.dataset.pick, added: Date.now(), upd: Date.now(), fit: [] });
      await save();
      st.sel = st.list[st.list.length - 1].id;
      st.q = '';
      const s = root.querySelector('[data-q]');
      if (s) s.value = '';
      paint();
      UI.toast('Added to My Fleet', `${MyFleet.short(p.dataset.pick, '')} has stock parts: fit it in the DPS Calculator to change them.`);
    });
    addEventListener('keydown', onKey);
    document.body.appendChild(back);
    draw();
    q.focus();
  }

  // The fleet or the crew's builds changed somewhere else (sync, the DPS tab).
  async function refresh() {
    if (!root || !root.isConnected || !st.list) return;
    const active = document.activeElement;
    if (active && root.contains(active) && /INPUT|TEXTAREA|SELECT/.test(active.tagName)) return;
    await reload();
    if (!entry(st.sel)) st.sel = st.list[0] ? st.list[0].id : null;
    paint();
  }

  return { render, refresh };
})();
