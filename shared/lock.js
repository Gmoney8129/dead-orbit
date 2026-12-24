// The locked screen: shown instead of the whole app until someone is signed in to a crew, and
// while the crew has shut this login, device or version out (cloud.gate). The app's core
// refuses everything else then (src/core/api.js), so nothing behind this screen loads.
window.LockScreen = (() => {
  let el = null, kind = '';

  const field = (label, id, attrs) => `<div class="field"><label for="${id}">${label}</label><input class="holo" id="${id}" ${attrs}></div>`;
  const login = (p, fresh) => field('Email', p + '-email', 'type="email" autocomplete="username" data-need')
    + field('Password', p + '-pw', `type="password" autocomplete="${fresh ? 'new-password' : 'current-password'}" placeholder="At least 6 characters" data-need`);
  const code = (p) => `<div class="field"><label for="${p}-code">Invite code</label><textarea class="holo invite-code" id="${p}-code" rows="3" placeholder="DORB-…" data-need></textarea></div>`;

  // No code yet: the crew's Discord gives one (/code there answers only the person who asks).
  const discordBox = () => `<div class="lock-discord">
      <span class="ld-ic">${UI.icons.discord}</span>
      <div><b>Don't have a code yet?</b><p>Join the Dead Orbit Discord and type <b>/code</b> there. The bot sends you an invite code that only you can see.</p></div>
      <button class="btn-secondary" type="button" data-discord>${UI.icons.discord}<span>Join the Discord</span></button>
    </div>`;

  function joinForm() {
    return `<form data-do="join">
      ${code('lk')}
      ${login('lk')}
      ${field('Your name', 'lk-name', 'maxlength="60" placeholder="What your crew sees"')}
      <p class="side-note">New here? Pick an email and a password: that is your login from now on. Joined before? Use the login you saved and leave the name empty.</p>
      <button class="btn-secondary" type="submit">${UI.icons.link}<span>Join crew</span></button>
    </form>`;
  }

  // Forgot the password: a General or Administrator makes a one-time reset code on the person's
  // card (Crew Roster → Rank & permissions → Reset password). withCode: this device never joined,
  // so the invite code says which crew.
  function resetForm(withCode) {
    return `<details class="j-saved" id="lk-forgot"><summary>Forgot your password?</summary>
      <p class="side-note">Ask a General or Administrator of your crew for a reset code: they make one on your card in the Crew Roster. It works once, for 24 hours.</p>
      <form data-do="reset">
        ${withCode ? code('lri') : ''}
        ${field('Email', 'lr-email', 'type="email" autocomplete="username" data-need')}
        ${field('Reset code', 'lr-code', 'autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" maxlength="20" placeholder="XXXX-XXXX" data-need')}
        ${field('New password', 'lr-pw', 'type="password" autocomplete="new-password" placeholder="At least 6 characters" data-need')}
        <button class="btn-secondary" type="submit">${UI.icons.lock || UI.icons.link}<span>Set new password and sign in</span></button>
      </form></details>`;
  }

  // What each reason for being locked shows: title, text and controls.
  const SCREENS = {
    blocked: (l, { esc, fmt }) => ({
      bad: true, title: 'You have been blocked',
      html: `<p>${l.crewName ? `<b>${esc(l.crewName)}</b>` : 'Your crew'} blocked you on ${esc(fmt.full(l.at))}, so Dead Orbit is locked on this device.</p>
        ${l.reason ? `<div class="lock-why"><span class="label">Reason</span><q>${esc(l.reason)}</q></div>` : ''}
        <p class="side-note">If you think this is a mistake, ask a General or Administrator of the crew. When they unblock you, Dead Orbit opens again by itself with your profile and rank as they were.</p>
        ${checkButton()}
        <details class="j-saved"><summary>Join another crew</summary>
          <p class="side-note">An invite code from a different crew opens Dead Orbit again as a member of that crew.</p>${joinForm()}</details>`,
    }),
    signin: (l, { esc, primary, icons }) => ({
      title: l.known ? 'Sign in' : 'Join your crew',
      html: `${l.removed ? '<p class="side-warn">This login is no longer on the crew. Join again with an invite code.</p>' : l.problem ? `<p class="side-warn">${esc(l.problem)}</p>` : ''}
        ${l.known ? `<p>Dead Orbit opens for signed-in crew only. Sign in to <b>${esc(l.crewName || 'your crew')}</b>.</p>
        <form data-do="signin">${login('ls')}<div class="lock-go">${primary(`${icons.link} Sign in`, 'type="submit"')}</div></form>
        ${resetForm(false)}
        <details class="j-saved" ${l.removed ? 'open' : ''}><summary>Join with an invite code</summary>${discordBox()}${joinForm()}</details>`
        : `<p>Dead Orbit opens for signed-in crew only. You need an invite code to join.</p>${discordBox()}${joinForm()}${resetForm(true)}`}
        <details class="j-saved"><summary>Start a new crew</summary>
          <p class="side-note">Needs your own free Supabase project: the Internet Setup guide explains each step. Copy the setup SQL into its SQL Editor and run it, then fill this in.</p>
          <form data-do="setup">
            <button class="btn-ghost" type="button" id="lk-sql">${icons.copy}<span>Copy setup SQL</span></button>
            ${field('Supabase project URL', 'lc-url', 'placeholder="https://xyz.supabase.co" data-need')}
            ${field('Anon (public) key', 'lc-key', 'placeholder="eyJ…" data-need')}
            ${field('Crew name', 'lc-name', 'maxlength="60" placeholder="e.g. Orbit Squadron"')}
            ${login('lc')}
            <button class="btn-secondary" type="submit">${icons.link}<span>Create crew</span></button>
          </form></details>`,
    }),
    save: (l, { esc, primary, icons }) => ({
      title: 'Save your login',
      html: `<p>${l.name ? `<b>${esc(l.name)}</b>, you` : 'You'} joined ${esc(l.crewName || 'the crew')} with just an invite code. Dead Orbit now opens for signed-in crew only, so pick an email and a password once. Your profile and rank stay as they are.</p>
        <form data-do="save">${login('lv', true)}<div class="lock-go">${primary(`${icons.link} Save login`, 'type="submit"')}</div></form>
        <p class="side-note">You can use this login to get the same profile back on another phone, browser or computer.</p>
        ${outButton('Leave this crew')}`,
    }),
    update: (l, { esc, primary, icons }) => ({
      title: 'Update to continue',
      html: `<p>${l.crewName ? `<b>${esc(l.crewName)}</b>` : 'Your crew'} needs Dead Orbit <b>${esc(l.min)}</b> or newer. You have ${esc(l.version)}.</p>
        <p class="side-note" id="lk-upd" role="status">Looking for the new version…</p>
        <div class="lock-go">${primary(`${icons.sync} <span data-label>Update</span>`, 'id="lk-get"')}</div>
        ${outButton('Sign out')}`,
    }),
    offline: (l, { esc }) => ({
      title: 'Connect to the internet',
      html: `<p>Dead Orbit works for a week without a connection. Connect once so ${l.crewName ? `<b>${esc(l.crewName)}</b>` : 'your crew'} can confirm your login, and it opens again.</p>
        ${checkButton()}
        ${outButton('Sign out')}`,
    }),
  };
  const checkButton = () => `<div class="lock-go">${UI.primary(`${UI.icons.sync} Check again`, 'id="lk-check"')}</div>`;
  const outButton = (text) => `<button class="btn-ghost" id="lk-out">${text}</button>`;

  function show(lock) {
    if (el) return;
    kind = lock.kind;
    const s = SCREENS[kind](lock, UI);
    document.body.classList.add('locked');
    el = document.createElement('main');
    el.id = 'lock';
    el.dataset.kind = kind;
    el.innerHTML = `
      <div class="lock-drag"></div>
      <section class="panel lock-box${s.bad ? ' bad' : ''}">
        <div class="lock-mark">${UI.logo(1.1, 'lock')}</div>
        <h1>${s.title}</h1>
        ${s.html}
      </section>`;
    document.body.appendChild(el);
    const on = (id, fn) => { const b = el.querySelector(id); if (b) b.addEventListener('click', fn); };
    on('#lk-check', check);
    on('#lk-out', out);
    on('#lk-sql', copySql);
    el.querySelectorAll('[data-discord]').forEach((b) => b.addEventListener('click', () => App.openDiscord(lock.platform)));
    el.querySelectorAll('form').forEach((f) => { f.noValidate = true; f.addEventListener('submit', (e) => { e.preventDefault(); submit(f); }); });
    if (kind === 'update') update(lock);
    const first = el.querySelector('form input, form textarea');
    if (first && matchMedia('(hover: hover)').matches) first.focus();
    // The app's shortcuts (search, launch, new mission) stay quiet; copy and paste still work.
    addEventListener('keydown', (e) => {
      const edit = (e.ctrlKey || e.metaKey) && /^[acvxz]$/i.test(e.key);
      if (!(e.target instanceof Node && el.contains(e.target)) || ((e.ctrlKey || e.metaKey) && !edit) || /^F\d/.test(e.key)) e.stopImmediatePropagation();
    }, true);
  }

  const DO = {
    join: (v) => App.call('crew.join', { code: v('lk-code'), name: v('lk-name'), email: v('lk-email'), password: v('lk-pw', true) }),
    signin: (v) => App.call('cloud.signIn', v('ls-email'), v('ls-pw', true)),
    reset: (v, f) => App.call('cloud.resetPassword', { invite: f.querySelector('#lri-code') ? v('lri-code') : '', email: v('lr-email'), code: v('lr-code'), password: v('lr-pw', true) }),
    save: (v) => App.call('cloud.saveLogin', { email: v('lv-email'), password: v('lv-pw', true) }),
    setup: (v) => App.call('crew.setup', { url: v('lc-url'), anonKey: v('lc-key'), crewName: v('lc-name'), email: v('lc-email'), password: v('lc-pw', true) }),
  };
  async function submit(form) {
    let bad = null;
    for (const f of form.querySelectorAll('[data-need]')) {
      f.classList.toggle('error', !f.value.trim());
      if (!f.value.trim()) bad = bad || f;
    }
    if (bad) { UI.shake(bad); bad.focus(); return; }
    const b = form.querySelector('[type=submit]');
    b.disabled = true;
    try {
      await DO[form.dataset.do]((id, raw) => { const x = form.querySelector('#' + id).value; return raw ? x : x.trim(); }, form);
      await reloadIfChanged();
    } catch {} finally { b.disabled = false; }
  }

  async function check(e) {
    const b = e.currentTarget;
    b.disabled = true;
    try {
      const s = await App.call('cloud.syncNow');
      if (await reloadIfChanged()) return;
      UI.toast(s.error ? 'Could not check' : 'Still blocked', s.error || 'The crew has not lifted the block.', s.error ? 'error' : 'warn');
    } catch {} finally { b.disabled = false; }
  }

  async function out() {
    if (kind === 'save' && !(await UI.confirm({ title: 'Leave this crew', text: 'Without a saved login you cannot get this profile and rank back. To return you need an invite code, and you start as a new Recruit.', ok: 'Leave', danger: true }))) return;
    try { await App.call('cloud.signOut'); await reloadIfChanged(); } catch {}
  }

  async function copySql() {
    try { await navigator.clipboard.writeText(await App.call('cloud.schemaSql')); UI.toast('Setup SQL copied', 'In Supabase open SQL Editor → New query, paste it and click Run.'); } catch { UI.toast('Could not copy', 'Your system blocked the clipboard.', 'warn'); }
  }

  // Too old for the crew: get the new version. The phone app fetches it by reloading; the
  // Windows app downloads it itself; anything else opens the download page.
  function update(lock) {
    const note = el.querySelector('#lk-upd'), b = el.querySelector('#lk-get');
    let st = {};
    const label = (t) => { b.querySelector('[data-label]').textContent = t; };
    if (lock.platform === 'web') {
      note.textContent = 'Press Update to load the new version.';
      b.addEventListener('click', async () => {
        b.disabled = true;
        try { const r = await navigator.serviceWorker.getRegistration(); if (r) await r.update(); } catch {}
        setTimeout(() => location.reload(), 2500);
      });
      return;
    }
    const paint = (u) => {
      st = u || st;
      const v = st.latest || '';
      b.disabled = st.state === 'checking' || st.state === 'downloading';
      label(st.state === 'ready' ? 'Restart and update' : st.canInstall ? 'Update' : 'Open the download page');
      note.textContent = {
        checking: 'Looking for the new version…',
        downloading: `Downloading Dead Orbit ${v}… ${st.progress || 0}%`,
        ready: `Dead Orbit ${v} is downloaded.`,
        available: `Dead Orbit ${v} is out. ${st.canInstall ? 'Press Update to download it.' : 'Download it and use it instead of this copy.'}`,
        latest: 'The new version is not out yet. Try again later.',
        error: `Could not look for the new version: ${st.error}`,
      }[st.state] || 'Download the new version and use it instead of this copy.';
    };
    window.orbit.on('update', paint);
    b.addEventListener('click', async () => {
      try {
        if (st.state === 'ready') return void (await App.call('update.restart'));
        if (!st.canInstall) return void (await App.call('app.openUrl', st.page || 'https://github.com/Gmoney8129/dead-orbit/releases/latest'));
        paint(await App.call('update.check'));
      } catch {}
    });
    App.call('update.check').then(paint).catch(() => {});
  }

  // Locked, opened, or locked for another reason while the app is running: start again on the
  // right screen. (app.lock also saves first, so the new page sees the same thing.)
  async function reloadIfChanged() {
    const lock = await window.orbit.call('app.lock').catch(() => undefined);
    if (lock === undefined || ((lock && lock.kind) || '') === kind) return false;
    location.reload();
    return true;
  }
  async function follow(gate) {
    if ((gate || '') !== kind) await reloadIfChanged();
  }

  return { show, follow };
})();
