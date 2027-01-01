// The picture of a ship (shared/ship-pics/, listed with who made each one in shared/ship-pics.js),
// for the Ship Shops and DPS Calculator tabs. A ship without one shows the plain icon instead.
window.ShipPic = (() => {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const low = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  const PICS = (window.SC_PICS && SC_PICS.ships) || {};
  const BY = new Map(Object.keys(PICS).map((n) => [low(n), PICS[n]]));

  // "RSI Aurora Mk II" and "Aurora Mk II" are the same ship: drop words off the front until one matches.
  function find(name) {
    const w = String(name || '').split(/\s+/);
    for (let i = 0; i < w.length; i++) { const p = BY.get(low(w.slice(i).join(' '))); if (p) return p; }
    const plain = window.Special && Special.plain(name); // a Wikelo or Executive Hangar ship: the plain one's picture
    return plain ? find(plain) : null;
  }
  const img = (p, lazy) => (p ? `<img class="spic-img" src="shared/ship-pics/${esc(p[0])}" alt="" ${lazy ? 'loading="lazy" ' : ''}decoding="async" draggable="false">` : '');

  // The small one in a list row. The icon sits behind it, so it shows until (or unless) the picture does.
  const thumb = (name, icon) => `<span class="spic-thumb">${icon}${img(find(name), true)}</span>`;

  // The big one beside the ship's name, with its credit underneath.
  function banner(name, icon) {
    const p = find(name);
    if (!p) return `<span class="spic-none">${icon}</span>`;
    const own = !p[2] || /^Cloud Imperium/i.test(p[2]); // game art, not a fan's own licence
    const who = own ? '© Cloud Imperium' : `${p[1] || 'Unknown'}, ${p[2]}`;
    return `<figure class="spic-banner"><span class="spic-frame">${icon}${img(p, false)}</span><figcaption>${esc(who)} · <a href="#" data-spic="https://starcitizen.tools/File:${esc(encodeURIComponent(p[3].replace(/ /g, '_')))}" title="See this picture on the Star Citizen Wiki">Star Citizen Wiki</a></figcaption></figure>`;
  }

  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('[data-spic]');
    if (!a) return;
    e.preventDefault();
    if (App.S.boot && App.S.boot.platform === 'web') window.open(a.dataset.spic, '_blank', 'noopener');
    else App.call('app.openUrl', a.dataset.spic).catch(() => {});
  });

  // A picture that will not load (an old phone copy without a connection): back to the icon.
  document.addEventListener('error', (e) => { if (e.target && e.target.classList && e.target.classList.contains('spic-img')) e.target.remove(); }, true);

  // Phone app: keep the pictures on the phone once a tab with them is opened (web/sw.js).
  let asked = false;
  function keep() {
    const sw = navigator.serviceWorker && navigator.serviceWorker.controller;
    if (asked || !sw || (navigator.connection && navigator.connection.saveData)) return;
    asked = true;
    sw.postMessage({ type: 'keep-pictures' });
  }
  return { find, thumb, banner, keep };
})();
