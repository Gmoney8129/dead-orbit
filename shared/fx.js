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
  // Settings › Style Studio (look-options.js): the stars, shooting stars, clicks and their sounds
  let st = { starCol: 'mix', starShape: 'dot', starMove: 'left', starSpeed: 1, starSize: 1, nebula: 1, comets: 'off', tilt: 'normal', click: 'ring', hoverFx: 'on', clickSnd: 'click', pew: 'laser' };
  const sway = () => (st.tilt === 'off' ? 0 : st.tilt === 'strong' ? 2.6 : 1);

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
      hue: Math.floor(Math.random() * 12), // which of the 12 colours in the palette
    };
  }
  // 12 colours a star can have: mostly white with a few cyan and orange ones, or what Star colours says
  const COLS = {
    mix: ['140,240,255', '140,240,255', '255,200,140', ...Array(9).fill('242,242,242')], white: Array(12).fill('244,246,255'),
    cool: ['120,190,255', '140,240,255', '170,180,255', '200,235,255', ...Array(8).fill('226,240,255')], warm: ['255,150,90', '255,190,110', '255,214,150', '255,170,140', ...Array(8).fill('255,236,214')],
    pastel: ['255,190,220', '190,220,255', '200,255,220', '255,232,180', '220,200,255', '255,205,190', '190,250,250', '255,190,220', '190,220,255', '200,255,220', '255,232,180', '220,200,255'],
    gold: ['255,196,60', '255,220,120', '255,236,170', '240,170,40', '255,246,210', '255,207,74', '255,196,60', '255,220,120', '255,236,170', '240,170,40', '255,246,210', '255,207,74'],
    rainbow: ['255,90,120', '255,140,70', '255,200,70', '240,240,90', '150,240,100', '80,240,170', '70,230,240', '90,180,255', '140,140,255', '190,120,255', '240,110,240', '255,100,180'],
  };
  let pal = COLS.mix, sprites = [];
  const themed = () => { const a = atmo, w = (k) => a.map((v) => Math.round(v + (255 - v) * k)).join(','); return [w(0), w(0), w(0.2), w(0.2), w(0.4), w(0.4), w(0.6), w(0.6), w(0.8), w(0.8), w(0.9), w(1)]; };
  // every shape but a dot is drawn once per colour, then stamped
  function stamp(c) {
    const s = document.createElement('canvas'), n = 32, m = n / 2; s.width = s.height = n; const g = s.getContext('2d'); g.fillStyle = g.strokeStyle = `rgb(${c})`;
    if (st.starShape === 'glint') { for (const [w, h] of [[n, 1.8], [1.8, n]]) { const q = g.createRadialGradient(m, m, 0, m, m, m); q.addColorStop(0, `rgba(${c},1)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(m - w / 2, m - h / 2, w, h); } g.fillStyle = '#fff'; g.beginPath(); g.arc(m, m, 2.6, 0, 7); g.fill(); }
    else if (st.starShape === 'ring') { g.lineWidth = 4; g.beginPath(); g.arc(m, m, 10, 0, 7); g.stroke(); }
    else if (st.starShape === 'plus') { g.fillRect(m - 2, 4, 4, n - 8); g.fillRect(4, m - 2, n - 8, 4); }
    else if (st.starShape === 'snow') { const q = g.createRadialGradient(m, m, 0, m, m, 13); q.addColorStop(0, `rgba(${c},1)`); q.addColorStop(0.5, `rgba(${c},0.7)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(0, 0, n, n); }
    else if (st.starShape === 'diamond') { g.beginPath(); g.moveTo(m, 1); g.lineTo(n - 7, m); g.lineTo(m, n - 1); g.lineTo(7, m); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.moveTo(m, 1); g.lineTo(m + 3, m); g.lineTo(7, m); g.closePath(); g.fill(); }
    else { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 6 : 15; g[i ? 'lineTo' : 'moveTo'](m + Math.cos(a) * r, m + Math.sin(a) * r); } g.closePath(); g.fill(); }
    return s;
  }
  function paintStars() { pal = st.starCol === 'theme' ? themed() : COLS[st.starCol] || COLS.mix; pal.forEach((c, i) => { HUE[i] = `rgb(${c})`; }); sprites = st.starShape === 'dot' || st.starShape === 'pixel' ? [] : pal.map(stamp); }

  // Frame pacing: the stars drift slowly, so 30 redraws a second look the same as
  // 240 on a fast monitor at a fraction of the cost (60 during Launch Mode warp).
  // None at all when the window is hidden, in the background or animations are
  // off. In the background the endless CSS loops freeze too (one-off fade-ins
  // still finish), except in Launch Mode, which people leave on a second screen.
  let raf = 0, lastDraw = 0, focused = document.hasFocus();
  // Between two redraws it sleeps: asking for every frame of a fast monitor costs, also when nothing is drawn.
  const fps = () => (warp > 0.02 || warpTarget > 0 ? (level() === 'low' ? 30 : 60) : level() === 'low' ? 12 : level() === 'medium' ? 20 : 30);
  // While Star Citizen runs (Settings › Performance, on unless switched off) the background stands still.
  const playing = () => !!(window.Perf && Perf.game);
  let nap = 0, asked = 0;
  const wanted = () => !document.hidden && ((motion && focused && !playing()) || warp > 0.01 || warpTarget > 0);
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
    if (stepAt && !stepT) stepLoops(true); // the CSS loops move in the same redraw
    schedule();
  }
  // The endless CSS loops (spinning rings, glows, bobbing planets) would each redraw as often as the
  // monitor can, up to 240 times a second. They are stepped by hand instead, together with the stars so the window
  // is put together once for both: 30 a second on High, 20 on Medium, none on Low or while the game runs, blinking
  // ones 5, glowing edges 10, and only those on screen. Launch Mode runs its own.
  const STEP = { high: 1000 / 30, medium: 1000 / 20, low: 0 };
  const paints = (a) => { try { return a.effect.getKeyframes().some((k) => 'boxShadow' in k || 'filter' in k || 'backgroundPosition' in k || 'textShadow' in k); } catch { return false; } };
  const held = new Set(), shows = new WeakMap(); // the loops held here; whether what they move is on screen
  const eye = window.IntersectionObserver ? new IntersectionObserver((l) => l.forEach((e) => shows.set(e.target, e.isIntersecting)), { rootMargin: '40px' }) : null;
  const jumpy = (a) => { try { return /^steps/.test(a.effect.getTiming().easing) || a.effect.getKeyframes().some((k) => /^steps/.test(k.easing)); } catch { return false; } };
  let stepT = 0, stepAt = 0, sweepAt = 0;
  const letGo = () => { for (const a of held) { try { if (a.playState === 'paused') a.play(); } catch {} } held.clear(); };
  function sweep() {
    for (const a of held) if (a.playState === 'idle' || !a.effect || !a.effect.target || !a.effect.target.isConnected) held.delete(a);
    for (const a of loops()) {
      if (held.has(a) || a.playState !== 'running') continue;
      const el = a.effect.target; a.pause(); a.__slow = jumpy(a) ? 200 : paints(a) ? 100 : 0; a.__at = performance.now(); held.add(a);
      if (eye && el && !shows.has(el)) { shows.set(el, true); eye.observe(el); }
    }
  }
  // inFrame: called by the star redraw. It sleeps by itself only when the stars don't run.
  function stepLoops(inFrame) {
    clearTimeout(stepT); stepT = 0;
    if (document.hidden || !focused || !motion) return;
    const now = performance.now(), gap = playing() ? 0 : STEP[level()];
    if (document.body.classList.contains('launching')) { letGo(); stepT = setTimeout(stepLoops, 1000); return; }
    if (now - sweepAt > 700) { sweepAt = now; sweep(); }
    let any = false;
    if (gap) for (const a of held) {
      const d = now - a.__at; if (d < (a.__slow || gap * 0.7)) { any = true; continue; }
      any = true; if (shows.get(a.effect && a.effect.target) === false) { a.__at = now; continue; }
      a.__at = now; try { a.currentTime = (a.currentTime || 0) + Math.min(d, 250) * (a.playbackRate || 1); } catch {}
    }
    stepAt = now;
    if (inFrame === true || wanted()) return; // the next star redraw calls again
    stepT = any && gap ? setTimeout(() => requestAnimationFrame(() => stepLoops()), Math.max(0, gap - 9)) : setTimeout(stepLoops, 700);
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
  addEventListener('perf-level', () => { resize(); still(); schedule(); if (focused) stepLoops(); });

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
    paintStars();
  }

  // ---- Planet background (Settings → Background → Planet) ----
  // A ringed gas giant rising in the lower right with a small moon, coloured from the
  // theme: its bands from the nebula colours, its atmosphere and rings from the accent.
  // The banded surface is painted once (tiling sideways) and slid slowly to turn it;
  // the light, the night side and the atmosphere sit on top, painted once too.
  let scene = 'stars';
  let scenery = null; // the other backgrounds: scenes.js
  let planet = null;
  let atmo = [0, 229, 255];
  const lift = (c, k) => c.map((v) => Math.min(255, Math.round(v * k)));
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  function paintPlanet() {
    planet = null; scenery = null;
    if (scene === 'stars' || !W || !H) return;
    let cols = custom || NEB[palette] || NEB.Dark;
    if (Math.max(...cols.flat()) < 12) cols = [lift(atmo, 0.3), lift(atmo, 0.2), lift(atmo, 0.25)]; // an all-black theme still gets something to see
    if (scene !== 'planet' && scene !== 'goldplanet') { scenery = window.Scenes ? Scenes.make(scene, { W, H, cols, accent: atmo, bg, low: level() === 'low', rnd: mulberry(cols[0][0] * 71 + cols[2][2] * 13 + scene.length * 997) }) : null; return; }
    const was = atmo; if (scene === 'goldplanet') { cols = [[150, 100, 26], [110, 70, 18], [170, 124, 50]]; atmo = [255, 207, 74]; }
    try { planetIn(cols); } finally { atmo = was; }
  }
  function planetIn(cols) {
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
    const cx = W * 0.8 - (eased.x - 0.5) * 22 * sway(), cy = H * 0.98 - (eased.y - 0.5) * 16 * sway();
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
    if (nebula && !picture && st.nebula > 0) {
      const t = now / 1000;
      const ox = -W * 0.1 + Math.sin(t * 0.02) * W * 0.04 - (eased.x - 0.5) * 30 * sway();
      const oy = -H * 0.1 + Math.cos(t * 0.017) * H * 0.04 - (eased.y - 0.5) * 30 * sway();
      ctx.globalAlpha = Math.min(1, st.nebula) * (1 - warp * 0.5);
      ctx.drawImage(nebula, ox, oy);
      if (st.nebula > 1) { ctx.globalAlpha = (st.nebula - 1) * (1 - warp * 0.5); ctx.drawImage(nebula, ox, oy); }
      ctx.globalAlpha = 1;
    }
    // the galaxy, black hole and so on are behind the stars; the planet (below) is in front of them
    if (scenery && !picture && warp < 0.7) { ctx.save(); ctx.globalAlpha = 1 - warp * 1.4; if (ctx.globalAlpha > 0.02) scenery.draw(ctx, motion ? now / 1000 : 20, (eased.x - 0.5) * sway(), (eased.y - 0.5) * sway()); ctx.restore(); }

    const cx = W / 2, cy = H / 2;
    const speed = motion ? 1 : 0, go = st.starMove === 'still' ? 0 : st.starSpeed * speed, mv = st.starMove, turn = go * dt * 0.01, tc = Math.cos(turn), ts = Math.sin(turn), sx = (eased.x - 0.5) * 40 * sway(), sy = (eased.y - 0.5) * 40 * sway(), stamped = sprites.length > 0;
    for (const s of stars) {
      // Gentle drift, faster for nearer layers.
      if (warp <= 0.02 && go) {
        const v = 6 * s.z * dt * go;
        if (mv === 'left') s.x -= v; else if (mv === 'right') s.x += v; else if (mv === 'up') s.y -= v; else if (mv === 'down') { s.y += v; if (st.starShape === 'snow') s.x += Math.sin(s.tw) * v * 0.4; }
        else if (mv === 'out') { const k = dt * go * 0.035 * s.z; s.x += (s.x - cx) * k; s.y += (s.y - cy) * k; if (Math.abs(s.x - cx) > cx + 8 || Math.abs(s.y - cy) > cy + 8) { s.x = cx + (Math.random() - 0.5) * W * 0.9; s.y = cy + (Math.random() - 0.5) * H * 0.9; s.born = 0; } if (s.born < 1) s.born = Math.min(1, s.born + dt * 0.7); }
        else if (mv === 'spin') { const dx = s.x - cx, dy = s.y - cy, k = s.z; const c = 1 - (1 - tc) * k, q = ts * k; s.x = cx + dx * c - dy * q; s.y = cy + dx * q + dy * c; }
      }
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
      if (mv === 'left' && s.x < -5) { s.x = W + 5; s.y = Math.random() * H; }
      else if (mv === 'right' && s.x > W + 5) { s.x = -5; s.y = Math.random() * H; }
      else if (mv === 'up' && s.y < -5) { s.y = H + 5; s.x = Math.random() * W; }
      else if (mv === 'down' && s.y > H + 5) { s.y = -5; s.x = Math.random() * W; }
      const px = s.x - sx * s.z, py = s.y - sy * s.z, sr = s.r * st.starSize;
      const a = (motion ? 0.45 + 0.55 * Math.abs(Math.sin(s.tw)) : 0.8) * (mv === 'out' && s.born < 1 ? s.born : 1);
      // One colour per hue and alpha via globalAlpha: no new strings per star.
      ctx.globalAlpha = a;
      if (stamped) { const w = sr * (st.starShape === 'glint' ? 9 : 5.2); ctx.drawImage(sprites[s.hue], px - w / 2, py - w / 2, w, w); continue; }
      ctx.fillStyle = HUE[s.hue];
      if (sr < 1.1 || st.starShape === 'pixel') { const w = st.starShape === 'pixel' ? Math.max(1.5, Math.round(sr * 1.8)) : sr; ctx.fillRect(px - w, py - w, w * 2, w * 2); continue; }
      ctx.beginPath();
      ctx.arc(px, py, sr, 0, Math.PI * 2);
      ctx.fill();
      if (sr > 1.5 && a > 0.92) {
        ctx.globalAlpha = 0.15;
        ctx.beginPath();
        ctx.arc(px, py, sr * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    if (planet && !picture) drawPlanet(now);
    if (st.comets !== 'off' && motion && warp < 0.02) drawComets(dt);
  }
  const HUE = [];

  // ---- Shooting stars (Settings › Style Studio › Space) ----
  const comets = []; let nextComet = 2;
  function drawComets(dt) {
    const many = st.comets === 'many', low = level() === 'low';
    if ((nextComet -= dt) <= 0) {
      nextComet = (many ? 0.7 + Math.random() * 1.8 : 4 + Math.random() * 8) * (low ? 2 : 1);
      const a = Math.PI * (0.12 + Math.random() * 0.22), right = Math.random() < 0.5;
      comets.push({ x: Math.random() * W, y: -20 + Math.random() * H * 0.45, vx: Math.cos(a) * (right ? 1 : -1), vy: Math.sin(a), v: 420 + Math.random() * 520, len: 90 + Math.random() * 190, t: 0, life: 0.8 + Math.random() * 0.8, w: 1 + Math.random() * 1.5, hue: Math.floor(Math.random() * 12) });
    }
    ctx.lineCap = 'round';
    for (const c of comets) {
      c.t += dt; c.x += c.vx * c.v * dt; c.y += c.vy * c.v * dt;
      const al = Math.sin(Math.min(1, c.t / c.life) * Math.PI), x1 = c.x - c.vx * c.len, y1 = c.y - c.vy * c.len, g = ctx.createLinearGradient(c.x, c.y, x1, y1);
      const col = st.comets === 'gold' ? '255,207,74' : COLS.rainbow[c.hue], col2 = COLS.rainbow[(c.hue + 4) % 12];
      if (st.comets === 'gold') { g.addColorStop(0, `rgba(255,250,225,${al})`); g.addColorStop(0.25, `rgba(${col},${al * 0.8})`); g.addColorStop(1, 'rgba(255,140,20,0)'); }
      else if (st.comets === 'rainbow') { g.addColorStop(0, `rgba(255,255,255,${al})`); g.addColorStop(0.2, `rgba(${col},${al * 0.9})`); g.addColorStop(0.6, `rgba(${col2},${al * 0.6})`); g.addColorStop(1, `rgba(${col2},0)`); }
      else { g.addColorStop(0, `rgba(255,255,255,${al})`); g.addColorStop(0.3, `rgba(${atmo.join(',')},${al * 0.5})`); g.addColorStop(1, `rgba(${atmo.join(',')},0)`); }
      ctx.strokeStyle = g; ctx.lineWidth = c.w * (st.comets === 'gold' || st.comets === 'rainbow' ? 1.7 : 1); ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(x1, y1); ctx.stroke();
    }
    for (let i = comets.length - 1; i >= 0; i--) if (comets[i].t >= comets[i].life) comets.splice(i, 1);
  }

  const colour = (s, a) => `rgba(${pal[s.hue] || pal[0]},${a})`;

  // ---- Cursor star particles over interactive elements, click pulse ----
  const layer = document.getElementById('fx-layer');
  let lastSpark = 0;
  addEventListener('mousemove', (e) => {
    mouse.x = e.clientX / W; mouse.y = e.clientY / H;
    if (!motion || level() === 'low') return;
    const now = performance.now();
    if (st.hoverFx === 'off' || now - lastSpark < (st.hoverFx === 'more' ? 24 : 55)) return;
    if (!e.target.closest('button, .hsel-opt, .card, .day, .crew-card, .rail-btn, .crew-badge, label')) return;
    lastSpark = now;
    spark(e.clientX, e.clientY, st.hoverFx === 'more' ? 2 : 1);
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
    clickFx(e.clientX, e.clientY);
    if (motion && st.click !== 'none' && t.matches('.btn-ghost, .btn-primary')) spark(e.clientX, e.clientY, 5, 30);
    // With the starship cursor every click already plays its laser.
    if (!document.body.classList.contains('ship-cursor')) sound(t.matches('.btn-primary') ? 'confirm' : 'click');
  });

  // What a click looks like (Settings › Style Studio › Mouse): one shape that opens up, or bits that fly
  const BITS = { spark: 12, bubble: 9, pixel: 12, coins: 10, confetti: 22, starburst: 16 };
  const HUES = ['#ff5a78', '#ff9f2e', '#ffe84a', '#46ff8e', '#2ee6ff', '#8a93ff', '#e06bff'];
  function clickFx(x, y) {
    const k = st.click; if (k === 'none') return;
    const add = (cls, life, set) => { const i = document.createElement('i'); i.className = cls; i.style.left = x + 'px'; i.style.top = y + 'px'; if (set) for (const p in set) i.style.setProperty(p, set[p]); layer.appendChild(i); setTimeout(() => i.remove(), life); };
    if (!BITS[k] || !motion) { add('ripple' + (k !== 'ring' && !BITS[k] ? ' rp-' + k : ''), 600); if (k === 'shock' && motion) add('ripple rp-shock two', 800); return; }
    if (k === 'starburst') add('ripple rp-flash', 600);
    const n = level() === 'low' ? Math.ceil(BITS[k] / 3) : BITS[k];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5, r = (k === 'starburst' ? 60 : 34) * (0.6 + Math.random() * 0.8);
      add('cbit cb-' + k, 1000, { '--dx': (Math.cos(a) * r).toFixed(1) + 'px', '--dy': (Math.sin(a) * r).toFixed(1) + 'px', '--rot': Math.round(Math.random() * 720 - 360) + 'deg', '--a': (a * 57.3).toFixed(0) + 'deg', ...(k === 'confetti' ? { '--c': HUES[i % 7] } : {}) });
    }
  }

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
    sonar: () => { tone(620, 600, 0.09, 1.3, 'sine'); tone(620, 600, 0.03, 1.1, 'sine', 0.5); },
    bell: () => { for (const [f, v, d] of [[523, 0.07, 1.4], [1046, 0.045, 1.1], [1568, 0.025, 0.8], [2637, 0.012, 0.5]]) tone(f, f, v, d, 'sine'); },
    rise: () => { [440, 554, 659, 880].forEach((f, i) => tone(f, f, 0.06, 0.16, 'triangle', i * 0.09)); },
    fall: () => { [880, 659, 554, 440].forEach((f, i) => tone(f, f, 0.06, 0.16, 'triangle', i * 0.09)); },
    pulse: () => { for (let i = 0; i < 4; i++) tone(180, 90, 0.12, 0.14, 'square', i * 0.2); },
    warble: () => { for (let i = 0; i < 6; i++) tone(i % 2 ? 1180 : 900, i % 2 ? 1180 : 900, 0.05, 0.07, 'square', i * 0.075); },
    // what a click can sound like, and the laser (Settings › Style Studio)
    'click-soft': () => tone(700, 560, 0.03, 0.06, 'sine'), 'click-deep': () => tone(260, 140, 0.07, 0.08, 'sine'), 'click-retro': () => { tone(660, 660, 0.03, 0.03, 'square'); tone(990, 990, 0.03, 0.04, 'square', 0.035); },
    'click-glass': () => { tone(2400, 2380, 0.03, 0.26, 'sine'); tone(3600, 3580, 0.012, 0.2, 'sine'); }, 'click-typer': () => { tone(3200, 900, 0.05, 0.018, 'square'); tone(420, 200, 0.05, 0.035, 'triangle', 0.012); },
    'pew-deep': () => tone(620, 70, 0.07, 0.2, 'sawtooth'), 'pew-soft': () => tone(1200, 420, 0.03, 0.12, 'sine'), 'pew-retro': () => { tone(1900, 300, 0.035, 0.1, 'square'); }, 'pew-zap': () => { tone(2800, 180, 0.03, 0.07, 'sawtooth'); tone(3400, 500, 0.02, 0.06, 'square', 0.03); },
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
    if (kind === 'laser' && st.pew !== 'laser') { if (st.pew === 'off') return; kind = 'pew-' + st.pew; }
    if (kind === 'click' && st.clickSnd !== 'click') { if (st.clickSnd === 'off') return; kind = 'click-' + st.clickSnd; }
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
  // the big scenes are painted again once the window has stopped changing size
  let sceneT = 0;
  addEventListener('resize', () => { const s = scene; if (scenery) { scene = 'stars'; clearTimeout(sceneT); sceneT = setTimeout(() => { if (scene === 'stars') scene = s; paintPlanet(); still(); }, 200); } resize(); still(); });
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
    // The others are drawn by scenes.js.
    setScene: (v) => { const s = v === 'planet' || v === 'goldplanet' || (window.Scenes && Scenes.names.includes(v)) ? v : 'stars'; if (s === scene) return; scene = s; paintPlanet(); still(); },
    // Settings › Style Studio: { starCol, starShape, ... }, every one filled in (app.js)
    setStyle: (o) => { const was = JSON.stringify(st); st = { ...st, ...o }; if (JSON.stringify(st) === was) return; if (st.comets === 'off') comets.length = 0; paintStars(); still(); schedule(); },
    clickFx, // a try-out for Settings
    setStars: (d) => { const v = Math.min(2, Math.max(0, Number(d))); if (!Number.isFinite(v) || v === density) return; density = v; resize(); still(); },
    setVolume: (v) => { volume = Math.min(1, Math.max(0, Number(v) || 0)); },
    setMotion: (on) => { motion = !!on; document.body.classList.toggle('no-motion', !on); last = performance.now(); if (!motion) letGo(); else if (!stepT && focused) stepLoops(); schedule(); still(); },
    setSound: (on) => (soundOn = !!on),
    cue,
    setCues: (c) => { cues = c && typeof c === 'object' ? { ...c } : {}; },
  };
})();
