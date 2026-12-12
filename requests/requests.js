// Crew Requests: ask for an item, ore, ship or service; anyone who has it claims
// it; the requester (or the claimer) marks it delivered.
Views.requests = (() => {
  const { esc, icons, primary } = UI;
  let root = null;
  let list = [];
  let filter = 'active'; // active | open | claimed | done | all
  let who = 'all'; // all | mine | claimed
  let editing = null; // request id in the form, or null for a new one
  let form = null;

  // Wording per kind: form labels, the claim button, and what the claimer is doing.
  const KIND = {
    ore: { label: 'Ore', icon: () => icons.ore, what: 'Which ore?', ph: 'e.g. Quantainium', qty: 'How much', where: 'Bring it to', note: 'Quality, deadline, what you’ll pay…', claim: 'I have it', doing: 'bringing it', done: 'Delivered' },
    item: { label: 'Item', icon: () => icons.supplies, what: 'Which item?', ph: 'e.g. Medpens, a P4-AR, a quantum drive', qty: 'How many', where: 'Bring it to', note: 'Size, grade, deadline, what you’ll pay…', claim: 'I have it', doing: 'bringing it', done: 'Delivered' },
    ship: { label: 'Ship', icon: () => icons.launch, what: 'Which ship?', ph: 'e.g. Cutlass Black', qty: 'aUEC you need', where: '', note: 'How much you have already, by when…', claim: 'I can cover it', doing: 'covering it', done: 'Funded' },
    service: { label: 'Service', icon: () => icons.tool, what: 'What do you need help with?', ph: 'e.g. Escort to Pyro, help with a bunker mission', qty: '', where: 'Where', note: 'Time, ship needed, how many people…', claim: 'I can help', doing: 'helping', done: 'Done' },
    other: { label: 'Other', icon: () => icons.other, what: 'What do you need?', ph: 'Anything else', qty: 'How many', where: '', note: 'Details…', claim: 'I have it', doing: 'on it', done: 'Done' },
  };
  const fieldsOf = (k) => ((App.S.boot.requestFields || {})[k]) || { qty: true, units: [], location: true, mission: true };
  const STATUS = { open: ['Open', 'c-warn'], claimed: ['Claimed', 'c-ok'], done: ['Delivered', 'c-done'], cancelled: ['Cancelled', 'c-off'] };
  const statusLabel = (r) => (r.status === 'done' ? (KIND[r.kind] || KIND.other).done : (STATUS[r.status] || ['?'])[0]);
  const blank = () => ({ title: '', kind: 'item', qty: '', unit: '', location: '', note: '', event_id: '', urgent: false });

  function ago(ms) {
    const s = Math.max(0, (Date.now() - ms) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
    return `${Math.floor(s / 86400)}d ago`;
  }
  const amount = (r) => {
    const n = Number(r.qty);
    if (!n || r.kind === 'service') return '';
    return r.unit ? `${n.toLocaleString()} ${r.unit}` : `${n.toLocaleString()}×`;
  };

  // Ores: gems you pick up (hand or ROC/GEO) are counted in pieces, ship ores in SCU/cSCU.
  const oreOf = (name) => (window.SC_MINING ? SC_MINING.ores.find((o) => o.name.toLowerCase() === String(name || '').trim().toLowerCase()) : null);
  const oreGem = (o) => !!o && !(o.tools || [o.cat === 'ship' ? 'ship' : '']).includes('ship');
  const oreKind = (o) => (!o ? '' : !oreGem(o) ? 'Ship ore · SCU' : (o.tools || []).includes('hand') ? 'Hand gem · pieces' : 'ROC/GEO gem · pieces');
  function unitsFor(kind, title) {
    const spec = fieldsOf(kind);
    if (kind !== 'ore') return spec.units;
    const o = oreOf(title);
    if (!o) return spec.units;
    return oreGem(o) ? ['pieces'] : spec.units.filter((u) => u !== 'pieces');
  }
  function unitBox(units) {
    if (units.length > 1) return `<label>Unit</label><select class="holo" id="rq-unit">${units.map((u) => `<option ${form.unit === u ? 'selected' : ''}>${u}</option>`).join('')}</select>`;
    return units.length === 1 && units[0] === 'pieces' ? `<label>Unit</label><div class="rq-fixed">pieces</div>` : '';
  }

  // Cheapest shop that sells a ship (Ship Shops data).
  function shipPrice(name) {
    const D = window.SC_SHOPS;
    if (!D || !name) return null;
    const v = name.trim().toLowerCase();
    const ship = D.ships.find((x) => x[0].toLowerCase() === v);
    if (!ship || !ship[8].length) return null;
    const [t, p] = ship[8].reduce((a, b) => (b[1] < a[1] ? b : a));
    const term = D.terminals[t] || ['a shop', '', ''];
    return { price: p, shop: term[0], place: term[1] };
  }

  async function render(el, params = {}) {
    root = el;
    editing = null;
    form = blank();
    if (params.prefill) form = { ...form, ...params.prefill };
    root.innerHTML = `
      <div class="reqs">
        <div class="view-head">
          <div><h1>Crew Requests</h1><div class="sub">Ask for what you need · claim what you have</div></div>
          <div class="grow"></div>
          <div class="rq-filters" id="rq-filters"></div>
        </div>
        <div class="rq-main">
          <section class="panel rq-list-panel" style="--i:0">
            <div class="rq-note" id="rq-note" hidden></div>
            <div class="rq-list" id="rq-list"></div>
          </section>
          <aside class="panel rq-form" style="--i:1" id="rq-form"></aside>
        </div>
      </div>`;
    root.querySelector('#rq-list').addEventListener('click', onListClick);
    root.querySelector('#rq-filters').addEventListener('click', (e) => {
      const f = e.target.closest('[data-f]');
      const w = e.target.closest('[data-w]');
      if (f) filter = f.dataset.f;
      if (w) who = w.dataset.w;
      if (f || w) paintList();
    });
    paintForm();
    await refresh();
    App.call('requests.seen').then(() => App.setRequestBadge(0)).catch(() => {});
    if (params.prefill) setTimeout(() => { const q = root.querySelector('#rq-qty'); if (q) q.focus(); }, 50);
  }

  async function refresh() {
    if (!root || !root.isConnected) return;
    list = await window.orbit.call('requests.list');
    paintList();
    const missing = (App.S.cloud && App.S.cloud.missingTables) || [];
    const note = root.querySelector('#rq-note');
    note.hidden = !missing.includes('requests');
    note.textContent = 'Requests stay on this device for now: the crew server needs an update. A General or Administrator can copy the setup SQL from Settings → Internet Crew Link and run it in Supabase.';
  }

  function visible() {
    const me = App.S.me ? App.S.me.id : '';
    return list.filter((r) => {
      if (who === 'mine' && r.user_id !== me) return false;
      if (who === 'claimed' && r.claimed_by !== me) return false;
      if (filter === 'active') return r.status === 'open' || r.status === 'claimed';
      if (filter === 'all') return true;
      if (filter === 'done') return r.status === 'done' || r.status === 'cancelled';
      return r.status === filter;
    });
  }

  function paintList() {
    const count = (s) => list.filter((r) => r.status === s).length;
    root.querySelector('#rq-filters').innerHTML = `
      <div class="rq-seg">${[['active', `Active ${count('open') + count('claimed')}`], ['open', `Open ${count('open')}`], ['claimed', `Claimed ${count('claimed')}`], ['done', 'Closed'], ['all', 'All']]
        .map(([k, l]) => `<button class="mn-chip ${filter === k ? 'on' : ''}" data-f="${k}">${l}</button>`).join('')}</div>
      <div class="rq-seg">${[['all', 'Everyone'], ['mine', 'Asked by me'], ['claimed', 'Claimed by me']]
        .map(([k, l]) => `<button class="mn-chip ${who === k ? 'on' : ''}" data-w="${k}">${l}</button>`).join('')}</div>`;
    const rows = visible();
    const box = root.querySelector('#rq-list');
    if (!rows.length) {
      box.innerHTML = `<div class="empty"><span class="orb">${list.length ? 'Nothing here' : 'No requests yet'}</span>${list.length ? 'Try another filter.' : 'Need ore, a ship part or a ride? Post it and the crew can claim it.'}</div>`;
      return;
    }
    box.innerHTML = rows.map((r, k) => {
      const [, cls] = STATUS[r.status] || ['?', ''];
      const label = statusLabel(r);
      const kind = KIND[r.kind] || KIND.other;
      const c = r.can || {};
      const meta = [`<b>${esc(r.from)}</b>${r.mine ? ' (you)' : ''}`, ago(r.created_at), r.location ? `→ ${esc(r.location)}` : '', r.mission ? `for ${esc(r.mission)}` : ''].filter(Boolean).join(' · ');
      return `<article class="rq-card ${r.status} ${r.urgent && (r.status === 'open' || r.status === 'claimed') ? 'urgent' : ''} ${editing === r.id ? 'editing' : ''}" data-id="${r.id}" style="--k:${Math.min(k, 12)}">
        <div class="rq-icon" title="${kind.label}">${kind.icon()}</div>
        <div class="rq-body">
          <div class="rq-title">${amount(r) && r.kind !== 'ship' ? `<span class="rq-amt">${esc(amount(r))}</span>` : ''}<b>${esc(r.title)}</b>${amount(r) && r.kind === 'ship' ? `<span class="rq-need">needs <span class="rq-amt">${esc(amount(r))}</span></span>` : ''}${r.urgent && (r.status === 'open' || r.status === 'claimed') ? '<span class="rq-urgent">Urgent</span>' : ''}</div>
          <div class="rq-meta">${meta}</div>
          ${r.note ? `<div class="rq-text">${esc(r.note)}</div>` : ''}
          ${r.status === 'claimed' ? `<div class="rq-claim">${icons.invite}<span>Claimed by <b>${esc(r.claimedByMe ? 'you' : r.claimer)}</b> · ${r.claimedByMe ? `you are ${kind.doing}` : `${kind.doing}`}${r.claimed_at ? ` · ${ago(r.claimed_at)}` : ''}${r.mine ? ' · mark it complete when it arrives' : ''}</span></div>` : ''}
          ${r.status === 'done' && r.claimer ? `<div class="rq-claim">${icons.invite}<span>Claimed by <b>${esc(r.claimedByMe ? 'you' : r.claimer)}</b> · completed</span></div>` : ''}
        </div>
        <div class="rq-side">
          <span class="pill ${cls}">${label}</span>
          <div class="rq-acts">
            ${c.claim ? `<button class="btn-secondary rq-go" data-act="claim">${kind.claim}</button>` : ''}
            ${c.chat ? `<button class="btn-secondary" data-act="chat" title="Private chat with ${esc(r.mine ? r.claimer : r.from)}">${icons.comms} Chat</button>` : ''}
            ${c.viewChat ? `<button class="btn-ghost" data-act="chat" title="Admin view of their private chat">${icons.lock} View chat</button>` : ''}
            ${c.done && r.status === 'claimed' ? `<button class="btn-secondary" data-act="done" title="Mark it complete">${kind.done}</button>` : ''}
            ${c.unclaim ? `<button class="btn-ghost" data-act="unclaim">${r.claimedByMe ? 'Drop claim' : 'Remove claim'}</button>` : ''}
            ${c.reopen ? `<button class="btn-ghost" data-act="reopen">Reopen</button>` : ''}
            ${c.done && r.status === 'open' ? `<button class="btn-ghost" data-act="done" title="${r.mine ? 'Got it another way' : 'Mark it complete'}">${r.mine ? 'Got it' : 'Complete'}</button>` : ''}
            ${c.edit ? `<button class="mini" data-act="edit" title="Edit">${icons.edit}</button>` : ''}
            ${c.cancel ? `<button class="mini" data-act="cancel" title="Cancel request">✕</button>` : ''}
            ${!c.cancel && c.remove ? `<button class="mini" data-act="remove" title="Delete">${icons.trash}</button>` : ''}
          </div>
        </div>
      </article>`;
    }).join('');
  }

  async function onListClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const card = b.closest('.rq-card');
    const id = card.dataset.id;
    const r = list.find((x) => x.id === id);
    const act = b.dataset.act;
    if (act === 'edit') {
      editing = id;
      form = { title: r.title, kind: r.kind, qty: r.qty || '', unit: r.unit || '', location: r.location, note: r.note, event_id: r.event_id || '', urgent: !!r.urgent };
      paintForm();
      paintList();
      if (matchMedia('(max-width: 760px)').matches) root.querySelector('#rq-form').scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (act === 'chat') { App.go('comms', { channel: 'rq:' + id }); return; }
    if (act === 'cancel' && !(await UI.confirm({ title: 'Cancel request', text: `“${r.title}” moves to Closed. You can reopen it later.`, ok: 'Cancel request' }))) return;
    if (act === 'remove' && !(await UI.confirm({ title: 'Delete request', text: `Remove “${r.title}” for the whole crew?`, ok: 'Delete', danger: true }))) return;
    try {
      await App.call(`requests.${act}`, id);
      const kind = KIND[r.kind] || KIND.other;
      if (act === 'claim') { FX.spark(e.clientX, e.clientY, 10, 40); UI.toast('Claimed', `${r.from} gets pinged that you’re ${kind.doing}: ${r.title}. It stays on the list with your name until ${r.from} marks it complete.`); }
      if (act === 'done') UI.toast(kind.done, r.title);
      await refresh();
    } catch {} // App.call shows why
  }

  // Keep what was typed when the form is redrawn (e.g. switching the type).
  function readForm() {
    const box = root.querySelector('#rq-form');
    const v = (id) => { const x = box.querySelector(id); return x ? x.value : undefined; };
    const t = v('#rq-title'); if (t !== undefined) form.title = t;
    const q = v('#rq-qty'); if (q !== undefined) form.qty = q;
    const u = v('#rq-unit'); if (u !== undefined) form.unit = u;
    const l = v('#rq-loc'); if (l !== undefined) form.location = l;
    const n = v('#rq-note-in'); if (n !== undefined) form.note = n;
    const e = v('#rq-ev'); if (e !== undefined) form.event_id = e;
    const g = box.querySelector('#rq-urgent'); if (g) form.urgent = g.checked;
  }

  function paintForm() {
    const box = root.querySelector('#rq-form');
    if (!App.can('requests')) {
      box.innerHTML = `<div class="panel-title">New request</div><div class="empty"><span class="orb">Read-only</span>Posting and claiming requests needs the requests permission. A General or Administrator can grant it.</div>`;
      return;
    }
    const isEdit = !!editing;
    const kind = KIND[form.kind] || KIND.item;
    const spec = fieldsOf(form.kind);
    const ores = (window.SC_MINING ? SC_MINING.ores.map((o) => o.name) : []);
    const ships = [...new Set([...((window.SC_SHOPS && SC_SHOPS.ships) || []).map((x) => x[0]), ...(window.SC_SHIPS || []).map((x) => x[1])])].sort();
    const places = window.Views.mining && Views.mining.PLACES ? Views.mining.PLACES.map((p) => p.name) : [];
    const stations = ['Levski', 'Area18', 'Lorville', 'New Babbage', 'Orison', 'Port Tressler', 'Everus Harbor', 'Baijini Point', 'Seraphim Station', 'ARC-L1', 'CRU-L1', 'HUR-L1', 'HUR-L2', 'MIC-L1', 'MIC-L2', 'MIC-L5', 'Ruin Station', 'Checkmate', 'Orbituary', 'Pyro Gateway', 'Nyx Gateway', 'Stanton Gateway'];
    const upcoming = App.S.events.filter((e) => e.remaining > 0);
    const suggest = form.kind === 'ore' ? ores : form.kind === 'ship' ? ships : [];
    const units = unitsFor(form.kind, form.title);
    if (units.length && !units.includes(form.unit)) form.unit = units[0];
    box.innerHTML = `
      <div class="panel-title">${isEdit ? 'Edit request' : 'New request'}</div>
      <div class="field"><label>Type</label><div class="rq-kinds">${Object.entries(KIND).map(([k, v]) => `<button type="button" class="rq-kind ${form.kind === k ? 'on' : ''}" data-kind="${k}">${v.icon()}<span>${v.label}</span></button>`).join('')}</div></div>
      <div class="field"><label>${kind.what}</label><input class="holo" id="rq-title" maxlength="60" ${suggest.length ? 'list="rq-things"' : ''} placeholder="${esc(kind.ph)}" value="${esc(form.title)}" autocomplete="off">
        ${suggest.length ? `<datalist id="rq-things">${suggest.map((n) => `<option value="${esc(n)}" ${form.kind === 'ore' ? `label="${esc(oreKind(oreOf(n)))}"` : ''}>`).join('')}</datalist>` : ''}</div>
      ${form.kind === 'ore' ? `<div class="rq-orekind" id="rq-orekind">${esc(oreKind(oreOf(form.title)))}</div>` : ''}
      ${form.kind === 'ship' ? '<div class="rq-price" id="rq-price"></div>' : ''}
      ${spec.qty ? `<div class="row">
        <div class="field"><label id="rq-qtylabel">${form.kind === 'ore' && oreGem(oreOf(form.title)) ? 'How many' : kind.qty}</label><input class="holo" id="rq-qty" type="number" min="0" step="any" inputmode="decimal" placeholder="${form.kind === 'ship' ? 'aUEC' : 'Any'}" value="${esc(form.qty)}"></div>
        ${spec.units.length > 1 ? `<div class="field" id="rq-unitbox">${unitBox(units)}</div>` : ''}
      </div>` : ''}
      ${spec.location ? `<div class="field"><label>${kind.where}</label><input class="holo" id="rq-loc" maxlength="60" list="rq-places" placeholder="Station, planet or ship (optional)" value="${esc(form.location)}" autocomplete="off">
        <datalist id="rq-places">${[...stations, ...places].map((n) => `<option value="${esc(n)}">`).join('')}</datalist></div>` : ''}
      ${spec.mission && upcoming.length ? `<div class="field"><label>For a mission</label><select class="holo" id="rq-ev"><option value="">No mission</option>${upcoming.map((e) => `<option value="${e.id}" ${form.event_id === e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</select></div>` : ''}
      <div class="field"><label>Note</label><textarea class="holo" id="rq-note-in" maxlength="240" placeholder="${esc(kind.note)}">${esc(form.note)}</textarea></div>
      <label class="tog rq-urg"><input type="checkbox" id="rq-urgent" ${form.urgent ? 'checked' : ''}><span class="track"><span class="knob"></span></span><span>Urgent</span></label>
      <div class="form-actions">
        ${primary(isEdit ? 'Save request' : `${icons.plus} Post request`, 'id="rq-save"')}
        ${isEdit ? '<button class="btn-secondary" id="rq-cancel">Cancel</button>' : ''}
      </div>`;
    box.querySelector('.rq-kinds').addEventListener('click', (e) => {
      const k = e.target.closest('[data-kind]');
      if (!k || k.dataset.kind === form.kind) return;
      readForm();
      form.kind = k.dataset.kind;
      paintForm();
    });
    const title = box.querySelector('#rq-title');
    const paintPrice = () => {
      const el = box.querySelector('#rq-price');
      if (!el) return;
      const p = shipPrice(title.value);
      el.innerHTML = p ? `<span>Cheapest: <b>${p.price.toLocaleString()} aUEC</b> at ${esc(p.shop)}${p.place ? `, ${esc(p.place)}` : ''}</span><button type="button" class="btn-ghost" id="rq-full">Need all of it</button>`
        : title.value.trim() ? '<span>No shop sells this one in game right now: say how much you need.</span>' : '<span>Pick a ship to see what it costs in game.</span>';
      const full = el.querySelector('#rq-full');
      if (full) full.addEventListener('click', () => { box.querySelector('#rq-qty').value = p.price; });
    };
    paintPrice();
    title.addEventListener('input', paintPrice);
    if (form.kind === 'ore') {
      title.addEventListener('input', () => {
        const ub = box.querySelector('#rq-unitbox');
        const units = unitsFor('ore', title.value);
        const cur = box.querySelector('#rq-unit');
        if (cur) form.unit = cur.value;
        if (!units.includes(form.unit)) form.unit = units[0];
        if (ub) ub.innerHTML = unitBox(units);
        box.querySelector('#rq-orekind').textContent = oreKind(oreOf(title.value));
        box.querySelector('#rq-qtylabel').textContent = oreGem(oreOf(title.value)) ? 'How many' : kind.qty;
      });
    }
    title.addEventListener('change', () => {
      // Typed an ore or ship name under another type: switch to it.
      const v = title.value.trim().toLowerCase();
      const k = ores.some((n) => n.toLowerCase() === v) ? 'ore' : ships.some((n) => n.toLowerCase() === v) ? 'ship' : null;
      if (k && k !== form.kind && (form.kind === 'item' || form.kind === 'other')) { readForm(); form.kind = k; paintForm(); }
    });
    box.querySelector('#rq-save').addEventListener('click', save);
    title.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
    const cancel = box.querySelector('#rq-cancel');
    if (cancel) cancel.addEventListener('click', () => { editing = null; form = blank(); paintForm(); paintList(); });
  }

  async function save() {
    const box = root.querySelector('#rq-form');
    const title = box.querySelector('#rq-title');
    readForm();
    const spec = fieldsOf(form.kind);
    const f = {
      title: form.title.trim(),
      kind: form.kind,
      qty: spec.qty ? form.qty : 0,
      unit: spec.units.length ? (unitsFor(form.kind, form.title).includes(form.unit) ? form.unit : unitsFor(form.kind, form.title)[0]) : '',
      location: spec.location ? form.location.trim() : '',
      note: form.note,
      event_id: spec.mission ? form.event_id : '',
      urgent: form.urgent,
    };
    if (!f.title) { title.classList.add('error'); UI.shake(title); title.focus(); return; }
    try {
      if (editing) {
        await App.call('requests.update', editing, f);
        UI.toast('Request updated', f.title);
      } else {
        await App.call('requests.create', f);
        UI.toast('Request posted', 'The crew can see it and claim it.');
      }
      editing = null;
      form = blank();
      paintForm();
      await refresh();
    } catch {}
  }

  return { render, refresh, onSync: () => refresh() };
})();
