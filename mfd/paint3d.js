// The real look of ships and armor in the 3D views (window.Paint3D): draws the painted shapes ('DOT1') and
// materials the desktop app reads from the player's own game files (src/core/looks.js). Plain WebGL 2, no
// library, in the same canvas as the hologram: Holo3D (the ship) and Suit3D (the armor) call it.
(function () {
  'use strict';
  const VS = `#version 300 es
precision highp float;
uniform vec3 uMid, uHalf, uAt, uFit; uniform vec2 uMove; uniform float uK; uniform mat3 uRot, uTurn;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aN; layout(location=2) in vec4 aUv;
out vec3 vPos, vAt, vN; out vec4 vUv;
void main() { vAt = uTurn * (aPos * uHalf + uMid) + uAt; vec3 q = uRot * vAt; vPos = q; vN = uRot * (uTurn * aN); vUv = aUv; float w = 1.0 - q.z * uK; gl_Position = vec4(q.x * uFit.x + uMove.x * w, q.y * uFit.y + uMove.y * w, -q.z * uFit.z * w, w); }`;
  const FS = `#version 300 es
precision highp float; precision highp int;
in vec3 vPos, vAt, vN; in vec4 vUv; out vec4 o;
uniform int uKind, uHas; // kinds as in src/core/looks.js; uHas: which pictures there are
uniform vec4 uL[8]; uniform vec3 uS[8]; // layers: color and smoothness, and what they mirror
uniform sampler2D tD, tN, tG, tP, tS, tB, tW, tH;
uniform float uShade, uTile, uOpacity, uCut, uGlow, uNew, uBlow, uGrain; uniform vec3 uCol; uniform vec3 uPat[3]; uniform vec4 uPatHow; // pattern: tiling, second place, strength, signed bumps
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
  vec3 diff = uL[0].rgb, spec = uS[0]; float gloss = uL[0].a, ao = 1.0, alpha = 1.0;
  if (uKind == 1) {
    vec3 b = has(32) ? texture(tB, uv).rgb : vec3(0.0);
    vec4 l = mix(mix(mix(uL[0], uL[1], b.r), uL[2], b.g), uL[3], b.b), e = mix(mix(mix(uL[4], uL[5], b.r), uL[6], b.g), uL[7], b.b);
    vec3 s = mix(mix(mix(uS[0], uS[1], b.r), uS[2], b.g), uS[3], b.b), t = mix(mix(mix(uS[4], uS[5], b.r), uS[6], b.g), uS[7], b.b);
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
      vec3 c = uPat[2]; c = mix(c, uPat[1], m.g); c = mix(c, uPat[0], m.r);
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
  const fileOf = (m, k) => (k === 'st' ? m.st && m.st.t : m[k]);

  // 'DOT1' (src/core/ship-model.js, packLook), or a door in moving pieces ('DOD1') of them
  function unpack(buf) {
    const d = new DataView(buf); if (buf.byteLength < 8) throw new Error('not a painted shape');
    if (d.getUint32(0, true) === 0x31444f44) { let o = 8 + d.getUint32(4, true); return { pieces: JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, o - 8))).pieces.map((p) => { const m = unpack(buf.slice(o, o + p.size)); o += p.size; return m; }) }; }
    if (d.getUint32(0, true) !== 0x31544f44) throw new Error('not a painted shape');
    const nv = d.getUint32(4, true), ni = d.getUint32(8, true), n = d.getUint32(36, true), f3 = (o) => [0, 4, 8].map((k) => d.getFloat32(o + k, true)), V = 40 + n * 12;
    if (buf.byteLength !== V + nv * 20 + ni * 4) throw new Error('a cut off painted shape');
    return { mid: f3(12), half: f3(24), groups: Array.from({ length: n }, (_, i) => [0, 4, 8].map((k) => d.getUint32(40 + i * 12 + k, true))), corners: new Uint8Array(buf, V, nv * 20), idx: new Uint32Array(buf, V + nv * 20, ni) };
  }

  // gl: a WebGL 2 context of a 3D view -> what draws painted things in it, or null when the graphics card can't use the game's pictures
  function on(gl) {
    const s3 = gl.getExtension('WEBGL_compressed_texture_s3tc'), rg = gl.getExtension('EXT_texture_compression_rgtc'), b7 = gl.getExtension('EXT_texture_compression_bptc'), af = gl.getExtension('EXT_texture_filter_anisotropic');
    if (!s3 || !rg) return null;
    const F = { bc1: s3.COMPRESSED_RGBA_S3TC_DXT1_EXT, bc2: s3.COMPRESSED_RGBA_S3TC_DXT3_EXT, bc3: s3.COMPRESSED_RGBA_S3TC_DXT5_EXT, bc4: rg.COMPRESSED_RED_RGTC1_EXT, bc5: rg.COMPRESSED_RED_GREEN_RGTC2_EXT, bc5s: rg.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT, bc7: b7 && b7.COMPRESSED_RGBA_BPTC_UNORM_EXT };
    const PLAIN = { rgba: [gl.RGBA8, gl.RGBA], r8: [gl.R8, gl.RED], rg8: [gl.RG8, gl.RG] };
    const pics = new Map(); // the game's path -> { t, f, size } or null: not there
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); }
    gl.linkProgram(p);
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); }
    gl.useProgram(p); SLOTS.forEach(([, , t], i) => gl.uniform1i(u[t], i));
    const none = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, none); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));

    // pictures as the app sends them: 'DOX1', JSON length, [{ n, f, w, h, m: [bytes a size] }], the sizes
    function pictures(buf) {
      const d = new DataView(buf); if (buf.byteLength < 8 || d.getUint32(0, true) !== 0x31584f44) return;
      let o = 8 + d.getUint32(4, true); const list = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, o - 8)));
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.activeTexture(gl.TEXTURE0);
      for (const q of list) {
        if (!q.f) { if (!pics.has(q.n)) pics.set(q.n, null); continue; }
        const from = o; for (const n of q.m) o += (n + 3) & ~3;
        if (pics.get(q.n) || (q.f.startsWith('bc') && !F[q.f])) { if (!pics.has(q.n)) pics.set(q.n, null); continue; }
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); let at = from, size = 0;
        q.m.forEach((n, l) => { const w = Math.max(1, q.w >> l), h = Math.max(1, q.h >> l), b = new Uint8Array(buf, at, n); if (F[q.f]) gl.compressedTexImage2D(gl.TEXTURE_2D, l, F[q.f], w, h, 0, b); else gl.texImage2D(gl.TEXTURE_2D, l, PLAIN[q.f][0], w, h, 0, PLAIN[q.f][1], gl.UNSIGNED_BYTE, b); at += (n + 3) & ~3; size += n; });
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, q.m.length - 1); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, q.m.length > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        if (af) gl.texParameterf(gl.TEXTURE_2D, af.TEXTURE_MAX_ANISOTROPY_EXT, 4);
        pics.set(q.n, { t, f: q.f, size });
      }
    }
    const used = (mats) => mats.flatMap((m) => (m ? SLOTS.map(([k]) => fileOf(m, k)).filter(Boolean) : []));
    // what these looks need and isn't here yet; the pictures of other looks go when it gets too much
    function missing(looks) {
      const want = new Set(looks.filter(Boolean).flatMap(used)); let all = 0; for (const q of pics.values()) if (q) all += q.size;
      if (all > 160e6) for (const [k, q] of pics) if (q && !want.has(k)) { gl.deleteTexture(q.t); pics.delete(k); }
      return [...want].filter((k) => !pics.has(k));
    }
    function mesh(m) {
      if (m.pieces) return { pieces: m.pieces.map(mesh) };
      const vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, m.corners, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
      for (const i of [0, 1, 2]) gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(0, 3, gl.SHORT, true, 20, 0); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 20, 8); gl.vertexAttribPointer(2, 4, gl.HALF_FLOAT, false, 20, 12); gl.bindVertexArray(null);
      return { vao, bufs: [vb, ib], mid: m.mid, half: m.half, groups: m.groups };
    }
    const drop = (m) => { if (m && m.pieces) m.pieces.forEach(drop); else if (m && m.vao) { gl.deleteVertexArray(m.vao); m.bufs.forEach((b) => gl.deleteBuffer(b)); } };
    const ready = (m) => { // a material's numbers, once
      if (m.go) return m.go;
      const l = m.k === 1 ? m.l : [...m.c, ...m.s, m.r], L = new Float32Array(32), S = new Float32Array(24);
      for (let i = 0; i < l.length / 7; i++) { L.set([l[i * 7], l[i * 7 + 1], l[i * 7 + 2], l[i * 7 + 6]], i * 4); S.set(l.slice(i * 7 + 3, i * 7 + 6), i * 3); }
      return (m.go = { L, S });
    };
    // how the view looks at it: { rot, fit, move, k, col, marks, blow, grain }
    function start(v) {
      gl.useProgram(p); gl.uniformMatrix3fv(u.uRot, false, v.rot); gl.uniform3fv(u.uFit, v.fit); gl.uniform2fv(u.uMove, v.move); gl.uniform1f(u.uK, v.k); gl.uniform3fv(u.uCol, v.col);
      gl.uniform1f(u.uBlow, v.blow || 0); gl.uniform1f(u.uGrain, v.grain || 1); const k = v.marks || []; gl.uniform1i(u.uMarks, k.length);
      if (k.length) { gl.uniform4fv(u.uMark, k.flatMap((x) => [...x.p, x.r])); gl.uniform1fv(u.uHeat, k.map((x) => x.heat)); }
    }
    // one thing in its materials. pass 0: what is solid, 1: what is printed on it, 2: glass
    function draw(m, mats, pass, { mid, at, turn, fresh = 0 }) {
      let any = false;
      for (const [n, first, count] of m.groups) {
        const q = mats[n]; if (!q || (pass === 0 ? q.k > 2 : q.k !== pass + 2)) continue;
        if (!any) { any = true; gl.bindVertexArray(m.vao); gl.uniform3fv(u.uMid, mid || m.mid); gl.uniform3fv(u.uHalf, m.half); gl.uniform3fv(u.uAt, at); gl.uniformMatrix3fv(u.uTurn, false, turn); gl.uniform1f(u.uNew, fresh); }
        const g = ready(q); let bits = 0, signed = 0;
        SLOTS.forEach(([k, bit], i) => { const f = fileOf(q, k), t = f && pics.get(f); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t ? t.t : none); if (t) { bits |= bit; if (k === 'n') { if (t.f === 'bc5s') signed = 1; else if (t.f !== 'bc5') bits &= ~bit; } } });
        if (q.k === 3 && !(bits & 17)) continue; // a print without its picture
        gl.uniform1i(u.uKind, q.k); gl.uniform1i(u.uHas, bits); gl.uniform4fv(u.uL, g.L); gl.uniform3fv(u.uS, g.S);
        gl.uniform1f(u.uShade, q.x || 0); gl.uniform1f(u.uTile, q.t || 1); gl.uniform1f(u.uOpacity, q.o == null ? 1 : q.o); gl.uniform1f(u.uCut, q.a || 0); gl.uniform1f(u.uGlow, q.e || 0);
        gl.uniform4f(u.uPatHow, q.st ? q.st.x : 1, q.st ? q.st.u : 0, q.st ? q.st.o : 1, signed); if (q.st) gl.uniform3fv(u.uPat, q.st.c);
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, first * 4);
      }
    }
    // all passes over what each(fn) goes through: fn(mesh, materials, where)
    function paint(v, each) {
      start(v); gl.disable(gl.BLEND); gl.depthMask(true); each((m, mats, w) => draw(m, mats, 0, w));
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -2); each((m, mats, w) => draw(m, mats, 1, w)); gl.disable(gl.POLYGON_OFFSET_FILL);
      each((m, mats, w) => draw(m, mats, 2, w)); gl.depthMask(true); gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(null);
    }
    return { pictures, missing, mesh, drop, paint, count: () => pics.size };
  }
  const bytes = (d) => { const u = d instanceof Uint8Array ? d : new Uint8Array(d.data || d); return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength); };
  // gets the pictures these looks still need, a few at a time so the app stays smooth. call(refs) -> the file above
  async function fetch(coat, looks, call, go = () => true) {
    const l = coat.missing(looks);
    for (let i = 0; i < l.length && go(); i += 10) { const d = await call(l.slice(i, i + 10)); if (!d || !go()) return false; coat.pictures(bytes(d)); await new Promise((r) => setTimeout(r, 0)); }
    return go();
  }
  const ask = (refs) => App.call('game.paintPics', { refs, max: window.Perf && Perf.level === 'low' ? 512 : 1024 }); // smaller pictures on a weak PC
  window.Paint3D = { on, unpack, fetch, bytes, ask };
})();
