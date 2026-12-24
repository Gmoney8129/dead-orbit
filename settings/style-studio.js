// Settings › Looks and Settings › Style Studio. Looks: ready-made ones and your own, each the theme,
// background, font, style, starship and weapons in one press, shareable as a code. The studio: every
// option of look-options.js STYLE, by section, plus fonts-and-friends elsewhere in Settings. Saved with
// prefs.set (style, looks, flow) and checked by src/logic/look/look.js.
window.StyleStudio = (() => {
  const { esc } = UI, L = window.LookOptions;
  let root = null, save = null, sec = 'panels';
  const level = () => LookOptions.levelOf(App.S.me), donor = () => level() > 0; // 0 everyone, 1 donated, 2 Super Donor
  const style = () => App.S.prefs.style || {};
  // Something locked was clicked: who it is for (n: 1 donors, 2 Super Donors) and how to get it
  const say = (what, n = 1) => UI.toast(`${what} is for ${n === 2 ? 'Super Donors' : 'donors'}`, App.S.me.role === 'Administrator' ? `Turn it on for yourself or anyone who donated: Crew Roster, Rank & permissions, ${n === 2 ? 'Super Donor' : 'Donor'}.` : `${n === 2 ? 'Super Donors have the donor extras and more. ' : ''}Donate, then tell an Administrator. They turn it on for you on the Crew Roster.`, 'info', null, 9000);

  // ---------- Looks ----------
  const lookOf = (l) => ({ theme: 'Dark', scene: 'stars', font: 'scifi', style: {}, ...l });
  function lookCard(l, mine) {
    const th = l.own ? null : L.THEMES[l.theme] ? l.theme : 'Dark', lock = (+l.donor || 0) > level(), now = isOn(l);
    const sc = (L.SCENES.find((s) => s[0] === l.scene) || L.SCENES[0])[1];
    return `<div class="look-card ${lock ? 'locked' : ''} ${l.donor ? 'donor' : ''} ${now ? 'on' : ''}" title="${esc(mine ? 'Your own look' : l.note)}">
      <button type="button" class="look-go" data-${mine ? 'mylook' : 'look'}="${esc(l.name)}">${th ? Themes.preview(th) : `<span class="theme-prev" style="background:${l.own.bg}"><i style="background:${l.own.panel};border:1px solid ${l.own.accent}"></i><i style="background:${l.own.panel};border:1px solid ${l.own.accent}"></i><i style="background:${l.own.panel};border:1px solid ${l.own.accent}"></i></span>`}
        <b>${lock ? '🔒 ' : ''}${L.mark(+l.donor)}${esc(l.name)}</b><small>${esc(mine ? `${l.theme} · ${sc}` : l.note)}</small></button>
      ${mine ? `<span class="tc-acts"><button type="button" class="btn-ghost" data-lookshare="${esc(l.name)}" title="Copy a code to share it">⧉</button><button type="button" class="btn-ghost" data-lookdel="${esc(l.name)}" title="Delete it">✕</button></span>` : ''}</div>`;
  }
  const isOn = (l) => { const p = App.S.prefs, k = lookOf(l); return (p.theme || 'Dark') === k.theme && (p.scene || 'stars') === k.scene && (p.font || 'scifi') === k.font && JSON.stringify(Object.entries(L.cleanStyle(p.style)).sort()) === JSON.stringify(Object.entries(L.cleanStyle(k.style)).sort()); };
  function looksHtml(p) {
    return `<section class="panel looks-panel" style="--i:0">
      <div class="panel-title">Looks<span class="grow"></span><span class="count">one press changes everything</span></div>
      <div class="look-grid">${L.LOOKS.map((l) => lookCard(l)).join('')}</div>
      <div class="label ship-pick-h">Your looks <small>theme, background, font, style and starship together</small></div>
      ${(p.looks || []).length ? `<div class="look-grid">${p.looks.map((l) => lookCard(l, true)).join('')}</div>` : '<p class="hint">Set things up the way you like, then save it here.</p>'}
      <div class="accent-row"><input class="holo look-name" id="look-name" maxlength="24" placeholder="Name this look"><button class="btn-secondary" data-looksave>Save my look</button><button class="btn-secondary" data-lookrandom title="A random theme, background and style">🎲 Surprise me</button></div>
      <div class="accent-row te-import"><span class="label">Got a look code?</span><input class="holo" id="look-code" placeholder="Paste DORB-LOOK:… from a crew mate"><button class="btn-secondary" data-lookimport>Add it</button></div>
    </section>`;
  }
  function current(name) {
    const p = App.S.prefs, own = (p.customThemes || []).find((t) => t.name === p.theme);
    return { name, theme: p.theme || 'Dark', scene: p.scene === 'picture' ? 'stars' : p.scene || 'stars', font: p.font || 'scifi', style: { ...style() }, ...(own ? { own } : {}), ...(p.accent ? { accent: p.accent } : {}), ...(p.opacity == null ? {} : { opacity: p.opacity }), ...(p.stars == null ? {} : { stars: p.stars }), ...(p.glow === false ? { glow: false } : {}), ...(p.theme === 'My Flow' && p.flow ? { flow: p.flow } : {}), shipModel: p.shipModel || 'fighter', shipPaint: p.shipPaint || { scheme: 'factory' }, weapon: p.weapon || {} };
  }
  // btoa takes Latin letters only: UTF-8 first
  const code = (l) => 'DORB-LOOK:' + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(l))));
  function readCode(s) { const m = /DORB-LOOK:([A-Za-z0-9+/=]{10,8000})/.exec(String(s || '')); if (!m) return null; try { const l = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0)))); return l && typeof l === 'object' && l.name ? l : null; } catch { return null; } }
  async function use(l) {
    let k = lookOf(l); const had = L.undonor(k, level()), lost = JSON.stringify(had) !== JSON.stringify(k); k = had;
    const p = App.S.prefs, keepShuffle = style().shuffle, brand = style().brand, patch = { theme: k.theme, scene: k.scene, font: k.font, style: { ...k.style, ...(brand && !k.style.brand ? { brand } : {}) }, accent: k.accent || '', opacity: k.opacity ?? null, stars: k.stars ?? 1, glow: k.glow !== false };
    if (keepShuffle) delete patch.style.shuffle; // picking a look stops the theme changing by itself
    if (k.own) { const rest = (p.customThemes || []).filter((t) => t.name !== k.own.name); if (rest.length >= 12) return UI.toast('Looks', 'It needs room for its theme: you have 12 of your own already. Delete one first.', 'error'); patch.customThemes = [...rest, k.own]; patch.theme = k.own.name; }
    if (k.flow) patch.flow = k.flow; if (k.shipModel) patch.shipModel = k.shipModel; if (k.shipPaint) patch.shipPaint = k.shipPaint; if (k.weapon) patch.weapon = k.weapon;
    await save(patch); Views.settings.render(root); FX.sound('confirm');
    if (lost) UI.toast(l.name, 'It has some donor extras in it: you got the rest.', 'info');
  }
  function random() {
    const pick = (a) => a[Math.floor(Math.random() * a.length)], ok = (x) => (x[2] || 0) <= level(), names = Themes.names().filter((n) => n !== 'My Flow' && L.needs('theme', n) <= level());
    const st = {}; for (const s of L.STYLE) { if (s.t || ['shuffle', 'rail', 'foes', 'foeHp', 'killText', 'clickSnd', 'ink', 'weight'].includes(s.id)) continue; if (Math.random() < 0.5) st[s.id] = pick(s.opts.filter(ok))[0]; }
    return { name: 'Surprise', theme: pick(names), scene: pick(L.SCENES.filter((s) => ok(s) && s[0] !== 'picture'))[0], font: App.S.prefs.font || 'scifi', style: st };
  }

  // ---------- Style Studio ----------
  function row(s) {
    const st = style(), v = L.val(st, s.id);
    if (s.t === 'range') return `<div class="sty-row"><span class="sp-lab">${esc(s.name)}</span><label class="sl sty-sl"><input type="range" data-styr="${s.id}" min="${s.min}" max="${s.max}" step="${s.step}" value="${v}"><b>${v}${s.unit || ''}</b></label></div>`;
    if (s.t === 'color') return `<div class="sty-row"><span class="sp-lab">${esc(s.name)}</span><div class="mn-chips"><button type="button" class="mn-chip nv-sm ${v ? '' : 'on'}" data-sty="${s.id}" data-v="">Theme colour</button><label class="mn-chip nv-sm ${v ? 'on' : ''}" title="Any colour">Custom <input type="color" data-styc="${s.id}" value="${v || '#39d0ff'}"></label></div></div>`;
    if (s.t === 'text') return `<div class="sty-row"><span class="sp-lab">${esc(s.name)}</span><input class="holo sty-text" data-styt="${s.id}" maxlength="${s.max}" value="${esc(v)}" placeholder="${esc(s.ph || '')}"></div>`;
    return `<div class="sty-row" data-row="${s.id}"><span class="sp-lab">${esc(s.name)}</span><div class="mn-chips">${s.opts.map(([k, n, d]) => { const lock = (d || 0) > level(); return `<button type="button" data-needs="${d || 0}" class="mn-chip nv-sm ${v === k ? 'on' : ''} ${d ? 'donor' : ''} ${lock ? 'locked' : ''}" data-sty="${s.id}" data-v="${k}" aria-pressed="${v === k}" title="${d === 2 ? 'For Super Donors' : d ? 'For people who donated' : ''}">${lock ? '🔒 ' : ''}${L.mark(d)}${esc(n)}</button>`; }).join('')}</div></div>`;
  }
  const shown = () => L.STYLE.filter((s) => s.sec === sec && !(s.id === 'rail' && innerWidth <= 760));
  function studioHtml() {
    const n = Object.keys(style()).length, web = App.S.boot.platform === 'web';
    return `<section class="panel studio-panel" id="studio" style="--i:0">
      <div class="panel-title">Style Studio<span class="grow"></span><span class="count" id="sty-n">${n ? `${n} changed` : ''}</span></div>
      <p class="hint">Mix your own look: you see it as you press. ♥ is for people who donated, ★ for Super Donors.</p>
      <div class="scene-pick sty-tabs">${L.SECTIONS.filter(([k]) => !(web && k === 'ship' && !matchMedia('(pointer: fine)').matches)).map(([k, t]) => `<button type="button" data-stysec="${k}" class="${k === sec ? 'on' : ''}">${esc(t)}</button>`).join('')}</div>
      <div id="sty-body">${shown().map(row).join('')}</div>
      <div class="console-actions"><button class="btn-ghost" data-styreset="sec">Reset this page</button><button class="btn-ghost" data-styreset="all">Reset all styles</button></div>
    </section>`;
  }
  function repaint() {
    const b = root && root.querySelector('#sty-body'); if (!b) return;
    b.innerHTML = shown().map(row).join('');
    const n = Object.keys(style()).length; root.querySelector('#sty-n').textContent = n ? `${n} changed` : '';
    root.querySelectorAll('.sty-tabs [data-stysec]').forEach((x) => x.classList.toggle('on', x.dataset.stysec === sec));
  }
  async function set(id, v) { const st = { ...style() }; if (v === '' || v == null) delete st[id]; else st[id] = v; await save({ style: st }); }
  // what a choice does right now, where you can hear or see it
  function demo(id, b) {
    const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (id === 'click') FX.clickFx(x, y); else if (id === 'clickSnd') FX.sound('click'); else if (id === 'pew') FX.sound('laser');
    else if (id === 'enter') root.querySelectorAll('.panel').forEach((p) => { p.style.animation = 'none'; void p.offsetWidth; p.style.animation = ''; });
  }

  // ---------- My Flow: a donor's own moving colours ----------
  function flowHtml(p) {
    if (p.theme !== 'My Flow' || !donor()) return '';
    const f = L.cleanFlow(p.flow);
    return `<div class="te-box" id="flow-box"><div class="te-row"><span class="label">My Flow: your colours, moving</span></div>
      <div class="te-row">${f.colors.map((c, i) => `<label class="te-col"><span>${i + 1}</span><input type="color" data-flow="${i}" value="${c}">${f.colors.length > 2 ? `<button type="button" class="ol-x" data-flowdel="${i}" title="Take it out">✕</button>` : ''}</label>`).join('')}
        ${f.colors.length < 6 ? '<button type="button" class="btn-ghost" data-flowadd>+ Colour</button>' : ''}
        <label class="sl te-sl"><span>One round</span><input type="range" id="flow-lap" min="6" max="60" step="1" value="${f.lap}"><b>${f.lap} s</b></label></div></div>`;
  }
  const flowNow = () => L.cleanFlow(App.S.prefs.flow);

  function wire(el, savePrefs) {
    root = el; save = savePrefs;
    const box = el.querySelector('.console') || el;
    box.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const d = b.dataset, p = App.S.prefs;
      if (d.look) { const l = L.LOOKS.find((x) => x.name === d.look); if ((+l.donor || 0) > level()) return say(`“${l.name}”`, +l.donor); await use(l); }
      else if (d.mylook) { const l = (p.looks || []).find((x) => x.name === d.mylook); if (l) await use(l); }
      else if ('looksave' in d) {
        const name = root.querySelector('#look-name').value.replace(/\s+/g, ' ').trim(); if (!name) return UI.toast('Looks', 'Give it a name first.', 'error');
        const same = (l) => l.name.toLowerCase() === name.toLowerCase(), had = (p.looks || []).some(same); if (!had && (p.looks || []).length >= 12) return UI.toast('Looks', 'Up to 12 looks of your own: delete one first.', 'error');
        await save({ looks: [...(p.looks || []).filter((l) => !same(l)), current(name)] }); Views.settings.render(root); UI.toast('Look saved', `“${name}” ${had ? 'is updated' : 'is under Your looks'}. Share it with ⧉.`, 'success');
      } else if (d.lookshare) { const l = (p.looks || []).find((x) => x.name === d.lookshare); if (l) try { await navigator.clipboard.writeText(code(l)); UI.toast('Look code copied', `Paste it to the crew: they add “${l.name}” in Settings › Got a look code?`, 'success'); } catch { UI.toast('Look code', code(l)); } }
      else if (d.lookdel) { if (!(await UI.confirm({ title: 'Delete look', text: `Delete your look “${d.lookdel}”?`, ok: 'Delete', danger: true }))) return; await save({ looks: (p.looks || []).filter((l) => l.name !== d.lookdel) }); Views.settings.render(root); }
      else if ('lookimport' in d) {
        const l = readCode(root.querySelector('#look-code').value); if (!l) return UI.toast('Look code', 'That isn’t a Dead Orbit look code (it starts DORB-LOOK:).', 'error');
        const rest = (p.looks || []).filter((x) => x.name !== l.name); if (rest.length >= 12) return UI.toast('Looks', 'Up to 12 looks of your own: delete one first.', 'error');
        await save({ looks: [...rest, l] }); const got = (App.S.prefs.looks || []).slice(-1)[0]; if (got) await use(got);
      } else if ('lookrandom' in d) await use(random());
      else if (d.stysec) { sec = d.stysec; repaint(); }
      else if (d.sty) {
        if (b.classList.contains('locked')) return say(b.textContent.replace(/[🔒♥★]/gu, '').trim(), +b.dataset.needs);
        await set(d.sty, d.v); repaint(); const nb = root.querySelector(`[data-sty="${d.sty}"][data-v="${d.v}"]`); if (nb) demo(d.sty, nb);
      } else if (d.styreset) { const st = d.styreset === 'all' ? {} : Object.fromEntries(Object.entries(style()).filter(([k]) => !L.STYLE.some((s) => s.id === k && s.sec === sec))); await save({ style: st }); repaint(); }
      else if ('flowadd' in d) { const f = flowNow(); await save({ flow: { ...f, colors: [...f.colors, '#ffcf4a'] } }); Views.settings.render(root); }
      else if (d.flowdel) { e.preventDefault(); const f = flowNow(); await save({ flow: { ...f, colors: f.colors.filter((_, i) => i !== +d.flowdel) } }); Views.settings.render(root); }
    });
    box.addEventListener('input', (e) => {
      const t = e.target;
      if (t.dataset.styr) { const s = L.STYLE.find((x) => x.id === t.dataset.styr); t.nextElementSibling.textContent = t.value + (s.unit || ''); App.applyStyle({ ...style(), [s.id]: +t.value }); }
      else if (t.id === 'flow-lap') t.nextElementSibling.textContent = t.value + ' s';
    });
    box.addEventListener('change', async (e) => {
      const t = e.target;
      if (t.dataset.styr) { await set(t.dataset.styr, +t.value); repaint(); }
      else if (t.dataset.styc) { await set(t.dataset.styc, t.value); repaint(); }
      else if (t.dataset.styt) await set(t.dataset.styt, t.value.trim());
      else if (t.dataset.flow) { const f = flowNow(); f.colors[+t.dataset.flow] = t.value; await save({ flow: f }); }
      else if (t.id === 'flow-lap') await save({ flow: { ...flowNow(), lap: +t.value } });
    });
  }
  return { say, looksHtml, studioHtml, flowHtml, wire, code, readCode, current };
})();
