// Mission fleet: which ship each crew member brings and whether they haul cargo.
// Fleet.panel(ev) draws the section; clicks are handled here for every screen.
// Ship names come from window.SC_SHIPS (shared/ships.js, Star Citizen Wiki).
window.Fleet = (() => {
  const { esc } = UI;
  const LIST = (window.SC_SHIPS || []).map(([maker, name, type, career, role, cargo, crew, size]) =>
    ({ maker, name, type, career, role, cargo, crew, size, key: (maker + ' ' + name).toLowerCase() }));
  const byName = new Map();
  for (const s of LIST) {
    byName.set(s.name.toLowerCase(), s);
    byName.set(s.key, s);
  }
  const find = (name) => (name ? byName.get(String(name).toLowerCase()) || null : null);
  const fmtScu = (n) => (n >= 1 ? Math.round(n).toLocaleString() : String(n));
  const label = (name) => {
    const s = find(name);
    return s ? `${esc(s.maker)} <b>${esc(s.name)}</b>` : `<b>${esc(name)}</b>`;
  };
  const shipIcon = '<svg viewBox="0 0 24 24" class="fl-ico"><path d="M12 2l3 7 6 3-6 3-3 7-3-7-6-3 6-3z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  const boxIcon = '<svg viewBox="0 0 24 24" class="fl-ico"><path d="M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';

  function panel(ev) {
    const r = ev.rsvp || { list: [] };
    const allowed = App.can('rsvp');
    const cant = r.mine === 'no';
    const mineShip = find(r.myShip);
    const me = !allowed
      ? '<div class="fl-note">Needs the RSVP permission to pick a ship.</div>'
      : cant
        ? `<div class="fl-note">You said you can't go, so no ship is listed for you.</div>`
        : `<div class="fl-me">
            <button class="fl-pick ${r.myShip ? 'set' : ''}" data-fleet-pick="${ev.id}">
              ${shipIcon}<span class="fl-pick-text">${r.myShip ? `${label(r.myShip)}${mineShip ? `<small>${esc(mineShip.role || mineShip.career)}${mineShip.cargo ? ` · ${fmtScu(mineShip.cargo)} SCU hold` : ''}</small>` : ''}` : 'Choose your ship'}</span>
              <span class="fl-chev">▾</span>
            </button>
            <label class="tog fl-cargo"><input type="checkbox" data-fleet-cargo="${ev.id}" ${r.myCargo ? 'checked' : ''}><span class="track"><span class="knob"></span></span><span>Bringing cargo</span></label>
            ${r.myCargo ? `<input class="holo fl-note-in" data-fleet-note="${ev.id}" maxlength="80" placeholder="What cargo? e.g. 32 SCU medical supplies" value="${esc(r.myCargoNote)}">` : ''}
          </div>`;
    const flying = (r.list || []).filter((x) => x.ship || x.cargo);
    const scu = flying.reduce((t, x) => t + ((find(x.ship) || {}).cargo || 0), 0);
    const rows = flying.map((x) => {
      const s = find(x.ship);
      return `<div class="fl-row fl-${x.status || 'going'}">
        <span class="rr-chip" title="${esc(x.name)}">${esc(UI.initials(x.name))}</span>
        <div class="fl-who"><span class="fl-name">${esc(x.name)}${x.status === 'maybe' ? ' <em>maybe</em>' : ''}</span>
          <span class="fl-ship">${x.ship ? label(x.ship) : '<i>No ship picked</i>'}${s && s.cargo ? `<small>${fmtScu(s.cargo)} SCU</small>` : ''}</span></div>
        ${x.cargo ? `<span class="fl-cargo-tag" title="${esc(x.cargo_note || 'Bringing cargo')}">${boxIcon}${esc(x.cargo_note || 'Cargo')}</span>` : ''}
      </div>`;
    }).join('');
    return `<div class="fleet" data-ev="${ev.id}">
      <span class="label">Your ship</span>${me}
      <div class="fl-head"><span class="label">Fleet</span><span class="fl-sum">${r.ships || 0} ship${r.ships === 1 ? '' : 's'} · ${r.haulers || 0} hauling${scu ? ` · ${fmtScu(scu)} SCU total hold` : ''}</span></div>
      ${rows ? `<div class="fl-list">${rows}</div>` : '<div class="fl-note">No ships picked yet.</div>'}
    </div>`;
  }

  // Redraw every fleet section for one mission after a change.
  function repaint(evId) {
    const ev = App.S.events.find((x) => x.id === evId);
    if (!ev) return;
    UI.$$(`.fleet[data-ev="${evId}"]`).forEach((el) => { el.outerHTML = panel(ev); });
  }

  async function save(evId, patch) {
    const ev = App.S.events.find((x) => x.id === evId);
    try {
      const res = await App.call('rsvp.loadout', evId, patch);
      if (ev) ev.rsvp = res;
      repaint(evId);
      UI.$$(`.rsvp[data-ev="${evId}"]`).forEach((el) => { el.outerHTML = UI.rsvpControl(ev, { compact: el.classList.contains('compact') }); });
    } catch (e) {
      UI.toast('Could not save', String((e && e.message) || e).replace(/^Error:\s*/, ''), 'error');
      repaint(evId);
    }
  }

  // ---------- Ship picker ----------
  async function pick(current) {
    let known = { mine: [], crew: [] };
    try { known = await App.call('rsvp.ships'); } catch {}
    return new Promise((resolve) => {
      const back = document.createElement('div');
      back.className = 'modal-back';
      back.innerHTML = `<div class="panel modal fl-modal">
        <div class="panel-title">Choose your ship<span class="grow"></span><button class="btn-ghost" data-close aria-label="Close">✕</button></div>
        <input class="holo fl-search" type="search" placeholder="Search ${LIST.length} ships: name, maker or role" autocomplete="off">
        <div class="fl-results"></div>
        <div class="actions"><button class="btn-secondary" data-none>No ship (riding along)</button></div>
      </div>`;
      const input = back.querySelector('.fl-search');
      const out = back.querySelector('.fl-results');
      const row = (s, name) => {
        const n = s ? s.name : name;
        return `<button class="fl-opt ${current && n.toLowerCase() === String(current).toLowerCase() ? 'on' : ''}" data-ship="${esc(n)}">
          <span class="fl-opt-name">${s ? `<small>${esc(s.maker)}</small>` : ''}<b>${esc(n)}</b></span>
          <span class="fl-opt-meta">${s ? `${esc(s.role || s.career || s.type)}${s.cargo ? ` · ${fmtScu(s.cargo)} SCU` : ''}${s.crew ? ` · crew ${s.crew}` : ''}` : 'Custom ship'}</span>
        </button>`;
      };
      const quick = (title, names) => (names.length
        ? `<div class="fl-group">${title}</div>${names.map((n) => row(find(n), n)).join('')}` : '');
      const draw = () => {
        const q = input.value.trim().toLowerCase();
        if (!q) {
          const top = [...new Set(known.mine)];
          const crew = known.crew.filter((n) => !top.some((t) => t.toLowerCase() === n.toLowerCase()));
          out.innerHTML = quick('Your ships', top) + quick('Crew ships', crew) +
            `<div class="fl-group">All ships</div>` + LIST.map((s) => row(s)).join('');
          return;
        }
        const words = q.split(/\s+/);
        const hits = LIST.filter((s) => {
          const hay = `${s.key} ${s.role} ${s.career} ${s.type}`.toLowerCase();
          return words.every((w) => hay.includes(w));
        });
        const exact = hits.some((s) => s.name.toLowerCase() === q || s.key === q);
        const typed = input.value.trim().replace(/\s+/g, ' ').slice(0, 40);
        out.innerHTML = hits.map((s) => row(s)).join('') +
          (exact ? '' : `<button class="fl-opt fl-custom" data-ship="${esc(typed)}"><span class="fl-opt-name"><b>Use “${esc(typed)}”</b></span><span class="fl-opt-meta">Not on the list</span></button>`);
      };
      const done = (v) => { back.remove(); removeEventListener('keydown', onKey); resolve(v); };
      const onKey = (e) => { if (e.key === 'Escape') done(undefined); };
      input.addEventListener('input', draw);
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { const first = out.querySelector('[data-ship]'); if (first) done(first.dataset.ship); }
      });
      back.addEventListener('click', (e) => {
        const o = e.target.closest('[data-ship]');
        if (o) return done(o.dataset.ship);
        if (e.target.closest('[data-none]')) return done('');
        if (e.target === back || e.target.closest('[data-close]')) done(undefined);
      });
      addEventListener('keydown', onKey);
      document.body.appendChild(back);
      draw();
      // Phones: don't pop the keyboard over the list straight away.
      if (!matchMedia('(hover: none)').matches) input.focus();
      const on = out.querySelector('.fl-opt.on');
      if (on) on.scrollIntoView({ block: 'center' });
    });
  }

  document.addEventListener('click', async (e) => {
    const p = e.target.closest('[data-fleet-pick]');
    if (!p) return;
    const ev = App.S.events.find((x) => x.id === p.dataset.fleetPick);
    const ship = await pick(ev && ev.rsvp ? ev.rsvp.myShip : '');
    if (ship === undefined) return;
    await save(p.dataset.fleetPick, { ship });
    if (ship) FX.spark(e.clientX, e.clientY, 8, 34);
  });
  document.addEventListener('change', (e) => {
    const c = e.target.closest('[data-fleet-cargo]');
    if (c) save(c.dataset.fleetCargo, { cargo: c.checked });
    const n = e.target.closest('[data-fleet-note]');
    if (n) save(n.dataset.fleetNote, { cargo_note: n.value });
  });

  return { panel, repaint, find, pick, ships: LIST };
})();
