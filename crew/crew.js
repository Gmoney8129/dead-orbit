// Crew Roster — holographic ID cards, ranks and permissions, invites and joining.
Views.crew = (() => {
  const { esc, icons, initials, primary } = UI;
  let root = null;
  let openId = null; // card whose rank/permission editor is open
  let tab = null;
  let inviteCode = '', inviteUntil = 0; // codes last 24 hours (inviteUntil: when this one stops working)
  let follow = false; // after a rank change the open card moves: keep it in view
  let linked = null; // profiles with a login linked on the crew server (Generals/Administrators; null = unknown)
  let linkedAt = 0;
  let blocked = null; // who is blocked from the crew (null: not loaded)

  // Ask the crew server (when it checks ranks) which profiles have a login, at most every 30 s.
  async function loadLinked(force) {
    const c = App.S.cloud || {};
    if (!App.can('ranks') || !c.ranksChecked || !c.member) { linked = null; return; }
    if (!force && Date.now() - linkedAt < 30e3) return;
    linkedAt = Date.now();
    const ids = await App.call('cloud.linked').catch(() => null);
    linked = ids ? new Set(ids) : null;
    if (root && root.isConnected) paintGrid();
  }

  const tick = '<span class="box"><svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3L13 4.5"/></svg></span>';
  const boot = () => App.S.boot;
  // Blocking goes through a crew server that checks ranks; Generals and Administrators only.
  const canBlock = () => { const c = App.S.cloud || {}; return App.can('ranks') && !!c.ranksChecked && !!c.member; };

  function render(el, params = {}) {
    root = el;
    if (params.tab) tab = params.tab;
    if (!tab) tab = App.can('ranks') ? 'enlist' : App.S.cloud && App.S.cloud.member ? 'ranks' : 'join';
    root.innerHTML = `
      <div class="crew">
        <div class="view-head"><div><h1>Crew Roster</h1><div class="sub"><span id="cr-sub"></span><span id="cr-online"></span></div></div><span class="grow"></span><button class="btn-secondary" id="cr-sync" title="Fetch the newest roster from your crew now (Internet Crew Link and LAN Sync)">${icons.sync}<span>Sync</span></button></div>
        <div class="crew-main">
          <div class="crew-grid scroll" id="cr-grid"></div>
          <aside class="panel crew-side" style="--i:1">
            <div class="side-tabs" id="cr-tabs"></div>
            <div id="cr-side" class="crew-side-body scroll"></div>
          </aside>
        </div>
      </div>`;
    root.querySelector('#cr-tabs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-tab]');
      if (b) { tab = b.dataset.tab; if (tab === 'blocked') blocked = null; paintSide(); }
    });
    root.querySelector('#cr-sync').addEventListener('click', syncNow);
    const grid = root.querySelector('#cr-grid');
    grid.addEventListener('click', onCard);
    grid.addEventListener('change', onPerm);
    grid.addEventListener('mousemove', tilt);
    grid.addEventListener('mouseleave', () => UI.$$('.crew-card', root).forEach((c) => (c.style.transform = '')));
    refresh();
  }

  // Cards turn slightly toward the cursor (not while one is open for editing).
  function tilt(e) {
    const card = e.target.closest('.crew-card');
    UI.$$('.crew-card', root).forEach((c) => { if (c !== card) c.style.transform = ''; });
    if (!card || card.classList.contains('open')) return;
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    card.style.transform = `perspective(700px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg) translateY(-3px)`;
    card.style.setProperty('--gx', (x + 0.5) * 100 + '%');
    card.style.setProperty('--gy', (y + 0.5) * 100 + '%');
  }

  async function onCard(e) {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const id = b.closest('.crew-card').dataset.id;
    const u = App.S.users.find((x) => x.id === id);
    const act = b.dataset.act;
    try {
      if (act === 'manage') {
        openId = openId === id ? null : id;
        paintGrid();
        // Bring the whole editor into view (it can open below the fold).
        const card = openId && root.querySelector(`.crew-card[data-id="${openId}"]`);
        if (card) setTimeout(() => card.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 60);
        return;
      }
      if (act === 'rank') {
        const rank = b.dataset.rank;
        if (rank === u.role) return;
        follow = true;
        const r = await App.call('users.setRank', id, rank);
        const up = boot().ranks.indexOf(rank) > boot().ranks.indexOf(u.role);
        UI.toast(up ? 'Promotion confirmed' : 'Rank adjusted', `${r.name} is now ${r.role}`);
      }
      if (act === 'unlink') {
        const ok = await UI.confirm({ title: `Reset ${u.name}'s login`, text: `The crew server lets go of the login linked to ${u.name}. For the next 7 days the next app that signs in as ${u.name} gets the profile, so use this when someone else took it or ${u.name} lost their login. If someone keeps taking it, remove them from the crew in Supabase (Authentication → Users).`, ok: 'Reset login', danger: true });
        if (!ok) return;
        await App.call('cloud.unlink', id);
        UI.toast('Login reset', `${u.name}'s app links again on its next sync`);
        await loadLinked(true);
        return;
      }
      if (act === 'reset') {
        const r = await App.call('users.resetPermissions', id);
        UI.toast('Permissions reset', `${r.name} has the standard ${r.role} permissions`);
      }
      if (act === 'remove') {
        const ok = await UI.confirm({ title: 'Remove crew member', text: `Remove ${u.name} from the roster? Their supply assignments and RSVPs are cleared.${!canBlock() ? '' : App.S.cloud.canRemove ? ' If they have a login, it stops working and the invite code changes. To come back they need a new code and start as a Recruit. To keep them out for good, use Block instead.' : ' To also keep them out of the app, use Block instead.'}`, ok: 'Remove', danger: true });
        if (ok) {
          const sent = await App.call('users.remove', id);
          inviteCode = '';
          UI.toast('Crew member removed', sent ? u.name : `${u.name}. The crew server hears about it when you are connected again.`, sent ? 'info' : 'warn');
          if (openId === id) openId = null;
        }
      }
      if (act === 'block') { await blockDialog(u); return; }
      if (act === 'resetpw') { await resetDialog(u); return; }
      if (act === 'use') {
        const me = App.S.me;
        const owner = (boot().consoleOwner || me || {}).name || 'yourself';
        const ok = await UI.confirm({
          title: `Act as ${u.name}?`,
          text: `This computer will act as ${u.name} (${u.role}) instead of ${me ? me.name : 'you'}. Everything done here, messages, supplies, ranks, is done as ${u.name}, with only ${u.name}'s permissions. Nobody else's account changes. To return, use "Back to ${owner}" next to the name in the top bar.`,
          ok: `Act as ${u.name}`,
        });
        if (!ok) return;
        await App.call('users.setCurrent', id);
        openId = null;
        App.reload(); // a setting change sends no 'changed' event
        UI.toast('Console handed over', `This computer now acts as ${u.name}`);
      }
    } catch {}
  }

  async function onPerm(e) {
    const sd = e.target.closest('input[data-super]');
    if (sd) {
      const card = sd.closest('.crew-card');
      try {
        const r = await App.call('users.setSuper', card.dataset.id, sd.checked), d = card.querySelector('input[data-rainbow]');
        if (sd.checked && d) d.checked = true;
        UI.toast(sd.checked ? 'Super Donor' : 'Not a Super Donor any more', sd.checked ? `${r.name} can fly the Javelin and the Bengal and has every donor extra now` : `${r.name} keeps the donor extras`);
      } catch { sd.checked = !sd.checked; }
      return;
    }
    const rb = e.target.closest('input[data-rainbow]');
    if (rb) {
      try {
        const r = await App.call('users.setRainbow', rb.closest('.crew-card').dataset.id, rb.checked);
        const s = rb.closest('.crew-card').querySelector('input[data-super]'); if (!rb.checked && s) s.checked = false;
        UI.toast(rb.checked ? 'Donor extras turned on' : 'Donor extras turned off', rb.checked ? `${r.name} can pick every donor theme, background, starship and effect in Settings now` : `${r.name}'s donor looks go back to the plain ones`);
      } catch { rb.checked = !rb.checked; }
      return;
    }
    const box = e.target.closest('input[data-perm]');
    if (!box) return;
    const id = box.closest('.crew-card').dataset.id;
    try {
      const r = await App.call('users.setPermission', id, box.dataset.perm, box.checked);
      UI.toast(box.checked ? 'Permission granted' : 'Permission removed', `${r.name}: ${boot().permissions[box.dataset.perm]}`);
    } catch { box.checked = !box.checked; }
  }

  function editor(u) {
    const b = boot();
    const top = b.topRanks.includes(u.role);
    const me = App.S.me;
    const custom = Object.keys(u.overrides || {});
    return `<div class="cc-edit">
      <span class="label">Rank</span>
      <div class="rank-pick">${b.ranks.map((r) => `<button class="rp ${r === u.role ? 'on' : ''} k-${UI.rankSlug(r)}" data-act="rank" data-rank="${esc(r)}">${UI.insignia(r)}<span>${esc(r)}</span></button>`).join('')}</div>
      <span class="label">Permissions${custom.length ? ` <em class="custom-note">${custom.length} custom</em>` : ''}</span>
      ${top
        ? `<div class="perm-top">${esc(u.role)}s hold every permission, including assigning ranks and permissions.</div>`
        : `<div class="perm-grid">${Object.entries(b.permissions).map(([p, d]) => `
            <label class="chk ${p in (u.overrides || {}) ? 'custom' : ''}" title="${p in (u.overrides || {}) ? 'Changed from the ' + esc(u.role) + ' default' : 'Standard for ' + esc(u.role)}">
              <input type="checkbox" data-perm="${p}" ${u.can.includes(p) ? 'checked' : ''}>${tick}<span>${esc(d)}</span></label>`).join('')}</div>`}
      ${me && me.role === 'Administrator' ? `<span class="label">Donor</span>
      <label class="chk rb-grant" title="For someone who donated. They pick them in Settings; untick to take them back"><input type="checkbox" data-rainbow ${u.rainbow ? 'checked' : ''}>${tick}<span>Donor: the special themes, backgrounds, starships and effects (♥)</span></label>
      <label class="chk rb-grant" title="The donor extras and more: also turns Donor on"><input type="checkbox" data-super ${u.superDonor ? 'checked' : ''}>${tick}<span>Super Donor: the Javelin, the Bengal, the fighter squadron and more (★)</span></label>` : ''}
      <div class="cc-edit-foot">
        ${custom.length && !top ? '<button class="btn-ghost" data-act="reset">Reset to rank defaults</button>' : ''}
        ${linked && me && me.id !== u.id ? `<button class="btn-ghost" data-act="unlink" title="Free this profile on the crew server so the right person's app can link it again">Reset login</button>` : ''}
        ${me && me.id !== u.id ? `<button class="btn-ghost" data-act="use" title="Make this computer act as ${esc(u.name)} (asks first)">Use console</button>` : ''}
        ${canBlock() && me && me.id !== u.id ? resetButton(u, me) : ''}
        ${canBlock() && me && me.id !== u.id ? blockButton(u, me) : ''}
        <button class="btn-ghost danger" data-act="remove" ${me && me.id === u.id ? 'disabled title="You are on this console"' : ''}>${icons.trash} Remove</button>
      </div>
    </div>`;
  }

  function blockButton(u, me) {
    const why = boot().topRanks.includes(u.role) && me.role !== 'Administrator' ? 'Only an Administrator can block a General or an Administrator'
      : linked && !linked.has(u.id) ? 'No login is linked to this profile, so there is nothing to block. Use Remove instead.' : '';
    return `<button class="btn-ghost danger" data-act="block" ${why ? `disabled title="${why}"` : `title="Lock ${esc(u.name)} out of the crew, the app and the phone app"`}>${icons.lock || ''} Block</button>`;
  }

  function resetButton(u, me) {
    const why = boot().topRanks.includes(u.role) && me.role !== 'Administrator' ? 'Only an Administrator can reset a General\'s or an Administrator\'s password'
      : linked && !linked.has(u.id) ? 'No login is linked to this profile, so there is no password to reset' : '';
    return `<button class="btn-ghost" data-act="resetpw" ${why ? `disabled title="${why}"` : `title="Make a one-time code ${esc(u.name)} uses to set a new password"`}>${icons.lock || ''} Reset password</button>`;
  }

  // Reset password: a one-time code for someone who forgot theirs. They enter it on the sign-in
  // screen (Forgot your password?) with their email and a new password.
  async function resetDialog(u) {
    if (!App.S.cloud.canReset) {
      if (await UI.confirm({ title: 'One step first', text: NEEDS_SQL, ok: 'Open Settings' })) App.go('settings');
      return;
    }
    const ok = await UI.confirm({ title: `Reset ${u.name}'s password`, text: `You get a one-time code to send ${u.name}, for example in a Discord message. On the sign-in screen they press Forgot your password? and enter their email, the code and a new password. The code works once, for 24 hours. Their current password keeps working until they use it.`, ok: 'Make code' });
    if (!ok) return;
    const r = await App.call('crew.resetCode', u.id);
    const text = `Your Dead Orbit reset code: ${r.code}\nOn the sign-in screen press "Forgot your password?", then enter your email, this code and a new password. It works once, until ${UI.fmt.full(r.expires)}.`;
    await new Promise((resolve) => {
      const back = document.createElement('div');
      back.className = 'modal-back';
      back.innerHTML = `<div class="panel modal bk-modal" role="dialog" aria-label="Reset code for ${esc(u.name)}"><div class="panel-title">Reset code for ${esc(u.name)}</div>
        <div class="rp-code orb" id="rp-code">${esc(r.code)}</div>
        <p>Send this to ${esc(u.name)}${r.email ? ` (their login is ${esc(r.email)})` : ''}. It works once, until ${esc(UI.fmt.full(r.expires))}. Making a new code cancels this one.</p>
        <p class="side-note">On the sign-in screen they press <b>Forgot your password?</b> and enter their email, this code and a new password. Their other devices are signed out.</p>
        <div class="actions"><button class="btn-secondary" data-copy>${icons.copy}<span>Copy message</span></button><button class="btn-secondary" data-no>Done</button></div></div>`;
      const done = () => { back.remove(); removeEventListener('keydown', onKey); resolve(); };
      const onKey = (e) => { if (e.key === 'Escape') done(); };
      back.addEventListener('click', async (e) => {
        if (e.target === back || e.target.closest('[data-no]')) done();
        else if (e.target.closest('[data-copy]')) {
          try { await navigator.clipboard.writeText(text); UI.toast('Copied', `Paste it in a message to ${u.name}`); } catch { UI.toast('Could not copy', 'Your system blocked the clipboard.', 'warn'); }
        }
      });
      addEventListener('keydown', onKey);
      document.body.appendChild(back);
    });
  }

  const NEEDS_SQL = 'The crew server needs the newest setup SQL first. Open Settings → Internet Crew Link, press Copy setup SQL, paste it into the Supabase SQL Editor and click Run. Nothing on the crew is lost.';

  // Block someone: a reason they will see, and whether the invite code changes too.
  async function blockDialog(u) {
    if (!App.S.cloud.canBlock) {
      if (await UI.confirm({ title: 'One step first', text: NEEDS_SQL, ok: 'Open Settings' })) App.go('settings');
      return;
    }
    const pick = await new Promise((resolve) => {
      const back = document.createElement('div');
      back.className = 'modal-back';
      back.innerHTML = `<div class="panel modal bk-modal" role="dialog" aria-label="Block ${esc(u.name)}"><div class="panel-title">Block ${esc(u.name)}</div>
        <p>${esc(u.name)} is taken off the crew and Dead Orbit locks on their computer and phone, usually within 15 seconds. Signing in or joining again from the same device is refused. What they already posted stays, and you can unblock them later.</p>
        <div class="field"><label>Reason (they will see this)</label><input class="holo" id="bk-why" maxlength="200" placeholder="Optional"></div>
        <label class="chk"><input type="checkbox" id="bk-code" checked>${tick}<span>Also change the invite code</span></label>
        <div class="hint">Invite codes you sent before stop working, so ${esc(u.name)} can't use an old one. Everyone already on the crew stays on it.</div>
        <div class="actions"><button class="btn-secondary" data-no>Cancel</button><button class="btn-danger" data-yes>Block</button></div></div>`;
      const done = (v) => { back.remove(); removeEventListener('keydown', onKey); resolve(v); };
      const onKey = (e) => { if (e.key === 'Escape') done(null); };
      back.addEventListener('click', (e) => {
        if (e.target === back || e.target.closest('[data-no]')) done(null);
        else if (e.target.closest('[data-yes]')) done({ reason: back.querySelector('#bk-why').value, newCode: back.querySelector('#bk-code').checked });
      });
      addEventListener('keydown', onKey);
      document.body.appendChild(back);
      back.querySelector('#bk-why').focus();
    });
    if (!pick) return;
    await App.call('crew.block', { id: u.id, ...pick });
    if (pick.newCode) inviteCode = '';
    openId = null;
    tab = 'blocked';
    await App.load();
    refresh();
    await loadBlocked();
    UI.toast('Blocked', `${u.name} is locked out of the crew${pick.newCode ? '. Old invite codes no longer work' : ''}`);
  }

  // --- Blocked: who is locked out, and the way back in.
  function blockedHtml() {
    if (!App.S.cloud.canBlock) return `<div class="empty"><span class="orb">One step first</span>${NEEDS_SQL}</div><div style="text-align:center">${primary('Open Settings', 'data-go="settings"')}</div>`;
    if (!blocked) return '<div class="empty">Asking the crew server…</div>';
    if (!blocked.length) return '<div class="empty"><span class="orb">Nobody is blocked</span>To block someone, open Rank & permissions on their card and press Block.</div>';
    return '<p class="side-note">Unblocking brings back the same profile and rank, and their app opens again by itself.</p>' + blocked.map((b) => `
      <div class="bk-row" data-block="${esc(b.id)}">
        <div class="bk-top"><b>${esc(b.name)}</b>${UI.rankBadge(b.role)}</div>
        <p>${b.reason ? esc(b.reason) : 'No reason given'}</p>
        <small>Blocked by ${esc(b.by || 'someone who left')} · ${UI.fmt.full(b.at)}</small>
        <button class="btn-secondary" data-unblock>Unblock</button>
      </div>`).join('');
  }
  function wireBlocked(side) {
    if (App.S.cloud.canBlock && !blocked) loadBlocked();
    UI.$$('[data-unblock]', side).forEach((btn) => btn.addEventListener('click', async () => {
      const b = blocked.find((x) => x.id === btn.closest('[data-block]').dataset.block);
      if (!(await UI.confirm({ title: `Unblock ${b.name}?`, text: `${b.name} comes back to the crew as ${b.role}, with the same profile.`, ok: 'Unblock' }))) return;
      btn.disabled = true;
      try {
        await App.call('crew.unblock', b.id);
        await App.load();
        refresh();
        UI.toast('Unblocked', `${b.name} is back on the crew`);
      } catch {}
      await loadBlocked();
    }));
  }
  async function loadBlocked() {
    blocked = (await App.call('crew.blocked').catch(() => null)) || blocked || [];
    if (root && root.isConnected && tab === 'blocked') paintSide();
  }

  function paintGrid() {
    const ranks = App.can('ranks');
    const me = App.S.me;
    const users = App.S.users.slice().sort((a, b) => b.level - a.level || a.name.localeCompare(b.name));
    if (openId && !users.some((u) => u.id === openId)) openId = null;
    const grid = root.querySelector('#cr-grid');
    if (!grid) return; // another tab was opened before this repaint came
    const keep = grid.scrollTop; // a sync repaint must not jump back to the top
    grid.innerHTML = users.map((u, k) => `
      <div class="crew-card k-${UI.rankSlug(u.role)} ${me && me.id === u.id ? 'me' : ''} ${ranks && openId === u.id ? 'open' : ''}" data-id="${u.id}" style="--k:${k}">
        <div class="cc-holo"></div>
        <div class="cc-top"><span class="cc-org orb">DEAD ORBIT · CREW ID</span>${me && me.id === u.id ? '<span class="cc-here orb">On console</span>' : ''}</div>
        <div class="cc-main">
          <div class="cc-av"><div class="avatar big">${esc(initials(u.name))}</div><span class="on-dot cc-pres" data-u="${u.id}"></span></div>
          <div class="cc-id"><b>${esc(u.name)}</b><span class="orb">${esc(u.callsign || '—')}</span>${UI.rankBadge(u.role)}<small class="cc-seen" data-seen="${u.id}"></small>${linked ? `<small class="cc-link ${linked.has(u.id) ? 'on' : ''}">${linked.has(u.id) ? 'Login linked' : 'No login linked'}</small>` : ''}</div>
          <div class="cc-ins">${UI.insignia(u.role)}</div>
        </div>
        ${window.ProfileUI ? profileStrip(u) : ''}
        <div class="cc-code orb">${u.id.slice(0, 8).toUpperCase()}</div>
        ${ranks ? (openId === u.id ? editor(u) : `<div class="cc-actions"><button class="btn-ghost" data-act="manage">${icons.edit} Rank & permissions</button>${Object.keys(u.overrides || {}).length ? '<span class="custom-note">custom permissions</span>' : ''}</div>`) : ''}
      </div>`).join('');
    paintPresence(); // first: its lines make the cards taller
    grid.scrollTop = keep;
    const openCard = follow && openId && grid.querySelector(`.crew-card[data-id="${openId}"]`);
    if (openCard) { follow = false; openCard.scrollIntoView({ block: 'nearest' }); }
    // Cards fly in once; later repaints (sync, rank changes) don't replay it.
    if (!grid.dataset.painted) { grid.dataset.painted = '1'; setTimeout(() => grid.classList.add('calm'), 2500); }
  }

  // The person's profile card bits (src/ui/shared/profiles-ui.js): banner colour, what they do,
  // status, favourite ship, badges
  function profileStrip(u) {
    const c = ProfileUI.card(u.id), list = ProfileUI.badges(u.id);
    if (!c && list.length <= 1) return '';
    const b = c || {};
    return `<div class="cc-prof pb-${esc(b.banner || 'nebula')}">
      ${b.role || b.status || b.title ? `<div class="cc-prof-line">${b.role ? `<span class="pc-role">${esc(b.role)}</span>` : ''}${b.title ? `<span class="pc-title">✦ ${esc(b.title)}</span>` : ''}${b.status ? `<span class="pc-status">“${esc(b.status)}”</span>` : ''}</div>` : ''}
      ${b.ship ? `<div class="cc-prof-ship">${window.ShipPic ? ShipPic.thumb(b.ship, '<span class="pc-shipico">✈</span>') : ''}<span>${esc(b.ship)}</span></div>` : ''}
      <div class="pc-badges">${list.filter((x) => x.id !== 'rank').map((x) => `<span class="pbadge ${b.badge === x.id ? 'on' : ''}" title="${esc(x.label)}">${esc(x.icon)} ${esc(x.label)}</span>`).join('')}</div>
    </div>`;
  }
  window.addEventListener('profiles', () => { if (root && root.isConnected) paintGrid(); });

  // Online dots and "last seen" on each card (also called when a heartbeat arrives).
  function paintPresence() {
    if (!root || !root.isConnected) return;
    UI.$$('.cc-pres', root).forEach((d) => d.classList.toggle('off', !App.isOnline(d.dataset.u)));
    UI.$$('[data-seen]', root).forEach((s) => { s.textContent = App.lastSeen(s.dataset.seen); s.classList.toggle('on', App.isOnline(s.dataset.seen)); });
    const sub = root.querySelector('#cr-online');
    if (sub) sub.textContent = ' · ' + App.S.users.filter((u) => App.isOnline(u.id)).length + ' online';
  }

  function paintTabs() {
    const tabs = [['enlist', 'Enlist'], ['invite', 'Invite'], ['join', 'Join'], ['ranks', 'Ranks'], ...(canBlock() ? [['blocked', 'Blocked']] : [])];
    if (!tabs.some(([k]) => k === tab)) tab = 'ranks';
    const box = root.querySelector('#cr-tabs');
    box.classList.toggle('five', tabs.length > 4);
    box.innerHTML = tabs.map(([k, l]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('');
  }

  function paintSide() {
    paintTabs();
    const side = root.querySelector('#cr-side');
    side.innerHTML = { enlist: enlistHtml, invite: inviteHtml, join: joinHtml, ranks: ranksHtml, blocked: blockedHtml }[tab]();
    ({ enlist: wireEnlist, invite: wireInvite, join: wireJoin, ranks: () => {}, blocked: wireBlocked })[tab](side);
  }

  // --- Enlist: a profile on this console, for someone who won't run the app.
  function enlistHtml() {
    if (!App.can('ranks')) return `<div class="empty"><span class="orb">General or Administrator</span>Only a General or Administrator can enlist crew, assign ranks and change permissions. Your rank is ${esc(App.S.me.role)}.</div>`;
    return `<p class="side-note">Adds a crew profile on this console. To bring in someone with their own copy of Dead Orbit, use <b>Invite</b> instead.</p>
      <div class="field"><label>Name</label><input class="holo" id="c-name" maxlength="60" placeholder="Full name"></div>
      <div class="field"><label>Callsign</label><input class="holo" id="c-call" maxlength="16" placeholder="Optional, e.g. NOVA"></div>
      <div class="field"><span class="label">Rank</span>
        <div class="role-radios">${boot().ranks.map((r) => `<label class="radio"><input type="radio" name="c-role" value="${esc(r)}" ${r === 'Recruit' ? 'checked' : ''}><span class="ring"></span>${UI.rankBadge(r)}</label>`).join('')}</div>
      </div>
      ${primary(`${icons.plus} Enlist`, 'id="c-add"')}`;
  }
  function wireEnlist(side) {
    const add = side.querySelector('#c-add');
    if (!add) return;
    add.addEventListener('click', async () => {
      const n = side.querySelector('#c-name');
      if (!n.value.trim()) { n.classList.add('error'); UI.shake(n); n.focus(); return; }
      try {
        const role = side.querySelector('input[name="c-role"]:checked').value;
        const u = await App.call('users.create', { name: n.value, callsign: side.querySelector('#c-call').value, role });
        UI.toast('Crew enlisted', `${u.name} joins as ${u.role}`);
        n.value = '';
        side.querySelector('#c-call').value = '';
      } catch {}
    });
    side.querySelector('#c-name').addEventListener('keydown', (e) => { if (e.key === 'Enter') add.click(); });
  }

  // --- Invite: a code that lets someone join this crew over the internet.
  function inviteHtml() {
    const c = App.S.cloud || {};
    if (!App.can('invite')) return `<div class="empty"><span class="orb">Commander and up</span>Inviting crew needs the "${esc(boot().permissions.invite)}" permission. Ask a General or Administrator.</div>`;
    if (!c.member) {
      return `<div class="empty"><span class="orb">Internet link offline</span>Set up internet sync and create your crew first. It takes a free Supabase project.</div>
        <div style="text-align:center">${primary(`${icons.link} Open Command Console`, 'data-go="settings"')}</div>`;
    }
    if (inviteCode && inviteUntil && inviteUntil <= Date.now()) inviteCode = '';
    return `<p class="side-note">Send this code to the person you're inviting, along with <b>DeadOrbit.exe</b>. Dead Orbit asks them for the code, an email and password of their choice, and their name. They start as a <b>Recruit</b>.</p>
      ${inviteCode
        ? `<div class="field"><label>Invite code · ${esc(c.crewName || 'Dead Orbit crew')}</label><textarea class="holo invite-code" id="inv-code" readonly rows="5">${esc(inviteCode)}</textarea></div>
           ${inviteUntil ? `<p class="side-note">Works until <b>${esc(new Date(inviteUntil).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }))}</b>. Codes last 24 hours, then a new one is made.</p>` : ''}
           ${primary(`${icons.copy} Copy code`, 'id="inv-copy"')}`
        : primary(`${icons.invite} Generate invite code`, 'id="inv-make"')}
      <p class="side-warn">Anyone with this code can join your crew. Share it only with people you trust.</p>`;
  }
  function wireInvite(side) {
    const make = side.querySelector('#inv-make');
    if (make) make.addEventListener('click', async () => {
      try { const r = await App.call('cloud.invite'); inviteCode = r.code; inviteUntil = r.until || 0; paintSide(); } catch {}
    });
    const copy = side.querySelector('#inv-copy');
    if (copy) copy.addEventListener('click', async () => {
      const ta = side.querySelector('#inv-code');
      try { await navigator.clipboard.writeText(ta.value); } catch { ta.select(); document.execCommand('copy'); }
      UI.toast('Invite copied', 'Paste it into a message to your new crew member.');
    });
  }

  // --- Join: paste an invite code from another crew.
  function joinHtml() {
    const c = App.S.cloud || {};
    return `<p class="side-note">Got an invite code? Paste it here with your login. New to that crew: pick an email and a password and the name they will see. Joined before: use the login you saved and leave the name empty.</p>
      ${c.member ? `<p class="side-warn">This console is already linked to ${esc(c.crewName || 'a crew')}. Joining another crew switches it over.</p>` : ''}
      <div class="field"><label>Invite code</label><textarea class="holo invite-code" id="j-code" rows="3" placeholder="DORB-…"></textarea></div>
      <div class="field"><label>Your name</label><input class="holo" id="j-name" maxlength="60" placeholder="What your crew sees" value="${esc(App.S.me && App.S.me.name !== 'Administrator' ? App.S.me.name : '')}"></div>
      <div class="field"><label>Callsign</label><input class="holo" id="j-call" maxlength="16" placeholder="Optional"></div>
      <div class="field"><label>Email</label><input class="holo" id="j-email" type="email" autocomplete="username"></div>
      <div class="field"><label>Password</label><input class="holo" id="j-pw" type="password" autocomplete="current-password" placeholder="At least 6 characters"></div>
      ${primary(`${icons.link} Join crew`, 'id="j-go"')}`;
  }
  function wireJoin(side) {
    const go = side.querySelector('#j-go');
    go.addEventListener('click', async () => {
      const v = (id) => side.querySelector(id).value.trim();
      const email = v('#j-email'), password = side.querySelector('#j-pw').value;
      for (const id of ['#j-code', '#j-email', '#j-pw']) {
        const f = side.querySelector(id);
        if (!f.value.trim()) { f.classList.add('error'); UI.shake(f); f.focus(); return; }
      }
      go.disabled = true;
      try {
        const r = await App.call('crew.join', { code: v('#j-code'), name: v('#j-name'), callsign: v('#j-call'), ...(email || password ? { email, password } : {}) });
        await App.load();
        tab = 'ranks';
        if (r.restored) UI.toast('Welcome back', `${r.me.name}, you're back on ${r.cloud.crewName || 'the crew'} as ${r.me.role}`);
        else UI.toast('Welcome aboard', `You joined ${r.cloud.crewName || 'the crew'} as ${r.me.role}${r.cloud.anonymous ? '. Save a login in Settings → Internet Crew Link to keep this profile on other devices.' : ''}`);
        App.go('dashboard');
      } catch {} finally { go.disabled = false; }
    });
  }

  // --- Ranks: what each rank can do by default.
  function ranksHtml() {
    const b = boot();
    return `<div class="rank-key">${b.ranks.slice().reverse().map((r) => `
      <div class="rk-row">${UI.rankBadge(r)}
        <small>${b.topRanks.includes(r) ? 'Every permission. Assigns ranks and grants or removes permissions.' : b.rankDefaults[r].map((p) => esc(b.permissions[p])).join(' · ')}</small></div>`).join('')}</div>
      <p class="side-note">A General or Administrator can grant or remove any single permission for one person on top of their rank.</p>`;
  }

  // Sync button: internet crew link and LAN sync, whichever are on, then repaint.
  async function syncNow() {
    const btn = root && root.querySelector('#cr-sync');
    const c = App.S.cloud || {}, lan = App.S.lan || {};
    const cloudOn = !!(c.member && c.signedIn), lanOn = !!lan.running;
    if (!cloudOn && !lanOn) { UI.toast('Nothing to sync', 'Turn on the Internet Crew Link or LAN Sync in Settings to share the roster with your crew.', 'warn'); return; }
    if (btn) { btn.disabled = true; btn.classList.add('spinning'); }
    const errors = [];
    try {
      if (cloudOn) {
        const s = await App.call('cloud.syncNow').catch((e) => ({ error: e.message }));
        if (s && s.error) errors.push(s.error); else if (s) App.S.cloud = s;
      }
      if (lanOn) {
        const r = await App.call('lan.syncNow').catch((e) => ({ errors: [e.message] }));
        if (r && r.errors && r.errors.length) errors.push(r.errors[0]);
      }
      await App.load();
      await loadLinked(true);
      refresh();
      App.paintBadge();
      UI.toast(errors.length ? 'Sync problem' : 'Roster synced', errors[0] || 'Up to date with the crew', errors.length ? 'error' : 'info');
    } finally {
      if (btn && btn.isConnected) { btn.disabled = false; btn.classList.remove('spinning'); }
    }
  }

  function refresh() {
    if (!root || !root.isConnected) return;
    const users = App.S.users;
    const top = users.filter((u) => boot().topRanks.includes(u.role)).length;
    const c = App.S.cloud || {};
    root.querySelector('#cr-sub').textContent = `${users.length} crew · ${top} in command${c.member ? ' · ' + (c.crewName || 'linked') : ''}`;
    paintGrid();
    loadLinked();
    // Keep half-typed forms; only repaint panels that hold no input.
    if (!root.querySelector('#cr-side').children.length || tab === 'ranks' || tab === 'invite') paintSide();
    else paintTabs();
  }

  return { render, refresh, onPresence: paintPresence };
})();
