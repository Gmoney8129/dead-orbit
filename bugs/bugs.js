// Bug Reports: anyone in the crew tells the person who runs Dead Orbit what's broken.
// A report says what happened, how to make it happen again, which screen and how bad;
// the app version, the platform and the last errors this window saw are added for them.
// The same form also takes feature requests: no severity, steps or errors, just what and why.
// Generals and Administrators set the status (confirmed, being worked on, fixed in a
// version, won't fix, duplicate) with a note; the reporter can add notes, change the report
// while it's open, or close it. Data: src/logic/bugs (synced with the crew like Requests).
Views.bugs = (() => {
  const { esc, icons, primary } = UI;
  let root = null;
  let data = { list: [], top: false, canReport: true, statuses: {} };
  let filter = 'open'; // open | ideas | done | mine | all
  let query = '';
  let open = null; // report shown in full
  let editing = null; // report being changed, or null for a new one
  let form = null;
  let acting = null; // { id, kind: 'status' | 'note' | 'close' }

  const SEV = {
    minor: ['Minor', 'Looks wrong, works fine', 'c-done'],
    annoying: ['Annoying', 'Gets in the way', 'c-warn'],
    broken: ['Broken', 'Something doesn’t work', 'c-bad'],
    crash: ['Crash / freeze', 'The app closes, freezes or goes blank', 'c-bad'],
  };
  const ST = { open: 'c-warn', confirmed: 'c-warn', working: 'c-ok', fixed: 'c-ok', wontfix: 'c-off', duplicate: 'c-off', closed: 'c-off' };
  const isF = (b) => b && b.kind === 'feature';
  const stName = (b, k) => ((isF(b) && data.featureStatuses) || data.statuses)[k] || k;
  const blank = (kind = (form && form.kind) || 'bug') => ({ kind, title: '', what: '', steps: '', expected: '', screen: lastScreen(), severity: 'annoying', errors: true });

  // The screen they were on before opening this tab is the likeliest culprit.
  function lastScreen() {
    const prev = App.S.prevView && App.S.prevView !== 'bugs' ? App.S.prevView : '';
    const t = (App.TABS || []).find(([id]) => id === prev);
    return t ? t[1] : '';
  }
  const screens = () => [...(App.TABS || []).map(([, l]) => l).filter((l) => l !== 'Bug Reports'), 'AI chat', 'Search (Ctrl+K)', 'In-game helper', 'Crew Roster', 'Mission Setup', 'Launch Mode', 'Discord bot', 'Updating', 'Phone app', 'Somewhere else'];
  // A dropdown of every screen (a typed-in box only ever suggested the screen already filled in).
  // A report made before this keeps its own text as an extra choice.
  const screenOpts = (cur) => {
    const list = screens();
    if (cur && !list.includes(cur)) list.unshift(cur);
    return `<option value=""${cur ? '' : ' selected'}>Pick a screen…</option>` + list.map((s) => `<option value="${esc(s)}"${s === cur ? ' selected' : ''}>${esc(s)}</option>`).join('');
  };

  function ago(ms) {
    const s = Math.max(0, (Date.now() - ms) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
    return `${Math.floor(s / 86400)}d ago`;
  }

  async function render(el, params = {}) {
    root = el;
    editing = null;
    acting = null;
    form = blank(params.kind === 'feature' ? 'feature' : 'bug');
    if (params.bug) { open = params.bug; filter = 'all'; }
    root.innerHTML = `
      <div class="bugs">
        <div class="view-head">
          <div><h1>Bug Reports</h1><div class="sub" id="bg-sub">Tell us what’s broken, or what you’d like added</div></div>
          <div class="grow"></div>
          <input class="holo bg-search" id="bg-q" placeholder="Search reports" value="${esc(query)}" />
          <div class="bg-seg" id="bg-filters"></div>
        </div>
        <div class="bg-main">
          <section class="panel bg-list-panel" style="--i:0"><div class="bg-list" id="bg-list"></div></section>
          <aside class="bg-side"><div class="panel bg-form" style="--i:1" id="bg-form"></div></aside>
        </div>
      </div>`;
    root.querySelector('#bg-list').addEventListener('click', onListClick);
    root.querySelector('#bg-filters').addEventListener('click', (e) => { const f = e.target.closest('[data-f]'); if (f) { filter = f.dataset.f; paintList(); } });
    root.querySelector('#bg-q').addEventListener('input', (e) => { query = e.target.value; paintList(); });
    paintForm();
    await refresh();
    if (open) { const c = root.querySelector(`[data-id="${CSS.escape(open)}"]`); if (c) c.scrollIntoView({ block: 'center' }); }
  }

  async function refresh() {
    if (!root || !root.isConnected) return;
    data = await App.call('bugs.list');
    paintList();
    if (App.refreshBugBadge) App.refreshBugBadge();
  }

  function visible() {
    const me = (App.S.me || {}).id;
    const q = query.trim().toLowerCase();
    let l = data.list;
    if (filter === 'open') l = l.filter((b) => !b.done);
    else if (filter === 'ideas') l = l.filter(isF);
    else if (filter === 'done') l = l.filter((b) => b.done);
    else if (filter === 'mine') l = l.filter((b) => b.from === me);
    if (q) l = l.filter((b) => [b.title, b.what, b.steps, b.screen, b.fromName, b.version].join(' ').toLowerCase().includes(q));
    // Worst first among open ones, newest activity first otherwise.
    const rank = { crash: 0, broken: 1, annoying: 2, minor: 3 }, r = (b) => (isF(b) ? 4 : rank[b.severity]);
    return l.slice().sort((a, b) => (filter === 'open' ? r(a) - r(b) : 0) || b.last - a.last);
  }

  function paintList() {
    const n = { open: data.list.filter((b) => !b.done).length, done: data.list.filter((b) => b.done).length, ideas: data.list.filter((b) => isF(b) && !b.done).length };
    root.querySelector('#bg-filters').innerHTML = [['open', `Open${n.open ? ' · ' + n.open : ''}`], ['ideas', `Feature requests${n.ideas ? ' · ' + n.ideas : ''}`], ['done', `Done${n.done ? ' · ' + n.done : ''}`], ['mine', 'Mine'], ['all', 'All']]
      .map(([k, l]) => `<button class="mn-chip ${filter === k ? 'on' : ''}" data-f="${k}">${l}</button>`).join('');
    const list = visible();
    const box = root.querySelector('#bg-list');
    if (!list.length) {
      box.innerHTML = `<div class="bg-empty">${icons.bug}<div>${query ? 'No report matches that.' : filter === 'open' ? 'No open bug reports. Nice.' : filter === 'ideas' ? 'No feature requests yet.' : filter === 'mine' ? 'You haven’t reported anything yet.' : 'Nothing here yet.'}</div></div>`;
      return;
    }
    box.innerHTML = list.map(card).join('');
  }

  function card(b, k) {
    const [sev, , sevCls] = SEV[b.severity] || SEV.annoying;
    const st = stName(b, b.status);
    const full = open === b.id;
    const a = b.can;
    const acts = [
      a.status && `<button class="btn-secondary bg-go" data-act="status">Set status</button>`,
      a.note && `<button class="btn-ghost" data-act="note">${b.mine && !data.top ? 'Add info' : 'Add note'}</button>`,
      a.edit && `<button class="btn-ghost" data-act="edit">Edit</button>`,
      a.close && `<button class="btn-ghost" data-act="close">${isF(b) ? 'Take it back' : 'It’s fine now'}</button>`,
      a.reopen && `<button class="btn-ghost" data-act="reopen">Reopen</button>`,
      `<button class="btn-ghost" data-act="copy" title="Copy as text (for Discord or GitHub)">Copy</button>`,
      a.remove && `<button class="btn-ghost mini" data-act="remove" title="Delete">✕</button>`,
    ].filter(Boolean).join('');
    const meta = [`<b>${esc(b.fromName)}</b>`, ago(b.created_at), b.version ? 'v' + esc(b.version) : '', b.platform ? esc(platformName(b.platform)) : '', b.screen ? `on <b>${esc(b.screen)}</b>` : ''].filter(Boolean).join(' · ');
    const body = full ? `
      <div class="bg-sec"><span>${isF(b) ? 'What it should do' : 'What happened'}</span><div class="bg-text">${esc(b.what)}</div></div>
      ${b.steps ? `<div class="bg-sec"><span>Steps to make it happen</span><div class="bg-text">${esc(b.steps)}</div></div>` : ''}
      ${b.expected ? `<div class="bg-sec"><span>${isF(b) ? 'Why it would help' : 'What should happen'}</span><div class="bg-text">${esc(b.expected)}</div></div>` : ''}
      ${b.errors ? `<div class="bg-sec"><span>Errors the app logged</span><pre class="bg-errors">${esc(b.errors)}</pre></div>` : ''}
      ${b.history.length ? `<div class="bg-sec"><span>Updates</span><div class="bg-hist">${b.history.map((h) => hist(h, b)).join('')}</div></div>` : ''}
      ${acting && acting.id === b.id ? inline(b) : ''}` : `<div class="bg-text bg-clip">${esc(b.what)}</div>`;
    return `
      <div class="bg-card ${b.done ? 'done' : ''} ${full ? 'full' : ''} ${isF(b) ? 'feature' : 'sev-' + b.severity}" data-id="${b.id}" style="--k:${Math.min(k, 12)}">
        <div class="bg-icon">${isF(b) ? icons.star || icons.bug : icons.bug}</div>
        <div class="bg-body">
          <div class="bg-title" data-act="toggle"><b>${esc(b.title)}</b>${b.edited ? '<em>edited</em>' : ''}</div>
          <div class="bg-meta">${meta}</div>
          ${b.fixedIn ? `<div class="bg-fixed">${isF(b) ? 'Added' : 'Fixed'} in ${esc(b.fixedIn)}</div>` : ''}
          ${body}
          <button class="bg-more" data-act="toggle">${full ? 'Show less' : `Show all${b.history.length ? ' · ' + b.history.length + ' update' + (b.history.length > 1 ? 's' : '') : ''}`}</button>
        </div>
        <div class="bg-right"><span class="pill ${ST[b.status] || ''}">${esc(st)}</span><span class="pill ${isF(b) ? 'c-done' : sevCls}">${isF(b) ? 'Feature request' : sev}</span><div class="bg-acts">${acts}</div></div>
      </div>`;
  }
  const platformName = (p) => ({ win32: 'Windows', linux: 'Linux', darwin: 'macOS', web: 'Phone / web' }[p] || p);
  function hist(h, b) {
    const st = h.status ? `<span class="pill ${ST[h.status] || ''}">${esc(stName(b, h.status))}${h.fixedIn ? ' · ' + esc(h.fixedIn) : ''}</span>` : '';
    return `<div class="bg-h ${h.top ? 'top' : ''}"><div class="bg-h-head"><b>${esc(h.fromName)}</b>${st}<span>${ago(h.created_at)}</span></div>${h.note ? `<div class="bg-text">${esc(h.note)}</div>` : ''}</div>`;
  }

  function inline(b) {
    if (acting.kind === 'status') {
      const ver = (App.S.boot && App.S.boot.version) || '';
      return `<div class="bg-inline" data-inline>
        <label>Status</label>
        <div class="bg-pick">${Object.entries((isF(b) && data.featureStatuses) || data.statuses).filter(([k]) => k !== 'closed').map(([k, l]) => `<button class="mn-chip ${acting.status === k ? 'on' : ''}" data-st="${k}">${esc(l)}</button>`).join('')}</div>
        ${acting.status === 'fixed' ? `<label>${isF(b) ? 'Added' : 'Fixed'} in version</label><input class="holo" id="bg-fixed" maxlength="20" value="${esc(acting.fixedIn || '')}" placeholder="e.g. ${esc(ver || '1.14')}" />` : ''}
        <label>Note for ${esc(b.fromName)} (optional)</label>
        <textarea class="holo" id="bg-note" rows="3" maxlength="1500" placeholder="e.g. Found it, the fix is in the next update">${esc(acting.note || '')}</textarea>
        <div class="bg-inline-acts"><button class="btn-ghost" data-act="inline-cancel">Back</button>${primary('Save', 'data-act="status-go"')}</div>
      </div>`;
    }
    const label = acting.kind === 'close' ? 'Anything to add? (optional)' : acting.kind === 'reopen' ? 'What’s still wrong? (optional)' : 'Note';
    const go = { close: 'Close report', reopen: 'Reopen', note: 'Add' }[acting.kind];
    return `<div class="bg-inline" data-inline>
      <label>${label}</label>
      <textarea class="holo" id="bg-note" rows="3" maxlength="1500" placeholder="${acting.kind === 'note' ? 'More detail, a screenshot link, or that it happened again' : ''}"></textarea>
      <div class="bg-inline-acts"><button class="btn-ghost" data-act="inline-cancel">Back</button>${primary(go, `data-act="${acting.kind}-go"`)}</div>
    </div>`;
  }

  async function onListClick(e) {
    const stb = e.target.closest('[data-st]');
    if (stb && acting) { acting.note = (root.querySelector('#bg-note') || {}).value || acting.note; acting.fixedIn = (root.querySelector('#bg-fixed') || {}).value || acting.fixedIn; acting.status = stb.dataset.st; paintList(); return; }
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const id = btn.closest('[data-id]').dataset.id;
    const b = data.list.find((x) => x.id === id);
    if (!b) return;
    const act = btn.dataset.act;
    const note = () => ((root.querySelector('#bg-note') || {}).value || '').trim();
    try {
      if (act === 'toggle') { open = open === id ? null : id; if (open !== id) acting = null; paintList(); return; }
      if (['status', 'note', 'close', 'reopen'].includes(act)) {
        open = id;
        acting = { id, kind: act, status: act === 'status' ? (b.status === 'open' ? 'confirmed' : b.status) : '', fixedIn: b.fixedIn || '' };
        paintList();
        setTimeout(() => { const t = root.querySelector('#bg-note'); if (t && act !== 'status') t.focus(); }, 30);
        return;
      }
      if (act === 'inline-cancel') { acting = null; paintList(); return; }
      if (act === 'status-go') {
        const st = acting.status;
        await App.call('bugs.status', id, { status: st, note: note(), fixedIn: (root.querySelector('#bg-fixed') || {}).value || '' });
        const done = ['fixed', 'wontfix', 'duplicate'].includes(st);
        UI.toast('Status saved', `${b.mine ? '' : b.fromName + ' will be told. '}${done && filter === 'open' ? 'It’s under Done now.' : ''}`.trim() || 'Saved.', 'ok');
      } else if (act === 'note-go') {
        if (!note()) { UI.toast('Write something', 'The note is empty.', 'alert'); return; }
        await App.call('bugs.note', id, note());
      } else if (act === 'close-go') {
        await App.call('bugs.close', id, note());
      } else if (act === 'reopen-go') {
        await App.call('bugs.reopen', id, note());
      } else if (act === 'edit') {
        editing = id;
        form = { kind: b.kind, title: b.title, what: b.what, steps: b.steps, expected: b.expected, screen: b.screen, severity: b.severity, errors: !!b.errors };
        paintForm();
        return;
      } else if (act === 'copy') {
        const text = await App.call('bugs.text', id);
        await navigator.clipboard.writeText(text);
        UI.toast('Copied', 'Paste it into Discord, a GitHub issue or an email.', 'ok');
        return;
      } else if (act === 'remove') {
        if (!(await UI.confirm({ title: isF(b) ? 'Delete feature request' : 'Delete bug report', text: `Delete “${b.title}” for the whole crew?`, ok: 'Delete', danger: true }))) return;
        await App.call('bugs.remove', id);
        if (open === id) open = null;
      }
      acting = null;
      await refresh();
    } catch {}
  }

  function paintForm() {
    const box = root.querySelector('#bg-form');
    if (!data.canReport && !editing) {
      box.innerHTML = `<h3>Report a bug</h3><div class="bg-muted">You need the “Send messages in Comms” permission to report bugs. Ask a General or Administrator.</div>`;
      return;
    }
    const errs = App.recentErrors ? App.recentErrors() : [];
    const sw = editing ? '' : `<div class="bg-pick bg-kind">${[['bug', 'Something’s broken'], ['feature', 'Request a feature']].map(([k, l]) => `<button class="mn-chip ${form.kind === k ? 'on' : ''}" data-kind="${k}">${l}</button>`).join('')}</div>`;
    if (isF(form)) paintFeature(box, sw); else box.innerHTML = `
      ${sw}
      <h3>${editing ? 'Change your report' : 'Report a bug'}</h3>
      <label>What went wrong (short title)</label>
      <input class="holo" id="bg-title" maxlength="100" value="${esc(form.title)}" placeholder="e.g. DPS tab freezes when I pick the Idris" />
      <label>How bad is it?</label>
      <div class="bg-sev">${Object.entries(SEV).map(([k, [l, hint]]) => `<button class="bg-sevbtn ${form.severity === k ? 'on' : ''} sev-${k}" data-sev="${k}" title="${esc(hint)}"><b>${l}</b><span>${esc(hint)}</span></button>`).join('')}</div>
      <label>Which screen?</label>
      <select class="holo" id="bg-screen">${screenOpts(form.screen)}</select>
      <label>What happened</label>
      <textarea class="holo" id="bg-what" rows="4" maxlength="2000" placeholder="What did you see? Any message on screen?">${esc(form.what)}</textarea>
      <label>Steps to make it happen again (optional)</label>
      <textarea class="holo" id="bg-steps" rows="3" maxlength="1200" placeholder="1. Open DPS&#10;2. Pick the Idris-M&#10;3. Click the nose gun">${esc(form.steps)}</textarea>
      <label>What should have happened (optional)</label>
      <textarea class="holo" id="bg-expected" rows="2" maxlength="600">${esc(form.expected)}</textarea>
      ${editing ? '' : `<label class="bg-check"><input type="checkbox" id="bg-errs" ${form.errors ? 'checked' : ''} /> Add the app’s recent errors (${errs.length})</label>`}
      <div class="bg-foot">Dead Orbit ${esc((App.S.boot && App.S.boot.version) || '')} · ${esc(platformName((App.S.boot && App.S.boot.platform) || ''))} is added for you.</div>
      <div class="bg-form-acts">
        ${editing ? '<button class="btn-ghost" id="bg-cancel-edit">Cancel</button>' : ''}
        ${primary(editing ? 'Save changes' : 'Send report', 'id="bg-send"')}
      </div>`;
    const read = () => {
      form.title = box.querySelector('#bg-title').value;
      form.screen = box.querySelector('#bg-screen').value;
      form.what = box.querySelector('#bg-what').value;
      const st = box.querySelector('#bg-steps'); if (st) form.steps = st.value;
      form.expected = box.querySelector('#bg-expected').value;
      const c = box.querySelector('#bg-errs'); if (c) form.errors = c.checked;
    };
    box.querySelectorAll('[data-kind]').forEach((b) => b.addEventListener('click', () => { read(); form.kind = b.dataset.kind; paintForm(); }));
    box.querySelectorAll('[data-sev]').forEach((b) => b.addEventListener('click', () => { read(); form.severity = b.dataset.sev; paintForm(); }));
    const ce = box.querySelector('#bg-cancel-edit');
    if (ce) ce.addEventListener('click', () => { editing = null; form = blank(); paintForm(); });
    box.querySelector('#bg-send').addEventListener('click', async () => {
      read();
      const f = { kind: form.kind, title: form.title, what: form.what, steps: form.steps, expected: form.expected, screen: form.screen, severity: form.severity };
      try {
        if (editing) {
          await App.call('bugs.update', editing, f);
          open = editing;
        } else {
          if (form.errors && errs.length && !isF(form)) f.errors = errs.join('\n');
          const v = await App.call('bugs.create', f);
          open = v.id;
          filter = 'open';
          UI.toast(isF(f) ? 'Feature request sent' : 'Bug reported', 'Thanks. You’ll be told when its status changes.', 'ok');
        }
        editing = null;
        form = blank();
        paintForm();
        await refresh();
      } catch {}
    });
  }

  // A feature request: what they'd like and why. No severity, steps or errors.
  function paintFeature(box, sw) {
    box.innerHTML = `
      ${sw}
      <h3>${editing ? 'Change your request' : 'Request a feature'}</h3>
      <label>What would you like (short title)</label>
      <input class="holo" id="bg-title" maxlength="100" value="${esc(form.title)}" placeholder="e.g. A calculator in the app" />
      <label>Which screen is it for?</label>
      <select class="holo" id="bg-screen">${screenOpts(form.screen)}</select>
      <label>What should it do</label>
      <textarea class="holo" id="bg-what" rows="5" maxlength="2000" placeholder="Describe how you’d use it">${esc(form.what)}</textarea>
      <label>Why would it help (optional)</label>
      <textarea class="holo" id="bg-expected" rows="3" maxlength="600">${esc(form.expected)}</textarea>
      <div class="bg-form-acts">
        ${editing ? '<button class="btn-ghost" id="bg-cancel-edit">Cancel</button>' : ''}
        ${primary(editing ? 'Save changes' : 'Send request', 'id="bg-send"')}
      </div>`;
  }

  return { render, refresh, onSync: () => refresh() };
})();
