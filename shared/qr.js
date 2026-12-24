// A small QR code maker (window.QR.svg(text)) for the second screen's link: byte mode, error
// correction M, versions 1 to 9 (up to 180 letters). Written from the QR standard (ISO/IEC 18004).
(function (root) {
  'use strict';
  // for each version: [correction bytes per block, blocks, data bytes in each, bigger blocks, data bytes in each]
  const V = [null, [10, 1, 16], [16, 1, 28], [26, 1, 44], [18, 2, 32], [24, 2, 43], [16, 4, 27], [18, 4, 31], [22, 2, 38, 2, 39], [22, 3, 36, 2, 37]];
  const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46]];
  const EXP = [], LOG = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x > 255) x ^= 0x11d; }
  const mul = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);
  function correction(data, n) {
    let g = [1]; for (let i = 0; i < n; i++) { const r = [...g, 0]; g.forEach((c, j) => { r[j + 1] ^= mul(c, EXP[i]); }); g = r; }
    const rest = [...data, ...new Array(n).fill(0)];
    for (let i = 0; i < data.length; i++) { const f = rest[i]; if (f) g.forEach((c, j) => { rest[i + j] ^= mul(c, f); }); }
    return rest.slice(data.length);
  }
  const bch = (v, poly, n) => { let d = v << n; for (let i = 31 - Math.clz32(d); i >= n; i--) if (d >> i & 1) d ^= poly << (i - n); return (v << n) | d; };
  const MASK = [(r, c) => (r + c) % 2 === 0, (r) => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0, (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2 === 0, (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0, (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0];

  function matrix(text, wantMask) {
    const bytes = [...new TextEncoder().encode(text)];
    const cap = (v) => { const [, a, b, c = 0, d = 0] = V[v]; return a * b + c * d; };
    let v = 1; while (v < V.length && bytes.length + 2 > cap(v)) v++;
    if (v >= V.length) throw new Error('too long for this QR code');
    // the data: mode, length, the letters, a stop, then filling
    const bits = []; const put = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push(x >> i & 1); };
    put(4, 4); put(bytes.length, 8); bytes.forEach((b) => put(b, 8)); put(0, Math.min(4, cap(v) * 8 - bits.length)); while (bits.length % 8) bits.push(0);
    const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
    for (let i = 0; data.length < cap(v); i++) data.push(i % 2 ? 0x11 : 0xec);
    const [ec, n1, d1, n2 = 0, d2 = 0] = V[v], blocks = []; let at = 0;
    for (let i = 0; i < n1 + n2; i++) { const n = i < n1 ? d1 : d2; blocks.push(data.slice(at, at + n)); at += n; }
    const fixes = blocks.map((b) => correction(b, ec)), out = [];
    for (let i = 0; i < Math.max(d1, d2); i++) for (const b of blocks) if (i < b.length) out.push(b[i]);
    for (let i = 0; i < ec; i++) for (const f of fixes) out.push(f[i]);
    // the picture: corner squares, small squares, timing lines, room for the format
    const N = 17 + 4 * v, m = Array.from({ length: N }, () => new Array(N).fill(null));
    const square = (r, c) => { for (let y = -1; y < 8; y++) for (let x = -1; x < 8; x++) if (m[r + y] && c + x >= 0 && c + x < N) { const e = Math.max(Math.abs(y - 3), Math.abs(x - 3)); m[r + y][c + x] = e !== 2 && e < 4 ? 1 : 0; } };
    square(0, 0); square(0, N - 7); square(N - 7, 0);
    for (const r of ALIGN[v]) for (const c of ALIGN[v]) if (m[r][c] === null) for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) m[r + y][c + x] = Math.max(Math.abs(y), Math.abs(x)) === 1 ? 0 : 1;
    for (let i = 8; i < N - 8; i++) { if (m[6][i] === null) m[6][i] = (i + 1) % 2; if (m[i][6] === null) m[i][6] = (i + 1) % 2; }
    function format(q, mask) {
      const f = bch(mask, 0x537, 10) ^ 0x5412; // M is 00
      for (let i = 0; i < 15; i++) { const b = f >> i & 1; if (i < 6) q[i][8] = b; else if (i < 8) q[i + 1][8] = b; else q[N - 15 + i][8] = b; if (i < 8) q[8][N - 1 - i] = b; else if (i < 9) q[8][7] = b; else q[8][14 - i] = b; }
      q[N - 8][8] = 1;
    }
    format(m, 0);
    if (v > 6) { const f = bch(v, 0x1f25, 12); for (let i = 0; i < 18; i++) { const b = f >> i & 1; m[Math.floor(i / 3)][(i % 3) + N - 11] = b; m[(i % 3) + N - 11][Math.floor(i / 3)] = b; } }
    const free = m.map((r) => r.map((x) => x === null));
    let k = 0, up = true;
    for (let c = N - 1; c > 0; c -= 2) { if (c === 6) c--; for (let j = 0; j < N; j++) { const r = up ? N - 1 - j : j; for (const x of [c, c - 1]) if (free[r][x]) { m[r][x] = k < out.length * 8 ? out[k >> 3] >> (7 - (k & 7)) & 1 : 0; k++; } } up = !up; }
    const masked = (i) => { const q = m.map((r, y) => r.map((x, c) => (free[y][c] && MASK[i](y, c) ? x ^ 1 : x))); format(q, i); return q; };
    // of the eight patterns, the one a camera reads best (the standard's four rules)
    function cost(q) {
      let s = 0; const lines = [...q, ...q[0].map((_, c) => q.map((r) => r[c]))];
      for (const l of lines) { let run = 1; for (let i = 1; i <= N; i++) { if (i < N && l[i] === l[i - 1]) run++; else { if (run > 4) s += run - 2; run = 1; } } const t = l.join(''); for (const p of ['10111010000', '00001011101']) for (let i = t.indexOf(p); i >= 0; i = t.indexOf(p, i + 1)) s += 40; }
      let dark = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { dark += q[y][x]; if (y && x && q[y][x] === q[y - 1][x] && q[y][x] === q[y][x - 1] && q[y][x] === q[y - 1][x - 1]) s += 3; }
      return s + Math.floor(Math.abs((dark * 100) / (N * N) - 50) / 5) * 10;
    }
    if (wantMask != null) return masked(wantMask);
    return [0, 1, 2, 3, 4, 5, 6, 7].map(masked).reduce((a, b) => (cost(b) < cost(a) ? b : a));
  }
  // dark on white with the quiet edge cameras need, whatever the theme
  function svg(text) {
    const m = matrix(text), n = m.length + 8; let d = '';
    m.forEach((r, y) => r.forEach((x, c) => { if (x) d += `M${c + 4} ${y + 4}h1v1h-1z`; }));
    return `<svg viewBox="0 0 ${n} ${n}" role="img" aria-label="QR code of the link" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path fill="#000" d="${d}"/></svg>`;
  }
  const QR = { matrix, svg };
  if (typeof module !== 'undefined' && module.exports) module.exports = QR; else root.QR = QR;
})(typeof window !== 'undefined' ? window : globalThis);
