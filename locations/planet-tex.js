// Dead Orbit — planet surfaces for the Locations planet view.
// Every surface is made here from scratch (seeded noise, no pictures from anywhere): the body's
// colour from the game data sets the palette, and its description picks the kind of world
// (gas giant, city, ice, oceans, plants, craters, canyons). Heights get lit relief, so the
// mountains, craters and valleys stand out. Runs in the page (a quick small one) and in
// planet-tex-worker.js (the big, sharp one), so the same name always gives the same planet.
(function make(G) {
  const RAD = Math.PI / 180;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  function seeded(s) {
    let h = 2166136261;
    for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  // Improved Perlin noise, -1..1, with a shuffled table per planet.
  function perlin(rnd) {
    const a = Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    const p = new Uint8Array(512);
    for (let i = 0; i < 512; i++) p[i] = a[i & 255];
    const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
    const grad = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
    return (x, y, z) => {
      let X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
      x -= X; y -= Y; z -= Z; X &= 255; Y &= 255; Z &= 255;
      const u = fade(x), v = fade(y), w = fade(z);
      const A = p[X] + Y, AA = p[A] + Z, AB = p[A + 1] + Z, B = p[X + 1] + Y, BA = p[B] + Z, BB = p[B + 1] + Z;
      const l1 = grad(p[AA], x, y, z), l2 = grad(p[BA], x - 1, y, z), l3 = grad(p[AB], x, y - 1, z), l4 = grad(p[BB], x - 1, y - 1, z);
      const l5 = grad(p[AA + 1], x, y, z - 1), l6 = grad(p[BA + 1], x - 1, y, z - 1), l7 = grad(p[AB + 1], x, y - 1, z - 1), l8 = grad(p[BB + 1], x - 1, y - 1, z - 1);
      const x1 = l1 + u * (l2 - l1), x2 = l3 + u * (l4 - l3), x3 = l5 + u * (l6 - l5), x4 = l7 + u * (l8 - l7);
      const y1 = x1 + v * (x2 - x1), y2 = x3 + v * (x4 - x3);
      return y1 + w * (y2 - y1);
    };
  }
  const ih = (a, b, c, s) => {
    let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1440662683) + Math.imul(s, 1274126177)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };

  // What kind of world this is, from its colour, size and description.
  function traits(b) {
    const L = (b.lore || '').toLowerCase(), col = b.col || [150, 150, 160];
    const gas = b.r > 5000;
    const city = !gas && /buildings cover|city[- ]planet|ecumenopolis/.test(L);
    const icy = !gas && (/\bic(y|e)\b|frozen|frigid|snow|cryo|glacier|terraforming error/.test(L) || col[2] > col[0] + 8);
    const wet = !gas && /ocean|\bseas?\b|brackish|\blakes?\b|liquid water/.test(L) && !/dried|no water|lack of water/.test(L); // a 'water-ice crust' is ice, not sea
    const green = !gas && /plant|forest|vegetation|jungle|lush|flora/.test(L);
    const canyon = !gas && /canyon|ravine|rift|riverbed|river/.test(L);
    const volcanic = !gas && /volcan|lava|magma|molten/.test(L);
    const cratered = !gas && !city && (/crater/.test(L) || (!b.hab && b.t === 'Moon'));
    return { col, gas, city, icy, wet, green, canyon, volcanic, cratered, heavyCraters: /crater-ridden|heavily cratered|craters? cover/.test(L) };
  }

  // Build a W x H equirectangular surface (RGBA bytes). `rows` (optional) is called with progress.
  function build(b, W, H) {
    const T = traits(b), rnd = seeded(b.n), n = perlin(rnd), n2 = perlin(seeded(b.n + '/2'));
    const seed = Math.floor(rnd() * 1e9);
    const fbm = (f, x, y, z, oct) => { let a = 0.5, s = 0, t = 0, k = 1; for (let i = 0; i < oct; i++) { t += a * f(x * k + i * 19.1, y * k - i * 7.3, z * k + i * 3.7); s += a; a *= 0.5; k *= 2.02; } return t / s; };
    const ridged = (x, y, z, oct) => { let a = 0.5, s = 0, t = 0, k = 1, w = 1; for (let i = 0; i < oct; i++) { let r = 1 - Math.abs(n2(x * k + i * 5.1, y * k, z * k - i * 2.9)); r *= r * w; w = clamp(r * 1.6, 0, 1); t += a * r; s += a; a *= 0.5; k *= 2.1; } return t / s; };
    const crater = (x, y, z, sc, dens, sd) => {
      const X = x * sc, Y = y * sc, Z = z * sc, xi = Math.floor(X), yi = Math.floor(Y), zi = Math.floor(Z);
      let out = 0;
      for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (let e = -1; e <= 1; e++) {
        const cx = xi + a, cy = yi + c, cz = zi + e;
        if (ih(cx, cy, cz, sd) > dens) continue;
        const px = cx + ih(cx, cy, cz, sd + 1), py = cy + ih(cx, cy, cz, sd + 2), pz = cz + ih(cx, cy, cz, sd + 3);
        const r = 0.18 + 0.3 * ih(cx, cy, cz, sd + 4), dx = X - px, dy = Y - py, dz = Z - pz, d = Math.sqrt(dx * dx + dy * dy + dz * dz) / r;
        if (d > 1.6) continue;
        out += (d < 1 ? (d * d - 1) * 0.9 : 0) + 0.38 * Math.exp(-((d - 1) * (d - 1)) / 0.03) + (d < 0.22 && r > 0.36 ? 0.25 * (1 - d / 0.22) : 0);
      }
      return out / Math.sqrt(sc);
    };

    const h = new Float32Array(W * H), al = new Float32Array(W * H), px = new Uint8ClampedArray(W * H * 4);
    let lo = Infinity, hi = -Infinity;
    // storms on gas giants
    const storms = T.gas ? Array.from({ length: 2 + Math.floor(rnd() * 3) }, () => ({ lat: (rnd() - 0.5) * 100 * RAD, lon: rnd() * 2 * Math.PI, s: 0.05 + rnd() * 0.09, k: rnd() < 0.5 ? 1 : -1 })) : [];
    for (let j = 0; j < H; j++) {
      const lat = (90 - ((j + 0.5) * 180) / H) * RAD, z = Math.sin(lat), cr = Math.cos(lat);
      for (let i = 0; i < W; i++) {
        const lon = (((i + 0.5) * 360) / W - 180) * RAD, x = cr * Math.cos(lon), y = cr * Math.sin(lon), o = j * W + i;
        let v;
        if (T.gas) {
          // bands that drift and curl, with a few round storms
          let sw = 0;
          for (const s of storms) { const dl = Math.acos(clamp(Math.sin(lat) * Math.sin(s.lat) + cr * Math.cos(s.lat) * Math.cos(lon - s.lon), -1, 1)); if (dl < s.s * 2.2) sw += s.k * Math.exp(-(dl * dl) / (s.s * s.s * 0.5)); }
          const wq = fbm(n, x * 2.2, y * 2.2, z * 6, 4), fine = fbm(n2, x * 5, y * 5, z * 34, 4);
          const t = z * 7.5 + wq * 1.4 + fine * 0.35 + sw * 1.8;
          v = 0.5 + 0.28 * Math.sin(t * 2.1) + 0.14 * Math.sin(t * 5.3 + 1.3) + 0.12 * fine + 0.08 * Math.sin(t * 11.7);
          al[o] = sw;
        } else {
          const wx = fbm(n2, x * 1.3 + 4, y * 1.3, z * 1.3, 3), wy = fbm(n2, x * 1.3, y * 1.3 - 6, z * 1.3, 3);
          const qx = x + wx * 0.16, qy = y + wy * 0.16, qz = z + (wx - wy) * 0.1;
          const base = fbm(n, qx * 1.8, qy * 1.8, qz * 1.8, 8);
          const m0 = clamp((fbm(n2, qx * 1.1 + 9, qy * 1.1, qz * 1.1, 3) + 0.02) / 0.22, 0, 1), mask = m0 * m0 * (3 - 2 * m0);
          v = base * 1.1 + ridged(qx * 2.3 + 2, qy * 2.3, qz * 2.3, 7) ** 1.6 * mask * (T.canyon ? 0.4 : 0.85) + fbm(n, x * 30, y * 30, z * 30, 2) * 0.012;
          if (T.canyon) { const c = Math.abs(fbm(n2, qx * 2.4 - 3, qy * 2.4, qz * 2.4, 4)); v -= Math.max(0, 0.07 - c) * 4.5; }
          if (T.cratered) v += 0.55 * (crater(x, y, z, 5, 0.32, seed) + crater(x, y, z, 12, T.heavyCraters ? 0.55 : 0.38, seed + 9) + crater(x, y, z, 26, T.heavyCraters ? 0.6 : 0.42, seed + 21) + crater(x, y, z, 52, 0.4, seed + 33) * 0.8);
          al[o] = fbm(n2, x * 3.2 + 1, y * 3.2, z * 3.2, 4);
        }
        h[o] = v; if (v < lo) lo = v; if (v > hi) hi = v;
      }
    }

    // palette from the body's own colour
    const c = T.col;
    let low = mix(c, [18, 20, 28], 0.55), mid = c.slice(), high = mix(c, [236, 228, 214], 0.32), peak = mix(c, [250, 248, 244], 0.62);
    if (T.icy) { low = mix(c, [60, 78, 100], 0.45); mid = mix(c, [205, 218, 228], 0.3); high = mix(c, [236, 242, 248], 0.6); peak = [250, 252, 255]; }
    if (T.green) low = mix(c, [58, 92, 48], 0.6);
    if (T.volcanic) low = mix(c, [34, 24, 22], 0.7);
    const water = [mix(c, [10, 30, 62], 0.9), mix(c, [34, 96, 130], 0.82)];
    const gasCols = [mix(c, [40, 30, 30], 0.42), c.slice(), mix(c, [248, 238, 222], 0.55), mix(c, [255, 250, 240], 0.82)];
    const sea = 0.4, span = hi - lo || 1;
    const relief = T.gas ? 0 : 0.03 * (W / 2048) * (W / 2) / Math.PI;
    const lx = -0.62, ly = 0.55, lz = 0.56;

    for (let j = 0; j < H; j++) {
      const lat = (90 - ((j + 0.5) * 180) / H) * RAD, z = Math.sin(lat), cosl = Math.max(0.08, Math.cos(lat));
      for (let i = 0; i < W; i++) {
        const o = j * W + i, t = (h[o] - lo) / span;
        let rgb;
        if (T.gas) {
          const q = clamp(t, 0, 1) * 3, k = Math.min(2, Math.floor(q));
          rgb = mix(gasCols[k], gasCols[k + 1], q - k);
          if (al[o]) rgb = mix(rgb, al[o] > 0 ? gasCols[3] : gasCols[0], clamp(Math.abs(al[o]) * 0.35, 0, 0.5));
        } else if (T.wet && t < sea) {
          rgb = mix(water[0], water[1], clamp(t / sea, 0, 1) ** 1.6);
        } else {
          const u = T.wet ? (t - sea) / (1 - sea) : t;
          rgb = u < 0.45 ? mix(low, mid, u / 0.45) : u < 0.78 ? mix(mid, high, (u - 0.45) / 0.33) : mix(high, peak, clamp((u - 0.78) / 0.22, 0, 1));
          const a = al[o];
          rgb = mix(rgb, a > 0 ? mix(mid, [255, 246, 230], 0.18) : mix(low, mid, 0.4), Math.min(0.22, Math.abs(a) * 0.5));
          if (T.city) {
            const cl = Math.cos(lat), gu = (((i + 0.5) / W) * 360) * cl * 0.55, gv = (((j + 0.5) / H) * 180) * 0.55;
            const cover = fbm(n2, Math.cos(lat) * Math.cos(i / W * 2 * Math.PI) * 2 + 5, Math.cos(lat) * Math.sin(i / W * 2 * Math.PI) * 2, z * 2, 3);
            if (cover > -0.12 && Math.abs(lat) < 72 * RAD) {
              const bu = Math.floor(gu), bv = Math.floor(gv), fu = gu - bu, fv = gv - bv, road = fu < 0.09 || fv < 0.09;
              const tone = ih(bu, bv, 7, seed);
              rgb = road ? mix(rgb, [58, 52, 56], 0.32) : mix(rgb, tone < 0.5 ? [150, 140, 136] : [196, 120, 92], 0.2 + tone * 0.25);
            }
          }
          // lit relief
          if (relief) {
            const e = h[j * W + ((i + 1) % W)], w2 = h[j * W + ((i - 1 + W) % W)], nn = h[Math.max(0, j - 1) * W + i], ss = h[Math.min(H - 1, j + 1) * W + i];
            const gx = ((e - w2) / span) * relief / cosl, gy = ((nn - ss) / span) * relief;
            const sh = (-gx * lx - gy * ly + lz) / Math.sqrt(gx * gx + gy * gy + 1) / lz;
            const f = clamp(sh, 0.3, 1.55);
            rgb = [rgb[0] * f, rgb[1] * f, rgb[2] * f];
          }
        }
        if (T.icy && !T.gas) { const cap = Math.abs(z) - 0.8 - 0.07 * al[o]; if (cap > 0) rgb = mix(rgb, [244, 248, 252], clamp(cap / 0.06, 0, 0.92)); }
        const p4 = o * 4;
        px[p4] = rgb[0]; px[p4 + 1] = rgb[1]; px[p4 + 2] = rgb[2]; px[p4 + 3] = 255;
      }
    }
    return px;
  }

  // source: the same code for the background worker that makes the sharp version
  G.PlanetTex = { build, traits, source: '(' + make.toString() + ')' };
})(typeof self !== 'undefined' ? self : this);
