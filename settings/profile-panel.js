// Settings › Your Profile Card: what the crew sees on the roster, in Comms and on the map.
// Saved with profiles.set (src/logic/profiles/profiles.js), synced to the crew.
window.ProfilePanel = (() => {
  const { esc } = UI;
  const ROLES = ['', 'Pilot', 'Miner', 'Medic', 'Hauler', 'Gunner', 'Engineer', 'Salvager', 'Explorer', 'Trader', 'Bounty hunter', 'Racer', 'Leader'];
  const BANNERS = ['nebula', 'sunset', 'aurora', 'crimson', 'ocean', 'gold', 'void', 'hazard', 'synth', 'forest'];
  const NAME_COLORS = ['', 'cyan', 'green', 'gold', 'orange', 'red', 'pink', 'violet', 'white', 'donor-gold', 'rainbow'];
  const PIN_ICONS = ['dot', 'star', 'ship', 'skull', 'pick', 'cross', 'diamond', 'bolt', 'crown', 'heart'];
  const PIN_COLORS = ['#6be3ff', '#5be89a', '#ffcf4a', '#ff8a3d', '#ff4d5e', '#ff6fd8', '#b388ff', '#ffffff'];
  let root = null, card = null, badges = [], dirty = false;

  const donor = () => !!(App.S.me && App.S.me.rainbow);
  const blank = () => ({ banner: 'nebula', ship: '', role: '', status: '', nameColor: '', badge: '', pin: { icon: 'dot', color: '#6be3ff' } });

  function html() {
    return `<section class="panel pp-panel" style="--i:4" id="pp-panel">
      <div class="panel-title">Your Profile Card<span class="grow"></span><span class="count" id="pp-state"></span></div>
      <div id="pp-body"><p class="hint">Loading…</p></div>
    </section>`;
  }

  function paint() {
    const body = root && root.querySelector('#pp-body');
    if (!body) return;
    if (!card) { body.innerHTML = '<p class="hint">Pick who is using this console first.</p>'; return; }
    const c = card, ships = (window.SC_SHIPS || []).map((s) => `${s[0]} ${s[1]}`);
    body.innerHTML = `
      <div class="pp-grid">
        <div class="pp-preview" id="pp-preview">${ProfileUI.cardHtml(App.S.me, c, badges)}</div>
        <div class="pp-form">
          <div class="label">Banner</div>
          <div class="pp-swatches">${BANNERS.map((b) => `<button type="button" class="pp-ban pb-${b} ${c.banner === b ? 'on' : ''}" data-ppban="${b}" title="${esc(ProfileUI.BANNER_NAMES[b])}"></button>`).join('')}</div>
          <div class="pp-two">
            <label class="field"><span class="label">What you do</span><select class="holo" data-pp="role">${ROLES.map((r) => `<option value="${esc(r)}" ${c.role === r ? 'selected' : ''}>${r || '—'}</option>`).join('')}</select></label>
            <label class="field"><span class="label">Favourite ship</span><input class="holo" data-pp="ship" maxlength="60" list="pp-ships" value="${esc(c.ship)}" placeholder="e.g. Drake Cutlass Black"><datalist id="pp-ships">${ships.map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist></label>
          </div>
          <label class="field"><span class="label">Status line</span><input class="holo" data-pp="status" maxlength="80" value="${esc(c.status)}" placeholder="e.g. Mining on Daymar"></label>
          <div class="label">Name colour <small>in Comms and on your card</small></div>
          <div class="pp-swatches">${NAME_COLORS.map((k) => { const lock = (k === 'donor-gold' || k === 'rainbow') && !donor(); return `<button type="button" class="pp-col ${lock ? 'pn-none' : 'pn-' + (k || 'none')} ${c.nameColor === k ? 'on' : ''} ${lock ? 'locked' : ''}" data-ppcol="${k}" title="${esc(ProfileUI.COLOR_NAMES[k])}${lock ? ' · for people who donated' : ''}">${lock ? '🔒' : 'Aa'}</button>`; }).join('')}</div>
          <div class="pp-two">
            <label class="field"><span class="label">Badge by your name</span><select class="holo" data-pp="badge"><option value="">None</option>${badges.map((b) => `<option value="${esc(b.id)}" ${c.badge === b.id ? 'selected' : ''}>${esc(b.icon)} ${esc(b.label)}</option>`).join('')}</select></label>
            <div class="field"><span class="label">Your map pin <small>what the crew sees on the map</small></span>
              <div class="pp-swatches">${PIN_ICONS.map((i) => `<button type="button" class="pp-pin ${c.pin.icon === i ? 'on' : ''}" data-ppicon="${i}" style="color:${esc(c.pin.color)}">${ProfileUI.PIN_GLYPH[i]}</button>`).join('')}</div>
              <div class="pp-swatches">${PIN_COLORS.map((k) => `<button type="button" class="pp-dot ${c.pin.color === k ? 'on' : ''}" data-ppdot="${k}" style="background:${k}"></button>`).join('')}</div>
            </div>
          </div>
          <p class="hint">Badges come from what you do: your rank, donating, missions you went on, bugs you reported, duels you won.</p>
          <div class="console-actions"><button class="btn-secondary" id="pp-save" ${dirty ? '' : 'disabled'}>Save card</button><span class="hint" id="pp-note"></span></div>
        </div>
      </div>`;
  }
  const repaintPreview = () => { const p = root.querySelector('#pp-preview'); if (p) p.innerHTML = ProfileUI.cardHtml(App.S.me, card, badges); const s = root.querySelector('#pp-save'); if (s) s.disabled = !dirty; };

  async function load() {
    try { const r = await App.call('profiles.mine'); card = r ? { ...blank(), ...(r.card || {}) } : null; badges = (r && r.badges) || []; } catch { card = null; }
    dirty = false;
    paint();
  }

  function wire(el) {
    root = el;
    const panel = root.querySelector('#pp-panel');
    if (!panel) return;
    load();
    panel.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b || !card) return;
      const d = b.dataset;
      if (d.ppban) { card.banner = d.ppban; dirty = true; paint(); }
      else if (d.ppcol != null) {
        if (b.classList.contains('locked')) return UI.toast('Name colour', 'Donor Gold and Rainbow RGB are for people who donated. An Administrator turns it on for you on the Crew Roster.', 'info');
        card.nameColor = d.ppcol; dirty = true; paint();
      } else if (d.ppicon) { card.pin = { ...card.pin, icon: d.ppicon }; dirty = true; paint(); }
      else if (d.ppdot) { card.pin = { ...card.pin, color: d.ppdot }; dirty = true; paint(); }
      else if (b.id === 'pp-save') {
        b.disabled = true;
        try { card = { ...blank(), ...(await App.call('profiles.set', card)) }; dirty = false; await ProfileUI.load(); paint(); UI.toast('Profile card saved', 'The crew sees it now.', 'success'); }
        catch (er) { b.disabled = false; UI.toast('Profile card', er.message, 'error'); }
      }
    });
    panel.addEventListener('input', (e) => {
      const k = e.target.dataset.pp;
      if (!k || !card) return;
      card[k] = e.target.value; dirty = true; repaintPreview();
    });
  }

  return { html, wire };
})();
