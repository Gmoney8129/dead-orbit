// Command Console — theme, notifications, sync, crew and data settings.
Views.settings = (() => {
  const { esc, fmt, icons, primary } = UI;
  let root = null;
  const THEMES = { Dark: 'Deep space, cyan instruments', Nebula: 'Violet nebula glow', Eclipse: 'Black sun, solar-orange corona' };
  const MS = [[604800, 'T-7d'], [259200, 'T-3d'], [86400, 'T-24h'], [43200, 'T-12h'], [3600, 'T-1h'], [900, 'T-15m']];

  const tog = (id, on, label, disabled = false) =>
    `<label class="tog"><input type="checkbox" id="${id}" ${on ? 'checked' : ''} ${disabled ? 'disabled' : ''}><span class="track"><span class="knob"></span></span><span>${label}</span></label>`;

  function render(el) {
    root = el;
    const p = App.S.prefs;
    const admin = App.can('sync');
    const web = App.S.boot.platform === 'web';
    const lanOk = App.S.lan.available !== false;
    root.innerHTML = `
      <div class="console">
        <div class="view-head"><div><h1>Command Console</h1><div class="sub">Systems configuration</div></div></div>
        <div class="console-grid scroll">
          <section class="panel" style="--i:0">
            <div class="panel-title">Theme Selection</div>
            <div class="theme-list">${Object.entries(THEMES).map(([t, d]) => `
              <label class="theme-opt radio">
                <input type="radio" name="theme" value="${t}" ${p.theme === t ? 'checked' : ''}><span class="ring"></span>
                <span class="theme-prev tp-${t.toLowerCase()}"><i></i><i></i><i></i><b></b></span>
                <span><b>${t}</b><small>${d}</small></span>
              </label>`).join('')}</div>
            <div class="tog-list">
              ${tog('p-motion', p.motion !== false, 'Animations (off uses the least CPU)')}
              ${tog('p-sound', p.sound !== false, 'Console sound cues')}
              ${tog('p-clock', !!p.clock24, '24-hour clock (13:00 instead of 1:00 PM)')}
            </div>
          </section>

          <section class="panel" style="--i:1">
            <div class="panel-title">Notifications</div>
            <div class="tog-list">
              ${tog('n-on', p.notifications.enabled, 'T-minus alerts on')}
              ${tog('n-desk', p.notifications.desktop, web ? 'Phone notifications too' : 'Desktop notifications too')}
            </div>
            <div class="field" style="margin-top:14px"><span class="label">Default alerts for new missions</span>
              <div class="ms-row">${MS.map(([s, l]) => `<label class="chk"><input type="checkbox" value="${s}" ${p.notifications.milestones.includes(s) ? 'checked' : ''}><span class="box"><svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3L13 4.5"/></svg></span>${l}</label>`).join('')}</div>
            </div>
            <button class="btn-secondary" id="n-test">${'Send test alert'}</button>
          </section>

          ${lanOk ? `<section class="panel" style="--i:2">
            <div class="panel-title">LAN Sync<span class="grow"></span><span class="count" id="lan-state"></span></div>
            <p class="hint">Copies of Dead Orbit on the same network that share a crew passcode find each other and keep missions, supplies and crew in step. Traffic is encrypted with the passcode.</p>
            ${tog('lan-on', App.S.lan.enabled, 'Peer-to-peer sync on this network', !admin)}
            <div class="row" style="margin-top:14px">
              <div class="field"><label>Crew passcode</label><input class="holo" type="password" id="lan-pass" placeholder="${App.S.lan.hasPasscode ? '•••••• (set)' : 'At least 4 characters'}" ${admin ? '' : 'disabled'}></div>
            </div>
            <div class="console-actions">
              <button class="btn-secondary" id="lan-save" ${admin ? '' : 'disabled'}>Apply</button>
              <button class="btn-secondary" id="lan-sync">${'Sync now'}</button>
            </div>
            <div class="peer-list" id="lan-peers"></div>
          </section>` : ''}

          <section class="panel" style="--i:3">
            <div class="panel-title">Internet Crew Link<span class="grow"></span><span class="count" id="cloud-state"></span></div>
            <div id="cl-body"></div>
          </section>

          <section class="panel" style="--i:4">
            <div class="panel-title">Rank & Permissions</div>
            <div class="me-row"><span class="avatar">${esc(UI.initials(App.S.me.name))}</span><div><b>${esc(App.S.me.name)}</b>${UI.rankBadge(App.S.me.role)}</div></div>
            <p class="hint">${App.S.users.length} crew on the roster. Generals and Administrators assign ranks and grant or remove permissions from the Crew Roster.</p>
            <button class="btn-secondary" data-go="crew">Open Crew Roster</button>
          </section>

          <section class="panel" style="--i:5">
            <div class="panel-title">Data Vault</div>
            <div class="vault">
              <div><span class="label">Storage</span><div>SQLite, ${App.S.boot.storage.encrypted === 'web' ? 'AES-256 encrypted, kept in this app on this device' : App.S.boot.storage.encrypted === true ? 'AES-256 encrypted with a key held by the system keystore' : 'encrypted (no system keystore available: key stored beside the data)'}</div></div>
              <div><span class="label">Location</span><div class="mono">${esc(App.S.boot.storage.dir)}</div></div>
              <div><span class="label">Version</span><div>Dead Orbit ${esc(App.S.boot.version)}</div></div>
            </div>
            ${web ? '' : '<button class="btn-secondary" id="open-data">Open data folder</button>'}
          </section>
        </div>
      </div>`;

    const savePrefs = async (patch) => {
      try {
        App.S.prefs = await App.call('prefs.set', patch);
        App.applyPrefs();
      } catch {}
    };
    UI.$$('input[name="theme"]', root).forEach((r) => r.addEventListener('change', () => savePrefs({ theme: r.value })));
    root.querySelector('#p-motion').addEventListener('change', (e) => savePrefs({ motion: e.target.checked }));
    root.querySelector('#p-sound').addEventListener('change', (e) => savePrefs({ sound: e.target.checked }));
    root.querySelector('#p-clock').addEventListener('change', async (e) => {
      await savePrefs({ clock24: e.target.checked });
      UI.toast('Clock set', e.target.checked ? '24-hour: 13:00' : '12-hour: 1:00 PM');
    });
    root.querySelector('#n-on').addEventListener('change', (e) => savePrefs({ notifications: { enabled: e.target.checked } }));
    root.querySelector('#n-desk').addEventListener('change', async (e) => {
      // Phones/browsers only show notifications after the person allows them.
      if (web && e.target.checked && 'Notification' in window && Notification.permission !== 'granted') {
        const ok = await Notification.requestPermission().catch(() => 'denied');
        if (ok !== 'granted') {
          e.target.checked = false;
          return UI.toast('Notifications blocked', 'Allow notifications for Dead Orbit in your phone or browser settings. On iPhone, add it to the Home Screen first.', 'error');
        }
      }
      savePrefs({ notifications: { desktop: e.target.checked } });
    });
    UI.$$('.ms-row input', root).forEach((c) => c.addEventListener('change', () => {
      const ms = UI.$$('.ms-row input:checked', root).map((i) => Number(i.value));
      if (!ms.length) { c.checked = true; return UI.toast('Keep at least one alert', '', 'error'); }
      savePrefs({ notifications: { milestones: ms } });
    }));
    root.querySelector('#n-test').addEventListener('click', () => App.call('app.testAlert').catch(() => {}));
    if (!web) root.querySelector('#open-data').addEventListener('click', () => App.call('app.openDataFolder').catch(() => {}));

    // LAN (desktop only)
    if (lanOk) {
    const lanApply = async () => {
      const pass = root.querySelector('#lan-pass');
      try {
        App.S.lan = await App.call('lan.configure', { enabled: root.querySelector('#lan-on').checked, passcode: pass.value });
        pass.value = '';
        pass.placeholder = App.S.lan.hasPasscode ? '•••••• (set)' : 'At least 4 characters';
        UI.toast('LAN sync', App.S.lan.running ? `Listening on port ${App.S.lan.port}` : 'Off');
        App.paintBadge();
        onSync();
      } catch {
        root.querySelector('#lan-on').checked = App.S.lan.enabled;
        UI.shake(pass);
      }
    };
    root.querySelector('#lan-on').addEventListener('change', lanApply);
    root.querySelector('#lan-save').addEventListener('click', lanApply);
    root.querySelector('#lan-sync').addEventListener('click', async () => {
      try {
        const r = await App.call('lan.syncNow');
        UI.toast('LAN sync complete', r.peers ? `${r.peers} peer${r.peers === 1 ? '' : 's'}, ${r.changed} change${r.changed === 1 ? '' : 's'} received${r.errors.length ? ' · ' + r.errors[0] : ''}` : 'No peers found yet', r.errors.length ? 'error' : 'info');
      } catch {}
    });
    }

    paintCloud();
    onSync();
  }

  // Live sync status (peers, cloud sign-in).
  function onSync() {
    if (!root || !root.isConnected) return;
    const lan = App.S.lan;
    if (root.querySelector('#lan-state')) {
    root.querySelector('#lan-state').textContent = lan.running ? `online · port ${lan.port || '—'}` : 'offline';
    const peers = lan.peers || [];
    root.querySelector('#lan-peers').innerHTML = lan.running
      ? (peers.length ? peers.map((p) => `<div class="peer"><span class="sync-dot on"></span><b>${esc(p.name)}</b><span>${esc(p.address)}:${p.port}</span><small>${p.lastSync ? 'synced ' + fmt.time(p.lastSync) : 'found'}</small></div>`).join('')
        : '<div class="peer-wait"><span class="sync-dot on"></span>Scanning for crew on this network…</div>')
      : '';
    }
    const c = App.S.cloud;
    root.querySelector('#cloud-state').textContent = c.member ? (c.signedIn ? 'linked' : 'signed out') : 'not set up';
    // Only redraw the panel when its mode changes, so typing isn't wiped by status pings.
    const mode = c.member ? (c.signedIn ? 'linked' : 'signin') : 'setup';
    const body = root.querySelector('#cl-body');
    if (body.dataset.mode !== mode) paintCloud();
    else if (mode === 'linked') paintLinked();
  }

  // Internet crew link: set up (host), sign back in, or linked.
  function paintCloud() {
    const c = App.S.cloud;
    const admin = App.can('sync');
    const body = root.querySelector('#cl-body');
    const mode = c.member ? (c.signedIn ? 'linked' : 'signin') : 'setup';
    body.dataset.mode = mode;
    const creds = `<div class="row"><div class="field"><label>Email</label><input class="holo" id="cl-email" type="email" autocomplete="username"></div>
      <div class="field"><label>Password</label><input class="holo" type="password" id="cl-pw" autocomplete="current-password" placeholder="At least 6 characters"></div></div>`;

    if (mode === 'setup') {
      body.innerHTML = `<p class="hint">Lets crew on other networks join with an invite code, RSVP and chat. Runs on your own free Supabase project: create one, run <span class="orb">docs/supabase_schema.sql</span> in its SQL editor, then paste the project URL and anon key here. Full steps: <span class="orb">docs/Internet_Setup.md</span>.</p>
        <p class="hint">Joining someone else's crew instead? Use <b>Crew → Join</b> with their invite code.</p>
        <div class="field"><label>Supabase project URL</label><input class="holo" id="cl-url" placeholder="https://xyz.supabase.co" value="${esc(c.config.url || '')}" ${admin ? '' : 'disabled'}></div>
        <div class="field"><label>Anon (public) key</label><input class="holo" id="cl-key" placeholder="eyJ…" value="${esc(c.config.anonKey || '')}" ${admin ? '' : 'disabled'}></div>
        <div class="field"><label>Crew name</label><input class="holo" id="cl-name" maxlength="60" placeholder="e.g. Orbit Squadron" value="${esc(c.config.crewName || '')}" ${admin ? '' : 'disabled'}></div>
        <span class="label">Your crew login</span>
        ${creds}
        ${c.error ? `<div class="err">${esc(c.error)}</div>` : ''}
        <div class="console-actions">${primary(`${icons.link} Create crew`, `id="cl-create" ${admin ? '' : 'disabled'}`)}</div>`;
      const create = body.querySelector('#cl-create');
      create.addEventListener('click', async () => {
        const f = (id) => body.querySelector(id);
        for (const id of ['#cl-url', '#cl-key', '#cl-email', '#cl-pw']) {
          if (!f(id).value.trim()) { f(id).classList.add('error'); UI.shake(f(id)); f(id).focus(); return; }
        }
        create.disabled = true;
        try {
          await App.call('cloud.configure', { url: f('#cl-url').value, anonKey: f('#cl-key').value, crewName: f('#cl-name').value });
          App.S.cloud = await App.call('cloud.createCrew', f('#cl-email').value.trim(), f('#cl-pw').value);
          UI.toast('Crew online', `${App.S.cloud.crewName || 'Your crew'} is linked. Invite people from the Crew Roster.`);
          App.paintBadge();
          onSync();
        } catch {} finally { create.disabled = false; }
      });
      return;
    }

    if (mode === 'signin') {
      body.innerHTML = `<p class="hint">This console belongs to <b>${esc(c.crewName || 'a crew')}</b> but is signed out, so nothing is syncing. Sign in with your crew login.</p>
        ${creds}
        <div class="console-actions"><button class="btn-secondary" id="cl-in">Sign in</button></div>`;
      body.querySelector('#cl-in').addEventListener('click', async () => {
        try {
          App.S.cloud = await App.call('cloud.signIn', body.querySelector('#cl-email').value.trim(), body.querySelector('#cl-pw').value);
          UI.toast('Crew link established', App.S.cloud.email);
          App.paintBadge();
          onSync();
        } catch { UI.shake(body.querySelector('#cl-pw')); }
      });
      return;
    }

    body.innerHTML = `<div class="cl-crew"><span class="orb">${esc(c.crewName || 'Dead Orbit crew')}</span><small>${esc((c.config.url || '').replace(/^https?:\/\//, ''))}</small></div>
      <div class="cl-status" id="cl-status"></div>
      <div class="console-actions">
        <button class="btn-secondary" id="cl-sync">Sync now</button>
        <button class="btn-secondary" data-go="crew" data-tab="invite" ${App.can('invite') ? '' : 'disabled'}>Invite crew</button>
        <button class="btn-ghost" id="cl-out">Sign out</button>
      </div>`;
    paintLinked();
    body.querySelector('#cl-sync').addEventListener('click', async () => {
      const s = await App.call('cloud.syncNow').catch(() => null);
      if (!s) return;
      App.S.cloud = s;
      UI.toast(s.error ? 'Sync problem' : 'Crew synced', s.error || 'Up to date with the crew', s.error ? 'error' : 'info');
      onSync();
    });
    body.querySelector('#cl-out').addEventListener('click', async () => {
      if (c.anonymous) {
        const ok = await UI.confirm({ title: 'Leave the crew link', text: 'You joined without an email, so there is nothing to sign back in with. To reconnect later you will need an invite code (Crew → Join). Your data on this device stays.', ok: 'Leave', danger: true });
        if (!ok) return;
      }
      App.S.cloud = await App.call('cloud.signOut');
      App.paintBadge();
      onSync();
    });
  }

  function paintLinked() {
    const c = App.S.cloud;
    const el = root.querySelector('#cl-status');
    if (!el) return;
    el.innerHTML = `<span class="sync-dot on"></span>${c.anonymous ? `Linked as <b>${esc(App.S.me ? App.S.me.name : '')}</b> · login kept on this device` : `Signed in as <b>${esc(c.email || '')}</b>`}${c.lastSync ? ` · synced ${fmt.time(c.lastSync)}` : ''}${c.error ? `<div class="err">${esc(c.error)}</div>` : ''}`;
  }

  return { render, onSync };
})();
