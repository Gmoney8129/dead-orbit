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
  const SHIP_V = VS('uniform vec3 uMid, uHalf, uAt; uniform mat3 uTurn; layout(location=0) in vec3 aPos; out vec3 vAt; void main() { vAt = uTurn * (aPos * uHalf + uMid) + uAt; gl_Position = place(vAt); }');
  const SHIP_F = `#version 300 es
precision highp float;
in vec3 vPos, vAt; out vec4 o; uniform vec3 uCol, uHull; uniform float uTime, uLine, uPulse, uSolid, uNew, uBlow, uGrain;
uniform int uMarks; uniform vec4 uMark[24]; uniform float uHeat[24]; // where it was hit: place and size, how hot it still is
uniform int uIlls; uniform vec4 uIll[40]; uniform vec4 uIllCol[40]; // systems in trouble: place and size, color and strength
vec4 ill() { vec4 a = vec4(0.0); for (int i = 0; i < uIlls; i++) { float d = distance(vAt, uIll[i].xyz) / uIll[i].w; if (d < 1.0) { float k = (1.0 - d * d) * uIllCol[i].w; if (k > a.w) a = vec4(uIllCol[i].rgb, k); } } return a; }
float h3(vec3 p) { return fract(sin(dot(floor(p), vec3(127.1, 311.7, 74.7))) * 43758.5453); }
void main() {
  float burn = 0.0;
  if (uBlow > 0.0) { float n = h3(vAt * uGrain) * 0.6 + h3(vAt * uGrain * 3.1) * 0.4, cut = uBlow * 1.12; if (n < cut) discard; burn = 1.0 - smoothstep(0.0, 0.16, n - cut); } // blowing up: it burns away
  float scan = 0.86 + 0.14 * sin(gl_FragCoord.y * 1.3 - uTime * 4.0);
  vec4 sick = uIlls > 0 ? ill() : vec4(0.0);
  if (uLine > 0.0) { o = vec4(mix(mix(uCol, vec3(1.0), 0.35), sick.rgb, min(1.0, sick.a * 1.6)) * uLine * scan * uPulse, uLine); return; }
  vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
  float rim = 1.0 - abs(n.z), light = max(0.0, dot(n, normalize(vec3(-0.35, 0.8, 0.5))));
  if (uSolid > 0.0) { // the close-up view: plainer light, so shapes and panels read clearly
    float key = max(0.0, dot(n, normalize(vec3(-0.45, 0.75, 0.48)))), fill = max(0.0, dot(n, normalize(vec3(0.8, 0.1, 0.55)))), low = max(0.0, -n.y);
    float shine = pow(max(0.0, dot(n, normalize(vec3(-0.25, 0.42, 0.87)))), 40.0);
    vec3 c = mix(uHull, uCol, uNew * 0.75) * (0.08 + 0.62 * key + 0.16 * fill + 0.36 * abs(n.z)) + uCol * (0.05 + 0.10 * low + 0.34 * pow(rim, 3.0)) + vec3(0.16) * shine + uCol * uNew * 0.35;
    for (int i = 0; i < uMarks; i++) { float d = distance(vAt, uMark[i].xyz) / uMark[i].w; if (d < 1.0) { float k = 1.0 - d; c = mix(c, vec3(0.02, 0.02, 0.025), smoothstep(0.0, 0.55, k) * 0.86) + vec3(1.0, 0.42, 0.10) * k * k * uHeat[i] * 1.7; } }
    c = mix(c, sick.rgb * (0.35 + 0.75 * key + 0.35 * abs(n.z)), min(0.92, sick.a * 1.3));
    o = vec4(c + vec3(1.0, 0.45, 0.12) * burn * 1.6, 1.0); return;
  }
  float s = (0.10 + 0.34 * light + 0.75 * pow(rim, 2.4)) * scan * uPulse;
  o = vec4(mix(uCol, sick.rgb, min(1.0, sick.a * 1.5)) * (s + sick.a * 0.35) + vec3(pow(rim, 5.0) * 0.25), 0.88);
}`;
  const SHIELD_V = VS('layout(location=0) in vec3 aDir; layout(location=1) in vec3 aBary; out vec3 vDir, vBary, vN; void main() { vDir = aDir; vBary = aBary; vN = normalize(uRot * (aDir / uSize)); gl_Position = place(aDir * uSize); }', 'uniform vec3 uSize;');
  const SHIELD_F = `#version 300 es
precision highp float;
in vec3 vPos, vDir, vBary, vN; out vec4 o;
uniform vec3 uGood, uWarn, uBad; uniform float uLevel[4], uHit[4], uTime, uFade, uClear; uniform int uFaces;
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
  if (uClear > 0.0) a = (pow(rim, 1.7) * 1.25 + edge * rim * 0.4) * (0.25 + 0.75 * l) * weak * gap + hit * (0.12 + rim * 0.8); // a thin rim round the ship, nothing over it
  if (l <= 0.001) a = uClear > 0.0 ? rim * rim * 0.22 * gap + hit * 0.3 : (line * 0.05 + rim * 0.10 + edge * 0.12) * gap + hit * 0.4;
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

  // the lines a drawing of the ship would have: where two surfaces meet at an angle, and open edges.
  // Every edge hangs on its lower corner's list, so a ship of 160,000 triangles takes a few hundredths of a second.
  function edges({ half, pos, idx }) {
    const nv = pos.length / 3, ni = idx.length, hx = half[0] / 32767, hy = half[1] / 32767, hz = half[2] / 32767;
    const nrm = new Float32Array(ni), head = new Int32Array(nv).fill(-1), next = new Int32Array(ni), lo = new Uint32Array(ni), hi = new Uint32Array(ni), first = new Int32Array(ni);
    let out = new Uint32Array(1024), n = 0, all = 0;
    const add = (p, q) => { if (n + 2 > out.length) { const o = new Uint32Array(out.length * 2); o.set(out); out = o; } out[n++] = p; out[n++] = q; };
    for (let i = 0; i < ni; i += 3) {
      const a = idx[i], b = idx[i + 1], c = idx[i + 2], ax = pos[a * 3] * hx, ay = pos[a * 3 + 1] * hy, az = pos[a * 3 + 2] * hz;
      const ux = pos[b * 3] * hx - ax, uy = pos[b * 3 + 1] * hy - ay, uz = pos[b * 3 + 2] * hz - az, vx = pos[c * 3] * hx - ax, vy = pos[c * 3 + 1] * hy - ay, vz = pos[c * 3 + 2] * hz - az;
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.sqrt(x * x + y * y + z * z) || 1;
      nrm[i] = x / l; nrm[i + 1] = y / l; nrm[i + 2] = z / l;
      for (let k = 0; k < 3; k++) {
        const p = idx[i + k], q = idx[i + (k === 2 ? 0 : k + 1)], m = p < q ? p : q, w = p < q ? q : p;
        let e = head[m]; while (e >= 0 && hi[e] !== w) e = next[e];
        if (e < 0) { e = all++; lo[e] = m; hi[e] = w; first[e] = i; next[e] = head[m]; head[m] = e; } else {
          const o = first[e];
          if (o >= 0) { first[e] = -1; if (Math.abs(nrm[o] * nrm[i] + nrm[o + 1] * nrm[i + 1] + nrm[o + 2] * nrm[i + 2]) < 0.82) add(p, q); }
        }
      }
    }
    for (let e = 0; e < all; e++) if (first[e] >= 0) add(lo[e], hi[e]);
    return out.slice(0, n);
  }

  // a door: 'DOD1', then what moves together as shapes of their own, each with its places from closed to open
  function unpackAny(buf) {
    const d = new DataView(buf);
    if (buf.byteLength < 8 || d.getUint32(0, true) !== 0x31444f44) return unpack(buf);
    let o = 8 + d.getUint32(4, true);
    const j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, o - 8)));
    return { secs: j.secs, pieces: j.pieces.map((p) => { const m = unpack(buf.slice(o, o + p.size)); o += p.size; return { ...m, mov: p.mov }; }) };
  }
  // 3x4 matrices, by rows
  const times = (a, b) => { const o = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o.push(a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0)); return o; };
  function undo(m) {
    const [a, b, c, x, d, e, f, y, g, h, i, z] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, k = 1 / (a * A + b * B + c * C);
    const r = [A * k, (c * h - b * i) * k, (b * f - c * e) * k, B * k, (a * i - c * g) * k, (c * d - a * f) * k, C * k, (b * g - a * h) * k, (a * e - b * d) * k];
    return [0, 1, 2].flatMap((j) => [r[j * 3], r[j * 3 + 1], r[j * 3 + 2], -(r[j * 3] * x + r[j * 3 + 1] * y + r[j * 3 + 2] * z)]);
  }
  const put3 = (m, p, w) => [0, 1, 2].map((r) => m[r * 4] * p[0] + m[r * 4 + 1] * p[1] + m[r * 4 + 2] * p[2] + (w ? m[r * 4 + 3] : 0));
  const BOX = 48 * 3; // corners a box
  function boxes(P, T) {
    const n = Math.ceil(T.length / BOX), G = new Float32Array(n * 6);
    for (let g = 0; g < n; g++) {
      let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
      for (let i = g * BOX, e = Math.min(T.length, i + BOX); i < e; i++) {
        const v = T[i] * 3, x = P[v], y = P[v + 1], z = P[v + 2];
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
      }
      G[g * 6] = x0 - 1; G[g * 6 + 1] = y0 - 1; G[g * 6 + 2] = z0 - 1; G[g * 6 + 3] = x1 + 1; G[g * 6 + 4] = y1 + 1; G[g * 6 + 5] = z1 + 1;
    }
    return G;
  }
  // how far along a line (from o, step d, in the shape's own metres) it first meets a shape; Infinity: it doesn't
  function meets(s, o, d, best) {
    const [hx, hy, hz] = s.half.map((h) => h / 32767), mid = s.mid0 || s.mid, P = s.pos, T = s.idx;
    const ox = (o[0] - mid[0]) / hx, oy = (o[1] - mid[1]) / hy, oz = (o[2] - mid[2]) / hz, dx = d[0] / hx, dy = d[1] / hy, dz = d[2] / hz;
    let a = 0, b = best; // its box first
    for (const [p, q] of [[ox, dx], [oy, dy], [oz, dz]]) { if (Math.abs(q) < 1e-12) { if (Math.abs(p) > 32768) return best; continue; } const u = (-32768 - p) / q, v = (32768 - p) / q; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); }
    if (a > b) return best;
    // then the boxes round every few triangles (made the first time it is asked): only those on the line are looked into
    const G = s.boxes || (s.boxes = boxes(P, T)), ex = 1 / (dx || 1e-12), ey = 1 / (dy || 1e-12), ez = 1 / (dz || 1e-12);
    for (let g = 0; g < G.length; g += 6) {
      const x1 = (G[g] - ox) * ex, x2 = (G[g + 3] - ox) * ex, y1 = (G[g + 1] - oy) * ey, y2 = (G[g + 4] - oy) * ey, z1 = (G[g + 2] - oz) * ez, z2 = (G[g + 5] - oz) * ez;
      const near = Math.max(Math.min(x1, x2), Math.min(y1, y2), Math.min(z1, z2)), away = Math.min(Math.max(x1, x2), Math.max(y1, y2), Math.max(z1, z2));
      if (near > away || away < 0 || near > best) continue;
      const end = Math.min(T.length, (g / 6 + 1) * BOX);
      for (let i = (g / 6) * BOX; i < end; i += 3) {
        const A = T[i] * 3, B = T[i + 1] * 3, C = T[i + 2] * 3, ax = P[A], ay = P[A + 1], az = P[A + 2];
        const ux = P[B] - ax, uy = P[B + 1] - ay, uz = P[B + 2] - az, vx = P[C] - ax, vy = P[C + 1] - ay, vz = P[C + 2] - az;
        const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz;
        if (det === 0) continue;
        const k = 1 / det, tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) * k;
        if (u < 0 || u > 1) continue;
        const qx = ty * uz - tz * uy, qy = tz * ux - tx * uz, qz = tx * uy - ty * ux, v = (dx * qx + dy * qy + dz * qz) * k;
        if (v < 0 || u + v > 1) continue;
        const t = (vx * qx + vy * qy + vz * qz) * k;
        if (t > 0 && t < best) best = t;
      }
    }
    return best;
  }

  // opts.controls: zoom (wheel, pinch) and move (right or Shift drag, two fingers) as well as turning
  // opts.solid: the close-up look (the DPS Calculator) instead of the cockpit's see-through one.
  // opts.clear: the cockpit's, but the ship looks solid and its shield is a thin rim round it, not a haze over it
  // opts.above: seen from above with the nose up and swaying a little, as big as fits (the control deck)
  // It draws only while something changes, and every frame while you turn it; the cockpit's keeps 30 a second.
  // opts.level: 'low', 'medium' or 'high' (Settings › Performance; shared/perf.js)
  const LEVELS = { // smoothed edges, pixels at most, ms between frames in your hands and turning by itself, smallest part drawn and smallest with outlines (pixels)
    high: { smooth: true, ratio: 2, hands: 6, turning: 12, part: 1.2, lines: 10 },
    medium: { smooth: true, ratio: 1.25, hands: 12, turning: 30, part: 2, lines: 40 },
    low: { smooth: false, ratio: 0.85, hands: 12, turning: 45, part: 4, lines: 160 },
  };
  const ONE = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  function create(canvas, opts = {}) {
    const Q = LEVELS[opts.level] || LEVELS.high;
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: Q.smooth, powerPreference: 'low-power' });
    if (!gl) return null;
    let ready = false, ship = null, raw = null, prog = {}, sh = null, raf = 0, last = 0, lost = false;
    let fitted = [], models = new Map(); // the parts on the ship: [{ key, m, fresh, n and door: a piece of a door }], and their shapes
    let coat = null, paintOn = true, coats = new Map(), dressed = new Map(); // the real look (paint3d.js): painted shapes by part ('' the ship), and materials by part and class
    const paint3d = () => { if (coat == null) { try { coat = (window.Paint3D && !lost && Paint3D.on(gl)) || false; } catch (e) { console.warn('paint: ' + e.message); coat = false; } } return coat || null; };
    const inPaint = (f) => { if (!paintOn || !coat) return null; const mats = dressed.get(f ? `${f.key}|${f.cls || ''}` : ''), c = mats && coats.get(f ? f.key : ''), mesh = c && (f && c.pieces ? c.pieces[f.n] : c); return mesh && mesh.vao ? { mesh, mats } : null; };
    const doors = new Map(); // where they are -> { id, name, o: 0 shut .. 1 open, to, secs }
    const shapeOf = (f) => { const s = models.get(f.key); return s && s.pieces ? s.pieces[f.n] : s; };
    // where a part is now: a piece of a door goes from place to place as it opens
    function placeOf(f) {
      const mv = f.door && shapeOf(f).mov, o = f.door ? f.door.o : 0;
      if (!mv) return f.m;
      if (f.was !== o) { const x = o * (mv.length - 1), i = Math.min(mv.length - 2, Math.floor(x)), k = x - i; f.was = o; f.now = times(f.m, mv[i].map((v, n) => v * (1 - k) + mv[i + 1][n] * k)); }
      return f.now;
    }
    let nap = 0, dirty = true, busyTill = 0, seenOn = true, sharp = 1, gaps = [], bumpAt = 0, tries = 0, calm = 0; // sharp: how many of the pixels while it moves (1, 0.75, 0.55), by how well this PC keeps up
    const poke = (ms = 0) => { dirty = true; if (ms) busyTill = Math.max(busyTill, performance.now() + ms); clearTimeout(nap); nap = 0; if (!raf && !lost) raf = requestAnimationFrame(draw); };
    // turning by itself: it sleeps until the next frame is due, instead of asking for every one the monitor has
    const later = (ms) => { if (ms < 9) { raf = requestAnimationFrame(draw); return; } clearTimeout(nap); nap = setTimeout(() => { nap = 0; if (!raf) raf = requestAnimationFrame(draw); }, ms - 7); };
    let ills = [], marks = [], blow = 0, aiming = false, hotDoor = null, seen = null, hull0 = null;
    const YAW = opts.above ? 0 : -0.7, PITCH = opts.above ? 1.12 : 0.38;
    let yaw = YAW, pitch = PITCH, zoom = 1, zoomTo = 1, move = [0, 0], spin = true, shield = true, partsOn = true, freeUntil = 0;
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
    const drop = (x) => { if (x && x.pieces) x.pieces.forEach(drop); if (x && x.vao) { gl.deleteVertexArray(x.vao); for (const b of x.bufs) gl.deleteBuffer(b); } };
    function solid(m) {
      if (m.pieces) return { ...m, pieces: m.pieces.map(solid) };
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const vb = buffer(gl.ARRAY_BUFFER, m.pos); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 6, 0);
      const ln = edges(m), tb = buffer(gl.ELEMENT_ARRAY_BUFFER, m.idx); gl.bindVertexArray(null);
      const lb = buffer(gl.ELEMENT_ARRAY_BUFFER, ln);
      return { ...m, vao, tb, lb, bufs: [vb, tb, lb], nl: ln.length };
    }
    function upload(m) {
      calm = performance.now() + 2500; // frames come late while a ship loads: that says nothing about this PC
      drop(ship); const x = solid(m);
      // the shield: an egg round the whole ship, never flatter than a third of its width
      const big = Math.max(...m.half), e = m.half.map((h) => Math.max(h, big * 0.3)); let k = 0;
      const [fx, fy, fz] = m.half.map((h, a) => h / 32767 / e[a]);
      for (let i = 0; i < m.pos.length; i += 3) { const u = m.pos[i] * fx, v = m.pos[i + 1] * fy, w = m.pos[i + 2] * fz, d = u * u + v * v + w * w; if (d > k) k = d; }
      ship = { ...x, e, k, size: e.map((v) => v * Math.sqrt(k) * 1.05) };
      room();
    }
    // the shield (and the view) reach round what sticks out: a gun's barrel, a turret
    function room() {
      if (!ship) return;
      let k = ship.k;
      for (const f of fitted) {
        const p = shapeOf(f); if (!p || !p.vao) continue;
        const m = placeOf(f), M = []; // straight from the file's numbers to the egg's
        for (let r = 0; r < 3; r++) { for (let a = 0; a < 3; a++) M.push((m[r * 4 + a] * p.half[a]) / 32767 / ship.e[r]); M.push((m[r * 4] * p.mid[0] + m[r * 4 + 1] * p.mid[1] + m[r * 4 + 2] * p.mid[2] + m[r * 4 + 3] - ship.mid[r]) / ship.e[r]); }
        const [a0, a1, a2, a3, b0, b1, b2, b3, c0, c1, c2, c3] = M, H = 32767, P = p.pos;
        // most parts sit well inside: their box says so
        const far = (Math.abs(a3) + (Math.abs(a0) + Math.abs(a1) + Math.abs(a2)) * H) ** 2 + (Math.abs(b3) + (Math.abs(b0) + Math.abs(b1) + Math.abs(b2)) * H) ** 2 + (Math.abs(c3) + (Math.abs(c0) + Math.abs(c1) + Math.abs(c2)) * H) ** 2;
        if (far <= k) continue;
        for (let i = 0; i < P.length; i += 3) {
          const x = P[i], y = P[i + 1], z = P[i + 2], u = a0 * x + a1 * y + a2 * z + a3, v = b0 * x + b1 * y + b2 * z + b3, w = c0 * x + c1 * y + c2 * z + c3, d = u * u + v * v + w * w;
          if (d > k) k = d;
        }
      }
      ship.size = ship.e.map((v) => v * Math.sqrt(k) * 1.05);
    }
    const resize = (k) => { const r = Math.min(Q.ratio, window.devicePixelRatio || 1) * k, w = Math.round(canvas.clientWidth * r), h = Math.round(canvas.clientHeight * r); if (w && h && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; } return w && h; };
    // Frames that come late while it moves: fewer pixels (it is sharp again once it stands still); a while of quick ones: more again
    function keepUp(gap) {
      if (gap > 200 || fitted.some((f) => f.fresh) || performance.now() < calm) { gaps = []; return; } // it was not drawing, or a ship or part just came in
      gaps.push(gap); if (gaps.length < 24) return;
      const g = [...gaps].sort((a, b) => a - b)[12], now = performance.now(); gaps = [];
      if (g > 27 && sharp > 0.55) { sharp = sharp > 0.75 ? 0.75 : 0.55; bumpAt = now + 6000 * ++tries; } else if (g < 19 && sharp < 1 && now > bumpAt && tries < 4) { sharp = sharp < 0.75 ? 0.75 : 1; bumpAt = now + 4000; }
    }

    // how many pixels across a part is on the screen; 0: it isn't on it
    function onScreen(p, m, rot, fit, wide) {
      const [hx, hy, hz] = p.half, [mx, my, mz] = p.mid, g = Math.sqrt(Math.max(m[0] * m[0] + m[4] * m[4] + m[8] * m[8], m[1] * m[1] + m[5] * m[5] + m[9] * m[9], m[2] * m[2] + m[6] * m[6] + m[10] * m[10])), rad = Math.sqrt(hx * hx + hy * hy + hz * hz) * g;
      const x = m[0] * mx + m[1] * my + m[2] * mz + m[3] - ship.mid[0], y = m[4] * mx + m[5] * my + m[6] * mz + m[7] - ship.mid[1], z = m[8] * mx + m[9] * my + m[10] * mz + m[11] - ship.mid[2];
      const X = rot[0] * x + rot[3] * y + rot[6] * z, Y = rot[1] * x + rot[4] * y + rot[7] * z, Z = rot[2] * x + rot[5] * y + rot[8] * z, w = Math.max(0.2, 1 - ((Z + rad) / wide) * 0.22);
      if (Math.abs(X * fit[0] / w + move[0]) > 1.15 + rad * fit[0] / w || Math.abs(Y * fit[1] / w + move[1]) > 1.15 + rad * fit[1] / w) return 0;
      return (rad * fit[1] / w) * canvas.height;
    }

    let round = 0, came = 0, wasNear = false; const near = () => canvas.height * zoomTo > 1000;
    function draw(now) {
      raf = 0;
      if (lost || !ship || !ready) return; // load() and the graphics card coming back wake it
      if (opts.solid && (!canvas.isConnected || !seenOn)) return; // so does being on screen again
      const gone = document.hidden || !canvas.isConnected;
      const hands = fingers.size > 0 || zoom !== zoomTo || now < busyTill || blow > 0 || S.hit.some((x) => x > 0) || marks.some((k) => k.heat > 0) || fitted.some((f) => f.fresh && now - f.fresh < 2700) || [...doors.values()].some((d) => d.o !== d.to);
      const turning = spin && !still, beats = !still && ((S.hull != null && S.hull < 0.25) || (shield && S.faces.some((x) => x > 0 && x < 0.35)));
      const wait = !opts.solid ? 32 : hands ? Q.hands : document.hasFocus() ? Q.turning : Math.max(30, Q.turning); // High: up to 120 a second in your hands, 60 turning by itself
      if (hands) raf = requestAnimationFrame(draw); else if (!opts.solid || turning || beats || dirty) later(now - last < wait ? wait - (now - last) : wait); else { came = 0; return; }
      if (opts.solid && hands && came) keepUp(now - came);
      came = hands ? now : 0;
      if (opts.solid && turning && !hands && now - last >= wait) { if (round) keepUp(now - last - wait + 14); round = 1; } else if (hands) round = 0; // and while it turns by itself
      if (gone || now - last < wait) return;
      const moves = hands || (turning && now > freeUntil) || beats;
      if (!resize(opts.solid && moves ? sharp : 1)) return;
      dirty = opts.solid && (hands || sharp < 1 && moves); // and once more when it comes to rest
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      zoom += (zoomTo - zoom) * (still ? 1 : Math.min(1, dt * 12)); if (Math.abs(zoomTo - zoom) < 0.002) zoom = zoomTo;
      if (opts.above) { // back to its place after you turned it by hand
        if (!fingers.size && now > freeUntil) { const k = still ? 1 : Math.min(1, dt * 2.5); yaw += (Math.sin(still ? 0 : now / 2600) * 0.2 - yaw) * k; pitch += (PITCH + Math.sin(still ? 0 : now / 3900) * 0.1 - pitch) * k; }
      } else if (!fingers.size && now > freeUntil && spin && !still) yaw += dt * (opts.solid ? 0.22 : 0.35);
      for (let i = 0; i < 4; i++) S.hit[i] = Math.max(0, S.hit[i] - dt * 1.8);
      for (const d of doors.values()) if (d.o !== d.to) { const step = still ? 1 : dt / Math.max(0.8, Math.min(5, d.secs)); d.o = d.to > d.o ? Math.min(d.to, d.o + step) : Math.max(d.to, d.o - step); }
      for (const k of marks) k.heat = Math.max(0, k.heat - dt * 0.7);
      const t = still ? 0 : now / 1000, [ex, ey, ez] = ship.size, wide = Math.max(ex, ey), asp = canvas.width / canvas.height;
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      // ship axes (x right, y forward, z up) to the screen (x right, y up, z to the viewer), by columns
      const rot = [cy, sy * sp, -sy * cp, -sy, cy * sp, -cy * cp, 0, cp, sp];
      let s = Math.min(asp / wide, 1 / Math.hypot(ez * cp, wide * sp)) * 0.86 * zoom; const all = (i) => Math.hypot(ex * rot[i], ey * rot[i + 3], ez * rot[i + 6]) * (1 + 0.1 * Math.hypot(ex * rot[2], ey * rot[5], ez * rot[8]) / wide);
      if (opts.above) s = 0.97 * zoom * Math.min(asp / all(0), 1 / all(1)); // as big as the whole of it fits
      const fit = [s / asp, s, 0.7 / (wide * 1.3)];
      seen = { rot, fit, deep: 0.22 / wide, wide };
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE);
      const common = (q) => { gl.useProgram(q.p); gl.uniformMatrix3fv(q.u.uRot, false, rot); gl.uniform3fv(q.u.uFit, fit); gl.uniform2fv(q.u.uMove, move); gl.uniform1f(q.u.uDepth, 1 / wide); gl.uniform1f(q.u.uTime, t); };
      const a = prog.ship, hull = S.hull, c = S.col[hull == null || hull >= 0.5 ? 0 : hull >= 0.25 ? 1 : 2];
      // the ship, then every part on it, each with its own place and turn
      const HERE = [1, 0, 0, ship.mid[0], 0, 1, 0, ship.mid[1], 0, 0, 1, ship.mid[2]]; // the ship itself
      const at9 = (m) => [m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]];
      const painted = (fn) => { // what is drawn in its real look, and where
        const h = inPaint(null); if (h) fn(h.mesh, h.mats, { mid: [0, 0, 0], at: [0, 0, 0], turn: ONE, px: onScreen(ship, HERE, rot, fit, wide) });
        for (const f of fitted) {
          if (!partsOn && !f.hull) continue; const q = inPaint(f), p = q && shapeOf(f); if (!p) continue;
          let m = placeOf(f); const px = onScreen(p, m, rot, fit, wide); if (px < Q.part && blow === 0) continue;
          if (blow > 0) { const k = 1 + blow * 0.9; m = m.slice(); for (let r = 0; r < 3; r++) m[r * 4 + 3] = ship.mid[r] + (m[r * 4 + 3] - ship.mid[r]) * k; }
          fn(q.mesh, q.mats, { px, at: [m[3] - ship.mid[0], m[7] - ship.mid[1], m[11] - ship.mid[2]], turn: at9(m), fresh: f.fresh ? Math.max(0, 1 - (now - f.fresh) / 2600) : f.door && f.door === hotDoor ? 0.45 : 0 });
        }
      };
      const each = (fn) => {
        gl.bindVertexArray(ship.vao); gl.uniform3f(a.u.uMid, 0, 0, 0); gl.uniform3fv(a.u.uHalf, ship.half); gl.uniform3f(a.u.uAt, 0, 0, 0); gl.uniformMatrix3fv(a.u.uTurn, false, ONE); if (opts.clear) gl.uniform3f(a.u.uHull, 0.30 + c[0] * 0.24, 0.33 + c[1] * 0.24, 0.37 + c[2] * 0.24); else gl.uniform3f(a.u.uHull, 0.50, 0.55, 0.61); gl.uniform1f(a.u.uNew, 0); fn(ship, null);
        for (const f of fitted) {
          if (!partsOn && !f.hull) continue;
          if (f.hull) gl.uniform3f(a.u.uHull, 0.50, 0.55, 0.61); else gl.uniform3f(a.u.uHull, 0.66, 0.64, 0.58);
          const p = shapeOf(f); if (!p || !p.vao) continue;
          let m = placeOf(f);
          const px = onScreen(p, m, rot, fit, wide); if (px < Q.part && blow === 0) continue;
          if (blow > 0) { const k = 1 + blow * 0.9; m = m.slice(); for (let r = 0; r < 3; r++) m[r * 4 + 3] = ship.mid[r] + (m[r * 4 + 3] - ship.mid[r]) * k; } // blown off
          gl.bindVertexArray(p.vao); gl.uniform3fv(a.u.uMid, p.mid); gl.uniform3fv(a.u.uHalf, p.half); gl.uniform1f(a.u.uNew, f.fresh ? Math.max(0, 1 - (now - f.fresh) / 2600) : f.door && f.door === hotDoor ? 0.45 : 0);
          gl.uniform3f(a.u.uAt, m[3] - ship.mid[0], m[7] - ship.mid[1], m[11] - ship.mid[2]); gl.uniformMatrix3fv(a.u.uTurn, false, [m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]]); fn(p, f, px);
        }
      };
      common(a); gl.uniform3fv(a.u.uCol, c);
      gl.uniform1f(a.u.uBlow, blow); gl.uniform1f(a.u.uGrain, 26 / wide); gl.uniform1i(a.u.uMarks, marks.length); gl.uniform1i(a.u.uIlls, ills.length);
      if (ills.length) { // amber steady, red beating
        gl.uniform4fv(a.u.uIll, ills.flatMap((k) => [k.p[0] - ship.mid[0], k.p[1] - ship.mid[1], k.p[2] - ship.mid[2], wide * 0.13]));
        gl.uniform4fv(a.u.uIllCol, ills.flatMap((k) => [...((S.col && S.col[k.bad ? 2 : 1]) || (k.bad ? [1, 0.3, 0.3] : [1, 0.7, 0.2])), k.bad && !still ? 0.75 + 0.25 * Math.sin(t * 6) : 0.85]));
      }
      if (marks.length) { gl.uniform4fv(a.u.uMark, marks.flatMap((k) => [...k.p, k.r])); gl.uniform1fv(a.u.uHeat, marks.map((k) => k.heat)); }
      gl.uniform1f(a.u.uPulse, hull != null && hull < 0.25 && !still ? 0.75 + 0.25 * Math.sin(t * 7) : 1); gl.uniform1f(a.u.uLine, 0); gl.uniform1f(a.u.uSolid, opts.solid || opts.clear ? 1 : 0);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1); gl.disable(gl.BLEND); each((x, f) => { if (inPaint(f)) return; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, x.tb); gl.drawElements(gl.TRIANGLES, x.idx.length, gl.UNSIGNED_INT, 0); }); gl.disable(gl.POLYGON_OFFSET_FILL);
      if (coat && paintOn && dressed.size) {
        const n = near(); if (n && !wasNear) canvas.dispatchEvent(new Event('paint-near')); wasNear = n; // close enough for the finest pictures (ship3d.js)
        coat.paint({ rot, fit, move, k: 0.22 / wide, col: S.col[0], marks, blow, grain: 26 / wide }, painted); gl.useProgram(a.p); }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
      const lines = opts.solid ? Math.max(0.03, Math.min(0.14, 0.1 * zoom * (canvas.height / 700) * Math.sqrt(40000 / Math.max(ship.nl, 1)))) : opts.clear ? 0.09 : Math.max(0.19, Math.min(0.3, 0.3 * canvas.height * zoom / 420)); // fainter lines on a small view: they'd run together
      if (blow < 0.02) each((x, f, px) => { if (f && px < Q.lines || inPaint(f)) return; gl.uniform1f(a.u.uLine, f && !f.hull ? lines * Math.min(1, 0.25 + zoom * 0.08) : lines); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, x.lb); gl.drawElements(gl.LINES, x.nl, gl.UNSIGNED_INT, 0); });
      // a part just swapped in shines through the hull for a moment: many guns sit under a wing
      if (partsOn && !lost && fitted.some((f) => f.fresh && now - f.fresh < 2600)) {
        gl.disable(gl.DEPTH_TEST);
        each((x, f) => { const left = f && f.fresh ? 1 - (now - f.fresh) / 2600 : 0; if (left <= 0) return; gl.uniform1f(a.u.uLine, 0.55 * Math.min(1, left * 1.6)); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, x.tb); gl.drawElements(gl.TRIANGLES, x.idx.length, gl.UNSIGNED_INT, 0); });
        gl.enable(gl.DEPTH_TEST);
      }
      const fade = Math.max(0, Math.min(1, 1.9 - zoom * 0.55)) * (opts.solid ? 0.42 : 1); // out of the way when you're close
      if (S.faces.length && shield && fade > 0 && !blow) {
        const b = prog.shield, n = S.faces.length;
        common(b); gl.uniform1f(b.u.uFade, opts.clear ? Math.max(0.45, fade) : fade); gl.uniform1f(b.u.uClear, opts.clear ? 1 : 0); gl.uniform3fv(b.u.uSize, ship.size); gl.uniform1i(b.u.uFaces, n);
        gl.uniform1fv(b.u.uLevel, [0, 1, 2, 3].map((i) => S.faces[i] || 0)); gl.uniform1fv(b.u.uHit, S.hit);
        gl.uniform3fv(b.u.uGood, S.col[0]); gl.uniform3fv(b.u.uWarn, S.col[1]); gl.uniform3fv(b.u.uBad, S.col[2]);
        gl.bindVertexArray(sh.vao); gl.drawArrays(gl.TRIANGLES, 0, sh.n);
      }
      gl.depthMask(true); gl.bindVertexArray(null);
    }

    const bare = (m) => ({ pos: m.pos, idx: m.idx, mid: m.mid, half: m.half, mov: m.mov });
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; ready = false; ship = null; for (const [k, m] of models) models.set(k, m && m.pos ? bare(m) : m && m.pieces ? { ...m, pieces: m.pieces.map(bare) } : m); });
    canvas.addEventListener('webglcontextrestored', () => { lost = false; coat = null; coats = new Map(); dressed = new Map(); try { setup(); for (const [k, m] of models) if (m) models.set(k, solid(m)); if (raw) upload(raw); poke(); canvas.dispatchEvent(new Event('paint-gone')); } catch {} });
    // ---- turning, zooming and moving. One finger or the left button turns; right button, Shift or two
    // fingers move; wheel or pinch zooms toward the pointer; double click starts over.
    const MAXZ = 14, at = (e) => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2]; };
    const keepNear = () => { const m = Math.max(0.6, zoomTo * 1.1); move = move.map((x) => Math.max(-m, Math.min(m, x))); };
    function zoomAt(f, p = [0, 0]) {
      const z = Math.max(0.6, Math.min(MAXZ, zoomTo * f)), k = z / zoomTo;
      move = move.map((m, i) => p[i] + (m - p[i]) * k); zoomTo = z;
      if (z <= 1) move = [0, 0];
      keepNear(); freeUntil = performance.now() + 4000; poke();
    }
    const reset = () => { yaw = YAW; pitch = PITCH; zoomTo = 1; move = [0, 0]; freeUntil = 0; poke(); };
    const two = () => { const [a, b] = [...fingers.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
    canvas.addEventListener('pointerdown', (e) => { fingers.set(e.pointerId, [e.clientX, e.clientY]); pinch = opts.controls && fingers.size === 2 ? two() : null; poke(); try { canvas.setPointerCapture(e.pointerId); } catch {} });
    canvas.addEventListener('pointermove', (e) => {
      const was = fingers.get(e.pointerId); if (!was) return;
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      const r = canvas.getBoundingClientRect(), slide = (dx, dy) => { move = [move[0] + (dx / r.width) * 2, move[1] - (dy / r.height) * 2]; keepNear(); };
      if (pinch && fingers.size === 2) { const n = two(); slide(n.x - pinch.x, n.y - pinch.y); zoomAt(n.d / pinch.d, at({ clientX: n.x, clientY: n.y })); zoom = zoomTo; pinch = n; return; }
      const dx = e.clientX - was[0], dy = e.clientY - was[1];
      if (aiming && !e.shiftKey) return; // the buttons shoot
      if (opts.controls && !aiming && (e.buttons & 6 || e.shiftKey)) return slide(dx, dy);
      const k = 0.01 / Math.max(1, Math.sqrt(zoom)); // finer when close
      yaw += dx * k; pitch = Math.max(-1.55, Math.min(1.55, pitch + dy * k));
    });
    const up = (e) => { fingers.delete(e.pointerId); pinch = null; freeUntil = performance.now() + 4000; poke(); };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    if (opts.controls) {
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());
      canvas.addEventListener('dblclick', () => { if (!aiming) reset(); });
      // scrolling the page past the ship keeps scrolling the page: the wheel zooms once it starts over the ship
      window.addEventListener('wheel', (e) => { if (e.target !== canvas) elsewhere = performance.now(); }, { passive: true, capture: true });
      canvas.addEventListener('wheel', (e) => {
        const now = performance.now(); if (now - elsewhere < 350) { elsewhere = now; return; }
        e.preventDefault(); zoomAt(Math.exp(-Math.max(-240, Math.min(240, e.deltaMode ? e.deltaY * 30 : e.deltaY)) * 0.0016), at(e));
      }, { passive: false });
    }

    setup(); poke();
    if (opts.solid) {
      if (window.ResizeObserver) new ResizeObserver(() => poke()).observe(canvas);
      if (window.IntersectionObserver) new IntersectionObserver((l) => { seenOn = l[l.length - 1].isIntersecting; if (seenOn) poke(); }).observe(canvas);
      document.addEventListener('visibilitychange', () => poke());
    }
    const api = {
      load(buf) { raw = buf ? unpack(buf) : null; S.faces = []; fitted = []; doors.clear(); marks = []; ills = []; blow = 0; hotDoor = null; if (coat && coats.has('')) { coat.drop(coats.get('')); coats.delete(''); } dressed = new Map(); if (raw && ready) upload(raw); else if (!raw) ship = null; },
      // faces: 1 (a bubble), 2 (front, back) or 4 (front, back, left, right) levels 0..1; any other count: one bubble
      set({ faces = [], level = null, hull = null, colors = null }) {
        const f = [0, 1, 2, 4].includes(faces.length) ? faces.slice() : level != null ? [level] : [];
        if (f.length === S.faces.length) f.forEach((x, i) => { if (S.faces[i] - x > 0.02) S.hit[i] = 1; });
        S.faces = f; S.hull = hull; if (colors) S.col = colors;
      },
      // systems in trouble: [{ p: [x, y, z] in the ship's metres, bad: red, not amber }]
      ills(list) { ills = (list || []).slice(0, 40); },
      zoomBy(f) { zoomAt(f); }, reset,
      // ---- parts on the ship. has(key): is its shape here; shape(key, buf | null): give it; put([{ key, m, fresh }]): where they go
      has: (key) => models.has(key),
      shape(key, buf) { const m = buf ? unpackAny(buf) : null; drop(models.get(key)); models.set(key, m && ready ? solid(m) : m); },
      put(list) {
        const now = new Set();
        fitted = list.flatMap((f) => {
          const s = models.get(f.key);
          if (!s || !s.pieces) return [f];
          const id = `${f.key}@${[3, 7, 11].map((i) => f.m[i].toFixed(2)).join()}`; now.add(id);
          if (!doors.has(id)) doors.set(id, { id, name: f.name || '', o: 0, to: 0, secs: s.secs });
          return s.pieces.map((_, n) => ({ ...f, n, door: doors.get(id) }));
        });
        for (const id of doors.keys()) if (!now.has(id)) doors.delete(id);
        room();
        const used = new Set(list.map((f) => f.key)); // shapes of ships looked at before: a few stay
        for (const k of models.keys()) { if (models.size <= 150) break; if (!used.has(k)) { drop(models.get(k)); models.delete(k); if (coat && coats.has(k)) { coat.drop(coats.get(k)); coats.delete(k); } } }
      },
      show(o) { if ('parts' in o) partsOn = !!o.parts; if ('spin' in o) spin = !!o.spin; if ('shield' in o) shield = !!o.shield; },
      // ---- doors, ramps and hangar doors
      // the real look: paint3d() hands out the painter (null: this graphics card can't), coat(key, shape) a painted shape ('' the ship,
      // else a part's number), dress(Map) the materials ('' and 'number|class'), paints(false) shows the plain shape again
      paint: paint3d, hasCoat: (k) => coats.has(k), coat(k, m) { const c = paint3d(); if (!c) return; if (coats.has(k)) c.drop(coats.get(k)); coats.set(k, m ? c.mesh(m) : null); },
      dress(m) { dressed = m || new Map(); }, dressNow: () => dressed, paints(b) { paintOn = !!b; }, near, painted: () => (paintOn && coat ? dressed.size : 0),
      doors: () => [...doors.values()].map((d) => ({ id: d.id, name: d.name, open: d.to > 0 })),
      door(id, open) { for (const d of doors.values()) if (id == null || d.id === id) d.to = (open == null ? !d.to : open) ? 1 : 0; },
      hot(id) { hotDoor = id == null ? null : doors.get(id) || null; },
      // ---- what is under a place on the screen: { shield: its side } or { p: where on the ship, door: its id }, or null
      pick(x, y, opt = {}) {
        if (!ship || !seen) return null;
        const [X, Y] = at({ clientX: x, clientY: y }), { rot, fit, deep } = seen, r = canvas.getBoundingClientRect();
        if (x < r.left || x > r.right || y < r.top || y > r.bottom) return null;
        // the line through that point of the screen, from the viewer into it (see place() above), then on the ship's own axes
        const kx = (X - move[0]) / fit[0], ky = (Y - move[1]) / fit[1], far = seen.wide * 3, q0 = [kx * (1 - deep * far), ky * (1 - deep * far), far], dq = [kx * deep, ky * deep, -1];
        const back = (q) => [rot[0] * q[0] + rot[1] * q[1] + rot[2] * q[2], rot[3] * q[0] + rot[4] * q[1] + rot[5] * q[2], rot[6] * q[0] + rot[7] * q[1] + rot[8] * q[2]];
        const o = back(q0), d = back(dq);
        if (opt.shield && S.faces.length) {
          const a = o.map((v, i) => v / ship.size[i]), b = d.map((v, i) => v / ship.size[i]), dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], A = dot(b, b), B = dot(a, b), D = B * B - A * (dot(a, a) - 1);
          if (D > 0) {
            const t = (-B - Math.sqrt(D)) / A, e = a.map((v, i) => v + b[i] * t), n = S.faces.length;
            const side = n === 1 ? 0 : n === 2 || Math.abs(e[1]) >= Math.abs(e[0]) ? (e[1] >= 0 ? 0 : 1) : e[0] < 0 ? 2 : 3;
            if (t > 0 && S.faces[side] > 0.001) return { shield: side };
          }
        }
        let best = Infinity, on = null;
        if (!hull0 || hull0.pos !== ship.pos) hull0 = { ...raw, mid0: [0, 0, 0] };
        best = meets(hull0, o, d, best);
        for (const f of fitted) {
          const p = shapeOf(f); if (!p || !p.pos || (!partsOn && !f.hull)) continue;
          const m = placeOf(f).slice(); for (let i = 0; i < 3; i++) m[i * 4 + 3] -= ship.mid[i];
          const w = undo(m); if (!Number.isFinite(w[0])) continue;
          const t = meets(p, put3(w, o, true), put3(w, d, false), best);
          if (t < best) { best = t; on = f; }
        }
        return best < Infinity ? { p: o.map((v, i) => v + d[i] * best), door: on && on.door ? on.door.id : null } : null;
      },
      // ---- shooting at it
      aim(b) { aiming = !!b; },
      struck(side) { if (side in S.hit) S.hit[side] = 1; },
      mark(p, k = 1) { if (!ship) return; marks.push({ p, r: Math.max(...ship.half) * 0.045 * k, heat: 1 }); if (marks.length > 24) marks.shift(); },
      clean() { marks = []; blow = 0; },
      blow(v) { blow = Math.max(0, Math.min(1, v)); },
      turn(dx, dy) { yaw += dx; pitch = Math.max(-1.55, Math.min(1.55, pitch + dy)); freeUntil = performance.now() + 4000; },
      middle() { const r = canvas.getBoundingClientRect(); return [r.left + ((move[0] + 1) / 2) * r.width, r.top + ((1 - move[1]) / 2) * r.height]; },
      view: () => ({ yaw, pitch, zoom: zoomTo, move: [...move], spin, shield }),
      stats: () => ({ sharp, level: opts.level || 'high', drawing: !!(raf || nap), size: [canvas.width, canvas.height] }),
      stop() { cancelAnimationFrame(raf); clearTimeout(nap); lost = true; raf = 0; },
    };
    // anything asked of it may change the picture
    for (const k of ['load', 'set', 'shape', 'put', 'show', 'coat', 'dress', 'paints', 'door', 'hot', 'aim', 'struck', 'mark', 'clean', 'blow', 'turn']) { const f = api[k]; api[k] = (...a) => { const o = f(...a); poke(k === 'turn' ? 250 : 0); return o; }; }
    return api;
  }
  window.Holo3D = { create, unpack, unpackAny, edges, meets, times, undo };
})();
