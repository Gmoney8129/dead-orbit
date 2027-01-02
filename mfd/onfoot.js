// The On foot page (window.MfdFoot): how you are, the suit you're wearing as a hologram with what's hurt
// on it, what you carry, and the buttons for your hands and gestures. The readings are the game's
// telemetry; what you wear and carry and your injuries come from Game.log (src/core/gear.js).
window.MfdFoot = (() => {
  'use strict';
  const WORN = [['helmet', 'Helmet'], ['core', 'Core'], ['arms', 'Arms'], ['legs', 'Legs'], ['suit', 'Undersuit'], ['pack', 'Backpack']];
  const CARRY = [['gun1', 'Primary', 'gun_one'], ['gun2', 'Secondary', 'gun_two'], ['side', 'Sidearm', 'gun_side'], ['tool1', 'Tool', ''], ['tool2', 'Tool', '']];
  const COUNTS = [['medpens', 'MedPens'], ['oxypens', 'OxyPens'], ['grenades', 'Grenades'], ['mags', 'Magazines']];
  const PARTS = [['head', 'Head'], ['torso', 'Torso'], ['armL', 'Left arm'], ['armR', 'Right arm'], ['legL', 'Left leg'], ['legR', 'Right leg']];
  const TIER = { 1: 'Severe', 2: 'Moderate', 3: 'Minor' };
  const PLAIN = 'rsi_odyssey_undersuit_01_01_01'; // the shape shown until the log says what you wear
  const KEYS = ['helmet', 'flashlight', 'holster', 'meds', 'inventory', 'mobiglas', 'starmap', 'visor'];
  const isEmote = (id) => /^emo_/.test(id);

  // api: what mfd.js lends: esc, pct, n0, gauge, words, time, tile, kb, colors, note, key, redraw, logRows, btns(), treated(part, at), post(path, body)
  function create(api) {
    const { esc, pct, n0, gauge, tile } = api;
    // injuries the person has tapped away, by where and when: the game never says one was treated
    let gone = []; try { gone = JSON.parse(localStorage.getItem('mfd.treated') || '[]'); } catch {}
    const id = (k, h) => k + '@' + h.at;
    const hurtOf = (g) => Object.fromEntries(Object.entries((g && g.hurt) || {}).filter(([k, h]) => !gone.includes(id(k, h))));
    function treated(k, g) {
      const h = g && g.hurt[k]; if (!h) return;
      gone = [...gone.filter((x) => x !== id(k, h)), id(k, h)].slice(-40);
      try { localStorage.setItem('mfd.treated', JSON.stringify(gone)); } catch {}
      tell(k, h); api.redraw();
    }
    // Dead Orbit itself has to know, so the crew and your other screens see it treated too
    const told = new Set();
    function tell(k, h) { if (api.treated && !told.has(id(k, h))) { told.add(id(k, h)); api.treated(k, h.at); } }
    function sync(g) { for (const [k, h] of Object.entries((g && g.hurt) || {})) if (gone.includes(id(k, h))) tell(k, h); } // tapped away before the app knew

    // ---- the hologram: the shapes come one by one from the game files on Dead Orbit's PC
    const shapes = new Map(), views = {}; // class -> shape, null (none) or a promise; place on the page -> its view
    function shapeOf(cls) {
      if (!shapes.has(cls)) {
        const p = fetch(`suit-model?k=${encodeURIComponent(api.key)}&cls=${encodeURIComponent(cls)}`).then((r) => (r.status === 200 ? r.arrayBuffer() : null))
          .then((b) => { shapes.set(cls, b ? Suit3D.unpack(b) : null); api.redraw(); }).catch(() => { shapes.set(cls, null); setTimeout(() => shapes.delete(cls), 30000); });
        shapes.set(cls, p);
      }
      const s = shapes.get(cls);
      return s && s.pos ? s : null;
    }
    const canDraw = () => !!(window.Suit3D && window.Holo3D && views.off !== true);
    // the real look of the pieces (paint3d.js), over the hologram once it is here: the painted shape, its materials, their pictures
    const looks = new Map(), ask = (refs, max) => api.post('suit-pics', { refs, max });
    const lookOf = (cls) => { if (!looks.has(cls)) looks.set(cls, fetch(`suit-look?k=${encodeURIComponent(api.key)}&cls=${encodeURIComponent(cls)}`).then((r) => (r.status === 200 ? r.arrayBuffer() : null)).then((b) => { if (!b) return null; const n = new DataView(b).getUint32(0, true); return { mats: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), shape: Paint3D.unpack(b.slice(4 + n)) }; }).catch(() => null)); return looks.get(cls); };
    async function paint(w) {
      const { v } = w, coat = v.paint(); if (!coat) return;
      const fine = [];
      for (const [k, { cls }] of Object.entries(w.on)) {
        if (v.dressed(k) === cls) continue;
        const r = await lookOf(cls); if (!r) continue;
        const now = () => w.on[k] && w.on[k].cls === cls && coat === v.paint();
        if (!now() || !await Paint3D.fetch(coat, [r.mats], ask, now, Paint3D.FIRST) || !now()) continue;
        v.dress(k, cls, r.shape, r.mats); fine.push(r.mats);
      }
      if (fine.length) await Paint3D.fetch(coat, fine, ask, () => coat === v.paint(), 512, () => v.wake());
      if (looks.size > 40) for (const c of [...looks.keys()].slice(0, 20)) looks.delete(c);
    }
    function show(root, where, g, real = false) {
      const at = root.querySelector('.gl-suit');
      if (!at || !canDraw()) return;
      const worn = {}, items = (g && g.items) || {};
      for (const [k] of WORN) { const c = items[k] ? items[k].m && items[k].c : k === 'suit' ? PLAIN : ''; const s = c && shapeOf(c); if (s) worn[k] = { cls: c, shape: s }; }
      if (!worn.helmet && !(items.helmet && items.helmet.m)) { const s = shapeOf('head'); if (s) worn.head = { cls: 'head', shape: s }; } // no helmet on: a plain head
      if (!worn.suit && shapes.get(PLAIN) === null) { at.classList.add('none'); return; } // no game files on that PC
      let w = views[where];
      if (!w) {
        const c = document.createElement('canvas'); let v = null;
        try { v = Suit3D.create(c); } catch (e) { console.warn('suit hologram: ' + e.message); }
        if (!v) { views.off = true; return; }
        w = views[where] = { c, v }; c.addEventListener('paint-gone', () => { views[where].key = ''; api.redraw(); });
      }
      if (w.c.parentNode !== at) at.replaceChildren(w.c);
      w.v.wear(worn); w.v.set({ hurt: hurtOf(g), colors: api.colors() });
      if (real && window.Paint3D) {
        w.on = worn; const key = Object.entries(worn).map(([k, x]) => k + x.cls).join();
        if (w.key !== key) { w.key = key; w.job = (w.job || Promise.resolve()).then(() => paint(w)).catch((e) => console.warn('suit paint: ' + e.message)); } // one at a time
      }
    }

    // ---- the parts of the page
    const ring = (name, f, text, sub = '') => {
      const C = 2 * Math.PI * 26, on = f == null ? 0 : Math.max(0, Math.min(1, f));
      return `<div class="fring ${f == null ? '' : f < 0.15 ? 'bad' : f < 0.35 ? 'warn' : ''}"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26"/><circle class="f" cx="32" cy="32" r="26" stroke-dasharray="${(C * on).toFixed(1)} ${C.toFixed(1)}"/></svg><b>${text}</b><span>${name}</span>${sub ? `<small>${sub}</small>` : ''}</div>`;
    };
    function body(a) {
      const vi = (a && a.vitals) || {}, f = (k) => gauge(vi[k]);
      return `<div class="frings">${ring('Health', f('health'), pct(f('health')))}${ring('Oxygen', f('oxygen'), pct(f('oxygen')))}${ring('Food', f('hunger'), pct(f('hunger')))}${ring('Water', f('thirst'), pct(f('thirst')))}</div>`;
    }
    const kv = (k, v, cls = '') => `<div class="kv"><span>${k}</span><b class="${cls}">${v}</b></div>`;
    function around(a) {
      const vi = (a && a.vitals) || {}, en = (a && a.environment) || {}, st = (a && a.state) || {}, loc = st.location || {}, h = loc.hierarchy || [], t = vi.body_temperature && vi.body_temperature.current;
      return kv('Heart rate', vi.heart_rate ? n0(vi.heart_rate) + ' bpm' : '—', vi.heart_rate > 150 ? 'warn' : '') +
        kv('Body', t ? t.toFixed(1) + ' °C' : '—', t && (t < 35 || t > 39.5) ? 'bad' : '') +
        kv('Outside', en.temperature == null ? '—' : en.temperature < -273 ? 'Vacuum' : Math.round(en.temperature) + ' °C') +
        kv('Air', a && a.environment ? (en.breathable ? 'Breathable' : 'Not breathable') : '—', a && a.environment && !en.breathable ? 'warn' : 'ok') +
        kv('Gravity', vi.gravity == null ? '—' : vi.gravity.toFixed(2) + ' g') + kv('Pressure', vi.pressure == null ? '—' : vi.pressure.toFixed(2) + ' atm') +
        (en.radiation ? kv('Radiation', en.radiation.toFixed(2), 'bad') : '') + (vi.intoxication ? kv('Intoxication', n0(vi.intoxication), 'warn') : '') +
        kv('Where', esc(h.length ? h.slice(-2).map((x) => x.name || x.id).join(' › ') : '—')) +
        kv('Zone', loc.armistice ? 'Armistice' : loc.jurisdiction ? esc(loc.jurisdiction.name || '') || 'Open' : '—', loc.armistice ? 'ok' : '') +
        kv('aUEC', st.uec != null ? n0(st.uec) : '—') + (st.crime_stat ? kv('Crime stat', st.crime_stat, 'bad') : '');
    }
    function injuries(g, theirs) { // theirs: someone else's, so no button and no keys
      const list = Object.entries(hurtOf(g)).sort((x, y) => x[1].tier - y[1].tier);
      if (!list.length) return '<div class="none">No injuries.</div>';
      return list.map(([k, h]) => `<div class="fhurt t${h.tier}"><i></i><div><b>${(PARTS.find((p) => p[0] === k) || [k, k])[1]}</b><span>${TIER[h.tier]} · needs a tier ${h.tier}${h.tier > 1 ? ' or better' : ''} medical bed</span></div>${theirs ? '' : `<button type="button" data-treated="${k}" title="The game doesn't say when an injury is treated: tap once it is">Treated</button>`}</div>`).join('');
    }
    const drawn = (x) => (x && x.drawn ? '<em>in hand</em>' : '');
    function carried(g, theirs) {
      const it = (g && g.items) || {}, key = (id, on) => { const b = !theirs && id && on && (api.btns() || []).find((x) => x.id === id); return b && !b.problem ? `<button type="button" class="fdraw" data-key="${id}">${esc(b.keyLabel)}</button>` : ''; };
      let h = CARRY.filter(([k], i) => it[k] || i < 3).map(([k, name, btn]) => `<div class="fitem ${it[k] ? '' : 'nil'}"><span>${name}</span><b>${it[k] ? esc(it[k].n) : 'None'}${drawn(it[k])}</b>${key(btn, it[k])}</div>`).join('');
      for (const k of ['hand', 'off']) if (it[k]) h += `<div class="fitem"><span>${k === 'hand' ? 'In hand' : 'Left hand'}</span><b>${esc(it[k].n)}</b></div>`;
      const c = (g && g.counts) || {};
      return h + `<div class="fcounts">${COUNTS.map(([k, name]) => `<span class="${c[k] ? '' : 'nil'}"><b>${c[k] || 0}</b>${name}</span>`).join('')}</div>`;
    }
    const wear = (g) => { const it = (g && g.items) || {}; return WORN.map(([k, name]) => `<div class="fitem ${it[k] ? '' : 'nil'}"><span>${name}</span><b>${it[k] ? esc(it[k].n) : k === 'helmet' && it.hook ? 'Off, on your belt' : 'None'}</b></div>`).join(''); };
    function contract(a) {
      const c = a && a.state && a.state.contract && a.state.contract.details;
      if (!c) return '<div class="none">Track a contract in mobiGlas to see it here.</div>';
      const left = c.ends_at ? (c.ends_at - Date.now()) / 1000 : 0;
      return `<b class="fc-t">${esc(c.title || 'Contract')}</b><div class="sub">${esc(c.objective && c.objective.text || '')}</div>` + kv('From', esc(c.giver || '—')) + kv('Steps', `${c.done || 0} / ${c.total || 0}`) + (left > 0 ? kv('Time left', api.time(left)) : '');
    }
    function gestures() {
      const all = (api.btns() || []).filter((b) => isEmote(b.id)), ok = all.filter((b) => !b.problem);
      if (!all.length) return '<div class="none">Switch the buttons on in Dead Orbit: Settings › Game link › Buttons.</div>';
      return `<div class="femos">${ok.map((b) => `<button type="button" data-key="${b.id}"><b>${esc(b.label)}</b><small>${esc(b.keyLabel)}</small></button>`).join('')}</div>` +
        (ok.length < all.length ? `<div class="none">${all.length - ok.length} more (${esc(all.filter((b) => b.problem).slice(0, 4).map((b) => b.label.toLowerCase()).join(', '))}…) have no key in Star Citizen. Give one a key in Options › Keybindings › Emotes and it shows here.</div>` : '');
    }
    // can you breathe here: the game's own reading; louder when your helmet is off in bad air
    function air(a, g) {
      if (!a || !a.environment) return '';
      const ok = !!a.environment.breathable, off = !ok && g && g.items && g.items.hook && !g.items.helmet;
      return `<div class="fair ${ok ? 'ok' : 'bad'} ${off ? 'blink' : ''}"><small>Air</small><b>${ok ? 'Breathable' : 'Not breathable'}</b>${ok ? '' : `<span>${off ? 'Put your helmet on!' : 'Keep your helmet on'}</span>`}</div>`;
    }
    const stage = (g, a) => {
      const hurt = hurtOf(g), bad = Object.keys(hurt).length;
      return `<div class="fstage"><div class="gl gl-suit"></div><div class="fnosuit">The hologram needs Star Citizen's files on the PC that runs Dead Orbit.</div>
        <div class="ftag ${bad ? 'bad' : ''}">${bad ? `${bad} ${bad === 1 ? 'injury' : 'injuries'}` : 'No injuries'}</div>${air(a, g)}${g && Object.keys(g.items).length ? '' : '<div class="fhint">What you wear shows here once you are in the game.</div>'}<i class="credit">Suit shape from your game files · © Cloud Imperium</i></div>`;
    };
    // d: { a: the actor's readings, gear, live: the game is connected }
    function html(d) {
      const { a, gear: g } = d;
      return `<div class="foot"><section class="fcol">${tile('Vitals', body(a))}${tile('Around you', around(a))}${tile('Injuries', injuries(g))}${tile('Event log', `<div class="log">${api.logRows()}</div>`, 'flog')}</section>
        <section class="fmid">${stage(g, a)}<div class="fkeys">${KEYS.map((k) => api.kb(k)).join('')}</div><div class="keynote ${api.note()[1] ? 'bad' : ''}">${esc(api.note()[0])}</div></section>
        <section class="fcol">${tile('Weapons and tools', carried(g))}${tile('Wearing', wear(g))}${tile('Contract', contract(a))}${tile('Emotes', gestures())}</section></div>`;
    }
    // for a pane of the Screens page or a card on My layout
    const parts = { suit: stage, carry: carried, wear, injuries, body, around };
    return { html, show, treated, sync, parts, hurtOf };
  }
  return { create, PARTS, WORN, CARRY };
})();
