// How much the app draws (window.Perf): 'low', 'medium' or 'high', from Settings › Performance. On
// Auto it is picked from this PC's processor, memory and graphics, and goes down a level for as long
// as the app is open when frames keep coming late. The 3D ships (mfd/holo3d.js), the background and
// the moving parts (fx.js), the starship cursor and the CSS (body.perf-…) all follow it.
window.Perf = (() => {
  'use strict';
  const LEVELS = ['low', 'medium', 'high'];
  let want = 'auto', level = 'high', down = 0, late = [], slowRuns = 0;
  let running = false, easy = true; // Star Citizen is running (telemetry.js says so); "Go easy while Star Citizen runs" is on
  const game = () => running && easy;
  const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  // the graphics chip, asked once and kept: asking takes a moment
  function chip() {
    let c = get('perf.chip'); if (c != null) return c;
    try { const g = document.createElement('canvas').getContext('webgl2', { powerPreference: 'low-power' }), e = g && g.getExtension('WEBGL_debug_renderer_info'); c = g ? String(e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown') : 'none'; const x = g && g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch { c = 'none'; }
    put('perf.chip', c); return c;
  }
  // cores: processor threads; memory: GB, as far as the browser tells (8 can mean more)
  function guess({ cores = 8, memory = 8, gpu = '' } = {}) {
    if (gpu === 'none' || /swiftshader|llvmpipe|basic render|softpipe/i.test(gpu) || cores <= 2 || (cores <= 4 && memory <= 4)) return 'low';
    if (cores <= 4 || memory <= 4 || /intel.*\b(u?hd|iris)\b|radeon\(tm\) (r\d |vega \d+ )?graphics|radeon vega|\bmali\b|adreno|geforce (gt|mx|9\d\dm|[678]\d\dm?)\b/i.test(gpu)) return 'medium';
    return 'high';
  }
  const here = () => guess({ cores: navigator.hardwareConcurrency || 4, memory: navigator.deviceMemory || 8, gpu: chip() });
  function settle() {
    const v = game() ? 'low' : want === 'auto' ? LEVELS[Math.max(0, LEVELS.indexOf(here()) - down)] : want;
    document.body.classList.toggle('perf-low', v === 'low'); document.body.classList.toggle('perf-medium', v === 'medium');
    if (v === level) return;
    level = v; put('perf.level', v); window.dispatchEvent(new CustomEvent('perf-level', { detail: v }));
  }
  function set(v) { const w = LEVELS.includes(v) ? v : 'auto'; if (w !== want) { down = 0; slowRuns = 0; late = []; } want = w; settle(); }
  // the game started or stopped, or the switch was changed: Low while it runs, and the background stands still (fx.js)
  function play(on, go) {
    const was = game(); if (on != null) running = !!on; if (go != null) easy = go !== false;
    if (game() === was) return;
    const before = level; settle();
    if (level === before) window.dispatchEvent(new CustomEvent('perf-level', { detail: level }));
  }
  // fx.js says how long after it asked for a frame it got one. Three bad runs in a row on Auto: a level down.
  function frame(ms) {
    if (game() || want !== 'auto' || level === 'low' || ms > 1000) return;
    late.push(ms); if (late.length < 60) return;
    const mid = late.sort((a, b) => a - b)[30]; late = [];
    slowRuns = mid > 42 ? slowRuns + 1 : 0;
    if (slowRuns >= 3) { slowRuns = 0; down++; settle(); }
  }
  // a window without Settings (the 3D ship's own) goes by what the main one picked, also when that changes
  const kept = () => { const v = get('perf.level'); if (LEVELS.includes(v) && v !== level) { level = v; window.dispatchEvent(new CustomEvent('perf-level', { detail: v })); } };
  kept();
  function follow() { addEventListener('storage', (e) => { if (e.key === 'perf.level') kept(); }); }
  return { set, frame, guess, follow, play, get game() { return game(); }, get level() { return level; }, get want() { return want; }, get auto() { return here(); } };
})();
