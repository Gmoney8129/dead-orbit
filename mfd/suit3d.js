// The On foot page's hologram (window.Suit3D): the suit you're wearing, read from the player's own game
// files by the desktop app (src/core/ship-model.js), one shape per part. Plain WebGL 2, no library.
// A part of the body that is hurt glows in the warning colours; a sweep of light runs up the figure.
(function () {
  'use strict';
  const VS = `#version 300 es
precision highp float;
uniform vec3 uMid, uHalf; uniform mat3 uRot; uniform vec4 uView; uniform float uLift;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aN; layout(location=2) in float aPart; out vec3 vPos, vAt, vN; out float vHurt; uniform float uHurt[6]; uniform int uKind;
void main() { vN = uRot * aN; vHurt = uKind == 5 ? 0.0 : uHurt[uKind == 1 ? 0 : uKind == 4 && aPart > 3.5 ? 1 : int(aPart + 0.5)]; vAt = aPos * uHalf + uMid; vec3 q = uRot * (vAt - vec3(0.0, 0.0, 0.94)); vPos = q; float w = 1.0 - q.z * 0.16; gl_Position = vec4(q.x * uView.x, (q.y - uView.w * w) * uView.y, -q.z * 0.4 * w - uLift * w, w); }`;
  const FS = `#version 300 es
precision highp float;
in vec3 vPos, vAt, vN; in float vHurt; out vec4 o; uniform vec3 uCol, uWarn, uBad; uniform float uTime, uSweep, uLift;
void main() {
  if (uLift > 0.0 && vHurt < 0.03) discard; // over the real colors: only what is hurt
  vec3 n = normalize(vN); if (!gl_FrontFacing && n.z < 0.0) n = -n;
  float rim = 1.0 - clamp(abs(n.z), 0.0, 1.0), light = max(0.0, dot(n, normalize(vec3(-0.45, 0.7, 0.62)))), back = max(0.0, dot(n, normalize(vec3(0.8, 0.1, 0.25))));
  // hurt parts fade into the healthy ones next to them
  vec3 sore = vHurt > 2.0 ? mix(mix(uWarn, uBad, 0.45), uBad, clamp(vHurt - 2.0, 0.0, 1.0)) : mix(uWarn, mix(uWarn, uBad, 0.45), clamp(vHurt - 1.0, 0.0, 1.0));
  float hurt = clamp(vHurt, 0.0, 1.0);
  vec3 c = mix(uCol, sore, hurt);
  float beat = 1.0 + hurt * 0.25 * sin(uTime * 4.0), scan = 0.93 + 0.07 * sin(vAt.z * 420.0);
  float sweep = uSweep < 0.0 ? 0.0 : exp(-pow((vAt.z - uSweep) * 14.0, 2.0));
  float s = (0.09 + 0.46 * light * light + 0.14 * light + 0.10 * back + 0.62 * pow(rim, 2.6)) * scan * beat + sweep * 0.22;
  if (uLift > 0.0) { o = vec4(sore * (0.16 + 0.5 * light + 0.5 * rim) * beat * hurt, 0.5 * hurt); return; }
  o = vec4(c * s + vec3(pow(rim, 6.0) * 0.14 + pow(light, 24.0) * 0.12), 0.94);
}`;
  // the rings it stands on
  const RV = `#version 300 es
precision highp float;
uniform mat3 uRot; uniform vec4 uView; layout(location=0) in vec2 aAt; out vec2 vAt;
void main() { vAt = aAt; vec3 q = uRot * vec3(aAt * 0.62, -0.95); float w = 1.0 - q.z * 0.16; gl_Position = vec4(q.x * uView.x, (q.y - uView.w * w) * uView.y, -q.z * 0.4 * w, w); }`;
  const RF = `#version 300 es
precision highp float;
in vec2 vAt; out vec4 o; uniform vec3 uCol; uniform float uTime;
float ring(float r, float at, float w) { return smoothstep(w, 0.0, abs(r - at)); }
void main() {
  float r = length(vAt), a = atan(vAt.y, vAt.x);
  float t = ring(r, 0.96, 0.02) + 0.6 * ring(r, 0.74, 0.012) * step(0.0, sin(a * 24.0)) + 0.8 * ring(r, 0.86, 0.03) * step(0.55, sin(a * 3.0 + uTime * 0.6)) + 0.12 * smoothstep(1.0, 0.0, r);
  o = vec4(uCol * t * 0.7, 0.0);
}`;
  const KIND = { suit: 0, head: 1, helmet: 1, arms: 2, legs: 3, core: 4, pack: 5 };
  const PARTS = ['head', 'torso', 'armL', 'armR', 'legL', 'legR'];

  // A shape as the desktop app sends it: 'DOB1', the shape, then the part of the body of every corner
  // (0 head, 1 torso, 2 left arm, 3 right arm, 4 left leg, 5 right leg); a backpack is a plain shape.
  function unpack(buf) {
    const d = new DataView(buf); if (buf.byteLength < 8 || d.getUint32(0, true) !== 0x31424f44) return Holo3D.unpack(buf);
    const n = d.getUint32(4, true), m = Holo3D.unpack(buf.slice(8, 8 + n)); m.part = new Uint8Array(buf, 8 + n); if (m.part.length !== m.pos.length / 3) throw new Error('a cut off suit shape'); return m;
  }
  // Rounded shading: a corner's direction is that of the surfaces around it, except across a sharp edge
  function smooth({ half, pos, idx, part }, sharp = 0.35) {
    const nv = pos.length / 3, nt = idx.length / 3, face = new Float32Array(nt * 3), unit = new Float32Array(nt * 3), start = new Uint32Array(nv + 1), of = new Uint32Array(nt * 3);
    const h = half.map((x) => x / 32767);
    for (let t = 0; t < nt; t++) {
      const [a, b, c] = [idx[t * 3] * 3, idx[t * 3 + 1] * 3, idx[t * 3 + 2] * 3], u = [0, 1, 2].map((k) => (pos[b + k] - pos[a + k]) * h[k]), v = [0, 1, 2].map((k) => (pos[c + k] - pos[a + k]) * h[k]);
      const x = u[1] * v[2] - u[2] * v[1], y = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0], l = Math.sqrt(x * x + y * y + z * z) || 1e-12;
      face.set([x, y, z], t * 3); unit.set([x / l, y / l, z / l], t * 3); for (let k = 0; k < 3; k++) start[idx[t * 3 + k] + 1]++;
    }
    for (let i = 0; i < nv; i++) start[i + 1] += start[i];
    const fill = start.slice(); for (let i = 0; i < idx.length; i++) of[fill[idx[i]]++] = (i / 3) | 0;
    const P = new Int16Array(idx.length * 4), N = new Int8Array(idx.length * 4);
    for (let i = 0; i < idx.length; i++) {
      const v = idx[i], t = ((i / 3) | 0) * 3; let x = 0, y = 0, z = 0;
      for (let j = start[v]; j < start[v + 1]; j++) { const f = of[j] * 3; if (unit[f] * unit[t] + unit[f + 1] * unit[t + 1] + unit[f + 2] * unit[t + 2] > sharp) { x += face[f]; y += face[f + 1]; z += face[f + 2]; } }
      const l = Math.sqrt(x * x + y * y + z * z) || 1;
      P[i * 4] = pos[v * 3]; P[i * 4 + 1] = pos[v * 3 + 1]; P[i * 4 + 2] = pos[v * 3 + 2];
      N[i * 4] = (x / l) * 127; N[i * 4 + 1] = (y / l) * 127; N[i * 4 + 2] = (z / l) * 127; N[i * 4 + 3] = part ? part[v] : 1;
    }
    return { P, N };
  }

  const level = () => (window.Perf ? Perf.level : 'high'); // Settings › Performance
  function create(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: level() !== 'low', powerPreference: 'low-power' });
    if (!gl) return null;
    let prog = null, ring = null, raf = 0, nap = 0, last = 0, lost = false, seen = true, yaw = Math.PI + 0.35, tilt = 0.1, held = null, freeTill = 0;
    const shapes = new Map(); // kind -> { cls, vao, bufs, n, mid, half }
    let coat = null, painted = new Map(), paintOn = true; // the real look (paint3d.js): kind -> { cls, mesh, mats }
    const paint3d = () => { if (coat == null) { try { coat = (window.Paint3D && !lost && Paint3D.on(gl)) || false; } catch (e) { console.warn('paint: ' + e.message); coat = false; } } return coat || null; };
    const inPaint = (k) => { const q = paintOn && coat && painted.get(k); return q && shapes.get(k) && q.cls === shapes.get(k).cls ? q : null; };
    let look = { hurt: {}, colors: [[0.37, 0.85, 0.96], [1, 0.71, 0.25], [1, 0.3, 0.37]] };
    const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    function build(v, f) {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); }
      gl.linkProgram(p);
      const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); }
      return { p, u };
    }
    const buffer = (kind, data) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b; };
    function setup() {
      prog = build(VS, FS); ring = build(RV, RF);
      ring.vao = gl.createVertexArray(); gl.bindVertexArray(ring.vao);
      buffer(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    }
    const drop = (s) => { if (!s || !s.vao) return; gl.deleteVertexArray(s.vao); for (const b of s.bufs) gl.deleteBuffer(b); };
    function upload(m) {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const { P, N } = smooth(m), vb = buffer(gl.ARRAY_BUFFER, P); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 8, 0);
      const ib = buffer(gl.ARRAY_BUFFER, N); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 4, 0); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.BYTE, false, 4, 3); gl.bindVertexArray(null);
      return { vao, bufs: [vb, ib], n: m.idx.length, mid: m.mid, half: m.half, raw: m };
    }
    const poke = () => { clearTimeout(nap); nap = 0; if (!raf && !lost) raf = requestAnimationFrame(draw); };
    function draw(now) {
      raf = 0;
      if (lost || !prog) return;
      if (!canvas.isConnected || !seen) { nap = setTimeout(poke, 700); return; } // not on the page: it rests
      const dt = Math.min(100, now - (last || now)); last = now;
      if (!still && !held && now > freeTill) yaw += dt * 0.00035;
      const q = level(), r = Math.min(q === 'low' ? 0.85 : q === 'medium' ? 1.25 : 1.5, window.devicePixelRatio || 1), W = Math.round(canvas.clientWidth * r), H = Math.round(canvas.clientHeight * r);
      if (W && H && (canvas.width !== W || canvas.height !== H)) { canvas.width = W; canvas.height = H; }
      if (W && H) {
        gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        // turned about the figure's own upright axis, then tilted: x right, y up, z toward you
        const c = Math.cos(yaw), s = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt);
        const rot = new Float32Array([c, s * st, -s * ct, -s, c * st, -c * ct, 0, ct, st]);
        const fit = Math.min(1, (W / H) * 1.25), view = [(fit * H) / W * 0.94, fit * 0.94, 0, 0];
        const t = still ? 0 : now / 1000;
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST);
        gl.useProgram(ring.p); gl.uniformMatrix3fv(ring.u.uRot, false, rot); gl.uniform4fv(ring.u.uView, view); gl.uniform3fv(ring.u.uCol, look.colors[0]); gl.uniform1f(ring.u.uTime, t);
        gl.bindVertexArray(ring.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
        gl.useProgram(prog.p); const u = prog.u;
        gl.uniformMatrix3fv(u.uRot, false, rot); gl.uniform4fv(u.uView, view); gl.uniform3fv(u.uCol, look.colors[0]); gl.uniform3fv(u.uWarn, look.colors[1]); gl.uniform3fv(u.uBad, look.colors[2]);
        gl.uniform1f(u.uLift, 0); gl.uniform1f(u.uTime, t); gl.uniform1f(u.uSweep, still ? -1 : ((now / 1000) % 5) * 0.5 - 0.1);
        gl.uniform1fv(u.uHurt, PARTS.map((p) => { const h = look.hurt[p]; return h ? 4 - h.tier : 0; }));
        for (const pass of [0, 1]) { // where it is first, then its light: nothing shines through from behind
          gl.colorMask(!!pass, !!pass, !!pass, !!pass);
          for (const [k, m] of shapes) { if (!m.vao || inPaint(k)) continue; gl.uniform3fv(u.uMid, m.mid); gl.uniform3fv(u.uHalf, m.half); gl.uniform1i(u.uKind, KIND[k]); gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n); }
        }
        gl.colorMask(true, true, true, true); gl.bindVertexArray(null);
        if (coat && paintOn && painted.size) coat.paint({ rot, fit: [view[0], view[1], 0.4], move: [0, 0], k: 0.16, col: look.colors[0] }, (fn) => { for (const k of shapes.keys()) { const q = inPaint(k); if (q) fn(q.mesh, q.mats, { at: [0, 0, -0.94], turn: [1, 0, 0, 0, 1, 0, 0, 0, 1] }); } });
        if (coat && paintOn && painted.size && Object.keys(look.hurt).length) {
          gl.useProgram(prog.p); gl.uniform1f(u.uLift, 0.016); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          for (const pass of [0, 1]) { gl.colorMask(!!pass, !!pass, !!pass, !!pass); for (const [k, m] of shapes) if (m.vao && inPaint(k)) { gl.uniform3fv(u.uMid, m.mid); gl.uniform3fv(u.uHalf, m.half); gl.uniform1i(u.uKind, KIND[k]); gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n); } }
          gl.colorMask(true, true, true, true); gl.bindVertexArray(null);
        }
      }
      if (!still || held) { if (held) poke(); else nap = setTimeout(poke, q === 'low' ? 42 : 26); } // about 30 a second, 20 on Low
    }
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; cancelAnimationFrame(raf); raf = 0; });
    canvas.addEventListener('webglcontextrestored', () => { lost = false; coat = null; painted = new Map(); setup(); canvas.dispatchEvent(new Event('paint-gone')); for (const [k, m] of shapes) if (m.raw) shapes.set(k, { cls: m.cls, ...upload(m.raw) }); poke(); });
    canvas.addEventListener('pointerdown', (e) => { held = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); poke(); });
    canvas.addEventListener('pointermove', (e) => { if (!held) return; yaw += (e.clientX - held.x) * 0.009; tilt = Math.max(-0.35, Math.min(0.75, tilt + (e.clientY - held.y) * 0.005)); held = { x: e.clientX, y: e.clientY }; });
    for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, () => { held = null; freeTill = performance.now() + 6000; poke(); });
    canvas.addEventListener('dblclick', () => { yaw = Math.PI + 0.35; tilt = 0.1; freeTill = performance.now() + 3000; poke(); });
    if (window.IntersectionObserver) new IntersectionObserver((l) => { seen = l[l.length - 1].isIntersecting; if (seen) poke(); }).observe(canvas);
    setup();
    return {
      // worn: { helmet: { cls, shape }, … }: shapes as Holo3D.unpack gives them
      wear(worn) {
        for (const [k, m] of [...shapes]) if (!worn[k] || worn[k].cls !== m.cls) { drop(m); shapes.delete(k); }
        for (const k of Object.keys(KIND)) if (worn[k] && !shapes.has(k)) shapes.set(k, { cls: worn[k].cls, ...upload(worn[k].shape) });
        poke();
      },
      // the real look of a worn piece: its painted shape (Paint3D.unpack) and materials; pictures come with paint().pictures
      dress(k, cls, shape, mats) { const c = paint3d(); if (!c) return; const was = painted.get(k); if (was) c.drop(was.mesh); painted.set(k, { cls, mesh: c.mesh(shape), mats }); poke(); },
      dressed: (k) => (painted.get(k) || {}).cls, paint: paint3d, paints(b) { paintOn = !!b; poke(); }, wake: () => poke(),
      set(p) { look = { ...look, ...p }; poke(); },
      kinds: () => [...shapes.keys()],
      stop() { clearTimeout(nap); cancelAnimationFrame(raf); raf = 0; },
    };
  }
  window.Suit3D = { create, unpack, smooth };
})();
