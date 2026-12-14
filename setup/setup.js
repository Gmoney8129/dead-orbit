// Mission Setup — create or edit an event.
Views.setup = (() => {
  const { esc, fmt, icons, primary } = UI;
  const MILESTONE_CHOICES = [[604800, 'T-7 days'], [259200, 'T-3 days'], [86400, 'T-24 hours'], [43200, 'T-12 hours'], [3600, 'T-1 hour'], [900, 'T-15 minutes']];

  function render(root, params) {
    const editing = params.id ? App.S.events.find((e) => e.id === params.id) : null;
    if (!App.can('missions')) {
      root.innerHTML = `<div class="cd-none panel" style="--i:0"><div class="empty"><span class="orb">Access restricted</span>Mission Setup needs the missions permission (Captain and up, or granted by a General or Administrator). Your rank is ${esc(App.S.me ? App.S.me.role : 'unknown')}.</div></div>`;
      return;
    }
    if (editing && editing.locked) {
      root.innerHTML = `<div class="cd-none panel" style="--i:0"><div class="empty"><span class="orb">Not your mission</span>${esc(editing.name)} was made by ${esc(editing.locked.name)}${editing.locked.role ? ` (${esc(editing.locked.role)})` : ''}. Only the person who made a mission, a General or an Administrator can change or scrub it. Your rank is ${esc(App.S.me ? App.S.me.role : 'unknown')}.</div></div>`;
      return;
    }
    let when = editing ? editing.starts_at : params.at || defaultTime();
    const chosen = new Set(editing ? editing.alerts.filter((a) => a.sec > 0).map((a) => a.sec) : App.S.prefs.notifications.milestones);

    root.innerHTML = `
      <div class="setup">
        <div class="view-head"><div><h1>${editing ? 'Mission Revision' : 'Mission Setup'}</h1><div class="sub">${editing ? 'Adjust the flight plan' : 'Plot a new mission and arm its countdown'}</div></div></div>
        <div class="setup-grid">
          <section class="panel setup-form" style="--i:0">
            <div class="panel-title">Mission Parameters</div>
            <div class="field holo-field" style="--k:0"><label>Mission name</label><input class="holo" id="s-name" maxlength="90" placeholder="e.g. Team offsite kickoff" value="${esc(editing ? editing.name : '')}"></div>
            <div class="field holo-field" style="--k:1"><label>Location</label><input class="holo" id="s-loc" maxlength="120" placeholder="Room, address or call link" value="${esc(editing ? editing.location : '')}"></div>
            <div class="field holo-field" style="--k:2"><label>Briefing</label><textarea class="holo" id="s-desc" maxlength="2000" placeholder="What is this mission about?">${esc(editing ? editing.description : '')}</textarea></div>
            <div class="field holo-field" style="--k:3"><label>T-minus alerts</label>
              <div class="mile-grid">${MILESTONE_CHOICES.map(([s, l]) => `<label class="chk"><input type="checkbox" value="${s}" ${chosen.has(s) ? 'checked' : ''}><span class="box"><svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3L13 4.5"/></svg></span>${l}</label>`).join('')}</div>
            </div>
            <div class="setup-when holo-field" style="--k:4"><span class="label">Launch window</span><div class="orb" id="s-when"></div><div class="s-rel" id="s-rel"></div></div>
            <div class="form-actions">
              ${primary(editing ? 'Save Revision' : 'Launch Mission', 'id="s-save"')}
              <button class="btn-secondary" data-go="${editing ? 'countdown' : 'dashboard'}" ${editing ? `data-id="${editing.id}"` : ''}>Cancel</button>
              ${editing ? `<span class="grow"></span><button class="btn-danger" id="s-del">Scrub mission</button>` : ''}
            </div>
          </section>
          <section class="panel setup-picker" style="--i:1">
            <div class="panel-title">Star Map · Date & Time</div>
            <div id="s-pick"></div>
          </section>
        </div>
      </div>`;

    // Submit pulses until it is clicked.
    const saveBtn = root.querySelector('#s-save');
    saveBtn.classList.add('big', 'pulse-hard');

    const paintWhen = () => {
      root.querySelector('#s-when').textContent = fmt.full(when);
      const left = when - Date.now();
      root.querySelector('#s-rel').textContent = left > 0 ? `Launches in ${fmt.short(left)}` : 'This time is in the past';
      root.querySelector('#s-rel').classList.toggle('warn', left <= 0);
    };
    UI.starPicker(root.querySelector('#s-pick'), { value: when, onChange: (v) => { when = v; paintWhen(); } });
    paintWhen();

    saveBtn.addEventListener('click', async () => {
      const nameEl = root.querySelector('#s-name');
      const name = nameEl.value.trim();
      if (!name) { nameEl.classList.add('error'); UI.shake(nameEl); nameEl.focus(); return; }
      if (when <= Date.now() && !editing) {
        const ok = await UI.confirm({ title: 'Past launch window', text: 'This time has already passed. Save it anyway as a completed mission?', ok: 'Save anyway' });
        if (!ok) return;
      }
      saveBtn.classList.remove('pulse-hard');
      const milestones = UI.$$('.mile-grid input:checked', root).map((i) => Number(i.value));
      const fields = { name, location: root.querySelector('#s-loc').value, description: root.querySelector('#s-desc').value, starts_at: when, milestones };
      try {
        const saved = editing ? await App.call('events.update', editing.id, fields) : await App.call('events.create', fields);
        UI.toast(editing ? 'Flight plan revised' : 'Mission plotted', `${saved.name} · T-${fmt.short(saved.starts_at - Date.now())}`);
        if (!editing) App.S.fresh.add(saved.id);
        await App.load();
        App.go('countdown', { id: saved.id });
      } catch {
        saveBtn.classList.add('pulse-hard');
      }
    });

    const del = root.querySelector('#s-del');
    if (del) {
      del.addEventListener('click', async () => {
        const ok = await UI.confirm({ title: 'Scrub mission', text: `Delete “${editing.name}” and its supply manifest?`, ok: 'Scrub', danger: true });
        if (!ok) return;
        try {
          await App.call('events.remove', editing.id);
          UI.toast('Mission scrubbed', editing.name);
          await App.load();
          App.go('dashboard');
        } catch {}
      });
    }
    setTimeout(() => root.querySelector('#s-name') && root.querySelector('#s-name').focus(), 400);
  }

  function defaultTime() {
    const d = new Date(Date.now() + 86400e3);
    d.setHours(13, 0, 0, 0);
    return d.getTime();
  }

  return { render };
})();
