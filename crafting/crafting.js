// Crafting: every Star Citizen crafting blueprint, what it takes to make, how
// material quality changes the result, and which missions give the blueprint.
// Data: shared/crafting-data.js (sccrafter.com; game data via StarBreaker).
Views.crafting = (() => {
  const { esc, icons } = UI;
  const D = window.SC_CRAFT || { props: [], missions: [], regions: [], blueprints: [] };
  const CATS = ['Armor', 'Personal weapons', 'Ammo', 'Ship components', 'Ship weapons', 'Mission items'];
  const SUB = { powerplant: 'Power plant', cooler: 'Cooler', shield: 'Shield', quantumdrive: 'Quantum drive', radar: 'Radar', refuelling: 'Refuelling', mininglaser: 'Mining laser', salvage: 'Salvage', laser: 'Laser', ballistic: 'Ballistic', tractorbeam: 'Tractor beam', Other: 'Other' };
  const PIECES = ['Helmet', 'Core', 'Arms', 'Legs', 'Backpack', 'Undersuit'];
  const LIMIT = 250; // rows drawn at once; search narrows it

  const BPS = D.blueprints.map(([name, cat, size, sub, secs, reward, slots, missions, stats], i) => {
    const piece = cat === 'Armor' ? PIECES.find((p) => new RegExp(`\\b${p}\\b`, 'i').test(name)) || '' : '';
    const subLabel = sub ? SUB[sub] || sub.charAt(0).toUpperCase() + sub.slice(1) : piece;
    const mats = slots.map((s) => s[2]);
    return { id: i, name, cat, size, sub: subLabel, secs, reward: !!reward, slots, missions, stats, mats, text: `${name} ${cat} ${subLabel} ${mats.join(' ')}`.toLowerCase() };
  });
  const MATERIALS = [...new Set(BPS.flatMap((b) => b.mats))].sort();
  const oreNames = new Set(((window.SC_MINING && SC_MINING.ores) || []).map((o) => o.name));

  const st = { q: '', cat: 'all', how: 'all', mat: '', bp: null, quality: 0, slotQ: new Map() }; // SC Crafter starts at quality 0
  let root = null;

  const time = (s) => {
    if (!s) return 'instant';
    const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return [d && `${d}d`, h && `${h}h`, m && `${m}m`, x && `${x}s`].filter(Boolean).join(' ');
  };
  const amt = (s) => (s[4] ? `${s[3]}×` : `${+(s[3] * s[1]).toFixed(3)} SCU`);
  const num = (v) => (Math.abs(v) >= 100 ? Math.round(v).toLocaleString() : String(+Number(v).toFixed(3)));

  function render(el, params = {}) {
    root = el;
    if (params.material) { st.mat = params.material; st.q = ''; }
    // From the app-wide search: show that blueprint, list narrowed to its name.
    if (params.bp != null && BPS[params.bp]) Object.assign(st, { bp: +params.bp, q: BPS[params.bp].name, cat: 'all', how: 'all', mat: '' });
    root.innerHTML = `
      <div class="crafting">
        <div class="view-head">
          <div><h1>Crafting</h1><div class="sub">Star Citizen ${esc(String(D.version || '').replace(/^Alpha\s*/i, ''))} · ${BPS.length.toLocaleString()} blueprints</div></div>
          <span class="grow"></span>${DataSync.button('crafting')}
        </div>
        <div class="mn-body">
          <section class="panel mn-list-panel" style="--i:0">
            <div class="mn-filters">
              <input class="holo mn-search" type="search" placeholder="Search a blueprint, part or material…" value="${esc(st.q)}" autocomplete="off">
              <div class="mn-chips" id="cr-cats"></div>
              <div class="mn-chips">
                <span id="cr-how"></span>
                <select class="holo mn-sort" id="cr-mat"><option value="">Any material</option>${MATERIALS.map((m) => `<option ${st.mat === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select>
              </div>
            </div>
            <div class="mn-count" id="cr-count"></div>
            <div class="mn-list" id="cr-list"></div>
          </section>
          <section class="panel mn-detail" id="cr-detail" style="--i:1"></section>
        </div>
        <div class="mn-credit">Blueprint data: <b>SC Crafter</b> (sccrafter.com, from the game files via StarBreaker), ${esc(D.version || '')}. Unofficial fan data.</div>
      </div>`;
    const s = root.querySelector('.mn-search');
    s.addEventListener('input', () => { st.q = s.value; paintList(); });
    root.querySelector('#cr-mat').addEventListener('change', (e) => { st.mat = e.target.value; paintList(); });
    root.querySelector('.mn-filters').addEventListener('click', (e) => {
      const b = e.target.closest('[data-k]');
      if (!b) return;
      st[b.dataset.k] = b.dataset.v;
      paintList();
    });
    root.querySelector('#cr-list').addEventListener('click', (e) => {
      const b = e.target.closest('[data-bp]');
      if (!b) return;
      st.bp = Number(b.dataset.bp);
      root.querySelectorAll('.mn-row').forEach((r) => r.classList.toggle('on', Number(r.dataset.bp) === st.bp));
      paintBp();
      if (matchMedia('(max-width: 760px)').matches) root.querySelector('#cr-detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    root.querySelector('#cr-detail').addEventListener('click', onDetailClick);
    root.querySelector('#cr-detail').addEventListener('input', onQuality);
    paintList();
  }

  function filtered() {
    const words = st.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return BPS.filter((b) => (st.cat === 'all' || b.cat === st.cat)
      && (st.how === 'all' || (st.how === 'reward') === b.reward)
      && (!st.mat || b.mats.includes(st.mat))
      && words.every((w) => b.text.includes(w)));
  }

  function paintList() {
    const c = (k, v, l) => `<button class="mn-chip ${st[k] === v ? 'on' : ''}" data-k="${k}" data-v="${v}">${l}</button>`;
    root.querySelector('#cr-cats').innerHTML = [c('cat', 'all', 'All'), ...CATS.map((x) => c('cat', x, x))].join('');
    root.querySelector('#cr-how').innerHTML = [c('how', 'all', 'Any'), c('how', 'start', 'Known at start'), c('how', 'reward', 'Mission reward')].join('');
    const list = filtered();
    if (st.bp == null || !list.some((b) => b.id === st.bp)) st.bp = list.length ? list[0].id : st.bp;
    root.querySelector('#cr-count').textContent = list.length > LIMIT ? `Showing ${LIMIT} of ${list.length.toLocaleString()}: search to narrow it down` : `${list.length.toLocaleString()} blueprint${list.length === 1 ? '' : 's'}`;
    root.querySelector('#cr-list').innerHTML = list.length ? list.slice(0, LIMIT).map((b) => `
      <button class="mn-row ${b.id === st.bp ? 'on' : ''}" data-bp="${b.id}">
        <span class="sy-ico">${b.cat === 'Armor' ? icons.crew : /weapons|Ammo/.test(b.cat) ? icons.ammo : b.cat === 'Ship components' ? icons.tech : icons.other}</span>
        <span class="mn-row-main"><b>${esc(b.name)}</b><small>${esc(b.cat)}${b.size != null ? ` S${b.size}` : ''}${b.sub ? ' · ' + esc(b.sub) : ''} · ${esc(b.mats.join(', '))}</small></span>
        <span class="mn-row-num">${b.reward ? '<small class="cr-reward">reward</small>' : '<small>known</small>'}<small>${time(b.secs)}</small></span>
      </button>`).join('') : '<div class="empty"><span class="orb">Nothing found</span>Try another name or clear the filters.</div>';
    paintBp();
  }

  // Quality bonuses, worked out exactly as SC Crafter does. A band is
  // [stat, from q, to q, x start, x end, (+ start, + end)]. For a stat, the band that holds
  // the quality is used (else its first band); the multiplier becomes a percent, (x - 1) * 100,
  // and the flat part stays a number. Recoil handling and smoothness flip sign.
  const LOWER_BETTER = new Set(['weapon_recoil_kick', 'quantum_fuelrequirement', 'weapon_spread']);
  const FLIPPED = new Set(['weapon_recoil_handling', 'weapon_recoil_smoothness']);
  const label = (k) => (D.labels && D.labels[k] ? D.labels[k][0] : k);
  const unit = (k) => (D.labels && D.labels[k] ? D.labels[k][1] : '');
  function bandValue(q, [, q0, q1, m0, m1, a0, a1]) {
    if (q0 === q1) return { pct: (m0 - 1) * 100, add: a0 ?? 0 };
    const t = (q - q0) / (q1 - q0);
    return { pct: (m0 + (m1 - m0) * t - 1) * 100, add: a0 !== undefined ? a0 + (a1 - a0) * t : 0 };
  }
  function bonus(key, bands, q) {
    const band = bands.find((m) => q >= m[1] && q <= m[2]) || bands[0];
    const v = bandValue(q, band);
    return FLIPPED.has(key) ? { pct: -v.pct, add: -v.add } : v;
  }
  const sign = (v, pct) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}${pct ? '%' : ''}`;
  const tone = (key, v) => (LOWER_BETTER.has(key) ? (v >= 0 ? 'bad' : 'good') : (v >= 0 ? 'good' : 'bad'));
  function bonusHtml(key, { pct, add }) {
    const hasPct = Math.abs(pct) > 0.001, hasAdd = Math.abs(add) > 0.001;
    if (!hasPct && !hasAdd) return `<em class="zero">${sign(0, true)}</em>`;
    return `${hasPct ? `<em class="${tone(key, pct)}">${sign(pct, true)}</em>` : ''}${hasAdd ? `<em class="${tone(key, add)}">${sign(add, false)}</em>` : ''}`;
  }
  const byStat = (mods) => {
    const by = new Map();
    for (const m of mods) (by.get(m[0]) || by.set(m[0], []).get(m[0])).push(m);
    return by;
  };
  function effects(mods, q) {
    return [...byStat(mods).entries()].map(([p, bands]) => {
      const key = D.props[p];
      const flip = FLIPPED.has(key) ? -1 : 1;
      const range = [...bands].sort((a, b) => a[1] - b[1]).map((m) => {
        const lo = bandValue(m[1], m), hi = bandValue(m[2], m);
        const one = (v) => [Math.abs(v.pct) > 0.001 || !(Math.abs(v.add) > 0.001) ? sign(flip * v.pct, true) : '', Math.abs(v.add) > 0.001 ? sign(flip * v.add, false) : ''].filter(Boolean).join(' ');
        return `${m[1]}–${m[2]}: ${one(lo) === one(hi) ? one(lo) : `${one(lo)} → ${one(hi)}`}`;
      }).join(' · ');
      return `<span class="cr-eff"><b>${esc(label(key))}</b><span class="cr-val">${bonusHtml(key, bonus(key, bands, q))}</span><small>${esc(range)}</small></span>`;
    }).join('');
  }

  // Each material has its own quality; only materials that change a stat get a slider.
  // Slider range as SC Crafter: from the material's min quality (or the first band) to the last band.
  const qRange = (s) => s[6].length ? [Math.max(s[5] || 0, Math.min(...s[6].map((m) => m[1]))), Math.max(...s[6].map((m) => m[2]))] : [0, 1000];
  const slotQ = (b, i) => {
    const [lo, hi] = qRange(b.slots[i]);
    const k = `${b.id}:${i}`;
    return Math.min(hi, Math.max(lo, st.slotQ.has(k) ? st.slotQ.get(k) : st.quality));
  };
  const bonusSlots = (b) => b.slots.map((s, i) => i).filter((i) => b.slots[i][6].length);

  function slotsHtml(b) {
    return b.slots.map((s, i) => `
          <div class="cr-slot ${s[6].length ? 'has-bonus' : ''}">
            <div class="cr-slot-h"><span class="cr-part">${esc(s[0])}${s[1] > 1 ? ` ×${s[1]}` : ''}</span>
              ${!s[4] && oreNames.has(s[2]) ? `<button class="cr-mat" data-ore="${esc(s[2])}" title="Where to mine it">${icons.mining}${esc(s[2])}</button>` : `<span class="cr-mat static">${esc(s[2])}</span>`}
              <span class="cr-amt">${esc(amt(s))}</span>${s[5] > 0 ? `<span class="mn-tag">min quality ${s[5]}</span>` : ''}</div>
            ${s[6].length ? `
              <label class="cr-q slot"><span>${esc(s[2])} quality</span><input type="range" min="${qRange(s)[0]}" max="${qRange(s)[1]}" step="1" value="${slotQ(b, i)}" data-slotq="${i}"><b data-qv="${i}">${slotQ(b, i)}</b></label>
              <div class="cr-effs" data-effs="${i}">${effects(s[6], slotQ(b, i))}</div>`
              : '<div class="cr-none">No bonus stats: this material’s quality doesn’t change the result.</div>'}
          </div>`).join('');
  }

  // Final combined modifiers, as SC Crafter: percents and flat bonuses from every material are
  // added up, then Final = (base + flat) * (1 + percent / 100).
  const fmtNum = (v, d) => v.toLocaleString(undefined, { maximumFractionDigits: d });
  function resultStats(b) {
    const sum = new Map();
    b.slots.forEach((s, i) => {
      for (const [p, bands] of byStat(s[6])) {
        const key = D.props[p], v = bonus(key, bands, slotQ(b, i));
        const t = sum.get(key) || { pct: 0, add: 0 };
        t.pct += v.pct; t.add += v.add;
        sum.set(key, t);
      }
    });
    const base = b.stats || {};
    const cards = [...sum.entries()].map(([key, t]) => {
      const m = base[key];
      const lower = LOWER_BETTER.has(key) || key === 'armor_temperaturemin';
      const final = m != null ? (m + t.add) * (1 + t.pct / 100) : null;
      const cls = final == null || Math.abs(final - m) < 0.001 ? '' : (lower ? final < m : final > m) ? 'up' : 'down';
      const u = unit(key) ? ` ${esc(unit(key))}` : '';
      return `<div class="cr-final"><div class="cr-final-h"><small>${esc(label(key))}</small><span class="cr-val">${bonusHtml(key, t)}</span></div>
        ${m != null ? `<div class="cr-final-b"><span><small>Base</small>${fmtNum(m, 3)}${u}</span><span class="r"><small>Final</small><b class="cr-res ${cls}">${fmtNum(final, 2)}${u}</b></span></div>` : ''}</div>`;
    });
    const plain = Object.entries(base).filter(([k]) => !sum.has(k)).map(([k, v]) => `<div class="cr-final"><div class="cr-final-h"><small>${esc(label(k))}</small></div><div class="cr-final-b"><span><small>Base</small>${fmtNum(v, 3)}${unit(k) ? ` ${esc(unit(k))}` : ''}</span></div></div>`);
    return cards.concat(plain).join('');
  }

  function paintBp() {
    const box = root.querySelector('#cr-detail');
    const b = BPS.find((x) => x.id === st.bp);
    if (!b) { box.innerHTML = '<div class="empty">Pick a blueprint.</div>'; return; }
    const totals = new Map();
    for (const s of b.slots) if (!s[4]) totals.set(s[2], +((totals.get(s[2]) || 0) + s[3] * s[1]).toFixed(3));
    const missions = b.missions.map(([mi, chance, rs]) => ({ name: (D.missions[mi] || ['?'])[0], off: !!(D.missions[mi] || [])[1], chance, where: rs.map((r) => D.regions[r]).join(', ') }))
      .sort((x, y) => x.off - y.off || x.name.localeCompare(y.name));
    const hasResult = bonusSlots(b).length || Object.keys(b.stats || {}).length;
    box.innerHTML = `
      <div class="mn-ore-head"><span class="sy-ico big">${b.cat === 'Armor' ? icons.crew : /weapons|Ammo/.test(b.cat) ? icons.ammo : b.cat === 'Ship components' ? icons.tech : icons.other}</span>
        <div class="grow"><h2>${esc(b.name)}</h2><div class="mn-tags"><span class="mn-tag">${esc(b.cat)}${b.size != null ? ` · size ${b.size}` : ''}</span>${b.sub ? `<span class="mn-tag">${esc(b.sub)}</span>` : ''}<span class="mn-tag ${b.reward ? 'haz' : ''}">${b.reward ? 'Blueprint from missions' : 'Known from the start'}</span></div></div>
        <div class="mn-price"><b>${time(b.secs)}</b><small>craft time</small></div>
      </div>
      <div class="mn-sec"><div class="mn-sec-h">Materials <span class="count">${bonusSlots(b).length ? `${bonusSlots(b).length} of ${b.slots.length} give bonus stats: set each one’s quality` : 'no material quality bonuses on this blueprint'}</span></div>
        ${bonusSlots(b).length > 1 ? `<label class="cr-q all"><span>Set all materials</span><input type="range" min="0" max="1000" step="1" value="${st.quality}" id="cr-quality"><b id="cr-qv">${st.quality}</b></label>` : ''}
        <div class="cr-slots" id="cr-slots">${slotsHtml(b)}</div>
        ${totals.size ? `<div class="cr-total">Total: ${[...totals].map(([m, v]) => `<b>${v} SCU</b> ${esc(m)}`).join(' · ')}</div>` : ''}
      </div>
      ${hasResult ? `<div class="mn-sec"><div class="mn-sec-h">Final combined modifiers <span class="count">all materials at the qualities set above</span></div><div class="cr-finals" id="cr-result">${resultStats(b)}</div></div>` : ''}
      <div class="mn-sec"><div class="mn-sec-h">How to get the blueprint <span class="count">${b.reward ? `${missions.length} mission${missions.length === 1 ? '' : 's'}` : ''}</span>${window.BP && BP.find(b.name) ? `<button class="btn-secondary mn-copy" data-bp-tab="${esc(b.name)}">Contractors &amp; ranks →</button>` : ''}</div>
        ${(() => { // who gives it and the rank needed (Blueprints tab data)
          const x = window.BP && BP.find(b.name);
          const rs = x && x.key === BP.norm(b.name) ? BP.routes(x) : [];
          return rs.length ? `<div class="cr-ranks">${rs.slice(0, 6).map((r) => `<span class="wk-chip"><b>${esc(r.faction)}</b> from ${esc(r.rank)}${r.rep ? ` (${r.rep.toLocaleString()} rep)` : ''}</span>`).join('')}${rs.length > 6 ? `<span class="dim">+${rs.length - 6} more</span>` : ''}</div>` : '';
        })()}
        ${b.reward ? (missions.length ? `<div class="cr-missions">${missions.map((m) => `
          <div class="cr-mission ${m.off ? 'off' : ''}"><span><b>${esc(m.name)}</b><small>${esc(m.where)}${m.off ? ' · not in the game right now' : ''}</small></span><span class="cr-chance">${m.chance}%</span></div>`).join('')}</div>`
          : '<div class="mn-hint">A mission reward, but no mission is listed for it yet.</div>')
        : '<div class="mn-hint">Everyone has this blueprint from the start. Bring the materials to a crafting station.</div>'}
      </div>
      ${App.can('requests') ? `<div class="mn-actions"><button class="btn-secondary" data-req-bp="${b.id}">${icons.requests} Ask the crew for the materials</button></div>` : ''}`;
  }

  function onQuality(e) {
    const t = e.target, box = root.querySelector('#cr-detail');
    const b = BPS.find((x) => x.id === st.bp);
    if (!b) return;
    const paintResult = () => { const r = box.querySelector('#cr-result'); if (r) r.innerHTML = resultStats(b); };
    if (t.id === 'cr-quality') {
      st.quality = Number(t.value);
      box.querySelector('#cr-qv').textContent = st.quality;
      for (const i of bonusSlots(b)) st.slotQ.delete(`${b.id}:${i}`);
      box.querySelector('#cr-slots').innerHTML = slotsHtml(b);
      return paintResult();
    }
    if (t.dataset.slotq == null) return;
    const i = Number(t.dataset.slotq), q = Number(t.value);
    st.slotQ.set(`${b.id}:${i}`, q);
    box.querySelector(`[data-qv="${i}"]`).textContent = q;
    box.querySelector(`[data-effs="${i}"]`).innerHTML = effects(b.slots[i][6], q);
    paintResult();
  }

  function onDetailClick(e) {
    const ore = e.target.closest('[data-ore]');
    if (ore) return App.go('mining', { ore: ore.dataset.ore });
    const bpTab = e.target.closest('[data-bp-tab]');
    if (bpTab) return App.go('blueprints', { bp: bpTab.dataset.bpTab });
    const req = e.target.closest('[data-req-bp]');
    if (req) {
      const b = BPS.find((x) => x.id === Number(req.dataset.reqBp));
      const totals = new Map();
      for (const s of b.slots) totals.set(s[2], +((totals.get(s[2]) || 0) + (s[4] ? s[3] : s[3] * s[1])).toFixed(3));
      const note = `To craft: ${[...totals].map(([m, v]) => `${v}${b.slots.find((s) => s[2] === m)[4] ? '×' : ' SCU'} ${m}`).join(', ')}`;
      App.go('requests', { prefill: { title: `Materials for ${b.name}`.slice(0, 60), kind: 'ore', unit: '', note: note.slice(0, 240) } });
    }
  }

  return { render };
})();
