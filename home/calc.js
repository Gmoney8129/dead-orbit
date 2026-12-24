// The calculator on Home: works out a sum typed as text, with no eval. + - * / ^ and brackets, × ÷ x too,
// 1,500 and 1.5k / 2m / 3b, and percent the way people mean it: 200 + 15% is 230, 15% of 200 is 30.
(() => {
  const SIZE = { k: 1e3, m: 1e6, b: 1e9 };
  function tokens(text) {
    const s = String(text == null ? '' : text).toLowerCase().replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/\bof\b/g, '*').replace(/(\d|\)|%|[kmb])\s*x\s*(?=[\d.(+-])/g, '$1*').replace(/=\s*$/, '');
    const out = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      const m = /^(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d*)?|\.\d+)([kmb](?![a-z]))?/.exec(s.slice(i));
      if (m) { out.push({ n: parseFloat(m[1].replace(/,/g, '')) * (SIZE[m[2]] || 1) }); i += m[0].length; continue; }
      if ('+-*/^()%'.includes(c)) { out.push(c); i++; continue; }
      throw new Error('I can’t read “' + s.slice(i, i + 8).trim() + '”');
    }
    return out;
  }
  function calc(text) {
    const t = tokens(text);
    if (!t.length) return null;
    let i = 0, deep = 0;
    // each step gives [value, is it a bare percent]
    const atom = () => {
      const x = t[i];
      if (x === undefined) throw new Error('Something is missing at the end');
      if (x === '(') {
        if (++deep > 50) throw new Error('Too many brackets');
        i++; const v = sum();
        if (t[i] === ')') i++; else if (i < t.length) throw new Error('A bracket is missing');
        deep--; return [v[0], false];
      }
      if (typeof x === 'object') { i++; return [x.n, false]; }
      throw new Error('Something is missing before “' + x + '”');
    };
    const pct = () => { const v = atom(); let p = false; while (t[i] === '%') { v[0] /= 100; p = true; i++; } return [v[0], p]; };
    const sign = () => { if (t[i] === '-' || t[i] === '+') { if (++deep > 50) throw new Error('Too many signs'); const neg = t[i++] === '-', v = sign(); deep--; return [neg ? -v[0] : v[0], v[1]]; } return power(); };
    const power = () => { const a = pct(); if (t[i] === '^') { i++; return [a[0] ** sign()[0], false]; } return a; };
    const times = () => {
      let a = sign();
      for (;;) {
        const op = t[i];
        if (op === '*' || op === '/') { i++; const b = sign()[0]; if (op === '/' && b === 0) throw new Error('Can’t divide by zero'); a = [op === '*' ? a[0] * b : a[0] / b, false]; }
        else if (op === '(') a = [a[0] * sign()[0], false]; // 2(3+4)
        else return a;
      }
    };
    const sum = () => {
      let a = times();
      while (t[i] === '+' || t[i] === '-') { const m = t[i++] === '-' ? -1 : 1, b = times(); a = [a[0] + m * (b[1] ? a[0] * b[0] : b[0]), false]; }
      return a;
    };
    const v = sum()[0];
    if (i < t.length) throw new Error(typeof t[i] === 'object' ? 'A + - × or ÷ is missing' : 'Something is off at “' + t[i] + '”');
    if (!Number.isFinite(v)) throw new Error('That is too big');
    return Number(v.toPrecision(12)); // 0.1 + 0.2 is 0.3
  }
  const show = (v) => (v == null ? '' : Math.abs(v) >= 1e15 || (v && Math.abs(v) < 1e-6) ? String(v) : v.toLocaleString('en-US', { maximumFractionDigits: 6 }));
  const api = { calc, show };
  if (typeof module === 'object' && module.exports) module.exports = api; else window.Calc = api;
})();
