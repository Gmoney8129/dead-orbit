// Settings › Game Overlay Look (desktop, Windows): drag the overlay's cards to where you want them
// over the game, give each card its own colour / see-through / size / compact look, and keep
// named profiles ("Mining", "Combat", "Hauling") swapped here or with the Next overlay profile key.
// Saved by main.js (overlay_prefs) through game.overlayPrefs; cleaned by src/core/overlay-style.js.
window.OverlayLook = (() => {
  const { esc } = UI;
  const NAMES = { location: 'Your spot', nav: 'Directions', crew: 'Crew', timers: 'Timers', sos: 'SOS', quantum: 'Quantum', vitals: 'Warnings', pins: 'Pinned rows', guide: 'Heading tape', flight: 'Flight', ship: 'Ship', power: 'Power', combat: 'Combat', body: 'Character', contract: 'Contract', foot: 'Hide key hint', '*': 'Every card' };
  const EDGE = { location: '#36c6ff', nav: '#ffb547', crew: '#6be3ff', timers: '#5be89a', sos: '#ff4d5e', quantum: '#b48cff', vitals: '#ff5a5a', pins: '#36c6ff', guide: '#7fd8ff', flight: '#36c6ff', ship: '#5be89a', power: '#ffd166', combat: '#ff7a5a', body: '#6be3ff', contract: '#ffb547', foot: '#7d93a3' };
  // The little screen is the game's window drawn to scale. A card showing over the game now is drawn where and
  // as big as it really is (live, from the overlay); the others get about their usual size (pixels at size 100%).
  const TALL = { location: 92, nav: 96, crew: 78, timers: 62, sos: 78, quantum: 62, vitals: 46, pins: 70, guide: 38, flight: 182, ship: 116, power: 78, combat: 120, body: 178, contract: 73, foot: 14 };
  const COMPACT = { location: 0.6, nav: 0.64, crew: 0.68, timers: 0.68, sos: 0.7, quantum: 0.86, vitals: 0.9, pins: 0.87, flight: 0.82, ship: 0.67, power: 0.81, combat: 0.8, body: 0.88, contract: 0.71 };
  const WIDE = { guide: 420, pins: 360, foot: 165 };
  const STACK = { side: 18, top: 90, bottom: 110, gap: 8 }; // overlay.css .cards
  let live = null, spots = {}, watch = null;
  let liveAt = 0, savedAt = 0; // the live sizes are from before the last change until the overlay has drawn it
  let P = null, root = null, pick = '*';
  let step = 1, size = null; // small moves: pixels a press, and the game window's size once the overlay says it
  let draft = '', dragging = false; // a profile name being typed stays when the panel is drawn again

  const keyName = (k) => (k ? k.replace('Control', 'Ctrl') : 'none');
  async function look() { liveAt = Date.now(); try { live = await App.call('game.overlayCards'); } catch { live = null; } if (live && live.w > 100 && live.h > 100) size = { w: live.w, h: live.h }; else live = null; }
  async function load() { try { [P] = await Promise.all([App.call('game.overlayPrefs'), look()]); } catch { P = null; } }
  async function save(patch, quiet) {
    try { P = await App.call('game.overlayPrefs', patch); savedAt = Date.now(); paint(); if (window.GameLink && GameLink.take) GameLink.take(P); if (!quiet) FX.sound('confirm'); return true; }
    catch (e) { UI.toast('Game overlay', e.message, 'error'); return false; }
  }

  function html() {
    return `<section class="panel ol-panel" style="--i:1" id="ol-panel">
      <div class="panel-title">Game Overlay Look<span class="grow"></span><span class="count" id="ol-state"></span></div>
      <div id="ol-body"><p class="hint">Loading…</p></div>
    </section>`;
  }

  const everySize = () => ((P.style || {})['*'] || {}).size || 1;
  // about how tall a card gets with everything on it
  function usual(id, spot = !!(P.layout || {})[id]) {
    const k = { ...((P.style || {})['*'] || {}), ...((P.style || {})[id] || {}) }, own = id === 'guide' || id === 'foot', z = (P.scale || 1) * (own ? everySize() : k.size || 1);
    const w = (WIDE[id] || 290) * z, h = (TALL[id] || 80) * z * (k.compact && !own ? COMPACT[id] || 0.7 : 1);
    if (!P.grid || P.snap === false || id === 'foot' || !spot) return { w, h };
    const f = OverlayGrid.fit(w, h, square()); // whole squares, as the overlay does
    return { w: f.w, h: id === 'pins' ? h : f.h };
  }
  const square = () => { const s = dims(); return P.grid ? OverlayGrid.cell(s.w, s.h, P.grid, (P.scale || 1) * everySize()) : null; };
  const shown = (id) => !(P.cards && P.cards[id] === false);
  // where every card sits on the game's screen, in its pixels: { x, y, w, h, own, now }. The same rules as the overlay's
  // stack: down (or up) from the corner, and on in a second column, inward, when the window is full.
  function plan() {
    const { w: W, h: H } = dims(), L = P.layout || {}, S = (P.scale || 1) * everySize(), out = {}, now = (live && live.cards) || {};
    const corner = P.corner || 'top-right', up = /bottom/.test(corner), right = /right/.test(corner);
    const stack = (P.layoutIds || []).filter((k) => k !== 'guide' && k !== 'pins' && !L[k] && shown(k));
    const old = savedAt >= liveAt;
    const box = (id) => {
      const r = now[id], p = L[id] || {}, u = usual(id);
      if (!p.w && !p.h) return r && !(old && L[id]) ? { w: r[2], h: r[3] } : u;
      // resized: just that big, unless its words need more room even at half size
      const w = p.w ? p.w * W : u.w, h = p.h ? p.h * H : (id === 'pins' && r ? r[3] : u.h) * (w / u.w);
      return { w, h: r && !old ? Math.max(p.h ? h : 0, r[3]) : h };
    };
    const gap = STACK.gap * S, side = STACK.side * S, start = up ? H - STACK.bottom * S : STACK.top * S;
    let edge = start, off = 0, wide = 0, last = start; // off: how far inward this column starts, wide: its widest card
    // the ones over the game now are where the overlay has them; the rest go on after the last one
    for (const id of stack) if (now[id]) { const [x, y, w, h] = now[id]; out[id] = { x, y, w, h, own: false, now: true }; const d = right ? W - side - w - x : x - side; if (d > off + 5) { off = d; wide = w; edge = start; } if (d > off - 5) { wide = Math.max(wide, w); edge = up ? Math.min(edge, y - gap) : Math.max(edge, y + h + gap); } }
    for (const id of stack) {
      if (out[id]) continue;
      const b = box(id);
      if (edge !== start && (up ? edge - b.h < 20 * S : edge + b.h > H - 20 * S)) { edge = start; off += wide + gap; wide = 0; }
      wide = Math.max(wide, b.w);
      const x = right ? W - side - b.w - off : side + off;
      out[id] = { x, y: up ? edge - b.h : edge, ...b, own: false, now: false };
      edge += (up ? -1 : 1) * (b.h + gap);
    }
    if (!off) last = edge; else last = up ? 20 * S : H - 20 * S;
    for (const id of P.layoutIds || []) {
      if (out[id]) continue;
      const b = box(id), p = L[id], r = now[id];
      if (p) out[id] = { x: Math.min(p.x * W, Math.max(0, W - b.w)), y: Math.min(p.y * H, Math.max(0, H - b.h)), ...b, own: true, now: !!r }; // the overlay keeps a card inside the window
      else if (r) out[id] = { x: r[0], y: r[1], ...b, own: false, now: true };
      else if (id === 'guide') out[id] = { x: (W - b.w) / 2, y: 14 * S, ...b, own: false, now: false };
      else { let y = (H - b.h) / 2; let beside = 0; if (id === 'pins' && right) { if (!up && Math.max(y, last) + b.h > H) beside = off + wide + gap; else y = up ? Math.min(y, last - b.h) : Math.max(y, last); } out[id] = { x: beside ? Math.max(0, W - side - beside - b.w) : id === 'pins' || right ? W - side - b.w : side, y: Math.max(0, Math.min(H - b.h, y)), ...b, own: false, now: false }; }
    }
    return out;
  }
  // one card's top-left corner, as fractions of the window
  function at(id) { const r = plan()[id], s = dims(); return r ? [r.x / s.w, r.y / s.h, r.own] : [0, 0, false]; }
  const pc = (v, n) => ((v / n) * 100).toFixed(3) + '%';
  const topOf = (v, n) => `min(${pc(v, n)}, calc(100% - 14px))`; // the smallest boxes are drawn taller than they are: still all on the little screen
  function cardsHtml() {
    const s = dims(); spots = plan();
    return (P.layoutIds || []).filter((id) => shown(id) || id === pick).map((id) => { const r = spots[id]; return `<div class="ol-card ${r.own ? 'moved' : ''} ${r.now ? 'now' : ''} ${pick === id ? 'on' : ''} ${shown(id) ? '' : 'off'}" data-olcard="${id}" title="${esc(NAMES[id])}${shown(id) ? (r.now ? '' : ': shows when there is something to show') : ': switched off'}" style="left:${pc(r.x, s.w)};top:${topOf(r.y, s.h)};width:${pc(r.w, s.w)};height:${pc(r.h, s.h)};--edge:${((P.style || {})[id] || {}).color || ((P.style || {})['*'] || {}).color || EDGE[id]}">${id === 'foot' ? 'Hint' : esc(NAMES[id])}<i class="ol-size" data-olsize title="Drag to resize"></i></div>`; }).join('');
  }
  // follow the overlay while the panel is open: cards come, go and grow
  async function follow() {
    if (!root || !document.contains(root.querySelector('#ol-screen'))) return;
    if (document.hidden || dragging || moving || holding) return;
    const was = savedAt >= liveAt ? '' : JSON.stringify([live, size]); await look();
    const box = root.querySelector('#ol-ghosts');
    if (!P || !box || dragging || moving || holding || JSON.stringify([live, size]) === was) return;
    root.querySelector('#ol-screen').style.aspectRatio = ratio().toFixed(3);
    box.innerHTML = cardsHtml();
    const w = root.querySelector('#ol-where'); if (w) w.innerHTML = where();
  }
  const ratio = () => { const s = dims(); return Math.min(4, Math.max(0.5, s.w / s.h)); };

  function paint() {
    const body = root && root.querySelector('#ol-body');
    if (!body || dragging) return;
    const act = document.activeElement, held = act && root.contains(act) ? (act.id === 'ol-screen' ? '#ol-screen' : act.dataset.olnudge ? `[data-olnudge="${act.dataset.olnudge}"]` : act.dataset.olstep ? `[data-olstep="${act.dataset.olstep}"]` : '') : '';
    const typing = document.activeElement && document.activeElement.id === 'ol-pname' ? document.activeElement.selectionStart : null;
    if (!P) { body.innerHTML = '<p class="hint">The game overlay needs the desktop app on Windows.</p>'; return; }
    const ids = P.layoutIds || [];
    const k = { ...((P.style || {})['*'] || {}), ...(pick === '*' ? {} : (P.style || {})[pick] || {}) }, own = (P.style || {})[pick] || {};
    const prof = P.profiles || [], have = new Set(prof.map((x) => x.id));
    const ready = [['mining', 'Mining'], ['combat', 'Combat'], ['hauling', 'Hauling'], ['telemetry', 'Full telemetry']].filter(([id]) => !have.has(id));
    root.querySelector('#ol-state').textContent = P.profile ? 'Profile: ' + ((prof.find((x) => x.id === P.profile) || {}).name || '') : prof.length ? 'Custom' : '';
    body.innerHTML = `
      <p class="hint">Drag a card to where you want it over the game: it snaps to the grid and into line with the other cards (hold Alt to drag freely). Drag its bottom right corner to resize it. This is your game's screen drawn to scale: bright cards show over the game now, faint ones when there is something to show. Click a card to move it a little at a time or change its look; switch cards on and off below.</p>
      <div class="ol-screen" id="ol-screen" tabindex="0" role="group" aria-label="Your game screen. The arrow keys move the picked card." style="aspect-ratio:${ratio().toFixed(3)};--r:${ratio().toFixed(3)}">
        ${P.grid ? `<div class="ol-grid" style="--gx:${pc(square().x, dims().w)};--gy:${pc(square().y, dims().h)}"></div>` : ''}
        <span class="ol-screen-tag">Your game</span>
        <div id="ol-ghosts">${cardsHtml()}</div>
        <div class="ol-line x" id="ol-linex" hidden></div><div class="ol-line y" id="ol-liney" hidden></div>
      </div>
      <div class="ol-gridbar">
        <span class="label">Grid</span><div class="mn-chips">${OverlayGrid.SIZES.map(([n, l]) => `<button class="mn-chip nv-sm ${P.grid === n ? 'on' : ''}" data-olgrid="${n}" aria-pressed="${P.grid === n}"${n ? ` title="Squares of ${n} pixels"` : ''}>${l}</button>`).join('')}</div>
        <button class="mn-chip nv-sm ${P.snap ? 'on' : ''}" data-olsnap="${P.snap ? 0 : 1}" aria-pressed="${!!P.snap}" title="A dragged card lands on the grid, or in line with another card, the screen's edges or its middle. Hold Alt to drag freely.">${P.snap ? '✓ ' : ''}Snap into line</button>
        <button class="btn-secondary nv-sm" data-oltidy ${Object.keys(P.layout || {}).some(shown) ? '' : 'disabled'} title="Puts every card you moved on the grid, in straight columns, with room for each one to fill up">Line up my cards</button>
        ${before ? '<button class="btn-ghost nv-sm" data-olundo>Undo</button>' : ''}
      </div>
      <div class="ol-nudge">
        <div class="ol-pad">${ARROWS.map(([d, l, p]) => `<button data-olnudge="${d}" aria-label="${sizing ? SIZE_WORDS[d] : 'Move ' + l}" title="${sizing ? SIZE_WORDS[d] : 'Move ' + l}" ${pick === '*' ? 'disabled' : ''}><svg viewBox="0 0 20 20"><path d="${p}"/></svg></button>`).join('')}</div>
        <div class="ol-nudge-t">
          <div><b>Small moves</b> <span class="hint" id="ol-where">${where()}</span></div>
          <div class="mn-chips"><button class="mn-chip nv-sm ${sizing ? '' : 'on'}" data-olmode="move" aria-pressed="${!sizing}">Move</button><button class="mn-chip nv-sm ${sizing ? 'on' : ''}" data-olmode="size" aria-pressed="${sizing}">Resize</button>${resized(pick) ? '<button class="btn-ghost nv-sm" data-olunsize>Usual size</button>' : ''}</div>
          <div class="mn-chips">${[1, 5, 20].map((n) => `<button class="mn-chip nv-sm ${step === n ? 'on' : ''}" data-olstep="${n}" aria-pressed="${step === n}">${n} px</button>`).join('')}${P.grid ? `<button class="mn-chip nv-sm ${step === 'grid' ? 'on' : ''}" data-olstep="grid" aria-pressed="${step === 'grid'}">1 square</button>` : ''}</div>
          <p class="hint">Use the arrows here or on your keyboard (hold Shift for 10 times as far). While you do, the overlay stays up over the game so you can see it. <b>Resize</b>: right and left make the card wider or narrower, down and up taller or shorter; its words grow and shrink with it.</p>
        </div>
      </div>
      <div class="ol-row">
        <button class="btn-ghost" data-olreset="${pick === '*' ? 'all' : pick}">${pick === '*' ? 'Put every card back in the corner' : `Put ${esc(NAMES[pick])} back in the corner`}</button>
        <label class="field ol-corner"><span class="label">Corner for the stack</span><select class="holo" id="ol-corner">${['top-right', 'top-left', 'bottom-right', 'bottom-left'].map((c) => `<option value="${c}" ${P.corner === c ? 'selected' : ''}>${c.replace('-', ' ')}</option>`).join('')}</select></label>
      </div>

      <div class="label ol-h">Cards to show <small>click one to switch it on or off</small></div>
      <div class="mn-chips ol-cards">${Object.keys(P.cards || {}).map((id) => `<button class="mn-chip nv-sm ${P.cards[id] ? 'on' : ''}" data-olshow="${id}" aria-pressed="${!!P.cards[id]}">${P.cards[id] ? '✓ ' : ''}${esc((P.cardNames || {})[id] || NAMES[id] || id)}</button>`).join('')}</div>
      <p class="hint">A card shows once the game sends something for it. SOS calls from the crew always show.</p>

      <div class="label ol-h">Look <small>${pick === '*' ? 'every card (a card’s own colour wins; Size resizes them all)' : esc(NAMES[pick])}</small></div>
      <label class="field ol-pickf"><span class="label">Change the look of</span><select class="holo" id="ol-pick">${['*', ...ids].map((id) => `<option value="${id}" ${pick === id ? 'selected' : ''}>${esc(NAMES[id])}${(P.style || {})[id] ? ' •' : ''}</option>`).join('')}</select></label>
      ${pick === 'guide' || pick === 'foot' ? `<p class="hint">The ${pick === 'guide' ? 'heading tape' : 'hide key hint'} keeps its own look; you can still move and resize it.</p>` : `<div class="ol-look">
        <label class="ol-col"><span>Colour</span><input type="color" id="ol-color" value="${k.color || EDGE[pick] || '#36c6ff'}"><button class="btn-ghost" data-olnocolor ${own.color || (pick === '*' && k.color) ? '' : 'hidden'}>Default</button></label>
        <label class="sl"><span>See-through</span><input type="range" id="ol-alpha" min="0.15" max="1" step="0.05" value="${k.alpha ?? 0.72}"><b>${Math.round((1 - (k.alpha ?? 0.72)) * 100)}%</b></label>
        <label class="sl"><span>Size</span><input type="range" id="ol-size" min="0.7" max="1.6" step="0.05" value="${k.size ?? 1}"><b>${Math.round((k.size ?? 1) * 100)}%</b></label>
        <label class="tog"><input type="checkbox" id="ol-compact" ${k.compact ? 'checked' : ''}><span class="track"><span class="knob"></span></span><span>Compact (no small print)</span></label>
        <button class="btn-ghost" data-olunstyle ${Object.keys(own).length ? '' : 'hidden'}>Reset this look</button>
      </div>`}

      <div class="label ol-h">Profiles <small>which cards show, where, and how they look · next profile in game: <b>${esc(keyName((P.cardKeys || {}).profile))}</b></small></div>
      <div class="mn-chips">${prof.map((x) => `<span class="ol-prof ${P.profile === x.id ? 'on' : ''}"><button class="mn-chip nv-sm ${P.profile === x.id ? 'on' : ''}" data-oluse="${esc(x.id)}" title="Use it now">${P.profile === x.id ? '✓ ' : ''}${esc(x.name)}</button><button class="ol-x" data-oldel="${esc(x.id)}" title="Delete ${esc(x.name)}">✕</button></span>`).join('') || '<span class="hint">No profiles yet.</span>'}</div>
      <div class="ol-row">
        <input class="holo" id="ol-pname" maxlength="24" placeholder="Name your own, e.g. Night raid" value="${esc(draft)}">
        <button class="btn-secondary" id="ol-psave">Save as a profile</button>
        ${ready.length ? `<span class="hint">Ready-made:</span>${ready.map(([id, n]) => `<button class="mn-chip nv-sm" data-olpreset="${id}">+ ${n}</button>`).join('')}` : ''}
        <label class="field ol-corner"><span class="label">Next profile key</span><select class="holo" id="ol-pkey">${(P.cardKeyChoices || []).map((c) => `<option value="${esc(c)}" ${(P.cardKeys || {}).profile === c ? 'selected' : ''}>${esc(keyName(c))}</option>`).join('')}</select></label>
      </div>
      <p class="hint">To make your own: switch on the cards you want above, type a name and save. Saving with the same name again updates that profile.</p>`;
    if (held) { const n = body.querySelector(held); if (n) n.focus({ preventScroll: true }); }
    if (typing != null) { const n = body.querySelector('#ol-pname'); n.focus({ preventScroll: true }); try { n.setSelectionRange(typing, typing); } catch {} }
  }
  // ---- small moves ----
  const ARROWS = [['up', 'up', 'M10 4 L18 16 L2 16 Z'], ['left', 'left', 'M4 10 L16 2 L16 18 Z'], ['down', 'down', 'M10 16 L2 4 L18 4 Z'], ['right', 'right', 'M16 10 L4 18 L4 2 Z']];
  const SIZE_WORDS = { up: 'Shorter', left: 'Narrower', down: 'Taller', right: 'Wider' };
  let sizing = false; // the arrows resize the picked card instead of moving it
  const resized = (id) => { const p = (P.layout || {})[id]; return !!(p && (p.w || p.h)); };
  const DIR = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const dims = () => size || { w: (window.screen && window.screen.width) || 1920, h: (window.screen && window.screen.height) || 1080 };
  function where() {
    if (pick === '*') return 'Click a card first.';
    const p = (P.layout || {})[pick], s = dims(), r = plan()[pick];
    return `${esc(NAMES[pick])}: ${p ? `${Math.round(p.x * s.w)} px from the left, ${Math.round(p.y * s.h)} px from the top` : 'in the corner stack'}${r ? `, ${Math.round(r.w)} × ${Math.round(r.h)} px` : ''}`;
  }
  // Moves add up while one is on its way to the overlay, so holding an arrow is smooth. A card still in
  // the stack starts from where the overlay really shows it.
  // show the overlay over the game for a few seconds, with every card where the little screen has it
  function adjust(id) {
    const at = plan();
    return App.call('game.overlayAdjust', id, (P.layoutIds || []).filter((k) => shown(k) && !at[k].now).map((k) => ({ id: k, name: k === 'foot' ? 'Hint' : NAMES[k], x: at[k].x, y: at[k].y, w: at[k].w, h: at[k].h })));
  }
  // a card resized to w by h pixels, as saved: { x, y, w, h } in fractions. One against the screen's right or bottom
  // edge grows the other way, so it stays on the screen. The hint and the pinned rows follow their width.
  function sizeFor(id, r, w, h) {
    const s = dims(), W = Math.min(s.w, Math.max(id === 'foot' ? 70 : 100, w)), H = Math.min(s.h, Math.max(16, h)), flat = id === 'foot' || id === 'pins';
    const at = { x: Math.max(0, Math.min(r.x, s.w - W)) / s.w, y: (flat ? r.y : Math.max(0, Math.min(r.y, s.h - H))) / s.h };
    return flat ? { ...at, w: W / s.w } : { ...at, w: W / s.w, h: H / s.h };
  }
  const by = (e) => (step === 'grid' ? P.grid : step * (e.shiftKey ? 10 : 1));
  let todo = [0, 0], moving = false, holding = null, settleT = null, lastMove = 0;
  async function nudge(dir, by) {
    if (!P || pick === '*' || !DIR[dir]) return;
    todo[0] += DIR[dir][0] * by; todo[1] += DIR[dir][1] * by;
    if (moving) return;
    moving = true; clearTimeout(settleT);
    try {
      while (todo[0] || todo[1]) {
        const id = pick, [dx, dy] = todo;
        todo = [0, 0];
        const r = await adjust(id).catch(() => null);
        if (r && r.w > 100 && r.h > 100) size = { w: r.w, h: r.h };
        const s = dims(), a = at(id), fresh = Date.now() - lastMove > 800;
        // from where it really is: a card kept inside the window can be higher up than its saved spot
        const from = (fresh && r && r.spot) || (P.layout || {})[id] || (r && r.spot) || { x: a[0], y: a[1] };
        lastMove = Date.now();
        // d pixels on from v, or that many squares on the grid step
        const on = (v, d, g) => (d && step === 'grid' && g ? OverlayGrid.step(v, Math.sign(d), g) + Math.sign(d) * (Math.round(Math.abs(d) / P.grid) - 1) * g : Math.round(v) + d);
        const go = (v, d, n, g) => Math.min(0.995, Math.max(0, on(v * n, d, g) / n)), sq = square() || {}, old = (P.layout || {})[id] || {};
        let to;
        if (sizing) { const q = plan()[id]; to = { ...sizeFor(id, q, dx ? on(q.x + q.w, dx, sq.x) - q.x : q.w, dy ? on(q.y + q.h, dy, sq.y) - q.y : q.h) }; }
        else to = { ...old, x: go(from.x, dx, s.w, sq.x), y: go(from.y, dy, s.h, sq.y) };
        P = await App.call('game.overlayPrefs', { layout: { ...(P.layout || {}), [id]: to } }); savedAt = Date.now();
        await adjust(id).catch(() => null); // and at its new spot
        const c = root && root.querySelector(`[data-olcard="${id}"]`), p = P.layout[id];
        if (c && p) { const q = plan()[id]; c.style.left = pc(q.x, s.w); c.style.top = topOf(q.y, s.h); c.style.width = pc(q.w, s.w); c.style.height = pc(q.h, s.h); c.classList.add('moved'); }
        const w = root && root.querySelector('#ol-where');
        if (w) w.textContent = where();
      }
    } catch (e) { todo = [0, 0]; UI.toast('Game overlay', e.message, 'error'); }
    moving = false;
    settleT = setTimeout(async () => { await look(); if (!moving && !holding && !dragging) { paint(); if (window.GameLink && GameLink.take) GameLink.take(P); } }, 500);
  }
  const letGo = () => { if (holding) { clearTimeout(holding); holding = null; } };
  function hold(dir, by) {
    letGo();
    nudge(dir, by);
    const again = () => { nudge(dir, by); holding = setTimeout(again, 60); };
    holding = setTimeout(again, 350);
  }
  function choose(id) { if (pick !== id) todo = [0, 0]; pick = id; }

  // Line up my cards: the layout from before stays for one Undo
  let before = null;
  async function tidy() {
    const s = dims(), at = plan(), boxes = {}, was0 = P.layout || {};
    for (const id of Object.keys(P.layout || {})) if (shown(id) && at[id]) boxes[id] = { ...at[id], h: (was0[id] || {}).h ? at[id].h : Math.max(at[id].h, usual(id).h) };
    const was = P.layout, to = OverlayGrid.tidy(boxes, s.w, s.h, (P.grid || 20) * (P.scale || 1) * everySize());
    before = was;
    if (!(await save({ layout: { ...was, ...Object.fromEntries(Object.keys(to).map((id) => [id, { ...was[id], ...to[id] }])) } }))) { before = null; paint(); return; }
    seen(Object.keys(boxes)[0]);
  }
  // keep the overlay up over the game for a few seconds, to see the change there
  const seen = (id) => adjust(id).then(() => setTimeout(follow, 300)).catch(() => {});
  function lines(x, y) {
    const s = dims();
    for (const [k, v, n, side] of [['x', x, s.w, 'left'], ['y', y, s.h, 'top']]) { const e = root.querySelector('#ol-line' + k); if (!e) continue; e.hidden = v == null; if (v != null) e.style[side] = pc(v, n); }
  }

  async function saveProfile() {
    const el = root.querySelector('#ol-pname'), name = draft.trim();
    if (!name) { UI.toast('Game overlay', 'Type a name for the profile first.', 'error'); el.focus(); return; }
    draft = '';
    if (await save({ saveProfile: name })) UI.toast('Game overlay', `Saved “${name}”.`, 'success');
    else { draft = name; paint(); }
  }

  function lookPatch(change) {
    const style = JSON.parse(JSON.stringify(P.style || {}));
    const cur = { ...(style[pick] || {}), ...change };
    for (const k of Object.keys(cur)) if (cur[k] === '' || cur[k] == null || cur[k] === false) delete cur[k];
    if (Object.keys(cur).length) style[pick] = cur; else delete style[pick];
    return { style };
  }

  function wire(el) {
    root = el; dragging = false; letGo();
    const panel = root.querySelector('#ol-panel');
    if (!panel) return;
    load().then(paint);
    clearInterval(watch); watch = setInterval(follow, 2000);
    let drag = null;
    panel.addEventListener('pointerdown', (e) => {
      const n = e.target.closest('[data-olnudge]');
      if (n) { if (!n.disabled && e.button === 0) { n.setPointerCapture(e.pointerId); hold(n.dataset.olnudge, by(e)); } return; }
      const c = e.target.closest('[data-olcard]');
      if (!c) return;
      const box = panel.querySelector('#ol-screen').getBoundingClientRect(), r = c.getBoundingClientRect();
      dragging = true;
      const id = c.dataset.olcard, own = (P.layout || {})[id], me = { ...spots[id] };
      // out of the stack it gets the size it has with a spot of its own (whole squares, with the grid)
      if (!own) { const u = usual(id, true); me.w = u.w; if (id !== 'pins') me.h = me.now && square() && P.snap && id !== 'foot' ? OverlayGrid.fit(u.w, me.h, square()).h : Math.max(me.h, u.h); }
      drag = { el: c, id, box, me, size: !!e.target.closest('[data-olsize]'), dx: e.clientX - r.left, dy: e.clientY - r.top, ex: r.right - e.clientX, ey: r.bottom - e.clientY, moved: false };
      c.setPointerCapture(e.pointerId);
    });
    panel.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const { box, el: c } = drag;
      if (drag.size) { // its bottom right corner: on the grid lines, or free with Alt
        const s = dims(), r = spots[drag.id], g = P.snap && !e.altKey ? square() : null;
        if (!drag.moved && Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0) === 0 && Math.abs(e.clientX + drag.ex - c.getBoundingClientRect().right) < 1) return;
        let R = ((e.clientX + drag.ex - box.left) / box.width) * s.w, B = ((e.clientY + drag.ey - box.top) / box.height) * s.h;
        if (g) { R = Math.round(R / g.x) * g.x; B = Math.round(B / g.y) * g.y; }
        drag.to = sizeFor(drag.id, r, R - r.x, B - r.y); drag.moved = true;
        c.style.left = drag.to.x * 100 + '%'; c.style.top = drag.to.y * 100 + '%'; c.style.width = drag.to.w * 100 + '%'; if (drag.to.h) c.style.height = drag.to.h * 100 + '%'; c.classList.add('moved', 'dragging');
        const w = root.querySelector('#ol-where'); if (w) w.textContent = `${NAMES[drag.id]}: ${Math.round(drag.to.w * s.w)}${drag.to.h ? ` × ${Math.round(drag.to.h * s.h)}` : ''} px`;
        return;
      }
      let x = Math.min(0.995, 1 - drag.el.offsetWidth / box.width, Math.max(0, (e.clientX - drag.dx - box.left) / box.width)), y = Math.min(0.995, 1 - drag.el.offsetHeight / box.height, Math.max(0, (e.clientY - drag.dy - box.top) / box.height));
      if (!drag.moved && Math.abs(x * box.width - (c.offsetLeft)) + Math.abs(y * box.height - c.offsetTop) < 3) return;
      const me = drag.me;
      if (!drag.moved) { const s = dims(); c.style.width = pc(me.w, s.w); c.style.height = pc(me.h, s.h); }
      if (P.snap && !e.altKey) {
        const s = dims(), near = (P.layoutIds || []).filter((k) => k !== drag.id && spots[k] && shown(k)).map((k) => spots[k]);
        const r = OverlayGrid.snap({ x: ((e.clientX - drag.dx - box.left) / box.width) * s.w, y: ((e.clientY - drag.dy - box.top) / box.height) * s.h, w: me.w, h: me.h }, near, s.w, s.h, square(), (7 * s.w) / box.width);
        x = r.x / s.w; y = r.y / s.h; lines(r.lineX, r.lineY);
      } else lines(null, null);
      drag.moved = true; drag.x = x; drag.y = y;
      c.style.left = (x * 100) + '%'; c.style.top = (y * 100) + '%'; c.classList.add('moved', 'dragging');
    });
    panel.addEventListener('pointerup', () => {
      letGo();
      if (!drag) return;
      const d = drag; drag = null; dragging = false;
      choose(d.id); // dragged roughly there: the arrows fine-tune the same card
      const old = (P.layout || {})[d.id];
      if (d.moved) { before = null; lines(null, null); save({ layout: { ...(P.layout || {}), [d.id]: d.size ? d.to : { ...old, x: d.x, y: d.y } } }, true).then(() => seen(d.id)); }
      else paint();
      const scr = panel.querySelector('#ol-screen');
      if (scr) scr.focus({ preventScroll: true });
    });
    panel.addEventListener('pointercancel', () => { letGo(); lines(null, null); drag = null; dragging = false; paint(); });
    panel.addEventListener('lostpointercapture', letGo);
    panel.addEventListener('keydown', (e) => {
      const dir = /^Arrow(Up|Down|Left|Right)$/.test(e.key) && e.target.closest('#ol-screen, .ol-nudge') ? e.key.slice(5).toLowerCase() : '';
      if (dir && pick !== '*' && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); e.stopPropagation(); nudge(dir, by(e)); return; }
      if (e.key === 'Enter' && e.target.id === 'ol-pname') { e.preventDefault(); saveProfile(); } });
    panel.addEventListener('click', (e) => {
      const t = e.target.closest('button');
      if (!t) return;
      const d = t.dataset;
      if (d.olnudge) { if (!e.detail) nudge(d.olnudge, by(e)); } // Enter or Space on it; the mouse has moved it already
      else if (d.olstep) { step = d.olstep === 'grid' ? 'grid' : +d.olstep; paint(); }
      else if (d.olmode) { sizing = d.olmode === 'size'; paint(); }
      else if ('olunsize' in d) { const { w, h, ...spot } = P.layout[pick]; save({ layout: { ...P.layout, [pick]: spot } }).then(() => seen(pick)); }
      else if (d.olgrid) { if (step === 'grid' && !+d.olgrid) step = 1; save({ grid: +d.olgrid }); }
      else if (d.olsnap) save({ snap: d.olsnap === '1' });
      else if ('oltidy' in d) tidy();
      else if ('olundo' in d) { const l = before; before = null; save({ layout: l }).then(() => seen(Object.keys(l)[0])); }
      else if (d.olshow) save({ cards: { [d.olshow]: !(P.cards || {})[d.olshow] } });
      else if (d.olreset) { const l = { ...(P.layout || {}) }; if (d.olreset === 'all') save({ layout: {} }); else { delete l[d.olreset]; save({ layout: l }); } }
      else if ('olnocolor' in d) save(lookPatch({ color: '' }));
      else if ('olunstyle' in d) { const s = { ...(P.style || {}) }; delete s[pick]; save({ style: s }); }
      else if (d.oluse) save({ useProfile: d.oluse }).then((ok) => ok && UI.toast('Game overlay', 'Profile in use.', 'success'));
      else if (d.oldel) UI.confirm({ title: 'Delete this profile?', text: 'The overlay stays as it is now.', ok: 'Delete', danger: true }).then((ok) => ok && save({ deleteProfile: d.oldel }));
      else if (d.olpreset) save({ addPreset: d.olpreset });
      else if (t.id === 'ol-psave') saveProfile();
    });
    panel.addEventListener('input', (e) => {
      const t = e.target;
      if (t.id === 'ol-pname') draft = t.value;
      if (t.id === 'ol-alpha') t.nextElementSibling.textContent = Math.round((1 - t.value) * 100) + '%';
      if (t.id === 'ol-size') t.nextElementSibling.textContent = Math.round(t.value * 100) + '%';
    });
    panel.addEventListener('change', (e) => {
      const t = e.target;
      if (t.id === 'ol-pick') { choose(t.value); paint(); }
      else if (t.id === 'ol-color') save(lookPatch({ color: t.value }), true);
      else if (t.id === 'ol-alpha') save(lookPatch({ alpha: +t.value }), true);
      else if (t.id === 'ol-size') save(lookPatch({ size: +t.value }), true);
      else if (t.id === 'ol-compact') save(lookPatch({ compact: t.checked }), true);
      else if (t.id === 'ol-corner') save({ corner: t.value }, true);
      else if (t.id === 'ol-pkey') save({ cardKeys: { profile: t.value } });
    });
  }

  // planFor: where the little screen puts the cards, for given settings and overlay (tests)
  return { sizeFor: (id, r, w, h) => sizeFor(id, r, w, h), planFor: (p, l) => { P = p; live = l || null; liveAt = 1; savedAt = 0; size = l ? { w: l.w, h: l.h } : null; return plan(); }, html, wire, reload: () => load().then(paint) };
})();
