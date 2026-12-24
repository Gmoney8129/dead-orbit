// Dead Orbit — ambient effects: parallax starfield with nebula, launch streaks,
// cursor star particles, click pulses and optional synthesized sound cues.
window.FX = (() => {
  const canvas = document.getElementById('starfield');
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1;
  let stars = [];
  let nebula = null;
  let mouse = { x: 0.5, y: 0.5 }, eased = { x: 0.5, y: 0.5 };
  let warp = 0, warpTarget = 0; // 0 = drift, 1 = streaking stars (launch mode)
  let palette = 'Dark';
  let custom = null; // nebula colours from a theme in themes.js ([[r,g,b] x3])
  let nebKey = '';
  let bg = '#05060a';
  let density = 1; // star count multiplier from Settings (0 = none, 2 = double)
  let volume = 0.7; // sound cue loudness from Settings
  let motion = true;
  let last = performance.now();

  const level = () => (window.Perf ? Perf.level : 'high'); // Settings › Performance

  const NEB = {
    Dark: [[58, 31, 93], [10, 30, 74], [0, 70, 110]],
    Nebula: [[120, 50, 170], [58, 31, 93], [30, 60, 160]],
    Eclipse: [[90, 40, 10], [40, 20, 30], [20, 20, 30]],
  };

  function resize() {
    dpr = Math.min(level() === 'high' ? 2 : 1, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Capped so very wide screens don't draw thousands of stars.
    const n = Math.min(1000, Math.round(Math.min(700, (W * H) / 3200) * density * (level() === 'low' ? 0.45 : 1)));
    stars = Array.from({ length: n }, () => makeStar(true));
    paintNebula();
  }

  function makeStar(anywhere) {
    const layer = Math.random() < 0.6 ? 0 : Math.random() < 0.75 ? 1 : 2;
    return {
      x: Math.random() * W, y: anywhere ? Math.random() * H : Math.random() * H,
      z: [0.25, 0.55, 1][layer], r: [0.6, 1, 1.6][layer] * (0.6 + Math.random() * 0.6),
      tw: Math.random() * Math.PI * 2, ts: 0.5 + Math.random() * 2,
      hue: Math.random() < 0.15 ? 'c' : Math.random() < 0.08 ? 'o' : 'w',
    };
  }

  // Frame pacing: the stars drift slowly, so 30 redraws a second look the same as
  // 240 on a fast monitor at a fraction of the cost (60 during Launch Mode warp).
  // None at all when the window is hidden, in the background or animations are
  // off. In the background the endless CSS loops freeze too (one-off fade-ins
  // still finish), except in Launch Mode, which people leave on a second screen.
  let raf = 0, lastDraw = 0, focused = document.hasFocus();
  // Between two redraws it sleeps: asking for every frame of a fast monitor costs, also when nothing is drawn.
  const fps = () => (warp > 0.02 || warpTarget > 0 ? (level() === 'low' ? 30 : 60) : level() === 'low' ? 12 : 30);
  let nap = 0, asked = 0;
  const wanted = () => !document.hidden && ((motion && focused) || warp > 0.01 || warpTarget > 0);
  const ask = () => { nap = 0; if (raf || !wanted()) return; asked = performance.now(); raf = requestAnimationFrame(loop); };
  function schedule() {
    if (raf || nap || !wanted()) return;
    const left = 1000 / fps() - (performance.now() - lastDraw) - 5;
    if (left > 4) nap = setTimeout(ask, left); else ask();
  }
  function loop(now) {
    raf = 0;
    if (window.Perf && focused) Perf.frame(performance.now() - asked);
    lastDraw = now; frame(now);
    schedule();
  }
  // The endless CSS loops (spinning rings, glows, bobbing planets) would each redraw as often as the
  // monitor can, up to 240 times a second. They are stepped by hand instead: 60 a second on High, 30 on
  // Medium, none on Low, blinking ones 5, and only those on screen. Launch Mode runs its own.
  const STEP = { high: 1000 / 60, medium: 1000 / 30, low: 0 };
  const held = new Set(), shows = new WeakMap(); // the loops held here; whether what they move is on screen
  const eye = window.IntersectionObserver ? new IntersectionObserver((l) => l.forEach((e) => shows.set(e.target, e.isIntersecting)), { rootMargin: '40px' }) : null;
  const jumpy = (a) => { try { return /^steps/.test(a.effect.getTiming().easing) || a.effect.getKeyframes().some((k) => /^steps/.test(k.easing)); } catch { return false; } };
  let stepT = 0, stepAt = 0, sweepAt = 0;
  const letGo = () => { for (const a of held) { try { if (a.playState === 'paused') a.play(); } catch {} } held.clear(); };
  function sweep() {
    for (const a of held) if (a.playState === 'idle' || !a.effect || !a.effect.target || !a.effect.target.isConnected) held.delete(a);
    for (const a of loops()) {
      if (held.has(a) || a.playState !== 'running') continue;
      const el = a.effect.target; a.pause(); a.__slow = jumpy(a); a.__at = performance.now(); held.add(a);
      if (eye && el && !shows.has(el)) { shows.set(el, true); eye.observe(el); }
    }
  }
  function stepLoops() {
    clearTimeout(stepT); stepT = 0;
    if (document.hidden || !focused || !motion) return;
    const now = performance.now(), gap = STEP[level()];
    if (document.body.classList.contains('launching')) { letGo(); stepT = setTimeout(stepLoops, 1000); return; }
    if (now - sweepAt > 700) { sweepAt = now; sweep(); }
    let any = false;
    if (gap) for (const a of held) {
      const d = now - a.__at; if (d < (a.__slow ? 200 : gap - 3)) { any = true; continue; }
      any = true; if (shows.get(a.effect && a.effect.target) === false) { a.__at = now; continue; }
      a.__at = now; try { a.currentTime = (a.currentTime || 0) + Math.min(d, 250) * (a.playbackRate || 1); } catch {}
    }
    stepAt = now;
    stepT = any && gap ? setTimeout(() => requestAnimationFrame(stepLoops), Math.max(0, gap - 9)) : setTimeout(stepLoops, 700);
  }
  // a loop that just started is taken over at once, not at the next look round
  document.addEventListener('animationstart', (e) => { if (sweepAt && focused && !stepSoon) { stepSoon = setTimeout(() => { stepSoon = 0; sweepAt = 0; clearTimeout(stepT); stepLoops(); }, 60); } }, true);
  let stepSoon = 0;
  let idleTimer = 0;
  const loops = () => document.getAnimations().filter((a) => a.effect && a.effect.getTiming().iterations === Infinity);
  function freeze() {
    if (document.body.classList.contains('launching')) return;
    loops().forEach((a) => { if (a.playState === 'running') { a.pause(); a.__idle = true; } });
  }
  function idle(on) {
    clearInterval(idleTimer);
    clearTimeout(stepT); stepT = 0;
    if (on) { freeze(); idleTimer = setInterval(freeze, 2000); } // catches loops on screens drawn while idle
    else { document.getAnimations().forEach((a) => { if (a.__idle) { a.__idle = false; a.play(); } }); for (const a of held) a.__at = performance.now(); sweepAt = 0; stepLoops(); }
  }
  addEventListener('focus', () => { focused = true; idle(false); last = performance.now(); schedule(); });
  addEventListener('blur', () => { focused = false; idle(true); });
  if (!focused) idle(true); else setTimeout(() => { if (focused && !stepT) stepLoops(); }, 400);
  document.addEventListener('visibilitychange', () => { last = performance.now(); schedule(); if (!document.hidden && focused && !stepT) stepLoops(); });
  addEventListener('perf-level', () => { resize(); still(); schedule(); });

  // Nebula clouds are drawn once to an offscreen canvas and drifted slowly.
  function paintNebula() {
    const off = document.createElement('canvas');
    off.width = Math.ceil(W * 1.2); off.height = Math.ceil(H * 1.2);
    const g = off.getContext('2d');
    const cols = custom || NEB[palette] || NEB.Dark;
    const rnd = mulberry((palette.length + cols[0][0]) * 977);
    for (let i = 0; i < 14; i++) {
      const [r, gg, b] = cols[i % cols.length];
      const x = rnd() * off.width, y = rnd() * off.height, rad = (0.18 + rnd() * 0.35) * Math.max(W, H);
      const grad = g.createRadialGradient(x, y, 0, x, y, rad);
      const a = 0.1 + rnd() * 0.14;
      grad.addColorStop(0, `rgba(${r},${gg},${b},${a})`);
      grad.addColorStop(0.5, `rgba(${r},${gg},${b},${a * 0.35})`);
      grad.addColorStop(1, `rgba(${r},${gg},${b},0)`);
      g.fillStyle = grad;
      g.fillRect(0, 0, off.width, off.height);
    }
    nebula = off;
    paintPlanet();
  }

  // ---- Planet background (Settings → Background → Planet) ----
  // A ringed gas giant rising in the lower right with a small moon, coloured from the
  // theme: its bands from the nebula colours, its atmosphere and rings from the accent.
  // The banded surface is painted once (tiling sideways) and slid slowly to turn it;
  // the light, the night side and the atmosphere sit on top, painted once too.
  let scene = 'stars';
  let planet = null;
  let atmo = [0, 229, 255];
  const lift = (c, k) => c.map((v) => Math.min(255, Math.round(v * k)));
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  function paintPlanet() {
    planet = null;
    if (scene !== 'planet' || !W || !H) return;
    const cols = custom || NEB[palette] || NEB.Dark;
    const R = Math.round(Math.max(W * 0.34, H * 0.55));
    const rnd = mulberry(cols[0][0] * 131 + cols[1][1] * 17 + cols[2][2] * 3 + 7);

    // Surface: four radii wide so it tiles; drawn at most ~700 px tall and scaled up.
    const k = Math.min(1, 700 / (2 * R)), tw = Math.round(4 * R * k), th = Math.round(2 * R * k);
    const tex = document.createElement('canvas'); tex.width = tw; tex.height = th;
    const g = tex.getContext('2d');
    const tones = [lift(cols[0], 1.6), lift(cols[1], 2.1), lift(cols[2], 1.8), lift(atmo, 0.55)];
    g.fillStyle = rgba(tones[0], 1); g.fillRect(0, 0, tw, th);
    for (let i = 0; i < 54; i++) {
      const y = rnd() * th, h = (0.008 + rnd() * 0.07) * th, c = lift(tones[i % tones.length], 0.65 + rnd() * 0.75);
      const amp = rnd() * h * 0.7, f = (1 + Math.floor(rnd() * 5)) * Math.PI * 2 / tw, ph = rnd() * 6;
      g.fillStyle = rgba(c, 0.18 + rnd() * 0.4);
      g.beginPath(); g.moveTo(0, y + Math.sin(ph) * amp);
      for (let x = 0; x <= tw; x += tw / 96) g.lineTo(x, y + Math.sin(x * f + ph) * amp);
      for (let x = tw; x >= 0; x -= tw / 96) g.lineTo(x, y + h + Math.sin(x * f + ph + 1.3) * amp);
      g.closePath(); g.fill();
    }
    for (let i = 0; i < 7; i++) { // storms, drawn twice so they wrap round
      const x = rnd() * tw, y = th * (0.2 + rnd() * 0.6), rx = th * (0.03 + rnd() * 0.07), c = lift(tones[1 + (i % 3)], 1.1);
      for (const dx of [0, -tw]) {
        const gr = g.createRadialGradient(x + dx, y, 0, x + dx, y, rx);
        gr.addColorStop(0, rgba(c, 0.55)); gr.addColorStop(0.6, rgba(c, 0.25)); gr.addColorStop(1, rgba(c, 0));
        g.save(); g.translate(x + dx, y); g.scale(1, 0.45); g.translate(-(x + dx), -y);
        g.fillStyle = gr; g.beginPath(); g.arc(x + dx, y, rx, 0, Math.PI * 2); g.fill(); g.restore();
      }
    }

    // Light, night side and atmosphere, around a centre at (S/2, S/2).
    const S = Math.ceil(R * 2.5), m = S / 2;
    const shade = document.createElement('canvas'); shade.width = S; shade.height = S;
    const s = shade.getContext('2d');
    const halo = s.createRadialGradient(m, m, R * 0.92, m, m, R * 1.16);
    halo.addColorStop(0, rgba(atmo, 0.45)); halo.addColorStop(0.35, rgba(atmo, 0.16)); halo.addColorStop(1, rgba(atmo, 0));
    s.fillStyle = halo; s.fillRect(0, 0, S, S);
    s.save(); s.beginPath(); s.arc(m, m, R, 0, Math.PI * 2); s.clip();
    s.clearRect(0, 0, S, S); // the surface shows through here
    const rim = s.createRadialGradient(m, m, R * 0.78, m, m, R);
    rim.addColorStop(0, rgba(atmo, 0)); rim.addColorStop(1, rgba(atmo, 0.42));
    s.fillStyle = rim; s.fillRect(0, 0, S, S);
    const sun = s.createRadialGradient(m - R * 0.5, m - R * 0.55, 0, m - R * 0.5, m - R * 0.55, R * 1.1);
    sun.addColorStop(0, 'rgba(255,255,255,0.20)'); sun.addColorStop(1, 'rgba(255,255,255,0)');
    s.fillStyle = sun; s.fillRect(0, 0, S, S);
    const night = s.createLinearGradient(m - R * 0.7, m - R * 0.7, m + R * 0.7, m + R * 0.7);
    night.addColorStop(0, 'rgba(0,0,0,0)'); night.addColorStop(0.42, 'rgba(0,0,0,0.12)'); night.addColorStop(0.78, rgba(lift(bgRGB(), 1), 0.9)); night.addColorStop(1, rgba(lift(bgRGB(), 1), 0.97));
    s.fillStyle = night; s.fillRect(0, 0, S, S);
    s.restore();

    // Rings: a tilted ellipse of thin bands, drawn whole behind the planet and again
    // (front half only) over it.
    const RW = Math.ceil(R * 4.2), RH = Math.ceil(R * 1.1), ring = document.createElement('canvas');
    ring.width = RW; ring.height = RH;
    const r = ring.getContext('2d');
    for (let i = 0; i < 26; i++) {
      const f = 1.35 + i * 0.026 + rnd() * 0.01;
      r.strokeStyle = rgba(lift(i % 3 ? atmo : tones[1], 0.6 + rnd() * 0.5), 0.05 + rnd() * 0.22);
      r.lineWidth = Math.max(1, R * (0.008 + rnd() * 0.02));
      r.beginPath(); r.ellipse(RW / 2, RH / 2, R * f, R * f * 0.2, 0, 0, Math.PI * 2); r.stroke();
    }

    // The moon.
    const mr = Math.max(14, R * 0.085), MS = Math.ceil(mr * 2.6), moon = document.createElement('canvas');
    moon.width = MS; moon.height = MS;
    const mo = moon.getContext('2d'), mm = MS / 2;
    const mg = mo.createRadialGradient(mm - mr * 0.4, mm - mr * 0.4, mr * 0.1, mm, mm, mr);
    mg.addColorStop(0, rgba(lift(tones[2], 1.5), 1)); mg.addColorStop(0.7, rgba(lift(tones[0], 0.8), 1)); mg.addColorStop(1, rgba(lift(tones[0], 0.35), 1));
    const mh = mo.createRadialGradient(mm, mm, mr * 0.95, mm, mm, mr * 1.3);
    mh.addColorStop(0, rgba(atmo, 0.25)); mh.addColorStop(1, rgba(atmo, 0));
    mo.fillStyle = mh; mo.fillRect(0, 0, MS, MS);
    mo.fillStyle = mg; mo.beginPath(); mo.arc(mm, mm, mr, 0, Math.PI * 2); mo.fill();

    planet = { R, tex, tw, th, shade, S, ring, RW, RH, moon, MS, tilt: -0.32 };
  }
  function bgRGB() { const n = parseInt((bg || '#05060a').slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }

  function drawPlanet(now) {
    const p = planet, t = now / 1000;
    const cx = W * 0.8 - (eased.x - 0.5) * 22, cy = H * 0.98 - (eased.y - 0.5) * 16;
    ctx.globalAlpha = Math.max(0, 1 - warp * 1.4);
    if (ctx.globalAlpha <= 0) { ctx.globalAlpha = 1; return; }
    // Moon (behind the rings, far away: moves less).
    ctx.drawImage(p.moon, W * 0.17 - (eased.x - 0.5) * 8 - p.MS / 2, H * 0.2 - (eased.y - 0.5) * 6 - p.MS / 2);
    const ringAt = () => { ctx.save(); ctx.translate(cx, cy); ctx.rotate(p.tilt); };
    ringAt(); ctx.drawImage(p.ring, -p.RW / 2, -p.RH / 2); ctx.restore();
    // Surface, turning slowly.
    const scale = (2 * p.R) / p.th, w = p.tw * scale, off = motion ? (t * p.R * 0.006) % w : 0;
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, p.R, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(p.tex, cx - p.R - off, cy - p.R, w, 2 * p.R);
    ctx.drawImage(p.tex, cx - p.R - off + w, cy - p.R, w, 2 * p.R);
    ctx.restore();
    ctx.drawImage(p.shade, cx - p.S / 2, cy - p.S / 2);
    // Front half of the rings over the planet.
    ringAt(); ctx.beginPath(); ctx.rect(-p.RW / 2, 0, p.RW, p.RH / 2); ctx.clip(); ctx.drawImage(p.ring, -p.RW / 2, -p.RH / 2); ctx.restore();
    ctx.globalAlpha = 1;
  }

  function mulberry(a) {
    return () => {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    eased.x += (mouse.x - eased.x) * 0.04;
    eased.y += (mouse.y - eased.y) * 0.04;
    warp += (warpTarget - warp) * Math.min(1, dt * 1.5);

    // your own picture behind (Settings › Background › My picture): stars only, over it
    if (picture) ctx.clearRect(0, 0, W, H);
    else { ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); }
    if (nebula && !picture) {
      const t = now / 1000;
      const ox = -W * 0.1 + Math.sin(t * 0.02) * W * 0.04 - (eased.x - 0.5) * 30;
      const oy = -H * 0.1 + Math.cos(t * 0.017) * H * 0.04 - (eased.y - 0.5) * 30;
      ctx.globalAlpha = 1 - warp * 0.5;
      ctx.drawImage(nebula, ox, oy);
      ctx.globalAlpha = 1;
    }

    const cx = W / 2, cy = H / 2;
    const speed = motion ? 1 : 0;
    for (const s of stars) {
      // Gentle drift, faster for nearer layers.
      s.x -= (6 + 900 * warp) * s.z * dt * speed * (warp > 0.02 ? 0 : 1);
      s.tw += s.ts * dt;
      if (warp > 0.02) {
        // Streak away from the centre.
        const dx = s.x - cx, dy = s.y - cy;
        const d = Math.hypot(dx, dy) || 1;
        const v = (60 + d * 2.4) * s.z * warp * dt * speed;
        const px = s.x, py = s.y;
        s.x += (dx / d) * v; s.y += (dy / d) * v;
        ctx.strokeStyle = colour(s, 0.9);
        ctx.lineWidth = s.r;
        ctx.beginPath();
        ctx.moveTo(px - (dx / d) * v * 6 * warp, py - (dy / d) * v * 6 * warp);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();
        if (s.x < -20 || s.x > W + 20 || s.y < -20 || s.y > H + 20) {
          Object.assign(s, makeStar(true));
          s.x = cx + (Math.random() - 0.5) * W * 0.3;
          s.y = cy + (Math.random() - 0.5) * H * 0.3;
        }
        continue;
      }
      if (s.x < -5) { s.x = W + 5; s.y = Math.random() * H; }
      const px = s.x - (eased.x - 0.5) * 40 * s.z;
      const py = s.y - (eased.y - 0.5) * 40 * s.z;
      const a = motion ? 0.45 + 0.55 * Math.abs(Math.sin(s.tw)) : 0.8;
      // One colour per hue and alpha via globalAlpha: no new strings per star.
      ctx.globalAlpha = a;
      ctx.fillStyle = HUE[s.hue];
      if (s.r < 1.1) { ctx.fillRect(px - s.r, py - s.r, s.r * 2, s.r * 2); continue; }
      ctx.beginPath();
      ctx.arc(px, py, s.r, 0, Math.PI * 2);
      ctx.fill();
      if (s.r > 1.5 && a > 0.92) {
        ctx.globalAlpha = 0.15;
        ctx.beginPath();
        ctx.arc(px, py, s.r * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    if (planet) drawPlanet(now);
  }
  const HUE = { c: 'rgb(140,240,255)', o: 'rgb(255,200,140)', w: 'rgb(242,242,242)' };

  function colour(s, a) {
    if (s.hue === 'c') return `rgba(140,240,255,${a})`;
    if (s.hue === 'o') return `rgba(255,200,140,${a})`;
    return `rgba(242,242,242,${a})`;
  }

  // ---- Cursor star particles over interactive elements, click pulse ----
  const layer = document.getElementById('fx-layer');
  let lastSpark = 0;
  addEventListener('mousemove', (e) => {
    mouse.x = e.clientX / W; mouse.y = e.clientY / H;
    if (!motion || level() === 'low') return;
    const now = performance.now();
    if (now - lastSpark < 55) return;
    if (!e.target.closest('button, .hsel-opt, .card, .day, .crew-card, .rail-btn, .crew-badge, label')) return;
    lastSpark = now;
    spark(e.clientX, e.clientY, 1);
  });

  function spark(x, y, n = 1, spread = 26) {
    for (let i = 0; i < n; i++) {
      const s = document.createElement('i');
      s.className = 'spark';
      s.style.left = x + 'px'; s.style.top = y + 'px';
      const ang = Math.random() * Math.PI * 2;
      const r = spread * (0.4 + Math.random());
      s.style.setProperty('--dx', Math.cos(ang) * r + 'px');
      s.style.setProperty('--dy', Math.sin(ang) * r - 8 + 'px');
      layer.appendChild(s);
      setTimeout(() => s.remove(), 950);
    }
  }

  addEventListener('pointerdown', (e) => {
    const t = e.target && e.target.closest ? e.target.closest('button, .day, .card, .crew-card, .hsel-opt') : null;
    if (!t || t.disabled) return;
    const r = document.createElement('i');
    r.className = 'ripple';
    r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px';
    layer.appendChild(r);
    setTimeout(() => r.remove(), 600);
    if (motion && t.matches('.btn-ghost, .btn-primary')) spark(e.clientX, e.clientY, 5, 30);
    // With the starship cursor every click already plays its laser.
    if (!document.body.classList.contains('ship-cursor')) sound(t.matches('.btn-primary') ? 'confirm' : 'click');
  });

  // ---- Sound cues (synthesized, no audio files) ----
  let audio = null;
  let soundOn = true;
  // Sounds you pick per alert (Settings › Sounds): countdown, SOS, timers, messages
  let picture = false;
  const CUE_DEFAULT = { countdown: 'alert', sos: 'klaxon', timers: 'chime', messages: 'tick' };
  let cues = {};
  function tone(f0, f1, vol, dur, type, at = 0) {
    const t = audio.currentTime + at, o = audio.createOscillator(), g = audio.createGain();
    o.connect(g); g.connect(audio.destination);
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol * volume / 0.7, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.start(t); o.stop(t + dur + 0.03);
  }
  const PACK = {
    chirp: () => { tone(900, 2400, 0.07, 0.07, 'square'); tone(2400, 1200, 0.05, 0.09, 'square', 0.09); }, // radio chirp
    klaxon: () => { for (let i = 0; i < 3; i++) { tone(440, 440, 0.07, 0.22, 'sawtooth', i * 0.32); tone(330, 330, 0.07, 0.08, 'sawtooth', i * 0.32 + 0.22); } },
    chime: () => { tone(880, 880, 0.08, 1.1, 'sine'); tone(1320, 1320, 0.05, 0.9, 'sine', 0.12); tone(1760, 1760, 0.03, 0.7, 'sine', 0.24); },
    beep: () => { tone(1000, 1000, 0.06, 0.09, 'square'); tone(1000, 1000, 0.06, 0.09, 'square', 0.16); },
  };
  function cue(ev) {
    const k = cues[ev] || CUE_DEFAULT[ev] || 'tick';
    if (k === 'off') return;
    sound(k);
  }
  function sound(kind) {
    if (!soundOn || volume <= 0) return;
    try {
      audio = audio || new AudioContext();
      if (PACK[kind]) return PACK[kind]();
      const t = audio.currentTime;
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.connect(g); g.connect(audio.destination);
      const spec = {
        click: [1400, 900, 0.035, 0.05, 'sine'],
        confirm: [520, 1040, 0.09, 0.16, 'triangle'],
        hover: [2200, 2000, 0.012, 0.03, 'sine'],
        error: [220, 140, 0.1, 0.25, 'sawtooth'],
        alert: [880, 660, 0.12, 0.5, 'square'],
        tick: [1800, 1800, 0.02, 0.03, 'sine'],
        laser: [1700, 240, 0.035, 0.13, 'sawtooth'],
        boom: [190, 32, 0.16, 0.55, 'sawtooth'], // an enemy ship blows up
        missile: [260, 1300, 0.08, 0.34, 'sawtooth'], // a missile launches
        lock: [1560, 1560, 0.045, 0.06, 'square'], // it locks on
      }[kind] || [1000, 1000, 0.03, 0.05, 'sine'];
      const [f0, f1, vol, dur, type] = spec;
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(vol * volume / 0.7, t); // 0.7 = the volume these were tuned at
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.start(t); o.stop(t + dur + 0.02);
      if (kind === 'alert') {
        const o2 = audio.createOscillator(), g2 = audio.createGain();
        o2.connect(g2); g2.connect(audio.destination);
        o2.type = 'square'; o2.frequency.setValueAtTime(880, t + 0.22);
        g2.gain.setValueAtTime(0.0001, t); g2.gain.setValueAtTime(0.1 * volume / 0.7, t + 0.22); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
        o2.start(t); o2.stop(t + 0.5);
      }
    } catch {}
  }

  // Without motion the field is drawn once (and again on resize or theme change).
  // Also when the loop is paused (window in the background), so a change still shows.
  const still = () => { if (!raf && warp <= 0.01) frame(performance.now()); };
  addEventListener('resize', () => { resize(); still(); });
  resize();
  frame(performance.now());
  schedule();

  return {
    spark,
    sound,
    setWarp: (v) => { warpTarget = v; schedule(); },
    setTheme: (t) => { palette = NEB[t] ? t : 'Dark'; custom = null; paintNebula(); still(); },
    // From themes.js: nebula colours and the space colour behind the stars.
    setNebula: (cols, back, accent) => {
      const key = JSON.stringify([cols, back, accent]);
      if (key === nebKey) return;
      nebKey = key;
      custom = Array.isArray(cols) && cols.length ? cols : null;
      if (back) bg = back;
      if (Array.isArray(accent) && accent.length === 3) atmo = accent;
      paintNebula(); still();
    },
    // Background: 'stars' (the starfield and nebula) or 'planet' (the same, plus a ringed planet and a moon).
    // My picture: the starfield draws only stars, over the picture layer (#bg-pic)
    setPicture: (on) => { const v = !!on; if (v === picture) return; picture = v; still(); },
    setScene: (v) => { const s = v === 'planet' ? 'planet' : 'stars'; if (s === scene) return; scene = s; paintPlanet(); still(); },
    setStars: (d) => { const v = Math.min(2, Math.max(0, Number(d))); if (!Number.isFinite(v) || v === density) return; density = v; resize(); still(); },
    setVolume: (v) => { volume = Math.min(1, Math.max(0, Number(v) || 0)); },
    setMotion: (on) => { motion = !!on; document.body.classList.toggle('no-motion', !on); last = performance.now(); if (!motion) letGo(); else if (!stepT && focused) stepLoops(); schedule(); still(); },
    setSound: (on) => (soundOn = !!on),
    cue,
    setCues: (c) => { cues = c && typeof c === 'object' ? { ...c } : {}; },
  };
})();
