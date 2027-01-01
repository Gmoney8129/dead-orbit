// The Wikelo and Executive Hangar ships as ships of their own: the plain ship with the parts and the paint
// the special one comes with. Which parts: special-data.js, made from the game's own files by
// scripts/game-special-ships.js. Everything else about them comes from the plain ship in loadout-data.js,
// so they follow a data update too. Used by the DPS Calculator, search, the AI, My Fleet and the cockpit.
(function (root) {
  'use strict';
  const S = () => root.SC_SPECIAL || { ships: [] };
  const low = (s) => String(s || '').toLowerCase();
  const WHERE = { w: 'Wikelo', e: 'Executive Hangar' };

  // one special ship, ready for the calculator. gone: parts the calculator's data no longer knows
  function make(L, s, base, index) {
    let gone = 0;
    const ports = (i) => ((i >= 0 && L.items[i].p) || []).map((p) => low(p[0])).join();
    const slot = (x) => {
      const y = x.slice(), q = low(x[9]);
      if (q && Object.hasOwn(s.fit, q)) {
        const k = s.fit[q], i = k ? index.get(k) : -1;
        if (i == null || (i >= 0 && ports(i) !== ports(x[5]))) gone++; else y[5] = i;
      }
      y[6] = y[5] < 0 ? [] : (x[6] || []).map(slot);
      return y;
    };
    const l = base.l.map(slot);
    return { ...base, n: s.n, cn: s.cn, l, sp: { of: base.n, from: s.from, b: s.b, gone } };
  }
  const cache = new WeakMap(); // the calculator's data -> its special ships
  function ships(L) {
    if (!L || !L.ships) return [];
    if (!cache.has(L)) {
      const index = new Map(), by = new Map(L.ships.map((x) => [low(x.cn), x]));
      L.items.forEach((it, i) => { const k = `${it.k}|${it.s}|${it.n}`; if (!index.has(k)) index.set(k, i); });
      cache.set(L, S().ships.filter((s) => by.has(s.of)).map((s) => make(L, s, by.get(s.of), index)));
    }
    return cache.get(L);
  }
  // the whole list, every special ship right after the plain one
  function all(L) {
    const at = new Map();
    for (const s of ships(L)) at.set(s.sp.of, [...(at.get(s.sp.of) || []), s]);
    return L.ships.flatMap((s) => [s, ...(at.get(s.n) || [])]);
  }
  // "Aegis Idris-P Wikelo War Special" -> "Aegis Idris-P" (null for any other ship)
  const plain = (name, L = root.SC_LOADOUT) => { const s = ships(L).find((x) => low(x.n) === low(name)); return s ? s.sp.of : null; };
  const where = (s) => [...s.sp.from].map((c) => WHERE[c]).filter(Boolean);

  // the special ship a Wikelo trade or a hangar reward is (names there come with or without the maker)
  const bare = (n) => low(n).replace(/^(aegis|anvil|aopoa|argo|crusader|drake|esperia|gatac|kruger|mirai|misc|origin|rsi) /, '').replace(/[^a-z0-9]/g, '');
  const find = (name, build, L = root.SC_LOADOUT) => {
    const l = ships(L).filter((x) => bare(x.n.replace(/ \([^)]*\)$/, '')) === bare(name));
    return (build && l.find((x) => x.sp.b === build)) || (build && l.length > 1 ? null : l[0]) || null;
  };
  // the parts that are not the plain ship's: [["Cooler", "SnowBlind", how many]]
  function parts(L, ship) {
    const base = L.ships.find((x) => x.n === ship.sp.of), out = new Map();
    (function walk(a, b) {
      a.forEach((x, i) => {
        const y = (b && b[i]) || [], it = L.items[x[5]];
        if (it && x[5] !== y[5]) { const k = `${it.k}|${it.s}|${it.n}`; out.set(k, [it, (out.get(k) || [it, 0])[1] + 1]); }
        walk(x[6] || [], y[6]);
      });
    })(ship.l, base.l);
    return [...out.values()];
  }
  const api = { ships, all, plain, where, find, parts };
  root.Special = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window === 'undefined' ? globalThis : window);
