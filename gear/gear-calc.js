// The Gear tab's sums (window.GearCalc): a handheld gun with its attachments at any distance against any
// armor, and what a whole set of armor does. Numbers: shared/kit-data.js, from the game files.
(function () {
  'use strict';
  const K = window.SC_KIT || { build: '', zones: {}, guns: [], atts: [], stats: [], mk: [], armor: [] };
  const TYPES = ['Physical', 'Energy', 'Distortion', 'Thermal', 'Biochemical', 'Stun'];
  const HURTS = [1, 1, 0, 1, 1, 0]; // what takes health: distortion and stun work on other things
  const SLOTS = ['helmet', 'core', 'arms', 'legs', 'suit', 'pack'];
  const SLOT_NAME = ['Helmet', 'Core', 'Arms', 'Legs', 'Undersuit', 'Backpack'];
  const sum = (a) => a.reduce((x, y) => x + (y || 0), 0);

  // what wears [name, how much of a hit gets through]: the game's own classes
  const ARMORS = [['none', 'No armor', 1], ['suit', 'Undersuit only', 0.95], ['flight', 'Flight suit', 0.85], ['light', 'Light armor', 0.8], ['medium', 'Medium armor', 0.7], ['heavy', 'Heavy armor', 0.6]];

  // ---- attachments
  const fits = (gun, a) => { const p = gun && gun[a.s]; return !!p && a.z >= p[0] && a.z <= p[1] && (!p[2] || p[2].split(' ').every((t) => a.t.split(' ').includes(t))); };
  const options = (gun, slot) => K.atts.filter((a) => a.s === slot && fits(gun, a));
  function effects(list) {
    const e = {}; for (const a of list) if (a) for (const k in a.e) e[k] = (e[k] == null ? 1 : e[k]) * a.e[k];
    return (k) => (e[k] == null ? 1 : e[k]);
  }

  // ---- one way of firing. -> what one pull gives, at a distance
  function shot(gun, mode, at, e) {
    const m = mode[1], am = m.x2 ? gun.am2 || gun.am : gun.am, f = (m.m || 1) * e('d'), out = [0, 0, 0, 0, 0, 0];
    if (m.dps) { // a beam: full damage up to a distance, then less and less
      const [a, b] = m.rg, k = at <= a ? 1 : at >= b ? 0 : (b - at) / (b - a);
      return { d: m.dps.map((x) => x * k * e('d')), boom: null, beam: true };
    }
    if (am.v && am.l && at > am.v * (m.v || 1) * e('v') * am.l) return { d: out, boom: null, far: true };
    const from = am.from || [], per = am.per || [], min = am.min || [];
    (am.d || []).forEach((d, i) => { const gone = Math.max(0, at - (from[i] || 0)) * (per[i] || 0); out[i] = (gone ? Math.max(Math.min(d, min[i] || 0), d - gone) : d) * f * (m.p || 1); });
    return { d: out, boom: am.x ? am.x[0].map((x) => x * f * (m.p || 1)) : null };
  }
  // how fast: rpm while firing, seconds for one burst with its pause or its charging
  function pace(mode, e) {
    const m = mode[1], rpm = (m.r || 60) * e('r'), b = m.b || 1, gap = 60 / rpm;
    return { rpm, b, gap, charge: m.ch || 0, pause: m.c || 0, cycle: (m.ch || 0) + (b - 1) * gap + (m.c ? Math.max(gap, b > 1 && !m.ch ? gap + m.c : m.c) : gap) };
  }
  // -> everything the page shows. o: { atts, mag, at (m), armor, zone, who, health }
  function gun(g, mi, o = {}) {
    const mode = g.m[Math.min(mi || 0, g.m.length - 1)], m = mode[1], e = effects(o.atts || []), at = Math.max(0, +o.at || 0);
    const near = shot(g, mode, 0, e), far = shot(g, mode, at, e), total = (s) => sum(s.d) + sum(s.boom || []);
    const cap = o.mag || g.dm || (g.mg[0] || [0, 0])[1], A = ARMORS.find((x) => x[0] === o.armor) || ARMORS[0], z = ((K.zones[o.who === 'npc' ? 'npc' : 'player'] || {})[o.zone || 'torso']) || [1, 1];
    const through = (d) => sum(d.map((x, i) => x * HURTS[i])) * A[2] * (A[0] === 'none' ? z[1] : z[0]);
    const hit = through(far.d) + sum((far.boom || []).map((x, i) => x * HURTS[i])) * A[2]; // a blast does not pick a part of the body
    const hp = Math.max(1, +o.health || 100), out = { mode: mode[0], cap, hit, per: total(far), full: total(near), types: far.d.map((x, i) => x + ((far.boom || [])[i] || 0)), boom: !!far.boom, out: !!far.far };
    if (m.dps) {
      out.beam = true; out.dps = total(far); out.full = total(near); out.hold = out.dps;
      out.empty = m.a ? cap / m.a : 0; out.ttk = hit > 0 ? hp / hit + (m.ch || 0) : Infinity; out.shots = 0; out.range = m.rg;
    } else {
      const p = pace(mode, e), spare = Math.max(1, m.a || 1), per = total(far);
      out.rpm = p.rpm; out.dps = m.ch ? (per * p.b) / p.cycle : (per * p.rpm) / 60; out.hold = (per * p.b) / p.cycle; // firing, and with its pauses
      out.charge = p.charge; out.burst = p.b; out.pulls = Math.floor(cap / spare); out.magDamage = out.pulls * per;
      out.shots = hit > 0 ? Math.ceil(hp / hit - 1e-9) : Infinity;
      const groups = Math.ceil(out.shots / p.b); // the charging or the pause between bursts counts for every one after the first
      out.ttk = out.shots === Infinity ? Infinity : p.charge * groups + (out.shots - groups) * p.gap + (groups - 1) * (p.cycle - p.charge - (p.b - 1) * p.gap);
      out.empty = (Math.ceil(out.pulls / p.b) * p.cycle); out.reload = out.shots > out.pulls;
      const s = m.s || [0, 0, 0, 0]; out.spread = [s[0] * e('s0'), s[1] * e('s1')];
      const am = m.x2 ? g.am2 || g.am : g.am; out.speed = (am.v || 0) * (m.v || 1) * e('v'); out.reach = out.speed * (am.l || 0); out.drop = (am.from || []).filter(Boolean)[0] || 0;
    }
    out.recoil = (e('ry') + e('rp')) / 2; out.sound = e('sn'); out.zoom = e('z'); out.zoom2 = e('z2'); out.heat = m.h ? m.h * e('h') : 0;
    return out;
  }
  // the best way a gun fires, for lists: by damage a second, not the ones that need a hot gun
  const best = (g, o) => { let b = null; g.m.forEach((m, i) => { if (m[1].hot) return; const r = gun(g, i, o); if (!b || r.dps > b.r.dps) b = { i, r }; }); return b || { i: 0, r: gun(g, 0, o) }; };

  // ---- armor
  const setName = (n) => n.replace(/\b(helmet|core|arms|legs|backpack|undersuit|armou?r|flight suit|suit)\b/gi, ' ').replace(/\s+/g, ' ').trim();
  let pieces = null, sets = null;
  // [{ i, n, s (slot number), cls, res, minT, maxT, rad, radOut, inv (SCU), kg, holds, sig, pack (size), util, mk, c (class name), set }]
  function armor() {
    if (pieces) return pieces;
    pieces = K.armor.map(([n, s, st, mk, c], i) => { const x = K.stats[st]; return { i, n, s, cls: x[0], res: x[1], force: x[2], minT: x[3], maxT: x[4], rad: x[5], radOut: x[6], inv: x[7] / 1e6, kg: x[8], holds: x[9], sig: x[10], pack: x[11], util: !!x[12], mk: K.mk[mk] || '', c, set: setName(n) }; });
    sets = new Map(); for (const p of pieces) { const k = p.set.toLowerCase(); if (!sets.has(k)) sets.set(k, []); sets.get(k).push(p); }
    return pieces;
  }
  // the rest of the set a piece belongs to: [piece per slot], undersuits only when it has one of its own
  const setOf = (p) => { armor(); const l = sets.get(p.set.toLowerCase()) || [], out = []; for (const x of l) if (!out[x.s]) out[x.s] = x; out[p.s] = p; return out.filter(Boolean); };
  const HOLDS = { gun: 'long guns', pistol: 'sidearm', grenade: 'grenades', mag: 'magazines', gadget: 'gadgets', tool: 'tools', med: 'medpens', oxy: 'oxypens' };
  // worn: { helmet: piece, core, arms, legs, suit, pack }
  function outfit(worn) {
    const on = SLOTS.map((k) => worn[k]).filter(Boolean), z = K.zones.player || {};
    const zone = (k, p) => { const a = p || worn.suit, f = a ? a.res[0] : 1, m = z[k] || [1, 1]; return { by: a ? a.n : '', less: 1 - f, gets: f * (a && f < 1 ? m[0] : m[1]), e: a ? 1 - a.res[1] : 0, stun: a ? 1 - a.res[5] : 0 }; };
    const places = {}, holds = {}; for (const p of on) for (const k in p.holds) places[k] = new Set([...(places[k] || []), ...p.holds[k]]); // the same place on two pieces is one place
    for (const k in places) holds[k] = places[k].size;
    const c = worn.core, b = worn.pack;
    return {
      zones: { head: zone('head', worn.helmet), torso: zone('torso', worn.core), arms: zone('arms', worn.arms), legs: zone('legs', worn.legs) },
      kg: sum(on.map((p) => p.kg)), inv: sum(on.map((p) => p.inv)), holds, em: sum(on.map((p) => p.sig.em)), ir: sum(on.map((p) => p.sig.ir)),
      rad: Math.max(0, ...on.map((p) => p.rad)), pieces: on.length,
      bad: b && !c ? 'A backpack goes on a core: pick one.' : b && c && !c.pack ? `${c.n} takes no backpack.` : b && c && b.pack > c.pack ? `${b.n} is too big for ${c.n}.` : '',
    };
  }
  window.GearCalc = { K, TYPES, SLOTS, SLOT_NAME, ARMORS, HOLDS, fits, options, effects, gun, best, armor, setOf, setName, outfit };
})();
