// Comms — text portal: the all-crew channel, announcements, one channel per mission,
// and private chats (direct messages and request chats). Private chats are for the
// people in them; Generals and Administrators can read them all, read-only.
Views.comms = (() => {
  const { esc, fmt, icons, initials } = UI;
  let root = null;
  let channel = 'crew';
  let shown = []; // message ids currently on screen, in order
  let crewSig = ''; // names/ranks the bubbles were drawn with
  let sending = false;
  let privates = []; // private chats I can open (messages.channels)
  let info = null; // the open private chat (messages.channel)
  let acks = {}; // announcement id -> user ids who acknowledged (Generals/Administrators)
  let picking = false; // the "message someone" list is open

  const top = () => !!App.S.me && ['General', 'Administrator'].includes(App.S.me.role);
  const isPrivate = (c) => /^(dm|rq):/.test(c);
  const known = (c) => c === 'crew' || c === 'announce' || isPrivate(c) || !!App.S.events.find((e) => e.id === c);
  const channelName = (c) => (c === 'crew' ? 'All crew' : c === 'announce' ? 'Announcements' : isPrivate(c) ? (info && info.title) || 'Private chat' : (App.S.events.find((e) => e.id === c) || {}).name || 'Mission');
  // Can I write here? Private chats: only the people in them. Announcements: Generals and Administrators.
  // Request chats: Administrators can write in any of them; Generals only read.
  const admin = () => !!App.S.me && App.S.me.role === 'Administrator';
  const canWrite = () => (channel === 'announce' ? top() : isPrivate(channel) ? !!(info && (info.mine || (info.kind === 'rq' && admin()))) : true);

  function render(el, params = {}) {
    root = el;
    if (params.channel) channel = params.channel;
    if (!known(channel)) channel = 'crew';
    shown = [];
    info = null;
    picking = false;
    root.innerHTML = `
      <div class="comms">
        <section class="panel ch-panel" style="--i:0">
          <div class="panel-title">Channels</div>
          <div class="ch-list scroll" id="ch-list"></div>
          <div class="on-head"><span class="label">Crew online</span><span class="on-count" id="on-count"></span></div>
          <div class="on-list scroll" id="on-list"></div>
          <div class="link-state" id="link-state"></div>
        </section>
        <section class="panel chat-panel" style="--i:1">
          <div class="chat-head" id="chat-head"></div>
          <div class="chat-stream scroll" id="chat-stream"></div>
          <div class="me-bar" id="me-bar"></div>
          <div class="composer">
            <textarea class="holo" id="chat-in" rows="1" maxlength="2000" placeholder="${matchMedia('(max-width: 760px)').matches ? 'Transmit to the crew…' : 'Transmit to the crew…  (Enter to send, Shift+Enter for a new line)'}"></textarea>
            <button class="send-btn" id="chat-send" title="Send">${icons.send}</button>
          </div>
          <div class="composer-note" id="chat-note"></div>
        </section>
      </div>`;
    root.querySelector('#ch-list').addEventListener('click', async (e) => {
      if (e.target.closest('[data-pick]')) {
        picking = !picking;
        paintChannels();
        // On a phone the channels are a sideways strip: bring the people list into view.
        const pick = picking && root.querySelector('.ch-pick');
        if (pick && matchMedia('(max-width: 760px)').matches) pick.scrollIntoView({ inline: 'start', block: 'nearest', behavior: 'smooth' });
        return;
      }
      const d = e.target.closest('[data-dm]');
      if (d) { picking = false; openDm(d.dataset.dm); return; }
      const c = e.target.closest('[data-ch]');
      if (c) switchTo(c.dataset.ch);
    });
    root.querySelector('#on-list').addEventListener('click', (e) => {
      const d = e.target.closest('[data-dm]');
      if (d) openDm(d.dataset.dm);
    });
    const input = root.querySelector('#chat-in');
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendNow(); }
    });
    input.addEventListener('input', () => {
      input.style.height = 'auto';
      input.style.height = Math.min(140, input.scrollHeight) + 'px';
      const left = 2000 - input.value.length;
      root.querySelector('#chat-note').textContent = left < 200 ? `${left} characters left` : '';
    });
    root.querySelector('#chat-send').addEventListener('click', sendNow);
    root.querySelector('#me-bar').addEventListener('click', onMeBar);
    root.querySelector('#me-bar').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); saveMe(); }
      if (e.key === 'Escape') { editingMe = false; paintMe(); }
    });
    root.querySelector('#chat-stream').addEventListener('click', async (e) => {
      const d = e.target.closest('[data-del]');
      if (!d) return;
      const ok = await UI.confirm({ title: 'Delete transmission', text: 'Remove this message for everyone?', ok: 'Delete', danger: true });
      if (ok) App.call('messages.remove', d.dataset.del).catch(() => {});
    });
    window.orbit.call('comms.active', true);
    paintChannels();
    paintHead();
    paintLink();
    paintMe();
    paintComposer();
    loadPrivates();
    if (isPrivate(channel)) loadInfo();
    loadMessages(true);
    paintOnline();
    setTimeout(() => input.focus(), 300);
  }

  // Who is here right now: online first, then by name.
  function paintOnline() {
    if (!root || !root.isConnected) return;
    const box = root.querySelector('#on-list');
    if (!box) return;
    const users = App.S.users.slice().sort((a, b) => App.isOnline(b.id) - App.isOnline(a.id) || a.name.localeCompare(b.name));
    const n = users.filter((u) => App.isOnline(u.id)).length;
    root.querySelector('#on-count').textContent = `${n} of ${users.length}`;
    const meId = App.S.me && App.S.me.id;
    box.innerHTML = users.map((u) => `<div class="on-row ${App.isOnline(u.id) ? '' : 'away'} ${u.id !== meId ? 'can-dm' : ''}" ${u.id !== meId ? `data-dm="${u.id}" title="Message ${esc(u.name)} privately · ${esc(App.lastSeen(u.id))}"` : `title="${esc(App.lastSeen(u.id))}"`}>
      <span class="on-dot ${App.isOnline(u.id) ? '' : 'off'}"></span><b>${esc(u.name)}</b>${u.id === meId ? '<em>you</em>' : ''}<small>${esc(App.isOnline(u.id) ? 'Online' : App.lastSeen(u.id).replace('Last seen ', ''))}</small></div>`).join('');
  }

  async function loadPrivates() {
    try { privates = (await window.orbit.call('messages.channels')) || []; } catch { privates = []; }
    if (root && root.isConnected) paintChannels();
  }
  async function loadInfo() {
    const want = channel;
    try { info = await window.orbit.call('messages.channel', want); } catch { info = null; if (want === channel) return switchTo('crew'); }
    if (want !== channel || !root.isConnected) return;
    paintHead();
    paintComposer();
  }
  async function openDm(userId) {
    try { const v = await App.call('messages.dm', userId); switchTo(v.channel, v); } catch {}
  }

  function switchTo(c, view) {
    if (c === channel && !view) return;
    channel = c;
    shown = [];
    info = view || null;
    root.querySelector('#chat-stream').innerHTML = '';
    paintChannels();
    paintHead();
    paintComposer();
    if (isPrivate(c) && !view) loadInfo();
    loadMessages(true);
    root.querySelector('#chat-in').focus();
  }

  function paintComposer() {
    const input = root.querySelector('#chat-in'), send = root.querySelector('#chat-send');
    const ok = canWrite();
    input.disabled = send.disabled = !ok;
    root.querySelector('.composer').classList.toggle('read-only', !ok);
    const narrow = matchMedia('(max-width: 760px)').matches;
    input.placeholder = !ok
      ? (channel === 'announce' ? 'Only Generals and Administrators post announcements.' : 'Admin view: read only. Only the people in this chat can write here.')
      : channel === 'announce' ? 'Write an announcement: it pops up in the middle of everyone’s app until they acknowledge it.'
      : isPrivate(channel) && info && !info.mine ? 'Write as Administrator: both of them see it…'
      : isPrivate(channel) ? `Private message to ${(info && info.title) || 'them'}…`
      : narrow ? 'Transmit to the crew…' : 'Transmit to the crew…  (Enter to send, Shift+Enter for a new line)';
  }

  function paintChannels() {
    const unread = App.S.unread || {};
    const now = Date.now();
    const upcoming = App.S.events.filter((e) => e.starts_at > now);
    const past = App.S.events.filter((e) => e.starts_at <= now).slice(-5).reverse();
    const row = (id, name, sub, icon) => `
      <button class="ch ${id === channel ? 'on' : ''}" data-ch="${id}">
        <span class="ch-icon">${icon}</span>
        <span class="ch-text"><b>${esc(name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>
        ${unread[id] ? `<span class="ch-unread orb">${unread[id]}</span>` : ''}
      </button>`;
    // The open private chat shows in the list even before its first message.
    const list = privates.slice();
    if (isPrivate(channel) && info && !list.find((p) => p.channel === channel)) list.unshift({ ...info, at: Date.now() });
    const mineDm = list.filter((p) => p.mine && p.kind === 'dm');
    const mineRq = list.filter((p) => p.mine && p.kind === 'rq');
    const others = list.filter((p) => !p.mine);
    const meId = App.S.me && App.S.me.id;
    const crew = App.S.users.filter((u) => u.id !== meId).sort((a, b) => a.name.localeCompare(b.name));
    root.querySelector('#ch-list').innerHTML =
      row('crew', 'All crew', `${App.S.users.length} crew`, icons.crew) +
      row('announce', 'Announcements', top() ? 'Post to everyone' : 'From Generals and Admins', icons.bell) +
      `<div class="ch-sep orb">Direct messages<button class="ch-add" data-pick title="Message someone privately">${picking ? '✕' : '+'}</button></div>` +
      (picking ? `<div class="ch-pick">${crew.length ? crew.map((u) => `<button class="ch-pick-row" data-dm="${u.id}"><span class="avatar xs">${esc(initials(u.name))}</span>${esc(u.name)}${u.callsign ? `<small>${esc(u.callsign)}</small>` : ''}</button>`).join('') : '<small class="ch-none">No one else on the roster yet.</small>'}</div>` : '') +
      (mineDm.length ? mineDm.map((p) => row(p.channel, p.title, 'Private', icons.comms)).join('') : picking ? '' : '<small class="ch-none">Press + or a name under Crew online.</small>') +
      (mineRq.length ? `<div class="ch-sep orb">Request chats</div>` + mineRq.map((p) => row(p.channel, p.title, p.sub.replace(/^Request · /, ''), icons.supplies)).join('') : '') +
      (upcoming.length ? `<div class="ch-sep orb">Missions</div>` + upcoming.map((e) => row(e.id, e.name, fmt.date(e.starts_at), icons.countdown)).join('') : '') +
      (past.length ? `<div class="ch-sep orb">Past missions</div>` + past.map((e) => row(e.id, e.name, fmt.date(e.starts_at), icons.dashboard)).join('') : '') +
      (top() && others.length ? `<div class="ch-sep orb admin">Admin view · private chats</div>` + others.map((p) => row(p.channel, p.title, p.sub, icons.lock)).join('') : '');
  }

  function paintHead() {
    const head = root.querySelector('#chat-head');
    if (channel === 'announce') {
      head.innerHTML = `<div class="ch-title"><span class="ch-icon big">${icons.bell}</span><div><h2>Announcements</h2><small>${top() ? 'Posts pop up in the middle of everyone’s app until they acknowledge them. You see who has.' : 'From Generals and Administrators'}</small></div></div>`;
      return;
    }
    if (isPrivate(channel)) {
      const v = info || {};
      const watch = v.mine === false;
      head.innerHTML = `<div class="ch-title"><span class="ch-icon big">${channel.startsWith('rq:') ? icons.supplies : icons.comms}</span><div><h2>${esc(v.title || 'Private chat')}</h2><small>${esc(v.sub || '')}</small></div></div>
        <div class="ch-private ${watch ? 'watch' : ''}">${watch ? (channel.startsWith('rq:') && admin() ? '<b>Admin view</b> · you can write here as Administrator' : '<b>Admin view</b> · read only') : channel.startsWith('rq:') ? '<b>Private</b> · only you two see this chat. Generals and Administrators can read it, and Administrators can write in it.' : '<b>Private</b> · only you two see this chat. Generals and Administrators can read private chats.'}${channel.startsWith('rq:') ? ' <a data-go="requests">Open Requests</a>' : ''}</div>`;
      return;
    }
    if (channel === 'crew') {
      head.innerHTML = `<div class="ch-title"><span class="ch-icon big">${icons.crew}</span><div><h2>All crew</h2><small>Everyone on the roster</small></div></div>`;
      return;
    }
    const ev = App.S.events.find((e) => e.id === channel);
    head.innerHTML = `<div class="ch-title"><span class="ch-icon big">${icons.countdown}</span><div><h2>${esc(ev.name)}</h2>
      <small>${esc(fmt.full(ev.starts_at))}${ev.location ? ' · ' + esc(ev.location) : ''}</small></div></div>
      <div class="head-rsvp"><span class="label">Coming?</span>${UI.rsvpControl(ev, { compact: true })}</div>`;
  }

  function paintLink() {
    const c = App.S.cloud || {};
    const el = root.querySelector('#link-state');
    if (c.enabled && c.member) {
      el.innerHTML = `<span class="sync-dot on"></span><span>Linked to <b>${esc(c.crewName || 'your crew')}</b>${c.error ? `<em>${esc(c.error)}</em>` : ''}</span>`;
    } else if (App.S.lan && App.S.lan.running) {
      el.innerHTML = `<span class="sync-dot on"></span><span>LAN link only: messages reach crew on this network.</span>`;
    } else {
      el.innerHTML = `<span class="sync-dot"></span><span>Not linked: messages stay on this device. <a data-go="crew">Invite or join a crew</a></span>`;
    }
  }

  async function loadMessages(scrollToEnd = false) {
    if (!root || !root.isConnected) return;
    const want = channel;
    let msgs;
    try { msgs = await window.orbit.call('messages.list', want); } catch { if (want !== 'crew') switchTo('crew'); return; }
    if (want === 'announce' && top()) { try { acks = Object.fromEntries(((await window.orbit.call('announce.list')) || []).map((a) => [a.id, a.acked || []])); } catch { acks = {}; } }
    if (want !== channel || !root.isConnected) return;
    const stream = root.querySelector('#chat-stream');
    if (!stream) return; // another tab by now
    const ids = msgs.map((m) => m.id);
    const nearBottom = stream.scrollHeight - stream.scrollTop - stream.clientHeight < 80;
    // A rename or rank change redraws everything so old messages show it too.
    const sig = App.S.users.map((u) => `${u.id}|${u.name}|${u.callsign}|${u.role}`).join(',') + '|' + (App.S.me && App.S.me.id) + '|' + JSON.stringify(want === 'announce' ? acks : 0);
    const isAppend = shown.length && sig === crewSig && shown.every((id, i) => ids[i] === id);
    crewSig = sig;
    if (!isAppend) {
      // Different set (first load, channel switch or a deletion): draw it all, no entry animation.
      stream.innerHTML = msgs.length ? msgs.map((m, i) => bubble(m, msgs[i - 1], false)).join('') : emptyState();
    } else if (ids.length > shown.length) {
      if (!shown.length) stream.innerHTML = '';
      for (let i = shown.length; i < msgs.length; i++) stream.insertAdjacentHTML('beforeend', bubble(msgs[i], msgs[i - 1], true));
    } else if (!msgs.length) {
      stream.innerHTML = emptyState();
    }
    shown = ids;
    if (scrollToEnd || nearBottom) stream.scrollTop = stream.scrollHeight;
    const res = await window.orbit.call('messages.read', want).catch(() => null);
    if (res) { App.S.unread = res; App.paintUnread(); paintChannels(); }
  }

  const emptyState = () => `<div class="empty chat-empty"><span class="orb">Channel quiet</span>No transmissions yet. Say hello to ${esc(channelName(channel))}.</div>`;

  // a crew mate's card changed (name colour, badge): repaint what's showing
  window.addEventListener('profiles', () => { if (root && root.isConnected) loadMessages(false); });
  function bubble(m, prev, animate) {
    const meId = App.S.me && App.S.me.id;
    const u = App.S.users.find((x) => x.id === m.user_id);
    const mine = m.user_id === meId;
    const grouped = prev && prev.user_id === m.user_id && m.created_at - prev.created_at < 5 * 60e3;
    const newDay = !prev || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString();
    const canDel = mine || (isPrivate(channel) || channel === 'announce' ? top() : App.can('moderate'));
    // Announcements: Generals and Administrators see who has acknowledged.
    let ackLine = '';
    if (channel === 'announce' && top()) {
      const who = (acks[m.id] || []).filter((id) => id !== m.user_id);
      const crew = App.S.users.filter((x) => x.id !== m.user_id);
      const names = (ids) => ids.map((id) => (App.S.users.find((x) => x.id === id) || {}).name).filter(Boolean).join(', ');
      const waiting = crew.filter((x) => !who.includes(x.id)).map((x) => x.id);
      ackLine = `<div class="msg-acks" title="${esc(who.length ? 'Acknowledged: ' + names(who) : '')}${who.length && waiting.length ? '\n' : ''}${esc(waiting.length ? 'Not yet: ' + names(waiting) : '')}">✓ Acknowledged by ${who.length} of ${crew.length}${waiting.length ? ` · waiting on ${esc(names(waiting))}` : ''}</div>`;
    }
    const name = u ? u.name : 'Former crew';
    return `${newDay ? `<div class="day-sep orb">${esc(fmt.date(m.created_at))}</div>` : ''}
      <div class="msg ${mine ? 'mine' : ''} ${grouped && !newDay ? 'grouped' : ''} ${animate ? 'incoming' : ''}">
        <span class="avatar xs msg-av">${esc(initials(name))}</span>
        <div class="msg-body">
          ${grouped && !newDay ? '' : `<div class="msg-meta"><b>${u && window.ProfileUI ? ProfileUI.name(u.id, name) : esc(name)}</b>${u && u.callsign ? `<span class="msg-call orb">${esc(u.callsign)}</span>` : ''}${u ? UI.rankBadge(u.role) : ''}${mine ? '<span class="msg-you">you</span>' : ''}<time>${esc(fmt.time(m.created_at))}</time></div>`}
          <div class="msg-text">${esc(m.body)}</div>${ackLine}
        </div>
        ${canDel ? `<button class="msg-del" data-del="${m.id}" title="Delete">${icons.trash}</button>` : ''}
      </div>`;
  }

  async function sendNow() {
    const input = root.querySelector('#chat-in');
    const body = input.value.trim();
    if (!body || sending) return;
    if (!canWrite()) return;
    if (channel !== 'announce' && !App.can('chat')) return UI.toast('Comms locked', 'Sending messages needs the chat permission. A General or Administrator can grant it.', 'error');
    if (channel === 'announce' && !(await UI.confirm({ title: 'Send announcement', text: 'This pops up in the middle of the app for the whole crew, and each person has to acknowledge it.', ok: 'Announce' }))) return;
    sending = true;
    try {
      if (channel === 'announce') await App.call('announce.send', body);
      else await App.call('messages.send', channel, body);
      if (isPrivate(channel) && !privates.find((p) => p.channel === channel)) loadPrivates();
      input.value = '';
      input.style.height = 'auto';
      root.querySelector('#chat-note').textContent = '';
      FX.sound('confirm');
      await loadMessages(true);
    } catch {
      UI.shake(input);
    } finally {
      sending = false;
    }
  }

  // "Sending as": who your messages show up as, with a quick way to change
  // the name and callsign the crew sees.
  let editingMe = false;
  function paintMe() {
    const bar = root.querySelector('#me-bar');
    const me = App.S.me;
    if (!bar || !me) return;
    if (editingMe) {
      bar.innerHTML = `<span class="me-label">Name</span><input class="holo" id="me-name" maxlength="60" value="${esc(me.name)}">
        <span class="me-label">Callsign</span><input class="holo me-call" id="me-call" maxlength="16" placeholder="Optional" value="${esc(me.callsign || '')}">
        <button class="btn-secondary" data-me="save">Save</button><button class="btn-ghost" data-me="cancel">Cancel</button>`;
      setTimeout(() => { const n = bar.querySelector('#me-name'); if (n) { n.focus(); n.select(); } }, 0);
      return;
    }
    bar.innerHTML = `<span class="me-label">Sending as</span><span class="avatar xs">${esc(initials(me.name))}</span><b>${esc(me.name)}</b>${me.callsign ? `<span class="msg-call orb">${esc(me.callsign)}</span>` : ''}${UI.rankBadge(me.role)}
      <button class="btn-ghost me-edit" data-me="edit">${icons.edit} Change name</button>`;
  }
  function onMeBar(e) {
    const b = e.target.closest('[data-me]');
    if (!b) return;
    if (b.dataset.me === 'edit') {
      const wait = (App.S.me.nextRenameAt || 0) - Date.now();
      if (wait > 0) { const m = Math.ceil(wait / 60000); UI.toast('Name locked', `You can change your name and callsign once every 24 hours. Next change in ${m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '') : m + ' min'}.`, 'error'); return; }
      editingMe = true; paintMe();
    }
    if (b.dataset.me === 'cancel') { editingMe = false; paintMe(); }
    if (b.dataset.me === 'save') saveMe();
  }
  async function saveMe() {
    const n = root.querySelector('#me-name');
    if (!n) return;
    if (!n.value.trim()) { n.classList.add('error'); UI.shake(n); return; }
    try {
      const u = await App.call('users.update', App.S.me.id, { name: n.value, callsign: root.querySelector('#me-call').value });
      App.S.me = { ...App.S.me, ...u };
      editingMe = false;
      App.paintBadge();
      paintMe();
      UI.toast('Callsign updated', `Your messages now show ${u.name}${u.callsign ? ' · ' + u.callsign : ''}. Next change in 24 hours.`);
    } catch { UI.shake(n); } // App.call shows why
  }

  function refresh() {
    if (!root || !root.isConnected) return;
    if (!known(channel)) channel = 'crew';
    paintChannels();
    paintHead();
    paintLink();
    paintOnline();
    paintComposer();
    if (!editingMe) paintMe();
    loadPrivates();
    if (isPrivate(channel)) loadInfo();
    loadMessages(false);
  }

  return {
    render,
    refresh,
    onSync: () => root && root.isConnected && paintLink(),
    onPresence: paintOnline,
    // A message arrived: if it is for the open channel, it is already being shown.
    onMessage: (m) => m.channel === channel,
    leave: () => window.orbit.call('comms.active', false),
  };
})();
