// Settings › Hotkeys: every hotkey, each one a button. Click it, press the keys you want, done. The same
// buttons (data-hk="id") stand in other panels too (window.HotkeysUI). Saved by main.js: game.setHotkey.
window.HotkeysUI = (() => {
  'use strict';
  const { esc } = UI;
  let list = [], root = null, taking = null;
  const web = () => App.S.boot.platform === 'web';
  const GROUPS = [['ai', 'Dead Orbit AI', ''], ['game', 'In the game', 'They also work with other programs in front.'], ['cards', 'Show or hide an overlay card', 'While the overlay is on.'], ['app', 'Inside Dead Orbit', 'Only while a Dead Orbit window is in front.']];
  const one = (id) => list.find((x) => x.id === id);
  const button = (id) => { const x = one(id), on = taking && taking.id === id; return `<button type="button" class="hk-key ${on ? 'on' : ''} ${x && !x.key ? 'none' : ''}" data-hk="${esc(id)}" title="Click, then press the keys you want">${on ? 'Press the keys…' : esc(x ? Keys.label(x.key) : Keys.text(id))}</button>`; };
  const row = (x) => `<div class="hk-row"><div><b>${esc(x.name)}</b>${x.note ? `<small>${esc(x.note)}</small>` : ''}</div>${button(x.id)}<button type="button" class="hk-s" data-hkset="${esc(x.id)}" data-to="" title="No key" aria-label="No key for ${esc(x.name)}" ${x.key ? '' : 'disabled'}>✕</button><button type="button" class="hk-s" data-hkset="${esc(x.id)}" data-to="${esc(x.def)}" title="Back to ${esc(Keys.label(x.def))}" aria-label="First key again for ${esc(x.name)}" ${x.key === x.def ? 'disabled' : ''}>↺</button></div>`;
  const body = () => (list.length ? GROUPS.map(([g, name, hint]) => { const l = list.filter((x) => x.group === g); return l.length ? `<div class="label hk-h">${name}${hint ? ` <small>${hint}</small>` : ''}</div><div class="hk-list">${l.map(row).join('')}</div>` : ''; }).join('') : '<p class="hint">Loading…</p>');
  const html = () => (web() ? '' : `<section class="panel hk-panel" style="--i:1" id="hotkeys"><div class="panel-title">Hotkeys</div>
    <p class="hint">Click a key, then press the one you want: any key or mix with Ctrl, Alt and Shift${App.S.boot.platform === 'win32' ? ', or a side button of your mouse' : ''}. <b>Esc</b> stops. A letter, number or number pad key on its own only counts while Star Citizen is in front, so you can still type. Pick keys the game doesn't use: the game gets them too.</p>
    <div id="hk-body">${body()}</div></section>`);
  function paint() {
    const el = root && root.querySelector('#hk-body'); if (el && el.isConnected) el.innerHTML = body();
    document.querySelectorAll('[data-hk]').forEach((b) => { if (!el || !el.contains(b)) b.outerHTML = button(b.dataset.hk); });
  }
  function take(l) { list = l || []; Keys.use(list); paint(); }
  const load = () => App.call('game.hotkeys').then(take).catch(() => {});

  async function set(id, key) {
    try {
      const r = await App.call('game.setHotkey', id, key), x = r.list.find((y) => y.id === id);
      take(r.list);
      if (r.moved) UI.toast('Hotkey moved', `${Keys.label(key)} was the key for “${r.moved}”. That one has no key now.`);
      else if (r.error) UI.toast('Hotkey', r.error, 'error');
      else UI.toast('Hotkey saved', key ? `${x.name}: ${Keys.label(key)}` : `${x.name} has no key now.`);
    } catch (e) { UI.toast('Hotkey', e.message, 'error'); }
  }
  // While a key is being picked the hotkeys themselves are quiet, and nothing else sees the key press.
  function stop() { if (!taking) return; clearTimeout(taking.t); taking = null; for (const n of ['keydown', 'keyup', 'mousedown', 'mouseup', 'auxclick']) window.removeEventListener(n, onEvent, true); App.call('game.hotkeyPause', false).catch(() => {}); paint(); }
  function start(id) {
    stop(); taking = { id, t: setTimeout(stop, 12000) };
    for (const n of ['keydown', 'keyup', 'mousedown', 'mouseup', 'auxclick']) window.addEventListener(n, onEvent, true);
    App.call('game.hotkeyPause', true).catch(() => {}); paint();
  }
  function onEvent(e) {
    if (e.type.startsWith('mouse') || e.type === 'auxclick') { if (e.button === 0 || e.button === 2) { if (e.type === 'mousedown' && !(e.target.closest && e.target.closest('[data-hk]'))) stop(); return; } }
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.type !== 'keydown' && e.type !== 'mousedown') return;
    if (e.key === 'Escape') return stop();
    const r = Keys.fromEvent(e), id = taking && taking.id; if (!r || !id) return;
    if (r.why) return UI.toast('Hotkey', r.why, 'error');
    stop(); set(id, r.key);
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-hk], [data-hkset]'); if (!b) return;
    if (b.dataset.hk) return taking && taking.id === b.dataset.hk ? stop() : start(b.dataset.hk);
    set(b.dataset.hkset, b.dataset.to);
  });
  window.addEventListener('blur', () => stop());
  function wire(el) { root = el; if (!web()) load(); }
  return { html, wire, button, load, set };
})();
