// What a radar signature number is: the number a ping shows next to an unknown contact is the
// signature of one kind of rock or gem times how many there are (7770 = 2 Quantainium rocks).
// Signatures per rock or gem come from the Mining tab's data (SC Miner, scminer.rocks).
// Works in the app, the in-game helper, the overlay (src/core/scan-reader.js) and Node tests.
(function (root) {
  'use strict';
  const MAX_COUNT = 30;

  function ores() {
    const M = root.SC_MINING || (typeof require === 'function' ? (() => { try { const g = { window: {} }; new Function('window', require('fs').readFileSync(require('path').join(__dirname, 'mining-data.js'), 'utf8'))(g.window); return g.window.SC_MINING; } catch { return null; } })() : null);
    return ((M && M.ores) || []).filter((o) => o.rs > 0);
  }

  // A number as read or typed ("7,770", "7 770", "7770") or null.
  function parse(t) {
    const s = String(t == null ? '' : t).trim().replace(/[,\s.](?=\d{3}\b)/g, '');
    if (!/^\d{3,7}$/.test(s)) return null;
    const n = +s;
    return n >= 1000 && n <= 3000000 ? n : null;
  }

  // Every kind and count whose signature is exactly n, fewest first; gems that share a
  // signature are grouped ({ names: [...] }).
  function match(n, list) {
    n = typeof n === 'number' ? n : parse(n);
    if (!n) return [];
    const groups = new Map(); // "rs|unit" -> { rs, unit, names }
    for (const o of list || ores()) {
      const k = o.rs + '|' + o.unit;
      if (!groups.has(k)) groups.set(k, { rs: o.rs, unit: o.unit, names: [] });
      groups.get(k).names.push(o.name);
    }
    const out = [];
    for (const g of groups.values()) {
      if (n % g.rs) continue;
      const count = n / g.rs;
      if (count >= 1 && count <= MAX_COUNT) out.push({ n, count, rs: g.rs, gem: g.unit !== 'SCU', names: g.names.slice().sort() });
    }
    return out.sort((a, b) => a.count - b.count || a.names[0].localeCompare(b.names[0]));
  }

  // The closest signatures when nothing matches exactly (a misread digit, or something the
  // data doesn't cover).
  function near(n, list, k = 3) {
    n = typeof n === 'number' ? n : parse(n);
    if (!n) return [];
    const all = [];
    for (const o of list || ores()) for (let c = 1; c <= MAX_COUNT; c++) all.push({ n: o.rs * c, count: c, rs: o.rs, name: o.name, gem: o.unit !== 'SCU', off: Math.abs(o.rs * c - n) });
    return all.filter((x) => x.off / n < 0.02).sort((a, b) => a.off - b.off).slice(0, k);
  }

  // One line for a person: "2 × Quantainium rocks" / "1 gem: Aphorite, Dolivine or Hadanite".
  function say(m) {
    const what = m.gem ? (m.count === 1 ? 'gem' : 'gems') : (m.count === 1 ? 'rock' : 'rocks');
    const names = m.names.length > 1 ? m.names.slice(0, -1).join(', ') + ' or ' + m.names[m.names.length - 1] : m.names[0];
    return `${m.count} × ${names} ${what}`;
  }

  // Numbers in OCR words: only ones that are a real signature (keeps distances, speeds and
  // other HUD numbers out).
  // The game's signature tags are small and soft, so the screen reader can see a digit as a
  // letter that looks like it ("6,770" read as "c.770"). A word that is mostly digits is also
  // tried with those letters read as digits; only a number that is a real signature is kept.
  const LOOK = { c: '6', C: '6', G: '6', b: '6', o: '0', O: '0', D: '0', Q: '0', U: '0', l: '1', I: '1', i: '1', '|': '1', '!': '1', j: '1', J: '1', s: '5', S: '5', B: '8', z: '2', Z: '2', g: '9', q: '9', A: '4', T: '7', '?': '7' };
  function readings(t) {
    const raw = String(t == null ? '' : t).trim().replace(/^[^0-9A-Za-z|!?]+|[^0-9A-Za-z|!?]+$/g, '');
    const out = [raw];
    const digits = (raw.match(/\d/g) || []).length, odd = raw.replace(/[\d,.\s]/g, '');
    if (digits >= 2 && odd.length && odd.length <= 2 && [...odd].every((ch) => LOOK[ch])) out.push([...raw].map((ch) => LOOK[ch] || ch).join(''));
    return out;
  }
  function fromWords(words, list) {
    const seen = new Map();
    const ws = (words || []).filter((w) => w && w.text != null);
    // a number split in two by the reader ("6" ",770") is tried joined too
    const tries = [];
    ws.forEach((w, i) => {
      tries.push([w.text, w]);
      const v = ws[i + 1];
      if (v && w.h && Math.abs(v.y - w.y) <= w.h / 2 && v.x - (w.x + (w.w || 0)) <= w.h) tries.push([w.text + v.text, w]);
    });
    for (const [text, w] of tries) {
      for (const r of readings(text)) {
        const n = parse(r);
        if (!n || seen.has(n)) continue;
        const m = match(n, list);
        if (m.length) { seen.set(n, { n, x: w.x, y: w.y, matches: m }); break; }
      }
    }
    return [...seen.values()];
  }

  const api = { parse, match, near, say, fromWords, readings, MAX_COUNT };
  root.ScanMatch = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
