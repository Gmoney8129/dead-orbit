// Locations: a travel guide to Stanton, Pyro and Nyx. Every planet, moon and place with
// its lore, what it has (refuel, repair, shops...), the local time and whether it's day or
// night there right now, a map of the system and of each body, your own coordinates,
// saved spots, a distance helper and "you are here" from the Game Log (desktop).
// Game link (desktop): your spot from the game's /showlocation, the game's own telemetry,
// and directions to any place shown over the game (the overlay, src/core/game-overlay.js).
// Data: shared/location-data.js (SC_NAV). Maths: locations/nav-time.js (NavTime).
Views.locations = (() => {
  const { esc } = UI;
  const N = window.NavTime;
  const D = () => window.SC_NAV || { systems: [], bodies: [], places: [] };
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch { return d; } };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

  const st = { sys: 'Stanton', body: '', q: '', kind: 'all', light: 'all', tool: 'places', layers: { lagrange: false }, qd: '', pv: { mode: 'map', shadow: 1, labels: true }, hide: [], ...load('nav.opt', {}) };
  const saveOpt = () => store('nav.opt', { sys: st.sys, body: st.body, kind: st.kind, light: st.light, tool: st.tool, layers: st.layers, qd: st.qd, pv: st.pv, hide: st.hide });
  let when = null; // a chosen moment for day and night (null = now)
  const T = () => when || Date.now();
  let spots = load('nav.spots', []); // [{ id, name, body, p: [x,y,z], place? }]
  const saveSpots = () => store('nav.spots', spots);
  const coords = { body: '', mode: 'll', lat: '', lon: '', alt: '0', x: '', y: '', z: '', name: '' };
  const route = { from: '', to: '' };
  let open = ''; // the place shown in detail
  let here = null; // { place, body, route } from the Game Log
  let root = null, timer = null, more = 0;
  // Game link: the game's telemetry and /showlocation (desktop app)
  const game = { status: null, frame: null, loc: null, target: null, listening: false, paintAt: 0 };
  const track = window.NavGuide ? NavGuide.tracker() : null;

  // Place kinds, grouped for the filter chips (and their colours on the maps).
  const KINDS = [
    ['all', 'All'],
    ['city', 'Cities', /^(City|Landing zone|Spaceport)$/],
    ['station', 'Stations', /station|Asteroid base|Prison/i],
    ['outpost', 'Outposts', /^(Outpost|Settlement|Depot|Distribution center|Scrapyard|Research outpost|Mining site|Farm|Outlaw cache)$/],
    ['bunker', 'Bunkers & bases', /bunker|Forward operating base|Emergency shelter|Planetary alignment|laser platform/i],
    ['other', 'Other', null],
  ];
  const kindOf = (p) => { for (const [k, , re] of KINDS) if (re && re.test(p.t)) return k; return 'other'; };
  const COLOR = { city: '#ffd166', station: '#5ad1ff', outpost: '#8cff9e', bunker: '#ff6b81', other: '#c39bff' };

  const bodiesOf = (sys) => D().bodies.filter((b) => b.sys === sys);
  const placesOf = (sys) => D().places.filter((p) => p.sys === sys);
  const sysInfo = (sys) => D().systems.find((s) => s.n === sys) || { n: sys, lore: '' };
  const bodyLine = (b) => { const x = N.body(b); if (!x) return ''; const par = x.t === 'Moon' ? N.body(x.parent) : null; return par ? `${esc(x.n)} · ${esc(par.n)}` : esc(x.n); };
  const pid = (p) => encodeURIComponent(p.n);

  // ---- time text ----
  const pad = (n) => String(n).padStart(2, '0');
  const span = (ms) => { const m = Math.max(0, Math.round(ms / 60e3)); return m >= 60 ? `${Math.floor(m / 60)}h ${pad(m % 60)}m` : `${m} min`; };
  const PHASE_CLASS = (ph) => (/night/i.test(ph) ? 'night' : /Dawn|Dusk/.test(ph) ? 'twi' : /rise|set|Evening/.test(ph) ? 'low' : /space/i.test(ph) ? 'space' : 'day');
  function timeCell(where, pos) {
    const a = N.at(where, T(), pos);
    if (!a || a.inSpace) { const pl = typeof where === 'string' ? N.place(where) : where, bb = pl && N.body(pl.b); return `<span class="nv-ph space">${a && a.noData && bb && /Planet|Moon/.test(bb.t) ? 'No day data' : 'In space'}</span>`; }
    const next = a.riseAt && a.setAt ? (a.riseAt < a.setAt ? `starrise in ${span(a.riseAt - T())}` : `starset in ${span(a.setAt - T())}`) : '';
    return `<b class="nv-clock">${N.clock(a.local)}</b><span class="nv-ph ${PHASE_CLASS(a.phase)}">${esc(a.phase)}</span>${next ? `<small>${next}</small>` : ''}`;
  }

  // ---- screen ----
  function render(el, params = {}) {
    root = el;
    if (params.q != null) { const p = N.place(params.q); if (p) { st.sys = p.sys; st.body = p.b; open = p.n; st.tool = 'places'; st.q = ''; } else { const b = N.body(params.q); if (b) { st.sys = b.sys; st.body = b.n; st.q = ''; } else st.q = String(params.q); } }
    if (params.tool) st.tool = params.tool;
    setTimeout(loadCrew, 0); // gold pins on the map (spots shared with the crew), cyan ones for where the crew is: fresh each visit
    if (params.place) { const p = N.place(params.place); if (p) { st.sys = p.sys; st.body = p.b; open = p.n; st.tool = 'places'; } }
    if (!D().systems.some((s) => s.n === st.sys)) st.sys = 'Stanton';
    more = 0;
    root.innerHTML = `
      <div class="nv">
        <div class="view-head">
          <div><h1>Locations</h1><div class="sub" id="nv-sub"></div></div>
          <span class="grow"></span>
          <div class="nv-here" id="nv-here"></div>
          <div class="mn-chips nv-sys">${D().systems.map((s) => `<button class="mn-chip ${s.n === st.sys ? 'on' : ''}" data-sys="${esc(s.n)}">${esc(s.n)}</button>`).join('')}</div>
          <input class="nv-q" id="nv-q" placeholder="Search places, planets, moons…" value="${esc(st.q)}" />
          ${window.DataSync ? DataSync.button('locations') : ''}
        </div>
        <div class="nv-body">
          <div class="nv-left scroll">
            <section class="panel nv-map-p" style="--i:0"><div class="panel-title">System map <span class="grow"></span><button class="mn-chip nv-sm ${st.layers.lagrange ? 'on' : ''}" data-layer="lagrange">Lagrange points</button></div><div id="nv-sysmap"></div><p class="hint" id="nv-syslore"></p></section>
            <section class="panel" style="--i:1" id="nv-bodyp"></section>
          </div>
          <div class="nv-right">
            <div class="mn-chips nv-tools">${[['places', 'Places'], ['coords', 'Coordinates'], ['saved', `Saved spots`], ['crew', 'Crew'], ['route', 'Distance'], ['game', 'Game link']].map(([k, l]) => `<button class="mn-chip ${st.tool === k ? 'on' : ''}" data-tool="${k}">${l}</button>`).join('')}</div>
            <div class="nv-tool scroll" id="nv-tool"></div>
          </div>
        </div>
        <p class="nv-credit">Positions, day lengths and places from the game files as collated by the Murphy Exploration Group (via VerseTime) and VerseGuide's planet data · services from UEX · lore from the Star Citizen Wiki · /showlocation and Game Telemetry as documented by VerseGuide (verseguide.com) · Nyx I settlements, Nyx stations and more places from the Star Citizen game files (Data.p4k) · planet surface maps by VerseGuide, rendered with PlanetFab from the game (4.10.2). Unofficial Star Citizen fan creation, not endorsed by or affiliated with the Cloud Imperium or Roberts Space Industries group of companies; game content and materials © Cloud Imperium Rights LLC.</p>
      </div>`;
    root.addEventListener('click', onClick);
    root.addEventListener('input', onInput);
    root.addEventListener('change', onInput);
    paintAll();
    clearInterval(timer);
    timer = setInterval(tick, 5000);
    findHere();
    listenGame();
  }

  function paintAll() { paintSub(); paintSysMap(); paintBody(); paintTool(); paintHere(); }

  function paintSub() {
    const s = root.querySelector('#nv-sub');
    if (s) s.textContent = `${st.sys} · ${placesOf(st.sys).length} places on ${((n) => `${n} planet${n === 1 ? '' : 's'} and moon${n === 1 ? '' : 's'}`)(bodiesOf(st.sys).filter((b) => /Planet|Moon/.test(b.t)).length)} · ${when ? 'day and night shown for ' + new Date(when).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'local times update live'}`;
    const l = root.querySelector('#nv-syslore');
    if (l) { const i = sysInfo(st.sys); l.textContent = (i.aff ? i.aff + '. ' : '') + (i.lore || ''); }
  }

  // ---- system map: the star in the middle, planets and moons where they sit (seen from above) ----
  function paintSysMap() {
    const box = root.querySelector('#nv-sysmap');
    if (!box) return;
    const star = bodiesOf(st.sys).find((b) => b.t === 'Star' && b.p);
    const all = bodiesOf(st.sys).filter((b) => b.p && b !== star && (st.layers.lagrange || !/Lagrange/.test(b.t)) && !/Jump/.test(b.t));
    const W = 520, H = 420, C = [W / 2, H / 2];
    if (!star || !all.length) {
      const list = bodiesOf(st.sys).filter((b) => b.t !== 'Star');
      box.innerHTML = `<p class="hint">No map data for ${esc(st.sys)} yet. Its planets, belts and places:</p><div class="mn-chips">${list.map((b) => `<button class="mn-chip ${st.body === b.n ? 'on' : ''}" data-body="${esc(b.n)}">${esc(b.n)}</button>`).join('')}</div>`;
      return;
    }
    // Planets are far apart and moons close in: square-root distances so both show.
    const planets = all.filter((b) => !/Moon/.test(b.t) && !(N.body(b.parent) && N.body(b.parent).t === 'Planet'));
    const maxD = Math.max(...planets.map((b) => Math.hypot(b.p[0] - star.p[0], b.p[1] - star.p[1])), 1);
    const R = Math.min(W, H) / 2 - 34;
    const posOf = new Map();
    const place = (b) => {
      if (posOf.has(b.n)) return posOf.get(b.n);
      const par = N.body(b.parent);
      let xy;
      if (b.t === 'Moon' && par && par.p) {
        const pp = place(par);
        const a = Math.atan2(b.p[1] - par.p[1], b.p[0] - par.p[0]);
        const sibs = all.filter((m) => m.t === 'Moon' && m.parent === b.parent).sort((m1, m2) => Math.hypot(m1.p[0] - par.p[0], m1.p[1] - par.p[1]) - Math.hypot(m2.p[0] - par.p[0], m2.p[1] - par.p[1]));
        const r = 16 + 9 * sibs.indexOf(b);
        xy = [pp[0] + Math.cos(a) * r, pp[1] - Math.sin(a) * r];
      } else {
        const dx = b.p[0] - star.p[0], dy = b.p[1] - star.p[1];
        const d = Math.sqrt(Math.hypot(dx, dy) / maxD) * R, a = Math.atan2(dy, dx);
        xy = [C[0] + Math.cos(a) * d, C[1] - Math.sin(a) * d];
      }
      posOf.set(b.n, xy);
      return xy;
    };
    const orbits = planets.filter((b) => b.t === 'Planet').map((b) => { const xy = place(b); return `<circle class="nv-orbit" cx="${C[0]}" cy="${C[1]}" r="${Math.hypot(xy[0] - C[0], xy[1] - C[1]).toFixed(1)}"/>`; }).join('');
    const dots = all.map((b) => {
      const [x, y] = place(b);
      const big = b.t === 'Planet', moon = b.t === 'Moon', lag = /Lagrange/.test(b.t);
      const col = b.col ? `rgb(${b.col.join(',')})` : big ? 'var(--accent)' : '#9fb3c8';
      const r = big ? 7 : moon ? 3.6 : 2;
      const n = placesOf(st.sys).filter((p) => p.b === b.n).length;
      return `<g class="nv-dot ${st.body === b.n ? 'on' : ''}" data-body="${esc(b.n)}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${col}"/>${st.body === b.n ? `<circle class="nv-sel" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r + 5}"/>` : ''}${big || (st.body === b.n) || (moon && st.body && (b.parent === st.body || N.body(st.body) && N.body(st.body).parent === b.parent)) ? `<text x="${(x + r + 4).toFixed(1)}" y="${(y + 4).toFixed(1)}">${esc(b.n)}</text>` : ''}<title>${esc(b.n)} · ${esc(b.t)}${n ? ` · ${n} places` : ''}${lag ? '' : b.day ? ` · ${b.day} h day` : ''}</title></g>`;
    }).join('');
    box.innerHTML = `<svg class="nv-svg" viewBox="0 0 ${W} ${H}"><circle cx="${C[0]}" cy="${C[1]}" r="11" class="nv-starc"/><text class="nv-starname" x="${C[0]}" y="${C[1] + 26}" text-anchor="middle">${esc(star.n)}</text>${orbits}${dots}</svg>`;
  }

  // ---- the chosen planet or moon: a map or globe with day and night, its places, lore and stats ----
  let pv = null, pick = null; // pick: what was clicked on the planet { place } or { lat, lon }
  function bodyPlaces(b) {
    const rank = Object.fromEntries(KINDS.map(([k], i) => [k, i]));
    const out = [];
    for (const p of placesOf(b.sys)) {
      if (p.b !== b.n || !p.p) continue;
      const ll = N.latLon(b, p.p), k = kindOf(p);
      if (N.offGround(p, b, ll) || st.hide.includes(k)) continue;
      out.push({ n: p.n, t: p.t, lat: ll.lat, lon: ll.lon, color: COLOR[k], rank: rank[k] });
    }
    if (!st.hide.includes('spots')) for (const s of spots) if (s.body === b.n && !s.place) { const ll = N.latLon(b, s.p); out.push({ n: s.name, t: 'Your spot', lat: ll.lat, lon: ll.lon, color: '#ffffff', rank: 9, spot: true }); }
    if (!st.hide.includes('spots')) for (const s of crew) if (s.body === b.n && !s.place && !(s.mine && spots.some((x) => x.body === s.body && x.name === s.name))) { const ll = N.latLon(b, s.p); out.push({ n: s.name, t: `Shared by ${s.fromName}`, lat: ll.lat, lon: ll.lon, color: '#ffd36b', rank: 9, spot: true }); }
    // crew members who sent an SOS, red and first
    for (const s of crewSos) { const w = s.text ? liveWhere(s) : null; if (!s.mine && w && !w.inSpace && w.body === b.n) out.push({ n: `🚨 ${s.fromName}`, t: `SOS · ${ago(s.created_at)}`, lat: w.lat, lon: w.lon, color: '#ff4d5e', rank: -2, spot: true, crew: true }); }
    // where crew members are (their shared /showlocation), cyan; your own shows as the "You" pin
    for (const s of crewLive) { const w = liveWhere(s); if (!s.mine && w && !w.inSpace && w.body === b.n) { const pp = pinOf(s.from); out.push({ n: `${pp.glyph} ${s.fromName}`, t: `Crew location · ${ago(s.updated_at)}`, lat: w.lat, lon: w.lon, color: pp.color, rank: -1, spot: true, crew: true }); } }
    return out;
  }
  function paintBody() {
    const el = root.querySelector('#nv-bodyp');
    if (!el) return;
    const b = N.body(st.body);
    el.classList.toggle('has', !!(b && b.sys === st.sys));
    if (pv) { pv.destroy(); pv = null; }
    if (!b || b.sys !== st.sys) { el.innerHTML = `<div class="panel-title">Planets and moons</div><p class="hint">Pick a planet or moon on the map to see it as a map or a globe with day and night, its places and lore. Click anywhere on it for that spot's local time.</p>`; return; }
    const here = placesOf(st.sys).filter((p) => p.b === b.n);
    const moons = bodiesOf(st.sys).filter((m) => m.t === 'Moon' && m.parent === b.n);
    const par = N.body(b.parent);
    const stats = [
      [b.t === 'Moon' ? 'Planetary moon' : b.r > 5000 ? 'Gas giant' : 'Planet', b.des || ''],
      b.hab != null ? [b.hab ? 'Habitable' : 'Uninhabitable', 'Star Citizen Wiki'] : null,
      par && par.t !== 'Star' ? ['Orbits', par.n] : null,
      b.r ? ['Radius', `${Math.round(b.r).toLocaleString()} km`] : null,
      b.day ? ['Length of day', `${b.day} h real time`] : b.r ? ['Length of day', 'doesn\'t turn'] : null,
      ['Places', here.length],
      moons.length ? ['Moons', moons.map((m) => m.n).join(', ')] : null,
    ].filter(Boolean);
    const view = b.r && b.q;
    el.innerHTML = `<div class="panel-title">${esc(b.n)}${b.des ? ` <small class="nv-des">${esc(b.des)}</small>` : ''} <span class="grow"></span>${moons.map((m) => `<button class="mn-chip nv-sm" data-body="${esc(m.n)}">${esc(m.n)}</button>`).join('')}${par && par.t === 'Planet' ? `<button class="mn-chip nv-sm" data-body="${esc(par.n)}">↑ ${esc(par.n)}</button>` : ''}</div>
      ${view ? '<div id="nv-pv"></div>' : '<p class="hint">No surface data for this one, so there is no map.</p>'}
      <div class="nv-stats">${stats.map(([k, v]) => `<div><b>${esc(String(k))}</b><small>${esc(String(v))}</small></div>`).join('')}</div>
      ${b.lore ? `<p class="nv-lore">${esc(b.lore)}</p>` : ''}`;
    if (!view) return;
    pv = PlanetView.mount(el.querySelector('#nv-pv'), {
      places: () => bodyPlaces(b),
      time: T,
      selected: () => open,
      onPick: (x) => { pick = x.place ? { place: x.place } : { lat: x.lat, lon: x.lon }; if (x.place && N.place(x.place)) { open = x.place; if (st.tool !== 'places') st.tool = 'places'; paintTool(); const row = root.querySelector(`[data-row="${CSS.escape(open)}"]`); if (row) row.scrollIntoView({ block: 'nearest' }); } paintSpot(); },
      onChange: (o) => { Object.assign(st.pv, o); saveOpt(); },
    });
    pv.set({ mode: st.pv.mode, shadow: st.pv.shadow, labels: st.pv.labels, me: meSpot() });
    pv.show(b);
    pv.top.innerHTML = pvBar();
    pick = null;
    const o = open && N.place(open);
    if (o && o.b === b.n && o.p) { const ll = N.latLon(b, o.p); if (!N.offGround(o, b, ll)) { pv.focus(ll.lat, ll.lon, false); pick = { place: o.n }; } }
    paintSpot();
  }
  const localInput = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  function pvBar() {
    const chip = (attr, v, cur, label) => `<button class="mn-chip nv-sm ${cur === v ? 'on' : ''}" data-${attr}="${v}">${label}</button>`;
    return `<div class="nv-pvbar">
        <div class="nv-seg">${chip('pvmode', 'map', st.pv.mode, '▭ Map')}${chip('pvmode', 'globe', st.pv.mode, '◍ Globe')}</div>
        <div class="nv-seg"><small>Shadow</small>${chip('pvshade', '0', String(st.pv.shadow), 'Off')}${chip('pvshade', '1', String(st.pv.shadow), 'Soft')}${chip('pvshade', '2', String(st.pv.shadow), 'Dark')}</div>
        <label class="nv-when ${when ? 'set' : ''}"><small>Day / night at</small><input type="datetime-local" data-when value="${localInput(T())}"/>${when ? '<button class="mn-chip nv-sm on" data-now>Back to now</button>' : ''}</label>
      </div>
      <div class="nv-layers">${KINDS.slice(1).map(([k, l]) => `<button class="nv-lay ${st.hide.includes(k) ? '' : 'on'}" data-hide="${k}"><i style="background:${COLOR[k]}"></i>${l}</button>`).join('')}<button class="nv-lay ${st.hide.includes('spots') ? '' : 'on'}" data-hide="spots"><i style="background:#fff"></i>My spots</button><span class="nv-lay sun"><i></i>Star overhead</span><span class="grow"></span><small class="hint">Drag to ${st.pv.mode === 'globe' ? 'turn' : 'move'} · scroll to zoom · click anywhere for its local time</small></div>`;
  }

  // What's at the spot clicked on the planet (or the place picked): local time, day or night, nearest places.
  function paintSpot() {
    if (!pv) return;
    const el = pv.bottom, b = N.body(st.body);
    if (!pick || !b) { el.innerHTML = ''; return; }
    const p = pick.place ? N.place(pick.place) : null;
    const pos = p ? p.p : N.fromLatLon(b, pick.lat, pick.lon, 0);
    const a = p ? N.at(p, T()) : N.at(b.n, T(), pos);
    const ll = N.latLon(b, pos);
    const near = N.nearest(b, pos, 5, (x) => !p || x.n !== p.n);
    const rows = [];
    if (a && a.riseAt) rows.push(['Next starrise', `${UI.fmt.time(a.riseAt)} your time · in ${span(a.riseAt - T())} · local ${N.clock(a.rise)}`], ['Next starset', `${UI.fmt.time(a.setAt)} your time · in ${span(a.setAt - T())} · local ${N.clock(a.set)}`], ['Daylight', `${Math.round(a.light * 60)} of every ${Math.round(b.day * 60)} min`]);
    rows.push(['Latitude, longitude', `${ll.lat.toFixed(3)}°, ${ll.lon.toFixed(3)}°`], ['x, y, z', pos.map((v) => v.toFixed(2)).join(', ') + ' km']);
    el.innerHTML = `<div class="nv-spot">
      <div class="nv-spot-h"><div><b>${p ? esc(p.n) : 'Spot on ' + esc(b.n)}</b><small>${p ? esc(p.t) + ' · ' : ''}${esc(b.n)}${when ? ` · at ${esc(new Date(when).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }))}` : ''}</small></div><button class="nv-x" data-spotclose title="Close">✕</button></div>
      <div class="nv-spot-b"><div class="nv-time big" data-spottime>${a && !a.inSpace ? `<b class="nv-clock">${N.clock(a.local)}</b><span class="nv-ph ${PHASE_CLASS(a.phase)}">${esc(a.phase)}</span>` : '<span class="nv-ph space">In space</span>'}</div>
      <div class="nv-kv">${rows.map(([k, v]) => `<small>${esc(k)}</small><span>${esc(v)}</span>`).join('')}</div></div>
      ${near.length ? `<div class="nv-near"><small>Nearest places</small>${near.map((x) => `<button class="mn-chip nv-sm" data-open="${esc(x.p.n)}">${esc(x.p.n)} · ${x.km < 10 ? x.km.toFixed(1) : Math.round(x.km)} km</button>`).join('')}</div>` : ''}
      <div class="nv-acts">${p ? '' : `<input data-spotname placeholder="Name this spot"/><button class="btn-secondary" data-savespot>Save spot</button>`}<button class="btn-secondary" data-spotcoords>Use as coordinates</button><button class="btn-secondary" data-navpick>Directions over the game</button>${p ? `<button class="btn-secondary" data-from="${esc(p.n)}">Distance from here</button>` : ''}</div>
    </div>`;
  }
  const paintFlat = () => { if (pv) pv.draw(); };

  // ---- right side ----
  function paintTool() {
    const el = root.querySelector('#nv-tool');
    if (!el) return;
    root.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === st.tool));
    if (st.tool === 'coords') el.innerHTML = coordsHtml();
    else if (st.tool === 'saved') el.innerHTML = savedHtml();
    else if (st.tool === 'crew') el.innerHTML = crewToolHtml();
    else if (st.tool === 'route') el.innerHTML = routeHtml();
    else if (st.tool === 'game') el.innerHTML = gameHtml();
    else el.innerHTML = placesHtml();
    if (st.tool === 'route') paintRoute();
    if (st.tool === 'coords') paintCoords();
    if (st.tool === 'game') { paintGameLive(); paintMfd(); }
  }

  function filtered() {
    const q = N.norm(st.q);
    let list = q ? D().places.filter((p) => N.norm(p.n).includes(q) || N.norm(p.b).includes(q) || N.norm(p.t).includes(q)) : placesOf(st.sys);
    if (!q && st.body) list = list.filter((p) => p.b === st.body || (N.body(p.b) && N.body(p.b).parent === st.body));
    if (st.kind !== 'all') list = list.filter((p) => kindOf(p) === st.kind);
    if (st.light !== 'all') list = list.filter((p) => { const a = N.at(p, T()); if (!a || a.inSpace) return false; return st.light === 'day' ? N.isDay(a) : !N.isDay(a); });
    // Cities first, then stations, outposts, bunkers; places without positions last.
    const rank = Object.fromEntries(KINDS.map(([k], i) => [k, i]));
    const key = (p) => [p.p ? 0 : 1, rank[kindOf(p)], p.b, p.n];
    return list.slice().sort((a, b) => { const x = key(a), y = key(b); for (let i = 0; i < 4; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return 0; });
  }

  function placesHtml() {
    const list = filtered();
    const shown = list.slice(0, 120 + more);
    const b = N.body(st.body);
    return `<div class="mn-chips">${KINDS.map(([k, l]) => `<button class="mn-chip nv-sm ${st.kind === k ? 'on' : ''}" data-kind="${k}">${l}</button>`).join('')}</div>
      <div class="mn-chips">${[['all', 'Any time'], ['day', 'Daytime now'], ['night', 'Night now']].map(([k, l]) => `<button class="mn-chip nv-sm ${st.light === k ? 'on' : ''}" data-light="${k}">${l}</button>`).join('')}
      ${st.body && !st.q ? `<span class="grow"></span><button class="mn-chip nv-sm on" data-body="">${esc(b ? b.n : st.body)} ✕</button>` : ''}</div>
      <div class="nv-count">${list.length} place${list.length === 1 ? '' : 's'}${st.q ? ` matching “${esc(st.q)}”` : st.body ? ` on and around ${esc(st.body)}` : ` in ${esc(st.sys)}`}</div>
      <div class="nv-list">${shown.map(rowHtml).join('') || '<p class="hint">Nothing matches.</p>'}</div>
      ${list.length > shown.length ? `<button class="btn-secondary nv-more" data-more>Show ${Math.min(120, list.length - shown.length)} more</button>` : ''}`;
  }

  function rowHtml(p) {
    const saved = spots.some((s) => s.place === p.n);
    const svc = N.services(p);
    return `<div class="nv-row ${open === p.n ? 'open' : ''}" data-row="${esc(p.n)}">
      <div class="nv-main" data-open="${esc(p.n)}">
        <i class="nv-k" style="background:${COLOR[kindOf(p)]}"></i>
        <div class="nv-name"><b>${esc(p.n)}</b><small>${esc(p.t)} · ${bodyLine(p.b)}${p.sys !== st.sys ? ` · ${esc(p.sys)}` : ''}</small></div>
        <div class="nv-time" data-time="${esc(p.n)}">${timeCell(p)}</div>
        <button class="nv-star ${saved ? 'on' : ''}" data-save="${esc(p.n)}" title="${saved ? 'Saved: click to remove' : 'Save this spot'}">★</button>
      </div>
      ${svc.length ? `<div class="nv-svc">${svc.map((s) => `<span>${esc(s)}</span>`).join('')}</div>` : ''}
      ${open === p.n ? detailHtml(p) : ''}
    </div>`;
  }

  function detailHtml(p) {
    const b = N.body(p.b);
    const a = N.at(p, T());
    const rows = [];
    if (a && a.lat != null) rows.push(['Latitude / longitude', `${a.lat.toFixed(3)}°, ${a.lon.toFixed(3)}°`], ['Height', `${a.alt >= 0 ? '' : '−'}${Math.abs(a.alt).toFixed(2)} km ${a.alt >= 0 ? 'above' : 'below'} the surface`]);
    if (p.p) rows.push(['Position on ' + (b ? b.n : p.b), `x ${p.p[0]}, y ${p.p[1]}, z ${p.p[2]} km`]);
    if (a && a.riseAt) rows.push(['Next starrise', `${UI.fmt.time(a.riseAt)} your time (in ${span(a.riseAt - T())}) · local ${N.clock(a.rise)}`], ['Next starset', `${UI.fmt.time(a.setAt)} your time (in ${span(a.setAt - T())}) · local ${N.clock(a.set)}`], ['Daylight', `${(a.light * 60).toFixed(0)} min of each ${Math.round(b.day * 60)} min day`]);
    if (p.in) rows.push(['Inside', p.in]);
    rows.push(['Quantum marker', p.qt || /Q/.test(p.s || '') ? 'Yes' : 'Not listed']);
    const near = p.p && b && b.r ? N.nearest(b, p.p, 6, (x) => x.n !== p.n) : [];
    return `<div class="nv-detail">
      <div class="nv-kv">${rows.map(([k, v]) => `<small>${esc(k)}</small><span>${esc(String(v))}</span>`).join('')}</div>
      ${near.length ? `<div class="nv-near"><small>Nearest places</small>${near.map((x) => `<button class="mn-chip nv-sm" data-open="${esc(x.p.n)}">${esc(x.p.n)} · ${x.km < 10 ? x.km.toFixed(1) : Math.round(x.km)} km</button>`).join('')}</div>` : ''}
      <div class="nv-acts">
        <button class="btn-secondary" data-from="${esc(p.n)}">Distance from here</button>
        <button class="btn-secondary" data-to="${esc(p.n)}">Distance to here</button>
        ${p.p && b && b.r ? `<button class="btn-secondary" data-usecoords="${esc(p.n)}">Use as coordinates</button>` : ''}
        ${navable(p) ? `<button class="btn-secondary" data-navto="${esc(p.n)}">Directions over the game</button>` : ''}
        <button class="btn-secondary" data-find="${esc(p.n)}">Shops here (Find It)</button>
        ${p.wiki ? `<button class="btn-secondary" data-url="${esc(p.wiki)}">Wiki page</button>` : ''}
      </div></div>`;
  }

  // ---- your own coordinates ----
  function coordsHtml() {
    const surf = D().bodies.filter((b) => b.r && b.q && b.sys === st.sys && /Planet|Moon/.test(b.t));
    if (!coords.body || !surf.some((b) => b.n === coords.body)) coords.body = (surf.find((b) => b.n === st.body) || surf[0] || {}).n || '';
    const f = (k, l, ph) => `<label><small>${l}</small><input data-c="${k}" value="${esc(coords[k])}" placeholder="${ph}" inputmode="decimal"/></label>`;
    return `<p class="hint">Type a spot on a planet or moon (from the in-game <b>r_displayinfo</b> or a friend's coordinates) to see its local time, day and night, and the nearest places.</p>
      <div class="nv-form">
        <label><small>Planet or moon</small><select data-c="body">${surf.map((b) => `<option ${b.n === coords.body ? 'selected' : ''}>${esc(b.n)}</option>`).join('')}</select></label>
        <div class="mn-chips">${[['ll', 'Latitude / longitude'], ['xyz', 'x, y, z (km)']].map(([k, l]) => `<button class="mn-chip nv-sm ${coords.mode === k ? 'on' : ''}" data-cmode="${k}">${l}</button>`).join('')}</div>
        ${coords.mode === 'll' ? `<div class="nv-3">${f('lat', 'Latitude °', '-90 to 90')}${f('lon', 'Longitude °', '-180 to 180')}${f('alt', 'Height km', '0')}</div>` : `<div class="nv-3">${f('x', 'x km', '0.0')}${f('y', 'y km', '0.0')}${f('z', 'z km', '0.0')}</div>`}
      </div>
      <div id="nv-cres"></div>`;
  }
  function coordPos() {
    const b = N.body(coords.body);
    if (!b) return null;
    if (coords.mode === 'll') {
      const lat = parseFloat(coords.lat), lon = parseFloat(coords.lon), alt = parseFloat(coords.alt) || 0;
      if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 360) return null;
      return N.fromLatLon(b, lat, lon > 180 ? lon - 360 : lon, alt);
    }
    const v = [coords.x, coords.y, coords.z].map(parseFloat);
    return v.every(isFinite) ? v : null;
  }
  function paintCoords() {
    const el = root.querySelector('#nv-cres');
    if (!el) return;
    const pos = coordPos(), b = N.body(coords.body);
    if (!pos || !b) { el.innerHTML = '<p class="hint">Enter the numbers above.</p>'; return; }
    const ll = N.latLon(b, pos);
    const near = N.nearest(b, pos, 6);
    el.innerHTML = `<div class="nv-cbox"><div class="nv-time big" data-ctime>${timeCell(b.n, pos)}</div>
      <div class="nv-kv"><small>Latitude / longitude</small><span>${ll.lat.toFixed(3)}°, ${ll.lon.toFixed(3)}°</span><small>x, y, z</small><span>${pos.map((v) => v.toFixed(3)).join(', ')} km</span><small>Height</small><span>${ll.alt.toFixed(2)} km</span></div>
      ${near.length ? `<div class="nv-near"><small>Nearest places</small>${near.map((x) => `<button class="mn-chip nv-sm" data-open="${esc(x.p.n)}">${esc(x.p.n)} · ${x.km < 10 ? x.km.toFixed(1) : Math.round(x.km)} km</button>`).join('')}</div>` : ''}
      <div class="nv-acts"><input data-c="name" placeholder="Name this spot" value="${esc(coords.name)}"/><button class="btn-secondary" data-savecoords>Save spot</button></div></div>`;
  }

  // ---- saved spots ----
  // ---- spots shared with the crew (src/logic/shares): everyone sees them, under Saved spots and on the map ----
  let crew = [], crewCan = false, crewLoaded = false;
  // where crew members are: their shared /showlocation (kind "live"), and whether you share yours
  let crewLive = [], liveOn = false, liveAuto = false;
  // SOS calls and directions the crew leaders sent (src/logic/shares), and your own settings for them
  let crewSos = [], crewRoutes = [], sosOn = false, follow = true, canLead = false;
  const LIVE_COLOR = '#6be3ff';
  // each person's own map pin (Settings › Your Profile Card)
  const pinOf = (uid) => (window.ProfileUI ? ProfileUI.pin(uid) : { glyph: '●', color: LIVE_COLOR });
  const liveCache = new Map();
  // placed from the raw line at the time it was typed (planets turn, so the line alone isn't enough)
  function liveWhere(s) {
    const k = s.id + '|' + s.at;
    if (!liveCache.has(k)) { let w = null; try { w = N.fromGame(s.text, s.at, s.system || undefined); } catch {} liveCache.set(k, w); }
    return liveCache.get(k);
  }
  async function loadCrew() {
    try {
      const r = await App.call('shares.list');
      crew = (r.list || []).filter((x) => x.kind === 'spot');
      // the newest one per person (an old one can linger from another PC)
      const seen = new Set();
      crewSos = (r.list || []).filter((x) => x.kind === 'sos');
      crewRoutes = (r.list || []).filter((x) => x.kind === 'route');
      crewLive = (r.list || []).filter((x) => x.kind === 'live').sort((a, b) => b.updated_at - a.updated_at).filter((x) => !seen.has(x.from) && seen.add(x.from)).sort((a, b) => (b.mine - a.mine) || (b.updated_at - a.updated_at));
      crewCan = !!r.canShare;
    } catch { crew = []; crewLive = []; }
    try { const ls = await App.call('shares.liveStatus'); liveOn = !!ls.on; liveAuto = !!ls.auto; sosOn = !!ls.sos; follow = ls.follow !== false; canLead = !!ls.canLead; } catch { liveOn = false; }
    crewLoaded = true;
    if (!root || !root.isConnected) return;
    paintFlat();
    paintHere();
    if (st.tool === 'saved' || st.tool === 'crew') paintTool();
  }
  // a crew location: the place it's on or near, and where directions can take you
  function liveTarget(s) {
    const w = liveWhere(s);
    if (!w) return null;
    if (w.inSpace) { const p = w.near && N.place(w.near.name); return p && navable(p) ? { name: p.n, body: p.b, sys: p.sys, p: p.p } : null; }
    const b = N.body(w.body);
    return b ? { name: `${s.fromName}'s location`, body: b.n, sys: b.sys, p: N.fromLatLon(b, w.lat, w.lon, 0) } : null;
  }
  function liveRow(s) {
    const w = liveWhere(s), who = s.mine ? 'You' : s.fromName;
    const where = !w ? 'Spot not on our maps' : w.inSpace ? `In space${w.near ? ` · ${esc(fmtKm(w.near.km))} from ${esc(w.near.name)}` : ''}` : `${bodyLine(w.body)} · ${w.lat.toFixed(2)}°, ${w.lon.toFixed(2)}°${w.onGround ? '' : ` · ${esc(fmtKm(w.alt))} up`}`;
    const b = w && !w.inSpace ? N.body(w.body) : null;
    const go = !s.mine && desktop() && liveTarget(s);
    return `<div class="nv-row nv-crewrow"><div class="nv-main" ${b || (w && w.inSpace && w.near && N.place(w.near.name)) ? `data-livemap="${esc(s.id)}" title="Show it on the map"` : ''}>
      <i class="nv-k" style="background:${pinOf(s.from).color}"></i>
      <div class="nv-name"><b>📍 ${esc(who)}</b><small>${where} · ${ago(s.updated_at)}${s.est ? ' · <span title="Moved on from their last /showlocation by Game Telemetry, updated every 30 s">tracking</span>' : ''}</small></div>
      <div class="nv-time">${b ? timeCell(b.n, N.fromLatLon(b, w.lat, w.lon, 0)) : timeCell(w && w.near ? w.near.name : '')}</div>
      ${go ? `<button class="nv-star" data-livego="${esc(s.id)}" title="Directions to ${esc(who)} over the game${w.inSpace ? ` (to ${esc(w.near.name)}, the nearest marker)` : ''}">➤</button>` : ''}
      ${b && !s.mine ? `<button class="nv-star" data-livesave="${esc(s.id)}" title="Save this spot to my spots">★</button>` : ''}
      ${s.canRemove ? `<button class="nv-star on" data-unshare="${esc(s.id)}" title="${s.mine ? 'Stop sharing my location' : 'Take it down'}">✕</button>` : ''}</div></div>`;
  }
  // the Crew card over the game (the overlay): on or off, with its in-game key
  function overlayCrewChip() {
    if (!App.S.boot || !['win32', 'linux'].includes(App.S.boot.platform)) return '';
    const o = (game.status && game.status.overlay && game.status.overlay.prefs) || {}, on = (o.cards || {}).crew !== false;
    const key = ((o.cardKeys || {}).crew || '').replace('Control', 'Ctrl');
    return `<div style="margin-top:10px"><button class="mn-chip ${on ? 'on' : ''}" data-ocard="crew" title="The Crew card over the game: who is sharing, how far and which way${key ? ` (in game: ${esc(key)})` : ''}">${on ? '✓ ' : ''}Show crew locations over the game${key ? ` <small>${esc(key)}</small>` : ''}</button></div>`;
  }
  // an SOS: who, where (with directions there), and the ✕ for the sender ("I'm OK") or a moderator
  function sosRow(s) {
    const w = s.text ? liveWhere(s) : null, who = s.mine ? 'You' : s.fromName;
    const where = !s.text ? 'no /showlocation yet: ask where they are' : !w ? 'spot not on our maps' : w.inSpace ? `in space${w.near ? ` · ${esc(fmtKm(w.near.km))} from ${esc(w.near.name)}` : ''}` : `${bodyLine(w.body)} · ${w.lat.toFixed(2)}°, ${w.lon.toFixed(2)}°`;
    const go = !s.mine && desktop() && s.text && liveTarget(s);
    return `<div class="nv-row nv-crewrow nv-sos"><div class="nv-main" ${w && (!w.inSpace || (w.near && N.place(w.near.name))) ? `data-sosmap="${esc(s.id)}" title="Show it on the map"` : ''}>
      <i class="nv-k" style="background:#ff4d5e"></i>
      <div class="nv-name"><b>🚨 ${esc(who)} ${s.mine ? 'sent an SOS' : 'needs help'}</b><small>${where} · ${ago(s.created_at)}${s.note ? ' · ' + esc(s.note) : ''}</small></div>
      ${go ? `<button class="nv-star" data-sosgo="${esc(s.id)}" title="Directions to ${esc(who)} over the game">➤</button>` : ''}
      ${s.canRemove ? `<button class="nv-star on" data-unshare="${esc(s.id)}" title="${s.mine ? "I'm OK: cancel my SOS" : 'Take it down'}">✕</button>` : ''}</div></div>`;
  }
  function routeRow(s) {
    return `<div class="nv-row nv-crewrow"><div class="nv-main">
      <i class="nv-k" style="background:#ffb547"></i>
      <div class="nv-name"><b>📢 ${esc(s.name)}</b><small>${s.mine ? 'You sent it' : 'From ' + esc(s.fromName)} · ${bodyLine(s.body)} · ${ago(s.created_at)}</small></div>
      ${desktop() ? `<button class="nv-star" data-routego="${esc(s.id)}" title="Use these directions over the game">➤</button>` : ''}
      ${s.canRemove ? `<button class="nv-star on" data-unshare="${esc(s.id)}" title="${s.mine ? 'Take my directions down' : 'Take it down'}">✕</button>` : ''}</div></div>`;
  }
  function sosHtml() {
    const box = crewCan ? `<div class="nv-cbox nv-sosbox"><b>Need help?</b>
      <p class="hint">${sosOn ? 'Your SOS is out: the crew sees where you are and gets directions to you. Cancel it when you’re safe.' : 'Sends the crew an SOS with where you are (your last /showlocation, moved on by Game Telemetry). It pops up for everyone, over the game too, for 30 minutes.'}${desktop() && ['win32', 'linux'].includes(App.S.boot.platform) ? ` In game: <b>${esc(((((game.status || {}).overlay || {}).prefs || {}).cardKeys || {}).sos ? (((game.status.overlay.prefs.cardKeys.sos))).replace('Control', 'Ctrl') : 'Ctrl+Shift+H')}</b>, again to cancel.` : ''}</p>
      <button class="${sosOn ? 'btn-secondary' : 'btn-danger'}" data-sos="${sosOn ? 0 : 1}">${sosOn ? "✓ I'm OK: cancel my SOS" : '🚨 Send SOS'}</button></div>` : '';
    return `${box}${crewSos.length ? `<div class="nv-list">${crewSos.map(sosRow).join('')}</div>` : ''}`;
  }
  function routesHtml() {
    const lead = canLead && desktop() && game.target ? `<button class="mn-chip nv-sm" data-routesend title="Everyone in the crew who follows crew directions gets these over the game">📢 Send my directions (${esc(game.target.name)}) to the crew</button>` : canLead ? '<p class="hint">Set directions to a place (➤), then send them to the whole crew from here or the 📢 chip at the top.</p>' : '';
    return `<div class="nv-crew"><div class="label">Crew directions <small>a Squad Leader or higher sends everyone the same destination</small></div>
      ${crewRoutes.length ? `<div class="nv-list">${crewRoutes.map(routeRow).join('')}</div>` : '<p class="hint">No directions sent to the crew right now.</p>'}
      <div class="mn-chips" style="margin-top:6px">${desktop() ? `<button class="mn-chip nv-sm ${follow ? 'on' : ''}" data-follow="${follow ? 0 : 1}" title="When a crew leader sends directions, they replace yours over the game">${follow ? '✓ ' : ''}Follow crew directions</button>` : ''}${lead}</div></div>`;
  }
  function crewToolHtml() {
    if (!crewLoaded) { loadCrew(); return '<p class="hint">Loading the crew…</p>'; }
    const mine = crewLive.find((s) => s.mine);
    const box = !desktop() ? '<p class="hint">Sharing your own location needs the Dead Orbit desktop app: it reads /showlocation from the game. You can see where the crew is here and on the map.</p>'
      : !crewCan ? '<p class="hint">Sign in to the crew to share your location.</p>'
      : `<div class="nv-cbox"><b>Share my location</b>
        <p class="hint">While it's on, every time you type <b>/showlocation</b> in the game chat, the crew sees where you are here and as a cyan pin on the map, and can get directions to you. Your spot stays as it was until your next /showlocation, and stops showing 6 hours after the last one.</p>
        <button class="mn-chip ${liveOn ? 'on' : ''}" data-liveshare="${liveOn ? 0 : 1}">${liveOn ? '📡 Sharing my location: on' : '📡 Share my location'}</button>
        ${liveOn ? (mine ? ` <small>Last sent ${ago(mine.updated_at)}. Type /showlocation to send it again.</small>` : ' <small>Type /showlocation in the game chat to send it.</small>') : ''}
        <div style="margin-top:10px"><button class="mn-chip ${liveAuto ? 'on' : ''}" data-liveauto="${liveAuto ? 0 : 1}" title="Between your /showlocation fixes, Dead Orbit follows your ship with Game Telemetry (speed and heading) and sends the crew where you are every 30 seconds">${liveAuto ? '✓ ' : ''}🛰 Keep it updated every 30 s while I fly</button>
        <p class="hint" style="margin:6px 0 0">Needs <b>Game Telemetry</b> on (Game link) and one /showlocation to start from. Works on planets and moons; in space and on foot it waits for your next /showlocation, which also corrects it.${game.status && game.status.state === 'connected' ? '' : ' <b>Game Telemetry isn’t connected right now.</b>'}</p></div>
        ${overlayCrewChip()}</div>`;
    const others = crewLive.filter((s) => !s.mine);
    return `${sosHtml()}${box}<div class="nv-crew"><div class="label">Crew locations <small>from their /showlocation · cyan pins on the map · ➤ for directions</small></div>
      ${crewLive.length ? `<div class="nv-list">${crewLive.map(liveRow).join('')}</div>` : ''}
      ${others.length ? '' : '<p class="hint">Nobody else in the crew is sharing their location right now.</p>'}</div>${routesHtml()}${crewHtml()}`;
  }
  window.addEventListener('crew-share', () => { if (root && root.isConnected) loadCrew(); else crewLoaded = false; });
  const ago = (t) => { const m = Math.round((Date.now() - t) / 60e3); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric' }); };
  function crewHtml() {
    if (!crewLoaded) { loadCrew(); return ''; }
    const navOk = (s) => (s.place ? N.place(s.place) && navable(N.place(s.place)) : s.p && N.body(s.body));
    return `<div class="nv-crew"><div class="label">Shared with the crew <small>spots anyone in the crew shared · gold pins on the map</small></div>
      ${crew.length ? `<div class="nv-list">${crew.map((s) => { const p = s.place ? N.place(s.place) : null; return `<div class="nv-row nv-crewrow"><div class="nv-main" ${p ? `data-open="${esc(p.n)}"` : ''}>
        <i class="nv-k" style="background:#ffd36b"></i>
        <div class="nv-name"><b>${esc(s.name)}</b><small>${esc(s.mine ? 'You' : s.fromName)} · ${ago(s.created_at)} · ${bodyLine(s.body)}${s.note ? ' · ' + esc(s.note) : ''}</small></div>
        <div class="nv-time">${p ? timeCell(p) : N.body(s.body) ? timeCell(s.body, s.p) : ''}</div>
        ${navOk(s) ? `<button class="nv-star" data-navshare="${esc(s.id)}" title="Directions over the game">➤</button>` : ''}
        ${spots.some((x) => x.share === s.id || (x.body === s.body && x.name === s.name)) ? '' : `<button class="nv-star" data-saveshare="${esc(s.id)}" title="Save it to my spots">★</button>`}
        ${s.canRemove ? `<button class="nv-star on" data-unshare="${esc(s.id)}" title="${s.mine ? 'Stop sharing' : 'Take it down'}">✕</button>` : ''}</div></div>`; }).join('')}</div>`
        : '<p class="hint">Nothing shared yet. Press <b>⇪</b> on one of your saved spots to share it with everyone in the crew.</p>'}</div>`;
  }
  function savedHtml() {
    if (!spots.length) return '<p class="hint">Star a place (★) or save your own coordinates to keep them here, with their local time and day or night.</p>' + crewHtml();
    return `<div class="nv-list">${spots.map((s) => {
      const p = s.place ? N.place(s.place) : null;
      return `<div class="nv-row"><div class="nv-main" ${p ? `data-open="${esc(p.n)}"` : ''}>
        <i class="nv-k" style="background:${p ? COLOR[kindOf(p)] : '#fff'}"></i>
        <div class="nv-name"><b>${esc(s.name)}</b><small>${p ? esc(p.t) + ' · ' : 'Your spot · '}${bodyLine(s.body)}</small></div>
        <div class="nv-time" data-stime="${esc(s.id)}">${p ? timeCell(p) : timeCell(s.body, s.p)}</div>
        ${(p ? navable(p) : s.p && N.body(s.body)) ? `<button class="nv-star" data-navspot="${esc(s.id)}" title="Directions over the game">➤</button>` : ''}
        ${crewCan && s.p && s.body ? `<button class="nv-star" data-sharespot="${esc(s.id)}" title="Share with the crew">⇪</button>` : ''}
        <button class="nv-star on" data-unsave="${esc(s.id)}" title="Remove">✕</button></div></div>`;
    }).join('')}</div>${crewHtml()}`;
  }

  // ---- distance between two places ----
  function qdList() {
    const L = window.SC_LOADOUT;
    if (!L) return [];
    return L.items.filter((i) => i.k === 'qd' && i.x && i.x.v).map((i) => ({ n: i.n, v: i.x.v, s: i.s })).sort((a, b) => a.s - b.s || a.n.localeCompare(b.n));
  }
  function routeHtml() {
    const names = D().places.map((p) => p.n);
    const qds = qdList();
    return `<p class="hint">How far apart two places are: around the surface when they're on the same planet or moon, otherwise between the two bodies (they don't move in the game).</p>
      <datalist id="nv-names">${names.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
      <div class="nv-form">
        <label><small>From</small><input list="nv-names" data-r="from" value="${esc(route.from)}" placeholder="e.g. Lorville"/></label>
        <label><small>To</small><input list="nv-names" data-r="to" value="${esc(route.to)}" placeholder="e.g. Port Tressler"/></label>
        ${qds.length ? `<label><small>Quantum drive (for the travel time)</small><select data-r="qd"><option value="">Choose…</option>${qds.map((q) => `<option ${q.n === st.qd ? 'selected' : ''}>${esc(q.n)}</option>`).join('')}</select></label>` : ''}
      </div><div id="nv-rres"></div>`;
  }
  const km = (v) => (v >= 1e6 ? `${(v / 1e6).toFixed(2)} Gm` : v >= 1e3 ? `${Math.round(v).toLocaleString()} km` : `${v.toFixed(1)} km`);
  function paintRoute() {
    const el = root.querySelector('#nv-rres');
    if (!el) return;
    const a = N.place(route.from), b = N.place(route.to);
    if (!a || !b) { el.innerHTML = route.from || route.to ? '<p class="hint">Pick both places from the list.</p>' : ''; return; }
    const d = N.between(a, b);
    if (!d || d.km == null) { el.innerHTML = `<p class="hint">${d && d.otherSystem ? `They're in different systems (${esc(a.sys)} and ${esc(b.sys)}): go through the jump point.` : 'No position data for one of them.'}</p>`; return; }
    const qd = qdList().find((q) => q.n === st.qd);
    const tt = qd && !d.surface ? d.km / (qd.v * 1000) + (qd.sp || 0) : null; // v is in thousands of km/s; sp = spool seconds
    const ends = new Set([a.b, b.b]);
    const near = (p) => { const x = N.body(p.b); return ends.has(p.b) || (x && ends.has(x.parent)); }; // on either body, or its moons and Lagrange points
    const fuelStops = D().places.filter((p) => p.sys === a.sys && /F/.test(p.s || '') && near(p)).slice(0, 8);
    el.innerHTML = `<div class="nv-cbox"><div class="nv-dist">${km(d.km)}</div><p class="hint">${d.surface ? `Around the surface of ${esc(a.b)}.` : `Between ${esc(a.b)} and ${esc(b.b)}, centre to centre.`}${tt ? ` About <b>${tt < 60 ? Math.round(tt) + ' s' : span(tt * 1000)}</b> at full speed with the ${esc(qd.n)} (speeding up and slowing down add a little).` : ''}</p>
      <div class="nv-kv"><small>${esc(a.n)}</small><span data-time="${esc(a.n)}">${timeCell(a)}</span><small>${esc(b.n)}</small><span data-time="${esc(b.n)}">${timeCell(b)}</span></div>
      ${fuelStops.length ? `<div class="nv-near"><small>Refuel on the way</small>${fuelStops.map((p) => `<button class="mn-chip nv-sm" data-open="${esc(p.n)}">${esc(p.n)}</button>`).join('')}</div>` : ''}</div>`;
  }

  // ---- you are here (desktop: the Game Log's last jurisdiction and quantum route) ----
  const JUR = { 'hurston dynamics': 'Hurston', 'crusader industries': 'Crusader', arccorp: 'ArcCorp', microtech: 'microTech', 'microtech corporation': 'microTech' };
  function findHere() {
    if (!App.S.boot || App.S.boot.platform === 'web') return;
    App.call('gamelog.status').then((s) => {
      const sum = (s && s.summary) || {};
      const jur = String(sum.place || '').trim();
      const body = JUR[jur.toLowerCase()] || (N.body(jur) ? N.body(jur).n : '');
      here = jur || body ? { jur, body } : null;
      paintHere();
    }).catch(() => {});
  }
  function paintHere() {
    const el = root && root.querySelector('#nv-here');
    if (!el) return;
    // your /showlocation spot comes first: it says exactly where you are
    const me = meSpot(), sp = game.loc;
    if (me) {
      let ph = '';
      try { const a = N.at(me.body, Date.now(), N.fromLatLon(me.body, me.lat, me.lon, 0)); ph = a && !a.inSpace && a.phase ? ' · ' + a.phase : ''; } catch {}
      el.innerHTML = `<button class="mn-chip nv-sm on nv-me" data-gme title="From /showlocation${track && track.moved > 0.05 ? ', moved on as you fly' : ''}. Click to show it on the map.">📍 You: <b>${esc(me.body)}</b> · ${me.lat.toFixed(3)}°, ${me.lon.toFixed(3)}°${esc(ph)}</button><button class="mn-chip nv-sm" data-gsave title="Save where you are to Saved spots (in game: Ctrl+Shift+B)">★ Bookmark</button>${shareChip()}${navChip()}`;
      return;
    }
    if (sp && sp.inSpace) { el.innerHTML = `<span class="mn-chip nv-sm on nv-me" title="From /showlocation">📍 You: in space${sp.near ? ' · ' + esc(fmtKm(sp.near.km)) + ' from ' + esc(sp.near.name) : ''}</span>${shareChip()}${navChip()}`; return; }
    el.innerHTML = (here ? `<button class="mn-chip nv-sm" data-here title="From the Star Citizen Game Log">📍 ${esc(here.body || here.jur)}${here.body && here.jur && here.body !== here.jur ? ` <small>(${esc(here.jur)})</small>` : ''}</button>` : '') + navChip();
  }

  // share your location with the crew (Locations › Crew), next to the "You" chip
  // directions on: say where to, with a ✕ to clear them (also Ctrl+Shift+X in game, and they clear by themselves a minute after you arrive)
  const navChip = () => {
    const t = desktop() && game.target;
    if (!t) return '';
    const k = (((game.status || {}).overlay || {}).prefs || {}).cardKeys || {};
    const key = (k.clear || '').replace('Control', 'Ctrl');
    return `<span class="mn-chip nv-sm on nv-navchip" title="Directions over the game">➤ ${esc(t.name)}</span>${canLead ? '<button class="mn-chip nv-sm" data-routesend title="Send these directions to the whole crew">📢 Send to crew</button>' : ''}<button class="mn-chip nv-sm" data-navclear title="Clear directions${key ? ` (in game: ${esc(key)})` : ''}">✕ Clear directions</button>`;
  };
  const sosChip = () => { const n = crewSos.filter((x) => !x.mine).length; return n ? `<button class="mn-chip nv-sm nv-soschip" data-tool="crew" title="Open Locations › Crew">🚨 ${n === 1 ? esc(crewSos.find((x) => !x.mine).fromName) + ' needs help' : n + ' SOS calls'}</button>` : ''; };
  const shareChip = () => sosChip() + (crewCan && desktop() ? `<button class="mn-chip nv-sm ${liveOn ? 'on' : ''}" data-tool="crew" title="${liveOn ? 'The crew sees where you are each time you type /showlocation' : 'Let the crew see where you are'}">📡 ${liveOn ? 'Sharing' : 'Share'}</button>` : '');
  // ---- game link: /showlocation, telemetry and the overlay ----
  const desktop = () => !!(App.S.boot && App.S.boot.platform !== 'web' && window.orbit && window.orbit.on);
  const navable = (p) => { const b = p && N.body(p.b); return !!(p && p.p && b && b.r && b.q && !N.offGround(p, b, N.latLon(b, p.p))); };
  function setTarget(t) {
    App.call('game.setTarget', t).then((x) => { game.target = x; paintHere(); UI.toast(x ? 'Directions set' : 'Directions cleared', x ? `${x.name} on ${x.body}. They show over the game while you fly (Borderless or Windowed mode).` : ''); if (st.tool === 'game') paintTool(); }).catch((e) => UI.toast('Directions', e.message, 'error'));
  }
  // where you are on a planet or moon (the /showlocation fix, moved on as you fly), for the map's "You" pin
  const meSpot = () => { const s = track && track.spot; return s && !s.inSpace && s.body && Number.isFinite(s.lat) ? { body: s.body, lat: s.lat, lon: s.lon } : null; };
  function fixFrom(l) {
    game.loc = l ? N.fromGame(l.text, l.at, l.system || undefined) : null;
    if (track) track.fix(game.loc);
    paintHere();
  }
  function listenGame() {
    if (!desktop()) return;
    if (App.S.boot && App.S.boot.platform === 'linux') App.call('game.linuxXwayland').then((x) => { game.xw = x; if (st.tool === 'game') paintTool(); }).catch(() => {});
    App.call('game.status').then((s) => {
      if (!s || s.available === false) return;
      game.status = s; game.target = s.target || null; paintHere();
      if (s.location) fixFrom(s.location);
      if (st.tool === 'game') paintTool();
    }).catch(() => {});
    if (game.listening) return;
    game.listening = true;
    const live = () => root && root.isConnected && st.tool === 'game';
    window.orbit.on('telemetry', (f) => { game.frame = f; if (track) track.frame(f); if (pv && root && root.isConnected && Date.now() - (game.meAt || 0) > 1000) { game.meAt = Date.now(); pv.set({ me: meSpot() }); paintHere(); } if (live() && Date.now() - game.paintAt > 500) paintGameLive(); });
    window.orbit.on('telemetry-status', (x) => { game.status = { ...(game.status || {}), ...x }; if (x.state !== 'connected') game.frame = null; if (live()) paintGameLive(); });
    window.orbit.on('nav-target', (t) => { game.target = t; paintHere(); if (live()) paintGameLive(); });
    // a card key pressed in game: show the new state here too
    window.orbit.on('overlay-prefs', (p) => { game.status = { ...(game.status || {}), overlay: { ...((game.status || {}).overlay || {}), prefs: p } }; if (live()) paintTool(); });
    window.orbit.on('showlocation', (l) => {
      fixFrom(l);
      if (liveOn) setTimeout(loadCrew, 400); // the main process just sent it to the crew
      if (!root || !root.isConnected) return;
      const sp = game.loc;
      UI.toast('Your spot', sp && !sp.inSpace ? `${sp.body}: ${sp.lat.toFixed(3)}°, ${sp.lon.toFixed(3)}°` : 'In space' + (sp && sp.near ? ' near ' + sp.near.name : ''));
      // show the system the spot is in (a /showlocation in Nyx while the page shows Stanton)
      if (sp && sp.sys && sp.sys !== st.sys && D().systems.some((s) => s.n === sp.sys)) {
        st.sys = sp.sys; st.body = sp.body || ''; st.q = ''; open = ''; more = 0;
        root.querySelectorAll('[data-sys]').forEach((x) => x.classList.toggle('on', x.dataset.sys === st.sys));
        paintAll();
      } else if (sp && !sp.inSpace && sp.body && sp.body !== st.body) {
        // on a planet or moon: open its map
        st.body = sp.body; paintSub(); paintSysMap(); paintBody();
        if (st.tool === 'game') paintTool();
      } else if (st.tool === 'game') paintTool();
      // and put the "You" pin there, centred
      const me = meSpot();
      if (pv) { pv.set({ me }); if (me && me.body === st.body) pv.focus(me.lat, me.lon, false); }
    });
  }
  const fmtKm = (k) => (k == null ? '—' : k < 1 ? Math.round(k * 1000) + ' m' : k < 100 ? k.toFixed(1) + ' km' : Math.round(k).toLocaleString() + ' km');
  const fmtS = (s) => { if (s == null || !isFinite(s)) return '—'; s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h}h ${pad(m)}m` : `${m}:${pad(s % 60)}`; };
  function gameHtml() {
    if (!desktop()) return '<p class="hint">The game link reads Star Citizen on this PC, so it needs the Dead Orbit desktop app.</p>';
    const o = (game.status && game.status.overlay && game.status.overlay.prefs) || {};
    const cards = o.cards || {};
    const ck = o.cardKeys || {};
    const keyName = (k) => (k ? k.replace('Control', 'Ctrl') : 'None');
    const card = (k, l) => `<button class="mn-chip nv-sm ${cards[k] !== false ? 'on' : ''}" data-ocard="${k}" title="Show or hide it (in game: ${esc(keyName(ck[k]))})">${l}${ck[k] ? ` <small>${esc(keyName(ck[k]))}</small>` : ''}</button>`;
    const keySel = (k) => `<label><small>${esc((o.cardNames || {})[k] || k)}</small> <select data-ockey="${k}">${(o.cardKeyChoices || ['']).map((v) => `<option ${ck[k] === v ? 'selected' : ''} value="${esc(v)}">${esc(keyName(v))}</option>`).join('')}</select></label>`;
    return `<div id="nv-game-live"></div>
      <div class="nv-cbox">
        <b>Your spot from the game</b>
        <p class="hint">In Star Citizen's chat type <b>/showlocation</b>. The game copies your coordinates, and Dead Orbit picks them up by itself: the spot shows here and over the game. <b>Bookmarks</b> for places with no quantum marker: in game press <b>${esc(keyName(ck.mark) || 'Ctrl+Shift+B')}</b> to bookmark where you are, and <b>${esc(keyName(ck.goto) || 'Ctrl+Shift+G')}</b> for directions to your bookmarks over the game (press again for the next one), or ask the helper "bookmark this as Cave" and "take me to Cave". Or paste a line someone sent you:</p>
        <div class="nv-acts"><input data-gpaste placeholder="Coordinates: x:… y:… z:…"/><button class="btn-secondary" data-gpastego>Use</button></div>
        <div id="nv-game-spot"></div>
      </div>
      ${App.S.boot && !['win32', 'linux'].includes(App.S.boot.platform) ? `<div class="nv-cbox"><b>Overlay over the game</b><p class="hint">The cards over the game and their hotkeys need the Windows or Linux desktop app. Everything else here works: your spot from /showlocation, directions and distances, the game link readings and the second screen's readings below (its buttons press keys, which needs the Windows or Linux app too).</p></div>` : `<div class="nv-cbox">
        <b>Overlay over the game</b>
        <p class="hint">Small cards over Star Citizen: your spot, directions to the place you picked with a diamond in the direction to fly, (➤ or "Directions over the game" on any place), rows you pinned from Mining › Cheat sheet (Shift+click), a heading tape, quantum travel and warnings (PULL UP, SINK RATE, TOO LOW, low oxygen). Turn on <b>telemetry cards</b> for the game's readings too: speed, heading, altitude, fuel, hull, shields, power, weapons, your health and your tracked contract. Clicks go straight through to the game, and it only shows while the game is in front, unless you turn on <b>Always up front</b>. Play in Borderless or Windowed mode.</p>
        <div class="nv-acts">
          <button class="mn-chip ${o.on !== false ? 'on' : ''}" data-oon>${o.on !== false ? 'On' : 'Off'}</button>
          <button class="mn-chip nv-sm ${o.front ? 'on' : ''}" data-ofront="${o.front ? 0 : 1}" aria-pressed="${!!o.front}" title="Off: the cards hide when another window is in front of the game. On: they stay up in front of every window, where the game is (or on your main screen when it isn't running). Clicks still go through them.">${o.front ? '✓ ' : ''}Always up front</button>
          <button class="mn-chip nv-sm ${o.onStream ? 'on' : ''}" data-ostream="${o.onStream ? 0 : 1}" title="Off: Windows leaves the overlay out of screenshots, recordings and screen shares (Discord, OBS, Game Bar), so viewers don't see your spot or the crew's. On: they see it like you do.">${o.onStream ? '✓ ' : ''}Show on streams and recordings</button>
          <button class="btn-ghost nv-sm" data-otest title="Shows the overlay over your main screen for 10 seconds, game or not. If you see it, drawing works and the problem is finding the game's window.">Test: show it for 10 s</button>
          <label><small>Corner</small> <select data-opref="corner">${['top-right', 'top-left', 'bottom-right', 'bottom-left'].map((c) => `<option ${o.corner === c ? 'selected' : ''} value="${c}">${c.replace('-', ' ')}</option>`).join('')}</select></label>
          <label><small>Size</small> <select data-opref="scale">${[[0.8, 'Small'], [1, 'Normal'], [1.25, 'Large'], [1.5, 'Huge']].map(([v, l]) => `<option ${Math.abs((o.scale || 1) - v) < 0.01 ? 'selected' : ''} value="${v}">${l}</option>`).join('')}</select></label>
          <label><small>Hide / show key</small> <select data-opref="hideKey">${(o.keys || ['Control+Shift+N']).map((k) => `<option ${o.hideKey === k ? 'selected' : ''} value="${esc(k)}">${k ? esc(k.replace('Control', 'Ctrl')) : 'None'}</option>`).join('')}</select></label>
        </div>
        <div class="mn-chips">${card('location', 'Your spot')}${card('nav', 'Directions')}${card('diamond', 'Diamond')}${card('pins', 'Pinned')}${card('crew', 'Crew')}${card('timers', 'Timers')}${card('guide', 'Heading tape')}${card('quantum', 'Quantum')}${card('alerts', 'Ground warnings')}${card('vitals', 'Low oxygen, health, fuel')}</div>
        <div class="label" style="margin-top:8px">Telemetry cards <small>the game's readings over the game, like the second screen</small></div>
        <div class="mn-chips">${card('flight', 'Flight')}${card('ship', 'Ship')}${card('power', 'Power')}${card('combat', 'Combat')}${card('body', 'Character')}${card('contract', 'Contract')}<button class="btn-secondary nv-sm" data-oall title="Turn the overlay and every card on${ck.all ? ' (in game: ' + esc(keyName(ck.all)) + ')' : ''}">Show all${ck.all ? ` <small>${esc(keyName(ck.all))}</small>` : ''}</button></div>
        ${App.S.boot && App.S.boot.platform === 'linux' ? `<p class="hint nv-linux" id="nv-linux"><b>On Linux:</b> it follows Star Citizen's window with the X11 tools <b>xprop</b> and <b>xwininfo</b> (package <b>x11-utils</b>; Arch: <b>xorg-xprop</b>, <b>xorg-xwininfo</b>), on X11 and on Wayland desktops (the game runs on XWayland under Wine / Proton). The second screen's buttons also need <b>xdotool</b>. Run the game in <b>Borderless</b> or <b>Windowed</b> mode. Steam Deck Game Mode: best effort.${(() => { const L = game.status && game.status.overlay && game.status.overlay.linux; const K = !L ? '' : L.kwin === 'on' ? '<br>KDE: the window in front comes from <b>kdotool</b> ✓' : L.kwin === 'missing' ? '<br>KDE on Wayland: if Star Citizen runs on Wine\'s Wayland driver, also install <b>kdotool</b> (Arch / CachyOS: AUR) and restart Dead Orbit, so its window can be found.' : L.kwin === 'try' ? '<br>KDE on Wayland: waiting for an answer from <b>kdotool</b>.' : ''; return K + (L && L.why ? `<br><b class="nv-linux-why">Not working right now: ${esc(L.why)}.</b>` : (L && L.gamescope ? '<br>Gamescope found: the overlay is marked for Game Mode.' : '') + (L && L.seen ? `<br>Window in front last: <b>${esc((L.seen.name || L.seen.cls || 'no name').slice(0, 60))}</b>${L.seen.game ? ' (Star Citizen ✓)' : ' (not Star Citizen)'}` : '')); })()}</p>
        <div class="mn-chips">${game.xw && game.xw.wayland ? `<button class="mn-chip nv-sm ${game.xw.chosen ? 'on' : ''}" data-oxw="${game.xw.chosen ? 0 : 1}" title="Wayland doesn't let an app place its windows, so the overlay needs Dead Orbit on XWayland. On a few PCs Dead Orbit's window can't draw there: if it doesn't start, this turns itself off again.">${game.xw.chosen ? '✓ Overlay on Wayland (Dead Orbit runs on XWayland)' : 'Overlay on Wayland: run Dead Orbit on XWayland (restarts)'}</button>` : ''}${!game.xw || !game.xw.wayland || game.xw.onX11 ? `<button class="mn-chip nv-sm ${o.fullScreen ? 'on' : ''}" data-ofull="${o.fullScreen ? 0 : 1}" title="If Dead Orbit can't find Star Citizen's window: the overlay covers your main screen whenever Game Telemetry says the game is running">${o.fullScreen ? '✓ ' : ''}Can't find the game? Show it over the whole main screen while the game runs</button>` : ''}</div>${game.xw && game.xw.failed && !game.xw.chosen ? `<p class="hint nv-linux-why">Overlay on Wayland was turned off by itself: on XWayland Dead Orbit's window couldn't start on this PC.</p>` : ''}` : ''}
        <details class="nv-keys"><summary>Hotkeys for each card</summary>
          <p class="hint">Press a card's key in game to show or hide it; <b>Show all</b> brings the overlay and every card back. They work while Star Citizen is in front too. Pick keys your game controls don't use.</p>
          <div class="nv-acts">${['location', 'nav', 'diamond', 'pins', 'crew', 'mark', 'goto', 'clear', 'guide', 'quantum', 'alerts', 'vitals', 'timers', 'flight', 'ship', 'power', 'combat', 'body', 'contract', 'sos', 'profile', 'all'].map(keySel).join('')}</div>
        </details>
      </div>`}
      <div class="nv-cbox">
        <b>Cockpit screens (this PC, a phone, a tablet or another PC)</b>
        <p class="hint">The game's readings as a cockpit dashboard: flight, power, ship, combat, on foot, GPS, contract, your crew, an event log and spoken alerts. <b>Open cockpit window</b> puts it in a window of its own on any screen of this PC (right-click a tab in it for that page in another window); nothing on your network can see that one. <b>My layout</b> is a page you make yourself: press <b>Edit layout</b> in it to add anything the HUD shows, move it and resize it.</p>
        <div class="nv-acts"><button class="btn-primary" data-cockpit>Open cockpit window</button> <button class="btn-secondary" data-cockpit="my1" title="A page you put together yourself: any HUD card, reading or button, where you want it">My layout</button> <button class="btn-secondary" data-cockpit="flight">Flight only</button> <button class="btn-secondary" data-cockpit="crew">Crew and log only</button></div>
        <p class="hint">On a phone, tablet or another PC on your home Wi-Fi: switch this on and open the link in its browser. Only someone with the link can see it. The first time, Windows may ask whether Dead Orbit may use the network: allow it on private networks.</p>
        <div id="nv-mfd"></div>
      </div>
      <p class="hint">Speed, heading, altitude and the rest come from the game's own <b>Game Telemetry</b>, which only programs on this PC can read. Dead Orbit only reads it; it never touches the game. Thanks to VerseGuide (verseguide.com) for documenting /showlocation and Game Telemetry.</p>`;
  }
  function paintMfd(m) {
    const el = root && root.querySelector('#nv-mfd');
    if (!el) return;
    if (!m) { App.call('game.mfd').then(paintMfd).catch(() => { el.innerHTML = ''; }); return; }
    el.innerHTML = `<div class="nv-acts"><button class="mn-chip ${m.on ? 'on' : ''}" data-mfdon>${m.on ? 'On' : 'Off'}</button>${m.on ? ` <button class="btn-secondary" data-mfdkey>New link</button> <small class="hint">${m.screens} screen${m.screens === 1 ? '' : 's'} open</small>` : ''}</div>
      ${m.error ? `<p class="hint" style="color:#ff8a8a">${esc(m.error)}</p>` : ''}
      ${m.on && m.urls.length ? `${window.QR ? `<div class="nv-qr"><span class="nv-qr-c">${QR.svg(m.urls[0])}</span><small class="hint">Scan this with your phone or tablet's camera. It has to be on the same home network. Only show it to people who may see your readings${m.buttons ? ' and press your buttons' : ''}: <b>New link</b> shuts the old one out.</small></div>` : ''}<div class="nv-kv">${m.urls.map((u) => `<small>Open this</small><span><code class="nv-url" data-copy="${esc(u)}" title="Click to copy">${esc(u)}</code></span>`).join('')}</div>` : m.on ? '<p class="hint">Starting… (no home network found yet)</p>' : ''}
      ${m.on ? `<div class="nv-acts" style="margin-top:10px"><b style="margin-right:6px">Buttons</b><button class="mn-chip ${m.buttons ? 'on' : ''}" data-mfdbtn>${m.buttons ? 'On' : 'Off'}</button></div>
        <p class="hint">The <b>Deck</b> page's buttons press a key in Star Citizen: flight, combat, landing, power, mining, salvage and on foot, plus <b>Favorites</b> of your own (hold a button on the deck to add it). They only work while Star Citizen is the window in front. Self-destruct and eject are left out.</p>
        ${m.buttons ? '<details class="nv-keys-box"><summary>Button keys</summary><div id="nv-keys"><p class="hint">Loading…</p></div></details>' : ''}` : ''}`;
    if (m.on && m.buttons) paintKeys();
  }
  // The key each button presses: yours from the game, the game's default, or one set here.
  function paintKeys(list) {
    const el = root && root.querySelector('#nv-keys');
    if (!el) return;
    if (!list) { App.call('game.keys').then(paintKeys).catch((err) => { el.innerHTML = `<p class="hint">${esc(err.message)}</p>`; }); return; }
    const groups = {};
    for (const b of list) (groups[b.page] = groups[b.page] || []).push(b);
    el.innerHTML = '<p class="hint">Keys come from your bindings in the game (Options › Keybindings), else the game\'s default. Click a key and press the one you use to change it here.</p>' +
      Object.entries(groups).map(([g, bs]) => `<div class="nv-keys"><small class="nv-keys-g">${esc(g)}</small>${bs.map((b) => `<div class="nv-key-row"><span>${esc(b.label)}</span><button class="btn-secondary nv-keycap ${b.problem ? 'bad' : ''}" data-gkey="${esc(b.id)}" title="Click, then press the key">${esc(b.problem ? 'No key (' + b.problem + ')' : b.keyLabel)}</button><small class="hint">${esc(b.from)}</small>${b.from === 'set in Dead Orbit' ? `<button class="btn-ghost" data-gkeyreset="${esc(b.id)}" title="Back to the game's key">↺</button>` : ''}</div>`).join('')}</div>`).join('');
  }
  // "Press the key": the browser's key code -> Star Citizen's key name.
  const SC_CODES = { AltLeft: 'lalt', AltRight: 'ralt', ControlLeft: 'lctrl', ControlRight: 'rctrl', ShiftLeft: 'lshift', ShiftRight: 'rshift', Space: 'space', Tab: 'tab', Backspace: 'backspace', Enter: 'enter', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Insert: 'insert', Delete: 'delete', Home: 'home', End: 'end', PageUp: 'pgup', PageDown: 'pgdn', NumpadAdd: 'np_add', NumpadSubtract: 'np_subtract', NumpadMultiply: 'np_multiply', NumpadDivide: 'np_divide', NumpadDecimal: 'np_period', NumpadEnter: 'np_enter', Minus: 'minus', Equal: 'equals', BracketLeft: 'lbracket', BracketRight: 'rbracket', Semicolon: 'semicolon', Quote: 'apostrophe', Comma: 'comma', Period: 'period', Slash: 'slash', Backslash: 'backslash', Backquote: 'grave', CapsLock: 'capslock' };
  const scKey = (c) => (/^Key[A-Z]$/.test(c) ? c[3].toLowerCase() : /^Digit\d$/.test(c) ? c[5] : /^F([1-9]|1[0-2])$/.test(c) ? c.toLowerCase() : /^Numpad\d$/.test(c) ? 'np_' + c[6] : SC_CODES[c] || '');
  function captureKey(btn) {
    const id = btn.dataset.gkey, mods = [];
    const was = btn.textContent;
    btn.textContent = 'Press a key… (Esc cancels)';
    btn.classList.add('on');
    const isMod = (k) => /^(l|r)(alt|ctrl|shift)$/.test(k);
    const finish = (key) => {
      window.removeEventListener('keydown', down, true);
      window.removeEventListener('keyup', up, true);
      btn.classList.remove('on');
      if (!key) { btn.textContent = was; return; }
      App.call('game.setKey', id, key).then(paintKeys).catch((err) => { btn.textContent = was; UI.toast('Button key', err.message, 'error'); });
    };
    const down = (e) => {
      e.preventDefault(); e.stopPropagation();
      if (e.code === 'Escape') return finish('');
      const k = scKey(e.code);
      if (!k) return;
      if (isMod(k)) { if (!mods.includes(k)) mods.push(k); return; }
      finish([...mods, k].join('+'));
    };
    const up = (e) => { e.preventDefault(); e.stopPropagation(); const k = scKey(e.code); if (isMod(k) && mods.length === 1 && mods[0] === k) finish(k); };
    window.addEventListener('keydown', down, true);
    window.addEventListener('keyup', up, true);
  }
  function paintGameLive() {
    game.paintAt = Date.now();
    const el = root && root.querySelector('#nv-game-live');
    if (!el) return;
    const s = game.status || {};
    const f = game.frame;
    const r = window.NavGuide ? NavGuide.readings(f) : {};
    const v = f && f.vehicle && f.vehicle.state;
    const badge = { connected: ['Live', 'day'], connecting: ['Connecting', 'low'], waiting: ['Waiting', 'low'], refused: ['Refused', 'night'], off: ['Off', 'night'], 'no-game': ['Game not running', 'space'] }[s.state] || ['Starting', 'space'];
    let h = `<div class="nv-cbox"><div class="nv-row-h"><b>Game Telemetry</b> <span class="nv-ph ${badge[1]}">${badge[0]}</span>${s.build ? ` <small class="hint">build ${esc(s.build)}</small>` : ''}</div>
      <div>${esc(s.text || 'Looking for Star Citizen…')}</div>${s.help ? `<p class="hint">${esc(s.help)}</p>` : ''}`;
    if (f && s.state === 'connected') {
      const q = v && v.quantum;
      const rows = [];
      if (v) rows.push(['Ship', v.name || v.class_name || '—'], ['Speed', Math.round(r.speed) + ' m/s'], ['Heading', r.heading == null ? 'Only near a planet' : Math.round(r.heading) + '° ' + NavGuide.compass(r.heading)], ['Above ground', r.ground == null ? '—' : Math.round(r.ground).toLocaleString() + ' m']);
      else rows.push(['On foot', (f.actor && f.actor.state && f.actor.state.locomotion || '').replace('_', ' ').toLowerCase() || 'yes']);
      if (q && q.state === 'TRAVELING') rows.push(['Quantum', `${q.destination ? q.destination.name : ''} in ${fmtS(q.eta_seconds)}`]);
      const where = f.actor && f.actor.state && f.actor.state.location && f.actor.state.location.hierarchy;
      if (where && where.length) rows.push(['Where', where.map((x) => x.name || x.id).join(' › ')]);
      h += `<div class="nv-kv">${rows.map(([k, x]) => `<small>${esc(k)}</small><span>${esc(x)}</span>`).join('')}</div>`;
    }
    h += '</div>';
    // directions
    if (game.target) {
      const d = window.NavGuide ? NavGuide.directions(track && track.spot, game.target, f) : null;
      const line = !d || d.state === 'nofix' ? 'Type /showlocation in the game to start the directions.' : d.state === 'otherbody' ? `It's on ${d.body}; your last spot was on ${d.from}.` : d.arrived ? "You're there." : `${fmtKm(d.km)} · head ${Math.round(d.bearing)}° ${d.compass}${d.eta != null ? ' · ETA ' + fmtS(d.eta) : ''}`;
      h += `<div class="nv-cbox"><div class="nv-row-h"><b>Directions to ${esc(game.target.name)}</b> <small class="hint">${esc(game.target.body)}</small></div><div>${esc(line)}</div><div class="nv-acts"><button class="btn-secondary" data-navclear>Clear directions</button></div></div>`;
    }
    el.innerHTML = h;
    const sp = root.querySelector('#nv-game-spot');
    if (sp) {
      const l = track && track.spot ? { ...game.loc, ...track.spot } : game.loc;
      if (!l) sp.innerHTML = '<p class="hint">No spot yet.</p>';
      else if (l.inSpace) sp.innerHTML = `<div>In space${l.near ? ` · ${fmtKm(l.near.km)} from <b>${esc(l.near.name)}</b>` : ''}</div>`;
      else {
        const pos = N.fromLatLon(l.body, l.lat, l.lon, Math.max(0, l.alt || 0));
        const near = N.nearest(l.body, N.fromLatLon(l.body, l.lat, l.lon, 0), 4);
        const moved = track && track.moved > 0.05 ? ` <small class="hint">(estimated: ${fmtKm(track.moved)} flown since)</small>` : '';
        sp.innerHTML = `<div class="nv-time big">${timeCell(l.body, pos)}</div>
          <div class="nv-kv"><small>Planet or moon</small><span>${esc(l.body)}${moved}</span><small>Latitude, longitude</small><span>${l.lat.toFixed(4)}°, ${l.lon.toFixed(4)}°</span><small>Height</small><span>${(l.alt || 0).toFixed(2)} km</span></div>
          ${near.length ? `<div class="nv-near"><small>Nearest places</small>${near.map((x) => `<button class="mn-chip nv-sm" data-open="${esc(x.p.n)}">${esc(x.p.n)} · ${fmtKm(x.km)}</button>`).join('')}</div>` : ''}
          <div class="nv-acts"><button class="btn-secondary" data-gshow>Show on the map</button><button class="btn-secondary" data-gsave>Save spot</button></div>`;
      }
    }
  }

  // ---- live times ----
  let ticks = 0;
  function tick() {
    if (!root || !root.isConnected) { clearInterval(timer); return; }
    root.querySelectorAll('[data-time]').forEach((el) => { el.innerHTML = timeCell(el.dataset.time); });
    root.querySelectorAll('[data-stime]').forEach((el) => { const s = spots.find((x) => x.id === el.dataset.stime); if (s) el.innerHTML = s.place ? timeCell(s.place) : timeCell(s.body, s.p); });
    const c = root.querySelector('[data-ctime]');
    if (c) { const pos = coordPos(); if (pos) c.innerHTML = timeCell(coords.body, pos); }
    if (!when) { if (++ticks % 3 === 0) paintFlat(); const sp = root.querySelector('[data-spottime]'); if (sp) paintSpot(); } // the night line moves slowly: redraw every 15 s
  }

  // ---- events ----
  function onClick(e) {
    const t = e.target.closest('[data-sys],[data-body],[data-layer],[data-tool],[data-kind],[data-light],[data-open],[data-save],[data-unsave],[data-more],[data-from],[data-to],[data-usecoords],[data-cmode],[data-savecoords],[data-url],[data-find],[data-here],[data-pvmode],[data-pvshade],[data-hide],[data-now],[data-spotclose],[data-savespot],[data-spotcoords],[data-navto],[data-navspot],[data-navpick],[data-navclear],[data-gpastego],[data-gshow],[data-gme],[data-gsave],[data-oon],[data-ocard],[data-oall],[data-mfdon],[data-cockpit],[data-mfdkey],[data-mfdbtn],[data-gkey],[data-gkeyreset],[data-copy],[data-sharespot],[data-navshare],[data-saveshare],[data-unshare],[data-liveshare],[data-liveauto],[data-livemap],[data-livego],[data-livesave],[data-sos],[data-sosgo],[data-sosmap],[data-routego],[data-routesend],[data-follow],[data-otest],[data-ofull],[data-oxw],[data-ostream],[data-ofront]');
    if (!t) return;
    const d = t.dataset;
    if (d.save != null) {
      e.stopPropagation();
      const p = N.place(d.save);
      const i = spots.findIndex((s) => s.place === d.save);
      if (i >= 0) spots.splice(i, 1);
      else if (p) spots.push({ id: 'p' + Date.now().toString(36), name: p.n, body: p.b, p: p.p, place: p.n });
      saveSpots(); paintTool(); paintFlat();
      return;
    }
    // the planet view's own controls
    if (d.pvmode || d.pvshade != null || d.hide || d.now != null) {
      if (d.pvmode) st.pv.mode = d.pvmode;
      if (d.pvshade != null) st.pv.shadow = +d.pvshade;
      if (d.hide) st.hide = st.hide.includes(d.hide) ? st.hide.filter((k) => k !== d.hide) : [...st.hide, d.hide];
      if (d.now != null) { when = null; paintSub(); paintTool(); }
      if (pv) { pv.set({ mode: st.pv.mode, shadow: st.pv.shadow }); pv.top.innerHTML = pvBar(); paintSpot(); }
      saveOpt();
      return;
    }
    // game link
    if (d.navto) { e.stopPropagation(); const p = N.place(d.navto); if (p) setTarget({ name: p.n, body: p.b, sys: p.sys, p: p.p }); return; }
    if (d.navspot) { e.stopPropagation(); const s = spots.find((x) => x.id === d.navspot); const b = s && N.body(s.body); if (s && b) setTarget({ name: s.name, body: b.n, sys: b.sys, p: s.p }); return; }
    if (d.navpick != null) {
      const b = N.body(st.body), p = pick && pick.place ? N.place(pick.place) : null;
      if (b && pick) setTarget(p ? { name: p.n, body: p.b, sys: p.sys, p: p.p } : { name: `Spot on ${b.n} (${pick.lat.toFixed(2)}°, ${pick.lon.toFixed(2)}°)`, body: b.n, sys: b.sys, p: N.fromLatLon(b, pick.lat, pick.lon, 0) });
      return;
    }
    if (d.navclear != null) { setTarget(null); return; }
    if (d.cockpit != null) {
      App.call('game.cockpitWindow', { page: d.cockpit || '' }).then((r) => { if (r && !r.ok) UI.toast('Cockpit window', r.why || 'It did not open.', 'error'); }).catch((err) => UI.toast('Cockpit window', err.message, 'error'));
      return;
    }
    if (d.mfdon != null || d.mfdkey != null) {
      App.call('game.mfd').then((m) => App.call('game.mfd', d.mfdkey != null ? { newKey: true } : { on: !m.on })).then(paintMfd).catch((err) => UI.toast('Second screen', err.message, 'error'));
      return;
    }
    if (d.mfdbtn != null) {
      App.call('game.mfd').then((m) => App.call('game.mfd', { buttons: !m.buttons })).then(paintMfd).catch((err) => UI.toast('Buttons', err.message, 'error'));
      return;
    }
    if (d.gkey) { captureKey(t); return; }
    if (d.gkeyreset) { App.call('game.setKey', d.gkeyreset, '').then(paintKeys).catch((err) => UI.toast('Button key', err.message, 'error')); return; }
    if (d.copy) { try { navigator.clipboard.writeText(d.copy); UI.toast('Copied', 'Open it in the browser on your phone or tablet.'); } catch {} return; }
    if (d.gpastego != null) {
      const v = (root.querySelector('[data-gpaste]') || {}).value || '';
      App.call('game.pasteLocation', v).then((l) => { fixFrom(l); paintGameLive(); }).catch((err) => UI.toast('Coordinates', err.message, 'error'));
      return;
    }
    if (d.gshow != null || d.gme != null || d.gsave != null) {
      const l = track && track.spot && !track.spot.inSpace ? track.spot : null;
      const b = l && N.body(l.body);
      if (!b) return;
      if (d.gsave != null) {
        const sv = BM ? BM.add(l) : null;
        if (sv) { refreshSpots(); UI.toast('Bookmark saved', `${sv.name} is in Saved spots.`); }
      } else {
        st.sys = b.sys; st.body = b.n; root.querySelectorAll('[data-sys]').forEach((x) => x.classList.toggle('on', x.dataset.sys === st.sys));
        paintSub(); paintSysMap(); paintBody();
        if (pv) { pick = { lat: l.lat, lon: l.lon }; pv.focus(l.lat, l.lon, false); pv.set({ spot: { lat: l.lat, lon: l.lon } }); paintSpot(); }
      }
      saveOpt();
      return;
    }
    if (d.oall != null) {
      App.call('game.overlayPrefs', { showAll: true }).then((x) => { game.status = { ...(game.status || {}), overlay: { ...((game.status || {}).overlay || {}), prefs: x } }; paintTool(); UI.toast('Overlay', 'Every card is on.', 'success'); }).catch((err) => UI.toast('Overlay', err.message, 'error'));
      return;
    }
    if (d.otest != null) {
      App.call('game.overlayTest').then((ok) => ok && ok.ok === false ? UI.toast('Overlay test', 'It can’t show yet: ' + (ok.why || 'this desktop doesn’t let Dead Orbit place it') + '.', 'error', 12000) : UI.toast('Overlay test', ok ? 'Showing for 10 seconds, over the game’s screen if it was seen, else your main screen. If you see the cards, drawing works: if it still doesn’t show over the game, Dead Orbit isn’t finding the game’s window (the line under “On Linux” says which window it saw).' : 'The overlay isn’t running in this copy.', ok ? 'info' : 'error', 9000)).catch((err) => UI.toast('Overlay test', err.message, 'error'));
      return;
    }
    if (d.oxw != null) {
      const on = d.oxw === '1';
      App.call('game.linuxXwayland', on).then(async (x) => {
        game.xw = x; paintTool();
        const ok = await UI.confirm({ title: on ? 'Overlay on Wayland' : 'Back to native Wayland', text: on ? 'Dead Orbit restarts on XWayland so the overlay can sit over the game. If its window doesn’t start within 25 seconds, it turns this off and starts again natively.' : 'Dead Orbit restarts natively on Wayland. The overlay is off then.', ok: 'Restart now' });
        if (ok) App.call('game.restartApp');
      }).catch((err) => UI.toast('Overlay', err.message, 'error'));
      return;
    }
    if (d.ostream != null) {
      const on = d.ostream === '1';
      App.call('game.overlayPrefs', { onStream: on }).then((x) => { game.status = { ...(game.status || {}), overlay: { ...((game.status || {}).overlay || {}), prefs: x } }; paintTool(); UI.toast('Overlay', on ? 'Your stream and recordings now show the overlay, with your location and the crew’s.' : 'The overlay is left out of streams and recordings again.'); }).catch((err) => UI.toast('Overlay', err.message, 'error'));
      return;
    }
    if (d.ofront != null) {
      const on = d.ofront === '1';
      App.call('game.overlayPrefs', { front: on }).then((x) => {
        game.status = { ...(game.status || {}), overlay: { ...((game.status || {}).overlay || {}), prefs: x } }; paintTool();
        UI.toast('Overlay', on ? `The cards now stay in front of every window${x.on === false ? ' once the overlay is on' : ''}. They show as soon as there is something to show: game readings, your spot or directions.${x.hideKey ? ' Hide them with ' + x.hideKey.replace('Control', 'Ctrl') + '.' : ''}` : 'The cards hide again when the game isn’t the window in front.');
      }).catch((err) => UI.toast('Overlay', err.message, 'error'));
      return;
    }
    if (d.ofull != null) {
      App.call('game.overlayPrefs', { fullScreen: d.ofull === '1' }).then((x) => { game.status = { ...(game.status || {}), overlay: { ...((game.status || {}).overlay || {}), prefs: x } }; paintTool(); }).catch((err) => UI.toast('Overlay', err.message, 'error'));
      return;
    }
    if (d.oon != null || d.ocard) {
      const o = (game.status && game.status.overlay && game.status.overlay.prefs) || {};
      const p = d.oon != null ? { on: o.on === false } : { cards: { [d.ocard]: !((o.cards || {})[d.ocard] !== false) } };
      App.call('game.overlayPrefs', p).then((x) => { game.status = { ...(game.status || {}), overlay: { ...((game.status || {}).overlay || {}), prefs: x } }; paintTool(); }).catch((err) => UI.toast('Overlay', err.message, 'error'));
      return;
    }
    if (d.spotclose != null) { pick = null; if (pv) pv.set({ spot: null }); paintSpot(); return; }
    if (d.savespot != null || d.spotcoords != null) {
      const b = N.body(st.body), p = pick && pick.place ? N.place(pick.place) : null;
      if (!b || !pick) return;
      const pos = p ? p.p : N.fromLatLon(b, pick.lat, pick.lon, 0), ll = N.latLon(b, pos);
      if (d.savespot != null) {
        const nm = (root.querySelector('[data-spotname]') || {}).value || '';
        spots.push({ id: 'c' + Date.now().toString(36), name: nm.trim() || `Spot on ${b.n} (${ll.lat.toFixed(1)}°, ${ll.lon.toFixed(1)}°)`, body: b.n, p: pos.map((v) => Math.round(v * 1000) / 1000) });
        saveSpots(); UI.toast('Spot saved', `${spots[spots.length - 1].name} is in Saved spots.`); if (pv) pv.set({ spot: null }); pick = null; paintSpot(); paintFlat(); if (st.tool === 'saved') paintTool();
      } else { Object.assign(coords, { body: b.n, mode: 'll', lat: ll.lat.toFixed(4), lon: ll.lon.toFixed(4), alt: Math.max(0, ll.alt).toFixed(3), name: p ? p.n + ' (copy)' : '' }); st.tool = 'coords'; paintTool(); }
      return;
    }
    if (d.sys != null) { st.sys = d.sys; st.body = ''; st.q = ''; open = ''; more = 0; const q = root.querySelector('#nv-q'); if (q) q.value = ''; root.querySelectorAll('[data-sys]').forEach((b) => b.classList.toggle('on', b.dataset.sys === st.sys)); paintAll(); }
    else if (d.body != null) { st.body = st.body === d.body && t.closest('.nv-svg') ? '' : d.body; st.q = ''; more = 0; const q = root.querySelector('#nv-q'); if (q) q.value = ''; paintSysMap(); paintBody(); if (st.tool === 'places') paintTool(); }
    else if (d.layer) { st.layers[d.layer] = !st.layers[d.layer]; t.classList.toggle('on', st.layers[d.layer]); paintSysMap(); }
    else if (d.tool) { st.tool = d.tool; paintTool(); if (d.tool === 'crew' || d.tool === 'saved') loadCrew(); }
    else if (d.kind) { st.kind = d.kind; more = 0; paintTool(); paintFlat(); }
    else if (d.light) { st.light = d.light; more = 0; paintTool(); }
    else if (d.more != null) { more += 120; paintTool(); }
    else if (d.open != null) {
      const p = N.place(d.open);
      if (!p) return;
      open = open === p.n && t.classList.contains('nv-main') ? '' : p.n;
      if (p.sys !== st.sys || p.b !== st.body) { st.sys = p.sys; st.body = p.b; root.querySelectorAll('[data-sys]').forEach((b) => b.classList.toggle('on', b.dataset.sys === st.sys)); paintSub(); paintSysMap(); paintBody(); }
      if (st.tool !== 'places') { st.tool = 'places'; st.q = ''; const q = root.querySelector('#nv-q'); if (q) q.value = ''; }
      paintTool();
      // show it on the planet too
      const pb = N.body(p.b);
      if (pv && open === p.n && pb && p.p) { const ll = N.latLon(pb, p.p); if (!N.offGround(p, pb, ll)) { pick = { place: p.n }; pv.focus(ll.lat, ll.lon, false); paintSpot(); } }
      paintFlat();
      const row = root.querySelector(`[data-row="${CSS.escape(p.n)}"]`);
      if (row) row.scrollIntoView({ block: 'nearest' });
    }
    else if (d.from) { route.from = d.from; st.tool = 'route'; paintTool(); }
    else if (d.to) { route.to = d.to; st.tool = 'route'; paintTool(); }
    else if (d.usecoords) { const p = N.place(d.usecoords); const b = N.body(p.b); const ll = N.latLon(b, p.p); Object.assign(coords, { body: b.n, mode: 'll', lat: ll.lat.toFixed(4), lon: ll.lon.toFixed(4), alt: ll.alt.toFixed(3), name: p.n + ' (copy)' }); st.tool = 'coords'; paintTool(); }
    else if (d.cmode) { coords.mode = d.cmode; paintTool(); }
    else if (d.savecoords != null) {
      const pos = coordPos();
      if (!pos) return;
      spots.push({ id: 'c' + Date.now().toString(36), name: coords.name.trim() || `Spot on ${coords.body}`, body: coords.body, p: pos.map((v) => Math.round(v * 1000) / 1000) });
      saveSpots(); UI.toast('Spot saved', `${spots[spots.length - 1].name} is in Saved spots.`); paintFlat();
    }
    else if (d.url) App.call('app.openUrl', d.url).catch(() => {});
    else if (d.find) App.go('finder', { q: d.find });
    else if (d.here != null && here && here.body) { const b = N.body(here.body); if (b) { st.sys = b.sys; st.body = b.n; root.querySelectorAll('[data-sys]').forEach((x) => x.classList.toggle('on', x.dataset.sys === st.sys)); paintAll(); } }
    if (d.unsave) { spots = spots.filter((s) => s.id !== d.unsave); saveSpots(); paintTool(); paintFlat(); }
    if (d.sharespot) {
      e.stopPropagation();
      const sp = spots.find((x) => x.id === d.sharespot);
      if (sp) App.call('shares.add', { kind: 'spot', name: sp.name, body: sp.body, p: sp.p, place: sp.place || '' })
        .then(() => { UI.toast('Shared with the crew', `${sp.name} shows for everyone under Locations › Saved spots, with directions.`); loadCrew(); })
        .catch((err) => UI.toast('Share', err.message, 'error'));
      return;
    }
    if (d.navshare) { e.stopPropagation(); const s = crew.find((x) => x.id === d.navshare), p = s && s.place && N.place(s.place), b = s && N.body(s.body); if (p) setTarget({ name: p.n, body: p.b, sys: p.sys, p: p.p }); else if (s && b) setTarget({ name: s.name, body: b.n, sys: b.sys, p: s.p }); return; }
    if (d.liveshare != null) {
      const on = d.liveshare === '1', l = game.status && game.status.location;
      App.call('shares.liveSet', on, on && l ? { text: l.text, at: l.at, system: l.system || '' } : null).then((r) => {
        liveOn = !!r.on;
        UI.toast(on ? 'Sharing your location' : 'Stopped sharing', on ? (r.share ? 'The crew can see where you are. Type /showlocation again whenever you move.' : 'Type /showlocation in the game chat and the crew sees where you are.') : 'The crew no longer sees your location.');
        loadCrew();
      }).catch((er) => UI.toast('Share my location', er.message, 'error'));
      return;
    }
    if (d.sos != null) {
      const on = d.sos === '1';
      App.call(on ? 'shares.sos' : 'shares.sosEnd', '').then(() => { sosOn = on; UI.toast(on ? '🚨 SOS sent' : 'SOS cancelled', on ? 'The crew sees it now, with directions to you. Type /showlocation if you can, so they find you.' : 'Glad you’re OK.'); loadCrew(); }).catch((er) => UI.toast('SOS', er.message, 'error'));
      return;
    }
    if (d.routesend != null) {
      e.stopPropagation();
      App.call('shares.route', game.target || null).then((x) => { UI.toast('📢 Sent to the crew', `Everyone following crew directions now has ${x.name} over the game.`); loadCrew(); }).catch((er) => UI.toast('Crew directions', er.message, 'error'));
      return;
    }
    if (d.follow != null) {
      App.call('shares.follow', d.follow === '1').then((x) => { follow = !!x; paintTool(); }).catch((er) => UI.toast('Crew directions', er.message, 'error'));
      return;
    }
    if (d.routego) { e.stopPropagation(); const s = crewRoutes.find((x) => x.id === d.routego); if (s) setTarget({ name: s.name, body: s.body, sys: s.sys, p: s.p }); return; }
    if (d.sosgo || d.sosmap) {
      e.stopPropagation();
      const s = crewSos.find((x) => x.id === (d.sosgo || d.sosmap));
      if (!s) return;
      if (d.sosgo) { const t = liveTarget(s); if (t) setTarget({ ...t, name: t.name.replace("'s location", ' (SOS)') }); return; }
      // the same as a crew location: open the planet with the spot centred
      const w = liveWhere(s); if (!w) return;
      if (w.inSpace) { const p = w.near && N.place(w.near.name); if (p) { st.sys = p.sys; st.body = p.b; open = p.n; st.tool = 'places'; paintAll(); } return; }
      const b = N.body(w.body); if (!b) return;
      st.sys = b.sys; st.body = b.n; root.querySelectorAll('[data-sys]').forEach((x) => x.classList.toggle('on', x.dataset.sys === st.sys));
      paintSub(); paintSysMap(); paintBody();
      if (pv) { pick = { lat: w.lat, lon: w.lon }; pv.focus(w.lat, w.lon, false); pv.set({ spot: { lat: w.lat, lon: w.lon } }); paintSpot(); }
      return;
    }
    if (d.liveauto != null) {
      const on = d.liveauto === '1';
      App.call('shares.liveAuto', on).then((x) => { liveAuto = !!x; paintTool(); UI.toast(on ? 'Tracking on' : 'Tracking off', on ? (liveOn ? 'While you fly, the crew sees where you are every 30 seconds.' : 'Turn on Share my location too, and the crew sees where you are every 30 seconds while you fly.') : 'Your location only updates when you type /showlocation.'); }).catch((er) => UI.toast('Tracking', er.message, 'error'));
      return;
    }
    if (d.livego || d.livemap || d.livesave) {
      e.stopPropagation();
      const s = crewLive.find((x) => x.id === (d.livego || d.livemap || d.livesave)), w = s && liveWhere(s);
      if (!w) return;
      if (d.livego) { const t = liveTarget(s); if (t) setTarget(t); return; }
      if (d.livesave) {
        const b = N.body(w.body);
        if (b && !w.inSpace) { spots.push({ id: 'c' + Date.now().toString(36), name: `${s.fromName}'s spot`, body: b.n, p: N.fromLatLon(b, w.lat, w.lon, 0) }); saveSpots(); paintTool(); paintFlat(); UI.toast('Spot saved', `${s.fromName}'s spot is in your Saved spots.`); }
        return;
      }
      // show it: open the planet with the pin centred, or the station they're near
      if (w.inSpace) { const p = w.near && N.place(w.near.name); if (p) { st.sys = p.sys; st.body = p.b; open = p.n; st.tool = 'places'; paintAll(); } return; }
      const b = N.body(w.body);
      if (!b) return;
      st.sys = b.sys; st.body = b.n; root.querySelectorAll('[data-sys]').forEach((x) => x.classList.toggle('on', x.dataset.sys === st.sys));
      paintSub(); paintSysMap(); paintBody();
      if (pv) { pick = { lat: w.lat, lon: w.lon }; pv.focus(w.lat, w.lon, false); pv.set({ spot: { lat: w.lat, lon: w.lon } }); paintSpot(); }
      return;
    }
    if (d.saveshare) {
      e.stopPropagation();
      const s = crew.find((x) => x.id === d.saveshare);
      if (s) { spots.push({ id: 'c' + Date.now().toString(36), name: s.name, body: s.body, p: s.p, ...(s.place ? { place: s.place } : {}), share: s.id }); saveSpots(); paintTool(); paintFlat(); UI.toast('Spot saved', `${s.name} is in your Saved spots (and the in-game bookmark keys).`); }
      return;
    }
    if (d.unshare) {
      e.stopPropagation();
      App.call('shares.remove', d.unshare).then(() => { const mineLive = crewLive.some((x) => x.id === d.unshare && x.mine); crew = crew.filter((x) => x.id !== d.unshare); crewLive = crewLive.filter((x) => x.id !== d.unshare); if (crewSos.some((x) => x.id === d.unshare && x.mine)) sosOn = false; crewSos = crewSos.filter((x) => x.id !== d.unshare); crewRoutes = crewRoutes.filter((x) => x.id !== d.unshare); if (mineLive) liveOn = false; paintTool(); paintFlat(); paintHere(); UI.toast(mineLive ? 'Stopped sharing' : 'Share removed', mineLive ? 'The crew no longer sees your location.' : 'It no longer shows for the crew.'); })
        .catch((err) => UI.toast('Share', err.message, 'error'));
      return;
    }
    saveOpt();
  }

  let qTimer = null;
  function onInput(e) {
    const t = e.target;
    if (t.id === 'nv-q') { clearTimeout(qTimer); qTimer = setTimeout(() => { st.q = t.value.trim(); more = 0; if (st.tool !== 'places') st.tool = 'places'; paintTool(); }, 150); return; }
    if (t.dataset.when != null) {
      if (e.type !== 'change') return;
      const ms = new Date(t.value).getTime();
      when = isFinite(ms) ? ms : null;
      if (pv) { pv.top.innerHTML = pvBar(); pv.draw(); paintSpot(); }
      paintSub(); paintTool();
      return;
    }
    if (t.dataset.ockey && e.type === 'change') {
      App.call('game.overlayPrefs', { cardKeys: { [t.dataset.ockey]: t.value } }).then((x) => { game.status = { ...(game.status || {}), overlay: { ...((game.status || {}).overlay || {}), prefs: x } }; paintTool(); }).catch((err) => UI.toast('Overlay', err.message, 'error'));
      return;
    }
    if (t.dataset.opref && e.type === 'change') {
      const k = t.dataset.opref;
      App.call('game.overlayPrefs', { [k]: k === 'scale' ? +t.value : t.value }).then((x) => { game.status = { ...(game.status || {}), overlay: { ...((game.status || {}).overlay || {}), prefs: x } }; }).catch(() => {});
      return;
    }
    if (t.dataset.c) {
      coords[t.dataset.c] = t.value;
      if (t.dataset.c === 'body' && e.type === 'change') { paintTool(); return; }
      if (t.dataset.c !== 'name') paintCoords();
      return;
    }
    if (t.dataset.r) {
      if (t.dataset.r === 'qd') { st.qd = t.value; saveOpt(); } else route[t.dataset.r] = t.value;
      paintRoute();
    }
  }

  // ---- bookmarks from the game (main.js cardKey): Ctrl+Shift+B saves where you are, Ctrl+Shift+G
  // cycles the overlay's directions through your bookmarks (newest first, on the body you're on) ----
  const BM = window.NavGuide && NavGuide.bookmarks;
  const refreshSpots = () => { spots = load('nav.spots', []); if (!root || !root.isConnected) return; paintFlat(); if (st.tool === 'saved') paintTool(); };
  async function myFix() {
    const s = meSpot();
    if (s) return s;
    try { const x = await App.call('game.status'); const l = x && x.location; if (l && l.text) { fixFrom(l); return meSpot() || game.loc; } } catch {}
    return null;
  }
  async function bookmarkKey(id) {
    if (!BM) return;
    const note = (t) => App.call('game.note', t).catch(() => {});
    let keys = {};
    try { keys = ((await App.call('game.overlayPrefs')) || {}).cardKeys || {}; } catch {}
    const kn = (k) => (k ? k.replace('Control', 'Ctrl') : '');
    const f = await myFix();
    if (id === 'mark') {
      if (!f) return note('No spot yet: type /showlocation in chat, then press it again.');
      if (f.inSpace) return note('You’re in space: bookmarks are spots on planets and moons. /showlocation on the ground, then press it again.');
      const s = BM.add(f);
      if (!s) return note('That spot could not be saved.');
      refreshSpots();
      UI.toast('Bookmark saved', `${s.name} is in Locations › Saved spots.`);
      return note(`★ Bookmarked: ${s.name}${keys.goto ? `. ${kn(keys.goto)} gives directions to it.` : ''}`);
    }
    let cur = null;
    try { cur = ((await App.call('game.status')) || {}).target; } catch {}
    const s = BM.next(cur && cur.name, f && !f.inSpace ? f.body : '');
    if (!s) return note(`No bookmarks yet${keys.mark ? `: ${kn(keys.mark)} saves where you are` : ''}.`);
    try { game.target = await App.call('game.setTarget', BM.target(s)); } catch (e) { return note(e.message); }
    let how = '';
    const b = N.body(s.body);
    if (f && !f.inSpace && b && N.norm(f.body) === N.norm(b.n) && window.NavGuide) { const ll = N.latLon(b, s.p); const r = NavGuide.route(b.r, f.lat, f.lon, ll.lat, ll.lon); how = ` · ${fmtKm(r.km)}, heading ${Math.round(r.bearing)}°`; }
    else if (b) how = ` · on ${b.n}`;
    if (root && root.isConnected && st.tool === 'game') paintTool();
    note(`➤ Directions to ${s.name}${how}`);
  }
  if (window.orbit && window.orbit.on) window.orbit.on('bookmark-key', (x) => { bookmarkKey(x && x.id).catch(() => {}); });
  // the in-game helper saves bookmarks too (another window): keep Saved spots in step
  window.addEventListener('storage', (e) => { if (e.key === 'nav.spots') refreshSpots(); });

  return { render, kindOf, KINDS, bookmarkKey: (id) => bookmarkKey(id) };
})();
