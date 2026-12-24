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
  const ctx = cv.getContext('2d');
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
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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
  addEventListener('blur', stopAuto);

  addEventListener('pointerdown', (e) => {
    if (!on || e.pointerType === 'touch') return;
    // Right-click: a missile that locks onto the enemy ship nearest the reticle.
    if (e.button === 2) {
      inside = true; m.x = e.clientX; m.y = e.clientY; classify(e.target);
      if (textMode) return;
      e.preventDefault(); e.stopImmediatePropagation();
      swallowBtn = 2; swallowUntil = performance.now() + 800;
      launch();
      return;
    }
    // Middle-click: the capital ship's railgun, the gunship's heavy cannon.
    if (e.button === 1 && (model.rail || model.cannon)) {
      inside = true; m.x = e.clientX; m.y = e.clientY; classify(e.target);
      if (textMode) return;
      e.preventDefault(); e.stopImmediatePropagation();
      swallowBtn = 1; swallowUntil = performance.now() + 800;
      if (model.rail) railgun(); else heavyShot();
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
        lasers.push({ x0: g.x, y0: g.y, x1: tx, y1: ty, t: 0, hit: false, col: laserCol(model.beam) });
        wake();
      };
      if (model.ripple && k) setTimeout(shoot, k * model.ripple); else shoot();
    });
    ship.recoil = 1;
    const kick = model.kick ?? 70;
    ship.vx -= Math.cos(ship.hd) * kick; ship.vy -= Math.sin(ship.hd) * kick;
    if (window.FX) FX.sound('laser');
    if (n === 2 && model.clickMissiles) salvo(model.clickMissiles, false);
    wake();
  }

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
      if (lively() && parts.length < 300) // smoke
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

  function burst(x, y, n, speed, life, col) {
    if (!lively()) return;
    for (let i = 0; i < n && parts.length < 260; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random());
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: life * (0.6 + Math.random() * 0.6), r: 0.8 + Math.random() * 1.3, col });
    }
  }

  // ---- simulation ----
  function bankAngle() { return ship.bank + (ship.roll >= 0 ? ship.roll * Math.PI * 2 : 0); }

  function step(dt, now) {
    const dx = m.x - ship.x, dy = m.y - ship.y;
    if (Math.hypot(dx, dy) > 1) aim = Math.atan2(dy, dx);
    // Parked for a moment: swing round to the home spot so it stops covering
    // what you were pointing at.
    if (now - lastMove > 900 && inside) aim = toward(aim, HOME, 2.4 * dt);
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
        const p = shipPoint(e);
        parts.push({ x: p.x, y: p.y, vx: -c2 * 60 + (Math.random() - 0.5) * 30, vy: -s2 * 60 + (Math.random() - 0.5) * 30, t: 0, life: 0.28 + Math.random() * 0.15, r: (1 + Math.random()) * (model.big ? 1.6 : 1), col: 'a' });
      }
    }

    if (railCharge > 0) railCharge = Math.min(1, railCharge + dt / 0.23);
    for (const r of rails) r.t += dt;
    stepShells(dt);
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
    for (const p of parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt * 3; p.vy *= 1 - dt * 3; }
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
  // and animations are on; Settings → "Enemy ships" turns them off. The kill count is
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
  function planSpawn(first) {
    clearTimeout(spawnT);
    if (!on || !enemiesOn) return;
    const wait = first ? 12 + Math.random() * 20 : 25 + Math.random() * 45;
    spawnT = setTimeout(() => {
      if (canSpawn() && !first && !foes.some((f) => f.boss) && Math.random() < 0.1) spawnBoss();
      else if (canSpawn() && foes.length < 3) {
        spawnFoe();
        if (Math.random() < 0.3) setTimeout(() => { if (canSpawn()) spawnFoe(); }, 600 + Math.random() * 600);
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
    foes.push({ x: p.x, y: p.y, vx: 0, vy: 0, hd: Math.atan2(tgt.y - p.y, tgt.x - p.x), bank: 0, hp: 3, flash: 0,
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
    texts.push({ x: f.x, y: f.y - 20, t: 0, s: `KILL +1 · ${kills} total` });
    if (window.FX) FX.sound('boom');
  }

  function busy(now) {
    if (foes.length || bolts.length || texts.length || rings.length || missiles.length) return true;
    if (lasers.length || rails.length || shells.length || railCharge > 0 || parts.length || flashes.length || ship.roll >= 0 || ship.recoil > 0) return true;
    if (now - lastMove < 1000) return true;
    if (inside && Math.abs(wrap(aim - HOME)) > 0.002) return true;
    const tx = m.x - Math.cos(aim) * D, ty = m.y - Math.sin(aim) * D;
    return Math.hypot(ship.vx, ship.vy) > 2 || Math.hypot(tx - ship.x, ty - ship.y) > 0.3 || Math.abs(wrap(aim - ship.hd)) > 0.004 || Math.abs(ship.bank) > 0.004;
  }

  // ---- drawing ----
  function draw(now) {
    ctx.clearRect(0, 0, W, H);
    if (!on) return;
    ctx.globalCompositeOperation = 'lighter';
    for (const p of parts) {
      const a = 1 - p.t / p.life;
      ctx.fillStyle = p.col && p.col.length > 1 ? `rgba(${p.col},${a})` : p.col === 'r' ? `rgba(255,${120 + 100 * a | 0},90,${a})`
        : p.col === 'o' ? `rgba(255,${70 + 170 * a | 0},${40 * a | 0},${a})`
        : p.col === 'e' ? `rgba(255,60,40,${a * 0.7})` : p.col === 's' ? `rgba(170,175,190,${a * 0.28})` : p.col === 'b' ? `rgba(${170 + 85 * a | 0},${180 + 60 * a | 0},255,${a})` : `rgba(${accent},${a * 0.8})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.5 + a * 0.5), 0, Math.PI * 2); ctx.fill();
    }
    for (const l of lasers) drawLaser(l);
    for (const r of rails) drawRail(r);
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
    drawShip(now);
    if (!textMode) drawReticle();
  }

  function drawLaser(l) {
    const len = Math.hypot(l.x1 - l.x0, l.y1 - l.y0) || 1;
    const ux = (l.x1 - l.x0) / len, uy = (l.y1 - l.y0) / len;
    if (!l.hit) { // the bolt on its way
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
      g.addColorStop(0.3, `rgba(${md.glow || accent},0.85)`);
      g.addColorStop(1, `rgba(${md.glow || accent},0)`);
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
  const SCHEMES = {
    arctic: [['#ffffff', '#dfe8f0', '#9fb0c0'], '95,200,255'], gunmetal: [['#8a94a3', '#5a6370', '#2c323b'], '255,138,61'],
    desert: [['#efdcae', '#c2a46a', '#7a6236'], '208,72,42'], navy: [['#5a7ab8', '#24407a', '#0f1f45'], '255,210,63'],
    crimson: [['#e86874', '#a8202f', '#5a0c16'], '255,255,255'], jungle: [['#86a666', '#4a6a32', '#26381a'], '232,194,90'],
    hazard: [['#ffe14a', '#e8b80a', '#8a6a00'], '30,30,30'], midnight: [['#474d66', '#1c1f2e', '#0a0b12'], '179,136,255'],
    gold: [['#fff1b8', '#e0a82e', '#7a5310'], '255,244,200'],
  };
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
    return SCHEMES[s] ? SCHEMES[s][0] : null;
  }
  function trimRgb(acc) {
    const s = paintCfg.scheme;
    if (s === 'custom') return paintCfg.trim ? hexRgb(paintCfg.trim).join(',') : acc;
    if (s === 'rainbow') return rbNow(180).join(',');
    return SCHEMES[s] ? SCHEMES[s][1] : acc;
  }
  function laserCol(own) {
    const l = weaponCfg.laser;
    if (l === 'rainbow') return rbNow(Math.random() * 60).join(',');
    if (l === 'gold') return '255,207,74';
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
    } else {
      burst(x, y, 46 * k, 280, 0.9, 'o'); burst(x, y, 24 * k, 160, 1.1, 'r');
      rings.push({ x, y, t: 0, r: 70 * k, life: 0.55, col: '255,150,60' });
    }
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
  const MODELS = {
    fighter: { name: 'Fighter', note: 'Swept wings, twin wing guns', S: 1.35, D: 44, guns: [[3, -8.5], [3, 8.5]], engines: [[-11, -2.6], [-11, 2.6]],
      hull(c, acc) {
        poly(c, [15, 0, 5, -3, -1, -11.5, -7, -11.5, -4.5, -4.5, -11, -4.5, -11, 4.5, -4.5, 4.5, -7, 11.5, -1, 11.5, 5, 3]);
        skin(c, acc, metal(c, '#f2f6fb', '#b9c4d2', '#6d7a8c'));
        c.strokeStyle = `rgb(${acc})`; c.lineWidth = 1.3;
        c.beginPath(); c.moveTo(-1.5, -9.5); c.lineTo(-5.5, -9.5); c.moveTo(-1.5, 9.5); c.lineTo(-5.5, 9.5); c.stroke();
        c.fillStyle = '#3a4352'; c.fillRect(-2, -9.3, 6, 1.4); c.fillRect(-2, 7.9, 6, 1.4);
        canopy(c, acc, 4.5, 3.6, 1.7);
      } },
    interceptor: { name: 'Interceptor', note: 'A needle nose, fast nose guns', S: 1.35, D: 46, guns: [[15, -1.4], [15, 1.4]], engines: [[-13, 0]], flame: 1.4, perTick: 1, k: 420,
      hull(c, acc) {
        poly(c, mirror([19, 0, 8, -2, 0, -3, -6, -9, -9, -9, -8, -3, -13, -2.5, -13, 0]));
        skin(c, acc, metal(c, '#e9eef6', '#a9b6c8', '#5b6778', -9, 9));
        c.fillStyle = '#2c3442'; c.fillRect(12, -1.9, 6, 1); c.fillRect(12, 0.9, 6, 1);
        c.strokeStyle = `rgb(${acc})`; c.lineWidth = 1.1; c.beginPath(); c.moveTo(-4, -6.5); c.lineTo(-8, -7.5); c.moveTo(-4, 6.5); c.lineTo(-8, 7.5); c.stroke();
        canopy(c, acc, 5, 3.4, 1.4);
      } },
    heavy: { name: 'Heavy fighter', note: 'Broad wings, four cannons fire together', S: 1.4, D: 50, guns: [[5, -13], [7, -6.5], [7, 6.5], [5, 13]], engines: [[-12, -4], [-12, 0], [-12, 4]], volley: true, kick: 90, k: 280,
      hull(c, acc) {
        poly(c, mirror([14, 0, 8, -4, 4, -7, 2, -15, -4, -15, -6, -7, -12, -6, -12, 0]));
        skin(c, acc, metal(c, '#dfe5ec', '#9aa6b5', '#566173', -15, 15));
        c.fillStyle = '#353d4a'; for (const y of [-13.6, -7.1, 5.9, 12.4]) c.fillRect(1, y, 7, 1.3);
        c.strokeStyle = `rgb(${acc})`; c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, -11); c.lineTo(-3.5, -11); c.moveTo(0, 11); c.lineTo(-3.5, 11); c.stroke();
        c.fillStyle = '#4a5466'; c.fillRect(-9, -2.2, 7, 4.4);
        canopy(c, acc, 6, 3.4, 2);
      } },
    stealth: { name: 'Stealth wing', note: 'A dark flying wing with a faint glow', S: 1.4, D: 46, guns: [[2, -9], [2, 9]], engines: [[-8, -3.2], [-8, 3.2]], flame: 0.8,
      hull(c, acc) {
        poly(c, mirror([14, 0, -4, -14, -8, -13, -6, -7, -9, -4, -7, 0]));
        skin(c, acc, metal(c, '#4b5363', '#2a303b', '#14181f', -14, 14), 0.9);
        c.strokeStyle = `rgba(${acc},0.9)`; c.lineWidth = 0.9;
        c.beginPath(); c.moveTo(12, 0); c.lineTo(-3, -12); c.moveTo(12, 0); c.lineTo(-3, 12); c.stroke();
        c.fillStyle = `rgba(${acc},0.85)`; c.beginPath(); c.moveTo(7, 0); c.lineTo(2, -2); c.lineTo(0, 0); c.lineTo(2, 2); c.closePath(); c.fill();
      } },
    // For donors: a gunship, dark grey and angular with red trim, layered blade wings, a light grey
    // middle section and a heavy cannon along its left side. Four red cannons fire together on every
    // click, right-click looses four missiles, middle-click fires the heavy cannon.
    gunship: { name: 'Gunship', note: 'Donors only: four red cannons, missile salvos and a heavy cannon (middle-click)', donor: true,
      S: 1.5, D: 60, k: 300, kick: 40, volley: true, ripple: 30, spread: 8, perTick: 2, salvo: 4, beam: '255,60,75', glow: '255,150,90', flame: 1.3,
      guns: [[9, -3.4], [9, 3.4], [-1.5, -11.5], [-1.5, 11.5]],
      bays: [[-4, -8], [-4, 8]],
      engines: [[-14.6, -3.2], [-14.6, 3.2]],
      cannon: [23.5, -4.3],
      hull(c, acc, now) {
        const RED = '#d4242f', WING = mirror([18, 0, 9, -3, 2, -5.5, -3, -15, -9, -18, -9.5, -14.5, -7, -9.5, -11.5, -7.5, -14, -5, -14, 0]);
        poly(c, WING);
        skin(c, '255,60,70', metal(c, '#3c3f45', '#26282c', '#131417', -18, 18), 0.55);
        c.save(); poly(c, WING); c.clip(); // diamond plate
        c.strokeStyle = 'rgba(255,255,255,0.06)'; c.lineWidth = 0.35;
        for (let k = -40; k < 40; k += 2.2) { c.beginPath(); c.moveTo(k, -20); c.lineTo(k + 20, 20); c.moveTo(k, 20); c.lineTo(k + 20, -20); c.stroke(); }
        c.restore();
        for (const sy of [-1, 1]) { // the upper blade of each wing
          poly(c, [5, sy * 4.5, -4, sy * 12.5, -6.5, sy * 12.5, -2.5, sy * 5]);
          skin(c, '255,60,70', metal(c, '#4b4f56', '#33363b', '#1d1f22', sy * 4.5, sy * 12.5), 0.3);
        }
        c.strokeStyle = RED; c.lineWidth = 0.7; c.shadowColor = 'rgba(255,40,50,0.9)'; c.shadowBlur = 4; // red trim on the leading edges
        c.beginPath(); c.moveTo(8, -3.4); c.lineTo(2.3, -6); c.lineTo(-2.6, -14.6); c.moveTo(8, 3.4); c.lineTo(2.3, 6); c.lineTo(-2.6, 14.6);
        c.moveTo(-9.4, -14.8); c.lineTo(-7.4, -10); c.moveTo(-9.4, 14.8); c.lineTo(-7.4, 10); c.stroke(); c.shadowBlur = 0;
        for (const sy of [-1, 1]) { // engine nacelles
          poly(c, [-6, sy * 1.6, -6, sy * 4.8, -14.6, sy * 4.6, -14.6, sy * 1.8]);
          skin(c, '255,60,70', metal(c, '#4b4f56', '#2c2f33', '#17181b', sy * 1.6, sy * 4.8), 0.3);
        }
        poly(c, [9.5, 0, 7.5, -3.2, -7, -3.4, -9, -2, -9, 2, -7, 3.4, 7.5, 3.2]); // the light grey middle section
        skin(c, '255,60,70', metal(c, '#dcdfe2', '#aab0b6', '#6b7077', -3.4, 3.4), 0.25);
        c.fillStyle = 'rgba(30,33,38,0.55)';
        for (const [x, y] of [[1.5, -2.4], [1.5, 0.9], [-2, -2.4], [-2, 0.9], [-5.5, -2.4], [-5.5, 0.9]]) c.fillRect(x, y, 2.6, 1.5);
        c.fillStyle = '#2a2c30'; c.fillRect(-4.5, -5.9, 6, 3.1); // the heavy cannon: breech, barrel, muzzle
        c.fillStyle = '#18191c'; c.fillRect(-6, -5.1, 29, 1.6);
        c.fillStyle = '#5a5e65'; c.fillRect(-6, -4.75, 27, 0.45);
        c.fillStyle = '#0c0d0f'; c.fillRect(21, -5.45, 2.6, 2.3);
        canopy(c, acc, 6.2, 2.4, 1.5);
        const blink = Math.sin(now / 380) > 0 ? 1 : 0.3;
        c.fillStyle = `rgba(255,40,50,${blink})`;
        for (const y of [-17.4, 17.4]) { c.beginPath(); c.arc(-8.8, y, 0.75, 0, Math.PI * 2); c.fill(); }
      } },
    // For donors: a capital ship, charcoal with grey tiger stripes, tan trim and a shark mouth on the
    // nose. Eight turrets fire a rippling broadside on every click, holding the
    // button keeps three firing, right-click looses eight missiles, middle-click fires the railgun.
    capital: { name: 'Capital ship', note: 'Donors only: turrets, missile salvos and a railgun (middle-click)', donor: true, big: true,
      S: 1.6, D: 92, k: 150, kick: 12, volley: true, ripple: 22, spread: 26, perTick: 3, salvo: 8, beam: '255,205,90', glow: '150,190,255', flame: 1.5,
      guns: [[12, -4.6], [12, 4.6], [5, -6.6], [5, 6.6], [-3, -7.6], [-3, 7.6], [-11, -8], [-11, 8]],
      bays: [[11.5, -8.4], [11.5, 8.4], [-22, -16.6], [-22, 16.6]],
      engines: [[-28, -3], [-28, 3], [-29, -16.6], [-29, 16.6]],
      rail: [32, 0],
      hull(c, acc, now, tAim) {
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
  };
  const MODEL_IDS = Object.keys(MODELS);
  function useModel(id) {
    model = MODELS[id] || MODELS.fighter;
    S = model.S; D = model.D; gun = 0;
  }
  useModel('fighter');
  // A still picture of a ship, for the Settings picker.
  function preview(canvas, id) {
    const md = MODELS[id] || MODELS.fighter, c = canvas.getContext('2d'), r = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height;
    canvas.width = w * r; canvas.height = h * r;
    c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h);
    const span = md.big ? 60 : 34, k = Math.min(w, h) / span;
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
    const r = hot ? 8.5 : 6;
    // Dark under-stroke so it shows on light panels too.
    for (const pass of [0, 1]) {
      ctx.strokeStyle = pass ? (hot ? 'rgba(255,90,110,1)' : `rgba(${accent},0.95)`) : 'rgba(0,0,0,0.6)';
      ctx.lineWidth = pass ? 1.3 : 3;
      ctx.save();
      ctx.rotate(spin);
      if (hot) { // lock-on brackets
        for (let i = 0; i < 4; i++) {
          ctx.rotate(Math.PI / 2);
          ctx.beginPath(); ctx.moveTo(r, r - 4); ctx.lineTo(r, r); ctx.lineTo(r - 4, r); ctx.stroke();
        }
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
    ctx.beginPath(); ctx.arc(0, 0, 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function frame(now) {
    raf = 0;
    if (window.Perf && Perf.level !== 'high' && now - last < (Perf.level === 'low' ? 20 : 12)) { raf = requestAnimationFrame(frame); return; }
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
      if (!on) { stopAuto(); clearTimeout(spawnT); missiles.length = 0; rails.length = 0; shells.length = 0; railCharge = 0; lasers.length = parts.length = flashes.length = foes.length = bolts.length = texts.length = rings.length = 0; ctx.clearRect(0, 0, W, H); }
      else { lastTarget = null; draw(performance.now()); wake(); planSpawn(true); }
    },
    tint(rgb) { accent = rgb; }, // Rainbow RGB theme
    // Settings → Starship paint and Weapons (donor ones only when donor is true)
    paint(p = {}, w = {}, donor = false) {
      const s = ['factory', 'custom', ...Object.keys(SCHEMES), 'rainbow'].includes(p.scheme) ? p.scheme : 'factory';
      paintCfg = { scheme: (s === 'gold' || s === 'rainbow') && !donor ? 'factory' : s, hull: p.hull || '', trim: p.trim || '' };
      const l = w.laser || '';
      weaponCfg = { laser: (l === 'gold' || l === 'rainbow') && !donor ? '' : l, boom: ['classic', 'plasma', 'firework', 'nova'].includes(w.boom) ? w.boom : 'classic' };
      if (on) { draw(performance.now()); wake(); }
    },
    get paintCfg() { return { ...paintCfg }; },
    wreck(x, y) { if (!on) return; boomFx(x, y, true); wake(); }, // the 3D ship blows up
    boomTest(x, y) { boomFx(x, y, true); wake(); }, // the Settings preview button
    // Settings → Starship: which ship you fly ('capital' is for donors; the caller checks).
    model(id) { const was = model; useModel(id); if (model !== was && on) { lasers.length = 0; draw(performance.now()); wake(); } },
    get models() { return MODEL_IDS.map((id) => ({ id, name: MODELS[id].name, note: MODELS[id].note, donor: !!MODELS[id].donor })); },
    preview,
    get on() { return on; },
    // Settings → Enemy ships.
    enemies(want) { const v = want !== false; if (v === enemiesOn) return; enemiesOn = v; if (!v) { clearTimeout(spawnT); foes.length = bolts.length = 0; } else planSpawn(true); },
    spawn() { if (on) spawnFoe(); }, // for tests and screenshots
    spawnBoss() { if (on && !foes.some((f) => f.boss)) spawnBoss(); },
    get foes() { return foes; },
    get kills() { return kills; },
  };
})();
