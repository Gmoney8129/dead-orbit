// Ship power pips and crafted quality for the DPS Calculator, the same maths as
// erkul.games' power panel (re-written from reading its calculator):
//  - pips: every power plant makes pips (more when crafted well); with several plants
//    each one's share is rounded and the plants' sizes are added on top
//  - parts take pips in blocks: a part with a minimum share needs that many at once
//    (its "critical" block), then one pip at a time up to its full draw
//  - guns share one weapon pool, shields only power two at a time
//  - the auto layout is erkul's: critical blocks first, then the first cooler, then
//    guns, shields, radar and engines, more coolers while it runs hot, a balancing
//    pass, life support, and last the cooler split with the smallest signature
//  - cooling: what every powered part heats up against what the powered coolers shed
// Used by dps.js (window.Power) and by the tests (module.exports).
(function (root) {
  'use strict';
  const POOL = '__weaponPool';
  const V = 1e-9;
  // which families count towards cooling, and how a part's item kind maps to a family
  const LO = ['coolers', 'engine', 'lifeSupport', 'miningLaser', 'qdrive', 'qed', 'emp', 'radar', 'salvage', 'tractorBeam', 'towingbeam'];
  const BANDED = ['shield', 'lifeSupport', 'radar', 'qdrive'];
  const KIND_FAMILY = { power: 'plant', cooler: 'coolers', shield: 'shield', qd: 'qdrive', radar: 'radar', emp: 'emp', qed: 'qed', blade: 'engine', mining: 'miningLaser', salvage: 'salvage', tractor: 'tractorBeam' };
  const FAMILIES = ['weapon', 'engine', 'shield', 'qdrive', 'radar', 'lifeSupport', 'coolers', 'qed', 'emp', 'miningLaser', 'salvage', 'tractorBeam', 'towingbeam'];

  // ---- crafting --------------------------------------------------------------------
  // item.cb = [[slot, material, property, [[from q, to q, 0 x / 1 add, x start, x end,
  // add start, add end]]]]; quality per slot 0-1000, 500 when not set.
  const qOf = (q, i) => { const v = q && q[i] != null ? Number(q[i]) : NaN; return Number.isFinite(v) ? Math.max(0, Math.min(1000, v)) : 500; };
  function craftMul(it, q, prop) {
    if (!it || !it.cb) return 1;
    let t = 1;
    it.cb.forEach(([, , p, ranges], i) => {
      if (p !== prop) return;
      const a = qOf(q, i);
      const r = ranges.find((x) => a >= x[0] && a <= x[1]);
      if (!r || r[2] === 1) return;
      t *= r[1] === r[0] ? r[3] : r[3] + ((a - r[0]) * (r[4] - r[3])) / (r[1] - r[0]);
    });
    return t;
  }
  function craftAdd(it, q, prop) {
    if (!it || !it.cb) return 0;
    let t = 0;
    it.cb.forEach(([, , p, ranges], i) => {
      if (p !== prop) return;
      const a = qOf(q, i);
      const r = ranges.find((x) => a >= x[0] && a <= x[1]);
      if (r && r[2] === 1) t += (r[5] + r[6]) / 2;
    });
    return t;
  }

  // ---- blocks ----------------------------------------------------------------------
  const band = (ranges, n) => {
    if (!ranges || !ranges.length) return 1;
    for (let o = 0; o < ranges.length; o++) {
      const t = ranges[o][0], r = o < ranges.length - 1 ? ranges[o + 1][0] : Infinity;
      if (n >= t && n < r) return ranges[o][1];
    }
    return 1;
  };
  const critOf = (units, minFrac) => (units <= 0 ? 0 : Math.round(units * (minFrac || 1 / units)));
  function blocksOf(p) {
    if (!(p.units > 0)) return [];
    const k = critOf(p.units, p.minFrac), rest = Math.max(0, Math.round(p.units - k)), out = [];
    if (k > 0) out.push({ size: k, sel: false, dis: false, crit: true, path: p.path });
    for (let a = 0; a < rest; a++) out.push({ size: 1, sel: false, dis: false, crit: false, path: p.path });
    return out;
  }
  const strictCeil = (t) => { const n = Math.round(t * 1e3) / 1e3; return Number.isInteger(n) ? n + 1 : Math.ceil(n); };
  function weaponBlocks(raw, poolSize, strict) {
    const pts = strict ? strictCeil(raw) : Math.ceil(raw);
    const blocks = [];
    for (let s = 0; s < poolSize; s++) blocks.push({ size: 1, sel: false, dis: s >= pts, crit: false, path: POOL });
    return { blocks, pts };
  }
  function shieldBlocks(list, max) {
    const o = Number.isFinite(max) ? max : list.length, out = [], per = list.map(blocksOf);
    for (let i = 0; i < list.length && i < o; i++) { const c = per[i].find((b) => b.crit); if (c) out.push(c); }
    for (let i = 0; i < list.length && i < o; i++) for (const b of per[i]) if (!b.crit) out.push(b);
    for (let i = o; i < list.length; i++) for (const b of per[i]) out.push({ ...b, dis: true });
    return out;
  }

  // ---- the ship's power parts --------------------------------------------------------
  // model(ship, nodes, I): plants, consumers by family, coolers, guns and the pool.
  // nodes carry pp (erkul's port path) and q (crafted quality per blueprint slot).
  function model(ship, nodes, I) {
    const pw = ship.pw || { po: [] };
    const byPath = new Map();
    const guns = [];
    const walk = (list) => list.forEach((n) => {
      if (n.pp) byPath.set(n.pp, n);
      const it = I[n.item];
      if (it && it.k === 'gun') guns.push({ node: n, it, units: it.pu ? it.pu[0] : (it.x || {}).pw || 0 });
      walk(n.kids || []);
    });
    walk(nodes);
    const parts = [];
    const seen = new Set();
    const add = (path, family, it, node, fixed, notCooler) => {
      seen.add(path);
      const label = node ? node.label : family;
      if (fixed) {
        parts.push({ path, family, units: fixed[0], minFrac: fixed[1], bands: fixed[2], bands0: fixed[2], label, node: null, it: null });
        return;
      }
      if (!it) return;
      const q = node ? node.q : undefined;
      if (family === 'plant') {
        parts.push({ path, family, units: Math.max(0, (it.gen || 0) + craftAdd(it, q, 'pgen')), size: it.s || 0, label, node, it });
        return;
      }
      const pu = it.pu || (it.co ? [it.co[0], it.co[1]] : null);
      if (!pu) return;
      const p = { path, family, units: pu[0], minFrac: pu[1], bands: it.pr, bands0: it.pr0 || it.pr, label, node, it };
      if (family === 'coolers' && it.co && !notCooler) {
        p.cooler = true;
        p.rated = it.co[2] * craftMul(it, q, 'cool');
        p.floor = critOf(it.co[0], it.co[1]);
        p.sg = it.sg || [0, 0];
      }
      if (family === 'shield') p.hp = ((it.x || {}).hp || 0) * craftMul(it, q, 'shp');
      parts.push(p);
    };
    for (const [path, family, ref, notCooler] of pw.po || []) {
      const node = byPath.get(path);
      if (Array.isArray(ref)) { if (!node) add(path, family, null, null, ref, notCooler); continue; }
      const idx = node ? node.item : ref;
      add(path, family, I[idx], node, null, notCooler);
    }
    // parts fitted into slots that were empty when the data was made
    for (const [path, node] of byPath) {
      if (seen.has(path)) continue;
      const it = I[node.item];
      const family = it && KIND_FAMILY[it.k];
      if (family) add(path, family, it, node, null, !/cooler/i.test(path.split('/').pop()));
    }
    // numbered labels: Cooler 1, Cooler 2 ...
    const count = {};
    for (const p of parts) count[p.family] = (count[p.family] || 0) + 1;
    const seenN = {};
    for (const p of parts) { seenN[p.family] = (seenN[p.family] || 0) + 1; p.n = count[p.family] > 1 ? seenN[p.family] : 0; }

    const plants = parts.filter((p) => p.family === 'plant');
    const consumers = parts.filter((p) => p.family !== 'plant');
    const n = plants.length;
    let total = 0, sizes = 0;
    for (const p of plants) { p.share = n ? Math.round(p.units / n) : 0; total += p.share; sizes += p.size; }
    if (n) total += (n - 1) * sizes;
    const raw = guns.reduce((a, g) => a + g.units, 0);
    const unlimited = ship.wp == null;
    const poolSize = unlimited ? 0 : ship.wp;
    const { pts } = weaponBlocks(raw, poolSize, !!pw.strict);
    return {
      ship, parts, plants, consumers, coolers: consumers.filter((p) => p.cooler), guns, total,
      wps: { poolSize, pts, raw, unlimited }, sm: pw.sm == null ? Infinity : pw.sm, armor: pw.as || [1, 1], strict: !!pw.strict,
    };
  }

  // the blocks of every family, fresh (nothing selected)
  function blockMap(m) {
    const fam = new Map();
    for (const p of m.consumers) { if (!fam.has(p.family)) fam.set(p.family, []); fam.get(p.family).push(p); }
    const out = new Map();
    if (m.guns.length) out.set('weapon', weaponBlocks(m.wps.raw, m.wps.poolSize, m.strict).blocks);
    for (const [f, list] of fam) {
      if (f === 'shield') out.set(f, shieldBlocks(list, m.sm));
      else out.set(f, list.flatMap(blocksOf));
    }
    return out;
  }

  // ---- state helpers ------------------------------------------------------------------
  const famZero = () => Object.fromEntries(FAMILIES.map((f) => [f, 0]));
  const newState = (budget) => ({ remaining: budget, perPort: {}, perFamily: famZero() });
  function take(s, b, f) { b.sel = true; s.perPort[b.path] = (s.perPort[b.path] || 0) + b.size; s.perFamily[f] += b.size; s.remaining -= b.size; }
  function drop(s, b, f) { b.sel = false; s.perPort[b.path] = (s.perPort[b.path] || 0) - b.size; if (s.perPort[b.path] <= 0) delete s.perPort[b.path]; s.perFamily[f] -= b.size; s.remaining += b.size; }

  // cooling the powered parts need (erkul's G)
  function consumption(m, perPort, perFamily) {
    let l = 0, sh = 0;
    for (const p of m.consumers) {
      if (!BANDED.includes(p.family)) continue;
      const w = perPort[p.path] || 0;
      if (p.family === 'shield') sh += w;
      if (w > 0) l += w * band(p.bands, w);
    }
    const c = Math.min(perFamily.weapon || 0, m.wps.raw);
    return LO.reduce((a, f) => a + (perFamily[f] || 0), 0) + sh + c + l;
  }
  const coolOut = (c, n) => (n <= 0 ? 0 : c.rated * (n / c.units) * band(c.bands0, n));
  function generation(m, perPort) {
    let g = 0;
    for (const c of m.coolers) { if (c.floor <= 0) continue; const i = perPort[c.path] || 0; if (i >= c.floor) g += coolOut(c, i); }
    return g;
  }
  const heat = (m, s) => ({ gen: generation(m, s.perPort), cons: consumption(m, s.perPort, s.perFamily) });

  // ---- erkul's auto layout (Sn) -------------------------------------------------------
  function W(list, f, s) { if (list) for (const b of list) if (!b.dis && b.crit && !b.sel && b.size <= s.remaining) take(s, b, f); }
  function fill(list, f, s) { if (list) for (const b of list) { if (b.dis || b.sel) continue; if (b.size > s.remaining) break; take(s, b, f); } }
  function fillUpTo(list, f, o, s) {
    if (!list || o <= 0) return;
    let r = 0;
    for (const b of list) {
      if (b.dis || b.sel) continue;
      if (r + b.size > o || b.size > s.remaining) break;
      take(s, b, f); r += b.size;
      if (r >= o) break;
    }
  }
  function firstWeapon(list, n, s) {
    if (!list) return;
    const t = Math.min(n, s.remaining);
    let r = 0;
    for (const b of list) {
      if (r >= t) break;
      if (b.dis || b.sel) continue;
      if (b.size > s.remaining) break;
      take(s, b, 'weapon'); r += b.size;
    }
  }
  function onPort(list, path, o, f, s) {
    if (!list || o <= 0) return;
    let a = 0;
    for (const b of list) {
      if (b.path !== path || b.dis || b.sel) continue;
      if (a + b.size > o || b.size > s.remaining) break;
      take(s, b, f); a += b.size;
      if (a >= o) break;
    }
  }
  const usable = (list) => list.reduce((a, b) => a + (b.dis ? 0 : b.size), 0);
  const firstPort = (list) => { for (const b of list) if (!b.dis) return b.path; return undefined; };
  function grab(pp, pf, list, f, r, i) {
    if (!list || i <= 0) return i;
    const a = Math.min(Math.max(0, r - pf[f]), i, usable(list) - pf[f]);
    if (a <= 0) return i;
    pf[f] += a;
    const port = firstPort(list);
    if (port) pp[port] = (pp[port] || 0) + a;
    return i - a;
  }
  // what the ship would want if the first cooler had n pips (erkul's Pt)
  function guess(m, bm, c, n, mode, s) {
    const pp = { ...s.perPort }, pf = { ...s.perFamily };
    pp[c.path] = (pp[c.path] || 0) + n; pf.coolers += n;
    let u = s.remaining - n;
    if (mode === 'SCM') {
      u = grab(pp, pf, bm.get('weapon'), 'weapon', Math.min(m.wps.pts, m.wps.poolSize), u);
      for (const f of ['shield', 'radar', 'engine']) { const l = bm.get(f); if (l) u = grab(pp, pf, l, f, usable(l), u); }
    } else { const l = bm.get('engine'); if (l) u = grab(pp, pf, l, 'engine', usable(l), u); }
    return { perPort: pp, perFamily: pf };
  }
  function firstCooler(m, bm, c, mode, s) {
    if (c.floor <= 0 || c.floor > s.remaining) return 0;
    const top = Math.min(c.units, s.remaining);
    for (let a = c.floor; a <= top; a++) {
      const g = guess(m, bm, c, a, mode, s);
      if (coolOut(c, a) >= consumption(m, g.perPort, g.perFamily)) return a;
    }
    return top;
  }
  function moreCoolers(m, bm, first, s) {
    const list = bm.get('coolers');
    if (!list || s.remaining <= 0) return;
    for (const c of m.coolers) {
      if (c === first) continue;
      for (const b of list) {
        if (b.path !== c.path || b.dis || b.sel) continue;
        if (b.size > s.remaining) break;
        const { gen, cons } = heat(m, s);
        if (gen + V >= cons) return;
        take(s, b, 'coolers');
        if (s.remaining <= 0) return;
      }
    }
  }
  function lifeExtras(m, bm, s) {
    const list = bm.get('lifeSupport');
    if (!list || s.remaining <= 0) return;
    const hasCoolers = m.coolers.length > 0;
    for (const b of list) {
      if (b.dis || b.sel) continue;
      if (b.size > s.remaining) break;
      take(s, b, 'lifeSupport');
      if (hasCoolers) { const { gen, cons } = heat(m, s); if (cons > gen + V) { drop(s, b, 'lifeSupport'); break; } }
    }
  }
  // drop the last optional block of the first family that has one
  function shed(bm, s, fams) {
    for (const f of fams) {
      const list = bm.get(f);
      if (!list) continue;
      for (let i = list.length - 1; i >= 0; i--) {
        const b = list[i];
        if (!b.sel || b.crit) continue;
        drop(s, b, f);
        return true;
      }
    }
    return false;
  }
  function coolerFloors(m, bm, s, fams) {
    for (const c of m.coolers) {
      if (c.floor <= 0) continue;
      if ((s.perPort[c.path] || 0) >= c.floor) continue;
      while (s.remaining < c.floor) if (!shed(bm, s, fams)) return false;
      onPort(bm.get('coolers'), c.path, c.floor, 'coolers', s);
      return true;
    }
    return false;
  }
  function trimFirst(m, bm, first, s) {
    if (!first) return false;
    const list = bm.get('coolers');
    if (!list) return false;
    const mine = list.filter((b) => b.sel && b.path === first.path);
    const l = mine.reduce((a, b) => a + b.size, 0), u = mine[mine.length - 1];
    if (!u || l - u.size < first.floor) return false;
    drop(s, u, 'coolers');
    const { gen, cons } = heat(m, s);
    if (cons > gen + V) { take(s, u, 'coolers'); return false; }
    return true;
  }
  function addOne(bm, fams, room, s) {
    for (const f of fams) {
      const list = bm.get(f);
      if (!list) continue;
      for (const b of list) {
        if (b.dis || b.sel) continue;
        if (b.size > s.remaining || b.size > room + V) break;
        take(s, b, f);
        return true;
      }
    }
    return false;
  }
  function snap(bm, s) {
    const sel = new Map();
    for (const l of bm.values()) for (const b of l) sel.set(b, b.sel);
    return { remaining: s.remaining, perPort: { ...s.perPort }, perFamily: { ...s.perFamily }, sel };
  }
  function restore(bm, s, o) {
    for (const l of bm.values()) for (const b of l) { const v = o.sel.get(b); if (v !== undefined) b.sel = v; }
    s.remaining = o.remaining;
    for (const k of Object.keys(s.perPort)) delete s.perPort[k];
    Object.assign(s.perPort, o.perPort);
    Object.assign(s.perFamily, o.perFamily);
  }
  function swapIn(m, bm, s, shedFams, addFams) {
    for (const f of shedFams) {
      const o = snap(bm, s);
      if (!shed(bm, s, [f])) continue;
      for (let i = 0; i < 200 && s.remaining > 0; i++) { const { gen, cons } = heat(m, s); if (!addOne(bm, addFams, gen - cons, s)) break; }
      const { gen, cons } = heat(m, s);
      if (s.remaining < o.remaining && cons <= gen + V) return true;
      restore(bm, s, o);
    }
    return false;
  }
  function balance(m, bm, mode, s, first) {
    if (!m.coolers.length) return;
    const all = mode === 'SCM' ? ['engine', 'radar', 'shield', 'weapon', 'lifeSupport'] : ['radar', 'engine', 'weapon', 'lifeSupport'];
    const shedF = mode === 'SCM' ? ['radar', 'shield'] : ['radar'];
    const addF = ['engine'];
    for (let l = 0; l < 200; l++) {
      const { gen, cons } = heat(m, s);
      if (cons > gen + V) {
        if (coolerFloors(m, bm, s, all) || shed(bm, s, shedF) || shed(bm, s, all)) continue;
        return;
      }
      if (!trimFirst(m, bm, first, s)) {
        if (s.remaining <= 0) return;
        if (!addOne(bm, addF, gen - cons, s) && !swapIn(m, bm, s, shedF, addF)) return;
      }
    }
  }
  function splits(cs, n) {
    const out = [], t = [];
    const go = (i, a) => {
      if (i === cs.length) { if (a === 0) out.push([...t]); return; }
      const c = cs[i];
      t.push(0); go(i + 1, a); t.pop();
      for (let l = c.floor; l <= c.units && l <= a; l++) { t.push(l); go(i + 1, a - l); t.pop(); }
    };
    go(0, n);
    return out;
  }
  const bigger = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] > b[i]; return false; };
  function quietest(m, bm, s) {
    const cs = m.coolers.filter((c) => c.floor > 0);
    if (cs.length < 2) return;
    const total = s.perFamily.coolers;
    if (total <= 0) return;
    const list = bm.get('coolers');
    if (!list) return;
    const [aEm, aIr] = m.armor;
    const base = { ...s.perPort };
    for (const c of cs) delete base[c.path];
    const score = (y) => {
      const pp = { ...base };
      let cool = 0, em = 0, ir = 0;
      cs.forEach((c, i) => {
        const n = y[i];
        if (n > 0) pp[c.path] = n;
        if (n < c.floor) return;
        cool += coolOut(c, n);
        const mod = band(c.bands, n), f = n / c.units;
        em += c.sg[0] * mod * f; ir += c.sg[1] * mod * f;
      });
      const need = consumption(m, pp, s.perFamily);
      const ratio = cool > 0 ? Math.min(1, need / cool) : need > 0 ? 1 : 0;
      return { covers: cool + V >= need, score: aEm * em + aIr * ratio * ir };
    };
    const now = cs.map((c) => s.perPort[c.path] || 0);
    const f0 = score(now);
    if (!f0.covers) return;
    let best = now, P = f0.score;
    for (const y of splits(cs, total)) {
      const p = score(y);
      if (!p.covers) continue;
      if (p.score < P - 1e-6 || (p.score < P + 1e-6 && bigger(y, best))) { P = p.score; best = y; }
    }
    if (best === now) return;
    for (const c of cs) for (const b of list) if (b.sel && b.path === c.path) drop(s, b, 'coolers');
    best.forEach((y, i) => { if (y > 0) onPort(list, cs[i].path, y, 'coolers', s); });
  }
  function auto(m, mode) {
    const bm = blockMap(m);
    const s = newState(m.total);
    W(bm.get('lifeSupport'), 'lifeSupport', s);
    W(bm.get('miningLaser'), 'miningLaser', s);
    W(bm.get('salvage'), 'salvage', s);
    if (mode === 'SCM') { W(bm.get('emp'), 'emp', s); firstWeapon(bm.get('weapon'), 1, s); W(bm.get('shield'), 'shield', s); } else W(bm.get('qdrive'), 'qdrive', s);
    W(bm.get('radar'), 'radar', s);
    W(bm.get('engine'), 'engine', s);
    const first = m.coolers[0];
    if (first && s.remaining > 0) { const a = firstCooler(m, bm, first, mode, s); if (a > 0) onPort(bm.get('coolers'), first.path, a, 'coolers', s); }
    fill(bm.get('miningLaser'), 'miningLaser', s);
    fill(bm.get('salvage'), 'salvage', s);
    if (mode === 'SCM') {
      const r = Math.min(m.wps.pts, m.wps.poolSize);
      fillUpTo(bm.get('weapon'), 'weapon', r - s.perFamily.weapon, s);
      fill(bm.get('shield'), 'shield', s); fill(bm.get('radar'), 'radar', s); fill(bm.get('engine'), 'engine', s);
    } else fill(bm.get('engine'), 'engine', s);
    if (mode === 'SCM' && s.remaining > 0) moreCoolers(m, bm, first, s);
    balance(m, bm, mode, s, first);
    if (mode === 'SCM' && s.remaining > 0) lifeExtras(m, bm, s);
    quietest(m, bm, s);
    return { bm, s };
  }

  // ---- columns for the panel ----------------------------------------------------------
  // A column is a list of blocks the player can power one after another (a prefix).
  // Shields share one column like erkul; every other part gets its own column.
  const ORDER = ['weapon', 'engine', 'shield', 'qdrive', 'radar', 'lifeSupport', 'qed', 'emp', 'miningLaser', 'salvage', 'tractorBeam', 'towingbeam', 'coolers'];
  const NAME = { weapon: 'Weapons', engine: 'Engines', shield: 'Shields', qdrive: 'Quantum', radar: 'Radar', lifeSupport: 'Life support', qed: 'Quantum dampener', emp: 'EMP', miningLaser: 'Mining', salvage: 'Salvage', tractorBeam: 'Tractor', towingbeam: 'Towing', coolers: 'Cooler' };
  // modes where a family has no power at all
  const OFF = { SCM: ['qdrive'], NAV: ['weapon', 'shield', 'emp'] };
  function columns(m, bm) {
    const out = [];
    for (const f of ORDER) {
      const list = bm.get(f);
      if (!list || !list.length) continue;
      if (f === 'weapon' || f === 'shield') { out.push({ key: f, family: f, name: NAME[f], blocks: list, parts: m.consumers.filter((p) => p.family === f) }); continue; }
      for (const p of m.consumers.filter((x) => x.family === f)) {
        const blocks = list.filter((b) => b.path === p.path);
        if (!blocks.length) continue;
        out.push({ key: p.path, family: f, name: f === 'coolers' ? `Cooler${p.n ? ' ' + p.n : ''}` : NAME[f] + (p.n ? ' ' + p.n : ''), blocks, parts: [p] });
      }
    }
    return out;
  }

  // ---- results ------------------------------------------------------------------------
  // compute(m, mode, manual): manual = { colKey: pips } to override the auto layout.
  function compute(m, mode = 'SCM', manual = null) {
    let bm, s;
    if (!manual) ({ bm, s } = auto(m, mode));
    else {
      bm = blockMap(m);
      s = newState(m.total);
      for (const col of columns(m, bm)) {
        if ((OFF[mode] || []).includes(col.family)) continue;
        let want = manual[col.key] || 0, got = 0;
        for (const b of col.blocks) {
          if (b.dis || got + b.size > want) break;
          take(s, b, col.family); got += b.size;
        }
      }
    }
    const cols = columns(m, bm).map((c) => {
      const on = c.blocks.reduce((a, b) => a + (b.sel ? b.size : 0), 0);
      const max = c.blocks.reduce((a, b) => a + (b.dis ? 0 : b.size), 0);
      const all = c.blocks.reduce((a, b) => a + b.size, 0);
      // the pip counts the column can sit at: 0 and every end of a block
      const stops = [0];
      let run = 0;
      for (const b of c.blocks) { if (b.dis) break; run += b.size; stops.push(run); }
      const p = c.parts[0];
      const out = p && p.cooler ? (on >= p.floor && p.floor > 0 ? coolOut(p, on) : 0) : undefined;
      return { ...c, on, max, all, stops, out, off: (OFF[mode] || []).includes(c.family) };
    });
    const gen = generation(m, s.perPort), cons = consumption(m, s.perPort, s.perFamily);
    const coolMax = m.coolers.reduce((a, c) => a + c.rated * band(c.bands0, c.units), 0);
    // shields: powered ones (up to two), regen by their pips
    const shields = m.consumers.filter((p) => p.family === 'shield');
    let regen = 0, hp = 0;
    const powered = [];
    shields.forEach((p) => {
      const n = s.perPort[p.path] || 0, floor = critOf(p.units, p.minFrac);
      const on = n >= floor && floor > 0 && n > 0;
      if (on) powered.push(p);
      const rg = (p.it && (p.it.x || {}).rg) || 0;
      if (on) regen += rg * (n / p.units) * band(p.bands0, n);
    });
    if (powered.length) hp = shields.reduce((a, p) => a + (p.hp || 0), 0);
    const used = m.total - s.remaining;
    return {
      mode, total: m.total, used, left: s.remaining, perFamily: s.perFamily, perPort: s.perPort,
      weapon: s.perFamily.weapon, pool: m.wps, cols,
      cooling: { gen, cons, max: coolMax, ratio: gen > 0 ? Math.min(cons / gen, 1) : cons > 0 ? 1 : 0, over: cons > gen + V },
      shield: { hp, regen, powered: powered.length, of: shields.length },
      plants: m.plants, manual: !!manual,
    };
  }

  const api = { model, compute, craftMul, craftAdd, critOf, band, POOL, FAMILY_NAME: NAME };
  root.Power = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
