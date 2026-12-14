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
  const S = 1.35; // ship size
  const D = 44; // how far behind the pointer the ship flies
  let lastMove = 0, raf = 0, last = 0, spin = 0, gun = 1;
  const lasers = [], parts = [], flashes = [];

  const TEXT = 'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]):not([type=submit]):not([type=color]):not([type=file]), textarea, [contenteditable]:not([contenteditable=false])';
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
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (on) draw(performance.now());
  }

  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const toward = (a, b, step) => { const d = wrap(b - a); return Math.abs(d) <= step ? b : a + Math.sign(d) * step; };
  const lively = () => !document.body.classList.contains('no-motion');

  function classify(el) {
    if (el === lastTarget) return;
    lastTarget = el;
    const t = el && el.closest ? el : null;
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
    if (downAt && Math.hypot(m.x - downAt.x, m.y - downAt.y) > 6) stopAuto(); // dragging, not strafing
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

  // The guns sit on the wing roots; with the ship banked they close in.
  function gunAt(side) {
    const c = Math.cos(ship.hd), s = Math.sin(ship.hd), y = side * 8.5 * S * Math.cos(bankAngle());
    return { x: ship.x + c * 3 * S - s * y, y: ship.y + s * 3 * S + c * y };
  }
  function fire(n) {
    const sides = n === 2 ? [-1, 1] : [(gun = -gun)];
    for (const side of sides) {
      const g = gunAt(side);
      const tx = m.x + (n === 1 ? (Math.random() - 0.5) * 6 : 0), ty = m.y + (n === 1 ? (Math.random() - 0.5) * 6 : 0);
      lasers.push({ x0: g.x, y0: g.y, x1: tx, y1: ty, t: 0, hit: false, side });
    }
    ship.recoil = 1;
    ship.vx -= Math.cos(ship.hd) * 70; ship.vy -= Math.sin(ship.hd) * 70;
    if (window.FX) FX.sound('laser');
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
    if (now - lastMissile < 400) return;
    lastMissile = now;
    const tgt = pickTarget(m.x, m.y);
    const g = gunAt(pod = -pod), a = ship.hd + pod * 0.9;
    missiles.push({ x: g.x, y: g.y, hd: a, speed: 170, t: 0, tgt, aimX: m.x, aimY: m.y, done: false });
    ship.recoil = 0.6;
    if (window.FX) { FX.sound('missile'); if (tgt) setTimeout(() => FX.sound('lock'), 70); }
    wake();
  }
  function blast(x, y) {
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
      if (s.tgt && Math.hypot(s.tgt.x - s.x, s.tgt.y - s.y) < FOE_R) { blast(s.x, s.y); damage(s.tgt, 3); s.done = true; }
      else if (!s.tgt && Math.hypot(tx - s.x, ty - s.y) < 16) {
        blast(s.x, s.y); s.done = true;
        for (const f of foes) if (f.hp > 0 && Math.hypot(f.x - s.x, f.y - s.y) < FOE_R + 30) damage(f, 3);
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
    const k = 330, c = 2 * Math.sqrt(k) * 0.72;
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
      for (const side of [-1, 1]) {
        const y = side * 2.6 * S * Math.cos(bankAngle());
        parts.push({ x: ship.x - c2 * 11 * S - s2 * y, y: ship.y - s2 * 11 * S + c2 * y, vx: -c2 * 60 + (Math.random() - 0.5) * 30, vy: -s2 * 60 + (Math.random() - 0.5) * 30, t: 0, life: 0.28 + Math.random() * 0.15, r: 1 + Math.random(), col: 'a' });
      }
    }

    for (const l of lasers) {
      l.t += dt;
      if (!l.hit && l.t >= 0.06) {
        l.hit = true;
        flashes.push({ x: l.x1, y: l.y1, t: 0 });
        burst(l.x1, l.y1, 7, 150, 0.35, 'r');
        const f = foes.find((o) => o.hp > 0 && segDist(o.x, o.y, l.x0, l.y0, l.x1, l.y1) < FOE_R);
        if (f) damage(f);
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
  const foeAt = (x, y) => foes.some((f) => f.hp > 0 && Math.hypot(f.x - x, f.y - y) < FOE_R + 4);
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
      if (canSpawn() && foes.length < 3) {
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
  function stepFoes(dt) {
    for (const f of foes) {
      f.t += dt; f.flash = Math.max(0, f.flash - dt);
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
    prune(foes, (f) => f.hp > 0 && !(f.mode === 'out' && (f.x < -120 || f.x > W + 120 || f.y < -120 || f.y > H + 120)));
    for (const b of bolts) {
      b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt;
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
    prune(texts, (x) => x.t < 1.4);
  }
  function damage(f, n = 1) {
    if (f.hp <= 0) return;
    f.hp -= n; f.flash = 0.12;
    burst(f.x, f.y, 10, 170, 0.4, 'o');
    if (f.hp > 0) return;
    kills += 1;
    try { localStorage.setItem('enemy.kills', String(kills)); } catch {}
    burst(f.x, f.y, 46, 280, 0.9, 'o');
    burst(f.x, f.y, 24, 160, 1.1, 'r');
    rings.push({ x: f.x, y: f.y, t: 0, r: 70, life: 0.55, col: '255,150,60' });
    texts.push({ x: f.x, y: f.y - 20, t: 0, s: `KILL +1 · ${kills} total` });
    if (window.FX) FX.sound('boom');
  }

  function busy(now) {
    if (foes.length || bolts.length || texts.length || rings.length || missiles.length) return true;
    if (lasers.length || parts.length || flashes.length || ship.roll >= 0 || ship.recoil > 0) return true;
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
      ctx.fillStyle = p.col === 'r' ? `rgba(255,${120 + 100 * a | 0},90,${a})`
        : p.col === 'o' ? `rgba(255,${70 + 170 * a | 0},${40 * a | 0},${a})`
        : p.col === 'e' ? `rgba(255,60,40,${a * 0.7})` : p.col === 's' ? `rgba(170,175,190,${a * 0.28})` : `rgba(${accent},${a * 0.8})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.5 + a * 0.5), 0, Math.PI * 2); ctx.fill();
    }
    for (const l of lasers) drawLaser(l);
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
      const k = r.t / r.life;
      ctx.strokeStyle = `rgba(${r.col},${(1 - k) * 0.85})`;
      ctx.lineWidth = 3 * (1 - k) + 0.6;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r * (0.35 + k * 0.9), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    for (const f of foes) drawFoe(f, now);
    for (const f of new Set(missiles.map((s) => s.tgt).filter((f) => f && f.hp > 0))) drawLock(f, now);
    for (const s of missiles) drawMissile(s, now);
    for (const x of texts) {
      const k = x.t / 1.4;
      ctx.font = '700 12px Orbitron, sans-serif'; ctx.textAlign = 'center';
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
      seg(l.x0 + ux * tail, l.y0 + uy * tail, l.x0 + ux * head, l.y0 + uy * head, 1);
    } else { // the beam it leaves behind, fading
      seg(l.x0, l.y0, l.x1, l.y1, Math.max(0, 1 - (l.t - 0.06) / 0.1) * 0.55);
    }
    if (l.t < 0.05) { // muzzle flash
      const a = 1 - l.t / 0.05;
      ctx.fillStyle = `rgba(255,200,210,${a})`;
      ctx.beginPath(); ctx.arc(l.x0, l.y0, 3.5 * a + 1, 0, Math.PI * 2); ctx.fill();
    }
  }
  function seg(x0, y0, x1, y1, a) {
    if (a <= 0) return;
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(255,40,80,${0.35 * a})`; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = `rgba(255,70,100,${0.9 * a})`; ctx.lineWidth = 3;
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
    const fl = 5 + Math.min(14, sp * 0.03) + (Math.sin(now / 37) + Math.sin(now / 23)) * 1.2;
    ctx.globalCompositeOperation = 'lighter';
    for (const y of [-2.6, 2.6]) {
      const g = ctx.createLinearGradient(-11, 0, -11 - fl, 0);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.3, `rgba(${accent},0.85)`);
      g.addColorStop(1, `rgba(${accent},0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(-10.5, y - 1.7); ctx.lineTo(-11 - fl, y); ctx.lineTo(-10.5, y + 1.7); ctx.closePath(); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';

    // Hull: a swept-wing fighter, nose along +x.
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(5, -3); ctx.lineTo(-1, -11.5); ctx.lineTo(-7, -11.5); ctx.lineTo(-4.5, -4.5);
    ctx.lineTo(-11, -4.5); ctx.lineTo(-11, 4.5); ctx.lineTo(-4.5, 4.5);
    ctx.lineTo(-7, 11.5); ctx.lineTo(-1, 11.5); ctx.lineTo(5, 3);
    ctx.closePath();
    const hull = ctx.createLinearGradient(0, -12, 0, 12);
    hull.addColorStop(0, '#f2f6fb'); hull.addColorStop(0.5, '#b9c4d2'); hull.addColorStop(1, '#6d7a8c');
    ctx.fillStyle = hull;
    ctx.shadowColor = `rgba(${accent},0.7)`; ctx.shadowBlur = 8;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(5,8,14,0.85)'; ctx.stroke();
    // Wing stripes and guns.
    ctx.strokeStyle = `rgb(${accent})`; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(-1.5, -9.5); ctx.lineTo(-5.5, -9.5); ctx.moveTo(-1.5, 9.5); ctx.lineTo(-5.5, 9.5); ctx.stroke();
    ctx.fillStyle = '#3a4352';
    ctx.fillRect(-2, -9.3, 6, 1.4); ctx.fillRect(-2, 7.9, 6, 1.4);
    // Cockpit.
    ctx.fillStyle = `rgb(${accent})`;
    ctx.beginPath(); ctx.ellipse(4.5, 0, 3.6, 1.7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(5.6, -0.5, 1.3, 0.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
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
    const r = FOE_R + 7 + Math.sin(now / 90) * 1.5;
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
  resize();

  return {
    set(want) {
      const next = !!want && fine;
      const rgb = getComputedStyle(document.body).getPropertyValue('--accent-rgb').trim();
      if (rgb) accent = rgb;
      if (next && !on) scanHot();
      on = next;
      document.body.classList.toggle('ship-cursor', on);
      if (!on) { stopAuto(); clearTimeout(spawnT); missiles.length = 0; lasers.length = parts.length = flashes.length = foes.length = bolts.length = texts.length = rings.length = 0; ctx.clearRect(0, 0, W, H); }
      else { lastTarget = null; draw(performance.now()); wake(); planSpawn(true); }
    },
    get on() { return on; },
    // Settings → Enemy ships.
    enemies(want) { const v = want !== false; if (v === enemiesOn) return; enemiesOn = v; if (!v) { clearTimeout(spawnT); foes.length = bolts.length = 0; } else planSpawn(true); },
    spawn() { if (on) spawnFoe(); }, // for tests and screenshots
    get foes() { return foes; },
    get kills() { return kills; },
  };
})();
