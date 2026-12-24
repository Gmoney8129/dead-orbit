// The big things in the background (Settings › Background): galaxy, black hole, twin suns, asteroid
// belt, aurora, ring station, moons, neon horizon, deep nebula, and for donors a wormhole, a
// supernova, the phoenix nebula and a golden galaxy. Each one is painted once onto its own small
// canvases in the theme's colours; fx.js then only moves those, 30 times a second (12 on Low).
// Scenes.make(name, env) -> { draw(ctx, t, ex, ey) }: t = seconds (it stands still with Animations
// off), ex/ey = how far the mouse is from the middle (-0.5..0.5).
window.Scenes = (() => {
  'use strict';
  const TAU = Math.PI * 2;
  const lift = (c, k) => c.map((v) => Math.min(255, Math.max(0, Math.round(v * k))));
  const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return [c, c.getContext('2d')]; };
  const glow = (g, x, y, r, c, a, mid = 0.35) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, rgba(c, a)); q.addColorStop(0.4, rgba(c, a * mid)); q.addColorStop(1, rgba(c, 0)); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
  const vivid = (c) => { const m = Math.max(...c, 1); return c.map((v) => Math.round((v / m) * 255)); }; // the same hue at full strength

  // a round body with light from the upper left, a dark side and a thin atmosphere
  function ball(r, body, air, rnd, craters = 0) {
    const s = Math.ceil(r * 2.6), m = s / 2, [c, g] = sheet(s, s);
    const h = g.createRadialGradient(m, m, r * 0.94, m, m, r * 1.22); h.addColorStop(0, rgba(air, 0.4)); h.addColorStop(1, rgba(air, 0));
    g.fillStyle = h; g.fillRect(0, 0, s, s);
    g.save(); g.beginPath(); g.arc(m, m, r, 0, TAU); g.clip();
    const b = g.createRadialGradient(m - r * 0.45, m - r * 0.45, r * 0.05, m, m, r * 1.05);
    b.addColorStop(0, rgba(lift(body, 1.7), 1)); b.addColorStop(0.55, rgba(body, 1)); b.addColorStop(1, rgba(lift(body, 0.28), 1));
    g.fillStyle = b; g.fillRect(0, 0, s, s);
    for (let i = 0; i < craters; i++) {
      const a = rnd() * TAU, d = Math.sqrt(rnd()) * r * 0.92, cr = r * (0.03 + rnd() * 0.12), x = m + Math.cos(a) * d, y = m + Math.sin(a) * d;
      g.fillStyle = `rgba(0,0,0,${0.12 + rnd() * 0.16})`; g.beginPath(); g.arc(x, y, cr, 0, TAU); g.fill();
      g.strokeStyle = rgba(lift(body, 1.9), 0.2); g.lineWidth = Math.max(0.6, cr * 0.14); g.beginPath(); g.arc(x, y, cr, 0.3, 2.4); g.stroke();
    }
    const n = g.createLinearGradient(m - r * 0.6, m - r * 0.6, m + r * 0.8, m + r * 0.8); n.addColorStop(0.35, 'rgba(0,0,0,0)'); n.addColorStop(1, 'rgba(0,0,0,0.9)');
    g.fillStyle = n; g.fillRect(0, 0, s, s);
    g.restore();
    return { c, s };
  }

  // a two-armed spiral seen from above; the caller squashes it into a tilted disc
  function spiral(size, arms, core, rnd, dust) {
    const [c, g] = sheet(size, size), m = size / 2, R = m * 0.96;
    g.globalCompositeOperation = 'lighter';
    glow(g, m, m, R, arms[0], 0.2, 0.5); glow(g, m, m, R * 0.6, arms[1], 0.25, 0.5);
    for (let k = 0; k < dust; k++) {
      const f = Math.pow(rnd(), 0.62), arm = k % 2 ? Math.PI : 0, a = arm + f * 5.4 + (rnd() + rnd() + rnd() - 1.5) * (0.62 - f * 0.22), d = f * R;
      const col = mix(arms[k % arms.length], core, Math.max(0, 0.75 - f * 1.4)), r = 0.5 + rnd() * rnd() * 1.9;
      g.fillStyle = rgba(col, 0.16 + rnd() * 0.5 * (1 - f * 0.55)); g.fillRect(m + Math.cos(a) * d - r / 2, m + Math.sin(a) * d - r / 2, r, r);
    }
    for (let k = 0; k < 46; k++) { // glowing clouds along the arms
      const f = 0.14 + rnd() * 0.8, a = (k % 2 ? Math.PI : 0) + f * 5.4 + (rnd() - 0.5) * 0.3; glow(g, m + Math.cos(a) * f * R, m + Math.sin(a) * f * R, R * (0.05 + rnd() * 0.12), vivid(arms[k % arms.length]), 0.05 + rnd() * 0.09);
    }
    glow(g, m, m, R * 0.34, core, 0.85, 0.3); glow(g, m, m, R * 0.1, [255, 255, 255], 0.9, 0.4);
    return c;
  }
  function galaxy(e, arms, core, k = 1) {
    const size = Math.min(1500, Math.max(e.W, e.H) * 0.95), c = spiral(size, arms, core, e.rnd, e.low ? 5000 : 15000), s = size * k;
    return { draw(ctx, t, ex, ey) {
      ctx.save(); ctx.translate(e.W * 0.68 - ex * 26, e.H * 0.42 - ey * 18); ctx.rotate(-0.42); ctx.scale(1, 0.42); ctx.rotate(t * 0.012);
      ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(c, -s / 2, -s / 2, s, s); ctx.restore();
    } };
  }

  const MAKE = {
    galaxy: (e) => galaxy(e, [lift(e.cols[0], 1.8), lift(e.cols[2], 2), mix(e.accent, e.cols[1], 0.45)], mix([255, 240, 214], e.accent, 0.2)),
    goldgalaxy: (e) => {
      const g = galaxy(e, [[255, 176, 46], [255, 220, 120], [210, 110, 24]], [255, 246, 214], 1.12), sp = [...Array(26)].map(() => [e.rnd() * e.W, e.rnd() * e.H, e.rnd() * 6, 3 + e.rnd() * 6]);
      return { draw(ctx, t, ex, ey) {
        g.draw(ctx, t * 1.4, ex, ey); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgb(255,226,140)'; // gold glints
        for (const [x, y, p, r] of sp) { const a = Math.pow(Math.max(0, Math.sin(t * 0.7 + p)), 6); if (a < 0.04) continue; ctx.globalAlpha = a; const q = x - ex * 30, w = y - ey * 24; ctx.fillRect(q - r * 1.6, w - 0.6, r * 3.2, 1.2); ctx.fillRect(q - 0.6, w - r * 1.6, 1.2, r * 3.2); }
        ctx.restore();
      } };
    },

    blackhole(e) {
      const R = Math.min(e.W, e.H) * 0.15, S = Math.ceil(R * 8), [disc, g] = sheet(S, S), m = S / 2, hot = [255, 244, 224], a1 = vivid(e.accent), a2 = vivid(lift(e.cols[0], 2));
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < (e.low ? 260 : 700); i++) { // the disc: thin arcs, hotter inside
        const f = Math.pow(e.rnd(), 1.5), r = R * (1.42 + f * 2.35), a = e.rnd() * TAU, len = 0.3 + e.rnd() * 1.6;
        g.strokeStyle = rgba(f < 0.22 ? mix(hot, a1, f * 3) : mix(a1, a2, Math.min(1, f * 1.2)), (0.05 + e.rnd() * 0.24) * (1.1 - f)); g.lineWidth = 0.6 + e.rnd() * R * 0.035;
        g.beginPath(); g.arc(m, m, r, a, a + len); g.stroke();
      }
      const [ring, q] = sheet(S, S); // light bent over the top and under the hole, and the bright edge
      q.globalCompositeOperation = 'lighter';
      for (const [rr, w, al] of [[1.36, 0.2, 0.1], [1.26, 0.11, 0.24], [1.17, 0.05, 0.6], [1.1, 0.022, 0.95]]) { q.strokeStyle = rgba(mix(hot, a1, al < 0.5 ? 0.7 : 0.15), al); q.lineWidth = R * w; q.beginPath(); q.arc(m, m, R * rr, 0, TAU); q.stroke(); }
      const [halo, w] = sheet(S, S); glow(w, m, m, m, a1, 0.24);
      return { draw(ctx, t, ex, ey) {
        ctx.save(); ctx.translate(e.W * 0.72 - ex * 24, e.H * 0.42 - ey * 18); ctx.drawImage(halo, -m, -m); ctx.rotate(-0.24);
        const half = (front) => { ctx.save(); ctx.beginPath(); ctx.rect(-m, front ? 0 : -m, S, m); ctx.clip(); ctx.scale(1, 0.24); ctx.rotate(t * 0.09); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(disc, -m, -m); ctx.restore(); };
        half(false);
        ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(0, 0, R * 1.1, 0, TAU); ctx.fill();
        ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(ring, -m, -m); ctx.globalCompositeOperation = 'source-over';
        half(true); ctx.restore();
      } };
    },

    suns(e) {
      const big = Math.min(e.W, e.H) * 0.16, make = (r, col) => {
        const S = Math.ceil(r * 8), [c, g] = sheet(S, S), m = S / 2; g.globalCompositeOperation = 'lighter';
        glow(g, m, m, m, col, 0.42, 0.28); glow(g, m, m, r * 2, col, 0.6, 0.5);
        g.save(); g.translate(m, m); for (let i = 0; i < 40; i++) { g.rotate(e.rnd() * 0.5 + 0.05); const l = r * (1.5 + e.rnd() * 2), q = g.createLinearGradient(0, 0, l, 0); q.addColorStop(0, rgba(col, 0.13)); q.addColorStop(1, rgba(col, 0)); g.fillStyle = q; g.beginPath(); g.moveTo(0, -r * 0.1); g.lineTo(l, 0); g.lineTo(0, r * 0.1); g.fill(); } g.restore();
        const q = g.createRadialGradient(m, m, 0, m, m, r); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.6, rgba(mix([255, 255, 255], col, 0.45), 0.95)); q.addColorStop(0.86, rgba(col, 0.75)); q.addColorStop(1, rgba(col, 0.3));
        g.fillStyle = q; g.beginPath(); g.arc(m, m, r, 0, TAU); g.fill(); return { c, S };
      };
      const a = make(big, mix(vivid(e.accent), [255, 236, 200], 0.35)), b = make(big * 0.46, mix(vivid(lift(e.cols[0], 2)), [255, 210, 190], 0.25));
      return { draw(ctx, t, ex, ey) {
        const cx = e.W * 0.76 - ex * 22, cy = e.H * 0.34 - ey * 16, an = 0.6 + t * 0.035, dx = Math.cos(an) * big * 2.5, dy = Math.sin(an) * big * 0.7, far = Math.sin(an) < 0;
        const one = (o, x, y, spin) => { ctx.save(); ctx.translate(x, y); ctx.rotate(spin); ctx.drawImage(o.c, -o.S / 2, -o.S / 2); ctx.restore(); };
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.72;
        if (far) { one(b, cx + dx, cy + dy, -t * 0.03); one(a, cx, cy, t * 0.015); } else { one(a, cx, cy, t * 0.015); one(b, cx + dx, cy + dy, -t * 0.03); }
        ctx.restore();
      } };
    },

    asteroids(e) {
      const tint = mix([120, 112, 108], lift(e.cols[0], 1.6), 0.35), rocks = [...Array(9)].map(() => {
        const r = 46, [c, g] = sheet(r * 2.4, r * 2.4), m = r * 1.2, n = 11 + Math.floor(e.rnd() * 5), pts = [...Array(n)].map((_, i) => { const a = (i / n) * TAU, d = r * (0.68 + e.rnd() * 0.36); return [m + Math.cos(a) * d, m + Math.sin(a) * d * 0.86]; });
        const path = () => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); };
        path(); g.save(); g.clip(); const q = g.createLinearGradient(m - r, m - r, m + r, m + r); q.addColorStop(0, rgba(lift(tint, 1.35), 1)); q.addColorStop(0.5, rgba(lift(tint, 0.7), 1)); q.addColorStop(1, rgba(lift(tint, 0.16), 1)); g.fillStyle = q; g.fillRect(0, 0, c.width, c.height);
        for (let i = 0; i < 9; i++) { const x = m + (e.rnd() - 0.5) * r * 1.5, y = m + (e.rnd() - 0.5) * r * 1.5, k = r * (0.06 + e.rnd() * 0.17); g.fillStyle = 'rgba(0,0,0,0.26)'; g.beginPath(); g.arc(x, y, k, 0, TAU); g.fill(); g.strokeStyle = rgba(lift(tint, 1.7), 0.28); g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, k, 0.2, 2.2); g.stroke(); }
        g.restore(); path(); g.strokeStyle = rgba(vivid(e.accent), 0.22); g.lineWidth = 1.2; g.stroke(); return c;
      });
      const N = e.low ? 34 : 80, L = Math.hypot(e.W, e.H) + 260, all = [...Array(N)].map((_, i) => { const z = Math.pow(e.rnd(), 2.2); return { p: e.rnd(), off: (e.rnd() + e.rnd() - 1) * (0.42 - z * 0.05), z, k: 0.05 + z * 1.15, sp: (e.rnd() - 0.5) * 0.3, a0: e.rnd() * TAU, img: rocks[i % rocks.length] }; }).sort((a, b) => a.z - b.z);
      const [haze, h] = sheet(L / 2, e.H * 0.5); for (let i = 0; i < 26; i++) glow(h, e.rnd() * haze.width, haze.height * (0.5 + (e.rnd() - 0.5) * 0.34), haze.height * (0.2 + e.rnd() * 0.3), tint, 0.09);
      return { draw(ctx, t, ex, ey) {
        ctx.save(); ctx.translate(e.W * 0.5, e.H * 0.6); ctx.rotate(-0.3); ctx.drawImage(haze, -L / 2, -e.H * 0.5, L, e.H);
        for (const r of all) {
          const x = (((r.p + t * (0.0009 + r.z * 0.0042)) % 1) - 0.5) * L - ex * 60 * r.z, y = r.off * e.H - ey * 40 * r.z, w = r.img.width * r.k;
          ctx.save(); ctx.translate(x, y); ctx.rotate(r.a0 + t * r.sp); ctx.globalAlpha = 0.5 + r.z * 0.5; ctx.drawImage(r.img, -w / 2, -w / 2, w, w); ctx.restore();
        }
        ctx.restore();
      } };
    },

    aurora(e) {
      const tones = [vivid(e.accent), vivid(lift(e.cols[0], 2)), vivid(lift(e.cols[2], 2))], w = 900, h = 420;
      const curtains = tones.map((col, k) => {
        const [c, g] = sheet(w, h); g.globalCompositeOperation = 'lighter';
        for (let x = 0; x < w; x += 2) { // rays hanging from a wavy hem; the wave repeats, so it tiles
          const u = (x / w) * TAU, hem = h * (0.66 + 0.12 * Math.sin(u + k) + 0.06 * Math.sin(u * 3 + k * 2)), len = h * (0.34 + 0.16 * Math.sin(u * 2 + k * 1.7) + 0.12 * Math.sin(u * 7 + k)), a = 0.13 + 0.09 * Math.sin(u * 5 + k * 3) + 0.05 * Math.sin(u * 17);
          const q = g.createLinearGradient(0, hem - len, 0, hem + h * 0.07); q.addColorStop(0, rgba(col, 0)); q.addColorStop(0.72, rgba(col, a)); q.addColorStop(0.9, rgba(mix(col, [255, 255, 255], 0.35), a * 1.5)); q.addColorStop(1, rgba(col, 0)); g.fillStyle = q; g.fillRect(x, 0, 3, h);
        }
        return c;
      });
      return { draw(ctx, t, ex, ey) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; const H = e.H * 0.92, W = Math.max(e.W, 1200) * 1.1;
        curtains.forEach((c, k) => { const o = ((t * (4 + k * 3) * (k % 2 ? -1 : 1) + k * 310) % W + W) % W, y = -e.H * 0.14 + k * e.H * 0.07 - ey * 14 + Math.sin(t * 0.13 + k) * e.H * 0.02; ctx.globalAlpha = 0.75 + 0.25 * Math.sin(t * 0.21 + k * 2); ctx.drawImage(c, o - W - ex * 20, y, W + 1, H); ctx.drawImage(c, o - ex * 20, y, W + 1, H); });
        ctx.restore();
      } };
    },

    station(e) {
      const R = Math.min(e.W, e.H) * 0.3, S = Math.ceil(R * 2.5), [wheel, g] = sheet(S, S), m = S / 2, steel = mix([96, 106, 122], lift(e.cols[1], 1.6), 0.25), lamp = vivid(e.accent);
      const band = (r, w, c, a = 1) => { g.strokeStyle = rgba(c, a); g.lineWidth = w; g.beginPath(); g.arc(m, m, r, 0, TAU); g.stroke(); };
      band(R, R * 0.17, lift(steel, 0.42)); band(R, R * 0.12, lift(steel, 0.62)); band(R * 1.07, R * 0.012, lift(steel, 1.5)); band(R * 0.925, R * 0.01, lift(steel, 1.2)); band(R * 0.52, R * 0.05, lift(steel, 0.5)); band(R * 0.52, R * 0.012, lift(steel, 1.2));
      for (let i = 0; i < 36; i++) { g.save(); g.translate(m, m); g.rotate((i / 36) * TAU); g.fillStyle = rgba(lift(steel, i % 3 ? 0.3 : 0.9), 1); g.fillRect(R * 0.93, -R * 0.006, R * 0.14, R * 0.012); g.restore(); }
      for (let i = 0; i < 6; i++) { g.save(); g.translate(m, m); g.rotate((i / 6) * TAU); g.fillStyle = rgba(lift(steel, 0.52), 1); g.fillRect(R * 0.12, -R * 0.034, R * 0.82, R * 0.068); g.fillStyle = rgba(lift(steel, 1.2), 0.8); g.fillRect(R * 0.12, -R * 0.034, R * 0.82, R * 0.008); g.restore(); }
      for (let i = 0; i < 220; i++) { const a = e.rnd() * TAU, r = R * (0.955 + e.rnd() * 0.09); if (e.rnd() < 0.3) continue; g.fillStyle = rgba(e.rnd() < 0.24 ? lamp : [255, 226, 168], 0.5 + e.rnd() * 0.5); g.fillRect(m + Math.cos(a) * r, m + Math.sin(a) * r, 1.6, 1.6); }
      const hub = g.createRadialGradient(m - R * 0.05, m - R * 0.05, 0, m, m, R * 0.18); hub.addColorStop(0, rgba(lift(steel, 1.6), 1)); hub.addColorStop(1, rgba(lift(steel, 0.3), 1)); g.fillStyle = hub; g.beginPath(); g.arc(m, m, R * 0.18, 0, TAU); g.fill();
      g.globalCompositeOperation = 'lighter'; glow(g, m, m, R * 0.34, lamp, 0.6);
      const [night, n] = sheet(S, S); const q = n.createLinearGradient(0, 0, S, S); q.addColorStop(0.3, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,0.72)'); n.fillStyle = q; n.beginPath(); n.arc(m, m, R * 1.09, 0, TAU); n.arc(m, m, R * 0.91, 0, TAU, true); n.fill();
      const world = ball(Math.max(e.W, e.H) * 0.3, lift(e.cols[1], 1.5), lamp, e.rnd);
      return { draw(ctx, t, ex, ey) {
        ctx.drawImage(world.c, e.W * 0.92 - world.s / 2 - ex * 10, e.H * 1.12 - world.s / 2 - ey * 8);
        ctx.save(); ctx.translate(e.W * 0.72 - ex * 34, e.H * 0.42 - ey * 24); ctx.rotate(-0.34); ctx.scale(1, 0.46); ctx.save(); ctx.rotate(t * 0.045); ctx.drawImage(wheel, -m, -m); ctx.restore(); ctx.drawImage(night, -m, -m); ctx.restore();
      } };
    },

    moons(e) {
      const u = Math.min(e.W, e.H), a = ball(u * 0.3, mix(lift(e.cols[0], 1.5), [120, 120, 130], 0.3), vivid(e.accent), e.rnd, 60), b = ball(u * 0.11, mix(lift(e.cols[2], 1.7), [150, 140, 130], 0.35), vivid(lift(e.cols[2], 2)), e.rnd, 26), c = ball(u * 0.045, mix(e.accent, [160, 160, 170], 0.6), e.accent, e.rnd, 12);
      return { draw(ctx, t, ex, ey) {
        const put = (o, x, y, k) => ctx.drawImage(o.c, x * e.W - o.s / 2 - ex * k, y * e.H - o.s / 2 - ey * k * 0.7);
        put(c, 0.24 + 0.012 * Math.sin(t * 0.03), 0.24 + 0.01 * Math.cos(t * 0.03), 6); put(a, 0.84, 0.72, 30); put(b, 0.6 + 0.03 * Math.sin(t * 0.021), 0.3 + 0.02 * Math.cos(t * 0.021), 16);
      } };
    },

    grid(e) {
      const line = vivid(e.accent), sky = vivid(lift(e.cols[0], 2)), hz = e.H * 0.62, r = Math.min(e.W, e.H) * 0.24, [sun, g] = sheet(r * 4, r * 4), m = r * 2;
      glow(g, m, m, m, sky, 0.4); g.save(); g.beginPath(); g.arc(m, m, r, 0, TAU); g.clip(); const q = g.createLinearGradient(0, m - r, 0, m + r); q.addColorStop(0, rgba(mix(line, [255, 240, 160], 0.65), 1)); q.addColorStop(1, rgba(sky, 1)); g.fillStyle = q; g.fillRect(0, 0, r * 4, r * 4); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 7; i++) g.fillRect(0, m + r * (0.06 + i * 0.14), r * 4, r * (0.018 + i * 0.012)); g.restore();
      const fade = 7;
      return { draw(ctx, t, ex, ey) {
        const vx = e.W * 0.5 - ex * 50, y0 = hz - ey * 14; ctx.drawImage(sun, vx - m, y0 - m - r * 0.42);
        ctx.fillStyle = e.bg; ctx.fillRect(0, y0, e.W, e.H - y0); const gl = ctx.createLinearGradient(0, y0, 0, e.H); gl.addColorStop(0, rgba(sky, 0.34)); gl.addColorStop(0.4, rgba(sky, 0.05)); gl.addColorStop(1, rgba(sky, 0)); ctx.fillStyle = gl; ctx.fillRect(0, y0, e.W, e.H - y0);
        ctx.strokeStyle = rgba(line, 0.4); ctx.lineWidth = 1; const D = e.H - y0;
        ctx.beginPath(); for (let i = -26; i <= 26; i++) { ctx.moveTo(vx + i * e.W * 0.012, y0); ctx.lineTo(vx + i * e.W * 0.13, e.H); } ctx.stroke();
        const o = (t * 0.22) % 1; for (let i = 0; i < 22; i++) { const z = (i + 1 - o) / 2.2, y = y0 + D / (z + 0.35) * 0.42; if (y > e.H) continue; ctx.strokeStyle = rgba(line, Math.min(0.62, fade / (i + fade)) * 0.75); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(e.W, y); ctx.stroke(); }
        ctx.strokeStyle = rgba(line, 0.9); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(e.W, y0); ctx.stroke();
      } };
    },

    nebula(e) { // thick clouds: noise in the theme's colours, painted small and stretched
      const w = 320, h = Math.max(120, Math.round((w * e.H) / Math.max(1, e.W))), [c, g] = sheet(w, h), img = g.createImageData(w, h), G = 64, grid = [...Array(G * G)].map(() => e.rnd());
      const at = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), q = (a, b) => grid[(((b % G) + G) % G) * G + (((a % G) + G) % G)]; return (q(xi, yi) * (1 - u) + q(xi + 1, yi) * u) * (1 - v) + (q(xi, yi + 1) * (1 - u) + q(xi + 1, yi + 1) * u) * v; };
      const fbm = (x, y) => { let s = 0, a = 0.5; for (let i = 0; i < 5; i++) { s += at(x, y) * a; x = x * 2.03 + 7; y = y * 2.03 + 3; a /= 2; } return s; };
      const A = vivid(lift(e.cols[0], 2)), B = vivid(lift(e.cols[2], 2)), C = vivid(e.accent);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const u = x / 62, v = y / 62, q = fbm(u + 3, v + 9), r = fbm(u + q * 2.4, v + q * 2.4 + 4), n = Math.max(0, r - 0.36) * 2.6, vein = Math.pow(Math.max(0, 1 - Math.abs(r - 0.52) * 9), 2), col = mix(mix(A, B, Math.min(1, q * 1.5 - 0.2)), C, Math.min(1, vein * 0.8)), i = (y * w + x) * 4;
        img.data[i] = col[0]; img.data[i + 1] = col[1]; img.data[i + 2] = col[2]; img.data[i + 3] = Math.min(150, (n * n * 105 + vein * 46));
      }
      g.putImageData(img, 0, 0);
      return { draw(ctx, t, ex, ey) { ctx.save(); ctx.imageSmoothingQuality = 'high'; const k = 1.22, x = -e.W * 0.11 + Math.sin(t * 0.016) * e.W * 0.05 - ex * 34, y = -e.H * 0.11 + Math.cos(t * 0.013) * e.H * 0.05 - ey * 26; ctx.drawImage(c, x, y, e.W * k, e.H * k); ctx.restore(); } };
    },

    // ---- for donors ----
    wormhole(e) {
      const S = 900, m = S / 2, layer = (tones, n) => { const [c, g] = sheet(S, S); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < n; i++) { const a0 = e.rnd() * TAU, r0 = m * (0.3 + e.rnd() * 0.12), r1 = m * (0.66 + e.rnd() * 0.32), tw = 0.7 + e.rnd() * 0.5; g.strokeStyle = rgba(tones[i % tones.length], 0.04 + e.rnd() * 0.22); g.lineWidth = 0.8 + e.rnd() * 5; g.beginPath(); for (let k = 0; k <= 14; k++) { const f = k / 14, r = r0 + (r1 - r0) * f, a = a0 + tw * f; g[k ? 'lineTo' : 'moveTo'](m + Math.cos(a) * r, m + Math.sin(a) * r); } g.stroke(); } g.globalCompositeOperation = 'destination-in'; const q = g.createRadialGradient(m, m, m * 0.28, m, m, m); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(0.35, 'rgba(0,0,0,1)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, S, S); return c; };
      const A = vivid(e.accent), B = vivid(lift(e.cols[0], 2)), C = vivid(lift(e.cols[2], 2)), sets = [layer([A, B, [255, 255, 255]], e.low ? 90 : 200), layer([B, C, A], e.low ? 90 : 200)], [eye, g] = sheet(400, 400);
      glow(g, 200, 200, 200, A, 0.85, 0.3); glow(g, 200, 200, 90, [255, 255, 255], 1, 0.5);
      return { draw(ctx, t, ex, ey) {
        const N = e.low ? 5 : 8, D = Math.hypot(e.W, e.H) * 1.25; ctx.save(); ctx.translate(e.W * 0.62, e.H * 0.46); ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < N; i++) { const f = (((i + t * 0.24) / N) % 1), k = Math.pow(f, 2.1), s = 70 + k * D, back = 1 - f; ctx.save(); ctx.translate(Math.sin(t * 0.13) * 90 * back - ex * 170 * back, Math.cos(t * 0.11) * 60 * back - ey * 120 * back); ctx.rotate(t * 0.05 + i * 0.9 + f * 1.6); ctx.globalAlpha = Math.min(1, f * 4) * Math.min(1, (1 - f) * 2.4) * 0.85; ctx.drawImage(sets[i % 2], -s / 2, -s / 2, s, s); ctx.restore(); }
        const p = 1 + Math.sin(t * 0.9) * 0.06, w = Math.min(e.W, e.H) * 0.3 * p; ctx.drawImage(eye, Math.sin(t * 0.13) * 90 - ex * 170 - w / 2, Math.cos(t * 0.11) * 60 - ey * 120 - w / 2, w, w); ctx.restore();
      } };
    },

    supernova(e) {
      const S = Math.min(1300, Math.min(e.W, e.H) * 1.25), m = S / 2, A = vivid(e.accent), B = [255, 120, 80], C = vivid(lift(e.cols[0], 2)), shell = (tones, r0, n) => { const [c, g] = sheet(S, S); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < n; i++) { const a = e.rnd() * TAU, r = m * (r0 + (e.rnd() + e.rnd() - 1) * 0.12), l = 0.05 + e.rnd() * 0.34; g.strokeStyle = rgba(tones[i % tones.length], 0.05 + e.rnd() * 0.2); g.lineWidth = 0.7 + e.rnd() * e.rnd() * 6; g.beginPath(); for (let k = 0; k <= 8; k++) { const f = k / 8, q = a + l * f, w = r + Math.sin(f * 7 + a * 5) * m * 0.02; g[k ? 'lineTo' : 'moveTo'](m + Math.cos(q) * w, m + Math.sin(q) * w); } g.stroke(); if (i % 3 === 0) { const q = g.createLinearGradient(m + Math.cos(a) * m * 0.12, m + Math.sin(a) * m * 0.12, m + Math.cos(a) * r, m + Math.sin(a) * r); q.addColorStop(0, rgba(tones[0], 0)); q.addColorStop(1, rgba(tones[i % tones.length], 0.13)); g.strokeStyle = q; g.lineWidth = 0.6 + e.rnd() * 2; g.beginPath(); g.moveTo(m + Math.cos(a) * m * 0.12, m + Math.sin(a) * m * 0.12); g.lineTo(m + Math.cos(a) * r, m + Math.sin(a) * r); g.stroke(); } } return c; };
      const n = e.low ? 260 : 620, a = shell([A, [255, 255, 255], C], 0.52, n), b = shell([B, [255, 200, 120], C], 0.76, n), [core, g] = sheet(S, S); g.globalCompositeOperation = 'lighter'; glow(g, m, m, m, C, 0.3); glow(g, m, m, m * 0.5, A, 0.42); glow(g, m, m, m * 0.12, [255, 255, 255], 1, 0.6);
      g.fillStyle = 'rgba(255,255,255,0.8)'; for (const [w, h] of [[m * 0.9, 1.6], [1.6, m * 0.9]]) { const q = g.createRadialGradient(m, m, 0, m, m, m * 0.45); q.addColorStop(0, 'rgba(255,255,255,0.9)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(m - w / 2, m - h / 2, w, h); }
      return { draw(ctx, t, ex, ey) { ctx.save(); ctx.translate(e.W * 0.7 - ex * 26, e.H * 0.44 - ey * 20); ctx.globalCompositeOperation = 'lighter'; const put = (c, k, r, al) => { ctx.save(); ctx.rotate(r); ctx.globalAlpha = al; const s = S * k; ctx.drawImage(c, -s / 2, -s / 2, s, s); ctx.restore(); }; put(core, 1 + Math.sin(t * 0.6) * 0.03, 0, 1); put(b, 1.04 + Math.sin(t * 0.17) * 0.05, -t * 0.008, 0.9); put(a, 1 + Math.sin(t * 0.23 + 1) * 0.05, t * 0.012, 1); ctx.restore(); } };
    },

    phoenix(e) { // a firebird made of light: two sweeping wings that slowly beat, a body and long tail feathers
      const U = Math.min(e.W * 0.46, e.H * 0.72), S = Math.ceil(U * 1.25), wing = () => { const [c, g] = sheet(S, S); g.globalCompositeOperation = 'lighter'; const ox = S * 0.04, oy = S * 0.62, F = e.low ? 90 : 240; for (let i = 0; i < F; i++) { const f = i / F, tipX = ox + S * (0.3 + 0.62 * Math.sin(f * Math.PI * 0.62 + 0.2)) * (0.9 + e.rnd() * 0.1), tipY = oy - S * 0.56 + S * 0.92 * f * f + (e.rnd() - 0.5) * S * 0.03, q = g.createLinearGradient(ox, oy, tipX, tipY); const c1 = mix([255, 214, 120], [255, 90, 20], f), c2 = mix([255, 120, 30], [190, 20, 60], f); q.addColorStop(0, 'rgba(255,246,214,0.5)'); q.addColorStop(0.35, rgba(c1, 0.2)); q.addColorStop(0.85, rgba(c2, 0.22)); q.addColorStop(1, rgba(c2, 0)); g.strokeStyle = q; g.lineWidth = 0.7 + e.rnd() * S * 0.007; g.beginPath(); g.moveTo(ox, oy); g.bezierCurveTo(ox + S * 0.14, oy - S * (0.3 - f * 0.16), tipX - S * 0.22, tipY - S * (0.12 - f * 0.05), tipX, tipY); g.stroke(); } return c; };
      const w = wing(), [body, g] = sheet(S * 0.7, S * 1.3), bx = S * 0.35, by = S * 0.42; g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < (e.low ? 60 : 130); i++) { const s = (e.rnd() - 0.5) * 2, len = S * (0.4 + e.rnd() * 0.44), q = g.createLinearGradient(0, by, 0, by + len); q.addColorStop(0, 'rgba(255,240,190,0.34)'); q.addColorStop(0.4, 'rgba(255,130,30,0.2)'); q.addColorStop(1, 'rgba(200,20,50,0)'); g.strokeStyle = q; g.lineWidth = 0.8 + e.rnd() * 3; g.beginPath(); g.moveTo(bx, by); g.bezierCurveTo(bx + s * S * 0.02, by + len * 0.4, bx + s * S * 0.2, by + len * 0.6, bx + s * S * 0.13, by + len); g.stroke(); }
      glow(g, bx, by, S * 0.3, [255, 140, 40], 0.6); glow(g, bx, by - S * 0.06, S * 0.1, [255, 250, 226], 0.95, 0.5);
      g.strokeStyle = 'rgba(255,232,170,0.75)'; g.lineCap = 'round'; for (const [k, a] of [[0.05, 0.3], [0.028, 0.6], [0.012, 0.95]]) { g.lineWidth = S * k; g.globalAlpha = a; g.beginPath(); g.moveTo(bx, by + S * 0.04); g.bezierCurveTo(bx - S * 0.015, by - S * 0.1, bx + S * 0.03, by - S * 0.16, bx + S * 0.005, by - S * 0.24); g.quadraticCurveTo(bx + S * 0.012, by - S * 0.275, bx + S * 0.055, by - S * 0.262); g.stroke(); } g.globalAlpha = 1;
      const em = [...Array(e.low ? 24 : 60)].map(() => [e.rnd(), e.rnd(), 0.4 + e.rnd(), e.rnd() * TAU]);
      return { draw(ctx, t, ex, ey) {
        const cx = e.W * 0.62 - ex * 28, cy = e.H * 0.5 - ey * 20 + Math.sin(t * 0.8) * e.H * 0.012, beat = Math.sin(t * 0.8); ctx.save(); ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(body, cx - bx, cy - by); for (const sx of [1, -1]) { ctx.save(); ctx.translate(cx, cy); ctx.scale(sx * (0.94 + beat * 0.05), 1); ctx.rotate(-0.05 - beat * 0.09); ctx.drawImage(w, -S * 0.04, -S * 0.62); ctx.restore(); }
        ctx.fillStyle = 'rgb(255,170,70)'; for (const [px, py, k, ph] of em) { const f = (py + t * 0.035 * k) % 1, r = 0.8 + k * 1.3; ctx.globalAlpha = Math.sin(f * Math.PI) * 0.8; ctx.fillRect(cx + (px - 0.5) * U * 2.1 + Math.sin(t * k + ph) * 14, cy + U * 0.55 - f * U * 1.25, r, r); }
        ctx.restore();
      } };
    },

    fleet(e) { // two fleets over a dark world: broadsides both ways, hits that flash, fighters in between
      const U = Math.min(e.W, e.H * 1.6), far = [255, 96, 64], own = vivid(mix(vivid(e.accent), [150, 200, 255], 0.35)), world = ball(U * 0.5, mix(e.cols[0], [30, 36, 50], 0.5), lift(vivid(e.accent), 0.3), e.rnd, 14);
      const ship = (len, col, kind) => { // a warship seen from the side, bow to the right
        const [c, g] = sheet(len * 1.3, len * 0.5), k = len / 100; g.translate(len * 0.15, len * 0.25); g.scale(k, k);
        const P = kind === 2 ? [100, -1, 96, -3, 78, -4, 76, -7, 60, -7, 58, -4, 50, -5, 47, -12, 43, -12, 42, -16, 38, -16, 36, -9, 24, -8, 22, -5, 12, -9, 0, -8, 0, 4, 10, 5, 16, 9, 34, 9, 38, 6, 66, 6, 70, 9, 82, 8, 86, 3] : kind === 1 ? [100, 1, 90, -2, 75, -4, 73, -7, 61, -8, 59, -5, 47, -6, 45, -12, 41, -13, 39, -17, 33, -17, 31, -13, 23, -12, 21, -7, 9, -8, 3, -11, -4, -10, -4, 4, 2, 8, 13, 6, 18, 10, 38, 11, 45, 7, 60, 8, 63, 11, 74, 10, 80, 6, 93, 4] : [100, 0, 84, -3, 82, -5, 68, -5, 66, -3, 44, -5, 40, -10, 34, -11, 32, -14, 27, -14, 25, -9, 14, -8, 10, -12, 3, -12, 2, -6, 0, -5, 0, 4, 6, 9, 16, 9, 20, 5, 50, 7, 74, 5];
        const b = g.createLinearGradient(0, -14, 0, 10); b.addColorStop(0, rgba(mix([118, 128, 144], col, 0.22), 1)); b.addColorStop(0.45, 'rgba(44,50,62,1)'); b.addColorStop(1, 'rgba(10,12,18,1)');
        g.beginPath(); for (let i = 0; i < P.length; i += 2) g.lineTo(P[i], P[i + 1]); g.closePath(); g.fillStyle = b; g.fill(); g.strokeStyle = rgba(mix([200, 210, 225], col, 0.4), 0.45); g.lineWidth = 0.35; g.stroke();
        g.save(); g.clip(); g.strokeStyle = 'rgba(0,0,0,0.5)'; for (let i = 0; i < 16; i++) { const x = 4 + e.rnd() * 90; g.beginPath(); g.moveTo(x, -14); g.lineTo(x, 10); g.stroke(); } g.restore();
        for (let i = 0; i < 26; i++) { g.fillStyle = rgba(mix([255, 226, 170], col, 0.25), 0.4 + e.rnd() * 0.6); g.fillRect(6 + e.rnd() * 76, -3 + e.rnd() * 7, 0.9, 0.5); }
        g.strokeStyle = g.fillStyle = '#7d8898'; g.lineWidth = 0.8; for (const [x, y] of [[66, -6.5], [54, -5.5], [16, -8.5]]) { g.beginPath(); g.arc(x, y, 1.7, Math.PI, 0); g.fill(); g.beginPath(); g.moveTo(x, y - 1); g.lineTo(x + 6, y - 2); g.stroke(); } // turrets, masts
        g.lineWidth = 0.35; for (const x of [35, 37.5]) { g.beginPath(); g.moveTo(x, -15); g.lineTo(x - 1, -23); g.stroke(); }
        g.fillStyle = rgba(col, 0.75); g.fillRect(24, 1.2, 30, 0.7); g.fillRect(70, 0, 14, 0.6);
        g.globalCompositeOperation = 'lighter'; for (const y of [-3, 1, 4]) glow(g, -1, y, 9, col, 0.9, 0.4); return { c, len };
      };
      const at = (x, y, len, side, kind) => ({ x, y, side, s: ship(len, side ? far : own, kind) });
      const fleet = [at(0.1, 0.3, U * 0.13, 0, 0), at(0.03, 0.6, U * 0.3, 0, 1), at(0.2, 0.84, U * 0.15, 0, 2), at(0.82, 0.2, U * 0.12, 1, 2), at(0.9, 0.44, U * 0.24, 1, 1), at(0.76, 0.66, U * 0.1, 1, 0)];
      const shots = [...Array(e.low ? 9 : 20)].map(() => { const a = Math.floor(e.rnd() * 3), b = 3 + Math.floor(e.rnd() * 3), back = e.rnd() < 0.5; return { a: back ? b : a, b: back ? a : b, lap: 2.4 + e.rnd() * 4, ph: e.rnd() * 7, ox: e.rnd() * 0.6 + 0.2, tx: e.rnd() * 0.7 + 0.15, ty: (e.rnd() - 0.5) * 0.08 }; });
      const jets = [...Array(e.low ? 6 : 16)].map(() => ({ r: 0.12 + e.rnd() * 0.2, w: (0.12 + e.rnd() * 0.16) * (e.rnd() < 0.5 ? -1 : 1), ph: e.rnd() * TAU, x: 0.35 + e.rnd() * 0.3, y: 0.3 + e.rnd() * 0.45, side: e.rnd() < 0.5 })), [spark, sg] = sheet(128, 128); glow(sg, 64, 64, 64, [255, 180, 90], 0.9, 0.35); glow(sg, 64, 64, 20, [255, 255, 255], 1, 0.6);
      return { draw(ctx, t, ex, ey) {
        ctx.save(); ctx.drawImage(world.c, e.W * 0.5 - world.s / 2 - ex * 10, e.H * 1.08 - world.s * 0.28 - ey * 8);
        const pos = fleet.map((f, i) => ({ x: f.x * e.W - ex * (18 + i * 3) + Math.sin(t * 0.07 + i) * 6, y: f.y * e.H - ey * (14 + i * 2) + Math.sin(t * 0.11 + i * 2) * 4 }));
        fleet.forEach((f, i) => { const { c, len } = f.s, p = pos[i]; ctx.save(); ctx.globalAlpha = 0.9; ctx.translate(p.x, p.y); if (f.side) ctx.scale(-1, 1); ctx.drawImage(c, -len * 0.15 - (f.side ? len * 0.5 : 0), -len * 0.25); ctx.restore(); });
        ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        const on = (i, u, v) => { const f = fleet[i], l = f.s.len; return [pos[i].x + (f.side ? l * 0.5 - u * l : u * l), pos[i].y + v * l]; };
        for (const s of shots) { const f = ((t + s.ph) % s.lap) / 0.75; if (f > 1.7) continue; const [x0, y0] = on(s.a, s.ox, 0), [x1, y1] = on(s.b, s.tx, s.ty), side = fleet[s.a].side, q0 = Math.max(0, f - 0.16), q1 = Math.min(1, f);
          if (q0 < 1) { ctx.strokeStyle = rgba(side ? far : own, 0.35); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x0 + (x1 - x0) * q0, y0 + (y1 - y0) * q0); ctx.lineTo(x0 + (x1 - x0) * q1, y0 + (y1 - y0) * q1); ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2; ctx.stroke(); }
          if (f > 1) { const k = (f - 1) / 0.7, r = (16 + 34 * k) * (U / 1200); ctx.globalAlpha = 1 - k; ctx.drawImage(spark, x1 - r, y1 - r, r * 2, r * 2); ctx.globalAlpha = 1; } }
        for (const j of jets) { const a = j.ph + t * j.w, x = e.W * (j.x + Math.cos(a) * j.r), y = e.H * (j.y + Math.sin(a * 1.7) * j.r * 0.6), dx = -Math.sin(a) * j.w, dy = Math.cos(a * 1.7) * 0.9 * j.w, d = Math.hypot(dx, dy) || 1; ctx.strokeStyle = rgba(j.side ? far : own, 0.55); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - (dx / d) * 14, y - (dy / d) * 14); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillRect(x - 1, y - 1, 2, 2); }
        ctx.restore();
      } };
    },
  };
  function make(name, env) { const f = MAKE[name]; if (!f || !(env.W > 0 && env.H > 0)) return null; try { return f(env); } catch (er) { console.error('scene ' + name, er); return null; } }
  return { make, names: Object.keys(MAKE) };
})();
