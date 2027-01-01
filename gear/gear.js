// Gear: what you carry and wear on foot. Weapons: every handheld gun with its attachments, its damage at
// any distance and how many shots each part of a body takes. Armor: put a set together piece by piece,
// see it in 3D (desktop app, from the player's own game files) and what it does for you.
// Numbers: shared/kit-data.js from the game files; sums: gear-calc.js. Saved builds stay on this PC.
Views.gear = (() => {
  const { esc } = UI;
  const C = window.GearCalc, K = C.K;
  const n0 = (v) => Math.round(+v || 0).toLocaleString(), n1 = (v) => (Math.abs(v) >= 100 ? n0(v) : String(+(+v || 0).toFixed(1))), sec = (v) => (Number.isFinite(v) ? `${v < 10 ? v.toFixed(2) : v.toFixed(1)} s` : '—');
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch { return d; } };
  const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const TYPES = ['Pistol', 'SMG', 'Rifle', 'LMG', 'HMG', 'Sniper', 'Shotgun', 'Crossbow', 'Launcher'].filter((t) => K.guns.some((g) => g.t === t));
  const SLOT = { br: 'Barrel', op: 'Optic', ub: 'Underbarrel' };
  const LINE = ['var(--accent)', '#ffb454', '#c39bff']; // the gun you look at, and up to two next to it
  const PLAIN = 'rsi_odyssey_undersuit_01_01_01';

  const st = { mode: 'guns', q: '', type: 'all', sort: 'dps', gun: 'P4-AR Rifle', m: 0, at: 20, who: 'player', armor: 'medium', hp: 100, cmp: [],
    slot: 0, aq: '', cls: 'all', mk: 'all', sold: false, suit: {}, ...load('gear.opt', {}) };
  const build = load('gear.att', {}); // gun -> { br, op, ub, mag }: what you put on each
  let saved = load('gear.saved', []), root = null, more = 0, view = null, off = false, alive = 0;
  const shapes = new Map();
  const store = () => { const { q, aq, ...o } = st; keep('gear.opt', o); keep('gear.att', build); };
  const gunOf = (n) => K.guns.find((g) => g.n === n);
  const attsOf = (g) => { const b = build[g.n] || {}; return ['br', 'op', 'ub'].map((s) => b[s] && C.options(g, s).find((a) => a.n === b[s])).filter(Boolean); };
  const opts = (g, o = {}) => ({ atts: attsOf(g), mag: (build[g.n] || {}).mag, at: st.at, who: st.who, armor: st.armor, health: st.hp, ...o });

  // where an item is sold and whether it can be made: the Find It and Crafting tabs' own data
  let shopIx = null, bpIx = null;
  const itemAt = (n) => { if (!shopIx) { shopIx = new Map(); ((window.SC_ITEMS || {}).i || []).forEach((x, i) => shopIx.set(x[0].toLowerCase(), { i, sold: (x[5] || []).length })); } return shopIx.get(String(n).toLowerCase()); };
  const bpAt = (n) => { if (!bpIx) { bpIx = new Map(); ((window.SC_CRAFT || {}).blueprints || []).forEach((b, i) => bpIx.set(String(b[0]).toLowerCase(), i)); } return bpIx.get(String(n).toLowerCase()); };

  function render(el, p = {}) {
    root = el; alive++;
    if (p.gun && gunOf(p.gun)) { st.mode = 'guns'; st.gun = p.gun; st.m = 0; st.q = ''; }
    if (p.view) st.mode = p.view === 'armor' ? 'armor' : 'guns';
    if (p.armor && C.ARMORS.some((a) => a[0] === p.armor)) st.armor = p.armor;
    if (p.at != null) st.at = Math.max(0, Math.min(1000, +p.at || 0));
    if (p.wear) { const x = C.armor().find((a) => a.n === p.wear); if (x) { st.mode = 'armor'; st.slot = x.s; st.aq = ''; for (const y of C.setOf(x)) st.suit[C.SLOTS[y.s]] = y.n; } }
    root.innerHTML = `<div class="ge">
      <div class="view-head"><div><h1>Gear</h1><div class="sub">Handheld guns and armor · numbers from the Star Citizen game files (${esc(K.build.replace('sc-alpha-', 'Alpha '))})</div></div><span class="grow"></span>
        <div class="mn-tabs"><button class="mn-tab" data-mode="guns">Weapons</button><button class="mn-tab" data-mode="armor">Armor</button></div></div>
      <div class="ge-main"></div>
      <div class="mn-credit">Damage, fire rates, protection and sizes: read from the game's own files. Shops: UEX. Unofficial Star Citizen fan creation; game content © Cloud Imperium.</div></div>`;
    const box = root.querySelector('.ge');
    box.addEventListener('click', onClick); box.addEventListener('input', onInput); box.addEventListener('change', onChange);
    box.addEventListener('pointermove', hover); box.addEventListener('pointerleave', () => hover(null));
    paint();
  }
  function paint() {
    root.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === st.mode));
    const main = root.querySelector('.ge-main');
    if (st.mode === 'armor') {
      main.innerHTML = `<div class="mn-body ge-ar"><section class="panel mn-list-panel"><div class="mn-filters"></div><div class="mn-count"></div><div class="mn-list"></div></section>
        <section class="panel mn-detail ge-suit"><div class="ge-fig"><div class="ge-stage"></div><div class="ge-note"></div></div><div class="ge-info"></div></section></div>`;
      armorFilters(); armorList(); suit();
    } else {
      main.innerHTML = '<div class="mn-body"><section class="panel mn-list-panel"><div class="mn-filters"></div><div class="mn-count"></div><div class="mn-list"></div></section><section class="panel mn-detail ge-gun"></section></div>';
      gunFilters(); gunList(); gunDetail();
    }
  }
  const $ = (s) => root && root.querySelector(s);
  const chip = (attr, v, on, text) => `<button class="mn-chip ${on ? 'on' : ''}" data-${attr}="${esc(v)}">${text}</button>`;
  const opt = (v, l, on) => `<option value="${esc(v)}" ${on ? 'selected' : ''}>${esc(l)}</option>`;

  // ---------- weapons ----------
  function gunFilters() {
    $('.mn-filters').innerHTML = `<input class="holo mn-search" type="search" data-gq placeholder="Gun, maker or paint…" value="${esc(st.q)}" autocomplete="off">
      <div class="mn-chips">${[['all', 'All'], ...TYPES.map((t) => [t, t])].map(([v, l]) => chip('gtype', v, st.type === v, `${l} <small>${v === 'all' ? K.guns.length : K.guns.filter((g) => g.t === v).length}</small>`)).join('')}</div>
      <select class="holo mn-sort" data-gsort aria-label="Order">${[['dps', 'Most damage a second'], ['per', 'Most damage a shot'], ['ttk', 'Quickest kill (your target below)'], ['er', 'Longest range'], ['name', 'A–Z']].map(([v, l]) => opt(v, l, st.sort === v)).join('')}</select>`;
  }
  function gunList() {
    const w = st.q.toLowerCase().split(/\s+/).filter(Boolean);
    const rows = K.guns.filter((g) => (st.type === 'all' || g.t === st.type) && w.every((x) => `${g.n} ${g.t} ${g.mk} ${(g.sk || []).join(' ')}`.toLowerCase().includes(x))).map((g) => ({ g, r: C.best(g, opts(g, { zone: 'torso' })).r }));
    const by = { dps: (a, b) => b.r.dps - a.r.dps, per: (a, b) => b.r.per - a.r.per, ttk: (a, b) => a.r.ttk - b.r.ttk, er: (a, b) => (b.g.er || 0) - (a.g.er || 0), name: () => 0 }[st.sort];
    const big = (x) => (st.type === 'all' && /dps|per/.test(st.sort) && x.g.t === 'Launcher' ? 1 : 0); // made for vehicles: after the guns
    rows.sort((a, b) => big(a) - big(b) || by(a, b) || a.g.n.localeCompare(b.g.n));
    $('.mn-count').textContent = `${rows.length} guns${st.sort === 'ttk' ? ` · torso, ${label(st.armor).toLowerCase()}, ${st.at} m` : st.at ? ` · at ${st.at} m` : ''}`;
    const show = (r, g) => (st.sort === 'per' ? [n1(r.per), 'a shot'] : st.sort === 'ttk' ? [sec(r.ttk), r.shots ? `${r.shots} shot${r.shots === 1 ? '' : 's'}` : 'beam'] : st.sort === 'er' ? [g.er ? g.er + ' m' : '—', 'effective'] : [n1(r.dps), 'DPS']);
    $('.mn-list').innerHTML = rows.map(({ g, r }) => { const [a, b] = show(r, g); return `<button class="mn-row ${g.n === st.gun ? 'on' : ''}" data-gun="${esc(g.n)}"><span class="mn-row-main"><b>${esc(g.n)}</b><small>${esc(g.t)}${g.mk ? ' · ' + esc(g.mk) : ''}${g.er ? ` · ${g.er} m` : ''}</small></span><span class="mn-row-num"><b>${a}</b><small>${b}</small></span></button>`; }).join('') || '<div class="empty">No gun fits that.</div>';
  }
  const label = (a) => (C.ARMORS.find((x) => x[0] === a) || ['', ''])[1];
  const change = (x, good) => { const p = Math.round((x - 1) * 100); return p ? `<span class="${(p > 0) === good ? 'ok' : 'bad'}">${p > 0 ? '+' : ''}${p}%</span>` : ''; };
  function attText(a) {
    const e = a.e, t = [], f = (k, n, flip) => { if (e[k] != null && e[k] !== 1) t.push(`${n} ${e[k] > 1 ? '+' : '−'}${Math.abs(Math.round((e[k] - 1) * 100))}%`); };
    if (e.z || e.z2 > 1) t.push(`${e.z || 1}x${e.z2 > (e.z || 1) ? ` to ${e.z2}x` : ''}`);
    f('d', 'damage'); f('r', 'fire rate'); f('v', 'bullet speed'); f('s1', 'spread'); f('sn', 'sound'); f('h', 'heat');
    const k = ((e.ry || 1) + (e.rp || 1)) / 2; if (Math.abs(k - 1) > 0.004) t.push(`recoil ${k > 1 ? '+' : '−'}${Math.abs(Math.round((k - 1) * 100))}%`);
    return t.join(', ');
  }
  function gunDetail() {
    const g = gunOf(st.gun) || K.guns[0], box = $('.ge-gun'); if (!box) return;
    st.gun = g.n; if (st.m >= g.m.length) st.m = 0;
    const r = C.gun(g, st.m, opts(g)), b = build[g.n] || {}, it = itemAt(g.n), bp = bpAt(g.n), m = g.m[st.m][1];
    const pick = (s) => { const l = C.options(g, s); return `<label><small>${SLOT[s]}</small><select class="holo" data-att="${s}" ${l.length ? '' : 'disabled'}>${opt('', l.length ? 'Nothing' : 'No place for one', !b[s])}${l.map((a) => opt(a.n, a.n + (attText(a) ? ` · ${attText(a)}` : ''), a.n === b[s])).join('')}</select></label>`; };
    const stat = (l, v, sub = '') => `<div><small>${l}</small><b>${v}</b>${sub ? `<span class="tr-sub">${sub}</span>` : ''}</div>`;
    const zones = [['head', 'Head'], ['torso', 'Torso'], ['arms', 'Arms'], ['legs', 'Legs']].map(([z, l]) => { const x = C.gun(g, st.m, opts(g, { zone: z })); return `<div class="ge-zone"><small>${l}</small><b>${x.out ? 'Out of range' : x.beam ? sec(x.ttk) : Number.isFinite(x.shots) ? `${n0(x.shots)} shot${x.shots === 1 ? '' : 's'}` : '—'}</b><span>${x.out ? '' : x.beam ? 'of beam' : `${sec(x.ttk)}${x.reload ? ' + a reload' : ''}`}</span><i>${n1(x.hit)} health ${x.beam ? 'a second' : 'a shot'}</i></div>`; }).join('');
    const kinds = r.types.map((x, i) => (x > 0.005 ? `${n1(x)} ${C.TYPES[i].toLowerCase()}` : '')).filter(Boolean).join(' + ');
    box.innerHTML = `<div class="mn-ore-head"><div class="grow"><h2>${esc(g.n)}</h2><div class="mn-tags"><span class="mn-tag">${esc(g.t)}</span>${g.mk ? `<span class="mn-tag">${esc(g.mk)}</span>` : ''}${g.er ? `<span class="mn-tag">Effective to ${g.er} m</span>` : ''}${g.kg ? `<span class="mn-tag">${n1(g.kg)} kg</span>` : ''}</div></div>
        <div class="ge-acts"><button class="btn-secondary" data-cmp="${esc(g.n)}">${st.cmp.includes(g.n) ? '✓ Comparing' : '+ Compare'}</button><button class="btn-secondary" data-savegun>☆ Save</button>${it ? `<button class="btn-secondary" data-find="${it.i}">${it.sold ? 'Where to buy' : 'In Find It'}</button>` : ''}${bp != null ? `<button class="btn-secondary" data-craft="${bp}">Craft it</button>` : ''}</div></div>
      ${savedHtml('gun')}
      ${g.m.length > 1 ? `<div class="mn-chips ge-modes"><small>Fires</small>${g.m.map((x, i) => chip('fire', i, i === st.m, esc(x[0]))).join('')}</div>` : ''}
      <div class="ge-picks">${['br', 'op', 'ub'].map(pick).join('')}<label><small>Magazine</small><select class="holo" data-att="mag" ${g.mg.length > 1 ? '' : 'disabled'}>${g.mg.map(([n, c]) => opt(c, `${n0(c)} rounds`, c === (b.mag || g.dm))).join('')}</select></label></div>
      <div class="mn-stats">
        ${stat('Damage a second', n1(r.dps), !r.beam && r.burst > 1 && !r.charge && r.hold < r.dps - 0.5 ? `${n1(r.hold)} with its pauses` : r.charge && !r.beam ? 'with charging' : st.at ? `at ${st.at} m` : '')}
        ${r.beam ? '' : stat('Damage a shot', n1(r.per), esc(kinds))}${r.beam ? stat('Damage', 'Beam', esc(kinds)) : stat('Fire rate', `${n0(r.rpm)} rpm`, r.charge ? `charge ${sec(r.charge)}` : r.burst > 1 ? `${r.burst} at a time` : change(C.effects(attsOf(g))('r'), true))}
        ${stat('Magazine', n0(r.cap), r.beam ? `${sec(r.empty)} of beam` : `empty in ${sec(r.empty)}`)}
        ${r.beam ? stat('Reach', `${r.range[1]} m`, r.range[0] < r.range[1] ? `full damage to ${r.range[0]} m` : '') : stat('Bullet speed', `${n0(r.speed)} m/s`, r.drop ? `weaker after ${n0(r.drop)} m` : 'no damage lost')}
        ${r.spread && r.spread[1] ? stat('Spread', `${n1(r.spread[0])}° to ${n1(r.spread[1])}°`, 'first shot to held down') : ''}
        ${stat('Recoil', change(r.recoil, false) || 'Normal', '')}${stat('Heard', change(r.sound, false) || 'Normal', '')}${r.zoom > 1 || r.zoom2 > 1 ? stat('Zoom', `${r.zoom}x`, r.zoom2 > r.zoom ? `up to ${r.zoom2}x` : '') : ''}
      </div>
      ${m.hot ? `<div class="mn-hint">This one only happens once the gun is ${Math.round(m.hot * 100)}% hot: keep firing.</div>` : ''}${r.boom ? '<div class="mn-hint">It explodes: the blast is counted in, whatever part of the body it hits.</div>' : ''}
      <div class="mn-sec"><div class="mn-sec-h">Against a target</div>
        <div class="ge-target"><label><small>Who</small><select class="holo" data-t="who">${opt('player', 'A player', st.who === 'player')}${opt('npc', 'An NPC', st.who === 'npc')}</select></label>
          <label><small>Wearing</small><select class="holo" data-t="armor">${C.ARMORS.map(([k, l, f]) => opt(k, f < 1 ? `${l} (−${Math.round((1 - f) * 100)}%)` : l, st.armor === k)).join('')}</select></label>
          <label><small>Health</small><input class="holo" type="number" min="1" max="10000" data-t="hp" value="${st.hp}"></label>
          <label class="ge-dist"><small>Distance <b>${st.at} m</b></small><input type="range" min="0" max="${Math.max(150, st.at)}" step="1" data-t="at" value="${st.at}"></label></div>
        <div class="ge-zones">${zones}</div></div>
      <div class="mn-sec"><div class="mn-sec-h">Damage a second by distance</div><div class="ge-chart">${chart(g)}</div></div>
      ${(g.sk || []).length ? `<div class="mn-sec"><div class="mn-sec-h">Same gun in other paints</div><div class="mn-chips">${g.sk.map((s) => chip('paint', s, false, esc(s))).join('')}</div></div>` : ''}
      <p class="hint ge-how">All pellets are counted as hits. Distortion and stun do no health damage, so the shots to kill leave them out. Overheating and reloading are not counted. Health is 100 unless you change it.</p>`;
  }
  // the lines: this gun and the ones you compare it with
  let plot = null;
  const shown = (g) => [g, ...st.cmp.filter((n) => n !== g.n).map(gunOf).filter(Boolean)].slice(0, 3);
  const modeFor = (x, g) => (x === g ? st.m : C.best(x, opts(x)).i);
  function chart(g) {
    const list = shown(g), far = Math.max(60, Math.min(600, Math.ceil(Math.max(st.at * 1.2, ...list.map((x) => (x.er || 50) * 2.2)) / 20) * 20)), W = 720, H = 210, L = 44, R = 12, T = 12, B = 26, N = 60;
    const lines = list.map((x) => { const i = modeFor(x, g); return { g: x, i, y: Array.from({ length: N + 1 }, (_, k) => C.gun(x, i, opts(x, { at: (far * k) / N })).dps) }; });
    const top = Math.max(1, ...lines.flatMap((l) => l.y)) * 1.08, X = (d) => L + ((W - L - R) * d) / far, Y = (v) => H - B - ((H - T - B) * v) / top;
    const step = [1, 2, 2.5, 5, 10].map((k) => k * 10 ** Math.floor(Math.log10(top / 4))).find((s) => top / s <= 5) || top / 4, ticks = []; for (let v = 0; v <= top; v += step) ticks.push(v);
    plot = { far, L, W, R, H, T, B, X, Y, lines, g };
    return `${list.length > 1 ? `<div class="ge-legend">${lines.map((l, k) => `<span><i style="background:${LINE[k]}"></i>${esc(l.g.n)} <small>${esc(l.g.m[l.i][0])}</small>${k ? `<button data-cmp="${esc(l.g.n)}" aria-label="Stop comparing ${esc(l.g.n)}">✕</button>` : ''}</span>`).join('')}</div>` : ''}
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Damage a second from 0 to ${far} metres">${ticks.map((v) => `<line class="g" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${n0(v)}</text>`).join('')}
        ${[0, 0.25, 0.5, 0.75, 1].map((k) => `<text x="${X(far * k)}" y="${H - 8}" text-anchor="${k === 1 ? 'end' : k ? 'middle' : 'start'}">${Math.round(far * k)} m</text>`).join('')}
        <line class="at" x1="${X(Math.min(far, st.at))}" x2="${X(Math.min(far, st.at))}" y1="${T}" y2="${H - B}"/>
        ${lines.map((l, k) => `<path d="${l.y.map((v, j) => `${j ? 'L' : 'M'}${X((far * j) / N).toFixed(1)} ${Y(v).toFixed(1)}`).join('')}" style="stroke:${LINE[k]}"/>`).reverse().join('')}<g class="cur"></g></svg><div class="ge-tip" hidden></div>`;
  }
  function hover(e) {
    const svg = $('.ge-chart svg'), tip = $('.ge-tip'); if (!svg || !tip || !plot) return;
    const b = e && e.target.closest && e.target.closest('.ge-chart svg') ? svg.getBoundingClientRect() : null, cur = svg.querySelector('.cur');
    if (!b) { tip.hidden = true; cur.innerHTML = ''; return; }
    const x = ((e.clientX - b.left) / b.width) * plot.W, d = Math.max(0, Math.min(plot.far, ((x - plot.L) / (plot.W - plot.L - plot.R)) * plot.far)), at = Math.round(d);
    const v = plot.lines.map((l) => C.gun(l.g, l.i, opts(l.g, { at })).dps);
    cur.innerHTML = `<line x1="${plot.X(d)}" x2="${plot.X(d)}" y1="${plot.T}" y2="${plot.H - plot.B}"/>${v.map((y, k) => `<circle cx="${plot.X(d)}" cy="${plot.Y(y)}" r="4" style="fill:${LINE[k]}"/>`).join('')}`;
    tip.hidden = false; tip.innerHTML = `<b>${at} m</b>${plot.lines.map((l, k) => `<span><i style="background:${LINE[k]}"></i>${esc(l.g.n)} <b>${n1(v[k])}</b></span>`).join('')}`;
    const left = ((plot.X(d) / plot.W) * b.width); tip.style.left = `${left > b.width - 190 ? left - 182 : left + 12}px`;
  }

  // ---------- armor ----------
  const wornNow = () => Object.fromEntries(C.SLOTS.map((k) => [k, st.suit[k] && C.armor().find((p) => p.n === st.suit[k] && C.SLOTS[p.s] === k)]).filter(([, p]) => p));
  function armorFilters() {
    const mks = [...new Set(C.armor().filter((p) => p.s === st.slot && p.mk).map((p) => p.mk))].sort(); if (st.mk !== 'all' && !mks.includes(st.mk)) st.mk = 'all';
    $('.mn-filters').innerHTML = `<div class="mn-chips">${C.SLOT_NAME.map((l, i) => chip('slot', i, st.slot === i, `${st.suit[C.SLOTS[i]] ? '● ' : ''}${l}`)).join('')}</div>
      <input class="holo mn-search" type="search" data-aq placeholder="Name or paint…" value="${esc(st.aq)}" autocomplete="off">
      <div class="mn-chips">${[['all', 'Any weight'], ['Light', 'Light'], ['Medium', 'Medium'], ['Heavy', 'Heavy']].map(([v, l]) => chip('cls', v, st.cls === v, l)).join('')}${chip('sold', '1', st.sold, 'Sold in shops')}</div>
      <select class="holo mn-sort" data-mk aria-label="Maker">${opt('all', 'Any maker', st.mk === 'all')}${mks.map((m) => opt(m, m, st.mk === m)).join('')}</select>`;
  }
  const pct = (x) => `${Math.round(x * 100)}%`, room = (x) => (x ? (x >= 0.01 ? `${+x.toFixed(3)} SCU` : `${n0(x * 1e6)} µSCU`) : '');
  function armorList() {
    const w = st.aq.toLowerCase().split(/\s+/).filter(Boolean), list = C.armor().filter((p) => p.s === st.slot && (st.cls === 'all' || p.cls === st.cls) && (st.mk === 'all' || p.mk === st.mk) && (!st.sold || (itemAt(p.n) || {}).sold) && w.every((x) => `${p.n} ${p.mk}`.toLowerCase().includes(x)));
    const shownRows = list.slice(0, 80 + more), on = st.suit[C.SLOTS[st.slot]];
    $('.mn-count').textContent = `${n0(list.length)} ${C.SLOT_NAME[st.slot].toLowerCase()}${/s$/.test(C.SLOT_NAME[st.slot]) ? ' pieces' : 's'} · click one to put it on`;
    $('.mn-list').innerHTML = shownRows.map((p) => { const s = (itemAt(p.n) || {}).sold; return `<button class="mn-row ${p.n === on ? 'on' : ''}" data-wear="${p.i}"><span class="mn-row-main"><b>${esc(p.n)}</b><small>${[p.cls, p.util ? 'utility' : '', p.maxT || p.minT ? `${n0(p.minT)} to ${n0(p.maxT)} °C` : '', room(p.inv), s ? 'sold in shops' : ''].filter(Boolean).join(' · ')}</small></span><span class="mn-row-num">${p.s === 5 ? `<b>${room(p.inv) || '—'}</b><small>room</small>` : `<b>${pct(1 - p.res[0])}</b><small>less damage</small>`}</span></button>`; }).join('') + (list.length > shownRows.length ? `<button class="btn-secondary ge-more" data-more>Show ${Math.min(120, list.length - shownRows.length)} more</button>` : '') || '<div class="empty">Nothing fits that.</div>';
  }
  function suit() {
    const worn = wornNow(), o = C.outfit(worn), box = $('.ge-info'); if (!box) return;
    const zone = (k, l) => { const z = o.zones[k]; return `<div class="ge-zone"><small>${l}</small><b>${pct(z.less)}</b><span>less damage</span><i>${z.by ? esc(z.by) : 'nothing on it'}</i></div>`; };
    const holds = Object.entries(C.HOLDS).filter(([k]) => o.holds[k]).map(([k, l]) => `${o.holds[k]} ${o.holds[k] === 1 ? l.replace(/s$/, '') : l}`).join(' · ');
    box.innerHTML = `<div class="ge-acts"><button class="btn-secondary" data-savesuit>☆ Save</button><button class="btn-secondary" data-mine title="From Star Citizen's log on this PC">What I'm wearing</button><button class="btn-secondary" data-strip>Take all off</button></div>${savedHtml('suit')}
      <div class="ge-slots">${C.SLOTS.map((k, i) => { const p = worn[k], it = p && itemAt(p.n), bp = p ? bpAt(p.n) : null, set = p ? C.setOf(p) : []; return `<div class="ge-slot ${p ? '' : 'none'}"><button data-slot="${i}"><small>${C.SLOT_NAME[i]}</small><b>${p ? esc(p.n) : 'Pick one'}</b></button>${p ? `<span>${set.length > 1 && set.some((x) => (worn[C.SLOTS[x.s]] || {}).n !== x.n) ? `<button class="mn-chip" data-set="${p.i}">Whole set</button>` : ''}${it ? `<button class="mn-chip" data-find="${it.i}">${it.sold ? 'Buy' : 'Find It'}</button>` : ''}${bp != null ? `<button class="mn-chip" data-craft="${bp}">Craft</button>` : ''}<button class="mn-chip" data-off="${k}" aria-label="Take off ${esc(p.n)}">✕</button></span>` : ''}</div>`; }).join('')}</div>
      ${o.bad ? `<div class="mn-hint ge-bad">${esc(o.bad)}</div>` : ''}
      <div class="mn-sec-h">Protection</div><div class="ge-zones">${zone('head', 'Head')}${zone('torso', 'Torso')}${zone('arms', 'Arms')}${zone('legs', 'Legs')}</div>
      <div class="mn-stats"><div><small>Room</small><b>${room(o.inv) || '—'}</b></div><div><small>Weight</small><b>${n1(o.kg)} kg</b></div><div><small>Seen on scans (EM)</small><b>${o.em ? n1(o.em) : '—'}</b></div><div><small>Heat (IR)</small><b>${o.ir ? n1(o.ir) : '—'}</b></div></div>
      ${holds ? `<div class="mn-hint">Carries ${holds}</div>` : ''}
      ${o.pieces ? `<table class="ge-temp"><thead><tr><th>Piece</th><th>Cold to</th><th>Heat to</th><th>Radiation</th><th>Stun</th></tr></thead><tbody>${C.SLOTS.filter((k) => worn[k] && k !== 'pack').map((k) => { const p = worn[k]; return `<tr><td>${esc(p.n)}</td><td>${n0(p.minT)} °C</td><td>${n0(p.maxT)} °C</td><td>${p.rad ? n0(p.rad) + ' REM' : '—'}</td><td>−${pct(1 - p.res[5])}</td></tr>`; }).join('')}</tbody></table><p class="hint">Temperatures and radiation are each piece's own rating in the game files. The game does not say how it adds them up for a whole suit, so they are not added here.</p>` : '<p class="hint">Pick a piece on the left. “Whole set” then puts on everything that matches it.</p>'}`;
    figure(worn);
  }
  // the 3D figure: each piece's shape from the game files on this PC
  function colours() {
    const s = document.createElement('i'); root.append(s);
    const c = ['--accent', '--warn', '--bad'].map((n, i) => { s.style.color = ''; s.style.color = `var(${n})`; const m = (getComputedStyle(s).color.match(/[\d.]+/g) || []).map(Number); return m.length >= 3 ? m.slice(0, 3).map((x) => x / 255) : [[0.37, 0.85, 0.96], [1, 0.71, 0.25], [1, 0.3, 0.37]][i]; });
    s.remove(); return c;
  }
  const bytes = (d) => { const u = d instanceof Uint8Array ? d : new Uint8Array(d.data || d); return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength); };
  const shapeOf = (cls) => {
    if (!shapes.has(cls)) shapes.set(cls, App.call('game.suitShape', cls).then((d) => { shapes.set(cls, d ? Suit3D.unpack(bytes(d)) : null); again(); }).catch(() => { shapes.set(cls, null); again(); }));
    const s = shapes.get(cls); return s && s.pos ? s : null;
  };
  // its real look, once it is on the figure: the painted shape, the materials and their pictures
  const looks = new Map();
  async function paintOn(on) {
    const v = view && view.v, coat = v && v.paint(); if (!coat) return;
    const fine = []; // then the finer pictures
    for (const [k, { cls }] of Object.entries(on)) {
      if (v.dressed(k) === cls) continue;
      if (!looks.has(cls)) looks.set(cls, App.call('game.paintSuit', cls).then((r) => r && { shape: Paint3D.unpack(Paint3D.bytes(r.shape)), mats: r.mats }).catch(() => null));
      const r = await looks.get(cls); if (!r) { looks.delete(cls); continue; }
      const now = () => view && view.v === v && v.kinds().includes(k) && coat === v.paint();
      if (!now() || v.dressed(k) === cls || !await Paint3D.fetch(coat, [r.mats], Paint3D.ask, now, Paint3D.FIRST)) continue;
      const w = wornNow()[k]; if ((w ? w.c : k === 'suit' ? PLAIN : 'head') === cls) { v.dress(k, cls, r.shape, r.mats); fine.push(r.mats); }
    }
    if (fine.length) await Paint3D.fetch(coat, fine, Paint3D.ask, () => view && view.v === v && coat === v.paint(), Paint3D.sizes()[1], () => v.wake());
    if (looks.size > 60) for (const c of [...looks.keys()].slice(0, 30)) looks.delete(c);
  }
  const again = () => { if (root && $('.ge-stage') && st.mode === 'armor') figure(wornNow()); };
  function figure(worn) {
    const at = $('.ge-stage'), note = $('.ge-note'); if (!at) return;
    const none = (t) => { at.classList.add('none'); note.textContent = t; };
    if ((App.S.boot && App.S.boot.platform === 'web') || !window.Suit3D || !window.Holo3D || off) return none('The 3D figure needs the desktop app and Star Citizen on that PC.');
    const on = {}; let wait = false;
    for (const k of C.SLOTS) { const c = worn[k] ? worn[k].c : k === 'suit' ? PLAIN : ''; if (!c) continue; const s = shapeOf(c); if (s) on[k] = { cls: c, shape: s }; else if (shapes.get(c)) wait = true; }
    if (!worn.helmet) { const s = shapeOf('head'); if (s) on.head = { cls: 'head', shape: s }; }
    if (!Object.keys(on).length) return wait ? void (note.textContent = 'Reading the pieces from your game files…') : none('No 3D figure: Star Citizen was not found on this PC (Settings › Star Citizen Folder).');
    at.classList.remove('none');
    if (!view) { const c = document.createElement('canvas'); c.setAttribute('aria-label', 'Your armor in 3D: drag to turn'); let v = null; try { v = Suit3D.create(c); } catch (e) { console.warn('armor figure: ' + e.message); } if (!v) { off = true; return none('This PC cannot draw the 3D figure.'); } view = { c, v }; c.addEventListener('paint-gone', again); }
    if (view.c.parentNode !== at) at.replaceChildren(view.c);
    view.v.wear(on); view.v.set({ colors: colours(), hurt: {} }); paintOn(on).catch((e) => console.warn('armor paint: ' + e.message));
    const miss = C.SLOTS.filter((k) => worn[k] && shapes.get(worn[k].c) === null).map((k) => C.SLOT_NAME[C.SLOTS.indexOf(k)].toLowerCase());
    note.textContent = wait ? 'Reading the pieces from your game files…' : miss.length ? `No 3D shape for the ${miss.join(' and ')}.` : 'Drag to turn. Shapes and paints from your game files · © Cloud Imperium';
  }
  async function wearMine() {
    const g = await App.call('game.wearing').catch(() => null), items = (g && g.items) || {}, got = {};
    for (const k of C.SLOTS) { const x = items[k]; if (!x) continue; const p = C.armor().find((a) => a.c === String(x.c).toLowerCase()) || C.armor().find((a) => a.n === x.n && C.SLOTS[a.s] === k); if (p) got[k] = p.n; }
    if (!Object.keys(got).length) return UI.toast('The game\'s log has not said what you wear yet. It does when you wake up in a bed or join a server.', '', 'warn');
    st.suit = got; store(); armorFilters(); armorList(); suit(); UI.toast('This is what the game\'s log says you wear.');
  }

  // ---------- saved ----------
  const savedHtml = (k) => { const l = saved.filter((s) => s.k === k); return l.length ? `<div class="mn-chips ge-saved"><small>Saved</small>${l.map((s) => `<span class="mn-chip"><a data-loadb="${esc(s.id)}">${esc(s.name)}</a><a data-delb="${esc(s.id)}" title="Forget it" aria-label="Forget ${esc(s.name)}">✕</a></span>`).join('')}</div>` : ''; };
  function save(k) {
    const g = gunOf(st.gun), a = attsOf(g), names = Object.values(st.suit).filter(Boolean);
    if (k === 'suit' && !names.length) return UI.toast('Put something on first.', '', 'warn');
    const b = k === 'gun' ? { name: `${g.n}${a.length ? ` + ${a.length}` : ''}`, gun: g.n, m: st.m, att: { ...(build[g.n] || {}) } } : { name: st.suit.core || names[0], suit: { ...st.suit } };
    const same = saved.find((s) => s.k === k && JSON.stringify({ ...s, id: 0, k: 0, name: 0 }) === JSON.stringify({ ...b, id: 0, k: 0, name: 0 }));
    if (same) return UI.toast('You already saved this one.');
    let n = 2; const nm = b.name; while (saved.some((s) => s.k === k && s.name === b.name)) b.name = `${nm} (${n++})`;
    saved = [...saved, { ...b, k, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6) }].slice(-40); keep('gear.saved', saved);
    if (k === 'gun') gunDetail(); else suit();
  }

  // ---------- events ----------
  function onClick(e) {
    const t = e.target.closest('button[data-mode],[data-gtype],[data-gun],[data-fire],[data-cmp],[data-paint],[data-find],[data-craft],[data-slot],[data-cls],[data-sold],[data-wear],[data-more],[data-set],[data-off],[data-strip],[data-mine],[data-savegun],[data-savesuit],[data-loadb],[data-delb]'); if (!t) return;
    const d = t.dataset, redo = () => { store(); armorFilters(); armorList(); suit(); };
    if (d.mode) { st.mode = d.mode; store(); paint(); }
    else if (d.gtype) { st.type = d.gtype; store(); gunFilters(); gunList(); }
    else if (d.gun) { st.gun = d.gun; st.m = C.best(gunOf(d.gun), opts(gunOf(d.gun))).i; store(); $('.mn-list').querySelectorAll('.mn-row').forEach((r) => r.classList.toggle('on', r.dataset.gun === d.gun)); gunDetail(); $('.ge-gun').scrollTop = 0; }
    else if (d.fire != null) { st.m = +d.fire; store(); gunDetail(); }
    else if (d.cmp) { const on = st.cmp.includes(d.cmp); st.cmp = on ? st.cmp.filter((n) => n !== d.cmp) : [...st.cmp, d.cmp].slice(-3); store(); gunDetail(); if (!on) UI.toast('Kept in the chart. Pick another gun to see them side by side.'); }
    else if (d.paint) App.go('finder', { q: `${st.gun.split(' ')[0]} ${d.paint}` });
    else if (d.find != null) App.go('finder', { item: +d.find });
    else if (d.craft != null) App.go('crafting', { bp: +d.craft });
    else if (d.slot != null) { st.slot = +d.slot; more = 0; store(); armorFilters(); armorList(); }
    else if (d.cls) { st.cls = d.cls; more = 0; store(); armorFilters(); armorList(); }
    else if (d.sold) { st.sold = !st.sold; more = 0; store(); armorFilters(); armorList(); }
    else if (d.wear != null) { const p = C.armor()[+d.wear], k = C.SLOTS[p.s]; if (st.suit[k] === p.n) delete st.suit[k]; else st.suit[k] = p.n; store(); const l = $('.mn-list'), y = l.scrollTop; armorFilters(); armorList(); l.scrollTop = y; suit(); }
    else if (d.more != null) { more += 120; armorList(); }
    else if (d.set != null) { for (const p of C.setOf(C.armor()[+d.set])) st.suit[C.SLOTS[p.s]] = p.n; redo(); }
    else if (d.off) { delete st.suit[d.off]; redo(); }
    else if (d.strip != null) { st.suit = {}; redo(); }
    else if (d.mine != null) wearMine();
    else if (d.savegun != null) save('gun'); else if (d.savesuit != null) save('suit');
    else if (d.loadb) { const s = saved.find((x) => x.id === d.loadb); if (!s) return; if (s.k === 'gun' && gunOf(s.gun)) { st.gun = s.gun; st.m = s.m || 0; build[s.gun] = { ...s.att }; store(); gunList(); gunDetail(); } else if (s.suit) { st.suit = { ...s.suit }; redo(); } }
    else if (d.delb) { const s = saved.find((x) => x.id === d.delb); saved = saved.filter((x) => x.id !== d.delb); keep('gear.saved', saved); if (s && s.k === 'gun') gunDetail(); else suit(); }
  }
  function onInput(e) {
    const d = e.target.dataset;
    if (d.gq != null) { st.q = e.target.value; gunList(); } else if (d.aq != null) { st.aq = e.target.value; more = 0; armorList(); }
    else if (d.t === 'at') { // the slider keeps its grip: only what depends on it is drawn again
      st.at = +e.target.value; const at = document.activeElement === e.target; gunDetail(); const s = $('[data-t="at"]'); if (at && s) s.focus(); clearTimeout(onInput.t); onInput.t = setTimeout(() => { store(); if (root && $('.ge-gun')) gunList(); }, 250);
    }
  }
  function onChange(e) {
    const d = e.target.dataset, v = e.target.value;
    if (d.gsort != null) { st.sort = v; store(); gunList(); } else if (d.mk != null) { st.mk = v; more = 0; store(); armorList(); }
    else if (d.att) { const b = build[st.gun] = { ...(build[st.gun] || {}) }; if (v) b[d.att] = d.att === 'mag' ? +v : v; else delete b[d.att]; store(); gunDetail(); gunList(); }
    else if (d.t && d.t !== 'at') { if (d.t === 'hp') st.hp = Math.max(1, Math.min(10000, Math.round(+v) || 100)); else st[d.t] = v; store(); gunDetail(); gunList(); }
  }
  return { render };
})();
