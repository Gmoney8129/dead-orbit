// Lining up the overlay's cards (Settings › Game Overlay Look): snapping a dragged card to the grid,
// to the other cards and to the screen's edges and middle, and the Line up cards button.
// Boxes are { x, y, w, h } in the game window's pixels. No page, no app calls: tests run it as it is.
window.OverlayGrid = (() => {
  const SIZES = [[0, 'Off'], [20, 'Small'], [40, 'Medium'], [80, 'Large']];
  const GAP = 8; // between two cards that touch, like the corner stack

  // One direction: v is where the card would go, n its size, lines the places to try [value, guide line].
  function best(v, lines, pull) {
    let hit = null;
    for (const [at, line] of lines) { const d = Math.abs(at - v); if (d <= pull && (!hit || d < hit.d - 0.01)) hit = { v: at, line, d }; }
    return hit;
  }
  // Where a dragged card lands. grid: squares in pixels (0 = none); pull: how near counts for cards, edges and the middle.
  // Answers { x, y, lineX, lineY }: the lines (null = none) are what it lined up with, for drawing.
  function snap(b, others, W, H, grid, pull) {
    const go = (v, n, N, near) => {
      const lines = [[0, 0], [N - n, N], [(N - n) / 2, N / 2]];
      for (const [a, m] of near) lines.push([a, a], [a + m - n, a + m], [a + m / 2 - n / 2, a + m / 2]);
      const h = best(v, lines, pull);
      const at = h ? h.v : grid ? Math.round(v / grid) * grid : v;
      return [Math.max(0, Math.min(N - n, at)), h ? h.line : null];
    };
    const [x, lineX] = go(b.x, b.w, W, others.map((o) => [o.x, o.w]));
    // up and down also: right under or over a card in the same column
    const under = others.filter((o) => x < o.x + o.w && o.x < x + b.w).flatMap((o) => [[o.y + o.h + GAP, 0, o.y + o.h], [o.y - GAP - b.h, 0, o.y]]);
    let [y, lineY] = go(b.y, b.h, H, others.map((o) => [o.y, o.h]));
    const u = best(b.y, under.map(([at, , line]) => [at, line]), pull);
    if (u && u.v >= 0 && u.v + b.h <= H && (lineY == null || u.d < Math.abs(y - b.y))) { y = u.v; lineY = u.line; }
    return { x, y, lineX, lineY };
  }

  // An arrow with the grid step: on to the next grid line that way.
  function step(v, dir, grid) { return dir > 0 ? (Math.floor(v / grid + 1e-6) + 1) * grid : (Math.ceil(v / grid - 1e-6) - 1) * grid; }

  // Line up every card with its own spot: left edges (or the screen's right edge, or its middle) and tops on the
  // grid, and none on top of another. boxes: { id: box }, with h as tall as the card gets. Answers { id: { x, y } }.
  function tidy(boxes, W, H, grid) {
    const g = grid || 20, out = {}, ids = Object.keys(boxes).sort((a, b) => boxes[a].y - boxes[b].y || boxes[a].x - boxes[b].x);
    const put = [];
    for (const id of ids) {
      const b = boxes[id], mid = (W - b.w) / 2, right = W - b.w;
      const x = Math.abs(b.x - right) <= g ? right : Math.abs(b.x - mid) <= g ? mid : Math.max(0, Math.min(right, Math.round(b.x / g) * g));
      put.push({ id, w: b.w, h: b.h, x, y: Math.max(0, Math.round(b.y / g) * g) });
    }
    const meet = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w;
    // down the screen: each one clear of those above it
    put.forEach((c, i) => { for (const o of put.slice(0, i)) if (meet(c, o) && c.y < o.y + o.h + GAP) c.y = Math.ceil((o.y + o.h + GAP) / g) * g; });
    // run off the bottom: back up from there
    for (let i = put.length - 1; i >= 0; i--) {
      const c = put[i];
      if (c.y + c.h > H) c.y = H - c.h;
      for (const o of put.slice(i + 1)) if (meet(c, o) && c.y + c.h + GAP > o.y) c.y = Math.floor((o.y - GAP - c.h) / g) * g;
      c.y = Math.max(0, c.y);
    }
    for (const c of put) out[c.id] = { x: c.x / W, y: c.y / H };
    return out;
  }
  return { SIZES, snap, step, tidy };
})();
