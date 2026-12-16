// The locked screen: shown instead of the whole app while the crew server says this login
// or device is blocked (Crew Roster → Block). The app's core refuses everything else then
// (src/core/api.js), so nothing behind this screen loads. The app keeps asking the server
// and opens again by itself soon after an unblock.
window.LockScreen = (() => {
  let el = null;

  function show(lock) {
    if (el) return;
    const { esc, icons, primary, fmt } = UI;
    document.body.classList.add('locked');
    el = document.createElement('main');
    el.id = 'lock';
    el.innerHTML = `
      <div class="lock-drag"></div>
      <section class="panel lock-box">
        <div class="lock-mark">${UI.logo(1.1, 'lock')}</div>
        <h1>You have been blocked</h1>
        <p>${lock.crewName ? `<b>${esc(lock.crewName)}</b>` : 'Your crew'} blocked you on ${esc(fmt.full(lock.at))}, so Dead Orbit is locked on this device.</p>
        ${lock.reason ? `<div class="lock-why"><span class="label">Reason</span><q>${esc(lock.reason)}</q></div>` : ''}
        <p class="side-note">If you think this is a mistake, ask a General or Administrator of the crew. When they unblock you, Dead Orbit opens again by itself with your profile and rank as they were.</p>
        <div class="lock-go">${primary(`${icons.sync} Check again`, 'id="lk-check"')}</div>
        <details class="j-saved">
          <summary>Join another crew</summary>
          <p class="side-note">An invite code from a different crew opens Dead Orbit again as a member of that crew.</p>
          <div class="field"><label>Invite code</label><textarea class="holo invite-code" id="lk-code" rows="3" placeholder="DORB-…"></textarea></div>
          <div class="field"><label>Your name</label><input class="holo" id="lk-name" maxlength="60" placeholder="What your crew sees"></div>
          <button class="btn-secondary" id="lk-join">${icons.link}<span>Join crew</span></button>
        </details>
      </section>`;
    document.body.appendChild(el);
    el.querySelector('#lk-check').addEventListener('click', check);
    el.querySelector('#lk-join').addEventListener('click', join);
    // The app's shortcuts (search, launch, new mission) stay quiet.
    addEventListener('keydown', (e) => { if (!(e.target instanceof Node && el.contains(e.target)) || e.ctrlKey || e.metaKey || /^F\d/.test(e.key)) e.stopImmediatePropagation(); }, true);
  }

  async function check(e) {
    const b = e.currentTarget;
    b.disabled = true;
    try {
      const s = await App.call('cloud.syncNow');
      if (!s.blocked) return location.reload();
      UI.toast(s.error ? 'Could not check' : 'Still blocked', s.error || 'The crew has not lifted the block.', s.error ? 'error' : 'warn');
    } catch {} finally { b.disabled = false; }
  }

  async function join(e) {
    const b = e.currentTarget;
    const code = el.querySelector('#lk-code'), name = el.querySelector('#lk-name');
    for (const f of [code, name]) {
      f.classList.toggle('error', !f.value.trim());
      if (!f.value.trim()) { UI.shake(f); f.focus(); return; }
    }
    b.disabled = true;
    try {
      await App.call('crew.join', { code: code.value.trim(), name: name.value.trim() });
      if (!(await window.orbit.call('app.lock'))) location.reload();
    } catch {} finally { b.disabled = false; }
  }

  // The block came or went while the app is open: start again on the right screen.
  // (app.lock also saves first, so the new page sees the same thing.)
  async function follow(blocked) {
    if (!!blocked === !!el) return;
    const lock = await window.orbit.call('app.lock').catch(() => undefined);
    if (lock !== undefined && !!lock !== !!el) location.reload();
  }

  return { show, follow };
})();
