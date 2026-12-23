// Settings › Star Citizen Folder: where the game is on this PC. Found by itself on most PCs; when it
// isn't (a Wine prefix in an unusual place, another drive), the person picks a folder and Dead Orbit
// finds the game in it. Used by Settings, Game Log and the DPS Calculator's 3D ship.
window.GameFolder = (() => {
  const { esc } = UI;
  const linux = () => App.S.boot && App.S.boot.platform === 'linux';
  const has = () => !!(App.S.boot && App.S.boot.platform !== 'web');
  // the PC's own folder window -> the new status, or null when it was cancelled or the game isn't there (App.call says so)
  async function pick() {
    try {
      const s = await App.call('gamelog.pickFolder');
      if (!s) return null;
      UI.toast('Star Citizen found', s.dir);
      if (window.Ship3D) Ship3D.retry();
      return s;
    } catch { return null; }
  }
  const html = () => `<section class="panel" style="--i:1" id="gf-panel">
      <div class="panel-title">Star Citizen Folder<span class="grow"></span><span class="count" id="gf-state"></span></div>
      <p class="hint">Dead Orbit finds the game by itself on most PCs. If it doesn't, choose the folder here. It is used for the 3D ships, Game Log, Game Telemetry and your key bindings, and is only ever read.</p>
      <p class="gf-where" id="gf-where"></p>
      <div class="console-actions">
        <button class="btn-secondary" id="gf-pick">Choose folder…</button>
        <button class="btn-ghost" id="gf-auto" hidden>Find it by itself again</button>
      </div>
      <div class="gf-type"><input class="holo" id="gf-path" spellcheck="false" placeholder="${linux() ? 'or paste a path, like ~/Games/star-citizen' : 'or paste a path, like D:\\Games\\StarCitizen\\LIVE'}"><button class="btn-ghost" id="gf-use">Use</button></div>
      <p class="hint">${linux() ? 'Your Wine prefix is enough (the folder with <b>drive_c</b> in it, from Lutris, Bottles, Steam or the LUG helper), or any folder above the game. Hidden folders like <b>.wine</b> and <b>.local</b> show in the folder window; if yours hides them, press <b>Ctrl+H</b> or paste the path.' : 'Any folder with the game in it works: the one with <b>Data.p4k</b>, StarCitizen, or a folder above them.'}</p>
    </section>`;
  function wire(root) {
    const box = root.querySelector('#gf-panel');
    if (!box) return;
    const $ = (id) => box.querySelector('#' + id);
    const paint = (s) => {
      if (!s || !box.isConnected) return;
      $('gf-state').textContent = !s.dir ? 'Not found' : s.custom ? 'Chosen by you' : 'Found by itself';
      $('gf-where').innerHTML = s.dir ? `<code>${esc(s.dir)}</code>${s.data ? '' : '<br>No Data.p4k in it, so the 3D ships stay off. Game Log and telemetry still work.'}` : 'Star Citizen was not found on this PC.';
      $('gf-auto').hidden = !s.custom;
    };
    const use = async (v) => { try { const s = await App.call('gamelog.setSource', v); paint(s); $('gf-path').value = ''; if (window.Ship3D) Ship3D.retry(); if (v) UI.toast('Star Citizen found', s.dir); } catch {} };
    $('gf-pick').onclick = async () => paint(await pick());
    $('gf-auto').onclick = () => use('');
    $('gf-use').onclick = () => { if ($('gf-path').value.trim()) use($('gf-path').value); };
    $('gf-path').onkeydown = (e) => { if (e.key === 'Enter') $('gf-use').click(); };
    App.call('gamelog.status').then(paint).catch(() => {});
  }
  return { has, pick, html, wire };
})();
