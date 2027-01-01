// App-wide search (Ctrl+K or the rail's magnifier). One index over everything the app
// knows offline: pages, crafting blueprints, ship components, ships (shops and DPS),
// commodities, ores and mining places, Wikelo trades and the items they ask for, and
// the crew's missions. Results open the right tab on the right item.
// Search.query(text, limit) is the same lookup the local assistant will use.
window.Search = (() => {
  const { esc } = UI;
  let crewOff = 0; // > 0 while answering someone outside the crew (Discord): no missions
  let IX = null, box = null, results = [], cur = 0, ans = null, asking = 0, pending = false;

  const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[“”"'’]/g, '').replace(/[^a-z0-9.+]+/g, ' ').trim();
  // Words people type for things the data names differently.
  const ALIAS = {
    qd: 'quantum drive', blk: 'black', pp: 'power plant', powerplant: 'power plant', gun: 'weapon', guns: 'weapon', coolers: 'cooler', shields: 'shield',
    bp: 'blueprint', blueprints: 'blueprint', armour: 'armor', ores: 'ore', mine: 'mining', exec: 'executive hangar', pyam: 'executive hangar', rmc: 'recycled material composite', quantanium: 'quantainium', quant: 'quantainium',
  };
  const fmt = (n) => Number(n || 0).toLocaleString('en-US');

  function build() {
    const out = [];
    const add = (kind, name, sub, go, extra = '', alt = []) => { const n = norm(name); out.push({ kind, name, sub, go, alt, n, c: n.replace(/ /g, ''), t: norm(`${name} ${sub} ${extra} ${kind}`) }); };

    // Pages
    const PAGES = [['home', 'Home', 'home dashboard overview timer calculator notepad notes tools launch'], ['dashboard', 'Mission Control', 'events missions'], ['countdown', 'Navigation Display', 'countdown timer'], ['supplies', 'Cargo Manifest', 'supplies loadout'],
      ['comms', 'Comms', 'chat messages'], ['requests', 'Crew Requests', 'requests'], ['challenges', 'Challenges', 'challenge duel pvp ship battle fight dogfight fps'], ['bugs', 'Bug Reports', 'bug report broken crash freeze glitch problem issue feedback'], ['mining', 'Mining Survey', 'mining ores rocks'], ['shipyard', 'Ship Shops', 'buy rent ships'],
      ['parts', 'Component Finder', 'parts components'], ['finder', 'Find It', 'find item finder where to buy shops loot armor clothing weapons gear shopping list'], ['dps', 'DPS Calculator', 'loadout damage erkul'], ['gear', 'Gear', 'gear handheld guns fps weapon calculator armor builder suit attachments time to kill'], ['trade', 'Trade Routes', 'commodities cargo uex'],
      ['hangar', 'Executive Hangar', 'pyam exec timer'], ['locations', 'Locations', 'locations places planets moons stations cities outposts map day night time verseguide versetime navigation coordinates'], ['wikelo', 'Wikelo Emporium', 'wikelo favors'], ['crafting', 'Crafting', 'blueprints fabricator resources materials'], ['blueprints', 'Blueprints', 'blueprints reputation rep rank contractor missions'], ['fleet', 'My Fleet', 'my ships hangar owned loadouts fits garage'],
      ...(window.App && App.S.boot && App.S.boot.platform === 'web' ? [] : [['gamelog', 'Game Log', 'star citizen game log console logs game.log']]),
      ['setup', 'Mission Setup', 'new event create'], ['crew', 'Crew Roster', 'members ranks'], ['settings', 'Settings', 'command console preferences']];
    for (const [v, name, kw] of PAGES) add('Page', name, 'Open the tab', ['go', v, {}], kw);

    // Crafting blueprints
    const C = window.SC_CRAFT;
    // With who gives it and the rank needed (Blueprints tab) when known.
    const B = window.BP, inCraft = new Set();
    const howTo = (name) => { const x = B && B.find(name); const r = x && x.key === B.norm(name) ? B.routes(x)[0] : null; return r ? { x, txt: ` · ${r.faction}, ${r.rank}${r.rep ? ' (' + fmt(r.rep) + ' rep)' : ''}`, kw: B.routes(x).map((y) => y.faction + ' ' + y.contractors.join(' ')).join(' ') } : null; };
    if (C) C.blueprints.forEach((b, i) => {
      const h = howTo(b[0]);
      if (h) inCraft.add(h.x.i);
      add('Blueprint', b[0], `${b[1]}${b[2] ? ' · S' + b[2] : ''}${h ? h.txt : ' · ' + b[6].map((s) => s[2]).join(', ')}`, ['go', 'crafting', { bp: i }], `${b[3]} ${b[5] ? 'reward mission' : 'known'} ${h ? h.kw : ''}`,
        h ? [['How to get', ['go', 'blueprints', { bp: b[0] }]]] : []);
    });
    if (B) {
      for (const x of B.all) if (!inCraft.has(x.i) && x.m.length) { const h = howTo(x.n); add('Blueprint', x.n, `${B.typeLabel(x.ty)}${h ? h.txt : ''}`, ['go', 'blueprints', { bp: x.n }], `blueprint ${h ? h.kw : ''}`); }
      for (const f of B.factions()) {
        const n = B.all.filter((x) => B.routes(x).some((r) => r.faction === f)).length;
        add('Contractor', f, `${n} blueprint${n === 1 ? '' : 's'} from their missions · ranks and rep`, ['go', 'blueprints', { faction: f }], `contractor faction reputation rep rank ${B.D.factions[f].contractors.join(' ')}`);
      }
    }

    // Ship components
    const P = window.SC_PARTS;
    if (P) P.parts.forEach((p, i) => {
      if (P.cats[p[1]] === 'Paints') return;
      const cheap = (p[8] || []).length ? Math.min(...p[8].map((x) => x[1])) : 0;
      add('Component', p[0], `${P.cats[p[1]]}${p[3] != null ? ' · S' + p[3] : ''}${p[4] ? ' · Grade ' + p[4] : ''}${p[6] ? ' · ' + p[6] : ''}${cheap ? ' · from ' + fmt(cheap) + ' aUEC' : ''}`, ['go', 'parts', { part: i }], `${p[2]} ${p[5]} size ${p[3]} s${p[3]} grade ${p[4]}`);
    });

    // Items (Find It): everything UEX lists for sale that the Parts tab doesn't already have.
    const I = window.SC_ITEMS;
    if (I) {
      // Commodities (Sunset Berries, Amioshi Plague) stay with the Trade tab.
      const partNames = new Set([...(P ? P.parts.map((p) => norm(p[0])) : []), ...Object.values((window.SC_TRADE || {}).c || {}).map((c) => norm(c[0].replace(/\s*\((Ore|Raw)\)$/i, '')))]);
      I.i.forEach((r, i) => {
        if (partNames.has(norm(r[0]))) return;
        if (/^@|_\w*_/.test(r[0]) && !r[5].length && !r[6].length) return; // game-file names, never sold
        // One-word props no shop sells (Cup, Book, Bottle) would answer everyday words.
        if (!r[5].length && !/[\s\d-]/.test(r[0])) return;
        const c = I.cats[r[1]] || ['', 0];
        // "p8 ammo", "fs-9 mags": magazines and batteries are what people call ammo.
        const ammo = /\b(magazine|battery|cartridge|canister)\b/i.test(r[0]) ? ' ammo ammunition mag mags magazine clip rounds battery' : '';
        add('Item', r[0], `${c[0]}${r[2] ? ' · ' + r[2] : ''}${r[5].length ? ' · from ' + fmt(r[5][0][1]) + ' aUEC' : ' · not in shops'}`, ['go', 'finder', { item: i }], `${I.sec[c[1]] || ''} ${r[3] ? 's' + r[3] : ''} item gear${ammo}`);
      });
    }

    // Ships: shops first, DPS loadout as a second action
    const SH = window.SC_SHOPS, LO = window.SC_LOADOUT;
    // The DPS data names ships with the maker first ("Anvil Arrow"); the shops do not ("Arrow").
    const dpsName = new Map(((LO && LO.ships) || []).flatMap((s) => [[s.n, s.n], [s.n.replace(/^\S+\s+/, ''), s.n]]));
    const seen = new Set();
    if (SH) for (const s of SH.ships) {
      if (dpsName.has(s[0])) seen.add(dpsName.get(s[0]));
      const cheap = (s[8] || []).length ? Math.min(...s[8].map((x) => x[1])) : 0;
      add('Ship', s[0], `${s[1]} · ${s[3] || s[4] || ''}${s[7] ? ' · ' + s[7] + ' SCU' : ''}${cheap ? ' · from ' + fmt(cheap) + ' aUEC' : ''}`, ['go', 'shipyard', { ship: s[0] }], `${s[4]} ${s[2]} ${s[5]}`,
        dpsName.has(s[0]) ? [['DPS', ['go', 'dps', { ship: dpsName.get(s[0]) }]]] : []);
    }
    if (LO) for (const s of LO.ships) if (!seen.has(s.n)) add('Ship', s.n, `${s.m} · ${s.r || ''} · DPS loadout`, ['go', 'dps', { ship: s.n }], `${s.c || ''}`);
    // the Wikelo and Executive Hangar ships, with the parts they come with
    if (LO && window.Special) for (const s of Special.ships(LO)) add('Special ship', s.n, `${Special.where(s).join(' and ') || 'Wikelo'}${s.sp.b ? ` · ${s.sp.b} build` : ''} · parts, paint and DPS`, ['go', 'dps', { ship: s.n }], 'loadout special paint ship');

    // Commodities (Trade), with the matching ore and crafting material when there is one
    const T = window.SC_TRADE, M = window.SC_MINING;
    const ores = new Set(((M && M.ores) || []).map((o) => o.name));
    const mats = new Set(C ? C.blueprints.flatMap((b) => b[6].map((s) => s[2])) : []);
    if (T) for (const [id, c] of Object.entries(T.c)) {
      const base = c[0].replace(/\s*\((Ore|Raw)\)$/i, '');
      const alt = [];
      if (ores.has(base)) alt.push(['Mining', ['go', 'mining', { ore: base }]]);
      if (mats.has(base)) alt.push(['Crafting', ['go', 'crafting', { resource: base }]]);
      add('Commodity', c[0], `${c[2]} · ${c[1]}${c[3] & 1 ? ' · illegal' : ''}`, ['go', 'trade', { com: +id }], 'commodity trade price buy sell', alt);
    }
    // Crafting materials that aren't a commodity or an ore get their own hit (Crafting, Resources)
    const named = new Set([...(T ? Object.values(T.c).map((c) => c[0].replace(/\s*\((Ore|Raw)\)$/i, '')) : []), ...ores]);
    for (const m of mats) if (!named.has(m)) add('Resource', m, `Crafting material · ${C.blueprints.filter((b) => b[6].some((x) => x[2] === m)).length} blueprints`, ['go', 'crafting', { resource: m }], 'resource material crafting craft');
    // Ores and mining places
    if (M) {
      for (const o of M.ores) if (!T || !Object.values(T.c).some((c) => c[0].replace(/\s*\((Ore|Raw)\)$/i, '') === o.name)) add('Ore', o.name, 'Mining Survey', ['go', 'mining', { ore: o.name }], 'ore mining rock', mats.has(o.name) ? [['Crafting', ['go', 'crafting', { resource: o.name }]]] : []);
      const places = new Map();
      for (const o of M.ores) for (const [name, sys] of o.locs) {
        if (!places.has(name)) places.set(name, { sys, ores: [] });
        places.get(name).ores.push(o.name);
      }
      for (const [name, p] of places) add('Mining spot', name, `${p.sys} · ${p.ores.slice(0, 5).join(', ')}${p.ores.length > 5 ? '…' : ''}`, ['go', 'mining', { place: name }], p.ores.join(' '));
    }

    // Wikelo trades and the items they ask for
    const W = window.SC_WIKELO;
    if (W) {
      for (const t of W.trades) add('Wikelo trade', t.name, `${t.cat} · ${t.items.length} items · ${t.favors} favors`, ['go', 'wikelo', { trade: t.slug }], `${t.contract} ${t.reward} wikelo ${t.items.map(([k]) => (W.items[k] || {}).name).join(' ')}`);
      for (const [k, it] of Object.entries(W.items)) {
        const asks = W.trades.filter((t) => t.items.some(([x]) => x === k));
        if (!asks.length) continue;
        add('Wikelo item', it.name, `${[...it.how, ...it.where].slice(0, 3).join(' · ')}${asks.length ? ' · asked by ' + asks.length + ' trade' + (asks.length > 1 ? 's' : '') : ''}`, ['go', 'wikelo', { q: it.name }], `wikelo ${it.how.join(' ')} ${it.where.join(' ')}`);
      }
    }
    // Locations: every planet, moon and place (local time and day or night are shown live in the tab)
    const NV = window.SC_NAV;
    if (NV) {
      for (const b of NV.bodies) if (/Planet|Moon/.test(b.t)) add(b.t, b.n, `${b.sys}${b.parent && b.parent !== b.sys ? ' · orbits ' + b.parent : ''} · ${NV.places.filter((p) => p.b === b.n).length} places`, ['go', 'locations', { q: b.n }], `location planet moon ${b.des || ''}`);
      for (const p of NV.places) add('Location', p.n, `${p.t} · ${p.b}${p.b === p.sys ? '' : ' · ' + p.sys}`, ['go', 'locations', { place: p.n }], `location place ${p.t} ${p.b} ${p.sys}`);
    }
    return out;
  }

  // Missions change while the app runs, so they are added at query time.
  function live() {
    const evs = (window.App && App.S && App.S.events) || [];
    return evs.map((e) => ({ kind: 'Mission', name: e.name || 'Mission', sub: e.starts_at ? new Date(e.starts_at).toLocaleString() : '', go: ['go', 'countdown', { id: e.id }], alt: [], n: norm(e.name), c: norm(e.name).replace(/ /g, ''), t: norm(`${e.name} ${e.description || ''} ${e.location || ''} mission event`) }));
  }

  // One typo away ("cutless", "laranit", "hadamite"): edit distance up to 1, or 2 for long words.
  function near(a, b) {
    if (Math.abs(a.length - b.length) > 2 || a[0] !== b[0]) return false;
    const max = a.length >= 8 ? 2 : 1;
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      let low = i;
      for (let j = 1; j <= b.length; j++) {
        row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (row[j] < low) low = row[j];
      }
      if (low > max) return false;
      prev = row;
    }
    return prev[b.length] <= max;
  }

  // words: [[typed, alias or singular?], ...]; every word must match the name or the item's
  // text, exactly, as a prefix or (for longer words, when fuzzy) one typo away.
  // qs: the whole query with aliases swapped in ("quantanium" -> "quantainium").
  function score(it, words, q, qs, fuzzy) {
    if (it.n === q || it.n === qs) return 1000;
    // Typed without the spaces or dashes: "p4ar" for "P4-AR Rifle".
    const qc = q.replace(/ /g, '');
    if (qc.length >= 3 && it.c.startsWith(qc) && !it.n.startsWith(q)) return it.c === qc ? 900 : 400 - it.n.length * 0.05;
    const nameWords = it.n.split(' ');
    let s = 0;
    for (const alts of words) {
      let best = 0;
      for (const w of alts) {
        if (w.includes(' ')) {
          // A phrase ("grade a", "quantum drive") must appear as a whole.
          if ((' ' + it.n + ' ').includes(' ' + w + ' ')) best = Math.max(best, 30);
          else if ((' ' + it.t + ' ').includes(' ' + w + ' ')) best = Math.max(best, 12);
        } else if (nameWords.some((y) => y.startsWith(w))) best = Math.max(best, 30);
        else if ((' ' + it.t).includes(' ' + w)) best = Math.max(best, 12);
        // A model name typed without its dash: "s38" for "S-38", "p8sc" for "P8-SC".
        else if (w.length >= 3 && /\d/.test(w) && /[a-z]/.test(w) && squashed(nameWords, w)) best = Math.max(best, 30);
        else if (fuzzy && w.length >= 5 && nameWords.some((y) => near(w, y))) best = Math.max(best, 18);
      }
      if (!best) return 0;
      s += best;
    }
    for (const x of qs === q ? [q] : [qs, q]) {
      if (it.n.startsWith(x)) { s += 200; break; }
      if (it.n.includes(x)) { s += 120; break; }
    }
    if (it.kind === 'Page') s += 25;
    return s - it.n.length * 0.05;
  }

  function squashed(nameWords, w) {
    for (let i = 0; i < nameWords.length - 1; i++) {
      let s = nameWords[i];
      for (let j = i + 1; j < nameWords.length && s.length < w.length; j++) { s += nameWords[j]; if (s === w || (s.length > w.length && s.startsWith(w) && j > i)) return true; }
    }
    return false;
  }

  // "blacks" -> "black", "batteries" -> "battery", "boxes" -> "box".
  const singular = (w) => (w.length < 4 || /(ss|us|is)$/.test(w) ? null : /ies$/.test(w) ? w.slice(0, -3) + 'y' : /(x|ch|sh)es$/.test(w) ? w.slice(0, -2) : /s$/.test(w) ? w.slice(0, -1) : null);

  function query(text, limit = 40) {
    if (!IX) IX = build();
    const q = norm(text);
    if (!q) return [];
    // "grade a" / "size 3" read as one term; aliases and singulars are tried alongside the typed word.
    const raw = q.replace(/\bgrade ([a-d])\b/g, 'grade_$1').replace(/\bsize (\d+)\b/g, 's$1').split(' ');
    const words = raw.map((w) => (w.startsWith('grade_') ? ['grade ' + w.slice(6)] : [w, ALIAS[w], singular(w)].filter(Boolean)));
    const qs = raw.map((w) => ALIAS[w] || singular(w) || w).join(' ');
    const all = crewOff ? IX : [...live(), ...IX];
    const run = (fuzzy) => {
      const res = [];
      for (const it of all) {
        const s = score(it, words, q, qs, fuzzy);
        if (s > 0) res.push({ ...it, s });
      }
      return res;
    };
    // Typos only count when the words as typed find nothing.
    let res = run(false);
    if (!res.length) res = run(true);
    res.sort((a, b) => b.s - a.s || a.name.localeCompare(b.name));
    return res.slice(0, limit);
  }

  // Keep the best match on top, then gather each kind together in the order kinds first appear.
  function grouped(list) {
    const order = [], by = new Map();
    for (const r of list) { if (!by.has(r.kind)) { by.set(r.kind, []); order.push(r.kind); } by.get(r.kind).push(r); }
    return order.flatMap((k) => by.get(k).slice(0, 8));
  }

  // ---- The overlay ----
  function open(prefill = '') {
    if (box) { box.querySelector('input').focus(); return; }
    box = document.createElement('div');
    box.className = 'srch';
    box.innerHTML = `<div class="srch-panel" role="dialog" aria-label="Search">
        <div class="srch-bar">${UI.icons.search || ''}<input type="search" placeholder="Search or ask: “where do I sell laranite?”, “how do I craft a P4-AR?”, a ship, part, ore…" autocomplete="off" spellcheck="false"><kbd>Esc</kbd></div>
        <div class="srch-list"></div>
        <div class="srch-foot"><span><kbd>↑</kbd><kbd>↓</kbd> pick</span><span><kbd>Enter</kbd> open</span><span><kbd>${Keys.text('search')}</kbd> search from anywhere</span><span class="grow"></span><button class="srch-alt srch-askai" type="button">Ask the AI · ${Keys.text('chat')}</button></div>
      </div>`;
    document.body.appendChild(box);
    const input = box.querySelector('input');
    input.value = prefill;
    input.addEventListener('input', paint);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (e.key === 'Enter') { e.preventDefault(); if (cur < 0 && ans && ans.hit) run(ans.hit.go, true); else pick(results[cur]); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
    });
    box.addEventListener('mousedown', (e) => { if (e.target === box) close(); });
    box.querySelector('.srch-askai').addEventListener('click', () => {
      const q = input.value.trim();
      close();
      if (window.AIChat) AIChat.open(q);
    });
    box.querySelector('.srch-list').addEventListener('click', (e) => {
      const a = e.target.closest('[data-alt]');
      const r = e.target.closest('[data-i]');
      if (!r) return;
      if (+r.dataset.i < 0) { if (ans && ans.hit) run(ans.hit.go, true); return; }
      const it = results[+r.dataset.i];
      if (a) run(it.alt[+a.dataset.alt][1]); else pick(it);
    });
    box.querySelector('.srch-list').addEventListener('mousemove', (e) => {
      const r = e.target.closest('[data-i]');
      if (r && +r.dataset.i !== cur && (+r.dataset.i >= 0 || (ans && ans.hit))) { cur = +r.dataset.i; mark(); }
    });
    requestAnimationFrame(() => { box.classList.add('in'); input.focus(); });
    paint();
  }

  function close() {
    if (!box) return;
    const b = box; box = null;
    b.classList.remove('in');
    setTimeout(() => b.remove(), 160);
  }

  const ASKED = { buy: 'where to buy', sell: 'where to sell', mine: 'where to mine', craft: 'how to craft', specs: 'stats', wikelo: 'what Wikelo wants', about: 'tell me about', show: 'a look-up' };
  function paint() {
    const q = box.querySelector('input').value;
    // A question gets an answer card on top, written from the app's data (shared/assistant.js).
    ans = null;
    const token = ++asking;
    pending = !!(window.Assistant && Assistant.isQuestion(q));
    if (pending) {
      Assistant.ask(q).then((a) => {
        if (!box || token !== asking) return;
        ans = a; pending = false;
        if (a.hit) results = grouped(query(a.hit.name, 80));
        paintList(q);
        cur = a.hit ? -1 : 0;
        mark();
      }).catch(() => {});
    }
    results = grouped(query(q, 80));
    cur = 0;
    paintList(q);
  }

  function paintList(q) {
    const list = box.querySelector('.srch-list');
    const card = ans ? `<div class="srch-ans ${ans.hit ? '' : 'none'}" data-i="-1">${UI.icons.ai || ''}<div class="srch-ans-body"><div class="srch-ans-text">${ans.html}</div>
        <small>From the app's own data${ans.by === 'model' ? ' · the built-in AI read this as ' + ASKED[ans.intent] : ans.intent !== 'show' ? ' · read as ' + ASKED[ans.intent] : ''}</small></div>
        ${ans.hit ? '<button class="srch-alt" data-ans>Open</button>' : ''}</div>` : '';
    if (!q.trim()) { list.innerHTML = `<div class="srch-empty">Type a name or a few words. Try <b>laranite</b>, <b>s3 cooler grade a</b>, <b>cutlass</b>, <b>vanduul plating</b> or <b>exec hangar</b>.</div>`; return; }
    if (!results.length) { list.innerHTML = card || `<div class="srch-empty">${pending ? 'Looking through the app…' : `Nothing in the app matches “${esc(q)}”.`}</div>`; return; }
    let last = '';
    list.innerHTML = card + results.map((r, i) => {
      const head = r.kind !== last ? `<div class="srch-kind">${esc(r.kind)}</div>` : '';
      last = r.kind;
      return `${head}<div class="srch-row" data-i="${i}"><span class="srch-main"><b>${esc(r.name)}</b><small>${esc(r.sub)}</small></span>
        <span class="srch-alts">${r.alt.map(([label], j) => `<button class="srch-alt" data-alt="${j}">${esc(label)}</button>`).join('')}</span></div>`;
    }).join('');
    mark();
  }

  function move(d) {
    if (!results.length) return;
    const lo = ans && ans.hit ? -1 : 0, span = results.length - lo;
    cur = ((cur - lo + d + span) % span) + lo;
    mark(true);
  }

  function mark(scroll) {
    box.querySelectorAll('.srch-row, .srch-ans').forEach((r) => r.classList.toggle('on', +r.dataset.i === cur));
    if (scroll) { const r = box.querySelector('.srch-row.on, .srch-ans.on'); if (r) r.scrollIntoView({ block: 'nearest' }); }
  }

  function run(go, answer) {
    // In the helper the answer card goes on in the chat (onPick(null, question)).
    if (onPick && answer && box) { const q = box.querySelector('input').value; close(); onPick(null, q); return; }
    close();
    if (go && go[0] === 'go') App.go(go[1], go[2]);
  }
  // The in-game helper answers a picked result in its chat instead of opening a tab.
  let onPick = null;
  function pick(it) {
    if (!it) return;
    if (onPick) { close(); onPick(it); return; }
    run(it.go);
  }

  document.addEventListener('keydown', (e) => {
    if (Keys.hit(e, 'search')) { e.preventDefault(); box ? close() : open(); }
  });

  // Every name the app knows (ships, parts, ores, commodities, blueprints…), for voice to correct what it heard.
  const names = () => (IX || (IX = build())).map((x) => x.name);
  // Run fn with the crew's own missions left out of results (answers for Discord).
  const withoutCrew = async (fn) => { crewOff++; try { return await fn(); } finally { crewOff--; } };
  return { open, close, query, names, withoutCrew, rebuild: () => { IX = null; }, onPick: (fn) => { onPick = fn; }, isOpen: () => !!box };
})();
