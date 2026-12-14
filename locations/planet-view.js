// The planet view in the Locations tab: a flat map or a 3D globe of one planet or moon,
// with day and night drawn on it, its places as labelled pins, drag to move or turn it,
// zoom, and a click anywhere reports that spot (latitude/longitude) or the place clicked.
// The surface is drawn here from the body's own colour (no outside pictures).
//   const pv = PlanetView.mount(el, { places, time, onPick, selected })
//   pv.show(body)  pv.set({ mode, shadow, labels })  pv.draw()  pv.destroy()
window.PlanetView = (() => {
  const RAD = Math.PI / 180, DEG = 180 / Math.PI;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wrap = (lon) => ((((lon + 180) % 360) + 360) % 360) - 180;

  // ---- a surface for each body: seeded 3D noise sampled on the sphere (no seams, no pole pinch) ----
  const TEX = new Map();
  function seeded(name) {
    let h = 2166136261;
    for (const c of String(name)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296;
  }
  function noiseFor(name) {
    const rnd = seeded(name), perm = new Uint8Array(512), val = new Float32Array(256);
    const p = Array.from({ length: 256 }, (_, i) => i);
    for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
    for (let i = 0; i < 256; i++) val[i] = rnd();
    const s = (t) => t * t * (3 - 2 * t);
    const lerp = (a, b, t) => a + (b - a) * t;
    const n3 = (x, y, z) => {
      const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
      const xf = x - xi, yf = y - yi, zf = z - zi, u = s(xf), v = s(yf), w = s(zf);
      const X = xi & 255, Y = yi & 255, Z = zi & 255;
      const h = (a, b, c) => val[perm[perm[perm[X + a] + Y + b] + Z + c]];
      return lerp(lerp(lerp(h(0, 0, 0), h(1, 0, 0), u), lerp(h(0, 1, 0), h(1, 1, 0), u), v), lerp(lerp(h(0, 0, 1), h(1, 0, 1), u), lerp(h(0, 1, 1), h(1, 1, 1), u), v), w);
    };
    return (x, y, z, oct = 5) => { let a = 0.5, f = 1, t = 0, n = 0; for (let i = 0; i < oct; i++) { t += a * n3(x * f + 17.3 * i, y * f, z * f); n += a; a *= 0.5; f *= 2.03; } return t / n; };
  }
  function texture(b) {
    if (TEX.has(b.n)) return TEX.get(b.n);
    const W = 720, H = 360;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d'), img = ctx.createImageData(W, H), d = img.data;
    const fbm = noiseFor(b.n);
    const col = b.col || [150, 150, 160];
    const gas = b.r > 5000;
    const icy = col[2] > col[0] + 8;
    for (let j = 0; j < H; j++) {
      const lat = (90 - (j + 0.5) * 180 / H) * RAD, cz = Math.sin(lat), cr = Math.cos(lat);
      for (let i = 0; i < W; i++) {
        const lon = ((i + 0.5) * 360 / W - 180) * RAD;
        const x = cr * Math.cos(lon), y = cr * Math.sin(lon), z = cz;
        let k;
        if (gas) { // banded clouds
          const turb = fbm(x * 1.8, y * 1.8, z * 1.8, 3);
          k = 0.52 + 0.2 * Math.sin(z * 17 + turb * 2.4) + 0.12 * Math.sin(z * 41 + turb * 1.5) + 0.16 * (fbm(x * 2.5, y * 2.5, z * 12, 3) - 0.5);
        } else { // highlands, lowlands and a little grit
          const h = fbm(x * 2.2 + 3, y * 2.2, z * 2.2, 5), m = fbm(x * 0.9 - 7, y * 0.9, z * 0.9, 3);
          k = 0.25 + 1.1 * (h - 0.3) - (m > 0.56 ? (m - 0.56) * 1.6 : 0) + 0.12 * (fbm(x * 14, y * 14, z * 14, 2) - 0.5);
        }
        k = clamp(k, 0, 1);
        // dark -> body colour -> light
        let r, g, bl;
        if (k < 0.55) { const t = k / 0.55; r = col[0] * (0.38 + 0.62 * t); g = col[1] * (0.38 + 0.62 * t); bl = col[2] * (0.4 + 0.6 * t); }
        else { const t = (k - 0.55) / 0.45; r = col[0] + (235 - col[0]) * t * 0.55; g = col[1] + (230 - col[1]) * t * 0.55; bl = col[2] + (225 - col[2]) * t * 0.55; }
        if (icy && Math.abs(cz) > 0.86) { const t = clamp((Math.abs(cz) - 0.86) / 0.1, 0, 1) * 0.7; r += (240 - r) * t; g += (246 - g) * t; bl += (250 - bl) * t; }
        const o = (j * W + i) * 4;
        d[o] = r; d[o + 1] = g; d[o + 2] = bl; d[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const t = { cv, W, H, px: d };
    TEX.set(b.n, t);
    return t;
  }

  function mount(host, opt) {
    const N = window.NavTime;
    host.innerHTML = `<div class="pv"><div class="pv-top"></div><div class="pv-stage"><canvas data-noshoot></canvas>
      <div class="pv-ctl">
        <button data-pv="in" title="Zoom in">+</button><button data-pv="out" title="Zoom out">−</button>
        <button data-pv="labels" title="Names on or off">Aa</button><button data-pv="full" title="Full screen (Esc to leave)">⛶</button>
      </div><div class="pv-tip" hidden></div></div><div class="pv-bottom"></div></div>`;
    const wrapEl = host.querySelector('.pv'), stage = host.querySelector('.pv-stage'), cv = host.querySelector('canvas'), ctx = cv.getContext('2d'), tip = host.querySelector('.pv-tip');
    const S = { b: null, mode: 'map', shadow: 1, labels: true, zoom: 1, cLon: 0, cLat: 0, gLon: 0, gLat: 15, gZoom: 1, spot: null, pins: [], w: 0, h: 0, fast: false };
    const off = document.createElement('canvas'), shade = document.createElement('canvas');
    shade.width = 360; shade.height = 180;
    const font = getComputedStyle(document.body).fontFamily || 'sans-serif';

    function size() {
      const r = stage.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(200, Math.round(r.width)), h = wrapEl.classList.contains('tall') ? Math.max(240, Math.round(r.height)) : S.mode === 'globe' ? Math.round(Math.min(w * 0.8, Math.max(w / 2, 430))) : Math.round(w / 2);
      if (w === S.w && h === S.h && cv.width === Math.round(w * dpr)) return dpr;
      S.w = w; S.h = h;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      cv.style.height = h + 'px';
      return dpr;
    }
    const T = () => (opt.time ? opt.time() : Date.now());
    const NIGHT = (alt, max) => clamp((0.5 - alt) / 9, 0, 1) * max;
    const maxShade = () => [0, 0.62, 0.9][S.shadow] || 0;

    // ---- flat map ----
    const kpd = () => (S.w / 360) * S.zoom; // pixels per degree
    function mapXY(lat, lon) { const k = kpd(); return [S.w / 2 + wrap(lon - S.cLon) * k, S.h / 2 - (lat - S.cLat) * k]; }
    function mapLL(x, y) { const k = kpd(); const lat = S.cLat + (S.h / 2 - y) / k; return Math.abs(lat) > 90 ? null : { lat, lon: wrap(S.cLon + (x - S.w / 2) / k) }; }
    function fixMap() { const half = S.h / 2 / kpd(); S.cLat = half >= 90 ? 0 : clamp(S.cLat, -90 + half, 90 - half); S.cLon = wrap(S.cLon); }
    function drawMap(sub) {
      const tx = texture(S.b), k = kpd(), top = S.h / 2 - (90 - S.cLat) * k;
      for (const add of [-360, 0, 360]) {
        const x = S.w / 2 + (-180 - S.cLon + add) * k;
        if (x > S.w || x + 360 * k < 0) continue;
        ctx.drawImage(tx.cv, x, top, 360 * k, 180 * k);
        if (sub && maxShade()) ctx.drawImage(shade, x, top, 360 * k, 180 * k);
      }
      // grid
      const step = S.zoom >= 3 ? 10 : 30;
      ctx.lineWidth = 1;
      for (let lon = -180; lon < 180; lon += step) { const [x] = mapXY(0, lon); ctx.strokeStyle = lon === 0 ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.09)'; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, S.h); ctx.stroke(); }
      for (let lat = -90 + step; lat < 90; lat += step) { const [, y] = mapXY(lat, 0); ctx.strokeStyle = lat === 0 ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.09)'; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S.w, y); ctx.stroke(); }
      if (sub) star(...mapXY(sub.lat, sub.lon));
    }
    function paintShade(sub) {
      const sc = shade.getContext('2d'), im = sc.createImageData(360, 180), d = im.data, max = maxShade();
      for (let j = 0; j < 180; j++) for (let i = 0; i < 360; i++) {
        const a = NIGHT(N.starAlt(sub, 89.5 - j, i - 179.5), max), o = (j * 360 + i) * 4;
        d[o] = 3; d[o + 1] = 6; d[o + 2] = 18; d[o + 3] = a * 255;
      }
      sc.putImageData(im, 0, 0);
    }

    // ---- globe (orthographic) ----
    const gR = () => (Math.min(S.w, S.h) / 2) * 0.86 * S.gZoom;
    function globeXY(lat, lon) {
      const p0 = S.gLat * RAD, l = (lon - S.gLon) * RAD, p = lat * RAD, R = gR();
      const cosc = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l);
      return [S.w / 2 + R * Math.cos(p) * Math.sin(l), S.h / 2 - R * (Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l)), cosc];
    }
    function globeLL(px, py) {
      const R = gR(), x = (px - S.w / 2) / R, y = (S.h / 2 - py) / R, rr = x * x + y * y;
      if (rr > 1) return null;
      const z = Math.sqrt(1 - rr), p0 = S.gLat * RAD;
      return { lat: Math.asin(z * Math.sin(p0) + y * Math.cos(p0)) * DEG, lon: wrap(S.gLon + Math.atan2(x, z * Math.cos(p0) - y * Math.sin(p0)) * DEG) };
    }
    function drawGlobe(sub, dpr) {
      const tx = texture(S.b), R = gR(), cx = S.w / 2, cy = S.h / 2;
      const q = S.fast ? 0.5 : Math.min(dpr, 1.5), n = Math.max(2, Math.round(2 * R * q));
      off.width = n; off.height = n;
      const oc = off.getContext('2d'), im = oc.createImageData(n, n), d = im.data, px = tx.px, TW = tx.W, TH = tx.H;
      const p0 = S.gLat * RAD, sp0 = Math.sin(p0), cp0 = Math.cos(p0), max = maxShade();
      const sd = sub ? Math.sin(sub.lat * RAD) : 0, cd = sub ? Math.cos(sub.lat * RAD) : 0;
      for (let j = 0; j < n; j++) {
        const y = 1 - (2 * (j + 0.5)) / n;
        for (let i = 0; i < n; i++) {
          const x = (2 * (i + 0.5)) / n - 1, rr = x * x + y * y;
          if (rr > 1) continue;
          const z = Math.sqrt(1 - rr), sp = z * sp0 + y * cp0, lat = Math.asin(sp);
          const lon = S.gLon * RAD + Math.atan2(x, z * cp0 - y * sp0);
          let u = Math.floor((((lon * DEG + 180) % 360 + 360) % 360) / 360 * TW), v = Math.floor((90 - lat * DEG) / 180 * TH);
          if (v >= TH) v = TH - 1;
          const t = (v * TW + u) * 4;
          let f = 0.5 + 0.5 * Math.pow(z, 0.6); // a little darker towards the edge
          if (sub && max) { const alt = Math.asin(clamp(sp * sd + Math.cos(lat) * cd * Math.cos(lon - sub.lon * RAD), -1, 1)) * DEG; f *= 1 - NIGHT(alt, max); }
          const o = (j * n + i) * 4;
          d[o] = px[t] * f; d[o + 1] = px[t + 1] * f; d[o + 2] = px[t + 2] * f + (1 - f) * 10; d[o + 3] = 255;
        }
      }
      oc.putImageData(im, 0, 0);
      // atmosphere glow
      const col = S.b.col || [150, 170, 200];
      const g = ctx.createRadialGradient(cx, cy, R * 0.96, cx, cy, R * 1.12);
      g.addColorStop(0, `rgba(${col.join(',')},${S.b.r > 5000 ? 0.45 : S.b.hab ? 0.32 : 0.16})`); g.addColorStop(1, `rgba(${col.join(',')},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.12, 0, Math.PI * 2); ctx.fill();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(off, cx - R, cy - R, 2 * R, 2 * R);
      // grid
      ctx.lineWidth = 1;
      const line = (pts, strong) => {
        ctx.strokeStyle = strong ? 'rgba(255,255,255,.24)' : 'rgba(255,255,255,.1)';
        ctx.beginPath(); let on = false;
        for (const [la, lo] of pts) { const [x, y, c] = globeXY(la, lo); if (c < 0) { on = false; continue; } if (on) ctx.lineTo(x, y); else ctx.moveTo(x, y); on = true; }
        ctx.stroke();
      };
      for (let lon = -180; lon < 180; lon += 30) line(Array.from({ length: 61 }, (_, i) => [-90 + i * 3, lon]), lon === 0);
      for (let lat = -60; lat <= 60; lat += 30) line(Array.from({ length: 121 }, (_, i) => [lat, -180 + i * 3]), lat === 0);
      if (sub) { const [x, y, c] = globeXY(sub.lat, sub.lon); if (c > 0) star(x, y); }
    }

    function star(x, y) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, 16);
      g.addColorStop(0, 'rgba(255,230,120,.95)'); g.addColorStop(0.35, 'rgba(255,210,80,.55)'); g.addColorStop(1, 'rgba(255,200,60,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(20,12,0,.75)'; ctx.lineWidth = 3;
      const rays = () => { ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; ctx.moveTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8); ctx.lineTo(x + Math.cos(a) * 12, y + Math.sin(a) * 12); } ctx.stroke(); };
      rays(); ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 1.6; rays();
      ctx.fillStyle = '#ffd34d'; ctx.strokeStyle = 'rgba(20,12,0,.75)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    // ---- pins and names ----
    function drawPins() {
      const list = opt.places ? opt.places() : [], sel = opt.selected ? opt.selected() : '';
      const placed = [], pins = [];
      const globe = S.mode === 'globe';
      for (const p of list) {
        let x, y, c = 1;
        if (globe) [x, y, c] = globeXY(p.lat, p.lon); else [x, y] = mapXY(p.lat, p.lon);
        if (c < 0.03 || x < -20 || y < -20 || x > S.w + 20 || y > S.h + 20) continue;
        pins.push({ x, y, p });
      }
      // the chosen place first, then the more important kinds
      pins.sort((a, b) => (b.p.n === sel) - (a.p.n === sel) || a.p.rank - b.p.rank);
      ctx.font = `600 11px ${font}`;
      for (const { x, y, p } of pins) {
        const on = p.n === sel;
        ctx.fillStyle = p.color; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(x, y, on ? 5.5 : 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        if (on) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.stroke(); }
        if (!S.labels && !on) continue;
        const tw = ctx.measureText(p.n).width, bx = x + 7, by = y - 8, box = [bx, by, bx + tw + 8, by + 16];
        if (!on && placed.some((r) => box[0] < r[2] && box[2] > r[0] && box[1] < r[3] && box[3] > r[1])) continue;
        if (box[2] > S.w && !on) continue;
        placed.push(box);
        ctx.fillStyle = on ? 'rgba(10,20,34,.95)' : 'rgba(8,12,22,.78)'; ctx.strokeStyle = on ? '#fff' : 'rgba(255,255,255,.18)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, tw + 8, 16, 3) : ctx.rect(bx, by, tw + 8, 16); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#eef3fb'; ctx.fillText(p.n, bx + 4, by + 12);
      }
      S.pins = pins;
      if (S.spot) {
        let x, y, c = 1;
        if (globe) [x, y, c] = globeXY(S.spot.lat, S.spot.lon); else [x, y] = mapXY(S.spot.lat, S.spot.lon);
        if (c > 0) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.moveTo(x - 12, y); ctx.lineTo(x - 4, y); ctx.moveTo(x + 4, y); ctx.lineTo(x + 12, y); ctx.moveTo(x, y - 12); ctx.lineTo(x, y - 4); ctx.moveTo(x, y + 4); ctx.lineTo(x, y + 12); ctx.stroke(); }
      }
    }

    function draw() {
      if (!S.b || !cv.isConnected) return;
      const dpr = size();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, S.w, S.h);
      const sub = N.subStar(S.b, T());
      if (S.mode === 'globe') drawGlobe(sub, dpr);
      else { fixMap(); if (sub && maxShade()) paintShade(sub); drawMap(sub); }
      drawPins();
      wrapEl.querySelector('[data-pv="labels"]').classList.toggle('on', S.labels);
    }
    let raf = 0;
    const soon = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); };

    // ---- mouse, touch and keys ----
    let drag = null;
    const at = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    function pinAt(x, y) { let best = null, bd = 10; for (const q of S.pins) { const d = Math.hypot(q.x - x, q.y - y); if (d < bd) { bd = d; best = q; } } return best; }
    cv.addEventListener('pointerdown', (e) => { try { cv.setPointerCapture(e.pointerId); } catch {} const [x, y] = at(e); drag = { x, y, sx: x, sy: y, moved: false }; });
    cv.addEventListener('pointermove', (e) => {
      const [x, y] = at(e);
      if (drag) {
        const dx = x - drag.x, dy = y - drag.y;
        if (Math.hypot(x - drag.sx, y - drag.sy) > 4) drag.moved = true;
        if (drag.moved) {
          if (S.mode === 'globe') { const R = gR(); S.gLon = wrap(S.gLon - (dx / R) * DEG); S.gLat = clamp(S.gLat + (dy / R) * DEG, -89, 89); S.fast = true; }
          else { const k = kpd(); S.cLon -= dx / k; S.cLat += dy / k; }
          drag.x = x; drag.y = y; soon();
        }
        return;
      }
      const pin = pinAt(x, y);
      const ll = S.mode === 'globe' ? globeLL(x, y) : mapLL(x, y);
      cv.style.cursor = pin ? 'pointer' : ll ? 'crosshair' : 'default';
      if (pin) { tip.textContent = pin.p.n + ' · ' + pin.p.t; tip.style.left = x + 14 + 'px'; tip.style.top = y + 10 + 'px'; tip.hidden = false; }
      else if (ll) { tip.textContent = `${ll.lat.toFixed(2)}°, ${ll.lon.toFixed(2)}°`; tip.style.left = x + 14 + 'px'; tip.style.top = y + 10 + 'px'; tip.hidden = false; }
      else tip.hidden = true;
    });
    cv.addEventListener('pointerleave', () => { tip.hidden = true; });
    cv.addEventListener('pointerup', (e) => {
      const d = drag; drag = null;
      if (S.fast) { S.fast = false; soon(); }
      if (!d || d.moved) return;
      const [x, y] = at(e);
      const pin = pinAt(x, y);
      if (pin) { S.spot = null; opt.onPick && opt.onPick({ place: pin.p.n, lat: pin.p.lat, lon: pin.p.lon }); soon(); return; }
      const ll = S.mode === 'globe' ? globeLL(x, y) : mapLL(x, y);
      if (!ll) return;
      S.spot = ll; soon();
      opt.onPick && opt.onPick({ lat: ll.lat, lon: ll.lon });
    });
    cv.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.25 : 0.8, ...at(e)); }, { passive: false });
    function zoomBy(f, x = S.w / 2, y = S.h / 2) {
      if (S.mode === 'globe') { S.gZoom = clamp(S.gZoom * f, 0.6, 6); soon(); return; }
      const before = mapLL(x, y);
      S.zoom = clamp(S.zoom * f, 1, 12);
      if (before) { const k = kpd(); S.cLon = before.lon - (x - S.w / 2) / k; S.cLat = before.lat + (y - S.h / 2) / k; }
      soon();
    }
    function setFull(on) {
      wrapEl.classList.toggle('full', on);
      wrapEl.classList.toggle('tall', on);
      document.body.classList.toggle('pv-open', on);
      S.w = 0; soon();
    }
    host.querySelector('.pv-ctl').addEventListener('click', (e) => {
      const b = e.target.closest('[data-pv]'); if (!b) return;
      const k = b.dataset.pv;
      if (k === 'in') zoomBy(1.5); else if (k === 'out') zoomBy(1 / 1.5);
      else if (k === 'labels') { S.labels = !S.labels; soon(); opt.onChange && opt.onChange({ labels: S.labels }); }
      else if (k === 'full') setFull(!wrapEl.classList.contains('full'));
    });
    const onKey = (e) => { if (e.key === 'Escape' && wrapEl.classList.contains('full')) { e.stopPropagation(); setFull(false); } };
    document.addEventListener('keydown', onKey, true);
    const ro = new ResizeObserver(() => soon());
    ro.observe(stage);

    return {
      top: host.querySelector('.pv-top'), bottom: host.querySelector('.pv-bottom'),
      isFull: () => wrapEl.classList.contains('full'),
      show(b, keepView) {
        b = N.body(b);
        if (!b) return;
        if (!S.b || S.b.n !== b.n) { if (!keepView) { S.zoom = 1; S.cLon = 0; S.cLat = 0; S.gZoom = 1; S.gLat = 15; S.gLon = 0; } S.spot = null; }
        S.b = b; soon();
      },
      // centre on a spot (lat, lon) and mark it
      focus(lat, lon, mark) {
        if (S.mode === 'globe') { S.gLon = lon; S.gLat = clamp(lat, -89, 89); } else { S.cLon = lon; S.cLat = lat; if (S.zoom < 2) S.zoom = 2; }
        S.spot = mark ? { lat, lon } : null; soon();
      },
      set(o) {
        // switching between map and globe keeps looking at the same spot
        if (o.mode && o.mode !== S.mode) { if (o.mode === 'globe') { S.gLon = S.cLon; S.gLat = clamp(S.cLat, -89, 89); } else { S.cLon = S.gLon; S.cLat = S.gLat; } }
        Object.assign(S, o); soon();
      },
      get: () => ({ mode: S.mode, shadow: S.shadow, labels: S.labels, spot: S.spot }),
      draw: soon,
      destroy() { ro.disconnect(); document.removeEventListener('keydown', onKey, true); document.body.classList.remove('pv-open'); },
    };
  }

  return { mount, texture };
})();
