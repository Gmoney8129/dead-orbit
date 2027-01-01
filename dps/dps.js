// DPS Calculator: pick a ship, swap its guns, missiles, shields, power plant, coolers,
// quantum drive and radar, and see the damage numbers the way erkul.games shows them
// (alpha, sustained and burst DPS, missile damage, shield HP and regen) plus what the
// changes cost and where to buy them. Data: shared/loadout-data.js (erkul.games).
Views.dps = (() => {
  const { esc } = UI;
  const D = window.SC_LOADOUT || { shops: [], items: [], ships: [] };
  // the screen's own copy of the parts list, plus erkul's "Fixed SN Mount": the gimbal taken
  // off so a gun of the hardpoint's own size sits on it (erkul adds these itself, sizes 1-12)
  const I = D.items.slice();
  const FIXED = new Map();
  for (let z = 1; z <= 12; z++) { FIXED.set(I.length, z); I.push({ n: `Fixed S${z} Mount`, k: 'mount', t: 'Turret:FixedMount', s: z, c: 'Fixed', m: '', x: {}, p: [[`hardpoint_fixed_s${z}`, z, z, ['WeaponGun:Gun'], 1]], fx: 1 }); }
  const n0 = (v) => Math.round(Number(v) || 0).toLocaleString();
  const n1 = (v) => (Math.round((Number(v) || 0) * 10) / 10).toLocaleString();
  // the Wikelo and Executive Hangar ships are ships of their own here, each after the plain one
  const SP = window.Special || null;
  const SHIPS = (SP ? SP.all(D) : D.ships).map((s, id) => ({ ...s, id, text: `${s.n} ${s.m} ${s.r} ${s.c}${s.sp ? ` special ${SP.where(s).join(' ')} ${s.sp.b}` : ''}`.toLowerCase() }));
  const spText = (s) => [SP.where(s).join(' and ') || 'Wikelo', s.sp.b ? `${s.sp.b.toLowerCase()} build` : ''].filter(Boolean).join(', ');
  const TYPE = { physical: 'Ballistic', energy: 'Energy', distortion: 'Distortion', thermal: 'Thermal', biochemical: 'Bio', stun: 'Stun' };
  const KIND = { gun: 'Gun', mount: 'Mount', turret: 'Turret', rack: 'Missile rack', missile: 'Missile', shield: 'Shield', power: 'Power plant', cooler: 'Cooler', qd: 'Quantum drive', radar: 'Radar', emp: 'EMP', qed: 'Quantum dampener', module: 'Module',
    blade: 'Flight blade', paint: 'Paint', jd: 'Jump drive', mining: 'Mining laser', mmod: 'Mining module', salvage: 'Salvage head', smod: 'Salvage module',
    tractor: 'Tractor beam', pod: 'Pod', fuel: 'Fuel pod', nozzle: 'Fuel nozzle' };
  // the parts that aren't weapons or ship systems, and where they show
  const UTIL_KINDS = ['mining', 'mmod', 'salvage', 'smod', 'tractor', 'pod', 'fuel', 'nozzle'];
  const LOOK_KINDS = ['blade', 'paint'];
  // modules that carry a missile or torpedo rack
  // a built-in part entry: an item, or [item, its own built-in parts]
  const dPart = (e) => (Array.isArray(e) ? e[0] : e);
  const ORD_MODS = new Set(I.map((it, i) => (it.k === 'module' && (it.d || []).some((j) => I[dPart(j)] && I[dPart(j)].k === 'rack') ? i : -1)).filter((i) => i >= 0));
  // [label, value, unit] stats from the data, as one line
  const lsText = (ls, bold = true) => (ls || []).map(([l, v, u]) => (v === '' ? l : l === 'Holds' ? `holds ${bold ? '<b>' : ''}${n1(v)}${bold ? '</b>' : ''} ${esc(u)}` : `${bold ? '<b>' : ''}${typeof v === 'number' ? (Math.abs(v) >= 100 ? n0(v) : String(Math.round(v * 100) / 100)) : esc(v)}${u === '%' || u === '×' ? u : ''}${bold ? '</b>' : ''}${u && u !== '%' && u !== '×' ? ' ' + esc(u) : ''} ${esc(l.toLowerCase())}`));
  const SYSTEM_ORDER = ['power', 'cooler', 'shield', 'qd', 'radar'];
  const CART_ICON = '<svg class="dp-cart-i" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h2l2.4 11.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.1L21 8H6.2"/><circle cx="9.5" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/></svg>';
  // Components are named by type and number (Cooler 1, Cooler 2), not by where they sit.
  const SYSTEM_NAME = { power: 'Power Plant', cooler: 'Cooler', shield: 'Shield Generator', qd: 'Quantum Drive', radar: 'Radar' };
  const ACC_KIND = { PowerPlant: 'power', Cooler: 'cooler', Shield: 'shield', QuantumDrive: 'qd', Radar: 'radar' };
  const sysKind = (n) => (I[n.item] && SYSTEM_NAME[I[n.item].k] ? I[n.item].k : ACC_KIND[String(n.acc[0] || '').split(':')[0]] || '');

  let root = null;
  // saved: this console's fit per ship name (kept between sessions); builds: the crew's
  // saved builds; loaded: ship id -> the build it was last loaded from or saved as
  const st = { q: '', type: 'ships', ship: null, plan: 'cheap', ctx: null, pwr: new Map(), craftOpen: new Set(), cmp: null, opt: loadOpt(), hold: new Map(), tcache: new Map(), fits: new Map(), saved: null, builds: [], loaded: new Map(), hangar: { ships: [], parts: {} }, mineOnly: false, fleet: null };
  // My hangar: ships this person owns, and parts they already have (kept per person).
  // ---- combat settings (erkul's own: gimbal mode, charged guns, beam style) and the
  // target practice / damage chart choices. Kept on this PC.
  function loadOpt() {
    const def = { gimbal: 'lock', charge: 'hold', beam: 'aggressive', basis: 's', acc: 100, mis: false, target: '', dotT: 0 };
    try { return { ...def, ...JSON.parse(localStorage.getItem('dps.opt') || '{}') }; } catch { return def; }
  }
  const saveOpt = () => { try { localStorage.setItem('dps.opt', JSON.stringify(st.opt)); } catch { /* private mode */ } };
  const GIMBAL = [['lock', 'Locked', 'Guns locked forward: full fire rate (erkul default)'], ['pfix', 'Precision fixed', 'Precision mode on fixed guns'], ['manual', 'Manual gimbal', 'You aim the gimbals'], ['pgimbal', 'Precision gimbal', 'Precision mode on gimbals'], ['auto', 'Auto gimbal', 'Gimbals aim for you']];
  const GIMBAL_I = { pfix: 0, manual: 1, pgimbal: 2, auto: 3 };
  const gimbalMul = (x) => (st.opt.gimbal === 'lock' || !x.gm || x.beam ? 1 : x.gm[GIMBAL_I[st.opt.gimbal]] ?? 1);
  // guns that are told to hold fire (per ship, by slot path)
  const holdOf = (ship) => { if (!st.hold.has(ship.id)) st.hold.set(ship.id, new Set()); return st.hold.get(ship.id); };
  const isHeld = (held, path) => { if (!held || !held.size) return false; const p = path.split('.'); for (let i = 1; i <= p.length; i++) if (held.has(p.slice(0, i).join('.'))) return true; return false; };
  const owns = (ship) => st.hangar.ships.includes(ship.n);
  const saveHangar = () => App.call('hangar.set', st.hangar).catch(() => {});
  // the parts each ship comes with, for "stock on your Arrow" hints in the cart
  const STOCK = new Map();
  function stockOf(ship) {
    if (!STOCK.has(ship.n)) {
      const set = new Set();
      const go = (slots) => slots.forEach((x) => { if (x[5] >= 0) set.add(x[5]); go(x[6] || []); });
      go(ship.l);
      STOCK.set(ship.n, set);
    }
    return STOCK.get(ship.n);
  }

  // ---- fitting model -------------------------------------------------------
  // node: { label, acc, lo, hi, ed, item, stock, loc (0 pilot, 1 manned, 2 remote, 3 PDC), crew, pdc, kids,
  //         pp erkul's port path (for power), q crafted quality per blueprint slot (unset = 500) }
  //         ol erkul's dropdown list for this slot (D.ol index; -1 none), hc / lc the port tags and required
  //         tags parts further in see (for slots made when a part is swapped in)
  //         src the slot's data (to put the stock parts back), dyn made by swapping a part in
  function fromSlot(src) {
    const [label, acc, lo, hi, ed, item, kids, loc, pdc, pp, hc, lc, ol] = src;
    return { label, acc, lo, hi, ed, item, stock: item, loc: loc || 0, crew: loc > 0, pdc: !!pdc, pp, hc: hc || [], lc: lc || [], ol: ol ?? -1, src, q: undefined, kids: kids.map(fromSlot) };
  }
  // a ship's stock fit (each slot knows the ship's tags, for erkul's fit rules)
  const nodesOf = (ship) => { const nodes = ship.l.map(fromSlot); const vt = ship.tg || []; walk(nodes, (n) => { n.vt = vt; }); return nodes; };
  // where the guns inside an item are fired from: its own turret type, else the slot's
  const locIn = (it, loc) => (!it ? loc : it.t === 'Turret:PDCTurret' ? 3 : /^TurretBase:/.test(it.t) ? 1 : loc);
  const fitOf = (ship) => {
    if (!st.fits.has(ship.id)) {
      const nodes = nodesOf(ship);
      if (st.saved && st.saved[ship.n]) applyDiff(nodes, st.saved[ship.n]);
      st.fits.set(ship.id, nodes);
    }
    return st.fits.get(ship.id);
  };

  // ---- saving fits ---------------------------------------------------------
  // A fit is stored as the parts that differ from stock: [slot path, "kind|size|name"].
  // Names rather than list positions, so a saved build survives a data update.
  const keyOf = (i) => (i < 0 || !I[i] ? '' : `${I[i].k}|${I[i].s}|${I[i].n}`);
  const KEY = new Map();
  I.forEach((it, i) => { const k = keyOf(i); if (!KEY.has(k)) KEY.set(k, i); });
  const depth = (p) => p.split('.').length;
  const sortDiff = (d) => [...d].sort((a, b) => depth(a[0]) - depth(b[0]) || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  // a crafted part adds its quality per blueprint slot: [path, part, [q, q, q]]
  const craftedQ = (n) => (Array.isArray(n.q) && I[n.item] && I[n.item].cb && n.q.some((v) => v != null && v !== 500) ? n.q.map((v) => (v == null ? 500 : v)) : null);
  function fitDiff(nodes) {
    const out = [];
    walk(nodes, (n, p) => {
      const q = craftedQ(n);
      if ((n.ed && n.item !== n.stock) || q) out.push(q ? [p, keyOf(n.item), q] : [p, keyOf(n.item)]);
    });
    return sortDiff(out);
  }
  // Put a saved fit on a stock ship; returns how many parts no longer fit.
  function applyDiff(nodes, diff) {
    let miss = 0;
    for (const [p, key, q] of sortDiff(diff || [])) {
      let node = null;
      try { node = nodeAt(nodes, p); } catch { node = null; }
      const idx = key === '' ? -1 : KEY.get(key);
      if (!node || idx === undefined) { miss++; continue; }
      if (node.item !== idx) {
        if (!node.ed || (idx >= 0 && !fitsIdx(idx, node))) { miss++; continue; }
        setItem(node, idx);
      }
      if (Array.isArray(q) && I[idx] && I[idx].cb) node.q = q.slice(0, I[idx].cb.length).map((v) => Math.max(0, Math.min(1000, Math.round(Number(v) || 0))));
    }
    return miss;
  }
  const sameFit = (a, b) => JSON.stringify(sortDiff(a || [])) === JSON.stringify(sortDiff(b || []));
  // Remember this ship's fit on this console (shortly after the last change).
  const keepTimers = new Map();
  function keep(ship) {
    clearTimeout(keepTimers.get(ship.id));
    keepTimers.set(ship.id, setTimeout(() => {
      const d = fitDiff(fitOf(ship));
      if (st.saved) { if (d.length) st.saved[ship.n] = d; else delete st.saved[ship.n]; }
      App.call('dps.fit', ship.n, d).catch(() => {});
    }, 400));
  }
  function toStock(ship) {
    st.fits.delete(ship.id);
    autoPips(ship);
    if (st.saved) delete st.saved[ship.n];
    st.loaded.delete(ship.id);
    keep(ship);
  }
  const portLabel = (name) => String(name || '').replace(/^hardpoint_/i, '').split('_')
    .filter((w) => w && !/^(weapon|class\d*|gun|attach|hardpoint|\d+)$/i.test(w))
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');

  // ---- what can go where: erkul.games' part pickers -----------------------------
  // A stock slot lists exactly what erkul's calculator lists there (D.ol, made by
  // scripts/update-loadouts.js from erkul's own rules). A slot that appears when a part is
  // swapped in (a new mount's guns, a new rack's missiles) uses the same rules here.
  // <fit-rules> (erkul's picker rules, same as scripts/update-loadouts-rules.js)
  const OL = D.ol || [];
    const je = (t) => (String(t).startsWith('$') ? String(t).slice(1) : String(t));
  const allIn = (need, have) => { const h = have.map(je); return need.every((t) => h.includes(je(t))); };
  const inFam = (it, ...fams) => !!it.fm && String(it.fm).split(',').some((x) => fams.includes(x));
  // erkul's fit test: type and sub-type, size, then tags both ways
  function ctFit(it, hp, host) {
    const [type, sub] = it.t.split(':');
    const ok = hp.acc.some((a) => { const [t, subs] = a.split(':'); return t === type && (!subs || !sub || subs.split(',').includes(sub)); });
    if (!ok) return false;
    if ((hp.lo !== 0 || hp.hi !== 0) && (it.s < hp.lo || it.s > hp.hi)) return false;
    const avail = [...(hp.pt && hp.pt.length ? hp.pt : hp.rt || []), ...host];
    return allIn(it.rq || [], avail) && allIn(hp.rt || [], it.tg || []);
  }
  // what a rack's tubes take: its missile sub-type, and whether it holds bombs
  const rackSub = (it) => { for (const p of (it && it.p) || []) for (const a of p[3] || []) if (a.startsWith('Missile:')) return a.split(':')[1].split(',')[0] || undefined; return undefined; };
  const rackBombs = (it) => ((it && it.p) || []).some((p) => (p[3] || []).some((a) => a.split(':')[0] === 'Bomb'));
  // the stock part's size, or within min..max when the port spans two sizes
  const sameSize = (size, hp, want) => want == null || size === want || (hp.lo >= 1 && hp.hi === hp.lo + 1 && size >= hp.lo && size <= hp.hi);
  const COMP_FAM = { shield: 'shields', power: 'powerplants', cooler: 'coolers', radar: 'radars', qd: 'quantumdrives', jd: 'jumpdrives' };
  const COMP_TYPE = { Shield: 'shield', PowerPlant: 'power', Cooler: 'cooler', Radar: 'radar', QuantumDrive: 'qd', JumpDrive: 'jd' };
  const UTIL_TYPE = /^(WeaponMining|TractorBeam|TowingBeam|SalvageHead|MiningModifier|SalvageModifier)\b/;
  // a slot made by swapping a part in: what erkul's picker for that port lists
  function ruleOptions(node, veh) {
    const types = node.acc.map((a) => a.split(':')[0]);
    const host = [...veh, ...(node.F || [])];
    const G = { acc: node.acc, lo: node.lo, hi: node.hi, rt: [...(node.rt || []), ...(node.le || [])], pt: node.pt || [] };
    const hp = { acc: node.acc, lo: node.lo, hi: node.hi, rt: node.rt || [], pt: node.pt || [] };
    const cur = I[node.item], stockIt = I[node.stock];
    const pdc = !!cur && cur.t === 'Turret:PDCTurret';
    const out = [];
    I.forEach((it, i) => {
      let ok = false;
      if (types.includes('WeaponGun') && inFam(it, 'weapons') && ctFit(it, G, host)) ok = true;
      // a port further in lists mounts when it comes with one, or when it is an empty gun
      // slot in a turret (erkul's "Equip mount or weapon"); in there never whole turrets
      else if ((types.includes('Turret') || types.includes('TurretBase')) && inFam(it, 'mounts', 'turrets') && !it.nn) {
        const base = I[node.base];
        if (base && ['mount', 'turret'].includes(base.k)) ok = ctFit(it, hp, [...host, ...(pdc ? ['PDC'] : [])]) && (pdc ? it.t === 'Turret:PDCTurret' : !!it.hu && !it.at);
        else if (!base && types.includes('WeaponGun')) ok = ctFit(it, G, host) && !!it.hu && !it.at;
      }
      else if (types.some((t) => /MissileLauncher|BombLauncher/.test(t)) && inFam(it, 'missileracks') && ctFit(it, hp, veh)) {
        // erkul's rack picker: a port locked by tags (only racks made for it fit) or a bomb rack
        // skips the size test, so a Retaliator torpedo bay also takes its bomb racks
        const def = stockIt || cur;
        const want = (def && def.s) ?? (node.hi > 0 ? node.hi : undefined);
        const sub = rackSub(def), s = rackSub(it);
        const gv = (x) => x === 'GroundVehicleMissile';
        ok = !(sub && s && s !== sub && (gv(s) !== gv(sub) || it.m !== 'Behring'))
          && ((node.rt || []).length > 0 || rackBombs(it) || sameSize(it.s, hp, want > 0 ? want : undefined));
      }
      else if (types.includes('Missile') && inFam(it, 'missiles') && ctFit(it, hp, veh)) ok = true;
      else if (types.includes('Bomb') && inFam(it, 'bombs') && ctFit(it, hp, veh)) ok = true;
      else if (node.slotless) ok = false;
      else if (types.includes('Module') && !types.includes('Turret') && !types.includes('TurretBase') && inFam(it, 'modules') && !it.nn && ctFit(it, hp, veh)) ok = true;
      else if (types.some((t) => COMP_TYPE[t]) && COMP_FAM[it.k] && inFam(it, COMP_FAM[it.k]) && (!it.nn || i === node.item) && ctFit(it, hp, veh)) {
        const want = (stockIt && stockIt.s) ?? (cur && cur.s) ?? (node.hi > 0 ? node.hi : undefined);
        ok = sameSize(it.s, hp, want);
      } else if (node.acc.some((a) => UTIL_TYPE.test(a)) && inFam(it, 'tractorbeams', 'mininglasers', 'salvageheads', 'utilities')) {
        const [type, sub] = it.t.split(':');
        const acc = node.acc.filter((a) => a.split(':')[0] === type);
        const heads = !types.includes('MiningModifier') && !types.includes('SalvageModifier');
        const host2 = veh.map((t) => String(t).toLowerCase());
        const lgOk = !heads || (it.rq || []).every((t) => ['miningmount', 'salvagemount'].includes(String(t).toLowerCase()) || host2.includes(String(t).toLowerCase()));
        const c = cur || !heads ? (cur ? cur.s : node.hi) : node.hi;
        ok = acc.some((a) => { const subs = a.split(':')[1]; return !subs || !sub || subs.split(',').includes(sub); }) && lgOk
          && sameSize(it.s, hp, (cur || c > 0) ? c : undefined) && !(types.includes('MiningModifier') && it.mk && it.mk !== 'active' && it.mk !== 'passive');
      }
      if (ok) out.push(i);
    });
    return out;
  }
  // Everything that can go in a slot (the fitted and stock parts always show). The game data
  // lists some parts several times (same name and numbers): show each once.
  // erkul's mount picker on a ship's own gun hardpoint (never one inside another part) also
  // lists "Fixed SN Mount" for every size the port takes, largest first
  function fixedFor(node) {
    if (!node.ed || !node.pp || node.pp.includes('/') || !node.acc.some((a) => a.split(':')[0] === 'WeaponGun')) return [];
    const cur = I[node.item];
    if (cur && !['mount', 'turret', 'gun'].includes(cur.k)) return [];
    const hi = node.hi || node.lo, lo = node.lo || hi, out = [];
    for (let z = hi; z >= lo && z > 0; z--) for (const [i, fz] of FIXED) if (fz === z) out.push(i);
    return out;
  }
  function options(node, veh = node.vt || []) {
    const out = [];
    const seen = new Set();
    const add = (i) => {
      const it = I[i];
      if (!it) return;
      const key = `${it.n}|${it.t}|${it.s}|${JSON.stringify(it.x)}|${(it.p || []).map((p) => p[2]).join()}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push(i);
    };
    if (node.item >= 0) add(node.item);
    if (node.stock >= 0 && !node.dyn) add(node.stock);
    if (!node.ed) return out;
    fixedFor(node).forEach(add);
    (node.ol >= 0 ? OL[node.ol] || [] : [...ruleOptions(node, veh), ...(node.own || [])]).forEach(add);
    return out;
  }
  // erkul locks a port whose built-in part fails the port's own test on this ship
  // (a turret's missile rack made for another Hornet)
  const looseFail = (it, hp, host) => !!it && !ctFit(it, hp, host) && !ctFit(it, { ...hp, lo: Math.min(hp.lo, it.s) }, host);
  function lockedByRules(kid) {
    const b = I[kid.item];
    if (!b) return false;
    const host = [...(kid.vt || []), ...(kid.F || [])];
    const hp = { acc: kid.acc, lo: kid.lo, hi: kid.hi, rt: kid.rt || [], pt: kid.pt || [] };
    if (b.k === 'gun') return looseFail(b, { ...hp, rt: [...hp.rt, ...(kid.le || [])] }, host);
    if (b.k === 'mount' || b.k === 'turret') {
      const pdc = b.t === 'Turret:PDCTurret';
      return looseFail(b, hp, [...host, ...(pdc ? ['PDC'] : [])]) || (!pdc && kid.kids.some((g) => I[g.item] && I[g.item].k === 'gun' && !g.ed));
    }
    if (b.k === 'rack') return looseFail(b, hp, kid.vt || []);
    return false;
  }
  // can part i go in this slot?
  const fitsIdx = (i, node) => i === node.item || (!node.dyn && i === node.stock) || (FIXED.has(i) && fixedFor(node).includes(i)) || (node.ed && (node.ol >= 0 ? (OL[node.ol] || []).includes(i) : ruleOptions(node, node.vt || []).includes(i) || (node.own || []).includes(i)));
  // </fit-rules>
  // Can this slot be changed to something else? (Locked slots and one-option slots can't.)
  const canPick = (node) => node.ed && options(node).length > 1;
  // New item in a slot: rebuild its ports, keeping what was fitted where it still fits.
  function setItem(node, idx, inner) {
    const old = node.kids;
    if (node.item !== idx) node.q = undefined;
    node.item = idx;
    const it = I[idx];
    const veh = node.vt || [];
    // back to the stock part: the parts that came in it come back (keeping changed ones that fit)
    if (idx === node.stock && node.src && !node.dyn) {
      node.kids = node.src[6].map(fromSlot);
      walk(node.kids, (n) => { n.vt = veh; });
      for (const kid of node.kids) {
        const o = old.find((x) => x.pp === kid.pp);
        if (o && o.item >= 0 && o.item !== kid.item && kid.ed && fitsIdx(o.item, kid)) { kid.item = o.item; kid.kids = o.kids; kid.q = o.q; }
      }
      return;
    }
    node.kids = (it && it.p ? it.p : []).map(([name, lo, hi, acc, ed, rt, pt], k) => {
      const loc = locIn(it, node.loc);
      // inside a manned turret a gun port also takes a gun turret (as erkul has it)
      const acc2 = it.at && acc.some((a) => a.startsWith('WeaponGun')) && !acc.some((a) => /^Turret(Base)?\b/.test(a)) ? [...acc, 'Turret:GunTurret'] : acc;
      const zo = (l) => (!l.length || l.some((t) => String(t).startsWith('$')) ? [] : l);
      const kid = { label: portLabel(name), acc: acc2, lo, hi, ed: !!ed, item: -1, stock: old[k] ? old[k].stock : -1, loc, crew: loc > 0, pdc: node.pdc, pp: node.pp ? `${node.pp}/${name}` : undefined,
        rt: rt || [], pt: pt || [], F: node.hc || [], le: node.lc || [], hc: [...(node.hc || []), ...zo([...(pt || []), ...(rt || [])])], lc: [...(node.lc || []), ...zo(rt || [])], ol: -1, vt: veh, dyn: true, q: undefined, kids: [] };
      // a part built into the new item (a PDC turret's gun, a rack's missiles) comes with
      // it, and stays put where erkul locks it; otherwise keep what was fitted if it still fits
      const e = (inner || it.d || [])[k];
      const builtIn = dPart(e) >= 0 ? dPart(e) : -1;
      kid.base = builtIn;
      // a fixed mount's gun hangs on the ship's own hardpoint: also the guns made for that one (the Idris nose)
      if (it.fx) kid.own = (OL[node.ol] || []).filter((j) => I[j].k === 'gun' && I[j].s === it.s);
      // a mining laser's or salvage head's module ports are always open on erkul
      const headModule = ['mining', 'salvage', 'tractor'].includes(it.k) && acc.some((a) => /^(MiningModifier|SalvageModifier)\b/.test(a));
      if (headModule) kid.ed = true;
      kid.slotless = ed === 2 && !headModule;
      if (builtIn >= 0) { setItem(kid, builtIn, Array.isArray(e) ? e[1] : undefined); if (kid.ed && lockedByRules(kid)) kid.ed = false; }
      const keep = kid.ed && [old[k], ...old].find((o) => o && o.item >= 0 && fitsIdx(o.item, kid));
      if (keep) { kid.item = keep.item; kid.kids = keep.kids; kid.q = keep.q; }
      return kid;
    });
  }
  const walk = (nodes, fn, path = '') => nodes.forEach((n, i) => { fn(n, path + i); walk(n.kids, fn, path + i + '.'); });
  const nodeAt = (nodes, path) => path.split('.').reduce((list, i, k, all) => (k === all.length - 1 ? list[Number(i)] : list[Number(i)].kids), nodes);

  // ---- maths ---------------------------------------------------------------
  // The same maths as erkul.games' calculator (see scripts/update-loadouts.js for the
  // fire-rate part). What a gun does on a ship depends on that ship:
  //  - weapon power: ships with a weapon pool give guns min(pips, ceil(draw)) of the
  //    draw they ask for; energy guns' capacitors and refill shrink by that share
  //    (times the ship's power buff), ships without a pool give full power
  //  - ship buffs: bigger capacitors and faster refill on some ships
  const WHO = ['Pilot', 'Manned turret', 'Remote turret', 'Point defence'];
  // Power pips (power.js): per ship a mode (SCM / NAV) and the player's own pips per
  // column, or null for erkul's auto layout. Changing parts goes back to auto.
  const pwrOf = (ship) => { if (!st.pwr.has(ship.id)) st.pwr.set(ship.id, { mode: 'SCM', manual: null }); return st.pwr.get(ship.id); };
  function autoPips(ship) { const p = st.pwr.get(ship.id); if (p) p.manual = null; }
  const modeOf = (ship) => (ship.gv ? 'SCM' : pwrOf(ship).mode);
  function powerOf(ship, nodes, auto = false) {
    if (!ship || !ship.pw || !window.Power) return null;
    return Power.compute(Power.model(ship, nodes, I), modeOf(ship), auto ? null : pwrOf(ship).manual);
  }
  function shipCtx(ship, nodes, pr = powerOf(ship, nodes)) {
    let raw = 0;
    walk(nodes, (n) => { const it = I[n.item]; if (it && it.k === 'gun') raw += (it.x || {}).pw || 0; });
    const buff = (ship && ship.wb) || {};
    if (!ship || ship.wp == null) return { ratio: Math.min(1, buff.pr ?? 1), share: 0, buff, raw, pips: null, need: 0, pr };
    const need = Math.ceil(raw - 1e-9);
    // the weapon pips the power layout gives (erkul's), else all the guns ask for
    const pips = pr ? Math.min(pr.weapon, ship.wp) : Math.min(need, ship.wp);
    return { ratio: raw > 0 ? Math.min(1, (pips / raw) * (buff.pr ?? 1)) : 0, share: pips > 0 ? 1 : 0, buff, raw, pips, need, pool: ship.wp, pr };
  }
  const ctxNow = () => st.ctx || shipCtx(SHIPS[st.ship], SHIPS[st.ship] ? fitOf(SHIPS[st.ship]) : []);
  // One gun's numbers with this ship's power and buffs: s sustained, ft seconds of fire,
  // dt seconds of cooling or recharge.
  // crafted guns hit harder: alpha, burst and sustained all scale with the damage roll
  function gunX(it, ctx = ctxNow(), q) {
    const x = gunBase(it, ctx);
    // erkul applies crafted damage to every gun but beams (their dps is fixed)
    const m = q && it.k === 'gun' && !(it.x && it.x.beam) && window.Power ? Power.craftMul(it, q, 'dmg') : 1;
    // gimbal mode slows the fire rate (burst and sustained, not alpha), like erkul
    const g = it.k === 'gun' ? gimbalMul(it.x || {}) : 1;
    return m === 1 && g === 1 ? x : { ...x, a: (x.a || 0) * m, b: (x.b || 0) * m * g, s: (x.s || 0) * m * g, ...(m !== 1 ? { dm: m } : {}), ...(g !== 1 ? { gm1: g } : {}) };
  }
  function gunBase(it, ctx) {
    let x = it.x || {};
    if (it.k !== 'gun') return x;
    // a charged gun fired without waiting for full charge (erkul's "tap")
    if (st.opt.charge === 'tap' && x.tap) x = { ...x, a: x.tap[0], hz: x.tap[1], b: x.tap[0] * x.tap[1], rpm: Math.round(x.tap[1] * 60), tapped: 1 };
    if (ctx.ratio <= 0) return { ...x, a: 0, b: 0, s: 0, off: 1 };
    if (x.beam && x.bm) {
      // beams: overheat or drain, whichever comes first
      let [hps, room, fix, load, rps, rc, draw, room2, fix2] = x.bm;
      // erkul's "sustained" beam style: fire from cold to overheat, then cool all the way
      if (st.opt.beam === 'sustained' && room2 != null) { room = room2; fix = fix2; }
      if (ctx.share <= 0) return { ...x, s: 0 };
      let heatShare = 1, heatT = Infinity, capShare = 1, capT = Infinity, recharge = 0;
      if (hps > 0 && room > 0) { heatT = room / hps; heatShare = heatT / (heatT + fix); }
      if (draw > 0) {
        const d = Math.round(load * ctx.share), y = rps * ctx.share;
        if (d > 0 && y > 0) { capT = d / draw; recharge = rc + d / y; capShare = capT / (capT + recharge); }
      }
      const cap = capT < heatT;
      return { ...x, s: x.b * (cap ? capShare : heatShare), ft: Number.isFinite(cap ? capT : heatT) ? (cap ? capT : heatT) : 0, dt: cap ? recharge : fix };
    }
    if (x.en) {
      // capacitor: round(shots * power share * buff) shots, then delay + refill
      const [load, rps, rc] = x.en;
      const shots = Math.round(load * ctx.ratio * (ctx.buff.cap || 1));
      const refill = rps * ctx.ratio * (ctx.buff.rgs || 1);
      if (shots <= 0 || refill <= 0 || !x.hz) return { ...x, s: 0 };
      const ft = shots / x.hz, dt = rc + shots / refill;
      return { ...x, s: (shots * x.a) / (ft + dt), ft, dt, shots };
    }
    if (x.ht && x.hz) {
      // heat: fire until overheated, then wait out the overheat
      const [perShot, wait, cool, room, fix] = x.ht;
      const net = perShot * x.hz - Math.max(0, 1 / x.hz - wait) * cool * x.hz;
      if (net <= 0 || room <= 0) return { ...x, s: x.b };
      const ft = room / net, shots = Math.ceil(ft * x.hz);
      return { ...x, s: (shots * x.a) / (ft + fix), ft, dt: fix, shots };
    }
    return { ...x, s: x.b };
  }
  function totals(nodes, ship = SHIPS[st.ship], pr, held = null) {
    const ctx = shipCtx(ship, nodes, pr === undefined ? powerOf(ship, nodes) : pr);
    const by = [0, 1, 2, 3].map(() => ({ a: 0, s: 0, b: 0, n: 0 }));
    const t = { a: 0, s: 0, b: 0, by, ctx, pr: ctx.pr, guns: 0, mis: 0, misN: 0, misK: {}, hp: 0, rg: 0, out: 0, use: 0, cool: 0, qd: null, ty: {} };
    walk(nodes, (n, path) => {
      const it = I[n.item];
      if (!it) return;
      if (it.k === 'gun' && isHeld(held, path)) { t.held = (t.held || 0) + 1; return; }
      const x = it.k === 'gun' ? gunX(it, ctx, n.q) : it.x || {};
      if (x.pw) t.use += x.pw;
      if (it.k === 'gun') {
        const w = by[n.loc] || by[0];
        w.a += x.a || 0; w.s += x.s || 0; w.b += x.b || 0; w.n++;
        t.a += x.a || 0; t.s += x.s || 0; t.b += x.b || 0; t.guns++;
        t.ty[x.ty] = (t.ty[x.ty] || 0) + (x.b || 0);
      } else if (it.k === 'missile' && !n.pdc) { t.mis += x.d || 0; t.misN++; const mk = it.t.startsWith('Bomb') ? 'bomb' : /Torpedo/.test(it.t + ' ' + it.c) ? 'torpedo' : 'missile'; t.misK[mk] = (t.misK[mk] || 0) + 1; } else if (it.k === 'shield') { t.hp += x.hp || 0; t.rg += x.rg || 0; } else if (it.k === 'power') t.out += x.out || 0;
      else if (it.k === 'cooler') t.cool += x.cool || 0;
      else if (it.k === 'qd' && !t.qd) t.qd = it;
    });
    // with the power layout: shields by their pips and crafting, like erkul
    if (ctx.pr) { t.hp = ctx.pr.shield.hp; t.rg = ctx.pr.shield.regen; }
    return t;
  }
  // Swapped parts, same part for the same old part counted once: [node, how many].
  function changes(nodes) {
    const out = new Map();
    walk(nodes, (n) => {
      if (n.item === n.stock || n.item < 0 || !n.ed) return; // locked parts came with their parent
      const k = `${n.item}/${n.stock}`;
      out.set(k, [n, (out.get(k) || [n, 0])[1] + 1]);
    });
    return [...out.values()];
  }

  // ---- render --------------------------------------------------------------
  function render(el, params = {}) {
    root = el;
    if (params.ship) { const s = SHIPS.find((x) => x.n === params.ship); if (s) { st.ship = s.id; st.type = s.sp ? 'special' : s.gv ? 'ground' : 'ships'; } }
    // Opened from My Fleet: that ship's own parts, and a button to save them back.
    if (params.fleet !== undefined && params.ship && SHIPS.some((x) => x.n === params.ship)) {
      st.fleet = { id: params.fleet || '', ship: params.ship, name: params.name || '', fit: params.fit || [] };
      useFleetFit(true);
    }
    if (st.ship == null) st.ship = (SHIPS.find((s) => /Avenger Stalker/.test(s.n)) || SHIPS[0] || {}).id;
    root.innerHTML = `
      <div class="dps">
        <div class="view-head">
          <div><h1>DPS Calculator</h1><div class="sub">Fit a ship and see its damage, shields and power · Star Citizen ${esc(String(D.version || '').replace(/-(LIVE|PTU).*$/i, ''))}</div></div>
          <span class="grow"></span>
          <button class="btn-secondary dp-cart-btn" data-cart title="Where to buy the parts you swapped in, and the total">${CART_ICON}<span>Cart</span><b id="dp-cart-n" hidden></b></button>
          ${DataSync.button('dps')}
        </div>
        <div class="mn-body">
          <section class="panel mn-list-panel" style="--i:0">
            <div class="mn-filters">
              <input class="holo mn-search" type="search" placeholder="Search ${n0(SHIPS.length)} ships and vehicles…" value="${esc(st.q)}" autocomplete="off">
              <div class="mn-chips" id="dp-type"></div>
            </div>
            <div class="mn-count" id="dp-count"></div>
            <div class="mn-list" id="dp-list"></div>
          </section>
          <section class="panel mn-detail" id="dp-detail" style="--i:1"></section>
        </div>
        <div class="mn-credit">Ship loadouts and item stats: <b>erkul.games</b> (shop prices from UEX), dated ${esc(String(D.updated || '').slice(0, 10))}. Numbers use erkul's own maths: overheating, capacitor recharge, the ship's weapon power pips and ship buffs. Ship pictures: <b>Star Citizen Wiki</b>, credited under each one.</div>
      </div>`;
    root.querySelector('[data-cart]').addEventListener('click', openCart);
    ShipPic.keep();
    if (st.saved === null) {
      Promise.all([App.call('dps.fits').catch(() => ({})), App.call('loadouts.list').catch(() => []), App.call('hangar.get').catch(() => null)]).then(([f, b, h]) => {
        st.saved = f || {};
        st.builds = b || [];
        if (h) st.hangar = h;
        st.fits.clear();
        useFleetFit(false);
        if (root === el && el.isConnected) paintList();
      });
    } else {
      // My Fleet may have changed which ships are mine since last time.
      App.call('hangar.get').then((h) => { if (h && root === el && el.isConnected && h.ships.join('|') !== st.hangar.ships.join('|')) { st.hangar = h; paintList(); } }).catch(() => {});
    }
    const s = root.querySelector('.mn-search');
    s.addEventListener('input', () => { st.q = s.value; paintList(); });
    root.querySelector('#dp-count').addEventListener('click', (e) => {
      if (e.target.closest('[data-mine]')) { st.mineOnly = !st.mineOnly; paintList(); }
    });
    root.querySelector('#dp-type').addEventListener('click', (e) => {
      const b = e.target.closest('[data-type]');
      if (b) { st.type = b.dataset.type; paintList(); }
    });
    root.querySelector('#dp-list').addEventListener('click', (e) => {
      const b = e.target.closest('[data-ship]');
      if (!b) return;
      st.ship = Number(b.dataset.ship);
      st.craftOpen.clear();
      if (typeof st.cmp === 'string' && !st.cmp.startsWith('s:')) st.cmp = true;
      root.querySelectorAll('#dp-list .mn-row').forEach((r) => r.classList.toggle('on', Number(r.dataset.ship) === st.ship));
      paintShip();
      if (matchMedia('(max-width: 760px)').matches) root.querySelector('#dp-detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    const box = root.querySelector('#dp-detail');
    box.addEventListener('click', (e) => {
      const o = e.target.closest('[data-open]');
      if (o) { openPicker(o.dataset.open, o.dataset.all || '', o.dataset.many ? o.dataset.many.split(',') : null); return; }
      if (e.target.closest('[data-reset]')) { toStock(SHIPS[st.ship]); paintShip(); return; }
      const sg = e.target.closest('[data-toship]');
      if (sg) { const s = SHIPS[sg.dataset.toship]; st.ship = s.id; st.q = ''; root.querySelector('.mn-search').value = ''; if (!s.sp && st.type === 'special') st.type = s.gv ? 'ground' : 'ships'; paintList(); const on = root.querySelector('#dp-list .mn-row.on'); if (on) on.scrollIntoView({ block: 'nearest' }); return; }
      if (e.target.closest('[data-sptrade]')) { const t = ((window.SC_WIKELO || {}).trades || []).find((x) => { const s = SP.find(x.name); return s && s.n === SHIPS[st.ship].n; }); App.go('wikelo', t ? { trade: t.slug } : {}); return; }
      if (e.target.closest('[data-sphangar]')) { App.go('hangar'); return; }
      if (e.target.closest('[data-own]')) {
        const ship = SHIPS[st.ship];
        if (owns(ship)) { App.go('fleet', { ship: ship.n }); return; }
        saveToFleet('');
        return;
      }
      const fs = e.target.closest('[data-fleetsave]');
      if (fs) { saveToFleet(st.fleet ? st.fleet.id : ''); return; }
      if (e.target.closest('[data-fleetback]')) { App.go('fleet', st.fleet && st.fleet.id ? { id: st.fleet.id } : {}); return; }
      if (e.target.closest('[data-fleetdrop]')) { st.fleet = null; paintShip(); return; }
      const bl = e.target.closest('[data-build]');
      if (bl) { loadBuild(bl.dataset.build); return; }
      const ba = e.target.closest('[data-bact]');
      if (ba) { buildAction(ba.dataset.bact); return; }
      if (e.target.closest('[data-goshop]')) { openCart(); return; }
      // combat settings, hold fire, quick fit, target practice, damage chart
      const op = e.target.closest('[data-opt]');
      if (op) {
        const [k, v] = op.dataset.opt.split(':');
        st.opt[k] = v === 'true' ? true : v === 'false' ? false : /^\d+$/.test(v) ? Number(v) : v;
        saveOpt();
        if (['gimbal', 'charge', 'beam'].includes(k)) { st.tcache.clear(); paintList(); } else paintShip();
        return;
      }
      if (e.target.closest('[data-optreset]')) { Object.assign(st.opt, { gimbal: 'lock', charge: 'hold', beam: 'aggressive' }); saveOpt(); st.tcache.clear(); paintList(); return; }
      const hd = e.target.closest('[data-hold]');
      if (hd) { const h = holdOf(SHIPS[st.ship]); if (h.has(hd.dataset.hold)) h.delete(hd.dataset.hold); else h.add(hd.dataset.hold); paintShip(); return; }
      if (e.target.closest('[data-holdall]')) { holdOf(SHIPS[st.ship]).clear(); paintShip(); return; }
      const qf = e.target.closest('[data-qfit]');
      if (qf) { quickFit(SHIPS[st.ship], qf.dataset.qfit); return; }
      if (e.target.closest('[data-fire]')) { fireAnim(); return; }
      if (e.target.closest('[data-tswap]')) { const s0 = SHIPS[st.ship]; const tg = targetOf(s0); if (tg && tg !== s0) { st.opt.target = s0.n; saveOpt(); st.ship = tg.id; paintList(); } return; }
      // compare
      if (e.target.closest('[data-cmp]')) { st.cmp = st.cmp ? null : true; paintShip(); return; }
      if (e.target.closest('[data-cmpx]')) { st.cmp = null; paintShip(); return; }
      // power
      const pm = e.target.closest('[data-pmode]');
      if (pm) { const p = pwrOf(SHIPS[st.ship]); if (p.mode !== pm.dataset.pmode) { p.mode = pm.dataset.pmode; p.manual = null; paintShip(); } return; }
      if (e.target.closest('[data-pauto]')) { autoPips(SHIPS[st.ship]); paintShip(); return; }
      const pb = e.target.closest('[data-pb]');
      if (pb) {
        const v = pb.dataset.pb, cut = v.lastIndexOf('|');
        const key = v.slice(0, cut), k = Number(v.slice(cut + 1));
        const ship = SHIPS[st.ship], pr = powerOf(ship, fitOf(ship));
        const col = pr && pr.cols.find((c) => c.key === key);
        if (col) setPips(key, col.on === col.stops[k] ? col.stops[k - 1] || 0 : col.stops[k]);
        return;
      }
      // crafted quality
      const cr = e.target.closest('[data-craft]');
      if (cr) { const p = cr.dataset.craft; if (st.craftOpen.has(p)) st.craftOpen.delete(p); else st.craftOpen.add(p); paintShip(); return; }
      const go = e.target.closest('[data-cqgo]');
      if (go) {
        const ship = SHIPS[st.ship], [i, v] = go.dataset.cqgo.split(':').map(Number);
        setQuality(nodeAt(fitOf(ship), go.closest('[data-cq]').dataset.cq), v, i);
        keep(ship); paintShip(); return;
      }
      const qa = e.target.closest('[data-cqall]');
      if (qa) {
        const ship = SHIPS[st.ship];
        setQuality(nodeAt(fitOf(ship), qa.closest('[data-cq]').dataset.cq), Number(qa.dataset.cqall));
        keep(ship); paintShip(); return;
      }
      const ca = e.target.closest('[data-craftall]');
      if (ca) {
        const ship = SHIPS[st.ship], v = Number(ca.dataset.craftall);
        walk(fitOf(ship), (n) => setQuality(n, v));
        keep(ship); paintShip(); return;
      }
    });
    box.addEventListener('input', (e) => {
      const ac = e.target.closest('[data-acc]');
      if (ac) {
        st.opt.acc = Number(ac.value); saveOpt();
        const l = box.querySelector('.dp-acc-v'); if (l) l.textContent = `${st.opt.acc}%`;
        clearTimeout(st.accT); st.accT = setTimeout(paintShip, 120);
        return;
      }
      const r = e.target.closest('[data-cqs],[data-cqn]');
      if (!r) return;
      const ship = SHIPS[st.ship], panel = r.closest('[data-cq]'), node = nodeAt(fitOf(ship), panel.dataset.cq);
      if (r.value === '') return;
      const v = Math.max(0, Math.min(1000, Math.round(Number(r.value) || 0)));
      setQuality(node, v, Number(r.dataset.cqs ?? r.dataset.cqn));
      refreshCraft(panel, node);
    });
    box.addEventListener('change', (e) => {
      if (e.target.closest('[data-cqs],[data-cqn]')) { keep(SHIPS[st.ship]); paintShip(); return; }
      const tg = e.target.closest('[data-target]');
      if (tg) {
        const v = tg.value.trim().toLowerCase();
        const hit = SHIPS.find((x) => x.n.toLowerCase() === v) || SHIPS.find((x) => x.n.toLowerCase().includes(v));
        if (hit || !v) { st.opt.target = hit ? hit.n : ''; saveOpt(); paintShip(); }
        return;
      }
      const sel = e.target.closest('[data-cmpsel]');
      if (sel) { st.cmp = sel.value; paintShip(); }
    });
    box.addEventListener('mousemove', (e) => {
      const svg = e.target.closest('.dp-dot svg');
      if (svg) { dotHover(svg, e); return; }
      const h = box.querySelector('.dp-dot-hover[visibility="visible"]');
      if (h) h.setAttribute('visibility', 'hidden');
    });
    box.addEventListener('wheel', (e) => {
      const c = e.target.closest('.dp-col-stack');
      if (!c) return;
      const col = c.closest('[data-ck]');
      if (!col || col.classList.contains('off')) return;
      e.preventDefault();
      stepPips(col.dataset.ck, e.deltaY < 0 ? 1 : -1);
    }, { passive: false });
    paintList();
  }

  // The burst dps next to each ship in the list: worked out once per fit, and a few ships at a time, so
  // opening the tab doesn't stand still for all 225.
  const burst = new Map(); // ship id -> [what it was worked out from, the number]
  const burstKey = (s) => { let k = `${st.opt.gimbal}|${st.opt.charge}|${st.opt.beam}|${JSON.stringify(st.pwr.get(s.id) || 0)}`; walk(fitOf(s), (n) => { k += `,${n.item}`; if (n.q) k += 'q' + JSON.stringify(n.q); }); return k; };
  const burstNow = (s) => { const c = burst.get(s.id); return c && c[0] === burstKey(s) ? c[1] : null; };
  let filling = 0;
  function fillBurst() {
    clearTimeout(filling); filling = 0;
    if (!root || !root.isConnected) return;
    const till = performance.now() + 6;
    for (const b of root.querySelectorAll('#dp-list [data-wait]')) {
      if (performance.now() > till) { filling = setTimeout(fillBurst, 12); return; }
      const s = SHIPS[b.dataset.wait], v = totals(fitOf(s), s).b;
      burst.set(s.id, [burstKey(s), v]); b.removeAttribute('data-wait'); b.textContent = n0(v);
    }
  }
  function paintList() {
    const words = st.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const pool = SHIPS.filter((s) => words.every((w) => s.text.includes(w)));
    const ships = pool.filter((s) => !s.gv), ground = pool.filter((s) => s.gv);
    const nBuilds = new Map();
    st.builds.forEach((b) => nBuilds.set(b.ship, (nBuilds.get(b.ship) || 0) + 1));
    const built = pool.filter((s) => nBuilds.has(s.n) && (!st.mineOnly || owns(s)));
    const hangar = pool.filter(owns), special = pool.filter((s) => s.sp);
    root.querySelector('#dp-type').innerHTML = [['ships', 'Ships', ships.length], ['ground', 'Ground vehicles', ground.length], ['special', 'Wikelo and Exec Hangar', special.length], ['hangar', 'My Fleet', hangar.length], ['builds', 'Saved builds', built.length]]
      .map(([k, l, n]) => `<button class="mn-chip ${st.type === k ? 'on' : ''}" data-type="${k}">${l} <small>${n}</small></button>`).join('');
    const list = st.type === 'ground' ? ground : st.type === 'special' ? special : st.type === 'builds' ? built : st.type === 'hangar' ? hangar : ships;
    root.querySelector('#dp-count').innerHTML = st.type === 'builds'
      ? `<span>${n0(list.length)} ship${list.length === 1 ? '' : 's'} with saved builds</span><button class="mn-chip dp-mine ${st.mineOnly ? 'on' : ''}" data-mine title="Only builds for ships in My Fleet">${st.mineOnly ? '✓ ' : ''}Only ships I own</button>`
      : st.type === 'hangar' ? `${n0(list.length)} ship${list.length === 1 ? '' : 's'} you own`
      : `${n0(list.length)} ${st.type === 'ground' ? 'vehicle' : st.type === 'special' ? 'special ship' : 'ship'}${list.length === 1 ? '' : 's'}`;
    root.querySelector('#dp-list').innerHTML = list.length ? list.map((s) => {
      const v = burstNow(s);
      return `<button class="mn-row ${s.id === st.ship ? 'on' : ''}" data-ship="${s.id}">
        ${ShipPic.thumb(s.n, s.gv ? UI.icons.supplies : UI.icons.launch)}
        <span class="mn-row-main"><b>${esc(s.n.replace(new RegExp('^' + (s.m || '').split(' ')[0] + '\\s+'), ''))}</b><small>${s.sp ? `<em class="dp-sp">${esc(spText(s))}</em>` : esc([s.m, s.r].filter(Boolean).join(' · '))}${owns(s) ? ' · <em class="dp-owned">owned</em>' : ''}${nBuilds.has(s.n) ? ` · <em class="dp-nb">${nBuilds.get(s.n)} build${nBuilds.get(s.n) === 1 ? '' : 's'}</em>` : ''}</small></span>
        <span class="mn-row-num"><b${v === null ? ` data-wait="${s.id}"` : ''}>${v === null ? '…' : n0(v)}</b><small>burst dps</small></span>
      </button>`;
    }).join('') : st.type === 'builds' ? `<div class="empty"><span class="orb">No builds yet</span>${st.mineOnly ? 'None for the ships in My Fleet yet.' : 'Fit a ship and press Save build: everyone in your crew sees it here.'}</div>`
      : st.type === 'hangar' ? '<div class="empty"><span class="orb">Hangar empty</span>Open a ship you own and press “+ My Fleet” next to its name, or add ships on the My Fleet tab.</div>' : '<div class="empty"><span class="orb">Nothing found</span>Try another name.</div>';
    clearTimeout(filling); filling = setTimeout(fillBurst, 30);
    paintShip();
  }

  // One slot row (and its children). Missile racks show one picker for all missiles.
  // A slot that can't be changed in the game (locked, or nothing else fits) is plain text.
  function slotHtml(n, path, depth, many = null) {
    const it = I[n.item];
    const sizeTag = `<span class="pt-size">${it ? `S${it.s}` : `S${n.hi}`}</span>`;
    // a module with racks says what they hold now (its racks are drawn under Ordnance)
    const ordLive = it && it.k === 'module' ? modRacks(n, path) : [];
    const ordText = ordLive.length ? ordSummary(ordLive.map(([r]) => r)) : '';
    const picker = (target, slotPath, all) => {
      const cur = I[target.item];
      const empty = target.acc.some((a) => a.startsWith('Paints')) ? '<i>Stock livery</i>' : '<i>Empty</i>';
      if (!canPick(target)) return `<span class="dp-fixed">${cur ? esc(cur.n) : empty}${cur && !target.ed ? ' <i>· fixed</i>' : ''}</span>`;
      const sub = target === n && ordText ? ordText : cur ? subLabel(cur) : '';
      return `<button class="holo dp-pick" data-open="${slotPath}"${all ? ` data-all="${all}"` : ''}${many && target === n ? ` data-many="${many.join(',')}"` : ''} title="Choose a part">
        <span class="dp-pick-n">${cur ? esc(cur.n) : empty}</span>${sub ? `<span class="dp-pick-m">${esc(sub)}</span>` : ''}<span class="dp-caret">▸</span></button>`;
    };
    let body = '';
    const rackMissiles = it && it.k === 'rack' && n.kids.length > 1 && n.kids.every((k) => k.item === n.kids[0].item && k.ed === n.kids[0].ed);
    if (rackMissiles) {
      const m = n.kids[0];
      const mi = I[m.item];
      body = `<div class="dp-slot dp-kid"><span class="pt-size">S${mi ? mi.s : m.hi}</span><span class="dp-count">${n.kids.length}×</span>${picker(m, `${path}.0`, path)}${changeTag(m)}${mi ? statLine(mi, n.kids.length) : ''}</div>`;
    } else {
      const inMod = it && it.k === 'module';
      body = n.kids.map((k, i) => (inMod && isOrd(k) ? '' : slotHtml(k, `${path}.${i}`, depth + 1, many && many.length > 1 && !k.ed ? many : null))).join('');
      if (ordText) body += `<div class="dp-slot dp-kid dp-note">Racks are under Ordnance</div>`;
    }
    const label = many && many.length > 1 && n.pdc && depth === 0 ? 'PDC' : n.sysLabel || n.label || (it ? KIND[it.k] : '');
    const tag = depth === 0 && !n.pdc && n.loc ? ` <em>${n.loc === 1 ? 'manned turret' : 'remote turret'}</em>` : '';
    const times = many && many.length > 1 ? `<span class="dp-count">${many.length}×</span>` : '';
    const showRow = !(it && it.k === 'turret' && !n.ed);
    let hasGun = false;
    if (depth === 0 && !many) walk([n], (k) => { if (I[k.item] && I[k.item].k === 'gun') hasGun = true; });
    const held = hasGun && holdOf(SHIPS[st.ship]).has(path);
    const holdBtn = hasGun ? `<button class="dp-hold ${held ? 'off' : ''}" data-hold="${path}" title="${held ? 'Holding fire: click to fire this hardpoint again' : 'Firing: click to hold fire on this hardpoint and see the DPS without it'}">${held ? '○ Hold' : '● Fire'}</button>` : '';
    return `<div class="dp-node ${depth ? 'dp-kid' : ''} ${held ? 'held' : ''}">
      ${showRow ? `<div class="dp-slot">${holdBtn}${sizeTag}${times}<span class="dp-lbl">${esc(label)}${tag}</span>${picker(n, path)}${changeTag(n)}${many ? '' : craftChip(n, path)}${it && !ordText ? statLine(it, 1, n) : ''}</div>${many ? '' : craftPanel(n, path)}`
        : `<div class="dp-slot dp-turret">${holdBtn}<span class="dp-lbl">${esc(it.n)} <em>${n.pdc ? 'point defence' : n.loc === 1 ? 'manned turret' : n.loc === 2 ? 'remote turret' : 'pilot'}</em></span></div>`}
      ${body}</div>`;
  }
  // a rack slot (fitted or empty) inside a module: drawn under Ordnance
  function isOrd(n) {
    const it = I[n.item];
    return it ? it.k === 'rack' : n.acc.some((a) => /^(MissileLauncher|BombLauncher)\b/.test(a));
  }
  function modRacks(n, path) {
    const out = [];
    n.kids.forEach((k, i) => { const p = `${path}.${i}`; if (isOrd(k)) out.push([k, p]); else if (!I[k.item] || I[k.item].k === 'module') out.push(...modRacks(k, p)); });
    return out;
  }
  // "4× Argos IX Torpedo (S9)" for what a module's racks hold
  function ordSummary(racks) {
    const count = new Map();
    for (const r of racks) for (const k of r.kids) { const it = I[k.item]; if (it) { const key = `${it.n} (S${it.s})`; count.set(key, (count.get(key) || 0) + 1); } }
    return count.size ? [...count].map(([nm, c]) => `${c}× ${nm}`).join(', ') : racks.map((r) => (I[r.item] ? I[r.item].n : 'Empty rack')).join(', ');
  }
  // The small grey line under a part's name on its slot button.
  function subLabel(it) {
    const x = it.x || {};
    if (it.k === 'gun') return [it.c && it.c !== 'Other' ? `${it.c} ${it.f || ''}`.trim() : TYPE[x.ty], it.m].filter(Boolean).join(' · ');
    if (it.k === 'missile') return [it.c, x.tr, it.m].filter(Boolean).join(' · ');
    if (it.k === 'mount' || it.k === 'rack') return [it.c, it.p ? `${it.p.length}× S${it.p[0][2]}` : ''].filter(Boolean).join(' · ');
    if (it.k === 'module') return builtInName(it) || 'nothing to fire';
    if (it.k === 'emp') return [`${n0(x.d)} distortion`, it.m].filter(Boolean).join(' · ');
    if (it.k === 'qed') return [`${n0(x.rad)} m field`, it.m].filter(Boolean).join(' · ');
    if (x.ls) return [it.c, it.m || (x.ls[0] ? lsText([x.ls[0]], false)[0] : '')].filter(Boolean).join(' · ');
    return [it.c, it.g ? `Grade ${it.g}` : '', it.m].filter(Boolean).join(' · ');
  }

  // ---- part picker (erkul style: categories, sortable columns) ---------------
  const num = (k, f = n0) => [(it) => (it.x || {})[k], (it) => ((it.x || {})[k] == null ? '–' : f(it.x[k]))];
  const gnum = (k, f = n0) => [(it) => gunX(it)[k], (it) => (gunX(it)[k] == null ? '–' : f(gunX(it)[k]))];
  const price = [(it) => (it.$ ? it.$[0] : null), (it) => (it.$ ? `${n0(it.$[0])}<small> aUEC</small>` : '<small>not sold</small>')];
  const size = [(it) => it.s, (it) => `<span class="pt-size">S${it.s}</span>`];
  const cls = [(it) => it.c || '', (it) => esc(it.c || '–')];
  const grade = [(it) => it.g || '', (it) => esc(it.g || '–')];
  // Parts an assembled item comes with (a PDC turret's gun, a rack's missiles).
  const builtIn = (it) => (it.d || []).map((i) => I[dPart(i)]).filter(Boolean);
  function builtInName(it) {
    const parts = builtIn(it);
    if (!parts.length) return '';
    const p = parts[0];
    if (p.k === 'rack' && p.d) { const m = builtIn(p); return m.length ? `${m.length}× ${m[0].n}` : p.n; }
    return parts.length > 1 ? `${parts.length}× ${p.n}` : p.n;
  }
  const builtInDps = (it, k) => { const g = builtIn(it).filter((p) => p.k === 'gun'); return g.length ? g.reduce((a, p) => a + (gunX(p)[k] || 0), 0) : null; };
  const holds = [(it) => (it.p ? it.p.length * 100 + it.p[0][2] : 0), (it) => (it.p ? `${it.p.length}× S${it.p[0][2]}` : '–')];
  // [key, label, value, cell]; the first number column after the name is the main stat.
  const COLS = {
    gun: [['s', 'Size', ...size], ['c', 'Type', (it) => `${it.c} ${it.f}`, (it) => `<span class="dp-ty ${esc((it.x || {}).ty || '')}">${esc(it.c || '')}</span> ${esc(it.f || '')}`],
      ['sus', 'Sustained', ...gnum('s')], ['b', 'Burst', ...num('b')], ['a', 'Alpha', (it) => it.x.a, (it) => (it.x.beam ? 'beam' : n1(it.x.a))],
      ['rpm', 'RPM', ...num('rpm')], ['ft', 'Fire time', (it) => gunX(it).ft, (it) => (gunX(it).ft ? `${n1(gunX(it).ft)} s` : '–')], ['dt', 'Cool / recharge', (it) => gunX(it).dt, (it) => (gunX(it).dt ? `${n1(gunX(it).dt)} s` : '–')],
      ['rg', 'Range', ...num('rg')], ['v', 'Speed', ...num('v')], ['pw', 'Power', ...num('pw', n1)], ['$', 'Price', ...price]],
    missile: [['s', 'Size', ...size], ['c', 'Type', ...cls], ['tr', 'Tracking', (it) => it.x.tr || '', (it) => esc(it.x.tr || '–')], ['d', 'Damage', ...num('d')],
      ['v', 'Speed', ...num('v')], ['lt', 'Lock time', (it) => it.x.lt, (it) => (it.x.lt ? `${n1(it.x.lt)} s` : '–')], ['lr', 'Lock range', ...num('lr')], ['$', 'Price', ...price]],
    shield: [['s', 'Size', ...size], ['c', 'Class', ...cls], ['g', 'Grade', ...grade], ['hp', 'Shield HP', ...num('hp')], ['rg', 'Regen /s', ...num('rg')],
      ['dl', 'Regen delay', (it) => it.x.dl, (it) => (it.x.dl ? `${n1(it.x.dl)} s` : '–')], ['pw', 'Power', ...num('pw', n1)], ['$', 'Price', ...price]],
    power: [['s', 'Size', ...size], ['c', 'Class', ...cls], ['g', 'Grade', ...grade], ['out', 'Output', ...num('out', n1)], ['$', 'Price', ...price]],
    cooler: [['s', 'Size', ...size], ['c', 'Class', ...cls], ['g', 'Grade', ...grade], ['cool', 'Cooling', ...num('cool', n1)], ['pw', 'Power', ...num('pw', n1)], ['$', 'Price', ...price]],
    qd: [['s', 'Size', ...size], ['c', 'Class', ...cls], ['g', 'Grade', ...grade], ['v', 'Speed Mm/s', ...num('v')], ['sp', 'Spool', (it) => it.x.sp, (it) => `${n1(it.x.sp)} s`],
      ['cd', 'Cooldown', (it) => it.x.cd, (it) => `${n1(it.x.cd)} s`], ['pw', 'Power', ...num('pw', n1)], ['$', 'Price', ...price]],
    radar: [['s', 'Size', ...size], ['c', 'Class', ...cls], ['g', 'Grade', ...grade], ['pw', 'Power', ...num('pw', n1)], ['$', 'Price', ...price]],
    mount: [['s', 'Size', ...size], ['c', 'Type', ...cls], ['h', 'Holds', ...holds], ['bi', 'Comes with', (it) => builtInName(it), (it) => esc(builtInName(it) || '–')],
      ['bs', 'Sustained', (it) => builtInDps(it, 's'), (it) => (builtInDps(it, 's') == null ? '–' : n0(builtInDps(it, 's')))],
      ['bb', 'Burst', (it) => builtInDps(it, 'b'), (it) => (builtInDps(it, 'b') == null ? '–' : n0(builtInDps(it, 'b')))], ['$', 'Price', ...price]],
    rack: [['s', 'Size', ...size], ['h', 'Holds', ...holds], ['$', 'Price', ...price]],
    turret: [['s', 'Size', ...size], ['h', 'Holds', ...holds]],
    emp: [['s', 'Size', ...size], ['d', 'Distortion', ...num('d')], ['rad', 'Radius m', ...num('rad')], ['ch', 'Charge', (it) => it.x.ch, (it) => `${n1(it.x.ch)} s`],
      ['cd', 'Cooldown', (it) => it.x.cd, (it) => `${n1(it.x.cd)} s`], ['$', 'Price', ...price]],
    qed: [['s', 'Size', ...size], ['rad', 'Field m', ...num('rad')], ['$', 'Price', ...price]],
    module: [['bi', 'Holds', (it) => builtInName(it), (it) => esc(builtInName(it) || 'nothing to fire')], ['$', 'Price', ...price]],
    blade: [['scm', 'SCM m/s', ...num('scm')], ['bst', 'Boost m/s', ...num('bst')], ['max', 'Top m/s', ...num('max')], ['$', 'Price', ...price]],
    paint: [['$', 'Price', ...price]],
  };
  // the other parts: their listed stats as columns
  for (const k of ['jd', 'mining', 'mmod', 'salvage', 'smod', 'tractor', 'pod', 'fuel', 'nozzle']) {
    COLS[k] = [['s', 'Size', ...size], ['st', 'Stats', (it) => Number(((it.x || {}).ls || [])[0] ? it.x.ls[0][1] : 0) || 0, (it) => lsText((it.x || {}).ls, false).join(' · ') || '–'], ['$', 'Price', ...price]];
  }
  // a short list with several kinds (the Idris nose: guns, a rack, a mount) opens on all of them
  const pickKinds = (opts) => { const k = [...new Set(opts.map((i) => I[i].k))]; return k.length > 1 && opts.length <= 12 ? ['all', ...k] : k; };
  const isKind = (i, k) => k === 'all' || I[i].k === k;
  COLS.all = [['s', 'Size', ...size], ['kd', 'Kind', (it) => KIND[it.k] || '', (it) => esc(KIND[it.k] || '–')], ...['sus', 'b'].map((c) => COLS.gun.find((x) => x[0] === c)).filter(Boolean), ['$', 'Price', ...price]];
  const MAIN = { all: 'sus', gun: 'sus', missile: 'd', shield: 'hp', power: 'out', cooler: 'cool', qd: 'v', radar: 's', mount: 's', rack: 'h', turret: 's', emp: 'd', qed: 'rad', module: 'bi', blade: 'scm', paint: 'n', jd: 'st', mining: 'st', mmod: 'st', salvage: 'st', smod: 'st', tractor: 'st', pod: 'st', fuel: 'st', nozzle: 'st' };
  const KINDS = { all: 'All', gun: 'Guns', mount: 'Mounts and gimbals', turret: 'Turrets', rack: 'Racks', missile: 'Missiles', shield: 'Shields', power: 'Power plants', cooler: 'Coolers', qd: 'Quantum drives', radar: 'Radars', emp: 'EMP generators', qed: 'Quantum dampeners', module: 'Modules',
    blade: 'Flight blades', paint: 'Paints', jd: 'Jump drives', mining: 'Mining lasers', mmod: 'Mining modules', salvage: 'Salvage heads', smod: 'Salvage modules', tractor: 'Tractor beams', pod: 'Pods', fuel: 'Fuel pods', nozzle: 'Fuel nozzles' };
  // Category chips, as erkul splits them: weapon class then form, component class then grade.
  const CAT = { gun: (it) => it.c, missile: (it) => it.c, mount: (it) => it.c };
  const SUB = { gun: (it) => it.f, missile: (it) => (it.x || {}).tr, shield: (it) => it.g && `Grade ${it.g}`, power: (it) => it.g && `Grade ${it.g}`, cooler: (it) => it.g && `Grade ${it.g}`, qd: (it) => it.g && `Grade ${it.g}`, radar: (it) => it.g && `Grade ${it.g}` };
  const CAT_ORDER = ['Ballistic', 'Laser', 'Distortion', 'Neutron', 'Tachyon', 'Plasma', 'Mass Driver', 'Rocket', 'Missile', 'Torpedo', 'Bomb', 'Military', 'Stealth', 'Competition', 'Civilian', 'Industrial', 'Gimbal', 'Fixed', 'Turret'];
  const sortCat = (a, b) => ((CAT_ORDER.indexOf(a) + 1 || 99) - (CAT_ORDER.indexOf(b) + 1 || 99)) || String(a).localeCompare(String(b));
  const pk = { sort: {} };

  function openPicker(path, all, many = null) {
    const ship = SHIPS[st.ship];
    const node = nodeAt(fitOf(ship), path);
    const opts = options(node);
    const cur = I[node.item];
    const kinds = pickKinds(opts);
    Object.assign(pk, { path, all, node, opts, kind: kinds[0] !== 'all' && cur && kinds.includes(cur.k) ? cur.k : kinds[0], cat: '', sub: '', size: 0, q: '' });
    const back = document.createElement('div');
    back.className = 'modal-back dp-back';
    back.innerHTML = `<div class="panel modal dp-modal" role="dialog" aria-label="Choose a part">
      <div class="panel-title">${node.pdc ? 'Point defence turret' : esc(node.sysLabel || node.label || KIND[cur ? cur.k : I[opts[0]] && I[opts[0]].k] || 'Part')} <span class="count">${node.pdc && I[node.stock] ? `S${I[node.stock].s}` : node.lo === node.hi ? `S${node.hi}` : `S${node.lo}–S${node.hi}`}${all ? ` · fills all ${nodeAt(fitOf(ship), all).kids.length}` : ''}${many && many.length > 1 ? ` · fits all ${many.length}` : ''}</span><span class="grow"></span><button class="btn-ghost" data-close aria-label="Close">✕</button></div>
      <div class="dp-pk-top"><input class="holo dp-pk-q" type="search" placeholder="Search by name or maker…" autocomplete="off"><div class="mn-chips" id="dp-pk-kind"></div></div>
      <div class="mn-chips dp-pk-chips" id="dp-pk-cat"></div>
      <div class="mn-chips dp-pk-chips" id="dp-pk-sub"></div>
      <div class="dp-pk-wrap"><table class="dp-tbl"><thead></thead><tbody></tbody></table></div>
      <div class="dp-pk-foot"></div>
    </div>`;
    document.body.appendChild(back);
    const close = () => { back.remove(); removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    addEventListener('keydown', onKey);
    const q = back.querySelector('.dp-pk-q');
    q.addEventListener('input', () => { pk.q = q.value; paintPicker(back); });
    back.addEventListener('click', (e) => {
      if (e.target === back || e.target.closest('[data-close]')) { close(); return; }
      const c = e.target.closest('[data-pk]');
      if (c) {
        const [what, v] = [c.dataset.pk, c.dataset.v];
        if (what === 'kind') Object.assign(pk, { kind: v, cat: '', sub: '', size: 0 });
        else if (what === 'size') pk.size = Number(v);
        else pk[what] = pk[what] === v ? '' : v;
        if (what === 'cat') pk.sub = '';
        paintPicker(back);
        return;
      }
      const h = e.target.closest('[data-sort]');
      if (h) {
        const k = h.dataset.sort;
        const sortKey = pk.node.pdc ? 'pdc' : pk.kind;
        const [ck, cd] = pk.sort[sortKey] || [pk.node.pdc ? 'bs' : MAIN[pk.kind], -1];
        pk.sort[sortKey] = [k, ck === k ? -cd : (k === 'n' || k === 'c' || k === 'tr' || k === 'g' ? 1 : -1)];
        paintPicker(back);
        return;
      }
      const r = e.target.closest('[data-pick]');
      if (r) { apply(path, all, Number(r.dataset.pick), many); close(); }
    });
    paintPicker(back);
    if (!matchMedia('(max-width: 760px)').matches) q.focus();
  }

  function paintPicker(back) {
    const { node, opts, kind } = pk;
    const cur = I[node.item];
    const kinds = pickKinds(opts);
    const chip = (what, v, label, n, on) => `<button class="mn-chip ${on ? 'on' : ''}" data-pk="${what}" data-v="${esc(String(v))}">${esc(label)}${n != null ? ` <small>${n}</small>` : ''}</button>`;
    back.querySelector('#dp-pk-kind').innerHTML = kinds.length > 1 ? kinds.map((k) => chip('kind', k, KINDS[k] || k, opts.filter((i) => isKind(i, k)).length, k === kind)).join('') : '';
    const words = pk.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const ofKind = opts.filter((i) => isKind(i, kind) && words.every((w) => `${I[i].n} ${I[i].m || ''} ${I[i].c || ''} ${I[i].f || ''}`.toLowerCase().includes(w)));
    // category row (weapon class / component class), then form or grade, then size
    const catOf = CAT[kind] || (kind === 'all' ? () => '' : (it) => it.c);
    const cats = [...new Set(ofKind.map((i) => catOf(I[i])).filter(Boolean))].sort(sortCat);
    if (pk.cat && !cats.includes(pk.cat)) pk.cat = '';
    const inCat = ofKind.filter((i) => !pk.cat || catOf(I[i]) === pk.cat);
    const subOf = SUB[kind] || (() => '');
    const subs = [...new Set(inCat.map((i) => subOf(I[i])).filter(Boolean))].sort();
    if (pk.sub && !subs.includes(pk.sub)) pk.sub = '';
    const inSub = inCat.filter((i) => !pk.sub || subOf(I[i]) === pk.sub);
    const sizes = [...new Set(inSub.map((i) => I[i].s))].sort((a, b) => b - a);
    if (pk.size && !sizes.includes(pk.size)) pk.size = 0;
    const list = inSub.filter((i) => !pk.size || I[i].s === pk.size);
    back.querySelector('#dp-pk-cat').innerHTML = cats.length > 1
      ? chip('cat', '', 'All', ofKind.length, !pk.cat) + cats.map((c) => chip('cat', c, c, ofKind.filter((i) => catOf(I[i]) === c).length, pk.cat === c)).join('') : '';
    back.querySelector('#dp-pk-sub').innerHTML = (subs.length > 1 ? subs.map((v) => chip('sub', v, v, inCat.filter((i) => subOf(I[i]) === v).length, pk.sub === v)).join('') : '')
      + (sizes.length > 1 ? `<span class="dp-pk-gap"></span>${sizes.map((z) => chip('size', pk.size === z ? 0 : z, `S${z}`, null, pk.size === z)).join('')}` : '');
    // table
    const anyBuiltIn = opts.some((i) => I[i].d);
    const cols = [['n', 'Name', (it) => it.n, null], ...(COLS[kind] || [])]
      .filter(([k]) => (anyBuiltIn || !['bi', 'bs', 'bb'].includes(k)) && !(node.pdc && k === 'c'));
    const sortKey = node.pdc ? 'pdc' : kind;
    const [sk, sd] = pk.sort[sortKey] || [node.pdc ? 'bs' : MAIN[kind], MAIN[kind] === 'n' ? 1 : -1];
    const col = cols.find((c) => c[0] === sk) || cols[0];
    const val = col[2];
    list.sort((a, b) => {
      const va = val(I[a]), vb = val(I[b]);
      const ea = va == null || va === '', eb = vb == null || vb === '';
      if (ea !== eb) return ea ? 1 : -1;
      const d = typeof va === 'string' || typeof vb === 'string' ? String(va).localeCompare(String(vb)) : va - vb;
      return (d * sd) || (I[b].s - I[a].s) || I[a].n.localeCompare(I[b].n);
    });
    const mainK = node.pdc ? 'bs' : MAIN[kind];
    const mainCol = cols.find((c) => c[0] === mainK);
    const base = cur && cur.k === kind && mainCol ? mainCol[2](cur) : null;
    back.querySelector('thead').innerHTML = `<tr>${cols.map(([k, l]) => `<th class="${k === 'n' ? 'dp-th-n' : ''} ${k === sk ? 'on' : ''}"><button data-sort="${k}">${esc(l)}${k === sk ? (sd > 0 ? ' ▲' : ' ▼') : ''}</button></th>`).join('')}</tr>`;
    back.querySelector('tbody').innerHTML = list.length ? list.map((i) => {
      const it = I[i];
      const badges = (i === node.item ? '<span class="dp-badge on">fitted</span>' : '') + (i === node.stock && i !== node.item ? '<span class="dp-badge">stock</span>' : '');
      return `<tr data-pick="${i}" class="${i === node.item ? 'on' : ''}">${cols.map(([k, , v, f]) => {
        if (k === 'n') return `<td class="dp-td-n"><b>${esc(it.n)}</b>${badges}<small>${esc(it.m || '')}</small></td>`;
        let cell = f(it);
        if (k === mainK && typeof base === 'number' && typeof v(it) === 'number' && i !== node.item) {
          const d = v(it) - base;
          if (Math.abs(d) >= 0.05) cell += `<small class="dp-delta ${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : '−'}${Math.abs(d) >= 10 ? n0(Math.abs(d)) : n1(Math.abs(d))}</small>`;
        }
        return `<td>${cell}</td>`;
      }).join('')}</tr>`;
    }).join('') : `<tr><td colspan="${cols.length}" class="dp-pk-none">Nothing matches.</td></tr>`;
    back.querySelector('.dp-pk-foot').textContent = `${list.length} of ${opts.filter((i) => isKind(i, kind)).length} ${node.pdc ? 'point defence turrets' : kind === 'all' ? 'parts' : (KINDS[kind] || 'parts').toLowerCase()} fit this slot · click a column to sort · click a row to fit it`;
  }

  // Fit a part; a rack picker fills every missile on that rack.
  function apply(path, all, v, many = null) {
    const ship = SHIPS[st.ship];
    if (many) many.forEach((p) => setItem(nodeAt(fitOf(ship), p), v));
    else if (all) {
      const rack = nodeAt(fitOf(ship), all);
      rack.kids.forEach((k) => { if (k.ed && (v < 0 || fitsIdx(v, k))) setItem(k, v); });
    } else {
      const node = nodeAt(fitOf(ship), path);
      const was = I[node.item];
      setItem(node, v, FIXED.has(v) && was && was.k === 'gun' && was.s === FIXED.get(v) ? [node.item] : undefined);
    }
    autoPips(ship);
    keep(ship);
    paintShip();
  }
  // ---- crafted quality (erkul: every part with a blueprint) -------------------------
  // Each blueprint slot is a material with a quality 0-1000 (500 when not set); each
  // one rolls a stat: damage, shield HP, cooling, power pips, quantum speed ...
  const PROP = { dmg: 'Damage', shp: 'Shield HP', cool: 'Cooling', pgen: 'Power pips', qs: 'Quantum speed', qf: 'Quantum fuel use', aimin: 'Aim assist (min)', aimax: 'Aim assist (max)', hp: 'Part health' };
  const qAvg = (n) => { const it = I[n.item]; if (!it || !it.cb) return 500; const q = it.cb.map((_, i) => (n.q && n.q[i] != null ? n.q[i] : 500)); return Math.round(q.reduce((a, b) => a + b, 0) / q.length); };
  // erkul's presets (all the same everywhere)
  const QPRE = [['MIN', 0], ['500', 500], ['750', 750], ['900', 900], ['MAX', 1000]];
  const LOWER_BETTER = { qf: 1 };
  const qOf = (n, i) => (n.q && n.q[i] != null ? n.q[i] : 500);
  const sgn = (v) => (v === 0 ? '0' : `${v > 0 ? '+' : '−'}${Math.abs(v)}`);
  const pctOf = (m) => { const t = (m - 1) * 100; return Math.abs(t) < 0.05 ? '0%' : `${t > 0 ? '+' : '−'}${Math.abs(t).toFixed(1).replace(/\.0$/, '')}%`; };
  const goodOf = (p, m) => (Math.abs(m - 1) < 1e-9 ? 0 : (LOWER_BETTER[p] ? m < 1 : m > 1) ? 1 : -1);
  const tone = (g) => (g > 0 ? 'up' : g < 0 ? 'down' : '');
  // one slot on its own (the others at 500), as erkul shows it next to each slider
  const alone = (it, i, v) => it.cb.map((_, j) => (j === i ? v : 500));
  function slotDelta(it, i, v) {
    const p = it.cb[i][2];
    if (!p) return null;
    if (p === 'pgen') { const a = Power.craftAdd(it, alone(it, i, v), p); return { txt: sgn(a), good: Math.sign(a) }; }
    const m = Power.craftMul(it, alone(it, i, v), p);
    return { txt: pctOf(m), good: goodOf(p, m) };
  }
  // The stat a property changes, before and after (when the calculator knows it).
  function baseOf(it, p) {
    const x = it.x || {};
    switch (p) {
      case 'pgen': return [it.gen ?? x.out, 'pips', 0];
      case 'shp': return [x.hp, 'HP', 0];
      case 'cool': return [x.cool, 'cooling', 1];
      case 'dmg': return x.beam ? null : [x.a, 'alpha', 1];
      case 'qs': return [x.v, 'Mm/s', 0];
      default: return null;
    }
  }
  function craftEffects(it, q) {
    const props = [...new Set(it.cb.map((c) => c[2]).filter(Boolean))];
    return props.map((p) => {
      const b = baseOf(it, p);
      const fmt = (v) => (b[2] ? n1(v) : n0(v));
      if (p === 'pgen') {
        const a = Power.craftAdd(it, q, p);
        return { p, txt: sgn(a), good: Math.sign(a), ba: b && b[0] != null ? `${fmt(b[0])} → ${fmt(Math.max(0, b[0] + a))} ${b[1]}` : '' };
      }
      const m = Power.craftMul(it, q, p);
      return { p, txt: pctOf(m), good: goodOf(p, m), ba: b && b[0] ? `${fmt(b[0])} → ${fmt(b[0] * m)} ${b[1]}` : '' };
    });
  }
  const fxHtml = (it, q) => craftEffects(it, q).map((f) => `<span class="dp-fx ${tone(f.good)}">${esc(PROP[f.p] || f.p)} <b>${f.txt}</b>${f.ba ? ` <em>${f.ba}</em>` : ''}</span>`).join('');
  // Power plants: the cheapest way to one more pip (the smallest quality raise on one slot).
  function nextPip(it, q) {
    if (!it.cb.some((c) => c[2] === 'pgen')) return '';
    const now = Power.craftAdd(it, q, 'pgen');
    let best = null;
    it.cb.forEach(([slot, , p, ranges], i) => {
      if (p !== 'pgen') return;
      const cur = q && q[i] != null ? q[i] : 500;
      for (const r of ranges) {
        if (r[2] !== 1 || r[0] <= cur) continue;
        const t = q ? [...q] : it.cb.map(() => 500);
        while (t.length < it.cb.length) t.push(500);
        t[i] = r[0];
        if (Power.craftAdd(it, t, 'pgen') > now && (!best || r[0] - cur < best.up)) best = { slot, at: r[0], up: r[0] - cur, i };
        if (Power.craftAdd(it, t, 'pgen') > now) break;
      }
    });
    return best ? `<span class="dp-cq-next">Next pip: <b>${esc(best.slot)}</b> at quality <b data-cqgo="${best.i}:${best.at}">${best.at}</b></span>` : '<span class="dp-cq-next max">Every pip this plant can make</span>';
  }
  // The scale under a slider: pip bands (with their thresholds) or the % at 0 and 1000.
  function slotScale(it, i, v) {
    const [, , p, ranges] = it.cb[i];
    if (!p) return '';
    if (p === 'pgen') {
      const bands = ranges.filter((r) => r[2] === 1);
      return `<div class="dp-cq-bands">${bands.map((r) => {
        const a = (r[5] + r[6]) / 2;
        return `<button class="dp-cq-band ${a > 0 ? 'up' : a < 0 ? 'down' : ''} ${v >= r[0] && v <= r[1] ? 'on' : ''}" style="left:${r[0] / 10}%;width:${(r[1] + 1 - r[0]) / 10}%" data-cqgo="${i}:${r[0]}" data-lo="${r[0]}" data-hi="${r[1]}" title="Quality ${r[0]}–${r[1]}: ${sgn(a)} pip${Math.abs(a) === 1 ? '' : 's'}"><b>${sgn(a)}</b><small>${r[0]}</small></button>`;
      }).join('')}</div>`;
    }
    const at = (x) => Power.craftMul(it, alone(it, i, x), p);
    return `<div class="dp-cq-scale"><span style="left:0">${pctOf(at(0))}</span><span style="left:50%">0%</span><span style="left:100%">${pctOf(at(1000))}</span></div>`;
  }
  function craftChip(n, path) {
    const it = I[n.item];
    if (!it || !it.cb || !window.Power) return '';
    const q = qAvg(n), open = st.craftOpen.has(path);
    return `<button class="dp-craft ${q !== 500 || craftedQ(n) ? 'set' : ''} ${open ? 'open' : ''}" data-craft="${path}" title="Crafted quality: set the material quality of each blueprint slot">⚒ Quality <span>${q}</span></button>`;
  }
  const amtOf = (c) => (c[4] ? ` · ${c[5] ? `×${c[4]}` : `${c[4]} SCU`}` : '');
  function craftPanel(n, path) {
    const it = I[n.item];
    if (!it || !it.cb || !window.Power || !st.craftOpen.has(path)) return '';
    const q = it.cb.map((_, i) => qOf(n, i));
    return `<div class="dp-cq" data-cq="${path}">
      <div class="dp-cq-h"><b>Crafted quality</b><span class="dp-cq-fx">${fxHtml(it, n.q)}</span>
        <span class="grow"></span><span class="dp-cq-pre">${QPRE.map(([l, v]) => `<button class="mn-chip ${q.every((x) => x === v) ? 'on' : ''}" data-cqall="${v}">${l}</button>`).join('')}</span></div>
      ${nextPip(it, n.q)}
      ${it.cb.map((c, i) => {
        const [slot, mat, prop] = c, v = q[i], d = slotDelta(it, i, v);
        return `<div class="dp-cq-row" data-cqi="${i}"><span class="dp-cq-l">${esc(slot)} <small>${esc(mat)}${amtOf(c)}${prop ? ` · ${esc(PROP[prop] || prop)}` : ''}</small></span>
          <span class="dp-cq-sl"><input type="range" min="0" max="1000" step="1" value="${v}" data-cqs="${i}" aria-label="${esc(slot)} quality" style="--v:${v / 10}%">${slotScale(it, i, v)}</span>
          <input type="number" class="dp-cq-num" min="0" max="1000" step="1" value="${v}" data-cqn="${i}" aria-label="${esc(slot)} quality">
          <span class="dp-cq-d ${d ? tone(d.good) : ''}">${d ? d.txt : '—'}</span></div>`;
      }).join('')}
    </div>`;
  }
  // While a slider moves: update the panel in place (repainting would drop the drag).
  function refreshCraft(panel, node) {
    const it = I[node.item];
    const fx = panel.querySelector('.dp-cq-fx');
    if (fx) fx.innerHTML = fxHtml(it, node.q);
    const nx = panel.querySelector('.dp-cq-next');
    if (nx) nx.outerHTML = nextPip(it, node.q);
    panel.querySelectorAll('[data-cqi]').forEach((row) => {
      const i = Number(row.dataset.cqi), v = qOf(node, i), d = slotDelta(it, i, v);
      const r = row.querySelector('[data-cqs]'), num = row.querySelector('[data-cqn]');
      if (Number(r.value) !== v) r.value = v;
      r.style.setProperty('--v', `${v / 10}%`);
      if (document.activeElement !== num) num.value = v;
      const dd = row.querySelector('.dp-cq-d');
      if (dd && d) { dd.textContent = d.txt; dd.className = `dp-cq-d ${tone(d.good)}`; }
      row.querySelectorAll('.dp-cq-band').forEach((b) => b.classList.toggle('on', v >= Number(b.dataset.lo) && v <= Number(b.dataset.hi)));
    });
    panel.querySelectorAll('[data-cqall]').forEach((b) => b.classList.toggle('on', it.cb.every((_, i) => qOf(node, i) === Number(b.dataset.cqall))));
  }
  function statLine(it, times = 1, node = null) {
    const q = node && node.q;
    const x = it.k === 'gun' ? gunX(it, undefined, q) : it.x || {};
    const cm = (prop) => (q && window.Power ? Power.craftMul(it, q, prop) : 1);
    const s = [];
    if (it.k === 'gun') {
      s.push(`<span class="dp-ty ${esc(x.ty || '')}">${esc(TYPE[x.ty] || '')}</span>`);
      if (x.beam) s.push(`<b>${n0(x.b)}</b> dps beam`);
      else s.push(`<b>${n1(x.a)}</b> alpha`, `<b>${n0(x.rpm)}</b> rpm`, `<b>${n0(x.s)}</b> sust`, `<b>${n0(x.b)}</b> burst`);
      if (x.ft) s.push(x.cap ? `${n1(x.ft)} s / ${n1(x.dt)} s recharge` : `${n1(x.ft)} s / ${n1(x.dt)} s cool`);
      else if (!x.beam && x.s >= x.b) s.push('never runs dry');
      if (x.rg) s.push(`${n0(x.rg)} m`);
    } else if (it.k === 'missile') {
      s.push(`<b>${n0(x.d * times)}</b> dmg${times > 1 ? ` (${n0(x.d)} each)` : ''}`);
      if (x.tr) s.push(x.tr); if (x.v) s.push(`${n0(x.v)} m/s`);
    } else if (it.k === 'shield') s.push(`<b>${n0(x.hp * cm('shp'))}</b> HP`, `<b>${n0(x.rg)}</b> hp/s`);
    else if (it.k === 'power') s.push(`<b>${n0(Math.max(0, (it.gen ?? x.out ?? 0) + (q && window.Power ? Power.craftAdd(it, q, 'pgen') : 0)))}</b> pips`);
    else if (it.k === 'cooler') s.push(`<b>${n1(x.cool * cm('cool'))}</b> cooling`, it.pu ? `${it.pu[0]} pips` : '');
    else if (it.k === 'qd') s.push(`<b>${n0(x.v * cm('qs'))}</b> Mm/s`, `${x.sp} s spool`);
    else if (it.k === 'emp') s.push(`<b>${n0(x.d)}</b> distortion`, `${n0(x.rad)} m radius`, `${n1(x.ch)} s charge`, `${n1(x.cd)} s cooldown`);
    else if (it.k === 'qed') s.push(`<b>${n0(x.rad)}</b> m dampening field`);
    else if (it.k === 'module') s.push(builtInName(it) ? `holds ${esc(builtInName(it))}` : 'no weapons');
    else if (x.ls) s.push(...lsText(x.ls));
    if (it.pu && it.k !== 'gun' && it.k !== 'cooler') s.push(`${n1(it.pu[0])} pip${it.pu[0] === 1 ? '' : 's'}`);
    if (it.k === 'gun' && x.dm) s.push(`<span class="dp-crafted">crafted ×${x.dm.toFixed(3)} dmg</span>`);
    if (it.k === 'gun' && x.gm1) s.push(`<span class="dp-gmb">gimbal ×${x.gm1} rate</span>`);
    if (it.k === 'gun' && x.tapped) s.push('<span class="dp-gmb">tap fire</span>');
    const parts = s.filter(Boolean);
    return parts.length ? `<span class="dp-stat">${parts.join(" · ")}</span>` : "";
  }
  const changeTag = (n) => (n.ed && n.item !== n.stock && n.stock !== undefined ? '<span class="dp-new" title="Not the stock part">changed</span>' : '');

  function group(n) {
    if (n.pdc) return 'pdc';
    const it = I[n.item];
    const k = it ? it.k : '';
    if (['rack', 'missile', 'bomb'].includes(k)) return 'missiles';
    // every module bay has its own section (racks inside one also show under Ordnance)
    if (k === 'module' || n.acc.some((a) => /^Module\b/.test(a))) return 'modules';
    if (['emp', 'qed'].includes(k)) return 'special';
    if (UTIL_KINDS.includes(k)) return 'utility';
    if (LOOK_KINDS.includes(k)) return 'looks';
    if (['gun', 'mount', 'turret'].includes(k)) {
      let gun = false, util = false;
      walk([n], (x) => { const xi = I[x.item]; if (!xi) return; if (xi.k === 'gun' || xi.k === 'rack' || xi.k === 'missile') gun = true; if (UTIL_KINDS.includes(xi.k)) util = true; });
      return util && !gun ? 'utility' : 'weapons';
    }
    if (it) return 'systems';
    // an empty slot goes by what it takes
    if (n.acc.some((a) => /^(WeaponGun|Turret)/.test(a))) return 'weapons';
    if (n.acc.some((a) => /^(MissileLauncher|BombLauncher|Missile|Bomb)/.test(a))) return 'missiles';
    if (n.acc.some((a) => /^(EMP|QuantumInterdictionGenerator)/.test(a))) return 'special';
    if (n.acc.some((a) => /^(WeaponMining|SalvageHead|TractorBeam|TowingBeam|MiningModifier|SalvageModifier|Container|ExternalFuelTank|DockingCollar)/.test(a))) return 'utility';
    if (n.acc.some((a) => /^(Paints|FlightController)/.test(a))) return 'looks';
    return 'systems';
  }

  function paintShip() {
    const box = root.querySelector('#dp-detail');
    const ship = SHIPS[st.ship];
    if (!ship) { box.innerHTML = '<div class="empty">Pick a ship.</div>'; return; }
    const nodes = fitOf(ship);
    const held = holdOf(ship);
    const t = totals(nodes, ship, undefined, held);
    const rowNum = root.querySelector(`#dp-list [data-ship="${ship.id}"] .mn-row-num b`);
    if (rowNum && !t.held) rowNum.textContent = n0(t.b);
    st.ctx = t.ctx;
    const A = t.a, S = t.s, B = t.b;
    // erkul's Source table: who fires what
    const src = t.by.map((w, k) => [WHO[k], w]).filter(([, w]) => w.n);
    const ctx = t.ctx;
    const pr = t.pr;
    const powerNote = ctx.pips == null || pr ? '' : ctx.ratio < 1
      ? `Weapon power: ${ctx.pips} of ${ctx.pool} pips for ${n1(ctx.raw)} draw, so energy guns run at ${Math.round(ctx.ratio * 100)}% capacitor and refill`
      : `Weapon power: ${ctx.pips} of ${ctx.pool} pips, enough for every gun`;
    const card = (label, v, sub, cls = '') => `<div class="dp-card ${cls}"><small>${label}</small><b>${v}</b>${sub ? `<span>${sub}</span>` : ''}</div>`;
    const tyTotal = Object.values(t.ty).reduce((a, b) => a + b, 0) || 1;
    const mix = Object.entries(t.ty).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<span class="dp-ty ${esc(k)}">${esc(TYPE[k] || k)} ${Math.round((v / tyTotal) * 100)}%</span>`).join('');
    const ch = changes(nodes);
    const groups = { weapons: [], pdc: [], missiles: [], modules: [], special: [], utility: [], looks: [], systems: [] };
    let fl = ship.fl;
    walk(nodes, (x) => { const xi = I[x.item]; if (xi && xi.k === 'blade' && xi.x && xi.x.scm) fl = [xi.x.scm, xi.x.bst, xi.x.max]; });
    nodes.forEach((n, i) => groups[group(n)].push([n, i]));
    groups.systems.sort((a, b) => SYSTEM_ORDER.indexOf(sysKind(a[0])) - SYSTEM_ORDER.indexOf(sysKind(b[0])));
    for (const [m, i] of groups.modules) modRacks(m, String(i)).forEach((r) => groups.missiles.push(r));
    // a module bay that can take an ordnance module, when none is fitted yet
    const ordBay = !groups.missiles.length && groups.modules.some(([m]) => m.ed && options(m).some((j) => ORD_MODS.has(j)));
    const kindCount = {}, kindSeen = {};
    groups.systems.forEach(([n]) => { const k = sysKind(n); kindCount[k] = (kindCount[k] || 0) + 1; });
    groups.systems.forEach(([n]) => {
      const k = sysKind(n);
      if (!k) return;
      kindSeen[k] = (kindSeen[k] || 0) + 1;
      n.sysLabel = kindCount[k] > 1 ? `${SYSTEM_NAME[k]} ${kindSeen[k]}` : SYSTEM_NAME[k];
    });
    const sec = (title, list, note = '') => (list.length ? `<div class="mn-sec"><div class="mn-sec-h">${title}${note ? ` <span class="count">${note}</span>` : ''}</div>${list.map(([n, i]) => slotHtml(n, String(i), 0)).join('')}</div>` : '');
    // identical point defence turrets show as one row (6× M2C "Swarm"), like erkul
    const sig = (n) => `${n.item}|${n.ed}|${n.kids.map(sig).join()}`;
    const pdcRows = [];
    groups.pdc.forEach(([n, i]) => {
      const same = pdcRows.find((r) => sig(r[0]) === sig(n));
      if (same) same[2].push(String(i)); else pdcRows.push([n, i, [String(i)]]);
    });
    const pdcSec = pdcRows.length ? `<div class="mn-sec"><div class="mn-sec-h">Point defence <span class="count">fires on its own · ${n0(t.by[3].b)} burst / ${n0(t.by[3].s)} sustained</span></div>${pdcRows.map(([n, i, many]) => slotHtml(n, String(i), 0, many)).join('')}</div>` : '';
    box.innerHTML = `
      <div class="mn-ore-head spic-head">
        <div class="dp-stage" data-ship3d>${ShipPic.banner(ship.n, ship.gv ? UI.icons.supplies : UI.icons.launch)}</div>
        <div class="grow"><h2>${esc(ship.n)}</h2><div class="mn-tags">
          ${ship.sp ? `<span class="mn-tag dp-sp-tag">${esc(spText(ship))}</span>` : ''}${ship.m ? `<span class="mn-tag">${esc(ship.m)}</span>` : ''}${ship.r ? `<span class="mn-tag">${esc(ship.r)}</span>` : ''}${ship.c ? `<span class="mn-tag">${esc(ship.c)}</span>` : ''}<span class="mn-tag plain">${ship.cr} crew</span>${ship.z ? `<span class="mn-tag plain">Size ${ship.z}</span>` : ''}${ship.hp ? `<span class="mn-tag plain" title="Hull: ${n0(ship.hv || ship.hp)} vital HP (what has to go before the ship blows) of ${n0(ship.hp)} in all">Hull ${n0(ship.hv || ship.hp)}</span>` : ''}${fl ? `<span class="mn-tag plain" title="SCM ${fl[0]} m/s · boost ${fl[1]} m/s · top speed ${fl[2]} m/s">${fl[0]} m/s SCM</span>` : ''}
          <button class="mn-tag dp-own ${owns(ship) ? 'on' : ''}" data-own title="${owns(ship) ? 'This ship is in My Fleet (click to open it there)' : 'Add this ship, with these parts, to My Fleet'}">${owns(ship) ? '✓ In My Fleet' : '+ My Fleet'}</button>
        </div></div>
        ${ch.length ? '<button class="btn-secondary dp-reset" data-reset>Back to stock</button>' : ''}
      </div>
      ${specialBar(ship)}${fleetBar(ship, nodes)}${buildsBar(ship, nodes)}
      <div class="dp-cards">
        ${t.held ? `<div class="dp-held-note">${t.held} gun${t.held === 1 ? '' : 's'} holding fire · <button class="mn-chip" data-holdall>Fire all</button></div>` : ''}
        ${card('Σ Alpha', n0(A), 'one volley')}
        ${card('Sustained DPS', n0(S), 'with heat and recharge', 'hi')}
        ${card('Burst DPS', n0(B), 'until it overheats')}
        ${card(t.misK.bomb && !t.misK.missile && !t.misK.torpedo ? 'Bombs' : t.misK.bomb ? 'Missiles and bombs' : 'Missiles', n0(t.mis), t.misN ? ['missile', 'torpedo', 'bomb'].filter((k) => t.misK[k]).map((k) => `${t.misK[k]} ${k === 'torpedo' ? (t.misK[k] === 1 ? 'torpedo' : 'torpedoes') : k + (t.misK[k] === 1 ? '' : 's')}`).join(' · ') : 'none')}
        ${card('Shield HP', n0(t.hp), t.hp ? `${n0(t.rg)} hp/s regen${FACE[ship.sf] ? `</span><span class="dp-face" title="${esc(FACE[ship.sf][1])}">Face type: <em>${FACE[ship.sf][0]}</em>` : ''}` : 'no shields')}
        ${pr ? card('Power', `${pr.used}<small>/${pr.total}</small>`, `pips · cooling ${Math.floor(pr.cooling.ratio * 100)}%`, pr.left < 0 || pr.cooling.over ? 'bad' : '') : card('Power', n1(t.out), t.cool ? `${n1(t.cool)} cooling` : '')}
      </div>
      ${shopBanner(ch)}
      ${st.cmp ? cmpPanel(ship, nodes, t) : ''}
      ${pr ? powerPanel(ship, t) : ''}
      ${combatBar(ship, nodes, t)}
      ${t.guns || t.held || t.mis ? targetPanel(ship, nodes, t) : ''}
      ${t.guns || t.mis ? dotPanel(ship, nodes, t, held) : ''}
      ${mix ? `<div class="dp-mix">${mix}</div>` : ''}
      ${src.length > 1 ? `<table class="dp-src"><thead><tr><th>Source</th><th>Σ Alpha</th><th>Sustained</th><th>Burst</th></tr></thead><tbody>
        ${src.map(([l, w]) => `<tr><td>${l} <small>${w.n} gun${w.n === 1 ? '' : 's'}</small></td><td>${n0(w.a)}</td><td>${n0(w.s)}</td><td>${n0(w.b)}</td></tr>`).join('')}</tbody></table>` : ''}
      ${powerNote || (ctx.buff.cap || ctx.buff.rgs) ? `<div class="dp-power">${[powerNote, ctx.buff.cap || ctx.buff.rgs ? `Ship buff on energy guns: ${[ctx.buff.cap ? `×${n1(ctx.buff.cap)} capacitor` : '', ctx.buff.rgs ? `×${n1(ctx.buff.rgs)} refill` : ''].filter(Boolean).join(', ')}` : ''].filter(Boolean).join(' · ')}</div>` : ''}
      ${craftBar(nodes)}
      ${sec('Weapons', groups.weapons, `${t.guns} gun${t.guns === 1 ? '' : 's'}`)}
      ${pdcSec}
      ${sec('Ordnance', groups.missiles, 'missile, torpedo and bomb racks')}${ordBay ? `<div class="mn-sec"><div class="mn-sec-h">Ordnance</div><div class="dp-note">No racks fitted. Swap an ordnance module into a bay under Modules to add torpedoes or bombs.</div></div>` : ''}
      ${sec('Modules', groups.modules)}
      ${sec('Special equipment', groups.special, 'EMP and quantum dampeners')}
      ${sec('Mining, salvage and utility', groups.utility)}
      ${sec('Systems', groups.systems)}
      ${sec('Flight blade and paint', groups.looks)}
`;
    const seen3d = [];
    // a Fixed SN Mount is erkul's name for "straight on the hardpoint": the game has no part for it, so its gun goes there
    walk(nodes, (n) => { const x = I[n.item]; if (x && x.cn && n.pp) seen3d.push([n.pp.replace(/\/hardpoint_fixed_s\d+/g, ''), x.cn]); });
    // what the 3D ship can take and what it is shot with (its own guns): the same numbers as the target practice
    const range = { sh: t.hp || 0, hull: ship.hv || ship.hp || 0, dps: t.b || t.s || 0, mis: t.misN ? t.mis / t.misN : 0 };
    if (window.Ship3D) Ship3D.mount(box, ship, seen3d, () => { if (SHIPS[st.ship] === ship && root.isConnected) paintShip(); }, range);
    paintCartBtn(ch);
    if (cart) cart.paint();
    st.pwPrev = null;
    if (st.pwDeny) { const c = box.querySelector(`.dp-col[data-ck="${CSS.escape(st.pwDeny)}"]`); if (c) c.classList.add('deny'); st.pwDeny = null; }
  }

  // ---- power panel ---------------------------------------------------------------
  // erkul's power management, as columns of pips: click a pip to power a part up to it,
  // click the top lit pip to step down, or scroll on a column. Auto puts erkul's layout back.
  const PW_ICON = {
    weapon: '<circle cx="12" cy="12" r="5"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
    engine: '<path d="M5 13l7-8 7 8M8 19l4-5 4 5"/>',
    shield: '<path d="M12 3l7 3v5c0 5-3.5 8-7 10-3.5-2-7-5-7-10V6z"/>',
    qdrive: '<circle cx="12" cy="12" r="3"/><path d="M12 3a9 9 0 0 1 9 9M12 21a9 9 0 0 1-9-9M3 12a9 9 0 0 1 4-7.5M21 12a9 9 0 0 1-4 7.5"/>',
    radar: '<path d="M4 18a11 11 0 0 1 16 0M7.5 15a6.5 6.5 0 0 1 9 0"/><circle cx="12" cy="18" r="1.4"/><path d="M12 18L18 7"/>',
    lifeSupport: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    coolers: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"/>',
    other: '<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',
  };
  const pwIcon = (f) => `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PW_ICON[f] || PW_ICON.other}</svg>`;
  function colValue(c, t) {
    const pr = t.pr, ctx = t.ctx;
    if (c.off) return 'off';
    if (c.family === 'weapon') return ctx.pips == null ? `${c.on}` : c.on <= 0 ? 'guns off' : `${Math.round(Math.min(1, ctx.ratio) * 100)}%`;
    if (c.family === 'shield') return c.on > 0 ? `${n0(pr.shield.regen)}/s` : 'down';
    if (c.family === 'coolers') return c.on > 0 ? `${n1(c.out)}` : 'off';
    if (c.family === 'qdrive') return c.on > 0 ? 'ready' : 'off';
    return c.on > 0 ? `${Math.round((c.on / (c.max || 1)) * 100)}%` : 'off';
  }
  function colTitle(c, t) {
    const pr = t.pr;
    const who = c.parts.map((p) => (p.it ? p.it.n : '')).filter(Boolean);
    const lines = [`${c.name}${who.length ? ': ' + [...new Set(who)].join(', ') : ''}`, `${c.on} of ${c.max} pips`];
    if (c.family === 'weapon') lines.push(`Guns ask for ${n1(pr.pool.raw)} power, so ${pr.pool.pts} pips run them flat out`);
    if (c.family === 'shield') lines.push(`Regen ${n0(pr.shield.regen)} hp/s · ${pr.shield.powered} of ${pr.shield.of} shields powered (the game powers 2 at once)`);
    if (c.family === 'coolers') lines.push(`Sheds ${n1(c.out)} heat/s`);
    if (c.blocks[0] && c.blocks[0].crit && c.blocks[0].size > 1) lines.push(`Needs ${c.blocks[0].size} pips at once to turn on`);
    if (c.off) lines.push(`Off in ${pr.mode} mode`);
    return lines.join('\n');
  }
  function powerPanel(ship, t) {
    const pr = t.pr, ctx = t.ctx;
    const mode = pr.mode;
    const rows = Math.max(4, ...pr.cols.map((c) => c.all));
    const cell = Math.max(5, Math.min(13, Math.floor(190 / rows) - 3));
    const prev = st.pwPrev || {};
    const cols = pr.cols.map((c) => {
      let end = 0;
      const blocks = c.blocks.map((b, i) => {
        end += b.size;
        const k = c.stops.indexOf(end);
        const pop = b.sel && prev[c.key] != null && end > prev[c.key];
        const cls = ['dp-pb', b.sel ? 'on' : '', b.crit && b.size > 1 ? 'crit' : '', b.dis ? 'dis' : '', pop ? 'pop' : ''].filter(Boolean).join(' ');
        const cells = Array.from({ length: b.size }, () => '<i></i>').join('');
        const tip = b.dis ? (c.family === 'weapon' ? 'More than the guns can use' : 'Only two shields run at once') : b.crit && b.size > 1 ? `${b.size} pips: the least it runs on` : `Pip ${end}`;
        return `<div class="${cls}" ${b.dis || c.off ? '' : `data-pb="${esc(c.key)}|${k}"`} title="${esc(tip)}" style="--n:${b.size}">${cells}${b.crit && b.size > 1 ? `<em>${b.size}</em>` : ''}</div>`;
      }).join('');
      const famCls = PW_ICON[c.family] ? c.family : 'other';
      return `<div class="dp-col f-${famCls} ${c.off ? 'off' : ''} ${c.on > 0 ? 'lit' : ''}" data-ck="${esc(c.key)}" title="${esc(colTitle(c, t))}">
        <div class="dp-col-n">${c.off ? '–' : c.on}</div>
        <div class="dp-col-stack">${blocks}</div>
        <div class="dp-col-ic">${pwIcon(famCls)}</div>
        <div class="dp-col-l">${esc(c.name)}</div>
        <div class="dp-col-v">${colValue(c, t)}</div>
      </div>`;
    }).join('');
    // the reactor: one cell per pip, coloured by what uses it
    const lit = [];
    pr.cols.forEach((c) => { if (!c.off) for (let k = 0; k < c.on; k++) lit.push(PW_ICON[c.family] ? c.family : 'other'); });
    const cellsR = [];
    for (let k = 0; k < Math.max(pr.total, lit.length); k++) cellsR.push(`<i class="${k >= pr.total ? 'over' : ''} ${lit[k] ? 'f-' + lit[k] : ''}"></i>`);
    const cool = pr.cooling, pct = Math.floor(cool.ratio * 100);
    const coolPct = cool.gen > 0 ? Math.floor((cool.cons / cool.gen) * 100) : cool.cons > 0 ? 999 : 0;
    const plants = pr.plants.map((p) => {
      const extra = p.it ? p.units - (p.it.gen || 0) : 0;
      return `<span class="dp-plant">${esc(p.label || 'Power plant')}${p.n ? ' ' + p.n : ''} · <b>${p.it ? esc(p.it.n) : ''}</b> ${n0(p.units)} pips${extra ? ` <em class="${extra > 0 ? 'up' : 'down'}">${extra > 0 ? '+' : ''}${extra} crafted</em>` : ''}</span>`;
    }).join('');
    const msgs = [];
    if (pr.left < 0) msgs.push(`<span class="dp-warn">${-pr.left} pip${pr.left === -1 ? '' : 's'} more than the power plant makes: the game would cut something.</span>`);
    if (cool.over) msgs.push('<span class="dp-warn">Running hot: the coolers can\'t keep up, so parts would overheat. Power a cooler up or take pips off something.</span>');
    if (mode === 'NAV') msgs.push('NAV mode: guns and shields are off and the quantum drive is on, so DPS reads 0.');
    else if (!ship.gv) msgs.push('SCM mode: the quantum drive is off.');
    if (ctx.pips != null && ctx.ratio < 1 && ctx.pips > 0) msgs.push(`Guns get ${ctx.pips} of the ${pr.pool.pts} pips they want: energy guns run at ${Math.round(ctx.ratio * 100)}% capacitor and refill.`);
    if (st.pwMsg) { msgs.unshift(`<span class="dp-warn">${esc(st.pwMsg)}</span>`); st.pwMsg = null; }
    return `<div class="dp-pw" style="--cell:${cell}px">
      <div class="dp-pw-head">
        <div class="dp-pw-t"><b>Power</b><small>${pr.manual ? 'your layout' : "auto · erkul's layout"}</small></div>
        ${ship.gv ? '<span class="dp-seg one"><b>Ground</b></span>' : `<div class="dp-seg" role="group" aria-label="Flight mode">${['SCM', 'NAV'].map((m) => `<button class="${mode === m ? 'on' : ''}" data-pmode="${m}" title="${m === 'SCM' ? 'Combat: guns and shields on, quantum off' : 'Travel: quantum on, guns and shields off'}">${m}</button>`).join('')}</div>`}
        <span class="grow"></span>
        <button class="btn-ghost dp-pw-auto ${pr.manual ? 'lit' : ''}" data-pauto ${pr.manual ? '' : 'disabled'} title="Put erkul's auto layout back">⟲ Auto</button>
      </div>
      <div class="dp-pw-meters">
        <div class="dp-meter">
          <div class="dp-meter-l"><b class="${pr.left < 0 ? 'bad' : ''}">${pr.used}</b><span>/ ${pr.total} pips</span><small>${pr.left > 0 ? `${pr.left} free` : pr.left < 0 ? `${-pr.left} over` : 'all in use'}</small></div>
          <div class="dp-reactor" style="--n:${Math.max(pr.total, lit.length)}">${cellsR.join('')}</div>
          <div class="dp-plants">${plants || '<span class="dp-plant">No power plant</span>'}</div>
        </div>
        <div class="dp-meter">
          <div class="dp-meter-l"><b class="${cool.over ? 'bad' : ''}">${cool.over ? coolPct : pct}%</b><span>cooling in use</span><small>${n1(cool.cons)} heat / ${n1(cool.gen)} cooling</small></div>
          <div class="dp-coolbar ${cool.over ? 'hot' : pct >= 90 ? 'warm' : ''}"><i style="width:${Math.min(100, cool.over ? 100 : pct)}%"></i></div>
          <div class="dp-plants"><span class="dp-plant">Coolers at full power shed ${n1(cool.max)}</span></div>
        </div>
      </div>
      <div class="dp-pw-cols">${cols}</div>
      <div class="dp-pw-foot">${msgs.map((m) => `<div>${m}</div>`).join('')}<div class="dim">Click a pip to power a part up to it · click the top lit pip to step down · scroll on a column · hover for details</div></div>
    </div>`;
  }
  // set one column's pips (snapped to its blocks), keeping inside the pips there are
  function setPips(key, target) {
    const ship = SHIPS[st.ship];
    const p = pwrOf(ship);
    const pr = powerOf(ship, fitOf(ship));
    if (!pr) return;
    const col = pr.cols.find((c) => c.key === key);
    if (!col || col.off) return;
    const manual = {};
    pr.cols.forEach((c) => { manual[c.key] = p.manual && p.manual[c.key] != null ? p.manual[c.key] : c.on; });
    const others = pr.cols.reduce((a, c) => a + (c.key === key || c.off ? 0 : c.on), 0);
    let v = Math.max(0, target);
    if (others + v > pr.total && v > col.on) {
      const fit = col.stops.filter((x) => others + x <= pr.total && x <= v);
      const best = fit.length ? Math.max(...fit) : 0;
      if (best <= col.on) { st.pwDeny = key; st.pwMsg = `No pips left for ${col.name}: take some off another part first.`; paintShip(); return; }
      v = best;
      st.pwDeny = key;
    }
    st.pwPrev = Object.fromEntries(pr.cols.map((c) => [c.key, c.on]));
    manual[key] = v;
    p.manual = manual;
    paintShip();
  }
  function stepPips(key, dir) {
    const ship = SHIPS[st.ship];
    const pr = powerOf(ship, fitOf(ship));
    const col = pr && pr.cols.find((c) => c.key === key);
    if (!col || col.off) return;
    const i = col.stops.indexOf(col.on);
    const next = col.stops[Math.max(0, Math.min(col.stops.length - 1, (i < 0 ? 0 : i) + dir))];
    if (next !== col.on) setPips(key, next);
  }

  // ---- crafted quality for every part at once --------------------------------------
  function craftBar(nodes) {
    if (!window.Power) return '';
    let n = 0;
    walk(nodes, (x) => { if (I[x.item] && I[x.item].cb) n++; });
    if (!n) return '';
    return `<div class="dp-craftbar"><span>⚒ Crafted quality</span><small>${n} part${n === 1 ? '' : 's'} on this ship can be crafted · set them all:</small>${QPRE.map(([l, v]) => `<button class="mn-chip" data-craftall="${v}">${l}</button>`).join('')}</div>`;
  }
  function setQuality(node, v, slot = null) {
    const it = I[node.item];
    if (!it || !it.cb) return;
    const q = it.cb.map((_, i) => (node.q && node.q[i] != null ? node.q[i] : 500));
    if (slot == null) q.fill(v); else q[slot] = v;
    node.q = q.every((x) => x === 500) ? undefined : q;
  }

  // ---- combat settings + quick fit ------------------------------------------------
  function combatBar(ship, nodes, t) {
    let gm = false, tap = false, beam2 = false, guns = 0;
    walk(nodes, (n) => { const it = I[n.item]; if (!it || it.k !== 'gun') return; guns++; const x = it.x || {}; if (x.gm && !x.beam) gm = true; if (x.tap) tap = true; if (x.bm && x.bm.length > 7) beam2 = true; });
    if (!guns && !t.held) return '';
    const seg = (k, list) => `<span class="dp-seg">${list.map(([v, l, tip]) => `<button class="${String(st.opt[k]) === v ? 'on' : ''}" data-opt="${k}:${v}" title="${esc(tip || '')}">${l}</button>`).join('')}</span>`;
    const changed = st.opt.gimbal !== 'lock' || st.opt.charge !== 'hold' || st.opt.beam !== 'aggressive';
    return `<div class="dp-combat">
      <div class="dp-combat-row"><span class="dp-combat-l">Gimbal mode</span>${seg('gimbal', GIMBAL)}${gm ? '' : '<small class="dp-note">no gun on this ship changes with it</small>'}</div>
      ${tap ? `<div class="dp-combat-row"><span class="dp-combat-l">Charged guns</span>${seg('charge', [['hold', 'Hold to full charge', 'Fire at full charge (erkul default)'], ['tap', 'Tap fire', 'Fire without charging: less damage a shot, more shots']])}</div>` : ''}
      ${beam2 ? `<div class="dp-combat-row"><span class="dp-combat-l">Beams</span>${seg('beam', [['aggressive', 'Aggressive', 'Fire again as soon as the overheat clears (erkul default)'], ['sustained', 'Sustained', 'Let the beam cool all the way down between bursts']])}</div>` : ''}
      <div class="dp-combat-row"><span class="dp-combat-l">Quick fit</span>
        <button class="mn-chip" data-qfit="b" title="Put the gun with the most burst DPS in every gun slot">⚡ Max burst</button>
        <button class="mn-chip" data-qfit="s" title="Put the gun with the most sustained DPS in every gun slot">⏱ Max sustained</button>
        <button class="mn-chip" data-qfit="a" title="Put the hardest-hitting gun (alpha) in every gun slot">💥 Max alpha</button>
        <button class="mn-chip" data-qfit="r" title="A random gun in every gun slot">🎲 Surprise me</button>
        ${changed ? '<span class="grow"></span><button class="mn-chip" data-optreset title="Locked gimbals, hold to charge, aggressive beams">erkul defaults</button>' : ''}</div>
    </div>`;
  }
  function quickFit(ship, how) {
    const nodes = fitOf(ship), ctx = st.ctx || shipCtx(ship, nodes);
    let n = 0;
    walk(nodes, (node) => {
      if (!canPick(node)) return;
      const cur = I[node.item];
      if (cur && cur.k !== 'gun') return;
      const guns = options(node).filter((i) => I[i].k === 'gun');
      if (!guns.length) return;
      let pick;
      if (how === 'r') pick = guns[Math.floor(Math.random() * guns.length)];
      else {
        const score = (i) => gunX(I[i], ctx)[how] || 0;
        pick = guns.reduce((a, b) => (score(b) > score(a) ? b : a));
      }
      if (pick !== node.item) { setItem(node, pick); n++; }
    });
    autoPips(ship);
    keep(ship);
    paintShip();
    const msg = root.querySelector('.dp-combat');
    if (msg) { msg.classList.remove('flash'); void msg.offsetWidth; msg.classList.add('flash'); }
    const what = { b: 'most burst DPS', s: 'most sustained DPS', a: 'hardest-hitting', r: 'random' }[how];
    if (window.UI && UI.toast) UI.toast('Quick fit', n ? `${n} gun${n === 1 ? '' : 's'} swapped for the ${what} guns. Back to stock undoes it.` : `Every gun slot already has the ${what} gun.`);
  }

  // ---- target practice: how fast this fit kills a ship, and the duel back ------------
  // Raw damage (no armour, no misses but your own accuracy), shields first then the
  // vital hull. The target flies its stock fit with erkul's power layout.
  // the shield's face type, as the game and erkul call it: [name, what it means]
  const FACE = { 1: ['Bubble', 'One shield all round: a hit from any side takes the whole shield down.'], 4: ['Quadrant', 'Four sides (front, back, left, right): each one drops on its own, so a hit on one side leaves the others up.'] };
  function targetOf(ship) { return SHIPS.find((x) => x.n === st.opt.target) || ship; }
  function targetStats(tg) {
    if (st.tcache.has(tg.id)) return st.tcache.get(tg.id);
    const nodes = nodesOf(tg);
    const t = totals(nodes, tg, powerOf(tg, nodes, true));
    const v = { sh: t.hp, rg: t.rg, hull: tg.hv || tg.hp || 0, s: t.s, b: t.b, a: t.a, mis: t.mis };
    st.tcache.set(tg.id, v);
    return v;
  }
  const secs = (v) => (!Number.isFinite(v) ? 'never' : v < 60 ? `${n1(v)} s` : `${Math.floor(v / 60)} m ${Math.round(v % 60)} s`);
  function killTime(dps, sh, hull, opener = 0) {
    let shLeft = Math.max(0, sh - opener), over = Math.max(0, opener - sh);
    const hullLeft = Math.max(0, hull - over);
    if (dps <= 0) return { sh: shLeft > 0 ? Infinity : 0, all: shLeft + hullLeft > 0 ? Infinity : 0 };
    return { sh: shLeft / dps, all: (shLeft + hullLeft) / dps };
  }
  function targetPanel(ship, nodes, t) {
    const tg = targetOf(ship), T = targetStats(tg), acc = st.opt.acc / 100;
    const mine = (st.opt.basis === 'b' ? t.b : t.s) * acc;
    const k = killTime(mine, T.sh, T.hull, st.opt.mis ? t.mis : 0);
    // the duel: the target's stock guns on your fit (sustained, same accuracy)
    const back = killTime(T.s * acc, t.hp, ship.hv || ship.hp || 0, st.opt.mis ? T.mis : 0);
    const win = k.all < back.all ? 'win' : k.all > back.all ? 'lose' : 'draw';
    const shPct = T.sh + T.hull > 0 ? (T.sh / (T.sh + T.hull)) * 100 : 0;
    return `<div class="dp-tp">
      <div class="dp-tp-h"><b>🎯 Target practice</b>
        <input class="holo dp-tp-in" list="dp-tlist" data-target value="${esc(tg.n)}" placeholder="Pick a target ship…" title="The ship you shoot at (its stock fit)">
        <datalist id="dp-tlist">${SHIPS.map((x) => `<option value="${esc(x.n)}">`).join('')}</datalist>
        ${tg !== ship ? '<button class="mn-chip" data-tswap title="Fly the target and shoot at this ship instead">⇄ Swap</button>' : '<span class="dp-note">mirror match</span>'}
        <span class="grow"></span>
        <span class="dp-seg">${[['s', 'Sustained'], ['b', 'Burst']].map(([v, l]) => `<button class="${st.opt.basis === v ? 'on' : ''}" data-opt="basis:${v}">${l}</button>`).join('')}</span>
        <button class="mn-chip ${st.opt.mis ? 'on' : ''}" data-opt="mis:${!st.opt.mis}" title="Open with every missile first">🚀 Missiles first</button>
      </div>
      <div class="dp-tp-acc"><span>Accuracy</span><input type="range" min="5" max="100" step="5" value="${st.opt.acc}" data-acc><b class="dp-acc-v">${st.opt.acc}%</b><small>${n0(mine)} dps landing</small></div>
      <div class="dp-tp-bars" data-tt="${k.sh}|${k.all}|${T.sh}|${T.hull}">
        <div class="dp-tp-bar"><i class="sh" style="width:${shPct}%"></i><i class="hu" style="width:${100 - shPct}%"></i></div>
        <div class="dp-tp-legend"><span class="sh">Shields ${n0(T.sh)}</span><span class="hu">Vital hull ${n0(T.hull)}</span><span class="grow"></span><span class="dp-tp-clock">0.0 s</span></div>
      </div>
      <div class="dp-tp-res">
        <div><small>Shields down</small><b>${secs(k.sh)}</b></div>
        <div class="hi"><small>Time to kill</small><b>${secs(k.all)}</b></div>
        <div class="${win}"><small>Duel · they kill you in</small><b>${secs(back.all)}</b><span>${win === 'win' ? '🏆 You win' : win === 'lose' ? '💀 They win' : 'Dead even'}${Number.isFinite(k.all) && Number.isFinite(back.all) && win !== 'draw' ? ` by ${secs(Math.abs(back.all - k.all))}` : ''}</span></div>
        <button class="btn-primary dp-fire" data-fire ${Number.isFinite(k.all) && k.all > 0 ? '' : 'disabled'}>🔥 Fire!</button>
      </div>
      <div class="dp-note dp-tp-foot">Raw damage on ${esc(tg.n)}'s stock shields and vital hull: no armour or damage types, and they don't fire back while you shoot.${T.sh > 0 && tg.sf === 4 ? ' Its shield is a quadrant: this counts all four sides, and staying on one side breaks through sooner.' : ''}</div>
    </div>`;
  }
  // The Fire! button: the target's bars drain at the real speed (sped up past 8 s).
  function fireAnim() {
    const box = root.querySelector('.dp-tp-bars');
    if (!box || box.dataset.busy) return;
    const [tSh, tAll, sh, hull] = box.dataset.tt.split('|').map(Number);
    if (!Number.isFinite(tAll) || tAll <= 0) return;
    const speed = Math.max(1, tAll / 8), dur = (tAll / speed) * 1000;
    const bSh = box.querySelector('i.sh'), bHu = box.querySelector('i.hu'), clock = box.querySelector('.dp-tp-clock');
    const total = sh + hull, shW = (sh / total) * 100;
    box.dataset.busy = '1';
    box.classList.remove('dead');
    box.classList.add('firing');
    const t0 = performance.now();
    const step = (now) => {
      if (!box.isConnected) return;
      const f = Math.min(1, (now - t0) / dur), tt = f * tAll;
      const shLeft = tSh > 0 ? Math.max(0, 1 - tt / tSh) : 0;
      const huLeft = tt <= tSh ? 1 : Math.max(0, 1 - (tt - tSh) / Math.max(1e-9, tAll - tSh));
      bSh.style.width = `${shW * shLeft}%`;
      bHu.style.width = `${(100 - shW) * huLeft}%`;
      clock.textContent = `${n1(tt)} s${speed > 1 ? ` · ×${n1(speed)} speed` : ''}`;
      if (f < 1) requestAnimationFrame(step);
      else { box.classList.remove('firing'); box.classList.add('dead'); delete box.dataset.busy; clock.textContent = `💥 ${secs(tAll)}`; }
    };
    requestAnimationFrame(step);
  }

  // ---- damage over time: every gun's fire / overheat / recharge cycle ---------------
  function dotSeries(nodes, ctx, held, T) {
    const guns = [];
    walk(nodes, (n, path) => {
      const it = I[n.item];
      if (!it || it.k !== 'gun' || isHeld(held, path)) return;
      const x = gunX(it, ctx, n.q);
      if (!(x.s > 0)) return;
      const cyc = x.ft > 0 && x.dt > 0 && x.s < x.b - 1e-6 ? x.ft + x.dt : 0;
      // firing rate set so a full cycle lands exactly the sustained figure
      guns.push(cyc ? { cyc, ft: x.ft, rate: (x.s * cyc) / x.ft } : { cyc: 0, rate: x.b });
    });
    const at = (tt) => guns.reduce((a, g) => {
      if (!g.cyc) return a + g.rate * tt;
      const k = Math.floor(tt / g.cyc), r = tt - k * g.cyc;
      return a + g.rate * (k * g.ft + Math.min(r, g.ft));
    }, 0);
    const N = 240, pts = [];
    for (let i = 0; i <= N; i++) { const tt = (T * i) / N; pts.push([tt, at(tt)]); }
    return { pts, at };
  }
  function dotPanel(ship, nodes, t, held) {
    const acc = st.opt.acc / 100, mis = st.opt.mis ? t.mis : 0;
    const tg = targetOf(ship), TS = targetStats(tg);
    // Auto: long enough to see the kill (and a bit after), on a round number of seconds
    let T = st.opt.dotT;
    if (!T) {
      const k = killTime((st.opt.basis === 'b' ? t.b : t.s) * acc, TS.sh, TS.hull, mis).all;
      const want = Number.isFinite(k) ? Math.max(5, k * 1.6) : 30;
      T = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 300].find((v) => v >= want) || 300;
    }
    const { pts } = dotSeries(nodes, t.ctx, held, T);
    const val = pts.map(([tt, d]) => [tt, d * acc + mis]);
    const lines = [[TS.sh, 'shields down', 'sh'], [TS.sh + TS.hull, 'dead', 'hu']].filter(([v]) => v > 0);
    const top = Math.max(val[val.length - 1][1], ...lines.map((l) => l[0] * 1.08), 1);
    const W = 640, H = 190, L = 46, R = 10, Tp = 10, B = 22;
    const X = (tt) => L + (tt / T) * (W - L - R), Y = (d) => Tp + (1 - d / top) * (H - Tp - B);
    const path = val.map(([tt, d], i) => `${i ? 'L' : 'M'}${X(tt).toFixed(1)},${Y(d).toFixed(1)}`).join('');
    const area = `${path}L${X(T).toFixed(1)},${Y(0)}L${X(0)},${Y(0)}Z`;
    const ticks = [];
    const stepT = T <= 5 ? 1 : T <= 10 ? 2 : T <= 30 ? 5 : T <= 60 ? 10 : T <= 120 ? 20 : 60;
    for (let v = 0; v <= T; v += stepT) ticks.push(`<line x1="${X(v)}" x2="${X(v)}" y1="${Tp}" y2="${H - B}" class="g"/><text x="${X(v)}" y="${H - 6}" class="tx">${v}s</text>`);
    const mag = 10 ** Math.floor(Math.log10(top / 4)), stepD = [1, 2, 5, 10].map((m) => m * mag).find((v) => top / v <= 5) || mag * 10;
    for (let v = stepD; v < top; v += stepD) ticks.push(`<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="g"/><text x="${L - 6}" y="${Y(v) + 3}" class="ty">${v >= 1000 ? `${n1(v / 1000)}k` : n0(v)}</text>`);
    // where the curve crosses the target's shields and hull
    // (two lines close together: the shields label and time go under their line)
    const close = lines.length === 2 && Math.abs(Y(lines[0][0]) - Y(lines[1][0])) < 16;
    const marks = lines.map(([v, l, c], k) => {
      const hit = val.find(([, d]) => d >= v);
      const below = close && k === 0;
      const ly = below ? Y(v) + 13 : Y(v) - 5;
      const hx = hit ? X(hit[0]) : 0;
      return `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="th ${c}"/><text x="${W - R - 4}" y="${ly}" class="tl ${c}">${esc(tg.n)} ${l}</text>${hit ? `<circle cx="${hx}" cy="${Y(v)}" r="4.5" class="hit ${c}"/><text x="${below ? hx + 8 : hx - 8}" y="${below ? Y(v) + 14 : Y(v) - 7}" class="tm ${c}" text-anchor="${below ? 'start' : 'end'}">${n1(hit[0])} s</text>` : ''}`;
    }).join('');
    return `<div class="dp-dot">
      <div class="dp-dot-h"><b>📈 Damage over time</b><small>every gun's fire, overheat and recharge${acc < 1 ? ` · ${st.opt.acc}% accuracy` : ''}${mis ? ' · missiles at 0 s' : ''}</small><span class="grow"></span>
        <span class="dp-seg">${[[0, `Auto${st.opt.dotT ? '' : ` · ${T} s`}`], [10, '10 s'], [30, '30 s'], [60, '60 s']].map(([v, l]) => `<button class="${st.opt.dotT === v ? 'on' : ''}" data-opt="dotT:${v}" title="${v ? `Show the first ${v} seconds` : 'Long enough to see the kill'}">${l}</button>`).join('')}</span></div>
      <svg viewBox="0 0 ${W} ${H}" data-top="${top}" data-t="${T}" data-l="${L}" data-r="${R}" data-tp="${Tp}" data-b="${B}" data-pts="${val.filter((_, i) => i % 2 === 0).map(([tt, d]) => `${tt.toFixed(2)}:${Math.round(d)}`).join(' ')}">
        ${ticks.join('')}
        <path d="${area}" class="ar"/><path d="${path}" class="ln"/>
        ${marks}
        <g class="dp-dot-hover" visibility="hidden"><line y1="${Tp}" y2="${H - B}" class="hv"/><circle r="4" class="hp"/><text class="ht" y="${Tp + 12}"></text></g>
      </svg>
    </div>`;
  }
  function dotHover(svg, e) {
    const r = svg.getBoundingClientRect(), d = svg.dataset;
    const W = 640, H = 190, L = Number(d.l), R = Number(d.r), Tp = Number(d.tp), B = Number(d.b), T = Number(d.t), top = Number(d.top);
    const vx = ((e.clientX - r.left) / r.width) * W;
    const tt = Math.max(0, Math.min(T, ((vx - L) / (W - L - R)) * T));
    const pts = d.pts.split(' ').map((p) => p.split(':').map(Number));
    const near = pts.reduce((a, b) => (Math.abs(b[0] - tt) < Math.abs(a[0] - tt) ? b : a));
    const x = L + (near[0] / T) * (W - L - R), y = Tp + (1 - near[1] / top) * (H - Tp - B);
    const g = svg.querySelector('.dp-dot-hover');
    g.setAttribute('visibility', 'visible');
    const ln = g.querySelector('line'); ln.setAttribute('x1', x); ln.setAttribute('x2', x);
    const c = g.querySelector('circle'); c.setAttribute('cx', x); c.setAttribute('cy', y);
    const tx = g.querySelector('text'); tx.textContent = `${n1(near[0])} s · ${n0(near[1])} dmg`;
    tx.setAttribute('x', x > W * 0.7 ? x - 8 : x + 8); tx.setAttribute('text-anchor', x > W * 0.7 ? 'end' : 'start');
  }

  // ---- compare -------------------------------------------------------------------
  // This fit against stock, a saved build, or another ship's fit on this console.
  function cmpOther(ship, key) {
    if (key === 'stock') {
      const nodes = nodesOf(ship);
      return { name: 'Stock', ship, nodes, pr: powerOf(ship, nodes, true), same: true };
    }
    if (key.startsWith('b:')) {
      const b = st.builds.find((x) => x.id === key.slice(2));
      if (!b) return null;
      const nodes = nodesOf(ship);
      applyDiff(nodes, b.fit);
      return { name: b.name, ship, nodes, pr: powerOf(ship, nodes, true), same: true };
    }
    if (key.startsWith('s:')) {
      const o = SHIPS[Number(key.slice(2))];
      if (!o) return null;
      const nodes = fitOf(o);
      return { name: o.n, ship: o, nodes, pr: powerOf(o, nodes), same: o.id === ship.id };
    }
    return null;
  }
  function cmpPanel(ship, nodes, t) {
    const builds = st.builds.filter((b) => b.ship === ship.n);
    let key = st.cmp;
    if (key === true) key = fitDiff(nodes).length ? 'stock' : builds[0] ? `b:${builds[0].id}` : 'stock';
    let o = cmpOther(ship, key);
    if (!o) { key = 'stock'; o = cmpOther(ship, key); }
    st.cmp = key;
    const ot = totals(o.nodes, o.ship, o.pr);
    const cost = (ns) => shoppingPlan(changes(ns), 'cheap', false).total;
    const A = { t, pr: t.pr, cost: cost(nodes), sf: ship.sf }, B = { t: ot, pr: o.pr, cost: cost(o.nodes), sf: o.ship.sf };
    const ROWS = [
      ['Σ Alpha', (x) => x.t.a, n0, 1], ['Sustained DPS', (x) => x.t.s, n0, 1], ['Burst DPS', (x) => x.t.b, n0, 1], ['Missile damage', (x) => x.t.mis, n0, 1],
      ['Shield HP', (x) => x.t.hp, n0, 1], ['Shield regen', (x) => x.t.rg, (v) => `${n0(v)}/s`, 1], ['Shield face type', (x) => (x.t.hp && x.sf) || null, (v) => FACE[v][0], 0],
      ['Power pips', (x) => (x.pr ? x.pr.total : null), n0, 1], ['Pips free', (x) => (x.pr ? x.pr.left : null), n0, 1],
      ['Weapon pips', (x) => (x.pr && x.t.ctx.pips != null ? x.pr.weapon : null), n0, 1], ['Cooling in use', (x) => (x.pr ? Math.floor(x.pr.cooling.ratio * 100) : null), (v) => `${v}%`, -1],
      ['Parts cost', (x) => x.cost, (v) => `${n0(v)} aUEC`, -1],
    ];
    const rows = ROWS.map(([l, g, f, dir]) => {
      const a = g(A), b = g(B);
      if (a == null && b == null) return '';
      const d = a != null && b != null ? a - b : null;
      const good = d == null || !dir || Math.abs(d) < 0.5 ? '' : d * dir > 0 ? 'up' : 'down';
      return `<tr><td>${l}</td><td>${a == null ? '–' : f(a)}</td><td>${b == null ? '–' : f(b)}</td><td class="${good}">${d == null || Math.abs(d) < 0.5 ? '<span class="dim">same</span>' : !dir ? 'different' : `${d > 0 ? '+' : '−'}${f(Math.abs(d))}`}</td></tr>`;
    }).join('');
    // which parts differ (same ship only)
    const parts = [];
    if (o.same) {
      const nm = (n) => (n && I[n.item] ? I[n.item].n + (craftedQ(n) ? ` (Q${qAvg(n)})` : '') : 'Empty');
      const go = (a, b, depth) => {
        const len = Math.max(a.length, b.length);
        for (let i = 0; i < len; i++) {
          const x = a[i], y = b[i];
          if (!x && !y) continue;
          if ((x && x.item) !== (y && y.item) || JSON.stringify(craftedQ(x || {})) !== JSON.stringify(craftedQ(y || {}))) {
            const lab = (x && (x.sysLabel || x.label)) || (y && y.label) || KIND[(I[(x || y).item] || {}).k] || 'Part';
            parts.push(`<tr><td>${esc(lab)}</td><td>${esc(nm(x))}</td><td>${esc(nm(y))}</td></tr>`);
          }
          go((x && x.kids) || [], (y && y.kids) || [], depth + 1);
        }
      };
      go(nodes, o.nodes, 0);
    }
    const opt = (v, l) => `<option value="${esc(v)}" ${v === key ? 'selected' : ''}>${esc(l)}</option>`;
    const others = SHIPS.filter((s) => s.id !== ship.id && !!s.gv === !!ship.gv);
    return `<div class="dp-cmp">
      <div class="dp-cmp-h"><b>⇄ Compare</b><span>this fit with</span>
        <select class="holo dp-cmp-sel" data-cmpsel>
          <optgroup label="${esc(ship.n)}">${opt('stock', 'Stock')}${builds.map((b) => opt(`b:${b.id}`, `${b.name} · ${b.mine ? 'you' : b.by}`)).join('')}</optgroup>
          <optgroup label="Another ${ship.gv ? 'vehicle' : 'ship'} (as fitted here)">${others.map((s) => opt(`s:${s.id}`, s.n)).join('')}</optgroup>
        </select>
        <span class="grow"></span><button class="btn-ghost" data-cmpx aria-label="Close compare">✕</button></div>
      <table class="dp-cmp-t"><thead><tr><th></th><th>This fit</th><th>${esc(o.name)}</th><th>Difference</th></tr></thead><tbody>${rows}</tbody></table>
      ${o.same ? (parts.length ? `<table class="dp-cmp-t dp-cmp-parts"><thead><tr><th>Part</th><th>This fit</th><th>${esc(o.name)}</th></tr></thead><tbody>${parts.join('')}</tbody></table>` : '<div class="dim dp-cmp-same">Same parts.</div>') : ''}
      <div class="dim dp-cmp-note">${o.same ? "The other fit uses erkul's auto power layout in the same mode." : 'The other ship uses its own fit and power layout from this screen.'}</div>
    </div>`;
  }

  // ---- shopping list -------------------------------------------------------
  // Every part swapped in, where to buy it and what it all costs. "Cheapest" buys each
  // part where it is cheapest; "Fewest stops" picks the shops that sell the most of the
  // list (cheapest of those when it's a tie), so you visit as few places as possible.
  function shoppingPlan(ch, mode = st.plan, useOwned = true) {
    const want = new Map(); // item -> how many
    ch.forEach(([n, k]) => want.set(n.item, (want.get(n.item) || 0) + k));
    // parts you already have come off the list
    const need = new Map(), have = [];
    want.forEach((q, i) => {
      const got = useOwned ? Math.min(q, st.hangar.parts[keyOf(i)] || 0) : 0;
      if (got) have.push([i, got]);
      if (q - got > 0) need.set(i, q - got);
    });
    const buyable = [...need.keys()].filter((i) => I[i].b && I[i].b.length);
    const notSold = [...need.keys()].filter((i) => !I[i].b || !I[i].b.length).map((i) => [i, need.get(i)]);
    const at = new Map(); // shop -> [[item, qty, price]]
    const put = (sh, i, price) => { if (!at.has(sh)) at.set(sh, []); at.get(sh).push([i, need.get(i), price]); };
    if (mode === 'stops') {
      let left = new Set(buyable);
      while (left.size) {
        const score = new Map(); // shop -> [count, cost]
        left.forEach((i) => I[i].b.forEach(([sh, pr]) => { const v = score.get(sh) || [0, 0]; score.set(sh, [v[0] + 1, v[1] + pr * need.get(i)]); }));
        const [best] = [...score].sort((a, b) => (b[1][0] - a[1][0]) || (a[1][1] - b[1][1]));
        left.forEach((i) => { const e = I[i].b.find(([sh]) => sh === best[0]); if (e) put(best[0], i, e[1]); });
        left = new Set([...left].filter((i) => !I[i].b.some(([sh]) => sh === best[0])));
      }
    } else buyable.forEach((i) => put(I[i].b[0][0], i, I[i].b[0][1]));
    const stops = [...at].map(([sh, rows]) => ({ sh, rows, sub: rows.reduce((a, [, q, p]) => a + q * p, 0) })).sort((a, b) => b.rows.length - a.rows.length || b.sub - a.sub);
    return { stops, notSold, have, total: stops.reduce((a, x) => a + x.sub, 0), parts: [...need.values()].reduce((a, b) => a + b, 0), owned: have.reduce((a, [, q]) => a + q, 0),
      value: have.reduce((a, [i, q]) => a + q * ((I[i].b && I[i].b[0] && I[i].b[0][1]) || 0), 0) };
  }
  const shopName = (sh) => { const x = D.shops[sh] || ['Shop', '', '']; return { name: x[0], where: [x[1], x[2]].filter(Boolean).join(' · ') }; };

  // ---- saved builds (shared with the crew) ---------------------------------
  function buildsBar(ship, nodes) {
    const diff = fitDiff(nodes);
    const mine = st.builds.filter((b) => b.ship === ship.n);
    const active = mine.find((b) => sameFit(b.fit, diff));
    const based = st.loaded.has(ship.id) ? mine.find((b) => b.id === st.loaded.get(ship.id)) : null;
    const chip = (attrs, on, label, sub, title = '') => `<button class="mn-chip dp-bchip ${on ? 'on' : ''}" ${attrs}${title ? ` title="${esc(title)}"` : ''}>${label}${sub ? ` <small>${sub}</small>` : ''}</button>`;
    const chips = [chip('data-build=""', !diff.length, 'Stock', '')]
      .concat(mine.map((b) => chip(`data-build="${esc(b.id)}"`, active === b, esc(b.name), esc(b.mine ? 'you' : b.by),
        [`Saved by ${b.mine ? 'you' : b.by}`, b.stats && b.stats.b ? `${n0(b.stats.b)} burst · ${n0(b.stats.s)} sustained` : '', b.stats && b.stats.cost ? `${n0(b.stats.cost)} aUEC of parts` : '', b.note].filter(Boolean).join('\n'))));
    const acts = [];
    if (diff.length && !active) {
      if (based && based.canEdit) acts.push(`<button class="btn-secondary" data-bact="update">Update “${esc(based.name)}”</button>`);
      acts.push(`<button class="btn-primary dp-bsave" data-bact="save">${based ? 'Save as new build' : 'Save build'}</button>`);
    } else if (active && active.canEdit) {
      acts.push('<button class="btn-ghost" data-bact="rename">Rename</button>', '<button class="btn-ghost dp-bdel" data-bact="delete">Delete</button>');
    }
    const note = active && active.note ? `<div class="dp-bnote">“${esc(active.note)}” <small>· ${esc(active.mine ? 'you' : active.by)}</small></div>`
      : diff.length && !active ? `<div class="dp-bnote dim">Unsaved changes${based ? ` to “${esc(based.name)}”` : ''}. Saved builds are shared with your crew.</div>` : '';
    acts.push(`<button class="btn-ghost dp-cmp-btn ${st.cmp ? 'on' : ''}" data-cmp title="Compare this fit with stock, a saved build or another ship">⇄ Compare</button>`);
    return `<div class="dp-builds"><span class="dp-builds-l">Builds</span><div class="mn-chips">${chips.join('')}</div><span class="grow"></span>${acts.join('')}</div>${note}`;
  }

  function loadBuild(id) {
    const ship = SHIPS[st.ship];
    if (!id) { toStock(ship); paintShip(); return; }
    const b = st.builds.find((x) => x.id === id);
    if (!b) return;
    const nodes = nodesOf(ship);
    const miss = applyDiff(nodes, b.fit);
    st.fits.set(ship.id, nodes);
    st.loaded.set(ship.id, b.id);
    autoPips(ship);
    keep(ship);
    paintShip();
    if (miss) UI.toast('Some parts were skipped', `${miss} part${miss === 1 ? '' : 's'} in “${b.name}” no longer fit this ship (the game data changed).`, 'warn');
  }

  // a small form for a build's name and note
  function buildForm({ title, name = '', note = '', ok = 'Save' }) {
    return new Promise((resolve) => {
      const back = document.createElement('div');
      back.className = 'modal-back';
      back.innerHTML = `<div class="panel modal dp-bform"><div class="panel-title">${esc(title)}</div>
        <div class="field"><label for="dp-bf-n">Name</label><input id="dp-bf-n" class="holo" data-n maxlength="40" value="${esc(name)}" placeholder="e.g. Anti-fighter, Budget, Mining escort"></div>
        <div class="field"><label for="dp-bf-t">Note (optional)</label><input id="dp-bf-t" class="holo" data-t maxlength="240" value="${esc(note)}" placeholder="What it is for, how to fly it…"></div>
        <p class="dp-bf-hint">Everyone in your crew can see and load saved builds.</p>
        <div class="actions"><button class="btn-secondary" data-no>Cancel</button><button class="btn-primary" data-yes>${esc(ok)}</button></div></div>`;
      const nIn = back.querySelector('[data-n]'), tIn = back.querySelector('[data-t]');
      const done = (v) => { back.remove(); removeEventListener('keydown', onKey); resolve(v); };
      const go = () => { const n = nIn.value.trim(); if (!n) { UI.shake && UI.shake(nIn); nIn.focus(); return; } done({ name: n, note: tIn.value.trim() }); };
      const onKey = (e) => { if (e.key === 'Escape') done(null); if (e.key === 'Enter') go(); };
      back.addEventListener('click', (e) => { if (e.target === back || e.target.closest('[data-no]')) done(null); else if (e.target.closest('[data-yes]')) go(); });
      addEventListener('keydown', onKey);
      document.body.appendChild(back);
      nIn.focus(); nIn.select();
    });
  }

  async function reloadBuilds() {
    try { st.builds = (await App.call('loadouts.list')) || []; } catch { /* toast shown */ }
  }

  async function buildAction(act) {
    const ship = SHIPS[st.ship];
    const nodes = fitOf(ship);
    const diff = fitDiff(nodes);
    const mine = st.builds.filter((b) => b.ship === ship.n);
    const active = mine.find((b) => sameFit(b.fit, diff));
    const based = st.loaded.has(ship.id) ? mine.find((b) => b.id === st.loaded.get(ship.id)) : null;
    const t = totals(nodes, ship);
    const stats = { a: t.a, s: t.s, b: t.b, cost: shoppingPlan(changes(nodes), 'cheap', false).total };
    try {
      if (act === 'save') {
        const f = await buildForm({ title: `Save build · ${ship.n}` });
        if (!f) return;
        const b = await App.call('loadouts.save', { ship: ship.n, name: f.name, note: f.note, fit: diff, stats });
        st.loaded.set(ship.id, b.id);
        UI.toast('Build saved', `“${b.name}” is shared with your crew.`);
      } else if (act === 'update' && based) {
        await App.call('loadouts.update', based.id, { fit: diff, stats });
        UI.toast('Build updated', `“${based.name}” now has these parts.`);
      } else if (act === 'rename' && active) {
        const f = await buildForm({ title: 'Rename build', name: active.name, note: active.note, ok: 'Save' });
        if (!f) return;
        await App.call('loadouts.update', active.id, { name: f.name, note: f.note });
      } else if (act === 'delete' && active) {
        const yes = await UI.confirm({ title: 'Delete this build?', text: `“${active.name}” will be removed for the whole crew. The parts stay on your ship.`, ok: 'Delete', danger: true });
        if (!yes) return;
        await App.call('loadouts.remove', active.id);
        st.loaded.delete(ship.id);
      } else return;
    } catch { return; }
    await reloadBuilds();
    paintList();
  }

  // ---- cart: a side panel like erkul's -------------------------------------------
  // Lists every part swapped in, grouped by the shop to buy it at, with prices and the
  // total at the bottom. Removing a part from the cart puts the stock part back.
  let cart = null;
  function paintCartBtn(ch) {
    const b = root && root.querySelector('#dp-cart-n');
    if (!b) return;
    const n = ch.length ? shoppingPlan(ch).parts : 0;
    b.hidden = !n;
    b.textContent = n;
  }
  function openCart() {
    if (cart) return;
    const back = document.createElement('div');
    back.className = 'dp-drawer-back';
    back.innerHTML = '<aside class="dp-drawer" role="dialog" aria-label="Cart"></aside>';
    const box = back.querySelector('.dp-drawer');
    const close = () => { back.classList.add('out'); removeEventListener('keydown', onKey); cart = null; setTimeout(() => back.remove(), 180); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    addEventListener('keydown', onKey);
    cart = { paint: () => { box.innerHTML = cartHtml(); }, close };
    back.addEventListener('click', (e) => {
      if (e.target === back || e.target.closest('[data-close]')) return close();
      const pl = e.target.closest('[data-plan]');
      if (pl) { st.plan = pl.dataset.plan; cart.paint(); return; }
      const hv = e.target.closest('[data-have]');
      if (hv) {
        const i = Number(hv.dataset.have), k = keyOf(i);
        const want = changes(fitOf(SHIPS[st.ship])).filter(([n]) => n.item === i).reduce((a, [, q]) => a + q, 0);
        st.hangar.parts[k] = Math.max(st.hangar.parts[k] || 0, want);
        saveHangar(); paintShip(); return;
      }
      const uh = e.target.closest('[data-unhave]');
      if (uh) { delete st.hangar.parts[keyOf(Number(uh.dataset.unhave))]; saveHangar(); paintShip(); return; }
      const rm = e.target.closest('[data-unbuy]');
      if (rm) { unbuy(Number(rm.dataset.unbuy)); return; }
      if (e.target.closest('[data-empty]')) { toStock(SHIPS[st.ship]); paintShip(); return; }
      if (e.target.closest('[data-copy]')) {
        const ship = SHIPS[st.ship];
        const text = shoppingText(ship, changes(fitOf(ship)));
        (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject())
          .then(() => UI.toast('Shopping list copied', 'Paste it anywhere, in game chat or a note.'))
          .catch(() => UI.toast('Could not copy', 'Your system blocked the clipboard.', 'warn'));
        return;
      }
      const p = e.target.closest('[data-find]');
      if (p) { close(); App.go('parts', { q: p.dataset.find }); }
    });
    document.body.appendChild(back);
    cart.paint();
  }
  // take a part out of the cart: every slot holding it goes back to its stock part
  function unbuy(i) {
    const hits = [];
    walk(fitOf(SHIPS[st.ship]), (n) => { if (n.item === i && n.ed && n.item !== n.stock) hits.push(n); });
    hits.forEach((n) => setItem(n, n.stock));
    autoPips(SHIPS[st.ship]);
    keep(SHIPS[st.ship]);
    paintShip();
  }
  function cartHtml() {
    const ship = SHIPS[st.ship];
    const ch = ship ? changes(fitOf(ship)) : [];
    const head = `<div class="dp-drawer-h">${CART_ICON}<b>Cart</b>${ship ? `<small>${esc(ship.n)}</small>` : ''}<span class="grow"></span><button class="btn-ghost" data-close aria-label="Close">✕</button></div>`;
    if (!ch.length) {
      return `${head}<div class="dp-drawer-empty">${CART_ICON}<b>Your cart is empty.</b><span>Swap any part on this ship (the buttons with ▸) and it shows up here with where to buy it and what it costs.</span></div>
        <div class="dp-drawer-f"><button class="btn-secondary" disabled>Copy list</button><button class="btn-danger dp-empty" disabled>Empty cart</button></div>`;
    }
    const plan = shoppingPlan(ch);
    const cheapest = st.plan === 'stops' ? shoppingPlan(ch, 'cheap') : plan;
    const extra = plan.total - cheapest.total;
    // ships in your hangar that come with this part (you may have a spare)
    const stockHint = (i) => {
      const on = SHIPS.filter((s) => s.id !== ship.id && owns(s) && stockOf(s).has(i)).map((s) => s.n);
      return on.length ? `<small class="dp-hint">Stock on your ${esc(on.slice(0, 2).join(', '))}${on.length > 2 ? ` +${on.length - 2}` : ''}</small>` : '';
    };
    const row = ([i, q, price]) => {
      const it = I[i];
      return `<div class="dp-buy"><span class="dp-buy-n"><b>${q > 1 ? `${q}× ` : ''}${esc(it.n)}</b><small>${esc(subLabel(it))}${it.b && it.b.length > 1 ? ` · sold at ${it.b.length} shops` : ''}</small>${stockHint(i)}</span>
        <span class="sy-price">${price != null ? `<b>${n0(price * q)}</b><small>aUEC${q > 1 ? ` · ${n0(price)} each` : ''}</small>` : '<small>not sold</small>'}</span>
        <span class="dp-buy-act"><button class="btn-ghost dp-have" data-have="${i}" title="You already own ${q > 1 ? 'these' : 'this'}: take it off the shopping list">Have it</button><button class="btn-ghost" data-find="${esc(it.n)}" title="Every shop that sells it">Shops</button><button class="btn-ghost dp-unbuy" data-unbuy="${i}" title="Remove: put the stock part back">✕</button></span></div>`;
    };
    const haveRow = ([i, q]) => `<div class="dp-buy dp-got"><span class="dp-buy-n"><b>${q > 1 ? `${q}× ` : ''}${esc(I[i].n)}</b><small>${esc(subLabel(I[i]))}</small></span>
        <span class="dp-buy-act"><button class="btn-ghost" data-unhave="${i}" title="Put it back on the shopping list">Don't have it</button></span></div>`;
    const nos = plan.notSold.reduce((a, [, q]) => a + q, 0);
    return `${head}
      <div class="dp-drawer-bar"><div class="mn-chips"><button class="mn-chip ${st.plan !== 'stops' ? 'on' : ''}" data-plan="cheap">Cheapest</button><button class="mn-chip ${st.plan === 'stops' ? 'on' : ''}" data-plan="stops">Fewest stops</button></div>
        <small>${plan.parts} part${plan.parts === 1 ? '' : 's'} to buy${plan.owned ? ` · ${plan.owned} already owned` : ''}${plan.stops.length ? ` · ${plan.stops.length} shop${plan.stops.length === 1 ? '' : 's'}` : ''} · ${st.plan === 'stops' ? (extra > 0 ? `${n0(extra)} aUEC more than cheapest` : 'same price as cheapest') : 'each part where it costs least'}</small></div>
      <div class="dp-drawer-body">
      ${plan.stops.map(({ sh, rows, sub }, k) => { const s = shopName(sh); return `<div class="dp-stop">
        <div class="dp-stop-h"><span class="dp-stop-n">${k + 1}</span><span class="grow"><b>${esc(s.name)}</b><small>${esc(s.where)}</small></span><span class="sy-price"><b>${n0(sub)}</b><small>aUEC</small></span></div>
        ${rows.map(row).join('')}</div>`; }).join('')}
      ${plan.notSold.length ? `<div class="dp-stop dp-nosale"><div class="dp-stop-h"><span class="dp-stop-n">–</span><span class="grow"><b>Not sold in shops</b><small>loot, mission rewards or ship-only parts</small></span></div>${plan.notSold.map(([i, q]) => row([i, q, null])).join('')}</div>` : ''}
      ${plan.have.length ? `<div class="dp-stop dp-owned-g"><div class="dp-stop-h"><span class="dp-stop-n">✓</span><span class="grow"><b>Already own</b><small>not counted in the total${plan.value ? ` · saves ${n0(plan.value)} aUEC` : ''}</small></span></div>${plan.have.map(haveRow).join('')}</div>` : ''}
      ${!plan.stops.length && !plan.notSold.length ? '<div class="dp-drawer-done">You already own every part on this list.</div>' : ''}
      </div>
      <div class="dp-drawer-f">
        <div class="dp-total"><span>Total</span><b>${plan.total ? n0(plan.total) : '—'}</b><small>${plan.total ? 'aUEC' : ''}${nos && plan.total ? ' · ' : ''}${nos ? `${plan.total ? 'plus ' : ''}${nos} part${nos === 1 ? '' : 's'} you can't buy` : ''}</small></div>
        <button class="btn-secondary" data-copy>Copy list</button><button class="btn-danger dp-empty" data-empty title="Put every stock part back">Empty cart</button>
      </div>`;
  }
  // Near the top of the ship, so the list is easy to find: what the swapped-in parts cost.
  function shopBanner(ch) {
    if (!ch.length) return '<div class="dp-shopline dp-shopline-off">Swap any part (the buttons with ▸) and it goes in the Cart (top right) with where to buy it and the total cost.</div>';
    const plan = shoppingPlan(ch);
    const nos = plan.notSold.reduce((a, [, q]) => a + q, 0);
    return `<button class="dp-shopline" data-goshop><span class="dp-shopline-l">Cart</span>
      <span class="grow">${plan.parts} part${plan.parts === 1 ? '' : 's'} to buy${plan.owned ? ` · ${plan.owned} already owned` : ''}${plan.stops.length ? ` · ${plan.stops.length} shop${plan.stops.length === 1 ? '' : 's'}` : ''}${nos ? ` · ${nos} not sold in shops` : ''}</span>
      <b>${plan.total ? n0(plan.total) : '—'}</b><small>${plan.total ? 'aUEC' : ''}</small><span class="dp-shopline-go">Open cart →</span></button>`;
  }
  // The list as plain text, for the clipboard.
  function shoppingText(ship, ch) {
    const plan = shoppingPlan(ch);
    const lines = [`${ship.n} — shopping list (${st.plan === 'stops' ? 'fewest stops' : 'cheapest'})`, ''];
    plan.stops.forEach(({ sh, rows, sub }, k) => {
      const s = shopName(sh);
      lines.push(`${k + 1}. ${s.name}, ${s.where} — ${n0(sub)} aUEC`);
      rows.forEach(([i, q, p]) => lines.push(`   ${q > 1 ? `${q}× ` : ''}${I[i].n} — ${n0(p * q)} aUEC`));
    });
    if (plan.notSold.length) { lines.push('Not sold in shops:'); plan.notSold.forEach(([i, q]) => lines.push(`   ${q > 1 ? `${q}× ` : ''}${I[i].n}`)); }
    if (plan.have.length) { lines.push('Already own:'); plan.have.forEach(([i, q]) => lines.push(`   ${q > 1 ? `${q}× ` : ''}${I[i].n}`)); }
    lines.push('', `Total: ${n0(plan.total)} aUEC`);
    return lines.join('\n');
  }

  // Something changed in the database (a crewmate's build arrived through sync, say):
  // fetch the builds again and repaint only if they changed.
  let buildsSig = '';
  async function refresh() {
    const before = buildsSig || st.builds.map((b) => b.id + b.updated_at).join();
    await reloadBuilds();
    buildsSig = st.builds.map((b) => b.id + b.updated_at).join();
    if (buildsSig !== before && root && root.isConnected) paintList();
  }

  // ---- My Fleet ------------------------------------------------------------
  // Put the fleet ship's parts on the ship being edited (on opening, and again after the
  // first load, which starts every ship afresh).
  function useFleetFit(warn) {
    const f = st.fleet;
    const ship = f && SHIPS.find((x) => x.n === f.ship);
    if (!ship) return;
    const nodes = nodesOf(ship);
    const miss = applyDiff(nodes, f.fit);
    st.fits.set(ship.id, nodes);
    st.loaded.delete(ship.id);
    autoPips(ship);
    if (miss && warn) UI.toast('Some parts were skipped', `${miss} part${miss === 1 ? '' : 's'} no longer fit this ship (the game data changed).`, 'warn');
  }
  // A special ship: what it has that the plain one hasn't, and the way to the plain one (and back)
  function specialBar(ship) {
    if (!SP) return '';
    const go = (s, l) => `<button class="mn-chip" data-toship="${s.id}">${esc(l)}</button>`;
    if (!ship.sp) {
      const l = SHIPS.filter((s) => s.sp && s.sp.of === ship.n);
      return l.length ? `<div class="dp-special"><span class="dp-fleet-l">Special ones</span>${l.map((s) => go(s, s.n.replace(/^\S+ /, ''))).join('')}</div>` : '';
    }
    const plain = SHIPS.find((s) => s.n === ship.sp.of), l = SP.parts(D, ship), from = SP.where(ship);
    return `<div class="dp-special"><span class="dp-fleet-l">Comes with</span><span class="dp-sp-parts">${l.length ? l.map(([it, n]) => `<span>${n > 1 ? `${n}× ` : ''}<b>${esc(it.n)}</b> <small>S${it.s} ${esc((KIND[it.k] || '').toLowerCase())}</small></span>`).join('') : 'The same parts as the plain ship: only its paint is special.'}</span>
      <div class="dp-sp-go">${plain ? go(plain, `Plain ${plain.n.replace(/^\S+ /, '')}`) : ''}${from.includes('Wikelo') ? '<button class="mn-chip" data-sptrade>What Wikelo wants for it</button>' : ''}${from.includes('Executive Hangar') ? '<button class="mn-chip" data-sphangar>Executive Hangar</button>' : ''}</div>
      ${ship.sp.gone ? `<small class="dp-sp-note">${ship.sp.gone} of its parts ${ship.sp.gone === 1 ? 'is' : 'are'} not in the newest part list, so the plain ship's show there.</small>` : ''}</div>`;
  }
  function fleetBar(ship, nodes) {
    const f = st.fleet;
    if (!f || f.ship !== ship.n) return '';
    const same = sameFit(f.fit, fitDiff(nodes));
    return `<div class="dp-fleet"><span class="dp-fleet-l">My Fleet</span><span>Fitting <b>${esc(f.name || ship.n)}</b>${same ? ' · no changes yet' : ' · <em>unsaved changes</em>'}</span><span class="grow"></span>
      <button class="btn-ghost" data-fleetback>Back to My Fleet</button>
      <button class="${same ? 'btn-secondary' : 'btn-primary'}" data-fleetsave>${f.id ? 'Save to My Fleet' : 'Add to My Fleet'}</button>
      <button class="btn-ghost dp-fleet-x" data-fleetdrop title="Stop fitting this fleet ship">✕</button></div>`;
  }
  // Save the ship's parts to one of my fleet ships (id), or add it to the fleet ('').
  async function saveToFleet(id) {
    const ship = SHIPS[st.ship];
    const nodes = fitOf(ship);
    const diff = fitDiff(nodes);
    const t = totals(nodes, ship);
    const build = (st.builds.find((b) => b.ship === ship.n && sameFit(b.fit, diff)) || {}).name || '';
    try {
      const e = await App.call('fleet.fit', id || '', ship.n, diff, { a: t.a, s: t.s, b: t.b }, build);
      st.fleet = { id: e.id, ship: ship.n, name: e.name, fit: e.fit };
      if (!st.hangar.ships.includes(ship.n)) st.hangar.ships = [...st.hangar.ships, ship.n];
      UI.toast(id ? 'Saved to My Fleet' : 'Added to My Fleet', `${e.name || ship.n}: ${diff.length ? `${diff.length} part${diff.length === 1 ? '' : 's'} changed from stock` : 'stock parts'}.`);
      paintList();
    } catch { /* toast shown */ }
  }
  // For My Fleet: a ship with a saved fit, its parts and its numbers, without drawing.
  function fitFor(name, diff) {
    const ship = SHIPS.find((s) => s.n === name);
    if (!ship) return null;
    const nodes = nodesOf(ship);
    const miss = applyDiff(nodes, diff || []);
    const t = totals(nodes, ship, powerOf(ship, nodes, true));
    const parts = [];
    walk(nodes, (n, p) => {
      const it = I[n.item];
      if (it) parts.push({ path: p, depth: depth(p) - 1, slot: n.label, kind: it.k, kindName: KIND[it.k] || SYSTEM_NAME[it.k] || it.k, name: it.n, size: it.s, maker: it.m || '', grade: it.g || '', changed: !!(n.ed && n.item !== n.stock), crafted: !!craftedQ(n), loc: n.loc });
    });
    return { ship, miss, parts, stats: { a: t.a, s: t.s, b: t.b, mis: t.mis, misN: t.misN, hp: t.hp, rg: t.rg, guns: t.guns } };
  }
  const shipNames = () => SHIPS.map((s) => ({ n: s.n, m: s.m, r: s.r, c: s.c, cr: s.cr, z: s.z, gv: !!s.gv }));

  return { render, refresh, fitFor, shipNames };
})();
