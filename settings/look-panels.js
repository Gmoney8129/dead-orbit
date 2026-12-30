// Settings: your own themes (make, edit, share as a code, paste one in), your own background
// picture (desktop), the font, and a sound for each kind of alert. Saved with prefs.set and
// checked by src/logic/look/look.js.
window.LookPanels = (() => {
  const { esc } = UI;
  const SOUND_EVENTS = [['countdown', 'Mission countdowns'], ['sos', 'SOS calls'], ['timers', 'Refinery timers'], ['messages', 'Comms messages']];
  const SOUNDS = [['default', 'Default'], ['chirp', 'Radio chirp'], ['klaxon', 'Klaxon'], ['chime', 'Soft chime'], ['beep', 'Double beep'], ['sonar', 'Sonar'], ['bell', 'Ship’s bell'], ['rise', 'Rising'], ['fall', 'Falling'], ['pulse', 'Heartbeat'], ['warble', 'Warble'], ['off', 'Silent']];
  const { FONTS } = LookOptions;
  let root = null, savePrefs = null, editing = null;

  const blank = () => ({ name: '', accent: '#39d0ff', bg: '#05060a', panel: '#0a1e4a', alpha: 0.4, nebula: '#3a1f5d', nebula2: '', edge: '', urgent: '', text: '' });
  const code = (t) => 'DORB-THEME:' + btoa(JSON.stringify({ name: t.name, accent: t.accent, bg: t.bg, panel: t.panel, alpha: t.alpha, nebula: t.nebula, text: t.text || '', ...(t.nebula2 ? { nebula2: t.nebula2 } : {}), ...(t.edge ? { edge: t.edge } : {}), ...(t.urgent ? { urgent: t.urgent } : {}) }));
  function readCode(s) {
    const m = /DORB-THEME:([A-Za-z0-9+/=]{10,2000})/.exec(String(s || ''));
    if (!m) return null;
    try { const t = JSON.parse(atob(m[1])); return t && t.name ? t : null; } catch { return null; }
  }
  const mine = () => App.S.prefs.customThemes || [];

  // your themes, as cards in the theme grid (same radio name, so picking one works like the others)
  function themeCards(p) {
    return mine().map((t) => `<label data-g="mine" class="theme-card mine ${p.theme === t.name ? 'on' : ''}" title="Your own theme">
      <input type="radio" name="theme" value="${esc(t.name)}" ${p.theme === t.name ? 'checked' : ''}>
      ${Themes.preview(t.name)}
      <b>${esc(t.name)}</b><small class="tc-acts"><button type="button" class="btn-ghost" data-tedit="${esc(t.name)}" title="Change it">✎</button><button type="button" class="btn-ghost" data-tshare="${esc(t.name)}" title="Copy a code to share it">⧉</button><button type="button" class="btn-ghost" data-tdel="${esc(t.name)}" title="Delete it">✕</button></small>
    </label>`).join('') + `<button type="button" data-g="mine" class="theme-card make" data-tnew title="Pick your own colours"><span class="theme-prev make-prev">＋</span><b>Make your own</b><small>Your colours, shareable</small></button>`;
  }

  function editorHtml() {
    if (!editing) return '';
    const t = editing;
    const col = (k, l, d) => `<label class="te-col"><span>${l}</span><input type="color" data-te="${k}" value="${esc(t[k] || d || '#000000')}"></label>`;
    return `<div class="te-box" id="te-box">
      <div class="te-row"><label class="field"><span class="label">Name</span><input class="holo" data-te="name" maxlength="24" value="${esc(t.name)}" placeholder="e.g. Night Ops"></label></div>
      <div class="te-row">${col('accent', 'Accent')}${col('bg', 'Space')}${col('panel', 'Panels')}${col('nebula', 'Nebula')}${col('nebula2', 'Nebula 2', t.nebula || '#3a1f5d')}${col('edge', 'Borders', t.accent)}${col('urgent', 'Alerts', '#ff8a00')}<label class="te-col"><span>Text</span><input type="color" data-te="text" value="${esc(t.text || '#e8f6ff')}"></label>
        <label class="sl te-sl"><span>Panel strength</span><input type="range" data-te="alpha" min="0.1" max="0.85" step="0.05" value="${t.alpha}"><b>${Math.round(t.alpha * 100)}%</b></label></div>
      <div class="console-actions"><button class="btn-primary" data-tsave>Save theme</button><button class="btn-ghost" data-tcancel>Cancel</button><span class="hint">You see it as you change it.</span></div>
    </div>`;
  }

  function themeExtras() {
    return `<div id="te-edit">${editorHtml()}</div>
      <div class="accent-row te-import"><span class="label">Got a theme code?</span><input class="holo" id="te-code" placeholder="Paste DORB-THEME:… from a crew mate"><button class="btn-secondary" data-timport>Add it</button></div>`;
  }

  function pictureRow(p) {
    if (App.S.boot.platform === 'web') return '';
    const on = p.scene === 'picture';
    return `<div class="bgp" id="bgp" ${on ? '' : 'hidden'}>
      <div class="console-actions"><button class="btn-secondary" data-bgpick>Pick a picture…</button><button class="btn-ghost" data-bgclear>Remove my picture</button><span class="hint">A screenshot of your ship works well. Stars are drawn over it: turn Star density down for none.</span></div>
      <div class="sl-list">
        <label class="sl"><span>Blur</span><input type="range" id="bg-blur" min="0" max="20" step="1" value="${+p.bgBlur || 0}"><b>${+p.bgBlur || 0} px</b></label>
        <label class="sl"><span>Darkness</span><input type="range" id="bg-dim" min="0" max="0.9" step="0.05" value="${p.bgDim ?? 0.35}"><b>${Math.round((p.bgDim ?? 0.35) * 100)}%</b></label>
      </div></div>`;
  }

  function fontSoundPanel(p) {
    const s = p.sounds || {};
    return `<section class="panel" style="--i:1">
      <div class="panel-title">Font & Sounds</div>
      <div class="label">Font</div>
      <div class="font-pick">${FONTS.map(([id, n, d, ff]) => `<label class="font-card ${(p.font || 'scifi') === id ? 'on' : ''} f-${id}" ${ff ? `style="--ff:${esc(ff)}"` : ''}><input type="radio" name="font" value="${id}" ${(p.font || 'scifi') === id ? 'checked' : ''}><b>${n}</b><small>${d}</small></label>`).join('')}</div>
      <div class="label" style="margin-top:14px">Sound for each alert</div>
      <div class="snd-list">${SOUND_EVENTS.map(([ev, l]) => `<div class="snd-row"><span>${l}</span><select class="holo" data-snd="${ev}">${SOUNDS.map(([k, n]) => `<option value="${k}" ${(s[ev] || 'default') === k ? 'selected' : ''}>${n}</option>`).join('')}</select><button class="btn-ghost" data-sndplay="${ev}" title="Play it">▶</button></div>`).join('')}</div>
      <p class="hint">Uses the Sound volume above. Console sound cues off silences these too.</p>
      ${voiceRows(p)}
    </section>`;
  }

  // Spoken alerts (src/ui/shared/alert-voice.js)
  const VOICE_KINDS = [['flight', 'Flight warnings', 'pull up, hull, shields, oxygen, quantum exit in 10 s, arrived (needs the Game link)'], ['modes', 'SCM and NAV mode', 'when you switch between them (needs the Game link)'], ['zones', 'Armistice zones', 'when you enter and leave one'], ['needs', 'Health, food and water', 'health under 30%, food or water down to 25% (needs the Game link)'], ['injuries', 'Injuries', 'the tier and where: "Tier two injury. Left arm."'], ['missions', 'Mission countdowns', 'and ten to one in Launch mode'], ['sos', 'SOS calls', ''], ['messages', 'Crew messages', 'announcements, requests and challenges too'], ['social', 'Party and friends', 'joins, leaves and invites, friend requests, shared missions, beacons and warnings from the crew'], ['timers', 'Refinery and Executive Hangar', '']];
  const VOICE_SETS = [['Ship AI', 'Ship AI', 'm'], ['American men', 'American', 'm'], ['British men', 'British', 'm'], ['American women', 'American', 'f'], ['British women', 'British', 'f']].map(([label, accent, sex]) => [label, (x) => x[2] === accent && x[3] === sex]);
  const myVoice = () => ({ on: false, muted: false, who: 'emma', vol: 0.9, off: [], ...(App.S.prefs.voice || {}) });
  function voiceRows(p) {
    const v = { on: false, who: 'emma', vol: 0.9, off: [], ...(p.voice || {}) }, web = App.S.boot.platform === 'web', donor = LookOptions.levelOf(App.S.me) > 0;
    const tick = '<span class="box"><svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3L13 4.5"/></svg></span>';
    const key = web ? '' : ` or ${Keys.text('mute')} in game`;
    return `<div class="label" style="margin:16px 0 8px">Voice alerts</div>
      <label class="chk"><input type="checkbox" id="va-on" ${v.on ? 'checked' : ''}>${tick}Say alerts out loud</label>
      <p class="hint" style="margin:4px 0 0 28px">To mute them for a while: the speaker in the top bar${key}.</p>
      ${web ? '' : '<p class="hint" style="margin:10px 0 0">The voice below also reads the AI’s answers aloud, with alerts on or off. It is made on this computer and nothing goes online.</p>'}
      <div class="va" ${web ? `id="va" ${v.on ? '' : 'hidden'}` : ''}>
        ${VOICE_SETS.map(([label, is]) => `<div class="va-set"><span class="va-lab">${label}</span><div class="va-who">${AlertVoice.VOICES.filter(is).map(([id, n]) => `<button class="btn-ghost ${v.who === id ? 'on' : ''}" data-vawho="${id}" aria-pressed="${v.who === id}" title="Pick this voice and hear it"><b>${n}</b></button>`).join('')}</div></div>`).join('')}
        <label class="sl"><span>Voice volume</span><input type="range" id="va-vol" min="0" max="1" step="0.05" value="${v.vol}"><b>${Math.round(v.vol * 100)}%</b></label>
        ${web ? '' : `</div><div class="va" id="va" ${v.on ? '' : 'hidden'}>`}
        ${VOICE_KINDS.filter(([k]) => !web || !['flight', 'modes', 'zones', 'needs', 'social'].includes(k)).map(([k, n, d]) => `<label class="chk"><input type="checkbox" data-vakind="${k}" ${v.off.includes(k) ? '' : 'checked'}>${tick}${n}${d ? ` <small>${d}</small>` : ''}</label>`).join('')}
        ${web ? '' : `<label class="chk"${donor ? '' : ' style="opacity:.55"'}><input type="checkbox" id="va-rude" ${donor ? (v.clean ? '' : 'checked') : 'disabled'}>${tick}Swearing ♥ <small>${donor ? 'rude health, food and SCM lines; off = the friendly ones' : 'rude health, food and SCM lines, for people who donated'}</small></label>`}
      </div>`;
  }

  // Starship paint and weapons (src/ui/shared/cursor.js, listed in look-options.js). Donor ones stay locked
  // until an Administrator turns the Donor switch on.
  // [id, name, swatch colours, donor]
  const PAINTS = LookOptions.PAINTS.map(([id, n, hull, trim, d, flow]) => [id, n, id === 'factory' ? 'linear-gradient(135deg, #b9c4d2 60%, #39d0ff 60%)' : hull ? `linear-gradient(135deg, ${hull[1]} 60%, rgb(${trim}) 60%)` : flow ? `linear-gradient(135deg, ${flow.join(', ')})` : '', d]);
  const LASERS = LookOptions.LASERS, BOOMS = LookOptions.BOOMS;
  function shipHtml(p) {
    if (!window.ShipCursor || !ShipCursor.paint) return '';
    const pt = p.shipPaint || {}, w = p.weapon || {}, lv = LookOptions.levelOf(App.S.me);
    const sw = (g) => (g ? `<i style="background:${g}"></i>` : '<i class="sp-rb"></i>');
    const customLaser = /^#[0-9a-f]{6}$/i.test(w.laser || '') && !LASERS.some(([k]) => k === w.laser);
    return `<div class="label ship-pick-h">Starship paint <small>♥ is for people who donated, ★ for Super Donors</small></div>
      <div class="sp-grid">${PAINTS.map(([k, n, g, d]) => { const lock = (d || 0) > lv, on = (pt.scheme || 'factory') === k; return `<button type="button" class="sp-chip ${on ? 'on' : ''} ${lock ? 'locked' : ''} ${d ? 'donor' : ''}" data-paint="${k}" data-needs="${d || 0}" title="${esc(n)}${d === 2 ? ' · for Super Donors' : d ? ' · for people who donated' : ''}">${k === 'custom' ? `<i style="background:linear-gradient(135deg, ${esc(pt.hull || '#b9c4d2')} 60%, ${esc(pt.trim || '#39d0ff')} 60%)"></i>` : sw(g)}<span>${lock ? '🔒 ' : ''}${LookOptions.mark(d)}${esc(n)}</span></button>`; }).join('')}</div>
      ${(pt.scheme || '') === 'custom' ? `<div class="sp-custom"><label class="te-col"><span>Hull</span><input type="color" id="sp-hull" value="${esc(pt.hull || '#b9c4d2')}"></label><label class="te-col"><span>Trim</span><input type="color" id="sp-trim" value="${esc(pt.trim || '#39d0ff')}"></label></div>` : ''}
      <div class="label ship-pick-h">Weapons</div>
      <div class="sp-row"><span class="sp-lab">Laser colour</span><div class="mn-chips">${LASERS.map(([k, n, d]) => { const lock = (d || 0) > lv; return `<button type="button" class="mn-chip nv-sm ${(w.laser || '') === k ? 'on' : ''} ${lock ? 'locked' : ''}" data-laser="${k}" data-needs="${d || 0}" title="${d === 2 ? 'For Super Donors' : d ? 'For people who donated' : ''}">${k && !d ? `<i class="sp-dot" style="background:${k}"></i>` : ''}${lock ? '🔒 ' : ''}${LookOptions.mark(d)}${esc(n)}</button>`; }).join('')}<label class="mn-chip nv-sm ${customLaser ? 'on' : ''}" title="Any colour">Custom <input type="color" id="sp-laser" value="${customLaser ? esc(w.laser) : '#ff375a'}"></label></div></div>
      <div class="sp-row"><span class="sp-lab">Explosions</span><div class="mn-chips">${BOOMS.map(([k, n, d]) => { const lock = (d || 0) > lv; return `<button type="button" class="mn-chip nv-sm ${(w.boom || 'classic') === k ? 'on' : ''} ${lock ? 'locked' : ''}" data-boom="${k}" data-needs="${d || 0}" title="${d === 2 ? 'For Super Donors' : d ? 'For people who donated' : ''}">${lock ? '🔒 ' : ''}${LookOptions.mark(d)}${esc(n)}</button>`; }).join('')}<button type="button" class="btn-ghost" data-boomtest>Try it</button></div></div>`;
  }

  function paintEditor() { const el = root.querySelector('#te-edit'); if (el) el.innerHTML = editorHtml(); }
  const preview = () => { if (!editing) return; Themes.setCustom([...mine().filter((x) => x.name !== editing.was), { ...editing, name: '__preview' }]); Themes.apply('__preview', {}); };
  const restore = () => { Themes.setCustom(mine()); App.applyPrefs(); };

  function wire(el, save) {
    root = el; savePrefs = save;
    const box = el.querySelector('.console') || el; // made fresh on every render, so no doubled listeners
    box.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if ('tnew' in d) { editing = { ...blank(), was: '' }; paintEditor(); preview(); root.querySelector('#te-box').scrollIntoView({ block: 'nearest' }); }
      else if (d.tedit) { e.preventDefault(); const t = mine().find((x) => x.name === d.tedit); if (t) { editing = { ...blank(), ...t, was: t.name }; paintEditor(); preview(); } }
      else if (d.tshare) { e.preventDefault(); const t = mine().find((x) => x.name === d.tshare); if (t) { try { await navigator.clipboard.writeText(code(t)); UI.toast('Theme code copied', `Paste it to the crew: they add “${t.name}” in Settings › Got a theme code?`, 'success'); } catch { UI.toast('Theme code', code(t)); } } }
      else if (d.tdel) {
        e.preventDefault();
        if (!(await UI.confirm({ title: 'Delete theme', text: `Delete your theme “${d.tdel}”?`, ok: 'Delete', danger: true }))) return;
        const list = mine().filter((x) => x.name !== d.tdel);
        await save({ customThemes: list, ...(App.S.prefs.theme === d.tdel ? { theme: 'Dark' } : {}) });
        Views.settings.render(root);
      } else if ('tcancel' in d) { editing = null; paintEditor(); restore(); }
      else if ('tsave' in d) {
        const t = { ...editing }; const was = t.was; delete t.was;
        t.name = String(t.name || '').replace(/\s+/g, ' ').trim();
        if (!/^[A-Za-z0-9][A-Za-z0-9 ]{0,23}$/.test(t.name)) return UI.toast('Theme', 'Give it a name: letters, numbers and spaces, up to 24.', 'error');
        if (Themes.LIST[t.name] || mine().some((x) => x.name.toLowerCase() === t.name.toLowerCase() && x.name !== was)) return UI.toast('Theme', 'That name is taken: pick another.', 'error');
        if (!was && mine().length >= 12) return UI.toast('Theme', 'Up to 12 of your own themes: delete one first.', 'error');
        const list = was ? mine().map((x) => (x.name === was ? t : x)) : [...mine(), t];
        editing = null;
        await save({ customThemes: list, theme: t.name });
        Views.settings.render(root);
        UI.toast('Theme saved', `“${t.name}” is on. Share it with ⧉ on its card.`, 'success');
      } else if ('timport' in d) {
        const t = readCode(root.querySelector('#te-code').value);
        if (!t) return UI.toast('Theme code', 'That isn’t a Dead Orbit theme code (it starts DORB-THEME:).', 'error');
        if (Themes.LIST[t.name]) t.name = t.name + ' 2';
        const list = [...mine().filter((x) => x.name !== t.name), t];
        if (list.length > 12) return UI.toast('Theme', 'Up to 12 of your own themes: delete one first.', 'error');
        await save({ customThemes: list, theme: t.name });
        Views.settings.render(root);
        UI.toast('Theme added', `“${t.name}” is on.`, 'success');
      } else if ('bgpick' in d) {
        try {
          const pic = await App.call('app.pickBackground');
          if (!pic) return;
          App.setPicture(pic);
          await save({ scene: 'picture' });
        } catch (er) { UI.toast('Background', er.message, 'error'); }
      } else if ('bgclear' in d) {
        await App.call('app.clearBackground').catch(() => {});
        App.setPicture(null);
        await save({ scene: 'stars' });
        Views.settings.render(root);
      } else if (d.paint) {
        if (b.classList.contains('locked')) return StyleStudio.say('That paint', +b.dataset.needs);
        const cur = App.S.prefs.shipPaint || {};
        await save({ shipPaint: d.paint === 'custom' ? { scheme: 'custom', hull: cur.hull || '#b9c4d2', trim: cur.trim || '#39d0ff' } : { scheme: d.paint } });
        Views.settings.render(root);
      } else if (d.laser != null) {
        if (b.classList.contains('locked')) return StyleStudio.say('That laser', +b.dataset.needs);
        await save({ weapon: { ...(App.S.prefs.weapon || {}), laser: d.laser } });
        Views.settings.render(root);
      } else if (d.boom) {
        if (b.classList.contains('locked')) return StyleStudio.say('That explosion', +b.dataset.needs);
        await save({ weapon: { ...(App.S.prefs.weapon || {}), boom: d.boom } });
        Views.settings.render(root);
        if (window.ShipCursor && ShipCursor.on) ShipCursor.boomTest(innerWidth / 2, innerHeight / 2);
      } else if ('boomtest' in d) { if (window.ShipCursor && ShipCursor.on) ShipCursor.boomTest(innerWidth / 2, innerHeight / 2); else UI.toast('Explosions', 'Turn the starship cursor on to see it.', 'info'); }
      else if (d.vawho) {
        await save({ voice: { ...myVoice(), who: d.vawho } });
        root.querySelectorAll('[data-vawho]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
        AlertVoice.set({ who: d.vawho }); AlertVoice.say('test', { force: true });
      } else if (d.sndplay) { const v = root.querySelector(`[data-snd="${d.sndplay}"]`).value; const was = { ...(App.S.prefs.sounds || {}) }; FX.setCues({ ...was, [d.sndplay]: v }); FX.cue(d.sndplay); FX.setCues(was); }
    });
    box.addEventListener('input', (e) => {
      const t = e.target;
      if (t.dataset.te && editing) {
        editing[t.dataset.te] = t.dataset.te === 'alpha' ? +t.value : t.value;
        if (t.dataset.te === 'alpha') t.nextElementSibling.textContent = Math.round(t.value * 100) + '%';
        if (t.dataset.te !== 'name') preview();
      }
      if (t.id === 'va-vol') { t.nextElementSibling.textContent = Math.round(t.value * 100) + '%'; AlertVoice.set({ vol: +t.value }); }
      if (t.id === 'bg-blur') { t.nextElementSibling.textContent = t.value + ' px'; const el = document.getElementById('bg-pic'); if (el) el.style.filter = `blur(${t.value}px)`; }
      if (t.id === 'bg-dim') { t.nextElementSibling.textContent = Math.round(t.value * 100) + '%'; const el = document.getElementById('bg-pic'); if (el) el.style.setProperty('--dim', t.value); }
    });
    box.addEventListener('change', (e) => {
      const t = e.target;
      if (t.id === 'sp-hull' || t.id === 'sp-trim') save({ shipPaint: { scheme: 'custom', hull: root.querySelector('#sp-hull').value, trim: root.querySelector('#sp-trim').value } });
      else if (t.id === 'sp-laser') save({ weapon: { ...(App.S.prefs.weapon || {}), laser: t.value } }).then(() => Views.settings.render(root));
      else if (t.id === 'bg-blur') save({ bgBlur: +t.value });
      else if (t.id === 'bg-dim') save({ bgDim: +t.value });
      else if (t.name === 'font') { root.querySelectorAll('.font-card').forEach((c) => c.classList.toggle('on', c.contains(t))); save({ font: t.value }); }
      else if (t.id === 'va-on') { save({ voice: { ...myVoice(), on: t.checked } }); AlertVoice.set({ on: t.checked }); root.querySelector('#va').hidden = !t.checked; if (t.checked) AlertVoice.say('on', { force: true }); }
      else if (t.id === 'va-vol') { save({ voice: { ...myVoice(), vol: +t.value } }); AlertVoice.say('test', { force: true }); }
      else if (t.id === 'va-rude') save({ voice: { ...myVoice(), clean: !t.checked } });
      else if (t.dataset.vakind) { const off = new Set(myVoice().off); off[t.checked ? 'delete' : 'add'](t.dataset.vakind); save({ voice: { ...myVoice(), off: [...off] } }); }
      else if (t.dataset.snd) save({ sounds: { ...(App.S.prefs.sounds || {}), [t.dataset.snd]: t.value } });
    });
  }

  return { themeCards, themeExtras, pictureRow, fontSoundPanel, shipHtml, wire, readCode, code };
})();
