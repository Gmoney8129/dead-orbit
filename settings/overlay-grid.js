// The grid that lines the overlay's cards up (Settings › Game Overlay Look), used by that panel and by the
// overlay itself so both draw the same thing: the squares, a card's size in whole squares, snapping a
// dragged card, and the Line up my cards button. Boxes are { x, y, w, h } in the game window's pixels.
// No page, no app calls: tests run it as it is.
window.OverlayGrid = (() => {
  const SIZES = [[0, 'Off'], [20, 'Small'], [40, 'Medium'], [80, 'Large']];
  const GAP = 8; // between two cards that touch, like the corner stack

  // One square for this window: about g pixels, made to fit so that the edges and the middle are all on a line.
  // k: the size of the whole overlay, the squares grow and shrink with it, so a card keeps its number of squares.
  function cell(W, H, g, k = 1) { const f = (n) => n / (2 * Math.max(1, Math.round(n / (2 * g * k)))), c = { x: f(W), y: f(H) }; if (k !== 1) { c.k = k; c.one = cell(W, H, g); } return c; }
  // A card's size in whole squares: an even number across, so its middle is on a line too; as many down as it needs
  // (half squares on the large grid).
  function fit(w, h, c) {
    const k = c.k || 1, o = c.one || c, half = o.y > 50 ? 2 : 1; // the squares are counted as at size 100%
    return { w: Math.max(1, Math.round(w / k / (2 * o.x))) * 2 * c.x, h: Math.max(1, Math.ceil((h / k / o.y) * half - 0.03)) * c.y / half };
  }

  // One direction: v is where the card would go, lines the places to try [value, guide line].
  function best(v, lines, pull) {
    let hit = null;
    for (const [at, line] of lines) { const d = Math.abs(at - v); if (d <= pull && (!hit || d < hit.d - 0.01)) hit = { v: at, line, d }; }
    return hit;
  }
  // Where a dragged card lands. c: a square ({ x, y }, null = no grid); pull: how near counts for edges, the middle
  // and, without a grid, the other cards. Answers { x, y, lineX, lineY }: the lines (null = none) it is in line with.
  function snap(b, others, W, H, c, pull) {
    const go = (v, n, N, near, g) => {
      const edges = [[0, 0], [N - n, N], [(N - n) / 2, N / 2]];
      const cards = near.flatMap(([a, m]) => [[a, a], [a + m - n, a + m], [a + m / 2 - n / 2, a + m / 2]]);
      if (!g) { const h = best(v, [...edges, ...cards], pull); return [Math.max(0, Math.min(N - n, h ? h.v : v)), h ? h.line : null]; }
      // the grid decides; an edge or the middle only when the card doesn't fill whole squares (the hint)
      const whole = Math.abs(n / g - Math.round(n / g)) < 0.01, e = whole ? null : best(v, edges, pull);
      const at = Math.max(0, Math.min(N - n, e ? e.v : Math.round(v / g) * g)), on = best(at, [...cards, ...edges], 0.6);
      return [at, on ? on.line : null];
    };
    const [x, lineX] = go(b.x, b.w, W, others.map((o) => [o.x, o.w]), c && c.x);
    let [y, lineY] = go(b.y, b.h, H, others.map((o) => [o.y, o.h]), c && c.y);
    if (!c) { // right under or over a card in the same column
      const under = others.filter((o) => x < o.x + o.w && o.x < x + b.w).flatMap((o) => [[o.y + o.h + GAP, o.y + o.h], [o.y - GAP - b.h, o.y]]);
      const u = best(b.y, under, pull);
      if (u && u.v >= 0 && u.v + b.h <= H && (lineY == null || u.d < Math.abs(y - b.y))) { y = u.v; lineY = u.line; }
    }
    return { x, y, lineX, lineY };
  }

  // An arrow with the grid step: on to the next grid line that way (half a pixel off a line counts as on it).
  function step(v, dir, g) { return dir > 0 ? (Math.floor((v + 0.5) / g) + 1) * g : (Math.ceil((v - 0.5) / g) - 1) * g; }

  // Line up every card with its own spot: left edges (or the screen's right edge, or its middle) and tops on the
  // grid, and none on top of another. boxes: { id: box }, with h as tall as the card gets. Answers { id: { x, y } }.
  function tidy(boxes, W, H, grid) {
    const c = cell(W, H, grid || 20), ids = Object.keys(boxes).sort((a, b) => boxes[a].y - boxes[b].y || boxes[a].x - boxes[b].x);
    const meet = (a, b) => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5;
    const pass = (gap) => {
      const put = ids.map((id) => {
        const b = boxes[id], mid = (W - b.w) / 2, right = W - b.w;
        const x = Math.abs(b.x - right) <= c.x ? right : Math.abs(b.x - mid) <= c.x ? mid : Math.max(0, Math.min(right, Math.round(b.x / c.x) * c.x));
        return { id, w: b.w, h: b.h, x, y: Math.max(0, Math.round(b.y / c.y) * c.y) };
      });
      const up = (v) => Math.ceil(v / c.y - 0.01) * c.y, down = (v) => Math.floor(v / c.y + 0.01) * c.y;
      // down the screen: each one clear of those above it
      put.forEach((p, i) => { for (const o of put.slice(0, i)) if (meet(p, o) && p.y < o.y + o.h + gap - 0.01) p.y = up(o.y + o.h + gap); });
      // run off the bottom: back up from there
      for (let i = put.length - 1; i >= 0; i--) {
        const p = put[i];
        if (p.y + p.h > H) p.y = H - p.h;
        for (const o of put.slice(i + 1)) if (meet(p, o) && p.y + p.h + gap > o.y + 0.01) p.y = down(o.y - gap - p.h);
      }
      return put;
    };
    // a little air between the cards of a column; when that doesn't fit the screen, edge to edge
    let put = pass(GAP);
    if (put.some((p) => p.y < 0)) put = pass(0);
    return Object.fromEntries(put.map((p) => [p.id, { x: p.x / W, y: Math.max(0, p.y) / H }]));
  }
  return { SIZES, cell, fit, snap, step, tidy };
})();
