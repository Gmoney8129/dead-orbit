// Blueprint look-ups shared by the Blueprints tab, the AI, search and the Crafting tab:
// which missions pay a blueprint out, who gives them, the rank (and reputation) needed,
// and which blueprints each rank with a faction opens up. Data: shared/blueprint-data.js
// (window.SC_BP, from sc-toolbox.com and sc-craft.tools).
window.BP = (() => {
  const D = window.SC_BP || { bp: [], ms: [], factions: {}, types: {}, sources: [] };
  const norm = (s) => String(s || '').toLowerCase().replace(/["'’“”]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const BPS = D.bp.map((b, i) => ({ ...b, i, key: norm(b.n) }));
  const byKey = new Map(BPS.map((b) => [b.key, b]));
  const typeLabel = (t) => (D.types && D.types[t]) || t || 'Other';

  // A faction's reputation for a rank name (null = not known).
  function rankRep(faction, rank) {
    const f = D.factions[faction];
    for (const l of f ? Object.values(f.ladders) : []) for (const r of l) if (r[1] === rank && r[2] != null) return r[2];
    return null;
  }
  // A mission with no rank asks for no reputation at all.
  const missionsOf = (b) => b.m.map(([i, dc]) => { const m = D.ms[i]; return { ...m, rep: m.r ? m.rep : 0, i, dc: dc || 100 }; });
  // How to get a blueprint: one entry per faction, its easiest mission first.
  const RC = new Map();
  function routes(b) {
    if (RC.has(b.i)) return RC.get(b.i);
    const by = new Map();
    for (const m of missionsOf(b)) {
      const k = m.f || m.c || 'Unknown';
      if (!by.has(k)) by.set(k, { faction: k, contractors: new Set(), missions: [] });
      const r = by.get(k);
      if (m.c) r.contractors.add(m.c);
      r.missions.push(m);
    }
    const out = [...by.values()].map((r) => {
      r.missions.sort((a, c) => (a.rep ?? 1e9) - (c.rep ?? 1e9) || a.t.localeCompare(c.t));
      const e = r.missions[0];
      return { ...r, contractors: [...r.contractors], rank: e.r || 'No rank needed', rep: e.rep, easiest: e, systems: [...new Set(r.missions.flatMap((m) => m.sys))] };
    });
    out.sort((a, c) => (a.rep ?? 1e9) - (c.rep ?? 1e9) || a.faction.localeCompare(c.faction));
    RC.set(b.i, out);
    return out;
  }
  function howText(b) {
    if (b.how === 'default') return 'You start with it (a default blueprint).';
    if (b.how === 'event') return `From an event${b.ev ? ': ' + b.ev.join(', ') : ''}.`;
    if (!b.m.length) {
      // the Crafting data (sccrafter) knows the default blueprints the sources here leave blank
      const c = window.SC_CRAFT && SC_CRAFT.blueprints.find((x) => norm(x[0]) === b.key);
      if (c && !c[5]) return 'You start with it (a default blueprint).';
      return 'No mission pays it out in this game version.';
    }
    return null;
  }

  // Blueprints by name: exact, then every word, then loose.
  function find(q, n = 1) {
    const k = norm(q);
    if (!k) return n === 1 ? null : [];
    if (byKey.has(k) && n === 1) return byKey.get(k);
    // The Crafting tab has a blueprint by exactly this name that this list lacks ("FSK-8 Combat Knife" when only
    // the "Ghost" one pays out from missions): it's another item, so don't answer with a near name.
    if (n === 1 && !byKey.has(k) && window.SC_CRAFT && SC_CRAFT.blueprints.some((x) => norm(x[0]) === k)) return null;
    const words = k.split(' ');
    const hits = BPS.filter((b) => words.every((w) => b.key.includes(w)))
      .sort((a, c) => (c.key.startsWith(k)) - (a.key.startsWith(k)) || (c.m.length > 0) - (a.m.length > 0) || a.key.length - c.key.length);
    return n === 1 ? hits[0] || null : hits.slice(0, n);
  }
  // A faction or contractor by name ("cfp", "headhunters", "bounty hunters guild").
  const ALIAS = { cfp: 'citizens for prosperity', bhg: 'bounty hunters guild', hh: 'headhunters', 'head hunters': 'headhunters', uwc: 'united wayfarers club', ftl: 'ftl courier', 'northrock': 'northrock service group', eckhart: 'eckhart security', intersec: 'intersec defense solutions', hurston: 'hurston dynamics', crusader: 'crusader industries' };
  function faction(q) {
    let k = norm(q);
    k = ALIAS[k] || k;
    const names = Object.keys(D.factions);
    return names.find((f) => norm(f) === k)
      || names.find((f) => D.factions[f].contractors.some((c) => norm(c) === k))
      || (k.length >= 4 && names.find((f) => norm(f).includes(k) || D.factions[f].contractors.some((c) => norm(c).includes(k))))
      || null;
  }
  // What each rank with a faction opens up: blueprints whose easiest mission from
  // that faction needs exactly that rank.
  function unlocks(fac) {
    const f = D.factions[fac];
    if (!f) return [];
    const at = new Map();
    for (const b of BPS) {
      const r = routes(b).find((x) => x.faction === fac);
      if (!r) continue;
      const key = r.rank;
      if (!at.has(key)) at.set(key, { rank: key, rep: r.rep, bps: [], missions: new Set() });
      at.get(key).bps.push(b);
    }
    for (const m of D.ms) if (m.f === fac && at.has(m.r || 'No rank needed')) at.get(m.r || 'No rank needed').missions.add(m.t);
    return [...at.values()].sort((a, c) => (a.rep ?? 1e9) - (c.rep ?? 1e9));
  }
  const factions = () => Object.keys(D.factions).filter((f) => D.ms.some((m) => m.f === f && m.r !== undefined)).sort();
  const n0 = (v) => Math.round(Number(v) || 0).toLocaleString('en-US');
  const repText = (rep) => (rep == null ? '' : rep === 0 ? 'no rep needed' : `${n0(rep)} rep`);

  return { D, all: BPS, find, faction, factions, routes, unlocks, missionsOf, rankRep, howText, typeLabel, norm, repText };
})();
