// Challenges: call out someone in the crew (or anyone) to a ship battle or an on-foot
// PvP fight. Say what ship you're bringing, where, and when; they accept with their own
// ship; either fighter records who won, and the board keeps everyone's wins and losses.
// Data: src/logic/challenges (synced with the crew like Requests).
Views.challenges = (() => {
  const { esc, icons, primary } = UI;
  let root = null;
  let data = { list: [], board: [] };
  let filter = 'active'; // active | mine | done
  let acting = null; // { id, kind: 'accept' | 'result' }
  let editing = null; // challenge id being edited, or null for a new one
  let form = null;
  let liveShip = ''; // the ship Game Log saw you in (desktop)
  let livePlace = '';

  const MODE = {
    ship: { label: 'Ship battle', icon: () => icons.launch, bring: 'Ship you’re bringing', ph: 'e.g. F7C-M Super Hornet' },
    fps: { label: 'On foot (FPS)', icon: () => icons.target, bring: 'Loadout or weapon (optional)', ph: 'e.g. P4-AR + heavy armour' },
  };
  const STATUS = { open: ['Open', 'c-warn'], accepted: ['Accepted', 'c-ok'], done: ['Finished', 'c-done'], declined: ['Declined', 'c-off'], cancelled: ['Called off', 'c-off'] };
  const PLACES = [
    'Yela asteroid belt', 'Aaron Halo asteroid belt', 'Daymar', 'Cellin', 'Yela', 'Crusader', 'Hurston', 'Arial', 'Aberdeen', 'Magda', 'Ita',
    'ArcCorp', 'Lyria', 'Wala', 'microTech', 'Calliope', 'Clio', 'Euterpe', 'Grim HEX', 'Security Post Kareah', 'Jumptown',
    'Lagrange point (any)', 'Stanton–Pyro jump point', 'Pyro I', 'Pyro II', 'Pyro III', 'Pyro IV', 'Pyro V', 'Pyro VI', 'Ruin Station', 'Checkmate', 'Orbituary',
    'Arena Commander · Duel', 'Arena Commander · Squadron Battle', 'Star Marine · Elimination', 'Star Marine · Last Stand',
  ];
  const blank = () => ({ mode: 'ship', to: '', ship: liveShip, location: '', when: '', note: '' });

  function ago(ms) {
    const s = Math.max(0, (Date.now() - ms) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
    return `${Math.floor(s / 86400)}d ago`;
  }
  const whenText = (t) => {
    if (!t) return 'Any time';
    const d = new Date(t);
    const today = new Date().toDateString() === d.toDateString();
    return `${today ? 'Today' : d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })} ${UI.fmt && UI.fmt.time ? UI.fmt.time(t) : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  };
  const localInput = (t) => { if (!t) return ''; const d = new Date(t - new Date(t).getTimezoneOffset() * 60e3); return d.toISOString().slice(0, 16); };

  // Your fleet first, then every ship the app knows.
  function shipOptions() {
    const mine = (App.S.fleetNames || []);
    const all = window.MyFleet ? MyFleet.catalog().map((s) => s.n) : [];
    return [...new Set([...mine, ...all])];
  }

  async function render(el) {
    root = el;
    acting = null;
    editing = null;
    form = blank();
    root.innerHTML = `
      <div class="duel">
        <div class="view-head">
          <div><h1>Challenges</h1><div class="sub">Ship battles and PvP · say what you’re bringing and where</div></div>
          <div class="grow"></div>
          <div class="du-seg" id="du-filters"></div>
        </div>
        <div class="du-main">
          <section class="panel du-list-panel" style="--i:0"><div class="du-list" id="du-list"></div></section>
          <aside class="du-side">
            <div class="panel du-form" style="--i:1" id="du-form"></div>
            <div class="panel du-board" style="--i:2" id="du-board"></div>
          </aside>
        </div>
        <datalist id="du-ships"></datalist>
        <datalist id="du-places">${PLACES.map((p) => `<option value="${esc(p)}">`).join('')}</datalist>
      </div>`;
    root.querySelector('#du-list').addEventListener('click', onListClick);
    root.querySelector('#du-filters').addEventListener('click', (e) => { const f = e.target.closest('[data-f]'); if (f) { filter = f.dataset.f; paintList(); } });
    // Ship names (and your own fleet) for the pickers.
    App.call('fleet.get').then((l) => { App.S.fleetNames = (l || []).map((s) => s.name).filter(Boolean); paintShips(); }).catch(() => paintShips());
    // Desktop: the ship and place the Star Citizen log last saw you in.
    if (App.S.boot.platform !== 'web') {
      App.call('gamelog.status').then((s) => {
        const sum = (s && s.summary) || {};
        liveShip = sum.ship || ''; livePlace = sum.place || '';
        if (!editing && !form.ship && liveShip) { form.ship = liveShip; paintForm(); }
      }).catch(() => {});
    }
    paintForm();
    await refresh();
  }
  function paintShips() {
    const dl = root && root.querySelector('#du-ships');
    if (dl) dl.innerHTML = shipOptions().map((n) => `<option value="${esc(n)}">`).join('');
  }

  async function refresh() {
    if (!root || !root.isConnected) return;
    data = await App.call('challenges.list');
    paintList();
    paintBoard();
  }

  function visible() {
    const me = (App.S.me || {}).id;
    if (filter === 'mine') return data.list.filter((c) => c.from === me || c.to === me || c.taker === me);
    if (filter === 'done') return data.list.filter((c) => !['open', 'accepted'].includes(c.status));
    return data.list.filter((c) => c.status === 'open' || c.status === 'accepted');
  }

  function paintList() {
    const counts = { active: data.list.filter((c) => c.status === 'open' || c.status === 'accepted').length };
    root.querySelector('#du-filters').innerHTML = [['active', `Active${counts.active ? ' · ' + counts.active : ''}`], ['mine', 'Mine'], ['done', 'History']]
      .map(([k, l]) => `<button class="mn-chip ${filter === k ? 'on' : ''}" data-f="${k}">${l}</button>`).join('');
    const list = visible();
    const box = root.querySelector('#du-list');
    if (!list.length) {
      box.innerHTML = `<div class="du-empty">${icons.target}<div>${filter === 'active' ? 'No open challenges. Call someone out on the right.' : filter === 'mine' ? 'You haven’t fought anyone yet.' : 'No finished fights yet.'}</div></div>`;
      return;
    }
    box.innerHTML = list.map(card).join('');
  }

  function card(c, k) {
    const M = MODE[c.mode] || MODE.ship;
    const [st, cls] = STATUS[c.status] || ['?', ''];
    const who = c.to ? `<b>${esc(c.fromName)}</b> challenged <b>${esc(c.toName)}</b>` : `<b>${esc(c.fromName)}</b> · open challenge to the crew`;
    const vs = c.taker
      ? `<div class="du-vs"><div class="du-side-a ${c.winner === c.from ? 'won' : ''}"><span>${esc(c.fromName)}</span><b>${esc(c.ship || (c.mode === 'fps' ? 'On foot' : '—'))}</b></div><i>VS</i><div class="du-side-b ${c.winner === c.taker ? 'won' : ''}"><span>${esc(c.takerName)}</span><b>${esc(c.takerShip || (c.mode === 'fps' ? 'On foot' : '—'))}</b></div></div>`
      : `<div class="du-bring">${c.mode === 'fps' ? 'Loadout' : 'Bringing'}: <b>${esc(c.ship || 'Anything')}</b></div>`;
    const result = c.status === 'done'
      ? `<div class="du-result">${c.winner ? `🏆 <b>${esc(c.winnerName)}</b> won` : 'Draw'}${c.score ? ' · ' + esc(c.score) : ''}</div>`
      : c.status === 'declined' ? `<div class="du-result off">${esc(c.closedByName)} declined</div>`
      : c.status === 'cancelled' ? `<div class="du-result off">Called off by ${esc(c.closedByName)}</div>` : '';
    const a = c.can;
    const acts = [
      a.accept && `<button class="btn-secondary du-go" data-act="accept">${c.to ? 'Accept' : 'Take it'}</button>`,
      a.decline && `<button class="btn-ghost" data-act="decline">Decline</button>`,
      a.result && c.status === 'accepted' && `<button class="btn-secondary du-go" data-act="result">Record result</button>`,
      a.result && c.status === 'done' && `<button class="btn-ghost" data-act="result">Fix result</button>`,
      a.message && `<button class="btn-ghost" data-act="message" title="Private message">${icons.comms}<span>Message</span></button>`,
      a.edit && `<button class="btn-ghost" data-act="edit">Edit</button>`,
      a.cancel && `<button class="btn-ghost" data-act="cancel">Call off</button>`,
      a.remove && `<button class="btn-ghost mini" data-act="remove" title="Delete">✕</button>`,
    ].filter(Boolean).join('');
    const inline = acting && acting.id === c.id ? inlineForm(c) : '';
    return `
      <div class="du-card ${c.status} ${c.forMe && c.status === 'open' ? 'forme' : ''} ${editing === c.id ? 'editing' : ''}" data-id="${c.id}" style="--k:${Math.min(k, 12)}">
        <div class="du-icon">${M.icon()}</div>
        <div class="du-body">
          <div class="du-title"><span class="du-mode">${M.label}</span>${c.forMe && c.status === 'open' ? '<span class="du-you">You’ve been called out</span>' : ''}</div>
          <div class="du-who">${who}</div>
          ${vs}
          <div class="du-meta">📍 <b>${esc(c.location)}</b> · 🕒 ${esc(whenText(c.when))} · ${ago(c.created_at)}</div>
          ${c.note ? `<div class="du-text">${esc(c.note)}</div>` : ''}
          ${c.takerNote ? `<div class="du-text du-reply"><b>${esc(c.takerName)}:</b> ${esc(c.takerNote)}</div>` : ''}
          ${result}
          ${inline}
        </div>
        <div class="du-right"><span class="pill ${cls}">${st}</span><div class="du-acts">${acts}</div></div>
      </div>`;
  }

  function inlineForm(c) {
    if (acting.kind === 'accept') {
      return `<div class="du-inline" data-inline>
        <label>${c.mode === 'fps' ? 'Your loadout (optional)' : 'Ship you’re bringing'}</label>
        <input class="holo" id="du-a-ship" list="du-ships" maxlength="60" value="${esc(acting.ship || '')}" placeholder="${esc(MODE[c.mode].ph)}" />
        <label>Message (optional)</label>
        <input class="holo" id="du-a-note" maxlength="160" placeholder="e.g. See you there in 20" />
        <div class="du-inline-acts"><button class="btn-ghost" data-act="inline-cancel">Back</button>${primary('Accept challenge', 'data-act="accept-go"')}</div>
      </div>`;
    }
    return `<div class="du-inline" data-inline>
      <label>Who won?</label>
      <div class="du-pick">
        <button class="mn-chip ${acting.winner === c.from ? 'on' : ''}" data-win="${c.from}">${esc(c.fromName)}</button>
        <button class="mn-chip ${acting.winner === c.taker ? 'on' : ''}" data-win="${c.taker}">${esc(c.takerName)}</button>
        <button class="mn-chip ${acting.winner === '' ? 'on' : ''}" data-win="">Draw</button>
      </div>
      <label>Score (optional)</label>
      <input class="holo" id="du-r-score" maxlength="40" value="${esc(acting.score || '')}" placeholder="e.g. 3–1, best of 5" />
      <div class="du-inline-acts"><button class="btn-ghost" data-act="inline-cancel">Back</button>${primary('Save result', 'data-act="result-go"')}</div>
    </div>`;
  }

  async function onListClick(e) {
    const win = e.target.closest('[data-win]');
    if (win && acting) { acting.winner = win.dataset.win; acting.score = (root.querySelector('#du-r-score') || {}).value || ''; paintList(); return; }
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const id = b.closest('[data-id]').dataset.id;
    const c = data.list.find((x) => x.id === id);
    if (!c) return;
    const act = b.dataset.act;
    try {
      if (act === 'accept') { acting = { id, kind: 'accept', ship: c.mode === 'ship' ? liveShip : '' }; paintList(); focusInline('#du-a-ship'); return; }
      if (act === 'result') { acting = { id, kind: 'result', winner: c.status === 'done' ? c.winner : null, score: c.score }; paintList(); return; }
      if (act === 'inline-cancel') { acting = null; paintList(); return; }
      if (act === 'accept-go') {
        await App.call('challenges.accept', id, { ship: root.querySelector('#du-a-ship').value, note: root.querySelector('#du-a-note').value });
        acting = null;
        UI.toast('Challenge accepted', `${c.fromName} has been told. Good luck.`, 'ok');
      } else if (act === 'result-go') {
        if (acting.winner == null) { UI.toast('Who won?', 'Pick the winner, or Draw.', 'alert'); return; }
        await App.call('challenges.result', id, { winner: acting.winner, score: root.querySelector('#du-r-score').value });
        acting = null;
      } else if (act === 'decline') {
        if (!(await UI.confirm({ title: 'Decline challenge', text: `Turn down ${c.fromName}’s ${MODE[c.mode].label.toLowerCase()}? They’ll be told.`, ok: 'Decline' }))) return;
        await App.call('challenges.decline', id);
      } else if (act === 'cancel') {
        if (!(await UI.confirm({ title: 'Call it off', text: 'Cancel this challenge? Everyone in it will be told.', ok: 'Call it off' }))) return;
        await App.call('challenges.cancel', id);
      } else if (act === 'remove') {
        if (!(await UI.confirm({ title: 'Delete challenge', text: 'Remove it for the whole crew? It also comes off the win/loss board.', ok: 'Delete', danger: true }))) return;
        await App.call('challenges.remove', id);
      } else if (act === 'edit') {
        editing = id;
        form = { mode: c.mode, to: c.to, ship: c.ship, location: c.location, when: localInput(c.when), note: c.note };
        paintForm();
        paintList();
        return;
      } else if (act === 'message') {
        const me = (App.S.me || {}).id;
        const other = c.from === me ? (c.taker || c.to) : c.from;
        if (other) { const v = await App.call('messages.dm', other); App.go('comms', { channel: v.channel }); }
        return;
      }
      await refresh();
    } catch {}
  }
  function focusInline(sel) { setTimeout(() => { const i = root.querySelector(sel); if (i) i.focus(); }, 30); }

  function paintForm() {
    const box = root.querySelector('#du-form');
    const me = App.S.me || {};
    const crew = (App.S.users || []).filter((u) => u.id !== me.id && !u.deleted);
    const online = new Set((App.S.users || []).filter((u) => App.isOnline && App.isOnline(u.id)).map((u) => u.id));
    crew.sort((a, b) => (online.has(b.id) - online.has(a.id)) || a.name.localeCompare(b.name));
    const M = MODE[form.mode];
    box.innerHTML = `
      <h3>${editing ? 'Edit challenge' : 'Issue a challenge'}</h3>
      <div class="du-modes">${Object.entries(MODE).map(([k, m]) => `<button class="du-modebtn ${form.mode === k ? 'on' : ''}" data-mode="${k}">${m.icon()}<span>${m.label}</span></button>`).join('')}</div>
      <label>Who</label>
      <select class="holo" id="du-to">
        <option value="">Anyone in the crew (open challenge)</option>
        ${crew.map((u) => `<option value="${u.id}" ${form.to === u.id ? 'selected' : ''}>${online.has(u.id) ? '● ' : ''}${esc(u.name)}${u.callsign ? ' · ' + esc(u.callsign) : ''}</option>`).join('')}
      </select>
      <label>${M.bring}</label>
      <input class="holo" id="du-ship" list="du-ships" maxlength="60" value="${esc(form.ship)}" placeholder="${esc(M.ph)}" />
      ${liveShip && form.mode === 'ship' && form.ship !== liveShip ? `<button class="btn-ghost du-hint" data-fill="ship">Use ${esc(liveShip)} (your ship in game)</button>` : ''}
      <label>Where</label>
      <input class="holo" id="du-loc" list="du-places" maxlength="80" value="${esc(form.location)}" placeholder="e.g. Yela asteroid belt" />
      ${livePlace && !form.location ? `<button class="btn-ghost du-hint" data-fill="place">Use ${esc(livePlace)} (where you are in game)</button>` : ''}
      <label>When (optional)</label>
      <input class="holo" id="du-when" type="datetime-local" value="${esc(form.when)}" />
      <label>Rules or stakes (optional)</label>
      <textarea class="holo" id="du-note" rows="3" maxlength="240" placeholder="e.g. First to 3, no missiles, loser buys the fuel">${esc(form.note)}</textarea>
      <div class="du-form-acts">
        ${editing ? '<button class="btn-ghost" id="du-cancel-edit">Cancel</button>' : ''}
        ${primary(editing ? 'Save changes' : 'Send challenge', 'id="du-send"')}
      </div>`;
    const read = () => {
      form.to = box.querySelector('#du-to').value;
      form.ship = box.querySelector('#du-ship').value;
      form.location = box.querySelector('#du-loc').value;
      form.when = box.querySelector('#du-when').value;
      form.note = box.querySelector('#du-note').value;
    };
    box.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
      read();
      if (form.mode !== b.dataset.mode && form.ship === liveShip) form.ship = b.dataset.mode === 'ship' ? liveShip : '';
      form.mode = b.dataset.mode;
      paintForm();
    }));
    box.querySelectorAll('[data-fill]').forEach((b) => b.addEventListener('click', () => { read(); if (b.dataset.fill === 'ship') form.ship = liveShip; else form.location = livePlace; paintForm(); }));
    const ce = box.querySelector('#du-cancel-edit');
    if (ce) ce.addEventListener('click', () => { editing = null; form = blank(); paintForm(); paintList(); });
    box.querySelector('#du-send').addEventListener('click', async () => {
      read();
      const f = { ...form, when: form.when ? new Date(form.when).getTime() : 0 };
      try {
        if (editing) await App.call('challenges.update', editing, f);
        else {
          await App.call('challenges.create', f);
          const to = crew.find((u) => u.id === form.to);
          UI.toast('Challenge sent', to ? `${to.name} has been called out.` : 'Anyone in the crew can take it.', 'ok');
        }
        editing = null;
        form = blank();
        filter = 'active';
        paintForm();
        await refresh();
      } catch {}
    });
  }

  function paintBoard() {
    const box = root.querySelector('#du-board');
    const b = data.board || [];
    box.innerHTML = `<h3>Win / loss board</h3>${b.length
      ? `<div class="du-rows">${b.map((r, i) => `<div class="du-row"><span class="du-rank">${i + 1}</span><span class="du-name">${esc(r.name)}</span>
          <span class="du-wl" title="Ship ${r.ship.w}-${r.ship.l} · On foot ${r.fps.w}-${r.fps.l}"><b class="w">${r.w}W</b> <b class="l">${r.l}L</b>${r.d ? ` <b class="d">${r.d}D</b>` : ''}</span></div>`).join('')}</div>`
      : '<div class="du-muted">Finish a fight and record who won to start the board.</div>'}`;
  }

  // Someone challenged me / took mine / settled one: the list is out of date.
  return { render, refresh, onSync: () => refresh() };
})();
