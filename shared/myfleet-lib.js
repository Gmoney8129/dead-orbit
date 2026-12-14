// My Fleet look-ups shared by the My Fleet tab and the AI: every ship the app knows (to
// add), facts about a ship (maker, role, hold, crew, in-game price) and what is fitted on
// a fleet ship, grouped the way a player reads a loadout. Loadouts come from the DPS
// tab's own fitting maths (Views.dps.fitFor), so both tabs always agree.
window.MyFleet = (() => {
  const HOW = { '': 'Not set', pledge: 'Pledged', ingame: 'Bought in game', gift: 'Gift / CCU', loaner: 'Loaner', rental: 'Rental', other: 'Other' };
  const INS = ['', 'LTI', '120 months', '72 months', '24 months', '12 months', '6 months', '3 months', 'In-game only'];
  const low = (s) => String(s || '').toLowerCase();

  // Every ship: the DPS tab's list (they have loadouts) plus the wiki's list for the rest.
  let CAT = null;
  function catalog() {
    if (CAT) return CAT;
    const out = new Map();
    const dps = window.Views && Views.dps && Views.dps.shipNames ? Views.dps.shipNames() : [];
    for (const s of dps) out.set(low(s.n), { n: s.n, maker: s.m || '', role: s.r || '', career: s.c || '', crew: s.cr || 0, size: s.z || '', ground: s.gv, fit: true });
    for (const [maker, name, type, career, role, cargo, crew, size] of window.SC_SHIPS || []) {
      const n = `${maker} ${name}`;
      if (!out.has(low(n))) out.set(low(n), { n, maker, role: role || '', career: career || '', crew: crew || 0, size: size || '', ground: type && !/space/i.test(type), fit: false });
    }
    CAT = [...out.values()].sort((a, b) => a.n.localeCompare(b.n));
    return CAT;
  }
  const short = (n, maker) => {
    const m = String(maker || '').split(' ')[0];
    return m && n.startsWith(m + ' ') ? n.slice(m.length + 1) : n;
  };

  // Hold, crew, size and the cheapest in-game price for a ship name.
  const INFO = new Map();
  function info(name) {
    if (INFO.has(name)) return INFO.get(name);
    const c = catalog().find((s) => s.n === name) || { n: name, maker: '', role: '', career: '', crew: 0, size: '' };
    const wiki = window.Fleet && Fleet.find ? Fleet.find(name) : null;
    let shop = null;
    for (const s of (window.SC_SHOPS && SC_SHOPS.ships) || []) {
      const sn = low(s[0]);
      if ((low(name) === sn || low(name).endsWith(' ' + sn)) && (!shop || s[0].length > shop[0].length)) shop = s;
    }
    const buy = shop && shop[8] && shop[8].length ? Math.min(...shop[8].map((x) => x[1])) : null;
    const r = { ...c, short: short(name, c.maker), cargo: wiki ? wiki.cargo || 0 : shop ? shop[7] || 0 : 0, crew: c.crew || (wiki ? wiki.crew : 0) || 0, size: c.size || (wiki ? wiki.size : '') || '', price: buy };
    INFO.set(name, r);
    return r;
  }

  // What is fitted on a fleet ship, collapsed into groups ("2× CF-337 Panther Repeater").
  const GROUPS = [
    ['Weapons', ['gun']], ['Missiles', ['missile']], ['Turrets & mounts', ['turret', 'mount', 'rack']],
    ['Shields', ['shield']], ['Power', ['power']], ['Cooling', ['cooler']], ['Quantum drive', ['qd']], ['Radar', ['radar']],
  ];
  const FC = new Map();
  function loadout(e) {
    const key = e.ship + '|' + JSON.stringify(e.fit || []);
    if (FC.has(key)) return FC.get(key);
    const f = window.Views && Views.dps && Views.dps.fitFor ? Views.dps.fitFor(e.ship, e.fit || []) : null;
    let out = null;
    if (f) {
      const groups = GROUPS.map(([title, kinds]) => {
        const by = new Map();
        for (const p of f.parts) {
          if (!kinds.includes(p.kind)) continue;
          const k = `${p.name}|${p.size}|${p.changed}|${p.crafted}`;
          if (!by.has(k)) by.set(k, { name: p.name, size: p.size, maker: p.maker, grade: p.grade, kind: p.kindName, n: 0, changed: false, crafted: false });
          const g = by.get(k);
          g.n++; g.changed = g.changed || p.changed; g.crafted = g.crafted || p.crafted;
        }
        return { title, items: [...by.values()] };
      }).filter((g) => g.items.length);
      out = { stats: f.stats, groups, miss: f.miss, changed: f.parts.filter((p) => p.changed).length };
    }
    FC.set(key, out);
    return out;
  }
  // One line for a ship's loadout: "Stock parts", "Build “Brawler”", "5 parts changed".
  function fitText(e) {
    if (!(e.fit || []).length) return 'Stock parts';
    if (e.build) return `Build “${e.build}”`;
    const n = e.fit.length;
    return `${n} part${n === 1 ? '' : 's'} changed from stock`;
  }
  const label = (e) => e.name || info(e.ship).short;

  // The fleet entry a question names: nickname, then full or short ship name (longest wins).
  function named(list, text) {
    const t = ' ' + low(text).replace(/[^a-z0-9]+/g, ' ') + ' ';
    const norm = (s) => ' ' + low(s).replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
    let best = null, len = 0;
    for (const e of list) {
      for (const n of [e.name, e.ship, info(e.ship).short]) {
        const k = n && norm(n);
        if (k && k.trim().length >= 3 && t.includes(k) && k.length > len) { best = e; len = k.length; }
      }
    }
    return best;
  }

  return { HOW, INS, catalog, info, loadout, fitText, label, named, short };
})();
