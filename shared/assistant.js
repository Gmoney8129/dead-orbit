// The built-in assistant behind the search box. Ask it things like "where do I sell laranite",
// "how do I craft a P4-AR" or "what does Wikelo want for the Meteor".
//  1. What is being asked: cue words first, then the tiny model inside the app (meaning vectors
//     from src/logic/ai/brain.js) matched against example questions.
//  2. What it is about: Search.query over the app's own data.
//  3. The answer: written here from that data only. Nothing outside the app can get in, and
//     when the app does not know, it says so.
window.Assistant = (function AssistantModule() {
  const { esc } = UI;
  const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[“”"'’]/g, '').replace(/[^a-z0-9.+]+/g, ' ').trim(); // same as search.js
  const n0 =(v) => Math.round(Number(v) || 0).toLocaleString('en-US');
  const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
  const time = (s) => {
    if (!s) return 'instantly';
    const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return [d && `${d}d`, h && `${h}h`, m && `${m}m`, x && `${x}s`].filter(Boolean).join(' ');
  };

  // ---- 1. What is being asked ----
  const CUES = [
    ['wikelo', /\bwikelo\b|(?<!\bluck'?s )\bfavou?rs?\b/],
    ['craft', /\b(craft\w*|blueprints?|recipes?|materials?|ingredients?|fabricat\w*|make|made)\b/],
    ['sell', /\b(sell\w*|offload|unload)\b/],
    ['mine', /\b(mine|mining|mined|ore|rocks?|deposits?|moons?|planets?)\b/],
    ['rent', /\b(rent\w*|hire|lease)\b/],
    ['buy', /\b(buy\w*|bought|sold|purchas\w*|prices?|costs?|cheap\w*|shops?|stores?|how much is|how much are)\b/],
    ['specs', /\b(stats?|specs?|size|grade|class|cargo|scu|crew|seats?|dps|damage|speed|fast|health|hp|role|cooling|coolant|power|carr(y|ies)|holds?|capacity)\b/],
    ['mine', /\b(find|found|spawns?|located)\b|\bwhere (is|are)\b/],
    ['about', /\b(tell me about|about|info|information|details?|describe|what is|whats)\b/],
  ];
  const EXAMPLES = {
    buy: ['price of a hornet', 'who sells the FR-76 shield', 'where can I buy it', 'how much does it cost', 'cheapest place to buy', 'where to get a ship'],
    sell: ['top sell price titanium', 'best place to sell', 'what does it sell for', 'where do I sell my cargo'],
    mine: ['where is beryl found', 'mining spots for bexalite', 'where to mine', 'which moon has the ore'],
    craft: ['blueprint for the karna rifle', 'recipe for the arden helmet', 'how to craft', 'materials needed to make'],
    specs: ['crew size of the carrack', 'how fast is the zenith quantum drive', 'how much cargo', 'what size is it', 'stats of'],
    wikelo: ['favors needed for the guardian', 'wikelo trade for the polaris', 'what does wikelo want'],
  };
  const ai = () => window.orbit && window.orbit.ai;
  let exVecs = null; // [[intent, vector]]
  async function byModel(q) {
    if (!ai()) return null;
    try {
      if (!exVecs) {
        const flat = Object.entries(EXAMPLES).flatMap(([k, l]) => l.map((t) => [k, t]));
        const v = await window.orbit.ai('embed', flat.map(([, t]) => t));
        exVecs = flat.map(([k], i) => [k, v[i]]);
      }
      const [v] = await window.orbit.ai('embed', [q]);
      let best = [null, 0.6]; // below this the model is guessing
      for (const [k, e] of exVecs) { const c = e.reduce((a, x, i) => a + x * v[i], 0); if (c > best[1]) best = [k, c]; }
      return best[0];
    } catch { return null; }
  }
  async function intentOf(q) {
    const t = q.toLowerCase();
    for (const [k, re] of CUES) if (re.test(t)) return { intent: k, by: 'words' };
    const m = await byModel(q);
    return m ? { intent: m, by: 'model' } : { intent: 'show', by: '' };
  }

  // ---- 2. What it is about ----
  const STOP = new Set(('where what which who whom how much many is are was the a an of for to in on at do does did can could i me my we our you your it its long take takes taking drop drops dropped ' +
    'there get got best good top place places location locations spot spots go buy buying bought sell selling sold mine mining mined find found ' +
    'craft crafting crafted make made blueprint blueprints recipe recipes material materials ingredients need needed needs require required want wants ' +
    'price prices cost costs cheap cheaper cheapest shop shops store stores rent renting purchase stats stat specs spec ' +
    'wikelo favor favors favour favours trade trades for from with and or please tell show about any some give list whats wheres hows ' +
    'much ore rocks deposit deposits spawn spawns located have has had that this these those be been gets so like they them im should would will ' +
    'dps damage loadout weapons info information details detail describe one ones used use uses into ' +
    'carry carries hold holds capacity moon moons planet planets most least rent renting rental hire lease where whats which ' +
    'sells buys time unlock unlocks goes recipe').split(' '));
  const SPEC_WORDS = /\b(size|grade|class|cargo|scu|crew|seats?|dps|damage|speed|fast|health|hp|role|cooling|coolant|power)\b/g;
  function topicText(q, intent) {
    // "grade a" and "size 2" are one term each, so their "a" / "2" are not dropped as filler.
    let t = q.toLowerCase().replace(/['’]/g, '').replace(/[?!.,]/g, ' ').replace(/\bgrade ([a-d])\b/g, 'grade_$1').replace(/\bsize (\d+)\b/g, 's$1');
    if (intent === 'specs') t = t.replace(SPEC_WORDS, ' ');
    const w = t.split(/\s+/).filter((x) => x && !STOP.has(x)).map((x) => x.replace(/^grade_/, 'grade '));
    // Leave out words that match nothing in the app on their own ("caterpillar have").
    if (w.length > 1 && !Search.query(w.join(' '), 1).length) return w.filter((x) => Search.query(x, 1).length).join(' ');
    return w.join(' ');
  }
  const FITS = {
    buy: ['Ship', 'Component', 'Commodity', 'Item'],
    rent: ['Ship'],
    sell: ['Commodity', 'Item'],
    mine: ['Ore', 'Commodity', 'Mining spot'],
    craft: ['Blueprint', 'Commodity', 'Ore'],
    specs: ['Ship', 'Component', 'Wikelo trade'],
    wikelo: ['Wikelo trade', 'Wikelo item'],
    about: ['Ship', 'Component', 'Commodity', 'Item', 'Ore', 'Mining spot', 'Wikelo trade', 'Wikelo item'],
    show: null,
  };

  // ---- 3. Answers, from the app's data only ----
  function tradeData() {
    let d = window.SC_TRADE || { at: 0, c: {}, t: {}, p: [] };
    try { const s = JSON.parse(localStorage.getItem('trade.data') || 'null'); if (s && s.at > d.at && Array.isArray(s.p)) d = s; } catch {}
    return d;
  }
  const isEmpty = (r) => r[13] === 1 && !(r[4] > 0); // the shop was out of stock when last reported: never the first pick
  function comPrices(id) {
    const d = tradeData(), buys = [], sells = [];
    for (const r of d.p) {
      if (r[0] !== id) continue;
      const t = d.t[r[1]];
      if (!t) continue;
      const where = t[0].includes(`(${t[2]})`) ? t[0] : `${t[0]} (${t[2]})`;
      if (r[2] > 0) buys.push({ where, price: r[2], scu: r[4], empty: isEmpty(r) });
      if (r[6] > 0) sells.push({ where, price: r[6], scu: r[8] });
    }
    buys.sort((a, b) => a.empty - b.empty || a.price - b.price); sells.sort((a, b) => b.price - a.price);
    return { buys, sells };
  }
  const shopName = (T, id) => { const s = T[id]; return s ? `${s[0]}, ${s[1]}` : 'a shop'; };
  const comName = (id) => ((tradeData().c[id] || window.SC_TRADE.c[id] || [])[0] || '');
  const oreOf = (name) => ((window.SC_MINING && SC_MINING.ores) || []).find((o) => o.name === String(name).replace(/\s*\((Ore|Raw)\)$/i, ''));

  const A = {};
  A.Ship = {
    buy(name) {
      const s = SC_SHOPS.ships.find((x) => x[0] === name);
      if (!s) return null;
      const T = SC_SHOPS.terminals, buy = [...(s[8] || [])].sort((a, b) => a[1] - b[1]), rent = [...(s[9] || [])].sort((a, b) => a[1] - b[1]);
      if (!buy.length && !rent.length) {
        // not sold itself, but its versions are ("MPUV": the MPUV Cargo and MPUV Personnel)
        const kin = SC_SHOPS.ships.filter((x) => x[0].startsWith(name + ' ') && (x[8] || []).length).map((x) => [x[0], Math.min(...x[8].map((b) => b[1])), x[8].find((b) => b[1] === Math.min(...x[8].map((c) => c[1])))[0]]).sort((a, b) => a[1] - b[1]);
        if (kin.length) return `The <b>${esc(name)}</b> itself isn't sold in game, but its versions are: ${list(kin.slice(0, 4).map(([n, p, id]) => `<b>${esc(n)}</b> ${n0(p)} aUEC at ${esc(shopName(T, id))}`))}.`;
        return `The app has no in-game shop selling the <b>${esc(name)}</b>.`;
      }
      let t = buy.length ? `Buy the <b>${esc(name)}</b> for <b>${n0(buy[0][1])} aUEC</b> at ${esc(shopName(T, buy[0][0]))}` : `No shop sells the <b>${esc(name)}</b> outright`;
      if (buy.length > 1) t += `, or at ${list(buy.slice(1, 3).map(([id, p]) => `${esc(shopName(T, id))} (${n0(p)})`))}`;
      t += '.';
      if (rent.length) t += ` Rent from <b>${n0(rent[0][1])} aUEC</b> at ${esc(shopName(T, rent[0][0]))}.`;
      return t;
    },
    rent(name) {
      const s = SC_SHOPS.ships.find((x) => x[0] === name);
      if (!s) return null;
      const T = SC_SHOPS.terminals, rent = [...(s[9] || [])].sort((a, b) => a[1] - b[1]);
      if (!rent.length) return `No rental desk in the app rents the <b>${esc(name)}</b>.${(s[8] || []).length ? ' ' + A.Ship.buy(name) : ''}`;
      return `Rent the <b>${esc(name)}</b> from <b>${n0(rent[0][1])} aUEC</b> at ${esc(shopName(T, rent[0][0]))}` +
        (rent.length > 1 ? `, or at ${list(rent.slice(1, 3).map(([id, p]) => `${esc(shopName(T, id))} (${n0(p)})`))}` : '') + '.';
    },
    specs(name) {
      const s = SC_SHOPS.ships.find((x) => x[0] === name);
      const l = ((window.SC_LOADOUT && SC_LOADOUT.ships) || []).find((x) => x.n === name || x.n.replace(/^\S+\s+/, '') === name);
      if (!s && !l) return null;
      const bits = [];
      if (s) { bits.push(`${esc(s[1])}`, esc(s[3] || s[4] || ''), `crew ${s[6]}`, `${s[7]} SCU cargo`); }
      else { bits.push(esc(l.m), esc(l.r || '')); if (l.cr) bits.push(`crew ${l.cr}`); }
      if (l && l.hp) bits.push(`${n0(l.hp)} hull HP`);
      return `<b>${esc(name)}</b>: ${bits.filter(Boolean).join(' · ')}.`;
    },
  };
  A.Component = {
    buy(i) {
      const P = SC_PARTS, p = P.parts[i];
      const buy = [...(p[8] || [])].sort((a, b) => a[1] - b[1]);
      if (!buy.length) return `The app has no shop selling the <b>${esc(p[0])}</b>${p[3] != null ? ' (S' + p[3] + ')' : ''}.`;
      let t = `Buy the <b>${esc(p[0])}</b>${p[3] != null ? ' (S' + p[3] + (p[4] ? ', grade ' + p[4] : '') + ')' : ''} for <b>${n0(buy[0][1])} aUEC</b> at ${esc(shopName(P.terminals, buy[0][0]))}`;
      if (buy.length > 1) t += `, or at ${list(buy.slice(1, 3).map(([id, pr]) => `${esc(shopName(P.terminals, id))} (${n0(pr)})`))}`;
      return t + '.';
    },
    specs(i) {
      const p = SC_PARTS.parts[i];
      const head = [p[2], p[3] != null && 'size ' + p[3], p[4] && 'grade ' + p[4], p[5], p[6]].filter(Boolean).map(esc).join(' · ');
      const stats = (p[7] || []).slice(0, 6).map(([k, v]) => `${esc(k)} ${esc(v)}`).join(', ');
      return `<b>${esc(p[0])}</b>: ${head}.${stats ? ' ' + stats + '.' : ''}`;
    },
  };
  A.Commodity = {
    buy(id) {
      const { buys, sells } = comPrices(id), name = comName(id);
      if (!buys.length) {
        // "how much is beradom worth": nobody sells it, so what it is worth is what it sells for
        const o = oreOf(name);
        const worth = sells.length ? ` Terminals buy it for up to <b>${n0(sells[0].price)} aUEC/SCU</b> at ${esc(sells[0].where)}.`
          : o && o.price > 0 ? ` It is worth about <b>${n0(o.price)} aUEC/${o.unit === 'SCU' ? 'SCU' : 'unit'}</b> (Mining tab price).` : '';
        return `No terminal in the app sells <b>${esc(name)}</b>.${o ? ' It is mined.' : ''}${worth}`;
      }
      return `Cheapest <b>${esc(name)}</b>: <b>${n0(buys[0].price)} aUEC/SCU</b> at ${esc(buys[0].where)}${buys[0].scu ? ` (${n0(buys[0].scu)} SCU in stock)` : ''}` +
        (buys.length > 1 ? `, then ${list(buys.slice(1, 3).map((b) => `${esc(b.where)} (${n0(b.price)})`))}` : '') + '.' + A.Commodity.ore(name);
    },
    sell(id) {
      const { sells } = comPrices(id), name = comName(id);
      if (!sells.length) return `No terminal in the app buys <b>${esc(name)}</b>.`;
      return `Best place to sell <b>${esc(name)}</b>: <b>${n0(sells[0].price)} aUEC/SCU</b> at ${esc(sells[0].where)}${sells[0].scu ? ` (wants ${n0(sells[0].scu)} SCU)` : ''}` +
        (sells.length > 1 ? `, then ${list(sells.slice(1, 3).map((b) => `${esc(b.where)} (${n0(b.price)})`))}` : '') + '.' + A.Commodity.ore(name);
    },
    mine(id) { return A.Ore.mine(comName(id)); },
    ore: (name) => { const o = name === 'Aluminum' && oreOf('Aluminium'); return o && o.price > 0 ? ` As ore, <b>Aluminium</b> is worth about ${n0(o.price)} aUEC/SCU.` : ''; }, // the ore has its own spelling in game
    craft(id) { return A.Ore.craft(comName(id)); },
  };
  A.Ore = {
    mine(name) {
      const o = oreOf(name);
      if (!o) return null;
      const locs = [...o.locs].sort((a, b) => b[2] - a[2]).slice(0, 5);
      return `<b>${esc(o.name)}</b> (${esc(o.tier)}, ${esc(o.tools.join(' or '))} mining): best chances at ${list(locs.map(([p, s, c]) => `${esc(p)} (${esc(s)}, ${c}%)`))}` +
        `${o.locs.length > 5 ? `, and ${o.locs.length - 5} more places` : ''}.`;
    },
    craft(name) {
      const base = String(name).replace(/\s*\((Ore|Raw)\)$/i, '');
      const used = SC_CRAFT.blueprints.filter((b) => b[6].some((s) => s[2] === base));
      if (!used.length) return `No blueprint in the app uses <b>${esc(base)}</b>.`;
      return `<b>${esc(base)}</b> goes into ${n0(used.length)} blueprint${used.length > 1 ? 's' : ''}, for example ${list(used.slice(0, 3).map((b) => esc(b[0])))}.`;
    },
  };
  A['Mining spot'] = {
    mine(place) {
      const ores = SC_MINING.ores.filter((o) => o.locs.some(([p]) => p === place)).map((o) => [o.name, o.locs.find(([p]) => p === place)[2]]).sort((a, b) => b[1] - a[1]);
      return ores.length ? `At <b>${esc(place)}</b> you can mine ${list(ores.slice(0, 8).map(([n, c]) => `${esc(n)} (${c}%)`))}.` : null;
    },
  };
  A.Blueprint = {
    craft(i) {
      const C = SC_CRAFT, b = C.blueprints[i];
      const mats = b[6].map((s) => `${s[4] ? s[3] + '×' : +(s[3] * s[1]).toFixed(3) + ' SCU'} ${esc(s[2])}`);
      let t = `<b>${esc(b[0])}</b> takes ${time(b[4])} in a fabricator and needs ${list(mats)}.`;
      const sib = C.blueprints.filter((x) => x !== b && x[0] === b[0] && x[6].length === b[6].length);
      const orList = (a) => (a.length > 1 ? a.slice(0, -1).join(', ') + ' or ' + a[a.length - 1] : a[0]);
      const alts = b[6].map((s, k) => [s, [...new Set(sib.map((x) => x[6][k][2]))].filter((m) => m && m !== s[2])]).filter(([, a]) => a.length);
      if (alts.length) t += ' ' + alts.map(([s, a]) => `Other versions make the ${esc(s[0] ? s[0].toLowerCase() : 'part')} from ${orList(a.map(esc))}.`).join(' ');
      if (!b[5]) t += ' You know this blueprint from the start.';
      else if (b[7].length) t += ` The blueprint is a mission reward, for example from ${list(b[7].slice(0, 2).map(([mi]) => `“${esc((C.missions[mi] || ['?'])[0])}”`))}.`;
      // Who gives it and the rank needed (Blueprints tab data).
      const x = window.BP && BP.find(b[0]);
      const rs = x && x.key === BP.norm(b[0]) ? BP.routes(x) : [];
      if (rs.length) t += ` Easiest: ${esc(rs[0].faction)} at ${esc(rs[0].rank)}${rs[0].rep ? ` (${n0(rs[0].rep)} rep)` : ''}.`;
      return t;
    },
  };
  const wkName = (k) => ((SC_WIKELO.items[k] || {}).name || k);
  A['Wikelo trade'] = {
    wikelo(slug) {
      const t = SC_WIKELO.trades.find((x) => x.slug === slug);
      if (!t) return null;
      const items = t.items.filter(([k]) => k !== 'wikelo-favor').map(([k, q]) => `${q}${(t.scu || []).includes(k) ? ' SCU of' : '×'} ${esc(wkName(k))}`);
      const more = (t.gets || []).filter(([x]) => x !== t.reward).map(([x, q]) => `${q > 1 ? n0(q) + '× ' : ''}${esc(x)}`);
      return `${t.reward && plain(t.reward) !== plain(t.name) ? `The <b>${esc(t.name)}</b> trade: W` : 'W'}ikelo gives the <b>${esc(t.reward || t.name)}</b> for ${t.favors ? `<b>${n0(t.favors)} favor${t.favors === 1 ? '' : 's'}</b>${items.length ? ' plus ' : ''}` : ''}${items.length ? list(items.slice(0, 6)) + (items.length > 6 ? ` and ${items.length - 6} more` : '') : ''}.` +
        `${more.length ? ` You get ${/Armor Set$/.test(t.reward || '') ? '' : 'it with '}${list(more)}.` : ''}${t.rank ? ` It needs the rank <b>${esc(t.rank)}</b>.` : ''}${t.rep ? ` It earns +${n0(t.rep)} reputation.` : ''}${(t.prereq || []).length ? ` Needs: ${esc(t.prereq.join(', '))}.` : ''}`;
    },
    specs(slug) {
      const t = SC_WIKELO.trades.find((x) => x.slug === slug);
      return t && (t.stats || []).length ? `<b>${esc(t.reward || t.name)}</b>: ${t.stats.map(([k, v]) => `${esc(k)} ${esc(v)}`).join(', ')}.` : null;
    },
  };
  A['Wikelo item'] = {
    wikelo(name) {
      const W = SC_WIKELO, k = Object.keys(W.items).find((x) => W.items[x].name === name);
      if (!k) return null;
      const it = W.items[k], asks = W.trades.filter((t) => t.items.some(([x]) => x === k));
      const how = [...it.how, ...it.where].slice(0, 3);
      return `<b>${esc(name)}</b>${how.length ? ': get it from ' + list(how.map(esc)) : ''}. ${asks.length} Wikelo trade${asks.length === 1 ? ' asks' : 's ask'} for it${asks.length ? ', like ' + list(asks.slice(0, 3).map((t) => esc(t.name))) : ''}.`;
    },
  };
  // Items from the Find It tab (UEX): armor, clothing, personal weapons, gadgets, food…
  // The longest Find It item named word for word in a question ("price of ermer family farms
  // lunes ice cream"), so rules about ores, ship parts or ships leave it alone.
  let itemNames = null;
  function itemNamed(q) {
    if (!window.SC_ITEMS) return null;
    if (!itemNames) { itemNames = new Map(); SC_ITEMS.i.forEach((r, i) => { const n = plain(r[0]); if (n.includes(' ') && !itemNames.has(n)) itemNames.set(n, i); }); }
    const w = plain(q).split(' ');
    for (let len = Math.min(w.length, 12); len >= 2; len--) for (let i = 0; i + len <= w.length; i++) { const k = w.slice(i, i + len).join(' '); if (itemNames.has(k)) return { name: k, i: itemNames.get(k) }; }
    return null;
  }
  // Words that name a kind of item, not one item ("gloves", "helmet", "rifle", "backpack"): the
  // last word of at least five item names, or a Find It category.
  let kinds = null;
  const sing = (w) => w.replace(/(ies)$/, 'y').replace(/(?<=[^s])s$/, '');
  function itemKind(topic) {
    if (!window.SC_ITEMS) return false;
    if (!kinds) {
      const n = new Map();
      for (const r of SC_ITEMS.i) { const w = plain(r[0].replace(/\s*\([^)]*\)\s*$/, '')).split(' ').pop(); if (w && !/\d/.test(w)) n.set(sing(w), (n.get(sing(w)) || 0) + 1); }
      kinds = new Set([...n].filter(([, c]) => c >= 5).map(([w]) => w));
      for (const [c] of SC_ITEMS.cats) for (const w of plain(c).split(' ')) if (w.length > 2) kinds.add(sing(w));
      // words that name something else in the app: contractors, editions ("best faction for blueprints")
      for (const w of ['faction', 'edition', 'special', 'collection', 'set', 'version', 'variant', 'contractor', 'mission', 'ship', 'vehicle', 'blueprint']) kinds.delete(w);
      if (window.BP && BP.factions) for (const f of BP.factions()) for (const w of plain(f).split(' ')) kinds.delete(sing(w));
    }
    const w = plain(topic).split(' ').filter(Boolean);
    return w.length >= 1 && w.length <= 3 && w.every((x) => kinds.has(sing(x)) || /^(personal|cheap|cheapest|good|best|new|any|some|ship)$/.test(x)) && w.some((x) => kinds.has(sing(x)));
  }
  const itemShop = (id) => { const t = SC_ITEMS.t[id]; return t ? `${t[0]}, ${t[1]}${t[2] && !t[1].includes('(' + t[2] + ')') ? ' (' + t[2] + ')' : ''}` : 'a shop'; };
  A.Item = {
    buy(i) {
      const r = SC_ITEMS.i[i];
      if (!r) return null;
      if (!r[5].length) return `No shop in the app sells the <b>${esc(r[0])}</b> for aUEC. It may be loot, a reward or crafted: the Find It tab links to its loot and drop spots.`;
      let t = `Buy the <b>${esc(r[0])}</b> for <b>${n0(r[5][0][1])} aUEC</b> at ${esc(itemShop(r[5][0][0]))}`;
      if (r[5].length > 1) t += `, or at ${list(r[5].slice(1, 3).map(([id, p]) => `${esc(itemShop(id))} (${n0(p)})`))}`;
      return t + (r[5].length > 3 ? `. ${r[5].length} shops sell it.` : '.');
    },
    sell(i) {
      const r = SC_ITEMS.i[i];
      if (!r || !r[6].length) return null;
      return `Sell the <b>${esc(r[0])}</b> for <b>${n0(r[6][0][1])} aUEC</b> at ${esc(itemShop(r[6][0][0]))}${r[6].length > 1 ? `, or at ${list(r[6].slice(1, 3).map(([id, p]) => `${esc(itemShop(id))} (${n0(p)})`))}` : ''}.`;
    },
    about(i) {
      const r = SC_ITEMS.i[i];
      if (!r) return null;
      const c = SC_ITEMS.cats[r[1]] || ['', 0];
      const what = [c[0], r[2] && 'made by ' + r[2], r[3] && 'size ' + r[3]].filter(Boolean).map(esc).join(', ');
      return `<b>${esc(r[0])}</b>: ${what}. ${A.Item.buy(i)}`;
    },
  };
  // "Tell me about…": what it is, then where to get it.
  A.Ship.about = (k) => [A.Ship.specs(k), A.Ship.buy(k)].filter(Boolean).join(' ') || null;
  A.Component.about = (k) => [A.Component.specs(k), A.Component.buy(k)].filter(Boolean).join(' ') || null;
  // The best intent for a kind when the asked one does not fit it.
  const FALLBACK = { Ship: 'buy', Component: 'buy', Item: 'buy', Commodity: 'sell', Ore: 'mine', 'Mining spot': 'mine', Blueprint: 'craft', 'Wikelo trade': 'wikelo', 'Wikelo item': 'wikelo' };
  const KEY = { Ship: (g) => g.ship, Component: (g) => g.part, Item: (g) => g.item, Commodity: (g) => g.com, Ore: (g) => g.ore, 'Mining spot': (g) => g.place, Blueprint: (g) => g.bp, 'Wikelo trade': (g) => g.trade, 'Wikelo item': (g) => g.q };

  function compose(hit, intent) {
    const fns = A[hit.kind];
    if (!fns) return null;
    const key = KEY[hit.kind](hit.go[2] || {});
    for (const k of [intent, FALLBACK[hit.kind]]) if (fns[k]) { const html = fns[k](key); if (html) return { html, used: k }; }
    return null;
  }

  // "cheapest s3 cooler grade a" names a kind of part, not one part: compare the close matches.
  function cheapestPart(hits) {
    const best = hits[0].s, rows = [];
    const close = hits.filter((h) => h.s >= best * 0.9);
    if (close.length < 2) return null; // one part was named: answer for that part
    for (const h of close) {
      const p = SC_PARTS.parts[h.go[2].part], buy = [...(p[8] || [])].sort((a, b) => a[1] - b[1])[0];
      if (buy) rows.push({ h, p, price: buy[1], at: shopName(SC_PARTS.terminals, buy[0]) });
    }
    if (!rows.length) return { hit: close[0], html: `None of the ${close.length} matching parts is sold in a shop the app knows.` };
    rows.sort((a, b) => a.price - b.price);
    const tag = (p) => [p[3] != null && 'S' + p[3], p[4] && 'grade ' + p[4], p[5]].filter(Boolean).join(', ');
    const first = `<b>${esc(rows[0].p[0])}</b> (${esc(tag(rows[0].p))}) for <b>${n0(rows[0].price)} aUEC</b> at ${esc(rows[0].at)}`;
    return {
      hit: rows[0].h,
      html: rows.length === 1
        ? `Of ${close.length} matching parts, only one is sold in shops: ${first}.`
        : `Cheapest of ${close.length} matching parts: ${first}, then ${list(rows.slice(1, 3).map((r) => `${esc(r.p[0])} (${n0(r.price)})`))}.`,
    };
  }

  // Questions read as questions; a bare name stays a plain search.
  const isQuestion = (q) => /\?\s*$/.test(q) || /^(where|what|which|who|how|when|is|are|can|does|do|cheapest|best|show|tell|list)\b/i.test(q.trim()) || q.trim().split(/\s+/).length >= 4;

  // ---- 4. Reasoning: questions that need several look-ups, a filter, a comparison or a sum ----
  // Each of these answers also carries `steps`: how it got there, shown under the answer.
  const shipItem = (name) => ({ kind: 'Ship', name, go: ['go', 'shipyard', { ship: name }], alt: [] });
  const done = (html, steps, hit, intent = 'specs') => ({ html, steps, hit, intent, by: 'words', reasoned: true, others: [] });
  // "2.5m" "500k" "1,200"
  const num = (s, suf = '') => {
    let v = parseFloat(String(s).replace(/,/g, ''));
    const x = String(suf || '').toLowerCase();
    if (x === 'k') v *= 1e3; else if (/^(m|mil|million)$/.test(x)) v *= 1e6; else if (/^(b|bil|billion)$/.test(x)) v *= 1e9;
    return v;
  };
  const pct = (a, b) => Math.round((Math.abs(a - b) / Math.max(a, b)) * 100);

  // Every ship in one shape: shop data plus speed and hull from the DPS data.
  let SHIPS = null;
  function shipRows() {
    if (SHIPS) return SHIPS;
    const lo = new Map(((window.SC_LOADOUT && SC_LOADOUT.ships) || []).flatMap((l) => [[l.n, l], [l.n.replace(/^\S+\s+/, ''), l]]));
    SHIPS = ((window.SC_SHOPS && SC_SHOPS.ships) || []).map((s) => {
      const l = lo.get(s[0]) || null, buy = (s[8] || []).map((x) => x[1]), rent = (s[9] || []).map((x) => x[1]);
      return {
        name: s[0], maker: s[1], ground: s[2] === 'ground', role: s[3] || '', career: s[4] || '', size: +s[5] || 0, crew: +s[6] || 0, cargo: +s[7] || 0,
        price: buy.length ? Math.min(...buy) : null, rent: rent.length ? Math.min(...rent) : null,
        hp: l && l.hp ? l.hp : null, scm: l && l.fl ? l.fl[0] : null, top: l && l.fl ? l.fl[2] : null,
      };
    });
    return SHIPS;
  }
  const FIELD = {
    price: { label: 'price', unit: ' aUEC', get: (s) => s.price },
    cargo: { label: 'cargo', unit: ' SCU', get: (s) => s.cargo },
    crew: { label: 'crew', unit: '', get: (s) => s.crew },
    size: { label: 'size', unit: '', get: (s) => s.size },
    hp: { label: 'hull', unit: ' HP', get: (s) => s.hp },
    scm: { label: 'SCM speed', unit: ' m/s', get: (s) => s.scm },
    dps: { label: 'stock DPS', unit: ' DPS', get: (s) => { const v = dpsOf(s.name); return v == null ? null : Math.round(v); } },
  };
  const val = (f, s) => { const v = FIELD[f].get(s); return v == null ? '?' : f === 'size' ? 'size ' + v : f === 'crew' ? 'crew ' + v : n0(v) + FIELD[f].unit; };

  const ROLES = [
    [/\bmin(ing|ers?)\b/, /mining/i, 'mining'],
    [/\bsalvag\w*/, /salvage/i, 'salvage'],
    [/\b(fighters?|dogfight\w*|interceptors?)\b/, /fighter|interceptor/i, 'fighter'],
    [/\bbombers?\b/, /bomber/i, 'bomber'],
    [/\b(freighters?|haulers?|cargo ships?|trad(ers?|ing ships?))\b/, /freight|transport/i, 'cargo'],
    [/\b(medical|medic|hospital)\b/, /medical/i, 'medical'],
    [/\b(explor\w*|pathfind\w*)\b/, /expedition|pathfinder|exploration/i, 'exploration'],
    [/\b(rac(e|ing|ers?))\b/, /racing|competition/i, 'racing'],
    [/\brefuel\w*/, /refuel/i, 'refuelling'],
    [/\b(starters?|beginners?|new players?)\b/, /starter/i, 'starter'],
    [/\bgunships?\b/, /gun ?ship/i, 'gunship'],
    [/\bdropships?\b/, /dropship/i, 'dropship'],
    [/\b(touring|luxury)\b/, /touring/i, 'touring'],
    [/\bstealth\b/, /stealth/i, 'stealth'],
    [/\bpassengers?\b/, /passenger/i, 'passenger'],
  ];
  const SORTS = [
    [/\b(cheapest|least expensive|most affordable|lowest price)\b/, 'price', 1],
    [/\b(most expensive|priciest|costliest|highest price)\b/, 'price', -1],
    [/\b(most|biggest|largest|highest|max\w*|best)\s+(cargo|scu|capacity|hold)\b|\b(carr(y|ies)|haul\w*|holds?) the most\b|\b(biggest|largest) (hauler|freighter)s?\b/, 'cargo', -1],
    [/\b(fastest|quickest|top speed|highest speed)\b/, 'scm', -1],
    [/\bslowest\b/, 'scm', 1],
    [/\b(toughest|tankiest|strongest|sturdiest|most (hp|health|hull)|most durable)\b/, 'hp', -1],
    [/\b(most|biggest|largest) crew\b/, 'crew', -1],
    [/\b(biggest|largest|huge\w*)\b/, 'size', -1],
    [/\b(smallest|tiniest)\b/, 'size', 1],
  ];
  const OPW = { '>': 'over', '>=': 'at least', '<': 'under', '<=': 'at most' };
  const cmp = (a, op, b) => (op === '>' ? a > b : op === '>=' ? a >= b : op === '<' ? a < b : a <= b);
  function unitField(unit, opWord, suf, t, v) {
    if (/scu/.test(unit)) return 'cargo';
    if (/auec|uec|credits/.test(unit) || suf || /cheaper|cost/.test(opWord)) return 'price';
    if (/crew|people|persons|seats?/.test(unit)) return 'crew';
    if (/m\/s/.test(unit)) return 'scm';
    if (/hp/.test(unit)) return 'hp';
    if (/\b(cargo|carry|haul|scu)\b/.test(t)) return 'cargo';
    if (/\b(crew|people|seats?)\b/.test(t)) return 'crew';
    if (/\b(cost|price|budget|afford|auec|cheap)\b/.test(t)) return 'price';
    return v >= 10000 ? 'price' : 'cargo';
  }
  // "over 500 scu", "under 2m", "at least 4 crew", "500+ scu", "with 100 scu".
  function limits(t) {
    const out = [];
    const re = /\b(over|above|more than|greater than|at least|min(?:imum)?(?: of)?|under|below|less than|cheaper than|costs? less than|at most|up to|max(?:imum)?(?: of)?|no more than)\s+(\d[\d,.]*)\s*(k|m|mil|million|b)?\b\s*(scu|auec|uec|credits|crew|people|persons|seats?|m\/s|hp)?/g;
    let m;
    while ((m = re.exec(t))) {
      const op = /over|above|more than|greater than/.test(m[1]) ? '>' : /at least|min/.test(m[1]) ? '>=' : /at most|up to|max|no more than/.test(m[1]) ? '<=' : '<';
      const v = num(m[2], m[3]);
      out.push({ op, v, field: unitField(m[4] || '', m[1], m[3], t, v) });
    }
    const re2 = /(\d[\d,.]*)\s*(k|m)?\s*(?:(\+|or more|and up|or less|or under)\s*(scu|auec|crew)?|(scu|auec|crew)\s*(\+|or more|and up|or less|or under|minimum))/g;
    while ((m = re2.exec(t))) {
      const word = m[3] || m[6], unit = m[4] || m[5] || '';
      const v = num(m[1], m[2]);
      out.push({ op: /less|under/.test(word) ? '<=' : '>=', v, field: unitField(unit, '', m[2], t, v) });
    }
    if (!out.length) { const w = t.match(/\bwith\s+(\d[\d,.]*)\s*scu\b/); if (w) out.push({ op: '>=', v: num(w[1]), field: 'cargo' }); }
    { const hm = t.match(/\b(?:holds?|carr(?:y|ies)|hauls?|fits?|takes?)\s+(?:at least\s+)?(\d[\d,]*)\+?\s*scu\b/); if (hm && !out.some((c) => c.field === 'cargo')) out.push({ op: '>=', v: +hm[1].replace(/,/g, ''), field: 'cargo' }); }
    if (!out.some((c) => c.field === 'cargo') && /\bwith (a |some |any )?(cargo|cargo (space|hold|grid)|hold|scu)\b|\b(can|that) (carry|carries|haul|hauls) cargo\b/.test(t)) out.push({ op: '>', v: 0, field: 'cargo' });
    return out;
  }

  // "cheapest ship with at least 100 scu", "fastest fighter", "mining ships under 3m".
  function shipQuery(q) {
    const t = ' ' + q.toLowerCase().replace(/[?!]/g, ' ') + ' ';
    const vehicles = /\b(vehicles?|rovers?|ground|tanks?|bikes?|buggy|buggies)\b/.test(t);
    if (!vehicles && !/\b(ships?|vessels?|fighters?|haulers?|freighters?|miners?|bombers?|gunships?|dropships?|starters?)\b/.test(t)) return null;
    { const c = commodityIn(q); if (c && /\bship/i.test(c.name) && (' ' + plain(q.replace(/\bs(\d+)\b/gi, 'size $1')) + ' ').includes(' ' + plain(c.name) + ' ')) return null; }
    if (!/\b(which|list|show|all|compare|vs|versus|than)\b/.test(t)) { const pq = ' ' + plain(q) + ' '; if (shipRows().some((s) => s.name.includes(' ') && pq.includes(' ' + plain(s.name) + ' ')) || itemNamed(q)) return null; }
    const roles = ROLES.filter(([re]) => re.test(t));
    const lim = limits(t);
    const sort = SORTS.find(([re]) => re.test(t));
    const solo = /\b(solo|single[- ]seat\w*|one[- ]person|by myself|alone)\b/.test(t);
    if (!lim.length && !sort && !solo && !(roles.length && /\b(which|what|list|show|all|any|good|best|recommend\w*|top)\b/.test(t))) return null;
    const noun = vehicles ? 'vehicles' : 'ships';
    let rows = shipRows().filter((s) => s.ground === vehicles);
    const steps = [`Looked at all ${rows.length} ${noun} in the app’s shop data.`];
    for (const [, re, label] of roles) { rows = rows.filter((s) => re.test(`${s.role} ${s.career}`)); steps.push(`Kept the ${label} ${noun}: ${rows.length} left.`); }
    const weight = t.match(/\b(light|medium|heavy)\s+(fighters?|freight\w*|cargo|haulers?|gunships?|bombers?)\b/);
    if (weight) { rows = rows.filter((s) => new RegExp(`\\b${weight[1]}\\b`, 'i').test(s.role)); steps.push(`Kept the ${weight[1]} ones: ${rows.length} left.`); }
    if (solo) { rows = rows.filter((s) => s.crew <= 1); steps.push(`Kept the ones one person can fly (crew 1): ${rows.length} left.`); }
    for (const c of lim) {
      const F = FIELD[c.field];
      rows = rows.filter((s) => F.get(s) != null && cmp(F.get(s), c.op, c.v));
      steps.push(`Kept ${F.label} ${OPW[c.op]} ${n0(c.v)}${F.unit}: ${rows.length} left.`);
    }
    let key, dir;
    // "best fighter", "best racing ship", "best cargo ship under 5m": best at the ship's job
    const said = /\b(best|good|great|top|strongest|recommend\w*|ideal)\b/.test(t);
    const job = roles.some((r) => ['fighter', 'bomber', 'gunship'].includes(r[2])) && window.SC_LOADOUT && DPSV() ? 'dps' : roles.some((r) => r[2] === 'racing') ? 'scm' : roles.some((r) => r[2] === 'cargo') ? 'cargo' : null;
    if (sort) [, key, dir] = sort;
    else if (said && job) {
      key = job; dir = -1;
      steps.push({ dps: 'For combat ships “best” means the most firepower: sustained DPS with stock parts (the DPS Calculator’s maths).', scm: 'For racing “best” means the fastest (SCM speed).', cargo: 'For cargo ships “best” means the biggest hold.' }[job]);
    }
    // "best ship under 1 million": the budget is a filter, not the ranking
    else if (lim.length && !(said && lim.every((c) => c.field === 'price'))) { key = lim[0].field; dir = lim[0].op[0] === '<' ? 1 : -1; }
    else { key = 'size'; dir = -1; steps.push('“Best” depends on what you need, so I put the biggest first, then the ones that carry more.'); }
    const missing = rows.filter((s) => FIELD[key].get(s) == null).length;
    rows = rows.filter((s) => FIELD[key].get(s) != null);
    if (missing) steps.push(`Left out ${missing} with no ${FIELD[key].label} in the app${key === 'price' ? ' (not sold in shops)' : ''}.`);
    rows.sort((a, b) => dir * (FIELD[key].get(a) - FIELD[key].get(b)) || (key === 'size' ? b.cargo - a.cargo : 0) || a.name.localeCompare(b.name));
    steps.push(`Sorted by ${FIELD[key].label}, ${dir < 0 ? 'highest' : 'lowest'} first.`);
    if (!rows.length) {
      const what = [...roles.map((r) => r[2]), solo && 'solo'].filter(Boolean).join(' ');
      return done(`No ${what ? what + ' ' : ''}${noun.replace(/s$/, '')} in the app matches${lim.length ? ' ' + list(lim.map((c) => `${FIELD[c.field].label} ${OPW[c.op]} ${n0(c.v)}${FIELD[c.field].unit}`)) : ''}.`, steps, null);
    }
    // Show what was sorted on, plus anything that was filtered on.
    const shown = [key, ...lim.map((c) => c.field).filter((f) => f !== key)];
    const top = rows.slice(0, 5);
    const SUPER = { dps: ['Least firepower', 'Most firepower'], price: ['Cheapest', 'Most expensive'], cargo: ['Least cargo', 'Most cargo'], scm: ['Slowest', 'Fastest'], hp: ['Weakest hull', 'Toughest'], crew: ['Fewest crew', 'Most crew'], size: ['Smallest', 'Biggest'] };
    const best = SUPER[key][dir < 0 ? 1 : 0];
    const filtered = roles.length || lim.length || solo;
    const head = rows.length === 1 ? 'Only one matches:' : filtered ? `${n0(rows.length)} match. ${best}:` : `${best} in the app:`;
    return done(`${head} ${list(top.map((s) => `<b>${esc(s.name)}</b> (${shown.map((f) => val(f, s)).join(', ')})`))}${rows.length > 5 ? `, and ${n0(rows.length - 5)} more` : ''}.`, steps, shipItem(top[0].name), key === 'price' ? 'buy' : 'specs');
  }

  // Two or more named things side by side: "cutlass black vs freelancer", "is the arrow faster than the gladius".
  const DIMS = [
    ['price', /\b(cheap\w*|price\w*|costs?|costly|expensive|afford\w*|pricier)\b/],
    ['scm', /\b(fast\w*|speed\w*|quick\w*|slow\w*)\b/],
    ['cargo', /\b(cargo|carr(y|ies)|haul\w*|scu|holds?)\b/],
    ['hp', /\b(tough\w*|hp|hull|strong\w*|durab\w*|tank\w*|surviv\w*|health)\b/],
    ['size', /\b(big\w*|larg\w*|small\w*|size)\b/],
    ['crew', /\bcrew\b/],
    ['dps', /\b(dps|damage|firepower|hits? harder)\b/],
  ];
  const KINDS_CMP = ['Ship', 'Component', 'Commodity'];
  function entities(q) {
    const t = q.toLowerCase().replace(/[?!]/g, ' ').replace(/^.*?\b(compare|comparison of|difference between|between)\b/, '')
      .replace(/^\s*(the )?(dps|damage|alpha|shields?|speed|prices?|stats|cargo|health)( of)?\b/, ' ')
      .replace(/\bwhich (one )?(has|is|does|gets|hits) (more|less|higher|better|bigger|stronger|the most)( \w+)?\b/, ' ');
    const segs = t.split(/\s*(?:,|\bvs\.?|\bversus\b|\bor\b|\band\b|\bthan\b|\bto\b|\bwith\b)\s*/).map((s) => s.trim()).filter(Boolean);
    // Candidates per part; "s2 quantum drives bolt" falls back to its last words ("bolt").
    const cands = [];
    for (const s of segs) {
      const words = s.replace(/\b(which|is|are|the|a|an|better|best|worse|more|less|cheaper|faster|slower|bigger|smaller|tougher|stronger|expensive|costs?|one|should|get|buy|pick|choose|go|for|sells?|worth|has|have|does|do|what|whats)\b/g, ' ').replace(/(?<!\b(mk|mark)\s+)\bi\b(?!\s+(cannon|repeater|gatling|scattergun|mining|quantum|cooler|shield|power|laser|missile|torpedo|mass|driver|ballistic|neutron|distortion|tachyon|plasma|rifle|pistol|mr|ms))/g, ' ').trim().split(/\s+/).filter(Boolean);
      const sx = s.replace(/^(the|a|an)\s+/, '');
      let found = Search.query(sx, 12).filter((h) => KINDS_CMP.includes(h.kind) && plain(h.name) === plain(sx));
      for (let k = 0; k < words.length && !found.length; k++) found = Search.query(words.slice(k).join(' '), 12).filter((h) => KINDS_CMP.includes(h.kind) && h.s >= 150);
      // short ship names ("constellation andromeda") and families ("cutlass" = the Black)
      const sh = (!found.length || found[0].kind === 'Ship') && findShip(' ' + s + ' ');
      if (sh && !found.length) found = [{ ...shipItem(sh.name), s: 200 }];
      else if (sh && found.some((h) => h.kind === 'Ship' && h.name === sh.name)) found = [found.find((h) => h.name === sh.name), ...found.filter((h) => h.name !== sh.name)];
      if (found.length) cands.push(found);
    }
    // The kind most parts agree on ("Atlas" is a ship and a quantum drive; next to "Bolt" it's the drive).
    const count = (k) => cands.filter((c) => c.some((h) => h.kind === k)).length;
    const kind = [...KINDS_CMP].sort((a, b) => count(b) - count(a) || (cands[0] && cands[0][0].kind === b) - (cands[0] && cands[0][0].kind === a))[0];
    const out = [];
    for (const c of cands) { const h = c.find((x) => x.kind === kind); if (h && !out.some((o) => o.name === h.name)) out.push(h); }
    return out;
  }
  function compare(q) {
    const t = q.toLowerCase();
    if (!/\b(vs\.?|versus|compar\w*|difference|better|than|or)\b/.test(t)) return null;
    let ents = entities(q);
    if (ents.length < 2) return null;
    const kind = ents[0].kind;
    ents = ents.filter((e) => e.kind === kind).slice(0, 4);
    if (ents.length < 2) return null;
    const dims = DIMS.filter(([, re]) => re.test(t)).map(([d]) => d);
    if (kind === 'Ship') return compareShips(ents, dims);
    if (kind === 'Commodity') return compareCommodities(ents, t);
    return compareParts(ents);
  }
  function compareShips(ents, dims) {
    const all = shipRows();
    const rows = ents.map((e) => all.find((s) => s.name === e.name)).filter(Boolean);
    if (rows.length < 2) return null;
    const steps = [`Found ${list(rows.map((s) => s.name))} in the ship data.`];
    const verdict = (f) => {
      const have = rows.filter((s) => FIELD[f].get(s) != null);
      const lack = rows.filter((s) => FIELD[f].get(s) == null);
      if (have.length < 2) return `The app has no ${FIELD[f].label} for ${list(lack.map((s) => `the <b>${esc(s.name)}</b>`))}.`;
      const lowWins = f === 'price';
      const best = [...have].sort((a, b) => (lowWins ? 1 : -1) * (FIELD[f].get(a) - FIELD[f].get(b)))[0];
      const rest = have.filter((s) => s !== best);
      const word = { price: 'is cheaper', scm: 'is faster', cargo: 'carries more', hp: 'is tougher', size: 'is bigger', crew: 'needs more crew', dps: 'has more stock DPS' }[f];
      const same = rest.every((s) => FIELD[f].get(s) === FIELD[f].get(best));
      steps.push(`Compared ${FIELD[f].label}: ${have.map((s) => `${s.name} ${val(f, s)}`).join(' vs ')}.`);
      if (same) return `The ${list(have.map((x) => esc(x.name)))} are the same on ${FIELD[f].label} (${val(f, best)}).`;
      const other = rest[0], d = Math.abs(FIELD[f].get(best) - FIELD[f].get(other));
      let s = `The <b>${esc(best.name)}</b> ${word}${rows.length === 2 ? '' : ' than the rest'}: ${[best, ...rest].map((x) => `${val(f, x)} (${esc(x.name)})`).join(' vs ')}`;
      if (rows.length === 2) s += f === 'size' || f === 'crew' ? '' : f === 'dps' ? `, ${n0(d)} more` : `, ${n0(d)}${FIELD[f].unit} ${f === 'price' ? 'less' : 'more'} (${pct(FIELD[f].get(best), FIELD[f].get(other))}%)`;
      if (f === 'scm' && have.every((x) => x.top)) s += `; top speed ${[best, ...rest].map((x) => n0(x.top) + ' m/s').join(' vs ')}`;
      if (lack.length) s += `; no ${FIELD[f].label} in the app for ${list(lack.map((x) => esc(x.name)))}`;
      return s + '.';
    };
    if (dims.length) return done(dims.map(verdict).join(' '), steps, shipItem(rows[0].name), dims[0] === 'price' ? 'buy' : 'specs');
    // A general comparison: the key numbers, then who wins what.
    const line = (s) => `<b>${esc(s.name)}</b>: ${esc(s.role || s.career)}, ${['price', 'cargo', 'crew', 'hp', 'scm'].map((f) => val(f, s)).join(', ')}`;
    const wins = ['price', 'cargo', 'scm', 'hp'].map((f) => {
      const have = rows.filter((s) => FIELD[f].get(s) != null);
      if (have.length < 2) return null;
      const best = [...have].sort((a, b) => (f === 'price' ? 1 : -1) * (FIELD[f].get(a) - FIELD[f].get(b)))[0];
      if (have.every((s) => FIELD[f].get(s) === FIELD[f].get(best))) return null;
      return `${{ price: 'Cheaper', cargo: 'More cargo', scm: 'Faster', hp: 'Tougher' }[f]}: <b>${esc(best.name)}</b>`;
    }).filter(Boolean);
    steps.push('Compared price, cargo, crew, hull and speed.');
    const roles = [...new Set(rows.map((s) => s.role))];
    const tail = roles.length > 1 ? ' They are built for different jobs, so the better one depends on what you’ll use it for.' : '';
    return done(`${rows.map(line).join('<br>')}<br>${wins.length ? wins.join(' · ') + '.' : 'They are even on the numbers the app has.'}${tail}`, steps, shipItem(rows[0].name));
  }
  function compareCommodities(ents, t) {
    const rows = ents.map((e) => ({ e, name: e.name, ...comPrices(e.go[2].com) }));
    const steps = [`Found ${list(rows.map((r) => r.name))} in the trade data.`];
    const buying = /\b(buy|cheap\w*|cost)\b/.test(t) && !/\bsell/.test(t);
    const get = (r) => (buying ? r.buys[0] : r.sells[0]);
    const have = rows.filter(get);
    steps.push(`Took the ${buying ? 'cheapest buy' : 'best sell'} price for each: ${rows.map((r) => `${r.name} ${get(r) ? n0(get(r).price) : 'none'}`).join(', ')}.`);
    if (have.length < 2) return done(`The app only has ${buying ? 'buy' : 'sell'} prices for ${have.length ? esc(have[0].name) : 'none of them'}.`, steps, have[0] ? have[0].e : ents[0]);
    have.sort((a, b) => (buying ? 1 : -1) * (get(a).price - get(b).price));
    const [w, o] = have;
    return done(`<b>${esc(w.name)}</b> is ${buying ? 'cheaper to buy' : 'worth more'}: ${n0(get(w).price)} aUEC/SCU at ${esc(get(w).where)}, against ${n0(get(o).price)} for ${esc(o.name)} (${pct(get(w).price, get(o).price)}% ${buying ? 'less' : 'more'}).`, steps, w.e, buying ? 'buy' : 'sell');
  }
  function compareParts(ents) {
    const P = SC_PARTS;
    const rows = ents.map((e) => ({ e, p: P.parts[e.go[2].part] }));
    const price = (p) => ((p[8] || []).length ? Math.min(...p[8].map((x) => x[1])) : null);
    const steps = [`Found ${list(rows.map((r) => r.p[0]))} in the component data.`];
    const line = (r) => `<b>${esc(r.p[0])}</b>: ${[r.p[3] != null && 'S' + r.p[3], r.p[4] && 'grade ' + r.p[4], r.p[5]].filter(Boolean).map(esc).join(', ')}, ${price(r.p) != null ? n0(price(r.p)) + ' aUEC' : 'not sold in shops'}`;
    // Stats both have, side by side.
    const keys = (rows[0].p[7] || []).map(([k]) => k).filter((k) => rows.every((r) => (r.p[7] || []).some(([x]) => x === k))).slice(0, 5);
    const stat = (r, k) => (r.p[7].find(([x]) => x === k) || [])[1];
    if (keys.length) steps.push(`Lined up the stats they share: ${keys.join(', ')}.`);
    const priced = rows.filter((r) => price(r.p) != null).sort((a, b) => price(a.p) - price(b.p));
    return done(`${rows.map(line).join('<br>')}${keys.length ? '<br>' + keys.map((k) => `${esc(k)}: ${rows.map((r) => esc(stat(r, k))).join(' vs ')}`).join(' · ') : ''}${priced.length > 1 ? `<br>Cheaper: <b>${esc(priced[0].p[0])}</b>.` : ''}`, steps, priced[0] ? priced[0].e : rows[0].e);
  }

  // Sums: "25*4", "(3 + 4) x 2".
  function arithmetic(q) {
    let s = q.toLowerCase().replace(/^\s*(what is|whats|what’s|how much is|calculate|calc|compute|work out)\s+/, '').replace(/[?=]/g, '').trim();
    s = s.replace(/\bdivided by\b|\bover\b/g, '/').replace(/\b(times|multiplied by)\b/g, '*').replace(/\bplus\b/g, '+').replace(/\bminus\b/g, '-')
      .replace(/(\d+(?:\.\d+)?)\s*(m|mil|million)\b/g, (m, a) => String(a * 1e6)).replace(/(\d+(?:\.\d+)?)\s*(b|bil|billion)\b/g, (m, a) => String(a * 1e9));
    s = s.replace(/(\d),(?=\d{3}\b)/g, '$1').replace(/(\d+(?:\.\d+)?)\s*k\b/g, (m, a) => String(a * 1e3)).replace(/(\d)\s*[x×]\s*(?=[\d(])/g, '$1*').replace(/÷/g, '/');
    // "15% of 2 million", "20 percent of 64000"
    const pc = s.match(/^(\d+(?:\.\d+)?)\s*(?:%|percent|per cent)\s*of\s*(\d+(?:\.\d+)?)$/);
    if (pc) {
      const v = (pc[1] * pc[2]) / 100;
      return { html: `${esc(pc[1])}% of ${(+pc[2]).toLocaleString('en-US')} = <b>${(+v.toFixed(4)).toLocaleString('en-US', { maximumFractionDigits: 4 })}</b>`, intent: 'math', by: 'words', others: [] };
    }
    if (!/^[\d\s+\-*/().^%]+$/.test(s) || !/\d\s*[+\-*/^%]\s*[\d(]|\)\s*[+\-*/]/.test(s)) return null;
    const toks = s.match(/\d+(?:\.\d+)?|[+\-*/()^%]/g);
    let i = 0;
    const peek = () => toks[i], next = () => toks[i++];
    const atom = () => { const x = next(); if (x === '(') { const v = expr(); next(); return v; } if (x === '-') return -atom(); return parseFloat(x); };
    const pow = () => { let v = atom(); while (peek() === '^') { next(); v = v ** atom(); } return v; };
    const term = () => { let v = pow(); while (['*', '/', '%'].includes(peek())) { const o = next(), b = pow(); v = o === '*' ? v * b : o === '/' ? v / b : v % b; } return v; };
    const expr = () => { let v = term(); while (['+', '-'].includes(peek())) { const o = next(), b = term(); v = o === '+' ? v + b : v - b; } return v; };
    let v;
    try { v = expr(); } catch { return null; }
    if (i !== toks.length || !isFinite(v)) return null;
    const out = Number.isInteger(v) ? v.toLocaleString('en-US') : (+v.toFixed(4)).toLocaleString('en-US', { maximumFractionDigits: 4 });
    return { html: `${esc(s.replace(/\*/g, ' × ').replace(/\//g, ' ÷ ').replace(/\s+/g, ' '))} = <b>${out}</b>`, intent: 'math', by: 'words', others: [] };
  }

  // Trading sums: "how much would 100 scu of laranite sell for", "profit on gold with a cutlass black",
  // "most profitable commodity".
  function commodityIn(text) {
    // A commodity's own name in the question ("recycled material composite", "saldynium (ore)",
    // "ship ammunition - size 1"); the longest name wins, then the name without its "(Ore)" / "- Size 1".
    const p = ' ' + plain(String(text).replace(/\bs(\d+)\b/g, 'size $1')) + ' ';
    let best = null;
    for (const c of Object.values(tradeData().c)) {
      const full = plain(c[0]), short = plain(c[0].replace(/\s*\([^)]*\)\s*|\s+-\s+.*$/g, ' '));
      for (const [n, rank] of [[full, 1], [short, 0]]) if (n.length >= 3 && p.includes(' ' + n + ' ') && (!best || n.length > best.len || (n.length === best.len && rank > best.rank))) best = { name: c[0], len: n.length, rank };
    }
    if (best) { const h = Search.query(best.name, 8).find((x) => x.kind === 'Commodity' && x.name === best.name); if (h) return h; }
    const topic = topicText(text.replace(/\b(profit\w*|margins?|make|money|making|earn\w*|worth|hauling|trading|trade|routes?|arbitrage|if|then|run|ships?|would|sells?|buys?)\b/g, ' '), 'sell');
    return topic ? Search.query(topic, 10).find((h) => h.kind === 'Commodity' && h.s >= 100) : null;
  }
  // "with a cutlass black", "in my C2": the ship whose hold sets the load, and the words naming it.
  function shipIn(text) {
    const re = /\b(?:with|in|using|aboard|fill(?:ing)?)\s+(?:a|an|my|the|one)?\s*(.+?)(?=\s+(?:and|if|how|to|from|at|with|in)\b|$)/g;
    let m;
    while ((m = re.exec(text))) {
      const h = Search.query(m[1], 5).find((x) => x.kind === 'Ship' && x.s >= 150);
      if (h) return { ship: shipRows().find((s) => s.name === h.name), seg: m[0] };
    }
    return null;
  }
  // Blueprints and reputation (Blueprints tab data, window.BP):
  //   "what blueprints do I get from Headhunters rep", "blueprints from CFP at Jr. Contractor",
  //   "what rank do I need for the Greatsword blueprint", "who gives the Arden helmet blueprint",
  //   "how much rep is Veteran Contractor with Headhunters".
  const BP_WORDS = /\b(blue ?prints?|bps?|unlocks?|unlocked|rewards?)\b/;
  const REP_WORDS = /(?<![-\w])(rep|reputation|rank|ranks|standing|tier|level)(?![-\w])/; // not "REP-VS"
  function factionIn(t) {
    if (!window.BP) return null;
    const words = BP.norm(t).split(' ');
    // Longest run of words that names a faction or contractor.
    for (let n = Math.min(5, words.length); n >= 1; n--) {
      for (let i = 0; i + n <= words.length; i++) {
        const w = words.slice(i, i + n).join(' ');
        if (n === 1 && (w.length < 3 || /^(the|for|get|rep|rank|from|with|what|who|how|can|you|and|bp|bps|blueprint|blueprints|contractor|contractors|mission|missions|guild|security|club)$/.test(w))) continue;
        const f = BP.faction(w);
        // a word inside a longer one ("tractor" in "contractor") names nobody
        const names = f ? [f, ...(BP.D.factions[f].contractors || [])].map(BP.norm).join(' | ') : '';
        if (f && n === 1 && names.includes(w) && !new RegExp('(^| )' + w + '(s|es)?( |$)').test(names)) continue;
        if (f) return { f, seg: w };
      }
    }
    return null;
  }
  function rankIn(t, fac) {
    const all = new Map();
    for (const [name, f] of Object.entries(BP.D.factions)) if (!fac || name === fac) for (const l of Object.values(f.ladders)) for (const r of l) all.set(BP.norm(r[1]), r[1]);
    // Short forms people say: "at veteran", "elite", "senior", "jr", "head rank".
    for (const [k, v] of [...all]) {
      const s = k.replace(/ contractor$/, '');
      if (s !== k && s.length >= 2) all.set(s === 'head' ? 'at head' : s, v);
      if (s === 'sr') all.set('senior', v);
      if (s === 'jr') all.set('junior', v);
    }
    let nt = ' ' + BP.norm(t) + ' ';
    if (fac) nt = nt.replace(' ' + BP.norm(fac) + ' ', ' ');
    const hit = [...all.keys()].sort((a, b) => b.length - a.length).find((k) => nt.includes(' ' + k + ' ') && (k !== 'contractor' || /\b(at|rank|reach|reached|as a|as|be|is|for) contractor\b|\bcontractor (with|at|for|in)\b/.test(nt)));
    return hit ? all.get(hit) : null;
  }
  function blueprintIn(t) {
    const rest = BP.norm(t).replace(/\b(what|which|who|how|do|does|i|we|you|need|get|gets|give|gives|unlock|unlocks|the|a|an|for|to|of|is|rank|rep|reputation|blueprints?|bps?|mission|missions|from|can|where|find|earn|reward)\b/g, ' ').replace(/\s+/g, ' ').trim();
    if (rest.length < 3) return null;
    const h = Search.query(rest, 10).find((x) => x.kind === 'Blueprint' && x.s >= 120);
    return (h && BP.find(h.name)) || null;
  }
  function blueprintRep(q) {
    if (!window.BP || !BP.all.length) return null;
    const t = ' ' + q.toLowerCase().replace(/[?!.]/g, ' ') + ' ';
    const bpQ = BP_WORDS.test(t) || (/\bwhat (can|could|do|will) (i|we|you) (earn|get|unlock|win) (from|with|by working for)\b/.test(t) && !!factionIn(t)), repQ = REP_WORDS.test(t), whoQ = /\bwho (gives|has|offers|pays)\b|\bhow (do|can) (i|we|you) (get|unlock|earn)\b|\bwhere (do|can) (i|we|you) get\b/.test(t);
    if (!bpQ && !repQ && !whoQ) return null;
    // "where do i get a spyglass": a part, ship or commodity you can buy wins over its blueprint
    if (!bpQ && !repQ) {
      // a part or item the shops sell, named whole ("where can i get the Hofstede-S2 Mining Laser")
      const pq = ' ' + plain(q) + ' ', inm = itemNamed(q);
      if ((window.SC_PARTS && SC_PARTS.parts.some((p) => p[0].includes(' ') && p[8] && p[8].length && pq.includes(' ' + plain(p[0]) + ' '))) || (inm && SC_ITEMS.i[inm.i][5].length)) return null;
      const topic = topicText(q, 'buy');
      const top = topic ? Search.query(topic, 6).filter((h) => h.s >= 150) : [];
      if (top.some((h) => h.s >= top[0].s && (['Component', 'Ship', 'Commodity'].includes(h.kind) || (h.kind === 'Item' && SC_ITEMS.i[h.go[2].item][5].length)))) return null;
    }
    const steps = [`Blueprint data: ${esc((BP.D.sources || []).join(' and '))}, cross-checked.`];
    // a contractor's name inside a blueprint's own name ("G-2 Helmet Covalex Edition") isn't the contractor
    const pt0 = ' ' + plain(t) + ' ';
    const bpIn = window.SC_CRAFT ? SC_CRAFT.blueprints.map((b) => plain(b[0])).filter((n) => n.includes(' ') && pt0.includes(' ' + n + ' ')).sort((a, b) => b.length - a.length)[0] : null;
    const fx = factionIn(bpIn ? pt0.replace(' ' + bpIn + ' ', ' ~ ') : t);
    const rank = rankIn(t, fx && fx.f);
    const repTxt = (rep) => (rep == null ? 'rep not known' : rep === 0 ? 'no rep needed' : `${n0(rep)} rep`);

    // "how much rep is Veteran Contractor (with Headhunters)"
    if (rank && /\b(how much|how many|what) (rep|reputation)\b|\brep (is|for|to reach|needed for|do i need for)\b/.test(t) && !bpQ) {
      const facs = Object.entries(BP.D.factions).filter(([n, f]) => (!fx || n === fx.f) && Object.values(f.ladders).some((l) => l.some((r) => r[1] === rank && r[2] != null)));
      if (facs.length) {
        const rep = BP.rankRep(facs[0][0], rank);
        const same = facs.every(([n]) => BP.rankRep(n, rank) === rep);
        steps.push(`Looked up ${esc(rank)} in ${fx ? esc(fx.f) + '’s' : 'every contractor’s'} rank ladder.`);
        const f0 = fx ? fx.f : facs[0][0];
        const lad = Object.values(BP.D.factions[f0].ladders).find((l) => l.some((r) => r[1] === rank)) || [];
        return done(`<b>${esc(rank)}</b> takes <b>${n0(rep)} reputation</b>${fx ? ` with ${esc(fx.f)}` : same && facs.length > 1 ? ` with every contractor that uses it (${facs.length})` : ` with ${esc(f0)}`}.` +
          (lad.length > 1 ? ` The ladder: ${lad.map((r) => `${esc(r[1])} ${r[2] == null ? '(?)' : `(${n0(r[2])})`}`).join(' → ')}.` : ''),
          steps, { kind: 'Contractor', name: f0, go: ['go', 'blueprints', { faction: f0 }], alt: [] }, 'about');
      }
    }

    // A blueprint named: who gives it and the rank needed.
    const named = !fx || whoQ || /\b(rank|rep|reputation) (do i|is|does it|needed|required|for)\b|\bneed for\b/.test(t) ? blueprintIn(t.replace(fx ? fx.seg : '\0', ' ')) : null;
    if (named && (bpQ || repQ || whoQ)) {
      const rs = BP.routes(named);
      const hit = { kind: 'Blueprint', name: named.n, go: ['go', 'blueprints', { bp: named.n }], alt: [] };
      steps.push(`Found the blueprint: ${esc(named.n)}.`);
      const how = BP.howText(named);
      if (how) return done(`<b>${esc(named.n)}</b>: ${esc(how)}`, steps, hit, 'craft');
      steps.push(`${named.m.length} mission${named.m.length === 1 ? '' : 's'} pay it out, from ${rs.length} contractor${rs.length === 1 ? '' : 's'}; for each, the mission with the lowest rank.`);
      const r0 = rs[0], ex = r0.easiest;
      let html = `<b>${esc(named.n)}</b> comes from ${named.m.length} mission${named.m.length === 1 ? '' : 's'}. Easiest: <b>${esc(r0.faction)}</b> at <b>${esc(r0.rank)}</b> (${repTxt(r0.rep)}), for example “${esc(ex.t)}”${ex.sys.length ? ` in ${esc(ex.sys.join(', '))}` : ''}${ex.il ? ' (illegal)' : ''}.`;
      if (rs.length > 1) html += ` Also from ${list(rs.slice(1, 5).map((r) => `${esc(r.faction)} at ${esc(r.rank)} (${repTxt(r.rep)})`))}${rs.length > 5 ? ` and ${rs.length - 5} more` : ''}.`;
      return done(html, steps, hit, 'craft');
    }

    // A contractor named: what their rep opens up, by rank.
    if (fx && (bpQ || repQ)) {
      const tiers = BP.unlocks(fx.f);
      const hit = { kind: 'Contractor', name: fx.f, go: ['go', 'blueprints', { faction: fx.f }], alt: [] };
      steps.push(`Matched “${esc(fx.seg)}” to ${esc(fx.f)}.`);
      if (!tiers.length) return done(`No mission from <b>${esc(fx.f)}</b> pays out a blueprint in the app’s data.`, steps, hit, 'about');
      const total = tiers.reduce((s, x) => s + x.bps.length, 0);
      const names = (bps, n) => list(bps.slice(0, n).map((b) => esc(b.n))) + (bps.length > n ? ` and ${bps.length - n} more` : '');
      steps.push('Grouped each blueprint by the lowest rank any of their missions for it needs.');
      if (rank) {
        const cap = BP.rankRep(fx.f, rank);
        const upTo = tiers.filter((x) => x.rep != null && cap != null && x.rep <= cap);
        const at = tiers.find((x) => x.rank === rank);
        const n = upTo.reduce((s, x) => s + x.bps.length, 0);
        steps.push(`${esc(rank)} is ${repTxt(cap)}; counted every rank up to it.`);
        return done(`At <b>${esc(rank)}</b> with <b>${esc(fx.f)}</b> (${repTxt(cap)}) you can earn <b>${n} blueprint${n === 1 ? '' : 's'}</b> from their missions.` +
          (at ? ` New at that rank: ${names(at.bps, 8)}.` : ` No blueprint needs exactly ${esc(rank)}.`), steps, hit, 'about');
      }
      return done(`Missions from <b>${esc(fx.f)}</b> pay out <b>${total} blueprint${total === 1 ? '' : 's'}</b>. By the rank you need (the Blueprints tab lists them all):<ul>${tiers.map((x) => `<li><b>${esc(x.rank)}</b>${x.rank === 'No rank needed' ? '' : ` (${repTxt(x.rep)})`}:${names(x.bps, 6)}</li>`).join('')}</ul>`, steps, hit, 'about');
    }
    return null;
  }

  // Best trade runs: "what's the best commodity run", "best commodity to buy and sell",
  // "best route for a C2 in Stanton with a 500k budget", "best legal run from Lorville".
  // The same planner as the Trade tab: every buy → sell pair, the load is the smallest of
  // the hold, the terminal's stock, their demand and the budget, ranked by profit per run.
  const RUN_WORDS = /\b(runs?|routes?|haul\w*|trad(?:e|es|ing)|cargo|commodit(?:y|ies)|goods|buy and sell|buy & sell|loop)\b/;
  const BEST_WORDS = /\b(best|most|top|good|great|highest|optimal|ideal|should|recommend\w*|profitable|money|worth|lucrative)\b/;
  function shipNamed(t) {
    const sh = shipIn(t);
    if (sh) return sh;
    const re = /\b(?:for|my|on)\s+(?:a|an|the|my)?\s*(.+?)(?=\s+(?:and|if|how|to|from|at|with|in|budget|under)\b|$)/g;
    let m;
    while ((m = re.exec(t))) {
      const h = Search.query(m[1], 5).find((x) => x.kind === 'Ship' && x.s >= 150);
      if (h) return { ship: shipRows().find((s) => s.name === h.name), seg: m[0] };
    }
    return shipScan(t);
  }
  // Any ship name anywhere in the question ("the top run a ironclad can do"), longest
  // name first so "Ironclad Assault" wins over "Ironclad"; then one misspelt word
  // ("irnoclad") within a letter or two of a ship's name.
  const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const plain = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  function typoDist(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }
  const NOT_SHIPS = /^(best|most|top|trade|trades|trading|route|routes|commodity|commodities|profit|profitable|budget|system|systems|across|stanton|pyro|nyx|legal|illegal|cargo|should|haul|hauling|where|which|what|money|highest|between|cheapest)$/;
  function shipScan(t, exactOnly) {
    const text = ' ' + plain(t) + ' ';
    const rows = shipRows().filter((s) => s.name).slice().sort((a, b) => b.name.length - a.name.length);
    for (const s of rows) {
      const n = plain(s.name);
      if (n.length < 2) continue;
      const maker = plain(s.maker).split(' ')[0];
      // Only asked inside a trade-run question, so a ship's name there is the ship.
      const m = text.match(new RegExp(`(?:\\b(?:a|an|the|my|our)\\s+)?(?:${reEsc(maker)}\\s+)?\\b${reEsc(n)}\\b`));
      if (m) return { ship: s, seg: m[0] };
    }
    if (exactOnly) return null;
    const words = text.trim().split(' ').filter((w) => w.length >= 6 && !NOT_SHIPS.test(w));
    let best = null;
    for (const s of rows) {
      const first = plain(s.name).split(' ')[0];
      if (first.length < 6) continue;
      for (const w of words) {
        const dist = typoDist(w, first);
        // a family name alone ("cutlass"): the cheapest one sold is the usual pick
        const better = !best || dist < best.dist || (dist === best.dist && ((s.price ?? 1e15) - (best.ship.price ?? 1e15) || s.name.length - best.ship.name.length) < 0);
        if (dist <= (first.length >= 8 ? 2 : 1) && better) best = { ship: s, seg: w, dist };
      }
    }
    return best && { ship: best.ship, seg: best.seg };
  }
  // A ship named any way: the full name, a typo, or a short form ("m50", "idris",
  // "constellation andromeda", "c2 hercules"). A family name alone ("cutlass") is the
  // cheapest one sold, the usual pick.
  const SHIP_FILLER = /\b(what|whats|is|are|the|of|a|an|how|much|many|does|do|have|has|it|its|hp|stock|best|top|for|on|in|with|which|get|can|i|carry|carries|fitted|come|comes|fast|speed|quick|top speed|scm|hull|health|tough|crew|seats?|people|players|cargo|hold|scu|big|large|size|tell|me|about|show|price|cost|costs|buy|rent|where|there|one|ship|ships|vehicle|please|my|carry|haul)\b/g;
  function findShip(t, strip) {
    const sc = shipScan(t, true);
    if (sc) return sc.ship;
    const typo = () => (shipScan(t) || {}).ship || null; // "irnoclad": the closest spelling, last
    const rest = plain(strip ? t.replace(strip, ' ') : t).replace(SHIP_FILLER, ' ').replace(/\s+/g, ' ').trim();
    if (rest.length < 2) return typo();
    const words = rest.split(' ');
    for (let k = 0; k < words.length; k++) {
      const part = words.slice(k).join(' '), pw = part.split(' ');
      if (part.length < 2) break;
      // "ii" or "mk ii" alone (from "Ignite II Missile") names no ship
      if (!pw.some((w) => w.length >= 3 && !/^(mk|ii|iii|iv|vi|vii|viii|ix|xi|xii)$/.test(w)) && !/\d/.test(part)) continue;
      const fam = Search.query(part, 12).filter((h) => h.kind === 'Ship').map((h) => shipRows().find((x) => x.name === h.name)).filter(Boolean)
        .filter((x) => { const nw = plain(x.name).split(' '); return pw.every((w) => nw.includes(w) || (w.length >= 3 && nw.some((n) => n.startsWith(w)))); });
      if (!fam.length) continue;
      const exact = fam.find((x) => plain(x.name) === part);
      if (exact) return exact;
      const same = fam.filter((x) => plain(x.name).split(' ')[0] === pw[0]);
      return same.length > 1 ? [...same].sort((a, b) => (a.price ?? 1e15) - (b.price ?? 1e15) || a.name.length - b.name.length)[0] : fam[0];
    }
    return typo();
  }
  function tradeRuns(q) {
    let t = ' ' + q.toLowerCase().replace(/[?!]/g, ' ').replace(/\s+/g, ' ') + ' ';
    const what = /\bwhat (?:should|can|do|could) (?:i|we) (?:haul|trade|carry|buy and sell|buy to sell)\b|\bwhat to (?:haul|trade)\b|\bwhat (?:should|can|could) (?:my|a|an|the|our) [a-z0-9 ]{2,40}? (?:haul|trade)\b/.test(t);
    if (!what && !(RUN_WORDS.test(t) && BEST_WORDS.test(t))) return null;
    // Ship questions ("best cargo ship under 2m") belong to the ship filter.
    if (/\b(ships?|vessels?|haulers?|freighters?)\b/.test(t) && !/\b(runs?|routes?|commodit\w*|buy and sell|haul\b)/.test(t)) return null;
    const d = tradeData(), steps = [];
    const terms = d.t, now = Date.now() / 1000;

    // What the run is limited by.
    let sh = shipNamed(t);
    // "best mercury run": the commodity named in full beats a ship it only starts
    if (sh && sh.ship) { const c = commodityIn(q); if (c && plain(sh.ship.name).length > plain(c.name).length && plain(c.name).includes(plain(sh.seg || '').trim() || '\0') && !t.includes(' ' + plain(sh.ship.name) + ' ')) sh = null; }
    if (sh) t = t.replace(sh.seg, ' ');
    const qm = t.match(/(\d[\d,.]*)\s*(k)?\s*scu\b/);
    if (qm) t = t.replace(qm[0], ' ');
    const bm = t.match(/\bbudget(?: of| is)?\s+(?:of\s+)?(\d[\d,.]*)\s*(k|m|mil|million|b)?\b/) || t.match(/(\d[\d,.]*)\s*(k|m|mil|million|b)?\s*(?:auec|uec|credits|budget)\b/)
      || t.match(/\b(?:have|got|with|only|under)\s+(\d[\d,.]*)\s*(k|m|mil|million|b)\b/);
    if (bm) t = t.replace(bm[0], ' ');
    const budget = bm ? num(bm[1], bm[2]) : 0;
    let opt = {};
    try { opt = JSON.parse(localStorage.getItem('trade.opt') || '{}') || {}; } catch {}
    let cargo, holdNote;
    if (qm) { cargo = num(qm[1], qm[2]); holdNote = `${n0(cargo)} SCU of cargo`; }
    else if (sh && sh.ship) {
      cargo = sh.ship.cargo;
      if (!cargo) return done(`The <b>${esc(sh.ship.name)}</b> has no cargo hold in the app’s data, so it can’t run cargo.`, [`Looked up the ${esc(sh.ship.name)}: 0 SCU.`], shipItem(sh.ship.name), 'specs');
      holdNote = `the ${esc(sh.ship.name)}’s ${n0(cargo)} SCU hold`;
    } else {
      cargo = Number(opt.scu) || 46;
      holdNote = `${n0(cargo)} SCU (${opt.ship ? 'your Trade tab ship, the ' + esc(opt.ship) : 'a Cutlass Black, the Trade tab’s default'}; name a ship or an SCU amount to change it)`;
    }
    steps.push(`Hold: ${holdNote}.`);
    if (budget) steps.push(`Budget: ${n0(budget)} aUEC, so the load can’t cost more than that.`);

    // Where: a system, a start and an end ("from Lorville to Area 18").
    const systems = [...new Set(Object.values(terms).map((x) => x[2]).filter(Boolean))];
    const placeOf = (words) => {
      const w = words.trim().replace(/^(the|a)\s+/, '');
      if (!w) return null;
      const sys = systems.find((s) => s.toLowerCase() === w);
      if (sys) return { label: sys, ok: (x) => x[2] === sys };
      const ids = Object.keys(terms).filter((id) => terms[id].slice(0, 2).concat(terms[id][5] || '').some((v) => String(v).toLowerCase().includes(w)));
      return ids.length ? { label: words.trim().replace(/\b\w/g, (c) => c.toUpperCase()), ok: (x, id) => ids.includes(String(id)) } : null;
    };
    const fm = t.match(/\b(?:from|starting (?:at|in|from)|leaving)\s+(.+?)(?=\s+(?:to|with|in|for|and|using|under|budget)\b|\s*$)/);
    const tm = t.match(/\b(?:to|into|ending (?:at|in))\s+(?!buy|sell|do|run|haul|trade|make|carry)(.+?)(?=\s+(?:from|with|in|for|and|using|under|budget)\b|\s*$)/);
    const from = fm && placeOf(fm[1]), to = tm && placeOf(tm[1]);
    if (fm) t = t.replace(fm[0], ' ');
    if (tm && to) t = t.replace(tm[0], ' ');
    const sysWord = systems.find((s) => new RegExp('\\b' + s.toLowerCase() + '\\b').test(t));
    const cross = /\b(across|between|cross|any|multiple|different|other) (?:the )?systems?\b|\bcross-system\b|\binter-?system\b/.test(t);
    let oneSys = !cross && !(from && to);
    const legalOnly = /\b(legal|no illegal|without illegal|clean|lawful)\b/.test(t) && !/\billegal only\b/.test(t);
    if (from) steps.push(`Buying only at ${esc(from.label)}.`);
    if (to) steps.push(`Selling only at ${esc(to.label)}.`);
    if (sysWord) steps.push(`Both ends in ${sysWord}.`);
    else if (oneSys) steps.push('Both ends in the same system (no jump), like the Trade tab’s default. Ask “across systems” to allow jumps.');
    if (legalOnly) steps.push('Legal cargo only.');

    // One commodity named? ("best run for laranite")
    const rest = t.replace(RUN_WORDS, ' ').replace(BEST_WORDS, ' ');
    const com = commodityIn(rest);
    const comId = com ? com.go[2].com : null;
    if (com) steps.push(`Only ${esc(com.name)}.`);

    const run = (maxAge) => {
      const buys = {}, sells = {};
      for (const r of d.p) {
        const [c, ti, buy, , stock, stockAvg, sell, , demand, demandAvg, , upd] = r;
        if (comId != null && c !== comId) continue;
        const info = d.c[c], term = terms[ti];
        if (!info || !term) continue;
        if (legalOnly && info[3] & 1) continue;
        if (maxAge && now - upd > maxAge) continue;
        if (sysWord && term[2] !== sysWord) continue;
        if (buy > 0 && (!from || from.ok(term, ti))) (buys[c] = buys[c] || []).push({ ti, term, price: buy, empty: isEmpty(r), scu: stock > 0 ? stock : stockAvg > 0 ? stockAvg : null });
        if (sell > 0 && (!to || to.ok(term, ti))) (sells[c] = sells[c] || []).push({ ti, term, price: sell, scu: demand > 0 ? demand : demandAvg > 0 ? demandAvg : null });
      }
      const out = [];
      let pairs = 0;
      for (const c of Object.keys(buys)) for (const a of buys[c]) for (const b of sells[c] || []) {
        if (a.ti === b.ti || (oneSys && a.term[2] !== b.term[2])) continue;
        const margin = b.price - a.price;
        if (margin <= 0) continue;
        pairs++;
        const caps = [['your hold', cargo], ['their stock', a.scu == null ? Infinity : a.scu], ['their demand', b.scu == null ? Infinity : b.scu], ['your budget', budget ? Math.floor(budget / a.price) : Infinity]];
        const [by, units] = caps.reduce((m, x) => (x[1] < m[1] ? x : m));
        if (units <= 0) continue;
        out.push({ c: +c, name: d.c[c][0], illegal: !!(d.c[c][3] & 1), a, b, margin, units, by, profit: units * margin, invest: units * a.price, unknown: a.scu == null || b.scu == null });
      }
      out.sort((x, y) => x.a.empty - y.a.empty || y.profit - x.profit);
      return { out, pairs };
    };
    let { out, pairs } = run(14 * 86400);
    if (!out.length) { ({ out, pairs } = run(0)); if (out.length) steps.push('Nothing reported in the last 14 days fits, so older prices are included.'); }
    else steps.push('Prices reported in the last 14 days only.');
    // One commodity with no run inside a system: allow a jump before giving up.
    if (!out.length && com && oneSys && !sysWord && !from && !to) {
      oneSys = false;
      ({ out, pairs } = run(0));
      if (out.length) steps.push('No run inside one system, so I allowed jumps between systems.');
    }
    const where = (x) => `${esc(x.term[0])} (${esc(x.term[5] && x.term[5] !== x.term[0] ? x.term[5] : x.term[1])}, ${esc(x.term[2])})`;
    if (!out.length && com) {
      // say why: it can't be bought (mined, looted), nobody buys it, or it never sells for more
      const pr = comPrices(comId), hit = { kind: 'Commodity', name: com.name, go: com.go, alt: [] };
      const b0 = pr.buys[0], s0 = pr.sells[0];
      const sellTxt = s0 ? `Best place to sell it: <b>${esc(s0.where)}</b> for ${n0(s0.price)} aUEC/SCU${pr.sells[1] ? `, then ${esc(pr.sells[1].where)} (${n0(pr.sells[1].price)})` : ''}.` : '';
      if (!b0 && s0) return done(`No terminal sells <b>${esc(com.name)}</b>, so there’s no buy-and-sell run for it: you ${window.SC_MINING && SC_MINING.ores.some((o) => plain(o.name) === plain(com.name.replace(/\s*\((ore|raw)\)\s*/i, ''))) ? 'mine it' : 'get it from missions, salvage or loot'} and sell it. ${sellTxt}`, steps.concat('Looked for terminals that sell it: none.'), hit, 'sell');
      if (b0 && !s0) return done(`No terminal in the app buys <b>${esc(com.name)}</b>, so there’s no run for it. Cheapest to buy: ${esc(b0.where)} (${n0(b0.price)} aUEC/SCU).`, steps, hit, 'sell');
      if (b0 && s0) return done(`<b>${esc(com.name)}</b> doesn’t sell for more than it costs anywhere in the app’s data${budget || qm ? ' with those limits' : ''}: cheapest buy ${n0(b0.price)} at ${esc(b0.where)}, best sell ${n0(s0.price)} at ${esc(s0.where)}. Prices move; the Trade tab shows them live.`, steps, hit, 'sell');
    }
    if (!out.length) return done(`I couldn’t find a profitable run${com ? ' for <b>' + esc(com.name) + '</b>' : ''} with those limits in the app’s trade data. Try fewer limits, or open the Trade tab’s route planner.`, steps, null, 'sell');

    steps.push(`Checked ${n0(pairs)} profitable buy → sell pairs${com ? '' : ` across ${new Set(out.map((r) => r.c)).size} commodities`}.`);
    steps.push('Load = the smallest of your hold, the terminal’s stock, the buyer’s demand and your budget. Profit = load × (sell − buy).');
    // Best run per commodity, like the Trade tab's "best run per commodity".
    const seen = new Set(), top = out.filter((r) => !seen.has(r.c) && seen.add(r.c));
    const best = top[0];
    const line = (r) => `buy <b>${esc(r.name)}</b>${r.illegal ? ' (illegal)' : ''} at ${where(r.a)} for ${n0(r.a.price)}, sell at ${where(r.b)} for ${n0(r.b.price)}`;
    let html = `Best run${com ? '' : ` for ${n0(cargo)} SCU`}: ${line(best)}: <b>+${n0(best.profit)} aUEC</b> for ${n0(best.units)} SCU (${n0(best.invest)} up front)`;
    html += best.by !== 'your hold' ? `; ${best.by} limits the load to ${n0(best.units)} SCU.` : '.';
    if (best.a.empty) html += ' The shop was out of stock when last reported, so check it has some before you fly.';
    else if (best.unknown) html += ' Stock or demand there hasn’t been reported, so check the terminal in game.';
    steps.push(`Best: ${n0(best.units)} SCU × ${n0(best.margin)} = ${n0(best.profit)} aUEC.`);
    const next = top.slice(1, 4);
    if (next.length) html += ` Next best: ${list(next.map((r) => `<b>${esc(r.name)}</b>${r.illegal ? ' (illegal)' : ''} +${n0(r.profit)} (${esc(r.a.term[0])} → ${esc(r.b.term[0])})`))}.`;
    if (best.illegal) {
      const legal = top.find((r) => !r.illegal);
      if (legal) html += ` Best legal run: ${line(legal)}: <b>+${n0(legal.profit)} aUEC</b>.`;
    }
    steps.push('Prices are reported by players to UEX; check the terminal before you buy.');
    return { ...done(html, steps, { kind: 'Commodity', name: best.name, go: ['go', 'trade', { com: best.c }], alt: [] }, 'sell'), others: top.slice(1, 6).map((r) => ({ kind: 'Commodity', name: r.name, go: ['go', 'trade', { com: r.c }], alt: [] })) };
  }

  function tradeMath(q) {
    const t = q.toLowerCase().replace(/[?!]/g, ' ').trim();
    const profit = /\b(profit\w*|margin|make money|money making|earn\w*|worth (hauling|trading)|trade routes?|arbitrage|most money|hauling)\b|\bhow much (?:can|could|would|will|do) (?:i|we) (?:make|earn|get)\b/.test(t);
    const qm = t.match(/(\d[\d,.]*)\s*(k)?\s*scu\b/);
    if (!profit && !qm) return null;
    // "cheapest ship with at least 100 scu" is a ship question.
    if (!profit && /\b(ships?|vessels?|haulers?|freighters?)\b/.test(t) && limits(t).length) return null;
    const sh = shipIn(t), ship = sh && sh.ship;
    const qty = qm ? num(qm[1], qm[2]) : ship ? ship.cargo : 0;
    const rest = (sh ? t.replace(sh.seg, ' ') : t).replace(/(\d[\d,.]*)\s*(k)?\s*scu\b/, ' ');
    const com = commodityIn(rest);
    const steps = [];
    if (ship) steps.push(`The <b>${esc(ship.name)}</b> carries ${n0(ship.cargo)} SCU${qm ? '' : ', so that is the load'}.`);
    if (qm && ship && qty > ship.cargo) steps.push(`${n0(qty)} SCU is more than one load; it takes ${Math.ceil(qty / ship.cargo)} trips.`);
    if (!com) {
      if (!profit) return null;
      // No commodity named: rank them all by profit per SCU.
      const d = tradeData(), rows = [];
      for (const id of Object.keys(d.c)) {
        const { buys, sells } = comPrices(+id);
        if (buys.length && sells.length && sells[0].price > buys[0].price) rows.push({ id: +id, name: d.c[id][0], illegal: d.c[id][3] & 1, b: buys[0], s: sells[0], m: sells[0].price - buys[0].price });
      }
      steps.unshift(`Checked every commodity that can be both bought and sold: ${rows.length} make a profit.`);
      rows.sort((a, b) => b.m - a.m);
      steps.push('For each: best sell price minus cheapest buy price, per SCU.');
      const top = rows.slice(0, 5);
      if (!top.length) return done('The trade data has no commodity that sells for more than it costs.', steps, null);
      const legal = rows.find((r) => !r.illegal);
      let html = `Most profit per SCU: ${list(top.map((r) => `<b>${esc(r.name)}</b>${r.illegal ? ' (illegal)' : ''} ${n0(r.m)}/SCU`))}.`;
      const best = top[0];
      html += ` Top pick: buy ${esc(best.name)} at ${esc(best.b.where)} for ${n0(best.b.price)}, sell at ${esc(best.s.where)} for ${n0(best.s.price)}.`;
      if (qty) { html += ` With ${n0(qty)} SCU that is about <b>${n0(best.m * qty)} aUEC</b>.`; steps.push(`${n0(best.m)} × ${n0(qty)} SCU = ${n0(best.m * qty)}.`); }
      if (best.illegal && legal && legal !== best) html += ` Best legal one: <b>${esc(legal.name)}</b> (${n0(legal.m)}/SCU).`;
      steps.push('Prices are the app’s last trade snapshot; stock and demand at each terminal can limit a run.');
      return done(html, steps, { kind: 'Commodity', name: best.name, go: ['go', 'trade', { com: best.id }], alt: [] }, 'sell');
    }
    const id = com.go[2].com, { buys, sells } = comPrices(id);
    steps.unshift(`Looked up ${esc(com.name)} in the trade data.`);
    const sellQ = /\b(sell\w*|worth|get for|fetch|value)\b/.test(t), buyQ = /\b(buy\w*|cost\w*|pay)\b/.test(t) && !sellQ;
    const stock = (r, word) => (r.scu && qty > r.scu ? ` That terminal ${word} only ${n0(r.scu)} SCU right now.` : '');
    // For a big load, the best terminal that can take all of it beats a better price that can't.
    const pick = (side, word) => {
      const best = side[0];
      if (!qty || !best.scu || best.scu >= qty) return best;
      const fits = side.find((r) => r.scu >= qty);
      if (!fits) return best;
      steps.push(`${best.where} has the best price but ${word} only ${n0(best.scu)} SCU; ${fits.where} ${word} ${n0(fits.scu)}, so I used that one.`);
      return fits;
    };
    if (profit) {
      if (!buys.length || !sells.length) return done(`The app has no ${!buys.length ? 'buy' : 'sell'} price for <b>${esc(com.name)}</b>, so I can’t work out a profit.${!buys.length && oreOf(com.name) ? ' It is mined, so the profit is the whole sell price.' : ''}`, steps, com, 'sell');
      const b = pick(buys, 'has'), s = pick(sells, 'wants'), m = s.price - b.price;
      steps.push(`Buy: ${n0(b.price)} at ${b.where}.`, `Sell: ${n0(s.price)} at ${s.where}.`, `Profit per SCU = ${n0(s.price)} − ${n0(b.price)} = ${n0(m)}.`);
      let html = m > 0 ? `<b>${esc(com.name)}</b>: buy at ${esc(b.where)} for ${n0(b.price)}, sell at ${esc(s.where)} for ${n0(s.price)}: <b>${n0(m)} aUEC profit per SCU</b>.`
        : `<b>${esc(com.name)}</b> doesn’t make a profit: the best sell price (${n0(s.price)}) is below the cheapest buy (${n0(b.price)}).`;
      if (m > 0 && qty) { html += ` For ${n0(qty)} SCU: about <b>${n0(m * qty)} aUEC</b> (you need ${n0(b.price * qty)} up front).`; steps.push(`${n0(m)} × ${n0(qty)} SCU = ${n0(m * qty)}.`); html += stock(b, 'has') + stock(s, 'wants'); }
      const sys = (w) => (w.match(/\(([^)]+)\)$/) || [])[1];
      if (m > 0 && sys(b.where) !== sys(s.where)) html += ' The two terminals are in different systems, so the run needs a jump.';
      return done(html, steps, com, 'sell');
    }
    if (!qty) return null;
    const side = buyQ ? buys : sells;
    if (!side.length) return done(`No terminal in the app ${buyQ ? 'sells' : 'buys'} <b>${esc(com.name)}</b>.`, steps, com, buyQ ? 'buy' : 'sell');
    const r = pick(side, buyQ ? 'has' : 'wants'), total = r.price * qty;
    steps.push(`${buyQ ? 'Buy' : 'Sell'} price: ${n0(r.price)} aUEC/SCU at ${r.where}.`, `${n0(r.price)} × ${n0(qty)} SCU = ${n0(total)}.`);
    return done(`${n0(qty)} SCU of <b>${esc(com.name)}</b> ${buyQ ? 'costs' : 'sells for'} about <b>${n0(total)} aUEC</b> at ${esc(r.where)} (${n0(r.price)} per SCU).${stock(r, buyQ ? 'has' : 'wants')}`, steps, com, buyQ ? 'buy' : 'sell');
  }

  // Shop sums: "how much are 3 cutlass blacks", "how many arrows can I buy with 5m", "can I afford a carrack with 20m".
  function priceOf(h) {
    if (h.kind === 'Ship') { const s = shipRows().find((x) => x.name === h.name); return s && s.price; }
    if (h.kind === 'Component') { const p = SC_PARTS.parts[h.go[2].part]; return (p[8] || []).length ? Math.min(...p[8].map((x) => x[1])) : null; }
    if (h.kind === 'Commodity') { const b = comPrices(h.go[2].com).buys; return b.length ? b[0].price : null; }
    if (h.kind === 'Item') { const r = SC_ITEMS.i[h.go[2].item]; return r && r[5].length ? r[5][0][1] : null; }
    return null;
  }
  const thing = (text) => { const ok = (h) => ['Ship', 'Component', 'Commodity', 'Item'].includes(h.kind), full = Search.query(String(text).trim(), 10).find((h) => ok(h) && h.s >= 1000); if (full) return full; const tp = topicText(text, 'buy'); return tp ? Search.query(tp, 10).find((h) => ['Ship', 'Component', 'Commodity', 'Item'].includes(h.kind) && h.s >= 100) : null; };
  function shopMath(q) {
    const t = q.toLowerCase().replace(/[?!]/g, ' ').trim();
    let m = t.match(/\bhow many\s+(.+?)\s+(?:can|could)\s+i\s+(?:buy|afford|get)\s*(?:with|for|on)?\s+(\d[\d,.]*)\s*(k|m|mil|million|b)?/)
      || t.match(/\b(?:can|could)\s+i\s+(?:afford|buy)\s+(?:a|an|the)?\s*(.+?)\s+(?:with|for|on)\s+(\d[\d,.]*)\s*(k|m|mil|million|b)?/);
    if (m) {
      const h = thing(m[1]), money = num(m[2], m[3]);
      if (!h) return null;
      const p = priceOf(h), steps = [`Budget: ${n0(money)} aUEC.`];
      if (!p) return done(`The app has no shop price for <b>${esc(h.name)}</b>.`, steps, h, 'buy');
      steps.push(`Cheapest price for the ${h.name}: ${n0(p)} aUEC.`, `${n0(money)} ÷ ${n0(p)} = ${(money / p).toFixed(2)}, rounded down.`);
      const n = Math.floor(money / p), left = money - n * p;
      const html = /how many/.test(t) ? `You can buy <b>${n0(n)}</b> × <b>${esc(h.name)}</b> with ${n0(money)} aUEC (${n0(p)} each), with ${n0(left)} left over.`
        : n >= 1 ? `Yes: the <b>${esc(h.name)}</b> costs ${n0(p)} aUEC, leaving you ${n0(money - p)}.` : `Not yet: the <b>${esc(h.name)}</b> costs ${n0(p)} aUEC, ${n0(p - money)} more than you have.`;
      return done(html, steps, h, 'buy');
    }
    if (!/\b(cost|costs|price|how much|auec|total|pay)\b/.test(t)) return null;
    // "how much do 4 cf-337s cost", "price of 10 ignite ii" — not a number inside a name ("350r", "Mark 2 Cannon")
    m = t.match(/(?:^|\b(?:how much (?:is|are|do|does|would|will|for|to buy)|cost of|price of|buy|buying|get|for|is|are))\s+(\d{1,4})(?:\s*[x×])?\s+(?:of\s+)?(?:the\s+)?([a-z0-9][a-z0-9' \-]+)/);
    if (!m || /^(scu|size|s\d|grade|crew|m\/s|k|m)\b/.test(m[2]) || +m[1] < 2) return null;
    const whole = thing(m[1] + ' ' + m[2]); // "890 jump" is the 890 Jump, not 890 jumps
    if (whole && (' ' + plain(whole.name) + ' ').includes(' ' + m[1] + ' ')) return null;
    const h = thing(m[2]);
    if (!h) return null;
    const n = +m[1], p = priceOf(h);
    const steps = [`Found the ${h.name}.`];
    if (!p) return done(`The app has no shop price for <b>${esc(h.name)}</b>.`, steps, h, 'buy');
    steps.push(`Cheapest price: ${n0(p)} aUEC.`, `${n} × ${n0(p)} = ${n0(n * p)}.`);
    return done(`${n} × <b>${esc(h.name)}</b> cost <b>${n0(n * p)} aUEC</b> (${n0(p)} each at the cheapest shop).`, steps, h, 'buy');
  }

  // Where Wikelo favors come from (asked with no item named).
  function favors() {
    const W = window.SC_WIKELO, f = W && W.items['wikelo-favor'];
    if (!f) return null;
    const from = (f.src || []).flatMap(([, l]) => l);
    const cost = W.trades.filter((t) => t.favors > 0).sort((a, b) => b.favors - a.favors);
    return {
      html: `Wikelo Favors are a reward${from.length ? ' from ' + list(from.map(esc)) : ''}. ${cost.length} trades in the app cost favors; the most is <b>${esc(cost[0].name)}</b> at ${n0(cost[0].favors)}.`,
      hit: { kind: 'Wikelo item', name: f.name, go: ['go', 'wikelo', { q: f.name }], alt: [] }, intent: 'wikelo', by: 'words', others: [],
    };
  }

  const HELP = 'Ask me about anything in the app: where to <b>buy</b> or <b>sell</b> something, where to <b>mine</b> an ore, how to <b>craft</b> a blueprint, a ship’s or part’s <b>stats</b>, or what <b>Wikelo</b> wants for a trade. I can also <b>compare</b> two things, <b>filter</b> ships (“fastest fighter”, “under 2m with 100+ SCU”) and do the <b>sums</b> (profit on a run, what you can afford). I only know what the app knows, and I work offline.';
  let ORIG = '';
  const SMALL = [
    [/\b(does|do|can|will) (the ai|you|it|this|the app|dead orbit|the assistant) (work|run) offline\b|\bdo you need (the )?internet\b|\bwithout (the )?internet\b/i, 'Yes: I answer from the data inside the app, so I work offline. Only the live trade prices and your crew’s missions need a connection to update.'],
    [/^(hi(?! ?& ?tight)|hello(?! sunshine)|hey|yo|greetings|howdy|good (morning|afternoon|evening))\b/i, `Hi! ${HELP}`],
    [/\b(what can you do|what do you know|help|how do you work|who are you|what are you)\b/i, HELP],
    [/^(thanks|thank you|thx|ty|cheers|nice|great|cool|awesome)\b/i, 'Any time. Ask me something else whenever you like.'],
  ];
  const PRONOUN = /\b(it|its|that|this|them|those|these|one)\b/i;

  // ---- About the app itself ----
  function aboutApp(q) {
    const t = q.toLowerCase();
    if (/\bwho (made|built|created|wrote|designed) (you|this|dead orbit|the app|this app)\b/.test(t))
      return { html: 'Dead Orbit is your crew’s own app. I’m its built-in assistant: I answer from the data inside it (ships, parts, DPS, mining, trade, crafting, blueprints, Wikelo, the Executive Hangar, your fleet and your crew’s missions), so I work offline too.', intent: 'chat', by: 'words', others: [] };
    if (/\b(weather|news|stock market|sports?|football)\b/.test(t) && !/\bship|ore|trade\b/.test(t))
      return { html: 'I only know what is in Dead Orbit: Star Citizen ships, parts, DPS, mining, trade, crafting, blueprints, Wikelo, the Executive Hangar, your fleet and your crew’s missions.', intent: 'chat', by: 'words', others: [] };
    return null;
  }

  // ---- How to use the app: every tab, and the how-tos (settings, missions, RSVP, requests…) ----
  const TABS = {
    home: ['Home', 'your own page of cards: launch buttons for the cockpit window and the AI, the game’s live readings, the newest game log lines, a timer, a calculator, a notepad and a button for every tab. <b>Edit layout</b> adds, moves, sizes and removes cards', /\b(home (tab|page|screen|dashboard)|calculator|notepad|my notes)\b/],
    dashboard: ['Mission Control', 'your crew’s upcoming missions, a calendar (pick a day and <b>Plot one</b> to make a mission on it), and on each mission card the RSVP buttons and a <b>Countdown</b> button', /\b(home|calendar|upcoming missions|mission list)\b/],
    countdown: ['Navigation Display', 'the big countdown for one mission: the time left, the briefing, “Are you coming?” RSVP buttons and who is going. Open it with <b>Countdown</b> on a mission card; <b>Esc</b> leaves it', /\b(countdown|count down|time left|briefing)\b/],
    supplies: ['Cargo Manifest', 'the supply list for each mission: <b>Add to Manifest</b> with the item, quantity, type, who it is assigned to and notes; the crew commit what they bring with − / +, and it shows what is still needed', /\b(supplies|supply list|manifest)\b/],
    comms: ['Comms', 'the crew chat: an <b>All crew</b> channel plus one channel per mission, and who is online right now', /\b(chat|messages?|channels?|who is online)\b/],
    requests: ['Crew Requests', 'ask the crew for an ore, item, ship money, a service or anything else with <b>Post request</b> (mark it urgent or tie it to a mission); whoever has it claims it (“I have it”), and it is marked delivered when done', /\b(requests?|ask the crew)\b/],
    challenges: ['Challenges', 'call someone in the crew (or anyone, as an open challenge) out to a <b>Ship battle</b> or an <b>On foot (FPS)</b> PvP fight: say the ship you’re bringing, where and when, plus rules; they <b>Accept</b> with their own ship, either fighter records who won, and the <b>Win / loss board</b> keeps score', /\b(challenges?|duels?|pvp|ship battles?|dogfights?|1v1|fight (someone|a crew))\b/],
    bugs: ['Bug Reports', 'tell whoever runs Dead Orbit what’s broken: a short title, how bad (Minor, Annoying, Broken, Crash / freeze), which screen, what happened and the steps to make it happen again; the app version, the platform and the app’s recent errors are added for you. Generals and Administrators set the status (Confirmed, Being worked on, Fixed in a version, Won’t fix, Duplicate) and you are told when it changes', /\b(bug reports?|report (a |an )?(bug|problem|issue|crash)|bugs?)\b/],
    gamelog: ['Game Log', 'the desktop app reads Star Citizen’s own log file (Game.log, the same lines as the in-game ~ console) live: <b>Events</b> shows what happened this session (sign-in, server, quantum trips, contracts, being downed, party, ships, shop buys, crimes) and <b>Console</b> every line, with search over the whole file (Ctrl+F); <b>Earlier sessions</b> opens old logs. It only reads the file, never the game', /\b(game ?log|console logs?|star citizen logs?|game\.log|logs?)\b/],
    mining: ['Mining Survey', 'every ore: where it is found and how rich, what it is worth, how to break the rock, plus mining lasers, modules, gadgets and refineries', /\b(ores?|mining|rocks?|refiner(y|ies)|lasers?|gadgets?)\b/],
    shipyard: ['Ship Shops', 'where to buy or rent every ship and ground vehicle, with the prices', /\b(buy (a )?ships?|rent(al)?s?|ship prices?|ship shops?)\b/],
    parts: ['Component Finder', 'every ship component (guns, shields, coolers, power plants, quantum drives, missiles, paints…), its stats and every shop that sells it with the price', /\b(components?|parts?|shields?|coolers?|power plants?|quantum drives?)\b/],
    finder: ['Find It', 'every item UEX lists (armor, clothing, personal weapons and attachments, gadgets, medical, food, decorations, ship parts…): every shop that sells or buys it with the price, <b>Sold here</b> for everything else a shop has, a <b>Shopping list</b> that plans the fewest stops (or the cheapest buys), and <b>Loot &amp; drop spots</b>, which opens the Citizen Starter Guide item finder for it', /\b(find it|item finder|shopping list|loot spots?|drop spots?|where (it|items?) drops?)\b/],
    dps: ['DPS Calculator', 'pick a ship, swap its guns, missiles, shields, power plant, coolers, quantum drive and radar, and see it in 3D in any of its paints, its alpha, sustained and burst DPS, missile damage, shield HP, what the changes cost and where to buy them (erkul.games maths)', /\b(dps|damage|loadouts?|fit(ting)?s?)\b/],
    gear: ['Gear', 'handheld guns and armor: pick a gun, put attachments on it and see its damage at any distance and how many shots each body part takes, compare up to three guns, or build an armor set piece by piece in 3D, in its real colors, with its protection, room and weight, and save your builds', /\b(gear|attachments?|armou?r (set|builder)|build (an? )?(armou?r|suit)|handheld|fps (guns?|weapons?)|time to kill)\b/],
    trade: ['Trade Routes', 'commodity prices: where to buy and sell each one (<b>Commodities</b>) and the most profitable runs for your ship, cargo space and budget (<b>Route planner</b>)', /\b(trade|trading|commodit\w*|cargo runs?|routes?|haul\w*)\b/],
    locations: ['Locations', 'every planet, moon and place in Stanton, Pyro and Nyx: a map of the system and of each planet or moon with day and night drawn on it, the lore, every place with its type, services (refuel, repair, shops, trade, clinic…), coordinates and its <b>local time</b> right now (night, starrise, morning, noon, evening, starset), plus <b>Coordinates</b> (type a lat/long or x, y, z for its local time and the nearest places), <b>Saved spots</b> (★) and <b>Distance</b> between two places with the quantum travel time; on the desktop it shows where the Game Log last saw you', /\b(locations?|places?|planets?|moons?|day ?time|night ?time|local time|day or night|verse ?guide|verse ?time|coordinates?|lat(itude)?|long(itude)?)\b/],
    hangar: ['Executive Hangar', 'the PYAM Executive Hangar timer: its five lights, whether it is open, the next open and close, the openings for the next two days, alerts before it opens and the ships it holds', /\b(exec(utive)? hangar|pyam|hangar timer)\b/],
    wikelo: ['Wikelo Emporium', 'every Wikelo trade (the reward, favors and what it needs) and where to get each item, plus your own tracker: star the trades you want and count what you have in <b>My inventory</b>', /\b(wikelo|favors?)\b/],
    crafting: ['Crafting', 'every crafting blueprint: the materials it takes, the fabricator time, how material quality changes the result and which missions give it; Resources lists every material and the blueprints that use it', /\b(craft\w*|recipes?|fabricator|materials?)\b/],
    blueprints: ['Blueprints', 'which missions pay out each blueprint, who gives them and the rank and reputation needed; <b>By contractor &amp; rank</b> shows what each rank opens up, and you can mark the blueprints you own', /\b(blueprints?|reputation|rep|contractors?)\b/],
    fleet: ['My Fleet', 'the ships you own: <b>+ Add a ship</b>, give it a name, how you got it, the insurance and where it is parked, and keep its loadout (<b>Fit it in the DPS Calculator</b> and save it back, or <b>Back to stock</b>); <b>Remove from fleet</b> deletes one', /\b(my ships|my fleet|ships i own|owned ships)\b/],
    setup: ['Mission Setup', 'make or edit a mission: its name, date and time, location, briefing and the T-minus alerts, then <b>Launch Mission</b> (needs the missions permission)', /\b(make|create|new|plan|schedule)\b.{0,12}\b(missions?|events?|ops?)\b/],
    crew: ['Crew Roster', 'everyone in the crew as ID cards with their rank; Generals and Administrators change ranks and permissions there, make invite codes (<b>Generate invite code</b>) and add people (<b>Enlist</b>)', /\b(crew roster|members?|roster|ranks? and permissions|invite)\b/],
    settings: ['Command Console', 'the settings: themes, accent colour and background, display and controls, the tab bar, the in-game helper, notifications, LAN sync, the Internet Crew Link, ranks and the data vault', /\b(settings|options|preferences|config\w*)\b/],
  };
  const TAB_NAME = /\b(gear tab|armou?r builder|locations tab|find it|item finder|game log|bug reports|challenges|mission control|navigation display|cargo manifest|comms|crew requests|mining survey|ship shops|shipyard|component finder|parts finder|dps calculator|trade routes|executive hangar|wikelo emporium|crafting|blueprints|my fleet|mission setup|crew roster|command console|settings|dashboard|countdown|supplies|requests|mining|trade|hangar|wikelo|parts|dps)\b/;
  const TAB_OF = { 'gear tab': 'gear', 'armor builder': 'gear', 'armour builder': 'gear', 'home tab': 'home', home: 'home', 'locations tab': 'locations', locations: 'locations', 'bug reports': 'bugs', 'mission control': 'dashboard', dashboard: 'dashboard', 'navigation display': 'countdown', countdown: 'countdown', 'cargo manifest': 'supplies', supplies: 'supplies', comms: 'comms', 'crew requests': 'requests', requests: 'requests', challenges: 'challenges', challenge: 'challenges', duels: 'challenges', pvp: 'challenges', 'game log': 'gamelog', 'console log': 'gamelog', 'mining survey': 'mining', mining: 'mining', 'ship shops': 'shipyard', shipyard: 'shipyard', 'component finder': 'parts', 'parts finder': 'parts', 'find it': 'finder', 'item finder': 'finder', parts: 'parts', 'dps calculator': 'dps', dps: 'dps', 'trade routes': 'trade', trade: 'trade', 'executive hangar': 'hangar', hangar: 'hangar', 'wikelo emporium': 'wikelo', wikelo: 'wikelo', crafting: 'crafting', blueprints: 'blueprints', 'my fleet': 'fleet', 'mission setup': 'setup', 'crew roster': 'crew', 'command console': 'settings', settings: 'settings' };
  const APP_TAB = /\b(gear tab|armou?r builder|locations tab|find it|item finder|game log|bug reports|challenges|mission control|navigation display|cargo manifest|comms|crew requests|mining survey|ship shops|shipyard|component finder|dps calculator|trade routes|wikelo emporium|mission setup|crew roster|command console|my fleet|settings)\b/;
  const HOW = /\b(how (do|can|would|should) (i|we|you)|how to|where (do|can) (i|we)|where('s| is| are)|can (i|we)|is there (a|an)? ?(way|option|setting)|is it possible|i want to|i'?d like to|let me|help me)\b/;
  // "medical supplies", "agricultural supplies": commodities, not a mission's supply list
  const comSupplies = (q) => { const p = ' ' + plain(q) + ' '; return Object.values(tradeData().c).some((c) => /suppl/i.test(c[0]) && p.includes(' ' + plain(c[0].replace(/\s*\([^)]*\)/g, '')) + ' ')); };
  const RSVP = /\brsvp\w*\b|\b(say|mark|tell (them|the crew)|let (them|the crew) know)\b.{0,15}\b(i'?m|im|i am|i'?ll be|i will be|i can'?t|i cannot|i won'?t) (going|coming|there|make it|be there|go)\b|\bsign (up|in|myself up) (for|to) (a |the )?(mission|op|event)\b|\b(mark|set|put) (myself|me)( down)? (as )?(going|coming|maybe|not going|absent|attending)\b|\bsay (maybe|yes|no|i'?m in)\b.{0,20}\b(missions?|ops?|events?)\b|\bi can'?t (make it|come|go)\b.{0,20}\b(missions?|ops?|events?)\b/;
  const RSVP_HOW = `Press <b>Going</b> ✓, <b>Maybe</b> ? or <b>Can’t go</b> ✕ on the mission’s card in Mission Control, or under “Are you coming?” on its Countdown. The counts show beside each button. It needs the RSVP permission.`;
  function appGuide(q) {
    let t = ' ' + q.toLowerCase().replace(/[’]/g, "'").replace(/[?!.]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
    const page = (v) => ({ kind: 'Page', name: TABS[v][0], go: ['go', v, {}], alt: [] });
    const say = (v, html, steps = []) => done(html, [...steps, `From the app’s own ${TABS[v][0]} tab.`], page(v), 'about');
    for (const e of (window.App && App.S && App.S.events) || []) { const n = e.name && e.name.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').trim(); if (n && n.length >= 3 && t.includes(' ' + n + ' ') && !/\bhow (do|can|would|should) i\b/.test(t)) t = t.replace(' ' + n + ' ', ' ~ '); }
    // a blueprint or item named in full isn't a how-to about the app ("Artimex Core Red Alert", "Strata Helmet Shooting Star")
    { const pt0 = ' ' + plain(t) + ' ', inm = itemNamed(t);
      const bpn = window.SC_CRAFT ? SC_CRAFT.blueprints.map((b) => plain(b[0])).filter((n) => n.includes(' ') && pt0.includes(' ' + n + ' ')).sort((a, b) => b.length - a.length)[0] : null;
      const nm = [bpn, inm && inm.name].filter(Boolean).sort((a, b) => b.length - a.length)[0];
      if (nm && nm.split(' ').length >= 2) t = pt0.replace(' ' + nm + ' ', ' ~ '); }
    const how = HOW.test(t);
    const themes = (window.Themes && Themes.names && Themes.names().length) || 14;
    const set = (what) => `On the <b>Command Console</b> (Settings) tab, <b>${what}</b>`;
    // The AI itself: the chat, asking out loud, where answers come from, Discord
    const aiWord = /\b(ai|assistant|bot|chat ?bot)\b/.test(t);
    // the donors' themes
    // Saved spots and HUD pins shared with the crew
    if (/\b(share|send|show|broadcast)\b.{0,12}\b(my|our|your|me|where i am|where you are)\b.{0,12}\b(location|position|where|spot)\b|\b(see|track|find|follow)\b.{0,20}\bwhere\b.{0,20}\b(crew|others?|people|friends?|team|everyone|my mates?)\b|\bcrew locations?\b|\blive location\b/.test(t))
      return say('locations', 'Share where you are: open <b>Locations → Crew</b> and press <b>📡 Share my location</b> (desktop app). From then on, every time you type <b>/showlocation</b> in the game chat the crew sees where you are under <b>Crew locations</b> and as a cyan pin on the map. They press <b>➤</b> for directions to you over the game (or ask the AI “take me to” and your name). It stops showing 6 hours after your last /showlocation; press it again or <b>✕</b> to stop sharing. Over the game, the <b>Crew</b> card shows who is sharing, how far and which way (turn it on or off there, or press <b>Ctrl+Shift+8</b> in game).');
    if (/\b(share|send|show|give)\b.{0,30}\b(spots?|locations?|bookmarks?|waypoints?|coordinates|coords|pins?|pinned)\b.{0,30}\b(crew|everyone|others?|people|friends?|team|org)\b|\b(crew|shared|team)\b.{0,8}\b(spots?|pins|bookmarks|waypoints)\b|\bcoordinate (a |our )?(location|meet\w*|spot)/.test(t))
      return say('locations', 'Share a spot: open <b>Locations → Saved spots</b> and press <b>⇪</b> on one of your saved spots. Everyone in the crew sees it under <b>Shared with the crew</b> (and as a gold pin on the map), with <b>➤</b> for directions over the game and <b>★</b> to save it to their own spots. Share pins: in <b>Mining → Cheat sheet</b>, Shift+click rows to pin them, then press <b>Share with the crew</b>; others see them under <b>Pins shared with the crew</b> and press <b>Pin these</b>. The ✕ takes a share down (yours, or anyone\'s if you can moderate Comms).');
    // The cursor's ships (Settings → Starship), and the donor capital ship
    if (/\b(gunship|capital ship|dreadnought|firebird|crystal ship|javelin|bengal)\b.{0,30}\b(cursors?|donors?|unlock|settings)\b|\b(inferno|idris|polaris|odin|mauler|avenger|razor|f8c|f8a|lightning|meteor|corsair|eclipse)\b.{0,30}\bcursors?\b|\bcapital ship\b.{0,30}\bget\b|\b(cursor|mouse)\b.{0,25}\b(ships?|ship (models?|types?|skins?)|starships?|spaceships?)\b|\b(change|pick|choose|switch|different|other|new|more)\b.{0,20}\b(cursor|starship|spaceship) (ships?|models?|designs?|skins?)\b|\b(ships?|starships?|spaceships?)\b.{0,25}\b(cursor|mouse)\b|\bstarship picker\b/.test(t))
      return say('settings', 'Pick the ship your cursor flies in <b>Settings → Display &amp; Controls → Starship</b>: the <b>Avenger</b>, the <b>Razor</b> (fast nose guns), the <b>F8C Lightning</b> (four guns fire together), the <b>Meteor</b>, the <b>Corsair</b>, the <b>Eclipse</b> (three torpedoes on right-click) and the <b>Polaris</b>, a capital ship for everyone with eight torpedoes on right-click. Five are for people who donated (♥): the Sabre Firebird, the Mauler, the Inferno, the Idris-P and the Odin. The <b>Sabre Firebird</b> fires all 24 of its missiles at once on <b>middle-click</b>. The Vanduul <b>Mauler</b> has two Stingers beside it, and <b>middle-click</b> fires its <b>Annihilator</b>, a beam you can sweep across the enemies. The <b>Inferno</b> has its huge gatling on every click, four missiles on right-click and a <b>heavy shell</b> on <b>middle-click</b>. The <b>Idris-P</b> is a shark-mouthed warship whose turrets fire a broadside on every click, holding the button keeps three turrets firing, right-click looses a salvo of eight lock-on missiles, and <b>middle-click</b> fires its <b>railgun</b>: one big shot that destroys everything along it and explodes where you point. The <b>Odin</b> battlecruiser has two F8A Lightnings beside it, two triple turrets, ten torpedoes on right-click, and <b>middle-click</b> fires its <b>nose beams</b>, which you can sweep across the enemies. Super Donors (★) also fly the <b>Javelin</b> and the <b>Bengal</b>, with F8A Lightnings too. The other ships fly alone. They are drawn from your own Star Citizen files, except the Odin, which isn’t in the game yet; without the game on that device you see Dead Orbit’s own drawing. Donate, then tell an Administrator: they turn it on for you.');
    if (/\bsuper donors?\b|\bsupporter (levels?|tiers?|perks?)\b|\bdonor (levels?|tiers?|ranks?)\b/.test(t))
      return say('settings', '<b>Super Donor</b> is the level above Donor. You get every donor extra (♥) and the ★ ones: the <b>Javelin</b> and the <b>Bengal</b> as starship cursors, an escort of up to six fighters, the <b>Fleet battle</b> background, the <b>Fleet Admiral</b> and <b>Singularity</b> themes, white gold lasers, torpedo explosions, and a Fleet Admiral banner, frame and name colour. Only an <b>Administrator</b> can give it (Generals can’t): <b>Crew Roster → Rank &amp; permissions</b>, tick <b>Super Donor</b>.');
    if (/\b(what|which|how)\b.{0,30}\b(donors?|donat\w+)\b.{0,20}\b(get|unlock|extras?|perks?|rewards?|benefits?)\b|\b(donor|donation) (extras?|perks?|rewards?|benefits?|stuff|things)\b/.test(t))
      return say('settings', 'People who donate get the ♥ extras: every special <b>theme</b> (many move or shine like metal), all the <b>backgrounds</b> besides Stars, Planet and My picture, five more <b>starships</b>, <b>orbs</b> that circle your ship, gold, rainbow and lightning <b>effects</b>, and moving name colours, foil banners, frames and a title for the <b>profile card</b>. <b>Super Donors</b> (★) also get the Javelin and the Bengal and more. Donate under <b>Support Dead Orbit</b> in Settings, then tell an Administrator: only they can turn it on, on the <b>Crew Roster</b>.');
    if (/\b(style studio|looks?|ready.?made looks?)\b/.test(t) && /\b(style studio|save|share|import|code|ready.?made|surprise|where|find)\b/.test(t) && !/\b(look (up|for|at)|looking|looks like)\b/.test(t) && /\bstyle studio\b|\b(my|a|the|your|ready.?made|own) looks?\b|\blook codes?\b/.test(t))
      return say('settings', '<b>Looks</b>, at the top of Settings, change everything in one press: theme, background, font, style and starship. Save up to 12 of your own, share one with ⧉ (a <b>DORB-LOOK:</b> code) or press <b>Surprise me</b>. The <b>Style Studio</b> below it has over 40 options: panel shapes, borders and surfaces, buttons, text, stars, click effects, engine trails, aiming marks and sounds.');
    if (/\brainbow rgb\b|\bdonor gold\b|\b(rainbow|rgb|gold|golden|donor'?s?|donators?'?) (colou?r )?themes?\b|\bthemes? (for|if|when|after) .{0,20}\bdonat/.test(t))
      return say('settings', 'The <b>Rainbow RGB</b> and <b>Donor Gold</b> themes are for people who donated to Dead Orbit. Donate with the button under <b>Support Dead Orbit</b> in Settings, then tell an Administrator. <b>Administrators:</b> open <b>Crew Roster → Rank &amp; permissions</b> on the person’s card and tick <b>Donor</b> (only Administrators can, not Generals). They then pick one under <b>Theme Selection</b> in Settings.');
    // chipping in for the app
    if (/\b(donat(e|es|ing|ions?)|chip in|paypal)\b/.test(t) || /\bsupport\b.{0,12}\b(dead orbit|the app|this app|the (dev|developer|creator|maker))\b/.test(t))
      return say('settings', 'Dead Orbit is free. If you want to chip in, press <b>Donate with PayPal</b> under <b>Support Dead Orbit</b> on the <b>Command Console</b> (Settings) tab. It opens <b>https://www.paypal.com/pool/9vioxWbB61</b> in your browser.');
    // the Dead Orbit server itself, not the bot
    if (/\bdiscord\b/.test(t) && !/\b(bot|token|my|our|portal|add|set ?up|ask|ai|use)\b|\b(in|on|into|to|inside) (a |the )?discord\b/.test(t.replace(/\b(link|invite) to (a |the |your )?/g, '$1 ')) && /\b(link|invite|join|url|address|community|dead orbit('s)?|is there an?|have an?|got an?|where('s| is)?)\b/.test(t))
      return say('settings', 'Join the <b>Dead Orbit Discord</b> at <b>https://discord.gg/G2WUBvhUda</b>. In the app, the Discord button in the top bar opens it, and so does <b>Join the Discord</b> on the Command Console (Settings) tab.');
    if (/\bdiscord\b/.test(t) || (/\bbot\b/.test(t) && /\b(add|set ?up|install|invite|make|get|use|token|server)\b/.test(t)))
      return say('settings', `Make a bot in the Discord Developer Portal, paste its token into ${set('Discord Bot')} and turn it on: people in your server ask with <b>/ask</b>, by mentioning the bot, or in a DM, and get the same answers as the app. It answers game questions only: your crew’s missions, members, requests and fleets are never shared.`);
    if (aiWord && /\b(internet|online|offline|cloud|chatgpt|send\w*|sent|private|privacy|come from|comes from|where does it get|how does it know|make (things|stuff) up|accurate|made up)\b/.test(t))
      return say('dashboard', 'The AI answers from the app’s own data (ship shops, parts, trade, mining, crafting, Wikelo, Find It and your crew), worked out on this PC. Its small model only reads what a question is asking; it never makes up facts, and nothing is sent to the internet. Voice is turned into text on this device too.');
    // what a ship looks like in its paints, and armor in its colors
    if (/\b(paints?|livery|liveries|paint ?jobs?|skins?|camos?)\b/.test(t) && !/\b(cursor|my starship|buy|sell|sold|cost|price|cheapest|where (can|do) i (get|find))\b/.test(t) && /\b(looks?( like)?|see|seen|preview|view|show|3d|try|what .{0,30}(has|have|come|are there|available)|which)\b/.test(t) && !/\barmou?r\b/.test(t)) {
      const h = Search.query(t.replace(/\b(paints?|livery|liveries|jobs?|skins?|camos?|looks?|like|see|preview|view|show|me|3d|try|what|which|does|do|the|a|an|in|on|with|each|every|all|another|different|other|has|have|come|are|there|available|how|i|can|you|for|my|of|ship|ships)\b/g, ' ').replace(/\s+/g, ' ').trim() || ' ', 5).find((x) => x.kind === 'Ship' && x.s >= 150), n = h && dpsName(h.name);
      return done(`${n ? `Open the <b>${esc(n)}</b> in the <b>DPS Calculator</b>` : 'Pick the ship in the <b>DPS Calculator</b>'}: the 3D ship on top has a <b>Paint</b> list with every paint the game has for it. Choose one and the ship wears it; <b>Big</b> shows it in the whole window. It needs Star Citizen on this PC, because the paints are read from your own game files.`, [`From the app’s own ${TABS.dps[0]} tab.`], n ? { kind: 'Ship', name: h.name, go: ['go', 'dps', { ship: n }], alt: [] } : page('dps'), 'about');
    }
    if (/\b(armou?r|suits?|helmets?|undersuits?)\b/.test(t) && /\b(3d|preview|looks? like|see|colou?rs?)\b/.test(t) && /\b(colou?rs?|paints?|look|looks|3d)\b/.test(t) && !/\b(buy|sell|sold|cost|price|where (can|do) i (get|find|buy))\b/.test(t) && /\b(how|can|show|where|see|preview|view)\b/.test(t))
      return say('gear', 'On the <b>Gear</b> tab, press <b>Armor</b> and put pieces on: the 3D figure wears them in their real colors and materials. Drag it to turn it. It needs Star Citizen on this PC, because the looks are read from your own game files.');
    // the talk key, changing any hotkey, and the cockpit's Map and Crew pages
    if (/\b(talk|speak|ask|voice|mic|microphone|out loud)\b/.test(t) && (aiWord || /\b(talk|speak) to you\b/.test(t)) && /\b(hotkeys?|keys?|shortcuts?|keybinds?|in.?game|while (i'?m )?(playing|flying|in game))\b/.test(t) && !/\b(helper|window|discord)\b/.test(t))
      return say('settings', 'Press <b>Ctrl+Shift+A</b> in the game, wait for the beep and ask your question. I listen until you stop talking, then answer out loud, with the game still in front; what I heard and the answer also show for a moment on the overlay. Press it again while I talk to stop me. <b>Settings › Hotkeys</b> changes the key: any key, or a side button of your mouse on Windows.');
    if (/\b(hotkeys?|keybinds?|key ?bindings?|shortcuts?|shortcut keys?)\b/.test(t) && /\b(change|set|pick|choose|customi[sz]e|configure|rebind|remap|edit|own|different|another|reset|remove|turn off|disable|all|list|what are)\b/.test(t) && !/\b(helper|cards?|hud|overlay|heading tape|deck|buttons?|cockpit|caps ?lock)\b/.test(t))
      return say('settings', 'Every hotkey is in <b>Settings › Hotkeys</b>. Click one, then press the key you want: any key or mix with Ctrl, Alt and Shift, or a side button of your mouse on Windows. <b>✕</b> leaves it without a key and <b>↺</b> brings the first one back. One key does one thing: if another hotkey had it, that one is left without a key and the app says which.');
    if (/\b(see|show|view|look at|check|what)\b/.test(t) && /\b(my )?(party|party members?|party ?mates?|crew ?mates?|crew members?|squad ?mates?)('?s)?\b/.test(t) && /\b(armou?r|gear|equipment|weapons?|wear\w*|carry\w*)\b/.test(t) && !/\b(buy|craft|sell|cost|favou?rs?)\b/.test(t))
      return say('settings', 'Open the cockpit (<b>Ctrl+Shift+J</b>) and its <b>Party</b> page. Everyone in your in-game party is across the top: tap one to see their armor in its real colors with their injuries, their weapons and gear, and their ship with what is damaged. You both need <b>Show the crew my ship</b> on, in the cockpit, with the game running. People outside your party don’t see your gear.');
    if (/\b(beacons?|squads?|danger|pirates?|warn\w*|share|show|see|send)\b/.test(t) && ((/\bbeacons?\b/.test(t) && /\b(crew|help|backup|medical|group|put up|send|offer|accept)\b/.test(t)) || (/\bsquads?\b/.test(t) && /\b(set|make|create|put|change|who|crew|how)\b/.test(t)) || (/\b(share|show|see)\b/.test(t) && /\b(my|crew'?s?|everyone'?s?|their|friends?'?s?) (ships?|hull|shields?)\b/.test(t) && /\b(crew|map|everyone|friends?)\b/.test(t)) || (/\b(warn|report)\b/.test(t) && /\bcrew\b/.test(t) && /\b(danger|pirates?|snare|place|spot|here)\b/.test(t))))
      return say('settings', 'Open the cockpit (<b>Ctrl+Shift+J</b>, or <b>Settings › Game link</b>) and its <b>Crew</b> page: press <b>Show the crew my ship</b> and everyone sees your ship in 3D with its hull and shields, and where you are on the <b>Map</b> page. On the right you put up a <b>beacon</b> for medical help, backup or a group, and accept or decline who offers; leaders set up <b>squads</b> on the left. The Map page warns the crew about pirates or a quantum snare where you are, for an hour. It is off until you turn it on, and only your crew sees it.');
    if (/\b(voice|microphone|mic|out loud|outloud|speak|talk|say it|speech|ask (the ai|it)|ai chat|chat with the ai|open the ai|use the ai|shortcut for the ai|ai shortcut)\b/.test(t) && (aiWord || /\b(voice|microphone|mic|out loud|speech)\b/.test(t)) && !/\b(crew|message|dm|channel|in.?game|while (i'?m )?(playing|in game)|over (the|my) game|overlay|helper|hotkey)\b/.test(t))
      return say('dashboard', 'Open the AI chat with <b>Ctrl+J</b> (or the sparkle button on the left rail), or ask in the search box with <b>Ctrl+K</b>. To ask out loud, tap the <b>mic</b> (or <b>Ctrl+M</b>): it stops listening when you stop talking and reads the answer back. In game, press <b>Ctrl+Shift+A</b> and just ask: I listen and answer out loud with the game still in front. The helper (<b>Ctrl+Shift+Space</b>) has the same AI in a window.');
    // Game Log: Star Citizen's own log file
    if (/\b(game ?logs?|game\.log|console logs?|game console|the console|sc console|star citizen (console|logs?)|sc (console|logs?)|in.?game console|old logs?|log ?backups?|earlier sessions?|last session'?s? log)\b/.test(t) || (/\blogs?\b/.test(t) && /\b(read|view|see|open|search)\b/.test(t) && /\b(star citizen|game|sc|my)\b/.test(t))) {
      if (/\b(search|find (a|in|lines?|text|something)|look (for|up)|filter|ctrl\+?f)\b/.test(t))
        return say('gamelog', 'On the <b>Game Log</b> tab open <b>Console</b> and type in the search box (<b>Ctrl+F</b>): it searches the whole Game.log, not just the newest lines, and shows every line with all your words. <b>Errors &amp; warnings</b> narrows it to problems.');
      if (/\b(old|older|earlier|previous|last|backups?|yesterday|before)\b/.test(t))
        return say('gamelog', 'On the <b>Game Log</b> tab pick a time from <b>Earlier sessions…</b>: it opens an old log from the game’s logbackups folder. <b>Back to live</b> returns to the session that is running.');
      return say('gamelog', `The <b>Game Log</b> tab: ${TABS.gamelog[1]}.`);
    }
    // "can the ai navigate", "can you give me directions": yes, say "take me to …"
    if ((aiWord || /^ *(can|could|will|would|do|does) you\b/.test(t) || /\b(how do i|how to|can i) (get|ask for|have) (the ai|you|it) (to )?(navigate|give|guide|take|set|show)/.test(t)) && /\b(navigat\w*|directions?|guide me|take me|route|waypoints?|way ?finding|get me (to|places)|show me the way|set (a )?course|plot (a )?course)\b/.test(t) && !/\b(take me to|navigate to|directions to|guide me to)\s+\w/.test(t))
      return say('locations', 'Yes: tell me where to go, like “take me to Lorville”, “navigate to Jumptown” or “set a course for New Babbage”. I give the route (quantum markers, the jump point if it’s in another system, and the heading and distance for the last stretch) and, in the desktop app, turn on <b>directions over the game</b>: the overlay shows the distance, which way to turn and the ETA while you fly. Type <b>/showlocation</b> in the game’s chat first so I know where you are. Once I know where you are (one /showlocation; after that your spot updates by itself after every quantum jump), I pick the <b>fastest route</b> and list every stop to quantum to, also for “fastest route to Levski” or “quickest way from Area18 to Checkmate”. On Windows, “set a course for …” also sets it on the game’s own <b>star map</b>: I open the map, look the place up and plan the route, so leave the mouse alone for a few seconds (the talk key stops me). “How do I get to …” gives the route without setting it, and “clear directions” stops them.');
    // where the overlay's cards sit: dragging and small moves
    if (/\b(move|nudge|adjust\w*|micro|fine.?tun\w*|reposition|position|shift|drag|place|grid|snap|align|line up|straight|tidy|resize|bigger|smaller|larger|size|wider|taller)\b/.test(t) && /\b(hud|overlay)\b/.test(t) && !/\b(helper|second screen|cockpit|layout|directions?|screen to)\b/.test(t))
      return say('settings', 'In <b>Settings › Game Overlay Look</b>, drag a card to about where you want it, then use the <b>arrow buttons</b> under the little screen or your keyboard’s <b>arrow keys</b> for small moves: 1, 5 or 20 pixels a press, 10 times as far with Shift held. The overlay stays up over the game while you do it, so you see the card move. The <b>Grid</b> (Off, Small, Medium, Large) and <b>Snap into line</b> put a dragged card in line with the grid and the other cards (hold Alt to drag freely), and <b>Line up my cards</b> straightens them all in one go. To <b>resize</b> a card, drag its bottom right corner, or press <b>Resize</b> and use the arrows; its words grow and shrink with it, and <b>Usual size</b> undoes it. <b>Put … back in the corner</b> undoes it, and profiles keep each layout.');
    // the overlay's card hotkeys and Show all
    if (/\b(hotkeys?|keys?|shortcuts?|keybinds?|show all|hide (the|a|one)|show (the|a|one))\b/.test(t) && /\b(cards?|hud|overlay|heading tape|show all)\b/.test(t) && !/\b(helper|exec|hangar|caps ?lock|key ?cards?|access cards?)\b/.test(t))
      return say('settings', 'Each overlay card has its own show / hide key: <b>Ctrl+Shift+1</b> your spot, <b>Ctrl+Shift+2</b> directions, <b>Ctrl+Shift+3</b> heading tape, <b>Ctrl+Shift+4</b> quantum, <b>Ctrl+Shift+5</b> ground warnings, <b>Ctrl+Shift+6</b> low oxygen, health and fuel, <b>Ctrl+Shift+7</b> the diamond, <b>Ctrl+Shift+P</b> your pinned rows (Shift+click a row in Mining › Cheat sheet to pin it), <b>Ctrl+Shift+B</b> bookmarks your spot, <b>Ctrl+Shift+G</b> gives directions to your bookmarks, and <b>Ctrl+Shift+0</b> shows them all again (it also turns the overlay back on). <b>Ctrl+Shift+N</b> hides the whole overlay. They work while Star Citizen is in front. <b>Ctrl+Shift+J</b> opens a cockpit window. <b>Settings › Game link</b> has a <b>Show all</b> button too. Change any of them in <b>Settings › Hotkeys</b>: click a key and press the one you want.');
    // Home, and any tab in a window of its own
    if (/\b(tabs?|pages?|screens?|mining|trade|locations|dps|comms|supplies|countdown)\b/.test(t) && /\b((own|separate|another|new|second|different|other|extra) windows?|pop(ped)? ?out|multiple windows|two windows)\b/.test(t) && !/\b(ship|cockpit|mfds?|helper|phone|tablet)\b/.test(t))
      return say('home', 'Right-click a tab (or its button on the left) and pick <b>Open in its own window</b>, <b>Ctrl+click</b> it, or press <b>⧉</b> beside it on <b>Home</b>. Every tab can have one, each remembers where you put it, and they close with Dead Orbit. Desktop app only.');
    if (/\b(cockpit) (windows?|key|hotkey|screens?)\b/.test(t) && /\b(open|key|hotkey|shortcut|keybind|another|more|second)\b/.test(t))
      return say('settings', 'Press <b>Ctrl+Shift+J</b>, also in the game: a <b>cockpit window</b> opens, and each press opens one more. Change the key in <b>Settings › Hotkeys</b>. <b>Home</b> and Locations › Game link have a button for it too.');
    // Locations › Game link: /showlocation, Game Telemetry, the overlay over the game and the second screen
    if (/\b(gps|show ?location|telemetry|in.?game directions|directions (in|over|on) (the )?game|heading (guide|tape)|second (screen|monitor)|mfds?|verse ?mfd|cockpit screens?|on my (phone|tablet) while (i )?(play|fly)|power pips?|pips|stream ?deck|button box)\b/.test(t) || (/\b(overlay|over the game|on top of the game)\b/.test(t) && /\b(directions?|heading|where i am|my (spot|location|position)|waypoints?|navigat\w*|route|pull up|altitude)\b/.test(t))) {
      if (/\b(power pips?|pips|buttons?|stream ?deck|button box|press (keys?|buttons?))\b/.test(t))
        return say('settings', 'In <b>Settings › Game link</b> turn on the <b>second screen</b> and then <b>Buttons</b>. The second screen’s <b>Deck</b> gets big buttons in groups: Flight, Combat, Landing, Power, Mining, Salvage, On foot and your own <b>Favorites</b> (hold a button to add it, or press Edit). There’s also a <b>Power</b> page (weapons, engines and shields pips: + and − move one, Max and Min send them all, plus each one’s on/off, the power plant throttle and Reset pips). They press the key from your game bindings, only while Star Citizen is the window in front; <b>Button keys</b> there lets you change one. Self-destruct and eject are left out.');
      if (/\b(custom|own|my|edit|change|arrange|build|make|add|put|move|resize)\b.*\b(layouts?|pages?|screens?|window|monitor|mfd)\b|\blayouts?\b/.test(t) && !/\b(phone|tablet)\b/.test(t))
        return say('settings', 'On the second screen (<b>Settings › Game link › My layout</b> opens it in a window), press <b>Edit layout</b>. Add anything the HUD shows, any single reading, the 3D ship, pinned minerals or the game’s buttons; drag to move, pull the corner to resize. You can start from Flying, Mining, Combat or the HUD’s cards, make up to four layouts, and <b>⛶</b> hides the bars. It’s kept on your PC, so every screen shows the same.');
      if (/\b(second (screen|monitor)|mfds?|verse ?mfd|cockpit screens?|phone|tablet)\b/.test(t))
        return say('settings', 'In <b>Settings › Game link</b> turn on the <b>second screen</b>: scan the QR code with your phone or tablet, or open the link it shows in a browser on your home Wi-Fi. It opens on the <b>Deck</b> (gauges, your ship in its shield, and buttons), with more cockpit screens beside it (Flight, Power, Ship, Combat, Vitals, Route, Contract) in five looks (Deck, Cockpit, Amber, Bridge, Night: the button top right). Turn on <b>Buttons</b> to press game keys from it. Only someone with the link sees it; <b>New link</b> makes a new one.');
      if (/\b(telemetry|passphrase|not (working|connecting)|won'?t connect|turn (it )?on|switch (it )?on|set ?up|enable)\b/.test(t) && !(/\b(directions?|gps|show ?location)\b/.test(t) && !/\b(telemetry|passphrase|connect\w*)\b/.test(t)))
        return say('locations', 'Speed, heading and altitude come from Star Citizen’s own <b>Game Telemetry</b>. In the game: Options › <b>Comms, FOIP, VR &amp; Head Tracking</b> (the last tab), at the bottom: turn on Game Telemetry and type a passphrase. Dead Orbit reads it from the game’s settings by itself; <b>Locations › Game link</b> shows whether it’s connected.');
      return say('locations', 'Type <b>/showlocation</b> in Star Citizen’s chat: Dead Orbit picks up the coordinates by itself and shows your spot in <b>Locations › Game link</b> and over the game. Press <b>Directions over the game</b> on any place (or ➤ on a saved spot), or tell me “take me to Lorville”, and the <b>overlay</b> shows a <b>diamond</b> in the direction to fly, the distance, which way to head, a heading tape and the ETA while you fly, plus quantum travel and PULL UP / SINK RATE warnings. Clicks go through it, it only shows while the game is in front (Borderless or Windowed), and <b>Ctrl+Shift+N</b> hides it.');
    }
    // Locations: the planet map and globe, saved spots, distance and quantum travel time, coordinates
    if (/\b(see|open|view|show|use|spin|turn|zoom|look at|get)\b.{0,25}\b(maps?|globes?)\b|\b(planet|moon|system) (maps?|globes?)\b|\bsave (a |the |my )?(spot|place|location|position)s?\b|\bsaved spots?\b|\bquantum (travel )?times?\b|\btravel times?\b|\b(day and night|day night) on\b|\b(find|get|see|work out|look up) (the )?coordinates\b|\bmeasure (the )?distances?\b|\bwhere (the )?(places|outposts|cities|towns|stations|landing zones|spots) are (on|around)\b|\b(places|outposts|spots) on (a|the|each) (planet|moon)\b/.test(t) && !/\b(fastest|best|quickest) quantum drive|\bspeed of\b/.test(t))
      return say('locations', 'On the <b>Locations</b> tab pick a planet or moon: <b>Map</b> shows it flat and <b>Globe</b> as a ball you drag to turn and scroll to zoom, with day and night drawn on it (<b>Shadow</b> Off, Soft or Dark, and <b>Day / night at</b> for another time). Click anywhere on it for that spot’s local time, next starrise and starset and the nearest places. ★ on a place keeps it in <b>Saved spots</b>; <b>Distance</b> gives how far two places are and the quantum travel time for your drive; <b>Coordinates</b> takes a lat/long or x, y, z.');
    // Bug Reports
    if (/\b(bug reports?|my bugs?|bugs? (i|we) (reported|sent)|report (a |an |the )?(bugs?|problems?|issues?|crash(es)?|glitch(es)?|errors?)|(found|got|have|there'?s|theres|there is) a (bug|glitch|problem)|(a |i have a |got a )?(problem|issue|errors?) (with|in) (the |this )?app|(a |the |this |my )?tabs? (is |are )?(not working|broken|doesn'?t work|won'?t (open|load))|something('?s| is) broken|(app|dead orbit) (is )?(broken|bugged|glitch(ed|ing|y)|not working|crash(es|ed|ing)?|froze|frozen|freez(es|ing)))\b/.test(t)) {
      if (/\b(status|fixed|fix(ed)? yet|won'?t fix|duplicate|confirm(ed)?|mark|set|see if|check (on|if)|reported|sent)\b/.test(t))
        return say('bugs', 'On the <b>Bug Reports</b> tab a General or Administrator presses <b>Set status</b> on a report: <b>Confirmed</b>, <b>Being worked on</b>, <b>Fixed</b> (with the version it’s fixed in), <b>Won’t fix</b> or <b>Duplicate</b>, with a note. The person who reported it is told, and can press <b>It’s fine now</b> to close their own report.');
      return say('bugs', 'Open the <b>Bug Reports</b> tab and fill in <b>Report a bug</b>: a short title, how bad it is, which screen, what happened and the steps to make it happen again, then <b>Send report</b>. The app version, the platform and the app’s recent errors are added for you, and you’re told when its status changes. <b>Copy</b> gives the report as text for Discord or GitHub.');
    }
    // Challenges: ship battles and on-foot PvP
    if (/\b(challenges?|challenged|duels?|dogfights?|1v1|pvp|ship battles?|call (someone|him|her|them) out|called out|win ?\/? ?loss|wins and losses|leaderboard|scoreboard|on foot (fights?|matches|match|pvp|duels?)|fps (fights?|matches|match|pvp|duels?))\b/.test(t) && !/\b(dps|damage|best|strongest|which ship|what ship|loadout)\b/.test(t)) {
      if (/\b(won|wins?|winner|loss|losses|lost|record|result|score|leaderboard|scoreboard|board)\b/.test(t))
        return say('challenges', 'On the <b>Challenges</b> tab, after the fight either fighter presses <b>Record result</b> and picks who won (or <b>Draw</b>); <b>Fix result</b> corrects it. The <b>Win / loss board</b> keeps everyone’s wins and losses, ship battles and on-foot fights counted apart.');
      if (/\b(fps|on foot|foot|ground)\b/.test(t))
        return say('challenges', 'On the <b>Challenges</b> tab press <b>Issue a challenge</b> and pick <b>On foot (FPS)</b>: choose who (or leave it open to anyone), where and when, your loadout or weapon if you like, and any rules. They press <b>Accept</b>, and after the fight either of you records who won.');
      return say('challenges', `On the <b>Challenges</b> tab press <b>Issue a challenge</b>: pick <b>Ship battle</b> or <b>On foot (FPS)</b>, who you’re calling out (or leave it open to anyone), the ship you’re bringing, where and when, and any rules. They <b>Accept</b> with their own ship, either fighter records who won, and the <b>Win / loss board</b> keeps score.`);
    }
    // Find It: shopping list, loot spots, what a shop sells
    if (/\b(shopping (list|trip|run)|plan (what to buy|my (shopping|buys|purchases))|buy (a few|several|lots of) (things|items)|fewest stops)\b/.test(t))
      return say('finder', 'On the <b>Find It</b> tab, press <b>Add to shopping list</b> on each item you want, then open the <b>Shopping list</b>: it plans the <b>Fewest stops</b> (or the <b>Cheapest</b> buys) in your system, with the total, and <b>Copy</b> puts the plan in text. Items no shop sells are listed apart with links to where they drop.');
    if (/\b(loot (spots?|drops?|locations?|tables?)|drop (spots?|rates?|locations?|chances?)|where (do|does|can) (items?|gear|loot|things|stuff|armou?r|weapons?) drop|where (an?|the) items? drops?|item drops?|find loot|looted|loot it)\b/.test(t) && !/\b(exec(utive)?|pyam|hangars?)\b/.test(t))
      return say('finder', 'On the <b>Find It</b> tab open the item and press <b>Loot &amp; drop spots</b>: it opens the Citizen Starter Guide item finder for it (where it drops and how often). Items no shop sells say so on the tab.');
    if (/\b(everything|what else|all (the )?(items|things|stuff))\b.{0,25}\b(shops?|stores?|terminals?)\b.{0,15}\b(sells?|has|have|stocks?)\b|\bwhat (does )?(a|this|that|the) (shop|store|terminal) (sell|sells|has|have|stock)\b|\bwhat (a|this|that) (shop|store) has\b/.test(t))
      return say('finder', 'On the <b>Find It</b> tab open any item and press <b>Sold here</b> beside a shop: it lists everything else that shop sells, by kind, with prices.');
    // Settings
    if ((how || /\b(change|switch|set|pick|use|make)\b/.test(t)) && /\b(themes?|accent|colou?rs?|dark mode|light mode|look of the app)\b/.test(t) && !/\bpaints?\b/.test(t))
      return say('settings', `${set('Theme Selection')}: pick one of ${themes} themes: <b>Dark, Red, Blue, Yellow, Green</b> and <b>High Contrast</b> are for everyone, the special ones (like <b>Rainbow RGB</b> and <b>Donor Gold</b>) for people who donated; <b>Accent colour</b> sets any colour for buttons and glows (<b>Use theme colour</b> undoes it), <b>Make a theme</b> builds your own, and <b>Background</b> has <b>Stars</b>, <b>Planet</b> and <b>My picture</b> (15 more for donors). <b>Looks</b> and the <b>Style Studio</b> change the rest.`);
    if (/\bbackground\b|\bstar density\b|\bplanet (background|scene)\b|\b(the|fewer|more|less) stars\b|\bstars (down|up|off|on)\b/.test(t) && (how || /\b(change|switch|set|turn)\b/.test(t)))
      return say('settings', `${set('Theme Selection')} → <b>Background</b>: <b>Stars</b>, <b>Planet</b> or <b>My picture</b> for everyone (they work with every theme); the galaxy, black hole, aurora and the others are for people who donated. <b>Star density</b> is a slider under Display &amp; Controls.`);
    if ((how || /\b(turn|switch|disable|enable|stop|change|make)\b/.test(t)) && /\b(interface size|ui (size|scale)|bigger|smaller|zoom|text size|font size|panel darkness|panels? dark\w*|darker|glow|animations?|laggy|lag|lagging|slow|faster|cpu|performance|mute|muted|quieter|sounds?|volume|cursor|lasers|enemy ships|enemies|shoot\w*|24.hour|clock)\b/.test(t) && !/\b(cargo|ship weapons?|guns?|dps|buy|price)\b/.test(t))
      return say('settings', `${set('Display &amp; Controls')}: <b>Performance</b> (Low, Medium, High, or Auto to pick for your PC; <b>Low</b> is the lightest, for when the app or the 3D ships lag), sliders for <b>Interface size</b>, <b>Panel darkness</b>, <b>Star density</b> and <b>Sound volume</b>, and switches for neon glow, animations (off uses the least CPU), console sound cues, the <b>starship cursor</b> that fires lasers when you click and a lock-on missile when you right-click, <b>enemy ships to shoot down</b> and the <b>24-hour clock</b>. <b>Reset display to defaults</b> puts it all back.`);
    if (/\b(reset|default|defaults|back to (default|normal))\b/.test(t) && /\b(display|settings|look|interface|appearance)\b/.test(t))
      return say('settings', `${set('Display &amp; Controls')}: <b>Reset display to defaults</b> puts the sizes, darkness, stars, sound and switches back. (Tab Bar has its own <b>Reset order and show all</b>.)`);
    if (/\b(alerts?|notif\w*|remind\w*|warn\w*)\b/.test(t) && /\b(exec(utive)?|hangar|pyam)\b/.test(t))
      return say('hangar', 'The <b>Executive Hangar</b> tab can alert you before it opens: turn its alert on there and pick how many minutes before. It runs on the same timer the tab shows.');
    if ((how || /\bhow (does|do|is)\b/.test(t)) && (/\bcraft\w*\b/.test(t) && /\b(work|works|do i craft\s*$|craft (something|things|an item|items|stuff|anything|gear))\b/.test(t) || /\b(use|using|work|open) (the |a )?fabricators?\b/.test(t)) || /\b(material )?quality\b/.test(t) && /\b(craft\w*|material|matter|change)\b/.test(t))
      return say('crafting', 'On the <b>Crafting</b> tab pick a blueprint you know: it lists the materials (SCU of an ore or a count of items) and the fabricator time, and how <b>material quality</b> changes the result (better materials give better stats). New blueprints come from mission rewards (the Blueprints tab says which). Switch to <b>Resources</b> at the top to pick a material and see every blueprint that uses it, how much each needs and which stats its quality changes.');
    if (/\bblueprints?\b/.test(t) && /\b(mark (a|an|it|them|my|the|blueprints?|as|which|what)|owned|own|track|tick|have)\b/.test(t) && how)
      return say('blueprints', 'On the <b>Blueprints</b> tab, tick a blueprint as owned and it is kept on this PC, so you can see which ones you still need.');
    if (/\btabs?\b/.test(t) && /\b(reorder|re-order|rearrange|order|move|drag|hide|show|unhide|remove|top bar|start(up)?|open on start|opens? (on|first|with)|first)\b/.test(t) && !/\bwhat (does|is)\b/.test(t))
      return say('settings', `Drag the tabs along the top bar to put them in any order. ${set('Tab Bar')}: untick a tab to hide it (it stays on the left rail), and <b>Open on start</b> picks the tab the app opens on. <b>Reset order and show all</b> undoes it.`);
    if (/\b(in.game helper|helper|overlay|over (the|my) game|while (i'?m )?(in game|in.game|playing))\b/.test(t) || (/\bin game\b/.test(t) && !/\b(cost|costs|price|priced|how much|buy|bought|sell|sold|worth|where|rent|find|get)\b/.test(t)) || (/\bhotkey\b/.test(t) && !/\bexec/.test(t)) || /\bcaps ?lock\b/.test(t))
      return say('settings', `The in-game helper is a small window with the AI and search that pops up over Star Citizen with a hotkey (<b>Ctrl+Shift+Space</b>; <b>Settings › Hotkeys</b> changes it to any key) and hides again. ${set('In-game Helper')}: turn the hotkey on or off, pick the key, set the window opacity and whether it hides when you click back into the game; <b>Show it now</b> opens it and <b>Reset position</b> brings it back if it is off screen. Set the game to <b>Borderless</b> or <b>Windowed</b>. It never reads or touches the game, so Easy Anti-Cheat has nothing to object to.`);
    if (/\b(notifications?|alerts?|t.minus|reminders?|remind me)\b/.test(t) && !/\bexec|hangar|pyam\b/.test(t) && !/\bblueprints?\b/.test(t) && (how || /\b(turn|get|set|change|stop|test)\b/.test(t)))
      return say('settings', `${set('Notifications')}: turn T-minus alerts on, add desktop notifications, and tick the default alerts for new missions (T-7 days down to T-15 minutes). <b>Send test alert</b> tries one. Each mission can have its own alerts in Mission Setup.`);
    if (/\b(appear|go|show( me)?( as)?|set( myself)?( as)?|be|look|stay) (offline|online|invisible|away)\b|\b(online|offline) (status|mode|button)\b|\bpresence\b|\b(hide|hiding) (that )?i'?m online\b|\b(people|anyone|the crew) (seeing|see|know|knowing) (that )?i'?m online\b/.test(t) && !/\bwho\b/.test(t))
      return say('comms', `Click the <b>Online / Offline</b> button in the top bar: Online lets your crew see you are on; Offline hides you (you keep using the app as normal). Hover it to see who else is online; the <b>Comms</b> tab lists everyone.`);
    // Updating the app itself, and syncing the roster.
    if (/\b(update|upgrade)\b.{0,20}\b(the )?(app|dead orbit|program|exe|desktop app)\b|\b(app|dead orbit)\b.{0,20}\b(update|upgrade)s?\b.{0,12}\b(itself|automatically|on its own)?|\bauto ?-?updat\w*\b|\b(new|newest|latest) version of (the app|dead orbit)\b|\b(get|download|install)\b.{0,15}\b(new|newest|latest) version\b/.test(t) && !/\b(data|prices|blueprints?|crafting|mining|ships? list)\b/.test(t))
      return say('settings', `Dead Orbit updates itself: a minute after it starts (then every 6 hours) it checks for a new version, downloads it in the background and asks to <b>Restart now</b>; if you wait, it installs when you close Dead Orbit. ${set('Data Vault')} has <b>Check for updates</b> and an <b>Update automatically</b> switch. The phone app updates itself when you reopen it. (Data like prices updates separately with <b>Update data</b> on each data tab.)`);
    if (/\bsync\w*\b.{0,20}\b(roster|crew roster|crew list|members)\b|\b(roster|crew roster)\b.{0,20}\bsync\w*\b/.test(t))
      return say('crew', `Press <b>Sync</b> at the top right of the <b>Crew Roster</b>: it fetches the newest roster from your crew right away (over the Internet Crew Link and LAN Sync, whichever are on). It also syncs on its own every 15 seconds.`);
    // Forgot, reset or change a password (1.32): a General or Administrator makes a one-time reset code.
    if (/\b(forg[eo]t\w*|lost|reset\w*|recover\w*|change|changing|new|update|cant remember|can'?t remember|don'?t remember|wrong)\b.{0,25}\bpass ?words?\b|\bpass ?words?\b.{0,25}\b(reset\w*|forg[eo]t\w*|lost|change|recover\w*|not working|doesn'?t work|wrong)\b|\breset code\b/.test(t))
      return say('crew', `Forgot your password? Ask a General or Administrator of your crew: on the <b>Crew Roster</b> they open your card’s <b>Rank &amp; permissions</b> and press <b>Reset password</b>, which gives them a one-time code to send you. On the sign-in screen press <b>Forgot your password?</b> and enter your email, the code and a new password (on a device that never joined, paste an invite code too). A code works once, for 24 hours. Still signed in? Change it in the <b>Command Console</b> (Settings) tab, <b>Internet Crew Link</b> → <b>Change password</b>.`);
    // Code-only logins: save an email login within 24 hours or the crew server removes you.
    if (/\b(save|link|make|set up|add|keep)\b.{0,20}\b(a |my |an )?(email )?(login|log ?in|account)\b|\blogin link\w*\b|\b(removed|kicked|dropped|deleted|taken off) (from|off) (the )?crew\b|\bwhy (was|did|am|were) (i|we|they|people)\b.{0,20}\b(removed|kicked)\b|\b24 hours?\b.{0,30}\b(login|crew|removed)\b|\b(need|have) (to have |to save |to make )?(an? )?(email )?(login|account)\b|\bemail login\b/.test(t) && !/\b(ship|vehicle|rsvp|mission)\b/.test(t))
      return say('settings', `Dead Orbit opens only for people signed in to a crew. You pick your login, an email and a password, when you join with an invite code. Signed out? The sign-in screen asks for that login, no code needed. On another phone or computer, enter an invite code and the same login, and leave the name empty: you get the same profile and rank back. Joined long ago with just a code? Dead Orbit asks you once to <b>Save login</b>. A login with no email is removed from the crew <b>24 hours</b> after joining. You can sign out in the <b>Command Console</b> (Settings) tab, <b>Internet Crew Link</b>.`);
    if (/\b(lan|sync\w*|supabase|crew link|internet crew|same network|across (pcs|computers)|other pcs?|passcode)\b/.test(t) && (how || /\b(turn|set|use|share)\b/.test(t)))
      return say('settings', `${set('LAN Sync')} keeps copies of Dead Orbit on the same network in step when they share a crew passcode (traffic is encrypted with it). Over the internet, <b>Internet Crew Link</b> on the same tab signs in and syncs the crew; <b>Sync now</b> forces it.`);
    if (/\b(data folder|data vault|my data|backup|back up|encrypt\w*|where (is|are) (my|the) (data|saves?|files?)|version of (the app|dead orbit)|app version|what version|which version|version (is|of) (the|this) app)\b/.test(t))
      return say('settings', `${set('Data Vault')} shows where the data is kept (SQLite, AES-256 encrypted) and the app version; <b>Open data folder</b> opens it.`);
    if (/\b(search|ctrl\+?k|ctrl k)\b/.test(t) && (how || /\b(open|use|shortcut|key)\b/.test(t)) && !/\bsearch (for|up)\b/.test(t))
      return say('dashboard', 'Press <b>Ctrl+K</b> anywhere (or click the search box at the top) to search every ship, part, ore, commodity, blueprint, Wikelo trade and tab; I answer in the same box.');
    if (/\b(update|refresh|reload|newest|latest|out of date|outdated|old|new patch)\b/.test(t) && /\b(data|prices|patch|info|numbers)\b/.test(t) && !/\b(ship|commodity|ore)\b.*\bprice\b/.test(t))
      return say('dps', 'The data tabs (DPS Calculator, Mining Survey, Ship Shops, Component Finder, Find It, Crafting, Wikelo Emporium and Blueprints) each have an <b>Update data</b> button that fetches the newest data in one click. Trade prices come from UEX live, with a built-in copy when offline.');
    // Missions, RSVP, countdown, supplies, requests, comms, crew, fleet, DPS fitting
    if (RSVP.test(t) && !/\bwho\b/.test(t)) return say('dashboard', RSVP_HOW);
    // who may make, edit or scrub missions
    if (/\b(who|which ranks?|what ranks?|can (a|an|my)|is (a|an))\b.{0,30}\b(make|create|plan|schedule|add|post|launch|edit|change|scrub|delete|cancel|remove)\b.{0,25}\b(missions?|events?|ops?)\b|\b(missions?|events?) permissions?\b/.test(t) && !/\b(rsvp|supplies|supply|cargo)\b/.test(t))
      return say('setup', `<b>Captains and up</b> can make missions (or anyone a General or Administrator gives the missions permission). Whoever makes a mission can edit or scrub it; other people’s missions only a <b>General</b> or <b>Administrator</b> can change.`);
    if (/\b(make|create|add|plan|schedule|set up|setup|plot|new|start|post|launch|put)\b.{0,20}\b(missions?|events?|ops?|operations?)\b/.test(t) && how && !/\b(supplies|supply|manifest|requests?|items?|members?|people|crew)\b/.test(t))
      return say('setup', `Open <b>Mission Setup</b> (or <b>Create Event</b> / <b>Plot one</b> on a day in Mission Control). Fill in the mission name, date and time, location and briefing, pick the T-minus alerts, then <b>Launch Mission</b>. It needs the missions permission (Captain and up).`);
    if (/\b(edit|change|move|delete|cancel|scrub|remove|reschedule|rename)\b.{0,20}\b(missions?|events?|ops?)\b/.test(t))
      return say('setup', `Open the mission and edit it in <b>Mission Setup</b> (it becomes a Mission Revision): change anything and <b>Save Revision</b>, or <b>Scrub mission</b> to delete it. You can edit or scrub missions you made; other people’s only a General or Administrator can.`);
    if (/\b(countdown|count down|navigation display)\b/.test(t) && how && !/\bexec|hangar|pyam\b/.test(t))
      return say('countdown', `Press <b>Countdown</b> on a mission’s card in Mission Control. It shows the time left, the briefing and who is coming; <b>Esc</b> leaves it.`);
    if ((/\b(supplies|supply|manifest)\b/.test(t) || /\bassign (an? |the )?(item|thing)\b|\b(i'?m|i am) bringing\b|\bbringing something\b/.test(t)) && !comSupplies(q) && (how || /\b(add|assign|commit|bring|track)\b/.test(t)))
      return say('supplies', `On the <b>Cargo Manifest</b> (Supplies) tab, pick the mission and press <b>Add to Manifest</b>: item name, quantity, type, who it’s assigned to and notes. The crew commit what they’re bringing with − / +, and items turn complete when covered.`);
    if ((/\brequests?\b/.test(t) || /\bi (have|got) what (someone|somebody|they|he|she|people|a crewmate|a member) (asked|wanted|needs?|requested)\b|\bask (the |my )?(crew|team|org)\b|\bask (for|someone for) (an? |some )?(escort|help|hand|lift|ride|loan)\b/.test(t)) && (how || /\b(post|make|create|add|claim|cancel|deliver\w*|reopen)\b/.test(t)) && !/\bblueprint|rep\b/.test(t))
      return say('requests', `On the <b>Crew Requests</b> tab press <b>Post request</b>, pick the type (Ore, Item, Ship, Service or Other), say what and how much, where to bring it, a note, and tick urgent or a mission if it’s for one. Anyone who has it presses <b>I have it</b> to claim it (or <b>I can cover it</b> for a ship), and it’s marked delivered when it arrives.`);
    if (/\b(see|check|view|find out|know|tell|show( me)?|look at) who('s| is| are)? (is |are )?(online|on|around|on right now)\b/.test(t) && how)
      return say('comms', 'The <b>Comms</b> tab lists everyone with who is online right now at the top; hover the <b>Online / Offline</b> button in the top bar to see the same list.');
    if (/\ball crew (chat|channel)\b/.test(t) && /\bwhat\b/.test(t))
      return say('comms', 'The <b>All crew</b> channel on the <b>Comms</b> tab is the chat everyone in the crew sees; each mission also has its own channel for the people on it.');
    if (/\b(chat|message|messages|comms|talk to|send a message|dm|channels?)\b/.test(t) && (how || /\b(send|post|talk|write|rename)\b/.test(t)))
      return say('comms', `Open the <b>Comms</b> tab: the <b>All crew</b> channel goes to everyone and each mission has its own channel. Type and press send; the list on the side shows who is online.`);
    if (!/\bwho (is|are) (a|an|the|our)\b/.test(t) && /\b(invite|join|enlist|recruit|add (a )?(new )?(member|person|player|friend|crew\w*)|invite code|promote|demote|permissions?|kick)\b|\b(remove|delete|block|unblock|ban|unban)\b.{0,20}\b(member|person|people|player|someone|somebody|from (the|our|my) crew)\b/.test(t) || /\b(change|give|assign|set)\b.{0,20}\branks?\b(?!.{0,20}\b(with|for)\b)/.test(t))
      return say('crew', `On the <b>Crew Roster</b>, Generals and Administrators press <b>Generate invite code</b> and send the code (the new member uses <b>Join crew</b>). Codes last 24 hours, then a new one is made. Anyone in the <b>Dead Orbit Discord</b> can also get the current code from the Discord bot with <b>/code</b>, shown only to them, or <b>Enlist</b> someone directly. Open a card’s <b>Rank &amp; permissions</b> to change their rank and permissions, <b>Remove</b> them from the crew (their login stops working and the invite code changes), or <b>Block</b> someone who misuses the app: it locks on their computer and phone until you press <b>Unblock</b> in the <b>Blocked</b> tab. Someone forgot their password? <b>Reset password</b> there gives a one-time code for them. To shut out old versions of the app, use <b>Oldest version allowed</b> in Settings, <b>Internet Crew Link</b>.`);
    if (how && /\b(save|store|keep|put)\b.{0,40}\b(to|on|onto|in) my (ship|fleet)\b|\bbuild to my\b/.test(t) && !/\b(put|add|save|register) (a|my|the|another) ships? (in|into|to) my fleet\b/.test(t))
      return say('fleet', 'In the <b>DPS Calculator</b> fit the ship, then save it to your ship in <b>My Fleet</b>: from My Fleet, <b>Fit it in the DPS Calculator</b> opens it there and saves the parts back to that ship.');
    if (how && /\b(back to stock|to stock|stock loadout|undo .{0,20}(loadout|changes)|reset .{0,15}(ship|loadout))\b/.test(t))
      return say('fleet', 'On <b>My Fleet</b>, open the ship and press <b>Back to stock</b> to put its stock parts back.');
    if (/\b(add|save|put|register|log|track|record|remove|delete)\b.{0,25}\b(my fleet|fleet|my ships?|my hangar|ships? i own)\b/.test(t) || (/\bmy fleet\b/.test(t) && how))
      return say('fleet', `On <b>My Fleet</b>, press <b>+ Add a ship</b>, pick it, and give it a name, how you got it, the insurance, where it is parked and notes. <b>Fit it in the DPS Calculator</b> to change its parts and save them back; <b>Back to stock</b> resets them, and <b>Remove from fleet</b> deletes the ship.`);
    if (how && /\b(change|swap|switch|fit|upgrade|replace|customi[sz]e|edit)\b.{0,25}\b(guns?|weapons?|parts?|components?|loadout|shields?|coolers?|power plant|quantum drive)\b/.test(t) && !/\b(buy|sell|price|cost|best|strongest)\b/.test(t))
      return say('dps', `Open the <b>DPS Calculator</b>, pick the ship and click any hardpoint to swap the part; the DPS, shields and the cost of the changes update as you go. From <b>My Fleet</b>, <b>Fit it in the DPS Calculator</b> saves the loadout back to your ship.`);
    if (/\bwikelo\b/.test(t) && /\b(track\w*|star (a |the |my )?(wikelo )?trades?|starred|inventory|count what|mark (it|them|as|a|the|my|what|which|trades?|items?)|keep track|progress|working on)\b/.test(t) && !/\bwhat (does|do) (wikelo|he) (want|need)\b/.test(t))
      return say('wikelo', 'On the <b>Wikelo Emporium</b> tab, star the trades you’re working on and count what you have in <b>My inventory</b>; it shows what is still left to collect across all of them. It is kept on this PC.');
    // What a tab is for, or which tab has something
    const named = t.match(TAB_NAME);
    if (named && (/\b(what|explain|how|tell)\b.{0,25}\b(tab|page|screen)\b|\b(tab|page|screen)\b.{0,12}\b(do|for)\b/.test(t) || (APP_TAB.test(t) && /\bwhat (does|do) .{0,30}\bdo $|\bwhat( is|'s|s) .{0,30} for $|\bhow (does|do) .{0,30} work $/.test(t)))) {
      const v = TAB_OF[named[1]];
      if (v) return say(v, `The <b>${TABS[v][0]}</b> tab: ${TABS[v][1]}.`);
    }
    if (named && !/\bin my fleet\b/.test(t) && /^ (what is|what's|whats|explain|what is in|what's in|whats in|what can i do (in|on)) (the )?(settings|crafting|blueprints|find it|item finder|game log|challenges|mission control|navigation display|cargo manifest|component finder|dps calculator|wikelo emporium|command console|mission setup|crew roster|my fleet|comms|crew requests|mining survey|ship shops|trade routes) $/.test(t)) {
      const v = TAB_OF[named[1]];
      return say(v, `The <b>${TABS[v][0]}</b> tab: ${TABS[v][1]}.`);
    }
    if (/\b(which|what) (tab|page|screen)\b|\b(tab|page|screen) (for|that|with|has|shows)\b|\b(in|on) (the|this|dead orbit) app\b|\bin dead orbit\b/.test(t)) {
      for (const [v, [name, desc, re]] of Object.entries(TABS)) if (re.test(t)) return say(v, `That’s the <b>${name}</b> tab: ${desc}.`);
      return say('dashboard', `The tabs: ${Object.values(TABS).map(([n]) => `<b>${n}</b>`).join(', ')}. Ask “what does the … tab do” for any of them.`);
    }
    if (/\b(what|which) tabs\b|\blist (all )?(the |every )?tabs\b|\ball (the )?tabs\b|\bwhat('s| is) in (the|this) app\b|\bwhat (can|does) (the|this) app do\b/.test(t))
      return say('dashboard', `The tabs: ${Object.values(TABS).map(([n]) => `<b>${n}</b>`).join(', ')}. Ask “what does the … tab do” for any of them.`);
    return null;
  }

  // ---- Your crew: missions, supplies, requests, the roster (the app's live data) ----
  async function crewData(q) {
    let t = ' ' + (ORIG || q).toLowerCase().replace(/[’]/g, "'").replace(/[?!.]/g, ' ').replace(/\s+/g, ' ') + ' ';
    if (!window.App || !App.S || !App.call) return null;
    // "what materials does the Aves Talon helmet need" is crafting, not Talon from the crew
    if (/\b(materials?|craft\w*|recipes?|blueprints?|fabricat\w*|ingredients?)\b/.test(t) && !/\b(missions?|ops?|supplies|supply|requests?|crew)\b/.test(t)) return null;
    const when = (ms) => new Date(ms).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    const dur = (ms) => { const m = Math.round(Math.abs(ms) / 60e3), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60); return d ? `${d} d ${h} h` : h ? `${h} h ${m % 60} min` : `${m} min`; };
    const evNamed = (App && App.S && App.S.events || []).some((e) => e.name && e.name.length >= 3 && t.includes(' ' + e.name.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').trim() + ' '));
    if (!evNamed && !/\b(right now|on now|calendar|planned|fly next|people|everyone|anyone|asking|list|short|missing|own)\b/.test(t) && !/\b(missions?|ops?|operations?|launch\w*|going|coming|flying|rsvp|signed up|supplies|supply|needed|need|needs|requests?|requested|asked for|urgent|claimed|crew|members?|roster|online|rank|role|next|when|where|how long|what time|bring\w*|who has|covered|done|generals?|admins?|administrators?|commanders?|captains?|lieutenants?|sergeants?|corporals?|recruits?|officers?)\b|\bwho (is|are) (a|an|the)\b/.test(t)) return null;
    // the in-game helper starts with nothing loaded: fetch the missions and the roster
    let raw = App.S.events || [];
    if (!raw.length) { try { raw = (await App.call('events.list')) || []; } catch { raw = []; } }
    if (!(App.S.users || []).length) { try { App.S.users = (await App.call('users.list')) || []; } catch { /* offline */ } }
    const evs = raw.filter((e) => !e.deleted).sort((a, b) => a.starts_at - b.starts_at);
    const now = Date.now();
    const upcoming = evs.filter((e) => e.starts_at > now - 2 * 3600e3);
    // a mission named in the question, else the next one
    const named = evs.find((e) => e.name && e.name.length >= 3 && t.includes(' ' + e.name.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').trim() + ' '));
    const ev = named || upcoming[0] || null;
    // the question without the mission's own name ("supply drop" isn't asking about supplies)
    const tq = named ? t.replace(' ' + named.name.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').trim() + ' ', ' ~ ') : t;
    const page = (view, params = {}) => ({ kind: 'Page', name: view, go: ['go', view, params], alt: [] });
    const pt = ' ' + plain(t) + ' ';
    const inQ = (name) => { const n = plain(name); return n.length >= 3 && pt.includes(' ' + n + ' '); };
    const nameIn = (name) => { const n = plain(name); return n.length >= 2 && (pt.includes(' ' + n + ' ') || pt.includes(' ' + n + 's ')); };
    const missionHit = (e) => ({ kind: 'Mission', name: e.name, go: ['go', 'countdown', { id: e.id }], alt: [] });
    const users = (App.S.users || []).filter((u) => !u.deleted);
    const howTo = /\bhow (do|can|to|would)\b/.test(t);

    // A mission by name: when, where, how long until it starts
    if (named && !howTo && /\b(when|where|what time|how long|starts?|starting|location|meet\w*|date|day|until|till|time left|time to)\b/.test(tq) && !/\bwho\b|\b(supplies|supply|need|needs|needed)\b/.test(tq)) {
      const e = named, ahead = e.starts_at > now;
      return done(`<b>${esc(e.name)}</b> is ${esc(when(e.starts_at))} (${ahead ? 'in ' + dur(e.starts_at - now) : 'started ' + dur(e.starts_at - now) + ' ago'})${e.location ? `, at <b>${esc(e.location)}</b>` : ', with no location set'}.`, [`Read the mission ${esc(e.name)}.`], missionHit(e), 'about');
    }
    // All the upcoming missions, or how many
    if (!howTo && (/\b(list|show( me)?|all)\b.{0,25}\b(missions|ops|operations|events)\b|\b(missions|ops) (do )?we have\b|\bhow many (missions|ops|operations|events)\b|\bwhat missions\b(?!.{0,30}\b(give|pay|reward|blueprint))/.test(t))) {
      if (!upcoming.length) return done('No missions are coming up. Make one on the <b>Mission Setup</b> tab.', [], page('setup'), 'about');
      return done(`Next mission: <b>${esc(upcoming[0].name)}</b>. <b>${upcoming.length}</b> mission${upcoming.length === 1 ? '' : 's'} coming up: ${upcoming.slice(0, 8).map((e) => `<b>${esc(e.name)}</b> <small>(${esc(when(e.starts_at))}${e.location ? ', ' + esc(e.location) : ''})</small>`).join(', ')}${upcoming.length > 8 ? ` and ${upcoming.length - 8} more` : ''}.`, [`Read ${evs.length} missions from the crew.`], page('dashboard'), 'about');
    }
    // One supply item: how many still needed, who is bringing it
    if (ev && !howTo && /\b(need|needed|needs|bring\w*|who (has|got|is bringing)|covered|committed|assigned|how many|how much)\b/.test(t)) {
      let items = [];
      try { items = (await App.call('items.list', ev.id)) || []; } catch { items = []; }
      // "i need a magnus iv water bottle" is the shop item, not the crew's "Water"
      const shopItem = itemNamed(t);
      const it = items.filter((i) => i.name && inQ(i.name) && !(shopItem && shopItem.name.length > plain(i.name).length && shopItem.name.includes(plain(i.name)))).sort((a, b) => b.name.length - a.name.length)[0];
      if (it) {
        const got = it.qty_committed || 0, left = Math.max(0, it.qty_needed - got);
        return done(`<b>${esc(it.name)}</b> for <b>${esc(ev.name)}</b>: ${got}/${it.qty_needed} committed${it.status === 'Complete' || !left ? ' (covered)' : `, ${left} still needed`}${it.assigned_to ? `; assigned to <b>${esc(it.assigned_to)}</b>` : '; not assigned to anyone'}.`, [`Read the supplies for ${esc(ev.name)}.`], page('supplies', { id: ev.id }), 'about');
      }
    }
    // The supplies already covered
    if (ev && !howTo && /\b(supplies|supply|items)\b/.test(t) && /\b(done|covered|complete\w*|already|ready|finished|sorted)\b/.test(t)) {
      let items = [];
      try { items = (await App.call('items.list', ev.id)) || []; } catch { items = []; }
      const ok = items.filter((i) => i.status === 'Complete');
      return done(`<b>${esc(ev.name)}</b>: ${ok.length} of ${items.length} supplies covered${ok.length ? ': ' + ok.map((i) => esc(i.name)).join(', ') : ''}.${items.length > ok.length ? ` Still needed: ${items.filter((i) => i.status !== 'Complete').map((i) => esc(i.name)).join(', ')}.` : ''}`, [], page('supplies', { id: ev.id }), 'about');
    }
    // Crew requests: urgent ones, claimed ones, who asked for something, what someone needs
    if (!howTo && /\bwhat (are|is) (people|the crew|everyone|anyone|someone) (asking for|requesting|after|looking for)\b/.test(t)) t = t.replace(/ $/, ' requests ');
    if (!howTo && /\b(requests?|urgent|claimed|asked for|requested|needs?|wants?)\b/.test(t) && !/\b(blueprints?|rep|reputation|supplies|supply)\b/.test(t)) {
      let rs = [];
      try { rs = (await App.call('requests.list')) || []; } catch { rs = []; }
      const live = rs.filter((r) => r.status === 'open' || r.status === 'claimed');
      const row = (r) => `${r.urgent ? '⚠ ' : ''}<b>${esc(r.title)}</b>${r.qty ? ` <small>${n0(r.qty)} ${esc(r.unit || '')}</small>` : ''} for ${esc(r.from)}${r.status === 'claimed' ? ` <small>(claimed by ${esc(r.claimer)})</small>` : ''}`;
      const byTitle = live.filter((r) => r.title && inQ(r.title));
      const who = users.find((u) => u.name && nameIn(u.name));
      if (/\burgent\b/.test(t) && /\brequests?\b|\bany\b|\bwhat\b/.test(t)) {
        const u = live.filter((r) => r.urgent);
        return done(u.length ? `${u.length} urgent request${u.length === 1 ? '' : 's'}: ${u.map(row).join('; ')}.` : 'There are no urgent crew requests right now.', [`Read ${rs.length} requests.`], page('requests'), 'about');
      }
      if (/\bclaimed\b/.test(t) && !byTitle.length) {
        const c = live.filter((r) => r.status === 'claimed');
        return done(c.length ? `${c.length} claimed: ${c.map((r) => `<b>${esc(r.title)}</b> for ${esc(r.from)}, claimed by <b>${esc(r.claimer)}</b>`).join('; ')}.` : 'Nobody has claimed a request yet.', [], page('requests'), 'about');
      }
      if (byTitle.length && /\b(who|asked|requested)\b/.test(t)) {
        return done(byTitle.map((r) => `<b>${esc(r.title)}</b>${r.qty ? ` (${n0(r.qty)} ${esc(r.unit || '')})` : ''} was asked for by <b>${esc(r.from)}</b>${r.urgent ? ' (urgent)' : ''}${r.status === 'claimed' ? `; <b>${esc(r.claimer)}</b> has claimed it` : '; nobody has claimed it yet'}.`).join(' '), [], page('requests'), 'about');
      }
      if (who && /\b(need|needs|requested|asked|requests?|wants?)\b/.test(t)) {
        const mine = live.filter((r) => r.from === who.name);
        return done(mine.length ? `<b>${esc(who.name)}</b> has ${mine.length} open request${mine.length === 1 ? '' : 's'}: ${mine.map(row).join('; ')}.` : `<b>${esc(who.name)}</b> has no open requests.`, [], page('requests'), 'about');
      }
    }
    // The roster: someone's rank, everyone with a rank, how many, who is online
    const who = users.find((u) => u.name && nameIn(u.name));
    if (who && /\b(rank|role|position|title)\b/.test(t) && !howTo) return done(`<b>${esc(who.name)}</b> is a <b>${esc(who.role)}</b>.`, [], page('crew'), 'about');
    const roles = [...new Set([...users.map((u) => u.role), 'General', 'Administrator', 'Commander', 'Captain', 'Lieutenant', 'Sergeant', 'Corporal', 'Recruit', 'Officer'].filter(Boolean))];
    const role = roles.find((r) => new RegExp('\\b' + plain(r) + 's?\\b').test(pt));
    if (role && /\b(who|which|list|show)\b/.test(t) && !howTo && !/\b(rep|reputation|blueprints?|faction|contractor|ships?)\b/.test(t)) {
      const l = users.filter((u) => u.role === role);
      if (!l.length) return done(`Nobody in the crew is a ${esc(role)}.`, [], page('crew'), 'about');
      return done(`${l.length} ${esc(role)}${l.length === 1 ? '' : 's'}: ${l.map((u) => `<b>${esc(u.name)}</b>`).join(', ')}.`, [], page('crew'), 'about');
    }
    if (!howTo && (/\bhow (big|large) is (the |our )?crew\b|\bhow many (members|crew members)\b|\bhow many (people|players) (are )?(in|on) (the |our )?crew\b|\bhow many (people|members) do we have\b/.test(t)))
      return done(`Your crew has <b>${users.length}</b> member${users.length === 1 ? '' : 's'}.`, [], page('crew'), 'about');
    if (!howTo && App.isOnline && /\bwho('s| is)? (is )?online\b|\banyone online\b|\bwho('s| is) on( right)? ?now\b|\bwho is around\b/.test(t)) {
      const on = users.filter((u) => App.isOnline(u.id));
      return done(on.length ? `Online now: ${on.map((u) => `<b>${esc(u.name)}</b>`).join(', ')}.` : 'Nobody in the crew is online right now.', [], page('comms'), 'about');
    }

    if (/\b(next|upcoming|coming up|scheduled)\b.*\b(missions?|ops?|operations?|events?|launch(es)?)\b|\bwhat'?s? (coming up|up next|next)\b|\bcoming up next\b|\bwhen is (the |our )?(next )?(mission|op|operation|launch)\b|\b(missions?|ops?) (today|tonight|this week|soon)\b|\bwhat missions?\b|\bwhen do we (fly|play|go|launch|meet)( next| again)?\b|\bwhat('s| is|s) on the calendar\b|\bwhat do we have (planned|coming up)\b|\bhow long (until|till|to) (the )?(next )?(mission|launch|op)\b/.test(t)) {
      if (!upcoming.length) return done('No missions are coming up. Make one on the <b>Mission Setup</b> tab.', ['Read the crew’s missions: none ahead.'], page('setup'), 'about');
      const e = named || upcoming[0], r = e.rsvp || { list: [] };
      const going = (r.list || []).filter((x) => x.status === 'going').map((x) => x.name);
      const sup = e.supplies || { total: 0, done: 0 };
      const more = upcoming.filter((x) => x !== e).slice(0, 3);
      return done(`Next mission: <b>${esc(e.name)}</b>, ${esc(when(e.starts_at))} (${e.starts_at > now ? 'in ' : 'started '}${dur(e.starts_at - now)}${e.starts_at > now ? '' : ' ago'})${e.location ? ` at ${esc(e.location)}` : ''}. ${going.length ? `${going.length} going: ${list(going.map(esc))}.` : 'Nobody has said they are going yet.'}${sup.total ? ` Supplies: ${sup.done} of ${sup.total} done.` : ''}${more.length ? ` After that: ${more.map((x) => `${esc(x.name)} (${esc(when(x.starts_at))})`).join(', ')}.` : ''}`,
        [`Read ${evs.length} missions from the crew.`], { kind: 'Mission', name: e.name, go: ['go', 'countdown', { id: e.id }], alt: [] }, 'about');
    }
    if (/\bwho('s| is) (going|coming|flying)\b|\bwho (rsvp\w*|r s v p|signed up|is signed up|has signed up|said yes)\b|\bwhat ships? (is|are) (everyone|the crew|people) (bringing|flying)\b/.test(t)) {
      if (!ev) return done('No missions are coming up.', [], page('setup'), 'about');
      const l = (ev.rsvp && ev.rsvp.list) || [];
      const by = (st) => l.filter((x) => x.status === st).map((x) => `${esc(x.name)}${x.ship ? ` <small>(${esc(x.ship)})</small>` : ''}`);
      const g = by('going'), m = by('maybe'), n = by('no');
      return done(`<b>${esc(ev.name)}</b>: ${g.length ? `going: ${g.join(', ')}` : 'nobody going yet'}${m.length ? `; maybe: ${m.join(', ')}` : ''}${n.length ? `; can’t go: ${n.join(', ')}` : ''}.`, [`RSVPs for ${ev.name}.`], { kind: 'Mission', name: ev.name, go: ['go', 'countdown', { id: ev.id }], alt: [] }, 'about');
    }
    if (comSupplies(q)) return null;
    if ((named && /\bwhat (does|do) .{2,40} (still )?need\b/.test(t)) || /\bsupplies\b|\bwhat (do|does) (we|the crew|the mission) (still )?need\b|\bwhat('s| is) (still )?needed\b|\bsupply list\b|\bwhat (are|is) we (short|low|missing)( on| of)?\b|\bwhat are we missing\b/.test(t)) {
      if (!ev) return done('No missions are coming up, so there is no supply list.', [], page('supplies'), 'about');
      let items = [];
      try { items = (await App.call('items.list', ev.id)) || []; } catch { items = []; }
      if (!items.length) return done(`<b>${esc(ev.name)}</b> has no supplies listed yet. Add them on the <b>Supplies</b> tab.`, [], page('supplies', { id: ev.id }), 'about');
      const left = items.filter((i) => i.status !== 'Complete');
      const row = (i) => `${esc(i.name)} <small>(${i.qty_committed || 0}/${i.qty_needed}${i.assigned_to ? `, ${esc(i.assigned_to)}` : ''})</small>`;
      let asks = '';
      if (/\bwhat (does|do) (the |our )?crew (still )?need\b/.test(t)) {
        let rs = [];
        try { rs = (await App.call('requests.list')) || []; } catch { rs = []; }
        const live = rs.filter((r) => r.status === 'open' || r.status === 'claimed');
        if (live.length) asks = ` Crew requests (${live.length}): ${live.slice(0, 10).map((r) => `${r.urgent ? '⚠ ' : ''}<b>${esc(r.title)}</b> for ${esc(r.from)}`).join('; ')}.`;
      }
      return done(`<b>${esc(ev.name)}</b> supplies: ${items.length - left.length} of ${items.length} done. ${left.length ? `Still needed: ${left.slice(0, 12).map(row).join(', ')}${left.length > 12 ? ` and ${left.length - 12} more` : ''}.` : 'Everything is covered.'}${asks}`,
        [`Read ${items.length} supply items for ${ev.name}.`], page('supplies', { id: ev.id }), 'about');
    }
    if (/\b(crew )?requests?\b/.test(t) && /\b(open|any|what|who|list|show|need|pending|unclaimed|my)\b/.test(t) && !/\bblueprint|rep\b/.test(t)) {
      let rs = [];
      try { rs = (await App.call('requests.list')) || []; } catch { rs = []; }
      const live = rs.filter((r) => r.status === 'open' || r.status === 'claimed');
      const mine = /\bmy\b/.test(t) ? live.filter((r) => r.mine || r.claimedByMe) : live;
      if (!mine.length) return done(/\bmy\b/.test(t) ? 'You have no open requests and have claimed none.' : 'There are no open crew requests.', [`Read ${rs.length} requests.`], page('requests'), 'about');
      const row = (r) => `${r.urgent ? '⚠ ' : ''}<b>${esc(r.title)}</b>${r.qty ? ` <small>${n0(r.qty)} ${esc(r.unit || '')}</small>` : ''} for ${esc(r.from)}${r.status === 'claimed' ? ` <small>(claimed by ${esc(r.claimer)})</small>` : ''}`;
      return done(`${mine.length} open request${mine.length === 1 ? '' : 's'}: ${mine.slice(0, 10).map(row).join('; ')}${mine.length > 10 ? `; and ${mine.length - 10} more` : ''}.`, [`Read ${rs.length} requests.`], page('requests'), 'about');
    }
    if (!howTo && /\b(who('s| is) (in|on) (the|our) crew|crew (roster|members?|list)|how many (people|members|crew members)( are)?( in| on)? (the|our) crew|who are the (members|crew)|list (the |all |our |all the )?(crew|members|crew members|people)|(show|list) (me )?(the |our )?(whole )?crew|all (the |our )?members)\b/.test(t)) {
      const us = (App.S.users || []).filter((u) => !u.deleted);
      return done(`Your crew has <b>${us.length}</b> member${us.length === 1 ? '' : 's'}: ${us.map((u) => `${esc(u.name)} <small>(${esc(u.role)})</small>`).join(', ')}.`, [], page('crew'), 'about');
    }
    return null;
  }

  // ---- Ships' loadouts, DPS and shields (the DPS Calculator's own maths) ----
  const DPSV = () => (window.Views && Views.dps && Views.dps.fitFor ? Views.dps : null);
  function dpsName(name) {
    const L = (window.SC_LOADOUT && SC_LOADOUT.ships) || [], n = String(name).toLowerCase();
    const s = L.find((x) => x.n.toLowerCase() === n) || L.find((x) => x.n.toLowerCase().endsWith(' ' + n));
    return s ? s.n : null;
  }
  // A shop ship's sustained DPS with stock parts (null when the DPS data doesn't have it)
  let DPSOF = null;
  function dpsOf(name) {
    if (!window.SC_LOADOUT || !DPSV()) return null;
    if (!DPSOF) { DPSOF = new Map(); for (const r of ranked()) DPSOF.set(r.n, r.f.stats.s); }
    const n = dpsName(name);
    return n && DPSOF.has(n) ? DPSOF.get(n) : null;
  }
  let RANKED = null;
  function ranked() {
    if (!RANKED) RANKED = SC_LOADOUT.ships.filter((x) => !x.gv).map((x) => ({ n: x.n, r: x.r || '', f: DPSV().fitFor(x.n, []) })).filter((x) => x.f);
    return RANKED;
  }
  // ---- A Wikelo or Executive Hangar ship's own parts: "what parts does the wikelo idris come with", "stealth pyam cutlass loadout"
  const SPECIAL_Q = /\b(dps|damage|alpha|burst|firepower|shields?|guns?|weapons?|loadout|components?|parts|power ?plants?|coolers?|quantum drives?|come with|comes with|fitted|equipped|paint|livery|stats|look like|looks like)\b/;
  function specialShip(q) {
    const V = DPSV(), t = ' ' + plain(q) + ' ';
    if (!V || !window.Special || !/\b(wikelos?|pyam|exec(utive)?)\b/.test(t) || !SPECIAL_Q.test(t)) return null;
    if (/\b(want|wants|need|needs|cost|costs|favou?rs?|trades?|bring|buy|sell|where|craft\w*|blueprints?|chances?|odds|edition|compboards?|keycards?|my|vs|versus|compare)\b/.test(t)) return null;
    const words = new Set(t.trim().split(' ')), dull = /^(mk|ii|iii|iv|star|fighter|mod)$/;
    const wantE = /\b(pyam|exec|executive)\b/.test(t), build = /\b(stealth|sneak|sneaky)\b/.test(t) ? 'Stealth' : /\b(military|war)\b/.test(t) ? 'Military' : /\b(industrial|work)\b/.test(t) ? 'Industrial' : '';
    const rate = (s) => {
      const n = plain(s.sp.of).split(' ').slice(1).filter((w) => !dull.test(w)), hit = n.filter((w) => words.has(w)).length;
      return hit ? hit * 10 - n.length + (s.sp.from.includes(wantE ? 'e' : 'w') ? 5 : 0) + (build && s.sp.b.includes(build) ? 3 : 0) : 0;
    };
    const l = Special.ships(SC_LOADOUT).map((s) => [rate(s), s]).filter(([r]) => r > 0).sort((a, b) => b[0] - a[0]);
    if (!l.length) return null;
    const s = l[0][1], f = V.fitFor(s.n, []); if (!f) return null;
    const S = f.stats, r0 = (v) => n0(Math.round(v || 0)), from = Special.where(s).join(' and ') || 'Wikelo', own = Special.parts(SC_LOADOUT, s);
    const kin = l.slice(1).filter(([, x]) => x.sp.of === s.sp.of).map(([, x]) => x);
    return done(`<b>${esc(s.n)}</b> (${esc([from, s.sp.b ? `${s.sp.b.toLowerCase()} build` : ''].filter(Boolean).join(', '))}): ${own.length ? `instead of the plain ship's parts it comes with ${list(own.map(([it, n]) => `${n > 1 ? `${n}× ` : ''}<b>${esc(it.n)}</b>`))}` : 'the same parts as the plain ship'}, and a paint of its own. ${r0(S.s)} sustained DPS, ${S.hp ? `${r0(S.hp)} shield HP` : 'no shields'}.${kin.length ? ` <small>Also: ${list(kin.slice(0, 3).map((x) => esc(x.n)))}.</small>` : ''}`,
      ['The ship\'s own loadout in the Star Citizen game files, worked out with the DPS Calculator\'s maths.'], { kind: 'Special ship', name: s.n, go: ['go', 'dps', { ship: s.n }], alt: [] }, 'specs');
  }
  const LOADOUT_Q = /\b(dps|damage|alpha|burst|sustained|firepower|shields?|shield hp|guns?|weapons?|loadout|components?|power ?plants?|coolers?|quantum drives?|qd|radars?|missiles?|hardpoints?|stock parts|armed)\b/;
  const PART_KIND = [['power', /power ?plants?/, 'out', 'power output', ''], ['cooler', /coolers?/, 'cool', 'cooling', ''], ['shield', /shields?( generators?)?/, 'hp', 'shield HP', ''], ['qd', /quantum( drives?)?|\bqd\b/, 'v', 'speed', '']];
  function shipDps(q) {
    const t = ' ' + q.toLowerCase().replace(/[’]/g, "'") + ' ';
    const V = DPSV();
    if (!V || !window.SC_LOADOUT || !LOADOUT_Q.test(t) || /\bcompare\b|\bvs\.?\b|\bversus\b|\bwhich (has|is|does|one has) (more|less|higher|better|the most)\b|\bmy\b|\bblueprint|\bcraft|\b(runs?|routes?|commodit\w*|haul\w*|trade|trading|cargo|scu)\b/.test(t)) return null;
    // "super hornet" without its "Mk I", "vanguard", "cutlass": findShip reads the words left
    const rankQ = /\b(most|highest|best|top|strongest|biggest|largest)\b/.test(t) && /\b(dps|damage|firepower|shields?|alpha|burst)\b/.test(t);
    let row = findShip(rankQ ? t.replace(/\b(fighters?|gunships?|bombers?)\b/g, ' ') : t, new RegExp(LOADOUT_Q.source + '|\\b(size \\d+|s\\d+|grade [a-d]|alpha|upgrade|better|strongest|fastest)\\b', 'g'));
    const n0s = (v) => n0(Math.round(v || 0));
    // "which ships have quadrant shields" (each ship's shield face type, as the DPS Calculator shows it)
    const FACES = { 1: ['bubble', 'one shield all round, so a hit from any side takes the whole shield down'], 4: ['quadrant', 'four sides (front, back, left, right) that each drop on their own'] };
    const faceQ = t.match(/\b(quadrants?|bubbles?)\b/), faceN = faceQ && (/^q/.test(faceQ[1]) ? 4 : 1);
    if (!row && faceN && /\bshields?\b/.test(t)) {
      const all = SC_LOADOUT.ships.filter((x) => x.sf === faceN).map((x) => x.n);
      return done(`A <b>${FACES[faceN][0]} shield</b> is ${FACES[faceN][1]}. ${all.length} ships and vehicles have one${faceN === 4 ? `: ${all.map(esc).join(', ')}` : ', most small and medium ships; the big ones have quadrant shields'}.`,
        ['The shield face types in the DPS Calculator\'s data (erkul.games).'], { kind: 'Ship', name: all[0], go: ['go', 'dps', { ship: all[0] }], alt: [] }, 'specs');
    }
    // "which ship has the most dps / shields"
    if (!row && /\b(most|highest|best|top|strongest|biggest|largest)\b/.test(t) && /\b(dps|damage|firepower|shields?|alpha|burst)\b/.test(t) && /\b(ships?|fighters?|vehicles?|gunships?)\b/.test(t)) {
      const shield = /\bshields?\b/.test(t) && !/\bdps|damage|firepower\b/.test(t);
      const key = shield ? 'hp' : /\balpha\b/.test(t) ? 'a' : /\bburst\b/.test(t) ? 'b' : 's';
      const label = { hp: 'shield HP', a: 'alpha', b: 'burst DPS', s: 'sustained DPS' }[key];
      let pool = ranked();
      if (/\bfighters?\b/.test(t)) pool = pool.filter((x) => /fighter/i.test(x.r));
      const top = [...pool].sort((a, b) => b.f.stats[key] - a.f.stats[key]).slice(0, 5);
      return done(`Most ${label} with stock parts: ${top.map((x) => `<b>${esc(x.n)}</b> (${n0s(x.f.stats[key])})`).join(', ')}.`,
        [`Worked out ${pool.length} ships with the DPS Calculator's maths (stock loadouts, erkul.games data).`], { kind: 'Ship', name: top[0].n, go: ['go', 'dps', { ship: top[0].n }], alt: [] }, 'specs');
    }
    if (!row) return null;
    // a part named after the ship ("Argo MOTH Missile Launcher") is a part question
    const pq = plain(q), part = Search.query(topicText(q, 'buy') || pq, 4).find((h) => h.kind === 'Component' && pq.includes(plain(h.name)) && plain(h.name).length > plain(row.name).length + 3);
    if (part) return null;
    // the question's own words, not the ship's name ("L-22 Alpha Wolf" asks nothing about alpha)
    if (!LOADOUT_Q.test(t.replace(row.name.toLowerCase(), ' '))) return null;
    const name = dpsName(row.name);
    if (!name) return null;
    const f = V.fitFor(name, []);
    if (!f) return null;
    const hit = { kind: 'Ship', name: row.name, go: ['go', 'dps', { ship: name }], alt: [] };
    // "best power plant for a gladius"
    const pk = PART_KIND.find(([, re]) => re.test(t));
    // "best size 3 gun for a gladius": the ship's gun sizes, guns ranked by DPS
    if (!pk && /\b(guns?|weapons?|cannons?|repeaters?|gatlings?)\b/.test(t) && /\b(best|better|upgrade|strongest|top|highest)\b/.test(t)) {
      const guns = f.parts.filter((x) => x.kind === 'gun');
      if (!guns.length) return done(`The <b>${esc(row.name)}</b> has no guns you can change.`, [], hit, 'specs');
      const sm = t.match(/\bsize (\d+)\b|\bs(\d+)\b/), sizes = [...new Set(guns.map((x) => x.size))].sort((a, b) => b - a);
      const size = sm ? +(sm[1] || sm[2]) : sizes[0];
      const seen = new Set();
      const all = SC_LOADOUT.items.filter((it) => it.k === 'gun' && it.s === size && it.f !== 'Pod' && it.x && !it.x.beam && it.x.b && !seen.has(it.n) && seen.add(it.n)).sort((a, b) => b.x.b - a.x.b);
      const opts = all.slice(0, 5), cost = (it) => (it.b && it.b.length ? Math.min(...it.b.map((x) => x[1])) : null);
      const buy = all.find((it) => cost(it) != null), buyAt = buy && SC_LOADOUT.shops[[...buy.b].sort((x, y) => x[1] - y[1])[0][0]];
      const fits = sizes.includes(size);
      return done(`The <b>${esc(row.name)}</b> has gun mounts for size ${list(sizes.map(String))} (stock: ${list([...new Set(guns.map((x) => `${esc(x.name)} S${x.size}`))])}).${fits ? '' : ` It has no size ${size} gun mount, but here are the best size ${size} guns anyway.`} Best size ${size} guns by DPS: ${opts.map((it) => `<b>${esc(it.n)}</b> (${esc(it.c)} ${esc(it.f)}, ${n0s(it.x.b)} DPS, ${cost(it) != null ? `${n0(cost(it))} aUEC` : 'not in shops'})`).join(', ')}.${buy && !opts.slice(0, 1).includes(buy) ? ` Best you can buy: <b>${esc(buy.n)}</b> (${n0s(buy.x.b)} DPS, ${n0(cost(buy))} aUEC${buyAt ? ` at ${esc(buyAt[0])}, ${esc(buyAt[1])}` : ''}).` : ''} Fit one in the DPS Calculator to see heat, power and the ship’s total.`,
        [`Size ${size} ship guns in the DPS Calculator's data, ranked by DPS (damage per shot × shots a second).`], hit, 'specs');
    }
    if (pk && /\b(best|better|upgrade|strongest|fastest|should i|top)\b/.test(t)) {
      const [kind, , stat, label] = pk;
      const stock = f.parts.filter((x) => x.kind === kind);
      if (!stock.length) return done(`The <b>${esc(row.name)}</b> has no ${label === 'speed' ? 'quantum drive' : kind === 'power' ? 'power plant' : kind} slot the app knows.`, [], hit, 'specs');
      const size = Math.max(...stock.map((x) => x.size));
      const seen = new Set();
      const opts = SC_LOADOUT.items.filter((it) => it.k === kind && it.s === size && it.x && it.x[stat] != null && !seen.has(it.n) && seen.add(it.n)).sort((a, b) => b.x[stat] - a.x[stat]).slice(0, 4);
      const word = { power: 'power plant', cooler: 'cooler', shield: 'shield generator', qd: 'quantum drive' }[kind];
      return done(`The <b>${esc(row.name)}</b> takes size ${size} ${word}s (stock: ${list([...new Set(stock.map((x) => esc(x.name)))])}). Best by ${label}: ${opts.map((it) => `<b>${esc(it.n)}</b> (grade ${esc(it.g || '?')}, ${n0s(it.x[stat])}${stat === 'v' ? ' m/s' : ''})`).join(', ')}. Fit one in the DPS Calculator to see the whole ship’s numbers, and the Parts tab for where to buy it.`,
        [`Size ${size} ${word}s in the DPS Calculator's data, ranked by ${label}.`], hit, 'specs');
    }
    const S = f.stats;
    const face = S.hp ? FACES[(SC_LOADOUT.ships.find((x) => x.n === name) || {}).sf] : null;
    // "what type of shield does a carrack have"
    if (face && /\bshields?\b/.test(t) && (faceN || /\b(type|kind|sort|faces?|sides?|sided)\b/.test(t)))
      return done(`The <b>${esc(name)}</b> has a <b>${face[0]} shield</b>: ${face[1]}. With stock parts it holds ${n0s(S.hp)} HP and regains ${n0s(S.rg)}/s.`,
        ['The shield face type in the DPS Calculator\'s data (erkul.games).'], hit, 'specs');
    const lo = window.MyFleet ? MyFleet.loadout({ ship: name, fit: [] }) : null;
    const want = /\bguns?|weapons?|armed\b/.test(t) ? ['Weapons'] : /\bmissiles?\b/.test(t) ? ['Missiles'] : /\bshields?\b/.test(t) && !/\bdps\b/.test(t) ? ['Shields'] : /\bpower\b/.test(t) ? ['Power'] : /\bcoolers?\b/.test(t) ? ['Cooling'] : /\bquantum|qd\b/.test(t) ? ['Quantum drive'] : /\bloadout|components?|parts|hardpoints?\b/.test(t) ? ['Weapons', 'Missiles', 'Shields', 'Power', 'Cooling', 'Quantum drive', 'Radar'] : ['Weapons'];
    const groups = lo ? lo.groups.filter((g) => want.includes(g.title)).map((g) => `<b>${esc(g.title)}:</b> ${g.items.map((x) => `${x.n > 1 ? `${x.n}× ` : ''}${esc(x.name)} (S${x.size})`).join(', ')}`) : [];
    // "what power plant does a gladius have": the part first, then the numbers
    if (groups.length && !/\b(dps|damage|alpha|burst|sustained|firepower|loadout|stock parts)\b/.test(t) && !(want[0] === 'Shields' && /\bshield hp\b/.test(t)))
      return done(`${groups.join('<br>')}<br><small>${esc(name)} with stock parts: ${n0s(S.s)} sustained DPS, ${S.hp ? `${n0s(S.hp)} shield HP` : 'no shields'}.</small>`,
        [`The stock loadout in the DPS Calculator's data (erkul.games).`], hit, 'specs');
    if (!groups.length && want.length === 1 && !/\b(dps|damage|alpha|burst|sustained|firepower|loadout|stock parts)\b/.test(t))
      return done(`<b>${esc(want[0])}:</b> none in the stock loadout.<br><small>${esc(name)} with stock parts: ${n0s(S.s)} sustained DPS, ${S.hp ? `${n0s(S.hp)} shield HP` : 'no shields'}.</small>`,
        [`The stock loadout in the DPS Calculator's data (erkul.games).`], hit, 'specs');
    return done(`<b>${esc(name)}</b> with stock parts: <b>${n0s(S.s)} sustained DPS</b>, ${n0s(S.b)} burst, ${n0s(S.a)} alpha; ${S.misN ? `${S.misN} missiles (${n0s(S.mis)} damage)` : 'no missiles'}; ${S.hp ? `${n0s(S.hp)} shield HP (${n0s(S.rg)}/s regen${face ? `, ${face[0]}` : ''})` : 'no shields'}.${groups.length ? '<br>' + groups.join('<br>') : ''}`,
      [`Worked out with the DPS Calculator's maths on the stock loadout (erkul.games data).`], hit, 'specs');
  }

  // ---- Kinds of parts: "best size 3 ballistic cannon", "where to buy a size 3 laser repeater",
  // "what size 2 weapons are there", "best size 2 cooler". Ranked with the DPS Calculator's
  // part data (erkul.games), prices and shops from the same data.
  const GUN_CLASS = [['Laser', /\blasers?\b/], ['Ballistic', /\bballistics?\b/], ['Distortion', /\bdistortions?\b/], ['Neutron', /\bneutrons?\b/], ['Plasma', /\bplasmas?\b/], ['Tachyon', /\btachyons?\b/], ['Mass Driver', /\bmass ?drivers?\b/]];
  const GUN_FAM = [['Cannon', /\bcannons?\b/], ['Repeater', /\brepeaters?\b/], ['Gatling', /\bgatlings?\b/], ['Scattergun', /\bscatter ?guns?\b|\bship shotguns?\b|\bshotguns? (for|on) (a |an |my |the )?(ship|fighter)\b|\bs\d shotguns?\b|\bsize \d shotguns?\b/], ['Beam', /\bbeams?\b/]];
  const PART_CAT = [
    ['cooler', /\bcoolers?\b/, 'cool', 'cooling', 'cooler'],
    ['shield', /\bshields?( generators?)?\b/, 'hp', 'shield HP', 'shield generator'],
    ['power', /\bpower ?plants?\b/, 'out', 'power output', 'power plant'],
    ['qd', /\bquantum ?drives?\b|\bqds?\b/, 'v', 'quantum speed', 'quantum drive'],
    ['missile', /\b(missiles?|torpedo(es|s)?|bombs?)\b/, 'd', 'damage', 'missile'],
    ['radar', /\bradars?\b/, null, '', 'radar'],
  ];
  const PART_FILLER = /\b(best|better|highest|top|most|strongest|good|great|greatest|recommend\w*|dps|damage|alpha|burst|where|buy|buying|purchase|get|find|can|could|should|would|i|we|you|a|an|the|what|whats|which|are|is|there|list|all|show|me|cheapest|cheap|price|prices|cost|costs|how|much|does|do|for|in|to|of|at|sell|sells|sold|shop|shops|store|weapons?|guns?|ship|ships|size|sizes|grade|class|s\d+|\d+|[a-d]|any|available|kinds?|types?|options?|one|ones|that|with|and|or|by|on|it|my|from|fastest|biggest|most|highest|output|speed|hp|cooling|generators?|plants?|drives?|ever|game|star|citizen|sc|right|now|currently|exist|exists|options?)\b/g;
  function partQuery(q) {
    const L = window.SC_LOADOUT;
    if (!L || !L.items) return null;
    const t = ' ' + q.toLowerCase().replace(/[’]/g, "'").replace(/[?!,.]/g, ' ').replace(/\bs(\d+)\b/g, 'size $1').replace(/\bsize-(\d+)/g, 'size $1') + ' ';
    if (/\b(blueprint|craft\w*|wikelo|mining|mine|salvag\w*|tractor|fps|rifles?|pistols?|smgs?|snipers?|armou?r)\b/.test(t)) return null;
    if (/\b(ships?|vehicles?|fighters?)\b.*\bwith\b/.test(t)) return null; // "cheapest ship with a quantum drive" asks for a ship
    const cls = GUN_CLASS.filter(([, re]) => re.test(t)), fam = GUN_FAM.filter(([, re]) => re.test(t));
    const gun = cls.length || fam.length || /\b(weapons?|guns?)\b/.test(t);
    const cat = gun ? null : PART_CAT.find(([, re]) => re.test(t));
    if (!gun && !cat) return null;
    // a named part ("deadbolt cannon", "attrition-3", "fr-66") is answered as that part
    if (/\b[a-z]+-\d+|\b\d+-[a-z]+|\b[a-z]+\d+[a-z]*\b/.test(t.replace(/\bsize \d+/g, ' '))) return null;
    let rest = t;
    for (const [, re] of [...GUN_CLASS, ...GUN_FAM, ...PART_CAT.map((c) => [0, c[1]])]) rest = rest.replace(new RegExp(re.source, 'g'), ' ');
    rest = rest.replace(PART_FILLER, ' ').replace(/['-]/g, ' ').replace(/\b[a-z]{1,2}\b/g, ' ').trim();
    if (rest) return null;
    const sm = t.match(/\bsize (\d+)\b/), size = sm ? +sm[1] : null;
    const gm = t.match(/\bgrade ([a-d])\b/), grade = gm ? gm[1].toUpperCase() : null;
    const best = /\b(best|better|highest|top|most|strongest|good|great|greatest|recommend\w*|fastest|biggest)\b|\b(dps|damage|alpha)\b/.test(t);
    const buy = /\b(where|buy|buying|purchase|cheapest|cheap|price|prices|cost|costs|how much|sold|shop|store)\b/.test(t);
    // pick the items
    const kind = gun ? 'gun' : cat[0];
    const beams = fam.some(([f]) => f === 'Beam');
    const seen = new Set();
    let rows = L.items.filter((it) => it.k === kind && !seen.has(it.n) && seen.add(it.n));
    const steps = [];
    if (gun) {
      rows = rows.filter((it) => it.f !== 'Pod' && (beams || it.f !== 'Beam'));
      if (cls.length) rows = rows.filter((it) => cls.some(([c]) => it.c === c));
      if (fam.length) rows = rows.filter((it) => fam.some(([f]) => it.f === f));
    }
    // missiles, torpedoes and bombs are different racks: keep the one asked for
    let sub = null;
    if (kind === 'missile') {
      sub = /\btorpedo/.test(t) ? ['Torpedo', 'torpedoe'] : /\bbombs?\b/.test(t) ? ['Bomb', 'bomb'] : /\bground\b/.test(t) ? ['GroundVehicleMissile', 'ground vehicle missile'] : ['Missile:Missile', 'missile'];
      rows = rows.filter((it) => String(it.t).includes(sub[0]));
    }
    const what = gun ? `${cls.map((c) => c[0].toLowerCase()).join('/') || ''} ${fam.map((f) => f[0].toLowerCase()).join('/') || 'weapon'}`.trim() : sub ? sub[1] : cat[4];
    steps.push(`Ship ${what}s in the DPS Calculator's data (erkul.games): ${rows.length}.`);
    if (size != null) { rows = rows.filter((it) => it.s === size); steps.push(`Kept size ${size}: ${rows.length} left.`); }
    if (grade) { rows = rows.filter((it) => it.g === grade); steps.push(`Kept grade ${grade}: ${rows.length} left.`); }
    const label = `${size != null ? `size ${size} ` : ''}${grade ? `grade ${grade} ` : ''}${what}`;
    const hitFor = (it) => { const p = window.SC_PARTS && SC_PARTS.parts.findIndex((x) => x[0] === it.n); return p >= 0 ? { kind: 'Component', name: it.n, go: ['go', 'parts', { part: p }], alt: [] } : { kind: 'Page', name: 'Parts', go: ['go', 'parts', {}], alt: [] }; };
    if (!rows.length) return done(`The app has no ${esc(label)} in its part data.${gun && size != null ? ' Ship weapons go from size 1 to 10; check the size.' : ''}`, steps, { kind: 'Page', name: 'Parts', go: ['go', 'parts', {}], alt: [] }, 'specs');
    const price = (it) => (it.b && it.b.length ? Math.min(...it.b.map((x) => x[1])) : null);
    const shopOf = (it) => { const b = [...(it.b || [])].sort((x, y) => x[1] - y[1])[0]; const s = b && L.shops[b[0]]; return s ? `${s[0]}, ${s[1]}` : null; };
    const stat = gun ? (/\balpha\b/.test(t) ? 'a' : 'b') : cat[2];
    const statLabel = gun ? (stat === 'a' ? 'alpha damage' : 'DPS') : cat[3];
    const sv = (it) => (stat && it.x && it.x[stat] != null && !(gun && it.x.beam) ? it.x[stat] : null);
    const fmt = (it, withPrice) => {
      const bits = [`S${it.s}`, gun ? `${it.c} ${it.f}` : null, it.g && `grade ${it.g}`, sv(it) != null && `${n0(sv(it))}${stat === 'v' ? ' m/s' : ''} ${statLabel}`, withPrice && (price(it) != null ? `${n0(price(it))} aUEC` : 'not in shops')].filter(Boolean);
      return `<b>${esc(it.n)}</b> (${esc(bits.join(', '))})`;
    };
    if (buy && !best) {
      const sold = rows.filter((it) => price(it) != null).sort((a, b) => price(a) - price(b));
      steps.push(`${sold.length} of them are sold in shops; sorted by price.`);
      if (!sold.length) return done(`None of the ${n0(rows.length)} ${esc(label)}s in the app is sold in a shop (they come with ships, from missions or crafting): ${list(rows.slice(0, 6).map((it) => fmt(it, false)))}.`, steps, hitFor(rows[0]), 'buy');
      const top = sold.slice(0, 5);
      return done(`${sold.length === 1 ? 'One' : n0(sold.length)} ${esc(label)}${sold.length === 1 ? ' is' : 's are'} sold in shops. Cheapest: ${list(top.map((it) => `${fmt(it, true)} at ${esc(shopOf(it))}`))}${sold.length > 5 ? `, and ${sold.length - 5} more` : ''}.`, steps, hitFor(top[0]), 'buy');
    }
    if (best && stat) {
      const tie = (a, b) => ((b.x && b.x.rg) || 0) * (kind === 'shield') - ((a.x && a.x.rg) || 0) * (kind === 'shield') || (price(a) == null) - (price(b) == null) || String(a.g || 'Z').localeCompare(String(b.g || 'Z')) || (price(a) ?? 1e12) - (price(b) ?? 1e12);
      let ranked = rows.filter((it) => sv(it) != null).sort((a, b) => sv(b) - sv(a) || tie(a, b));
      // "best size 1 cooler i can buy": only the ones in shops
      if (/\b(i|you|we) can buy\b|\bcan (i|you|we) buy\b|\bbuyable\b|\bin shops?\b|\bfor sale\b/.test(t) && ranked.some((it) => price(it) != null)) { ranked = ranked.filter((it) => price(it) != null); steps.push(`Kept the ones sold in shops: ${ranked.length}.`); }
      steps.push(`Ranked by ${statLabel}${gun && stat === 'b' ? ' (damage per shot × shots a second, before heat and power, like erkul’s part list)' : ''}, highest first.`);
      if (size == null && gun) steps.push('No size given, so bigger guns come first; ask for a size to compare like with like.');
      const top = ranked.slice(0, 5), shop = shopOf(top[0]);
      const buyable = ranked.find((it) => price(it) != null);
      const tail = shop ? ` The ${esc(top[0].n)} is cheapest at ${esc(shop)}.`
        : buyable ? ` The ${esc(top[0].n)} isn’t sold in shops; the best you can buy is the <b>${esc(buyable.n)}</b> (${n0(sv(buyable))}${stat === 'v' ? ' m/s' : ''} ${statLabel}, ${n0(price(buyable))} aUEC at ${esc(shopOf(buyable))}).`
        : ' None of them is sold in shops.';
      if (!shop && buyable) steps.push('Parts marked “not in shops” come with ships, from missions, loot or crafting.');
      return done(`Best ${esc(label)}${top.length > 1 ? 's' : ''} by ${statLabel}: ${list(top.map((it) => fmt(it, true)))}.${tail}`, steps, hitFor(buyable && !shop ? buyable : top[0]), 'specs');
    }
    // "what size 2 weapons are there"
    const all = [...rows].sort((a, b) => (sv(b) ?? -1) - (sv(a) ?? -1) || a.n.localeCompare(b.n));
    return done(`${n0(all.length)} ${esc(label)}${all.length === 1 ? '' : 's'} in the app${stat ? `, by ${statLabel}` : ''}: ${list(all.slice(0, 12).map((it) => fmt(it, true)))}${all.length > 12 ? `, and ${all.length - 12} more` : ''}.`, steps, hitFor(all[0]), 'specs');
  }

  // ---- Mining lasers, salvage heads, tractor beams: "best mining laser for a mole",
  // "where can i buy a tractor beam". Lasers from the Mining tab's data (scminer.rocks),
  // shops from the Parts data (erkul.games).
  // Handheld guns and armor (the Gear tab): "p4-ar dps", "gallant vs p4-ar", "best smg", "how many shots to kill
  // with the gallant against heavy armor", "what attachments fit the p8-sc", "how much does heavy armor stop"
  function kitQ(q) {
    const C = window.GearCalc, K = window.SC_KIT; if (!C || !K) return null;
    const t = ' ' + plain(q) + ' ';
    if (/\b(buy|sell|sells|sold|price|prices|cost|costs|cheapest|cheap|aUEC|shops?|stores?|where|craft\w*|blueprints?|recipe|wikelo|ships?|missions?|ammo|magazines? for)\b/i.test(t)) return null;
    const ARM = { no: 'none', without: 'none', undersuit: 'undersuit', light: 'light', medium: 'medium', heavy: 'heavy' };
    const am = t.match(/\b(no|without|light|medium|heavy) (?:armou?r|suit)\b|\b(undersuit|unarmou?red)\b/), w = am && (am[1] || am[2]);
    const armor = w ? ARM[w] || (/^unarm/.test(w) ? 'none' : null) : null, dm = t.match(/\b(\d{1,3}) ?(?:m|meters?|metres?)\b/), at = dm ? +dm[1] : 20;
    const label = (a) => C.ARMORS.find((x) => x[0] === a)[1].toLowerCase();
    const num = (v) => (v >= 100 ? n0(Math.round(v)) : String(+v.toFixed(1))), s2 = (v) => `${v.toFixed(2)} s`;
    const src = 'From the game files, in the Gear tab: every pellet hits, 100 health, no overheating.';
    const go = (p, name = 'Gear') => ({ kind: 'Page', name, go: ['go', 'gear', p], alt: [] });
    // the guns named, longest name first; "Gallant" is enough for "Gallant Rifle"
    const guns = []; let rest = t;
    for (const [n, g] of K.guns.flatMap((g) => { const full = plain(g.n), short = full.replace(/ (twin |laser |energy |assault |sniper |frag |pulse |mod |grenade |rocket )*(rifle|pistol|smg|lmg|hmg|shotgun|crossbow|launcher|railgun)$/, ''); return [[full, g], [short, g]]; }).sort((a, b) => b[0].length - a[0].length)) {
      if (n.length < 3 || !rest.includes(` ${n} `) || guns.includes(g)) continue; guns.push(g); rest = rest.replace(` ${n} `, ' ~ ');
    }
    guns.sort((a, b) => t.indexOf(plain(a.n).split(' ')[0]) - t.indexOf(plain(b.n).split(' ')[0]));
    const shot = (g, a) => { const o = { at, who: 'player', armor: a, zone: 'torso' }, { i, r } = C.best(g, o); return { i, r, mode: g.m[i][0] }; };
    const kills = (r) => (r.out ? `out of range at ${at} m` : r.beam ? `${s2(r.ttk)} of beam` : `${r.shots} shot${r.shots === 1 ? '' : 's'} (${s2(r.ttk)}${r.reload ? ' plus a reload' : ''})`);
    if (guns.length >= 2 && /\b(vs|versus|or|better|compare|compared|against|than|and|difference)\b/.test(t)) {
      const two = guns.slice(0, 2).map((g) => ({ g, ...shot(g, armor || 'medium') })), [a, b] = two, win = a.r.ttk <= b.r.ttk ? a : b;
      return done(`${two.map((x) => `<b>${esc(x.g.n)}</b>: ${num(x.r.dps)} damage a second${!x.r.beam && x.r.burst > 1 && x.r.hold < x.r.dps - 0.5 ? ` (${num(x.r.hold)} with its pauses)` : ''}, ${kills(x.r)} to the torso in ${label(armor || 'medium')}`).join('; ')}. ${a.r.ttk === b.r.ttk ? 'They are as quick as each other' : `The <b>${esc(win.g.n)}</b> kills faster`} at ${at} m.`, [src], go({ gun: win.g.n, at }, win.g.n));
    }
    if (guns.length) {
      const g = guns[0], x = shot(g, armor || 'medium'), r = x.r;
      if (/\b(attachments?|scopes?|optics?|sights?|barrels?|suppressors?|silencers?|underbarrels?|compensators?|stabilizers?)\b/.test(t)) {
        const kinds = [['br', 'barrel'], ['op', 'optic'], ['ub', 'underbarrel']].map(([k, l]) => [l, C.options(g, k)]), all = kinds.map(([l, o]) => (o.length ? `${o.length} ${l}${o.length === 1 ? '' : 's'} (${o.slice(0, 3).map((y) => esc(y.n)).join(', ')}${o.length > 3 ? '…' : ''})` : `no ${l}`));
        return done(`The <b>${esc(g.n)}</b> takes ${list(all)}. The Gear tab shows what each one changes.`, [src], go({ gun: g.n }, g.n));
      }
      if (/\b(shots?|kill|kills|killing|ttk|bullets?|hits?)\b/.test(t) && !/\b(a|per) shot\b/.test(t)) {
        const on = armor ? [armor] : ['none', 'light', 'medium', 'heavy'];
        return done(`With the <b>${esc(g.n)}</b> at ${at} m, a player's torso takes ${list(on.map((a) => `${kills(shot(g, a).r)} in ${label(a)}`))}.`, [src], go({ gun: g.n, at, ...(armor ? { armor } : {}) }, g.n));
      }
      if (/\b(dps|damage|stats?|rpm|rate of fire|fire rate|fires?|spread|velocity|range|magazine|mag|rounds|hold|holds|strong|good|hard)\b/.test(t)) {
        return done(`The <b>${esc(g.n)}</b> (${esc(x.mode)}) does <b>${num(r.dps)} damage a second</b>${r.beam ? '' : `: ${num(r.per)} a shot at ${n0(Math.round(r.rpm))} rounds a minute`}. ${n0(r.cap)} in the magazine${g.er ? `, effective to ${g.er} m` : ''}${r.drop ? `, weaker after ${n0(r.drop)} m` : ''}. In ${label(armor || 'medium')} the torso takes ${kills(r)}.`, [src], go({ gun: g.n }, g.n));
      }
      return null;
    }
    // the best of a kind
    const kind = [['SMG', /\b(smgs?|submachine guns?)\b/], ['LMG', /\b(lmgs?|light machine guns?)\b/], ['Sniper', /\b(snipers?|sniper rifles?)\b/], ['Shotgun', /\bshotguns?\b/], ['Pistol', /\b(pistols?|sidearms?|handguns?)\b/], ['Rifle', /\b(rifles?|assault rifles?)\b/]].find(([, re]) => re.test(t));
    const hand = /\b(fps|handheld|hand held|personal|on foot) (guns?|weapons?)\b/.test(t);
    if ((kind || hand) && /\b(best|strongest|highest|most damage|most powerful|top|deadliest|fastest|quickest)\b/.test(t)) {
      const sec = /\b(dps|damage a second|damage per second)\b/.test(t), l = K.guns.filter((g) => (kind ? g.t === kind[0] : g.t !== 'Launcher')).map((g) => ({ g, ...shot(g, armor || 'medium') })).sort((a, b) => (sec ? b.r.dps - a.r.dps : a.r.ttk - b.r.ttk || b.r.dps - a.r.dps)).slice(0, 3);
      return done(`${sec ? 'Most damage a second' : `Quickest to kill a player in ${label(armor || 'medium')}`}${kind ? ` of the ${kind[0] === 'SMG' || kind[0] === 'LMG' ? kind[0] : kind[0].toLowerCase()}s` : ''} at ${at} m: ${list(l.map((x) => `<b>${esc(x.g.n)}</b> (${sec ? `${num(x.r.dps)} DPS` : kills(x.r)})`))}.`, [src], go({ gun: l[0].g.n, at, view: 'guns' }, l[0].g.n));
    }
    if (/\b(build|building|put together|plan|design|try on)\b.{0,12}\b(armou?r( sets?)?|suits?|outfits?)\b/.test(t) && !itemNamed(q)) return done('On the <b>Gear</b> tab, press <b>Armor</b>: pick a helmet, core, arms, legs, undersuit and backpack on the left (<b>Whole set</b> puts on everything that matches). You see it in 3D with its protection per body part, room and weight, and <b>Save</b> keeps it.', ['From the app’s own Gear tab.'], go({ view: 'armor' }), 'about');
    // what armor does
    if (/\barmou?r\b/.test(t) && !itemNamed(q) && /\b(protect\w*|stops?|stop|reduce\w*|reduction|less damage|damage resist\w*|difference|better)\b/.test(t) && /\b(light|medium|heavy)\b/.test(t))
      return done(`Armor lets less damage through to the body part it covers: ${list(C.ARMORS.filter((a) => a[2] < 1).map((a) => `${esc(a[1].toLowerCase().replace(' only', ''))} stops <b>${Math.round((1 - a[2]) * 100)}%</b>`))}. Put a set together in the Gear tab to see it per body part.`, ['From the game files.'], go({ view: 'armor' }));
    return null;
  }
  // "onyx facilities on hurston", "how many security posts on microtech", "where are the wikelo emporiums": a kind of place
  function placeKindQ(q) {
    const NC = window.NavCats; if (!NC || !window.SC_NAV || /\b(mine|ores?|buy|sell|missions?|ships?|blueprints?)\b/.test(plain(q))) return null;
    const one = (s) => s.replace(/ies\b/g, 'y').replace(/(us|ss)\b/g, '$1_').replace(/s\b/g, '').replace(/_/g, ''), t = ' ' + one(plain(q)) + ' ';
    const WORDS = { gateway: ['jump gateway', 'jump gate', 'jump point'], onyx: ['onyx facility', 'asd facility', 'onyx'], security: ['security post'], shelter: ['aid shelter', 'emergency shelter'], cave: ['cave'], race: ['racetrack', 'race track'], comm: ['comm array'], scrap: ['salvage yard', 'scrapyard'], laser: ['orbital laser platform', 'orbital laser'], align: ['alignment facility'], data: ['data center'], asteroid: ['asteroid base'] };
    const c = NC.LIST.find(([k, l]) => k !== 'sight' && k !== 'outpost' && (WORDS[k] || [one(plain(l))]).some((w) => t.includes(` ${w} `))); if (!c) return null;
    let left = t; for (const w of WORDS[c[0]] || [one(plain(c[1]))]) left = left.replace(` ${w} `, ' ');
    const S = SC_NAV.systems.map((s) => s.n), sys = S.find((n) => left.includes(` ${n.toLowerCase()} `)), all = SC_NAV.places.filter((p) => NC.of(p) === c[0]);
    const body = [...new Set(all.map((p) => p.b))].concat((SC_NAV.bodies || []).map((b) => b.n)).filter((b) => b && !S.includes(b) && left.includes(` ${one(plain(b))} `)).sort((a, b) => b.length - a.length)[0];
    for (const n of [body && one(plain(body)), sys && sys.toLowerCase()]) if (n) left = left.replace(` ${n} `, ' ');
    if (left.replace(/\b(where|what|which|how|many|much|i|are|there|the|a|an|all|any|of|on|in|at|around|near|can|do|we|find|show|me|list|every|system|moon|planet|located?|have|has|got|doe)\b/g, '').trim()) return null; // something else is asked
    const l = all.filter((p) => (!body || p.b === body) && (!sys || p.sys === sys)), at = body || sys, name = c[1].toLowerCase().replace(/^(wikelo|onyx)/, (x) => x[0].toUpperCase() + x.slice(1));
    if (!l.length) return done(`The app has no ${esc(name)} ${body ? 'on ' : 'in '}${esc(at)}. There are ${all.length} elsewhere.`, ['From the Locations tab.'], { kind: 'Page', name: 'Locations', go: ['go', 'locations', { cat: c[0] }], alt: [] }, 'about');
    const per = Object.entries(l.reduce((o, p) => ({ ...o, [p.b || p.sys]: (o[p.b || p.sys] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
    const what = l.length <= 8 ? list(l.map((p) => `<b>${esc(p.n)}</b>${body ? '' : ` (${esc(p.b && p.b !== p.sys ? `${p.b}, ${p.sys}` : p.sys)})`}`)) : body ? `${list(l.slice(0, 6).map((p) => `<b>${esc(p.n)}</b>`))} and ${l.length - 6} more` : `${list(per.slice(0, 6).map(([b, n]) => `<b>${esc(b)}</b> ${n}`))}${per.length > 6 ? `, and ${per.length - 6} more places` : ''}`;
    return done(`The app’s map has ${l.length} ${esc(l.length === 1 ? name.replace(/ies$/, 'y').replace(/s$/, '') : name)}${at ? ` ${body ? 'at' : 'in'} ${esc(at)}` : ''}: ${what}.`, ['From the Locations tab, where the category chips show them on the map.'], { kind: 'Page', name: 'Locations', go: ['go', 'locations', { cat: c[0], ...(body ? { q: body } : sys ? { sys } : {}) }], alt: [] }, 'about');
  }
  function gearQuery(q) {
    const t = ' ' + plain(q.replace(/\bs(\d+)\b/gi, 'size $1')) + ' ';
    const kind = /\bmining (lasers?|heads?)\b|\blasers? (for|to) min\w+\b|\b(mole|prospector|golem) lasers?\b|\bbest laser for (a |an |the )?(prospector|mole|golem)\b/.test(t) ? 'laser' : /\bsalvage (heads?|lasers?|beams?)\b/.test(t) ? 'salvage' : /\btractor ?beams?\b/.test(t) ? 'tractor' : null;
    if (!kind || /\b(blueprint|craft\w*|wikelo|recipe|materials?|ingredients?)\b/.test(t)) return null;
    // one named part ("SureGrip PR-S3 Tractor Beam", "Helix II Mining Laser") is answered as that part
    const named = window.SC_PARTS && SC_PARTS.parts.some((p) => { const n = plain(p[0]); return n.length > 4 && (' ' + plain(q) + ' ').includes(' ' + n + ' ') && !/^(tractor beam|mining laser|salvage head)$/.test(n) && /tractor|mining|salvage/.test(n); });
    if (named) return null;
    // an item from Find It named in full ("MaxLift Tractor Beam Battery", a handheld tractor beam)
    const pq = ' ' + plain(q) + ' ';
    if (window.SC_ITEMS && SC_ITEMS.i.some((r) => /tractor|mining|salvage/i.test(r[0]) && pq.includes(' ' + plain(r[0]) + ' '))) return null;
    const P = window.SC_PARTS, M = window.SC_MINING;
    // the shop data spells "Helix 2" as "Helix II Mining Laser"
    const roman = (s) => s.replace(/\b1$/, 'I').replace(/\b2$/, 'II').replace(/\b3$/, 'III');
    const partOf = (name) => P && P.parts.filter((p) => [name, name + ' Mining Laser', roman(name) + ' Mining Laser'].some((n) => plain(p[0]) === plain(n))).sort((a, b) => b[8].length - a[8].length)[0];
    const shops = (p) => (p && p[8] ? [...p[8]].sort((a, b) => a[1] - b[1]) : []);
    const where = (p) => { const b = shops(p)[0]; return b ? `${n0(b[1])} aUEC at ${shopName(P.terminals, b[0])}` : 'not in shops'; };
    const buy = /\b(where|buy|cheapest|cheap|price|cost|costs|how much|sold|shop)\b/.test(t) && !/\b(best|better|strongest|top|most|good)\b/.test(t);
    const sm = t.match(/\bsize (\d+)\b/);
    let size = sm ? +sm[1] : null;
    const steps = [];
    let rows;
    if (kind === 'laser' && M && M.heads) {
      // the ship's laser size: Prospector and Golem take size 1, the Mole size 2
      const ship = (M.ships || []).find((s) => { const w = plain(s.name).split(' ').pop(); return w.length >= 3 && t.includes(' ' + w + ' '); });
      if (ship && size == null) { size = ship.turrets[0][1]; steps.push(`The ${ship.name} takes size ${size} mining lasers.`); }
      rows = M.heads.filter((h) => size == null || h.size === size).map((h) => ({ name: h.name, size: h.size, stat: h.maxPower, p: partOf(h.name), extra: `${n0(h.maxPower)} max power, ${h.optRange} m optimal range, resistance ${h.resistance > 0 ? '+' : ''}${h.resistance}%, instability ${h.instability > 0 ? '+' : ''}${h.instability}%` }));
      steps.push(`${rows.length} mining lasers in the Mining tab’s data (scminer.rocks).`);
    } else {
      const ty = kind === 'salvage' ? 'Salvage Head' : 'Tractor Beam';
      const num = (p, k) => { const s = (p[7] || []).find(([x]) => x === k); return s ? parseFloat(String(s[1]).replace(/,/g, '')) : null; };
      const statKey = kind === 'tractor' ? 'Max force' : 'Beam range';
      rows = (P ? P.parts : []).filter((p) => p[2] === ty && (size == null || p[3] === size) && !(ty === 'Salvage Head' && /tractor/i.test(p[0]))).map((p) => ({ name: p[0], size: p[3], stat: num(p, statKey), p, extra: (p[7] || []).slice(0, 2).map(([k, v]) => `${k.toLowerCase()} ${v}`).join(', ') }));
      steps.push(`${rows.length} ${ty.toLowerCase()}s in the Parts data (erkul.games).`);
    }
    if (!rows.length) return null;
    const what = { laser: 'mining laser', salvage: 'salvage head', tractor: 'tractor beam' }[kind];
    const hit = (r) => (r.p ? { kind: 'Component', name: r.p[0], go: ['go', 'parts', { part: P.parts.indexOf(r.p) }], alt: [] } : { kind: 'Page', name: 'Mining', go: ['go', 'mining', {}], alt: [] });
    const fmt = (r) => `<b>${esc(r.name)}</b> (S${r.size}, ${esc(r.extra)}; ${esc(where(r.p))})`;
    if (buy) {
      const sold = rows.filter((r) => shops(r.p).length).sort((a, b) => shops(a.p)[0][1] - shops(b.p)[0][1]);
      steps.push(`${sold.length} sold in shops, cheapest first.`);
      if (!sold.length) return done(`No ${what} in the app is sold in a shop${size ? ` at size ${size}` : ''}; they come fitted to ships or from missions.`, steps, hit(rows[0]), 'buy');
      return done(`${sold.length} ${what}${sold.length === 1 ? '' : 's'}${size ? ` (size ${size})` : ''} sold in shops. Cheapest: ${list(sold.slice(0, 4).map(fmt))}.`, steps, hit(sold[0]), 'buy');
    }
    const ranked = [...rows].sort((a, b) => (b.stat ?? -1) - (a.stat ?? -1) || (shops(b.p).length > 0) - (shops(a.p).length > 0));
    steps.push(kind === 'laser' ? 'Ranked by max power (how hard a rock it can crack). Lower resistance and instability make rocks easier; the Mining tab compares them all.' : kind === 'tractor' ? 'Ranked by max force.' : 'Ranked by beam range.');
    const canBuy = ranked.find((r) => shops(r.p).length);
    const tail = canBuy && canBuy !== ranked[0] && !shops(ranked[0].p).length ? ` The ${esc(ranked[0].name)} isn’t sold in shops; the best you can buy is the <b>${esc(canBuy.name)}</b> (${esc(where(canBuy.p))}).` : '';
    return done(`${kind === 'salvage' && ranked.length <= 4 ? `The ${ranked.length} salvage heads` : `Best ${what}s${size ? ` (size ${size})` : ''}`}: ${list(ranked.slice(0, 5).map(fmt))}.${tail}`, steps, hit(canBuy || ranked[0]), 'specs');
  }

  // ---- Fuel: hydrogen and quantum fuel as cargo ----
  function fuelQ(q) {
    const t = ' ' + plain(q) + ' ';
    if (/\b\d[\d,.]*\s*k?\s*scu\b/.test(t)) return null;
    if (!/\b(fuel|refuel\w*)\b/.test(t) || /\b(tanks?|pods?|nozzles?|canisters?|expired|wikelo|craft\w*|blueprint|ship|ships|refuel(ing|ling)? ships?)\b/.test(t) || !/\b(where|buy|cheapest|price|cost|how much|get|sell)\b/.test(t)) return null;
    const d = tradeData(), out = [], sell = /\bsell\b/.test(t);
    for (const name of ['Hydrogen Fuel', 'Quantum Fuel']) {
      const id = Object.keys(d.c).find((k) => d.c[k][0] === name);
      if (!id) continue;
      const pr = comPrices(+id), list3 = (sell ? pr.sells : pr.buys).slice(0, 3);
      if (list3.length) out.push(`<b>${name}</b>: ${list3.map((x) => `${n0(x.price)} aUEC/SCU at ${esc(x.where)}`).join(', ')}`);
    }
    if (!out.length) return null;
    return done(`Your ship’s own tanks are filled at a station or city refuel service. Fuel as cargo, ${sell ? 'best places to sell' : 'cheapest places to buy'}:<br>${out.join('<br>')}`, ['Prices from the Trade tab’s data (UEX).'], { kind: 'Page', name: 'Trade', go: ['go', 'trade', {}], alt: [] }, sell ? 'sell' : 'buy');
  }

  // ---- One Wikelo trade by name: "what does wikelo want for the polaris" (the ship, not the Polaris Bit) ----
  function wikeloTrade(q) {
    const W = window.SC_WIKELO;
    const t = ' ' + plain(q) + ' ';
    if (!W || !/\b(wikelo|favou?rs?)\b/.test(t) || !/\b(want|wants|need|needs|cost|costs|take|takes|for|get|give|gives|trade)\b/.test(t) || /\b(trades|contracts)\b/.test(t)) return null;
    const words = t.replace(/\b(wikelo|wikelos|what|whats|does|do|want|wants|need|needs|cost|costs|take|takes|for|the|a|an|to|get|give|gives|trade|how|many|much|favou?rs?|is|it|i|me|in|of|from|special)\b/g, ' ').trim().split(/\s+/).filter((w) => w.length >= 2);
    if (!words.length) return null;
    const match = W.trades.filter((x) => { const n = plain(`${x.name} ${x.reward || ''}`).split(' '); return words.every((w) => n.includes(w)); });
    if (!match.length) return null;
    // a ship beats an item with the same word in it ("the polaris" is the ship, not the Polaris Bit trade)
    const pick = [...match].sort((a, b) => (a.cat === 'Favors') - (b.cat === 'Favors') || (b.rewardType === 'Ship') - (a.rewardType === 'Ship') || a.name.length - b.name.length)[0];
    const html = A['Wikelo trade'].wikelo(pick.slug);
    if (!html) return null;
    const others = match.filter((x) => x !== pick);
    return { html: html + (others.length ? ` <small>Also: ${list(others.slice(0, 3).map((x) => esc(x.name)))}.</small>` : ''), hit: { kind: 'Wikelo trade', name: pick.name, go: ['go', 'wikelo', { trade: pick.slug }], alt: [] }, intent: 'wikelo', by: 'words', others: [] };
  }

  // ---- What a shop, station, city, planet or system sells: "what shields are sold at orison",
  // "size 2 coolers at area 18", "what does cousin crows sell", "does centermass have the FR-76".
  // Ship parts from the Parts data (erkul.games), everything else from Find It (UEX).
  // word -> how it is compared: no apostrophes, no plural s ("Dumper's Depot" = "dumpers depot")
  const atWords = (s) => String(s).toLowerCase().replace(/['’‘`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean).map((w) => (w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w));
  const atKey = (s) => atWords(s).join('');
  // [id, words, one, many, ship part categories, item test, which number is "best"]
  const cat = (...names) => (r) => names.includes(SC_ITEMS.cats[r[1]][0]);
  const sect = (...names) => (r) => names.includes(SC_ITEMS.sec[SC_ITEMS.cats[r[1]][1]]);
  const named = (c, re) => (r) => cat(...c)(r) && re.test(r[0]);
  const partIs = (c, re) => (p) => SC_PARTS.cats[p[1]] === c && (!re || re.test(p[2]));
  const AMMO = /\b(magazine|battery|cartridge|canister|boomtube rocket)\b/i;
  const SELLS = [
    ['rack', /\b(missile|bomb|torpedo) (racks?|launchers?)\b|\bracks?\b/, 'missile rack', 'missile and bomb racks', partIs('Missile Racks')],
    ['mlaser', /\bmining (lasers?|heads?|laser heads?|beams?)\b/, 'mining laser', 'mining lasers', partIs('Mining Lasers'), null, 'Mining power'],
    ['mmod', /\bmining (modules?|mods?|consumables?)\b/, 'mining module', 'mining modules', partIs('Utilities', /Mining Module/)],
    ['gadget', /\b(mining )?gadgets?\b/, 'gadget', 'mining gadgets', null, cat('Gadgets')],
    ['salvage', /\b(salvage|scraper) ?(heads?|modules?|beams?|lasers?|parts?|mods?)?\b|\bscrapers?\b/, 'salvage part', 'salvage parts', (p) => /Salvage Head|Scraper/.test(p[2])],
    ['tractor', /\btractor ?beams?\b|\btowing beams?\b/, 'tractor beam', 'tractor beams', (p) => /Tractor Beam|Towing Beam/.test(p[2]), cat('Tractor Beams'), 'Max force'],
    ['blade', /\b(flight ?)?blades?\b/, 'flight blade', 'flight blades', partIs('Flight Blades')],
    ['qed', /\bquantum (enforcement|dampeners?|dampers?|snares?)( devices?)?\b|\bqeds?\b|\binterdict\w*\b/, 'quantum enforcement device', 'quantum enforcement devices', partIs('QEDs')],
    ['emp', /\bemps?( generators?)?\b/, 'EMP', 'EMPs', partIs('EMPs')],
    ['jump', /\bjump ?(drives?|modules?)\b/, 'jump drive', 'jump drives', partIs('Jump Drives')],
    ['qd', /\bquantum ?(drives?|engines?)\b|\bqds?\b|\bq drives?\b|\bquantums\b/, 'quantum drive', 'quantum drives', partIs('Quantum Drives'), null, 'Speed'],
    ['power', /\bpower ?(plants?|generators?|supply|supplies)\b|\bpps?\b/, 'power plant', 'power plants', partIs('Power Plants'), null, 'Power output'],
    ['shield', /\bshields?( ?gen(erator)?s?)?\b/, 'shield', 'shields', partIs('Shields'), null, 'Shield HP'],
    ['cooler', /\bcoolers?\b|\bcooling( units?)?\b/, 'cooler', 'coolers', partIs('Coolers'), null, 'Coolant'],
    ['radar', /\bradars?\b/, 'radar', 'radars', partIs('Radars')],
    ['fuel', /\bfuel (pods?|nozzles?)\b|\brefuel\w* (pods?|nozzles?|parts?)\b/, 'fuel pod or nozzle', 'fuel pods and nozzles', partIs('Utilities', /Fuel/)],
    ['paint', /\b(ship )?(paints?|livery|liveries|paint ?jobs?)\b/, 'paint', 'ship paints', partIs('Paints'), cat('Liveries')],
    ['torp', /\btorp(edo|edoe)?s?\b/, 'torpedo', 'torpedoes', partIs('Missiles', /Torpedo/), null, 'Damage'],
    ['bomb', /\bbombs?\b/, 'bomb', 'bombs', partIs('Bombs'), null, 'Damage'],
    ['missile', /\bmissiles?\b/, 'missile', 'missiles', partIs('Missiles', /Missile/), null, 'Damage'],
    ['mount', /\b(gimbals?|weapon mounts?|gun mounts?|gimbal mounts?|mounts?)\b/, 'mount', 'weapon mounts', partIs('Mounts')],
    ['turret', /\bturrets?\b/, 'turret', 'turrets', (p) => /Turret|PDC/.test(p[2]) && SC_PARTS.cats[p[1]] !== 'Modules'],
    ['ammo', /\b(ammo|ammunition|magazines?|mags?|batter(y|ies)|clips?)\b/, 'magazine or battery', 'magazines and batteries', null, named(['Attachments'], AMMO)],
    ['attach', /\b((weapon )?attachments?|scopes?|sights?|optics?|suppressors?|silencers?|compensators?|flashlights?|laser pointers?)\b/, 'weapon attachment', 'weapon attachments', null, (r) => cat('Attachments')(r) && !AMMO.test(r[0])],
    ['sniper', /\bsnipers?( rifles?)?\b/, 'sniper rifle', 'sniper rifles', null, named(['Personal Weapons'], /sniper/i)],
    ['rifle', /\b(assault )?rifles?\b/, 'rifle', 'rifles', null, named(['Personal Weapons'], /rifle/i)],
    ['pistol', /\b(pistols?|handguns?|sidearms?)\b/, 'pistol', 'pistols', null, named(['Personal Weapons'], /pistol/i)],
    ['smg', /\bsmgs?\b|\bsubmachine guns?\b/, 'SMG', 'SMGs', null, named(['Personal Weapons'], /\bsmg\b/i)],
    ['lmg', /\blmgs?\b|\b(light )?machine guns?\b/, 'LMG', 'LMGs', null, named(['Personal Weapons'], /\blmg\b/i)],
    ['shotgun', /\bshot ?guns?\b/, 'shotgun', 'shotguns', null, named(['Personal Weapons'], /shotgun/i)],
    ['knife', /\b(knife|knives|melee( weapons?)?)\b/, 'knife', 'knives', null, named(['Personal Weapons'], /knife/i)],
    ['fps', /\b(fps|personal|hand ?held|ground|infantry) (weapons?|guns?|gear|stuff)\b/, 'personal weapon', 'personal weapons', null, cat('Personal Weapons')],
    ['module', /\bmodules?\b/, 'ship module', 'ship modules', partIs('Modules')],
    ['under', /\bunder ?suits?\b|\bflight ?suits?\b/, 'undersuit', 'undersuits', null, sect('Undersuits')],
    ['helmet', /\bhelmets?\b/, 'helmet', 'helmets', null, cat('Helmets')],
    ['backpack', /\bback ?packs?\b/, 'backpack', 'backpacks', null, cat('Backpacks')],
    ['torso', /\b(torsos?|chest ?(pieces?|plates?)|(armou?r )?cores?)\b/, 'torso armor piece', 'torso armor', null, cat('Torso')],
    ['armor', /\barmou?rs?( sets?| pieces?)?\b/, 'armor piece', 'armor pieces', null, sect('Armor')],
    ['shoe', /\b(shoes?|boots?|footwear)\b/, 'pair of shoes', 'pairs of shoes', null, cat('Footwear')],
    ['glove', /\bgloves?\b/, 'pair of gloves', 'pairs of gloves', null, cat('Gloves')],
    ['hat', /\b(hats?|caps?|beanies?)\b/, 'hat', 'hats', null, cat('Hats')],
    ['jacket', /\b(jackets?|coats?)\b/, 'jacket', 'jackets', null, cat('Jackets')],
    ['pants', /\b(pants|trousers|legwear)\b/, 'pair of pants', 'pairs of pants', null, cat('Legwear')],
    ['shirt', /\bshirts?\b/, 'shirt', 'shirts', null, cat('Shirts')],
    ['clothes', /\b(clothes|clothing|outfits?|apparel)\b/, 'piece of clothing', 'clothes', null, sect('Clothing')],
    ['med', /\b(med ?pens?|meds?|medicals?( supplies| items)?|medicines?|healing( items)?)\b/, 'medical item', 'medical items', null, (r) => /pen\b|medgel/i.test(r[0]) && cat('Consumables', 'Container (Miscellaneous)', 'Consumable')(r)],
    ['food', /\bfoods?\b/, 'food', 'foods', null, cat('Foods')],
    ['drink', /\b(drinks?|beverages?)\b/, 'drink', 'drinks', null, cat('Drinks')],
    ['gun', null, 'ship weapon', 'ship weapons', partIs('Weapons'), null, 'DPS'],
  ];
  const SELLS_BY = Object.fromEntries(SELLS.map((x) => [x[0], x]));
  // Ship parts as an overview lists them, then the rest of Find It
  const SHIP_KINDS = ['shield', 'cooler', 'power', 'qd', 'jump', 'radar', 'gun', 'missile', 'torp', 'bomb', 'rack', 'mount', 'turret', 'mlaser', 'mmod', 'salvage', 'tractor', 'fuel', 'module', 'blade', 'qed', 'emp', 'paint'];
  const ITEM_KINDS = ['fps', 'attach', 'ammo', 'armor', 'under', 'clothes', 'med', 'food', 'drink', 'gadget'];
  // Shops whose name is only a kind of thing ("Armor", "Pizza"): they count only with "shop" after them.
  const PLAIN_SHOP = /^(shop|armor|guns|bar|pizza|noodles|noodle bar|juice bar|burrito bar|hot dogs|rust|filtered water|sundries|ship weapons|ship parts|weapons and armor|tools supplies|hats more|makau|microtech|arccorp|crusader industries|covalex|frostbite|coffee to go|pharmacy)$/;
  const AT_NICK = { 'green imperial housing exchange': ['grim hex', 'green imperial'], 'port tressler': ['tressler'], 'everus harbor': ['everus'], 'baijini point': ['baijini'], 'new babbage': ['babbage', 'nb'], 'area 18': ['a18'], 'rods fuel n supplies': ['rods fuel', 'rods'], 'dudley daughters': ['dudley', 'dudley and daughters'], 'megumi refueling': ['megumi'], 'starlight service station': ['starlight'], 'checkmate station': ['checkmate'], 'ruin station': ['ruin'], 'seraphim station': ['seraphim'], 'rats nest': ['rats nest station'],
    'dumpers depot': ['dumpers', 'dumpster depot'], 'cousin crows': ['cousin crows custom crafts'], 'tammany and sons': ['tammany', 'tammany sons'], 'casaba outlet': ['casaba'], 'cubby blast': ['cubby'], 'kel to constores': ['kel to', 'constore'], 'cargo center supplies': ['cargo center', 'cargo centre', 'cargo center shop'], 'cargo services': ['cargo services shop'], 'teachs item shop': ['teachs'], 'live fire': ['live fire weapons'], 'brentworth care center': ['brentworth'] };
  const atPlace = (p) => (p === 'Green Imperial Housing Exchange' ? 'GrimHEX (Green Imperial Housing Exchange)' : p);
  let AT = null;
  function atIndex() {
    if (AT) return AT;
    const I = window.SC_ITEMS, P = window.SC_PARTS;
    if (!I || !P) return null;
    const shops = new Map(), names = new Map();
    for (const [id, t] of Object.entries(I.t)) shops.set(+id, { id: +id, shop: t[0], place: t[1], sys: t[2], body: /system\)?$/.test(t[3] || '') || t[3] === t[1] ? '' : t[3] || '' });
    // the two sources name a few shops differently ("Refinery Shop", "Rest & Relax"): both names count
    for (const [id, t] of Object.entries(P.terminals)) if (shops.has(+id)) { const s = shops.get(+id); if (s.shop !== t[0]) { s.alt = s.shop; s.shop = t[0]; } } else { const i = t[1].lastIndexOf(', '); shops.set(+id, { id: +id, shop: t[0], place: i > 0 ? t[1].slice(0, i) : t[1], sys: t[2], body: i > 0 ? t[1].slice(i + 2) : '' }); }
    // each name leads to the shops it stands for; a place beats a shop of the same name
    const add = (n, type, label, test) => { const k = atKey(n); if (k.length < 2) return; const had = names.get(k); if (had && had.rank <= { sys: 0, body: 1, place: 2, shop: 3 }[type]) return; names.set(k, { type, label, test, rank: { sys: 0, body: 1, place: 2, shop: 3 }[type] }); };
    for (const s of ['Stanton', 'Pyro', 'Nyx']) for (const n of [s, s + ' system']) add(n, 'sys', s, (x) => x.sys === s);
    const nick = (n) => AT_NICK[plain(n.replace(/['’]/g, ''))] || [];
    for (const s of shops.values()) {
      if (s.body) add(s.body, 'body', s.body, (x) => x.body === s.body);
      const bare = s.place.replace(/\s*\([^)]*\)/, ''), gate = bare !== s.place;
      const same = (x) => x.place === s.place;
      add(s.place, 'place', s.place, same);
      if (gate) { add(bare, 'place', bare, (x) => x.place.replace(/\s*\([^)]*\)/, '') === bare); add(`${bare} station`, 'place', bare, (x) => x.place.replace(/\s*\([^)]*\)/, '') === bare); }
      const L = s.place.match(/^([A-Z]{3}-L\d) (.+?)( Station)?$/);
      if (L) for (const n of [L[1], `${L[1]} station`, L[2], `${L[2]} station`]) add(n, 'place', s.place, same);
      for (const n of nick(s.place)) add(n, 'place', s.place, same);
      if (s.alt) add(s.alt, 'shop', s.alt, (x) => x.shop === s.alt || x.alt === s.alt);
      const is = (x) => x.shop === s.shop || x.alt === s.shop, pl = PLAIN_SHOP.test(plain(s.shop));
      for (const n of pl ? [] : [s.shop, ...nick(s.shop)]) add(n, 'shop', s.shop, is);
      if (!/\b(shop|terminal|store)\b/i.test(s.shop)) for (const w of ['shop', 'store', 'terminal']) add(`${s.shop} ${w}`, 'shop', s.shop, is);
    }
    // what each shop sells: ship parts, then items that are no ship part
    const rows = [];
    const L = window.SC_LOADOUT, dps = new Map(((L && L.items) || []).filter((x) => x.k === 'gun' && x.x && x.x.b != null).map((x) => [x.n, x.x.b]));
    const isPart = new Set();
    P.parts.forEach((p, i) => {
      isPart.add(plain(p[0]));
      const st = Object.fromEntries((p[7] || []).map(([k, v]) => [k, parseFloat(String(v).replace(/,/g, ''))]));
      if (dps.has(p[0])) st.DPS = dps.get(p[0]);
      const sold = p[8] || [];
      if (sold.length || !/Paints/.test(P.cats[p[1]])) rows.push({ part: p, n: p[0], size: p[3], grade: p[4], cls: p[5], maker: p[6] || '', type: p[2] || '', st, sold, hit: { kind: 'Component', name: p[0], go: ['go', 'parts', { part: i }], alt: [] } });
    });
    I.i.forEach((r, i) => { if (!isPart.has(plain(r[0]))) rows.push({ item: r, n: r[0], size: null, grade: '', cls: '', maker: r[2] || '', type: '', st: {}, sold: r[5], hit: { kind: 'Item', name: r[0], go: ['go', 'finder', { item: i }], alt: [] } }); });
    for (const r of rows) { r.w = new Set(atWords(`${r.n} ${r.maker}`)); r.k = atKey(r.n); r.kinds = SELLS.filter((k) => (r.part ? k[4] && k[4](r.part) : k[5] && k[5](r.item))).map((k) => k[0]); }
    AT = { shops, names, rows };
    return AT;
  }
  // The shops and places a question names, longest names first, and the words left over.
  function atPlaces(words) {
    const { names } = atIndex(), found = [], left = [...words], said = [];
    const norm = (w) => (w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w);
    for (let len = Math.min(6, left.length); len >= 1; len--) for (let i = 0; i + len <= left.length; i++) {
      const part = left.slice(i, i + len);
      if (part.some((w) => w === '|')) continue;
      const hit = names.get(part.map(norm).join(''));
      if (!hit || (len === 1 && /^(a|the|shop|store)$/.test(part[0]))) continue;
      found.push(hit); said.push(...left.splice(i, len, '|'));
    }
    return { found, left: left.filter((w) => w !== '|'), said: said.join(' ') };
  }
  const AT_FILLER = new Set(('what whats which who whos where wheres how much many is are was be been there theres any some all every the a an of for in at on from to near around by with and or i we you they he she it its me us can could do does did will would should may might want wanna need like looking look find get got buy buying bought purchase sell sold selling seller carry carrie stock stocked have has had offer available avail sale shop store terminal vendor place station city town outpost planet moon system price priced cost aluec auec credit money cheap cheapest cheaper lowest expensive best better good great top strongest highest most fastest kind type sort list show tell give name know please pls plz bro man dude hey yo ok so just also too right now currently today actually really still even ship ships vehicle ground component components part parts piece upgrade upgrades equipment gear stuff thing things item items goods good inventory size sized grade class generator s one ones that this these those my game star citizen sc about up out pick picked grab under below less than over above between max maximum budget k thousand million mil kit no not only new set each per if when while here going go am im ive id if there every everything anything something else other inside within local locally section selection option options choice does doesnt dont isnt arent single full complete entire whole').split(' ').flatMap((w) => atWords(w)));
  const GUN_WORDS = /\b(lasers?|ballistics?|distortions?|neutrons?|plasmas?|tachyons?|mass ?drivers?|cannons?|repeaters?|gatlings?|scatter ?guns?|ship (weapons?|guns?))\b/;
  function partsAt(q, ctx = {}) {
    const X = atIndex();
    if (!X) return null;
    let t = ' ' + q.toLowerCase().replace(/[’‘`]/g, "'").replace(/[?!]/g, ' ').replace(/,(?!\d)/g, ' ').replace(/\bs(\d{1,2})\b/g, 'size $1').replace(/\bsize-?(\d)/g, 'size $1').replace(/\s+/g, ' ') + ' ';
    // the budget, then the places come out first: "core" in Yellow Core Station is no armor, "refinery" in Refinery Shop no refining
    const pm = t.match(/\b(?:under|below|less than|max|maximum|up to|cheaper than) ([\d,.]*\d) ?(k|m|mil|million|thousand)?\b/);
    const cap = pm ? parseFloat(pm[1].replace(/,/g, '')) * ({ k: 1e3, thousand: 1e3, m: 1e6, mil: 1e6, million: 1e6 }[pm[2]] || 1) : null;
    if (pm) t = t.replace(pm[0], ' ');
    const pre = atPlaces(t.replace(/'/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' '));
    let found = pre.found, body = ` ${pre.left.join(' ')} `;
    if (/\b(blueprints?|craft|crafting|crafted|fabricat\w*|wikelo|missions?|contracts?|claims?|insur\w*|how far|distance|routes?|directions?|navigate|take me|how long|time|loot\w*|drops?|repairs?|refuel|rent\w*|scu|commodit\w*|profit\w*|haul\w*|trad(e|es|ing)|hangars?|mine|refine\w*|ores?|gems?|weather|bounty|bounties)\b/.test(body)) return null;
    if (/\b(can|could|do|did|should|to|will|would|i|we|you) (i |we |you )?(sell|dump|offload)\b(?! in )/.test(t) && !/\b(does|do|did) (they|the|it)\b.{0,40}\bsell\b/.test(t) && !/\b(shops?|stores?|places?|they|vendors?) (that )?sell\b/.test(t)) return null; // selling your own
    if (/\b(my|our|mine|ours|we (have|got|need)|do we|crew|friends?|meet|org)\b/.test(t)) return null;
    // "what about coolers?", "and at lorville?" after one of these answers
    const prev = ctx.last && ctx.last.at;
    const follow = prev && /^\s*(and|what about|how about|what of|ok|also|or)\b/.test(t);
    // the kinds of thing asked for, each taken out of the question
    const kinds = [];
    const gunFam = GUN_WORDS.test(body);
    for (const [id, re] of SELLS) {
      if (!re) continue;
      const g = new RegExp(re.source, 'g');
      if (!g.test(body)) continue;
      if (id === 'salvage' && !/\b(salvage|scraper)/.test(body)) continue;
      kinds.push(id); body = body.replace(new RegExp(re.source, 'g'), ' ');
    }
    const cls = GUN_CLASS.filter(([, re]) => re.test(body)).map((x) => x[0]), fam = GUN_FAM.filter(([, re]) => re.test(body)).map((x) => x[0]);
    if (gunFam && (cls.length || fam.length || /\bship (weapons?|guns?)\b/.test(body))) kinds.push('gun');
    else if (/\b(weapons?|guns?)\b/.test(body)) { kinds.push('gun'); if (!/\bsize \d/.test(t)) kinds.push('fps'); }
    const sizes = [...new Set([...t.matchAll(/\bsize (\d{1,2})\b/g)].map((m) => +m[1]))];
    { const m = t.match(/\bsizes? (\d{1,2}) (?:and|or|&) (\d{1,2})\b/); if (m && !sizes.includes(+m[2])) sizes.push(+m[2]); }
    const gm = t.match(/\bgrade ([a-d])\b|\b([a-d]) grade\b/), grade = gm ? (gm[1] || gm[2]).toUpperCase() : null;
    const duty = ['Civilian', 'Competition', 'Industrial', 'Military', 'Stealth'].filter((c) => new RegExp(`\\b${c.toLowerCase()}\\b`).test(t));
    const parts = /\b(ship |vehicle )?(components?|parts?|upgrades?)\b|\bship (stuff|gear|equipment|items?|things?)\b/.test(body);
    for (const [, re] of [...GUN_CLASS, ...GUN_FAM]) body = body.replace(new RegExp(re.source, 'g'), ' ');
    body = body.replace(/\b(weapons?|guns?|civilian|competition|industrial|military|stealth)\b/g, ' ').replace(/\bsizes? \d{1,2}\b( (and|or|&) \d{1,2}\b)?/g, ' ').replace(/\bgrade [a-d]\b|\b[a-d] grade\b/g, ' ');
    // numbers stay when they belong to a name ("fr-76"), not on their own ("top 5")
    let rest = atWords(body).filter((w) => !AT_FILLER.has(w));
    if (rest.every((w) => /^\d+$/.test(w))) rest = [];
    if (kinds.length === 1 && kinds[0] === 'module' && !/\bship modules?\b/.test(t)) kinds.push('mmod');
    if (/\bmining\b/.test(body)) return null; // "what laser is best for mining on hurston"
    // "medical supplies" is cargo, whatever else is medical
    if (kinds.length && kinds.every((k) => !SELLS_BY[k][4]) && Object.values(tradeData().c).some((c) => { const n = plain(c[0]); return n.includes(' ') && (' ' + plain(t) + ' ').includes(' ' + n + ' '); })) return null;
    let asked = kinds.length ? kinds : parts ? ['parts'] : [];
    if (follow) {
      if (!found.length && asked.length) found = prev.found;
      else if (found.length && !asked.length && !rest.length) asked = prev.kinds;
      else if (!found.length && !rest.length && (sizes.length || grade || duty.length)) { found = prev.found; asked = prev.kinds; }
    }
    const sellsQ = /\b(sells?|sold|selling|buy|buying|purchase|stocks?|carry|carries|for sale|available|prices?|cost|costs|cheapest|how much|shops?|stores?|inventory|pick up)\b/.test(t);
    // "which shops sell coolers": no place named, so every shop that does
    const shopsQ = /\b(what|which|all|any|list|every|name)\b.{0,12}\b(shops?|stores?|places?|vendors?|terminals?|locations?|stations?|cities)\b/.test(t) && !/\b(what|which|where)\b.{0,20}\b(shop|store|place) (is|has the)\b/.test(t) || /\bwhere are (all )?(the )?(shops|stores)\b/.test(t);
    if (!found.length) {
      if (!(kinds.length === 1 && shopsQ && sellsQ && !rest.length)) return null;
      return whoSells(kinds[0]);
    }
    // the shops meant: every named place and shop must fit ("dumpers depot at area 18")
    const of = (type) => found.filter((f) => f.type === type);
    const fits = (x) => ['sys', 'body', 'place', 'shop'].every((ty) => { const f = of(ty); return !f.length || f.some((y) => y.test(x)); });
    let ids = [...X.shops.values()].filter(fits);
    const shopN = of('shop')[0], placeN = of('place')[0], wide = !placeN && !shopN;
    const label = () => {
      const pl = placeN ? placeN.label : of('body')[0] ? of('body')[0].label : of('sys')[0] ? of('sys')[0].label : '';
      if (!shopN) return atPlace(pl);
      const at = [...new Set(ids.map((x) => x.place))];
      return `${shopN.label}${pl ? `, ${atPlace(pl)}` : at.length === 1 ? `, ${atPlace(at[0])}` : ''}`;
    };
    if (!ids.length) {
      const where = [...X.shops.values()].filter((x) => shopN && shopN.test(x));
      if (!shopN || !where.length) return null;
      return done(`There is no ${esc(shopN.label)} at ${esc((placeN || of('body')[0] || of('sys')[0]).label)} in the app’s shop data. ${esc(shopN.label)} is at ${list([...new Set(where.map((x) => esc(x.place)))])}.`, ['Shops from the Find It and Parts data (UEX, erkul.games).'], null, 'buy');
    }
    // leftover words name a thing ("fr-76", "morozov"), a maker or nothing the app knows
    let filterRows = null;
    if (rest.length) {
      const joined = rest.join('');
      // a digit in it is a model number: that part, not any part
      const ok = (r) => r.k === joined || r.k.startsWith(joined) && joined.length >= 4 || rest.every((w) => r.w.has(w) || (w.length >= 4 && [...r.w].some((n) => n.startsWith(w))));
      let m = X.rows.filter((r) => ok(r) && (!kinds.length || r.kinds.some((k) => kinds.includes(k))));
      if (!m.length && !kinds.length) return null;
      const ex = m.filter((r) => r.k === joined);
      if (ex.length) m = ex;
      // a ship by name ("buy a cutlass at lorville") is the ship, not its flight blade or paint
      if (!kinds.length) {
        if (!sellsQ && !of('shop').length && !/\b(have|has|get|find|got)\b/.test(t)) return null;
        if (commodityIn(rest.join(' ')) && !ex.length) return null;
        if (!ex.length && findShip(' ' + rest.join(' ') + ' ')) return null;
      }
      if (m.length) filterRows = new Set(m);
      else if (kinds.length && rest.length > 2) return null;
    }
    // "where is cousin crows"
    if (shopN && !asked.length && !rest.length && /^ (where|wheres|where's|location of|which (city|station|place)|what (city|station|place))\b/.test(t) && !/\b(buy|sell|sold)\b/.test(t)) {
      const w = ids.map((x) => `${esc(atPlace(x.place))}${x.body && x.body !== x.place ? `, ${esc(x.body)}` : ''}${x.place.includes(x.sys) ? '' : ` (${esc(x.sys)})`}`), u = [...new Set(w)];
      return done(`<b>${esc(shopN.label)}</b> is at ${list(u.slice(0, 14))}${u.length > 14 ? ` and ${u.length - 14} more places` : ''}. Ask “what does ${esc(shopN.label)} sell” for what’s in it.`, ['Shops from the Find It and Parts data (UEX, erkul.games).'], { kind: 'Page', name: shopN.label, go: ['go', 'finder', { shop: ids[0].id }], alt: [], at: { found, kinds: ['all'] } }, 'buy');
    }
    if (!asked.length && !filterRows) {
      const what = /\b(what|whats|which|list|show|everything|anything|all|does|do|inventory|sells?)\b/.test(t);
      if (shopsQ && !shopN && !rest.length) return shopsIn(ids, label(), wide);
      const alone = shopN && !rest.length && /^ (what is |whats |what's |tell me about |about )?(the |a )?$/.test(t.replace(/'/g, '').replace(new RegExp(atWords(pre.said).map((w) => `${w}(s|'s)?`).join('[^a-z0-9]*')), '').replace(/\s+/g, ' ')); // "dumpers depot", "what is omega pro"
      if (!alone && (!what || !sellsQ && !/\b(have|has|got|in|at|get)\b/.test(t))) return null;
      if (!shopN && !/^ (what is|whats|what's) (being )?(sold|for sale) (at|in|on)\b/.test(t) && !/\b(what (all )?(do|does)|everything|all (that|the \w+)?)\b.{0,45}\bsells?\b/.test(t)) return null; // "what can i buy at orison" is trade goods
      if (/\bwhere (is|are)\b|\bhow (do|can) (i|we|you) (get|go)\b/.test(t)) return null;
      asked = ['all'];
    }
    const cue = sellsQ || follow || /\b(what|whats|which|any|where|list|show|best|get|find|have|has|got|need|want|looking|all|at|in|on)\b/.test(t) || !rest.length;
    if (!cue) return null;
    const idSet = new Set(ids.map((x) => x.id));
    const yes = /^\s*(does|do|can|could|is|are|has|have|did|will)\b/.test(t);
    const best = /\b(best|strongest|highest|top|fastest|most powerful|better)\b/.test(t), dear = /\bmost expensive|priciest|dearest\b/.test(t);
    const at = { found, kinds: asked };
    const src = `Shops matching the question: ${ids.length}. Ship parts and prices from the Parts tab’s data (erkul.games), other items from Find It (UEX). Prices in aUEC.`;
    const near = (r) => r.sold.filter(([id]) => idSet.has(+id)).sort((a, b) => a[1] - b[1])[0];
    const inShop = (id) => { const x = X.shops.get(+id); return x ? `${x.shop}, ${atPlace(x.place)}` : 'a shop'; };
    const one = shopN && ids.length === 1 && window.SC_ITEMS.t[ids[0].id];
    const pageHit = (row) => ({ ...(one ? { kind: 'Page', name: label(), go: ['go', 'finder', { shop: ids[0].id }], alt: [] } : row ? row.hit : { kind: 'Page', name: 'Parts', go: ['go', 'parts', {}], alt: [] }), at });
    const nameOf = (ks, n) => (n === 1 ? SELLS_BY[ks][2] : SELLS_BY[ks][3]);
    const place = esc(label());

    // one named thing: "does cousin crows sell the fr-76", "how much is an atlas at area 18"
    if (filterRows && filterRows.size && (!kinds.length || filterRows.size <= 3)) {
      const m = [...filterRows], here = m.map((r) => [r, near(r)]).filter((x) => x[1]).sort((a, b) => a[1][1] - b[1][1]);
      if (here.length) return done(`${yes ? 'Yes: ' : ''}${here.slice(0, 12).map(([r, [id, p]]) => `<b>${esc(r.n)}</b>${r.size != null ? ` (S${r.size}${r.grade ? `, grade ${esc(r.grade)}` : ''})` : ''} is <b>${n0(p)} aUEC</b> at ${esc(inShop(id))}`).join('; ')}${here.length > 12 ? `; and ${here.length - 12} more` : ''}.`, [src], { ...here[0][0].hit, at }, 'buy');
      const r = m.find((x) => x.sold.length) || m[0], el = [...r.sold].sort((a, b) => a[1] - b[1]).slice(0, 3);
      if (!m.some((x) => x.k === rest.join('')) && m.length > 3) return done(`${yes ? 'No. ' : ''}None of the ${m.length} things matching “${esc(rest.join(' '))}” is sold at ${place} in the app’s shop data.${elsewhere((x) => filterRows.has(x))}`, [src], pageHit(r), 'buy');
      return done(`${yes ? 'No: ' : ''}the <b>${esc(r.n)}</b> isn’t sold at ${place} in the app’s shop data. ${el.length ? `It is sold at ${list(el.map(([id, p]) => `${esc(inShop(id))} (${n0(p)} aUEC)`))}.` : 'No shop in the app sells it; it may come with a ship, from loot, a mission or crafting.'}`.replace(/^the/, 'The'), [src], { ...r.hit, at }, 'buy');
    }

    // everything, or every ship part: counts by kind, with where to go on
    if (asked[0] === 'all' || asked[0] === 'parts') {
      const out = [];
      for (const k of [...SHIP_KINDS, ...(asked[0] === 'all' ? ITEM_KINDS : [])]) {
        const rows = X.rows.filter((r) => r.kinds.includes(k) && (!sizes.length || sizes.includes(r.size)) && (!grade || r.grade === grade) && near(r));
        if (rows.length) out.push([k, rows.length, Math.min(...rows.map((r) => near(r)[1]))]);
      }
      if (!out.length) {
        const other = asked[0] === 'parts' ? elsewhere((r) => r.part && !r.kinds.includes('paint')) : '';
        return done(`${asked[0] === 'parts' ? 'No ship components' : 'Nothing'} ${asked[0] === 'parts' ? 'are' : 'is'} sold at ${place} in the app’s shop data.${other}`, [src], pageHit(), 'buy');
      }
      const shopsHere = [...new Set(X.rows.filter((r) => r.kinds.some((k) => out.some((o) => o[0] === k))).flatMap((r) => r.sold.filter(([id]) => idSet.has(+id)).map(([id]) => +id)))];
      const names = shopsHere.map((id) => X.shops.get(id)).map((x) => (placeN || wide === false ? x.shop : `${x.shop}, ${x.place}`));
      return done(`${yes ? 'Yes. ' : ''}<b>${place}</b> sells${sizes.length ? ` in size ${list(sizes.map(String))}` : ''}: ${out.map(([k, n, p]) => `<b>${n0(n)} ${esc(nameOf(k, n))}</b> (from ${n0(p)})`).join(', ')}.${!shopN ? ` <small>Shops: ${list([...new Set(names)].slice(0, 8).map(esc))}${new Set(names).size > 8 ? ` and ${new Set(names).size - 8} more` : ''}.</small>` : ''} Ask “what ${esc(SELLS_BY[out[0][0]][3])} are sold at ${place}” for the names and prices.`, [src], pageHit(), 'buy');
    }

    // where else a kind is sold: the same planet first, then the same system, then anywhere
    function elsewhere(test) {
      const by = new Map();
      for (const r of X.rows) if (test(r)) for (const [id, p] of r.sold) { if (idSet.has(+id)) continue; const x = by.get(+id) || { n: 0, p: Infinity }; x.n++; x.p = Math.min(x.p, p); by.set(+id, x); }
      const bodies = new Set(ids.map((x) => x.body).filter(Boolean)), syss = new Set(ids.map((x) => x.sys)), places = new Set(ids.map((x) => x.place));
      const far = (x) => (places.has(x.place) ? 0 : bodies.has(x.body) ? 1 : syss.has(x.sys) ? 2 : 3);
      const rows = [...by].map(([id, v]) => ({ x: X.shops.get(id), ...v })).filter((r) => r.x).sort((a, b) => far(a.x) - far(b.x) || b.n - a.n || a.p - b.p).slice(0, 4);
      return rows.length ? ` The nearest place${rows.length === 1 ? '' : 's'} with them: ${list(rows.map((r) => `${esc(r.x.shop)}, ${esc(atPlace(r.x.place))} (${n0(r.n)} kind${r.n === 1 ? '' : 's'}, from ${n0(r.p)})`))}.` : ' No shop in the app sells that.';
    }
    const out = [], shown = [];
    for (const k of asked) {
      const [, , one1, many, , , stat] = SELLS_BY[k], gun = k === 'gun';
      const extra = [sizes.length && `size ${list(sizes.map(String))}`, grade && `grade ${grade}`, ...duty.map((d) => d.toLowerCase()), ...(gun ? [...cls, ...fam].map((x) => x.toLowerCase()) : [])].filter(Boolean).join(' ');
      const word = gun && (cls.length || fam.length) ? (fam.length ? '' : ' ship weapons') : ` ${many}`;
      const what = gun && fam.length ? `${extra}s` : `${extra}${word}`.trim();
      const test = (r) => r.kinds.includes(k) && (!sizes.length || sizes.includes(r.size)) && (!grade || r.grade === grade) && (!duty.length || duty.includes(r.cls)) && (!filterRows || filterRows.has(r))
        && (!gun || (!cls.length || cls.some((c) => r.type.toLowerCase().includes(c.toLowerCase()))) && (!fam.length || fam.some((c) => r.type.toLowerCase().includes(c.toLowerCase()))));
      let rows = X.rows.filter((r) => test(r) && near(r)).map((r) => ({ r, id: near(r)[0], p: near(r)[1] }));
      if (cap != null) rows = rows.filter((x) => x.p <= cap);
      if (!rows.length) {
        if (asked.length > 1 && (k === 'fps' || k === 'gun') && !sizes.length && !cls.length && !fam.length) { out.push({ k, none: `No ${many}`, tail: elsewhere(test) }); continue; }
        // the kind is there, only not in that size or grade
        const any = X.rows.filter((r) => r.kinds.includes(k) && near(r)), have = [...new Set(any.map((r) => r.size))].filter((x) => x != null).sort((a, b) => a - b);
        const inst = any.length && extra ? ` It has ${n0(any.length)} other ${esc(many)}${have.length && sizes.length ? ` (size ${list(have.map(String))})` : ''}.` : '';
        const low = cap != null && any.length ? ` The cheapest there is ${n0(Math.min(...any.map((r) => near(r)[1])))} aUEC.` : '';
        out.push({ k, none: `No ${esc(what)}${cap != null ? ` under ${n0(cap)} aUEC` : ''}`, tail: inst + low + elsewhere(test) });
        continue;
      }
      const v = (x) => x.r.st[stat];
      const ranked = best && stat && rows.some((x) => v(x) != null);
      rows.sort(ranked ? (a, b) => (v(b) ?? -1) - (v(a) ?? -1) || a.p - b.p : dear ? (a, b) => b.p - a.p : (a, b) => a.p - b.p || a.r.n.localeCompare(b.r.n));
      const nShops = new Set(rows.map((x) => +x.id)).size;
      const line = (x, withSize) => { const bits = [withSize && x.r.size != null && x.r.part ? `S${x.r.size}` : null, x.r.part && x.r.grade && ['shield', 'cooler', 'power', 'qd', 'radar', 'jump'].includes(k) ? `grade ${x.r.grade}` : null, x.r.cls ? x.r.cls.toLowerCase() : null, ranked && v(x) != null ? `${n0(v(x))}${stat === 'Speed' ? ' Mm/s' : ''} ${stat}` : null].filter(Boolean); const s = X.shops.get(+x.id); return `<b>${esc(x.r.n)}</b>${bits.length ? ` (${esc(bits.join(', '))})` : ''} ${n0(x.p)}${nShops > 1 && s ? ` <small>${esc(placeN ? s.shop : `${s.shop}, ${s.place}`)}</small>` : ''}`; };
      const cheapQ = /\b(cheapest|lowest)\b/.test(t) && !/\bcheapest first\b/.test(t);
      const max = best || dear || cheapQ ? 5 : 30, bySize = !best && !dear && !cheapQ && rows.length > 6 && rows[0].r.part && new Set(rows.map((x) => x.r.size)).size > 1;
      let htmlRows;
      if (bySize) {
        const sz = [...new Set(rows.map((x) => x.r.size))].sort((a, b) => a - b), per = Math.max(3, Math.floor(max / sz.length));
        // room one size leaves goes to the sizes with more
        const quota = new Map(sz.map((s) => [s, Math.min(per, rows.filter((x) => x.r.size === s).length)]));
        let spare = max - [...quota.values()].reduce((a, b) => a + b, 0);
        for (const s of sz) { const more = Math.min(Math.max(0, spare), rows.filter((x) => x.r.size === s).length - quota.get(s)); quota.set(s, quota.get(s) + more); spare -= more; }
        htmlRows = '<br>' + sz.map((s) => { const g = rows.filter((x) => x.r.size === s), n = quota.get(s); return `<b>Size ${s}</b>: ${g.slice(0, n).map((x) => line(x)).join(', ')}${g.length > n ? `, and ${g.length - n} more` : ''}`; }).join('<br>');
      } else htmlRows = ' ' + rows.slice(0, max).map((x) => line(x, sizes.length !== 1)).join(', ') + (rows.length > max ? `, and ${rows.length - max} more.` : '.');
      const shopsHere = [...new Set(rows.flatMap((x) => x.r.sold.filter(([id]) => idSet.has(+id)).map(([id]) => +id)))].map((id) => X.shops.get(id));
      const wherE = shopN || nShops > 1 && shopsHere.length > 3 ? place : placeN ? `${list([...new Set(shopsHere.map((s) => esc(s.shop)))])}, ${place}` : shopsHere.length <= 3 ? list(shopsHere.map((s) => esc(`${s.shop}, ${s.place}`))) : place;
      const nm = rows.length === 1 && !(gun && fam.length) ? `${extra} ${gun && cls.length ? 'ship weapon' : one1}`.trim() : rows.length === 1 ? extra : what;
      out.push({ k, html: `${n0(rows.length)} ${esc(nm)}${cap != null ? ` under ${n0(cap)} aUEC` : ''} ${rows.length === 1 ? 'is' : 'are'} sold ${wide && shopsHere.length > 3 ? 'in' : 'at'} <b>${wherE}</b>${wide && shopsHere.length > 3 ? ` (${shopsHere.length} shops)` : ''}, ${rows.length === 1 ? '' : ranked ? `best ${esc(stat)} first` : dear ? 'most expensive first' : 'cheapest first'}:${htmlRows}`.replace(', :', ':') + `` });
      shown.push(rows[0].r);
    }
    // "guns at centermass": only ship weapons there, so don't dwell on the personal ones it lacks
    const good = out.filter((x) => x.html);
    const pair = asked.length === 2 && [['gun', 'fps'], ['module', 'mmod']].some(([a, b]) => asked.includes(a) && asked.includes(b));
    const parts2 = good.length ? (pair ? good : out) : asked.length > 1 && asked.includes('fps') && asked.includes('gun') ? out.filter((x) => x.k !== 'fps' || out.length === 1) : out;
    const html = parts2.map((x) => x.html || `${x.none} are sold at ${place} in the app’s shop data.${x.tail}`).join('<br><br>');
    const ans = done((yes && good.length === parts2.length ? 'Yes. ' : '') + html, [src], pageHit(shown[0]), 'buy');
    if (shown[0]) ans.base = { ...shown[0].hit, at }; // "how much is it" next is about the first one listed
    return ans;
  }
  // "which shops sell coolers": every shop with that kind, the most kinds of it first
  function whoSells(k) {
    const X = atIndex(), by = new Map();
    for (const r of X.rows) if (r.kinds.includes(k)) for (const [id, p] of r.sold) { const x = by.get(+id) || { n: 0, p: Infinity }; x.n++; x.p = Math.min(x.p, p); by.set(+id, x); }
    const rows = [...by].map(([id, v]) => ({ x: X.shops.get(id), ...v })).filter((r) => r.x).sort((a, b) => b.n - a.n || a.p - b.p), many = SELLS_BY[k][3];
    const page = { kind: 'Page', name: 'Parts', go: ['go', SELLS_BY[k][4] ? 'parts' : 'finder', {}], alt: [], at: { found: [], kinds: [k] } };
    if (!rows.length) return done(`No shop in the app sells ${esc(many)}; they come with ships, from loot, missions or crafting.`, [], page, 'buy');
    return done(`${n0(rows.length)} shop${rows.length === 1 ? ' sells' : 's sell'} ${esc(many)}, the widest choice first: ${rows.slice(0, 12).map((r) => `<b>${esc(r.x.shop)}</b>, ${esc(r.x.place)}${r.x.place.includes(r.x.sys) ? '' : ` <small>(${esc(r.x.sys)})</small>`}: ${r.n}, from ${n0(r.p)}`).join('; ')}${rows.length > 12 ? `; and ${rows.length - 12} more` : ''}. Ask “what ${esc(many)} are sold at ${esc(rows[0].x.place)}” for the names.`, ['Shops from the Parts and Find It data (erkul.games, UEX).'], page, 'buy');
  }
  // "what shops are in orison": each shop with the main things it sells, ship dealers too
  function shopsIn(ids, label, wide) {
    const X = atIndex(), out = new Map();
    for (const s of ids) {
      const ks = [...SHIP_KINDS, ...ITEM_KINDS].map((k) => [k, X.rows.filter((r) => r.kinds.includes(k) && r.sold.some(([id]) => +id === s.id)).length]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
      if (ks.length) out.set(wide ? `${s.shop}, ${s.place}` : s.shop, ks.slice(0, 4).map(([k]) => SELLS_BY[k][3]));
    }
    const dealers = Object.values((window.SC_SHOPS || {}).terminals || {}).filter((x) => ids.some((s) => plain(x[1]).startsWith(plain(s.place)) && x[2] === s.sys));
    for (const d of dealers) { const n = wide ? `${d[0]}, ${d[1].split(',')[0]}` : d[0]; if (!out.has(n)) out.set(n, [/rental|buy and fly/i.test(d[0]) ? 'ship rentals' : 'ships']); }
    if (!out.size) return null;
    const all = [...out];
    return done(`${n0(all.length)} shop${all.length === 1 ? '' : 's'} at <b>${esc(label)}</b> in the app’s data: ${all.slice(0, 24).map(([n, k]) => `<b>${esc(n)}</b> (${esc(k.join(', '))})`).join('; ')}${all.length > 24 ? `; and ${all.length - 24} more` : ''}. Ask “what does ${esc(all[0][0].split(',')[0])} sell” for more.`, ['Shops from the Find It, Parts and Ship Shops data.'], { kind: 'Page', name: 'Find It', go: ['go', 'finder', {}], alt: [], at: { found: [], kinds: ['all'] } }, 'buy');
  }

  // ---- Sizes: "s5" is size 5, for every part and mount from S0 to S12 ----
  const SIZE_SLOT = { gun: 'weapons', shield: 'shields', cooler: 'coolers', power: 'power plants', qd: 'quantum drives', radar: 'radars', missile: 'missiles or torpedoes', turret: 'turrets', rack: 'missile racks', mount: 'gimbal mounts', jd: 'jump drives' };
  function sizeQ(q) {
    const t = ' ' + q.toLowerCase().replace(/[?!.,"'“”]/g, ' ').replace(/\bs(\d{1,2})\b/g, 'size $1').replace(/\s+/g, ' ') + ' ';
    const sm = t.match(/\bsize (\d{1,2})\b/), size = sm ? +sm[1] : null;
    if (size == null || size > 12) return null;
    // "what does s5 mean", "what is s10", "s7"
    if (/^ (so |ok |and )?((what|whats)( size)?( is| does| are| do)?( an?| the)? ?|explain |define |meaning of |is )?(an? )?size \d{1,2}( mean(s|ing)?| stand(s)? for| is| parts?| things?| components?| stuff)*( in (star citizen|sc|the game|game))?( size \d{1,2})? $/.test(t)) {
      const X = atIndex();
      if (!X) return null;
      const got = SHIP_KINDS.map((k) => [k, X.rows.filter((r) => r.kinds.includes(k) && r.part && r.size === size && k !== 'paint' && k !== 'blade').length]).filter((x) => x[1]);
      const ships = shipsWith('gun', size);
      return done(`<b>S${size}</b> means <b>size ${size}</b>. Ship parts and the slots they go in are sized S0 to S12, bigger numbers being bigger parts. ${got.length ? `Size ${size} in the app: ${got.map(([k, n]) => `${n} ${esc(n === 1 ? SELLS_BY[k][2] : SELLS_BY[k][3])}`).join(', ')}.` : `The app has no ship part in size ${size}.`}${ships.length ? ` ${ships.length} ship${ships.length === 1 ? ' carries' : 's carry'} S${size} weapons as sold.` : ''} Ask “best S${size} ${esc((got.find(([k]) => ['gun', 'shield', 'cooler', 'missile', 'torp'].includes(k)) || ['gun'])[0] === 'gun' ? 'gun' : 'part')}” or “what S${size} parts are sold at Orison”.`, ['Sizes from the Parts tab’s data (erkul.games).'], { kind: 'Page', name: 'Parts', go: ['go', 'parts', {}], alt: [] }, 'about');
    }
    // "which ships have s5 guns", "ships with s10 torpedoes"
    if (!/\b(ships?|fighters?|bombers?|gunships?|what (has|have|carries|takes)|who has)\b/.test(t) || !/\b(which|what|list|show|any|all|ships? (with|that)|has|have|having|carry|carries|with|use|uses|take|takes|fit|fits|mounts?)\b/.test(t) || /\b(buy|sold|sells?|cheapest|price|cost|where|craft|blueprint|my|vs|compare|best|cargo|scu)\b/.test(t)) return null;
    const K = [['gun', /\b(guns?|weapons?|hardpoints?|cannons?|repeaters?|gatlings?|gun mounts?|weapon mounts?)\b/], ['shield', /\bshields?\b/], ['cooler', /\bcoolers?\b/], ['power', /\bpower ?plants?\b/], ['qd', /\bquantum|\bqds?\b/], ['radar', /\bradars?\b/], ['missile', /\b(missiles?|torp\w*|bombs?)\b/], ['turret', /\bturrets?\b/]].find(([, re]) => re.test(t));
    if (!K || findShip(' ' + t.replace(/\bsize \d+\b|\b(guns?|weapons?|ships?|fighters?|shields?|coolers?|missiles?|torp\w*|bombs?|turrets?|power ?plants?|quantum( drives?)?|radars?|hardpoints?|mounts?|cannons?|repeaters?|gatlings?|have|has|with|carry|carries|which|what|that|can|use|uses|take|takes|fit|fits|list|show|all|any|me|bombers?|gunships?)\b/g, ' ') + ' ')) return null;
    let rows = shipsWith(K[0], size);
    const pm = t.match(/\b(?:under|below|less than|max|up to|cheaper than) ([\d,.]*\d) ?(k|m|mil|million|thousand)?\b/), cap = pm && parseFloat(pm[1].replace(/,/g, '')) * ({ k: 1e3, thousand: 1e3, m: 1e6, mil: 1e6, million: 1e6 }[pm[2]] || 1);
    if (cap) { const price = new Map(shipRows().filter((s) => s.price).map((s) => [dpsName(s.name), s.price])); rows = rows.filter((x) => price.has(x.n) && price.get(x.n) <= cap); }
    if (/\bfighters?\b/.test(t)) rows = rows.filter((x) => /fighter/i.test(x.role));
    if (/\bbombers?\b/.test(t)) rows = rows.filter((x) => /bomber/i.test(x.role));
    const what = SIZE_SLOT[K[0]];
    if (!rows.length) return done(`No ship ${cap ? `under ${n0(cap)} aUEC ` : ''}in the DPS Calculator’s data has size ${size} ${esc(what)} with its stock parts.`, ['Stock loadouts from the DPS Calculator’s data (erkul.games).'], { kind: 'Page', name: 'DPS Calculator', go: ['go', 'dps', {}], alt: [] }, 'specs');
    return done(`${n0(rows.length)} ship${rows.length === 1 ? ' has' : 's have'} <b>size ${size} ${esc(what)}</b> with stock parts${cap ? ` for under ${n0(cap)} aUEC` : ''}, the most first: ${rows.slice(0, 24).map((x) => `<b>${esc(x.n)}</b>${x.c > 1 ? ` (${x.c})` : ''}`).join(', ')}${rows.length > 24 ? `, and ${rows.length - 24} more` : ''}.`, ['Stock loadouts from the DPS Calculator’s data (erkul.games).'], { kind: 'Ship', name: rows[0].n, go: ['go', 'dps', { ship: rows[0].n }], alt: [] }, 'specs');
  }
  function shipsWith(kind, size) {
    if (!window.SC_LOADOUT || !DPSV()) return [];
    return ranked().map((x) => ({ n: x.n, role: x.r, c: x.f.parts.filter((p) => p.kind === kind && p.size === size).length })).filter((x) => x.c).sort((a, b) => b.c - a.c || a.n.localeCompare(b.n));
  }

  // ---- Ships sold at a place: "what ships can i buy at new deal", "ships for sale in area 18" ----
  function shipsAt(q) {
    const S = window.SC_SHOPS;
    const t = ' ' + plain(q) + ' ';
    if (!S || !/\b(ships?|vehicles?)\b/.test(t) || !/\b(buy|sold|sells?|sale|rent|rents|rental|available|shops?|dealers?)\b/.test(t)) return null;
    const m = t.match(/\b(?:at|in|from|on)\s+(.+?)\s*$/);
    // "what ships can i rent": every rental, cheapest first
    if (!m && /\b(what|which|list|all|any)\b.*\b(ships?|vehicles?)\b.*\b(rent|rentals?)\b|\brentable\b|\bships? (for|to) rent\b/.test(t)) {
      const best = new Map();
      for (const s of S.ships) for (const [id, price] of s[9] || []) { const b = best.get(s[0]); if (!b || price < b.price) best.set(s[0], { name: s[0], price, at: S.terminals[id] }); }
      const rows = [...best.values()].sort((a, b) => a.price - b.price);
      if (!rows.length) return null;
      return done(`${rows.length} ships and vehicles can be rented, cheapest first (per rental): ${rows.slice(0, 18).map((r) => `<b>${esc(r.name)}</b> ${n0(r.price)}${r.at ? ` <small>(${esc(r.at[0])}, ${esc(r.at[1])})</small>` : ''}`).join(', ')}${rows.length > 18 ? `, and ${rows.length - 18} more` : ''}. Ask “what ships can I rent at <place>” for one desk.`,
        ['Every rental desk in the ship shop data; each ship at its cheapest desk.'], shipItem(rows[0].name), 'rent');
    }
    if (!m) return null;
    const sys = m[1].replace(/\b(the|system|please)\b/g, ' ').trim().match(/^(stanton|pyro|nyx)$/);
    const place = sys ? sys[1] : m[1].replace(/\b(the|stanton|pyro|nyx|system|please)\b/g, ' ').trim();
    if (place.length < 3) return null;
    const ids = Object.entries(S.terminals).filter(([, x]) => (sys ? plain(x[2]) === place : plain(`${x[0]} ${x[1]}`).includes(place))).map(([id]) => +id);
    if (!ids.length) return null;
    const rent = /\b(rent|rents|rental|rentals)\b/.test(t);
    const rows = [];
    for (const s of S.ships) for (const [id, price] of (rent ? s[9] : s[8]) || []) if (ids.includes(+id)) rows.push({ name: s[0], price, at: S.terminals[id] });
    if (!rows.length) return done(`No ships are ${rent ? 'rented' : 'sold'} at a place matching “${esc(place)}” in the app’s shop data.`, [], { kind: 'Page', name: 'Ship Shops', go: ['go', 'shipyard', {}], alt: [] }, 'buy');
    const shops = [...new Set(rows.map((r) => `${r.at[0]}, ${r.at[1]}`))];
    rows.sort((a, b) => a.price - b.price);
    const names = [...new Map(rows.map((r) => [r.name, r])).values()];
    return done(`${n0(names.length)} ship${names.length === 1 ? '' : 's'} ${rent ? 'to rent' : 'for sale'} at ${list(shops.slice(0, 3).map(esc))}${shops.length > 3 ? ` and ${shops.length - 3} more shops` : ''}, cheapest first: ${names.slice(0, 15).map((r) => `<b>${esc(r.name)}</b> ${n0(r.price)}`).join(', ')}${names.length > 15 ? `, and ${names.length - 15} more` : ''}.`,
      [`Shops matching “${esc(place)}”: ${shops.length}.`, `Ships ${rent ? 'rented' : 'sold'} there, sorted by price (aUEC${rent ? ', rental' : ''}).`], shipItem(names[0].name), 'buy');
  }

  // ---- One fact about one ship: "how big is the caterpillar hold", "how many crew does a hammerhead have" ----
  function shipFact(q) {
    const t = ' ' + q.toLowerCase().replace(/[’]/g, "'").replace(/[?!]/g, ' ') + ' ';
    if (/\b(compare|vs|versus|than|trips?|runs?|routes?|profit|trade|sell|buy|cheapest|best|most|which|blueprint|wikelo|my)\b/.test(t)) return null;
    const FACTS = [
      ['cargo', /\b(cargo|hold|scu|carry|carries|haul)\b/],
      ['crew', /\b(crew|seats?|people|players)\b/],
      ['scm', /\b(fast|speed|quick|scm|top speed)\b/],
      ['hp', /\b(hull|hp|health|tough)\b/],
    ];
    if (!/\b(how|what|whats|is|does|do|can)\b/.test(t)) return null;
    const row = findShip(t);
    if (!row) return null;
    // the question's words, not the ship's ("how much is a hull a" asks the price)
    const words = (' ' + plain(t) + ' ').replace(new RegExp(`\\b${reEsc(plain(row.name))}\\b`), ' ');
    const F = FACTS.find(([, re]) => re.test(words));
    if (!F) return null;
    const [f] = F, s = row;
    const html = {
      cargo: () => (s.cargo ? `The <b>${esc(s.name)}</b> holds <b>${n0(s.cargo)} SCU</b> of cargo.` : `The <b>${esc(s.name)}</b> has no cargo hold.`),
      crew: () => `The <b>${esc(s.name)}</b> has <b>${s.crew || 1}</b> crew seat${(s.crew || 1) === 1 ? '' : 's'}.`,
      scm: () => (s.scm ? `The <b>${esc(s.name)}</b> flies <b>${n0(s.scm)} m/s</b> in SCM${s.top ? `, up to ${n0(s.top)} m/s top speed` : ''}.` : null),
      hp: () => (s.hp ? `The <b>${esc(s.name)}</b> has <b>${n0(s.hp)} hull HP</b>.` : null),
    }[f]();
    if (!html) return null;
    return done(`${html} ${esc(s.maker)} · ${esc(s.role || s.career)}${s.price ? ` · ${n0(s.price)} aUEC` : ''}.`, [f === 'scm' || f === 'hp' ? 'From the DPS Calculator’s ship data (erkul.games).' : 'From the ship shop data.'], shipItem(s.name), 'specs');
  }

  // ---- Wikelo: what he is, and which trades ask for an item ----
  // how his trades work in general ("how do i start a wikelo trade"), no one trade named
  const WIKELO_HOW = /^\W*(how|where|what)\b.*\b(start|begin|do|make|complete|finish|accept|turn in|hand in|trade with)\b( an?| the| my| one of (his|the))? ?(wikelo('s)?( emporium)?( trades?| contracts?| deals?)?|trades? with wikelo)\s*$|^\W*how (do|does) wikelo('s)?( trades?| trading| contracts?)? work\s*$/;
  const wikeloPlain = (q) => /\bwikelo\b/i.test(q) && (WIKELO_HOW.test(q.toLowerCase().replace(/[?!.]+\s*$/, '')) || /^\W*(what|who|where)('s| is| are) (the )?wikelo( emporium)?\W*$/i.test(q));
  function wikeloAbout(q) {
    const t = ' ' + q.toLowerCase().replace(/[’]/g, "'").replace(/[?!]/g, ' ') + ' ';
    const W = window.SC_WIKELO;
    if (!W || (!/\bwikelo\b/.test(t) && !/\b(trades?|contracts?) (need|needs|use|uses|ask for|asks for|require|requires|want|wants)\b/.test(t) && !/\bfavou?rs?\b/.test(t))) return null;
    if (/\bfavou?rs?\b/.test(t) && !/\bwikelo\b/.test(t) && (commodityIn(q) || itemNamed(q))) return null; // "party favors", "Luck's Favor Tankard"
    if (/\bfavou?rs?\b/.test(t) && !/\bluck'?s favou?r/.test(t) && /\b(get|earn|come from|comes from|obtain|farm|where|how)\b/.test(t) && !/\b(cost|costs|how many|for the)\b/.test(t)) return favors();
    if (!/\bwikelo\b/.test(t) && !/\b(trades?|contracts?) (need|needs|use|uses|ask for|asks for|require|requires|want|wants)\b/.test(t)) return null;
    const cats = {};
    for (const x of W.trades) cats[x.cat] = (cats[x.cat] || 0) + 1;
    const page = { kind: 'Page', name: 'Wikelo', go: ['go', 'wikelo', {}], alt: [] };
    if (wikeloPlain(q) || /^\s*(what|who)('s| is| are) (the )?wikelo\b\s*(emporium)?\s*$|\bwhat does wikelo do\b|\bwhere is wikelo\b|\bwhere (do|can) i find wikelo\b/.test(t)) {
      const fav = W.items['wikelo-favor'], at = fav && fav.src && fav.src[0] ? fav.src[0][1].filter((x) => /emporium/i.test(x)) : [];
      return done(`Wikelo is the trader at the <b>Wikelo Emporium</b>${at.length ? ` (${list(at.map((x) => esc(x.replace(/^Wikelo Emporium /, ''))))})` : ''}. He swaps rare ships, vehicles, armour and weapons for items you collect, plus Wikelo Favors. To do a trade, pick it on the Wikelo tab, collect everything it lists and bring it to him. The app has <b>${W.trades.length} of his trades</b>: ${Object.entries(cats).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${n} ${esc(c.toLowerCase())}`).join(', ')}. The Wikelo tab tracks what you have and what each one still needs.`,
        [`From the Wikelo data (citadelsc.com).`], page, 'wikelo');
    }
    // "what wikelo trades need gold", "which wikelo contracts use quantainium"
    // ("what does wikelo want for the meteor" asks about one trade: the usual answer)
    const uf = t.match(/\bwhat (?:is|are) (?:an? |the )?(.+?) (?:used|needed|good|wanted) for\b/);
    if (!uf && !/\b(trades?|contracts?|deals?)\b/.test(t)) return null;
    const m = uf ? [null, uf[1]] : t.match(/\b(?:need|needs|use|uses|ask for|asks for|require|requires|take|takes|want|wants|with)\s+(?:a |an |the |any )?(.+?)\s*$/);
    if (!m || /^for\b/.test(m[1])) return null;
    const word = plain(m[1]).replace(/\b(items?|please|in them|for them)\b/g, '').trim();
    if (word.length < 3) return null;
    const ids = Object.entries(W.items).filter(([id, x]) => id !== 'wikelo-favor' && plain(x.name).includes(word)).map(([id]) => id);
    if (!ids.length) return done(`No Wikelo trade in the app asks for “${esc(word)}”. His trades ask for items like ${list(Object.values(W.items).slice(1, 4).map((x) => esc(x.name)))}; the Wikelo tab lists them all.`, [`Searched the ${Object.keys(W.items).length} items his ${W.trades.length} trades ask for.`], page, 'wikelo');
    const ts = W.trades.filter((x) => x.items.some(([id]) => ids.includes(id)));
    const names = ids.map((id) => W.items[id].name);
    return done(`<b>${ts.length}</b> Wikelo trade${ts.length === 1 ? ' asks' : 's ask'} for ${list(names.slice(0, 3).map(esc))}: ${ts.slice(0, 12).map((x) => { const n = x.items.filter(([id]) => ids.includes(id)).reduce((a, [, c]) => a + c, 0); return `<b>${esc(x.name)}</b> <small>(${n}×)</small>`; }).join(', ')}${ts.length > 12 ? ` and ${ts.length - 12} more` : ''}.`,
      [`Searched the ${Object.keys(W.items).length} items his ${W.trades.length} trades ask for.`], page, 'wikelo');
  }

  // ---- "where to find cargo": hauling contracts (who gives them) and the best trade run now ----
  function cargoWhere(q) {
    const t = ' ' + plain(q) + ' ';
    if (!/\b(where|how)\b.*\b(find|get|pick up|grab|do)\b.*\b(cargo|hauling|haul|freight|deliver(y|ies)?)\b|\b(hauling|cargo|delivery|freight) (missions?|contracts?|jobs?|work)\b|\bcargo to haul\b/.test(t)) return null;
    if (/\b(ship|ships|vehicle|hold|scu|how much|how many)\b/.test(t) && !/\b(missions?|contracts?|jobs?)\b/.test(t)) return null;
    if (shipRows().some((s) => s.name.includes(' ') && t.includes(' ' + plain(s.name) + ' '))) return null; // "where do i buy the MPUV Cargo"
    if (!/\b(missions?|contracts?|jobs?)\b/.test(t) && commodityIn(q)) return null; // "money hauling borase" is a trade run
    const steps = [];
    const parts = [];
    const ms = ((window.SC_BP && SC_BP.ms) || []).filter((m) => /hauling|delivery/i.test(m.ty));
    if (ms.length) {
      const by = new Map();
      for (const m of ms) { const k = m.c || m.f; const e = by.get(k) || { n: 0, sys: new Set(), ty: new Set(), il: false }; e.n++; m.sys.forEach((s) => e.sys.add(s)); e.ty.add(m.ty); e.il = e.il || m.il; by.set(k, e); }
      const rows = [...by].sort((a, b) => b[1].n - a[1].n);
      parts.push(`<b>Hauling and delivery contracts</b> (from the in-game mission board): ${list(rows.slice(0, 6).map(([c, e]) => `${esc(c)} <small>(${[...e.sys].join(', ') || 'any system'}${e.il ? ', illegal' : ''})</small>`))}.`);
      steps.push(`${ms.length} hauling and delivery missions in the Blueprints data, from ${rows.length} contractors.`);
    }
    const run = tradeRuns('best trade route');
    if (run) { parts.push(`<b>Cargo to trade</b>: buy it at a trade terminal and sell it somewhere else. ${run.html.split('. Next best')[0].replace(/\.?$/, '.')}`); steps.push('Trade run worked out like the Trade tab (prices from UEX).'); }
    if (!parts.length) return null;
    return done(parts.join('<br>'), steps, { kind: 'Page', name: 'Trade', go: ['go', 'trade', {}], alt: [] }, 'sell');
  }

  // ---- Crafting: what uses a material, how many blueprints, the ones you start with ----
  function craftQ(q) {
    const C = window.SC_CRAFT;
    if (!C) return null;
    const t = ' ' + plain(q) + ' ', BS = C.blueprints;
    const amt = (s) => (s[4] ? s[3] + '×' : +(s[3] * s[1]).toFixed(3) + ' SCU');
    const bpHit = (b) => Search.query(b[0], 6).find((h) => h.kind === 'Blueprint' && h.name === b[0]) || { kind: 'Page', name: 'Crafting', go: ['go', 'crafting', {}], alt: [] };
    const page = { kind: 'Page', name: 'Crafting', go: ['go', 'crafting', {}], alt: [] };
    if (/\bhow many (blueprints|recipes|things (can|could) (i|you|we) (craft|make)|craftable|items (can|could) i craft)\b/.test(t) && !/\b(does|do|will|can) .{2,60} (give|offer|unlock|reward)\b/.test(t) && !(window.BP && factionIn(t))) {
      const known = BS.filter((b) => !b[5]).length;
      return done(`The Crafting data has <b>${n0(BS.length)} blueprints</b>; you know <b>${n0(known)}</b> from the start and the other ${n0(BS.length - known)} come from mission rewards.`, ['Counted the Crafting tab’s blueprints (sccrafter.com).'], page, 'craft');
    }
    if (/\b(default blueprints?|blueprints? (do )?(i|we|you) (start|begin) with|blueprints? (are|is) default|starting blueprints?|blueprints? i (already )?know)\b/.test(t)) {
      const d = BS.filter((b) => !b[5]);
      return done(`You start with <b>${n0(d.length)} default blueprints</b>, for example ${list(d.slice(0, 10).map((b) => esc(b[0])))}. The Crafting tab marks them “known”.`, [], page, 'craft');
    }
    if (/\b(wikelo|trades?|contracts?)\b/.test(t)) return null;
    const mats = [...new Set(BS.flatMap((b) => b[6].map((x) => x[2])))].filter(Boolean).sort((a, b) => b.length - a.length);
    const nb = BS.filter((b) => plain(b[0]).length > 3 && t.includes(' ' + plain(b[0]) + ' ')).sort((a, b) => b[0].length - a[0].length)[0];
    // "how much is the argus helmet gold/gray/black": a colour of the item, not a recipe with gold in it
    if (nb && window.SC_ITEMS && SC_ITEMS.i.some((x) => x[0].length > nb[0].length && plain(x[0]).includes(plain(nb[0])) && t.includes(' ' + plain(x[0]) + ' '))) return null;
    const tm = nb ? t.replace(' ' + plain(nb[0]) + ' ', ' ') : t;
    const mat = mats.find((m) => tm.includes(' ' + plain(m) + ' '));
    if (!mat) return null;
    // a blueprint named in the question with the material ("does the Winter-Star XL need tin")
    const tb = t.replace(' ' + plain(mat) + ' ', ' ');
    const named = nb || BS.filter((b) => plain(b[0]).length > 3 && tb.includes(' ' + plain(b[0]) + ' ')).sort((a, b) => b[0].length - a[0].length)[0];
    if (named && /\b(need|needs|use|uses|take|takes|how much|how many|require\w*)\b/.test(t)) {
      const parts = named[6].filter((x) => x[2] === mat);
      return done(parts.length ? `Yes: the <b>${esc(named[0])}</b> needs ${list(parts.map((x) => `${amt(x)} ${esc(mat)}${x[0] ? ` <small>(${esc(x[0])})</small>` : ''}`))}. All of it: ${list(named[6].map((x) => `${amt(x)} ${esc(x[2])}`))}.`
        : `No: the <b>${esc(named[0])}</b> doesn’t use ${esc(mat)}. It needs ${list(named[6].map((x) => `${amt(x)} ${esc(x[2])}`))}.`, ['From the Crafting tab’s recipe.'], bpHit(named), 'craft');
    }
    if (!named && /\b(craft|crafting|make|makes|uses?|used|blueprints?|recipes?)\b/.test(t) && /\b(what|which|list|show|anything)\b/.test(t) && /\b(craft (with|using)|make (with|using|from)|uses?|used (in|for)|using|need|needs|require\w*|takes?)\b/.test(t) && !/\b(rank|rep|reputation|missions?|who gives|drops?)\b/.test(t)) {
      const users = BS.filter((b) => b[6].some((x) => x[2] === mat)).map((b) => [b, b[6].filter((x) => x[2] === mat).reduce((a, x) => a + (x[4] ? 0 : x[3] * x[1]), 0)]).sort((a, b) => b[1] - a[1]);
      if (!users.length) return null;
      return done(`<b>${n0(users.length)} blueprints</b> use <b>${esc(mat)}</b>${users.length > 12 ? ', the most first' : ''}: ${list(users.slice(0, 12).map(([b]) => esc(b[0])))}${users.length > 12 ? ` and ${users.length - 12} more` : ''}.`, [`Searched ${n0(BS.length)} recipes for ${esc(mat)}.`], { kind: 'Resource', name: mat, go: ['go', 'crafting', { resource: mat }], alt: [] }, 'craft');
    }
    return null;
  }

  // ---- Mining: the best ore, where an ore is richest, the best refinery ----
  function oreQ(q) {
    const M = window.SC_MINING;
    // "quantanium" is how most people write it, and two item names do too, so the typo reader leaves it alone
    const low = ' ' + q.toLowerCase() + ' ', t = /\b(canisters?|bottles?)\b/.test(low) ? low : low.replace(/\b(quant|quantanium|quantinium)\b/g, 'quantainium');
    const oreWord = M && M.ores.some((o) => t.includes(' ' + o.name.toLowerCase() + ' '));
    const named = itemNamed(q);
    if (oreWord && !(named && M.ores.some((o) => (' ' + named.name + ' ').includes(' ' + plain(o.name) + ' '))) && /\b(worth|value|sells? for|go for|price)\b/.test(t) && !/\b(where|mine|mining|refin\w*|most|best|which|richest|runs?|routes?)\b/.test(t)) {
      const o = [...M.ores].sort((a, b) => b.name.length - a.name.length).find((x) => t.includes(' ' + x.name.toLowerCase() + ' '));
      const cm = o && commodityIn(q);
      // the commodity's price wins only when a terminal buys it ("beradom" is mined, not traded)
      const traded = cm && tradeData().p.some((r) => r[0] === +cm.go[2].com && r[6] > 0);
      if (o && o.price > 0 && !(cm && traded && plain(cm.name).includes(plain(o.name)) && t.includes(' ' + plain(cm.name.replace(/\s*\([^)]*\)\s*/g, ' ')) + ' '))) return done(`<b>${esc(o.name)}</b> is worth about <b>${n0(o.price)} aUEC/${o.unit === 'SCU' ? 'SCU' : 'unit'}</b> (${esc(M.prices || 'in-game prices')}).`, ['Sell price from the Mining tab.'], { kind: 'Ore', name: o.name, go: ['go', 'mining', { ore: o.name }], alt: [] }, 'mine');
    }
    if (!M || (!/\b(ores?|mine|mining|mined|rocks?|deposits?|refin\w*|found|spawns?|richest|gems?)\b/.test(t) && !(oreWord && /\b(spots?|places?|locations?|where is (the )?most|comes? with|found with|else is in|together with)\b/.test(t)))) return null;
    // "where can i sell saldynium (ore)" is a trade question
    if (/\b(sell|sells|buy|buys|price|cost|costs|worth|profit\w*)\b/.test(t) && !/\b(mine|mining|mined|found|spawns?|richest|refin\w*|rocks?|deposits?)\b/.test(t) && !/\b(ores?|gems?|minerals?)\b.{0,20}\b(worth the most|worth most|most valuable|most money)\b|\b(most valuable|best paying) (ores?|gems?|minerals?)\b/.test(t)) return null;
    const ore = [...M.ores].sort((a, b) => b.name.length - a.name.length).find((o) => t.includes(' ' + o.name.toLowerCase() + ' ') || t.includes(' ' + o.name.toLowerCase() + 's '));
    const hit = (o) => ({ kind: 'Ore', name: o.name, go: ['go', 'mining', { ore: o.name }], alt: [] });
    const per = (o) => `${n0(o.price)} aUEC/${o.unit === 'SCU' ? 'SCU' : 'unit'}`;
    if (!ore) {
      // "what ores are on yela", "what can i mine on daymar"
      const pt = ' ' + plain(t) + ' ';
      const at = new Map();
      for (const o of M.ores) for (const l of o.locs || []) { const k = plain(l[0]); if (k.length >= 3) { if (!at.has(k)) at.set(k, []); at.get(k).push([o, l]); } }
      const pk = [...at.keys()].sort((a, b) => b.length - a.length).find((k) => pt.includes(' ' + k + ' '));
      if (pk && /\b(what|which|best|list|ores?|mine)\b/.test(t)) {
        const l = at.get(pk).sort((a, b) => (b[0].price || 0) - (a[0].price || 0)).slice(0, 10);
        return done(`Ores at <b>${esc(l[0][1][0])}</b> (${esc(l[0][1][1])}), most valuable first: ${l.map(([o, x]) => `<b>${esc(o.name)}</b> <small>(${x[2]}%${o.price > 0 ? ', ' + per(o) : ''})</small>`).join(', ')}.`, ['Spawn chances by place from the Mining tab.'], hit(l[0][0]), 'mine');
      }
      if (!/\b(best|most valuable|most profitable|highest|worth the most|richest|what should i|which ore|top)\b/.test(t)) return null;
      if (/\b(runs?|routes?|trade|trading|haul\w*)\b/.test(t)) return null;
      if (/\b(ships?|vessels?|vehicles?|lasers?|heads?|modules?)\b/.test(t) && !/\b(ores?|gems?|minerals?)\b/.test(t)) return null;
      const tool = /\b(hand|fps|multitool|multi-tool|on foot)\b/.test(t) ? 'hand' : /\broc\b|\bground\b|\bvehicle\b/.test(t) ? 'roc' : 'ship';
      const pool = M.ores.filter((o) => (o.tools || []).includes(tool) && o.price > 0).sort((a, b) => b.price - a.price).slice(0, 5);
      if (!pool.length) return null;
      return done(`Most valuable ${tool === 'ship' ? 'ship-mined ores' : tool === 'roc' ? 'ROC gems' : 'hand-mined gems'}: ${pool.map((o) => `<b>${esc(o.name)}</b> (${per(o)}, ${esc(o.tier)})`).join(', ')}. ${pool[0].name === 'Quantainium' ? 'Quantainium is unstable: refine it before it explodes.' : ''}`,
        [`Sorted ${M.ores.length} ores by sell price (${esc(M.prices || 'in-game prices')}).`], hit(pool[0]), 'mine');
    }
    if (/\b(comes? with|found with|else is in|together with|alongside|mixed with)\b/.test(t)) {
      const w = [ore.secondary, ore.tertiary].filter((x) => x && x !== 'N/A');
      return done(w.length ? `<b>${esc(ore.name)}</b> rocks often come with <b>${w.map(esc).join('</b> and <b>')}</b>.` : `The Mining tab lists nothing that usually comes with <b>${esc(ore.name)}</b>.`, ['Companion ores from the Mining tab.'], hit(ore), 'mine');
    }
    if (/\brefin/.test(t)) {
      const best = (M.refineries || []).map((r) => ({ n: r.name, b: (r.bonus || {})[ore.name] })).filter((r) => r.b).sort((a, b) => b.b - a.b).slice(0, 4);
      if (!best.length) return done(`No refinery in the Mining tab’s data gives a yield bonus for <b>${esc(ore.name)}</b>, so any refinery does the same.${ore.price > 0 ? ` It sells for about ${per(ore)}.` : ''}`, ['Refinery yield bonuses from the Mining tab: none for this ore.'], hit(ore), 'mine');
      return done(`Best refineries for <b>${esc(ore.name)}</b>: ${best.map((r) => `${esc(r.n)} (${r.b >= 1 ? '+' : ''}${Math.round((r.b - 1) * 100)}% yield)`).join(', ')}.`, [`Refinery yield bonuses from the Mining tab.`], hit(ore), 'mine');
    }
    if (/\b(where|rocks?|most|richest|found|best place|best spot|spots?|spawns?|locations?|planets?|moons?|deposits?|highest)\b/.test(t)) {
      const locs = [...(ore.locs || [])].sort((a, b) => b[2] - a[2]).slice(0, 6);
      if (!locs.length) return null;
      return done(`<b>${esc(ore.name)}</b> (${esc(ore.tier)}, ${esc((ore.tools || []).join(' / '))} mining${ore.price > 0 ? `, ${per(ore)}` : ''}) is richest at ${locs.map((l) => `${esc(l[0])} <small>(${esc(l[1])}, ${l[2]}%)</small>`).join(', ')}.${ore.secondary && ore.secondary !== 'N/A' ? ` It often comes with ${esc(ore.secondary)}${ore.tertiary && ore.tertiary !== 'N/A' ? ` and ${esc(ore.tertiary)}` : ''}.` : ''}`,
        [`Spawn chances by place from the Mining tab.`], hit(ore), 'mine');
    }
    return null;
  }

  // ---- Trade at one place: "what sells best at area18", "what can I buy at lorville" ----
  function placeTrade(q) {
    const t = q.toLowerCase().replace(/[’']/g, '');
    const m = t.match(/\b(sell|sells|selling|buy|buys|buying|trade|trading)\b.*?\b(?:at|in|on|from)\s+([a-z0-9][a-z0-9 .-]{2,40}?)\s*\??$/);
    if (!m || commodityIn(t) || /\b(routes?|runs?|profit\w*|loops?)\b/.test(t)) return null;
    const d = tradeData(), key = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const want = key(m[2].replace(/^(the|a)\s+/, ''));
    if (want.length < 4) return null;
    const terms = Object.entries(d.t).filter(([, x]) => [x[0], x[1], x[5]].some((v) => key(v).includes(want)));
    if (!terms.length) return null;
    const ids = new Set(terms.map(([id]) => Number(id)));
    const buyHere = /\b(buy|buys|buying)\b/.test(m[1]) || /\bwhat can i buy\b/.test(t);
    // best price anywhere, to say what each is worth elsewhere
    const bestSell = new Map(), bestBuy = new Map();
    for (const r of d.p) {
      if (r[6] > 0 && r[6] > (bestSell.get(r[0]) || 0)) bestSell.set(r[0], r[6]);
      if (r[2] > 0 && r[2] < (bestBuy.get(r[0]) || Infinity)) bestBuy.set(r[0], r[2]);
    }
    const here = new Map();
    for (const r of d.p) {
      if (!ids.has(r[1])) continue;
      const price = buyHere ? r[2] : r[6];
      if (!(price > 0)) continue;
      const cur = here.get(r[0]);
      if (!cur || (buyHere ? price < cur.price : price > cur.price)) here.set(r[0], { id: r[0], price, term: d.t[r[1]][0] });
    }
    if (!here.size) return done(`Nothing ${buyHere ? 'is sold' : 'is bought'} at ${esc(terms[0][1][0])} in the app's trade data.`, [], null, buyHere ? 'buy' : 'sell');
    const rows = [...here.values()].map((x) => ({ ...x, gain: buyHere ? (bestSell.get(x.id) || 0) - x.price : x.price - (bestBuy.get(x.id) || x.price) }))
      .filter((x) => x.gain > 0 || !buyHere).sort((a, b) => b.gain - a.gain || b.price - a.price).slice(0, 6);
    const place = terms.length === 1 ? terms[0][1][0] : m[2].trim();
    return done(buyHere
      ? `Best buys at <b>${esc(place)}</b> (profit per SCU at the best place to sell): ${rows.map((x) => `<b>${esc(comName(x.id))}</b> ${n0(x.price)} → +${n0(x.gain)}${terms.length > 1 ? ` <small>(${esc(x.term)})</small>` : ''}`).join(', ')}.`
      : `Best to sell at <b>${esc(place)}</b>: ${rows.map((x) => `<b>${esc(comName(x.id))}</b> ${n0(x.price)}/SCU${x.gain > 0 ? ` <small>(+${n0(x.gain)} over the cheapest buy)</small>` : ''}${terms.length > 1 ? ` <small>at ${esc(x.term)}</small>` : ''}`).join(', ')}.`,
      [`${terms.length} terminal${terms.length === 1 ? '' : 's'} match “${esc(m[2].trim())}”: ${terms.slice(0, 4).map(([, x]) => esc(x[0])).join(', ')}.`], { kind: 'Page', name: 'Trade', go: ['go', 'trade', {}], alt: [] }, buyHere ? 'buy' : 'sell');
  }

  // ---- Locations: "what time is it in Lorville", "is it day at Area18", "where is Port Tressler", "what's on Daymar" ----
  // Local time and day or night come from the Locations tab's maths (locations/nav-time.js).
  let navIdx = null;
  function navNames() {
    if (navIdx) return navIdx;
    const D = window.SC_NAV, out = [];
    for (const b of D.bodies) if (/Planet|Moon/.test(b.t)) { out.push({ k: 'b', n: b.n, x: b }); if (b.des && /\d|\b[IVX]+\b/.test(b.des)) out.push({ k: 'b', n: b.des, x: b }); } // "Pyro II" is Monox
    for (const p of D.places) out.push({ k: 'p', n: p.n, x: p });
    for (const o of [...out]) if (/^the \w{3,}/i.test(o.n)) out.push({ ...o, n: o.n.replace(/^the /i, '') }); // "The Pit" is "pit" too
    for (const o of out) { o.w = plain(o.n); o.c = o.w.replace(/ /g, ''); }
    out.sort((a, b) => b.c.length - a.c.length);
    return (navIdx = out);
  }
  function navIn(t) { // the longest place or body named in the question
    const words = ' ' + t + ' ', tight = t.replace(/ /g, '');
    return navNames().find((o) => o.c.length >= 3 && (words.includes(' ' + o.w + ' ') || (o.c.length >= 6 && tight.includes(o.c)))) || null;
  }
  const NAV_TIME = /\b(what time|time is it|local time|the time|times? (in|at|on)|day or night|daytime|day time|night ?time|is it (day|daytime|night|nighttime|dark|light|bright|sunny|morning|evening|afternoon|noon|dawn|dusk)|(sun|star) ?(rise|set|up|down)|dawn|dusk|daylight|how long (is|are) (a |the )?days?|day length|length of (a |the )?day|when (does|will) (it|the (sun|star)) (get dark|get light|rise|set|come up|go down)|how long (until|till|before) (it'?s |it gets )?(dark|night|day|light|morning|sunrise|sunset|starrise|starset)|how many hours|hours (is|in) a day|is the (sun|star) (up|out|down)|^(time|day|night|sunrise|sunset|starrise|starset)\b|\b(time|day|night|sunrise|sunset|starrise|starset|daytime|nighttime)$)\b/;
  function navQ(q) {
    if (!window.SC_NAV || !window.NavTime) return null;
    const t = plain(q), N = window.NavTime;
    // "time until jumptown raid" is the crew's mission, not the place
    const evs = (window.App && App.S && App.S.events) || [];
    if (evs.some((e) => e.name && plain(e.name).length > 3 && (' ' + t + ' ').includes(' ' + plain(e.name) + ' '))) return null;
    // "how far is Area18 from New Babbage", "distance between Lorville and Orison"
    const dm = t.match(/^(?:how far (?:away )?(?:is |are )?(?:it )?|(?:what s |whats |what is )?(?:the )?distance (?:is )?|how many (?:km|kilometers|kilometres) (?:is it )?)(?:from |between )?(.+?)(?: in km| away)?$/);
    let A = null, B = null;
    if (dm) for (const m of dm[1].matchAll(/ (?:from|to|and) /g)) {
      const l = dm[1].slice(0, m.index), r = dm[1].slice(m.index + m[0].length), a = navIn(l), b = navIn(r);
      if (a && b && a.x !== b.x && (!A || (a.w === l) + (b.w === r) > (A.w === A.l) + (B.w === B.r))) { A = { ...a, l }; B = { ...b, r }; }
    }
    if (A) {
      {
        const as = (h) => (h.k === 'p' ? h.x : { n: h.x.n, b: h.x.n }), d = N.between(as(A), as(B));
        const nm = (h) => `<b>${esc(h.x.n)}</b>`, km = (v) => (v >= 1e6 ? `${(v / 1e6).toFixed(2)} million km` : `${Math.round(v).toLocaleString('en-US')} km`);
        const go = { kind: 'Page', name: 'Locations', go: ['go', 'locations', A.k === 'p' ? { place: A.x.n } : { q: A.x.n }], alt: [] };
        if (d && d.otherSystem) return done(`${nm(A)} and ${nm(B)} are in different systems, so you need a jump point between them.`, [], go, 'about');
        if (d && d.km != null) {
          const html = d.surface ? `${nm(A)} and ${nm(B)} are <b>${km(d.km)}</b> apart over the surface of ${esc(as(A).b)}.`
            : d.km < 1 ? `${nm(A)} and ${nm(B)} are both at ${esc(as(A).b)}.`
            : `${nm(A)} and ${nm(B)} are about <b>${km(d.km)}</b> apart (measured between ${esc(as(A).b)} and ${esc(as(B).b)}).`;
          return done(html + ' The Distance tool on the Locations tab gives the quantum travel time for your drive and where to refuel.', ['Worked out from the Murphy Exploration Group positions (as used by VerseTime).'], go, 'about');
        }
      }
    }
    const hit = navIn(t);
    if (!hit) return null;
    const p = hit.k === 'p' ? hit.x : null, b = hit.k === 'b' ? hit.x : N.body(p.b);
    const page = { kind: 'Page', name: 'Locations', go: ['go', 'locations', p ? { place: p.n } : { q: b.n }], alt: [] };
    const where = p ? `${esc(p.n)} (${esc(p.t.toLowerCase())} on ${esc(p.b)}${p.b === p.sys ? '' : ', ' + esc(p.sys)})` : esc(b.n);
    const yours = (ms) => (window.UI && UI.fmt ? UI.fmt.time(ms) : new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
    const inTime = (ms) => { const m = Math.max(0, Math.round((ms - Date.now()) / 60e3)); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
    if (NAV_TIME.test(t)) {
      if (!b || !b.r || !b.q) return done(`I don’t have day and night data for ${where}${b && b.sys === 'Nyx' ? ': Nyx isn’t mapped yet' : ''}.`, [], page, 'about');
      const a = p ? N.at(p) : N.at(b.n, Date.now(), N.fromLatLon(b, 0, 0, 0));
      if (!a || a.inSpace) return done(`${where} is in space, so it has no day or night. ${p && p.b && N.body(p.b) && N.body(p.b).r ? `It orbits ${esc(p.b)}.` : ''}`.trim(), [], page, 'about');
      const day = N.isDay(a);
      const askNight = /\b(night|nighttime|dark|dusk|evening)\b/.test(t), yes = /\bis it (still )?(day|daytime|night|nighttime|dark|light|bright|sunny|morning|evening|afternoon|noon|dawn|dusk)\b|\bis the (sun|star) (up|out|down)\b|^(day|night|daytime|nighttime) (at|in|on)\b|\b(day|night|daytime|nighttime)$/.test(t) ? ((askNight || /\b(sun|star) down\b/.test(t) ? !day : day) ? 'Yes. ' : 'No. ') : '';
      let html = `${yes}${p ? 'In ' : 'At the equator, longitude 0 on '}${where} it’s <b>${N.clock(a.local)}</b> local time: <b>${esc(a.phase.toLowerCase())}</b>.`;
      if (a.riseAt && a.setAt) html += ` ${a.riseAt < a.setAt ? `Starrise in <b>${inTime(a.riseAt)}</b> (${yours(a.riseAt)} your time), then starset at ${yours(a.setAt)}.` : `Starset in <b>${inTime(a.setAt)}</b> (${yours(a.setAt)} your time), then starrise at ${yours(a.riseAt)}.`}`;
      else if (/Polar|Permanent/.test(a.phase)) html += ' The star doesn’t rise or set there at this time of year.';
      if (b.day && /\b(how long|day length|length of|how many hours|hours (is|in) a day)\b/.test(t)) html = `A day on <b>${esc(b.n)}</b> lasts <b>${b.day} hours</b> of real time (${Math.round(b.day * 60)} minutes). ` + html;
      else if (b.day) html += ` A full day on ${esc(b.n)} lasts ${b.day} hours of real time.`;
      return done(html, ['Worked out from the body’s spin and position (Murphy Exploration Group data, as used by VerseTime).'], page, 'about');
    }
    const rest = (re) => { const m = t.match(re), c = m && plain(m[m.length - 1]).replace(/ /g, ''); return m && (c === hit.c || 'the' + c === hit.c); }; // "where is the pit": The Pit
    // "what's on Daymar", "places on Daymar", "tell me about Daymar", "what is Daymar"
    if (!p && (rest(/^(?:what s|whats|what is|what are|what can i find|what places are|which places are|list|show me|show)\s+(?:on|at|around)\s+(?:the )?(.+)$/) || rest(/^(?:places|locations|outposts|stations|cities|landing zones) (?:on|at|around)\s+(?:the )?(.+)$/) || rest(/^(?:tell me about|what kind of (?:place|planet|moon|world|thing) is|what type of (?:place|planet|moon|world) is|what is|whats|what s|info on|info about|describe)\s+(?:the (?:planet|moon) )?(.+)$/))) {
      const D = window.SC_NAV, here = D.places.filter((x) => x.b === b.n), moons = D.bodies.filter((m) => m.t === 'Moon' && m.parent === b.n);
      const by = {}; for (const x of here) (by[x.t] = by[x.t] || []).push(x.n);
      const parts = Object.entries(by).sort((x, y) => y[1].length - x[1].length).slice(0, 6).map(([k, v]) => `${v.length} ${esc(k.toLowerCase())}${v.length > 1 && !/s$/.test(k) ? 's' : ''} (${v.slice(0, 4).map(esc).join(', ')}${v.length > 4 ? '…' : ''})`);
      const html = `<b>${esc(b.n)}</b>${b.des ? ` (${esc(b.des)})` : ''} is a ${esc(b.t.toLowerCase())} in ${esc(b.sys)}${b.parent && b.parent !== b.sys ? `, orbiting ${esc(b.parent)}` : ''}${b.day ? `, with a ${b.day}-hour day` : ''}.${b.lore ? ' ' + esc(b.lore.split(/(?<=\.)\s/).slice(0, 2).join(' ')) : ''}${here.length ? `<br>${here.length} places: ${parts.join('; ')}.` : ''}${moons.length ? `<br>Moons: ${moons.map((m) => esc(m.n)).join(', ')}.` : ''}`;
      return done(html, ['From the Locations tab (Star Citizen Wiki, UEX and Murphy Exploration Group data).'], page, 'about');
    }
    // "where is Port Tressler", "where's Area18", "how do i get to Lorville"
    if (rest(/^(?:where s|wheres|where is|where are|where can i find|(?:what is )?(?:the )?location of|how do i get to|how to get to|find|locate|take me to|what planet is|what moon is|which planet is|which moon is)\s+(?:the )?(.+?)(?: on| at| located| in| near)?$/) || (p && rest(/^(?:tell me about|what kind of (?:place|planet|moon|world|thing) is|what type of (?:place|planet|moon|world) is|what is|whats|what s|info on|info about)\s+(?:the )?(.+)$/))) {
      if (!p) return done(`<b>${esc(b.n)}</b> is a ${esc(b.t.toLowerCase())} in ${esc(b.sys)}${b.parent && b.parent !== b.sys ? `, orbiting ${esc(b.parent)}` : ''}.`, [], page, 'about');
      const a = N.at(p), svc = N.services(p);
      let html = `<b>${esc(p.n)}</b> is ${/^[aeiou]/i.test(p.t) ? 'an' : 'a'} ${esc(p.t.toLowerCase())} ${b && b.r && a && !a.inSpace ? 'on' : 'at'} <b>${esc(p.b)}</b> in ${esc(p.sys)}${b && b.parent && b.parent !== b.sys && b.t === 'Moon' ? ` (a moon of ${esc(b.parent)})` : ''}${p.in ? `, inside ${esc(p.in)}` : ''}.`;
      if (a && a.lat != null && !a.inSpace) html += ` Latitude ${a.lat.toFixed(2)}°, longitude ${a.lon.toFixed(2)}°.`;
      if (svc.length) html += ` It has: ${esc(svc.join(', '))}.`;
      if (b && b.r && p.p && !(p.qt || /Q/.test(p.s || ''))) { const qm = N.qtNear(b, p.p, p.n); if (qm) html += ` Nearest quantum marker: ${esc(qm.p.n)} (${Math.round(qm.km)} km).`; }
      else if (p.qt || /Q/.test(p.s || '')) html += ' You can quantum straight to it.';
      return done(html, ['From the Locations tab.'], page, 'about');
    }
    return null;
  }

  // ---- "take me to Lorville": the route there, and directions over the game (desktop) ----
  const NAV_LEAD = '(?:(?:please|pls|can you|could you|would you|will you|hey|ok|okay|ai|orbit) )*';
  const NAV_GO = new RegExp('^' + NAV_LEAD + '(?:take me|navigate(?: me)?|guide me|lead me|bring me|fly me|route me|direct me|get me|show me the way|show me how to get|give me (?:the )?(?:directions|route|way)|get (?:me )?directions|directions|direction|(?:set|plot|enter|make|lay|punch|put)(?: in)? (?:a |my |the |up |me a |us a )*(?:(?:quantum|jump|qt|nav) )?(?:course|route|waypoint|destination|directions?|jump|nav(?:igation)?(?: target)?)|i (?:want|wanna|need|would like|d like) to (?:go|get|fly|travel)|let s go|lets go|head|how do i get|how do you get|how to get|how can i get|how would i get|how do i go|how do i fly|how do i travel|what s the (?:best |fastest )?way|whats the (?:best |fastest )?way|what is the (?:best |fastest )?way|which way is it|which way)\\s*(?:to|for|towards?|toward|as|over to|on over to)?\\s+(?:the )?(.+?)(?: please| pls| now| for me| from here| thanks| (?:in|on) (?:the |my )?(?:game|star ?map|map|star citizen))*$');
  // "fastest route to Lorville", "what do I need to quantum to to get to Levski", "quickest way from Area18 to Levski"
  const NAV_WAY = new RegExp('^' + NAV_LEAD + '(?:(?:what s|whats|what is|show me|tell me|give me|find me|find|plan|get me|work out|point out|i need|i want) )?(?:the |my |a )?(?:fastest|quickest|shortest|best|quantum|qt)(?: quantum| qt)? (?:route|way|path|course|jumps?|stops?|directions?)(?: from (.+?))? (?:to|for)(?: (?:get|go) to)? (?:the )?(.+?)(?: from (?:here|where i am))?(?: please| pls| now| for me| thanks)*$');
  const NAV_NEED = new RegExp('^' + NAV_LEAD + '(?:tell me |show me )?(?:what|where|which)(?: \\w+){0,3} (?:do|would|should|must) i (?:need to |have to )?(?:quantum|qt|jump)(?: travel)?(?: to)?(?: first)? (?:to|in order to|so i can) (?:get to|go to|reach|be at|arrive at) (?:the )?(.+?)(?: from (.+?))?(?: please| pls| thanks)*$');
  const NAV_FROM = new RegExp('^' + NAV_LEAD + '(?:how (?:do|can|would|should) i (?:get|go|travel|fly|quantum)|(?:give me |show me )?(?:the |a )?(?:route|way|directions|path)|take me|navigate(?: me)?|(?:set|plot) a (?:course|route)) from (.+?) to (?:the )?(.+?)(?: please| pls| thanks)*$');
  // told to set it, not just asked the way: this one is set on the game's own star map too (src/core/map-course.js)
  const NAV_SET = new RegExp('^' + NAV_LEAD + '(?:set|plot|put|enter|make|lay|punch)(?: in)? (?:a |my |the |up |me a |us a )*(?:(?:quantum|jump|qt|nav) )?(?:course|route|waypoint|destination|nav(?:igation)?(?: target)?|jump)\\b|\\b(?:in|on) (?:the |my )?(?:game|star ?map)$');
  const NAV_CLEAR = new RegExp('^' + NAV_LEAD + '(?:(?:clear|cancel|stop|remove|turn off|end|delete|reset|drop|get rid of|hide|close)(?: the| my| this| that)? (?:directions?|navigation|navigating|nav|route|routing|waypoints?|course|destination|nav target|overlay directions|marker|diamond|way ?point)(?: please| now| thanks)*|(?:i|we) (?:made it|m here|m there|re here|re there|arrived|got there|am here|am there)|(?:i|we) (?:made it|got) (?:to|there)(?: .+)?)$');
  // "I scanned 7770", "what is a 3170 signature", "ping says 12,000": the radar signature
  // number of a ping is one kind of rock or gem times how many (src/ui/shared/scan-match.js).
  function scanQ(q) {
    if (!window.ScanMatch) return null;
    const raw = String(q || '').toLowerCase(), t = plain(q);
    const page = { kind: 'Page', name: 'Mining', go: ['go', 'mining', { tab: 'scan' }], alt: [] };
    const cue = /\b(scann?ed|scans?|scanning|scanner|ping(ed|s)?|signatures?|sig|rs|radar|blips?|contacts?)\b/.test(t)
      // a number on its own (typed straight into the in-game helper) is a scan number
      || /^\s*\d{1,3}(?:[,.\s]\d{3})+\s*$|^\s*\d{4,7}\s*$/.test(raw);
    const num = (raw.match(/\b\d{1,3}(?:[,.\s]\d{3})+\b|\b\d{4,7}\b/) || [])[0];
    if (!num) {
      if (/\b(what (did|have) i (just )?(scan|ping)\w*|what (is|was) (it|that) i (scan|ping)\w*|(tell|know|find out|work out|identify) what i (scan|ping)\w*|(read|decode|identify)( the)? (scan|radar|signature)s?( numbers?)?|signature numbers?|scan numbers?)\b/.test(t))
        return done('Ping, then look at the number next to an unknown contact: it is one kind of rock or gem\'s <b>radar signature</b> times how many there are, so <b>7,770</b> is 2 Agricium rocks (3,885 each). Tell me the number (“I scanned 7770”) or type it in <b>Mining › What did I scan?</b>. In game, open the helper and type just the number (<b>3385</b>). In the Windows desktop app you can also pin an ore\'s numbers over the game: <b>Shift+click</b> its row in <b>Mining › Cheat sheet</b>.', ['From the app’s own Mining tab (signatures from SC Miner).'], page, 'about');
      return null;
    }
    if (!cue || /\b(under|over|below|above|less than|more than|at least|at most|cheaper|cheapest|price|cost|auec|uec|scu|dps|ships? with)\b/.test(t)) return null;
    const n = ScanMatch.parse(num);
    if (!n) return null;
    const m = ScanMatch.match(n);
    const fmt = (v) => Number(v).toLocaleString('en-US');
    let html;
    if (m.length) html = `<b>${fmt(n)}</b> on a scan is ${m.length > 1 ? 'one of these' : ''}${m.length > 1 ? ':<br>' : ' '}${m.map((x) => `<b>${esc(ScanMatch.say(x))}</b> (${fmt(x.rs)} each)`).join('<br>')}${m.some((x) => x.gem && x.names.length > 1) ? '<br>Gems share signatures, so it could be any of those.' : ''}`;
    else {
      const near = ScanMatch.near(n);
      html = `<b>${fmt(n)}</b> isn't a rock or gem signature in the Mining data.${near.length ? ' Closest: ' + near.map((x) => `${fmt(x.n)} = ${x.count} × ${esc(x.name)}`).join(', ') + '. Check the number again.' : ' It may be a ship, salvage or something else the data doesn\'t cover.'}`;
    }
    return done(html, ['From the app’s own Mining tab (signatures from SC Miner).'], page, 'about');
  }

  // Bookmarks (Locations › Saved spots) from the helper: "bookmark this spot", "bookmark this as Cave",
  // "take me to Cave" / "my last bookmark", "my bookmarks". Desktop only (it needs your /showlocation).
  async function bookmarkQ(q, ctx = {}, q0 = q) {
    const BM = window.NavGuide && NavGuide.bookmarks, N = window.NavTime;
    if (ctx.public || !BM || !N || !(window.orbit && window.App && App.call)) return null;
    const t = plain(q0);
    const page = { kind: 'Page', name: 'Locations', go: ['go', 'locations', { tool: 'saved' }], alt: [] };
    const src = ['Your bookmarks: Locations › Saved spots.'];
    const where = (s) => { const b = N.body(s.body), ll = b && N.latLon(b, s.p); return `${esc(s.body)}${ll ? ` (${ll.lat.toFixed(2)}°, ${ll.lon.toFixed(2)}°)` : ''}`; };
    if (new RegExp('^' + NAV_LEAD + '(?:show |list |what are |where are |open )?(?:all )?(?:my |the )?(?:bookmarks|bookmarked (?:spots|places|locations)|saved (?:spots|locations|places))$').test(t)) {
      const own = BM.list().filter((x) => x.p && x.body);
      return done(own.length ? `Your bookmarks:<br>${own.slice(-12).reverse().map((s) => `<b>${esc(s.name)}</b> · ${where(s)}`).join('<br>')}<br>Say “take me to …” with a name for directions over the game.` : 'No bookmarks yet. In game, type /showlocation, then say “bookmark this spot” or press <b>Ctrl+Shift+B</b>.', src, page, 'about');
    }
    const save = t.match(new RegExp('^' + NAV_LEAD + '(bookmark|save|mark|remember|pin|waypoint|add a waypoint|add a bookmark|make a bookmark|drop a pin|drop a waypoint)(?: (?:at|for|of))?(?: (this|my|the current|current|where i am|here|it))?(?: (spot|location|place|position|point|coords|coordinates|landing zone))?(?: (?:here|where i am|right now|now))?(?: (?:as|called|named) .+)?$'));
    if (save && (/bookmark|waypoint|pin/.test(save[1]) || save[2] || save[3])) {
      const name = (String(q0).match(/\b(?:as|called|named)\s+(.+?)\s*[.!?]*$/i) || [])[1] || '';
      let fix = null, jump = '';
      try { const st = await App.call('game.status'); const l = st && st.location; if (l && l.text) { fix = N.fromGame(l.text, l.at, l.system || undefined); jump = l.jump || ''; } } catch {}
      if (!fix) return done('No spot yet: type <b>/showlocation</b> in Star Citizen’s chat first, then ask again.', src, page, 'about');
      if (fix.inSpace) return done(`You’re in space${fix.near ? ` near ${esc(fix.near.name)}` : ''}: bookmarks are spots on planets and moons. Type /showlocation on the ground, then ask again.`, src, page, 'about');
      const s = BM.add(fix, name);
      if (!s) return done('That spot could not be saved.', src, page, 'about');
      return done(`★ Saved <b>${esc(s.name)}</b> on ${where(s)}. Say “take me to ${esc(name || 'my last bookmark')}” or press <b>Ctrl+Shift+G</b> in game for directions over the game.${jump ? `<br>This spot is a rough one, from your quantum jump (${esc(jump)}). For the exact spot, type <b>/showlocation</b> and bookmark it again.` : ''}`, src, page, 'about');
    }
    const m = t.match(NAV_GO);
    if (!m) return null;
    const s = BM.find(m[1]);
    if (!s) return null; // not a bookmark: a place (navGo)
    let x;
    try { x = await App.call('game.setTarget', BM.target(s)); } catch (e) { return done(esc(e.message), src, page, 'about'); }
    let how = '';
    try {
      const st = await App.call('game.status'); const l = st && st.location;
      const here = l && l.text ? N.fromGame(l.text, l.at, l.system || undefined) : null;
      const b = N.body(s.body);
      if (here && !here.inSpace && b && N.norm(here.body) === N.norm(b.n) && window.NavGuide) { const ll = N.latLon(b, s.p); const r = NavGuide.route(b.r, here.lat, here.lon, ll.lat, ll.lon); how = ` It’s <b>${r.km < 10 ? r.km.toFixed(1) : Math.round(r.km).toLocaleString('en-US')} km</b> away, heading <b>${Math.round(r.bearing)}° (${NavGuide.compass(r.bearing)})</b>.`; }
      else if (b) how = here && !here.inSpace ? ` It’s on ${esc(b.n)}; your last /showlocation was on ${esc(here.body)}, so get to ${esc(b.n)} first.` : ` It’s on ${esc(b.n)}: get there, then /showlocation so the overlay knows where you are.`;
    } catch {}
    return done(`➤ Directions to <b>${esc(x ? x.name : s.name)}</b> show over the game now.${how}`, src, page, 'about');
  }

  // "where am I": the spot from your last /showlocation (or quantum jump), in words
  const AM_I = /^(?:(?:hey|ok|so|well) )?(?:where (?:the (?:hell|heck|fuck) )?(?:am i|are we|i am|we are)(?: at)?(?: (?:right )?now| currently)?|(?:what|which) (?:planet|moon|system|place|body) (?:am i|are we) (?:on|in|at|near)(?: (?:right )?now)?|(?:what is |show )?(?:me )?my (?:current )?(?:location|position|spot|coordinates|coords)(?: (?:right )?now)?)$/;
  async function hereQ(q, ctx = {}, q0 = q) {
    if (!AM_I.test(plain(q0)) && !AM_I.test(plain(q))) return null;
    const page = { kind: 'Page', name: 'Locations', go: ['go', 'locations', { tool: 'game' }], alt: [] }, src = ['Your last /showlocation or quantum jump (Locations › Game link).'];
    if (ctx.public || !(window.orbit && window.App && App.call)) return done('I can’t see where you are from here. In the desktop app, type <b>/showlocation</b> in Star Citizen’s chat and ask me there.', src, page, 'about');
    const N = window.NavTime, NR = window.NavRoute;
    let fix = null, l = null;
    try { const st = await App.call('game.status'); l = st && st.location; if (N && l && l.text) fix = N.fromGame(l.text, l.at, l.system || undefined); } catch {}
    if (!fix) return done('I don’t know where you are yet. Type <b>/showlocation</b> in Star Citizen’s chat, then ask again. After that I also follow your quantum jumps.', src, page, 'about');
    const km = (v) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)} million km` : v >= 10 ? `${Math.round(v).toLocaleString('en-US')} km` : `${v.toFixed(1)} km`), name = (n) => esc(NR ? NR.label(n) : n);
    if (!fix.near && !fix.inSpace && N.nearest) { const c = N.nearest(fix.body, fix.p, 1)[0]; if (c) fix = { ...fix, near: { name: c.p.n, km: c.km } }; }
    const near = fix.near && fix.near.name ? `${km(fix.near.km)} from <b>${name(fix.near.name)}</b>` : '', m = Math.round((Date.now() - (l.at || Date.now())) / 60e3);
    const spot = fix.named ? `at <b>${name(fix.named)}</b>` : fix.inSpace ? `in space${near ? ', ' + near : ''}` : `on <b>${esc(fix.body)}</b>${near ? ', ' + near : ''}`;
    return done(`You’re ${spot}${fix.sys ? ` (${esc(fix.sys)})` : ''}. <small>From your last ${l.jump ? 'quantum jump, so it’s a rough spot' : '/showlocation'}, ${m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`}.</small>`, src, page, 'about');
  }

  // Crew locations (Locations › Crew, from their shared /showlocation): "where is Sam", "take me to Sam",
  // "where is the crew". Needs the app (the crew list), and directions need the desktop app.
  async function crewLocQ(q, ctx = {}, q0 = q) {
    const N = window.NavTime;
    if (ctx.public || !N || !(window.App && App.call)) return null;
    const t = plain(q0);
    const all = new RegExp('^' + NAV_LEAD + '(?:where (?:is|are|s) (?:the |my |our )?crew(?: members)?(?: at)?(?: right now| now)?|(?:show |list )?(?:the )?crew locations?|who is sharing (?:their )?locations?)$').test(t);
    const go = t.match(NAV_GO), wh = t.match(new RegExp('^' + NAV_LEAD + '(?:where (?:is|s|are)|find|locate|show me where) (.+?)(?: is| are)?(?: at)?(?: right now| now)?$'));
    if (!all && !go && !wh) return null;
    let list;
    try { list = ((await App.call('shares.list')).list || []).filter((x) => x.kind === 'live' && !x.mine); } catch { return null; }
    const page = { kind: 'Page', name: 'Locations', go: ['go', 'locations', { tool: 'crew' }], alt: [] };
    const src = ['Crew locations: Locations › Crew (what they shared with /showlocation).'];
    const ago = (x) => { const m = Math.round((Date.now() - x) / 60e3); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`; };
    const fix = (s) => { try { return N.fromGame(s.text, s.at, s.system || undefined); } catch { return null; } };
    const say = (s, w) => (!w ? 'somewhere not on our maps' : w.inSpace ? `in space${w.near ? `, ${w.near.km < 10 ? w.near.km.toFixed(1) : Math.round(w.near.km).toLocaleString('en-US')} km from <b>${esc(w.near.name)}</b>` : ''}` : `on <b>${esc(w.body)}</b> (${w.lat.toFixed(2)}°, ${w.lon.toFixed(2)}°)`) + ` · ${ago(s.updated_at)}`;
    if (all) return done(list.length ? `Sharing their location:<br>${list.map((s) => `📍 <b>${esc(s.fromName)}</b> ${say(s, fix(s))}`).join('<br>')}<br>Say “take me to …” with a name for directions over the game.` : 'Nobody in the crew is sharing their location right now. Turn yours on in Locations › Crew.', src, page, 'about');
    const want = plain((go || wh)[1]).replace(/(?: s|s)? (?:location|spot|position|place)$/, '').replace(/^(?:to )?/, '').trim();
    const nm = (s) => plain(s.fromName);
    const s = want && (list.find((x) => nm(x) === want) || list.find((x) => nm(x) + 's' === want) || list.find((x) => nm(x).split(' ')[0] === want));
    if (!s) return null; // not a crew member sharing: a place or bookmark
    const w = fix(s);
    if (!go) return done(`📍 <b>${esc(s.fromName)}</b> is ${say(s, w)}. Say “take me to ${esc(s.fromName)}” for directions over the game.`, src, page, 'about');
    if (!window.orbit || !w) return done(`📍 <b>${esc(s.fromName)}</b> is ${say(s, w)}.${w ? ' Directions over the game need the Dead Orbit desktop app.' : ''}`, src, page, 'about');
    let target = null;
    if (w.inSpace) { const p = w.near && N.place(w.near.name), b = p && N.body(p.b); if (p && p.p && b && b.r && b.q && !N.offGround(p, b, N.latLon(b, p.p))) target = { name: p.n, body: p.b, sys: p.sys, p: p.p }; }
    else { const b = N.body(w.body); if (b) target = { name: `${s.fromName}'s location`, body: b.n, sys: b.sys, p: N.fromLatLon(b, w.lat, w.lon, 0) }; }
    if (!target) return done(`📍 <b>${esc(s.fromName)}</b> is ${say(s, w)}.${w.inSpace && w.near ? ` Quantum to <b>${esc(w.near.name)}</b> to meet them.` : ''}`, src, page, 'about');
    try { await App.call('game.setTarget', target); } catch (e) { return done(esc(e.message), src, page, 'about'); }
    return done(`➤ Directions to <b>${esc(s.fromName)}</b> show over the game now: they're ${say(s, w)}.`, src, page, 'about');
  }

  // SOS and crew directions from the helper: "send an SOS", "mayday", "I'm OK" / "cancel my SOS",
  // "send these directions to the crew". Needs the app (not the bot).
  async function crewActQ(q, ctx = {}, q0 = q) {
    if (ctx.public || !(window.App && App.call)) return null;
    const t = plain(q0);
    const page = { kind: 'Page', name: 'Locations', go: ['go', 'locations', { tool: 'crew' }], alt: [] };
    const src = ['Locations › Crew.'];
    const L = '^' + NAV_LEAD;
    if (new RegExp(L + '(?:send (?:an |a )?(?:sos|distress(?: call| signal)?|help call)(?: to (?:the )?crew)?|sos|mayday(?: mayday)*)$').test(t)) {
      let x;
      try { x = await App.call('shares.sos', ''); } catch (e) { return done(esc(e.message), src, page, 'about'); }
      return done(`🚨 <b>SOS sent.</b> The crew sees it now${x.text ? ', with directions to you' : ' (no /showlocation yet: type <b>/showlocation</b> so they can find you)'}. Say “I'm OK” to cancel it.`, src, page, 'about');
    }
    if (new RegExp(L + '(?:cancel (?:the |my )?(?:sos|distress call)|stop (?:the |my )?sos|i m ok(?:ay)?|im ok(?:ay)?|i am ok(?:ay)?|i m safe|i am safe|im safe|false alarm|all good now)$').test(t)) {
      let had = false;
      try { had = await App.call('shares.sosEnd'); } catch (e) { return done(esc(e.message), src, page, 'about'); }
      return done(had ? 'SOS cancelled. Glad you’re OK.' : 'You have no SOS out.', src, page, 'about');
    }
    if (new RegExp(L + '(?:send|share|push|give)(?: the| my| these| those| our)? (?:directions?|route|waypoint|destination|nav(?:igation)?(?: target)?|course)(?: to| with| for) (?:the |my |our )?(?:crew|everyone|everybody|team|squad|group|all)$').test(t)) {
      let x;
      try { x = await App.call('shares.route', null); } catch (e) { return done(esc(e.message), src, page, 'about'); }
      return done(`📢 Sent <b>${esc(x.name)}</b> on ${esc(x.body)} to the crew: everyone following crew directions has it over the game now.`, src, page, 'about');
    }
    return null;
  }

  // Refinery timers from the AI or helper: "refinery timer 2h 30m at ARC-L1 for gold", "set a timer
  // for 45 minutes", "remind me in 1h", "my timers". The app keeps them (Mining › Refinery timers).
  function durMin(t) {
    t = String(t || '').trim();
    let m;
    if ((m = t.match(/^(\d{1,3}):(\d{1,2})$/))) return +m[1] * 60 + +m[2];
    let total = 0, any = false;
    for (const [, n, u] of t.matchAll(/(\d+(?:\.\d+)?)\s*(d|days?|h|hrs?|hours?|m|mins?|minutes?)\b/g)) { any = true; total += +n * (/^d/.test(u) ? 1440 : /^h/.test(u) ? 60 : 1); }
    if (any && !t.replace(/(\d+(?:\.\d+)?)\s*(d|days?|h|hrs?|hours?|m|mins?|minutes?)\b/g, '').replace(/\b(and|an?)\b|[ ,]/g, '').trim()) return total;
    return null;
  }
  async function timerQ(q, ctx = {}, q0 = q) {
    if (ctx.public || !(window.App && App.call)) return null;
    const raw = String(q0).toLowerCase().replace(/[?!.]+$/, '').replace(/\s+/g, ' ').trim();
    let page = { kind: 'Page', name: 'Mining', go: ['go', 'mining', { tab: 'timers' }], alt: [] };
    let src = ['Your timers: Mining › Refinery timers.'];
    const fmt = (ms) => { const m = Math.max(0, Math.round(ms / 60e3)); return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m} min`; };
    if (/^(?:(?:show|list|check|what are|see) )?(?:me )?(?:my |the )?(?:refinery |refining )?timers$|^(?:how long|how much time)(?: is)?(?: left)?(?: on| until| till)? (?:my |the )?refinery(?: job| jobs)?(?: done)?$|^is my refinery(?: job)? (?:done|ready)$/.test(raw)) {
      let list = [];
      try { list = ((await App.call('timers.list')) || {}).list || []; } catch { return null; }
      const now = Date.now();
      return done(list.length ? list.map((t) => `⏱ <b>${esc(t.name)}</b>${t.where ? ` at ${esc(t.where)}` : ''}: ${t.ends <= now ? '<b>ready</b>' : `${fmt(t.ends - now)} left (done ${new Date(t.ends).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })})`}`).join('<br>') : 'No refinery timers running. Say “refinery timer 2h 30m at ARC-L1”.', src, page, 'about');
    }
    const m = raw.match(/^(?:please |hey |ok )?(?:start|set|add|make|create|new|put)?(?: up)? ?(?:a |an |me a )?(?:refinery|refining|refine) ?(?:timer|job|countdown)?(?: for| of| in)? (.+)$/) || raw.match(/^(?:please )?(?:start|set|add|make|create) (?:a |an |me a )?(?:timer|countdown) (?:for |of )?(.+)$/) || raw.match(/^remind me in (.+)$/);
    if (!m) return null;
    let rest = ' ' + m[1] + ' ', where = '', name = '';
    const w = rest.match(/ at ([a-z][^,]*?)(?= for |\s*$)/);
    if (w && durMin(w[1]) == null) { where = w[1].trim(); rest = rest.replace(w[0], ' '); }
    const n = rest.match(/ for ([a-z][^,]*?)(?= at | in |\s*$)/);
    if (n && durMin(n[1]) == null) { name = n[1].trim(); rest = rest.replace(n[0], ' '); }
    const mins = durMin(rest.replace(/\b(?:for|in|of)\b/g, ' ').trim());
    if (mins == null || mins <= 0) return null;
    const refs = ((window.SC_MINING || {}).refineries || []).map((r) => r.name);
    if (where) where = refs.find((r) => r.toLowerCase().startsWith(where) || r.toLowerCase().includes(where)) || where.replace(/\b[a-z]/g, (c) => c.toUpperCase());
    if (name) name = name.replace(/\b[a-z]/g, (c) => c.toUpperCase());
    // no refinery in it: a plain timer, on Home
    const kind = !where && !/\brefin/.test(raw) ? { kind: 'timer' } : {};
    if (kind.kind) { page = { kind: 'Page', name: 'Home', go: ['go', 'home', {}], alt: [] }; src = ['Your timers: Home › Timer.']; }
    let t;
    try { t = await App.call('timers.add', { name: name || (kind.kind ? 'Timer' : 'Refinery job'), where, minutes: mins, ...kind }); } catch (e) { return done(esc(e.message), src, page, 'about'); }
    return done(`⏱ Timer started${kind.kind && !name ? '' : `: <b>${esc(t.name)}</b>`}${t.where ? ` at ${esc(t.where)}` : ''}, done at <b>${new Date(t.ends).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</b> (${fmt(t.ends - Date.now())}). I'll tell you when it's ready, over the game too.`, src, page, 'about');
  }

  async function navGo(q, ctx = {}, q0 = q) {
    if (!window.SC_NAV || !window.NavTime) return null;
    const t = plain(q), N = window.NavTime;
    const desk = !ctx.public && !!(window.orbit && window.App && App.call);
    const page = (x) => ({ kind: 'Page', name: 'Locations', go: ['go', 'locations', x || {}], alt: [] });
    if (NAV_CLEAR.test(t)) {
      if (!desk) return null;
      try { await App.call('game.setTarget', null); } catch (e) { return done(esc(e.message), [], page(), 'about'); }
      return done('Directions cleared: the overlay stops showing the way. In game, <b>Ctrl+Shift+X</b> clears them too, and they clear by themselves a minute after you arrive.', [], page(), 'about');
    }
    const t0 = plain(q0);
    let from = '', way = false, m = null;
    for (const [re, a, z] of [[NAV_WAY, 1, 2], [NAV_NEED, 2, 1], [NAV_FROM, 1, 2]]) { const x = t0.match(re) || t.match(re); if (x) { m = [x[0], x[z]]; from = /^(here|where i am|my (location|spot|position))$/.test(x[a] || '') ? '' : x[a] || ''; way = true; break; } }
    if (!m) m = t.match(NAV_GO);
    if (!m) return null;
    const fromHit = from ? navIn(from) : null;
    if (from && !fromHit) return null;
    const hit = navIn(m[1]), c = m[1].replace(/ /g, '');
    if (!hit || (c !== hit.c && 'the' + c !== hit.c)) return null; // the whole rest is the place
    const p = hit.k === 'p' ? hit.x : null, b = p ? N.body(p.b) : hit.x;
    if (!b) return null;
    const asking = new RegExp('^' + NAV_LEAD + '(?:how|what|whats|which)\\b').test(plain(q0)) || !!from; // asked how, not told to (the words before the rewrites)
    const sys = p ? p.sys : b.sys, name = p ? p.n : b.n;
    const deg = (x) => `${Math.round(((x % 360) + 360) % 360)}°`;
    const l0 = (h) => (h.named ? NR0.label(h.named) : h.inSpace ? (h.near && h.near.km < 5e4 ? NR0.label(h.near.name) : 'where you are') : h.body), NR0 = window.NavRoute || { label: (x) => x };
    const kmT = (v) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)} million km` : v >= 10 ? `${Math.round(v).toLocaleString('en-US')} km` : `${v.toFixed(1)} km`);
    const R = window.NavGuide;
    const leg = (r, la1, lo1, la2, lo2) => (R ? R.route(r, la1, lo1, la2, lo2) : null);
    // where you are: the last /showlocation the game gave (desktop only)
    let st = null, here = null;
    if (desk) {
      try { st = await App.call('game.status'); } catch { st = null; }
      const l = st && st.location;
      if (l && l.text) { try { here = N.fromGame(l.text, l.at, l.system || undefined); } catch { here = null; } }
    }
    let steps = [];
    let marker = p ? p.n : b.n; // what the game's own map can take you to
    if (fromHit && NR0.arrival) { const at = NR0.arrival(fromHit.x.n, null); here = at ? { ...N.fromGame(at.abs, Date.now(), at.sys), named: fromHit.x.n } : null; if (!here) here = null; }
    const hereSys = here && here.sys, hereBody = here && !here.inSpace ? here.body : null;
    if (hereSys && sys && hereSys !== sys) {
      const out = SC_NAV.places.find((x) => x.n === `${sys} Gateway (${hereSys})`), inn = SC_NAV.places.find((x) => x.n === `${hereSys} Gateway (${sys})`);
      steps.push(out ? `Quantum to <b>${esc(out.n)}</b> and fly through the jump point to ${esc(sys)}${inn ? ` (you come out at ${esc(inn.n)})` : ''}.` : `Jump to ${esc(sys)} through a jump point.`);
    }
    const qtOk = (x) => !!(x.qt || /Q/.test(x.s || ''));
    const ground = !!(p && p.p && b.r && b.q && !N.offGround(p, b, N.latLon(b, p.p)));
    const ll = p && p.p && b.r ? N.latLon(b, p.p) : null;
    let tail = '';
    if (ground) {
      const onIt = hereBody && N.norm(hereBody) === N.norm(b.n) && here.lat != null;
      const r = onIt ? leg(b.r, here.lat, here.lon, ll.lat, ll.lon) : null;
      if (r && r.km < 0.25) steps.push(`You’re there: ${esc(p.n)} is right here.`);
      else if (r && (r.km < 60 || !qtOk(p))) steps.push(`You’re on ${esc(b.n)}: fly <b>${kmT(r.km)}</b> heading <b>${deg(r.bearing)} (${R.compass(r.bearing)})</b> to ${esc(p.n)}.`);
      else if (r) steps.push(`You’re on ${esc(b.n)}, <b>${kmT(r.km)}</b> away: quantum straight to ${esc(p.n)} (it’s a quantum marker), or fly heading <b>${deg(r.bearing)} (${R.compass(r.bearing)})</b>.`);
      else if (qtOk(p)) steps.push(`Quantum straight to <b>${esc(p.n)}</b> on ${esc(b.n)}: it’s a quantum marker.`);
      else {
        const qm = N.qtNear(b, p.p, p.n);
        marker = qm ? qm.p.n : b.n;
        const ql = qm && N.latLon(b, qm.p.p), r2 = ql && leg(b.r, ql.lat, ql.lon, ll.lat, ll.lon);
        steps.push(qm && r2 ? `Quantum to <b>${esc(qm.p.n)}</b> on ${esc(b.n)}, then fly <b>${kmT(r2.km)}</b> heading <b>${deg(r2.bearing)} (${R.compass(r2.bearing)})</b> to ${esc(p.n)}.`
          : `Quantum to <b>${esc(b.n)}</b>, then fly down to ${esc(p.n)}.`);
      }
      tail = ` It sits at latitude ${ll.lat.toFixed(2)}°, longitude ${ll.lon.toFixed(2)}°.`;
    } else if (p) steps.push(`Quantum straight to <b>${esc(p.n)}</b>${p.b !== p.sys && N.body(p.b) && N.body(p.b).r ? ` (it orbits ${esc(p.b)})` : ''}.`);
    else steps.push(`Quantum to <b>${esc(b.n)}</b>${b.parent && b.parent !== b.sys ? `, a moon of ${esc(b.parent)}` : ''}.`);
    // the quickest way from where you are, every quantum stop of it (locations/nav-route.js)
    let route = null, drive = null, noRoute = false;
    const NR = window.NavRoute, onSame = hereBody && ground && N.norm(hereBody) === N.norm(b.n);
    if (NR && here && !onSame) {
      try {
        const f = await App.call('game.latest').catch(() => null), v = f && f.vehicle && f.vehicle.state;
        drive = NR.driveOf(v && (v.name || v.class_name));
        const from = NR.fromSpot(here), r = from && NR.plan(from, marker, { drive });
        if (r && r.stops.length) {
          const wall = r.stops.length > 1 && from.sys === sys ? NR.inTheWay(from, marker) : '';
          route = { ...r, wall };
          const walk = p && ground && marker !== p.n ? steps[steps.length - 1].match(/then fly.*$/) : null;
          steps = NR.lines(r.stops).map(([w, x, z], i) => `${w} <b>${esc(x)}</b>${z ? ' ' + esc(z) : ''}${r.stops[i].km >= 1 ? ` (${kmT(r.stops[i].km)})` : ''}.`);
          if (walk) steps.push('T' + walk[0].slice(1));
        } else noRoute = !!from;
      } catch {}
    }
    // how far the quantum leg is from where you are
    let far = '';
    if (route) {
      const n = route.stops.filter((s) => s.kind !== 'jump').length, mins = Math.max(1, Math.round(route.s / 60));
      far = ` <b>Fastest way from ${esc(l0(here))}:</b> ${n} quantum jump${n === 1 ? '' : 's'}, ${kmT(route.km)}${route.drive ? `, about ${mins} min in your ${esc(drive.ship)} with its usual ${esc(drive.name)} drive` : ''}.${route.wall ? ` ${esc(route.wall)} blocks the straight line, so you go around it.` : ''}`;
    } else if (here && hereSys === sys && !(hereBody && N.norm(hereBody) === N.norm(b.n))) {
      const fromN = hereBody || (here.near && here.near.name);
      const d = fromN && N.between(N.place(fromN) ? fromN : { n: fromN, b: fromN }, p ? p.n : { n: b.n, b: b.n });
      if (d && d.km != null && d.km >= 1) far = ` From ${esc(fromN)} that’s about <b>${kmT(d.km)}</b> of quantum travel.`;
    }
    let html = `<b>${esc(name)}</b> is ${p ? `${/^[aeiou]/i.test(p.t) ? 'an' : 'a'} ${esc(p.t.toLowerCase())} ${ground ? 'on' : 'at'} ${esc(p.b)}` : `${/^[aeiou]/i.test(b.t) ? 'an' : 'a'} ${esc(b.t.toLowerCase())}`} in ${esc(sys)}.${tail}${far}<br>`
      + steps.map((s, i) => (steps.length > 1 ? `${i + 1}. ` : '') + s).join('<br>');
    if (desk && !here) html += '<br>I don’t know where you are yet, so I can’t pick the fastest stops. Type <b>/showlocation</b> in the game’s chat once and ask again: after that I update your spot after every quantum jump.';
    else if (here && st && st.location && st.location.jump && ground) html += `<br><small>Your spot comes from your last quantum jump (${esc(st.location.jump)}).</small>`;
    // put the directions over the game
    const space = !!(p && !ground && p.p); // a station or gateway: the overlay shows the jumps
    if ((ground || space) && desk && !asking) {
      let set = null, err = '';
      try { set = await App.call('game.setTarget', { name: p.n, body: p.b, sys: p.sys, p: p.p }); } catch (e) { err = e.message; }
      if (set) {
        const ov = st && st.overlay && st.overlay.prefs;
        html += space ? '<br><b>Directions are on:</b> the overlay over Star Citizen shows which stop is next (play in Borderless or Windowed).' : `<br><b>Directions are on:</b> the overlay over Star Citizen shows the distance, which way to turn and the ETA while you fly (play in Borderless or Windowed).`;
        if (ov && ov.on === false) html += ' The overlay is off: turn it on in Settings › Game link.';
        html += ' Say “clear directions” to stop.';
      } else if (err) html += `<br>I couldn’t set the directions: ${esc(err)}`;
    } else if ((ground || space) && desk) html += `<br>Say “take me to ${esc(p.n)}” and I’ll put the directions over the game.`;
    else if (ground) html += '<br>In the desktop app I can put these directions over the game.';
    else if (!p && desk) html += `<br>Name a place on ${esc(b.n)} and I’ll put directions to it over the game.`;
    const a = done(html, [from ? 'Worked out from the Locations tab’s positions.' : here ? 'Worked out from your last /showlocation or quantum jump and the Locations tab’s positions.' : 'From the Locations tab’s positions (Murphy Exploration Group data, as used by VerseTime).'], page(p ? { place: p.n } : { q: b.n }), 'about');
    // The chat starts it once the question is really asked: the search box asks again at every letter.
    if (desk && !asking && NAV_SET.test(plain(q0)) && !/Linux|Mac/i.test((window.navigator && navigator.platform) || '')) {
      const near = marker !== (p ? p.n : b.n) ? `Setting a course for ${marker} in the game, the closest quantum marker to ${name}.` : `Setting a course for ${marker} in the game.`;
      a.course = { names: [NR0.label(marker), `${sys} Gateway`], label: NR0.label(marker) };
      a.say = near;
      a.html = `<b>${esc(near)}</b> Leave the mouse alone for a few seconds.<br>${html}`;
    }
    return a;
  }

  // ---- Wikelo: which trades give ships, vehicles, armor or weapons ----
  function wikeloShips(q) {
    const t = ' ' + q.toLowerCase() + ' ';
    const W = window.SC_WIKELO;
    if (!W || !/\bwikelo\b/.test(t)) return null;
    const cat = /\bships?\b/.test(t) ? 'Ships' : /\bvehicles?\b/.test(t) ? 'Vehicles' : /\barmou?r|helmets?\b/.test(t) ? 'Armor' : /\bweapons?|guns?\b/.test(t) ? 'Weapons' : null;
    if (!cat || (!/\b(what|which|list|all|how|get|give|gives|trades?|contracts?|available|can)\b/.test(t) && !/^ (wikelo \w+|\w+ (from|by|at) wikelo) $/.test(t))) return null;
    // a single named trade is answered by the usual Wikelo answers
    const named = Search.query(t.replace(/\b(wikelo|ships?|vehicles?|what|which|does|do|give|gives|get|how|can|i|a|the|for|want|wants)\b/g, ' ').trim() || 'zzz', 3).find((h) => h.kind === 'Wikelo trade' && h.s >= 150);
    if (named) return null;
    const ts = W.trades.filter((x) => x.cat === cat);
    if (!ts.length) return null;
    const row = (x) => `<b>${esc(x.name)}</b>${x.favors ? ` <small>(${x.favors} favor${x.favors === 1 ? '' : 's'})</small>` : ''}`;
    return done(`Wikelo has <b>${ts.length}</b> ${cat.toLowerCase()} trade${ts.length === 1 ? '' : 's'}: ${ts.slice(0, 14).map(row).join(', ')}${ts.length > 14 ? ` and ${ts.length - 14} more` : ''}. Ask about one for what it needs, or open the Wikelo tab.`,
      [`${W.trades.length} Wikelo trades in the app.`], { kind: 'Page', name: 'Wikelo', go: ['go', 'wikelo', {}], alt: [] }, 'wikelo');
  }

  // ---- "how many trips to move 500 scu in a cutlass black" ----
  function trips(q) {
    const t = q.toLowerCase().replace(/,(?=\d{3})/g, '');
    const m = t.match(/\bhow many (trips|runs|loads|flights)\b.*?(\d+(?:\.\d+)?)\s*(k)?\s*scu\b/);
    if (!m) return null;
    const need = Number(m[2]) * (m[3] ? 1000 : 1);
    const row = ((shipScan(t.replace(m[0], ' ')) || shipScan(t)) || {}).ship || null;
    if (!row) return null;
    if (!row.cargo) return done(`The <b>${esc(row.name)}</b> has no cargo hold.`, [], { kind: 'Ship', name: row.name, go: ['go', 'shipyard', { ship: row.name }], alt: [] }, 'specs');
    const n = Math.ceil(need / row.cargo);
    return done(`<b>${n} trip${n === 1 ? '' : 's'}</b>: the ${esc(row.name)} holds ${n0(row.cargo)} SCU, so ${n0(need)} SCU takes ${n}${need % row.cargo ? ` (the last one ${n0(need - (n - 1) * row.cargo)} SCU)` : ''}.`,
      [`${n0(need)} ÷ ${n0(row.cargo)} = ${(need / row.cargo).toFixed(2)}, rounded up.`], { kind: 'Ship', name: row.name, go: ['go', 'shipyard', { ship: row.name }], alt: [] }, 'specs');
  }

  // Executive Hangar (PYAM): open or closed now, when it opens or closes next, the lights,
  // the next openings and the ships in it. Same timing as the Executive Hangar tab.
  const EXEC_Q = /\bpyam\b|\bexec(utive)? hangars?\b|\bexec(utive)?\b(?! edition).*\b(timer|opens?|opening|close[sd]?|lights?|cycle)\b|\bhangar\b.*\b(open|opens|opening|close|closes|closed|timer|lights?|cycle|status)\b|\b(open|opens|close|closes)\b.*\bhangar\b|\bcomp ?boards?\b|\bexhang\b|\b(red|blue|supervisor|security|crypt|wasteland|last resort) (key ?cards?|cards?)\b|\bkey ?cards?\b.*\b(exec|hangar|pyam|contested)\b|\bcontested zones?\b|\b(?:comp ?)?board (?:#|no\.? ?|number )?[1-7]\b/;
  function execHangar(q, ctx, now = Date.now()) {
    const t = ' ' + q.toLowerCase() + ' ';
    if (!window.ExecCycle || !EXEC_Q.test(t)) return null;
    if (!/\b(exec(utive)?|pyam)\b/.test(t) && /\bmy (hangar|fleet)\b/.test(t)) return null; // "my hangar" is My Fleet
    // "where can i sell compboard" is the trade commodity, not the hangar's boards
    if (!/\b(exec(utive)?|pyam|hangars?)\b/.test(t) && /\b(sell|sells|selling|buy|buys|buying|price|prices|worth|values?|cost|costs|cheapest|haul|trade|scu|aUEC)\b/i.test(t)) return null;
    const C = ExecCycle, sv = C.saved(), s = C.state(now, sv);
    const dur = (ms) => { const m = Math.max(0, Math.round(ms / 60e3)); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
    const clock = (ms) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const greens = s.lights.filter((l) => l === 'green').length;
    const hit = { kind: 'Page', name: 'Executive Hangar', go: ['go', 'hangar', {}], alt: [] };
    const steps = [`Timer synced to ${sv.from}.`, `Cycle: open ${dur(C.OPEN)}, closed ${dur(C.CLOSE)}, ${dur(C.CYCLE)} in all (it drifts ${C.DRIFT} ms a cycle).`];
    const next = C.schedule(now, sv, 24).filter((x) => !x.now).slice(0, 3);
    const nextTxt = next.length ? `Next openings: ${next.map((x) => `<b>${clock(x.open)}</b>`).join(', ')}.` : '';
    // How to get in (Star Citizen Wiki guide): one compboard, the keycards, the steps, where it is
    const G = C.GUIDE, x4 = (n) => { const b = G && G.boards.find((x) => x[0] === n); return b && b[3] ? `; needs ${b[3]}` : ''; }, wiki = ['From the Star Citizen Wiki (Guide: Executive Hangars), on the Executive Hangar tab.'];
    // one reward ship and its drop chance: "what are the odds of the guardian in the exec hangar"
    const pct = (x) => esc(C.buildText(x));
    const odds = ['Drop chances: Citizen Starter Guide (30 December 2026, Star Citizen 5.0).'];
    const HULL = [[/\bmeteor\b/, 'Meteor'], [/\bguardian\b/, 'Guardian MX'], [/\bscorpius\b/, 'Scorpius'], [/\bm ?-?80\b/, 'M80'], [/\bf7a\b|\bhornet\b/, 'F7A'], [/\bf8c\b|\blightning\b/, 'F8C'], [/\bcutlass\b/, 'Cutlass Black'], [/\bcorsair\b/, 'Corsair'], [/\bsyulen\b/, 'Syulen']];
    const named = (C.SHIPS || []).find((x) => HULL.some(([re, n]) => re.test(t) && x[0].startsWith(n)));
    if (named && C.chance) return done(`The <b>${esc(named[0])}</b> <small>(${esc(named[1])}, ${esc(named[2])})</small> is one of the Executive Hangar's reward ships: a <b>${C.chance(named)}%</b> chance (${pct(named)}). In the game it is called ${esc(named[3])}.`, odds, hit, 'about');
    if (C.chance && /\b(chances?|odds|percent\w*|%|drop rates?|likely|rarest|rare|common|weights?)\b/.test(t)) {
      const list = [...C.SHIPS].sort((a, b) => C.chance(b) - C.chance(a));
      return done(`Executive Hangar drop chances: ${list.map((x) => `<b>${esc(x[0])}</b> ${C.chance(x)}% <small>(${pct(x)})</small>`).join('; ')}.`, odds, hit, 'about');
    }
    if (G && G.stations && /\bcontested zones?\b/.test(t) && !/\b(?:comp ?)?boards? (?:#|no\.? ?|number )?[1-7]\b/.test(t)) return done(`The Pyro contested zones: ${G.stations.map(([n, w, b]) => `<b>${esc(n)}</b> ${esc(w)} (${esc(b)})`).join('; ')}. The Executive Hangars themselves are at PYAM-EXHANG-0-1, near the Pyro star. The Exec Hangar tab has buttons for room maps of each.`, wiki, hit, 'about');
    if (G) {
      const bn = t.match(/\b(?:comp ?)?boards? (?:#|no\.? ?|number )?([1-7])\b/);
      if (bn) { const b = G.boards.find((x) => x[0] === +bn[1]); return done(`Compboard <b>${b[0]}</b> is at <b>${esc(b[1])}</b>, ${esc(b[2])}.${b[3] ? ` Needs: <b>${esc(b[3])}</b>${/timer/i.test(b[3]) ? ' (wait for it to open)' : /\+/.test(b[3]) ? ' keycards' : ' keycard'}.` : ''}`, wiki, hit, 'about'); }
      const key = t.match(/\b(red|blue|supervisor|security|crypt|wasteland|last resort)\b(?= (?:key ?cards?|cards?|doors?|keys?)\b)/);
      if (key) { const k = G.keys.find((x) => x[0].toLowerCase().includes(key[1])); return done(`<b>${esc(k[0])}</b> keycards: ${esc(k[1])}`, wiki, hit, 'about'); }
      if (/\bkey ?cards?\b/.test(t)) return done(`Keycards for the compboards: ${G.keys.map(([k, h]) => `<b>${esc(k)}</b>: ${esc(h)}`).join(' ')}`, wiki, hit, 'about');
      if (/\bcomp ?boards?\b|\bboards\b/.test(t) && !/\b(open|opens|close|closes|timer|when)\b/.test(t)) return done(`The seven compboards: ${G.boards.map(([n, z, h]) => `<b>${n}</b> ${esc(z)} (${esc(h)}${x4(n)})`).join('; ')}.`, wiki, hit, 'about');
      if (!/\bwhen\b|\bnext\b|\buntil\b|\btill\b|\balerts?\b|\bnotif\w*|\bremind\w*/.test(t) && (/\b(get|break|go|sneak) (in|into|inside)\b|\b(access|enter|unlock|beat|complete|finish|do|run|claim)\b/.test(t) || /\bhow (do|can|would|to)\b.*\b(open|get|unlock)\b/.test(t) || (/^\s*(?:where )?can i (?:get|open|unlock|access|enter|claim)\b/.test(t) && !/\bnow\b|\byet\b/.test(t))) && !/\b(what|which) (ships?|vehicles?|rewards?|loot)\b|\bwin\b|\bprizes?\b/.test(t))
        return done(`To get a ship from the Executive Hangar: ${G.steps.map((s, i) => `<b>${i + 1}.</b> ${esc(s)}`).join(' ')} ${esc(G.tips[0])}`, wiki.concat(G.where), hit, 'about');
      if (/\bwhere (is|are|do i find|can i find)\b/.test(t)) return done(`The Executive Hangars are at <b>PYAM-EXHANG-0-1</b>: ${esc(G.where.replace(/^PYAM-EXHANG-0-1:\s*/, ''))}`, wiki, hit, 'about');
    }
    // the ships in it
    if (/\b(ships?|vehicles?|rewards?|loot|prizes?|win|inside|in it|what is in|what's in)\b/.test(t) && !/\bopen|close|timer|when|alerts?|notif\w*\b/.test(t)) {
      const list = C.SHIPS || [];
      if (list.length) return done(`The Executive Hangars give one of <b>${list.length} ships</b>: ${list.map((x) => `<b>${esc(x[0])}</b> <small>(${esc(x[1])}${C.chance ? `, ${C.chance(x)}%` : ''})</small>`).join(', ')}. ${list.filter((x) => x[4].length === 1).map((x) => esc(x[0])).join(', ').replace(/, ([^,]*)$/, ' and $1')} come as one build only, the others as Military or Stealth. One player claims the ship.`, wiki.concat(odds), hit, 'about');
    }
    // how the cycle works
    if (/\bhow (long|does|do)\b|\bcycle\b|\bhow it works\b|\bexplain\b/.test(t) && !/\bwhen\b|\bnext\b|\bnow\b|\buntil\b/.test(t)) {
      return done(`The Executive Hangar runs a <b>${dur(C.CYCLE)}</b> cycle: <b>open ${dur(C.OPEN)}</b> (all five lights green, one goes out every 12 min, then a 5 min reset with every light off), then <b>closed ${dur(C.CLOSE)}</b> (all red, one turns green every 24 min). Right now it is <b>${s.open ? (s.phase === 'reset' ? 'resetting' : 'open') : 'closed'}</b>; it ${s.open ? 'closes' : 'opens'} in ${dur(s.change - now)}.`, steps, hit, 'about');
    }
    let html;
    if (s.open && s.phase === 'reset') html = `The Executive Hangar is <b>resetting</b> (every light off): it closes in <b>${dur(s.change - now)}</b> (${clock(s.change)}) and opens again at <b>${clock(s.change + C.CLOSE)}</b>, in ${dur(s.change + C.CLOSE - now)}.`;
    else if (s.open) html = `The Executive Hangar is <b>OPEN now</b>: it closes in <b>${dur(s.change - now)}</b> (${clock(s.change)}). ${greens} of 5 lights green; the next one goes out in ${dur(s.nextLight - now)}.`;
    else html = `The Executive Hangar is <b>closed</b>: it opens in <b>${dur(s.change - now)}</b>, at <b>${clock(s.change)}</b>, and stays open ${dur(C.OPEN)}. ${greens} of 5 lights green; the next turns green in ${dur(s.nextLight - now)}.`;
    steps.push(`Now: ${s.phase}, lights ${s.lights.join(' ')}.`);
    return done(`${html} ${nextTxt}`, steps, hit, 'about');
  }

  // My Fleet: "what ships do I have", "what's on my cutlass", "my fleet's cargo".
  const FLEET_Q = /\bmy (fleet|ships|hangar|garage)\b|\bwhat (do|did) i (own|have in my hangar)\b|\b(ships?|vessels?) (do |that |did )?i (own|have|got|bought)\b|\bwhat(?:'?s| is| have i| did i put| do i have)(?: (?:the )?(?:loadout|fit|fitting|parts|setup|weapons|guns))? (on|fitted (on|to)|in) my\b|\bwhat (?:loadout|fit|fitting|parts|setup|weapons|guns|components) (?:is|are|do i have|have i got) (?:on|in|fitted (?:on|to)) my\b|\bmy .{2,40}?(?:'s)? (loadout|fit|fitting|parts|weapons|guns|components|setup)\b/;
  async function myFleet(q) {
    const t = q.toLowerCase().replace(/[’]/g, "'");
    const loose = /\b(where (is|did i (leave|park))|parked|insurance|insured|lti)\b/.test(t);
    if ((!FLEET_Q.test(t) && !loose) || !window.MyFleet || !window.App || !App.call) return null;
    let list;
    try { list = await App.call('fleet.get'); } catch { return null; }
    if (!Array.isArray(list)) return null;
    const tab = { kind: 'Page', name: 'My Fleet', go: ['go', 'fleet', {}], alt: [] };
    if (!list.length) return done('My Fleet is empty. Add the ships you own on the <b>My Fleet</b> tab (or press “+ My Fleet” on a ship in the DPS Calculator) and I can tell you what is on each one.', ['Read My Fleet: no ships yet.'], tab, 'about');
    const e = MyFleet.named(list, t);
    if (!FLEET_Q.test(t) && (!e || !e.name || !(' ' + plain(t) + ' ').includes(' ' + plain(e.name) + ' '))) return null;
    const n0 = (v) => Math.round(Number(v) || 0).toLocaleString('en-US');
    if (e) {
      const lo = MyFleet.loadout(e);
      const steps = [`Found “${MyFleet.label(e)}” in My Fleet (${e.ship}).`, `Loadout: ${MyFleet.fitText(e)}.`];
      const hit = { kind: 'Fleet ship', name: MyFleet.label(e), go: ['go', 'fleet', { id: e.id }], alt: [] };
      const facts = [e.at ? `parked at ${esc(e.at)}` : '', e.ins ? `${esc(e.ins)} insurance` : '', e.how ? esc(MyFleet.HOW[e.how].toLowerCase()) : ''].filter(Boolean);
      if (!lo) return done(`<b>${esc(MyFleet.label(e))}</b> (${esc(e.ship)})${facts.length ? `: ${facts.join(', ')}` : ''}. The app has no loadout data for this ship.`, steps, hit, 'about');
      const groups = lo.groups.filter((g) => g.title !== 'Turrets & mounts').map((g) => `<b>${esc(g.title)}:</b> ${g.items.map((p) => `${p.n > 1 ? `${p.n}× ` : ''}${esc(p.name)} (S${p.size})${p.changed ? '*' : ''}`).join(', ')}`);
      steps.push(`Worked out with the DPS Calculator's maths: ${n0(lo.stats.s)} sustained DPS, ${n0(lo.stats.hp)} shield HP.`);
      return done(`<b>${esc(MyFleet.label(e))}</b>${e.name ? ` (${esc(e.ship)})` : ''}: ${esc(MyFleet.fitText(e).toLowerCase())}${facts.length ? `, ${facts.join(', ')}` : ''}.<br>${groups.join('<br>')}<br><b>Numbers:</b> ${n0(lo.stats.s)} sustained DPS, ${n0(lo.stats.b)} burst, ${n0(lo.stats.hp)} shield HP${lo.changed ? '<br><small>* not the stock part</small>' : ''}`, steps, hit, 'about');
    }
    const cargo = list.reduce((a, x) => a + (MyFleet.info(x.ship).cargo || 0), 0);
    const names = list.map((x) => `${esc(MyFleet.label(x))}${x.name ? ` <small>(${esc(MyFleet.info(x.ship).short)})</small>` : ''}`);
    return done(`You have <b>${list.length} ship${list.length === 1 ? '' : 's'}</b> in My Fleet: ${names.join(', ')}.${cargo ? ` Together they hold <b>${n0(cargo)} SCU</b>.` : ''} Ask “what's on my …” for one ship's loadout.`, [`Read My Fleet: ${list.length} ships.`], tab, 'about');
  }

  // ctx.last: what the previous answer was about, so "where do I sell it?" works.
  // "size one" -> "size 1"; "sizes 1 and 2 distortion" -> "size 1 distortion and size 2 distortion"
  const NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
  function sizeWords(q) {
    // "s 3", "s-3", "s03", "sz3", "size3", "s3s": all S3 (not the "'s 3" of "what's 3", nor the S-38 pistol)
    q = q.replace(/(^|[\s(])(?:s ?|s-|sz[ -]?)0?(1[0-2]|\d)(?:'?s)?(?=$|[\s,.?!)\/&+-])/gi, (m, a, n) => `${a}S${n}`).replace(/\bsizes?-?0?(1[0-2]|\d)(?=\D|$)/gi, 'size $1');
    let t = q.replace(/\b(sizes?|s)\s+(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)s?\b/gi, (m, w, n) => `${w} ${NUMW[n.toLowerCase()]}`)
      .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(size)\b/gi, (m, n) => `size ${NUMW[n.toLowerCase()]}`);
    t = t.replace(/\bsizes?\s+(\d+)\s*(?:,|and|&|or)\s*(\d+)\b(.*)$/i, (m, a, b, rest) => `size ${a}${rest} and size ${b}${rest}`);
    return t;
  }
  // Slight spelling mistakes ("waht is the dps of an arow", "cutlass blakc", "lorvile time"): a
  // word of 4+ letters the app has never seen, one letter away (missing, extra, swapped or wrong)
  // from a word it knows that starts with the same letter, is read as that word, the commonest one
  // if several fit. Known words are the app's data and this file's own question patterns; a word
  // with a known stem ("rations", "parked") is left alone, and so are names the asker capitalised
  // and the crew's own (members, missions, fleet ships, requests, supplies).
  const SHORT_FIX = { teh: 'the', hwo: 'how', yuo: 'you', woh: 'who', kno: 'know', ned: 'need', sel: 'sell', wat: 'what', wut: 'what', dose: 'does', wher: 'where', waht: 'what', tiem: 'time', wehn: 'when', wich: 'which', thier: 'their', wiht: 'with', any1: 'anyone', hanger: 'hangar', hangers: 'hangars', whta: 'what', hwat: 'what', whre: 'where', hte: 'the', stil: 'still', wana: 'wanna', wann: 'wanna', wnna: 'wanna', wirth: 'worth', mive: 'move', quantinium: 'quantainium', quantainum: 'quantainium' }; // the usual ways Quantainium gets spelled (not quantanium: a water bottle is called that)
  // Common English words (scripts/en-words.js writes this line).
  const EN_WORDS = 'that with from have this will they their more said your which about were would other been like them there year some when than over also part time what just into people work only after play could first back under most again know need cons want even these because make then every look where years diff should right through very being does down many call before well much those such long think show good start made last stud count point used same while game inter report still here world though trans take going spec hand between against high help found person great sign follow find team system lead around govern cour read real support really fact both three each says during public prog power different state head poss stat another child since life develop pass turn second disc something month government without quest never level things might effect cent allow belie feel result using best number must direct open post come seem week place form told stand next little mark information invest hard import test rest full care case less list home left better data attack build main including interest keep class small polit plan percent camp didn process program name four return called move group current always women near free design change book kill away able country const order million thing school days prof health already charact friend least prom hist tell talk until later view word cost enough give large important doesn business clear rese expect kind mean past organ perform story season claim came within line project control money family making police happen sure appear light water times grow company example conc fore actually ever major often human available record sing news following hour desc become took having product means certain deal side reason elect official possible hold city sever children once night done working body whether author proper seen course event intern short press doing protect thought question several given fund went meet games understand makes love complete account ident others young along according members among employ likely president access known early fight sent today market based strong problem death social campaign months viol five stre players success present particular suggest crit land local political asked former close getting across comb believe together individual face value area writ anything experience mind future video impro connect above amount either anal fail special black looking fire almost study miss community media food comes single half started quick issue else consider taken true trad mess added similar character reported type entire history live trying discuss self room fall idea sound someone object player rather service nothing provide party exist house behind however function front series points below specific previous custom court whole treat probably learn version check deter super address field signific feat common begin bring action wanted attempt shall step himself stop hours create further national taking research break space recent general period everything saying cult include position pick matter cannot relations ground security concern white seems watch wind itself mass pack outside pain foot third evidence threat item represent significant simply longer file upon themselves coming quite difficult woman text require military review subject instead issues minutes code higher page students method policy exec accept words final changes friends respect damage total needs development results rights running wasn port rate pretty target circ works everyone block walk shows site risk began size decision continue parent easy drug sense energy girl request soon host states material moment especially norm services role cred office track heart ball personal building increase needed lost became groups wrote prop dead http webs inside wrong statement film music share release forward stay original card cand favor cases section leave required countries questions prim cell shoot anyone affect online ability content force sold soft companies article educ playing held released federal interview install received source serious created cause late speak legal weeks model pred exact takes regard price problems leaders deep pers contract relationship base potential link lower contact mother provided average exam perfect shot collect phot played officials simple industry hands pull round user range private ways except terms performance bill environment worth chance speed match living struct response enjoy member tool offer turned recently blood hope comment gave select killed goes impact felt expected image prevent involved eyes quickly candid earlier focus popular sett various levels road heard users improve father search profess knew loss events billion cover bott areas gets vote nearly included happened whose civil respond features economic technology option training effects fast occur website email currently goal scient decided travel mention election phone looks situation quality table staff tried addition lack wide board anti slow path worked engine looked victim property color network date extra reports capital command allowed prep numbers fair reach broad couple screen lives prior approach built rules financial considered brought products visit document conduct completely written draw published secret sexual standard fell foreign regular increased usually demon dark additional production international race huge town attention terror meeting arrest fear extreme workers directly population cross message nation poll answer carry hear natural trade multiple fans sort global language necessary details medical receive morning bank device safe systems assist battle paper growth cast plans parts wall movement practice display sometimes avoid towards talking correct spent term wants forces please ones immediately parents shown conditions stuff includes announced described door changed neigh clean club paid attacks characters alone director load rout finally exactly nature career latest convers weight note teams hundred consist costs normal obvious star ready implement song interesting giving middle remember yourself demand treatment danger physical related remain couldn refer easily clos uses write leader reading designed appears choice particularly allows difference although relative application aren myself dise society poor writing seven starting print gives cool thinking save limited meaning nice eight feet effort brain wouldn touch studies center computer investigation increasing store comments doll liber wife laws modern administration opportunity powerful claims title beyond sell appl violence compared options throughout files detail piece named education drive items student throw scene complex concept status died knowledge beginning certainly guys slight fine perhaps income https majority greater feed safety unique gone showed counter leading send defense continued provides prison happy economy trust weapons analysis science figure software officers remains psych stage enter passed despite movie voice toward region values mount officer pressure books reasons activity calls letter choose types platform quarter maybe moving gold patients truth charge rock credit moved names straight feature rule click aware pattern grad associated style stories individuals summer arch fully mill followed jobs seemed reality lines park measure brother growing rates positive culture altern coach kids journal false sleep contain meant notice favorite condition purpose organization manufact susp critic mist larger actions kept benefits actual vehicle chief efforts wait adult overall speech highly female error effective encour failed programs ahead crime location behavior rare caused ship active green reflect firm birth clearly agency memory biggest basic band suspect spread absolute places cards destroy appeared temper length blog resources spot forced thousands qual generally drink thus whom college ensure apparent religious minor primary developed peace skin blue families apply inform limit resist liter hair eventually helped prem sales seconds strength feeling tour knows spokes ideas launch bottom script whatever mode agree sources initial restrict wonder burn reached cook male climate alleged images schools drop stream previously double default rank weapon stock picture century citizens onto expand hero wild update customers criminal leaving otherwise basis recommend floor crowd central dream download window happens unit tend becomes fighting predict heavy spend football transfer therefore mission noted disease edit progress adding raised tick seeing agreement server debate supposed largest successful jump owners offers shooting haven defend beat records employees devices benefit surface harm shut lose challenge station intelligence requires hospital spirit offered produce creating ended daily voters smart extremely opinion gain useful budget comfort background episode enemy trial establish continues showing posted rise signed grand projects conference responsible learned returned brief brand highest train incident nuclear charges adjust earth prices draft runs candidate management teach understanding separate instance unless operations faith config activities traditional direction machine surround push easier argument micro spending theory calling influence commit photo wish revealed enforce chem miles interested solution removed plant achieve advantage slightly placed mostly negative setting produced connection driver executive assault born structure reduce decades league join disco assess goals senior parties learning street camera skills existing willing critical serve cold species animals older teacher prefer thread manager professional notes fresh doubt opened guess explain attract string context solid cities asking random depend mentioned claimed definitely core opening believed holding brow authorities score cells neighbor remove district worse concerns presidential policies independent protection sudden strategy girls missing politics spell graph labor kick steps smaller roll researchers closed transport aspect none marriage elements dram hearing supported testing massive stick guard border copy owner digital task issued detect partners shared cancer explained heat investment wood tools belief crisis operation contains express finding funding established degree dangerous freedom church catch presence authority button valid weak starts reference collection beautiful tells waiting providing daughter master purposes equal turns documents watching reject victims witness reform caught traffic models served batter agreed truly units variety amazing confirmed entirely purchase element cash determine cars views drugs department covered mere multi unlike stopped skill becoming appropriate weekend sites animal scale charged instruct methods cert judge dollars standing debt driving album commercial discovered output abuse switch annual stated residents allowing factors fuck occurred north injury insurance repeated arms construction forms mental equipment discussion regarding chair proceed murder supply input wealth putting located clot telling proposed funds baby spoke earn exchange pair arrested killing identified mobile thanks hundreds trend electric trig nine bomb coverage appeal finished flow deliver photos pieces rough partner concerned suggested herself corner husband internet balance sounds millions radio combat fuel distance tests managed measures attend generation conversation gender carried arrived failure minimum worst keeping intended illegal determined trip raise feels package justice farm reduced clin novel capacity impossible plays minister communities interests conflict requirements operating committed relatively south afford identity decisions accused victory seek tight humans familiar audience internal sides appoint enforcement joined differences protest twice glass expression decide planning handle maximum eval helps bound mouth standards army planet winning faster broken defined healthy competition announce client possibly finish crew editor hate sale pages opposition refuge flight apart applications shape speaking worry introduced diet functions stress accounts honest tree exercise scientists legislation survey rich maintain leadership magic figures absolutely fourth presented alcohol grab quant plus alternative objects significantly television committee motor appearance sitting strike fold belong mort prepared indeed rent advice changing listed launched lived sets applied housing powers remaining causes manner suggests ends scientific coal minute leaves completed focused monitor vehicles affected construct follows homes largely votes businesses yards materials guide closer sports taxes decade dropped delay secure treated filed column consult entry marijuana apparently increases specifically tele religion frame helping edge organizations bigger boost vision wearing award factor territ param enemies accident stars expensive lock format soldiers agent responsibility rapid tough believes wear commission warm hasn king patient happening bought soul seat revolution ring offensive returns videos famous candidates percentage visual thank trouble prove connected possibility expert library fellow signs quiet pure filled unable vast identify fish circumstances bodies developing experienced substant domestic combined chemical pool hurt markets conservative supporters agencies temperature conducted pulled advance license imagine hell fixed surprise craft dial relevant entered leads pictures paying updates greatest height listen capable offering bright suppl planned sweet typically prospect teen sched lots forget severe suit correspond flag deploy thoughts matters adapt fill forth payment spring losing bringing distribution combination plenty seeking examples classes beer moves panel properly plug estimated defensive volume positions links transform opponent tweet shop talks plants attorney begins environmental storage metal ordered remained loved prompt updated experts walking ancient performed neither manufacture selected mine ultimately label meat giant interpret evening evil obviously advanced weather symbol sole potentially originally deck stood youth basically involve aircraft confirm messages existence turning desire flat neighborhood pointed professor expressed session bare diss doctor writer recorded broke orders motion immigration contrast batt excellent technical cloud creation strange auth fort extent rain sample accepted tact fired stands boot statements versions selling weren experiment retail depart bond reaction resolution react approved replace tack sport chain emergency automatically route banks grew subs corporate selection slowly attempts findings index shock cart storm essential reasonable considering university married numerous seriously referred consistent facts revenue passing gather unknown union opportunities browser reporting sand suddenly surprising somewhat challenges settings experiences receiving joint cultural bull facing boss increasingly shift streets laugh adults customer obtained supporting detailed picked wire sight developers persons warning boys bird observed zone channel refused spokesman acts struggle category realize employee guns thick fairly troops agents battery confident empty sector excited remote destroyed moral dress shouldn carbon installed violent solar practices ride improved audio eating properties anywhere blow proud plane square proof talked sister holds resident resistance split confidence cuts exception zero copyright totally sick household fees drivers necessarily regulations perspective escape surprised heads causing targets afternoon adds usual articles injured manage explains linked discussed occasion opposite faces denied approximately disappoint voting institutions drag nearby guilty reward apps upper advert snow ourselves dismiss cere signal crimes council sufficient historical succeed tradition description widely wave definition cycle brings alive frequently intention privacy rail cooper tested comfortable delivered depth writes assets transition artist components walked root participants noticed importance assert injuries registered intent missed sentence assistance database buildings classic thinks effectively facility bear chapter dogs latter admitted posts lawyer controlled menu protected rein amounts native represents abandon carrying tank declared punish universe infrastructure opposed hardware coffee owned hall describe portion governments depending offense trick desk movies remark mail conscious ruling medic replaced renew shots armed constant taste realized buff efficient communication flood consequences anyway iron evolution relationships proposal knowing supports controls merely fashion gift kinds legit essentially suffered promise excess prime stores journey requests consumers tiny crash emotional goods elected blocks island elections broadcast cheap nations seasons waste fields profile authors deaths formed ongoing assume coast voted flex welcome locations buying architect harder interface restaurant discover exceed favour duty pitch responded extended medium magazine limits external younger remind immediate hidden phase plot exposure expansion pushed marketing hits stim narrow perfectly enable precise regime chosen trees recommended arguments exists bike breaking crazy virtual permission consumer closely hopes array readers employment creature resulting accurate moments argued sought suffering icon bonus acting comparison smooth sending dealing attached sees typical finds emails highlight confront topic understood dedicated songs tech rape aside grant argue containing schedule liberal publicly heavily everybody facilities division explore shares ideal plastic distinct trading initially thousand paragraph roughly creative consumption films obtain tall grown suicide watched surrounding flying serving jail literally exposed lies earned specified degrees centre sharing winter fewer somewhere attacked domain stronger penalty declined neck fraud currency rising talent village legs acid involving yesterday terrorist west visible struck awesome drawn answers threats defeat vent situations saved faced mistake symptoms falling ending matches explanation anymore letters risks reportedly plate subjects attempted unlikely marked theme passion info shit poly component doctors granted paint honor smoke payments primarily deals scheduled fundamental protein newspaper clients feedback stretch cock hotel sugar milk approval equivalent insert extension constantly generated recognize vary patterns profession colors infect shell puts delivery brown processing lights industrial somehow proport politicians indicate hole techniques competitive campus aspects helpful shield trigger tort personally keeps bench east recovery profit colon strongly allegations reporters flash strict parking weird regions intellect finger conclusion feelings extensive mixed neuro harass territory successfully layer allies bunch normally networks chose opponents regardless bridge wage radical secretary gang decent uncle investors walls publish generate promote cutting chest drinking collected hoping warned instructions gear criticism util counsel reduction teaching deeply estimates choices permanent tournament contained wake reveal processes blind steel carefully gaming houses truck scored sharp afraid scheme decline pushing possession teachers yield hide colleagues principles loud stone taught terrible stuck implementation wheel champions repeatedly likes bath noise northern ticket alongside river cable wins upcoming survive inspired statistics yellow urban quarterback register abilities variable thin gotten asks tail exciting encourage commitment rally subsid spin captured allegedly artists electronic regional myth directed extract sorry vice wonderful ships activists habit abortion void explicit engaged angry rating frag worried apartment estate county immigrants folks gall targeted stead informed driven regularly basket principle stun alert democracy represented capture announcement hook refugees recognized hadn pilot returning trail routine courts friendly pled breath studio impressive fault outcome elsewhere retire pounds communications loan ratio gonna invent promised dinner creates operate sustain incredible warrant lawsuit reviews featured forever poverty laid filter creatures association valuable liquid incredibly solutions atmosphere blame respectively fifth governor purchased hack intense origin define careful shoulder tied destruction nobody technique legend accord busy hang surgery uniform scenes crypt recon scream adopted scores indicated entertain twenty engage smile personnel doors tone machines entering forest horse complaint academic fruit wine clothes squad stable keys complicated funny relief chart drawing module salt resource somebody participate rose muscle consent continuing rear provision liked meetings convent auto recording programming proved stab caption newly edition passes guest armor inches assign prepare depends tracks lists alter everywhere fought scope enjoyed aggressive recipe rarely subsection southern frequency behalf sequence controversial worker mainly organized fake concluded chances configuration withdraw tries samples photograph contest signing exit racial sword inner protocol shipping surveillance luck winner silver unusual crack ties practical province priority describes branch porn fighters foundation judgment solve neutral reputation smell bread claiming genetic technologies upgrade developer barely illness patch butt stupid protests chat wing parliament render bitcoin recover threatened spiritual advertising improvements errors sensitive cream exclusive structures stored temporary tickets possess contracts mountain equally lands rejected transaction provisions gained directory raising console uncertain measured plain seats estimate contributed episodes terrorism movements suffer mainstream franchise demands agenda dozen clinical visited actor contribute inject listening congress premium assigned worldwide narrative relation covers grass engineering steal replied ultimate titles hyper officially difficulty resulted restrictions beauty maps electricity violation usage permit naturally thrown alien pace poison formal genuine procedure trained crucial lets champion writers connections okay encounter achieved checks assistant whenever clock borrow personality gains commonly rely ridic moon vulnerable western occurs vessel discrimination subsequent fantasy boat marks ordinary representative petition adventure ignore factory tasks depression eligible reducing striking dollar instrument philosophy ruled scenario debut absence tables chairman pump rapidly substantial saving assessment dynamic stack brut perpet hardly transactions gate screens submitted languages falls strikes relax bell disorder locked emissions shortly rival dust reaching stations applies anger compare aimed regulation jury airport sections medicine hitting spark foods replacement chicken lowest minds involves procedures bills improvement expectations intellectual spaces mechanism barrel static tips handling journalists comic versus loop surf beliefs setup brew computers displayed fiscal cameras aver requirement entitled shadow elite divided heading copies losses reporter superior therapy peak lying responses consideration loyal instant extend convicted founder scholars substance minority manufacturing attended appreciate guarantee ocean headed tape loose logic proven admit investigate requested windows behaviour reader hung roles implemented blank serves cited repair critics shout fool producing rounds circle submit vital password publication prominent speaks bars deeper butter smoking indicates polls secondary monster ownership arrive null kiss upset corruption hint greatly begun soil maintenance dozens humanity gathered attacking dance baseball contributions literature container fallen websites bottle breast veteran interviews banned concerning expenses entity reliable opinions compete thorough employed establishment lawyers efficiency mask disaster ages casual enabled emerged cabin registration fingers roster framework transportation awareness attempting defence scan fucking answered categories rational robot correctly graphics grounds distributed sanctions challenging ingredients invited founded bowl brothers wages seed addresses attitude mole discovery supplies vert swim interact convinced objective dish downtown tomorrow survival settlement ethnic incent maintained breaks recognition addressed virus whereas papers pleasure acquired duration calm burning folder performing welfare enhance notion cannabis covering citizen phones raid ignored upload modified rooms suggesting clothing heaven stages phrase brill providers silence platforms demonstrated races grade flavor historic colour viewed intervention diversity periods reverse quote screw landing pill protesters repeat salary mayor kitchen featuring servers anybody finance closing firms embarrass letting threw channels sear fantastic swing sheet variables spoken loaded footage throwing firing tracking width struggling monthly eggs hired stayed fabric dates basketball lucky assumed affairs glad joining populations nose complaints scoring mining visitors damaged characteristics flags execution joke testimony studied kernel overwhelming aged applicable roads commands offices receiver shopping entertainment reads employer involvement anxiety roof stats constitutional referring tackle backed defeated seemingly gene discount clubs beings introduction meal ranks collapse opens echo soph racist enormous waves comprehensive farmers proportion designs negotiations virtually warn legitimate convention consistently compensation punishment knife memories angle rend counts educational accessible drew trials preferred signature retired bytes devast suspected capabilities revel cheese failing appointed institution expanded monitoring podcast coalition stolen stops holiday warming producer accuracy mini overt membership removal teeth emotion perm solely guidelines dying suspended abandoned march horror childhood campaigns lunch bone tonight wars formation discussions criteria installation accomplish publisher rescue pocket bene parameters concert shoes visiting recall rural concrete loans fate tired principal mood strategic diseases forum headquarters guitar releases disabled unexpected unclear strategies passage improving reveals decrease annoy cyber diverse encouraged conspiracy birds operator handful classified dramatic investigators widespread collective journalist temperatures inspect missile manual ratings suck universal pharm disrupt statist deny provider mistakes node fails shirt waters ease scar contents contribution handed stability trave mirror weigh fiction physically stake demonstrate profits battles drives eastern lawmakers protecting yeah shame attach representing incidents viewers mouse accordance innocent initiative spots conventional corporations blocked refers buck topics underlying investigating pregnancy touchdown instances fears remarks experiments judges stere participation weekly conversations infection heroes settled strip dump references wanting gentle lift ranked stadium deadly riding documentation lens gross arrival desert supplement knee margin intake differently bits searching functional desired circuit minim drove pros utility concentration font amid revers interaction spells civilians entrance convert controversy contrary packages progressive reserved printed centers introduce odds surely independence passengers loves identical partnership confused wrest holes pregnant signals pulling graduate nominee permitted authorized alarm generations dragon controller approached formula weakness ramp brilliant accus homeless organic presentation assembly tong beach rush calculated occasionally bullet promises terrorists consciousness drama labour utter democratic gest abroad sorts musical drops equality burden ceremony fighter actors align elder representation harassment boxes manifest dies missions resolve followers silent timing prisoners tower approaches precisely bureau keyboard funded staying psychological mile wider till flour pleased pointing inflation wedding requiring qualified segment sizes corrupt celeb dreams checking preparing actively deputy transgender summary knock impression celebrate slide guests clip savings captain legacy wounded pursue semi checked dual centuries evident unemployment biological soldier math bias dating mice meters rocket certificate grid rolling tissue racism mystery examine stem sits hoped dialogue chronic parallel scandal carries phenomenon retirement duties dose scroll sauce landscape coin overs posting bold focusing deemed recommendations stepped voter moderate restricted ought export drunk wise frequent interpretation dependent coins fatal cooking confusion custody restaurants acknowledged genes tactics vend noting targeting credits emotions representatives legislative removing tweeted forcing speaker males concepts voices lady arts slot athletes tons golden punch enact lobby picking lifetime cognitive consists festival magical imposed immune courses lean ghost outcomes expense everyday acceptable equipped orange disappear spawn deserve minimal nervous rook resign affordable hanging implications maintaining guards derived executed theories quoted tears birthday spectrum architecture recruit monsters destination attractive presents reply delight affects donations overcome investigations hunting sessions portray communicate comedy belt predicted importantly remarkable eliminate bind advocates charity caps fleet sleeping designated animation delayed curious innovation loading dispute template appearances translation sake beneath euro studying perceived examined eager coaches imper produces girlfriend hire suitable interior considerable forecast ballot instantly picks tent civilian inch logo cooperation walks investments imprison legally threatening dismissed roots discussing refuse managing professionals guidance universities anniversary transit restore explaining asset transferred burst meets corresponding insisted surrounded tens lane existed perception adopt satellite infant tobacco flesh beating gathering badly choosing contacted quit stir token functionality limitations meth veterans trends wondering separated relating activist mart explosion insight convenient counterpart overseas pride displays traveling hospitals defendant streaming chocolate interrupt conversion bugs amendment gameplay highlights balls demanding awarded regulatory sour automatic extraordinary sexually desktop orient ears manufacturers conviction garden satisfied programme stomach holy threshold serial employers bother brands pink landed producers healthcare dominant amended fits fights toxic telephone mysterious witnesses questioned endorse ridiculous prayer scientist underground hosts grants summon suspension guaranteed rice referendum fled shocked partly transmission homosexual hopefully lesson boards incorrect bacteria snap availability wisdom priest span parameter convince safely converted reserve healing inherent integrated pipeline applying embed cave consensus rewards popularity electron integrity exclusively grace torture burned administrative manufacturer isolated backup promoting commander flee forgotten residence wand meaningful wealthy rifle expanding receives briefly chip prize associate mild propaganda anonymous struggled outrage leather worlds broader tear proposals speakers borders figured simultaneously charging urged documentary tanks lessons outstanding volunteers spray managers camps artificial bags compatible argues unfair corn offset directions disappointed viewing towns layers rolled jumped attribute suppose buried sixth wound mechanisms congressional agreements decor closest mixture fluid racing cheaper vertical sacrifice violations composition texture smartphone forb defending banking respective drinks bands grip openly reviewed verify shelter suggestions explicitly slave blockchain competing promising soccer constitution distract accompanied identification invasion industries subtle survived flaw deficit tutorial arguing contemporary integration hiding spokesperson emerging preparation prost suspects dealt steady decreased gradually dirty calendar compliance chamber passenger darkness defect packed gods harsh algorithm oxygen visits blade killer divine nomination engines cats buffer tongue radiation couples physics politically worship sentenced disk optional babies seeds recovered powder lips designer disorders courage chaos carrier routes engaging unions completion privilege bones titled prosecutors engineer hearts ministry bulk poster attending licensed blast profound participating anime specify regarded sons merc experimental comply seized constructed hosted scared bless blocking chips evac corporation lighting neighbors beef occupied aims dramatically heal painting engineers quantity earnings stance dropping dressed justify prompted speeds describing nowhere instruction entities inquiry pressed raises outer amongst climb combine significance remembered coup terminal tension wings naked density desperate presidency unlock handled disappeared genre determination acknowledge capitalism painful curve bombs inspiration exhaust descript ritual promotion toss happiness beta strengthen buttons kicked drone preventing retro cruel float filing championship styles cake builds epic outs solo preserve bund occasional interactions owns hockey logical expend stopping excuse operated reaches pollution delete hash shorter prohibited intensity liability neighbour fires revolutionary settle execute spokeswoman lifestyle clicking trailer mountains damn pressing bail thirty electrical demanded backing mothers variation grave interviewed rookie depos peaceful diver stating lung criticized vaccine detected adjusted senator opposing conflicts matching engagement executives liberty talented horrible surprisingly females mechanical robust retain deployed subscribe partially crown documented brutal theft tube query publishing wore notable subsequently observe codes residential sophistic mortality yours occasions recalled vocal bathroom shops collaboration tends torn economics shoulders expecting examination midfield layout floating tremendous similarly conservatives pray tempt emphasis fishing marry reck merch environments reflects honey analyst households temple reforms favourite deadline nights invalid wireless hostile ally outlets abstract adviser bases courtesy crossing cleared refugee throws disagree reflected embrace appointment placing investigated photographs evolved encouraging prosecution pants fossil rocks greet filling diabetes firearms accepting resort hunt sustained crossed breakfast attributes touched damages impressed mounted delicious confirmation processor realistic appearing pipe awful evaluation intelligent tweets worn rebels acquisition adverse scratch sensor adoption honestly yard patent bass quietly breathing pose preview unfortunately horn peer unto cleaning attracted worthy flowers reactions indicating preference freely muscles lineup impacts controlling ranking highway binding struggles gray comics relatives fright probe possibilities qualify libraries migrants entries consecutive hill inequality traits pour missiles essence sends alliance wishes advocate districts influenced challenged faculty acquire insect instruments leaf tale thereby trap strongest flexible kills finishing reduces orientation trace laser oppose editing momentum murdered probability adequate operators modes discipline oral hence ranging distant wrapped chemicals frozen indirect uncomfortable consequence bitter countless departure refund seeks mechanics jurisdiction alike resolved cache distinction continuous modest criminals indication encountered ideology hiring penalties capability productive balanced afterwards playoffs backs absurd citing trillion obligation maxim pursuant awkward wallet releasing edited accomplished edges planes feeding disclosure grain reasonably drum partial graphic unprecedented advised fixes caution strings panels leak pricing observations suggestion barrier painted compound bears luxury orbit exempt bust endless revenues furniture casting diplomatic modify innovative bonds coaching modules enhanced proceedings teammates compromise flew unnecessary doctrine playoff complain beaten golf placement newsletter acted juice decks deleted secrets asylum assuming mana difficulties collecting bankrupt composed volt militants particles admin creator grabbed rated rotation grasp excessive inventory ecosystem billions venture defender assumption bite gifts inevitable structural beneficial compelling coat determining rhetoric boundaries whites harvest laptop enjoying trips addiction powered cous differ kingdom conclusions transparent infer insane museum reset carb decides exceptions legendary tunnel insult troll shake detention prospects performances achievement projected awards pending instinct developments altogether steam oldest detection circles donors motivated purchases globe departments sustainable prevented dominated invested complexity incl ensuring realm speculation plaint plates devoted slaves pepper quotes ceiling transformation fraction advantages toile stunning moist texts ugly trains temporarily overnight expects acceptance radar junior frames observation sentences analysts vague clause directors evaluate cabinet researcher poorly experiencing freed themes praise trusted cease bombing migration municipal glory revealing arena uncertainty battlefield listing waited spotted lone wash slavery exploring encl wooden blend supposedly winds gravity analyses dumb alternate consumed effectiveness paths enables escaped smiled tendency pars lake fitness impose pension polar exercises harmful printing expertise tragedy reign amend mutual replacing throat batteries toll addressing equity demo fiber divorce slower panic quarters treating rats sacred declare delivering meta header trapped knocked survivors demonstration dirt assists judicial secured hosting lifted wheels diagnosis nationwide dear obligations grows mandatory suspicious mortgage prosecutor editorial processed flexibility focuses startup breach bizarre vegetables retreat productivity absent identifying regret promoted inbox empire branches mods spirits earning riders occupation nodes hatred theater sophisticated defended besides thoroughly blamed crying singing cute donation substantially grey keen conclude seal weaken cultures laughed slip treatments beast obesity elderly pays complained crop proc explosive meals imagination annually boyfriend bump surge scenarios competitors separately habits measurements accompany tang plugin convey curs approaching arrangement affecting permits useless destroying fascinating electoral transparency volunteer statistical activated trash rings operational witnessed launching assured binary betray exploration admission avoided celebrated cluster spare enterprise flights regards trucks contacts immense patrol beside viable creep triggered comparable gaining prosper polling shar firearm fence variations pledge cure violated rushed stroke pale tune laboratory disability singer traded strain seventh syndrome wondered purple journalism rebel invite cheer bedroom dwell operates motivation anarch grateful excitement treasure longest deserves reserves cops hypothesis purchasing lovely divide strictly questioning taxpayers rolls ports magnetic brush bottles devastating compiled medication twelve leaked unity infected traveled bearing zones wounds discretion succeeded iconic screening ministers separation beloved counting tablet offence protective fastest boom clever enters linear comparing purely safer cups attributed precious robots statute prevention thou influential forums starter citizenship accusations sensitivity summit rubber agricultural cancel firmly tier invention translated pizza debug horses boring hood skip essay ammunition shooter supplied generic climbing flip jumping frustration neighborhoods median brains shaped draws altered recipes skilled behaviors declaration bubble imperial feminist accounting connecting rehab meantime physician contributing interactive helmet shipped completing spreading scary frank romantic accurately acute symbols civilization lightning considers venue oven peoples corners laughing nuts liver agrees fundament auction threads lacking celebration silly tatt rage headlines responding vitamin boots viral stocks churches denial nick makers generous transformed wrap loving arrives rental belongs attorneys crops matched buyers ethics justified marginal respected nodded dash knees attitudes qualities notification anticipated computing lesser peers technically submission manually respondents fare receipt jack agriculture skull passive societies reminded interference scrutiny conducting exchanges inhabit twist wherever jokes highlighted pile prelim felony practically actress visa embedded hybrid earliest sooner steep exploit necessity dated masses subscription anonym presumably reflection extends forming concentrations insulin secular whilst winners deliberately sink mandate gram vacation warnings commentary reasoning breakdown thrust technological deciding trafficking swift enroll repeal underneath diagnosed shower jihad trauma calories fulfill chains notably deposit affair trop virtue satisfaction shook counties transcript alternatives expressions shocking readily planets collapsed buzz accidentally frustrated hungry labels barriers pairs humor magnitude aging friendship emerge newspapers ambitious cookies sculpt pursuit scripts arrangements diameter loses understands approve ultra intend stays investing believing taxpayer drain straw screaming counted damaging ambassador arrests prescribed independently fierce brave suits baseline islands namely arriving quantum funeral turb combo deployment invisible rendering unlocked sounded detained daughters disturbing unfortunate attendance parks shifted lighter prototype participated vessels tribe assumptions pound crude swimming inclusion advances conservation activation unconscious arranged rumors avoiding guilt sail mentally impress intentions likelihood toys urge occurring stones politician refresh arbitrary troubles pilots distribute audit pause rivals fancy crashed tract shed consume voltage condemned excluded establishing heritage spectacular protections macro functioning mush puzzle ethical governing restored stressed permanently neat cord severely triple arise flower newer meanwhile adjustment divers gamers historically analog longtime prescription quad glob capitalist royal blacks animated rendered streak clouds discour psychology crystal suspicion relate vulnerability isolation cooling cocaine mutation sisters activate dread outdoor sheer gently vegan responsibilities prevents stiff athletic columns companion packs fart streams shore appeals twin electro statue inspection compassion withdrawal objectives bloody preliminary jacket dimensions wreck doubled glasses feared touching arguably spat attacker eliminated destruct timeline delegates shapes colleges rows spite assessed lease confidential sealed calculate teenager mock diamond fest switched resume lanes variant ward exceptional manages copper exports portfolio elevated monetary fifty confusing praised volumes mature nonprofit passionate descend dancing advocacy priorities thereof substitute lightly shifts drones workplace preferences debates helicopter honour considerably condemn tender garbage traditions advertisement archive villages implementing dietary switching velocity financing lasted reminder precision designers tragic wield initiatives joins arrow generating searches randomly batch posed pursuing testified senators analyzed ignoring refusing sweat labeled pleasant triumph aboard folk chase teens terrain abused supporter newest admits failures infinite continent accommodate hammer revised minorities measurement disable fork implies proteins aggression facilitate illegally audiences noble syntax beam origins garage verdict sentiment wildlife burg recommendation gallery scholar convenience warfare constitute abort martial incoming tolerance flows souls foul genius limiting varied invented dive expose hacking educated incentive oversight tribes licensing specialist overlook inappropriate downloaded thumb demonstrates glucose certified humanitarian prayers renewable distinguish dense editors locally lasting handy tensions formerly ideological sensors dealers defines proceeds proxy sheets chapters dough imagined clinic holder restart disclose translate immigrant annoying treaty crowds aggress seam intercept dimension consistency rushing trim mentions classroom fortune investor associations provincial unlimited revenge outright fitting formally problematic hazard encryption straightforward loyalty lyrics welcomed cooked nurse misleading eternal shifting institutional pant donated exhibit tire mobility varying lord vector scrap enabling socialist cargo farms midnight sheep sponsored charts adjacent tricks manga fruits midst legislature tourists mold drafted substances breed tags verb manufactured determines utterly sect aluminum zombie satisfy elaborate measuring prey installing wrist cotton loads classical desires autism compact cycles drill colleague maker mistaken whatsoever sells solved sectors horizontal equation trademark makeup assembled saves farming asleep bullets stairs maintains marine acres coordinator counterparts indict chunk cents accordingly ranges plasma swap athlete infections patches traditionally revelation sweep glance leverage correlation repository tactical raped algorithms illum fame introducing delays whistle novels publications mate parade waist staring alias securities toilet unlaw memo galaxy tooth subjected retailers dangers voluntary interpreted careers threaten shadows pulls stranger backwards theoretical ware flames defining ordering persistent hind photography subsidies routinely disgust assignment fond intersection dignity commissioner cartoon scales surveys artwork cycling characterized affirm innings aliens cloth digest predictions aftermath miner clarity pronounced creators earthquake laying sequel reception sequences outfit delivers blown glim facial greenhouse tokens teenage sued patience nest offseason riot defenders automated penis insist diagram witch recount appreciated doses costly grams wrestling trophy nerve pledged playback creativity attackers holders transfers colored drown listened appealing disclosed pleaded navigation photographer slice erect authentic announcing meter workforce renewed compounds envelop supportive averaged lengthy forgot dealer recession desperately hunger sticks intentionally debris leap containers commented woods organize axis warrior outlined dare searched navigate united flame relies catching imprisonment pockets closure recruiting apologize lacks tuned infamous celebrity credibility economies headline lately incentives resigned profiles schemes wished sphere incorporated hated donate lined beans stealing costume sheriff forty intact adapted travelling nicely dried intimate chemistry optimal queen analyze upgrades cares extending freeze inability organs pretend outlet expressing licenses filters unfold nutrition founding undermine easiest sexuality surfaces carriers interval frustrating boats suited castle evolutionary negotiate confronted belonging villain accountable portions magazines regulate overview scram loot characteristic trait adaptation bikes literary influences plea pond evaluated obtaining demographic vigil spouse rises potent sparked smiling defendants dishes prolong calculations cancelled grin territories ammo albums pistol beers spacecraft corps prevalence economists pole willingness complement scattered inmates bleeding queue melee digit lifting packaging punished mapping inevitably vanilla watches leagues initiated recalls ruin melt baking radius spends neurons buses adjustments cried meditation ours rankings surrender multiplayer heroin optimistic indicator grocery applicant organizing encounters jewel heating lazy cousin nearest achieving narc injection inherit whoever overhead violate heated descriptions achievements eighth specialized newsletters immunity implicit surviving rust bees merit paste ignorance basement foster detain neural proves invitation cattle bicycle consultant apology individually disturb entrepreneurs forests twitter acids compiler donor tribal applicants salaries misconduct eaten favorable stub faithful electronics vacuum tenure sincere progression denying distress mixing colonial privately unrest premises licence convincing handles hackers customs manuscript devil warriors offenders holidays nightmare lever exhibition alpha enthusiasm wheat correction evangel soup implied sexy republic icons fathers regulated bent murders nasty administered genuinely hydro fines gorge apple rope disappointing cage doubts vendors liberals contractor upside tricky regulators locals physicians behavioral brick conform reviewing insights biology committing atomic preserved prisoner bankruptcy exploitation signatures musicians selecting examining artic pets impair tablets logs mounting unaware dynamics collections successor clone aiming possessed sticking shaking locate fifteen continuously bypass mast protects artistic sometime shoe shouted concentrated generator clearing ladies dialog inputs poses slots leaks bosses teaches wears curse gaps landlord definitions sufficiently surpass superhero priests definitive secretly locker memorial flavors kicks teenagers halt fever mall affiliate retained limitation refusal accidents imported divisions receptor malicious stepping attraction charter dining insists configure marketplace gates behave endorsed rides flooding risen continually guided committees pixel coastal wolf sponsor morph runner dubbed relied celebrating lobbying incomplete restriction expectation sync manipulation spear breasts volcan formats parliamentary snake servants prospective bored accessed taxi adventures tribute sketch empower guides dioxide valued pointer risky absorb refuses bonuses hilar dawn workout philosophical liable overturn factories catches prone matrix login exert needle notified reminds publishers flies flowing hardest modification crashes urging inhabitants terrifying utilize banner cigarettes senses compile medications fundamentally weaker garlic outbreak economist obstacles placebo discharge destructive dairy collision hydrogen variants indigenous trades remainder swept fisher vicious reversed shootings filming touchdowns grandfather affection overly supreme sporting mercy performs tightly demons killings faction undoubtedly underway briefing prediction portable presenting justification contractors proving wives molecules consisting pier verbal monument tile compatibility instructed lethal hormone entertaining minimize undergo constraints cigarette travels lawsuits lowered aerial combinations vine quantities linking recipient socket solidarity varies horizon provinces frankly enacted endorsement overtime beats accounted lesbian amendments hopeful spotlight configured troubled gaze reliability pixels handgun paras conjunction dominate nail oath erupt buyer dissent rider illusion rebuild segments systematic portal dragged thee barrels comparisons pictured tires classification rejection ranged probable chick imports blew anytime wholes calculation upgraded dice relying profitable slaughter feather stamp flaws shade passport observers neglect skeptical emotionally kicking ladder unacceptable crowded morality fuels cables mankind anchor byte crafted historian towers helm credentials singular tackles contempt afore urgent offline breathe jumps irrelevant gloves talents palm canon coupled fundraising mathematical sponsors propose memorable embraced declining spam pitcher caring airline certification sensation bolt evolve consultation touches faint anxious socially solving reload pork discourse tournaments violating interfere recreational speeches needing remembers credited preceding nonsense smartphones consulting masters suscept wholly suppress concealed happily accepts rivers pussy attain deposits notorious epidemic smallest accessories surplus practicing domains kilometers warranty tastes bout switches sourced attachment fitted unlawful authentication stole accountability albeit integer premier blessed legitim disposal gauge induced questionable medal clarify tracked autonomous tenant grim resistant miners misses graduated angel efficiently transmitted globally piss shelf shutdown inconsistent subscribers skeleton inspire angles benchmark vaccines shine gesture oppression conscience incidence mineral thunder wasted marker extensions offerings defenses vendor contradict reddit sins administrator pornography tuition catalog suite hike reproductive drought dude relaxed partition participant sweeping lenses matchup credible grandmother thermal subscribing identities reluctant assisted pharmaceutical treats steadily relates clue revision mines blanket ling rifles tourist unveiled predecessor offshore optical stared farther designing casualties aster hotels considerations couch manipulate synthetic assaulted offenses grief opted resignation verse aired assumes inferior bundle illustrated tactic dressing relent cant scarce candy affiliated sprint junk portrait disputes floors worries settlements mosque finals crushed sovereignty seller amateur dorm consuming armour intensive eliminating advise descent simpler booth fist shotgun robbery obscure embassy militant generates launches administrators shaft circular freshman bore broadly hills simulation disappointment upward boundary darker dominance scholarship encourages premise rhythm metric transported ancestors qualifying mighty explanations fixing declaring anonymity incomes pecul lightweight accent increment complaining midfielder overhaul disproportion demonstrations enrolled aide heels broadband marking wizard ingredient farmer lion stain exploded motorcycle particle cholesterol stair desirable promotional shortage recruited infants testosterone deduct distinctive firmware explored factions vide tattoo financially fatigue proceeding miser chairs dent abnormal servant recordings proceeded colony stripped potatoes finest crap billionaire sanction logged cricket armies uncovered rebounds nationally inserted governance privileges favorites lover gorgeous slipped veto slim denies distances wanna lemon literal distinguished answering religions compos youngest altar digging pressures assassination sovereign depicted hierarchy preseason colours worrying backers contributor hearings urine strengths logging crews sharply redirect intro malware breeding molecular linebacker planted dungeon symbolic filmed diets concludes certainty strangers copied metres deliberate washed improper realise embarrassing verified outline zombies modifications naval victories nonetheless insufficient negotiating guarantees gambling nevertheless presidents poured organizers ensures massacre grades backgrounds exhausted clan compromised interrupted twisted unwilling graduates subjective issuing viewer woke depressed bracket striker fleeing stretched revelations alignment blogs clash runtime unwanted scam rack convictions piano circulation backlash receivers networking lecture uploaded portrayed oversee stealth appreciation basics clips nursing proposition realised allocated hunter kits uncommon resting pursued assertion shareholders trails satisfying confrontation delicate dull prisons spider sampling absorbed bucket premiere currencies accompanying fatty locks centered throne naming corrected promptly genome cope valley rounded tourism stark blowing unhappy litigation android integral wonders yields constitutes interim breakthrough sperm dick inserting runners dysfunction exclusion incorporate nominated writings shallow hast thigh lamb favored cooler glimpse cheek jealous harness disabilities outlook notify abrupt encrypted foundations compliment monitors timely positioned posters investigative integrate slides feminism bend airplane publicity commitments aggregate displaying respects restoration illustrate pickup phenomena companions spill bridges insects scare severity norms pulse horrific olive discusses rooted commodity libertarian forbidden gran mathematics wires critically banning complications bandwidth halfway tales spinning neighbourhood commerce entrepreneur peculiar imagery inclined cliff poetry prosperity pills finale backward soap foolish righteous abuses abusive thereafter prohibition ripped inherited bats flawed imaging digits teachings protocols exemption improves intends depict parked judged weights apartments reinforce offender sore authorization notifications sunlight exclude mesh belonged subway noon coding confirms recruitment homicide objection glow verification packet shouting ninth validity neighboring spine eventual probation romance partisan foreigners testify addict shells sigh patron tropical humble updating calcium competent steering accommodation aesthetic prince precedent typing securing confined swords markers metabolic priced clearance drilling notices bourgeois vest cookie plausible conception internationally chooses combining chess timer ordinance accusing noticeable centres zoom compression surg socialism guild occurrence fictional crush retrieve stimulus homosexuality elementary cellular intriguing foam assure businessman lied sciences connectivity toggle ankle nationalist aggressively hedge pipes blunt remotely tiles rescued comprised aligned coordination termination additions trio projections positively inclusive practiced starters intermediate interventions premature psychiatric indie collar disruption wipe bast belly messaging intuitive unrelated statistically sized cared climbed consisted medieval hacked dire tended legislators redes magnet perceive indictment critique advent vowed abortions stunned advancing lacked elegant conferences canceled trump frequencies meteor hobby sway tide intervals habitat triggers chasing charm blessing textures liquor abundance predictable bullshit emphasized crust primitive enjoyable teammate summoned realizing quicker concentrate responds eligibility pushes ruins bans grind utilities databases displaced dependencies stimulation associates deer repairs receptors marriages ballots hilarious inherently ignorant bounce deceased merge projection java coconut imply curiosity heavier deserved phrases yeast reboot metadata repay suburban atop allocation moisture pine aides tense lovers giants efficacy maneuver perfection bang clues vapor fortunate threatens dependency minus cryptocurrency metabolism temp recovering cortex prejudice storms machinery compelled despair vegetable beds colorful spike margins sympathy workshop burns debts reflecting weaknesses weighed laughter router hints finishes vintage wildly protagonist renown motive rockets troubling organisms dragons acceleration paired interfaces resent artifacts competitor economically organised enforced varieties altitude professors twins traps weed yoga recipients pools selfish raids satellites lasts unpredict artillery cruise blows proximity enjoys repeating processors hurts advisers methodology connects contributors brass broker lengths averaging appropriately sandwich coordinate goodness brake extremist refined lamp commissioned bothered likewise registry ruined maximize chill starring suppliers serum ambition arrows antenna bool railway tougher washing famously mindset sneak landmark cement thrilled chuck whit viruses theaters communist palace sentencing pins siblings prolonged inadequate username battling curriculum soda sensible wicked dictators similarities hollow hover hype shoots closes replies proprietary requesting controllers oils printer topped decreases specifications decentral plugins fucked cleans boil nurses exceeded extremists traces masks regression advisor siege reductions statutory removes puck salad promotions expenditure delighted carpet jungle bullying referenced introduces chopped neutrality investigator shelves unconstitutional reproduction merchant metrics explosives bodily thickness predominantly monitored visibility queries genocide studios corridor cleaned enrollment impacted disastrous indirectly prohibit educate detective stagger obese blades lawful appetite tennis offspring jets structured aforementioned scaling stew curb genetically cohort merchandise imposing offences miracle snapped foes extensively cater recommends rigid certificates surveyed downward prints colonies spoil advisory specification shirts trivial mentioning supplements supervision cooldown plaintiff afterward stretching inflammation lining freezing inspiring exterior nutrients finances specially excerpt recognised notebook durable forgive personalities elevator warehouse illustration atmospheric arche rewarded internally elephant bipartisan slowed override originated overwhelmed foremost reps lending sworn shuttle hometown persuade combines vivid encoding salvation budgets honored python blink unemployed clashes directing shark jeans embark seize upwards exotic suburbs mint suffers herb fragile flooded owed whisk sudo promotes sodium correspondent identifies coincidence militia pitching sadly admire embarrassed tubes beautifully decisive clerk caffe wiped imprisoned develops modeling shields lawn cardiovascular demonstrating parse euros glorious conditioning helpless stakes damp apparatus counters induce slam persist imminent shred phases arose endure keyword yarn pathway censorship instructor balloon swear gloss remarkably validation cannon cautious fetch remedy scent beard patents unjust potato forthcoming chef pads onset squeeze prefix extracted strains tops poem slept underwater historians synthesis frog vibrant cooperate greeted jazz supervisor tours pleas illustrates highlighting exposing irony adapter corpse celebrities hormones feeds defeating emphasize collectively mentality downloads surroundings flagship indicators sights capita voiced expired unstable quests handler versatile conceal obsessed cracked slammed glowing tissues bacon irregular intentional compensate conventions dependence niche bark disadvantage gasoline feud theatre minors trunk capturing clinics payload fragments passwords gospel tenants blat empathy rede smoothly elimination crypto utilized hunters visitor hips knocking casino motives regain weekends stabbed exploited preparations informational plots hurting academy retailer arising rebellion blonde instrumental retention therapeutic seas infantry prompting bitch stems thesis kings clay evolving recognizes graduation fertility boxing gluten idol conceived unchanged depths empirical unsafe mechanic smoked slowing cheating discovering pencil closet minerals musician permissions asserted seated paintings inning census travelled simplicity overlooked monkey overwhelmingly turnout onion crafting arrange alerts gases frost lowering acclaim startups guardian merits awake parental exceeds idle traders connector overlap cleaner lungs cite pitched trophies attendees spatial prizes showcase fusion soundtrack princess limbs lonely cores booked administer equals observing virgin brewing merchants metals sums envision granting socio selective furious responsive charitable leaning violates poet resolutions nickname deaf recognise entirety seasonal microphone grains governed undocumented assaults assessments downs superb taxation smiles undertaken enthusiastic governmental autonomy prevalent nicotine awaiting deputies diesel inaccurate plaintiffs premiums elites definite sighed evenly mailing crashing juvenile reactor kidney policing tolerate biased privileged beasts comeback extinction transmit doubles disputed injustice counseling objections unused temporal david systemic scanning understandable canvas angels weighing astonishing opener trainer surgical adjusting frown suspend obstacle liberties uranium theirs downloading discern hath unpleasant screenshot allied monopoly atom cinema duck signaling laughs forwards reckless listeners vastly knight rude arises realities rode strive shorts coordinated susceptible shrink cough lend positioning lottery fade bronze boasts emergence akin exchanged reservoir standpoint initiate decay brewery terribly mortal confess submissions renowned terrified warns pert unsure dictionary jailed maternal unsigned pastor informal yelling drastically eject thrive possesses founders brightness whale echoed goddess eleven paradox offended evaluating tomb payroll extraction supernatural ideals liberation stuffed campaigning occupy physic venues lust appealed obsession sliding voluntarily prophet bounds crore columnist seekers academics idiot teaspoon populated pigs sympathetic marathon seizure subsidiary mirrors tumor clearer stereotypes negotiated flown disappearance grabs pedestrian jersey mentor morally obey antibiotics marsh misdemeanor animations intercourse territorial archives commanded pitches ratios accumulated gentleman intervene succession correspondence shiny miserable dedication specialists defects ambitions preservation ashamed resemble enrich playable harmony poisoning tortured balancing acquiring aura camping tapped caffeine apples welcoming applaud austerity sucks tabs backpack gifted chin omitted negatively accessing ambulance headphones borrowed aviation stall uniforms rallies gangs vault designation wells constituents heck cows commanders differential valve brace perspectives peas tossed unfamiliar relieved airports freak firefighters authoritarian browsers poke covert contributes contention consoles chromos visually jewelry delegation accelerate slope indoor hugely tunnels fined directive forehead skate recognizing overweight sounding locking elbow handsome adequately strips crackdown marvel passages thoughtful prostitution ballistic admitting bitcoins fairness supplier catastrophic endangered destiny cheat unified suppression analyzing squat figuring coordinates chunks wiki legitimacy dental deficits contamination ruler feminists rabbit glue volatile shining impaired supers clutch yelled situated annex automation wilderness mainland secrecy punk handing journals congest schizophrenia reacted plural plum bargain grounded minions expedition explode hardcore vaccination contests disconnect persecution healthier specialty cooperative celebrations unreal partnerships adopting splash envelope wherein myths rigorous communicating observer apologized expenditures hesitate unpredictable renewal postseason betting elevation reproduce popped geometry trajectory distracted rugby respiratory triangle undergraduate rightly referee lucrative unauthorized resembles pathways endurance stint collector dots nationals whip learns detailing broadcasting baked geographic judging storyline burnt pave campuses mutations captures compares badge strap proudly fried withdrawn annotation happier staffers activism perf alright commence opioid legalization tasked refreshing infringement rotate storing warrants judgement outrageous relevance terminated dessert fulfilled prosecuted migrant cultivation metaphor recruits enthusiasts frightening owning dislike knives loudly warmth gunman emperor waking comedian believers paperwork lament pouring cruelty tread modifier imperfect clusters inauguration embodiment explosions incorrectly earnest sleeve hears browsing homeland diving bargaining delegate adam suburb converting chambers amino madness wolves cracks accidental initialized unnamed noun hostage atoms purported gallons sorted heights traced undergoing sacks proportions warmer grabbing realization enchant abundant civic penetration shattered vinyl obliged hurry hopeless wary occupations possessions inviting predators accelerated transplant screenshots travelers sensory charming enjoyment compilation copying disciples exceeding smashed conceptual nails procure confirming engineered hooked disgusting kidnapped hacker creepy drawings cyclists optimized staged incapable rewarding contracted sticky nitrogen duplicate intra dock outreach mammals snaps incurred cube runway survivor mushrooms crisp developmental paradigm chaotic bacterial commits cosmic mega vain carved cites diminished acknowledges seniors whereby unavailable slated grammar headset cursor excluding feasible polite staggering specifics heroic incumbent crunch scoop blogger sellers medicines outward inquiries psychologist contaminated branded paragraphs mins correlated impart milestone undercover marched ruth feminine sham prestigious sung outdated perceptions deficiency retrospect diagnostic harmless rogue hostility discomfort imperative statewide loops autumn shaping cherry rebound shelters insisting penal dialect spiral quarterbacks hull google todd spying terminate protesting uncover boycott realizes pretending framed descended rehabilitation borrowing blur translates erupted successes plague gems stretches storytelling traction ineffective tapes analytics programmes behold sack housed unusually executing editions smarter outlaw vanished philosopher evacuated visas reinforced screws oceans brakes hello terrific tones curves inflammatory batting riots orgasm constructor deeds grassroots surfaced shades neighbours merged anticipate slogan disrespect waiver vulnerabilities fills cumulative friction scans performers bidding leaned callback accustomed freedoms lump worm newborn outputs favors burial unlocks conquer electorate kindness helicopters criticised polished recons barred slap hats cans surgeon randomized proclaim toes ample preserving silk enterprises affidavit advertised hashtag vampire forensic navy vacant hallway facebook matt hurricane skirt analogy tomatoes appointments alley charities undo destinations destined implements optimization kilometres impairment unsuccessful swiftly nutritional bloc wholesale neglected launcher announcements rotating rests templates replaces illnesses schedules heterosexual herein decreasing deportation weighs joints simplest lore reservation sanctuary vegetarian anticipation enduring departed sidewalk prohibits compute bomber distraction endured practitioners disturbed drank surprises subparagraph gratitude skies champ agreeing messy devote dumped accumulation smokers inspector researching cloak multitude reliance artifact alarming reflex weakened costumes uniquely sorrow mansion branding inheritance packing regulator contested unpopular stacked yearly stare assessing beverages competitions strengthening melted bounty declares customize composite contender disasters judgments variance melting syrup innocence continuity unsupported institute fragment bishop crosses mitigate tomato stumbled differs ignores tant relay bisexual confession dement drift expire unpaid unarmed illicit smash sting truths sober usable stacks northeast domination programmer backyard detectives gateway doomed slices emailed optimism exile railroad replicate comfortably telescope honesty richest outdoors halls contend submitting naive poised socks discoveries puzzles ceased boiling discrep deduction arsenal posing theology allegation indefinitely commodities brig tenth invoked caucus ounces buddy iteration livestock wasting wishing tapping nationalism squares append stubborn tearing accuse torrent declines negotiation roller inexpensive unbelievable bush paused scout circulating wandering sophomore queer padding folders meaningless candidacy whistlebl cigar posture hiking salmon metro bilateral celebrates pseudo tuning cocktail spoon brutality unite amazed falsely distributions heap anthem concurrent homemade chassis merger laps debated silently restraint formidable sacrifices dwarf tangible representations thirst gestures packets fraudulent criticize blaming slash proposing whales therapist subset leisure memoir folded sexist readings embarrassment continuation duel evacuation disposition bolts insurers retaliation misery unreasonable genital onions conceded cries homeowners stitch statistic headers motors hates heel footprint seizures reservations saturated biblical trolls drums disciplinary sixty springs qualifications verses interrogation alleges lakes worthwhile crystals comprehend flush absorption frightened buys bucks listener replay decorated sunk seating employs gigantic towel latency upheld playground stereo northwest exceptionally rays recurring upright abduct goodbye alphabet courtroom diplomats maturity instability fasting acquaint armored philosophers myriad comrades remembering corresponds programmers coherent semester dodge faded statutes legends headache circuits cylinder conflicting slightest forged rulers submarine allowance crushing advocating sexism caller fueled reminiscent obsess uphold beverage poles gradual liking pains interacting rumor spelling remarked methane wrongdoing bigot demonstrators membrane benefic magnificent detainees whispered physiological limb manipulated bubbles pseud hydra stellar mans dragging ecological gent benefited prow reconstruction psychic solicit influx proliferation taxable disregard escaping ginger withstand devastated injected turnover irrational reef bankers criticisms distortion tasty divorced traumatic sabot renamed seldom boolean refrain shutting utilizing attracting hers discarded cursed subreddit crus installment successive circumstance guessed perpetrators kidnapping barn needles advertisements exhibited cancers atheist balances petty excellence translations parcel ambient villains taller leaking';
  // Words people ask this app with, so "plam" is plan, not palm, and "minr" is mine, not miner.
  const ASK_VERBS = new Set('access add answer ask build buy call can cancel challenge change chat check claim close commit compare connect copy craft create customize customise delete does drop duel earn edit equip export fight find finish fit fix fly follow get give go haul have help hide hire import install invite join keep know launch leave like list load look lose make mark message mine move mute need open pick plan play post promote pull put read refresh remind remove rename rent reorder repair reply report request reset restore rsvp run save say search see sell send set share show sign start star stop store swap switch sync take talk tell trade track turn type undo unlock update upgrade use view want watch work write'.split(' '));
  const ASK_WORDS = new Set([...ASK_VERBS, ...('a about after all am an and any anyone anything app are armor around at away back background bad base be been before best better between big bind blueprint blueprints board boards boots both bounty bring bringing cant crates chance chances broken bug bugged bugs but by cannot cargo cheap cheaper cheapest class code colour color colours colors coming cost costs countdown crafting crash crashed crew damage data date day days deal discord distance do doing done down each else ever every expensive far fast file files fleet for friend from game gear goes good group guns hangar has he heavy helmet here highest how hotkey if in info into is it items just kind kit kits last latest left less level list lists loadout location locations log logs long loot lowest many map material materials me members message messages mic miner miners mining mission missions mode money month more most much my name near nearest needed needs new next night no not notes notification notifications now number of off old on online only or other our out over owner page part parts people person phone place places planet planets planned player players please point power price prices private profile profit quantity rank ranks rare rarest recipe rsvpd rsvped reminder reminders requested requests resources reward rewards right route routes screen settings shield ship ships shop shops should signed size sizes small so sold some someone something sorry space spot spots stats status steps still stock stuff suit summary supplies supply tab tabs team than that the their them theme themes then there theres these they thing things this time to today tomorrow tonight top total trades trying two upgrades used value version voice way we weapon weapons week what when where which while who whole why will with without word worth wrong yes you your zone zones asked asks claimed claims event events commodity commodities component components finder froze frozen opening going coming schedule scheduled wikelo pyam buys sells gives wants until till til hour hours minute minutes wanna maybe comms owned darker lighter bigger smaller shirt shirts pants jacket gloves hat backpack recruit recruits starset starrise sunset sunrise commander commanders captain captains general generals fuel'.split(' '))]);
  const NEVER = new Set('penis porn fuck shit cock dick bitch rape anal sexy sexual vagina masturb prostitution pornography'.split(' ')); // never a guess, whatever is typed
  // Words that stand side by side in the app's own names and tabs ("mustang delta", "ship shops"), so
  // "mustang delya" is Delta and not delay.
  let PAIRS = null;
  const PHRASES = new Set(['loot drops', 'loot spots', 'item drops', 'long till', 'time till', 'short on', 'we short', 'pyam open', 'pyam opening', 'next pyam', 'app froze', 'is worth', 'hangar odds', 'exec odds', 'info on', 'info about', 'the glow', 'glow off', 'glow on', 'planet glow', 'planet globe', 'the globe', 'how would', 'how could', 'how should', 'to mine', 'i mine', 'does pyam', 'board 1', 'board 2', 'board 3', 'board 4', 'board 5', 'board 6', 'board 7', 'mute the', 'panels darker', 'is rarest', 'get dark', 'it dark', 'are days', 'days on', 'what role', 'role does', 'what tabs', 'tabs are', 'win loss', 'loss board', 'still need', 'still needs', 'still needed', 'profitable commodity', 'report bugs', 'file a', 'a pants', 'a boots', 'a shirt', 'as owned', 'as going', 'rank is']);
  function namePairs() {
    if (PAIRS) return PAIRS;
    const W = window, all = ['Ship Shops', 'Crew Roster', 'Mission Control', 'Mission Setup', 'My Fleet', 'Find It', 'Game Log', 'Bug Reports', 'Exec Hangar', 'Navigation Display', 'Component Finder', 'item finder', 'Command Console', 'Cargo Manifest', 'out of date', 'up to date', 'trade run', 'trade route', 'signed up', 'goes into', 'go into'], add = (a, g) => { for (const x of a || []) all.push(g(x)); };
    if (W.SC_SHOPS) add(SC_SHOPS.ships, (x) => x[0]);
    if (W.SC_PARTS) add(SC_PARTS.parts, (x) => x[0]);
    if (W.SC_ITEMS) add(SC_ITEMS.i, (x) => x[0]);
    if (W.SC_LOADOUT) add(SC_LOADOUT.ships, (x) => x.n);
    if (W.SC_TRADE) add(Object.values(SC_TRADE.c), (x) => x[0]);
    if (W.SC_CRAFT) add(SC_CRAFT.blueprints, (x) => x[0]);
    if (W.SC_WIKELO) add(SC_WIKELO.trades, (x) => x.name);
    if (W.SC_NAV) { add(SC_NAV.places, (x) => x.n); add(SC_NAV.bodies, (x) => x.n); }
    PAIRS = new Set();
    for (const n of all) { const w = String(n).toLowerCase().match(/[a-z0-9]+/g) || []; for (let i = 1; i < w.length; i++) PAIRS.add(w[i - 1] + ' ' + w[i]); }
    return PAIRS;
  }
  let KIND = null; // the words that name a ship, something to trade or mine, a ship part, a kind of part, a planet or moon, a place
  let GOODS = new Set(); // words in the names of ships, ores and commodities: what most questions are about
  let WORDS = null, EN_RANK = null, APP_WORDS = new Set(); // every word it knows (with how often); the words its own answers listen for
  function knownWords() {
    if (WORDS) return WORDS;
    const W = window, n = (a, f) => (a || []).map(f).join(' ');
    const own = AssistantModule.toString().replace(/\/\/[^\n]*/g, ' ').replace(/EN_WORDS = '[a-z ]*'/, '').replace(/[A-Za-z]+(?=[(\[]|\\w)|(?<=[)\]])[A-Za-z]+/g, ' ').toLowerCase(); // its patterns, not its comments or word pieces like reques(t|ts)
    APP_WORDS = new Set((own.match(/[a-z]+/g) || []).filter((w) => !SHORT_FIX[w]));
    const text = [own,
      W.SC_SHOPS ? JSON.stringify(SC_SHOPS) : '', W.SC_PARTS ? JSON.stringify(SC_PARTS) : '', W.SC_ITEMS ? JSON.stringify(SC_ITEMS) : '', // names and their shops
      W.SC_LOADOUT ? `${n(SC_LOADOUT.ships, (x) => x.n)} ${n(SC_LOADOUT.items, (x) => x.n)}` : '',
      W.SC_MINING ? n(SC_MINING.ores, (x) => x.name) : '', W.SC_TRADE ? JSON.stringify([SC_TRADE.c, SC_TRADE.t]).replace(/"[A-Z0-9]{2,6}"/g, ' ') : '',
      W.SC_CRAFT ? n(SC_CRAFT.blueprints, (x) => x[0]) : '', W.SC_WIKELO ? n(SC_WIKELO.trades, (x) => `${x.name} ${x.reward || ''}`) : '',
      W.SC_BP ? `${Object.keys(SC_BP.factions || {}).join(' ')} ${[...new Set((SC_BP.ms || []).map((m) => m.c))].join(' ')}` : '', // who gives the missions
      W.SC_NAV ? `${n(SC_NAV.places, (x) => x.n)} ${n(SC_NAV.bodies, (x) => x.n)}` : ''].join(' ').toLowerCase();
    WORDS = new Map();
    for (const w of text.match(/[a-z]+/g) || []) WORDS.set(w, (WORDS.get(w) || 0) + 1);
    GOODS = new Set([W.SC_SHOPS ? n(SC_SHOPS.ships, (x) => x[0]) : '', W.SC_MINING ? n(SC_MINING.ores, (x) => x.name) : '', W.SC_TRADE ? n(Object.values(SC_TRADE.c), (x) => x[0]) : ''].join(' ').toLowerCase().match(/[a-z]{4,}/g) || []);
    const kind = (a, f, re = /[a-z]{4,}/g) => new Set(n(a, f).toLowerCase().match(re) || []);
    KIND = {
      ship: kind(W.SC_SHOPS && SC_SHOPS.ships, (x) => x[0]), good: new Set([...kind(W.SC_TRADE && Object.values(SC_TRADE.c), (x) => x[0]), ...kind(W.SC_MINING && SC_MINING.ores, (x) => x.name)]),
      part: kind(W.SC_PARTS && SC_PARTS.parts.filter((p) => /^[A-Za-z]+$/.test(p[0])), (x) => x[0]), type: new Set('cooler coolers shield shields radar radars power plant quantum drive missile missiles turret gun guns weapon cannon repeater gatling'.split(' ')),
      whole: kind(W.SC_SHOPS && SC_SHOPS.ships.filter((p) => /^[A-Za-z]+$/.test(p[0])), (x) => x[0]), // ships called just that ("Fortune", not Ursa "Fortuna")
      body: kind(W.SC_NAV && SC_NAV.bodies, (x) => x.n, /[a-z]{3,}/g), place: kind(W.SC_NAV && SC_NAV.places, (x) => x.n),
    };
    EN_RANK = new Map(EN_WORDS.split(' ').map((w, i) => [w, i]));
    for (const w of [...EN_RANK.keys(), ...ASK_WORDS]) if (!WORDS.has(w)) WORDS.set(w, 1);
    for (const w of 'crate didnt doesnt wasnt couldnt wouldnt hasnt havent isnt shouldnt dont wont theyre youre'.split(' ')) if (!WORDS.has(w)) WORDS.set(w, 1);

    for (const k of Object.values(KIND)) for (const w of k) if (ASK_WORDS.has(w) && k !== KIND.type) k.delete(w); // "Ship Ammunition" doesn't make "ship" something to trade
    for (const w of Object.keys(SHORT_FIX)) WORDS.delete(w);
    return WORDS;
  }
  const ABC = 'abcdefghijklmnopqrstuvwxyz';
  function oneOff(w) {
    const out = new Set();
    for (let i = 1; i <= w.length; i++) {
      if (i < w.length) out.add(w.slice(0, i) + w.slice(i + 1));
      if (i < w.length - 1) out.add(w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2));
      for (const c of ABC) { if (i < w.length) out.add(w.slice(0, i) + c + w.slice(i + 1)); out.add(w.slice(0, i) + c + w.slice(i)); }
    }
    out.delete(w);
    for (const c of NEVER) out.delete(c);
    return out;
  }
  let CREW = { at: 0, words: new Set(), names: [] };
  // the crew's own two-word names ("Mining Party", so "mining partt" isn't parts)
  const crewPairs = () => { const A = window.App, out = new Set(); for (const x of A && A.S ? [...(A.S.events || []), ...(A.S.users || []), ...(CREW.names || []).map((name) => ({ name }))] : []) { const w = String(x.name || '').toLowerCase().match(/[a-z0-9]+/g) || []; for (let i = 1; i < w.length; i++) out.add(w[i - 1] + ' ' + w[i]); } return out; };
  async function crewWords() {
    const A = window.App, now = new Set(), addTo = (set, s) => { for (const w of String(s || '').toLowerCase().match(/[a-z]+/g) || []) set.add(w); };
    if (A && A.S) for (const x of [...(A.S.users || []), ...(A.S.events || [])]) { addTo(now, x.name); addTo(now, x.location); }
    const of = A && A.S && A.S.events; // a new list of missions: read again
    if (CREW.of === of && Date.now() - CREW.at < 60e3) return new Set([...now, ...CREW.words]);
    const words = new Set(), names = [], add = (s) => { addTo(words, s); if (s) names.push(s); };
    if (A && A.call) {
      for (const m of ['fleet.get', 'requests.list']) { try { for (const x of (await A.call(m)) || []) { add(x.name); add(x.ship); add(x.title); } } catch { /* offline */ } }
      for (const e of (A.S && A.S.events) || []) { try { for (const x of (await A.call('items.list', e.id)) || []) add(x.name); } catch { /* offline */ } }
    }
    CREW = { at: Date.now(), of, words, names };
    return new Set([...now, ...words]);
  }
  // How likely a slip makes w from the word c: swapped or missing letters and neighbouring keys are
  // the usual ones ("plaet" is planet, not plant).
  const KEYS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  const nearKey = (x, y) => { for (let r = 0; r < 3; r++) { const i = KEYS[r].indexOf(x); if (i < 0) continue; for (let r2 = Math.max(0, r - 1); r2 <= Math.min(2, r + 1); r2++) { const j = KEYS[r2].indexOf(y); if (j >= 0 && Math.abs(j - i) <= 1) return true; } } return false; };
  function slip(w, c) {
    if (c.length === w.length + 1) return 1.5; // a letter left out
    if (c.length === w.length - 1) { for (let i = 0; i < w.length; i++) if (w.slice(0, i) + w.slice(i + 1) === c) return w[i] === w[i - 1] || w[i] === w[i + 1] ? 2 : 0.5; return 0.5; } // an extra letter (doubled is likelier)
    let i = 0; while (w[i] === c[i]) i++;
    if (w[i + 1] === c[i] && w[i] === c[i + 1]) return 2; // swapped
    return nearKey(w[i], c[i]) ? 1 : 0; // a wrong key
  }
  // How likely a word is to be meant, before looking at the slip: the words people ask the app with,
  // then names in its data and English words by how common they are.
  function prior(c, n) {
    const en = c === 'cant' || c === 'wanna' ? 2.5 : EN_RANK.has(c) ? 3.2 - Math.log(1 + EN_RANK.get(c) / 150) * 0.75 : 0;
    return (ASK_WORDS.has(c) ? 3 + en : Math.max(en, Math.min(3, Math.log(1 + n)))) + (APP_WORDS.has(c) ? 0.5 : 0) + (GOODS.has(c) ? 1.5 : 0);
  }
  // and what the word before it makes likelier: "i newd" is need, "who newds" is needs, "a reminde" a reminder
  function afterWord(prev, c) {
    if (/^(someone|somebody)$/.test(prev) && ASK_VERBS.has(c)) return 2.5; // "how would someone sabe a loadout"
    if (/^(i|we|you|u|they|to|can|could|should|would|will|do|did|does|help|let|lets|cant|me|wanna)$/.test(prev)) return ASK_VERBS.has(c) || c === 'cant' ? 3 : /[^s]s$/.test(c) && !ASK_WORDS.has(c) ? -1 : 0;
    if (/^(any|open|these|those|all)$/.test(prev)) return /[^s]s$/.test(c) ? 2 : 0;
    if (/^(who|which|that|it|he|she|shop|crew|someone|anyone)$/.test(prev)) return /[^s]s$/.test(c) && (ASK_VERBS.has(c.replace(/es$/, '')) || ASK_VERBS.has(c.replace(/s$/, ''))) ? 1.5 : /^(asked|claimed|signed)$/.test(c) ? 1.5 : 0;
    if (/^(is|are|was|were|been|still)$/.test(prev)) return /ed$/.test(c) && ASK_WORDS.has(c) ? 1.5 : 0;
    if (/^(best|better|good|new|different|strongest|cheapest|fastest|\d+)$/.test(prev) && /^(should|would|could|them|they|there|with|will|when|what)$/.test(c)) return -5;
    if (/^(a|an|my|this|the)$/.test(prev)) return /^(them|they|these|those|there|then|this|that|when|what|with|will|from|for|and|here|how|where|who|why|is|are)$/.test(c) ? -5 : /(ed|ing)$/.test(c) ? -1.5 : /[^s]s$/.test(c) && /^(a|an|this)$/.test(prev) ? -1.5 : 0;
    return 0;
  }
  // and what the question is about: "32 scu of aron" wants something to trade (argon), "rent a morh" a
  // ship (MOTH), "best s3 copler" a kind of part, "how long are days on cllin" a planet or moon.
  function about(q, w) {
    const t = ' ' + q.toLowerCase().replace(new RegExp('\\b' + w + '\\b', 'g'), '_').replace(/[^a-z0-9_']+/g, ' ').replace(/\b(need to|do we (still )?need)\b/g, '').trim() + ' ', K = []; // ("i need to know" asks for nothing)
    if (/\b(rent|rental|loadout|shield hp|dps|weapons|guns|missiles)\b/.test(t) && !/\b(s|size )\d/.test(t)) K.push(['ship', 3]);
    if (/\b(much|price|cost|buy|by) (is |of |for |does )?an? _/.test(t)) K.push(['ship', 2.5], ['part', 3]);
    if (/\b(scu|profit|sell|sells|sold|mine|value of|asked for|requested|needs?|refine|ore|buys|find|found)\b/.test(t) || /\bworth\b/.test(t) || (/\b(buy|price|value)\b/.test(t) && !/\b(an?|the) _/.test(t))) K.push(['good', /\b(need|needs|a|the) _/.test(t) ? 1 : 3]);
    if (/\b(s|size )\d\b/.test(t)) K.push(['type', 4]);
    if (/\b(buy|by|get|sells|price|much|craft|blueprint|ingredients|materials)\b.*\bthe _ /.test(t)) K.push(['part', 4.5], ['ship', 2]);
    if (/\bdoes (a|an|the|my) _/.test(t)) K.push(['ship', 3]);
    if (/(^ |\b(at|in|on|to|from|of|about|is|and|up|between|s) )_/.test(t) && /\b(day|days|night|sunrise|sunset|starrise|starset|dark|daytime|local time|what time|time in|time at|time on|far|distance|info|sun|hours is)\b|\b(what|where) is _ ((please|pls|plz|thanks|thx|ty|thank you) )?$|\b(tell me|know) about _|\bkind of place\b/.test(t)) K.push(['body', 3.5], ['place', 2]);
    return K;
  }
  async function spell(q, ctx) { return (await spellings(q, ctx))[0]; }
  // The question with its likeliest corrections first, then (when a word has other near ones) the
  // question with the next likeliest instead: ask() tries those when the first gets no answer.
  async function spellings(q, ctx) {
    const K = knownWords();
    const ENDS = [['s', ''], ['es', ''], ['ed', ''], ['ed', 'e'], ['d', ''], ['ing', ''], ['ing', 'e'], ['ly', ''], ['er', ''], ['ers', '']];
    // "thiss", "doess": a doubled last s is a slip, not a plural
    // and endings as English spells them: "es" after s, x, z, ch, sh or o ("ratees" is no word), a short
    // stem doubles its last letter before ing/ed/er ("shoping" is a slip), ly and er want a longer stem ("suply")
    const fits = (stem, a) => (a !== 'es' || /(s|x|z|ch|sh|o)$/.test(stem)) && (!/^(ing|ed|er|ers)$/.test(a) || !/^[^aeiou]*[aeiou][bdgklmnprt]$/.test(stem)) && (!/^(ly|er|ers)$/.test(a) || stem.length >= 4);
    const count = (w) => K.get(w) || (/(.)\1\1/.test(w) ? 0 : Math.max(0, ...ENDS.map(([a, b]) => { const stem = w.slice(0, -a.length); return (w.endsWith(a) && stem.length >= 3 && (a !== 'd' || stem.endsWith('e')) && !(a === 's' && stem.endsWith('s')) && fits(stem, a) && K.get(stem + b)) || 0; })));
    q = q.replace(/\b(is|are|was|if|says?) (?:thier|their|theer|ther)\b(?= (?:a|an|any|some|one|way)\b)/gi, '$1 there').replace(/^(\W*)(?:thier|their) (?=(?:is|are|was)\b)/i, '$1there '); // "is thier a way to"
    q = q.replace(/^((?:\W*\b(?:hey|hi|hiya|hello|yo|ok|okay|so|um|uh|sorry|excuse me|there|ai|bot|dead orbit|question|real quick|quick question|quick q|quick|please|pls)\b)*\W*)by (?=['"‘“]?\w)/i, '$1buy '); // "by a cutlass"
    q = q.replace(/\bcrate (?=(an?|the|my|our|new|this) \w)/gi, 'create ').replace(/\b(wats|whas|whast|whatd|whata|wahts|whast)(?= (the|teh|hte|it|up|on|a|an|my)\b)/gi, 'whats'); // "whast the best way"
    const odd = [], fixes = new Map(), others = new Map(), before = new Map(), after = new Map();
    let prev = '';
    for (const m of q.matchAll(/[A-Za-z0-9]+/g)) {
      const w = m[0], lw = w.toLowerCase(), pw = prev;
      prev = lw;
      if (!before.has(lw)) before.set(lw, pw);
      if (pw && !after.has(pw)) after.set(pw, lw);
      if (fixes.has(lw) || odd.includes(lw)) continue;
      if (SHORT_FIX[lw] && !K.has(lw)) fixes.set(lw, SHORT_FIX[lw]);
      // not a word, only a rare stem plus an ending ("reques": requ + es), or a common word with two letters swapped ("deos")
      else if (!/\d/.test(w) && lw.length >= 4 && !K.get(lw)) odd.push(lw);
    }
    const fix = (map) => q.replace(/[A-Za-z0-9]+/g, (w) => map.get(w.toLowerCase()) || w);
    const crew = ctx.public ? new Set() : await crewWords(), own = ctx.public ? new Set() : crewPairs(), P = namePairs();
    // words that belong side by side: the crew's own names, the app's names, the usual phrases
    const beside = (a, b, other) => (!a || !b ? 0 : own.has(a + ' ' + b) || own.has(a + ' ' + b + 's') || PHRASES.has(a + ' ' + b) ? 4.5 : !P.has(a + ' ' + b) ? 0 : /^(helmet|jacket|gloves|shirt|pants|boots|armor|hat|s)$/.test(other) ? (other === 's' ? 5 : 4) : ASK_WORDS.has(other) || other.length < 3 ? 2.5 : 6.5);
    // Twice over, so a slip next to another slip is read with its neighbour put right ("looy dropps").
    if (odd.length) for (let round = 0; round < 2; round++) {
      const now = fix(fixes);
      for (const lw of odd) {
        if (crew.has(lw) || (/[^s]s$/.test(lw) && crew.has(lw.slice(0, -1)))) continue; // ("kitss" is a slip, not a plural)
        // a real word before a guessed ending, the usual slips before the commoner word
        const pw0 = before.get(lw) || '', pw = fixes.get(pw0) || pw0, nw0 = after.get(lw) || '', nw = fixes.get(nw0) || nw0, A = /^(i|we|you|they|can|could|should|would|someone|somebody|wanna)$/.test(pw) || (pw === 'to' && /^(supposed|how|want|need|trying|like|way|steps|have|do|go|possible|option)$/.test(fixes.get(before.get('to')) || before.get('to') || '')) ? [] : about(now, fixes.get(lw) || lw);
        const fitting = (c) => beside(pw, c, pw) + beside(c, nw, nw) + Math.max(0, ...A.map(([k, v]) => (KIND[k].has(c) ? v + (KIND.whole.has(c) ? 0.5 : 0) : 0)));
        const ranked = [...oneOff(lw)].map((c) => {
          const mine = crew.has(c) && c.length >= 3 || (/[^s]s$/.test(c) && crew.has(c.slice(0, -1)) && !K.has(c) && c.length >= 4);
          const f = c.length < 3 && !ASK_WORDS.has(c) ? 0 : K.get(c) || (mine ? 1 : count(c));
          if (!f) return [c, 0];
          const ctxt = (nw && ASK_VERBS.has(nw) ? (c === 'wanna' ? 2 : c === 'want' ? -3 : 0) : 0) + (nw === 'are' && /[^s]s$/.test(c) ? 1.5 : 0) + (crew.has(c) && /\bdo we (still )?(need|have)\b|\bwho (has|is bringing)\b/i.test(now) ? 2.5 : 0) + (c === 'where' && !nw ? 0.5 : 0)
            + (/^(helmet|jacket|gloves|shirt|pants|boots|arms)$/.test(nw) && ASK_VERBS.has(c) ? -4 : 0) // "make strat helmet" is Strata, not start
            + (c === 'with' && (!nw || /\bhow much\b/i.test(now)) ? -6 : c === 'worth' && /^(chat|talk|speak|sync|play|fly|go)$/.test(pw) ? -6 : 0); // "how much is gold woth", "chat woth the ai"
          const ok = A.some(([k]) => KIND[k].has(c)) && !ASK_WORDS.has(c); // the kind of thing being asked about, so how common the word is matters less
          const p = /^[ivx]{2,}$/.test(c) ? 2 : ok ? Math.max(2.5 + (GOODS.has(c) ? 1.5 : 0), prior(c, f)) : prior(c, f); // a numeral ("data center vuii")
          return [c, (K.has(c) || mine ? 100 : 97) + Math.max(p, mine ? 4 : 0) + 2 * slip(lw, c) + (ok ? Math.max(0, afterWord(pw, c)) : afterWord(pw, c)) + ctxt + fitting(c)];
        })
          .filter(([, k]) => k > 0).sort((a, b) => b[1] - a[1]);
        // a word it half knows ("bots": bot + s; "comming": comm + ing) stays unless a surer one is a usual slip away
        const n = count(lw);
        if (ranked.length && n > 0) { const [c] = ranked[0], k = slip(lw, c), sure = ASK_WORDS.has(c) || (K.get(c) || 0) >= 20; if (!((K.has(c) || crew.has(c)) && (n <= 2 || crew.has(c) || fitting(c) >= 2.5 ? k >= 1 : sure && k >= (ASK_WORDS.has(c) ? 1 : 1.5)))) { fixes.delete(lw); others.delete(lw); continue; } }
        if (ranked.length) { fixes.set(lw, ranked[0][0]); if (ranked.length > 1) others.set(lw, ranked.slice(1, 4).map(([c]) => c)); }
      }
    }
    // A real word that only makes sense as its neighbour's other half: "reliant tans" is the Reliant
    // Tana, "regiment dons" Regiment Downs, "what tans are there" the tabs.
    { const ws = fix(fixes).toLowerCase().match(/[a-z0-9]+/g) || [];
      for (let i = 0; i < ws.length; i++) {
        const w = ws[i], a = ws[i - 1] || '', b = ws[i + 1] || '', ok = (x, y) => own.has(x + ' ' + y) || P.has(x + ' ' + y) || PHRASES.has(x + ' ' + y);
        if (w.length < 4 || /\d/.test(w) || ASK_WORDS.has(w) || crew.has(w) || fixes.has(w) || ok(a, w) || ok(w, b) || !K.has(w) && !count(w)) continue;
        const c = [...oneOff(w)].filter((x) => x.length >= 3 && slip(w, x) >= 1).map((x) => [x, Math.max(beside(a, x, a), beside(x, b, b)), slip(w, x)]).filter(([, p]) => p >= (K.has(w) && a !== 's' ? 4.5 : 4)).sort((x, y) => y[1] + y[2] - x[1] - x[2])[0];
        if (c) fixes.set(w, c[0]);
      } }
    // "what rank is talo", "what is aced rank": the member, even when the slip spells a real word
    if (!ctx.public && window.App && App.S && (App.S.users || []).length) {
      const m = /\b(?:rank is|what is|whats|what's|what role does|role does) ([a-z]{3,})(?= rank\b| have\b|\W*(?:please|pls|plz|thanks|thx|ty)?\W*$)/i.exec(fix(fixes));
      if (m && /\b(rank|role)\b/i.test(fix(fixes))) {
        const w = m[1].toLowerCase(), names = App.S.users.flatMap((u) => { const x = String(u.name || '').toLowerCase(); return [x, x + 's']; });
        const from = [...q.matchAll(/[A-Za-z]+/g)].map((x) => x[0].toLowerCase()).find((x) => x === w || fixes.get(x) === w);
        if (from && !names.includes(w)) { const near = oneOff(from), c = names.filter((x) => near.has(x)).sort((x, y) => slip(from, y) - slip(from, x))[0]; if (c) fixes.set(from, c); }
      }
    }
    const out = [fixes.size ? fix(fixes) : q];
    for (const [lw, cs] of others) for (const c of cs) out.push(fix(new Map([...fixes, [lw, c]])));
    if (fixes.size) out.push(q); // and as typed
    // Last, a real word typed for another ("who singed up", "what geos into the ADP arms"): only
    // reached when nothing above found an answer.
    const seen = new Set();
    for (const m of q.matchAll(/[A-Za-z]{4,}/g)) {
      const lw = m[0].toLowerCase();
      if (seen.has(lw) || fixes.has(lw) || ASK_WORDS.has(lw)) continue;
      seen.add(lw);
      const c = [...oneOff(lw)].filter((x) => ASK_WORDS.has(x) && x.length >= 3 && slip(lw, x) >= 1).map((x) => [x, prior(x, 1) + 2 * slip(lw, x) + afterWord(before.get(lw) || '', x)]).sort((a, b) => b[1] - a[1])[0];
      if (c && out.length < 12) out.push(fix(new Map([...fixes, [lw, c[0]]])));
    }
    return [...new Set(out)];
  }



  // Short or vague questions, as the whole question (after "hey", "pls" and the like are gone),
  // and the full question each one means.
  const VAGUE = [
    [/^(what (is|s)|whats) comm$/, 'what is comms'],
    [/^(list|show|show me|see) (all )?(of )?my (ships?|fleet)$/, 'what ships do i have'],
    [/^(missions?|ops?|events?|next (op|mission|event)|(what s|whats|what is|anything|something) (planned|on|happening|coming up)|upcoming (ops?|missions?|events?)|any (ops?|missions?)( planned| coming up| soon| this week)?|schedule|(the |our )?calendar|(ops?|missions?) this week|what (are|r) we doing( next| tonight| today)?|whats next|what s next|what is next)$/, 'when is the next mission'],
    [/^(time (till|until|left until|left till|to) (the )?(next )?(op|mission|launch)|how long (till|until) (we fly|launch|the op|the mission|we go)|when do we (go|fly|launch|leave)|countdown|how long (till|until) (next )?(op|mission))$/, 'how long until the next mission'],
    [/^(supplies|supply list|what do we (need|still need)|what (should i|do i|to|should we) bring|(the )?manifest|cargo manifest|needed supplies|what (are we|we are) short on)$/, 'what supplies do we still need'],
    [/^((open |crew |the )?requests?|what (does|do) (the crew|people|everyone) (want|need)|anything requested|any requests)$/, 'what requests are open'],
    [/^((the |our |my )?crew( list| members)?|(our |the )?members|roster|crew roster|who s in the crew)$/, 'who is in the crew'],
    [/^(online|(who s|whos|who is|anyone|is anyone|anybody) (on|online)( now| right now)?|online now)$/, 'who is online'],
    [/^((my |owned )?(ships|fleet)|ships i own|(my )?hangar ships|what do i own)$/, 'what ships do i have'],
    [/^(mining|mining spots|good mining( spots)?|where (do|should|can) i (go )?mine|what (should|can) i mine|best (ore|ores|thing) to mine|best ore|what s good to mine|where to mine)$/, 'what is the best ore to mine'],
    [/^(trade|trading|trade routes?|best (trade|route|trade route|cargo|cargo run|haul)|what (to|should i) haul|money run|hauling|make money hauling|cargo runs?|good trade( route)?)$/, 'best trade run'],
    [/^(themes?|change (the )?theme|colou?rs?|change colou?rs?)$/, 'how do i change the theme'],
    [/^((change |the )?background|change (the )?background)$/, 'how do i change the background'],
    [/^(notifications?|alerts?|reminders?|mission alerts?)$/, 'how do i turn on notifications'],
    [/^(hotkey|helper hotkey|in game helper|overlay)$/, 'how do i open the helper in game'],
    [/^(tab order|reorder tabs|hide tabs?)$/, 'how do i reorder the tabs'],
    [/^(data folder|my data|backup|back up)$/, 'where is my data stored'],
    [/^(tabs|what tabs|all tabs|list tabs)$/, 'what tabs are there'],
    [/^(search|search shortcut|how (do i|to) search|open search)$/, 'how do i search'],
    [/^(ai chat|chat with (the )?ai|talk to (the )?ai|open (the )?ai)$/, 'how do i open the ai chat'],
    [/^(settings?|the settings|command console|options|preferences|prefs)$/, 'what does the settings tab do'],
    [/^(voice|voice chat|mic|microphone|talk to it)$/, 'how do i ask the ai out loud'],
    [/^(discord|discord server|the discord)$/, 'discord link'],
    [/^(discord bot|bot)$/, 'how do i set up the discord bot'],
    [/^(update data|refresh data|new data|latest prices)$/, 'how do i update the data'],
    [/^(pyam|exhang|exec|exec hangar|executive hangar|exec status|hangar status|exec hangar status|(exec |executive |pyam )?(hangar )?open|is (the )?(exec|executive) hangar open)$/, 'is the exec hangar open'],
    [/^(challenges?|pvp|duel|duels|1v1|dogfight|fight (someone|a friend|a player)|challenge (someone|a friend|a player))$/, 'how do i challenge someone to a ship battle'],
    [/^((how do i |how to )?(make|new|plan|create|add|start) (an? |new )?(op|mission|event)|new op|new mission)$/, 'how do i make a new mission'],
    [/^((cancel|delete|scrub|remove) (an? |the )?(op|mission|event))$/, 'how do i delete a mission'],
    [/^((edit|change|move|reschedule) (an? |the )?(op|mission|event))$/, 'how do i edit a mission'],
    [/^(chat|crew chat|messages?|comms|where is (the )?chat|how (do i |to )?chat|message (the )?crew|dm|dms|dm someone|private messages?|direct messages?)$/, 'how do i send a message to the crew'],
    [/^(game ?log|logs|console|game log|sc logs?|star citizen logs?)$/, 'what does the game log tab do'],
    [/^(bugs?|bug reports?|report (a )?(bug|problem|issue)|crash|crashed|glitch|(the )?app (is )?(broken|bugged|crashed|crashing|froze|frozen|not working)|it s broken|its broken|something s broken|problem with (the )?app)$/, 'how do i report a bug'],
    [/^(locations?|planets?|places|map|maps|planet maps?|globe)$/, 'what does the locations tab do'],
  ];

  async function ask(q, ctx = {}) {
    // How people type: "HEY WHERE DO I SELL GOLD PLS??" is "where do i sell gold".
    q = String(q || '');
    if (!/[a-z]/.test(q) && /[A-Z]/.test(q)) q = q.toLowerCase();
    // Spelling slips: the likeliest reading first; when it finds nothing, the next likeliest
    // ("how do i duek someone": dusk, then duel) and last the question as typed.
    if (!ctx.spelled) {
      let first = null;
      for (const alt of await spellings(q, ctx)) {
        const r = await ask(alt, { ...ctx, spelled: true });
        if (!first) first = r;
        if (r && !r.none && !/^I couldn’t find/.test(r.html || '')) return r;
      }
      return first;
    }
    // Chat spellings: "whos" "wheres" "whens" "do u know"
    q = q.replace(/\bwhats\b/gi, 'what is').replace(/\bwhos\b/gi, 'who is').replace(/\bwheres\b/gi, 'where is').replace(/\bwhens\b/gi, 'when is').replace(/\b(do|can|could|would|will|thank) u\b/gi, '$1 you');
    const q0 = q.replace(/[\s,]*\b(please|pls|plz|thanks|thank you|thx|ty)\b[\s!.?]*$/i, ''); // before "hey ai" and the like are dropped: "ai chat" is not "chat"
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < 3; i++) if (!/^\W*(hello sunshine|hi ?(&|and) ?tight)\b/i.test(q)) q = ((s) => (/[a-z0-9]/i.test(s) && !/^(there|all|everyone|guys|y'?all|man|bro|dude|buddy|friend|mate|pal|you|again|ai|bot|team|crew)\W*$/i.test(s) ? s : q))(q.replace(/^\s*(hey dead orbit|hey there|hello there|hi there|hey ai|yo ai|hey bot|quick question|quick q|real quick|excuse me|sorry|hey|hi|hello|hiya|yo|sup|ok(ay)?( so)?|so|um+|uh+|question|dead orbit|ai|bot)\b\s*[,:!.-]*\s*/i, ''));
      // "can you tell me / do you know / i wanna know …" wrap the real question
      q = q.replace(/^\s*(?:(?:can|could|would|will) you (?:please )?(?:tell|show) me|(?:do|would|did) you (?:happen to )?know|(?:please )?tell me|i was wondering|i wonder|any idea|got any idea|i(?:'?d| would) (?:like|love) to know|i (?:wanna|want to|need to) know|i'?m curious|curious)\b\s*[,:-]*\s*(?=(?:how|what|whats|what's|where|when|who|which|why|is|are|any|do|does|can|if)\b)/i, '');
    }
    // "help me / what do i do to / is there a way to / how should i …" all ask how to do something.
    q = q.replace(/^(can you |could you |would you |pls |please )?(help me( to)?|show me how to|tell me how to|teach me (how )?to|explain how to|what do i (do|need to do) to|what(?:'s|s| is) the (?:best |easiest |quickest |right |fastest )?way to|what are the steps to|(?:the )?steps to|how am i supposed to|how (?:do|can|could|would|should|does) (?:you|we|someone|somebody|one|a person|people)|what should i do to|where do i go to|where can i go to|is there (a|any) way (for me )?to|is there an option to|is it possible to|how (would|should|can|could|might) i|how to|i want to|i wanna|i need to|i'?d like to|i'?m trying to|im trying to)\s+(?=[a-z])/i, 'how do i ');
    q = ((s) => (/[a-z0-9]/i.test(s) ? s : q))(q.replace(/[\s,]*\b(please|pls|plz|thanks|thank you|thx|ty)\b[\s!.?]*$/i, '').replace(/[\s?!.]+$/, '').trim());
    // "how much does a Cutlass Black cost in game": every price in the app is in game, so drop it
    if (/\b(cost|costs|price|priced|how much|buy|sell|worth|rent)\b/i.test(q)) q = ((s) => (/[a-z0-9]/i.test(s) ? s : q))(q.replace(/\s+(?:in[- ]?game|in (?:the )?game|in star citizen|in sc|in the ?verse)\s*$/i, ''));
    // A few words for a whole question: "schedule", "whos on", "where do i mine", "duel"
    { const pv = plain(q), p0 = plain(q0); const v = VAGUE.find(([re]) => re.test(p0)) || VAGUE.find(([re]) => re.test(pv)); if (v) q = v[1]; }
    // "is the X size 1 or 2" asks X's size (not two questions)
    q = q.replace(/^\s*(?:is|are) (?:the |a |an )?(.+?)\s+(?:size|s) ?\d+ or (?:size |s)?\d+\s*\??\s*$/i, 'what size is the $1');
    q = q.replace(/\bmake (myself|me|it|(?:a|an|the|my) \w+) as (?=(going|maybe|coming|done|owned?|complete|completed|not)\b)/i, 'mark $1 as ') // "maek myself as going"
      .replace(/\bwhat(?:'s|s| is) still need\b/i, 'what is still needed');
    if (/\baluminum\b/i.test(q) && /\b(mine|mining|ore|find|found|richest|refine\w*|where is)\b/i.test(q)) q = q.replace(/\baluminum\b/gi, 'aluminium'); // the ore's name in game
    else if (/\baluminium\b/i.test(q) && /\b(profit|scu of|who sells|buy|cheapest|trade route)\b/i.test(q)) q = q.replace(/\baluminium\b/gi, 'aluminum'); // and the metal shops trade in
    const asked = sizeWords(q); // before "what cooler can i get in ..." is read as the best one for a ship
    q = q.replace(/\bwhat ship (should|do|can) i (mine|use for mining)( with)?\b/i, 'best mining ship')
      .replace(/\bwhat (cooler|power plant|shield|shield generator|quantum drive|qd|gun|weapon|radar)s? (should|do|can|would) i (put|use|fit|get|run) (on|for|in) (my |the |a |an )?/i, 'best $1 for a ')
      .replace(/\b(strongest|deadliest|most powerful) (fighters?|gunships?|bombers?|combat ships?)\b/i, 'highest dps $2')
      .replace(/\b(where (do|can) i get the most for|who pays (the )?most for|highest (sell(ing)? )?price for|where do i get the best price for)\b/i, 'where can i sell')
      .replace(/\b(what|which) (items|things|stuff|materials|parts) (does|do|will) (wikelo|he) (want|need|take|ask for)\b/i, 'what does wikelo want')
      .replace(/\bfabricator time\b/i, 'craft time')
      .replace(/\bhow much (for|to buy|would it cost for|does it cost for) (a|an|the|one)\b/i, 'how much is $2')
      .replace(/\bhow hard (does|do) (the |a |an )?(.+?) hit\b/i, 'what is the alpha damage of the $3')
      .replace(/\bwhat('s| is) cheap (at|in)\b/i, 'what can i buy at')
      .replace(/^\s*(.{2,60}?),? how much( is it| does it cost)?\s*\??\s*$/i, (m, x) => (/\b(how|what|which|who|where|when)\b/i.test(x) ? m : 'how much is ' + x));
    // Common slips in the question words ("wher can i buy", "whre to get").
    q = q.replace(/\b(wher|whre|wehre|whear|whee)\b/gi, 'where').replace(/\b(hwo|how\s+mcuh|how\s+muhc)\b/gi, (m) => (/^h/i.test(m) && m.length === 3 ? 'how' : 'how much'));
    // "where can i by a cutlass": "by" is a real word, so spelling leaves it; in a where/how/want question it means "buy"
    if (/\b(where|how|what|which|cheapest|best|want|wanna|need)\b/i.test(q)) q = q.replace(/\b(can|could|should|do|to|i|we|you) by\b(?! (?:the )?(?:hand|foot|myself|yourself|quantum)\b)/gi, '$1 buy');
    ORIG = q;
    q = sizeWords(q);
    // "who sells X" is where to buy it; "who buys X" is where to sell it
    q = q.replace(/\b(what|which) (shops?|stores?|places?|terminals?|vendors?) (sells?|has|have|stocks?|carr(y|ies))\b/i, 'where can i buy').replace(/\bwho (sells|has|stocks)\b/i, 'where can i buy').replace(/\bwho (buys|wants|takes)\b/i, 'where can i sell');
    if (!ctx.split || ctx.last) for (const v of asked === q ? [q] : [asked, q]) { const r = partsAt(v, ctx) || sizeQ(v); if (r) return r; }
    // two sizes in one question: answer each ("where to buy size 1 distortion and size 2 distortion")
    const two = !ctx.split && q.match(/^(.*?)\b((?:size |s)\d+\b.*?)\s+(?:and|&|or|vs\.?|versus)\s+((?:size |s)\d+\b.*?)\s*\??$/i);
    if (two) {
      let [, pre, x, y] = two;
      const noun = (v) => v.replace(/^(?:size |s)\d+\s*/i, '').trim();
      if (!noun(x)) x = `${x} ${noun(y)}`;
      if (!noun(y)) y = `${y} ${noun(x)}`;
      const sub = { ...ctx, split: true };
      const a1 = await ask(pre + x, sub), a2 = await ask(pre + y, sub);
      return { ...a1, html: `${a1.html}<br><br>${a2.html}`, steps: [...(a1.steps || []), ...(a2.steps || [])], others: [] };
    }
    for (const [re, html] of SMALL) if (re.test(q.trim()) && q.trim().split(/\s+/).length <= 6) return { html, intent: 'chat', by: 'words' };
    // Questions that need working out come first; each returns null when it isn't one.
    // "where is supply gap", "how far is lost and found from dunboro": a place named in full, not the Supplies how-to
    const pl = /^(where|how far|how many (km|kilometers|kilometres)|(the )?distance|location of|what (planet|moon) is|which (planet|moon) is)\b/.test(plain(q)) && window.SC_NAV && navIn(plain(q));
    const first = wikeloPlain(q) ? [wikeloAbout] : pl && pl.w.includes(' ') ? [navQ] : [];
    // a place of two or more words asked on its own ("rod's fuel 'n supplies") is that place, not the crew's supplies
    { const pq = plain(q), pn = window.SC_NAV && navIn(pq);
      if (pn && pn.w === pq && pq.includes(' ') && !Search.query(q, 8).some((h) => h.kind !== 'Location' && plain(h.name) === pq)) { const r = await navQ('where is ' + pq); if (r) return r; } }
    for (const f of [hereQ, scanQ, bookmarkQ, crewActQ, timerQ, crewLocQ, navGo, ...first, kitQ, placeKindQ, arithmetic, specialShip, aboutApp, appGuide, execHangar, navQ, crewData, craftQ, blueprintRep, myFleet, shipDps, partQuery, gearQuery, fuelQ, oreQ, shipsAt, placeTrade, wikeloTrade, wikeloAbout, wikeloShips, trips, cargoWhere, tradeRuns, tradeMath, shopMath, compare, shipFact, shipQuery]) {
      if (ctx.public && (f === crewData || f === myFleet)) continue; // Discord: game data only, never the crew's own
      const r = await (f === hereQ || f === navGo || f === bookmarkQ || f === crewLocQ || f === crewActQ || f === timerQ ? f(q, ctx, q0) : f(q, ctx));
      if (r) return r;
    }
    let { intent, by } = await intentOf(q);
    // a ship named on its own is what it is and its price, even with a cue word in its name ("MPUV Cargo")
    { const w = Search.query(q, 1)[0]; if (w && w.kind === 'Ship' && w.s >= 1000 && plain(q) === plain(w.name)) { intent = 'about'; by = ''; } }
    // and a place named on its own is that place ("the pit?" is The Pit, not Pitambu)
    { const pq = plain(q), pn = window.SC_NAV && navIn(pq);
      if (pn && pn.w === pq && !Search.query(q, 8).some((h) => h.kind !== 'Location' && plain(h.name) === pq)) { const r = await navQ('where is ' + pq); if (r) return r; } }
    // "where do i sell inert materials": selling a named commodity is trade, not crafting
    // ("where can i sell party favors" isn't Wikelo; "buy jaclium (ore)" isn't mining)
    if (['craft', 'wikelo', 'mine'].includes(intent) && /\b(sell|sells|selling|buy|buys|buying|price|prices|cheapest|lowest|highest|cost|costs)\b/i.test(q) && !/\b(craft\w*|blueprints?|recipe|wikelo|mine|mining)\b/i.test(q) && (commodityIn(q) || itemNamed(q))) intent = /\bsell|highest/i.test(q) ? 'sell' : 'buy';
    const topic = topicText(q, intent);
    if (!topic && intent === 'wikelo' && /favou?r/i.test(q) && !/\bluck'?s favou?r/i.test(q)) return favors();
    if (!topic && ctx.last && PRONOUN.test(q)) return respond(ctx.last, [ctx.last], intent, by, q, ctx.last.name, true);
    if (!topic) return { html: 'I couldn’t find anything about that in the app’s data. Ask about a ship, part, blueprint, ore, commodity or Wikelo item.', intent, by };
    let hits = Search.query(topic, 60);
    // A thing the shops sell (Find It) wins over its crafting blueprint of the same name,
    // unless the question is about crafting: "fs-9 ammo", "i need a P8-AR magazine".
    if (hits.length && hits[0].kind === 'Blueprint' && !(by === 'words' && ['craft', 'wikelo', 'mine'].includes(intent) && !(intent === 'mine' && !/\b(mine|mining|miner)\b/.test((' ' + plain(q) + ' ').replace(' ' + plain(hits[0].name) + ' ', ' ')))) && !/\b(craft\w*|blueprints?|unlock\w*|recipes?|fabricat\w*|materials?|ingredients?|goes into|go into|made (of|from|with)|to make|make (a|an|the|it))\b/i.test(q)) {
      const sold = hits.find((h) => h.s >= hits[0].s && ((h.kind === 'Item' && SC_ITEMS.i[h.go[2].item][5].length) || (h.kind === 'Component' && window.SC_PARTS && SC_PARTS.parts[h.go[2].part] && (SC_PARTS.parts[h.go[2].part][8] || []).length)));
      if (sold) { hits = [sold, ...hits.filter((h) => h !== sold)]; if (!['buy', 'sell', 'about'].includes(intent)) { intent = 'buy'; by = 'words'; } }
    }
    if (hits.length && ['Item', 'Component', 'Location'].includes(hits[0].kind) && /\b(craft\w*|blueprints?|unlock\w*|recipes?|fabricat\w*|materials?|ingredients?|goes into|go into|made (of|from|with)|to make)\b/i.test(q)) {
      const bp = hits.find((h) => h.kind === 'Blueprint' && plain(h.name) === plain(hits[0].name));
      if (bp) { hits = [bp, ...hits.filter((h) => h !== bp)]; intent = 'craft'; by = 'words'; }
    }
    // Items (Find It) only answer questions about getting or knowing a thing: "who won the
    // world cup" is not about the Plastic Cup. A whole item name still counts.
    // An item that ties something else with its own name ("fs-9 ammo": the magazine and its
    // blueprint) is what was asked about too.
    if (!/\b(buy|sell|sells|sold|selling|price|prices|cost|costs|cheap\w*|where|get|find|loot|drops?|shops?|stores?|how much|tell me|what is|whats|what's|about|need|ammo|ammunition|mags?|magazines?|batter(y|ies)|clips?|rounds)\b/i.test(q)) {
      const named = new Set(hits.filter((h) => h.kind !== 'Item').map((h) => plain(h.name) + '|' + Math.round(h.s)));
      const pq = ' ' + plain(q) + ' ';
      hits = hits.filter((h) => h.kind !== 'Item' || h.s >= 1000 || named.has(plain(h.name) + '|' + Math.round(h.s)) || pq.includes(' ' + plain(h.name) + ' ') || (plain(h.name).startsWith(plain(topic) + ' ') && !(by === 'words' && ['craft', 'wikelo', 'mine'].includes(intent))) || (topic && itemKind(topic)));
    }
    // "gloves", "where can i buy a helmet": a kind of item, so the cheapest ones the shops sell
    // (not one pair at random), and Find It opens on that search.
    // (a hat is a hat, not the Hat and Monocle nobody sells, nor Hathor Caves)
    const kw = topic && itemKind(topic) ? plain(topic).split(' ').filter((x) => kinds.has(sing(x))).map(sing) : null;
    const PART_OF = /^(magazine|mag|battery|cartridge|canister|ammo|attachment|scope|sight|suppressor|compensator|flashlight|barrel|stock|grip|case|box|rack|poster|model|livery|paint|skin|holster|sling|strap|cap)$/;
    const ofKind = (n) => { const w = plain(n.replace(/\s*\([^)]*\)\s*$/, '')).split(' ').map(sing); return kw.every((k) => w.includes(k)) && !(PART_OF.test(w[w.length - 1]) && !kw.includes(w[w.length - 1])); };
    if (kw && hits.length && (hits[0].kind === 'Item' || !ofKind(hits[0].name)) && intent !== 'sell' && !hits.some((h) => h.s >= 1000)) {
      const all = Search.query(topic, 4000);
      const sold = all.filter((h) => h.kind === 'Item' && ofKind(h.name) && SC_ITEMS.i[h.go[2].item][5].length)
        .map((h) => SC_ITEMS.i[h.go[2].item]).sort((a, b) => a[5][0][1] - b[5][0][1]);
      if (sold.length >= 2) {
        const top = sold.slice(0, 3);
        return { html: `${n0(sold.length)} kinds of “${esc(topic)}” are sold in shops. Cheapest: ${list(top.map((r) => `<b>${esc(r[0])}</b> for <b>${n0(r[5][0][1])} aUEC</b> at ${esc(itemShop(r[5][0][0]))}`))}. Open Find It to see every one and where it’s sold.`,
          hit: { kind: 'Page', name: 'Find It', go: ['go', 'finder', { q: topic }], alt: [] }, intent: 'buy', by, others: [], steps: [`Find It items matching “${esc(topic)}” that a shop sells: ${n0(sold.length)}, cheapest first.`] };
      }
    }
    // "p8 ammo": the P8-SC and the P8-AR both take a magazine, so name each one sold.
    if (hits.length && hits[0].kind === 'Item' && intent !== 'sell' && /\b(ammo|ammunition|mags?|magazines?|batter(y|ies)|clips?|rounds)\b/i.test(q)) {
      const ammo = hits.filter((h) => h.kind === 'Item' && h.s >= hits[0].s - 3 && /\b(magazine|battery|cartridge|canister)\b/i.test(h.name) && SC_ITEMS.i[h.go[2].item][5].length).slice(0, 4);
      if (ammo.length > 1) {
        const a = respond(ammo[0], [ammo[0]], 'buy', by, q, topic);
        a.html = `${ammo.length} kinds match “${esc(topic)}”:<br>${ammo.map((h) => A.Item.buy(h.go[2].item)).join('<br>')}`;
        a.others = ammo.slice(1);
        return a;
      }
    }
    // "where do i get a CF-117 Bulldog Repeater": it's sold and it's craftable, so say both
    // (the name's own words don't count: "Pitman Mining Laser" asks nothing about mining)
    const qx = hits.length ? (' ' + plain(q) + ' ').replace(' ' + plain(hits[0].name) + ' ', ' ') : '';
    const getQ = /\b(where|how) (do|can|could|would) (i|we|you) (get|find|obtain|acquire)\b|\bwhere to (get|find)\b|\bhow to get\b/.test(qx), buyQ = /\b(buy|purchase|who sells|price|cost|costs|how much|cheapest|sold|for sale)\b/.test(qx) && !/\bsell\b/.test(qx);
    if (hits.length && (getQ || buyQ) && !/\b(craft\w*|blueprints?|recipe|mine|mining|wikelo|rent\w*|materials?)\b/.test(qx) && !hits.some((h) => h.s >= hits[0].s && h.kind === 'Ore') && !(getQ && /\bfind\b/.test(qx) && oreOf(hits[0].name))) {
      const best = hits[0].s;
      const KO = { Ship: 0, Commodity: 1, Component: 2, Item: 3 };
      const part = hits.filter((h) => h.s >= best && h.kind in KO).sort((a, b) => (priceOf(b) ? 1 : 0) - (priceOf(a) ? 1 : 0) || KO[a.kind] - KO[b.kind])[0];
      const bp = hits.find((h) => h.s >= best && h.kind === 'Blueprint');
      // only one name tied ("Guardian" the ship and the part), not a family ("deadbolt cannon": I, II, III)
      const tiedNames = new Set(hits.filter((h) => h.s >= best && h.kind in KO).map((h) => plain(h.name)));
      if (part && tiedNames.size === 1 && (getQ || bp || hits.filter((h) => h.s >= best && h.kind in KO).length > 1)) {
        const a = respond(part, [part], part.kind === 'Commodity' && /\bsell\b/.test(qx) ? 'sell' : 'buy', by, q, topic);
        const c = getQ && bp && compose(bp, 'craft');
        if (c) a.html += `<br>Or craft it: ${c.html}`;
        // the same name on something else ("Guardian" the ship and the shield): say both
        const other = hits.find((h) => h !== part && h.s >= best && h.kind in KO && h.kind !== part.kind);
        if (other) { const o = respond(other, [other], 'buy', by, q, topic); if (o && o.html) a.html += `<br>Also called ${esc(other.name)}, the ${other.kind === 'Component' ? 'ship part' : other.kind === 'Item' ? 'item' : other.kind.toLowerCase()}: ${o.html}`; }
        return a;
      }
    }
    // a commodity named in full that the topic words missed ("ship ammunition - size 1")
    if (!hits.length) { const cm = commodityIn(q); if (cm) return respond(cm, [cm], intent === 'buy' || intent === 'sell' ? intent : 'sell', by, q, cm.name); }
    if (!hits.length) return { html: `I couldn’t find “${esc(topic)}” in the app’s data.`, intent, by, none: true };
    return respond(null, hits, intent, by, q, topic);
  }

  function respond(forced, hits, intent, by, q, topic, followUp = false) {
    const out = (a) => {
      let hit = a.hit;
      // "What is laranite used to craft?" opens Crafting, not Trade.
      const tab = { craft: 'Crafting', mine: 'Mining', specs: 'DPS' }[a.intent];
      const alt = hit && tab && (hit.alt || []).find(([l]) => l === tab);
      if (alt && !(tab === 'DPS' && !/\b(dps|damage|loadout|weapons?|guns?)\b/i.test(q))) { a.base = a.base || hit; hit = a.hit = { ...hit, go: alt[1] }; }
      const fits = FITS[a.intent] || FITS[intent];
      a.others = hit && !followUp ? hits.filter((h) => h.name !== hit.name && (!fits || fits.includes(h.kind)) && h.s >= hits[0].s * 0.5).slice(0, 3) : [];
      if (followUp) a.followUp = true;
      return a;
    };
    if (forced) {
      // A follow-up the thing itself can't answer ("what does Wikelo want for it?" about a
      // ship): look for its trade, blueprint, etc. under the same name.
      const want = FITS[intent];
      if (want && !want.includes(forced.kind) && !(intent === 'mine' && forced.kind === 'Commodity')) {
        const nm = norm(forced.name);
        const alt = Search.query(forced.name, 60).find((h) => want.includes(h.kind) && (h.n.includes(nm) || (' ' + h.t + ' ').includes(' ' + nm + ' ')));
        if (alt) return respond(alt, [alt], intent, by, q, alt.name, true);
        const none = { wikelo: 'Wikelo has no trade in the app for', craft: 'The app has no blueprint for', sell: 'No terminal in the app buys', mine: 'The app has no mining data for', buy: 'The app has no shop price for', specs: 'The app has no stats for' }[intent];
        if (none) return out({ html: `${none} the <b>${esc(forced.name)}</b>.`, hit: forced, intent, by });
      }
      const c = compose(forced, intent);
      return out(c ? { html: c.html, hit: forced, intent: c.used, by: c.used === intent ? by : '' } : { html: `I don’t have that for <b>${esc(forced.name)}</b> in the app.`, hit: forced, intent, by });
    }
    const fits = FITS[intent];
    const top = hits[0];
    // Cue words are sure of the question, so any result that fits it wins; the model's
    // reading only wins when its result is close to the best match.
    const fit = fits && hits.find((h) => fits.includes(h.kind) && ((by === 'words' && intent !== 'about') || h.s >= top.s * 0.6));
    if (intent === 'buy' && fit && fit.kind === 'Component' && fit.s < 1000) {
      const c = cheapestPart(hits.filter((h) => h.kind === 'Component'));
      if (c) return { ...c, intent, by, others: [] };
    }
    let hit = fit || top;
    // "rent a constellation": of the close matches, take one a rental desk has.
    if (intent === 'rent' && hit.kind === 'Ship') {
      const rentable = hits.find((h) => h.kind === 'Ship' && h.s >= hit.s * 0.6 && ((SC_SHOPS.ships.find((s) => s[0] === h.name) || [])[9] || []).length);
      if (rentable) hit = rentable;
    }
    // "f7c price": of the ships that match as well, the one a shop sells (the Mk II, not the Mk I)
    if (intent === 'buy' && hit.kind === 'Ship') {
      const sold = (h) => h.kind === 'Ship' && ((SC_SHOPS.ships.find((s) => s[0] === h.name) || [])[8] || []).length;
      const alt = !sold(hit) && !(' ' + plain(q) + ' ').includes(' ' + plain(hit.name) + ' ') && hits.find((h) => h.s >= hit.s * 0.99 && sold(h));
      if (alt) hit = alt;
    }
    const note = fits && !fit && by === 'words'
      ? intent === 'wikelo' ? `Wikelo has no trade in the app for “${esc(topic)}”. `
        : intent === 'sell' ? `No terminal in the app buys “${esc(topic)}”. `
          : intent === 'buy' ? `The app has no shop price for “${esc(topic)}”. ` : ''
      : '';
    const c = compose(hit, intent);
    if (!c) return out({ html: `${note}Best match: <b>${esc(hit.name)}</b>, ${esc(hit.sub)}.`, hit, intent, by });
    // Asked about damage: the DPS tab has it.
    if (hit.kind === 'Ship' && /\b(dps|damage|loadout|weapons?|guns?)\b/i.test(q)) {
      const d = hit.alt.find(([l]) => l === 'DPS');
      if (d) return out({ html: c.html + ' Open the DPS Calculator for its weapons and damage.', hit: { ...hit, go: d[1] }, base: hit, intent: 'specs', by });
    }
    return out({ html: note + c.html, hit, intent: c.used, by: c.used === intent ? by : '' });
  }

  // Ask the last question's kind of thing about another result (the chat's "Also matched").
  const answerFor = (hit, intent = 'about') => respond(hit, [hit], intent === 'chat' || intent === 'show' ? 'about' : intent, 'words', '', hit.name, true);

  // hotkeys named in an answer: the ones set on this PC (Settings › Hotkeys)
  const keyed = (r) => (r && r.html && window.Keys ? { ...r, html: Keys.fill(r.html) } : r);
  return { ask: async (...a) => keyed(await ask(...a)), answerFor: (...a) => keyed(answerFor(...a)), isQuestion, HELP, spell: (q) => spell(String(q), {}), spellings: (q) => spellings(String(q), {}), knownWord: (w) => knownWords().get(String(w).toLowerCase()) || 0, status: async () => (ai() ? window.orbit.ai('status').catch(() => null) : null) };
})();
