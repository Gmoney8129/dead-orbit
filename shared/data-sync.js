// The "Update data" button on the tabs that use outside data (DPS, Mining, Ships,
// Parts, Crafting, Wikelo, Blueprints, Find It): one click downloads the latest from the site
// the tab credits (src/core/data-update.js runs the update script), checks it, and
// reloads the app to use it. DataSync.button(key) draws it; clicks are handled here.
window.DataSync = (() => {
  const { esc } = UI;
  const DATE = {
    dps: () => window.SC_LOADOUT && SC_LOADOUT.updated,
    mining: () => window.SC_MINING && SC_MINING.updated,
    ships: () => window.SC_SHOPS && SC_SHOPS.updated,
    parts: () => window.SC_PARTS && SC_PARTS.updated,
    crafting: () => window.SC_CRAFT && SC_CRAFT.updated,
    wikelo: () => window.SC_WIKELO && SC_WIKELO.at,
    blueprints: () => window.SC_BP && SC_BP.at,
    finder: () => window.SC_ITEMS && SC_ITEMS.at,
  };
  let status = {};
  const busy = new Set();
  const day = (v) => { const d = new Date(v); return isNaN(d) ? '' : d.toLocaleDateString([], { month: 'short', day: 'numeric', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }); };
  const ICON = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 4v5h-5"/></svg>';

  function inner(key) {
    const s = status[key] || {};
    const on = busy.has(key) || s.busy;
    const when = day(DATE[key] ? DATE[key]() : null);
    const tip = `Download the latest ${s.name || ''} data from ${s.from || 'its source'} and reload the app with it.${when ? ` The data here is from ${when}.` : ''}`;
    return `<button class="btn-secondary ds-btn ${on ? 'busy' : ''}" data-dsync="${esc(key)}" ${on ? 'disabled' : ''} title="${esc(tip)}">${ICON}<span>${on ? 'Updating…' : 'Update data'}</span></button>${when ? `<small class="ds-when">${on ? 'downloading' : `data ${esc(when)}`}</small>` : ''}`;
  }
  // The phone/web app gets new data with each published version instead.
  const button = (key) => (document.body.classList.contains('web') ? '' : `<span class="ds" data-ds="${esc(key)}">${inner(key)}</span>`);
  const repaint = (key) => document.querySelectorAll(`[data-ds="${key}"]`).forEach((el) => { el.innerHTML = inner(key); });

  async function run(key) {
    if (busy.has(key)) return;
    busy.add(key);
    repaint(key);
    const name = (status[key] && status[key].name) || 'Data';
    UI.toast(`Updating ${name}`, `Downloading from ${(status[key] && status[key].from) || 'the source'}. This can take a minute; keep using the app.`);
    try {
      const r = await App.call('data.update', key);
      UI.toast(`${r.name} updated`, `${r.what.join(' · ')}. Reloading to use it…`);
      setTimeout(() => App.call('data.reload').catch(() => location.reload()), 1600);
    } catch (e) {
      UI.toast(`${name} not updated`, `${String((e && e.message) || e).replace(/^Error:\s*/, '')} The data you have was kept.`, 'error');
    }
    busy.delete(key);
    repaint(key);
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-dsync]');
    if (b && !b.disabled) { e.preventDefault(); run(b.dataset.dsync); }
  });
  // Names, sources and download times from the main process.
  if (window.App && App.call) App.call('data.status').then((s) => { status = s || {}; Object.keys(DATE).forEach(repaint); }).catch(() => {});

  return { button, run, status: () => status };
})();
