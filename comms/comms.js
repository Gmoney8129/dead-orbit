// Comms — text portal: an all-crew channel plus one channel per mission.
Views.comms = (() => {
  const { esc, fmt, icons, initials } = UI;
  let root = null;
  let channel = 'crew';
  let shown = []; // message ids currently on screen, in order
  let crewSig = ''; // names/ranks the bubbles were drawn with
  let sending = false;

  const channelName = (c) => (c === 'crew' ? 'All crew' : (App.S.events.find((e) => e.id === c) || {}).name || 'Mission');

  function render(el, params = {}) {
    root = el;
    if (params.channel) channel = params.channel;
    if (channel !== 'crew' && !App.S.events.find((e) => e.id === channel)) channel = 'crew';
    shown = [];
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
    root.querySelector('#ch-list').addEventListener('click', (e) => {
      const c = e.target.closest('[data-ch]');
      if (c) switchTo(c.dataset.ch);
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
    box.innerHTML = users.map((u) => `<div class="on-row ${App.isOnline(u.id) ? '' : 'away'}" title="${esc(App.lastSeen(u.id))}">
      <span class="on-dot ${App.isOnline(u.id) ? '' : 'off'}"></span><b>${esc(u.name)}</b>${App.S.me && App.S.me.id === u.id ? '<em>you</em>' : ''}<small>${esc(App.isOnline(u.id) ? 'Online' : App.lastSeen(u.id).replace('Last seen ', ''))}</small></div>`).join('');
  }

  function switchTo(c) {
    if (c === channel) return;
    channel = c;
    shown = [];
    root.querySelector('#chat-stream').innerHTML = '';
    paintChannels();
    paintHead();
    loadMessages(true);
    root.querySelector('#chat-in').focus();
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
    root.querySelector('#ch-list').innerHTML =
      row('crew', 'All crew', `${App.S.users.length} crew`, icons.crew) +
      (upcoming.length ? `<div class="ch-sep orb">Missions</div>` + upcoming.map((e) => row(e.id, e.name, fmt.date(e.starts_at), icons.countdown)).join('') : '') +
      (past.length ? `<div class="ch-sep orb">Past missions</div>` + past.map((e) => row(e.id, e.name, fmt.date(e.starts_at), icons.dashboard)).join('') : '');
  }

  function paintHead() {
    const head = root.querySelector('#chat-head');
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
    const msgs = await window.orbit.call('messages.list', want);
    if (want !== channel || !root.isConnected) return;
    const stream = root.querySelector('#chat-stream');
    const ids = msgs.map((m) => m.id);
    const nearBottom = stream.scrollHeight - stream.scrollTop - stream.clientHeight < 80;
    // A rename or rank change redraws everything so old messages show it too.
    const sig = App.S.users.map((u) => `${u.id}|${u.name}|${u.callsign}|${u.role}`).join(',') + '|' + (App.S.me && App.S.me.id);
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

  function bubble(m, prev, animate) {
    const meId = App.S.me && App.S.me.id;
    const u = App.S.users.find((x) => x.id === m.user_id);
    const mine = m.user_id === meId;
    const grouped = prev && prev.user_id === m.user_id && m.created_at - prev.created_at < 5 * 60e3;
    const newDay = !prev || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString();
    const canDel = mine || App.can('moderate');
    const name = u ? u.name : 'Former crew';
    return `${newDay ? `<div class="day-sep orb">${esc(fmt.date(m.created_at))}</div>` : ''}
      <div class="msg ${mine ? 'mine' : ''} ${grouped && !newDay ? 'grouped' : ''} ${animate ? 'incoming' : ''}">
        <span class="avatar xs msg-av">${esc(initials(name))}</span>
        <div class="msg-body">
          ${grouped && !newDay ? '' : `<div class="msg-meta"><b>${esc(name)}</b>${u && u.callsign ? `<span class="msg-call orb">${esc(u.callsign)}</span>` : ''}${u ? UI.rankBadge(u.role) : ''}${mine ? '<span class="msg-you">you</span>' : ''}<time>${esc(fmt.time(m.created_at))}</time></div>`}
          <div class="msg-text">${esc(m.body)}</div>
        </div>
        ${canDel ? `<button class="msg-del" data-del="${m.id}" title="Delete">${icons.trash}</button>` : ''}
      </div>`;
  }

  async function sendNow() {
    const input = root.querySelector('#chat-in');
    const body = input.value.trim();
    if (!body || sending) return;
    if (!App.can('chat')) return UI.toast('Comms locked', 'Sending messages needs the chat permission. A General or Administrator can grant it.', 'error');
    sending = true;
    try {
      await App.call('messages.send', channel, body);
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
    } catch (e) { UI.shake(n); UI.toast('Not changed', String((e && e.message) || e).replace(/^Error:\s*/, ''), 'error'); }
  }

  function refresh() {
    if (!root || !root.isConnected) return;
    if (channel !== 'crew' && !App.S.events.find((e) => e.id === channel)) channel = 'crew';
    paintChannels();
    paintHead();
    paintLink();
    paintOnline();
    if (!editingMe) paintMe();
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
