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
  let motion = true;
  let last = performance.now();

  const NEB = {
    Dark: [[58, 31, 93], [10, 30, 74], [0, 70, 110]],
    Nebula: [[120, 50, 170], [58, 31, 93], [30, 60, 160]],
    Eclipse: [[90, 40, 10], [40, 20, 30], [20, 20, 30]],
  };

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Capped so very wide screens don't draw thousands of stars.
    const n = Math.min(700, Math.round((W * H) / 3200));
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
  const fps = () => (warp > 0.02 || warpTarget > 0 ? 60 : 30);
  function schedule() {
    if (!raf && !document.hidden && ((motion && focused) || warp > 0.01 || warpTarget > 0)) raf = requestAnimationFrame(loop);
  }
  function loop(now) {
    raf = 0;
    if (now - lastDraw >= 1000 / fps() - 2) { lastDraw = now; frame(now); }
    schedule();
  }
  let idleTimer = 0;
  const loops = () => document.getAnimations().filter((a) => a.effect && a.effect.getTiming().iterations === Infinity);
  function freeze() {
    if (document.body.classList.contains('launching')) return;
    loops().forEach((a) => { if (a.playState === 'running') { a.pause(); a.__idle = true; } });
  }
  function idle(on) {
    clearInterval(idleTimer);
    if (on) { freeze(); idleTimer = setInterval(freeze, 2000); } // catches loops on screens drawn while idle
    else document.getAnimations().forEach((a) => { if (a.__idle) { a.__idle = false; a.play(); } });
  }
  addEventListener('focus', () => { focused = true; idle(false); last = performance.now(); schedule(); });
  addEventListener('blur', () => { focused = false; idle(true); });
  if (!focused) idle(true);
  document.addEventListener('visibilitychange', () => { last = performance.now(); schedule(); });

  // Nebula clouds are drawn once to an offscreen canvas and drifted slowly.
  function paintNebula() {
    const off = document.createElement('canvas');
    off.width = Math.ceil(W * 1.2); off.height = Math.ceil(H * 1.2);
    const g = off.getContext('2d');
    const cols = NEB[palette] || NEB.Dark;
    const rnd = mulberry(palette.length * 977);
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

    ctx.fillStyle = '#05060a';
    ctx.fillRect(0, 0, W, H);
    if (nebula) {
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
    if (!motion) return;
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
    const t = e.target.closest('button, .day, .card, .crew-card, .hsel-opt');
    if (!t || t.disabled) return;
    const r = document.createElement('i');
    r.className = 'ripple';
    r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px';
    layer.appendChild(r);
    setTimeout(() => r.remove(), 600);
    if (motion && t.matches('.btn-ghost, .btn-primary')) spark(e.clientX, e.clientY, 5, 30);
    sound(t.matches('.btn-primary') ? 'confirm' : 'click');
  });

  // ---- Sound cues (synthesized, no audio files) ----
  let audio = null;
  let soundOn = true;
  function sound(kind) {
    if (!soundOn) return;
    try {
      audio = audio || new AudioContext();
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
      }[kind] || [1000, 1000, 0.03, 0.05, 'sine'];
      const [f0, f1, vol, dur, type] = spec;
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.start(t); o.stop(t + dur + 0.02);
      if (kind === 'alert') {
        const o2 = audio.createOscillator(), g2 = audio.createGain();
        o2.connect(g2); g2.connect(audio.destination);
        o2.type = 'square'; o2.frequency.setValueAtTime(880, t + 0.22);
        g2.gain.setValueAtTime(0.0001, t); g2.gain.setValueAtTime(0.1, t + 0.22); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
        o2.start(t); o2.stop(t + 0.5);
      }
    } catch {}
  }

  // Without motion the field is drawn once (and again on resize or theme change).
  const still = () => { if (!motion && warp <= 0.01) frame(performance.now()); };
  addEventListener('resize', () => { resize(); still(); });
  resize();
  frame(performance.now());
  schedule();

  return {
    spark,
    sound,
    setWarp: (v) => { warpTarget = v; schedule(); },
    setTheme: (t) => { palette = NEB[t] ? t : 'Dark'; paintNebula(); still(); },
    setMotion: (on) => { motion = !!on; document.body.classList.toggle('no-motion', !on); last = performance.now(); schedule(); still(); },
    setSound: (on) => (soundOn = !!on),
  };
})();
