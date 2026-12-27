// Quick actions bar (Settings › Tab Bar › Quick actions): up to six buttons pinned to the top bar
// for what you use most: Send SOS, share your location, a refinery timer, the AI, a bookmark, the
// game overlay, clear directions, search. Saved as prefs.quick (src/logic/look/look.js).
window.QuickBar = (() => {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // id: [label, icon, tooltip, desktop only]
  const ACTIONS = {
    sos: ['SOS', '🚨', 'Send the crew an SOS with where you are (again to cancel)', false],
    share: ['Share', '📍', 'Share my location with the crew (on / off)', false],
    timer: ['Timer', '⏱', 'Refinery timers', false],
    ai: ['AI', '✦', 'Ask the Dead Orbit AI', false],
    bookmark: ['Bookmark', '★', 'Bookmark where I am (last /showlocation)', true],
    overlay: ['Overlay', '◱', 'Show or hide the game overlay', true],
    clear: ['Clear', '✕', 'Clear the directions over the game', true],
    search: ['Search', '⌕', 'Search everything (Ctrl+K)', false],
  };
  let state = { sos: false, share: false };

  const web = () => App.S.boot && App.S.boot.platform === 'web';
  const list = () => ((App.S.prefs && App.S.prefs.quick) || []).filter((id) => ACTIONS[id] && !(ACTIONS[id][3] && web()));

  async function refreshState() {
    if (!list().some((x) => x === 'sos' || x === 'share')) return;
    try { const s = await App.call('shares.liveStatus'); state = { sos: !!s.sos, share: !!s.on }; } catch {}
    paintButtons();
  }

  function paintButtons() {
    const box = document.getElementById('quickbar');
    if (!box) return;
    const ids = list();
    box.hidden = !ids.length;
    box.innerHTML = ids.map((id) => { const [l, ic, tip] = ACTIONS[id]; const on = (id === 'sos' && state.sos) || (id === 'share' && state.share); return `<button class="qb-btn qb-${id} ${on ? 'on' : ''}" data-qb="${id}" title="${esc(tip)}"><i>${ic}</i><span>${esc(l)}</span></button>`; }).join('');
  }
  function paint() { paintButtons(); refreshState(); }

  async function run(id) {
    try {
      if (id === 'sos') {
        if (!state.sos && !(await UI.confirm({ title: 'Send an SOS?', text: 'The crew gets an SOS with where you are (your last /showlocation), over the game too, for 30 minutes.', ok: '🚨 Send SOS', danger: true }))) return;
        const r = await App.call('shares.sosToggle');
        state.sos = !!r.on;
        UI.toast(r.on ? '🚨 SOS sent' : 'SOS cancelled', r.on ? 'Press SOS again when you’re safe.' : 'Glad you’re OK.', r.on ? 'alert' : 'success');
      } else if (id === 'share') {
        const r = await App.call('shares.liveSet', !state.share, null);
        state.share = !!(r && (r.on ?? r.id));
        UI.toast('Share my location', state.share ? 'On: type /showlocation in the game chat and the crew sees where you are.' : 'Off: the crew no longer sees your location.', 'success');
      } else if (id === 'timer') App.go('mining', { tab: 'timers' });
      else if (id === 'ai') window.AIChat && AIChat.open();
      else if (id === 'search') window.Search && Search.open();
      else if (id === 'bookmark') { if (Views.locations && Views.locations.bookmarkKey) await Views.locations.bookmarkKey('mark'); }
      else if (id === 'overlay') { const hid = await App.call('game.overlayToggle'); UI.toast('Game overlay', hid ? 'Hidden.' : 'Showing over the game.', 'info'); }
      else if (id === 'clear') { await App.call('game.setTarget', null); UI.toast('Directions cleared', '', 'success'); }
    } catch (e) { UI.toast(ACTIONS[id][0], e.message, 'error'); }
    paintButtons();
  }

  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-qb]'); if (b) run(b.dataset.qb); });
  window.addEventListener('crew-share', () => refreshState());

  return { ACTIONS, paint, run, list };
})();
