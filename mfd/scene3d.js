// One 3D scene for the cockpit's Map and Crew pages (window.Scene3D): planets as lit globes, ships as
// holograms with their shield round them, lines, stars, and labels that follow. Written for this app; the
// ship shapes come from the player's own game files (the /ship-model the hologram uses), the planet
// surfaces are the ones the Locations tab shows (planet-pics).
//
//   const s = Scene3D.create(canvas, labelsBox, { shape: (cls, name) => Promise<unpacked | null>, onPick: (id) => {} })
//   s.set({ bodies, ships, lines, marks })   places are [x, y, z] in km, the same frame for all of them
//   s.look(p, dist, { yaw, pitch, now })     what the camera turns round and from how far (km)
window.Scene3D = (() => {
  'use strict';
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(a[0], a[1], a[2]);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const FOV = 1 / Math.tan((38 * Math.PI) / 360);

  // depth by the logarithm of the distance: a ship of 50 m and a planet 40 million km away fit in one picture
  const HEAD = `#version 300 es
precision highp float; uniform float uAsp; uniform float uF;
vec4 lens(vec3 v) { float w = -v.z; vec4 p = vec4(v.x * uF / uAsp, v.y * uF, 0.0, w); p.z = (2.0 * log2(max(1e-6, 1.0 + w * 4096.0)) / 44.0 - 1.0) * w; return p; }
`;
  const FRAG = '#version 300 es\nprecision highp float; out vec4 o; uniform float uTime; float grid(float v, float e) { float f = abs(fract(v - 0.5) - 0.5) / max(fwidth(v), 1e-6); return (1.0 - min(f, 1.0)) * e; }\n';
  const BODY_V = HEAD + 'layout(location=0) in vec3 aN; uniform vec3 uAt; uniform mat3 uTurn, uView; uniform float uR; out vec3 vN, vV, vB; void main() { vec3 n = uTurn * aN; vec3 v = uAt + uView * (n * uR); vB = aN; vN = uView * n; vV = v; gl_Position = lens(v); }';
  const BODY_F = FRAG + `in vec3 vN, vV, vB; uniform vec3 uCol, uSun, uTint; uniform sampler2D uTex; uniform float uHas, uStar, uSmall, uAir, uGlow;
void main() {
  vec3 n = normalize(vN), e = normalize(-vV); float face = max(0.0, dot(n, e)), rim = pow(1.0 - face, 2.6);
  if (uStar > 0.5) { o = vec4(mix(uCol, vec3(1.0), 0.55 * face) * (0.9 + 0.1 * sin(uTime * 0.7)) + uCol * rim * 0.4, 1.0); return; }
  float lon = atan(vB.y, vB.x) / 6.2831853, lat = asin(clamp(vB.z, -1.0, 1.0)) / 3.14159265;
  vec3 c = uCol;
  if (uHas > 0.5) { vec2 uv = vec2(lon + 0.5, 0.5 - lat); vec2 dx = dFdx(uv), dy = dFdy(uv); if (abs(dx.x) > 0.5) dx.x = 0.0; if (abs(dy.x) > 0.5) dy.x = 0.0; c = textureGrad(uTex, uv, dx, dy).rgb; }
  float day = smoothstep(-0.10, 0.22, dot(n, uSun));
  vec3 lit = c * (0.24 + 0.82 * day);
  float g = max(grid(lon * 24.0, 1.0), grid(lat * 12.0, 1.0)) * 0.10 * smoothstep(0.05, 0.4, face);
  vec3 air = mix(uTint, c, 0.35);
  o = vec4(lit + uTint * g + air * rim * (0.20 + 0.75 * day) * uAir + uTint * uSmall * 0.25, 1.0); o.rgb *= uGlow;
}`;
  const SHIP_V = HEAD + 'layout(location=0) in vec3 aPos; uniform vec3 uAt, uMid, uHalf; uniform mat3 uTurn, uView; uniform float uK; out vec3 vP, vA; void main() { vec3 v = uAt + uView * (uTurn * ((aPos * uHalf + uMid) * uK)); vP = v; vA = aPos * uHalf; gl_Position = lens(v); }';
  const SHIP_F = FRAG + `in vec3 vP, vA; uniform vec3 uCol; uniform float uLine, uDim, uPulse;
uniform int uIlls; uniform vec4 uIll[40]; uniform vec4 uIllCol[40]; // systems in trouble: place and size on the ship, color and strength
vec4 ill() { vec4 a = vec4(0.0); for (int i = 0; i < uIlls; i++) { float d = distance(vA, uIll[i].xyz) / uIll[i].w; if (d < 1.0) { float k = (1.0 - d * d) * uIllCol[i].w; if (k > a.w) a = vec4(uIllCol[i].rgb, k); } } return a; }
void main() {
  if (uLine > 0.0) { o = vec4(mix(uCol, vec3(1.0), 0.3) * uLine * uDim, uLine * uDim); return; }
  vec3 q = vP / max(1e-9, length(dFdx(vP)) + length(dFdy(vP))); vec3 n = normalize(cross(dFdx(q), dFdy(q)));
  float rim = 1.0 - abs(n.z), key = max(0.0, dot(n, normalize(vec3(-0.45, 0.75, 0.48)))), scan = 0.90 + 0.10 * sin(gl_FragCoord.y * 1.4 - uTime * 4.0);
  vec3 c = mix(uCol, vec3(0.75, 0.82, 0.88), 0.42) * (0.16 + 0.62 * key + 0.30 * abs(n.z)) + uCol * pow(rim, 2.4) * 0.9;
  vec4 sick = uIlls > 0 ? ill() : vec4(0.0); c = mix(c * uPulse, sick.rgb * (0.55 + 0.45 * key + 0.35 * rim), sick.w);
  o = vec4(c * scan * uDim, 1.0);
}`;
  const DOME_V = HEAD + 'layout(location=0) in vec3 aN; uniform vec3 uAt, uSize; uniform mat3 uTurn, uView; out vec3 vN, vD; void main() { vec3 v = uAt + uView * (uTurn * (aN * uSize)); vN = uView * (uTurn * (aN / uSize)); vD = aN; gl_Position = lens(v); }';
  const DOME_F = FRAG + `in vec3 vN, vD; uniform vec3 uGood, uWarn, uBad; uniform float uLevel[4], uDim; uniform int uFaces;
void main() {
  int f = uFaces < 2 ? 0 : uFaces == 2 || abs(vD.y) >= abs(vD.x) ? (vD.y >= 0.0 ? 0 : 1) : vD.x < 0.0 ? 2 : 3; float l = uLevel[f];
  float rim = pow(1.0 - abs(normalize(vN).z), 3.0), gap = uFaces == 4 ? smoothstep(0.03, 0.07, abs(abs(vD.y) - abs(vD.x))) : 1.0;
  vec3 c = l < 0.15 ? uBad : l < 0.4 ? uWarn : uGood;
  o = vec4(c * rim * (l <= 0.001 ? 0.10 : 0.25 + 0.75 * l) * gap * uDim, 0.0);
}`;
  const LINE_V = HEAD + 'layout(location=0) in vec4 aP; out float vS; void main() { vS = aP.w; gl_Position = lens(aP.xyz); gl_PointSize = 1.0; }';
  const LINE_F = FRAG + 'in float vS; uniform vec4 uCol; uniform float uDash, uRun; void main() { float a = 1.0; if (uDash > 0.0) { float s = fract(vS * uDash - uTime * uRun); a = smoothstep(0.0, 0.08, s) * (1.0 - smoothstep(0.5, 0.58, s)); a = 0.18 + 0.82 * a; } o = vec4(uCol.rgb * uCol.a * a, uCol.a * a); }';
  const STAR_V = '#version 300 es\nprecision highp float; layout(location=0) in vec4 aS; uniform mat3 uView; uniform float uAsp, uF, uPx; out float vA; void main() { vec3 v = uView * aS.xyz; vA = aS.w; gl_Position = vec4(v.x * uF / uAsp, v.y * uF, -v.z * 0.99999, -v.z); gl_PointSize = (1.0 + aS.w * 1.6) * uPx; }';
  const STAR_F = FRAG + 'in float vA; void main() { float d = length(gl_PointCoord - 0.5); float a = (1.0 - smoothstep(0.2, 0.5, d)) * (0.15 + 0.6 * vA); o = vec4(vec3(0.75, 0.86, 1.0) * a, 0.0); }';

  // the planets' surfaces: the app's own files, asked for once a globe is big enough to see them
  const pics = new Map();
  function pic(name, then) {
    if (pics.has(name)) return pics.get(name);
    pics.set(name, null);
    const s = document.createElement('script');
    s.src = 'planet-pics/' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.js';
    s.onerror = () => s.remove();
    s.onload = () => { s.remove(); const url = (window.PlanetPics || {})[name]; if (!url) return; delete window.PlanetPics[name]; const im = new Image(); im.onload = () => { pics.set(name, im); then(); }; im.src = url; };
    document.head.appendChild(s);
    return null;
  }

  function create(canvas, box, opts = {}) {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'low-power' });
    if (!gl) return null;
    const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    let P = {}, ball = null, stars = null, lineBuf = null, lost = false, raf = 0, last = 0, dirty = true;
    const shapes = new Map(), texs = new Map(), tags = new Map();
    let scene = { bodies: [], ships: [], lines: [], marks: [] }, col = { good: [0.37, 0.85, 0.96], warn: [1, 0.71, 0.25], bad: [1, 0.3, 0.37] };
    const cam = { at: [0, 0, 0], dist: 1000, yaw: 0.6, pitch: 0.5 }, to = { at: [0, 0, 0], dist: 1000, yaw: 0.6, pitch: 0.5 }; let min = 1, max = 1e9, turnBy = 0, freeUntil = 0;

    function build(v, f) {
      const p = gl.createProgram();
      for (const [t, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, src); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x) || 'shader'); gl.attachShader(p, x); }
      gl.linkProgram(p); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); }
      return { p, u };
    }
    const buf = (kind, data, how = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, how); return b; };
    function setup() {
      P = { body: build(BODY_V, BODY_F), ship: build(SHIP_V, SHIP_F), dome: build(DOME_V, DOME_F), line: build(LINE_V, LINE_F), star: build(STAR_V, STAR_F) };
      const W = 144, H = 72, v = [], ix = [];
      for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) { const la = (0.5 - y / H) * Math.PI, lo = (x / W - 0.5) * 2 * Math.PI; v.push(Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)); }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = y * (W + 1) + x, b = a + W + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
      ball = { vao: gl.createVertexArray(), n: ix.length }; gl.bindVertexArray(ball.vao);
      buf(gl.ARRAY_BUFFER, new Float32Array(v)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); buf(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix));
      let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, sv = [];
      for (let i = 0; i < 900; i++) { const z = rnd() * 2 - 1, a = rnd() * 6.2832, r = Math.sqrt(1 - z * z); sv.push(r * Math.cos(a), r * Math.sin(a), z, rnd() ** 4); }
      stars = { vao: gl.createVertexArray(), n: 900 }; gl.bindVertexArray(stars.vao); buf(gl.ARRAY_BUFFER, new Float32Array(sv)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
      lineBuf = { vao: gl.createVertexArray() }; gl.bindVertexArray(lineBuf.vao); lineBuf.b = buf(gl.ARRAY_BUFFER, new Float32Array(4), gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
      for (const [k, s] of shapes) if (s && s.raw) shapes.set(k, solid(s.raw)); texs.clear();
    }
    function solid(raw) {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      buf(gl.ARRAY_BUFFER, raw.pos); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 6, 0);
      const ln = window.Holo3D.edges(raw), tb = buf(gl.ELEMENT_ARRAY_BUFFER, raw.idx); gl.bindVertexArray(null); const lb = buf(gl.ELEMENT_ARRAY_BUFFER, ln);
      const big = Math.max(...raw.half);
      return { raw, vao, tb, lb, n: raw.idx.length, nl: ln.length, big, dome: raw.half.map((h) => Math.max(h, big * 0.34) * 1.28) };
    }
    const keyOf = (s) => (s.cls || '') + '|' + (s.ship || '');
    function shapeOf(s) {
      const k = keyOf(s); if (k === '|') return null;
      if (!shapes.has(k)) { shapes.set(k, null); Promise.resolve(opts.shape(s.cls || '', s.ship || '')).then((raw) => { if (raw && !lost) { shapes.set(k, solid(raw)); wake(); } }).catch(() => {}); }
      return shapes.get(k);
    }
    function texOf(b) {
      const im = pic(b.name, wake); if (!im) return null;
      if (!texs.has(b.name)) {
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); texs.set(b.name, t);
      }
      return texs.get(b.name);
    }

    // ---- labels: buttons over the picture that go with their thing; the ones that matter most keep their place
    function label(id, html, cls, x, y, w, order, dim) {
      let t = tags.get(id);
      if (!t) { const el = document.createElement('button'); el.type = 'button'; el.dataset.pick = id; box.append(el); t = { el }; tags.set(id, t); }
      if (t.html !== html) { t.el.innerHTML = html; t.html = html; t.size = null; }
      const c = 's3 ' + (cls || ''); if (t.cls !== c) { t.el.className = c; t.cls = c; t.size = null; }
      Object.assign(t, { x, y, w, order, dim, used: true });
    }
    function place(W, H) {
      const list = [];
      for (const [id, t] of tags) { if (!t.used) { t.el.remove(); tags.delete(id); } else { t.used = false; list.push(t); } }
      list.sort((a, b) => b.order - a.order); const taken = [];
      for (const t of list) {
        if (!t.size) t.size = [t.el.offsetWidth || 80, t.el.offsetHeight || 16];
        const [w, h] = t.size, x = Math.round(t.x - w / 2); let y = Math.round(t.y), show = t.w > 0 && x > -w && x < W && y > -h && y < H;
        const hits = (yy) => taken.find((r) => x < r[0] + r[2] + 3 && x + w + 3 > r[0] && yy < r[1] + r[3] + 1 && yy + h + 1 > r[1]);
        if (show && t.order < 28) show = !hits(y);
        else if (show) for (let n = 0, r; n < 6 && (r = hits(y)); n++) y = r[1] + r[3] + 3; // people, calls for help and planets always show: below what is in the way
        if (show) taken.push([x, y, w, h]);
        const st = show ? `translate(${Math.max(2, Math.min(W - w - 2, x))}px, ${y}px)` : ''; if (t.st !== st) { t.st = st; t.el.style.transform = st; t.el.style.visibility = show ? '' : 'hidden'; }
        const o = t.dim ? '0.45' : ''; if (t.o !== o) { t.o = o; t.el.style.opacity = o; }
      }
    }

    function wake() { dirty = true; if (!raf && !lost) raf = requestAnimationFrame(draw); }
    function draw(now) {
      raf = 0; if (lost || !P.ship || !canvas.isConnected) return;
      raf = requestAnimationFrame(draw);
      if (document.hidden || now - last < (still && !dirty ? 200 : 30)) return;
      const dt = Math.min(0.1, (now - last) / 1000); last = now; dirty = false;
      const r = canvas.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return;
      const ratio = Math.min(2, window.devicePixelRatio || 1), W = Math.round(r.width * ratio), H = Math.round(r.height * ratio);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      const k = still ? 1 : 1 - Math.exp(-dt * 5); if (turnBy && now > freeUntil && !still) to.yaw += dt * turnBy;
      cam.at = add(cam.at, sub(to.at, cam.at), k); cam.dist *= (to.dist / cam.dist) ** k; cam.yaw += (to.yaw - cam.yaw) * k; cam.pitch += (to.pitch - cam.pitch) * k;
      const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
      const X = [cy, sy, 0], Z = [sy * cp, -cy * cp, sp], Y = cross(Z, X), eye = add(cam.at, Z, cam.dist), unitK = 1 / cam.dist; // axes: right, back to the viewer, up
      const view = [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2]], see = (p) => { const d = sub(p, eye); return [dot(d, X) * unitK, dot(d, Y) * unitK, dot(d, Z) * unitK]; }, turned = (d) => [dot(d, X), dot(d, Y), dot(d, Z)];
      const asp = W / H, px = 2 / (FOV * r.height), t = still ? 0 : now / 1000; // px: how much one pixel is, one unit away
      const screen = (v) => { const w = -v[2]; return w <= 1e-9 ? null : [(v[0] * FOV / asp / w * 0.5 + 0.5) * r.width, (0.5 - v[1] * FOV / w * 0.5) * r.height, w]; };
      gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const use = (q) => { gl.useProgram(q.p); gl.uniform1f(q.u.uAsp, asp); gl.uniform1f(q.u.uF, FOV); gl.uniform1f(q.u.uTime, t); if (q.u.uView) gl.uniformMatrix3fv(q.u.uView, false, view); };
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      use(P.star); gl.uniform1f(P.star.u.uPx, ratio); gl.bindVertexArray(stars.vao); gl.drawArrays(gl.POINTS, 0, stars.n);

      // the globes: at their real size, or a few pixels when that is smaller than you could see
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); use(P.body); gl.bindVertexArray(ball.vao); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CCW); gl.uniform1i(P.body.u.uTex, 0); gl.activeTexture(gl.TEXTURE0);
      const discs = [];
      for (const b of scene.bodies) {
        const v = see(b.p), d = len(v), real = b.r * unitK, R = Math.max(real, (b.min || 3) * px * d), big = R / (px * d); // big: how many pixels from its middle to its edge
        const s = screen(v); if (s && b.label) label(b.id, b.label, b.cls, s[0], s[1] + big + 5, s[2], b.order || 10, false);
        discs.push({ v, R: real, b });
        if (!s && d > R * 3) continue;
        const u = P.body.u, tex = !b.star && big > 26 ? texOf(b) : null, m = b.m || [1, 0, 0, 0, 1, 0, 0, 0, 1];
        gl.uniform3fv(u.uAt, v); gl.uniform1f(u.uR, R); gl.uniformMatrix3fv(u.uTurn, false, m); gl.uniform3fv(u.uCol, b.col || [0.5, 0.6, 0.7]); gl.uniform3fv(u.uTint, col.good); gl.uniform1f(u.uStar, b.star ? 1 : 0);
        gl.uniform1f(u.uSmall, big < 14 ? 1 : 0); gl.uniform1f(u.uAir, b.air == null ? 0.8 : b.air); gl.uniform1f(u.uGlow, b.glow || 1); gl.uniform1f(u.uHas, tex ? 1 : 0); if (tex) gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform3fv(u.uSun, turned(b.sun || [0.3, -0.5, 0.8])); gl.drawElements(gl.TRIANGLES, ball.n, gl.UNSIGNED_SHORT, 0);
      }
      gl.disable(gl.CULL_FACE);
      const hidden = (v, own) => discs.some(({ v: c, R, b }) => { if (!R || b.id === own) return false; const d = len(v), n = [v[0] / d, v[1] / d, v[2] / d], a = dot(c, n); if (a <= 0 || a >= d) return false; const q = dot(c, c) - a * a; return q < R * R * 0.992 && a - Math.sqrt(R * R - q) < d * 0.9995; });

      use(P.line); gl.bindVertexArray(lineBuf.vao); gl.bindBuffer(gl.ARRAY_BUFFER, lineBuf.b); gl.depthMask(false);
      for (const l of scene.lines) {
        const pts = l.pts, out = new Float32Array(pts.length * 4); let s = 0;
        pts.forEach((p, i) => { if (i) s += len(sub(p, pts[i - 1])); const v = see(p); out[i * 4] = v[0]; out[i * 4 + 1] = v[1]; out[i * 4 + 2] = v[2]; out[i * 4 + 3] = s; }); for (let i = 0; i < pts.length; i++) out[i * 4 + 3] /= s || 1;
        gl.bufferData(gl.ARRAY_BUFFER, out, gl.DYNAMIC_DRAW); gl.uniform4fv(P.line.u.uCol, [...(l.col || col.good), l.alpha == null ? 0.5 : l.alpha]); gl.uniform1f(P.line.u.uDash, l.dash || 0); gl.uniform1f(P.line.u.uRun, l.run || 0); gl.drawArrays(gl.LINE_STRIP, 0, pts.length);
      }
      gl.depthMask(true);

      // the ships: always big enough to recognize; ones on top of each other stand side by side
      const seen = [];
      for (const s of scene.ships) {
        const v = see(s.p), d = len(v), size = s.size ? s.size * unitK * (s.real && shapes.get(keyOf(s)) ? Math.max(0.62, Math.min(1.3, 0.3 + 0.36 * Math.log10(shapes.get(keyOf(s)).big))) : 1) : Math.max((s.px || 34) * px * d, (s.len || 0) * unitK), sc = screen(v); if (!sc) continue;
        const pr = size / (px * d) / 2; let n = 0; // half its length on the screen, in pixels
        while (!s.size && n < 12 && seen.some((o) => Math.hypot(o[0] - sc[0], o[1] - sc[1]) < (o[2] + pr) * 0.95)) { n++; const a = n * 2.4, q = (1.5 + 0.35 * n) * pr; sc[0] = (v[0] * FOV / asp / -v[2] * 0.5 + 0.5) * r.width + Math.cos(a) * q; sc[1] = (0.5 - v[1] * FOV / -v[2] * 0.5) * r.height + Math.sin(a) * q * 0.8; }
        seen.push([sc[0], sc[1], pr]);
        if (n) { v[0] = (sc[0] / r.width - 0.5) * 2 * asp * -v[2] / FOV; v[1] = (0.5 - sc[1] / r.height) * 2 * -v[2] / FOV; }
        const back = !s.size && hidden(v, null), dim = back ? 0.35 : s.old ? 0.55 : 1, up = unit(s.up || [0, 0, 1]); let f = s.fwd ? unit(s.fwd) : [0, 1, 0]; const rt = unit(cross(f, up)); f = cross(up, rt);
        const turn = [...rt, ...f, ...up], g = shapeOf(s), c = s.col || col.good, K = size / (g ? g.big * 2 : 1);
        if (g) {
          if (back) gl.disable(gl.DEPTH_TEST);
          const u = P.ship.u; use(P.ship); gl.bindVertexArray(g.vao); gl.uniform3fv(u.uAt, v); gl.uniform3fv(u.uMid, [0, 0, 0]); gl.uniform3fv(u.uHalf, g.raw.half); gl.uniformMatrix3fv(u.uTurn, false, turn); gl.uniform1f(u.uK, K); gl.uniform3fv(u.uCol, s.hurt ? (s.hurt === 'bad' ? col.bad : col.warn) : c); gl.uniform1f(u.uDim, dim);
          gl.uniform1f(u.uPulse, s.hurt === 'bad' && !still ? 0.75 + 0.25 * Math.sin(t * 6) : 1); gl.uniform1f(u.uLine, 0);
          const ills = (s.ills || []).slice(0, 40), mid = g.raw.mid || [0, 0, 0]; gl.uniform1i(u.uIlls, ills.length); // where its damage sits: amber steady, red beating
          if (ills.length) { gl.uniform4fv(u.uIll, ills.flatMap((k) => [k.p[0] - mid[0], k.p[1] - mid[1], k.p[2] - mid[2], g.big * 0.26])); gl.uniform4fv(u.uIllCol, ills.flatMap((k) => [...(k.bad ? col.bad : col.warn), k.bad && !still ? 0.75 + 0.25 * Math.sin(t * 6) : 0.85])); }
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.tb); if (!s.size) gl.disable(gl.DEPTH_TEST); else gl.enable(gl.DEPTH_TEST);
          // small on the map: drawn over the globe it is on, but with its own depth kept right
          if (!s.size) { gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); }
          gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0);
          if (pr > 14) { gl.depthFunc(gl.LEQUAL); gl.uniform1f(u.uLine, Math.min(0.55, pr / 90)); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.lb); gl.drawElements(gl.LINES, g.nl, gl.UNSIGNED_INT, 0); gl.depthFunc(gl.LESS); }
          if (s.faces && s.faces.length) {
            const q = P.dome.u; use(P.dome); gl.bindVertexArray(ball.vao); gl.depthMask(false); gl.uniform3fv(q.uAt, v); gl.uniform3fv(q.uSize, g.dome.map((x) => x * K)); gl.uniformMatrix3fv(q.uTurn, false, turn); gl.uniform1i(q.uFaces, s.faces.length); gl.uniform1fv(q.uLevel, [0, 1, 2, 3].map((i) => s.faces[i] || 0));
            gl.uniform3fv(q.uGood, col.good); gl.uniform3fv(q.uWarn, col.warn); gl.uniform3fv(q.uBad, col.bad); gl.uniform1f(q.uDim, dim); gl.enable(gl.CULL_FACE); gl.drawElements(gl.TRIANGLES, ball.n, gl.UNSIGNED_SHORT, 0); gl.disable(gl.CULL_FACE); gl.depthMask(true);
          }
        }
        if (s.label) label(s.id, s.label, s.tag || '', sc[0], sc[1] + (g ? pr * (s.size ? 0.62 : 0.8) : 0) + 6, sc[2], s.order || 95, back);
      }
      for (const m of scene.marks) { const v = see(m.p), s = screen(v); if (s) label(m.id, m.label, m.cls, s[0], s[1] - 7, s[2], m.order || 40, hidden(v, null)); }
      place(r.width, r.height);
      gl.bindVertexArray(null);
    }

    // ---- turning (drag), zooming (wheel, pinch) and picking (a label)
    const fingers = new Map(); let pinch = 0;
    const zoomBy = (f) => { to.dist = Math.max(min, Math.min(max, to.dist * f)); freeUntil = performance.now() + 6000; wake(); };
    canvas.addEventListener('pointerdown', (e) => { try { canvas.setPointerCapture(e.pointerId); } catch {} fingers.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; });
    canvas.addEventListener('pointermove', (e) => {
      const f = fingers.get(e.pointerId); if (!f) return;
      if (fingers.size > 1) { fingers.set(e.pointerId, [e.clientX, e.clientY]); const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomBy(pinch / d); pinch = d; return; }
      to.yaw -= (e.clientX - f[0]) * 0.006; to.pitch = Math.max(-1.45, Math.min(1.5, to.pitch + (e.clientY - f[1]) * 0.006)); freeUntil = performance.now() + 6000; fingers.set(e.pointerId, [e.clientX, e.clientY]); wake();
    });
    for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, (e) => { fingers.delete(e.pointerId); pinch = 0; });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(Math.exp(Math.max(-1, Math.min(1, e.deltaY / 240)))); }, { passive: false });
    box.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(Math.exp(Math.max(-1, Math.min(1, e.deltaY / 240)))); }, { passive: false });
    box.addEventListener('click', (e) => { const b = e.target.closest('[data-pick]'); if (b && opts.onPick) { e.stopPropagation(); opts.onPick(b.dataset.pick); } });
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { lost = false; try { setup(); wake(); } catch {} });
    setup();
    return {
      set(s) { scene = { bodies: s.bodies || [], ships: s.ships || [], lines: s.lines || [], marks: s.marks || [] }; wake(); },
      colors(c) { if (c) { col = c; wake(); } },
      look(p, dist, o = {}) { to.at = p.slice(); if (dist) to.dist = dist; if (o.yaw != null) to.yaw = o.yaw; if (o.pitch != null) to.pitch = o.pitch; if (o.min) min = o.min; if (o.max) max = o.max; if ('turn' in o) turnBy = o.turn; if (o.now) Object.assign(cam, to, { at: to.at.slice() }); wake(); },
      zoomBy, wake, get dist() { return to.dist; }, get at() { return to.at.slice(); },
    };
  }
  return { create, sub, add, len, unit, cross, dot };
})();
