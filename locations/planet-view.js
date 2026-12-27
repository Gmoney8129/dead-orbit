// The planet view in the Locations tab: a flat map or a 3D globe of one planet or moon,
// with day and night drawn on it, its places as labelled pins, drag to move or turn it,
// zoom, and a click anywhere reports that spot (latitude/longitude) or the place clicked.
// The surface: the real map of 29 planets and moons where there is one (planet-pics/, by VerseGuide,
// rendered with PlanetFab from the game files), else one made by planet-tex.js from the body's colour and description.
//   const pv = PlanetView.mount(el, { places, time, onPick, selected })
//   pv.show(body)  pv.set({ mode, shadow, labels })  pv.draw()  pv.destroy()
window.PlanetView = (() => {
  const RAD = Math.PI / 180, DEG = 180 / Math.PI;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wrap = (lon) => ((((lon + 180) % 360) + 360) % 360) - 180;

  // ---- a surface for each body (planet-tex.js): a small one at once, then a sharp 2048 x 1024 one
  // made by a background worker so the page never stalls; open views redraw when it arrives ----
  const TEX = new Map(), SD = 384, HD = 2048, KEEP = 6, waiting = new Set(), redraws = new Set();
  let worker = null, noWorker = false;
  function toCanvas(px, W, H) {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    cv.getContext('2d').putImageData(new ImageData(px, W, H), 0, 0);
    return cv;
  }
  function getWorker() {
    if (worker || noWorker) return worker;
    try {
      const src = `${PlanetTex.source}(self);self.onmessage=(e)=>{const{b,W,H}=e.data;const px=self.PlanetTex.build(b,W,H);self.postMessage({n:b.n,W,H,buf:px.buffer},[px.buffer]);};`;
      // desktop (file://): an in-memory worker; phone/web: the worker file (its page rules allow only that)
      worker = location.protocol === 'file:' ? new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))) : new Worker('locations/planet-tex-worker.js');
      worker.onmessage = (e) => {
        const { n, W, H, buf } = e.data, px = new Uint8ClampedArray(buf);
        waiting.delete(n);
        TEX.set(n, { cv: toCanvas(px, W, H), W, H, px, hd: true, used: Date.now() });
        const hd = [...TEX.entries()].filter(([, t]) => t.hd).sort((a, b) => a[1].used - b[1].used);
        while (hd.length > KEEP) TEX.delete(hd.shift()[0]); // the sharp ones are 8 MB each
        for (const f of redraws) f(n);
      };
      worker.onerror = () => { noWorker = true; worker = null; waiting.clear(); };
    } catch { noWorker = true; }
    return worker;
  }
  // ---- real surface maps (planet-pics/<name>.js: a 2048 x 1024 JPEG as a data URL, loaded on first use) ----
  const PICS = new Set(['Aberdeen', 'Adir', 'ArcCorp', 'Arial', 'Bloom', 'Calliope', 'Cellin', 'Clio', 'Crusader', 'Daymar', 'Euterpe', 'Fairo', 'Fuego', 'Hurston', 'Ignis', 'Ita', 'Lyria', 'Magda', 'microTech', 'Monox', 'Nyx I', 'Pyro I', 'Pyro IV', 'Pyro V', 'Terminus', 'Vatra', 'Vuur', 'Wala', 'Yela']);
  const picFailed = new Set();
  const hasPic = (n) => PICS.has(n) && !picFailed.has(n);
  function loadPic(n) {
    waiting.add(n);
    const fail = () => { waiting.delete(n); picFailed.add(n); for (const f of redraws) f(n); };
    const sc = document.createElement('script');
    sc.src = 'locations/planet-pics/' + n.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.js';
    sc.onerror = () => { sc.remove(); fail(); };
    sc.onload = () => {
      sc.remove();
      const url = (window.PlanetPics || {})[n];
      if (!url) return fail();
      delete window.PlanetPics[n];
      const img = new Image();
      img.onerror = fail;
      img.onload = () => {
        const W = img.naturalWidth, H = img.naturalHeight, cv = document.createElement('canvas');
        cv.width = W; cv.height = H;
        const c = cv.getContext('2d', { willReadFrequently: true });
        c.drawImage(img, 0, 0);
        let px;
        try { px = c.getImageData(0, 0, W, H).data; } catch { return fail(); }
        waiting.delete(n);
        TEX.set(n, { cv, W, H, px, hd: true, pic: true, used: Date.now() });
        const hd = [...TEX.entries()].filter(([, t]) => t.hd).sort((a, b) => a[1].used - b[1].used);
        while (hd.length > KEEP) TEX.delete(hd.shift()[0]);
        for (const f of redraws) f(n);
      };
      img.src = url;
    };
    document.head.appendChild(sc);
  }
  function texture(b) {
    let t = TEX.get(b.n);
    if (!t) { const px = PlanetTex.build(b, SD, SD / 2); t = { cv: toCanvas(px, SD, SD / 2), W: SD, H: SD / 2, px, hd: false }; TEX.set(b.n, t); }
    t.used = Date.now();
    if (!t.hd && !waiting.has(b.n) && hasPic(b.n)) loadPic(b.n);
    else if (!t.hd && !waiting.has(b.n) && getWorker()) {
      waiting.add(b.n);
      worker.postMessage({ b: { n: b.n, r: b.r, col: b.col, hab: b.hab, lore: b.lore, t: b.t }, W: HD, H: HD / 2 });
    }
    return t;
  }

  // ---- the graphics card draws the surface: every dot on the screen once, however far in the view is zoomed.
  // One small WebGL picture for all views, copied under the grid and the pins. draw() gives null without WebGL ----
  const Gpu = (() => {
    const FRAG = `#version 300 es
precision highp float; uniform sampler2D tex; uniform vec2 box, look, sun; uniform float dpr, size, dark; uniform bool globe; out vec4 col;
const float PI = 3.14159265358979;
void main() {
  vec2 p = vec2(gl_FragCoord.x - box.x * .5, gl_FragCoord.y - box.y * .5) / dpr / size; // from the middle, up is up: radii (globe) or degrees (map)
  float lat, lon, edge = 1., f = 1.;
  if (globe) {
    float rr = dot(p, p), r = sqrt(rr); edge = clamp((1. - r) * size * dpr + .5, 0., 1.);
    if (r > 1.) p /= r;
    float z = sqrt(max(0., 1. - rr)), sp = clamp(z * sin(look.y) + p.y * cos(look.y), -1., 1.);
    lat = asin(sp); lon = look.x + atan(p.x, z * cos(look.y) - p.y * sin(look.y)); f = .5 + .5 * pow(z, .6);
  } else { lat = look.y + radians(p.y); lon = look.x + radians(p.x); edge = clamp((PI * .5 - abs(lat)) * degrees(size) * dpr + .5, 0., 1.); }
  vec2 uv = vec2(lon / (2. * PI) + .5, .5 - lat / PI), dx = dFdx(uv), dy = dFdy(uv);
  dx.x -= round(dx.x); dy.x -= round(dy.x); // no seam where the map meets itself
  vec3 c = textureGrad(tex, uv, dx, dy).rgb;
  float alt = degrees(asin(clamp(sin(lat) * sin(sun.y) + cos(lat) * cos(sun.y) * cos(lon - sun.x), -1., 1.))), n = clamp((.5 - alt) / 9., 0., 1.) * dark;
  if (globe) { f *= 1. - n; c = c * f + vec3(0., 0., (1. - f) * 10. / 255.); } else c = mix(c, vec3(3., 6., 18.) / 255., n);
  col = vec4(c * edge, edge);
}`;
    const VERT = '#version 300 es\nvoid main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }';
    let cv = null, gl = null, at = null, off = false, lost = false; const kept = new Map(); // surface -> its texture
    function setup() {
      const pr = gl.createProgram();
      for (const [t, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const sh = gl.createShader(t); gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(pr, sh); }
      gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('planet shader: ' + gl.getProgramInfoLog(pr));
      gl.useProgram(pr); gl.bindVertexArray(gl.createVertexArray()); gl.disable(gl.BLEND); kept.clear();
      at = Object.fromEntries(['box', 'look', 'sun', 'dpr', 'size', 'dark', 'globe'].map((n) => [n, gl.getUniformLocation(pr, n)]));
    }
    function ok() {
      if (off || lost) return false;
      if (gl) return true;
      try {
        cv = document.createElement('canvas');
        gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
        if (!gl) { off = true; return false; }
        cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
        cv.addEventListener('webglcontextrestored', () => { try { setup(); lost = false; } catch { off = true; } });
        setup(); return true;
      } catch (e) { console.warn(e.message); off = true; return false; }
    }
    function surface(tx) {
      let t = kept.get(tx);
      if (t) { kept.delete(tx); kept.set(tx, t); gl.bindTexture(gl.TEXTURE_2D, t); return; }
      t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, tx.W, tx.H, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(tx.px.buffer, tx.px.byteOffset, tx.px.byteLength));
      gl.generateMipmap(gl.TEXTURE_2D);
      const P = (k, v) => gl.texParameteri(gl.TEXTURE_2D, k, v), fine = gl.getExtension('EXT_texture_filter_anisotropic');
      P(gl.TEXTURE_WRAP_S, gl.REPEAT); P(gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); P(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); P(gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (fine) P(fine.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(fine.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      kept.set(tx, t);
      if (kept.size > 3) { const [k, v] = kept.entries().next().value; gl.deleteTexture(v); kept.delete(k); }
    }
    function draw(tx, o) {
      if (!ok()) return null;
      const w = Math.round(o.w * o.dpr), h = Math.round(o.h * o.dpr);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      gl.viewport(0, 0, w, h); surface(tx);
      gl.uniform2f(at.box, w, h); gl.uniform2f(at.look, o.lon * RAD, o.lat * RAD); gl.uniform1f(at.dpr, o.dpr); gl.uniform1f(at.size, o.size); gl.uniform1i(at.globe, o.globe ? 1 : 0);
      gl.uniform2f(at.sun, o.sub ? o.sub.lon * RAD : 0, o.sub ? o.sub.lat * RAD : 0); gl.uniform1f(at.dark, o.sub ? o.max : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return gl.isContextLost() ? null : cv;
    }
    return { ok, draw, off(v) { off = v; } }; // off: the tests look at the other way of drawing
  })();

  function mount(host, opt) {
    const N = window.NavTime;
    host.innerHTML = `<div class="pv"><div class="pv-top"></div><div class="pv-stage"><canvas data-noshoot></canvas>
      <div class="pv-ctl">
        <button data-pv="in" title="Zoom in">+</button><button data-pv="out" title="Zoom out">−</button>
        <button data-pv="labels" title="Names on or off">Aa</button><button data-pv="full" title="Full screen (Esc to leave)">⛶</button>
      </div><div class="pv-tip" hidden></div></div><div class="pv-bottom"></div></div>`;
    const wrapEl = host.querySelector('.pv'), stage = host.querySelector('.pv-stage'), cv = host.querySelector('canvas'), ctx = cv.getContext('2d'), tip = host.querySelector('.pv-tip');
    const S = { b: null, mode: 'map', shadow: 1, labels: true, zoom: 1, cLon: 0, cLat: 0, gLon: 0, gLat: 15, gZoom: 1, spot: null, me: null, pins: [], w: 0, h: 0, fast: false };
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
    function mapLL(x, y) { const k = kpd(); if (!(k > 0)) return null; const lat = S.cLat + (S.h / 2 - y) / k; return Math.abs(lat) > 90 ? null : { lat, lon: wrap(S.cLon + (x - S.w / 2) / k) }; }
    function fixMap() { const half = S.h / 2 / kpd(); S.cLat = half >= 90 ? 0 : clamp(S.cLat, -90 + half, 90 - half); S.cLon = wrap(S.cLon); }
    function drawMap(sub, dpr) {
      const tx = texture(S.b), k = kpd(), top = S.h / 2 - (90 - S.cLat) * k;
      const lit = Gpu.draw(tx, { w: S.w, h: S.h, dpr, globe: false, lon: S.cLon, lat: S.cLat, size: k, sub, max: maxShade() });
      if (lit) ctx.drawImage(lit, 0, 0, S.w, S.h);
      else if (sub && maxShade()) paintShade(sub);
      if (!lit) for (const add of [-360, 0, 360]) {
        const x = S.w / 2 + (-180 - S.cLon + add) * k;
        if (x > S.w || x + 360 * k < 0) continue;
        ctx.imageSmoothingQuality = 'high';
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
    let shaded = '';
    function paintShade(sub) {
      const key = [sub.lat.toFixed(1), sub.lon.toFixed(1), S.shadow].join(); // it moves slowly: made again only when it did
      if (key === shaded) return; shaded = key;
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
    // No graphics card to draw with: the same picture worked out here, only the part that is on the screen,
    // coarser while it moves and never more than about a million dots.
    function globeByHand(tx, sub, dpr, R, cx, cy) {
      const x0 = Math.max(0, cx - R), y0 = Math.max(0, cy - R), w = Math.min(S.w, cx + R) - x0, h = Math.min(S.h, cy + R) - y0;
      const q = Math.min(S.fast ? 0.5 : dpr, Math.sqrt((S.fast ? 2.5e5 : 1.2e6) / (w * h))), nw = Math.max(2, Math.round(w * q)), nh = Math.max(2, Math.round(h * q));
      off.width = nw; off.height = nh;
      const oc = off.getContext('2d'), im = oc.createImageData(nw, nh), d = im.data, px = tx.px, TW = tx.W, TH = tx.H;
      const p0 = S.gLat * RAD, sp0 = Math.sin(p0), cp0 = Math.cos(p0), max = maxShade();
      const sd = sub ? Math.sin(sub.lat * RAD) : 0, cd = sub ? Math.cos(sub.lat * RAD) : 0;
      for (let j = 0; j < nh; j++) {
        const y = (cy - y0 - ((j + 0.5) * h) / nh) / R;
        for (let i = 0; i < nw; i++) {
          const x = (x0 + ((i + 0.5) * w) / nw - cx) / R, rr = x * x + y * y;
          if (rr > 1) continue;
          const z = Math.sqrt(1 - rr), sp = z * sp0 + y * cp0, lat = Math.asin(sp);
          const lon = S.gLon * RAD + Math.atan2(x, z * cp0 - y * sp0);
          // blend the four nearest surface pixels (smooth when zoomed in), or just the nearest while dragging
          const fu = ((((lon * DEG + 180) % 360) + 360) % 360) / 360 * TW - 0.5, fv = clamp((90 - lat * DEG) / 180 * TH - 0.5, 0, TH - 1);
          let u0 = Math.floor(fu), v0 = Math.floor(fv);
          const du = fu - u0, dv = fv - v0, u1 = (u0 + 1) % TW, v1 = Math.min(TH - 1, v0 + 1);
          u0 = (u0 + TW) % TW;
          const t = (v0 * TW + u0) * 4, t2 = (v0 * TW + u1) * 4, t3 = (v1 * TW + u0) * 4, t4 = (v1 * TW + u1) * 4;
          let f = 0.5 + 0.5 * Math.pow(z, 0.6); // a little darker towards the edge
          if (sub && max) { const alt = Math.asin(clamp(sp * sd + Math.cos(lat) * cd * Math.cos(lon - sub.lon * RAD), -1, 1)) * DEG; f *= 1 - NIGHT(alt, max); }
          const o = (j * nw + i) * 4;
          if (S.fast) { d[o] = px[t] * f; d[o + 1] = px[t + 1] * f; d[o + 2] = px[t + 2] * f + (1 - f) * 10; }
          else {
            const a = (1 - du) * (1 - dv), bq = du * (1 - dv), c = (1 - du) * dv, e = du * dv;
            d[o] = (px[t] * a + px[t2] * bq + px[t3] * c + px[t4] * e) * f;
            d[o + 1] = (px[t + 1] * a + px[t2 + 1] * bq + px[t3 + 1] * c + px[t4 + 1] * e) * f;
            d[o + 2] = (px[t + 2] * a + px[t2 + 2] * bq + px[t3 + 2] * c + px[t4 + 2] * e) * f + (1 - f) * 10;
          }
          d[o + 3] = 255;
        }
      }
      oc.putImageData(im, 0, 0);
      return [x0, y0, w, h];
    }
    function drawGlobe(sub, dpr) {
      const tx = texture(S.b), R = gR(), cx = S.w / 2, cy = S.h / 2;
      const lit = Gpu.draw(tx, { w: S.w, h: S.h, dpr, globe: true, lon: S.gLon, lat: S.gLat, size: R, sub, max: maxShade() });
      // atmosphere glow
      const col = S.b.col || [150, 170, 200];
      const g = ctx.createRadialGradient(cx, cy, R * 0.96, cx, cy, R * 1.12);
      g.addColorStop(0, `rgba(${col.join(',')},${S.b.r > 5000 ? 0.45 : S.b.hab ? 0.32 : 0.16})`); g.addColorStop(1, `rgba(${col.join(',')},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.12, 0, Math.PI * 2); ctx.fill();
      ctx.imageSmoothingEnabled = true;
      if (lit) ctx.drawImage(lit, 0, 0, S.w, S.h); else ctx.drawImage(off, ...globeByHand(tx, sub, dpr, R, cx, cy));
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
    let list = null, listAt = 0;
    const wide = new Map(), widthOf = (n) => { let w = wide.get(n); if (w == null) wide.set(n, w = ctx.measureText(n).width); return w; };
    function drawPins() {
      // moving the view doesn't change the places: they are asked for again when the page says so, or after a second
      if (!list || Date.now() - listAt > 1000) { list = opt.places ? opt.places() : []; listAt = Date.now(); }
      const sel = opt.selected ? opt.selected() : '';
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
        // a crew member (their shared /showlocation): bigger, with a ring, and always named
        const crew = !!p.crew, big = on || crew;
        if (crew) { ctx.fillStyle = 'rgba(107,227,255,0.22)'; ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = p.color; }
        ctx.beginPath(); ctx.arc(x, y, big ? 5.5 : 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        if (on) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.stroke(); }
        if (!S.labels && !big) continue;
        const tw = widthOf(p.n), bx = x + 7, by = y - 8, box = [bx, by, bx + tw + 8, by + 16];
        if (!big && placed.some((r) => box[0] < r[2] && box[2] > r[0] && box[1] < r[3] && box[3] > r[1])) continue;
        if (box[2] > S.w && !big) continue;
        placed.push(box);
        ctx.fillStyle = on || crew ? 'rgba(10,20,34,.95)' : 'rgba(8,12,22,.78)'; ctx.strokeStyle = on ? '#fff' : crew ? p.color : 'rgba(255,255,255,.18)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, tw + 8, 16, 3) : ctx.rect(bx, by, tw + 8, 16); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#eef3fb'; ctx.fillText(p.n, bx + 4, by + 12);
      }
      S.pins = pins;
      // where you are (from /showlocation, moved on as you fly): a green pin marked "You"
      if (S.me && S.me.body === S.b.n && Number.isFinite(S.me.lat) && Number.isFinite(S.me.lon)) {
        let x, y, c = 1;
        if (globe) [x, y, c] = globeXY(S.me.lat, S.me.lon); else [x, y] = mapXY(S.me.lat, S.me.lon);
        if (c > 0) {
          ctx.fillStyle = 'rgba(60,230,140,0.25)'; ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#3ce68c'; ctx.strokeStyle = '#04140b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.font = 'bold 12px system-ui, sans-serif'; const tw = ctx.measureText('You').width;
          ctx.fillStyle = 'rgba(4,20,11,0.85)'; ctx.strokeStyle = '#3ce68c'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x + 10, y - 22, tw + 10, 17, 3) : ctx.rect(x + 10, y - 22, tw + 10, 17); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#3ce68c'; ctx.fillText('You', x + 15, y - 9);
        }
      }
      if (S.spot) {
        let x, y, c = 1;
        if (globe) [x, y, c] = globeXY(S.spot.lat, S.spot.lon); else [x, y] = mapXY(S.spot.lat, S.spot.lon);
        if (c > 0) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.moveTo(x - 12, y); ctx.lineTo(x - 4, y); ctx.moveTo(x + 4, y); ctx.lineTo(x + 12, y); ctx.moveTo(x, y - 12); ctx.lineTo(x, y - 4); ctx.moveTo(x, y + 4); ctx.lineTo(x, y + 12); ctx.stroke(); }
      }
    }

    function draw() {
      if (!S.b || !cv.isConnected) return;
      // never get stuck on a broken view: a bad number puts that view back to its start
      if (![S.cLon, S.cLat, S.zoom].every(Number.isFinite)) { S.cLon = 0; S.cLat = 0; S.zoom = 1; }
      if (![S.gLon, S.gLat, S.gZoom].every(Number.isFinite)) { S.gLon = 0; S.gLat = 15; S.gZoom = 1; }
      const dpr = size();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, S.w, S.h);
      const sub = N.subStar(S.b, T());
      if (S.mode === 'globe') drawGlobe(sub, dpr);
      else { fixMap(); drawMap(sub, dpr); }
      drawPins();
      wrapEl.querySelector('[data-pv="labels"]').classList.toggle('on', S.labels);
    }
    let raf = 0;
    const soon = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); };
    const again = () => { list = null; wide.clear(); soon(); }; // asked for by the page: its places may have changed
    // zooming without a graphics card: coarse while it moves, sharp a moment later
    let calm = 0;
    const moving = () => { S.fast = true; clearTimeout(calm); calm = setTimeout(() => { if (!drag) { S.fast = false; soon(); } }, 180); };
    const onTex = (n) => { if (S.b && S.b.n === n) soon(); }; // the sharp surface arrived
    redraws.add(onTex);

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
      if (S.mode === 'globe') { S.gZoom = clamp(S.gZoom * f, 0.6, 6); if (!Gpu.ok()) moving(); soon(); return; }
      const before = mapLL(x, y);
      S.zoom = clamp(S.zoom * f, 1, 12);
      if (before && kpd() > 0) { const k = kpd(); S.cLon = before.lon - (x - S.w / 2) / k; S.cLat = before.lat + (y - S.h / 2) / k; }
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
        S.b = b; again();
      },
      // centre on a spot (lat, lon) and mark it
      focus(lat, lon, mark) {
        if (S.mode === 'globe') { S.gLon = lon; S.gLat = clamp(lat, -89, 89); } else { S.cLon = lon; S.cLat = lat; if (S.zoom < 2) S.zoom = 2; }
        S.spot = mark ? { lat, lon } : null; again();
      },
      set(o) {
        // switching between map and globe keeps looking at the same spot
        if (o.mode && o.mode !== S.mode) { if (o.mode === 'globe') { S.gLon = S.cLon; S.gLat = clamp(S.cLat, -89, 89); } else { S.cLon = S.gLon; S.cLat = S.gLat; } }
        Object.assign(S, o); again();
      },
      get: () => ({ mode: S.mode, shadow: S.shadow, labels: S.labels, spot: S.spot }),
      draw: again,
      destroy() { clearTimeout(calm); redraws.delete(onTex); ro.disconnect(); document.removeEventListener('keydown', onKey, true); document.body.classList.remove('pv-open'); },
    };
  }

  return { mount, texture, hasPic, gpu: Gpu };
})();
