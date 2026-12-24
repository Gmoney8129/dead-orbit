// Home: one page of cards you pick, put in order and size yourself. Buttons for the cockpit, the AI and
// the helper, the game's live readings, what the game log just said, every tab as a button (⧉ opens it in
// a window of its own), and small tools: a timer, a calculator and a notepad. The Events tab's widgets
// (next mission, crew online…) can sit here too.
// The layout is prefs.home (cleaned by src/logic/look/look.js), the notes stay on this PC (notes.get/set).
Views.home = (() => {
  const { esc, icons } = UI;
  const web = () => !!(App.S.boot && App.S.boot.platform === 'web');
  // id: [name, needs the desktop app]
  const CARDS = {
    launch: ['Quick launch'], telemetry: ['Game telemetry', true], tabs: ['Tabs'], gamelog: ['Game log', true], timer: ['Timer'], calc: ['Calculator'], notes: ['Notepad'],
    next: ['Next mission'], online: ['Crew online'], trade: ['Best trade run'], sos: ['SOS calls'], crew: ['Crew locations'], clock: ['Clock'],
  };
  const DEFAULT = [['launch', 2], ['next', 1], ['online', 1], ['telemetry', 2], ['gamelog', 2], ['timer', 1], ['calc', 1], ['notes', 2], ['tabs', 4]]; // the same as HOME_DEFAULT in look.js
  const WIDGET_GO = { next: ['countdown'], online: ['crew'], trade: ['trade'], sos: ['locations', { tool: 'crew' }], crew: ['locations', { tool: 'crew' }] };
  let root = null, edit = false, tickT = null, noteT = null, listening = false, logT = null;
  let frame = null, status = null, timers = [], sum = '', tape = [], typed = null, liveAt = 0, liveT = null;

  const all = () => { const h = App.S.prefs.home; return h && Array.isArray(h.cards) ? h.cards : DEFAULT.map(([id, w]) => ({ id, w })); };
  const cards = () => all().filter((c) => CARDS[c.id] && !(CARDS[c.id][1] && web()));
  const has = (id) => cards().some((c) => c.id === id);
  const $in = (s) => root && root.isConnected && root.querySelector(s);
  const clock = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: !App.S.prefs.clock24 });
  const left = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };

  // ---- what each card shows ----
  const BODY = {
    launch: () => `<div class="hm-launch">
      ${web() ? '' : `<button class="btn-primary" data-hl="cockpit" title="Open a cockpit window (each press opens one more)">${icons.target}<span>Cockpit</span></button><button class="btn-secondary" data-hl="my1">${icons.edit}<span>My layout</span></button>`}
      <button class="${web() ? 'btn-primary' : 'btn-secondary'}" data-hl="ai">${icons.ai}<span>Ask the AI</span></button>
      ${web() ? '' : `<button class="btn-secondary" data-hl="helper">${icons.expand}<span>In-game helper</span></button>`}
      <button class="btn-secondary" data-hl="search">${icons.search}<span>Search</span></button>
      <button class="btn-secondary" data-hl="launch">${icons.launch}<span>Launch mode</span></button></div>`,
    tabs: () => { const label = Object.fromEntries(App.TABS); return `<div class="hm-tabs">${App.tabOrder().filter((id) => id !== 'home').map((id) => `<span class="hm-pill"><button data-go="${id}">${esc(label[id])}</button>${web() ? '' : `<button class="hm-pop" data-tabwin="${id}" title="Open ${esc(label[id])} in its own window" aria-label="Open ${esc(label[id])} in its own window">⧉</button>`}</span>`).join('')}</div>`; },
    telemetry: () => '<div id="hm-tele"></div>',
    gamelog: () => '<div class="hm-log" id="hm-log"><small>Reading…</small></div>',
    timer: () => `<form class="hm-tform" id="hm-tform"><input name="time" placeholder="10m, 1h 30m" aria-label="How long" autocomplete="off"><input name="name" placeholder="Name" aria-label="Name" maxlength="40" autocomplete="off"><button class="btn-secondary">Start</button></form>
      <div class="mn-chips">${[5, 10, 15, 30, 60].map((m) => `<button class="mn-chip" data-tmin="${m}">${m === 60 ? '1 h' : m + ' min'}</button>`).join('')}</div><div id="hm-timers"></div>`,
    calc: () => `<input id="hm-calc" value="${esc(sum)}" placeholder="96 * 1,450 - 12%" aria-label="Calculator: type a sum" autocomplete="off" spellcheck="false"><div class="hm-ans orb" id="hm-ans"></div>
      <div class="hm-keys">${['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', '%', '+', 'C', '(', ')', '='].map((k) => `<button type="button" data-ck="${k}" class="${k === '=' ? 'eq' : ''}" ${k === 'C' ? 'aria-label="Clear"' : ''}>${k}</button>`).join('')}</div><div class="hm-tape" id="hm-tape"></div>`,
    notes: () => '<textarea id="hm-notes" maxlength="20000" placeholder="Prices, spots, who owes who… Saved as you type, only on this PC." aria-label="Notepad"></textarea><small class="hm-saved" id="hm-saved"></small>',
  };
  const LINK = { telemetry: ['locations', { tool: 'game' }, 'Game link'], gamelog: ['gamelog', {}, 'Game Log'] };
  function cardHtml(c, i, list) {
    const [name] = CARDS[c.id], w = `<div data-dwb="${c.id}">${DashWidgets.body(c.id)}</div>`, go = WIDGET_GO[c.id];
    return `<section class="panel hm-card hc-${c.id}" style="--w:${c.w};--i:${Math.min(i, 8)}" data-hc="${c.id}" ${edit ? 'draggable="true"' : ''}>
      <div class="panel-title">${esc(name)}<span class="grow"></span>${edit ? `<span class="hm-ed">
        <button data-hmove="-1" title="Move earlier" aria-label="Move ${esc(name)} earlier" ${i ? '' : 'disabled'}>←</button><button data-hmove="1" title="Move later" aria-label="Move ${esc(name)} later" ${i < list.length - 1 ? '' : 'disabled'}>→</button>
        <button data-hsize="-1" title="Narrower" aria-label="Make ${esc(name)} narrower" ${c.w > 1 ? '' : 'disabled'}>−</button><button data-hsize="1" title="Wider" aria-label="Make ${esc(name)} wider" ${c.w < 4 ? '' : 'disabled'}>+</button>
        <button data-hoff title="Take it off" aria-label="Take ${esc(name)} off">✕</button></span>` : LINK[c.id] ? `<button class="hm-link" data-hlink="${c.id}">${LINK[c.id][2]} ›</button>` : ''}</div>
      <div class="hm-body ${go && !edit ? 'hm-go' : ''}" ${go && !edit ? `data-hw="${c.id}" role="button" tabindex="0"` : ''} ${edit ? 'inert' : ''}>${BODY[c.id] ? BODY[c.id]() : w}</div></section>`;
  }
  function paint() {
    if (!root || !root.isConnected) return;
    const list = cards(), off = Object.keys(CARDS).filter((id) => !has(id) && !(CARDS[id][1] && web()));
    root.innerHTML = `<div class="home">
      <div class="view-head"><div><h1>Home</h1><div class="sub">${edit ? 'Drag a card to move it, − and + change its width' : `Welcome${App.S.me ? ', ' + esc(App.S.me.name) : ''}`}</div></div><div class="grow"></div>
        ${edit ? '<button class="btn-ghost" data-hreset>First layout again</button>' : ''}<button class="${edit ? 'btn-primary' : 'btn-secondary'}" data-hedit aria-pressed="${edit}">${edit ? 'Done' : 'Edit layout'}</button></div>
      ${edit && off.length ? `<div class="panel hm-add"><span class="label">Add a card</span><div class="mn-chips">${off.map((id) => `<button class="mn-chip" data-hadd="${id}">+ ${esc(CARDS[id][0])}</button>`).join('')}</div></div>` : ''}
      <div class="hm-grid scroll ${edit ? 'editing' : ''}">${list.map((c, i) => cardHtml(c, i, list)).join('') || '<p class="hint">No cards. Press Edit layout to add some.</p>'}</div></div>`;
    paintTele(); paintTimers(); paintAnswer(); paintTape(); loadLog(); loadNotes();
  }
  async function save(list) {
    // a card only the desktop app has stays in the layout when the phone changes it
    const hidden = all().filter((c) => CARDS[c.id] && CARDS[c.id][1] && web());
    try { App.S.prefs = await App.call('prefs.set', { home: list && { cards: [...list, ...hidden] } }); } catch { return; }
    paint();
  }

  // ---- telemetry ----
  function paintTele() {
    const el = $in('#hm-tele');
    if (!el) return;
    liveAt = Date.now();
    const s = status || {}, live = s.state === 'connected' && frame;
    if (!live) { el.innerHTML = `<b>${esc(s.text || 'Looking for Star Citizen…')}</b>${s.help ? `<p class="hint">${esc(s.help)}</p>` : '<p class="hint">Your speed, heading, height and ship show here while you play.</p>'}`; return; }
    const v = frame.vehicle && frame.vehicle.state, r = window.NavGuide ? NavGuide.readings(frame) : {}, a = frame.actor && frame.actor.state;
    const big = v ? [['Speed', r.speed == null ? '—' : Math.round(r.speed), 'm/s'], ['Heading', r.heading == null ? '—' : Math.round(r.heading) + '°', r.heading == null ? '' : NavGuide.compass(r.heading)], ['Above ground', r.ground == null ? '—' : Math.round(r.ground).toLocaleString(), r.ground == null ? '' : 'm']] : [];
    const where = a && a.location && a.location.hierarchy, q = v && v.quantum;
    el.innerHTML = `${big.length ? `<div class="hm-big">${big.map(([l, x, u]) => `<div><small>${l}</small><b class="orb">${esc(x)}</b><em>${esc(u)}</em></div>`).join('')}</div>` : ''}
      <div class="nv-kv"><small>${v ? 'Ship' : 'On foot'}</small><span>${esc(v ? v.name || v.class_name || '—' : String((a && a.locomotion) || 'yes').replace(/_/g, ' ').toLowerCase())}</span>
      ${q && q.state === 'TRAVELING' ? `<small>Quantum</small><span>${esc(q.destination ? q.destination.name : 'travelling')}${q.eta_seconds != null ? ' in ' + left(q.eta_seconds * 1000) : ''}</span>` : ''}
      ${where && where.length ? `<small>Where</small><span>${esc(where.map((x) => x.name || x.id).join(' › '))}</span>` : ''}</div>`;
  }
  // at most twice a second, and always once more after the last change
  function teleSoon() { if (liveT) return; liveT = setTimeout(() => { liveT = null; paintTele(); }, Math.max(0, 500 - (Date.now() - liveAt))); }

  // ---- game log: the newest few lines ----
  async function loadLog() {
    if (!has('gamelog')) return;
    let st = null, list = [];
    try { st = await window.orbit.call('gamelog.status'); list = st && st.available ? await window.orbit.call('gamelog.events', {}) : []; } catch {}
    const el = $in('#hm-log');
    if (!el) return;
    const rows = list.filter((x) => x.cat !== 'tip').slice(-8).reverse();
    el.innerHTML = rows.length ? rows.map((x) => `<div><time>${x.at ? esc(clock(x.at)) : ''}</time><span>${esc(x.title || x.text || '')}${x.detail ? ` <small>${esc(x.detail)}</small>` : ''}</span></div>`).join('') : `<small>${st && st.found ? 'Nothing in this session yet.' : 'Star Citizen’s log wasn’t found yet. It shows here once the game has run on this PC.'}</small>`;
  }

  // ---- timers ----
  async function loadTimers() { try { timers = ((await window.orbit.call('timers.list')) || {}).list || []; } catch { timers = []; } paintTimers(); }
  function paintTimers() {
    const el = $in('#hm-timers');
    if (!el) return;
    const now = Date.now();
    el.innerHTML = timers.slice(0, 6).map((t) => `<div class="hm-t ${t.ends <= now ? 'done' : ''}"><span>${esc(t.name)}${t.where ? ` <small>${esc(t.where)}</small>` : ''}</span><b class="orb" data-hend="${t.ends}">${t.ends <= now ? 'Done' : left(t.ends - now)}</b><button data-tx="${esc(t.id)}" title="Remove" aria-label="Remove ${esc(t.name)}">✕</button></div>`).join('') + (timers.length > 6 ? `<small>and ${timers.length - 6} more in Mining › Refinery timers</small>` : '');
  }
  async function startTimer(f) { try { await App.call('timers.add', { kind: 'timer', ...f }); FX.sound('confirm'); await loadTimers(); return true; } catch { return false; } }

  // ---- calculator ----
  function answer() { try { return { v: Calc.calc(sum) }; } catch (e) { return { err: e.message }; } }
  function paintAnswer(final) {
    const el = $in('#hm-ans');
    if (!el) return;
    const a = answer();
    el.classList.toggle('err', !!(a.err && final));
    el.textContent = a.err ? (final ? a.err : '…') : a.v == null ? '0' : Calc.show(a.v);
  }
  function paintTape() { const el = $in('#hm-tape'); if (el) el.innerHTML = tape.map((t, i) => `<button data-tape="${i}" title="Use this answer">${esc(t.sum)} = <b>${esc(Calc.show(t.v))}</b></button>`).join(''); }
  function equals() {
    const a = answer();
    if (a.err || a.v == null) return paintAnswer(true);
    if (!tape.length || tape[0].sum !== sum) tape = [{ sum, v: a.v }, ...tape].slice(0, 3);
    setSum(String(a.v)); paintTape();
  }
  function setSum(s) { sum = s.slice(0, 200); const i = $in('#hm-calc'); if (i) i.value = sum; paintAnswer(); }

  // ---- notepad: saved a moment after you stop typing, and when you leave ----
  async function loadNotes() {
    const el = $in('#hm-notes');
    if (!el) return;
    if (typed != null) { el.value = typed; return; }
    try { const t = (await window.orbit.call('notes.get')).text; if (typed == null && el.isConnected) el.value = t; } catch {}
  }
  async function saveNotes() {
    clearTimeout(noteT); noteT = null;
    if (typed == null) return;
    const text = typed;
    try { await App.call('notes.set', text); if (typed === text) typed = null; const s = $in('#hm-saved'); if (s && typed == null) s.textContent = 'Saved'; } catch {}
  }

  // ---- events ----
  function listen() {
    if (listening) return;
    listening = true;
    const on = window.orbit.on || (() => {});
    on('telemetry', (f) => { frame = f; if ($in('#hm-tele')) teleSoon(); });
    on('telemetry-status', (s) => { status = { ...(status || {}), ...s }; if (s.state !== 'connected') frame = null; if ($in('#hm-tele')) teleSoon(); });
    on('gamelog', () => { if ($in('#hm-log') && !logT) logT = setTimeout(() => { logT = null; loadLog(); }, 400); });
    on('notes', (n) => { const el = $in('#hm-notes'); if (el && typed == null && el.value !== n.text) el.value = n.text; }); // typed in another window
    window.addEventListener('timers', () => { if ($in('#hm-timers')) loadTimers(); });
    window.addEventListener('pagehide', saveNotes);
  }
  const page = (e) => App.call('game.cockpitWindow', { page: e }).then((r) => { if (r && !r.ok) UI.toast('Cockpit window', r.why || 'It did not open.', 'error'); }).catch(() => {});
  const LAUNCH = { cockpit: () => page(''), my1: () => page('my1'), ai: () => window.AIChat && AIChat.toggle(), helper: () => App.call('helper.toggle').catch(() => {}), search: () => window.Search && Search.open(), launch: () => App.go('launch') };
  async function onClick(e) {
    const t = e.target.closest('button,[data-hw]');
    if (!t || !root.contains(t)) return;
    const d = t.dataset, card = t.closest('[data-hc]'), id = card && card.dataset.hc, list = cards().map((c) => ({ ...c })), i = list.findIndex((c) => c.id === id);
    if ('hedit' in d) { edit = !edit; paint(); }
    else if ('hreset' in d) save(null);
    else if (d.hadd) save([...list, { id: d.hadd, w: (DEFAULT.find((x) => x[0] === d.hadd) || [0, 1])[1] }]);
    else if (d.hmove) { const j = i + +d.hmove; if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; await save(list); refocus(id, `[data-hmove="${d.hmove}"]`); }
    else if (d.hsize) { list[i].w = Math.min(4, Math.max(1, list[i].w + +d.hsize)); await save(list); refocus(id, `[data-hsize="${d.hsize}"]`); }
    else if ('hoff' in d) save(list.filter((c) => c.id !== id));
    else if (d.hl) LAUNCH[d.hl]();
    else if (d.hlink) App.go(LINK[d.hlink][0], LINK[d.hlink][1]);
    else if (d.tabwin) App.tabWindow(d.tabwin);
    else if (d.hw) App.go(...WIDGET_GO[d.hw]);
    else if (d.tmin) { const f = $in('#hm-tform'), name = f.elements.name.value; if (await startTimer({ minutes: +d.tmin, name: name || (d.tmin === '60' ? '1 hour' : d.tmin + ' min') })) f.reset(); }
    else if (d.tx) { try { await App.call('timers.remove', d.tx); loadTimers(); } catch {} }
    else if (d.ck) { if (d.ck === 'C') setSum(''); else if (d.ck === '=') equals(); else setSum(sum + d.ck); }
    else if (d.tape) setSum(sum + String(tape[+d.tape].v));
  }
  const refocus = (id, sel) => { const b = $in(`[data-hc="${id}"] ${sel}`); if (b) b.focus(); };
  // drag a card onto another: it takes that place
  let drag = '';
  function wireDrag(el) {
    el.addEventListener('dragstart', (e) => { const c = e.target.closest && e.target.closest('[data-hc]'); if (!edit || !c) return; drag = c.dataset.hc; c.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', drag); });
    el.addEventListener('dragover', (e) => { const c = drag && e.target.closest('[data-hc]'); if (!c) return; e.preventDefault(); el.querySelectorAll('.over').forEach((x) => x !== c && x.classList.remove('over')); if (c.dataset.hc !== drag) c.classList.add('over'); });
    el.addEventListener('drop', (e) => { const c = drag && e.target.closest('[data-hc]'); if (!c) return; e.preventDefault(); const list = cards(), a = list.findIndex((x) => x.id === drag), b = list.findIndex((x) => x.id === c.dataset.hc); drag = ''; if (a < 0 || b < 0 || a === b) return paint(); const [x] = list.splice(a, 1); list.splice(b, 0, x); save(list); });
    el.addEventListener('dragend', () => { drag = ''; el.querySelectorAll('.dragging,.over').forEach((x) => x.classList.remove('dragging', 'over')); });
  }

  async function render(el) {
    // its own box: the listeners go with it when another tab opens
    el.innerHTML = '<div class="hm-root"></div>';
    root = el.firstChild;
    listen();
    root.addEventListener('click', onClick);
    root.addEventListener('submit', async (e) => { if (e.target.id !== 'hm-tform') return; e.preventDefault(); const f = e.target; if (await startTimer({ time: f.elements.time.value, name: f.elements.name.value })) f.reset(); });
    root.addEventListener('input', (e) => {
      if (e.target.id === 'hm-calc') { sum = e.target.value.slice(0, 200); paintAnswer(); }
      if (e.target.id === 'hm-notes') { typed = e.target.value; const s = $in('#hm-saved'); if (s) s.textContent = 'Saving…'; clearTimeout(noteT); noteT = setTimeout(saveNotes, 600); }
    });
    root.addEventListener('keydown', (e) => {
      if (e.target.id === 'hm-calc' && e.key === 'Enter') { e.preventDefault(); equals(); }
      if (e.target.id === 'hm-calc' && e.key === 'Escape') setSum('');
      if (e.target.dataset && e.target.dataset.hw && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); App.go(...WIDGET_GO[e.target.dataset.hw]); }
    });
    wireDrag(root);
    paint();
    loadTimers();
    DashWidgets.load(true, ['timers', 'sos', 'crew']).then(widgets);
    if (!web()) App.call('game.status').then((s) => { if (s && s.available !== false) { status = s; if (s.frame) frame = s.frame; paintTele(); } }).catch(() => {});
    clearInterval(tickT);
    let n = 0;
    tickT = setInterval(() => {
      if (!root || !root.isConnected) { clearInterval(tickT); return; }
      const now = Date.now();
      root.querySelectorAll('[data-hend]').forEach((x) => { const e = +x.dataset.hend; x.textContent = e <= now ? 'Done' : left(e - now); if (e <= now) x.parentElement.classList.add('done'); });
      { const c = root.querySelector('[data-dwclock]'); if (c) c.textContent = UI.fmt.time(now); }
      root.querySelectorAll('[data-dwnext]').forEach((x) => { x.textContent = UI.fmt.short(Math.max(0, +x.dataset.dwnext - now)); });
      if (++n % 15 === 0) DashWidgets.load(false, ['timers', 'sos', 'crew']).then(widgets);
    }, 1000);
  }
  function widgets() { if (!root || !root.isConnected) return; root.querySelectorAll('[data-dwb]').forEach((b) => { b.innerHTML = DashWidgets.body(b.dataset.dwb); }); }
  // data changed: the live parts only, so nothing you are typing goes away
  function refresh() { widgets(); loadTimers(); }
  return { render, refresh, onPresence: widgets, onPrefs: () => { const b = $in('.hm-tabs'); if (b) b.outerHTML = BODY.tabs(); }, leave: () => { saveNotes(); edit = false; }, CARDS, DEFAULT };
})();
