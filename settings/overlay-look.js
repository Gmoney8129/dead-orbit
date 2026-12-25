// Settings › Game Overlay Look (desktop, Windows): drag the overlay's cards to where you want them
// over the game, give each card its own colour / see-through / size / compact look, and keep
// named profiles ("Mining", "Combat", "Hauling") swapped here or with the Next overlay profile key.
// Saved by main.js (overlay_prefs) through game.overlayPrefs; cleaned by src/core/overlay-style.js.
window.OverlayLook = (() => {
  const { esc } = UI;
  const NAMES = { location: 'Your spot', nav: 'Directions', crew: 'Crew', timers: 'Timers', sos: 'SOS', quantum: 'Quantum', vitals: 'Warnings', pins: 'Pinned rows', guide: 'Heading tape', flight: 'Flight', ship: 'Ship', power: 'Power', combat: 'Combat', body: 'Character', contract: 'Contract', '*': 'Every card' };
  const EDGE = { location: '#36c6ff', nav: '#ffb547', crew: '#6be3ff', timers: '#5be89a', sos: '#ff4d5e', quantum: '#b48cff', vitals: '#ff5a5a', pins: '#36c6ff', guide: '#7fd8ff', flight: '#36c6ff', ship: '#5be89a', power: '#ffd166', combat: '#ff7a5a', body: '#6be3ff', contract: '#ffb547' };
  const CORNER = { 'top-left': [0.012, 0.1], 'top-right': [0.8, 0.1], 'bottom-left': [0.012, 0.6], 'bottom-right': [0.8, 0.6] };
  let P = null, root = null, pick = '*';
  let draft = '', dragging = false; // a profile name being typed stays when the panel is drawn again

  const keyName = (k) => (k ? k.replace('Control', 'Ctrl') : 'none');
  async function load() { try { P = await App.call('game.overlayPrefs'); } catch { P = null; } }
  async function save(patch, quiet) {
    try { P = await App.call('game.overlayPrefs', patch); paint(); if (window.GameLink && GameLink.take) GameLink.take(P); if (!quiet) FX.sound('confirm'); return true; }
    catch (e) { UI.toast('Game overlay', e.message, 'error'); return false; }
  }

  function html() {
    return `<section class="panel ol-panel" style="--i:1" id="ol-panel">
      <div class="panel-title">Game Overlay Look<span class="grow"></span><span class="count" id="ol-state"></span></div>
      <div id="ol-body"><p class="hint">Loading…</p></div>
    </section>`;
  }

  // where a card sits on the little screen: its own spot, else roughly where the corner stack puts it
  function at(id) {
    const L = P.layout || {}, p = L[id];
    if (p) return [p.x, p.y, true];
    if (id === 'guide') return [0.39, 0.012, false];
    // only the cards still in the stack take a place in it; pinned rows go under the stack
    const stacked = (P.layoutIds || []).filter((k) => k !== 'guide' && k !== 'pins' && !L[k]);
    const i = id === 'pins' ? stacked.length : stacked.indexOf(id);
    const c = CORNER[P.corner] || CORNER['top-right'], down = /bottom/.test(P.corner) ? -1 : 1;
    return [c[0], c[1] + down * i * 0.07, false];
  }

  function paint() {
    const body = root && root.querySelector('#ol-body');
    if (!body || dragging) return;
    const typing = document.activeElement && document.activeElement.id === 'ol-pname' ? document.activeElement.selectionStart : null;
    if (!P) { body.innerHTML = '<p class="hint">The game overlay needs the desktop app on Windows.</p>'; return; }
    const ids = P.layoutIds || [];
    const k = { ...((P.style || {})['*'] || {}), ...(pick === '*' ? {} : (P.style || {})[pick] || {}) }, own = (P.style || {})[pick] || {};
    const prof = P.profiles || [], have = new Set(prof.map((x) => x.id));
    const ready = [['mining', 'Mining'], ['combat', 'Combat'], ['hauling', 'Hauling'], ['telemetry', 'Full telemetry']].filter(([id]) => !have.has(id));
    const scr = window.screen || { width: 1920, height: 1080 }, ratio = (scr.width || 16) / (scr.height || 9);
    root.querySelector('#ol-state').textContent = P.profile ? 'Profile: ' + ((prof.find((x) => x.id === P.profile) || {}).name || '') : prof.length ? 'Custom' : '';
    body.innerHTML = `
      <p class="hint">Drag a card to where you want it over the game. Cards you don't move stay stacked in the corner. Click a card to change its look; switch cards on and off below.</p>
      <div class="ol-screen" id="ol-screen" style="aspect-ratio:${ratio.toFixed(3)}">
        <span class="ol-screen-tag">Your game</span>
        ${ids.map((id, i) => { const [x, y, own2] = at(id); return `<div class="ol-card ${own2 ? 'moved' : ''} ${pick === id ? 'on' : ''} ${P.cards && P.cards[id] === false ? 'off' : ''}" data-olcard="${id}" style="left:${(x * 100).toFixed(2)}%;top:${(y * 100).toFixed(2)}%;--edge:${((P.style || {})[id] || {}).color || ((P.style || {})['*'] || {}).color || EDGE[id]}">${esc(NAMES[id])}</div>`; }).join('')}
      </div>
      <div class="ol-row">
        <button class="btn-ghost" data-olreset="${pick === '*' ? 'all' : pick}">${pick === '*' ? 'Put every card back in the corner' : `Put ${esc(NAMES[pick])} back in the corner`}</button>
        <label class="field ol-corner"><span class="label">Corner for the stack</span><select class="holo" id="ol-corner">${['top-right', 'top-left', 'bottom-right', 'bottom-left'].map((c) => `<option value="${c}" ${P.corner === c ? 'selected' : ''}>${c.replace('-', ' ')}</option>`).join('')}</select></label>
      </div>

      <div class="label ol-h">Cards to show <small>click one to switch it on or off</small></div>
      <div class="mn-chips ol-cards">${Object.keys(P.cards || {}).map((id) => `<button class="mn-chip nv-sm ${P.cards[id] ? 'on' : ''}" data-olshow="${id}" aria-pressed="${!!P.cards[id]}">${P.cards[id] ? '✓ ' : ''}${esc((P.cardNames || {})[id] || NAMES[id] || id)}</button>`).join('')}</div>
      <p class="hint">A card shows once the game sends something for it. SOS calls from the crew always show.</p>

      <div class="label ol-h">Look <small>${pick === '*' ? 'every card (a card’s own look wins)' : esc(NAMES[pick])}</small></div>
      <label class="field ol-pickf"><span class="label">Change the look of</span><select class="holo" id="ol-pick">${['*', ...ids].map((id) => `<option value="${id}" ${pick === id ? 'selected' : ''}>${esc(NAMES[id])}${(P.style || {})[id] ? ' •' : ''}</option>`).join('')}</select></label>
      ${pick === 'guide' ? '<p class="hint">The heading tape keeps its own look; you can still move it.</p>' : `<div class="ol-look">
        <label class="ol-col"><span>Colour</span><input type="color" id="ol-color" value="${k.color || EDGE[pick] || '#36c6ff'}"><button class="btn-ghost" data-olnocolor ${own.color || (pick === '*' && k.color) ? '' : 'hidden'}>Default</button></label>
        <label class="sl"><span>See-through</span><input type="range" id="ol-alpha" min="0.15" max="1" step="0.05" value="${k.alpha ?? 0.72}"><b>${Math.round((1 - (k.alpha ?? 0.72)) * 100)}%</b></label>
        <label class="sl"><span>Size</span><input type="range" id="ol-size" min="0.7" max="1.6" step="0.05" value="${k.size ?? 1}"><b>${Math.round((k.size ?? 1) * 100)}%</b></label>
        <label class="tog"><input type="checkbox" id="ol-compact" ${k.compact ? 'checked' : ''}><span class="track"><span class="knob"></span></span><span>Compact (no small print)</span></label>
        <button class="btn-ghost" data-olunstyle ${Object.keys(own).length ? '' : 'hidden'}>Reset this look</button>
      </div>`}

      <div class="label ol-h">Profiles <small>which cards show, where, and how they look · next profile in game: <b>${esc(keyName((P.cardKeys || {}).profile))}</b></small></div>
      <div class="mn-chips">${prof.map((x) => `<span class="ol-prof ${P.profile === x.id ? 'on' : ''}"><button class="mn-chip nv-sm ${P.profile === x.id ? 'on' : ''}" data-oluse="${esc(x.id)}" title="Use it now">${P.profile === x.id ? '✓ ' : ''}${esc(x.name)}</button><button class="ol-x" data-oldel="${esc(x.id)}" title="Delete ${esc(x.name)}">✕</button></span>`).join('') || '<span class="hint">No profiles yet.</span>'}</div>
      <div class="ol-row">
        <input class="holo" id="ol-pname" maxlength="24" placeholder="Name your own, e.g. Night raid" value="${esc(draft)}">
        <button class="btn-secondary" id="ol-psave">Save as a profile</button>
        ${ready.length ? `<span class="hint">Ready-made:</span>${ready.map(([id, n]) => `<button class="mn-chip nv-sm" data-olpreset="${id}">+ ${n}</button>`).join('')}` : ''}
        <label class="field ol-corner"><span class="label">Next profile key</span><select class="holo" id="ol-pkey">${(P.cardKeyChoices || []).map((c) => `<option value="${esc(c)}" ${(P.cardKeys || {}).profile === c ? 'selected' : ''}>${esc(keyName(c))}</option>`).join('')}</select></label>
      </div>
      <p class="hint">To make your own: switch on the cards you want above, type a name and save. Saving with the same name again updates that profile.</p>`;
    if (typing != null) { const n = body.querySelector('#ol-pname'); n.focus({ preventScroll: true }); try { n.setSelectionRange(typing, typing); } catch {} }
  }
  async function saveProfile() {
    const el = root.querySelector('#ol-pname'), name = draft.trim();
    if (!name) { UI.toast('Game overlay', 'Type a name for the profile first.', 'error'); el.focus(); return; }
    draft = '';
    if (await save({ saveProfile: name })) UI.toast('Game overlay', `Saved “${name}”.`, 'success');
    else { draft = name; paint(); }
  }

  function lookPatch(change) {
    const style = JSON.parse(JSON.stringify(P.style || {}));
    const cur = { ...(style[pick] || {}), ...change };
    for (const k of Object.keys(cur)) if (cur[k] === '' || cur[k] == null || cur[k] === false) delete cur[k];
    if (Object.keys(cur).length) style[pick] = cur; else delete style[pick];
    return { style };
  }

  function wire(el) {
    root = el; dragging = false;
    const panel = root.querySelector('#ol-panel');
    if (!panel) return;
    load().then(paint);
    let drag = null;
    panel.addEventListener('pointerdown', (e) => {
      const c = e.target.closest('[data-olcard]');
      if (!c) return;
      const box = panel.querySelector('#ol-screen').getBoundingClientRect(), r = c.getBoundingClientRect();
      dragging = true;
      drag = { el: c, id: c.dataset.olcard, box, dx: e.clientX - r.left, dy: e.clientY - r.top, moved: false };
      c.setPointerCapture(e.pointerId);
    });
    panel.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const { box, el: c } = drag;
      const x = Math.min(0.97, Math.max(0, (e.clientX - drag.dx - box.left) / box.width)), y = Math.min(0.97, Math.max(0, (e.clientY - drag.dy - box.top) / box.height));
      if (!drag.moved && Math.abs(x * box.width - (c.offsetLeft)) + Math.abs(y * box.height - c.offsetTop) < 3) return;
      drag.moved = true; drag.x = x; drag.y = y;
      c.style.left = (x * 100) + '%'; c.style.top = (y * 100) + '%'; c.classList.add('moved', 'dragging');
    });
    panel.addEventListener('pointerup', () => {
      if (!drag) return;
      const d = drag; drag = null; dragging = false;
      if (d.moved) save({ layout: { ...(P.layout || {}), [d.id]: { x: d.x, y: d.y } } }, true);
      else { pick = d.id; paint(); }
    });
    panel.addEventListener('pointercancel', () => { drag = null; dragging = false; paint(); });
    panel.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'ol-pname') { e.preventDefault(); saveProfile(); } });
    panel.addEventListener('click', (e) => {
      const t = e.target.closest('button');
      if (!t) return;
      const d = t.dataset;
      if (d.olshow) save({ cards: { [d.olshow]: !(P.cards || {})[d.olshow] } });
      else if (d.olreset) { const l = { ...(P.layout || {}) }; if (d.olreset === 'all') save({ layout: {} }); else { delete l[d.olreset]; save({ layout: l }); } }
      else if ('olnocolor' in d) save(lookPatch({ color: '' }));
      else if ('olunstyle' in d) { const s = { ...(P.style || {}) }; delete s[pick]; save({ style: s }); }
      else if (d.oluse) save({ useProfile: d.oluse }).then((ok) => ok && UI.toast('Game overlay', 'Profile in use.', 'success'));
      else if (d.oldel) UI.confirm({ title: 'Delete this profile?', text: 'The overlay stays as it is now.', ok: 'Delete', danger: true }).then((ok) => ok && save({ deleteProfile: d.oldel }));
      else if (d.olpreset) save({ addPreset: d.olpreset });
      else if (t.id === 'ol-psave') saveProfile();
    });
    panel.addEventListener('input', (e) => {
      const t = e.target;
      if (t.id === 'ol-pname') draft = t.value;
      if (t.id === 'ol-alpha') t.nextElementSibling.textContent = Math.round((1 - t.value) * 100) + '%';
      if (t.id === 'ol-size') t.nextElementSibling.textContent = Math.round(t.value * 100) + '%';
    });
    panel.addEventListener('change', (e) => {
      const t = e.target;
      if (t.id === 'ol-pick') { pick = t.value; paint(); }
      else if (t.id === 'ol-color') save(lookPatch({ color: t.value }), true);
      else if (t.id === 'ol-alpha') save(lookPatch({ alpha: +t.value }), true);
      else if (t.id === 'ol-size') save(lookPatch({ size: +t.value }), true);
      else if (t.id === 'ol-compact') save(lookPatch({ compact: t.checked }), true);
      else if (t.id === 'ol-corner') save({ corner: t.value }, true);
      else if (t.id === 'ol-pkey') save({ cardKeys: { profile: t.value } });
    });
  }

  return { html, wire, reload: () => load().then(paint) };
})();
