// Crew profile cards in the app (src/logic/profiles): the card itself (Crew Roster, Settings
// preview), names in each person's colour with the badge they picked (Comms), and their map pin
// (Locations › Crew, the planet map). Loaded once, refreshed when a card syncs in.
window.ProfileUI = (() => {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const PIN_GLYPH = { dot: '●', star: '★', ship: '✈', skull: '☠', pick: '⛏', cross: '✚', diamond: '◆', bolt: 'ϟ', crown: '♛', heart: '♥' };
  const BANNER_NAMES = { nebula: 'Nebula', sunset: 'Sunset', aurora: 'Aurora', crimson: 'Crimson', ocean: 'Ocean', gold: 'Gold', void: 'Void', hazard: 'Hazard', synth: 'Synthwave', forest: 'Forest' };
  const COLOR_NAMES = { '': 'Default', cyan: 'Cyan', green: 'Green', gold: 'Gold', orange: 'Orange', red: 'Red', pink: 'Pink', violet: 'Violet', white: 'White', 'donor-gold': 'Donor Gold', rainbow: 'Rainbow RGB' };
  let data = { cards: {}, badges: {} }, loading = null;

  async function load() {
    if (loading) return loading;
    loading = (async () => { try { data = (await App.call('profiles.all')) || data; } catch {} loading = null; window.dispatchEvent(new CustomEvent('profiles')); return data; })();
    return loading;
  }
  if (window.orbit && window.orbit.on) window.orbit.on('profiles', () => load());

  const card = (uid) => data.cards[uid] || null;
  const badges = (uid) => data.badges[uid] || [];
  const badgeOf = (uid) => { const c = card(uid); return c && c.badge ? badges(uid).find((b) => b.id === c.badge) : null; };
  const pin = (uid) => { const c = card(uid); return { glyph: PIN_GLYPH[(c && c.pin && c.pin.icon) || 'dot'], color: (c && c.pin && c.pin.color) || '#6be3ff' }; };

  // A name in the person's colour, with the badge they show
  function name(uid, text) {
    const c = card(uid), b = badgeOf(uid);
    return `<span class="pn ${c && c.nameColor ? 'pn-' + c.nameColor : ''}">${esc(text)}</span>${b ? ` <span class="pbadge" title="${esc(b.label)}">${esc(b.icon)} ${esc(b.label)}</span>` : ''}`;
  }

  // The card: banner, ship picture, name, what they do, status, badges
  function cardHtml(u, c, list, opts = {}) {
    c = c || {};
    const ship = c.ship ? `<div class="pc-ship">${window.ShipPic ? ShipPic.thumb(c.ship, '<span class="pc-shipico">✈</span>') : ''}<span><small>Favourite ship</small>${esc(c.ship)}</span></div>` : '';
    return `<div class="pcard pb-${esc(c.banner || 'nebula')} ${opts.small ? 'small' : ''}">
      <div class="pc-banner"><span class="pc-pin" style="color:${esc((c.pin && c.pin.color) || '#6be3ff')}">${PIN_GLYPH[(c.pin && c.pin.icon) || 'dot']}</span></div>
      <div class="pc-body">
        <div class="pc-name"><b class="pn ${c.nameColor ? 'pn-' + c.nameColor : ''}">${esc(u.name)}</b>${c.role ? `<span class="pc-role">${esc(c.role)}</span>` : ''}</div>
        ${c.status ? `<div class="pc-status">“${esc(c.status)}”</div>` : ''}
        ${ship}
        <div class="pc-badges">${(list || []).map((b) => `<span class="pbadge ${c.badge === b.id ? 'on' : ''}" title="${esc(b.label)}">${esc(b.icon)} ${esc(b.label)}</span>`).join('')}</div>
      </div></div>`;
  }
  const cardFor = (u, opts) => cardHtml(u, card(u.id), badges(u.id), opts);

  return { load, card, badges, badgeOf, pin, name, cardHtml, cardFor, PIN_GLYPH, BANNER_NAMES, COLOR_NAMES, get data() { return data; } };
})();
