// The cockpit's 3D hologram (window.Holo3D): the ship's shape, read from the player's own game files by
// the desktop app (src/core/ship-model.js), turning inside its shield. Plain WebGL 2, no library.
// Each shield face glows by how strong it is, flashes when it's hit and goes dark when it's down.
(function () {
  'use strict';
  const VS = (body, extra = '') => `#version 300 es
precision highp float;
uniform mat3 uRot; uniform vec3 uFit; uniform vec2 uMove; uniform float uDepth; ${extra}
out vec3 vPos;
vec4 place(vec3 p) { vec3 q = uRot * p; vPos = q; float w = 1.0 - q.z * uDepth * 0.22; return vec4(q.x * uFit.x + uMove.x * w, q.y * uFit.y + uMove.y * w, -q.z * uFit.z * w, w); }
${body}`;
  const SHIP_V = VS('uniform vec3 uMid, uHalf, uAt; uniform mat3 uTurn; layout(location=0) in vec3 aPos; void main() { gl_Position = place(uTurn * (aPos * uHalf + uMid) + uAt); }');
  const SHIP_F = `#version 300 es
precision highp float;
in vec3 vPos; out vec4 o; uniform vec3 uCol, uHull; uniform float uTime, uLine, uPulse, uSolid, uNew;
void main() {
  float scan = 0.86 + 0.14 * sin(gl_FragCoord.y * 1.3 - uTime * 4.0);
  if (uLine > 0.0) { o = vec4(mix(uCol, vec3(1.0), 0.35) * uLine * scan * uPulse, uLine); return; }
  vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
  float rim = 1.0 - abs(n.z), light = max(0.0, dot(n, normalize(vec3(-0.35, 0.8, 0.5))));
  if (uSolid > 0.0) { // the close-up view: plainer light, so shapes and panels read clearly
    float key = max(0.0, dot(n, normalize(vec3(-0.45, 0.75, 0.48)))), fill = max(0.0, dot(n, normalize(vec3(0.8, 0.1, 0.55)))), low = max(0.0, -n.y);
    float shine = pow(max(0.0, dot(n, normalize(vec3(-0.25, 0.42, 0.87)))), 40.0);
    vec3 c = mix(uHull, uCol, uNew * 0.75) * (0.08 + 0.62 * key + 0.16 * fill + 0.36 * abs(n.z)) + uCol * (0.05 + 0.10 * low + 0.34 * pow(rim, 3.0)) + vec3(0.16) * shine + uCol * uNew * 0.35;
    o = vec4(c, 1.0); return;
  }
  float s = (0.10 + 0.34 * light + 0.75 * pow(rim, 2.4)) * scan * uPulse;
  o = vec4(uCol * s + vec3(pow(rim, 5.0) * 0.25), 0.88);
}`;
  const SHIELD_V = VS('layout(location=0) in vec3 aDir; layout(location=1) in vec3 aBary; out vec3 vDir, vBary, vN; void main() { vDir = aDir; vBary = aBary; vN = normalize(uRot * (aDir / uSize)); gl_Position = place(aDir * uSize); }', 'uniform vec3 uSize;');
  const SHIELD_F = `#version 300 es
precision highp float;
in vec3 vPos, vDir, vBary, vN; out vec4 o;
uniform vec3 uGood, uWarn, uBad; uniform float uLevel[4], uHit[4], uTime, uFade; uniform int uFaces;
int face(vec3 d) { if (uFaces == 1) return 0; if (uFaces == 2 || abs(d.y) >= abs(d.x)) return d.y >= 0.0 ? 0 : 1; return d.x < 0.0 ? 2 : 3; }
void main() {
  int f = face(vDir); float l = uLevel[f], hit = uHit[f];
  vec3 c = l < 0.15 ? uBad : l < 0.35 ? uWarn : uGood;
  float rim = pow(1.0 - abs(normalize(vN).z), 2.2);
  vec3 e = fwidth(vBary); vec3 b = smoothstep(vec3(0.0), e * 1.3, vBary); float line = 1.0 - min(b.x, min(b.y, b.z));
  float gap = uFaces == 1 ? 1.0 : uFaces == 2 ? smoothstep(0.0, 0.035, abs(vDir.y)) : smoothstep(0.05, 0.075, abs(abs(vDir.y) - abs(vDir.x))); // quadrant: four shields, apart from each other
  float edge = uFaces == 4 ? (1.0 - smoothstep(0.075, 0.105, abs(abs(vDir.y) - abs(vDir.x)))) * gap : 0.0; // and each with its own edge
  float weak = l < 0.35 && l > 0.0 ? 0.75 + 0.25 * sin(uTime * 9.0) : 1.0;
  float a = (rim * 0.85 + line * 0.10 + edge * 0.35 + 0.015) * (0.12 + 0.88 * l) * weak * gap + hit * (0.35 + rim * 0.5 + line * 0.5);
  if (l <= 0.001) a = (line * 0.05 + rim * 0.10 + edge * 0.12) * gap + hit * 0.4;
  o = vec4(mix(c, vec3(1.0), hit * 0.5) * a * uFade, 0.0); // light on top of what's behind it
}`;

  // a ball of even triangles (an icosahedron, split three times), each corner marked for the grid lines
  function ball() {
    const t = (1 + Math.sqrt(5)) / 2, n = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
    const P = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(n);
    let T = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]].map((f) => f.map((i) => P[i]));
    const m = (a, b) => n(a.map((x, i) => (x + b[i]) / 2));
    for (let k = 0; k < 3; k++) T = T.flatMap(([a, b, c]) => { const x = m(a, b), y = m(b, c), z = m(c, a); return [[a, x, z], [x, b, y], [z, y, c], [x, y, z]]; });
    const out = [], B = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    for (const f of T) f.forEach((v, i) => out.push(...v, ...B[i]));
    return new Float32Array(out);
  }

  function unpack(buf) {
    const d = new DataView(buf);
    if (buf.byteLength < 36 || d.getUint32(0, true) !== 0x31534f44) throw new Error('not a ship shape');
    const nv = d.getUint32(4, true), ni = d.getUint32(8, true), f3 = (o) => [0, 4, 8].map((k) => d.getFloat32(o + k, true));
    if (buf.byteLength !== 36 + ((nv * 6 + 3) & ~3) + ni * 4) throw new Error('a cut off ship shape');
    return { mid: f3(12), half: f3(24), pos: new Int16Array(buf, 36, nv * 3), idx: new Uint32Array(buf, buf.byteLength - ni * 4, ni) };
  }

  // the lines a drawing of the ship would have: where two surfaces meet at an angle, and open edges
  function edges({ half, pos, idx }) {
    const nv = pos.length / 3, seen = new Map(), out = [], P = (i, a) => (pos[i * 3 + a] / 32767) * half[a];
    const nrm = new Float32Array(idx.length);
    for (let i = 0; i < idx.length; i += 3) {
      const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]], u = [0, 1, 2].map((k) => P(b, k) - P(a, k)), v = [0, 1, 2].map((k) => P(c, k) - P(a, k));
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
      for (let k = 0; k < 3; k++) nrm[i + k] = n[k] / l;
      for (const [p, q] of [[a, b], [b, c], [c, a]]) {
        const key = p < q ? p * nv + q : q * nv + p, o = seen.get(key);
        if (o == null) seen.set(key, i);
        else if (o >= 0) { seen.set(key, -1); if (Math.abs(nrm[o] * nrm[i] + nrm[o + 1] * nrm[i + 1] + nrm[o + 2] * nrm[i + 2]) < 0.82) out.push(p, q); }
      }
    }
    for (const [key, o] of seen) if (o >= 0) out.push(Math.floor(key / nv), key % nv);
    return new Uint32Array(out);
  }

  // opts.controls: zoom (wheel, pinch) and move (right or Shift drag, two fingers) as well as turning
  // opts.solid: the close-up look (the DPS Calculator) instead of the cockpit's see-through one
  const ONE = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  function create(canvas, opts = {}) {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, powerPreference: 'low-power' });
    if (!gl) return null;
    let ready = false, ship = null, raw = null, prog = {}, sh = null, raf = 0, last = 0, lost = false;
    let fitted = [], models = new Map(); // the parts on the ship: [{ key, m, fresh }], and their shapes
    let yaw = -0.7, pitch = 0.38, zoom = 1, zoomTo = 1, move = [0, 0], spin = true, shield = true, partsOn = true, freeUntil = 0;
    const fingers = new Map(); let pinch = null, elsewhere = 0;
    const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const S = { faces: [], hull: null, hit: [0, 0, 0, 0], col: [[0.37, 0.85, 0.96], [1, 0.71, 0.25], [1, 0.3, 0.37]] };

    function build(v, f) {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); }
      gl.linkProgram(p);
      const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); }
      return { p, u };
    }
    const buffer = (kind, data) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b; };
    function setup() {
      prog = { ship: build(SHIP_V, SHIP_F), shield: build(SHIELD_V, SHIELD_F) };
      const b = ball(); sh = { vao: gl.createVertexArray(), n: b.length / 6 };
      gl.bindVertexArray(sh.vao); buffer(gl.ARRAY_BUFFER, b);
      for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); }
      gl.bindVertexArray(null); ready = true;
    }
    const drop = (x) => { if (x && x.vao) { gl.deleteVertexArray(x.vao); for (const b of x.bufs) gl.deleteBuffer(b); } };
    function solid(m) {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const vb = buffer(gl.ARRAY_BUFFER, m.pos); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 6, 0);
      const ln = edges(m), tb = buffer(gl.ELEMENT_ARRAY_BUFFER, m.idx); gl.bindVertexArray(null);
      const lb = buffer(gl.ELEMENT_ARRAY_BUFFER, ln);
      return { ...m, vao, tb, lb, bufs: [vb, tb, lb], nl: ln.length };
    }
    function upload(m) {
      drop(ship); const x = solid(m);
      // the shield: an egg round the whole ship, never flatter than a third of its width
      const big = Math.max(...m.half), e = m.half.map((h) => Math.max(h, big * 0.3)); let k = 0;
      for (let i = 0; i < m.pos.length; i += 3) { let d = 0; for (let a = 0; a < 3; a++) d += ((m.pos[i + a] / 32767) * m.half[a] / e[a]) ** 2; if (d > k) k = d; }
      ship = { ...x, e, k, size: e.map((v) => v * Math.sqrt(k) * 1.05) };
      room();
    }
    // the shield (and the view) reach round what sticks out: a gun's barrel, a turret
    function room() {
      if (!ship) return;
      let k = ship.k;
      for (const { key, m } of fitted) {
        const p = models.get(key); if (!p || !p.vao) continue;
        for (let i = 0; i < p.pos.length; i += 3) {
          const q = [0, 1, 2].map((a) => (p.pos[i + a] / 32767) * p.half[a] + p.mid[a]); let d = 0;
          for (let r = 0; r < 3; r++) d += ((m[r * 4] * q[0] + m[r * 4 + 1] * q[1] + m[r * 4 + 2] * q[2] + m[r * 4 + 3] - ship.mid[r]) / ship.e[r]) ** 2;
          if (d > k) k = d;
        }
      }
      ship.size = ship.e.map((v) => v * Math.sqrt(k) * 1.05);
    }
    const resize = () => { const r = Math.min(2, window.devicePixelRatio || 1), w = Math.round(canvas.clientWidth * r), h = Math.round(canvas.clientHeight * r); if (w && h && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; } return w && h; };

    function draw(now) {
      raf = requestAnimationFrame(draw);
      if (now - last < 32 || lost || !ship || !ready || document.hidden || !canvas.isConnected || !resize()) return; // 30 a second, only when seen
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      zoom += (zoomTo - zoom) * (still ? 1 : Math.min(1, dt * 12));
      if (!fingers.size && now > freeUntil && spin && !still) yaw += dt * (opts.solid ? 0.22 : 0.35);
      for (let i = 0; i < 4; i++) S.hit[i] = Math.max(0, S.hit[i] - dt * 1.8);
      const t = still ? 0 : now / 1000, [ex, ey, ez] = ship.size, wide = Math.max(ex, ey), asp = canvas.width / canvas.height;
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      // ship axes (x right, y forward, z up) to the screen (x right, y up, z to the viewer), by columns
      const rot = [cy, sy * sp, -sy * cp, -sy, cy * sp, -cy * cp, 0, cp, sp];
      const s = Math.min(asp / wide, 1 / Math.hypot(ez * cp, wide * sp)) * 0.86 * zoom, fit = [s / asp, s, 0.7 / (wide * 1.3)];
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE);
      const common = (q) => { gl.useProgram(q.p); gl.uniformMatrix3fv(q.u.uRot, false, rot); gl.uniform3fv(q.u.uFit, fit); gl.uniform2fv(q.u.uMove, move); gl.uniform1f(q.u.uDepth, 1 / wide); gl.uniform1f(q.u.uTime, t); };
      const a = prog.ship, hull = S.hull, c = S.col[hull == null || hull >= 0.5 ? 0 : hull >= 0.25 ? 1 : 2];
      // the ship, then every part on it, each with its own place and turn
      const each = (fn) => {
        gl.bindVertexArray(ship.vao); gl.uniform3f(a.u.uMid, 0, 0, 0); gl.uniform3fv(a.u.uHalf, ship.half); gl.uniform3f(a.u.uAt, 0, 0, 0); gl.uniformMatrix3fv(a.u.uTurn, false, ONE); gl.uniform3f(a.u.uHull, 0.50, 0.55, 0.61); gl.uniform1f(a.u.uNew, 0); fn(ship, null);
        for (const f of fitted) {
          if (!partsOn && !f.hull) continue;
          if (f.hull) gl.uniform3f(a.u.uHull, 0.50, 0.55, 0.61); else gl.uniform3f(a.u.uHull, 0.66, 0.64, 0.58);
          const p = models.get(f.key), m = f.m; if (!p || !p.vao) continue;
          gl.bindVertexArray(p.vao); gl.uniform3fv(a.u.uMid, p.mid); gl.uniform3fv(a.u.uHalf, p.half); gl.uniform1f(a.u.uNew, f.fresh ? Math.max(0, 1 - (now - f.fresh) / 2600) : 0);
          gl.uniform3f(a.u.uAt, m[3] - ship.mid[0], m[7] - ship.mid[1], m[11] - ship.mid[2]); gl.uniformMatrix3fv(a.u.uTurn, false, [m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]]); fn(p, f);
        }
      };
      common(a); gl.uniform3fv(a.u.uCol, c);
      gl.uniform1f(a.u.uPulse, hull != null && hull < 0.25 && !still ? 0.75 + 0.25 * Math.sin(t * 7) : 1); gl.uniform1f(a.u.uLine, 0); gl.uniform1f(a.u.uSolid, opts.solid ? 1 : 0);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1); gl.disable(gl.BLEND); each((x) => { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, x.tb); gl.drawElements(gl.TRIANGLES, x.idx.length, gl.UNSIGNED_INT, 0); }); gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
      const lines = opts.solid ? Math.max(0.03, Math.min(0.14, 0.1 * zoom * (canvas.height / 700) * Math.sqrt(40000 / Math.max(ship.nl, 1)))) : Math.max(0.19, Math.min(0.3, 0.3 * canvas.height * zoom / 420)); // fainter lines on a small view: they'd run together
      each((x, f) => { gl.uniform1f(a.u.uLine, f && !f.hull ? lines * Math.min(1, 0.25 + zoom * 0.08) : lines); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, x.lb); gl.drawElements(gl.LINES, x.nl, gl.UNSIGNED_INT, 0); });
      // a part just swapped in shines through the hull for a moment: many guns sit under a wing
      if (partsOn && !lost && fitted.some((f) => f.fresh && now - f.fresh < 2600)) {
        gl.disable(gl.DEPTH_TEST);
        each((x, f) => { const left = f && f.fresh ? 1 - (now - f.fresh) / 2600 : 0; if (left <= 0) return; gl.uniform1f(a.u.uLine, 0.55 * Math.min(1, left * 1.6)); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, x.tb); gl.drawElements(gl.TRIANGLES, x.idx.length, gl.UNSIGNED_INT, 0); });
        gl.enable(gl.DEPTH_TEST);
      }
      const fade = Math.max(0, Math.min(1, 1.9 - zoom * 0.55)) * (opts.solid ? 0.42 : 1); // out of the way when you're close
      if (S.faces.length && shield && fade > 0) {
        const b = prog.shield, n = S.faces.length;
        common(b); gl.uniform1f(b.u.uFade, fade); gl.uniform3fv(b.u.uSize, ship.size); gl.uniform1i(b.u.uFaces, n);
        gl.uniform1fv(b.u.uLevel, [0, 1, 2, 3].map((i) => S.faces[i] || 0)); gl.uniform1fv(b.u.uHit, S.hit);
        gl.uniform3fv(b.u.uGood, S.col[0]); gl.uniform3fv(b.u.uWarn, S.col[1]); gl.uniform3fv(b.u.uBad, S.col[2]);
        gl.bindVertexArray(sh.vao); gl.drawArrays(gl.TRIANGLES, 0, sh.n);
      }
      gl.depthMask(true); gl.bindVertexArray(null);
    }

    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; ready = false; ship = null; for (const [k, m] of models) models.set(k, m && m.pos ? { pos: m.pos, idx: m.idx, mid: m.mid, half: m.half } : m); });
    canvas.addEventListener('webglcontextrestored', () => { lost = false; try { setup(); for (const [k, m] of models) if (m) models.set(k, solid(m)); if (raw) upload(raw); } catch {} });
    // ---- turning, zooming and moving. One finger or the left button turns; right button, Shift or two
    // fingers move; wheel or pinch zooms toward the pointer; double click starts over.
    const MAXZ = 14, at = (e) => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2]; };
    const keepNear = () => { const m = Math.max(0.6, zoomTo * 1.1); move = move.map((x) => Math.max(-m, Math.min(m, x))); };
    function zoomAt(f, p = [0, 0]) {
      const z = Math.max(0.6, Math.min(MAXZ, zoomTo * f)), k = z / zoomTo;
      move = move.map((m, i) => p[i] + (m - p[i]) * k); zoomTo = z;
      if (z <= 1) move = [0, 0];
      keepNear(); freeUntil = performance.now() + 4000;
    }
    const reset = () => { yaw = -0.7; pitch = 0.38; zoomTo = 1; move = [0, 0]; freeUntil = 0; };
    const two = () => { const [a, b] = [...fingers.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
    canvas.addEventListener('pointerdown', (e) => { fingers.set(e.pointerId, [e.clientX, e.clientY]); pinch = opts.controls && fingers.size === 2 ? two() : null; try { canvas.setPointerCapture(e.pointerId); } catch {} });
    canvas.addEventListener('pointermove', (e) => {
      const was = fingers.get(e.pointerId); if (!was) return;
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      const r = canvas.getBoundingClientRect(), slide = (dx, dy) => { move = [move[0] + (dx / r.width) * 2, move[1] - (dy / r.height) * 2]; keepNear(); };
      if (pinch && fingers.size === 2) { const n = two(); slide(n.x - pinch.x, n.y - pinch.y); zoomAt(n.d / pinch.d, at({ clientX: n.x, clientY: n.y })); zoom = zoomTo; pinch = n; return; }
      const dx = e.clientX - was[0], dy = e.clientY - was[1];
      if (opts.controls && (e.buttons & 6 || e.shiftKey)) return slide(dx, dy);
      const k = 0.01 / Math.max(1, Math.sqrt(zoom)); // finer when close
      yaw += dx * k; pitch = Math.max(-1.55, Math.min(1.55, pitch + dy * k));
    });
    const up = (e) => { fingers.delete(e.pointerId); pinch = null; freeUntil = performance.now() + 4000; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    if (opts.controls) {
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());
      canvas.addEventListener('dblclick', reset);
      // scrolling the page past the ship keeps scrolling the page: the wheel zooms once it starts over the ship
      window.addEventListener('wheel', (e) => { if (e.target !== canvas) elsewhere = performance.now(); }, { passive: true, capture: true });
      canvas.addEventListener('wheel', (e) => {
        const now = performance.now(); if (now - elsewhere < 350) { elsewhere = now; return; }
        e.preventDefault(); zoomAt(Math.exp(-Math.max(-240, Math.min(240, e.deltaMode ? e.deltaY * 30 : e.deltaY)) * 0.0016), at(e));
      }, { passive: false });
    }

    setup(); raf = requestAnimationFrame(draw);
    return {
      load(buf) { raw = buf ? unpack(buf) : null; S.faces = []; fitted = []; if (raw && ready) upload(raw); else if (!raw) ship = null; },
      // faces: 1 (a bubble), 2 (front, back) or 4 (front, back, left, right) levels 0..1; any other count: one bubble
      set({ faces = [], level = null, hull = null, colors = null }) {
        const f = [0, 1, 2, 4].includes(faces.length) ? faces.slice() : level != null ? [level] : [];
        if (f.length === S.faces.length) f.forEach((x, i) => { if (S.faces[i] - x > 0.02) S.hit[i] = 1; });
        S.faces = f; S.hull = hull; if (colors) S.col = colors;
      },
      zoomBy(f) { zoomAt(f); }, reset,
      // ---- parts on the ship. has(key): is its shape here; shape(key, buf | null): give it; put([{ key, m, fresh }]): where they go
      has: (key) => models.has(key),
      shape(key, buf) { const m = buf ? unpack(buf) : null; drop(models.get(key)); models.set(key, m && ready ? solid(m) : m); },
      put(list) {
        fitted = list; room();
        const used = new Set(list.map((f) => f.key)); // shapes of ships looked at before: a few stay
        for (const k of models.keys()) { if (models.size <= 150) break; if (!used.has(k)) { drop(models.get(k)); models.delete(k); } }
      },
      show(o) { if ('parts' in o) partsOn = !!o.parts; if ('spin' in o) spin = !!o.spin; if ('shield' in o) shield = !!o.shield; },
      view: () => ({ yaw, pitch, zoom: zoomTo, move: [...move], spin, shield }),
      stop() { cancelAnimationFrame(raf); },
    };
  }
  window.Holo3D = { create, unpack, edges };
})();
