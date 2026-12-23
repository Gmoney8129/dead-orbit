// Launch Mode — full-screen countdown for showing on a big screen during meetings.
window.Launch = (() => {
  const { esc, fmt, pad } = UI;
  const box = document.getElementById('launch');
  let timer = null;
  let ev = null;
  let open = false;
  let launchedShown = false, counted = 0;

  const rocket = `<svg viewBox="0 0 120 300" class="rocket-svg">
    <defs><linearGradient id="rk" x1="0" x2="1"><stop offset="0" stop-color="#0b1020"/><stop offset=".45" stop-color="#26324f"/><stop offset="1" stop-color="#05060a"/></linearGradient></defs>
    <g class="flame"><path d="M44 236 Q60 320 76 236 Z" fill="url(#fl)"/><path d="M50 236 Q60 290 70 236 Z" fill="#fff" opacity=".9"/></g>
    <linearGradient id="fl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#ffd27a"/><stop offset=".7" stop-color="#ff8a00"/><stop offset="1" stop-color="#ff0033" stop-opacity="0"/></linearGradient>
    <path d="M60 6 C86 40 92 90 90 150 L90 226 L30 226 L30 150 C28 90 34 40 60 6 Z" fill="url(#rk)" stroke="rgba(0,229,255,.55)" stroke-width="1.5"/>
    <circle cx="60" cy="96" r="11" fill="#05060a" stroke="var(--accent)" stroke-width="2"/>
    <circle cx="60" cy="96" r="5" fill="rgba(0,229,255,.5)"/>
    <path d="M30 170 L6 230 L30 222 Z M90 170 L114 230 L90 222 Z" fill="#0b1020" stroke="rgba(0,229,255,.45)" stroke-width="1.5"/>
    <path d="M38 226 h44 l-4 12 h-36 z" fill="#1a1a1a" stroke="rgba(0,229,255,.4)"/>
  </svg>`;

  function openMode(id) {
    ev = App.S.events.find((e) => e.id === id) || App.focusEvent();
    if (!ev) return UI.toast('No mission to launch', 'Create a mission first.', 'error');
    open = true;
    launchedShown = false; counted = 0;
    box.className = 'launch on';
    document.body.classList.add('launching');
    box.innerHTML = `
      <div class="lm-vignette"></div>
      <div class="lm-rocket" id="lm-rocket">${rocket}<div class="lm-trail"></div></div>
      <div class="lm-center">
        <div class="lm-name orb">${esc(ev.name)}</div>
        <div class="lm-when">${esc(fmt.full(ev.starts_at))}${ev.location ? ' · ' + esc(ev.location) : ''}</div>
        <div class="lm-clock orb" id="lm-clock"></div>
        <div class="lm-labels orb"><span>Days</span><span>Hours</span><span>Minutes</span><span>Seconds</span></div>
        <div class="lm-status orb" id="lm-status"></div>
        <div class="lm-crew" id="lm-crew"></div>
      </div>
      <button class="lm-exit btn-secondary">Exit · Esc</button>`;
    box.querySelector('.lm-exit').addEventListener('click', () => close());
    window.orbit.call('app.launchMode', true);
    paintCrew();
    tick();
    clearInterval(timer);
    timer = setInterval(tick, 200);
  }

  function tick() {
    if (!open || !ev) return;
    const now = Date.now();
    const left = ev.starts_at - now;
    const p = fmt.parts(left);
    const base = Math.min(ev.baseline_at || now, ev.starts_at);
    const prog = ev.starts_at <= base ? 1 : Math.min(1, Math.max(0, (now - base) / (ev.starts_at - base)));
    box.querySelector('#lm-clock').innerHTML = `${pad(p.d)}<i>:</i>${pad(p.h)}<i>:</i>${pad(p.m)}<i>:</i>${pad(p.s)}`;
    const rk = box.querySelector('#lm-rocket');
    if (left > 0) {
      // Rocket rises slowly as the countdown runs; stars streak faster near the end.
      rk.style.bottom = `${4 + prog * 18}vh`;
      FX.setWarp(left < 60e3 ? 1 : left < 3600e3 ? 0.55 : 0.3);
      box.dataset.u = left <= 3600e3 ? 'critical' : left <= 86400e3 ? 'warning' : 'nominal';
      box.querySelector('#lm-status').textContent = left <= 10e3 ? 'Ignition sequence' : left <= 60e3 ? 'Final countdown' : 'T-minus';
      if (left <= 10e3) FX.sound('tick');
      const n = Math.ceil(left / 1000); // ten, nine, eight ... each once
      if (n <= 10 && n !== counted) { counted = n; AlertVoice.say('n' + n); }
    } else {
      box.dataset.u = 'launched';
      box.querySelector('#lm-status').textContent = 'Liftoff · T+';
      if (!launchedShown) {
        launchedShown = true;
        if (left > -5000) AlertVoice.say('liftoff');
        rk.classList.add('liftoff');
        FX.setWarp(1);
        FX.sound('alert');
      }
    }
  }

  function paintCrew() {
    const r = ev.rsvp;
    const el = box.querySelector('#lm-crew');
    if (!el || !r) return;
    el.innerHTML = r.going ? `<b class="orb">${r.going}</b> crew going${r.maybe ? ` · ${r.maybe} maybe` : ''}` : '';
  }

  function close(fromWindow = false) {
    if (!open) return;
    open = false;
    clearInterval(timer);
    FX.setWarp(0);
    box.classList.add('closing');
    setTimeout(() => { box.className = 'launch'; box.innerHTML = ''; document.body.classList.remove('launching'); }, 500);
    if (!fromWindow) window.orbit.call('app.launchMode', false);
  }

  function refresh() {
    if (!open || !ev) return;
    const fresh = App.S.events.find((e) => e.id === ev.id);
    if (!fresh) return close();
    ev = fresh;
    paintCrew();
  }

  return { open: openMode, close, refresh, isOpen: () => open };
})();
