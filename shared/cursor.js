// Dead Orbit — starship cursor. A small fighter flies after the mouse and its twin
// wing guns fire lasers at the aiming reticle (the real click point) on every click.
// Hold the button still on a spot for rapid fire; double-click for a barrel roll.
// Drawn on its own canvas above everything, and only while something moves: once
// the ship has parked there are no frames at all. Text boxes keep the normal text
// cursor. Off on touch screens, and in Settings with "Starship cursor".
window.ShipCursor = (() => {
  const fine = matchMedia('(pointer: fine)').matches;
  const cv = document.createElement('canvas');
  cv.id = 'ship-cursor';
  document.body.appendChild(cv);
  const wide = cv.getContext('2d');
  // Flying about, the ship, its trail and its wingmen fit on a small canvas that travels with them. The one over the
  // whole window (a big screen's worth of pixels to put together every frame) shows only while there is shooting.
  const small = document.createElement('canvas'), near = small.getContext('2d');
  small.id = 'ship-near'; small.style.display = 'none';
  document.body.appendChild(small);
  let ctx = wide, box = 0, wideTill = 0;
  let W = 0, H = 0, dpr = 1;
  let on = false, inside = false, textMode = false, hot = false, lastTarget = null;
  let accent = '0, 229, 255';
  const m = { x: -200, y: -200 }; // the pointer: what a click hits
  const ship = { x: -200, y: -200, vx: 0, vy: 0, hd: -2.356, bank: 0, roll: -1, recoil: 0 };
  let aim = -2.356; // angle from the ship to the pointer
  const HOME = -2.356; // parked below-right of the pointer, nose up-left like an arrow
  // The ship you fly (Settings → Starship): its size S, how far behind the pointer it flies (D),
  // its guns and engines (ship units, nose along +x) and how it shoots. See MODELS below.
  let model = null, S = 1.35, D = 44;
  let lastMove = 0, raf = 0, last = 0, spin = 0, gun = 1;
  const lasers = [], parts = [], flashes = [];
  // Settings › Style Studio (look-options.js): size, trail, shots, aiming mark, enemies, wingmen
  let sty = { shipSize: 1, trail: 'thin', trailCol: '', shot: 'beam', foes: 'normal', foeHp: 'normal', killText: 'on', wing: 'none', ret: 'ring', retCol: 'theme', retSize: 1 };

  const TEXT = 'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]):not([type=submit]):not([type=color]):not([type=file]), textarea, [contenteditable]:not([contenteditable=false]), [data-noshoot]'; // [data-noshoot]: a surface you point at (the planet view), never shoot
  let HOT = 'button, a[href], select, label, summary, [role=button], [data-go]';

  // Everything the app's own CSS gives a hand cursor counts as clickable, so the
  // reticle locks on exactly where the pointer hand used to show.
  function scanHot() {
    const sels = new Set(HOT.split(', '));
    const walk = (rules) => {
      for (const r of rules) {
        if (r.cssRules && !r.selectorText) { walk(r.cssRules); continue; }
        if (!r.style || r.style.cursor !== 'pointer' || !r.selectorText) continue;
        for (const s of r.selectorText.split(',')) {
          const t = s.trim().replace(/:hover|:focus(-visible|-within)?|:active/g, '');
          if (!t || t.includes('::') || t.includes(':before') || t.includes(':after')) continue;
          try { document.body.matches(t); sels.add(t); } catch {}
        }
      }
    };
    for (const sh of document.styleSheets) { try { walk(sh.cssRules); } catch {} }
    HOT = [...sels].join(', ');
  }

  function resize() {
    dpr = Math.min(window.Perf && Perf.level !== 'high' ? 1 : 2, window.devicePixelRatio || 1); // Settings › Performance
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    wide.setTransform(dpr, 0, 0, dpr, 0, 0); box = 0;
    if (on) draw(performance.now());
  }

  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const toward = (a, b, step) => { const d = wrap(b - a); return Math.abs(d) <= step ? b : a + Math.sign(d) * step; };
  const lively = () => !document.body.classList.contains('no-motion');

  // Something on the page that can be shot at (the 3D ship, data-range) hears where every shot lands.
  let ranged = false;
  const landed = (x, y, kind) => dispatchEvent(new CustomEvent('ship-shot', { detail: { x, y, kind } }));
  function classify(el) {
    if (el === lastTarget) return;
    lastTarget = el;
    const t = el && el.closest ? el : null;
    ranged = !!(t && t.closest('[data-range]'));
    const was = hot, wasText = textMode;
    textMode = !!(t && t.closest(TEXT));
    let h = false;
    if (t && !textMode && !t.closest(':disabled')) {
      try { h = !!t.closest(HOT); } catch { h = false; }
      for (let e = t, i = 0; !h && e && i < 6; e = e.parentElement, i++) if (e.style && e.style.cursor === 'pointer') h = true;
    }
    hot = h;
    if (hot !== was || textMode !== wasText) wake();
  }

  // ---- input ----
  let downAt = null, auto = 0, autoT = 0;
  addEventListener('pointermove', (e) => {
    if (!on || e.pointerType === 'touch') return;
    const back = !inside;
    inside = true;
    m.x = e.clientX; m.y = e.clientY;
    if (back && Math.hypot(ship.x - m.x, ship.y - m.y) > 400) { // came back in: appear beside the pointer
      ship.x = m.x - Math.cos(HOME) * D; ship.y = m.y - Math.sin(HOME) * D; ship.vx = ship.vy = 0;
      aim = ship.hd = HOME;
    }
    lastMove = performance.now();
    classify(e.target);
    if (downAt && !ranged && Math.hypot(m.x - downAt.x, m.y - downAt.y) > 6) stopAuto(); // dragging, not strafing
    wake();
  }, { passive: true });
  document.documentElement.addEventListener('mouseleave', () => { inside = false; stopAuto(); wake(); });
  addEventListener('blur', () => { stopAuto(); if (window.Perf && Perf.game && foes.length) { foes.length = bolts.length = 0; wake(); } }); // back to Star Citizen: nothing left to draw

  addEventListener('pointerdown', (e) => {
    if (!on || e.pointerType === 'touch') return;
    // Right-click: a missile that locks onto the enemy ship nearest the reticle.
    if (e.button === 2) {
      if (e.target.closest && e.target.closest('nav.tabs [data-go], #rail [data-go]')) return; // a tab's own menu (app.js wireTabMenu)
      inside = true; m.x = e.clientX; m.y = e.clientY; classify(e.target);
      if (textMode) return;
      e.preventDefault(); e.stopImmediatePropagation();
      swallowBtn = 2; swallowUntil = performance.now() + 800;
      launch();
      return;
    }
    // Middle-click: the ship's special weapon (a railgun, a heavy shell, the Mauler's beam, the Firebird's missile storm).
    if (e.button === 1 && (model.rail || model.cannon || model.lance || model.storm)) {
      inside = true; m.x = e.clientX; m.y = e.clientY; classify(e.target);
      if (textMode) return;
      e.preventDefault(); e.stopImmediatePropagation();
      swallowBtn = 1; swallowUntil = performance.now() + 800;
      if (model.rail) railgun(); else if (model.lance) lanceFire(); else if (model.storm) stormFire(); else heavyShot();
      return;
    }
    if (e.button !== 0) return;
    // Shooting at an enemy ship: the click is for the ship, not the page under it.
    if (foeAt(e.clientX, e.clientY)) {
      e.preventDefault(); e.stopImmediatePropagation();
      foeDown = true; swallowBtn = 0; swallowUntil = performance.now() + 1000;
      inside = true; m.x = e.clientX; m.y = e.clientY; textMode = false;
      fire(2);
      downAt = { x: m.x, y: m.y };
      autoT = setTimeout(() => { auto = setInterval(() => fire(1), 110); }, 280);
      return;
    }
    inside = true; m.x = e.clientX; m.y = e.clientY; classify(e.target);
    if (textMode) return;
    fire(2);
    if (!hot) {
      downAt = { x: m.x, y: m.y };
      autoT = setTimeout(() => { auto = setInterval(() => fire(1), 110); }, 280);
    }
  }, true);
  addEventListener('pointerup', () => { if (foeDown) { foeDown = false; swallowUntil = performance.now() + 400; } stopAuto(); }, true);
  // The mouse events that follow a shot at an enemy (or a missile launch) go nowhere.
  for (const type of ['mousedown', 'mouseup', 'click', 'dblclick', 'auxclick', 'contextmenu']) {
    addEventListener(type, (e) => {
      if (performance.now() > swallowUntil || (e.button !== swallowBtn && type !== 'contextmenu') || (type === 'contextmenu' && swallowBtn !== 2)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (type === 'click' || type === 'contextmenu') swallowUntil = 0;
    }, true);
  }
  addEventListener('dblclick', () => { if (on && !textMode) { ship.roll = 0; wake(); } });
  function stopAuto() { clearTimeout(autoT); clearInterval(auto); auto = 0; downAt = null; }

  // Where a gun (or engine) of the ship is on screen; with the ship banked they close in.
  function shipPoint([gx, gy]) {
    const c = Math.cos(ship.hd), s = Math.sin(ship.hd), y = gy * S * Math.cos(bankAngle());
    return { x: ship.x + c * gx * S - s * y, y: ship.y + s * gx * S + c * y };
  }
  const gunAt = (i) => shipPoint(model.guns[((i % model.guns.length) + model.guns.length) % model.guns.length]);
  // A click fires the model's volley (two guns, or every gun); holding fires one gun after another
  // (the capital ship: three at a time). The capital ship's broadside ripples down its turrets,
  // spread round the reticle, and a click also sends a pair of missiles.
  function fire(n) {
    const G = model.guns.length;
    const list = n === 2 ? (model.volley ? [...Array(G).keys()] : [0, G - 1]) : [...Array(model.perTick || 1)].map(() => (gun = (gun + 1) % G));
    const spread = model.spread || (n === 1 ? 6 : 0);
    list.forEach((i, k) => {
      const shoot = () => {
        if (!on) return;
        const g = gunAt(i);
        const tx = m.x + (spread ? (Math.random() - 0.5) * spread : 0), ty = m.y + (spread ? (Math.random() - 0.5) * spread : 0);
        shot(g.x, g.y, tx, ty);
        wake();
      };
      if (model.ripple && k) setTimeout(shoot, k * model.ripple); else shoot();
    });
    ship.recoil = 1;
    const kick = model.kick ?? 70;
    ship.vx -= Math.cos(ship.hd) * kick; ship.vy -= Math.sin(ship.hd) * kick;
    if (window.FX) FX.sound('laser');
    if (n === 2 && model.clickMissiles) salvo(model.clickMissiles, false);
    wingFire(n);
    wake();
  }
  // One laser shot; lightning gets its kinks here, so it holds still while it fades
  function shot(x0, y0, x1, y1, col) {
    const l = { x0, y0, x1, y1, t: 0, hit: false, col: col || laserCol(model.beam) };
    if (sty.shot === 'lightning') { const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(4, Math.min(26, Math.round(len / 26))); l.j = [...Array(n + 1)].map((_, i) => (i === 0 || i === n ? 0 : (Math.random() - 0.5) * Math.min(34, len * 0.12))); }
    lasers.push(l);
  }

  // ---- wingmen (for donors): little drones that fly in formation, or orbs that circle you; they shoot too ----
  const wings = []; let orbit = 0, wingTurn = 0;
  const FORM = { two: [[-20, -34], [-20, 34]], four: [[-16, -32], [-16, 32], [-40, -54], [-40, 54]], squad: [[-18, -34], [-18, 34], [-42, -52], [-42, 52], [-66, -70], [-66, 70]], orbs: [0, 1, 2] };
  // F8As fly with the Odin, the Javelin and the Bengal, Stingers with the Mauler, nothing with the others: two, or as
  // many as the setting says. Orbs go round any ship.
  const wingKind = () => (sty.wing === 'orbs' ? 'orbs' : !model.escort ? 'none' : sty.wing === 'none' ? model.escort : sty.wing);
  function wingSpot(i) {
    const k = (model.big ? 1.9 : 1) * (0.5 + sty.shipSize * 0.5);
    if (wingKind() === 'orbs') { const a = orbit + (i * Math.PI * 2) / 3, r = 38 * k; return { x: ship.x + Math.cos(a) * r, y: ship.y + Math.sin(a) * r }; }
    const [fx, fy] = FORM[wingKind()][i], c = Math.cos(ship.hd), s = Math.sin(ship.hd); return { x: ship.x + (c * fx - s * fy) * k, y: ship.y + (s * fx + c * fy) * k };
  }
  function stepWings(dt) {
    const n = (FORM[wingKind()] || []).length;
    if (wings.length !== n) { wings.length = 0; for (let i = 0; i < n; i++) { const p = wingSpot(i); wings.push({ x: p.x, y: p.y, vx: 0, vy: 0, hd: ship.hd }); } }
    if (!n) return;
    orbit += dt * 2.2;
    wings.forEach((w, i) => {
      const p = wingSpot(i), k = 150 - i * 12, c = 2 * Math.sqrt(k) * 0.8;
      if (Math.hypot(p.x - w.x, p.y - w.y) > 900) { w.x = p.x; w.y = p.y; w.vx = w.vy = 0; }
      w.vx += ((p.x - w.x) * k - w.vx * c) * dt; w.vy += ((p.y - w.y) * k - w.vy * c) * dt; w.x += w.vx * dt; w.y += w.vy * dt;
      w.hd += wrap(ship.hd - w.hd) * Math.min(1, dt * 7);
      if (lively() && Math.hypot(w.vx, w.vy) > 170 && parts.length < 240) parts.push({ x: w.x - Math.cos(w.hd) * 6, y: w.y - Math.sin(w.hd) * 6, vx: 0, vy: 0, t: 0, life: 0.25, r: 1.1, col: sty.wing === 'orbs' ? orbCol(i) : trailRgb() });
    });
  }
  const orbCol = (i) => (paintCfg.scheme === 'gold' ? '255,207,74' : rbNow(i * 120).join(','));
  function wingFire(n) { // holding the button: they take turns
    const list = n === 2 ? wings : wings.length ? [wings[wingTurn++ % wings.length]] : [];
    for (const w of list) { const f = pickTarget(m.x, m.y); shot(w.x + Math.cos(w.hd) * 8, w.y + Math.sin(w.hd) * 8, f ? f.x : m.x + (Math.random() - 0.5) * 10, f ? f.y : m.y + (Math.random() - 0.5) * 10); }
  }
  function drawWings(now) {
    if (!wings.length) return;
    ctx.save(); if (textMode) ctx.globalAlpha = 0.35;
    const base = ctx.globalAlpha;
    const pal = PACK[model.pack] || PACK.f8a;
    wings.forEach((w, i) => {
      ctx.save(); ctx.translate(w.x, w.y);
      if (sty.wing === 'orbs') {
        const c = orbCol(i), g = ctx.createRadialGradient(0, 0, 0, 0, 0, 11); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, `rgba(${c},0.95)`); g.addColorStop(1, `rgba(${c},0)`);
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.rotate(w.hd); ctx.scale(0.95, 0.95); const acc = trimRgb(accent), fl = 4 + Math.min(9, Math.hypot(w.vx, w.vy) * 0.02) + Math.sin(now / 31 + i) * 0.8;
        ctx.globalCompositeOperation = 'lighter'; const g = ctx.createLinearGradient(-5, 0, -5 - fl, 0); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.35, `rgba(${trailRgb()},0.8)`); g.addColorStop(1, `rgba(${trailRgb()},0)`); ctx.fillStyle = g; for (const [x, y] of pal.jets) { ctx.save(); ctx.translate(x, y); poly(ctx, [-4.5, -1.5, -5 - fl, 0, -4.5, 1.5]); ctx.fill(); ctx.restore(); } ctx.globalCompositeOperation = 'source-over';
        ctx.scale(0.9, 0.9); craft(ctx, pal, acc, now + i * 130, () => pal.own(ctx, acc));
      }
      ctx.restore(); ctx.globalAlpha = base;
    });
    ctx.restore();
  }

  // ---- engine trail ----
  const ribbon = []; // the ribbons' path: where the tail was, newest last
  const trailRgb = () => (sty.trailCol ? hexRgb(sty.trailCol).join(',') : accent);
  const GOLDS = ['255,236,170', '255,207,74', '255,176,46'], DUST = ['255,255,255', '190,220,255', '255,200,250', '200,255,240'];
  const isRibbon = () => sty.trail === 'ribbon' || sty.trail === 'rainbow';
  function exhaust(p, c, s, big) {
    const v = sty.trail, k = big ? 1.6 : 1, rnd = Math.random, put = (o) => parts.push({ x: p.x, y: p.y, t: 0, ...o });
    if (v === 'none' || isRibbon()) return;
    if (v === 'long') put({ vx: -c * 26, vy: -s * 26, life: 0.75 + rnd() * 0.4, r: (1.2 + rnd() * 1.2) * k, col: trailRgb() });
    else if (v === 'spark') { if (rnd() < 0.7) put({ vx: -c * 160 + (rnd() - 0.5) * 210, vy: -s * 160 + (rnd() - 0.5) * 210, life: 0.3 + rnd() * 0.3, r: 0.9 * k, col: rnd() < 0.4 ? '255,255,255' : trailRgb() }); }
    else if (v === 'smoke') put({ vx: -c * 40 + (rnd() - 0.5) * 34, vy: -s * 40 + (rnd() - 0.5) * 34, life: 0.8 + rnd() * 0.5, r: (2 + rnd() * 2.6) * k, col: 's' });
    else if (v === 'bubble') { if (rnd() < 0.45) put({ vx: -c * 30 + (rnd() - 0.5) * 60, vy: -s * 30 + (rnd() - 0.5) * 60 - 14, life: 0.7 + rnd() * 0.6, r: (2 + rnd() * 3.4) * k, col: trailRgb(), kind: 'ring' }); }
    else if (v === 'gold') { for (let i = 0; i < 2; i++) put({ vx: -c * 50 + (rnd() - 0.5) * 90, vy: -s * 50 + (rnd() - 0.5) * 90, g: 130, life: 0.7 + rnd() * 0.6, r: (0.9 + rnd() * 1.1) * k, col: GOLDS[i + (rnd() < 0.5 ? 1 : 0)], kind: rnd() < 0.24 ? 'glint' : '' }); }
    else if (v === 'fire') { put({ vx: -c * 70 + (rnd() - 0.5) * 44, vy: -s * 70 + (rnd() - 0.5) * 44 - 16, life: 0.4 + rnd() * 0.35, r: (2.4 + rnd() * 2.8) * k, col: 'o' }); if (rnd() < 0.3) put({ vx: (rnd() - 0.5) * 60, vy: -50 - rnd() * 60, life: 0.9, r: 0.9, col: '255,190,90' }); }
    else if (v === 'stardust') put({ vx: -c * 24 + (rnd() - 0.5) * 46, vy: -s * 24 + (rnd() - 0.5) * 46, life: 0.8 + rnd() * 0.7, r: (1.2 + rnd() * 1.7) * k, col: DUST[Math.floor(rnd() * 4)], kind: 'glint' });
    else put({ vx: -c * 60 + (rnd() - 0.5) * 30, vy: -s * 60 + (rnd() - 0.5) * 30, life: 0.28 + rnd() * 0.15, r: (1 + rnd()) * k, col: sty.trailCol ? trailRgb() : 'a' });
  }
  function drawRibbon() {
    if (ribbon.length < 2) return;
    ctx.lineCap = 'round';
    for (let i = 1; i < ribbon.length; i++) {
      const a = ribbon[i - 1], b = ribbon[i], k = 1 - b.t / 0.6, w = (model.big ? 13 : 6.5) * k * sty.shipSize;
      if (sty.trail === 'rainbow') { const nx = -(b.y - a.y), ny = b.x - a.x, l = Math.hypot(nx, ny) || 1; for (let q = 0; q < 6; q++) { const o = ((q - 2.5) / 6) * w * 2.1; ctx.strokeStyle = `rgba(${RAIN[q]},${0.8 * k})`; ctx.lineWidth = Math.max(0.6, (w * 2.1) / 6 + 0.4); ctx.beginPath(); ctx.moveTo(a.x + (nx / l) * o, a.y + (ny / l) * o); ctx.lineTo(b.x + (nx / l) * o, b.y + (ny / l) * o); ctx.stroke(); } }
      else { const c = trailRgb(); ctx.strokeStyle = `rgba(${c},${0.3 * k})`; ctx.lineWidth = w * 1.8; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.strokeStyle = `rgba(${c},${0.8 * k})`; ctx.lineWidth = w * 0.7; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    }
  }
  const RAIN = ['255,80,100', '255,160,50', '255,232,80', '80,240,140', '60,180,255', '190,110,255'];

  // ---- missiles (right-click) ----
  // One leaves a wing pod, drifts out sideways for a moment, then turns and homes on
  // the enemy nearest the reticle (or the nearest one anywhere). A hit destroys it.
  // With no enemy about it flies to the reticle and bursts there.
  const missiles = [];
  let lastMissile = 0, pod = 1;
  function pickTarget(x, y) {
    let best = null, bd = Infinity;
    for (const f of foes) {
      if (f.hp <= 0 || f.x < -30 || f.x > W + 30 || f.y < -30 || f.y > H + 30) continue;
      const d = Math.hypot(f.x - x, f.y - y);
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  }
  function launch() {
    const now = performance.now();
    if (now - lastMissile < (model.salvo ? 900 : 400)) return;
    lastMissile = now;
    if (model.salvo) { salvo(model.salvo, true); return; }
    const tgt = pickTarget(m.x, m.y);
    pod = -pod;
    const g = gunAt(pod < 0 ? 0 : model.guns.length - 1), a = ship.hd + pod * 0.9;
    missiles.push({ x: g.x, y: g.y, hd: a, speed: 170, t: 0, tgt, aimX: m.x, aimY: m.y, done: false });
    ship.recoil = 0.6;
    if (window.FX) { FX.sound('missile'); if (tgt) setTimeout(() => FX.sound('lock'), 70); }
    wake();
  }
  // Several missiles from the capital ship's launch bays, one after another: each locks onto a
  // different enemy (nearest the reticle first) or, with none about, bursts round the reticle.
  function salvo(n, loud) {
    const live = foes.filter((f) => f.hp > 0 && f.x > -30 && f.x < W + 30 && f.y > -30 && f.y < H + 30)
      .sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y));
    const bays = model.bays || [model.guns[0], model.guns[model.guns.length - 1]];
    const ax = m.x, ay = m.y;
    for (let i = 0; i < n; i++) {
      setTimeout(() => {
        if (!on) return;
        const side = i % 2 ? 1 : -1;
        const g = shipPoint(bays[i % bays.length]);
        const tgt = live.length ? live[i % live.length] : null;
        const r = n > 2 ? 26 + (i % 3) * 12 : 10, a0 = (i / n) * Math.PI * 2;
        missiles.push({ x: g.x, y: g.y, hd: ship.hd + side * (1.2 + Math.random() * 0.5), speed: 150, t: 0, tgt, aimX: ax + Math.cos(a0) * r, aimY: ay + Math.sin(a0) * r, done: false });
        if (window.FX && (loud || i === 0)) FX.sound('missile');
        wake();
      }, i * 70);
    }
    if (window.FX && live.length) setTimeout(() => FX.sound('lock'), 90);
    ship.recoil = 0.8;
  }
  // ---- the Firebird's missile storm (middle-click): every missile it carries, out of both bays in a fan.
  // They share out the enemies about; with none (left), they come down all round the reticle ----
  let lastStorm = -1e9;
  function stormFire() {
    const now = performance.now(), n = model.storm, bays = model.bays;
    if (!n || now - lastStorm < 2600) return;
    lastStorm = now;
    const live = foes.filter((f) => f.hp > 0), ax = m.x, ay = m.y;
    if (window.FX && live.length) FX.sound('lock');
    for (let i = 0; i < n; i++) setTimeout(() => {
      if (!on || model.storm !== n) return;
      const side = i % 2 ? 1 : -1, g = shipPoint(bays[i % bays.length]), a = i * 2.4, r = 20 + Math.sqrt(i / n) * 120, up = live.filter((f) => f.hp > 0);
      missiles.push({ x: g.x, y: g.y, hd: ship.hd + side * (0.35 + Math.random() * 1.5), speed: 210, t: 0, tgt: up.length ? up[i % up.length] : null, aimX: ax + Math.cos(a) * r, aimY: ay + Math.sin(a) * r, done: false, few: true });
      ship.recoil = 0.5;
      if (window.FX && i % 3 === 0) FX.sound('missile');
      wake();
    }, i * 45);
  }
  // ---- the Mauler's Annihilator (middle-click): in the game a size 10 tachyon beam in its nose; the Odin's twelve
  // nose emitters work the same way, as a sheaf of red beams side by side (model.rays). It charges,
  // then burns for over a second and follows the reticle: sweep it across the enemies ----
  const LANCE = 1.3, lances = [], hue = () => (model.rays ? '255,170,90' : '190,110,255');
  let lastLance = -1e9;
  function lanceFire() {
    const now = performance.now();
    if (!model.lance || railCharge > 0 || now - lastLance < 2900) return;
    lastLance = now; railCharge = 0.001;
    if (window.FX) FX.sound('lock');
    wake();
    setTimeout(() => {
      railCharge = 0;
      if (!on || !model.lance) return;
      lances.push({ t: 0, tick: 0 });
      if (window.FX) { FX.sound('laser'); FX.sound('boom'); }
      wake();
    }, 450);
  }
  function stepLances(dt) {
    for (const l of lances) {
      if (!model.lance || !inside) { l.t = LANCE; continue; }
      const g = shipPoint(model.lance); l.t += dt; l.tick -= dt; l.x0 = g.x; l.y0 = g.y; l.x1 = m.x; l.y1 = m.y;
      ship.recoil = 0.7;
      if (l.tick <= 0) { // ten times a second: everything along it, then the spot it burns
        l.tick = 0.1;
        for (const f of foes) if (f.hp > 0 && lineHits(f, l.x0, l.y0, l.x1, l.y1, 10)) damage(f, 3);
        burst(l.x1, l.y1, 7, 230, 0.4, 'r'); burst(l.x1, l.y1, 4, 160, 0.5, hue());
        rings.push({ x: l.x1, y: l.y1, t: 0, r: 26, life: 0.25, col: model.rays ? model.beam : model.glow });
      }
      if (l.t >= LANCE) {
        burst(l.x1, l.y1, 34, 300, 0.8, 'r');
        rings.push({ x: l.x1, y: l.y1, t: 0, r: 90, life: 0.6, col: hue() }, { x: l.x1, y: l.y1, t: 0, r: 52, life: 0.4, col: model.rays ? model.beam : model.glow });
        flashes.push({ x: l.x1, y: l.y1, t: 0 }); landed(l.x1, l.y1, 'rail');
        if (window.FX) FX.sound('boom');
      }
    }
    prune(lances, (l) => l.t < LANCE);
  }
  function drawLance(l) {
    if (l.x0 === undefined) return;
    const a = Math.min(1, l.t / 0.09, (LANCE - l.t) / 0.22), dx = l.x1 - l.x0, dy = l.y1 - l.y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, c = laserCol(model.beam) || model.beam, w = a * (0.88 + 0.12 * Math.sin(l.t * 70));
    if (a <= 0) return;
    ctx.lineCap = 'round';
    if (model.rays) { // side by side out of the nose, closing in on the reticle
      for (const [col, q, wide] of [[c, 0.2, 30], [c, 0.28, 17]]) { ctx.strokeStyle = `rgba(${col},${q * a})`; ctx.lineWidth = wide * w; ctx.beginPath(); ctx.moveTo(l.x0, l.y0); ctx.lineTo(l.x1, l.y1); ctx.stroke(); }
      for (const [col, wide] of [[c, 2.6], ['255,236,225', 1]]) { ctx.strokeStyle = `rgba(${col},${0.95 * a})`; ctx.lineWidth = wide * w; ctx.beginPath(); for (let i = 0; i < model.rays; i++) { const o = (i - (model.rays - 1) / 2) * 3.1, e = o * (0.55 + 0.12 * Math.sin(l.t * 40 + i)); ctx.moveTo(l.x0 + nx * o * 0.6, l.y0 + ny * o * 0.6); ctx.lineTo(l.x0 + dx * 0.08 + nx * o, l.y0 + dy * 0.08 + ny * o); ctx.lineTo(l.x1 + nx * e, l.y1 + ny * e); } ctx.stroke(); }
    } else {
    for (const [col, q, wide] of [['150,60,255', 0.22, 34], [c, 0.4, 18], [c, 0.95, 9], ['255,240,250', 1, 3.6]]) { ctx.strokeStyle = `rgba(${col},${q * a})`; ctx.lineWidth = wide * w; ctx.beginPath(); ctx.moveTo(l.x0, l.y0); ctx.lineTo(l.x1, l.y1); ctx.stroke(); }
    ctx.lineWidth = 1.4; // two strands winding round it
    for (const s of [1, -1]) { ctx.strokeStyle = `rgba(${s > 0 ? '205,150,255' : c},${0.85 * a})`; ctx.beginPath(); for (let d = 0; d <= len; d += 5) { const o = Math.sin(d / 15 - l.t * 26) * 9 * w * s * Math.min(1, d / 40), k = d / len, x = l.x0 + dx * k + nx * o, y = l.y0 + dy * k + ny * o; d ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
    }
    for (const [x, y, r] of [[l.x0, l.y0, 26], [l.x1, l.y1, 34]]) { const g = ctx.createRadialGradient(x, y, 0, x, y, r * w + 0.1); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.35, `rgba(${c},${0.75 * a})`); g.addColorStop(1, model.rays ? `rgba(${c},0)` : 'rgba(150,60,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * w + 0.1, 0, Math.PI * 2); ctx.fill(); }
  }
  // ---- the capital ship's railgun (middle-click) ----
  // The rails charge for a moment, then one slug: a white-hot beam with a blue-violet glow from the
  // nose to the reticle that destroys every enemy along it, and a small explosion where it lands.
  const rails = [];
  let lastRail = 0, railCharge = 0;
  function railgun() {
    const now = performance.now();
    if (!model.rail || railCharge > 0 || now - lastRail < 1400) return;
    lastRail = now; railCharge = 0.001;
    if (window.FX) FX.sound('lock');
    wake();
    setTimeout(() => {
      railCharge = 0;
      if (!on || !model.rail) return;
      const g = shipPoint(model.rail), tx = m.x, ty = m.y;
      rails.push({ x0: g.x, y0: g.y, x1: tx, y1: ty, t: 0 });
      for (const f of foes) if (f.hp > 0 && lineHits(f, g.x, g.y, tx, ty, 6)) damage(f, 99);
      const len = Math.hypot(tx - g.x, ty - g.y);
      if (lively()) for (let d = 0; d < len && parts.length < 300; d += 14) { // sparks along the beam
        const k = d / (len || 1), a = Math.random() * Math.PI * 2, v = 30 + Math.random() * 70;
        parts.push({ x: g.x + (tx - g.x) * k, y: g.y + (ty - g.y) * k, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.35 + Math.random() * 0.3, r: 0.8 + Math.random(), col: 'b' });
      }
      railBlast(tx, ty);
      ship.recoil = 1.8;
      ship.vx -= Math.cos(ship.hd) * 380; ship.vy -= Math.sin(ship.hd) * 380;
      if (window.FX) { FX.sound('laser'); FX.sound('boom'); }
      wake();
    }, 230);
  }
  function railBlast(x, y) {
    burst(x, y, 40, 300, 0.8, 'o');
    burst(x, y, 30, 360, 0.55, 'b');
    burst(x, y, 18, 170, 1, 'r');
    rings.push({ x, y, t: 0, r: 95, life: 0.6, col: '150,170,255' });
    rings.push({ x, y, t: 0, r: 55, life: 0.4, col: '255,170,80' });
    flashes.push({ x, y, t: 0 });
    for (const f of foes) if (f.hp > 0 && foeDist(f, x, y) < hitR(f) + 55) damage(f, 99);
    landed(x, y, 'rail');
  }
  // ---- the gunship's heavy cannon (middle-click): one big shell, a bright tracer, that bursts on the
  // first enemy it meets or where you pointed ----
  const shells = [];
  let lastShell = 0;
  function heavyShot() {
    const now = performance.now();
    if (!model.cannon || now - lastShell < 1000) return;
    lastShell = now;
    const g = shipPoint(model.cannon), tx = m.x, ty = m.y, d = Math.hypot(tx - g.x, ty - g.y) || 1, v = 1500;
    shells.push({ x: g.x, y: g.y, vx: (tx - g.x) / d * v, vy: (ty - g.y) / d * v, left: d / v, t: 0 });
    flashes.push({ x: g.x, y: g.y, t: 0 });
    burst(g.x, g.y, 12, 200, 0.3, 'o');
    ship.recoil = 1.6;
    ship.vx -= Math.cos(ship.hd) * 300; ship.vy -= Math.sin(ship.hd) * 300;
    if (window.FX) FX.sound('missile');
    wake();
  }
  function shellBlast(x, y) {
    burst(x, y, 44, 300, 0.85, 'o');
    burst(x, y, 20, 170, 1, 'r');
    rings.push({ x, y, t: 0, r: 80, life: 0.55, col: '255,150,60' });
    rings.push({ x, y, t: 0, r: 40, life: 0.3, col: '255,240,220' });
    flashes.push({ x, y, t: 0 });
    for (const f of foes) if (f.hp > 0 && foeDist(f, x, y) < hitR(f) + 45) damage(f, 6);
    landed(x, y, 'shell');
    if (window.FX) FX.sound('boom');
  }
  function stepShells(dt) {
    for (const s of shells) {
      const px = s.x, py = s.y;
      s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt;
      if (lively() && parts.length < 300) parts.push({ x: px, y: py, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, t: 0, life: 0.25, r: 1.4, col: 'o' });
      const hit = foes.find((f) => f.hp > 0 && lineHits(f, px, py, s.x, s.y));
      if (hit || s.t >= s.left) { if (!hit) { s.x = px + s.vx * (s.left - s.t + dt); s.y = py + s.vy * (s.left - s.t + dt); } shellBlast(s.x, s.y); s.done = true; }
    }
    prune(shells, (s) => !s.done);
  }
  function drawShell(s) {
    const v = Math.hypot(s.vx, s.vy) || 1, ux = s.vx / v, uy = s.vy / v;
    ctx.lineCap = 'round';
    for (const [col, w, l] of [['255,140,40,0.35', 9, 34], ['255,180,80,0.9', 4, 26], ['255,250,235,1', 1.8, 18]]) {
      ctx.strokeStyle = `rgba(${col})`; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(s.x - ux * l, s.y - uy * l); ctx.lineTo(s.x, s.y); ctx.stroke();
    }
  }
  function drawRail(r) {
    const a = Math.max(0, 1 - r.t / 0.42), dx = r.x1 - r.x0, dy = r.y1 - r.y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    ctx.lineCap = 'round';
    for (const [col, w] of [['150,90,255', 24], ['110,160,255', 11], ['200,225,255', 4.5], ['255,255,255', 1.8]]) {
      ctx.strokeStyle = `rgba(${col},${(w > 20 ? 0.28 : w > 10 ? 0.6 : 0.95) * a})`; ctx.lineWidth = w * (0.55 + 0.45 * a);
      ctx.beginPath(); ctx.moveTo(r.x0, r.y0); ctx.lineTo(r.x1, r.y1); ctx.stroke();
    }
    // a violet coil round the beam
    ctx.strokeStyle = `rgba(190,140,255,${0.75 * a})`; ctx.lineWidth = 1.3; ctx.beginPath();
    for (let d = 0; d <= len; d += 4) { const o = Math.sin(d / 7 - r.t * 60) * 5 * a, k = d / len; const x = r.x0 + dx * k + nx * o, y = r.y0 + dy * k + ny * o; d ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
    const g = ctx.createRadialGradient(r.x0, r.y0, 0, r.x0, r.y0, 22); // muzzle flash
    g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.35, `rgba(120,160,255,${0.7 * a})`); g.addColorStop(1, 'rgba(140,90,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(r.x0, r.y0, 22, 0, Math.PI * 2); ctx.fill();
  }
  function blast(x, y) {
    if (weaponCfg.boom && weaponCfg.boom !== 'classic') return boomFx(x, y, false);
    burst(x, y, 34, 250, 0.75, 'o');
    burst(x, y, 16, 150, 0.9, 'r');
    rings.push({ x, y, t: 0, r: 46, life: 0.45, col: '255,170,80' });
  }
  function stepMissiles(dt) {
    for (const s of missiles) {
      s.t += dt;
      if (s.tgt && s.tgt.hp <= 0) s.tgt = pickTarget(s.x, s.y); // its target died: find another
      const tx = s.tgt ? s.tgt.x : s.aimX, ty = s.tgt ? s.tgt.y : s.aimY;
      s.speed = Math.min(780, s.speed + 950 * dt);
      if (s.t > 0.14) s.hd = toward(s.hd, Math.atan2(ty - s.y, tx - s.x), (s.tgt ? 7.5 : 6) * dt);
      s.x += Math.cos(s.hd) * s.speed * dt; s.y += Math.sin(s.hd) * s.speed * dt;
      if (lively() && parts.length < 300 && !(s.few && Math.random() < 0.7)) // smoke (a storm's missiles leave less each)
        parts.push({ x: s.x - Math.cos(s.hd) * 7, y: s.y - Math.sin(s.hd) * 7, vx: (Math.random() - 0.5) * 24, vy: (Math.random() - 0.5) * 24, t: 0, life: 0.45 + Math.random() * 0.3, r: 1.4 + Math.random() * 1.4, col: 's' });
      if (s.tgt && foeDist(s.tgt, s.x, s.y) < hitR(s.tgt)) { blast(s.x, s.y); damage(s.tgt, 3); s.done = true; }
      else if (!s.tgt && Math.hypot(tx - s.x, ty - s.y) < 16) {
        blast(s.x, s.y); s.done = true;
        for (const f of foes) if (f.hp > 0 && foeDist(f, s.x, s.y) < hitR(f) + 30) damage(f, 3);
        landed(tx, ty, 'missile');
        if (window.FX) FX.sound('boom');
      } else if (s.t > 4) { blast(s.x, s.y); s.done = true; }
    }
    prune(missiles, (s) => !s.done && s.x > -200 && s.x < W + 200 && s.y > -200 && s.y < H + 200);
  }

  const holes = []; // the black hole explosion's dark middle
  function burst(x, y, n, speed, life, col, kind = '', size = 1, g = 0) {
    if (!lively()) return;
    for (let i = 0; i < n && parts.length < 260; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random());
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: life * (0.6 + Math.random() * 0.6), r: (0.8 + Math.random() * 1.3) * size, col, kind, g });
    }
  }

  // ---- simulation ----
  function bankAngle() { return ship.bank + (ship.roll >= 0 ? ship.roll * Math.PI * 2 : 0); }

  function step(dt, now) {
    const dx = m.x - ship.x, dy = m.y - ship.y;
    // Parked for a moment: swing round to the home spot so it stops covering what you were pointing at. The angle
    // is not read back from the ship then: it trails behind, and on a 240 Hz screen the swing took 24 seconds.
    if (now - lastMove > 900 && inside) aim = toward(aim, HOME, 2.4 * dt);
    else if (Math.hypot(dx, dy) > 1) aim = Math.atan2(dy, dx);
    const tx = m.x - Math.cos(aim) * D, ty = m.y - Math.sin(aim) * D;
    const k = model.k || 330, c = 2 * Math.sqrt(k) * 0.72;
    ship.vx += ((tx - ship.x) * k - ship.vx * c) * dt;
    ship.vy += ((ty - ship.y) * k - ship.vy * c) * dt;
    ship.x += ship.vx * dt; ship.y += ship.vy * dt;
    const prev = ship.hd;
    ship.hd += wrap(aim - ship.hd) * Math.min(1, dt * 14);
    const w = wrap(ship.hd - prev) / Math.max(dt, 1e-3);
    const bt = Math.max(-1.1, Math.min(1.1, w * 0.14));
    ship.bank += (bt - ship.bank) * Math.min(1, dt * 8);
    if (ship.roll >= 0) { ship.roll += dt / 0.55; if (ship.roll >= 1) ship.roll = -1; }
    ship.recoil = Math.max(0, ship.recoil - dt * 9);
    spin += dt * (hot ? 2.6 : 0.8);

    // Exhaust: a thin trail when it moves fast.
    const sp = Math.hypot(ship.vx, ship.vy);
    if (sp > 140 && inside && lively() && parts.length < 260) {
      const c2 = Math.cos(ship.hd), s2 = Math.sin(ship.hd);
      for (const e of model.engines) {
        exhaust(shipPoint(e), c2, s2, model.big);
      }
    }
    if (isRibbon()) {
      const tail = model.engines.reduce((q, e) => [q[0] + e[0] / model.engines.length, q[1] + e[1] / model.engines.length], [0, 0]), p = shipPoint(tail), l = ribbon[ribbon.length - 1];
      if (inside && lively() && sp > 60 && (!l || Math.hypot(p.x - l.x, p.y - l.y) > 5)) { if (l && Math.hypot(p.x - l.x, p.y - l.y) > 400) ribbon.length = 0; ribbon.push({ x: p.x, y: p.y, t: 0 }); if (ribbon.length > 90) ribbon.shift(); }
      for (const q of ribbon) q.t += dt; prune(ribbon, (q) => q.t < 0.6);
    } else ribbon.length = 0;
    stepWings(dt);

    if (railCharge > 0) railCharge = Math.min(1, railCharge + dt / (model.lance ? 0.45 : 0.23));
    for (const r of rails) r.t += dt;
    stepShells(dt); stepLances(dt);
    prune(rails, (r) => r.t < 0.42);
    for (const l of lasers) {
      l.t += dt;
      if (!l.hit && l.t >= 0.06) {
        l.hit = true;
        flashes.push({ x: l.x1, y: l.y1, t: 0 });
        burst(l.x1, l.y1, 7, 150, 0.35, 'r');
        const f = foes.find((o) => o.hp > 0 && lineHits(o, l.x0, l.y0, l.x1, l.y1));
        if (f) damage(f); else landed(l.x1, l.y1, 'laser');
      }
    }
    stepFoes(dt);
    stepMissiles(dt);
    locked = inside && foeAt(m.x, m.y);
    for (const p of parts) { p.t += dt; if (p.g) p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt * 3; p.vy *= 1 - dt * 3; }
    for (const f of flashes) f.t += dt;
    prune(lasers, (l) => l.t < 0.16);
    prune(parts, (p) => p.t < p.life);
    prune(flashes, (f) => f.t < 0.3);
  }
  function prune(a, keep) { let j = 0; for (let i = 0; i < a.length; i++) if (keep(a[i])) a[j++] = a[i]; a.length = j; }

  // ---- enemy ships ----
  // Now and then a raider (one, sometimes a pair) flies in from an edge, weaves about
  // for a few seconds taking pot shots at your ship (harmless: they splash on its
  // shield) and leaves. Three laser hits destroy it. Only while the window is in use
  // and animations are on; the button in the top bar turns them on and off. The kill count is
  // kept in localStorage 'enemy.kills'.
  const foes = [], bolts = [], texts = [], rings = [];
  const ES = 1.75, FOE_R = 27;
  let enemiesOn = true, spawnT = 0, locked = false, foeDown = false, swallowUntil = 0, swallowBtn = 0;
  let kills = Number(localStorage.getItem('enemy.kills')) || 0;
  // The alien capital ship is long: hits are measured to its spine, not its middle.
  const BK = 2.3, BOSS_L = 50 * BK, BOSS_R = 9 * BK;
  const hitR = (f) => (f.boss ? BOSS_R : FOE_R);
  function foeDist(f, x, y) {
    if (!f.boss) return Math.hypot(f.x - x, f.y - y);
    const c = Math.cos(f.hd), sn = Math.sin(f.hd);
    return segDist(x, y, f.x + c * BOSS_L, f.y + sn * BOSS_L, f.x - c * BOSS_L, f.y - sn * BOSS_L);
  }
  function lineHits(f, x0, y0, x1, y1, pad = 0) {
    if (!f.boss) return segDist(f.x, f.y, x0, y0, x1, y1) < FOE_R + pad;
    const c = Math.cos(f.hd), sn = Math.sin(f.hd);
    for (const k of [-1, -0.6, -0.2, 0.2, 0.6, 1]) if (segDist(f.x + c * BOSS_L * k, f.y + sn * BOSS_L * k, x0, y0, x1, y1) < BOSS_R + pad) return true;
    return false;
  }
  const foeAt = (x, y) => foes.some((f) => f.hp > 0 && foeDist(f, x, y) < hitR(f) + 4);
  function segDist(px, py, x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / l2));
    return Math.hypot(px - (x0 + dx * t), py - (y0 + dy * t));
  }
  const canSpawn = () => on && enemiesOn && document.hasFocus() && !document.hidden && lively() && !document.body.classList.contains('launching');
  function planSpawn(first, soon) { // soon: in this many seconds
    clearTimeout(spawnT);
    if (!on || !enemiesOn) return;
    // how many come: Settings › Style Studio › Starship
    const often = { few: 2.6, many: 0.45, swarm: 0.22 }[sty.foes] || 1, most = { few: 2, many: 5, swarm: 9 }[sty.foes] || 3;
    const wait = soon || (first ? 12 + Math.random() * 20 : 25 + Math.random() * 45) * often;
    spawnT = setTimeout(() => {
      if (!canSpawn()) return planSpawn(first, 4); // you are elsewhere: their turn waits until you are back
      if (canSpawn() && !first && !foes.some((f) => f.boss) && Math.random() < 0.1) spawnBoss();
      else if (canSpawn() && foes.length < most) {
        spawnFoe();
        if (sty.foes === 'swarm') for (let i = 1; i < 4; i++) setTimeout(() => { if (canSpawn() && foes.length < most) spawnFoe(); }, i * 350);
        if (Math.random() < (sty.foes === 'many' ? 0.7 : 0.3)) setTimeout(() => { if (canSpawn()) spawnFoe(); }, 600 + Math.random() * 600);
      }
      planSpawn(false);
    }, wait * 1000);
  }
  function edgePoint() {
    const pad = 50, side = Math.floor(Math.random() * 4);
    if (side === 0) return { x: -pad, y: Math.random() * H };
    if (side === 1) return { x: W + pad, y: Math.random() * H };
    if (side === 2) return { x: Math.random() * W, y: -pad };
    return { x: Math.random() * W, y: H + pad };
  }
  const inner = () => ({ x: W * (0.12 + Math.random() * 0.76), y: H * (0.15 + Math.random() * 0.7) });
  function spawnFoe() {
    const p = edgePoint(), tgt = inner();
    foes.push({ x: p.x, y: p.y, vx: 0, vy: 0, hd: Math.atan2(tgt.y - p.y, tgt.x - p.x), bank: 0, hp: { weak: 1, tough: 6 }[sty.foeHp] || 3, flash: 0,
      t: 0, stay: 6 + Math.random() * 7, tgt, mode: 'in', retarget: 2, shot: 1.5 + Math.random() * 1.5, speed: 150 + Math.random() * 70 });
    wake();
  }
  // Rarely (about one appearance in ten) an alien capital ship crosses the screen instead: slow, 40
  // hits of armour (a railgun slug or a heavy shell does 6, a missile 3, a laser 1), firing volleys at
  // your ship (harmless, like the raiders') and launching raiders. Destroying it counts 10 kills.
  function spawnBoss() {
    const dir = Math.random() < 0.5 ? 1 : -1, lane = H * (0.3 + Math.random() * 0.4);
    foes.push({ boss: true, x: dir > 0 ? -320 : W + 320, y: lane + (Math.random() - 0.5) * 90, lane, dir, vx: dir * 60, vy: 0, hd: dir > 0 ? 0 : Math.PI, bank: 0,
      hp: 40, max: 40, flash: 0, t: 0, shot: 2.5, launch: 3.5, speed: 55 + Math.random() * 15, mode: 'cross' });
    texts.push({ x: W / 2, y: 110, t: 0, s: '⚠ ALIEN CAPITAL SHIP INBOUND', life: 3, big: true });
    if (window.FX) FX.sound('lock');
    wake();
  }
  function stepBoss(f, dt) {
    f.vx += (f.dir * f.speed - f.vx) * Math.min(1, dt * 0.8);
    f.vy += ((f.lane - f.y) * 0.3 + Math.sin(f.t * 0.4) * 12 - f.vy) * Math.min(1, dt * 0.8);
    f.x += f.vx * dt; f.y += f.vy * dt;
    f.hd += wrap(Math.atan2(f.vy, f.vx) - f.hd) * Math.min(1, dt * 2);
    const c = Math.cos(f.hd), sn = Math.sin(f.hd), at = (k, side) => ({ x: f.x + c * BOSS_L * k - sn * side * 7 * BK, y: f.y + sn * BOSS_L * k + c * side * 7 * BK });
    if (inside && (f.shot -= dt) <= 0 && f.x > -60 && f.x < W + 60) { // a volley from guns along both flanks
      f.shot = 1.4 + Math.random() * 1.3;
      [[0.75, -1], [0.75, 1], [0.25, -1], [0.25, 1], [-0.3, -1], [-0.3, 1]].forEach(([k, side], i) => {
        if (Math.random() < 0.35) return;
        const p = at(k, side), a = Math.atan2(ship.y - p.y, ship.x - p.x) + (Math.random() - 0.5) * 0.25;
        bolts.push({ x: p.x, y: p.y, vx: Math.cos(a) * 380, vy: Math.sin(a) * 380, t: -i * 0.06 });
      });
      if (window.FX) FX.sound('hover');
    }
    if ((f.launch -= dt) <= 0) { // raiders from its launch bays
      f.launch = 7 + Math.random() * 5;
      if (canSpawn() && foes.filter((o) => !o.boss).length < 4 && f.x > 60 && f.x < W - 60) {
        const tgt = inner(), p = at(-0.1, Math.random() < 0.5 ? -1 : 1);
        foes.push({ x: p.x, y: p.y, vx: 0, vy: 0, hd: Math.atan2(tgt.y - p.y, tgt.x - p.x), bank: 0, hp: 3, flash: 0,
          t: 0, stay: 6 + Math.random() * 6, tgt, mode: 'in', retarget: 2, shot: 2 + Math.random() * 1.5, speed: 150 + Math.random() * 70 });
      }
    }
    if (lively() && Math.random() < dt * 40 && parts.length < 260) { // engine wash
      const p = at(-1.12, (Math.random() - 0.5) * 1.2);
      parts.push({ x: p.x, y: p.y, vx: -c * 70 + (Math.random() - 0.5) * 30, vy: -sn * 70 + (Math.random() - 0.5) * 30, t: 0, life: 0.5 + Math.random() * 0.3, r: 1.5 + Math.random() * 1.5, col: 'e' });
    }
  }
  function bossDown(f) {
    const c = Math.cos(f.hd), sn = Math.sin(f.hd), x = f.x, y = f.y;
    for (let i = 0; i < 8; i++) setTimeout(() => {
      const k = 1 - (i / 7) * 2 + (Math.random() - 0.5) * 0.2, px = x + c * BOSS_L * k + (Math.random() - 0.5) * 20, py = y + sn * BOSS_L * k + (Math.random() - 0.5) * 20;
      burst(px, py, 30, 260, 0.9, 'o'); burst(px, py, 12, 160, 1, 'r');
      rings.push({ x: px, y: py, t: 0, r: 60, life: 0.5, col: '255,140,60' });
      if (window.FX && i % 2 === 0) FX.sound('boom');
      if (i === 7) { rings.push({ x, y, t: 0, r: 220, life: 0.9, col: '255,90,70' }); rings.push({ x, y, t: 0, r: 130, life: 0.7, col: '255,230,200' }); }
      wake();
    }, i * 150);
    texts.push({ x, y: y - 40, t: 0, s: `ALIEN CAPITAL SHIP DESTROYED · +10 · ${kills} total`, life: 2.6, big: true });
  }
  function stepFoes(dt) {
    for (const f of foes) {
      f.t += dt; f.flash = Math.max(0, f.flash - dt);
      if (f.boss) { stepBoss(f, dt); continue; }
      if (f.mode !== 'out' && f.t > f.stay) { f.mode = 'out'; f.tgt = edgePoint(); f.tgt.x = f.tgt.x < 0 ? -200 : f.tgt.x > W ? W + 200 : f.tgt.x; f.tgt.y = f.tgt.y < 0 ? -200 : f.tgt.y > H ? H + 200 : f.tgt.y; }
      if (f.mode === 'in' && Math.hypot(f.tgt.x - f.x, f.tgt.y - f.y) < 60) f.mode = 'weave';
      if (f.mode === 'weave' && (f.retarget -= dt) <= 0) { f.tgt = inner(); f.retarget = 1.4 + Math.random() * 1.6; }
      const dx = f.tgt.x - f.x, dy = f.tgt.y - f.y, d = Math.hypot(dx, dy) || 1;
      const sp = f.mode === 'out' ? f.speed * 1.6 : f.speed;
      f.vx += ((dx / d) * sp - f.vx) * Math.min(1, dt * 1.8);
      f.vy += ((dy / d) * sp - f.vy) * Math.min(1, dt * 1.8);
      f.x += f.vx * dt; f.y += f.vy * dt;
      const prev = f.hd;
      if (Math.hypot(f.vx, f.vy) > 5) f.hd += wrap(Math.atan2(f.vy, f.vx) - f.hd) * Math.min(1, dt * 6);
      f.bank += (Math.max(-1, Math.min(1, wrap(f.hd - prev) / Math.max(dt, 1e-3) * 0.25)) - f.bank) * Math.min(1, dt * 6);
      // Pot shots at your ship.
      if (f.mode !== 'out' && inside && (f.shot -= dt) <= 0) {
        f.shot = 1.6 + Math.random() * 2;
        const a = Math.atan2(ship.y - f.y, ship.x - f.x) + (Math.random() - 0.5) * 0.12;
        bolts.push({ x: f.x + Math.cos(f.hd) * 14 * ES, y: f.y + Math.sin(f.hd) * 14 * ES, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, t: 0 });
        if (window.FX) FX.sound('hover');
      }
      if (lively() && Math.random() < dt * 30 && parts.length < 260) { // engine trail
        const c = Math.cos(f.hd), s = Math.sin(f.hd);
        parts.push({ x: f.x - c * 11 * ES, y: f.y - s * 11 * ES, vx: -c * 50 + (Math.random() - 0.5) * 20, vy: -s * 50 + (Math.random() - 0.5) * 20, t: 0, life: 0.3 + Math.random() * 0.2, r: 1 + Math.random(), col: 'e' });
      }
    }
    prune(foes, (f) => f.hp > 0 && (f.boss ? f.t < 4 || (f.x > -380 && f.x < W + 380) : !(f.mode === 'out' && (f.x < -120 || f.x > W + 120 || f.y < -120 || f.y > H + 120))));
    for (const b of bolts) {
      b.t += dt; if (b.t < 0) continue; b.x += b.vx * dt; b.y += b.vy * dt;
      if (inside && Math.hypot(b.x - ship.x, b.y - ship.y) < 18) { // splashes on the shield
        b.t = 99;
        rings.push({ x: ship.x, y: ship.y, t: 0, r: 20, life: 0.35, col: accent });
        burst(b.x, b.y, 6, 110, 0.3, 'a');
      }
    }
    prune(bolts, (b) => b.t < 2.2 && b.x > -40 && b.x < W + 40 && b.y > -40 && b.y < H + 40);
    for (const r of rings) r.t += dt;
    prune(rings, (r) => r.t < r.life);
    for (const h of holes) h.t += dt;
    prune(holes, (h) => h.t < 0.5);
    for (const x of texts) x.t += dt;
    prune(texts, (x) => x.t < (x.life || 1.4));
  }
  function damage(f, n = 1) {
    if (f.hp <= 0) return;
    if (f.boss) n = Math.min(n, 6); // its armour: a railgun slug does 6, not 99
    f.hp -= n; f.flash = 0.12;
    burst(f.x, f.y, 10, 170, 0.4, 'o');
    if (f.hp > 0) return;
    if (f.boss) { kills += 10; try { localStorage.setItem('enemy.kills', String(kills)); } catch {} bossDown(f); return; }
    kills += 1;
    try { localStorage.setItem('enemy.kills', String(kills)); } catch {}
    boomFx(f.x, f.y, true);
    if (sty.killText !== 'off') texts.push({ x: f.x, y: f.y - 20, t: 0, s: `KILL +1 · ${kills} total` });
    if (window.FX) FX.sound('boom');
  }

  function busy(now) {
    if (foes.length || bolts.length || texts.length || rings.length || missiles.length || holes.length) return true;
    if (lasers.length || rails.length || lances.length || shells.length || railCharge > 0 || parts.length || flashes.length || ship.roll >= 0 || ship.recoil > 0) return true;
    if (now - lastMove < 1000 || ribbon.length) return true;
    if (wings.length && sty.wing !== 'orbs' && wings.some((w, i) => { const p = wingSpot(i); return Math.hypot(p.x - w.x, p.y - w.y) > 0.6 || Math.hypot(w.vx, w.vy) > 3; })) return true;
    if (inside && Math.abs(wrap(aim - HOME)) > 0.002) return true;
    const tx = m.x - Math.cos(aim) * D, ty = m.y - Math.sin(aim) * D;
    return Math.hypot(ship.vx, ship.vy) > 2 || Math.hypot(tx - ship.x, ty - ship.y) > 0.3 || Math.abs(wrap(aim - ship.hd)) > 0.004 || Math.abs(ship.bank) > 0.004;
  }

  // ---- drawing ----
  // The corner of the small canvas when all there is to draw fits on it; null: the whole window is needed.
  function spot(now) {
    if (!inside || foes.length || bolts.length || texts.length || rings.length || missiles.length || holes.length || lasers.length || rails.length || lances.length || shells.length || railCharge > 0 || flashes.length) { wideTill = now + 300; return null; }
    if (now < wideTill) return null;
    const r = Math.max(60, (model.long || (model.big ? 60 : 34)) * S), n = Math.ceil((r * 2 + (model.big ? 420 : 260)) / 32) * 32;
    if (n * n > W * H * 0.6) return null;
    let x0 = Math.min(ship.x - r, m.x - 40), y0 = Math.min(ship.y - r, m.y - 40), x1 = Math.max(ship.x + r, m.x + 40), y1 = Math.max(ship.y + r, m.y + 40);
    const add = (x, y, e) => { if (x - e < x0) x0 = x - e; if (x + e > x1) x1 = x + e; if (y - e < y0) y0 = y - e; if (y + e > y1) y1 = y + e; };
    for (const p of parts) add(p.x, p.y, p.r * 3 + 2);
    for (const p of ribbon) add(p.x, p.y, 20 * sty.shipSize);
    for (const w of wings) add(w.x, w.y, model.big ? 60 : 34);
    if (x1 - x0 > n || y1 - y0 > n) return null;
    if (n !== box) { box = n; small.width = small.height = n * dpr; small.style.width = small.style.height = n + 'px'; }
    return { x: Math.round((x0 + x1 - n) / 2), y: Math.round((y0 + y1 - n) / 2) };
  }
  function draw(now) {
    const at = on ? spot(now) : null, next = at ? near : wide;
    if (next !== ctx) { // the one that is put away is wiped, so nothing old flashes up when it comes back
      ctx.clearRect(0, 0, W, H); if (ctx === near) { near.setTransform(1, 0, 0, 1, 0, 0); near.clearRect(0, 0, small.width, small.height); }
      ctx = next; cv.style.display = at ? 'none' : ''; small.style.display = at ? 'block' : 'none';
    }
    if (at) { near.setTransform(dpr, 0, 0, dpr, -at.x * dpr, -at.y * dpr); near.clearRect(at.x, at.y, box, box); small.style.transform = `translate(${at.x}px,${at.y}px)`; }
    else ctx.clearRect(0, 0, W, H);
    if (!on) return;
    ctx.globalCompositeOperation = 'lighter';
    drawRibbon();
    for (const p of parts) {
      const a = 1 - p.t / p.life;
      ctx.fillStyle = p.col && p.col.length > 1 ? `rgba(${p.col},${a})` : p.col === 'r' ? `rgba(255,${120 + 100 * a | 0},90,${a})`
        : p.col === 'o' ? `rgba(255,${70 + 170 * a | 0},${40 * a | 0},${a})`
        : p.col === 'e' ? `rgba(255,60,40,${a * 0.7})` : p.col === 's' ? `rgba(170,175,190,${a * 0.28})` : p.col === 'b' ? `rgba(${170 + 85 * a | 0},${180 + 60 * a | 0},255,${a})` : `rgba(${accent},${a * 0.8})`;
      const r = p.r * (0.5 + a * 0.5);
      if (p.kind === 'ring') { ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1.3 - a * 0.6), 0, Math.PI * 2); ctx.stroke(); }
      else if (p.kind === 'glint') { ctx.fillRect(p.x - r * 2.6, p.y - 0.5, r * 5.2, 1); ctx.fillRect(p.x - 0.5, p.y - r * 2.6, 1, r * 5.2); ctx.fillRect(p.x - r * 0.6, p.y - r * 0.6, r * 1.2, r * 1.2); }
      else if (p.kind === 'px') ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      else { ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill(); }
    }
    for (const l of lasers) drawLaser(l);
    for (const r of rails) drawRail(r);
    for (const l of lances) drawLance(l);
    for (const x of shells) drawShell(x);
    for (const f of flashes) {
      const k = f.t / 0.3;
      ctx.strokeStyle = `rgba(255,90,110,${(1 - k) * 0.9})`;
      ctx.lineWidth = 2 * (1 - k) + 0.5;
      ctx.beginPath(); ctx.arc(f.x, f.y, 4 + 16 * k, 0, Math.PI * 2); ctx.stroke();
      if (f.t < 0.12) {
        const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 12);
        g.addColorStop(0, `rgba(255,255,255,${1 - f.t / 0.12})`);
        g.addColorStop(0.4, `rgba(255,80,100,${0.7 * (1 - f.t / 0.12)})`);
        g.addColorStop(1, 'rgba(255,60,90,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, 12, 0, Math.PI * 2); ctx.fill();
      }
    }
    for (const b of bolts) { // enemy shots: short orange bolts
      const v = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / v, uy = b.vy / v;
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(255,120,30,0.35)'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(b.x - ux * 14, b.y - uy * 14); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,220,150,0.95)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(b.x - ux * 12, b.y - uy * 12); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    for (const r of rings) {
      if (r.t < 0) continue; // a ring that starts a moment later (explosion styles)
      const k = r.t / r.life;
      ctx.strokeStyle = `rgba(${r.col},${(1 - k) * 0.85})`;
      ctx.lineWidth = 3 * (1 - k) + 0.6;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r * (0.35 + k * 0.9), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    for (const h of holes) { const r = h.r * Math.sin(Math.min(1, h.t / 0.5) * Math.PI); ctx.fillStyle = '#000'; ctx.strokeStyle = 'rgba(210,170,255,0.95)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(h.x, h.y, Math.max(0, r), 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    foePaint = true; for (const f of foes) f.boss ? drawBoss(f, now) : drawFoe(f, now); foePaint = false;
    for (const f of new Set(missiles.map((s) => s.tgt).filter((f) => f && f.hp > 0))) drawLock(f, now);
    for (const s of missiles) drawMissile(s, now);
    for (const x of texts) {
      const k = x.t / (x.life || 1.4);
      ctx.font = x.big ? '700 16px Orbitron, sans-serif' : '700 12px Orbitron, sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = `rgba(0,0,0,${0.6 * (1 - k)})`; ctx.fillText(x.s, x.x + 1, x.y - k * 30 + 1);
      ctx.fillStyle = `rgba(255,200,120,${1 - k})`; ctx.fillText(x.s, x.x, x.y - k * 30);
    }
    if (!inside) return;
    drawWings(now);
    drawShip(now);
    if (!textMode) drawReticle();
  }

  function drawLaser(l) {
    const len = Math.hypot(l.x1 - l.x0, l.y1 - l.y0) || 1;
    const ux = (l.x1 - l.x0) / len, uy = (l.y1 - l.y0) / len;
    if (sty.shot !== 'beam') shaped(l, len, ux, uy);
    else if (!l.hit) { // the bolt on its way
      const head = Math.min(1, l.t / 0.06) * len, tail = Math.max(0, head - 22);
      seg(l.x0 + ux * tail, l.y0 + uy * tail, l.x0 + ux * head, l.y0 + uy * head, 1, l.col);
    } else { // the beam it leaves behind, fading
      seg(l.x0, l.y0, l.x1, l.y1, Math.max(0, 1 - (l.t - 0.06) / 0.1) * 0.55, l.col);
    }
    if (l.t < 0.05) { // muzzle flash
      const a = 1 - l.t / 0.05;
      ctx.fillStyle = `rgba(255,200,210,${a})`;
      ctx.beginPath(); ctx.arc(l.x0, l.y0, 3.5 * a + 1, 0, Math.PI * 2); ctx.fill();
    }
  }
  // The other laser shapes: they fly for 0.06 s, then fade for 0.1 s, like the beam
  function shaped(l, len, ux, uy) {
    const fly = Math.min(1, l.t / 0.06), fade = l.hit ? Math.max(0, 1 - (l.t - 0.06) / 0.1) : 1, c = l.col || '255,55,90', head = fly * len, k = sty.shot, nx = -uy, ny = ux;
    if (fade <= 0) return; ctx.lineCap = 'round';
    const line = (w, col, a, pts) => { ctx.strokeStyle = `rgba(${col},${a})`; ctx.lineWidth = w; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); };
    const at = (d, o = 0) => [l.x0 + ux * d + nx * o, l.y0 + uy * d + ny * o];
    if (k === 'bolt') { if (l.hit) return; const p = [at(Math.max(0, head - 34)), at(head)]; line(11, c, 0.35, p); line(6, c, 0.95, p); line(2.4, '255,255,255', 1, p); }
    else if (k === 'twin') { for (const o of [-4, 4]) { const p = [at(l.hit ? 0 : Math.max(0, head - 40), o), at(head, o)]; line(5, c, 0.35 * fade, p); line(1.8, c, 0.95 * fade, p); line(0.8, '255,255,255', fade, p); } }
    else if (k === 'thin') { const p = [at(l.hit ? 0 : Math.max(0, head - 60)), at(head)]; line(3, c, 0.3 * fade, p); line(1, '255,255,255', 0.95 * fade, p); }
    else if (k === 'pulse') { ctx.strokeStyle = `rgba(${c},${0.95 * fade})`; for (let d = head, i = 0; d > 0 && i < 12; d -= 26, i++) { ctx.lineWidth = 2; const q = at(d); ctx.beginPath(); ctx.ellipse(q[0], q[1], 2.6, 7, Math.atan2(uy, ux), 0, Math.PI * 2); ctx.stroke(); if (!l.hit && i > 3) break; } }
    else if (k === 'lightning' && l.j) { const n = l.j.length - 1, p = []; for (let i = 0; i <= n && (i / n) * len <= head + 1; i++) p.push(at((i / n) * len, l.j[i])); if (p.length < 2) return; line(8, c, 0.28 * fade, p); line(3, c, 0.9 * fade, p); line(1.1, '255,255,255', fade, p); for (let i = 2; i < n; i += 4) if (p[i]) line(1.2, c, 0.7 * fade, [p[i], at((i / n) * len + 16, l.j[i] * 2.4 + 9)]); }
    else if (k === 'helix') { for (const s of [1, -1]) { const p = []; for (let d = l.hit ? 0 : Math.max(0, head - 90); d <= head; d += 5) p.push(at(d, Math.sin(d * 0.11 + l.t * 40) * 6 * s)); if (p.length < 2) continue; const col = s > 0 ? c : swap(c); line(5, col, 0.3 * fade, p); line(1.9, col, 0.95 * fade, p); } line(0.8, '255,255,255', 0.7 * fade, [at(l.hit ? 0 : Math.max(0, head - 90)), at(head)]); }
    else if (k === 'comet') { const t0 = l.hit ? 0 : Math.max(0, head - 160), a = at(t0), b = at(head), g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]); g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(1, `rgba(${c},${0.9 * fade})`); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0] + nx * 6, b[1] + ny * 6); ctx.lineTo(b[0] - nx * 6, b[1] - ny * 6); ctx.fill(); if (!l.hit) { const q = ctx.createRadialGradient(b[0], b[1], 0, b[0], b[1], 15); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.35, `rgba(${c},0.9)`); q.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = q; ctx.beginPath(); ctx.arc(b[0], b[1], 15, 0, Math.PI * 2); ctx.fill(); } }
  }
  const swap = (c) => { const v = c.split(',').map(Number); return `${v[2]},${v[0]},${v[1]}`; }; // the helix's second strand
  function seg(x0, y0, x1, y1, a, col) {
    if (a <= 0) return;
    const c = col || '255,55,90'; // a model's own beam colour, else red
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(${c},${0.35 * a})`; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = `rgba(${c},${0.9 * a})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = `rgba(255,235,240,${a})`; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }

  function drawShip(now) {
    const sp = Math.hypot(ship.vx, ship.vy);
    const roll = Math.cos(bankAngle());
    ctx.save();
    ctx.globalAlpha = textMode ? 0.35 : 1;
    ctx.translate(ship.x - Math.cos(ship.hd) * ship.recoil * 2.5, ship.y - Math.sin(ship.hd) * ship.recoil * 2.5);
    ctx.rotate(ship.hd);
    ctx.scale(S, S * (roll === 0 ? 0.001 : roll));

    // Engine flames, longer with speed, flickering.
    const fl = (5 + Math.min(14, sp * 0.03) + (Math.sin(now / 37) + Math.sin(now / 23)) * 1.2) * (model.flame || 1);
    flames(ctx, model, fl);
    model.hull(ctx, trimRgb(accent), now, turretAim());
    ctx.restore();
  }
  function flames(c, md, fl) {
    c.globalCompositeOperation = 'lighter';
    const w = md.big ? 2.6 : 1.7;
    for (const [ex, ey] of md.engines) {
      const g = c.createLinearGradient(ex, 0, ex - fl, 0);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      const gl = sty.trailCol ? trailRgb() : md.glow || accent;
      g.addColorStop(0.3, `rgba(${gl},0.85)`);
      g.addColorStop(1, `rgba(${gl},0)`);
      c.fillStyle = g;
      c.beginPath(); c.moveTo(ex + 0.5, ey - w); c.lineTo(ex - fl, ey); c.lineTo(ex + 0.5, ey + w); c.closePath(); c.fill();
    }
    c.globalCompositeOperation = 'source-over';
  }
  // The capital ship's turrets swing toward the enemy nearest the reticle, else the reticle.
  function turretAim() {
    const f = pickTarget(m.x, m.y), tx = f ? f.x : m.x, ty = f ? f.y : m.y;
    return wrap(Math.atan2(ty - ship.y, tx - ship.x) - ship.hd);
  }

  // ---- paint and weapons (Settings → Starship paint / Weapons) ----
  // A scheme repaints the hull (every model's metal() gradient) and its trim (the accent lines and
  // canopy); Donor Gold and Rainbow RGB are for donors (checked by the core and in applyPrefs).
  const SCHEMES = Object.fromEntries(LookOptions.PAINTS.filter((p) => p[2] || p[5]).map(([id, , hull, trim, , flow, lap]) => [id, { hull, trim, flow, lap }]));
  const LASER_FLOW = Object.fromEntries(LookOptions.LASERS.filter((l) => l[3]).map((l) => [l[0], { flow: l[3], lap: l[4] }]));
  const inFlow = (o, off = 0) => LookOptions.flowAt(o.flow, performance.now() / 1000 / o.lap + off);
  let paintCfg = { scheme: 'factory' }, weaponCfg = { laser: '', boom: 'classic' };
  const hexRgb = (h) => { const n = parseInt(String(h).slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const shade = (rgb, k) => `rgb(${rgb.map((v) => Math.max(0, Math.min(255, Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k)))).join(',')})`;
  const rbNow = (off = 0) => (window.Themes && Themes.wheel ? Themes.wheel(((performance.now() / 15e3) * 360 + off) % 360) : [255, 80, 160]);
  let foePaint = false; // enemy ships keep their own colours, whatever yours is painted
  function hullPaint() {
    if (foePaint) return null;
    const s = paintCfg.scheme;
    if (s === 'custom' && paintCfg.hull) { const c = hexRgb(paintCfg.hull); return [shade(c, 1.35), shade(c, 1), shade(c, 0.55)]; }
    if (s === 'rainbow') { const c = rbNow(); return [shade(c, 1.3), shade(c, 0.9), shade(c, 0.45)]; }
    const p = SCHEMES[s]; if (!p) return null;
    if (p.flow) return [shade(inFlow(p), 1.35), shade(inFlow(p, 0.3), 0.9), shade(inFlow(p, 0.6), 0.5)];
    return p.hull;
  }
  function trimRgb(acc) {
    const s = paintCfg.scheme;
    if (s === 'custom') return paintCfg.trim ? hexRgb(paintCfg.trim).join(',') : acc;
    if (s === 'rainbow') return rbNow(180).join(',');
    return SCHEMES[s] ? SCHEMES[s].trim : acc;
  }
  function laserCol(own) {
    const l = weaponCfg.laser;
    if (l === 'rainbow') return rbNow(Math.random() * 60).join(',');
    if (l === 'gold') return '255,207,74';
    if (LASER_FLOW[l]) return inFlow(LASER_FLOW[l], Math.random() * 0.25).join(',');
    if (/^#[0-9a-f]{6}$/i.test(l || '')) return hexRgb(l).join(',');
    return own;
  }
  // an explosion in the style you picked: classic fire, blue plasma, a firework, a white nova
  function boomFx(x, y, big) {
    const k = big ? 1 : 0.7, st = weaponCfg.boom;
    if (st === 'plasma') {
      burst(x, y, 40 * k, 260, 0.8, 'b'); burst(x, y, 16 * k, 120, 1, '120,180,255');
      rings.push({ x, y, t: 0, r: 60 * k, life: 0.5, col: '120,190,255' }, { x, y, t: -0.12, r: 90 * k, life: 0.6, col: '190,150,255' });
    } else if (st === 'firework') {
      for (const c of ['255,80,160', '255,210,63', '91,232,154', '57,208,255']) burst(x, y, 14 * k, 300, 1.1, c);
      rings.push({ x, y, t: 0, r: 80 * k, life: 0.6, col: '255,255,255' });
    } else if (st === 'nova') {
      burst(x, y, 22 * k, 200, 0.6, '255,255,255'); burst(x, y, 18 * k, 120, 0.9, 'o');
      rings.push({ x, y, t: 0, r: 120 * k, life: 0.45, col: '255,255,255' }, { x, y, t: -0.08, r: 70 * k, life: 0.5, col: '255,230,180' });
    } else if (st === 'ice') {
      burst(x, y, 30 * k, 240, 0.9, '190,235,255', 'glint'); burst(x, y, 24 * k, 130, 1.1, '120,200,255'); rings.push({ x, y, t: 0, r: 74 * k, life: 0.6, col: '200,240,255' });
    } else if (st === 'toxic') {
      burst(x, y, 26 * k, 170, 1.2, '150,255,60', 'ring'); burst(x, y, 26 * k, 230, 0.8, '190,255,90'); rings.push({ x, y, t: 0, r: 66 * k, life: 0.7, col: '150,255,60' });
    } else if (st === 'pixel') {
      for (const c of ['255,90,60', '255,200,60', '255,255,255']) burst(x, y, 14 * k, 240, 0.9, c, 'px');
    } else if (st === 'smoke') {
      burst(x, y, 34 * k, 120, 1.7, 's', '', 3.2); burst(x, y, 16 * k, 260, 0.5, 'o');
    } else if (st === 'golden') { // coins of light, falling
      burst(x, y, 26 * k, 260, 1.4, '255,207,74', 'glint', 1.4, 260); burst(x, y, 34 * k, 210, 1.3, '255,226,140', '', 1.2, 260); rings.push({ x, y, t: 0, r: 86 * k, life: 0.55, col: '255,214,90' }, { x, y, t: -0.1, r: 56 * k, life: 0.5, col: '255,246,210' });
    } else if (st === 'rainbow') {
      RAIN.forEach((c, i) => { burst(x, y, 12 * k, 170 + i * 34, 1.1, c); rings.push({ x, y, t: -i * 0.05, r: (44 + i * 13) * k, life: 0.6, col: c }); });
    } else if (st === 'vortex') { // sucked in, then thrown out
      if (lively()) for (let i = 0; i < 54 * k && parts.length < 300; i++) { const a = Math.random() * Math.PI * 2, d = (60 + Math.random() * 70) * k, v = -d * 3.4; parts.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: Math.cos(a) * v - Math.sin(a) * 150, vy: Math.sin(a) * v + Math.cos(a) * 150, t: 0, life: 0.45 + Math.random() * 0.2, r: 1 + Math.random() * 1.4, col: Math.random() < 0.5 ? '180,120,255' : '110,190,255' }); }
      holes.push({ x, y, t: 0, r: 26 * k }); rings.push({ x, y, t: -0.42, r: 130 * k, life: 0.5, col: '190,140,255' }, { x, y, t: -0.48, r: 80 * k, life: 0.45, col: '255,255,255' }); setTimeout(() => { if (on) { burst(x, y, 34 * k, 320, 0.8, 'b'); wake(); } }, 430);
    } else if (st === 'warhead') { // a heavy torpedo: a white flash, a double shock wave, fire rolling out and smoke that hangs
      burst(x, y, 30 * k, 520, 0.5, '255,255,255', '', 1.4); burst(x, y, 46 * k, 300, 1.1, 'o', '', 1.8); burst(x, y, 26 * k, 110, 2, 's', '', 3.4); burst(x, y, 18 * k, 400, 0.9, '255,214,120', 'glint', 1.3);
      for (const [t, r, c] of [[0, 210, '255,255,255'], [-0.05, 165, '255,190,90'], [-0.22, 240, '255,110,50'], [-0.3, 110, '255,240,210']]) rings.push({ x, y, t, r: r * k, life: 0.75, col: c });
      ship.recoil = Math.max(ship.recoil, 1.2);
    } else if (st === 'supernova') {
      burst(x, y, 40 * k, 380, 1.1, '255,255,255', 'glint', 1.5); burst(x, y, 40 * k, 250, 1.3, 'o'); burst(x, y, 24 * k, 150, 1.5, '140,190,255'); for (const [t, r, c] of [[0, 170, '255,255,255'], [-0.07, 130, '255,220,150'], [-0.15, 95, '255,130,80'], [-0.24, 200, '150,190,255']]) rings.push({ x, y, t, r: r * k, life: 0.7, col: c });
    } else {
      burst(x, y, 46 * k, 280, 0.9, 'o'); burst(x, y, 24 * k, 160, 1.1, 'r');
      rings.push({ x, y, t: 0, r: 70 * k, life: 0.55, col: '255,150,60' });
    }
  }

  // ---- the real ships: their picture from above is drawn by the core from the player's own Star
  // Citizen files (src/core/hull-pic.js) and painted here. Without the game: each ship's own drawing. ----
  const hulls = {};
  function hullOf(name) {
    const h = hulls[name] || (hulls[name] = { c: null, at: -1e9, busy: false, skins: new Map() });
    if (h.c || h.busy || performance.now() - h.at < 60e3 || !(window.orbit && window.orbit.call)) return h.c ? h : null;
    h.busy = true; h.at = performance.now();
    window.orbit.call('game.hullPic', name).then((b) => {
      if (!b || b.byteLength < 100) return;
      const v = new DataView(b.buffer, b.byteOffset, b.byteLength), w = v.getUint32(4, true), hh = v.getUint32(8, true), c = document.createElement('canvas'); c.width = w; c.height = hh;
      const im = new ImageData(w, hh), d = im.data;
      for (let i = 0, p = 12; i < d.length; i += 4, p += 4) { d[i] = d[i + 1] = d[i + 2] = 255 * Math.min(1, Math.pow(b[p + 2] / 205, 1.55) * 1.08); d[i + 3] = b[p + 3]; } // plain grey light and shade
      c.getContext('2d').putImageData(im, 0, 0); h.c = c;
      for (const id of MODEL_IDS) if (MODELS[id].real === name) { Object.assign(MODELS[id], MODELS[id].geo); if (model === MODELS[id]) useModel(id); }
      dispatchEvent(new Event('ship-hull'));
      if (on) { draw(performance.now()); wake(); }
    }).catch(() => {}).finally(() => { h.busy = false; });
    return null;
  }
  const PAD = 12; // room for the glow around a painted hull
  // Paint: the scheme's colours, the ship's own markings on top, then the light and shade of the real hull.
  // Kept per size and paint; the moving paints are redone about 8 times a second.
  function painted(h, md, w, acc, now) {
    const p = hullPaint() || md.coat, flow = paintCfg.scheme === 'rainbow' || !!(SCHEMES[paintCfg.scheme] || {}).flow, glow = paintCfg.scheme === 'factory' ? md.aura : trimRgb(acc), key = md.real + w + paintCfg.scheme + (flow ? '' : p.join() + glow);
    const was = h.skins.get(key); if (was && (!flow || now - was.at < 125 || !lively())) return was.c;
    const hh = Math.max(1, Math.round((w * h.c.height) / h.c.width)), sheet = () => { const c = document.createElement('canvas'); c.width = w + PAD * 2; c.height = hh + PAD * 2; return c; }, a = sheet(), g = a.getContext('2d'), k = w / md.long;
    g.imageSmoothingQuality = 'high';
    const q = g.createLinearGradient(0, PAD, 0, PAD + hh); q.addColorStop(0, p[0]); q.addColorStop(0.5, p[1]); q.addColorStop(1, p[2]); g.fillStyle = q; g.fillRect(PAD, PAD, w, hh);
    if (md.marks || md.bands) { g.save(); g.translate(PAD + w / 2, PAD + hh / 2); g.scale(k, k); if (md.marks) md.marks(g, trimRgb(acc)); else bandsOf(g, md, trimRgb(acc)); g.restore(); }
    g.globalCompositeOperation = 'multiply'; g.drawImage(h.c, PAD, PAD, w, hh);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(h.c, PAD, PAD, w, hh);
    const out = was ? was.c : sheet(), o = out.getContext('2d'); o.clearRect(0, 0, out.width, out.height); o.shadowColor = `rgba(${glow},${md.halo ?? 0.75})`; o.shadowBlur = 9; o.drawImage(a, 0, 0); o.shadowBlur = 0; o.shadowColor = 'transparent'; o.drawImage(a, 0, 0);
    h.skins.delete(key); if (h.skins.size > 7) h.skins.delete(h.skins.keys().next().value); h.skins.set(key, { c: out, at: now });
    return out;
  }
  function realHull(c, md, acc, now) {
    const h = hullOf(md.real); if (!h) return false;
    const t = c.getTransform(), w = Math.max(24, Math.min(h.c.width, Math.round((md.long * Math.hypot(t.a, t.b)) / 4) * 4)), s = painted(h, md, w, acc, now), k = md.long / w;
    c.drawImage(s, -(s.width * k) / 2, -(s.height * k) / 2, s.width * k, s.height * k);
    return true;
  }
  // What moves on a capital ship: turrets that follow the target, the main gun charging, bay and running lights
  function aliveHull(c, md, acc, now, tAim) {
    const own = trimRgb(acc);
    const main = md.rail || md.cannon || md.lance, hot = md.rays ? md.beam : md.glow;
    if (main) { const [x, y] = main, ch = railCharge, a = 0.35 + 0.15 * Math.sin(now / 260) + ch * 0.5, R = 1.8 + ch * 7, g = c.createRadialGradient(x, y, 0, x, y, R); c.globalCompositeOperation = 'lighter'; g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.4, `rgba(${hot},${a * 0.8})`); g.addColorStop(1, `rgba(${hot},0)`); c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, Math.PI * 2); c.fill(); c.globalCompositeOperation = 'source-over'; }
    for (let i = 0; i < md.guns.length; i++) { // the first ones may be big turrets with three barrels (md.triple)
      const [gx, gy] = md.guns[i], big = i < (md.triple || 0), r = (md.dome || 1.2) * (big ? 1.45 : 1); c.save(); c.translate(gx, gy); c.rotate(tAim || 0); c.fillStyle = '#15181b'; for (const o of big ? [-0.62, -0.13, 0.36] : [-0.5, 0.2]) c.fillRect(0, r * o, r * (big ? 3.4 : 2.5), r * (big ? 0.26 : 0.3)); c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fillStyle = '#3a4047'; c.fill(); c.lineWidth = 0.28; c.strokeStyle = `rgba(${paintCfg.scheme === 'factory' ? md.trimCol : own},0.9)`; c.stroke(); c.restore(); }
    c.fillStyle = 'rgba(255,90,70,0.85)'; for (const [bx, by] of md.bays) c.fillRect(bx - 0.9, by - 0.25, 1.8, 0.5);
    for (let i = 0; i < md.lit.length; i++) { const [x, y] = md.lit[i]; c.fillStyle = `rgba(255,226,165,${0.5 + 0.45 * Math.sin(now / 300 + i * 1.7)})`; c.fillRect(x, -y - 0.2, 0.6, 0.4); c.fillRect(x, y - 0.2, 0.6, 0.4); }
    const b = Math.sin(now / 420) > 0.2 ? 1 : 0.25, [nx, ny] = md.nav; c.fillStyle = `rgba(255,60,60,${b})`; c.beginPath(); c.arc(nx, -ny, 0.6, 0, Math.PI * 2); c.fill(); c.fillStyle = `rgba(70,255,120,${b})`; c.beginPath(); c.arc(nx, ny, 0.6, 0, Math.PI * 2); c.fill();
  }

  // ---- the ships (Settings → Starship); hulls drawn nose along +x, in ship units ----
  const metal = (c, top, mid, bot, y0 = -12, y1 = 12) => { const p = hullPaint(); if (p) [top, mid, bot] = p; const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, top); g.addColorStop(0.5, mid); g.addColorStop(1, bot); return g; };
  function skin(c, acc, fill, glowA = 0.7) {
    c.fillStyle = fill; c.shadowColor = `rgba(${acc},${glowA})`; c.shadowBlur = 8; c.fill(); c.shadowBlur = 0;
    c.lineWidth = 1; c.strokeStyle = 'rgba(5,8,14,0.85)'; c.stroke();
  }
  function canopy(c, acc, x, rx, ry) {
    c.fillStyle = `rgb(${acc})`; c.beginPath(); c.ellipse(x, 0, rx, ry, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.75)'; c.beginPath(); c.ellipse(x + rx * 0.3, -ry * 0.3, rx * 0.36, ry * 0.36, 0, 0, Math.PI * 2); c.fill();
  }
  const poly = (c, pts) => { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); };
  const mirror = (half) => { const out = [...half]; for (let i = half.length - 2; i >= 0; i -= 2) if (half[i + 1] !== 0) out.push(half[i], -half[i + 1]); return out; };
  const seam = (c, lines) => { c.strokeStyle = 'rgba(8,11,17,0.5)'; c.lineWidth = 0.45; c.beginPath(); for (const [x0, y0, x1, y1] of lines) for (const s of [-1, 1]) { c.moveTo(x0, s * y0); c.lineTo(x1, s * y1); } c.stroke(); };
  const ridge = (c, pts, coat) => { poly(c, pts); c.fillStyle = metal(c, coat[0], coat[0], coat[1], -2.4, 2.4); c.fill(); c.lineWidth = 0.35; c.strokeStyle = 'rgba(5,8,14,0.6)'; c.stroke(); };
  function bandsOf(c, md, own) { // the painted patches
    c.fillStyle = `rgba(${paintCfg.scheme === 'factory' ? md.trimCol : own},0.9)`; for (const [x, y, w, h] of md.bands || []) { c.fillRect(x, y, w, h); c.fillRect(x, -y - h, w, h); }
  }
  // A ship of the player's own game files, or else its drawing; then what lives on it: running lights, a
  // charging gun, glowing cores
  function craft(c, md, acc, now, own) {
    if (!realHull(c, md, acc, now)) { own(); bandsOf(c, md, trimRgb(acc)); }
    const orb = (x, y, r, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.4, `rgba(${col},${a * 0.8})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
    const hot = md.cannon || md.lance;
    if (hot && railCharge > 0) { c.globalCompositeOperation = 'lighter'; orb(hot[0], hot[1], 1.5 + railCharge * 6, md.glow, 0.4 + railCharge * 0.6); c.globalCompositeOperation = 'source-over'; }
    for (const [x, y, r] of md.core || []) { c.globalCompositeOperation = 'lighter'; orb(x, y, r * 1.7, md.glow, 0.55 + 0.25 * Math.sin(now / 420 + x)); c.globalCompositeOperation = 'source-over'; }
    const b = Math.sin(now / 420) > 0.2 ? 1 : 0.25, [nx, ny] = md.nav, r = md.big ? 0.5 : 0.36; for (const [y, col] of [[-ny, '255,60,60'], [ny, '70,255,120']]) { c.fillStyle = `rgba(${col},${b})`; c.beginPath(); c.arc(nx, y, r, 0, Math.PI * 2); c.fill(); }
  }
  function f8(c, acc, coat) { // the Lightning's own drawing: the F8C, and the F8A escorts
    c.fillStyle = '#3a4048'; for (const s of [-1, 1]) c.fillRect(-4, s * 11.6 - 0.35, 5.4, 0.7);
    poly(c, mirror([15.8, 0, 15.8, -1, 9.3, -1.5, 16, -2.3, 10, -4.6, 5.9, -6.1, 4, -5, 0.7, -9.7, -4.1, -15.2, -8.3, -16.6, -8.9, -15.9, -7.2, -13.6, -14.5, -7.4, -15.6, -1.9, -9.9, -1, -9.9, 0])); skin(c, acc, metal(c, ...coat, -16, 16));
    seam(c, [[3, -5, -6, -13], [2, -3, -12, -4]]); ridge(c, [9, 0, 4, -1.7, -8, -2.2, -8, 2.2, 4, 1.7], coat); canopy(c, acc, 6, 2.4, 1);
  }
  // the fighters that follow the Odin, the Javelin and the Bengal, and the Vanduul ones that follow the Mauler
  const PACK = { f8a: { real: 'Anvil F8A Lightning', jets: [[-6, -5], [-6, 5]], own(c, acc) { f8(c, acc, this.coat); }, long: 32, wide: 34, coat: ['#8d98a5', '#6c7683', '#4c5561'], trimCol: '255,190,90', nav: [-8, 15.6], bands: [[-6.4, 11, 4.6, 1], [9, 2.6, 4, 0.6]] },
    stinger: { real: 'Vanduul Stinger', jets: [[-9, -2.4], [-9, 2.4]], long: 34, wide: 31, coat: ['#b3a2c4', '#8b78a0', '#64537a'], aura: '255,60,130', trimCol: '255,70,140', nav: [12, 15], bands: [],
      own(c) { poly(c, mirror([14, 0, 14.6, 1.7, 7.4, 2.6, 6.4, 5.6, 7.6, 9.8, 10, 12.4, 16, 15.3, 11, 16, 6, 15.3, -1.2, 11, -6.7, 6.8, -16, 2, -14, 0])); skin(c, this.aura, metal(c, ...this.coat, -15, 15), 0.7); seam(c, [[5, 5.6, -8, 4], [6, 12.6, -2, 8]]); } } };
  const MODELS = {
    // The real ones, seen from above: from the player's own game files (src/core/capital-parts.json), else drawn
    // here by hand. long/wide: size in ship units; bands: painted patches [x, y, w, h], both sides.
    fighter: { name: 'Avenger', note: 'The Aegis Avenger: a nose gun and two wing guns', real: 'Aegis Avenger Titan', long: 30, wide: 21, S: 1.5, D: 48, guns: [[15, 0], [5, -5.4], [5, 5.4]], engines: [[-14.4, 0]], flame: 1.2, nav: [-8.4, 9.6],
      coat: ['#d3dae3', '#a9b3bf', '#7c8795'], trimCol: '70,140,255', bands: [[-9.6, 7.4, 4.6, 0.9], [-3, 2.2, 6, 0.6]],
      hull(c, acc, now) { craft(c, this, acc, now, () => {
        c.fillStyle = '#4a5260'; c.fillRect(11, -0.4, 4, 0.8);
        poly(c, mirror([12.9, 0, 12.6, -0.7, 6, -4.6, -6.5, -10.1, -10.2, -9.7, -11, -7.6, -12.9, -2.2, -14.7, -1.6, -14.7, 0])); skin(c, acc, metal(c, ...this.coat, -10, 10));
        seam(c, [[4, -3.4, -12, -2], [2, -5, -10.4, -7.6]]); ridge(c, [6, 0, 3, -1.3, -12, -1.5, -12, 1.5, 3, 1.3], this.coat); canopy(c, acc, 7, 2.6, 0.9);
      }); } },
    interceptor: { name: 'Razor', note: 'The Mirai Razor: thin, very fast, quick nose guns', real: 'Mirai Razor', long: 32, wide: 22, S: 1.45, D: 50, guns: [[14.6, -4.6], [14.6, 4.6]], engines: [[-15.4, -2.9], [-15.4, 2.9]], flame: 1.6, perTick: 1, k: 430, nav: [-11.4, 10.4],
      coat: ['#f4f6f9', '#d3d9e0', '#a2abb6'], trimCol: '255,60,60', bands: [[-13.2, 6.4, 2.6, 3.4], [13.4, 1.2, 1.6, 3.4], [-4, 3, 8, 0.7]],
      hull(c, acc, now) { craft(c, this, acc, now, () => {
        poly(c, mirror([16, 0, 15.2, -0.6, 15.2, -5.1, 13.4, -5.1, 13.1, -4.4, 14, -3.4, 11.5, -2.4, 9, -2.1, 7.7, -3.8, 7, -2.8, 3.2, -4, -1.9, -4.7, -7, -4.4, -10.2, -2.4, -10.6, -6, -10.8, -10.9, -11.8, -10.8, -14.3, -6, -15.7, -3.7, -15.7, 0])); skin(c, acc, metal(c, ...this.coat, -10, 10));
        seam(c, [[2, -2.6, -9, -2.2], [-11, -4, -14, -4.6]]); ridge(c, [9, 0, 2, -1.6, -8, -1.2, -8, 1.2, 2, 1.6], this.coat); canopy(c, acc, 2.6, 3, 1.1);
      }); } },
    heavy: { name: 'F8C Lightning', note: 'The Anvil F8C: four guns fire together', real: 'Anvil F8C Lightning', long: 32, wide: 34, S: 1.55, D: 56, guns: [[15.6, -2.4], [15.6, 2.4], [1, -11.6], [1, 11.6]], engines: [[-12, -5.5], [-12, 5.5]], volley: true, kick: 90, k: 280, nav: [-8, 15.6],
      coat: ['#cdd2d6', '#a4abb1', '#787f87'], trimCol: '255,180,50', bands: [[-6.4, 11, 4.6, 1], [9, 2.6, 4, 0.6], [-14.6, 2, 3, 0.6]],
      hull(c, acc, now) { craft(c, this, acc, now, () => f8(c, acc, this.coat)); } },
    racer: { name: 'Meteor', note: 'The RSI Meteor: four guns and very quick', real: 'RSI Meteor', long: 32, wide: 18, S: 1.5, D: 52, guns: [[12.8, -6.5], [12.8, 6.5], [12.8, -3.8], [12.8, 3.8]], engines: [[-15.4, -6], [-15.4, 6], [-10.4, 0]], flame: 1.7, k: 460, nav: [2, 8.7],
      coat: ['#d1d6dc', '#a8afb8', '#7a828d'], trimCol: '255,100,40', bands: [[2, 7.2, 5, 1], [-12.4, 6.2, 4, 0.8], [-3, 2.4, 8, 0.6]],
      hull(c, acc, now) { craft(c, this, acc, now, () => {
        c.fillStyle = '#3a414c'; for (const y of [-7, -4.2, 3.4, 6]) c.fillRect(4, y, 8.8, 0.9);
        poly(c, mirror([16, 0, 16, -1.5, 11.8, -2.8, 10.2, -3, 10.9, -4.4, 6.7, -8.8, 2.6, -8.7, -1.3, -5.6, -5.8, -5, -5.8, -8.2, -9.6, -8.5, -12.2, -6.6, -15.7, -6.1, -13.4, -4, -15.6, -2.3, -10.4, -1.2, -10.4, 0])); skin(c, acc, metal(c, ...this.coat, -9, 9));
        seam(c, [[8, -5, 1, -5.6], [-6, -5, -9, -4]]); ridge(c, [9, 0, 7, -1.9, -8, -2, -8, 2, 7, 1.9], this.coat); canopy(c, acc, 10.6, 1.8, 0.8);
      }); } },
    saucer: { name: 'Corsair', note: 'The Drake Corsair: a big crooked explorer with a lot of guns', real: 'Drake Corsair', long: 42, wide: 24, S: 1.5, D: 62, guns: [[20, -4.1], [20, 4.1], [11, -5.3], [11, 6.8]], engines: [[-20.2, -2.8], [-20.2, 2.8], [-12.4, -7.4], [-12.4, 7.4]], flame: 1.2, k: 250, salvo: 4, bays: [[4, -3], [4, 3]], nav: [-6, 11.4],
      coat: ['#b3a78f', '#8f8470', '#6a6150'], trimCol: '255,140,45', bands: [[-19, 3.4, 9, 0.8], [15, 0.8, 2, 1.2]], deck: [[-3, -1.1, 5, 2.2]],
      hull(c, acc, now) { craft(c, this, acc, now, () => {
        for (const s of [-1, 1]) { c.fillStyle = '#4c4638'; c.fillRect(-9, s * 5.6 - 1.4, 4.6, 2.8); poly(c, [-1.4, s * 6.6, -2, s * 9, -5, s * 11.8, -12.4, s * 11.8, -12.8, s * 6.6]); skin(c, acc, metal(c, ...this.coat, s * 6, s * 12), 0.4); c.fillStyle = '#39342a'; c.fillRect(14.6, s * 4.1 - 0.35, 5.8, 0.7); c.fillRect(9.4, s * 5.6 - 1.4, 1.8, 2.8); }
        poly(c, mirror([20.8, 0, 20.2, -1.3, 17.6, -2, 3.4, -4.5, -20.2, -4.5, -20.6, 0])); skin(c, acc, metal(c, ...this.coat, -5, 5));
        seam(c, [[3, -4.4, 3, 0], [-6, -4.4, -6, 0], [-14, -4.4, -14, 0]]); ridge(c, [0, 0, -1, -2, -18, -2, -18, 2, -1, 2], this.coat); canopy(c, acc, 17.4, 1.7, 1.1);
      }); } },
    bomber: { name: 'Eclipse', note: 'The Aegis Eclipse: a stealth bomber, three torpedoes on right-click', real: 'Aegis Eclipse', long: 20, wide: 36, S: 1.6, D: 46, guns: [[7.4, -2.4], [7.4, 2.4]], engines: [[-9.4, -2.6], [-9.4, 2.6]], flame: 1.1, k: 230, salvo: 3, bays: [[-1, 0], [-2, -1.6], [-2, 1.6]], nav: [-6, 17.2],
      coat: ['#6b727e', '#4d545f', '#353b44'], trimCol: '120,150,255', bands: [[-6.4, 14, 2.6, 0.9], [-2, 5.8, 4, 0.6]],
      hull(c, acc, now) { craft(c, this, acc, now, () => {
        poly(c, mirror([10, 0, 8.8, -1.4, 7.3, -2.4, -0.6, -11.8, -5.1, -17.7, -6.7, -17.7, -9.2, -11.8, -8.2, -9.8, -5.9, -9.8, -9.2, -4.5, -4.3, -3.7, -9.6, -2.4, -9.6, 0])); skin(c, acc, metal(c, ...this.coat, -18, 18), 0.8);
        c.fillStyle = 'rgba(5,8,14,0.85)'; for (const s of [-1, 1]) { poly(c, [-2.6, s * 9.8, -5.4, s * 7.6, -3.6, s * 6, -1.4, s * 7.8]); c.fill(); }
        seam(c, [[6, -3, -4, -13], [3, -2.2, -4, -4]]); ridge(c, [5, 0, 1, -2, -8, -1.6, -8, 1.6, 1, 2], this.coat); canopy(c, acc, 6.4, 1.8, 0.9);
      }); } },
    // The big one everyone can fly.
    polaris: { name: 'Polaris', note: 'The RSI Polaris: a corvette for everyone, turrets on every side and eight torpedoes on right-click', real: 'RSI Polaris', big: true, long: 60, wide: 29, S: 1.5, D: 84, k: 175, kick: 14, volley: true, ripple: 24, spread: 24, perTick: 2, salvo: 8, beam: '120,225,255', glow: '110,190,255', flame: 1.6,
      coat: ['#cdd4dc', '#a3acb7', '#75808c'], aura: '110,205,255', trimCol: '80,195,225', dome: 1.05,
      guns: [[10, -3.3], [10, 3.3], [-3.5, -10.2], [-3.5, 10.2]], bays: [[25.7, -2.1], [25.7, 2.1], [24, -2.1], [24, 2.1]], engines: [[-28.2, -9.6], [-28.2, 9.6], [-28.2, -12.2], [-28.2, 12.2]],
      lit: [[21, 3.6], [16, 1.2], [5, 2.2], [1, 5], [-20.5, 2.2], [-24, 2.2]], nav: [-14.4, 13.9],
      marks(c, own) { const T = `rgb(${paintCfg.scheme === 'factory' ? this.trimCol : own})`; c.fillStyle = T; for (const s of [-1, 1]) { poly(c, [8.4, s * 5.4, 6.6, s * 6.2, -6, s * 10.6, -6, s * 9.4, 6, s * 5.2]); c.fill(); c.fillRect(-26.6, s * 11.8 - 0.55, 5.4, 1.1); poly(c, [23.6, s * 3.6, 21.4, s * 4.8, 19.6, s * 2.4, 21.6, s * 1.6]); c.fill(); } c.fillRect(27.2, -0.9, 1.1, 1.8); c.strokeStyle = T; c.lineWidth = 0.45; poly(c, [-16.8, -4.6, -12.8, -5.3, -5.6, -5.4, -2.6, -4.3, -1, -2.2, -1, 2.2, -2.6, 4.3, -5.6, 5.4, -12.8, 5.3, -16.8, 4.6]); c.stroke(); },
      hull(c, acc, now, tAim) {
        if (!realHull(c, this, acc, now)) {
          const M = (y0, y1) => metal(c, ...this.coat, y0, y1), g = this.aura;
          for (const s of [-1, 1]) for (const p of [[-28.6, 3.4, -27.4, 8, -21, 8, -21, 6, -24.4, 4], [-8.8, 12.4, -15, 14.4, -13.4, 11.6], [12.6, 5, 10.4, 8, 14.6, 5.8], [-28.4, 8.1, -28.4, 13, -26.8, 13.5, -21.4, 13, -20, 11.9, -17.4, 11.4, -18.6, 10.7, -19, 8.4]]) { poly(c, p.map((v, i) => (i % 2 ? v * s : v))); skin(c, g, M(s * 4, s * 13), 0.4); }
          poly(c, mirror([29.6, 0, 29.6, -1, 25.5, -2, 25, -3.4, 20.5, -5.6, 17.5, -6.3, 14.4, -6, 12.5, -4.7, 10.4, -5.4, 8.5, -6.8, 0, -9.8, -8.6, -12.7, -13.5, -12, -17.8, -10, -18, -8, -20, -6.2, -24, -4.2, -29.5, -3.4, -29.5, 0])); skin(c, g, M(-12, 12), 0.6);
          poly(c, [-17.4, -4.9, -13, -5.7, -5.6, -5.8, -2.4, -4.6, -0.6, -2.4, -0.6, 2.4, -2.4, 4.6, -5.6, 5.8, -13, 5.7, -17.4, 4.9]); c.fillStyle = 'rgba(14,19,26,0.5)'; c.fill(); c.lineWidth = 0.35; c.strokeStyle = 'rgba(5,8,12,0.8)'; c.stroke();
          seam(c, [[-9.8, 5.4, -9.8, 0], [24.6, 2, 13, 1.6], [12.4, 4.6, 0, 3], [-1, 9.2, -17.6, 7]]); ridge(c, [24, 0, 21, -1.2, 1, -1.5, 1, 1.5, 21, 1.2], this.coat); this.marks(c, trimRgb(acc));
        }
        aliveHull(c, this, acc, now, tAim);
      } },
    // For donors: the Ares Inferno. Its gatling fires on every click, right-click looses four missiles,
    // middle-click fires one heavy shell.
    gunship: { name: 'Inferno', note: 'Donors only: the Ares Inferno, a huge gatling, missile salvos and a heavy shell (middle-click)', donor: true, real: 'Crusader Ares Star Fighter Inferno', long: 34, wide: 38,
      S: 1.65, D: 64, k: 300, kick: 40, volley: true, ripple: 30, spread: 8, perTick: 2, salvo: 4, beam: '255,60,75', glow: '255,150,90', flame: 1.4,
      guns: [[16.8, 4.2], [16.8, 5.2], [16.8, 4.2], [16.8, 5.2]], bays: [[-2, -10], [-2, 10]], engines: [[-16.4, -4.6], [-16.4, 4.6]], cannon: [16.8, 4.7], nav: [-5, 18.4],
      coat: ['#5d626a', '#464a51', '#31343a'], aura: '255,60,70', trimCol: '235,50,60', bands: [[-12, 13.4, 7, 1], [-6.6, 16.6, 2.8, 1.6], [2, 5.6, 7, 0.7]],
      hull(c, acc, now) { craft(c, this, acc, now, () => {
        poly(c, mirror([16, 0, 16, -0.9, 13.4, -2.9, 3.4, -12.8, 0.2, -12.8, -3.6, -18.8, -6.8, -18.8, -13.3, -13.9, -15, -10.2, -9.2, -10, -9.2, -9, -16.6, -5.8, -16.6, -3.2, -15, -1.7, -15, 0])); skin(c, this.aura, metal(c, ...this.coat, -19, 19), 0.6);
        seam(c, [[12, -3, -5, -18], [-2, -6.6, -14, -6.6], [-2, -2.8, -14, -2.8]]); ridge(c, [15, 0, 14, -1.2, -12, -1.8, -12, 1.8, 14, 1.2], this.coat);
        c.fillStyle = '#1b1d21'; c.fillRect(-1, 3.4, 9, 2.6); c.fillRect(8, 3.9, 9, 1.6); c.fillStyle = '#5a5e65'; c.fillRect(8, 4.5, 8.6, 0.4); canopy(c, acc, 9.6, 2.2, 0.9);
      }); } },
    // For donors: a capital ship, charcoal with grey tiger stripes, tan trim and a shark mouth on the
    // nose. Eight turrets fire a rippling broadside on every click, holding the
    // button keeps three firing, right-click looses eight missiles, middle-click fires the railgun.
    capital: { name: 'Idris-P', note: 'Donors only: the Aegis Idris-P, turrets, missile salvos and a railgun (middle-click)', donor: true, big: true,
      S: 1.6, D: 92, k: 150, kick: 12, volley: true, ripple: 22, spread: 26, perTick: 3, salvo: 8, beam: '255,205,90', glow: '150,190,255', flame: 1.5,
      guns: [[12, -4.6], [12, 4.6], [5, -6.6], [5, 6.6], [-3, -7.6], [-3, 7.6], [-11, -8], [-11, 8]],
      bays: [[11.5, -8.4], [11.5, 8.4], [-22, -16.6], [-22, 16.6]],
      engines: [[-28, -3], [-28, 3], [-29, -16.6], [-29, 16.6]],
      rail: [32, 0],
      // the real one, once it has been read from the player's game files, in the same paint: charcoal,
      // grey tiger stripes, tan trim and the shark mouth
      real: 'Aegis Idris-P', long: 64, coat: ['#6d747c', '#565c63', '#3a3f45'], aura: '255,190,80', trimCol: '185,169,135', dome: 1.15,
      lit: [[12, 3], [7, 3.4], [2, 4], [-3, 4], [-22, 5.6], [-24, 3.6]], nav: [-17, 13],
      geo: { S: 1.72, D: 98, guns: [[26.6, 0], [14.3, -7.2], [14.3, 7.2], [-4.6, -10.6], [-4.6, 10.6], [-12.9, -10.6], [-12.9, 10.6], [-26.4, -2.7], [-26.4, 2.7]], bays: [[8, -5.6], [8, 5.6], [-1, -5.6], [-1, 5.6]], engines: [[-21.4, -15.2], [-21.4, 15.2], [-17.6, -7.4], [-17.6, 7.4], [3.6, -9.8], [3.6, 9.8]], rail: [31.6, 0] },
      marks(c, own) {
        for (let i = 0; i < 30; i++) { // slanted, jagged stripes from both edges
          const x0 = -31 + i * 2 + (i % 2) * 0.8, L = 6 + ((i * 5) % 7), w = 0.9 + ((i * 3) % 4) * 0.25; c.fillStyle = i % 4 === 3 ? 'rgba(8,9,11,0.8)' : 'rgba(176,186,196,0.7)';
          for (const s of [-1, 1]) { const x = x0 + (s > 0 ? 1.3 : 0), l = s > 0 ? 13 - L * 0.6 : L, y = x < 4 ? 14 : x < 14 ? 11 : 9 - (x - 14) * 0.5; c.beginPath(); c.moveTo(x, s * y); c.lineTo(x + w, s * y); c.lineTo(x + w * 0.2 - 0.42 * l, s * Math.max(1.4, y - l)); c.closePath(); c.fill(); }
        }
        const T = paintCfg.scheme === 'factory' ? '#cbb890' : `rgb(${own})`; c.strokeStyle = T; c.lineWidth = 0.55; // trim: along the spine, round the landing pad, bands on the engines
        for (const s of [-1, 1]) { c.beginPath(); c.moveTo(12, s * 1.9); c.lineTo(-3, s * 2.7); c.moveTo(-12, s * 13); c.lineTo(-19.5, s * 11.8); c.stroke(); c.fillStyle = T; c.fillRect(-19, s * 15.2 - 1.1, 0.9, 2.2); c.fillRect(6, s * 9.8 - 1.1, 0.9, 2.2); }
        c.beginPath(); c.arc(-23, 0, 3.1, 0, Math.PI * 2); c.stroke();
        for (const s of [-1, 1]) { // the shark mouth on the nose: red, white teeth, an eye behind it
          c.beginPath(); c.moveTo(30.6, 0); c.lineTo(16.4, s * 7.6); c.quadraticCurveTo(18.6, s * 2.9, 27.5, s * 0.2); c.closePath(); c.fillStyle = '#ff2f3c'; c.fill(); c.strokeStyle = '#0b0c0e'; c.lineWidth = 0.35; c.stroke();
          c.fillStyle = '#fff'; for (let k = 0; k < 7; k++) { const t = (k + 0.5) / 7, x = 30.2 - t * 13.4, y = s * (0.2 + t * 7.1); c.beginPath(); c.moveTo(x + 0.95, y - s * 0.5); c.lineTo(x - 0.95, y + s * 0.5); c.lineTo(x - 0.8, y - s * (1.7 - t * 0.2)); c.closePath(); c.fill(); }
          c.fillStyle = '#fff7e0'; c.beginPath(); c.ellipse(14.6, s * 4.6, 1.3, 0.85, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = '#0b0c0e'; c.beginPath(); c.arc(14.9, s * 4.6, 0.55, 0, Math.PI * 2); c.fill();
        }
      },
      hull(c, acc, now, tAim) {
        if (realHull(c, this, acc, now)) return aliveHull(c, this, acc, now, tAim);
        const TAN = '#b9a987', HULL = mirror([32, 0, 17, -5.6, 5, -8, -9, -9.4, -12, -10.2, -20, -15.4, -26.5, -15.4, -26.5, -12.8, -22, -9.2, -28, -5.6, -28, 0]);
        // wing engine pods and the forward weapon pods, under the hull's edge
        for (const sy of [-1, 1]) {
          poly(c, [-17, sy * 15, -18.5, sy * 18.2, -29, sy * 18.2, -29, sy * 15]);
          skin(c, '255,190,80', metal(c, '#3a3f44', '#26292d', '#16181b', sy * 15, sy * 18.2), 0.5);
          c.fillStyle = TAN; c.fillRect(-27, sy > 0 ? 15.6 : -16.4, 7, 0.8);
          poly(c, [16, sy * 5.6, 14.5, sy * 9.4, 7, sy * 9.4, 6, sy * 7.6]);
          skin(c, '255,190,80', metal(c, '#3a3f44', '#26292d', '#16181b', sy * 5.6, sy * 9.4), 0.5);
          c.fillStyle = TAN; c.fillRect(8, sy > 0 ? 8.5 : -9.1, 5.5, 0.6);
        }
        // the hull: charcoal, with a soft gold glow (the donor ship)
        poly(c, HULL);
        skin(c, '255,190,80', metal(c, '#3d4247', '#2a2e32', '#17191c', -15, 15), 0.75);
        c.save(); poly(c, HULL); c.clip();
        // grey tiger stripes, slanted and jagged
        for (let i = 0; i < 24; i++) {
          const x0 = -30 + i * 2.6 + (i % 2) * 0.9, L = 6 + ((i * 5) % 7), w = 0.9 + ((i * 3) % 4) * 0.25;
          c.fillStyle = i % 4 === 3 ? 'rgba(8,9,11,0.75)' : 'rgba(112,120,128,0.62)';
          for (const sy of [-1, 1]) {
            const x = x0 + (sy > 0 ? 1.3 : 0), L2 = sy > 0 ? 13 - L * 0.6 : L;
            c.beginPath(); c.moveTo(x, sy * 17); c.lineTo(x + w, sy * 17); c.lineTo(x + w * 0.2 - 4.2 * L2 / 10, sy * (17 - L2)); c.closePath(); c.fill();
          }
        }
        // panel seams
        c.strokeStyle = 'rgba(5,6,8,0.7)'; c.lineWidth = 0.45;
        for (const x of [14, 6, -3, -12, -20]) { c.beginPath(); c.moveTo(x, -16); c.lineTo(x, 16); c.stroke(); }
        c.restore();
        // the raised spine, with tan trim
        poly(c, [22, 0, 20, -2.6, -16, -2.6, -18, -1.6, -18, 1.6, -16, 2.6, 20, 2.6]);
        skin(c, '255,190,80', metal(c, '#4b5157', '#33373c', '#202326', -2.6, 2.6), 0.3);
        c.strokeStyle = TAN; c.lineWidth = 0.5;
        c.beginPath(); c.moveTo(19, -2.2); c.lineTo(-15, -2.2); c.moveTo(19, 2.2); c.lineTo(-15, 2.2); c.stroke();
        c.strokeStyle = 'rgba(8,9,11,0.8)'; c.lineWidth = 0.4;
        for (let x = 16; x > -15; x -= 3.2) { c.beginPath(); c.moveTo(x, -2.6); c.lineTo(x, 2.6); c.stroke(); }
        // the railgun: twin rails down the nose, glowing blue between them (brighter while charging)
        const ch = railCharge, pulse = 0.35 + 0.15 * Math.sin(now / 260) + ch * 0.65;
        c.fillStyle = '#121416'; c.fillRect(16, -1.7, 15, 1.1); c.fillRect(16, 0.6, 15, 1.1);
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = `rgba(120,160,255,${pulse})`; c.fillRect(16.5, -0.6, 14 * (0.4 + 0.6 * Math.max(ch, 0.6)), 1.2);
        if (ch > 0) {
          const gl = c.createRadialGradient(31, 0, 0, 31, 0, 3 + ch * 7);
          gl.addColorStop(0, `rgba(255,255,255,${ch})`); gl.addColorStop(0.4, `rgba(120,160,255,${0.8 * ch})`); gl.addColorStop(1, 'rgba(150,90,255,0)');
          c.fillStyle = gl; c.beginPath(); c.arc(31, 0, 3 + ch * 7, 0, Math.PI * 2); c.fill();
        }
        c.globalCompositeOperation = 'source-over';
        // the shark mouth on the nose: red, with white teeth, and an eye behind it
        for (const sy of [-1, 1]) {
          // the jaw runs along the nose's edge; the red gums curve in toward the middle
          c.beginPath(); c.moveTo(31.6, 0); c.lineTo(17.6, sy * 5.5); c.quadraticCurveTo(19.5, sy * 1.6, 28.5, sy * 0.15); c.closePath();
          c.fillStyle = '#c62630'; c.fill();
          c.strokeStyle = '#0b0c0e'; c.lineWidth = 0.35; c.stroke();
          c.fillStyle = '#f6f3ec';
          for (let k = 0; k < 7; k++) { // teeth along the jaw, pointing in
            const t = (k + 0.5) / 7, x = 31.2 - t * 13.4, y = sy * (0.15 + t * 5.25), ix = x - 0.3, iy = y - sy * (1.25 - t * 0.35);
            c.beginPath(); c.moveTo(x + 0.9, y - sy * 0.35); c.lineTo(x - 0.9, y + sy * 0.35); c.lineTo(ix, iy); c.closePath(); c.fill();
          }
          c.fillStyle = '#e9e4d6'; c.beginPath(); c.ellipse(16.4, sy * 3.7, 1.1, 0.75, 0, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#0b0c0e'; c.beginPath(); c.arc(16.6, sy * 3.7, 0.5, 0, Math.PI * 2); c.fill();
        }
        // the landing pad aft
        c.fillStyle = '#2c3034'; c.beginPath(); c.arc(-21.5, 0, 3.6, 0, Math.PI * 2); c.fill();
        c.strokeStyle = TAN; c.lineWidth = 0.55; c.stroke();
        c.beginPath(); c.arc(-21.5, 0, 2.3, 0, Math.PI * 2); c.strokeStyle = 'rgba(185,169,135,0.55)'; c.lineWidth = 0.35; c.stroke();
        // the bridge, with lit windows
        poly(c, [-7, 0, -8.5, -2, -13.5, -2, -13.5, 2, -8.5, 2]);
        skin(c, '255,190,80', metal(c, '#555b62', '#3a3f44', '#24272b', -2, 2), 0.3);
        c.fillStyle = `rgb(${acc})`; c.fillRect(-8.9, -1.3, 0.9, 2.6);
        for (let i = 0; i < 8; i++) {
          const x = 12 - i * 3.3, a = 0.5 + 0.45 * Math.sin(now / 300 + i * 1.7), y = 5.2 + Math.max(0, 6 - x) * 0.18;
          c.fillStyle = `rgba(255,220,150,${a})`; c.fillRect(x, -y - 0.4, 0.9, 0.7); c.fillRect(x, y - 0.3, 0.9, 0.7);
        }
        // turrets that swing toward the target
        for (const [gx, gy] of this.guns) {
          c.save(); c.translate(gx, gy);
          c.fillStyle = '#1d2023'; c.beginPath(); c.arc(0, 0, 1.8, 0, Math.PI * 2); c.fill();
          c.strokeStyle = TAN; c.lineWidth = 0.45; c.stroke();
          c.rotate(tAim || 0); c.fillStyle = '#b8bec8'; c.fillRect(0, -0.45, 3.5, 0.9);
          c.restore();
        }
        // missile bay lights, and red/green running lights on the wing pods
        c.fillStyle = 'rgba(255,90,70,0.9)'; for (const [bx, by] of this.bays) c.fillRect(bx - 1.2, by - 0.35, 2.4, 0.7);
        const blink = Math.sin(now / 420) > 0.2 ? 1 : 0.25;
        c.fillStyle = `rgba(255,60,60,${blink})`; c.beginPath(); c.arc(-18, -18, 0.7, 0, Math.PI * 2); c.fill();
        c.fillStyle = `rgba(70,255,120,${blink})`; c.beginPath(); c.arc(-18, 18, 0.7, 0, Math.PI * 2); c.fill();
      } },
    // For Super Donors: the destroyer and the carrier, the real hulls from the player's game files.
    javelin: { name: 'Javelin', note: 'Super Donors only: the destroyer, its own F8A Lightning escort, ten turrets, twelve torpedoes and a siege torpedo (middle-click)', donor: true, big: true, S: 2.2, D: 118, k: 120, kick: 9, volley: true, ripple: 20, spread: 30, perTick: 4, salvo: 12, beam: '120,215,255', glow: '110,190,255', flame: 2,
      escort: 'two', real: 'Aegis Javelin', long: 64, coat: ['#c9d2dc', '#a3adb9', '#7d8895'], aura: '120,200,255', trimCol: '90,170,255', dome: 0.95, cannon: [23.5, 0],
      guns: [[12.5, -4.3], [12.5, 4.3], [6.4, -5.4], [6.4, 5.4], [2.7, -5.4], [2.7, 5.4], [-1.2, -5.4], [-1.2, 5.4]], bays: [[6, -4], [6, 4], [1.5, -4], [1.5, 4]], engines: [[-31.4, -5], [-31.4, 5], [-23.6, -13.1], [-23.6, 13.1], [-26, -9.6], [-26, 9.6]],
      lit: [[10, 2.6], [5, 1.8], [0, 1.8], [-5, 1.8], [-15, 1.5], [-20, 1.5]], nav: [-11.5, 11.2],
      marks(c, own) { const T = paintCfg.scheme === 'factory' ? '#2f7fd6' : `rgb(${own})`; c.fillStyle = T; for (const s of [-1, 1]) { poly(c, [20, s * 7, 17.6, s * 7, 14.6, s * 2, 17, s * 2]); c.fill(); poly(c, [22.6, s * 6.6, 21.4, s * 6.8, 19.4, s * 3, 20.6, s * 3]); c.fill(); c.fillRect(-13, s * 7.6 - 0.5, 7, 0.7); c.fillRect(-27, s * 5 - 2.4, 1.1, 4.8); c.fillRect(-20.5, s * 13.1 - 1.3, 0.9, 2.6); c.fillRect(-22.5, s * 9.6 - 1.3, 0.9, 2.6); } c.strokeStyle = T; c.lineWidth = 0.5; c.strokeRect(-14.6, -5.4, 8, 3.8); c.fillStyle = 'rgba(20,28,38,0.55)'; c.fillRect(-26, -0.45, 38, 0.9); },
      hull(c, acc, now, tAim) {
        if (!realHull(c, this, acc, now)) {
          const M = (y0, y1) => metal(c, '#aab4c0', '#7c8794', '#4a5460', y0, y1), g = '120,200,255', T = `rgb(${paintCfg.scheme === 'factory' ? '90,170,255' : acc})`;
          for (const s of [-1, 1]) {
            c.strokeStyle = '#3a434e'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(-19.5, s * 6); c.lineTo(-19.5, s * 13); c.stroke();
            for (const p of [[-16.3, 14, -22, 14.4, -23.6, 13.4, -22, 12.2, -16.3, 12.2], [-17.6, 10.8, -24.6, 10.9, -26, 9.6, -24, 8.2, -17.6, 8.4], [-10, 8.5, -13, 11.8, -10, 12, -6.5, 9]]) { poly(c, p.map((v, i) => (i % 2 ? v * s : v))); skin(c, g, M(s * 8, s * 14), 0.4); }
            poly(c, [-16, s * 7.7, -27, s * 6.9, -31.4, s * 6, -31.4, s * 3, -27, s * 1.9, -17, s * 2.2]); skin(c, g, M(s * 2, s * 8), 0.5);
            poly(c, [12.4, s * 6.6, 17.1, s * 6.9, 25, s * 4.6, 31.8, s * 3.3, 23, s * 2.9, 13.5, s * 0.8]); skin(c, g, M(s, s * 7), 0.6);
          }
          poly(c, mirror([15, 0, 14.4, -4.6, 12.5, -7.5, 10, -7.6, 4, -6.3, -4, -6.6, -9.5, -8.7, -14, -8.7, -19, -4.5, -27.4, -2.2, -27.4, 0])); skin(c, g, M(-9, 9), 0.6);
          c.fillStyle = 'rgba(12,16,22,0.65)'; for (const s of [-1, 1]) for (const x of [0, 2.7, 5.4, 8.1]) c.fillRect(x, s * 4.6 - 0.9, 1.7, 1.8);
          c.strokeStyle = T; c.lineWidth = 0.5; c.strokeRect(-14.4, -5.6, 7.6, 4); poly(c, [-26, -1.4, 11, -1.4, 13, 0, 11, 1.4, -26, 1.4]); c.fillStyle = M(-1.4, 1.4); c.fill(); c.lineWidth = 0.3; c.strokeStyle = 'rgba(5,8,12,0.8)'; c.stroke();
          poly(c, [-7.6, 2.4, -2, 2.2, -0.8, 3.5, -2, 4.8, -7.6, 4.6]); skin(c, g, M(2, 5), 0.2); c.fillStyle = T; for (const s of [-1, 1]) { poly(c, [20, s * 6.1, 18, s * 6.6, 16.4, s * 2, 18, s * 2.4]); c.fill(); }
        }
        aliveHull(c, this, acc, now, tAim);
      } },
    bengal: { name: 'Bengal', note: 'Super Donors only: the carrier, its own F8A Lightning escort, a missile storm and a main gun (middle-click)', donor: true, big: true, S: 2.1, D: 138, k: 95, kick: 7, volley: true, ripple: 17, spread: 34, perTick: 4, salvo: 16, beam: '255,196,110', glow: '255,170,90', flame: 2.2, escort: 'two',
      real: 'RSI Bengal', long: 84, coat: ['#b9c0c9', '#949ca7', '#6d7580'], aura: '255,196,120', trimCol: '255,190,90', dome: 1.1, rail: [38.6, 0],
      guns: [[27.5, -3.5], [27.5, 3.5], [9.8, -4], [9.8, 4], [1.9, -5.2], [1.9, 5.2], [-8, -5.2], [-8, 5.2]], bays: [[-1.8, -7.4], [-1.8, 7.4], [-4.5, -7.4], [-4.5, 7.4]], engines: [[-33.4, -11.7], [-33.4, 11.7], [-31, -14.6], [-31, 14.6], [-40, -2], [-40, 2]],
      lit: [[34, 5], [24, 3], [18, 3], [12, 5], [4, 9], [-6, 9], [-20, 4], [-30, 4]], nav: [-8.9, 24],
      marks(c, own) { const T = paintCfg.scheme === 'factory' ? '#e8a13a' : `rgb(${own})`; c.fillStyle = T; for (const s of [-1, 1]) { poly(c, [40.5, s * 9, 38, s * 9, 34, s * 4, 36.4, s * 4]); c.fill(); poly(c, [9, s * 9.8, 6.8, s * 11, -2, s * 11.4, -2, s * 10.6, 6.2, s * 10.2]); c.fill(); c.fillRect(-13.5, s * 11.4 - 1.6, 1.3, 3.2); c.fillRect(-10, s * 15.6 - 2.4, 1.2, 4.8); c.fillRect(-37, s * 3.2, 9, 0.6); } c.fillStyle = 'rgba(16,20,26,0.5)'; c.fillRect(11, -2.4, 16, 4.8); c.fillStyle = T; for (let x = 12; x < 26; x += 2.4) c.fillRect(x, -0.2, 1.3, 0.4); },
      hull(c, acc, now, tAim) {
        if (!realHull(c, this, acc, now)) {
          const M = (y0, y1) => metal(c, '#a5adb8', '#767f8b', '#454d58', y0, y1), g = '255,196,120', T = `rgb(${paintCfg.scheme === 'factory' ? '255,190,90' : acc})`;
          for (const s of [-1, 1]) {
            poly(c, [-9.2, s * 25, -8.4, s * 17, -9.8, s * 17]); c.fillStyle = '#59626e'; c.fill();
            poly(c, [-28, s * 13, -28, s * 16.4, -14, s * 18.4, -8, s * 18, -5.3, s * 14.6, -9, s * 12.4]); skin(c, g, M(s * 12, s * 18), 0.5); poly(c, [-33, s * 13.3, -11, s * 12.9, -10.4, s * 9.8, -32, s * 10]); skin(c, g, M(s * 10, s * 13), 0.4);
          }
          poly(c, mirror([37.5, 0, 37.5, -3.6, 39.7, -4.3, 41.7, -8.4, 37.5, -8.5, 31.5, -5.5, 22, -5.4, 14, -6.6, 5.2, -11.4, -8, -11.7, -27, -8, -38, -6, -41, -4, -41, 0])); skin(c, g, M(-12, 12), 0.6);
          c.fillStyle = 'rgba(14,18,24,0.6)'; c.fillRect(10, -2.5, 18, 5); c.fillStyle = T; for (let x = 11; x < 27; x += 2.4) c.fillRect(x, -0.2, 1.3, 0.4);
          c.strokeStyle = 'rgba(8,11,15,0.7)'; c.lineWidth = 0.4; for (const x of [4, -8, -18, -28]) { c.beginPath(); c.moveTo(x, -10); c.lineTo(x, 10); c.stroke(); }
          poly(c, [10, 0, 7, -2, -2, -2.2, -10, -1.4, -10, 1.4, -2, 2.2, 7, 2]); skin(c, g, M(-2.4, 2.4), 0.3); c.fillStyle = T; for (const s of [-1, 1]) { poly(c, [40, s * 8, 38, s * 8, 34.4, s * 4.4, 36, s * 4.4]); c.fill(); }
        }
        aliveHull(c, this, acc, now, tAim);
      } },
    // For donors: the Sabre Firebird, right-click looses five missiles.
    // halo 0: no glow round it, that made a diamond outline
    firebird: { name: 'Sabre Firebird', note: 'Donors only: the Aegis Sabre Firebird, fire bolts, five missiles, and all 24 at once (middle-click)', donor: true, real: 'Aegis Sabre Firebird', long: 32, wide: 27, S: 1.6, D: 58, k: 300, volley: true, perTick: 2, ripple: 26, salvo: 5, storm: 24, beam: '255,150,40', glow: '255,130,30', flame: 1.7,
      guns: [[11.8, -2.1], [11.8, 2.1], [9, -4], [9, 4]], bays: [[-2, -3], [-2, 3]], engines: [[-15.2, 0]], nav: [-1, 13],
      coat: ['#a3afbd', '#7f8a98', '#5b6572'], halo: 0, aura: '255,130,40', trimCol: '255,120,30', bands: [[-1.9, 11.4, 2.2, 1.9], [-4, 6, 4, 0.8], [3, 4.4, 4.6, 0.6]],
      hull(c, acc, now) { craft(c, this, acc, now, () => {
        poly(c, mirror([16, 0, 13.4, -1, 10.6, -1.9, 10.4, -3, 2.6, -9.1, 0.5, -13.4, -2, -13.4, -7, -7, -6.4, -6.5, -9.9, -3, -15, -1.9, -15.7, 0])); skin(c, this.aura, metal(c, ...this.coat, -13, 13), 0);
        seam(c, [[8, -3.4, -5, -9], [6, -2, -8, -3.6]]); ridge(c, [12, 0, 4, -1.3, -13, -1.4, -13, 1.4, 4, 1.3], this.coat); canopy(c, acc, 11.4, 2.6, 0.9);
      }); } },
    // For donors: the Vanduul Mauler.
    crystal: { name: 'Mauler', note: 'Donors only: the Vanduul Mauler destroyer, two Stingers beside it, a rippling broadside, six missiles and its Annihilator beam (middle-click)', donor: true, big: true, real: 'Vanduul Mauler', long: 56, wide: 25, S: 2.4, D: 124, k: 125, kick: 8, volley: true, ripple: 18, perTick: 3, salvo: 6, beam: '255,70,140', glow: '255,90,120', flame: 1.7, escort: 'two', pack: 'stinger', lance: [19.2, 0],
      guns: [[9.3, 0], [2.7, 0], [15.5, -1.5], [15.5, 1.5], [-3.8, -3], [-3.8, 3], [-18.2, -4.5], [-18.2, 4.5]], bays: [[-3, -4], [-3, 4]], engines: [[-26, -1.7], [-26, 1.7]], nav: [-17, 6],
      coat: ['#b3a2c4', '#8b78a0', '#64537a'], aura: '255,60,130', trimCol: '255,70,140', core: [[2.7, 0, 1.6], [9.3, 0, 1.2]], bands: [],
      hull(c, acc, now) { craft(c, this, acc, now, () => {
        for (const s of [-1, 1]) for (const [x0, y0, ax, ay, tx, ty, bx, by, x1, y1] of [[-17, 6, -12, 9.6, -6, 12, -12, 8.6, -14.6, 5], [-15.4, 5.2, -7, 10.2, 5, 10.7, -6, 8.4, -12.4, 4.2], [-13, 4.4, -9, 6.2, -4.5, 6.8, -8, 5.2, -10.6, 3.6]]) { c.fillStyle = metal(c, ...this.coat, -11, 11); c.beginPath(); c.moveTo(x0, s * y0); c.quadraticCurveTo(ax, s * ay, tx, s * ty); c.quadraticCurveTo(bx, s * by, x1, s * y1); c.fill(); }
        poly(c, mirror([19, 0, 22.5, 0.6, 18.5, 0.9, 11.5, 2.2, 6.2, 2.3, 7.4, 4.1, 10.5, 4.9, 16, 5.2, 22, 4.3, 27.5, 3.9, 22.3, 4.9, 17.5, 6.5, 11, 7.3, 4, 6.8, -3.5, 5, -12.5, 3.6, -16.5, 6, -21.5, 2.3, -27.2, 1.3, -22.4, 0])); skin(c, this.aura, metal(c, ...this.coat, -7, 7), 0.8);
        seam(c, [[3, -5.4, -3, -1.6], [-4, -4, -9, -1.2], [-13, -3, -20, -1.2]]); ridge(c, [0, 0, -6, -1.1, -20, -0.7, -20, 0.7, -6, 1.1], this.coat);
      }); } },
    // For donors: the Odin. It isn't in the game yet, so there is no shape to read: drawn by hand after the
    // concept pictures (752 x 222 m: the long needle nose, the open deck with its tower, hangar pods, engine wings).
    odin: { name: 'Odin', note: 'Donors only: the Anvil Odin battlecruiser, its own F8A Lightning escort, two triple turrets, ten torpedoes from the deck and its twelve nose beams (middle-click)', donor: true, big: true, long: 76, wide: 22.6, S: 2.08, D: 128, k: 105, kick: 8, volley: true, ripple: 19, spread: 32, perTick: 4, salvo: 10, beam: '255,80,50', glow: '110,150,255', flame: 2.1,
      escort: 'two', lance: [37.4, 0], rays: 6, coat: ['#dbe3ea', '#aab7c3', '#76848f'], aura: '150,195,255', trimCol: '255,96,40', dome: 0.8, triple: 2,
      guns: [[7.4, -2.7], [7.4, 2.7], [14.6, -2.2], [14.6, 2.2], [-8.4, -6.9], [-8.4, 6.9], [-20.4, -6.7], [-20.4, 6.7]], bays: [[-1.6, -0.75], [-1.6, 0.75], [0.2, -0.75], [0.2, 0.75], [2, -0.75], [2, 0.75]], engines: [[-36, 0], [-25.8, -7.6], [-25.8, 7.6], [-27.4, -5.3], [-27.4, 5.3]],
      lit: [[29, 0.7], [23, 1], [18, 1.2], [11, 3.4], [-14, 4.8], [-26, 2.9], [-31, 2.4]], nav: [-19, 11],
      hull(c, acc, now, tAim) {
        const M = (y0, y1) => metal(c, ...this.coat, y0, y1), g = this.aura, T = `rgb(${paintCfg.scheme === 'factory' ? this.trimCol : trimRgb(acc)})`, both = (p, fn) => { for (const s of [-1, 1]) { poly(c, p.map((v, i) => (i % 2 ? v * s : v))); fn(s); } };
        const dark = (fill, w = 0.3) => { c.fillStyle = fill; c.fill(); c.lineWidth = w; c.strokeStyle = 'rgba(5,8,12,0.8)'; c.stroke(); };
        // under the hull: the keel's side blades, the radiators by the nose, the engines
        both([-1, 6, -0.2, 7.5, 3.6, 8.3, 6.6, 8.4, 12, 6.5, 12.9, 3.6, 5, 4], (s) => skin(c, g, M(s * 3, s * 8.4), 0.35));
        both([3.2, 6.9, 10.8, 5.6, 11.2, 4.9, 3.6, 5.7], () => dark('rgba(40,50,60,0.75)'));
        both([19.7, 1.6, 19.7, 3.45, 26.4, 2.75, 26, 1.4], () => dark('#5e6b77'));
        for (const s of [-1, 1]) { c.fillStyle = '#333b44'; c.fillRect(-25.9, s * 7.6 - 0.95, 3.2, 1.9); c.fillRect(-27.5, s * 5.3 - 0.6, 3, 1.2); c.strokeStyle = 'rgba(8,11,15,0.6)'; c.lineWidth = 0.25; c.beginPath(); for (const x of [21, 22.3, 23.6, 24.9]) { c.moveTo(x, s * 1.6); c.lineTo(x, s * 3.3); } c.moveTo(-24.9, s * 6.6); c.lineTo(-24.9, s * 8.5); c.moveTo(-24.1, s * 6.6); c.lineTo(-24.1, s * 8.5); c.stroke(); }
        // the engine wings with their blades, and the hangar pods with their open doors
        both([-27.8, 4, -26.6, 6, -21, 9.8, -15, 9.2, -14.2, 7.6, -17.4, 5.2, -23.4, 3.8], (s) => skin(c, g, M(s * 4, s * 10), 0.45));
        both([-21.4, 9.7, -21, 11.2, -17.6, 11, -18.4, 10.4, -19.4, 9.7], (s) => skin(c, g, M(s * 9, s * 11), 0.3));
        both([-22.4, 5.4, -16, 7.8, -15.4, 7, -21, 4.6], () => dark('rgba(44,54,66,0.8)'));
        both([-17.6, 5, -14.4, 6.6, -13.3, 9.2, -4.7, 9.2, -3.2, 8.7, -0.4, 7.4, 3, 5, 0, 3.6, -14, 3.6], (s) => skin(c, g, M(s * 3, s * 9), 0.45));
        both([-13.1, 9.2, -13.1, 10.7, -4.7, 10.7, -4.7, 9.2], () => dark('#8996a2'));
        both([-12.6, 9.35, -12.6, 9.9, -5.2, 9.9, -5.2, 9.35], () => { c.fillStyle = 'rgba(60,20,18,0.9)'; c.fill(); });
        // the main hull: a long blade from the tail to the needle nose
        poly(c, mirror([38, 0, 35.9, -0.45, 31.4, -1.05, 28.4, -1.8, 24, -1.7, 19.6, -2.2, 17.5, -3.7, 13.4, -3.3, 6.6, -4.6, 1, -5.8, -4, -6.2, -13, -6, -20, -4.7, -27.9, -3.6, -33.9, -2.5, -36.3, -2.1, -38, 0])); skin(c, g, M(-6.4, 6.4), 0.6);
        seam(c, [[28.4, 0.7, 5, 1.7], [17, 2.8, 7, 3.6], [12, 1.4, 13, 3.2], [3, 4.2, -5, 5.4], [-15, 4.4, -33, 1.8], [-22, 4.2, -21.6, 2.8]]);
        poly(c, [35.8, 0, 27, -0.55, 5, -0.9, 5, 0.9, 27, 0.55]); c.fillStyle = M(-1.4, 1.4); c.fill(); c.lineWidth = 0.25; c.strokeStyle = 'rgba(5,8,14,0.55)'; c.stroke();
        c.fillStyle = 'rgba(20,28,36,0.75)'; for (const s of [-1, 1]) { for (const x of [13.4, 14.8, 16.1]) c.fillRect(x, s * 2.95 - 0.25, 1, 0.5); for (const x of [-20.8, -19.2, -17.6]) c.fillRect(x, s * 4.1 - 0.25, 1, 0.5); }
        // the dark deck: the torpedo tubes, the tower, the radars
        poly(c, mirror([4.3, 0, 4.3, -1.5, -0.9, -2.9, -7.6, -4.7, -10.6, -3.8, -24, -2.3, -31, -1, -35.6, -0.9, -35.6, 0])); dark(metal(c, '#5d615f', '#454a4b', '#2b2f31', -4.8, 4.8), 0.4);
        c.fillStyle = '#23282b'; c.fillRect(-2.4, -1.35, 5.6, 2.7); c.fillStyle = '#8a949c'; for (let x = -2; x < 3; x += 0.56) for (const s of [-1, 1]) c.fillRect(x, s * 0.75 - 0.36, 0.34, 0.72);
        c.fillStyle = '#6d7476'; for (const x of [-34.4, -33.1, -31.8]) for (const s of [-1, 1]) { c.beginPath(); c.arc(x, s * 0.5, 0.42, 0, Math.PI * 2); c.fill(); }
        poly(c, mirror([-10.6, 0, -11, -0.6, -20.6, -1, -29.6, -0.45, -30.4, 0])); dark(metal(c, '#8b9294', '#666d70', '#474d50', -1, 1));
        poly(c, mirror([-3.6, 0, -4, -2.1, -6.3, -2.3, -9.9, -1.6, -10.4, 0])); dark(metal(c, '#787e7f', '#585e60', '#3a3f42', -2.4, 2.4), 0.4);
        poly(c, mirror([-5.6, 0, -6.3, -1.5, -7.6, -4.4, -8.5, -1.5, -10.6, 0])); dark(metal(c, '#a3aaac', '#7d8587', '#565d60', -4.4, 4.4), 0.35);
        poly(c, [-5.5, -2.9, -4, -2.9, -4, 2.3, -5.5, 2.3]); dark('#525a5e'); c.strokeStyle = 'rgba(255,235,190,0.45)'; c.lineWidth = 0.16; c.beginPath(); for (let y = -2.5; y < 2.3; y += 0.5) { c.moveTo(-5.3, y); c.lineTo(-4.2, y); } c.stroke();
        for (const [x, r] of [[-7.8, 0.72], [-18, 0.75]]) { c.beginPath(); c.arc(x, 0, r, 0, Math.PI * 2); dark('#e4e9ec', 0.2); }
        // orange trim: the nose, the chevrons, the tail, the wings' warning stripes
        c.fillStyle = T; poly(c, [38, 0, 36.4, -0.42, 36, 0, 36.4, 0.42]); c.fill(); poly(c, mirror([-37.9, 0, -36.2, -2, -35.7, -2, -36.8, 0])); c.fill();
        both([-13, 5.1, -11.6, 5.6, -4.8, 5.6, -0.6, 4.2, 3.4, 2.4, 4.4, 2.4, 0, 4.8, -4.4, 6, -11.8, 6], () => c.fill());
        c.strokeStyle = T; c.lineWidth = 0.22; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-34, s * 2.1); c.lineTo(-24, s * 3.6); c.lineTo(-14.6, s * 4.9); c.stroke(); for (let i = 0; i < 6; i++) { const k = i / 6; c.fillRect(-26 + k * 5.2, s * (6.1 + k * 3.5) - 0.2, 0.55, 0.4); } for (let i = 0; i < 9; i++) c.fillRect(-12.8 + i * 0.9, s * 10.3 - 0.16, 0.45, 0.32); }
        aliveHull(c, this, acc, now, tAim);
      } },
  };
  const MODEL_IDS = Object.keys(MODELS);
  function useModel(id) {
    model = MODELS[id] || MODELS.fighter;
    S = model.S * sty.shipSize; D = model.D * (0.45 + sty.shipSize * 0.55); gun = 0;
  }
  useModel('fighter');
  // A still picture of a ship, for the Settings picker.
  function preview(canvas, id) {
    const md = MODELS[id] || MODELS.fighter, c = canvas.getContext('2d'), r = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height;
    canvas.width = w * r; canvas.height = h * r;
    c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h);
    // turned a little (0.5), so a broad ship needs room both ways, and its engines' fire at the back
    const k = md.wide ? Math.min(w / (md.long * 0.88 + md.wide * 0.48 + 5), h / (md.long * 0.48 + md.wide * 0.88 + 2)) : Math.min(w, h) / (md.long ? md.long * 0.86 : md.big ? 60 : 34);
    c.save(); c.translate(w / 2 + (md.big ? 3 : 2) * k, h / 2); c.rotate(-0.5); c.scale(k, k);
    flames(c, md, md.big ? 9 : 6);
    md.hull(c, trimRgb(accent), performance.now(), 0);
    c.restore();
  }

  // The alien capital ship: a long gunmetal hull with a blue-grey sheen, ribbed cage panels down its
  // flanks, two long curved tusks sweeping forward past a bladed prow, long raked blades, a spiked dome
  // turret on its back and a cluster of huge round red engines; its armour bar above it.
  function drawBoss(f, now) {
    const pulse = 0.85 + 0.15 * Math.sin(now / 70);
    ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.hd); ctx.scale(BK, BK);
    const gm = (y0, y1) => metal(ctx, '#6b7680', '#2c3238', '#0e1114', y0, y1);
    // red exhaust plumes behind the engines
    ctx.globalCompositeOperation = 'lighter';
    for (const [ex, ey, r] of [[-56, -5.2, 4.2], [-58, 0, 4.6], [-56, 5.2, 4.2]]) {
      const g = ctx.createLinearGradient(ex, 0, ex - 22, 0);
      g.addColorStop(0, `rgba(255,60,40,${0.55 * pulse})`); g.addColorStop(1, 'rgba(255,20,10,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(ex, ey - r); ctx.lineTo(ex - 22 * pulse, ey); ctx.lineTo(ex, ey + r); ctx.closePath(); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    // blade fins sweeping back from both flanks, gunmetal with a pale edge
    for (const sy of [-1, 1]) for (let i = 0; i < 5; i++) {
      const x0 = 24 - i * 15, len = 20 - Math.abs(i - 1.5) * 3, back = 28 + i * 2;
      ctx.beginPath(); ctx.moveTo(x0, sy * 6);
      ctx.quadraticCurveTo(x0 - back * 0.35, sy * (7 + len * 0.75), x0 - back, sy * (7 + len));
      ctx.quadraticCurveTo(x0 - back * 0.6, sy * (6 + len * 0.62), x0 - 5, sy * 6); ctx.closePath();
      ctx.fillStyle = gm(sy * 6, sy * (7 + len)); ctx.fill();
      ctx.strokeStyle = 'rgba(170,195,215,0.35)'; ctx.lineWidth = 0.35; ctx.stroke();
    }
    // the two long tusks: curved blades from mid-body sweeping forward past the nose
    for (const sy of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(4, sy * 7);
      ctx.quadraticCurveTo(40, sy * 21, 76, sy * 12.5);
      ctx.quadraticCurveTo(42, sy * 12.5, 12, sy * 4.5); ctx.closePath();
      ctx.fillStyle = metal(ctx, '#9aa6b1', '#56606a', '#1d2227', sy * 5, sy * 20); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 4; ctx.fill(); ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(190,210,225,0.45)'; ctx.lineWidth = 0.4; ctx.stroke();
      ctx.strokeStyle = 'rgba(10,12,15,0.7)'; ctx.lineWidth = 0.3; // segments along the tusk
      for (let k = 1; k < 6; k++) { const t = k / 6, x = 4 + t * 70, y = sy * (7 + Math.sin(t * Math.PI) * 9); ctx.beginPath(); ctx.moveTo(x, y - sy * 1.6); ctx.lineTo(x + 1.5, y + sy * 1.4); ctx.stroke(); }
    }
    // the hull: wide at the head, tapering to the engines
    const HULL = mirror([68, 0, 52, -3.5, 40, -8, 30, -10.5, 18, -11, 4, -9.5, -10, -9, -24, -8, -40, -7.5, -52, -8, -58, -6, -60, 0]);
    poly(ctx, HULL); ctx.fillStyle = gm(-11, 11);
    ctx.shadowColor = 'rgba(255,40,40,0.35)'; ctx.shadowBlur = 8; ctx.fill(); ctx.shadowBlur = 0;
    ctx.lineWidth = 0.5; ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.stroke();
    ctx.save(); poly(ctx, HULL); ctx.clip();
    ctx.strokeStyle = 'rgba(150,170,185,0.22)'; ctx.lineWidth = 0.5; // ribs
    for (let x = 46; x > -60; x -= 3) { ctx.beginPath(); ctx.moveTo(x + 1.5, -12); ctx.quadraticCurveTo(x - 1, 0, x + 1.5, 12); ctx.stroke(); }
    ctx.fillStyle = 'rgba(6,8,10,0.75)'; // ribbed cage panels down both flanks
    for (const sy of [-1, 1]) { ctx.fillRect(-34, sy > 0 ? 4 : -7.4, 30, 3.4); }
    ctx.strokeStyle = 'rgba(160,180,195,0.5)'; ctx.lineWidth = 0.4;
    for (const sy of [-1, 1]) for (let x = -33; x < -4; x += 1.6) { ctx.beginPath(); ctx.moveTo(x, sy * 4); ctx.lineTo(x + 0.8, sy * 7.4); ctx.stroke(); }
    ctx.restore();
    ctx.fillStyle = '#525c66'; poly(ctx, [46, 0, 40, -1.3, -48, -1.1, -48, 1.1, 40, 1.3]); ctx.fill(); // the ridge, with spines
    ctx.fillStyle = '#14181c';
    for (let x = 36; x > -46; x -= 6.5) { poly(ctx, [x, -1, x - 5, -3.6, x - 3, -1]); ctx.fill(); poly(ctx, [x, 1, x - 5, 3.6, x - 3, 1]); ctx.fill(); }
    // the bladed prow: a pale edge down the spike and a red sensor slit
    ctx.strokeStyle = 'rgba(185,205,220,0.55)'; ctx.lineWidth = 0.45;
    ctx.beginPath(); ctx.moveTo(66, 0); ctx.lineTo(42, -5.5); ctx.moveTo(66, 0); ctx.lineTo(42, 5.5); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255,70,40,${0.7 * pulse})`; ctx.fillRect(40, -0.5, 9, 1);
    ctx.globalCompositeOperation = 'source-over';
    // the spiked dome turret on its back
    ctx.save(); ctx.translate(-14, 0); ctx.rotate(now / 4000);
    ctx.fillStyle = '#1a1f24'; for (let k = 0; k < 10; k++) { ctx.rotate(Math.PI / 5); poly(ctx, [4.2, -0.7, 8, 0, 4.2, 0.7]); ctx.fill(); }
    ctx.restore();
    ctx.beginPath(); ctx.arc(-14, 0, 4.6, 0, Math.PI * 2); ctx.fillStyle = metal(ctx, '#8b96a1', '#3c444c', '#15191d', -4.6, 4.6); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 0.4; ctx.stroke();
    ctx.beginPath(); ctx.arc(-14, 0, 2.2, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(170,190,205,0.6)'; ctx.stroke();
    // small orange-red lights along the flanks
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 8; i++) {
      const x = 32 - i * 10, a = 0.5 + 0.5 * Math.sin(now / 260 + i * 1.4);
      ctx.fillStyle = `rgba(255,90,40,${a})`;
      for (const y of [-8.2, 8.2]) { ctx.beginPath(); ctx.arc(x, y * (x > 10 ? 1.15 : 0.95), 0.75, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.globalCompositeOperation = 'source-over';
    // the engine cluster: big round red glows with dark rims
    for (const [ex, ey, r] of [[-56, -5.2, 4.2], [-58, 0, 4.6], [-56, 5.2, 4.2]]) {
      ctx.beginPath(); ctx.arc(ex, ey, r + 0.9, 0, Math.PI * 2); ctx.fillStyle = '#1b2025'; ctx.fill();
      ctx.strokeStyle = 'rgba(150,165,180,0.5)'; ctx.lineWidth = 0.4; ctx.stroke();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(ex, ey, 0, ex, ey, r);
      g.addColorStop(0, `rgba(255,235,220,${pulse})`); g.addColorStop(0.3, `rgba(255,70,50,${0.95 * pulse})`); g.addColorStop(0.75, 'rgba(200,20,20,0.75)'); g.addColorStop(1, 'rgba(120,0,0,0.2)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ex, ey, r, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    if (f.flash > 0) { ctx.globalAlpha = (f.flash / 0.12) * 0.45; poly(ctx, HULL); ctx.fillStyle = '#fff'; ctx.fill(); ctx.globalAlpha = 1; }
    ctx.restore();
    const w = 170, x0 = f.x - w / 2, y0 = f.y - 30 * BK;
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x0 - 1, y0 - 1, w + 2, 6);
    ctx.fillStyle = 'rgba(255,60,60,0.95)'; ctx.fillRect(x0, y0, w * Math.max(0, f.hp) / f.max, 4);
    ctx.font = '700 10px Orbitron, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillText('ALIEN CAPITAL SHIP', f.x + 1, y0 - 4);
    ctx.fillStyle = 'rgba(255,130,130,0.95)'; ctx.fillText('ALIEN CAPITAL SHIP', f.x, y0 - 5);
  }

  // A raider: dark crimson hull with forward claws, a red eye and red engines.
  function drawFoe(f, now) {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.hd);
    ctx.scale(ES, ES * Math.max(0.35, Math.cos(f.bank * 0.9)));
    ctx.globalCompositeOperation = 'lighter';
    const fl = 6 + (Math.sin(now / 41 + f.t) + Math.sin(now / 27)) * 1.5;
    for (const y of [-3.5, 3.5]) {
      const g = ctx.createLinearGradient(-9, 0, -9 - fl, 0);
      g.addColorStop(0, 'rgba(255,230,200,0.9)'); g.addColorStop(0.35, 'rgba(255,70,40,0.8)'); g.addColorStop(1, 'rgba(255,40,20,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(-8.5, y - 1.6); ctx.lineTo(-9 - fl, y); ctx.lineTo(-8.5, y + 1.6); ctx.closePath(); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    ctx.moveTo(12, 0); ctx.lineTo(3, -4); ctx.lineTo(9, -11); ctx.lineTo(-1, -8.5); ctx.lineTo(-9, -12);
    ctx.lineTo(-6, -4); ctx.lineTo(-10, 0); ctx.lineTo(-6, 4); ctx.lineTo(-9, 12);
    ctx.lineTo(-1, 8.5); ctx.lineTo(9, 11); ctx.lineTo(3, 4);
    ctx.closePath();
    const hull = ctx.createLinearGradient(0, -12, 0, 12);
    hull.addColorStop(0, f.flash ? '#ffffff' : '#6b1c26'); hull.addColorStop(0.5, f.flash ? '#ffd0d0' : '#3a0d14'); hull.addColorStop(1, f.flash ? '#ff9090' : '#1a0609');
    ctx.fillStyle = hull;
    ctx.shadowColor = 'rgba(255,40,50,0.8)'; ctx.shadowBlur = 10;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 0.9; ctx.strokeStyle = 'rgba(255,80,90,0.9)'; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,60,70,0.7)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, -6.5); ctx.lineTo(6, -9.5); ctx.moveTo(0, 6.5); ctx.lineTo(6, 9.5); ctx.stroke();
    const eye = ctx.createRadialGradient(3, 0, 0, 3, 0, 3.5);
    eye.addColorStop(0, '#fff'); eye.addColorStop(0.35, '#ff3040'); eye.addColorStop(1, 'rgba(255,0,30,0)');
    ctx.fillStyle = eye; ctx.beginPath(); ctx.arc(3, 0, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // Hull bar once it has been hit.
    if (f.hp < 3) {
      const w = 26;
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(f.x - w / 2, f.y - 34, w, 4);
      ctx.fillStyle = 'rgba(255,90,60,0.95)'; ctx.fillRect(f.x - w / 2 + 0.5, f.y - 33.5, (w - 1) * f.hp / 3, 3);
    }
  }

  // A missile: pale body, red nose, fins and a hot exhaust.
  function drawMissile(s, now) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.hd);
    ctx.scale(1.35, 1.35);
    ctx.globalCompositeOperation = 'lighter';
    const fl = 7 + Math.min(10, s.speed * 0.012) + Math.sin(now / 29 + s.t * 40) * 1.5;
    const g = ctx.createLinearGradient(-6, 0, -6 - fl, 0);
    g.addColorStop(0, 'rgba(255,255,230,1)'); g.addColorStop(0.3, 'rgba(255,170,60,0.9)'); g.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(-5.5, -1.8); ctx.lineTo(-6 - fl, 0); ctx.lineTo(-5.5, 1.8); ctx.closePath(); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#4a5363'; // fins
    ctx.beginPath(); ctx.moveTo(-5.5, -1.3); ctx.lineTo(-8, -4); ctx.lineTo(-3.5, -1.3); ctx.moveTo(-5.5, 1.3); ctx.lineTo(-8, 4); ctx.lineTo(-3.5, 1.3); ctx.fill();
    ctx.fillStyle = '#e4e9f0';
    ctx.shadowColor = 'rgba(255,150,60,0.7)'; ctx.shadowBlur = 6;
    ctx.fillRect(-6, -1.4, 9, 2.8);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ff3b47'; // nose
    ctx.beginPath(); ctx.moveTo(3, -1.4); ctx.lineTo(7, 0); ctx.lineTo(3, 1.4); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // Lock-on brackets round an enemy a missile is tracking.
  function drawLock(f, now) {
    const r = (f.boss ? 62 : FOE_R) + 7 + Math.sin(now / 90) * 1.5;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.save();
    ctx.rotate(now / 500);
    for (const pass of [0, 1]) {
      ctx.strokeStyle = pass ? 'rgba(255,70,80,0.95)' : 'rgba(0,0,0,0.55)';
      ctx.lineWidth = pass ? 1.6 : 3.4;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath(); ctx.moveTo(r, r - 7); ctx.lineTo(r, r); ctx.lineTo(r - 7, r); ctx.stroke();
      }
    }
    ctx.restore();
    ctx.font = '700 9px Orbitron, sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillText('LOCK', 1, -r - 5);
    ctx.fillStyle = 'rgba(255,90,100,0.95)'; ctx.fillText('LOCK', 0, -r - 6);
    ctx.restore();
  }

  const hotEl = () => hot; // over something clickable
  function drawReticle() {
    const { x, y } = m;
    ctx.save();
    ctx.translate(x, y);
    const hot = locked || hotEl();
    const r = hot ? 8.5 : 6, kind = sty.ret, col = RET[sty.retCol] || (sty.retCol === 'rainbow' ? rbNow().join(',') : accent);
    ctx.scale(sty.retSize, sty.retSize);
    // Dark under-stroke so it shows on light panels too.
    for (const pass of [0, 1]) {
      ctx.strokeStyle = pass ? (hot ? 'rgba(255,90,110,1)' : `rgba(${col},0.95)`) : 'rgba(0,0,0,0.6)';
      ctx.lineWidth = pass ? 1.3 : 3;
      ctx.save();
      ctx.rotate(kind === 'ring' || kind === 'orbit' || hot ? spin : 0);
      if (hot) { // lock-on brackets
        for (let i = 0; i < 4; i++) {
          ctx.rotate(Math.PI / 2);
          ctx.beginPath(); ctx.moveTo(r, r - 4); ctx.lineTo(r, r); ctx.lineTo(r - 4, r); ctx.stroke();
        }
      } else if (kind !== 'ring') {
        const go = (...l) => { ctx.beginPath(); for (const p of l) { ctx.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); } ctx.stroke(); };
        if (kind === 'cross') go([-10, 0, -3.5, 0], [3.5, 0, 10, 0], [0, -10, 0, -3.5], [0, 3.5, 0, 10]);
        else if (kind === 'box') go([-8, -4, -8, -8, -4, -8], [4, -8, 8, -8, 8, -4], [8, 4, 8, 8, 4, 8], [-4, 8, -8, 8, -8, 4]);
        else if (kind === 'chev') go([-10, -4, -5.5, 0, -10, 4], [10, -4, 5.5, 0, 10, 4], [-4, 10, 0, 5.5, 4, 10]);
        else if (kind === 'tri') go([0, -9, 8, 5.5, -8, 5.5, 0, -9]);
        else if (kind === 'crown') go([-8, 6, -9, -5, -4, 0, 0, -8, 4, 0, 9, -5, 8, 6, -8, 6], [-8, 9, 8, 9]);
        else if (kind === 'orbit') for (let i = 0; i < 3; i++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.ellipse(0, 0, 10, 3.8, 0, 0, Math.PI * 2); ctx.stroke(); }
      } else {
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
        for (let i = 0; i < 4; i++) {
          ctx.rotate(Math.PI / 2);
          ctx.beginPath(); ctx.moveTo(r + 1.5, 0); ctx.lineTo(r + 4.5, 0); ctx.stroke();
        }
      }
      ctx.restore();
    }
    ctx.fillStyle = '#fff';
    if (kind === 'dot' && !hot) { ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.beginPath(); ctx.arc(0, 0, 4.4, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = `rgb(${col})`; ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.beginPath(); ctx.arc(0, 0, 1.3, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  const RET = { white: '255,255,255', green: '80,255,130', red: '255,70,90', yellow: '255,232,74', pink: '255,120,220' };

  function frame(now) {
    raf = 0;
    // at most 120 redraws a second on High, on faster screens too
    if (now - last < (!window.Perf || Perf.level === 'high' ? 5.5 : Perf.level === 'low' ? 20 : 12)) { raf = requestAnimationFrame(frame); return; }
    const dt = Math.min(1 / 30, Math.max(0, (now - last) / 1000));
    last = now;
    step(dt, now);
    draw(now);
    if (on && busy(now)) raf = requestAnimationFrame(frame);
  }
  function wake() {
    if (!raf && on) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }

  addEventListener('resize', resize);
  addEventListener('perf-level', resize);
  resize();

  return {
    set(want) {
      const next = !!want && fine;
      const rgb = getComputedStyle(document.body).getPropertyValue('--accent-rgb').trim();
      if (rgb) accent = rgb;
      if (next && !on) scanHot();
      on = next;
      document.body.classList.toggle('ship-cursor', on);
      if (!on) { stopAuto(); clearTimeout(spawnT); missiles.length = 0; rails.length = 0; lances.length = 0; shells.length = 0; railCharge = 0; lasers.length = parts.length = flashes.length = foes.length = bolts.length = texts.length = rings.length = ribbon.length = holes.length = wings.length = 0; ctx.clearRect(0, 0, W, H); }
      else { lastTarget = null; draw(performance.now()); wake(); planSpawn(true); }
    },
    tint(rgb) { accent = rgb; }, // Rainbow RGB theme
    // Settings → Starship paint and Weapons. donor: 0, 1 (donated) or 2 (Super Donor), see look-options.js levelOf
    paint(p = {}, w = {}, donor = false) {
      const no = (kind, id) => LookOptions.needs(kind, id) > +donor, s = LookOptions.PAINTS.some((x) => x[0] === p.scheme) ? p.scheme : 'factory';
      paintCfg = { scheme: no('paint', s) ? 'factory' : s, hull: p.hull || '', trim: p.trim || '' };
      const l = w.laser || '';
      weaponCfg = { laser: no('laser', l) ? '' : l, boom: LookOptions.BOOMS.some((b) => b[0] === w.boom) && !no('boom', w.boom) ? w.boom : 'classic' };
      if (on) { draw(performance.now()); wake(); }
    },
    // Settings → Style Studio (donor: the same level)
    style(o = {}, donor = false) {
      const was = sty; sty = Object.fromEntries(Object.keys(sty).map((k) => { let v = LookOptions.val(o, k); if (LookOptions.styleNeeds(k, v) > +donor) v = LookOptions.val({}, k); return [k, v]; }));
      if (was.shipSize !== sty.shipSize) useModel(MODEL_IDS.find((k) => MODELS[k] === model));
      if (was.wing !== sty.wing) wings.length = 0;
      if (was.foes !== sty.foes) planSpawn(false);
      if (on) { draw(performance.now()); wake(); }
    },
    get paintCfg() { return { ...paintCfg }; },
    wreck(x, y) { if (!on) return; boomFx(x, y, true); wake(); }, // the 3D ship blows up
    boomTest(x, y) { boomFx(x, y, true); wake(); }, // the Settings preview button
    // Settings → Starship: which ship you fly ('capital' is for donors; the caller checks).
    model(id) { const was = model; useModel(id); if (model !== was) wings.length = 0; if (model !== was && on) { lasers.length = 0; draw(performance.now()); wake(); } },
    get models() { return MODEL_IDS.map((id) => ({ id, name: MODELS[id].name, note: MODELS[id].note, donor: LookOptions.needs('ship', id) })); },
    preview,
    get on() { return on; },
    // Settings → Enemy ships.
    enemies(want) { const v = want !== false; if (v === enemiesOn) return; enemiesOn = v; if (!v) { clearTimeout(spawnT); foes.length = bolts.length = 0; } else planSpawn(true); },
    comeNow() { planSpawn(true, 1.2); }, // just switched on: the first one right away
    spawn() { if (on) spawnFoe(); }, // for tests and screenshots
    spawnBoss() { if (on && !foes.some((f) => f.boss)) spawnBoss(); },
    get foes() { return foes; },
    get kills() { return kills; },
  };
})();
