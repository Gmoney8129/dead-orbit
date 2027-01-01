// The DPS Calculator's 3D ship (window.Ship3D): the ship you picked, drawn from the player's own game
// files (src/core/ship-model.js, desktop app), in its own kind of shield. Turn it, zoom in on it, move
// it about, open its doors, shoot at it, or give it the whole window or a window of its own (pop3d.html,
// which runs this same script). No game on this PC, or on a phone: the picture stays.
(function () {
  'use strict';
  const shapes = new Map(); // ship name -> { buf, faces } | null; the last few looked at
  let el = null, view = null, shown = '', wanted = null, off = false, big = false, slot = null;
  let on = true, spin = true, shield = true, guns = true;
  try { on = localStorage.getItem('dp.3d') !== '0'; spin = localStorage.getItem('dp.3dspin') !== '0'; shield = localStorage.getItem('dp.3dshield') !== '0'; guns = localStorage.getItem('dp.3dparts') !== '0'; } catch {}
  let paintOf = {}; try { paintOf = JSON.parse(localStorage.getItem('dp.3dpaint') || '{}') || {}; } catch {} // ship -> the paint you picked for it ('-': the plain shape)
  const keep = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch {} };
  const POP = !!window.POP3D; // this is the window of its own
  let popped = false; // and the main window: that one is open
  const KIND = { 1: 'Bubble shield · one round the whole ship', 4: 'Quadrant shields · one for each side' };

  let colKey = '', colWas = null;
  function colours() {
    const h = document.documentElement, k = [h.className, h.dataset.theme, h.getAttribute('style'), document.body.className, document.body.getAttribute('style')].join('|');
    if (colWas && colKey === k) return colWas;
    const s = document.createElement('i'); document.body.append(s);
    const c = ['--accent', '--warn', '--bad'].map((n, i) => { s.style.color = ''; s.style.color = `var(${n})`; const m = (getComputedStyle(s).color.match(/[\d.]+/g) || []).map(Number); return m.length >= 3 ? m.slice(0, 3).map((x) => x / 255) : [[0, 0.9, 1], [1, 0.71, 0.25], [1, 0.3, 0.37]][i]; });
    s.remove(); colKey = k; return colWas = c;
  }
  function build() {
    el = document.createElement('div');
    el.className = 'd3';
    el.innerHTML = `<canvas tabindex="0" aria-label="The ship in 3D: drag to turn, wheel to zoom"></canvas>
      <div class="d3-top"><span class="d3-kind"></span><label class="d3-paint" hidden><span>Paint</span><select class="holo" aria-label="Paint"></select></label></div>
      <div class="d3-bar">
        <button data-d3="in" title="Zoom in" aria-label="Zoom in">+</button><button data-d3="out" title="Zoom out" aria-label="Zoom out">−</button>
        <button data-d3="reset" title="Back to the whole ship (or double click it)">Reset</button>
        <button data-d3="spin" title="Turn slowly by itself">Spin</button><button data-d3="parts" title="Show the guns, turrets, missiles and other parts you fitted">Parts</button><button data-d3="shield" title="Show its shield">Shield</button>
        <button data-d3="doors" title="Open or close every door, ramp and hangar door (or click one on the ship)" hidden>Open doors</button>
        <button data-d3="shoot" title="Shoot at the ship with your cursor: its shield goes first, then its hull">Shoot</button>
        ${POP ? '<button data-d3="pin" title="Keep this window in front of the others">Keep in front</button>' : `<button data-d3="big" title="Use the whole window (Esc to close)">⛶ Big</button><button data-d3="pop" title="Also show it in a window of its own: put that on another screen and watch the parts change as you swap them">⧉ Pop out</button><button data-d3="pic" title="Back to the picture">Picture</button>`}
      </div>
      <div class="d3-hud" hidden></div><div class="d3-tip" hidden></div>
      <div class="d3-foot"><span class="d3-how"></span><span>From your game files · © Cloud Imperium</span></div>`;
    const c = el.querySelector('canvas');
    try { view = window.Holo3D && Holo3D.create(c, { controls: true, solid: true, level: window.Perf ? Perf.level : 'high' }); } catch (e) { console.warn('3D ship: ' + e.message); }
    if (!view) { off = true; el = null; return false; }
    el.querySelector('.d3-paint select').addEventListener('change', (e) => { pickPaint(e.target.value); e.target.blur(); });
    c.addEventListener('paint-gone', () => { paintKey = ''; coatShip().catch(() => {}); });
    c.addEventListener('paint-near', () => { Promise.resolve(sharpen(true)).catch(() => {}); });
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-d3]'); if (!b) return;
      const d = b.dataset.d3;
      if (d === 'in') view.zoomBy(1.5); else if (d === 'out') view.zoomBy(1 / 1.5); else if (d === 'reset') view.reset();
      else if (d === 'spin') { spin = !spin; keep('dp.3dspin', spin); } else if (d === 'shield') { shield = !shield; keep('dp.3dshield', shield); hud(); }
      else if (d === 'parts') { guns = !guns; keep('dp.3dparts', guns); }
      else if (d === 'doors') { const l = view.doors(), open = l.some((x) => !x.open); view.door(null, open); }
      else if (d === 'shoot') aim(!gun.on);
      else if (d === 'pin') { pinned = !pinned; App.call('game.pop3dPin', pinned).catch(() => {}); }
      else if (d === 'pop') { if (popped) App.call('game.pop3dClose').catch(() => {}); else popOut(); }
      else if (d === 'big') grow(!big); else if (d === 'pic') { grow(false); set(false); }
      lights();
    });
    c.addEventListener('keydown', (e) => {
      const f = { '+': 1.25, '=': 1.25, '-': 0.8 }[e.key], t = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key];
      if (f) { e.preventDefault(); view.zoomBy(f); } else if (t) { e.preventDefault(); view.turn(...t); }
    });
    hands(c);
    return true;
  }

  // ---- doors: point at one to see what it is, click it to open or close it
  const tip = (t) => { const b = el && el.querySelector('.d3-tip'); if (!b) return; b.hidden = !t; if (t) b.textContent = t; };
  function hands(c) {
    let down = null, looked = 0;
    c.addEventListener('pointerdown', (e) => { down = e.button === 0 ? [e.clientX, e.clientY] : null; });
    c.addEventListener('pointerup', (e) => {
      const d = down; down = null;
      if (gun.on || !d || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 5 || !view.doors().length) return;
      const hit = view.pick(e.clientX, e.clientY); if (!hit || !hit.door) return;
      view.door(hit.door); point(hit.door); lights();
    });
    c.addEventListener('pointermove', (e) => {
      const now = performance.now(); if (gun.on || e.buttons || now - looked < 110 || !view.doors().length) return;
      looked = now; const hit = view.pick(e.clientX, e.clientY); point(hit && hit.door);
    });
    c.addEventListener('pointerleave', () => point(null));
    // shots: the starship cursor's own (cursor.js says where they land), or with it off the plain mouse button
    let hold = null, at = [0, 0];
    const stop = () => { clearInterval(hold); hold = null; };
    c.addEventListener('pointerdown', (e) => {
      if (!gun.on || e.shiftKey || e.button || (window.ShipCursor && ShipCursor.on)) return;
      at = [e.clientX, e.clientY]; shot(...at, 'laser'); stop(); hold = setInterval(() => (gun.on && c.isConnected ? shot(...at, 'laser') : stop()), 110);
    });
    c.addEventListener('pointermove', (e) => { at = [e.clientX, e.clientY]; });
    for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, stop);
  }
  function point(id) {
    const d = id && view.doors().find((x) => x.id === id);
    view.hot(d ? id : null); el.querySelector('canvas').style.cursor = d ? 'pointer' : '';
    tip(d ? `${d.name || 'Door'} · click to ${d.open ? 'close' : 'open'}` : '');
  }
  // 'hardpoint_door_rear_left' -> 'Rear left door'
  function doorName(mount) {
    let w = String(mount || '').split('/').pop().replace(/^hardpoint_/, '').split(/[_\s]+/).filter((x) => x && !/^(ext|exterior|scitem|helper|entity|\d+)$/.test(x)).map((x) => ({ l: 'left', r: 'right', door: 'door', cargodoor: 'cargo door', cargoramp: 'cargo ramp', fuelport: 'fuel port', baydoor: 'bay door', sidedoor: 'side door' }[x] || x));
    if (w.includes('fuel') && !w.includes('port')) w.push('port');
    const what = ['ramp', 'hatch', 'lift', 'elevator', 'door', 'port', 'collar', 'airlock'].find((x) => w.includes(x)) || (/(door|ramp|port)$/.test(w[w.length - 1] || '') ? '' : 'door');
    w = [...w.filter((x) => x !== what), ...(what ? [what] : [])];
    const s = w.join(' '); return s.charAt(0).toUpperCase() + s.slice(1);
  }

  // ---- shooting at it. It is shot with its own guns' damage, against its own shield and hull, only at
  // another speed: whatever it is, it goes down in about 8 seconds (the panel says how much faster or slower).
  const gun = { on: false, sides: [], hull: 1, dead: 0, downs: 0, last: 0, tick: null };
  const SIDES = { 1: ['Shield'], 4: ['Front', 'Back', 'Left', 'Right'] }, SECS = 8;
  let ship0 = null, nums = {}, pinned = false;
  const calm = () => document.body.classList.contains('no-motion') || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const force = () => {
    const n = gun.sides.length, sh = n ? (nums.sh || 0) / n : 0, hull = nums.hull || 1000, dps = nums.dps || 600, own = !!nums.dps;
    return { sh, hull, dps, own, fast: Math.max(0.05, (sh + hull) / dps / SECS) };
  };
  const levels = () => { view.set({ faces: gun.sides, hull: gun.hull, colors: gun.col }); };
  function mend() { gun.sides = gun.sides.map(() => 1); gun.hull = 1; gun.dead = 0; view.clean(); levels(); hud(); }
  function aim(b) {
    gun.on = b; view.aim(b); point(null); if (b) shield = true; // you shoot what you see; switch it off to shoot the bare hull
    const c = el.querySelector('canvas'); c.toggleAttribute('data-range', b); el.classList.toggle('shoot', b);
    clearInterval(gun.tick); gun.tick = null;
    if (b) gun.tick = setInterval(beat, 200); else { gun.downs = 0; mend(); }
    hud(); lights();
  }
  // 5 seconds without a hit and the shield comes back, as in the game
  function beat() {
    if (!el || !el.isConnected) return;
    if (!gun.dead && gun.sides.some((x) => x < 1) && performance.now() - gun.last > 5000) { gun.sides = gun.sides.map((x) => Math.min(1, x + 0.05)); levels(); hud(); }
  }
  function shot(x, y, kind) {
    if (!gun.on || gun.dead || !view || !el || !el.isConnected) return;
    const top = document.elementFromPoint(x, y); if (top !== el.querySelector('canvas')) return;
    const hit = view.pick(x, y, { shield }); if (!hit) return;
    const f = force(), hurt = (kind === 'missile' ? Math.max(nums.mis || 0, f.dps * 1.2) : f.dps * ({ rail: 2.5, shell: 1.5 }[kind] || 0.11)) * f.fast;
    gun.last = performance.now();
    if ('shield' in hit) { gun.sides[hit.shield] = Math.max(0, gun.sides[hit.shield] - hurt / (f.sh || 1)); if (gun.sides[hit.shield] < 0.004) gun.sides[hit.shield] = 0; view.struck(hit.shield); }
    else { gun.hull = Math.max(0, gun.hull - hurt / f.hull); view.mark(hit.p, kind === 'laser' ? 1 : 2); if (gun.hull < 0.004) down(); }
    levels(); hud();
  }
  function down() {
    gun.hull = 0; gun.dead = performance.now(); gun.downs++;
    const boom = () => { if (window.ShipCursor && ShipCursor.on && ShipCursor.wreck) { const [x, y] = view.middle(); ShipCursor.wreck(x, y); } if (window.FX) FX.sound('boom'); };
    boom();
    const mine = gun.dead, quick = calm(), step = () => {
      if (gun.dead !== mine || !view) return;
      const t = (performance.now() - mine) / 1000;
      if (t < 1.5) view.blow(quick ? 1 : t / 1.5); else if (t < 2.6) view.blow(1);
      else if (t < 3.6 && !quick) { if (gun.hull === 0) { gun.hull = 1; gun.sides = gun.sides.map(() => 1); view.clean(); levels(); hud(); } view.blow(1 - (t - 2.6)); }
      else { mend(); return; }
      requestAnimationFrame(step);
    };
    setTimeout(() => { if (gun.dead === mine && !quick) boom(); }, 260);
    step();
  }
  function hud() {
    const h = el && el.querySelector('.d3-hud'); if (!h) return;
    h.hidden = !gun.on; if (!gun.on) return;
    const f = force(), row = (n, v, k) => `<div class="d3-lv${v <= 0 ? ' gone' : v < 0.25 ? ' low' : ''}"><span>${n}</span><i><b style="width:${(v * 100).toFixed(1)}%"></b></i><em>${Math.round(v * k).toLocaleString('en-US')}</em></div>`;
    const names = SIDES[gun.sides.length] || [], sides = shield ? gun.sides : [];
    h.innerHTML = `${sides.map((v, i) => row(names[i], v, f.sh)).join('')}${row('Hull', gun.hull, f.hull)}<p>${gun.dead && gun.hull === 0 ? 'Destroyed' : f.own ? `Its own guns: ${Math.round(f.dps).toLocaleString('en-US')} dps` : 'It has no guns: 600 dps'}${f.fast >= 1.5 ? `, ${Math.round(f.fast).toLocaleString('en-US')}× faster` : f.fast <= 0.67 ? `, ${Math.round(1 / f.fast)}× slower` : ''}${gun.downs ? ` · ${gun.downs} shot down` : ''}</p>`;
  }
  addEventListener('storage', (e) => { if (e.key !== 'dp.3dpaint') return; try { paintOf = JSON.parse(e.newValue || '{}') || {}; } catch { return; } if (ship0 && view) coatShip().catch(() => {}); }); // picked in the other window
  addEventListener('ship-shot', (e) => { const d = e.detail || {}; shot(d.x, d.y, d.kind); });

  // ---- a window of its own, which follows every swap made here
  const forPop = () => ({ ship: { n: ship0.n, cn: ship0.cn || '', sf: ship0.sf || 0, paint: paintOf[ship0.n] || '' }, parts: latest, range: nums });
  function popOut() { App.call('game.pop3d', forPop()).then((ok) => { popped = !!ok; lights(); }).catch((e) => { if (window.UI && UI.toast) UI.toast('Pop out', e.message, 'warn'); }); }
  if (!POP && window.orbit && orbit.on) orbit.on('pop3d', (m) => { popped = !!(m && m.open); lights(); });
  function lights() {
    if (!view) return;
    view.show({ spin, shield, parts: guns });
    const ds = view.doors(), dz = el.querySelector('[data-d3="doors"]'), shut = ds.some((x) => !x.open);
    dz.hidden = !ds.length; dz.textContent = shut ? 'Open doors' : 'Close doors';
    el.querySelector('.d3-how').textContent = gun.on ? 'Hold the button to shoot · Shift+drag or the arrow keys turn it · wheel to zoom' : `Drag to turn · wheel to zoom · right-drag to move${ds.length ? ' · click a door to open it' : ''}`;
    for (const [k, v] of [['spin', spin], ['parts', guns], ['shield', shield], ['big', big], ['doors', ds.some((x) => x.open)], ['shoot', gun.on], ['pop', popped], ['pin', pinned]]) { const b = el.querySelector(`[data-d3="${k}"]`); if (!b) continue; b.classList.toggle('on', v); b.setAttribute('aria-pressed', String(v)); }
    if (!POP) { el.querySelector('[data-d3="big"]').textContent = big ? '✕ Close' : '⛶ Big'; el.querySelector('[data-d3="pop"]').textContent = popped ? '⧉ Close pop-out' : '⧉ Pop out'; }
  }
  const esc = (e) => { if (e.key === 'Escape' && big) { e.stopPropagation(); e.preventDefault(); grow(false); lights(); } };
  // the whole window: out of the panel (its effects would trap it), then back to its place
  function grow(b) {
    if (big === b || !el) return;
    big = b; el.classList.toggle('big', b);
    if (b) { document.body.append(el); window.addEventListener('keydown', esc, true); } else { window.removeEventListener('keydown', esc, true); if (slot && slot.isConnected) slot.append(el); else el.remove(); }
  }
  let repaint = () => {}, latest = [];
  function set(v) { on = v; keep('dp.3d', v); repaint(); }

  // ---- the real look: the ship and its parts in a paint, from the game files on this PC
  let paintKey = '', paintTurn = 0, fittedAt = [];
  const NONE = '-';
  const byName = (l) => { const v = paintOf[ship0.n]; return v == null || v === NONE ? -1 : l.indexOf(v); };
  async function paintList() {
    const box = el.querySelector('.d3-paint'), s = box.querySelector('select'), n = ship0.n;
    const l = view.paint() ? await App.call('game.paints', { cls: ship0.cn || '', name: n }).catch(() => []) : [];
    if (!ship0 || ship0.n !== n) return null;
    box.hidden = !view.paint();
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    s.innerHTML = `<option value="">As it comes</option>${l.map((p) => `<option value="${esc(p)}">${esc(p.replace(/ (Livery|Paint)$/i, ''))}</option>`).join('')}<option value="${NONE}">Plain 3D shape</option>`;
    s.value = paintOf[n] || ''; if (s.selectedIndex < 0) s.value = '';
    return l;
  }
  function pickPaint(v) {
    if (v) paintOf[ship0.n] = v; else delete paintOf[ship0.n];
    try { localStorage.setItem('dp.3dpaint', JSON.stringify(paintOf)); } catch {}
    paintKey = ''; coatShip().catch((e) => console.warn('ship paint: ' + e.message));
    if (popped) App.call('game.pop3d', { ...forPop(), follow: true }).catch(() => {});
  }
  // The plain shape is there at once. Its paint goes on with small pictures, which are there in a moment, and the
  // finer ones come after; the finest only once you are close.
  async function coatShip() {
    if (!view || !ship0 || !window.Paint3D) return;
    const ship = ship0, v = view, key = [ship.n, paintOf[ship.n] || '', fittedAt.map((a) => a.join()).join(';')].join('|'); if (key === paintKey) return;
    const mine = ++paintTurn, now = () => mine === paintTurn && view === v && shown === ship.n;
    if (paintOf[ship.n] === NONE) { paintKey = key; sharpen = () => {}; v.paints(false); await paintList(); return; }
    const l = await paintList(); if (!l || !now() || !v.paint()) return;
    const coat = v.paint(), parts = fittedAt.slice(), who = { cls: ship.cn || '', name: ship.n };
    const hull = v.hasCoat('') ? null : shape3(() => App.call('game.paintShip', who));
    const r = await App.call('game.paintLook', { ...who, paint: byName(l), parts }); if (!r || !now()) return;
    const todo = parts.map(([n, c], i) => [n, c, r[i + 1]]).filter((x) => x[2] && !bare.has(x[0])), looks = new Map(), all = [r[0], ...todo.map((x) => x[2])], shapes = new Map();
    for (const [n] of todo) if (!v.hasCoat(n) && !shapes.has(n)) shapes.set(n, shape3(() => App.call('game.paintPart', n)));
    if (!await Paint3D.fetch(coat, all, Paint3D.ask, now, Paint3D.FIRST)) return;
    const h = await hull; if (!now()) return;
    if (r[0] && (h || v.hasCoat(''))) { if (h) v.coat('', h); looks.set('', r[0]); }
    v.paints(true); if (looks.size) v.dress(new Map([...v.dressNow(), ...looks]));
    let from = performance.now();
    for (const [n, c, mats] of todo) {
      if (!v.hasCoat(n)) { const m = await shapes.get(n); if (!now()) return; if (!m) { bare.add(n); continue; } v.coat(n, m); }
      looks.set(`${n}|${c}`, mats);
      if (performance.now() - from > 7) { await new Promise((go) => setTimeout(go, 0)); from = performance.now(); if (!now()) return; }
    }
    v.dress(looks); paintKey = key;
    let sharp = 0;
    sharpen = async (near) => { const max = Paint3D.sizes()[near ? 1 : 0]; if (max <= sharp || !now()) return; sharp = max; await Paint3D.fetch(coat, all, Paint3D.ask, now, max, () => v.dress(looks)); };
    await sharpen(v.near());
  }
  let sharpen = () => {}; const bare = new Set(); // parts without a painted shape
  const shape3 = (ask) => { const p = ask().then((r) => (r ? Paint3D.unpack(Paint3D.bytes(r)) : null)).catch((e) => { console.warn('painted shape: ' + e.message); return null; }); return p; };

  // The parts fitted right now, on the ship. Only shapes not seen yet are read; a part just swapped in glows.
  let turn = 0, listKey = '', was = null;
  async function dress(ship, parts) {
    const key = ship.n + JSON.stringify(parts);
    if (key === listKey) return;
    listKey = key; const mine = ++turn, late = () => mine !== turn;
    const before = was && was.n === ship.n ? was.at : null;
    try {
      const f = await App.call('game.shipFit', { cls: ship.cn || '', name: ship.n, list: parts });
      if (late()) return;
      if (!f) { view.put([]); return; }
      // read all at once, handed to the graphics card a few at a time, so the app never stands still for them
      const mineView = view, asked = [...new Set(f.at.map((a) => a[0]))].filter((k) => !view.has(k)).map((k) => [k, App.call('game.partShape', k)]);
      for (const [, p] of asked) p.catch(() => {});
      let from = performance.now();
      for (const [k, p] of asked) {
        const r = await p; if (view !== mineView) return;
        if (!view.has(k)) view.shape(k, r ? bytes(r) : null);
        if (performance.now() - from > 7) { await new Promise((go) => setTimeout(go, 0)); from = performance.now(); if (late() || view !== mineView) return; }
      }
      if (late()) return;
      const now = performance.now(), at = new Map(parts.map(([q, c]) => [q, c]));
      was = { n: ship.n, at };
      fittedAt = [...new Map(f.at.map(([k, , , , c]) => [`${k}|${c}`, [k, c]])).values()];
      view.put(f.at.map(([k, m, i, q, c]) => ({ key: k, cls: c, m, hull: i < 0, name: i < 0 ? doorName(q) : '', fresh: before && i >= 0 && before.get(parts[i][0]) !== parts[i][1] ? now : 0 })));
      lights(); coatShip().catch((e) => console.warn('ship paint: ' + e.message));
    } catch (e) { if (!late()) listKey = ''; console.warn('3D parts: ' + e.message); }
  }
  const bytes = (d) => { const u = d instanceof Uint8Array ? d : new Uint8Array(d.data || d); return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength); };

  function place(ship, data, parts) {
    if (!el && !build()) return repaint();
    slot.classList.add('has3d'); slot.closest('.spic-head').classList.add('with3d');
    if (big) { /* it stays in front; the panel behind it was redrawn */ } else slot.append(el);
    if (shown !== ship.n) {
      shown = ship.n; listKey = ''; was = null; paintKey = ''; paintTurn++; fittedAt = []; view.load(data.buf); view.reset();
      gun.sides = ship.sf === 4 ? [1, 1, 1, 1] : ship.sf === 1 ? [1] : []; gun.downs = 0; gun.col = colours(); mend();
      el.querySelector('.d3-kind').textContent = KIND[ship.sf] || 'No shield';
      el.querySelector('[data-d3="shield"]').hidden = !ship.sf;
    } else { gun.col = colours(); levels(); hud(); }
    lights();
    dress(ship, parts);
  }
  // after the calculator drew a ship: root holds [data-ship3d] round its picture; again() draws it once more.
  // parts: what is fitted, [[mount path, the part's class name]]
  // range: what it can take and deal, for the shooting ({ sh: shield, hull, dps, mis: one missile })
  function mount(root, ship, parts, again, range) {
    latest = parts; ship0 = ship; nums = range || {};
    if (POP && 'paint' in ship && (paintOf[ship.n] || '') !== ship.paint) { paintOf = { ...paintOf, [ship.n]: ship.paint }; if (!ship.paint) delete paintOf[ship.n]; paintKey = ''; if (shown === ship.n) coatShip().catch(() => {}); }
    if (popped) App.call('game.pop3d', { ...forPop(), follow: true }).catch(() => {});
    slot = root.querySelector('[data-ship3d]'); repaint = again; wanted = ship.n;
    if (!slot || off || !window.Holo3D || (App.S.boot && App.S.boot.platform === 'web')) return;
    if (!on) { slot.insertAdjacentHTML('beforeend', '<button class="d3-open" title="See this ship in 3D">3D</button>'); slot.querySelector('.d3-open').onclick = () => set(true); return; }
    if (shapes.has(ship.n)) { const d = shapes.get(ship.n); if (d) place(ship, d, parts); else noGame(slot); return; }
    slot.insertAdjacentHTML('beforeend', '<span class="d3-wait">Loading 3D…</span>');
    const here = slot;
    App.call('game.shipShape', ship.n).then((r) => {
      let d = null;
      if (r && r.data) { d = { buf: bytes(r.data) }; Holo3D.unpack(d.buf); }
      shapes.set(ship.n, d); if (shapes.size > 8) shapes.delete(shapes.keys().next().value);
      if (!d) setTimeout(() => { if (shapes.get(ship.n) === null) shapes.delete(ship.n); }, 60000); // the game may be there later
      if (wanted === ship.n && slot && slot.isConnected && on) { const w = slot.querySelector('.d3-wait'); if (w) w.remove(); if (d) place(ship, d, latest); else noGame(slot); }
    }).catch(() => { const w = here.querySelector('.d3-wait'); if (w) w.remove(); });
  }
  // no shape: when that's because the game wasn't found, a button to say where it is
  async function noGame(here) {
    try {
      const s = await App.call('gamelog.status');
      if (!s || !s.available || s.data || !here.isConnected || here.querySelector('.d3-open')) return;
      here.insertAdjacentHTML('beforeend', '<button class="d3-open" title="The 3D ships are read from your own Star Citizen files, and the game was not found on this PC">3D: choose game folder…</button>');
      here.querySelector('.d3-open').onclick = () => GameFolder.pick();
    } catch {}
  }
  // the game's folder changed: ships that had no shape are asked for again
  function retry() {
    for (const [k, v] of shapes) if (!v) shapes.delete(k);
    if (slot && slot.isConnected && repaint) repaint();
  }
  if (POP && window.Perf) Perf.follow();
  // another level (Settings › Performance): the view is made again, the way that level draws
  addEventListener('perf-level', () => {
    if (!el) return;
    if (gun.on) aim(false);
    grow(false); const gl = el.querySelector('canvas').getContext('webgl2'); view.stop(); el.remove(); el = null; view = null; shown = ''; listKey = ''; was = null; paintKey = ''; paintTurn++;
    const x = gl && gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
    if (slot && slot.isConnected) repaint();
  });
  window.Ship3D = { mount, retry, view: () => view };
})();
