// Music player in the top bar: play / pause, previous, next, and a song list with a volume slider.
// Songs live in the app's data folder (userData/music, desktop app only): "Add songs" copies them in.
// They stay on this PC; the app never uploads them. It never starts playing by itself.
window.Music = (() => {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem('music.' + k); localStorage.setItem('music.' + k, String(v)); } catch {} return null; };
  let songs = [], idx = 0, audio = null, url = '', open = false, started = false, loading = false;
  let vol = Math.max(0, Math.min(1, parseFloat(store('vol') ?? '0.6') || 0)), loop = store('loop') || 'all'; // all | one

  const web = () => !window.orbit || (App.S.boot && App.S.boot.platform === 'web');
  const box = () => document.getElementById('music');
  const cur = () => songs[idx];
  const playing = () => !!(audio && !audio.paused);

  async function init() {
    if (started) return paint();
    started = true;
    if (web()) return;
    try { songs = await App.call('music.list'); } catch { songs = []; }
    const last = store('song');
    const i = songs.findIndex((s) => s.file === last);
    idx = i >= 0 ? i : 0;
    paint();
  }

  async function load(i) {
    if (!songs.length) return false;
    idx = ((i % songs.length) + songs.length) % songs.length;
    store('song', cur().file);
    loading = true; paint();
    try {
      const r = await App.call('music.read', cur().file);
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(new Blob([r.bytes], { type: r.mime }));
      if (!audio) {
        audio = new Audio();
        audio.addEventListener('ended', () => (loop === 'one' ? (audio.currentTime = 0, audio.play()) : next()));
        audio.addEventListener('play', paint);
        audio.addEventListener('pause', paint);
        audio.addEventListener('timeupdate', progress);
      }
      audio.src = url;
      audio.volume = vol;
      return true;
    } catch (e) { UI.toast('Music', e.message, 'error'); return false; }
    finally { loading = false; paint(); }
  }

  async function toggle() {
    if (!songs.length) return add();
    if (playing()) return audio.pause();
    if (!audio || !audio.src) { if (!(await load(idx))) return; }
    try { await audio.play(); } catch (e) { UI.toast('Music', 'Couldn’t play ' + cur().name + ': ' + e.message, 'error'); }
  }
  async function playAt(i) { if (await load(i)) try { await audio.play(); } catch {} }
  const next = () => songs.length && playAt(idx + 1);
  const prev = () => { if (!songs.length) return; if (audio && audio.currentTime > 4) { audio.currentTime = 0; return; } playAt(idx - 1); };

  async function add() {
    try {
      const was = cur() && cur().file;
      const r = await App.call('music.add');
      songs = r.list;
      const i = songs.findIndex((s) => s.file === was);
      idx = i >= 0 ? i : 0;
      if (r.added) UI.toast('Music', `${r.added} song${r.added === 1 ? '' : 's'} added.`, 'success');
    } catch (e) { UI.toast('Music', e.message, 'error'); }
    paint();
  }
  async function remove(file) {
    const wasCur = cur() && cur().file === file;
    if (wasCur && audio) { audio.pause(); audio.removeAttribute('src'); audio.load(); }
    const keep = cur() && cur().file;
    songs = await App.call('music.remove', file);
    const i = songs.findIndex((s) => s.file === keep);
    idx = i >= 0 ? i : Math.min(idx, Math.max(0, songs.length - 1));
    paint();
  }

  function progress() {
    const b = box(), bar = b && b.querySelector('.mu-prog i');
    if (bar && audio && audio.duration) bar.style.width = ((audio.currentTime / audio.duration) * 100).toFixed(1) + '%';
  }

  function paint() {
    const b = box();
    if (!b) return;
    if (web()) { b.hidden = true; return; }
    b.hidden = false;
    const s = cur(), on = playing();
    b.classList.toggle('on', on);
    b.innerHTML = `
      <button class="mu-btn" data-mu="prev" title="Previous song" ${songs.length ? '' : 'disabled'}>⏮</button>
      <button class="mu-btn mu-play" data-mu="toggle" title="${on ? 'Pause' : songs.length ? 'Play' : 'Add songs'}">${loading ? '…' : on ? '⏸' : '▶'}</button>
      <button class="mu-btn" data-mu="next" title="Next song" ${songs.length ? '' : 'disabled'}>⏭</button>
      <button class="mu-name" data-mu="list" title="Songs and volume">${s ? esc(s.name) : '♪ Music'}<span class="mu-prog"><i></i></span></button>
      ${open ? `<div class="mu-pop panel" data-mupop>
        <div class="mu-pop-h"><b>Music</b><small>${songs.length} song${songs.length === 1 ? '' : 's'} · on this PC only</small></div>
        <div class="mu-list">${songs.length ? songs.map((x, i) => `<div class="mu-li ${i === idx ? 'cur' : ''}"><button class="mu-song" data-muplay="${i}">${i === idx && on ? '🔊' : '♪'} ${esc(x.name)}</button><button class="mu-x" data-murm="${esc(x.file)}" title="Remove from the app">✕</button></div>`).join('') : '<p class="hint">No songs yet. Add OGG, MP3, M4A, WAV or FLAC files.</p>'}</div>
        <label class="mu-vol"><span>Volume</span><input type="range" min="0" max="1" step="0.02" value="${vol}" data-muvol><b>${Math.round(vol * 100)}%</b></label>
        <div class="mu-acts">
          <button class="btn-ghost" data-mu="add">＋ Add songs</button>
          <button class="btn-ghost" data-mu="loop" title="Play the whole list, or repeat this song">${loop === 'one' ? '🔂 Repeat song' : '🔁 Play all'}</button>
          <button class="btn-ghost" data-mu="folder">Open folder</button>
        </div>
      </div>` : ''}`;
    progress();
  }

  document.addEventListener('click', async (e) => {
    const t = e.target.closest && e.target.closest('[data-mu],[data-muplay],[data-murm]');
    const b = box();
    if (!t) { if (open && b && !b.contains(e.target)) { open = false; paint(); } return; }
    if (!b || !b.contains(t)) return;
    const d = t.dataset;
    if (d.muplay != null) return playAt(+d.muplay);
    if (d.murm != null) return remove(d.murm);
    if (d.mu === 'toggle') return toggle();
    if (d.mu === 'next') return next();
    if (d.mu === 'prev') return prev();
    if (d.mu === 'list') { open = !open; return paint(); }
    if (d.mu === 'add') return add();
    if (d.mu === 'folder') return App.call('music.folder');
    if (d.mu === 'loop') { loop = loop === 'one' ? 'all' : 'one'; store('loop', loop); return paint(); }
  });
  document.addEventListener('input', (e) => {
    if (!e.target.matches || !e.target.matches('[data-muvol]')) return;
    vol = +e.target.value; store('vol', vol);
    if (audio) audio.volume = vol;
    const lab = e.target.parentElement.querySelector('b');
    if (lab) lab.textContent = Math.round(vol * 100) + '%';
  });

  return { init, toggle, next, prev, add, get playing() { return playing(); }, get songs() { return songs.slice(); } };
})();
