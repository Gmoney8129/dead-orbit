// Executive Hangar: the PYAM Executive Hangar's five lights, whether it's open,
// countdowns to the next light and the next open / close, the cycle on a bar,
// the openings for the next two days, alerts before it opens, and the ships it
// holds. Timing: hangar/exec-cycle.js, synced to what Arkanis publishes after
// each server restart (exec.arkanis.cc, fetched by the main process).
Views.hangar = (() => {
  const { esc } = UI;
  const C = window.ExecCycle;
  const FALLBACK = C.FALLBACK; // the resync known when this version was made
  const SYNC_TTL = 10 * 60e3;

  // The reward ships and how to get in (exec-cycle.js, so the AI knows them too).
  const SHIPS = C.SHIPS, G = C.GUIDE;

  // ---- settings and sync (kept on this PC) ----
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch { return d; } };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const st = { alert: 10, atOpen: true, ...load('hangar.opt', {}) };
  let sync = C.usable(load('hangar.sync', null)); // one saved from another site is out
  let own = load('hangar.own', null); // { epoch, at } when you set the timer yourself
  let syncing = false, syncErr = '', lastTry = 0;
  const timer = () => C.pick(own, sync); // your own timer gives way to a newer server restart

  async function resync(manual) {
    if (syncing) return;
    // When Arkanis can't be reached, try again on its own every 10 minutes, not every check.
    if (!manual && Date.now() - lastTry < 10 * 60e3) return;
    lastTry = Date.now();
    syncing = true; syncErr = ''; paintSync();
    try {
      sync = await (manual ? App.call('hangar.epoch') : window.orbit.call('hangar.epoch'));
      store('hangar.sync', sync);
      if (manual) UI.toast('Timer synced', `Arkanis, updated ${sync.resync || 'on an unknown date'}`);
    } catch (e) {
      syncErr = 'Couldn\'t reach Arkanis: using the last sync time.';
      if (manual) UI.toast('Arkanis unreachable', String(e && e.message || e).replace(/^Error:\s*/, ''), 'error');
    }
    syncing = false;
    paint(true);
  }

  // ---- alerts: run all the time, not just on this screen ----
  const told = new Set();
  function checkAlerts() {
    const now = Date.now();
    if (!sync || now - sync.at > 30 * 60e3) resync(false);
    const s = C.state(now, timer());
    const opens = s.open ? null : s.change;
    const say = (key, title, body) => {
      if (told.has(key)) return;
      told.add(key);
      UI.toast(title, body);
      if (window.FX) FX.sound('alert');
      if (window.AlertVoice) AlertVoice.say(key.startsWith('open') ? 'hangarOpen' : 'hangarSoon');
      App.call('hangar.notify', title, body).catch(() => {});
    };
    if (opens && st.alert > 0 && opens - now <= st.alert * 60e3 && opens - now > 0) say('pre' + Math.round(opens / 60e3), `Executive Hangar opens in ${Math.ceil((opens - now) / 60e3)} min`, `Opens at ${UI.fmt.time(opens)}. Head to PYAM now.`);
    if (s.open && st.atOpen && now - s.opened < 2 * 60e3) say('open' + Math.round(s.opened / 60e3), 'Executive Hangar is open', `Open until ${UI.fmt.time(s.change)}.`);
  }
  setInterval(checkAlerts, 20e3);
  setTimeout(checkAlerts, 4000);

  // ---- screen ----
  let root = null, tick = 0;
  const pad = (n) => String(n).padStart(2, '0');
  const hms = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`; };
  const PHASE = { open: ['OPEN', 'Active phase: a light goes out every 12 minutes'], reset: ['RESETTING', 'All lights out: the hangar closes and the cycle restarts'], closed: ['CLOSED', 'Charging phase: a light turns green every 24 minutes'] };

  function render(el) {
    root = el;
    root.innerHTML = `
      <div class="exh">
        <div class="view-head">
          <div><h1>Executive Hangar</h1><div class="sub">PYAM executive hangar status · Pyro</div></div>
          <span class="grow"></span>
          <div class="exh-sync" id="exh-sync"></div>
        </div>
        <div class="exh-body scroll">
          <section class="panel exh-main" style="--i:0">
            <div class="exh-top">
              <div class="exh-status" id="exh-status"></div>
              <div class="exh-lights" id="exh-lights">${[1, 2, 3, 4, 5].map((i) => `<span class="exh-light" data-i="${i}"><i></i><small>${i}</small></span>`).join('')}</div>
            </div>
            <div class="exh-counts" id="exh-counts"></div>
            <div class="exh-cycle" id="exh-cycle">
              <div class="exh-bar"><span class="seg open"></span><span class="seg reset"></span><span class="seg closed"></span><span class="exh-now" id="exh-now"></span></div>
              <div class="exh-bar-l"><span>Opens</span><span>Closes</span><span>Opens again</span></div>
            </div>
          </section>
          <div class="exh-grid">
            <section class="panel" style="--i:1">
              <div class="panel-title">Next openings</div>
              <div id="exh-sched"></div>
            </section>
            <section class="panel" style="--i:2">
              <div class="panel-title">Alerts</div>
              <p class="hint">A toast, a sound and a desktop notification while Dead Orbit is running, on any screen.</p>
              <div class="mn-chips exh-chips">
                <span class="exh-lab">Before it opens</span>
                ${[[0, 'Off'], [5, '5 min'], [10, '10 min'], [15, '15 min'], [30, '30 min']].map(([v, l]) => `<button class="mn-chip ${st.alert === v ? 'on' : ''}" data-alert="${v}">${l}</button>`).join('')}
              </div>
              <div class="mn-chips exh-chips"><button class="mn-chip ${st.atOpen ? 'on' : ''}" data-atopen>When it opens</button></div>
              <div class="panel-title exh-fix-t">Timer off?</div>
              <p class="hint">A server restart or a patch moves the cycle until Arkanis updates its timer. If the lights in game don't match, set it from what you see:</p>
              <div class="exh-fix">
                <button class="btn-secondary" data-own="open">It just opened</button>
                <button class="btn-secondary" data-own="close">It just closed</button>
                <button class="btn-secondary" data-own="clear" id="exh-clear">Use Arkanis's timer</button>
              </div>
            </section>
            <section class="panel" style="--i:3">
              <div class="panel-title">Ships in the hangars</div>
              <p class="hint">One reward ship per hangar, claimed by one player. The terminal gives one of <b>${SHIPS.length} ships</b>. ${SHIPS.filter((s) => s[4].length === 1).map((s) => `<b>${esc(s[0])}</b>`).join(', ').replace(/, ([^,]*)$/, ' and $1')} come as one build only; the others as Military or Stealth, the same ship with different parts. Press a build to see its parts and its paint.</p>
              <div class="exh-ships">${SHIPS.map((s) => `<div class="exh-ship"><div class="exh-ship-h"><b>${esc(s[0])}</b><em>${C.chance(s)}%</em></div><small>${esc(s[1])} · ${esc(s[2])}</small><small>In game: ${esc(s[3])}</small><div class="exh-builds">${s[4].map(([b, p]) => { const x = window.Special && Special.find(s[3], b), txt = s[4].length === 1 ? esc(C.buildText(s)) : `${esc(b)} <i>${p}%</i>`; return x ? `<button type="button" data-seeship="${esc(x.n)}" title="Its parts, its paint and the ship in 3D">${txt}</button>` : `<span>${txt}</span>`; }).join('')}</div></div>`).join('')}</div>
              <p class="hint exh-credit">Ships, builds and drop chances: <b>Citizen Starter Guide</b> (citizen-starter-guide.com, 30 Dec 2026). Timing: <b>Arkanis</b> (exec.arkanis.cc).</p>
            </section>
          </div>
          <section class="panel exh-guide" style="--i:4">
            <div class="panel-title">How to get in</div>
            <p class="hint">${esc(G.where)}</p>
            <div class="exh-guide-grid">
              <div>
                <div class="exh-sub">The steps</div>
                <ol class="exh-steps">${G.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
                <div class="exh-sub">Tips</div>
                <ul class="exh-tips">${G.tips.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
              </div>
              <div>
                <div class="exh-sub">The contested zones</div>
                <div class="exh-keys">${G.stations.map(([n, w, b]) => `<div class="exh-key"><b>${esc(n)}</b><small>${esc(w)} · ${esc(b)}</small></div>`).join('')}</div>
                <div class="exh-sub">Room maps</div>
                <p class="hint">Every room with its doors, printers, compboards and lifts. They open in your browser, on the <b>Citizen Starter Guide</b>.</p>
                <div class="mn-chips exh-chips">${C.MAPS.map(([n, u]) => `<button class="mn-chip" data-cmap="${esc(u)}">${esc(n)} ↗</button>`).join('')}<button class="mn-chip" data-cmap="${esc(C.CSG)}">Their guide ↗</button></div>
                <div class="exh-sub">The seven compboards</div>
                <div class="exh-boards">${G.boards.map(([n, z, how, key]) => `<div class="exh-board"><span class="exh-bn">${n}</span><div><b>${esc(z)}${key ? ` <em class="exh-need">${esc(key)}</em>` : ''}</b><small>${esc(how)}</small></div></div>`).join('')}</div>
              </div>
              <div>
                <div class="exh-sub">Keycards</div>
                <div class="exh-keys">${G.keys.map(([k, how]) => `<div class="exh-key"><b>${esc(k)}</b><small>${esc(how)}</small></div>`).join('')}</div>
              </div>
            </div>
            <p class="hint exh-credit">From the <b>Star Citizen Wiki</b> (starcitizen.tools, Guide: Executive Hangars), <b>contestedzonetimers.com</b>, the <b>Citizen Starter Guide</b> and <b>The Orbital Ledger</b>.</p>
          </section>
        </div>
      </div>`;
    const box = root.querySelector('.exh');
    box.addEventListener('click', onClick);
    paint(true);
    clearInterval(tick);
    tick = setInterval(() => { if (!root || !root.isConnected || !root.querySelector('.exh')) { clearInterval(tick); return; } paint(false); }, 1000);
    if (!sync || Date.now() - sync.at > SYNC_TTL) resync(false);
  }

  function paintSync() {
    const box = root && root.isConnected && root.querySelector('#exh-sync');
    if (!box) return;
    const mine = !!timer().own;
    const src = mine ? `Set by you at ${UI.fmt.time(own.at)}` : syncing ? 'Syncing with Arkanis…' : syncErr || `${sync ? 'Synced with' : 'Last known from'} Arkanis · updated ${(sync || FALLBACK).resync || '—'}`;
    box.innerHTML = `<span class="tr-dot ${mine ? 'busy' : syncErr ? 'bad' : sync ? 'ok' : ''}"></span><span>${esc(src)}</span>
      <button class="btn-secondary tr-refresh" data-resync ${syncing ? 'disabled' : ''}>Resync</button>`;
    const clear = root.querySelector('#exh-clear');
    if (clear) clear.disabled = !mine;
  }

  let lastSched = '';
  function paint(full) {
    if (!root || !root.isConnected || !root.querySelector('.exh')) return;
    const now = Date.now(), s = C.state(now, timer());
    const [label, sub] = PHASE[s.phase];
    const blink = s.phase === 'reset' && Math.floor(now / 600) % 2 === 0;
    root.querySelector('#exh-status').innerHTML = `<b class="exh-word ${s.phase}">${label}</b><small>${sub}</small>`;
    root.querySelectorAll('.exh-light').forEach((el, i) => { el.className = `exh-light ${s.phase === 'reset' ? (blink ? 'amber' : 'off') : s.lights[i]}`; });
    root.querySelector('#exh-counts').innerHTML = `
      <div><small>${s.open ? 'Closes in' : 'Opens in'}</small><b>${hms(s.change - now)}</b><span>${s.open ? 'at' : 'at'} ${esc(UI.fmt.time(s.change))}</span></div>
      <div><small>Next light ${s.phase === 'closed' ? 'turns green' : s.phase === 'open' ? 'goes out' : '(reset ends)'}</small><b>${hms(s.nextLight - now)}</b><span>at ${esc(UI.fmt.time(s.nextLight))}</span></div>
      <div><small>Lights now</small><b>${s.phase === 'reset' ? '0 / 5' : `${s.lights.filter((x) => x === 'green').length} / 5`}</b><span>green</span></div>`;
    root.querySelector('#exh-now').style.left = `${(s.t / s.cycle) * 100}%`;
    const sched = C.schedule(now, timer(), 48);
    const key = sched.map((x) => x.open).join() + UI.fmt.clock24;
    if (full || key !== lastSched) {
      lastSched = key;
      let day = '';
      root.querySelector('#exh-sched').innerHTML = `<div class="exh-sched">${sched.map((x) => {
        const d = new Date(x.open).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
        const head = d !== day ? `<div class="exh-day">${esc(d)}</div>` : '';
        day = d;
        return `${head}<div class="exh-row ${x.now ? 'now' : ''}"><span>${esc(UI.fmt.time(x.open))} – ${esc(UI.fmt.time(x.close))}</span><small>${x.now ? 'open now' : `in ${esc(until(x.open - now))}`}</small></div>`;
      }).join('')}</div>`;
    } else {
      root.querySelectorAll('#exh-sched .exh-row small').forEach((el, i) => { const x = sched[i]; if (x) el.textContent = x.now ? 'open now' : `in ${until(x.open - now)}`; });
    }
    if (full) paintSync();
  }
  const until = (ms) => { const m = Math.max(0, Math.round(ms / 60e3)); return m >= 60 ? `${Math.floor(m / 60)}h ${pad(m % 60)}m` : `${m} min`; };

  function onClick(e) {
    const t = e.target.closest('[data-alert],[data-atopen],[data-own],[data-resync],[data-cmap],[data-seeship]');
    if (!t) return;
    if (t.dataset.seeship) { App.go('dps', { ship: t.dataset.seeship }); return; }
    if (t.dataset.cmap) { if (App.S.boot && App.S.boot.platform === 'web') window.open(t.dataset.cmap, '_blank', 'noopener'); else App.call('app.openUrl', t.dataset.cmap).catch(() => {}); return; }
    if (t.dataset.alert != null) {
      st.alert = +t.dataset.alert; store('hangar.opt', st);
      root.querySelectorAll('[data-alert]').forEach((b) => b.classList.toggle('on', +b.dataset.alert === st.alert));
    } else if (t.hasAttribute('data-atopen')) {
      st.atOpen = !st.atOpen; store('hangar.opt', st); t.classList.toggle('on', st.atOpen);
    } else if (t.dataset.own) {
      const k = t.dataset.own, now = Date.now();
      own = k === 'clear' ? null : { epoch: k === 'open' ? now : now - timer().open, at: now };
      store('hangar.own', own);
      UI.toast('Timer set', k === 'clear' ? 'Back on Arkanis\'s timer.' : `Counting from the hangar ${k === 'open' ? 'opening' : 'closing'} at ${UI.fmt.time(now)}.`);
      paint(true);
    } else if (t.hasAttribute('data-resync')) {
      if (own) { own = null; store('hangar.own', own); }
      resync(true);
    }
  }

  return { render, ships: SHIPS };
})();
