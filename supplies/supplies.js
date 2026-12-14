// Cargo Manifest Console — supplies per mission.
Views.supplies = (() => {
  const { esc, fmt, icons, primary } = UI;
  let root = null;
  let ev = null;
  let list = [];
  let editing = null; // item id being edited in the side panel
  let form = {};

  const STATUS_CLASS = { Complete: 'c-ok', 'In Progress': 'c-warn', Needed: 'c-bad' };

  async function render(el) {
    root = el;
    ev = App.focusEvent();
    editing = null;
    if (!ev) {
      root.innerHTML = `<div class="cd-none panel" style="--i:0"><div class="empty"><span class="orb">No mission selected</span>Supplies belong to a mission. Create one first.</div>
        <div style="text-align:center">${primary(`${icons.plus} Mission Setup`, `data-go="setup" ${App.can('missions') ? '' : 'disabled'}`)}</div></div>`;
      return;
    }
    root.innerHTML = `
      <div class="cargo">
        <div class="view-head">
          <div><h1>Mission Supplies Manifest</h1><div class="sub" id="cg-sub"></div></div>
          <div class="grow"></div>
          <div class="cg-pick" id="cg-pick"></div>
        </div>
        <div class="cargo-main">
          <section class="panel manifest-panel" style="--i:0">
            <div class="manifest-head">
              <span>Item</span><span>Needed</span><span>Committed</span><span>Assigned to</span><span>Status</span><span></span>
            </div>
            <div class="manifest-rows scroll" id="cg-rows"></div>
            <div class="manifest-sum" id="cg-sum"></div>
          </section>
          <aside class="panel add-panel" style="--i:1" id="cg-form"></aside>
        </div>
        <svg class="cargo-map" id="cg-map"></svg>
      </div>`;
    UI.holoSelect(root.querySelector('#cg-pick'), {
      options: App.S.events.map((e) => ({ value: e.id, label: `${e.name} — ${fmt.date(e.starts_at)}` })),
      value: ev.id,
      onChange: (id) => { App.S.eventId = id; render(root); },
    });
    root.querySelector('#cg-rows').addEventListener('click', onRowClick);
    paintForm();
    await refresh();
  }

  async function refresh() {
    if (!root || !root.isConnected || !ev) return;
    const fresh = App.S.events.find((e) => e.id === ev.id);
    if (!fresh) return render(root);
    ev = fresh;
    list = await window.orbit.call('items.list', ev.id);
    if (editing && !list.find((i) => i.id === editing)) { editing = null; paintForm(); }
    root.querySelector('#cg-sub').textContent = `Event: ${ev.name} · ${fmt.date(ev.starts_at)} ${fmt.time(ev.starts_at)}`;
    paintRows();
    paintMap();
  }

  function paintRows() {
    const rows = root.querySelector('#cg-rows');
    const edit = App.can('supplies');
    const commit = App.can('commit');
    if (!list.length) {
      rows.innerHTML = `<div class="empty"><span class="orb">Manifest empty</span>${edit ? 'Add the first item with the panel on the right.' : 'Nothing has been added for this mission yet.'}</div>`;
    } else {
      rows.innerHTML = list.map((it, k) => `
        <div class="mrow ${editing === it.id ? 'editing' : ''}" data-id="${it.id}" style="--k:${k}">
          <div class="m-name"><span class="m-icon ${it.category}">${icons[it.category] || icons.container}</span>
            <div><b>${esc(it.name)}</b>${it.notes ? `<small>${esc(it.notes)}</small>` : ''}</div></div>
          <div class="m-num orb">${it.qty_needed}</div>
          <div class="m-commit">
            ${commit ? `<button class="mini" data-act="dec" aria-label="One less">−</button>` : ''}
            <span class="orb">${it.qty_committed}</span>
            ${commit ? `<button class="mini" data-act="inc" aria-label="One more">+</button>` : ''}
          </div>
          <div class="m-who">${it.assigned_to && App.userName(it.assigned_to) ? `<span class="avatar xs">${esc(UI.initials(App.userName(it.assigned_to)))}</span>${esc(App.userName(it.assigned_to))}` : '<span class="muted">Unassigned</span>'}</div>
          <div class="m-status"><span class="pill ${STATUS_CLASS[it.status]}">${it.status}</span>
            <div class="bar ${STATUS_CLASS[it.status]}"><i style="width:${Math.round(it.ratio * 100)}%"></i></div></div>
          <div class="m-act">${edit ? (it.locked
            ? `<span class="m-lock" title="Added by ${esc(it.locked.name)} (${esc(it.locked.role)}). Only a ${esc(it.locked.role)} or higher can change it.">${icons.lock}</span>`
            : `<button class="btn-ghost" data-act="edit" title="Edit">${icons.edit}</button><button class="btn-ghost danger" data-act="del" title="Remove">${icons.trash}</button>`) : ''}</div>
        </div>`).join('');
    }
    const done = list.filter((i) => i.status === 'Complete').length;
    const part = list.filter((i) => i.status === 'In Progress').length;
    root.querySelector('#cg-sum').innerHTML = list.length
      ? `<span><i class="dot c-ok"></i>${done} complete</span><span><i class="dot c-warn"></i>${part} in progress</span><span><i class="dot c-bad"></i>${list.length - done - part} needed</span>
         <span class="grow"></span><span class="orb">${Math.round((done / list.length) * 100)}% loaded</span>`
      : '';
  }

  async function onRowClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const id = b.closest('.mrow').dataset.id;
    const it = list.find((x) => x.id === id);
    if (b.dataset.act === 'inc') await App.call('items.commit', id, 1).catch(() => {});
    if (b.dataset.act === 'dec') await App.call('items.commit', id, -1).catch(() => {});
    if (b.dataset.act === 'edit') { editing = id; form = { ...it }; paintForm(); paintRows(); }
    if (b.dataset.act === 'del') {
      const ok = await UI.confirm({ title: 'Jettison item', text: `Remove “${it.name}” from the manifest?`, ok: 'Remove', danger: true });
      if (ok) await App.call('items.remove', id).catch(() => {});
    }
  }

  function paintForm() {
    const box = root.querySelector('#cg-form');
    if (!App.can('supplies')) {
      box.innerHTML = `<div class="panel-title">Add to Manifest</div><div class="empty"><span class="orb">Read-only</span>Adding supplies needs the supplies permission (Captain and up). A General or Administrator can grant it.</div>`;
      return;
    }
    const isEdit = !!editing;
    if (!isEdit) form = { name: '', category: 'container', qty_needed: 1, qty_committed: 0, notes: '', assigned_to: '' };
    box.innerHTML = `
      <div class="panel-title">${isEdit ? 'Edit Manifest Entry' : 'Add to Manifest'}</div>
      <div class="field"><label>Item name</label><input class="holo" id="f-name" maxlength="80" placeholder="e.g. Folding tables" value="${esc(form.name)}"></div>
      <div class="field"><label>Type</label><div id="f-cat"></div></div>
      <div class="row">
        <div class="field"><label>Quantity</label><div id="f-qty"></div></div>
        ${isEdit ? `<div class="field"><label>Committed</label><div id="f-com"></div></div>` : ''}
      </div>
      <div class="field"><label>Notes</label><textarea class="holo" id="f-notes" maxlength="300" placeholder="Size, brand, where to drop it…">${esc(form.notes)}</textarea></div>
      <div class="field"><label>Assign to</label><div id="f-who"></div></div>
      <div class="form-actions">
        ${primary(isEdit ? 'Update Manifest' : `${icons.plus} Add to Manifest`, 'id="f-save"')}
        ${isEdit ? '<button class="btn-secondary" id="f-cancel">Cancel</button>' : ''}
      </div>`;
    const cat = UI.holoSelect(box.querySelector('#f-cat'), {
      options: App.S.boot.categories.map((c) => ({ value: c, label: c[0].toUpperCase() + c.slice(1) })),
      value: form.category,
      onChange: (v) => (form.category = v),
    });
    const qty = UI.stepper(box.querySelector('#f-qty'), { value: form.qty_needed, min: 1, onChange: (v) => (form.qty_needed = v) });
    const com = isEdit ? UI.stepper(box.querySelector('#f-com'), { value: form.qty_committed, min: 0, onChange: (v) => (form.qty_committed = v) }) : null;
    UI.holoSelect(box.querySelector('#f-who'), {
      options: [{ value: '', label: 'Unassigned' }, ...App.S.users.map((u) => ({ value: u.id, label: `${u.name}${u.callsign ? ' · ' + u.callsign : ''}` }))],
      value: form.assigned_to || '',
      onChange: (v) => (form.assigned_to = v),
      up: true,
    });
    box.querySelector('#f-save').addEventListener('click', async () => {
      const nameEl = box.querySelector('#f-name');
      form.name = nameEl.value.trim();
      form.notes = box.querySelector('#f-notes').value;
      form.qty_needed = qty.value;
      form.category = cat.value;
      if (com) form.qty_committed = com.value;
      if (!form.name) { nameEl.classList.add('error'); UI.shake(nameEl); nameEl.focus(); return; }
      try {
        if (isEdit) {
          await App.call('items.update', editing, form);
          UI.toast('Manifest updated', form.name);
        } else {
          await App.call('items.create', ev.id, form);
          UI.toast('Added to manifest', form.name);
        }
        editing = null;
        paintForm();
        box.querySelector('#f-name').focus();
      } catch {}
    });
    const cancel = box.querySelector('#f-cancel');
    if (cancel) cancel.addEventListener('click', () => { editing = null; paintForm(); paintRows(); });
    box.querySelector('#f-name').addEventListener('keydown', (e) => { if (e.key === 'Enter') box.querySelector('#f-save').click(); });
  }

  // Footer constellation: one star per item, lit and linked as items complete.
  function paintMap() {
    const svg = root.querySelector('#cg-map');
    const w = svg.clientWidth || 1000, h = 70;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    if (!list.length) { svg.innerHTML = ''; return; }
    const pts = list.map((it, i) => {
      // Stable pseudo-random height per item id.
      let hsh = 0; for (const ch of it.id) hsh = (hsh * 31 + ch.charCodeAt(0)) | 0;
      const x = 30 + ((w - 60) * (i + 0.5)) / list.length;
      const y = 14 + (Math.abs(hsh) % (h - 28));
      return { x, y, done: it.status === 'Complete', part: it.status === 'In Progress', name: it.name };
    });
    let lines = '';
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      lines += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="${a.done && b.done ? 'lit' : ''}"/>`;
    }
    svg.innerHTML = `<g class="map-lines">${lines}</g>` + pts.map((p, i) =>
      `<g class="map-star ${p.done ? 'lit' : p.part ? 'part' : ''}" style="--k:${i}"><circle cx="${p.x}" cy="${p.y}" r="${p.done ? 4 : 2.6}"/><title>${esc(p.name)}</title></g>`).join('');
  }

  addEventListener('resize', () => { if (App.S.view === 'supplies' && root && root.isConnected) paintMap(); });

  return { render, refresh, scene: 'cargo' };
})();
