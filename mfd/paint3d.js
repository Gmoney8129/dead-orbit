// The real look of ships and armor in the 3D views (window.Paint3D): draws the painted shapes ('DOT2') and
// materials the desktop app reads from the player's own game files (src/core/looks.js). Plain WebGL 2, no
// library, in the same canvas as the hologram: Holo3D (the ship) and Suit3D (the armor) call it.
// Made to be light: a material's numbers are handed to the graphics card once, the same part in six places is
// drawn in one go, what is small on the screen is drawn from its lighter version, and small pictures come first.
(function () {
  'use strict';
  const VS = `#version 300 es
precision highp float;
uniform vec3 uMid, uHalf, uFit; uniform vec2 uMove; uniform float uK; uniform mat3 uRot;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aN; layout(location=2) in vec4 aUv;
layout(location=3) in vec4 aAt; layout(location=4) in vec3 aT0; layout(location=5) in vec3 aT1; layout(location=6) in vec3 aT2; // where this one is (and how fresh), and its turn
out vec3 vPos, vAt, vN; out vec4 vUv; out float vNew; // not 'flat': on Windows that costs a step for every triangle, twice the time in all
void main() { mat3 uTurn = mat3(aT0, aT1, aT2); vNew = aAt.w; vAt = uTurn * (aPos * uHalf + uMid) + aAt.xyz; vec3 q = uRot * vAt; vPos = q; vN = uRot * (uTurn * aN); vUv = aUv; float w = 1.0 - q.z * uK; gl_Position = vec4(q.x * uFit.x + uMove.x * w, q.y * uFit.y + uMove.y * w, -q.z * uFit.z * w, w); }`;
  const FS = `#version 300 es
precision highp float; precision highp int;
in vec3 vPos, vAt, vN; in vec4 vUv; in float vNew; out vec4 o;
layout(std140) uniform Mat { vec4 uL[8]; vec4 uS4[8]; vec4 uPat4[3]; vec4 uPatHow; vec4 uA; vec4 uB; ivec4 uWhat; }; // one material: layers (color and smoothness, and what they mirror); a pattern's colors; its tiling, second place, strength, signed bumps; the rest
#define uKind uWhat.x // kinds as in src/core/looks.js
#define uHas uWhat.y  // which pictures there are
#define uShade uA.x
#define uTile uA.y
#define uOpacity uA.z
#define uCut uA.w
#define uGlow uB.x
#define uNew vNew
#define uS(i) uS4[i].rgb
#define uPat(i) uPat4[i].rgb
uniform sampler2D tD, tN, tG, tP, tS, tB, tW, tH;
uniform float uBlow, uGrain; uniform vec3 uCol;
uniform int uMarks; uniform vec4 uMark[24]; uniform float uHeat[24];
bool has(int b) { return (uHas & b) != 0; }
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
float h3(vec3 p) { return fract(sin(dot(floor(p), vec3(127.1, 311.7, 74.7))) * 43758.5453); }
// the studio it stands in: a light sky, a dark floor, a big lamp up left, a strip on the right, one behind
float lamp(vec3 d, vec3 at, float size, float ro) { float a = acos(clamp(dot(d, at), -1.0, 1.0)), s = 0.03 + ro * 0.95; return (1.0 - smoothstep(size - s, size + s, a)) / (1.0 + ro * ro * 5.0); }
vec3 studio(vec3 d, float ro) {
  vec3 c = mix(vec3(0.045, 0.05, 0.06), vec3(0.42, 0.47, 0.55), smoothstep(-0.25 - ro * 0.6, 0.55 + ro * 0.4, d.y));
  c += vec3(0.20, 0.22, 0.25) * exp(-pow((d.y - 0.05) / (0.10 + ro * 0.5), 2.0));
  return c + vec3(3.4, 3.25, 3.05) * lamp(d, vec3(-0.485, 0.728, 0.485), 0.42, ro) + vec3(1.0, 1.15, 1.4) * lamp(d, vec3(0.93, 0.18, 0.32), 0.30, ro) + vec3(1.3, 1.4, 1.6) * lamp(d, vec3(0.25, 0.5, -0.83), 0.45, ro);
}
vec3 lit(vec3 n) { float k = max(0.0, dot(n, vec3(-0.485, 0.728, 0.485))), f = max(0.0, dot(n, vec3(0.93, 0.18, 0.32))), b = max(0.0, dot(n, vec3(0.25, 0.5, -0.83))); return mix(vec3(0.10, 0.10, 0.11), vec3(0.44, 0.48, 0.54), n.y * 0.5 + 0.5) + vec3(1.55, 1.48, 1.40) * k + vec3(0.24, 0.27, 0.32) * f + vec3(0.25, 0.27, 0.3) * b + vec3(0.16) * max(0.0, n.z); }
void main() {
  float burn = 0.0;
  if (uBlow > 0.0) { float n = h3(vAt * uGrain) * 0.6 + h3(vAt * uGrain * 3.1) * 0.4, cut = uBlow * 1.12; if (n < cut) discard; burn = 1.0 - smoothstep(0.0, 0.16, n - cut); }
  vec2 uv = vUv.xy * uTile;
  vec3 diff = uL[0].rgb, spec = uS(0); float gloss = uL[0].a, ao = 1.0, alpha = 1.0;
  if (uKind == 1) {
    vec3 b = has(32) ? texture(tB, uv).rgb : vec3(0.0);
    vec4 l = mix(mix(mix(uL[0], uL[1], b.r), uL[2], b.g), uL[3], b.b), e = mix(mix(mix(uL[4], uL[5], b.r), uL[6], b.g), uL[7], b.b);
    vec3 s = mix(mix(mix(uS(0), uS(1), b.r), uS(2), b.g), uS(3), b.b), t = mix(mix(mix(uS(4), uS(5), b.r), uS(6), b.g), uS(7), b.b);
    float worn = has(64) ? (1.0 - texture(tW, uv).r) * 0.55 : 0.0;
    l = mix(l, e, worn); spec = mix(s, t, worn); diff = l.rgb; gloss = l.a;
    if (has(128)) ao = mix(1.0, texture(tH, uv).g, 0.85);
    if (has(1)) { vec4 d = texture(tD, uv); diff = mix(diff, lin(d.rgb), d.a); spec = mix(spec, vec3(0.04), d.a); }
  } else {
    vec4 d = has(1) ? texture(tD, uv) : vec4(1.0);
    diff *= lin(d.rgb); if (uCut > 0.0 && d.a < uCut) discard;
    if (uKind == 3) alpha = has(1) ? d.a : 1.0;
    if (has(8)) spec *= lin(texture(tP, uv).rgb);
    if (has(16)) {
      vec3 m = smoothstep(vec3(0.3), vec3(0.7), texture(tS, (uPatHow.y > 0.5 ? vUv.zw : vUv.xy) * uPatHow.x).rgb); float any = max(m.r, max(m.g, m.b));
      vec3 c = uPat(2); c = mix(c, uPat(1), m.g); c = mix(c, uPat(0), m.r);
      if (uKind == 3 && !has(1)) { diff = c; alpha = any; } else { diff = mix(diff, c * lin(d.rgb), any * uPatHow.z); spec = mix(spec, vec3(0.04), any * uPatHow.z); }
    }
    alpha *= uShade > 0.5 ? 1.0 : uOpacity; if (uKind == 3 && alpha < 0.02) discard;
  }
  if (has(4)) gloss *= texture(tG, uv).r;
  vec3 n = normalize(vN); if (n.z < -0.05 && !gl_FrontFacing) n = -n;
  vec3 g = n;
  if (has(2)) { // bumps, leaning on how the picture lies on the surface (the game keeps down in red, across in green)
    vec2 x = texture(tN, uv).gr; if (uPatHow.w < 0.5) x = x * 2.0 - 1.0;
    vec3 p1 = dFdx(vPos), p2 = dFdy(vPos); vec2 u1 = dFdx(uv), u2 = dFdy(uv); vec3 q1 = cross(p2, n), q2 = cross(n, p1), T = q1 * u1.x + q2 * u2.x, B = q1 * u1.y + q2 * u2.y; float k = max(dot(T, T), dot(B, B));
    if (k > 1e-20) n = normalize((T * x.x + B * x.y) * inversesqrt(k) + n * sqrt(max(0.05, 1.0 - dot(x, x))));
  }
  if (uKind == 3 && uShade > 0.5) { // a vent or a seam: light and shadow on what it lies on
    float f = mix(1.0, dot(diff, vec3(0.333)), uOpacity); vec3 l = lit(n), b = lit(g); f *= clamp(dot(l, vec3(0.333)) / dot(b, vec3(0.333)), 0.35, 1.5);
    o = vec4(vec3(max(0.0, f - 1.0) * 0.16 * alpha), clamp(1.0 - pow(min(f, 1.0), 0.6), 0.0, 0.9) * alpha); return;
  }
  float ro = clamp(1.0 - gloss, 0.06, 1.0), nv = clamp(n.z, 0.04, 1.0);
  vec3 r = reflect(vec3(0.0, 0.0, -1.0), n); r = normalize(mix(r, n, ro * ro * 0.6));
  vec4 a0 = ro * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04); float a4 = min(a0.x * a0.x, exp2(-9.28 * nv)) * a0.x + a0.y; vec2 ab = vec2(-1.04, 1.04) * a4 + a0.zw;
  vec3 mirror = studio(r, ro) * (spec * ab.x + ab.y * clamp(max(spec.r, max(spec.g, spec.b)) * 25.0, 0.0, 1.0));
  vec3 c = diff * lit(n) * ao + mirror * mix(1.0, ao, 0.7);
  if (uGlow > 0.0) c += diff * uGlow * 2.2;
  if (uKind == 4) { alpha = clamp(uOpacity + 0.5 * pow(1.0 - nv, 3.0), 0.0, 0.95); mirror = min(mirror, vec3(0.55)) * 0.7; c = diff * 0.25 * lit(n) * alpha + mirror; }
  c *= 0.68; c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
  c = mix(c, uCol, uNew * 0.45) + uCol * uNew * 0.18;
  for (int i = 0; i < uMarks; i++) { float d = distance(vAt, uMark[i].xyz) / uMark[i].w; if (d < 1.0) { float k = 1.0 - d; c = mix(c, vec3(0.02, 0.02, 0.025), smoothstep(0.0, 0.55, k) * 0.86) + vec3(1.0, 0.42, 0.10) * k * k * uHeat[i] * 1.7; } }
  c += vec3(1.0, 0.45, 0.12) * burn * 1.6;
  o = uKind == 4 ? vec4(c, alpha) : vec4(c * alpha, alpha);
}`;
  const SLOTS = [['d', 1, 'tD'], ['n', 2, 'tN'], ['g', 4, 'tG'], ['p', 8, 'tP'], ['st', 16, 'tS'], ['b', 32, 'tB'], ['w', 64, 'tW'], ['h', 128, 'tH']];
  const SIZES = [48, 18]; // dots on the screen from where a lighter version does (ship-model.js, lighter)
  const fileOf = (m, k) => (k === 'st' ? m.st && m.st.t : m[k]);

  // 'DOT2' (src/core/ship-model.js, packLook), or a door in moving pieces ('DOD1') of them
  function unpack(buf) {
    const d = new DataView(buf); if (buf.byteLength < 8) throw new Error('not a painted shape');
    if (d.getUint32(0, true) === 0x31444f44) { let o = 8 + d.getUint32(4, true); return { pieces: JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, o - 8))).pieces.map((p) => { const m = unpack(buf.slice(o, o + p.size)); o += p.size; return m; }) }; }
    if (d.getUint32(0, true) !== 0x32544f44) throw new Error('not a painted shape');
    const nv = d.getUint32(4, true), ni = d.getUint32(8, true), n = d.getUint32(36, true), f3 = (o) => [0, 4, 8].map((k) => d.getFloat32(o + k, true)), V = 40 + n * 28;
    if (buf.byteLength !== V + nv * 20 + ni * 4) throw new Error('a cut off painted shape');
    return { mid: f3(12), half: f3(24), groups: Array.from({ length: n }, (_, i) => [0, 4, 8, 12, 16, 20, 24].map((k) => d.getUint32(40 + i * 28 + k, true))), corners: new Uint8Array(buf, V, nv * 20), idx: new Uint32Array(buf, V + nv * 20, ni) };
  }

  // gl: a WebGL 2 context of a 3D view -> what draws painted things in it, or null when the graphics card can't use the game's pictures
  function on(gl) {
    const s3 = gl.getExtension('WEBGL_compressed_texture_s3tc'), rg = gl.getExtension('EXT_texture_compression_rgtc'), b7 = gl.getExtension('EXT_texture_compression_bptc'), af = gl.getExtension('EXT_texture_filter_anisotropic');
    if (!s3 || !rg) return null;
    const F = { bc1: s3.COMPRESSED_RGBA_S3TC_DXT1_EXT, bc2: s3.COMPRESSED_RGBA_S3TC_DXT3_EXT, bc3: s3.COMPRESSED_RGBA_S3TC_DXT5_EXT, bc4: rg.COMPRESSED_RED_RGTC1_EXT, bc5: rg.COMPRESSED_RED_GREEN_RGTC2_EXT, bc5s: rg.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT, bc7: b7 && b7.COMPRESSED_RGBA_BPTC_UNORM_EXT };
    const PLAIN = { rgba: [gl.RGBA8, gl.RGBA], r8: [gl.R8, gl.RED], rg8: [gl.RG8, gl.RG] };
    const pics = new Map(); // the game's path -> { t, f, size, max: the size asked for, more: the game has a bigger one } or null: not there
    let fresh = 1; // goes up when a picture comes or goes: what a material has is looked up again
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); }
    gl.linkProgram(p);
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); }
    gl.useProgram(p); SLOTS.forEach(([, , t], i) => gl.uniform1i(u[t], i)); gl.uniformBlockBinding(p, gl.getUniformBlockIndex(p, 'Mat'), 0);
    const none = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, none); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));

    // pictures as the app sends them: 'DOX1', JSON length, [{ n, f, w, h, m: [bytes a size], more }], the sizes. max: the size asked for
    function pictures(buf, max = 1024) {
      const d = new DataView(buf); if (buf.byteLength < 8 || d.getUint32(0, true) !== 0x31584f44) return;
      let o = 8 + d.getUint32(4, true); const list = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, o - 8)));
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.activeTexture(gl.TEXTURE0); fresh++;
      for (const q of list) {
        if (!q.f) { if (!pics.has(q.n)) pics.set(q.n, null); continue; }
        const from = o, was = pics.get(q.n); for (const n of q.m) o += (n + 3) & ~3;
        if ((was && was.max >= max) || (q.f.startsWith('bc') && !F[q.f])) { if (!pics.has(q.n)) pics.set(q.n, null); continue; }
        if (was) gl.deleteTexture(was.t); // the small one has done its work
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); let at = from, size = 0;
        q.m.forEach((n, l) => { const w = Math.max(1, q.w >> l), h = Math.max(1, q.h >> l), b = new Uint8Array(buf, at, n); if (F[q.f]) gl.compressedTexImage2D(gl.TEXTURE_2D, l, F[q.f], w, h, 0, b); else gl.texImage2D(gl.TEXTURE_2D, l, PLAIN[q.f][0], w, h, 0, PLAIN[q.f][1], gl.UNSIGNED_BYTE, b); at += (n + 3) & ~3; size += n; });
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, q.m.length - 1); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, q.m.length > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        if (af) gl.texParameterf(gl.TEXTURE_2D, af.TEXTURE_MAX_ANISOTROPY_EXT, 4);
        pics.set(q.n, { t, f: q.f, size, max, more: !!q.more });
      }
    }
    const used = (mats) => mats.flatMap((m) => (m ? SLOTS.map(([k]) => fileOf(m, k)).filter(Boolean) : []));
    // what these looks need and isn't here yet, or only smaller than max; the pictures of other looks go when it gets too much
    function missing(looks, max = 1) {
      const want = new Set(looks.filter(Boolean).flatMap(used)); let all = 0; for (const q of pics.values()) if (q) all += q.size;
      if (all > 160e6) for (const [k, q] of pics) if (q && !want.has(k)) { gl.deleteTexture(q.t); pics.delete(k); fresh++; }
      return [...want].filter((k) => { const q = pics.get(k); return q === undefined || (q && q.more && q.max < max); });
    }
    function mesh(m) {
      if (m.pieces) return { pieces: m.pieces.map(mesh) };
      const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, m.corners, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
      for (const i of [0, 1, 2]) gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(0, 3, gl.SHORT, true, 20, 0); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 20, 8); gl.vertexAttribPointer(2, 4, gl.HALF_FLOAT, false, 20, 12); for (const i of [3, 4, 5, 6]) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
      return { vao, bufs: [vb, ib], mid: m.mid, half: m.half, groups: m.groups };
    }
    const drop = (m) => { if (m && m.pieces) m.pieces.forEach(drop); else if (m && m.vao) { gl.deleteVertexArray(m.vao); m.bufs.forEach((b) => gl.deleteBuffer(b)); } };
    // a look's materials on the graphics card, once: their numbers one after another in a buffer (std140, as in Mat above)
    const SIZE = 368, STEP = Math.ceil(SIZE / gl.getParameter(gl.UNIFORM_BUFFER_OFFSET_ALIGNMENT)) * gl.getParameter(gl.UNIFORM_BUFFER_OFFSET_ALIGNMENT), made = new Map();
    function ready(mats, now) {
      let r = made.get(mats); if (r && r.fresh === fresh) { r.used = now; return r; }
      if (!r) { r = { buf: gl.createBuffer(), rows: [] }; made.set(mats, r); }
      r.fresh = fresh; r.used = now;
      const all = new ArrayBuffer(STEP * Math.max(1, mats.length));
      r.rows = mats.map((m, n) => {
        if (!m) return null;
        const v = new Float32Array(all, n * STEP, SIZE / 4), w = new Int32Array(all, n * STEP, SIZE / 4), l = m.k === 1 ? m.l : [...m.c, ...m.s, m.r]; let bits = 0, signed = 0;
        const t = SLOTS.map(([k, bit]) => { const f = fileOf(m, k), q = f && pics.get(f); if (!q) return null; bits |= bit; if (k === 'n') { if (q.f === 'bc5s') signed = 1; else if (q.f !== 'bc5') bits &= ~bit; } return q.t; });
        if (m.k === 3 && !(bits & 17)) return null; // a print without its picture
        for (let i = 0; i < l.length / 7; i++) { v.set([l[i * 7], l[i * 7 + 1], l[i * 7 + 2], l[i * 7 + 6]], i * 4); v.set(l.slice(i * 7 + 3, i * 7 + 6), 32 + i * 4); }
        const st = m.st; if (st) for (let i = 0; i < 3; i++) v.set(st.c.slice(i * 3, i * 3 + 3), 64 + i * 4);
        v.set([st ? st.x : 1, st ? st.u : 0, st ? st.o : 1, signed, m.x || 0, m.t || 1, m.o == null ? 1 : m.o, m.a || 0, m.e || 0], 76); w[88] = m.k; w[89] = bits;
        return { pass: m.k > 2 ? m.k - 2 : 0, both: !!m.y, t, at: n * STEP };
      });
      gl.bindBuffer(gl.UNIFORM_BUFFER, r.buf); gl.bufferData(gl.UNIFORM_BUFFER, all, gl.STATIC_DRAW);
      if (made.size > 400) for (const [k, q] of made) if (now - q.used > 20000) { gl.deleteBuffer(q.buf); made.delete(k); }
      return r;
    }
    const spots = gl.createBuffer(); let room = new Float32Array(13 * 64), had = [], bound = null, block = -1, cull = null, whole = false;
    // what each(fn) goes through: fn(mesh, materials, { mid, at, turn, fresh, px: how many dots wide it is on the screen }).
    // v: how the view looks at it: { rot, fit, move, k, col, marks, blow, grain }
    function paint(v, each) {
      const now = performance.now(), sets = new Map(), list = []; let n = 0;
      each((m, mats, w) => { // the same thing in the same look at the same fineness: one set
        const px = w.px == null ? 1e9 : w.px, lod = px <= SIZES[1] ? 2 : px <= SIZES[0] ? 1 : 0, t = w.turn, flip = t[0] * (t[4] * t[8] - t[5] * t[7]) - t[3] * (t[1] * t[8] - t[2] * t[7]) + t[6] * (t[1] * t[5] - t[2] * t[4]) < 0; // flip: a mirrored one
        let a = sets.get(m); if (!a) sets.set(m, a = []);
        let s = a.find((x) => x.mats === mats && x.lod === lod && x.flip === flip); if (!s) { s = { m, mats, lod, flip, mid: w.mid || m.mid, all: [] }; a.push(s); list.push(s); }
        s.all.push(w); n++;
      });
      if (!n) return;
      if (room.length < n * 13) room = new Float32Array(n * 26);
      let o = 0; for (const s of list) { s.at = o * 52; for (const w of s.all) { const q = o++ * 13; room[q] = w.at[0]; room[q + 1] = w.at[1]; room[q + 2] = w.at[2]; room[q + 3] = w.fresh || 0; for (let i = 0; i < 9; i++) room[q + 4 + i] = w.turn[i]; } s.r = ready(s.mats, now); }
      gl.bindBuffer(gl.ARRAY_BUFFER, spots); gl.bufferData(gl.ARRAY_BUFFER, room.subarray(0, n * 13), gl.DYNAMIC_DRAW);
      gl.useProgram(p); gl.uniformMatrix3fv(u.uRot, false, v.rot); gl.uniform3fv(u.uFit, v.fit); gl.uniform2fv(u.uMove, v.move); gl.uniform1f(u.uK, v.k); gl.uniform3fv(u.uCol, v.col);
      gl.uniform1f(u.uBlow, v.blow || 0); gl.uniform1f(u.uGrain, v.grain || 1); const k = v.marks || []; gl.uniform1i(u.uMarks, k.length);
      if (k.length) { gl.uniform4fv(u.uMark, k.flatMap((x) => [...x.p, x.r])); gl.uniform1fv(u.uHeat, k.map((x) => x.heat)); }
      had = []; bound = null; block = -1; cull = null; whole = v.blow > 0; gl.cullFace(gl.BACK);
      for (const s of list) { // where they are, told once a frame
        if (sets.get(s.m).length === 1) { s.told = true; gl.bindVertexArray(s.m.vao); put(s); }
      }
      // pass 0: what is solid, 1: what is printed on it, 2: glass
      gl.disable(gl.BLEND); gl.depthMask(true); for (const s of list) draw(s, 0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -2); for (const s of list) draw(s, 1); gl.disable(gl.POLYGON_OFFSET_FILL);
      for (const s of list) draw(s, 2); gl.depthMask(true); gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(null); gl.disable(gl.CULL_FACE); gl.frontFace(gl.CCW);
    }
    const put = (s) => { gl.bindBuffer(gl.ARRAY_BUFFER, spots); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 52, s.at); for (let i = 0; i < 3; i++) gl.vertexAttribPointer(4 + i, 3, gl.FLOAT, false, 52, s.at + 16 + i * 12); };
    function draw(s, pass) {
      let any = false; const { m, r, lod } = s;
      for (const g of m.groups) {
        const q = r.rows[g[0]], count = g[2 + lod * 2]; if (!q || q.pass !== pass || !count) continue;
        if (!any) {
          any = true; gl.bindVertexArray(m.vao); gl.uniform3fv(u.uMid, s.mid); gl.uniform3fv(u.uHalf, m.half);
          if (!s.told) put(s); // one shape in two looks
        }
        const side = q.both || whole ? 0 : s.flip ? 2 : 1; // the inside of a surface is left out, as in the game
        if (side !== cull) { cull = side; if (side) { gl.enable(gl.CULL_FACE); gl.frontFace(side === 2 ? gl.CW : gl.CCW); } else gl.disable(gl.CULL_FACE); }
        if (bound !== r || block !== q.at) { bound = r; block = q.at; gl.bindBufferRange(gl.UNIFORM_BUFFER, 0, r.buf, q.at, SIZE); }
        for (let i = 0; i < 8; i++) if (q.t[i] && had[i] !== q.t[i]) { had[i] = q.t[i]; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, q.t[i]); }
        gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_INT, g[1 + lod * 2] * 4, s.all.length);
      }
    }
    return { pictures, missing, mesh, drop, paint, count: () => pics.size, size: () => { let a = 0; for (const q of pics.values()) if (q) a += q.size; return a; } };
  }
  const bytes = (d) => { const u = d instanceof Uint8Array ? d : new Uint8Array(d.data || d); return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength); };
  // gets the pictures these looks still need, no smaller than max where the game has them, a few at a time so the app
  // stays smooth; while some are put on the graphics card the next are already being read. call(refs, max) -> the file above
  async function fetch(coat, looks, call, go = () => true, max = 1024, came = () => {}) {
    const l = coat.missing(looks, max), some = max <= 128 ? 40 : 8, ask = (i) => { const p = i < l.length && go() ? call(l.slice(i, i + some), max) : null; if (p) p.catch(() => {}); return p; };
    let next = ask(0);
    for (let i = 0; i < l.length && go(); i += some) { const now = next; next = ask(i + some); const d = await now; if (!d || !go()) return false; coat.pictures(bytes(d), max); came(); await new Promise((r) => setTimeout(r, 0)); }
    return go();
  }
  const ask = (refs, max) => App.call('game.paintPics', { refs, max });
  // how big the pictures are. First what is there in a moment (a picture's small sizes are in a file of their own),
  // then what shows with the whole thing in view, then, once you are close, the finest. Smaller on a weak PC.
  const FIRST = 64, sizes = () => (window.Perf && Perf.level === 'low' ? [256, 512] : [512, 1024]);
  window.Paint3D = { on, unpack, fetch, bytes, ask, sizes, FIRST };
})();
