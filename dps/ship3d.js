// The DPS Calculator's 3D ship (window.Ship3D): the ship you picked, drawn from the player's own game
// files (src/core/ship-model.js, desktop app), in its own kind of shield. Turn it, zoom in on it, move
// it about, or give it the whole window. No game on this PC, or on a phone: the picture stays.
(function () {
  'use strict';
  const shapes = new Map(); // ship name -> { buf, faces } | null; the last few looked at
  let el = null, view = null, shown = '', wanted = null, off = false, big = false, slot = null;
  let on = true, spin = true, shield = true, guns = true;
  try { on = localStorage.getItem('dp.3d') !== '0'; spin = localStorage.getItem('dp.3dspin') !== '0'; shield = localStorage.getItem('dp.3dshield') !== '0'; guns = localStorage.getItem('dp.3dparts') !== '0'; } catch {}
  const keep = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch {} };
  const KIND = { 1: 'Bubble shield · one round the whole ship', 4: 'Quadrant shields · one for each side' };

  function colours() {
    const s = document.createElement('i'); document.body.append(s);
    const c = ['--accent', '--warn', '--bad'].map((n, i) => { s.style.color = ''; s.style.color = `var(${n})`; const m = (getComputedStyle(s).color.match(/[\d.]+/g) || []).map(Number); return m.length >= 3 ? m.slice(0, 3).map((x) => x / 255) : [[0, 0.9, 1], [1, 0.71, 0.25], [1, 0.3, 0.37]][i]; });
    s.remove(); return c;
  }
  function build() {
    el = document.createElement('div');
    el.className = 'd3';
    el.innerHTML = `<canvas tabindex="0" aria-label="The ship in 3D: drag to turn, wheel to zoom"></canvas>
      <div class="d3-top"><span class="d3-kind"></span></div>
      <div class="d3-bar">
        <button data-d3="in" title="Zoom in" aria-label="Zoom in">+</button><button data-d3="out" title="Zoom out" aria-label="Zoom out">−</button>
        <button data-d3="reset" title="Back to the whole ship (or double click it)">Reset</button>
        <button data-d3="spin" title="Turn slowly by itself">Spin</button><button data-d3="parts" title="Show the guns, turrets, missiles and other parts you fitted">Parts</button><button data-d3="shield" title="Show its shield">Shield</button>
        <button data-d3="big" title="Use the whole window (Esc to close)">⛶ Big</button><button data-d3="pic" title="Back to the picture">Picture</button>
      </div>
      <div class="d3-foot"><span>Drag to turn · wheel to zoom · right-drag to move</span><span>Shape from your game files · © Cloud Imperium</span></div>`;
    const c = el.querySelector('canvas');
    try { view = window.Holo3D && Holo3D.create(c, { controls: true, solid: true }); } catch (e) { console.warn('3D ship: ' + e.message); }
    if (!view) { off = true; el = null; return false; }
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-d3]'); if (!b) return;
      const d = b.dataset.d3;
      if (d === 'in') view.zoomBy(1.5); else if (d === 'out') view.zoomBy(1 / 1.5); else if (d === 'reset') view.reset();
      else if (d === 'spin') { spin = !spin; keep('dp.3dspin', spin); } else if (d === 'shield') { shield = !shield; keep('dp.3dshield', shield); }
      else if (d === 'parts') { guns = !guns; keep('dp.3dparts', guns); }
      else if (d === 'big') grow(!big); else if (d === 'pic') { grow(false); set(false); }
      lights();
    });
    c.addEventListener('keydown', (e) => { const f = { '+': 1.25, '=': 1.25, '-': 0.8 }[e.key]; if (f) { e.preventDefault(); view.zoomBy(f); } });
    return true;
  }
  function lights() {
    if (!view) return;
    view.show({ spin, shield, parts: guns });
    for (const [k, v] of [['spin', spin], ['parts', guns], ['shield', shield], ['big', big]]) { const b = el.querySelector(`[data-d3="${k}"]`); b.classList.toggle('on', v); b.setAttribute('aria-pressed', String(v)); }
    el.querySelector('[data-d3="big"]').textContent = big ? '✕ Close' : '⛶ Big';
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
      await Promise.all([...new Set(f.at.map((a) => a[0]))].filter((k) => !view.has(k)).map(async (k) => { const r = await App.call('game.partShape', k); if (!view.has(k)) view.shape(k, r ? bytes(r) : null); }));
      if (late()) return;
      const now = performance.now(), at = new Map(parts.map(([q, c]) => [q, c]));
      was = { n: ship.n, at };
      view.put(f.at.map(([k, m, i]) => ({ key: k, m, hull: i < 0, fresh: before && i >= 0 && before.get(parts[i][0]) !== parts[i][1] ? now : 0 })));
    } catch (e) { if (!late()) listKey = ''; console.warn('3D parts: ' + e.message); }
  }
  const bytes = (d) => { const u = d instanceof Uint8Array ? d : new Uint8Array(d.data || d); return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength); };

  function place(ship, data, parts) {
    if (!el && !build()) return repaint();
    slot.classList.add('has3d'); slot.closest('.spic-head').classList.add('with3d');
    if (big) { /* it stays in front; the panel behind it was redrawn */ } else slot.append(el);
    if (shown !== ship.n) {
      shown = ship.n; listKey = ''; was = null; view.load(data.buf); view.reset();
      view.set({ faces: ship.sf === 4 ? [1, 1, 1, 1] : ship.sf === 1 ? [1] : [], hull: 1, colors: colours() });
      el.querySelector('.d3-kind').textContent = KIND[ship.sf] || 'No shield';
      el.querySelector('[data-d3="shield"]').hidden = !ship.sf;
    } else view.set({ faces: ship.sf === 4 ? [1, 1, 1, 1] : ship.sf === 1 ? [1] : [], hull: 1, colors: colours() });
    lights();
    dress(ship, parts);
  }
  // after the calculator drew a ship: root holds [data-ship3d] round its picture; again() draws it once more.
  // parts: what is fitted, [[mount path, the part's class name]]
  function mount(root, ship, parts, again) {
    latest = parts;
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
  window.Ship3D = { mount, retry, view: () => view };
})();
