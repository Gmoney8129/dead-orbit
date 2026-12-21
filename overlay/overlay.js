// The game overlay's page: where you are, directions to the place you picked, a heading tape,
// quantum travel and warnings, from the game's telemetry and your last /showlocation.
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const NT = window.NavTime, NG = window.NavGuide;
  const km = (k) => (k == null ? '—' : k < 1 ? Math.round(k * 1000) + ' m' : k < 100 ? k.toFixed(1) + ' km' : k < 1e6 ? Math.round(k).toLocaleString() + ' km' : (k / 1e6).toFixed(2) + ' Gm');
  const time = (s) => { if (s == null || !isFinite(s)) return '—'; s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}:${String(x).padStart(2, '0')}`; };
  const deg = (v, p, n) => `${Math.abs(v).toFixed(3)}° ${v >= 0 ? p : n}`;

  let prefs = { on: true, cards: {}, scale: 1, corner: 'top-right', hideKey: 'Control+Shift+N' };
  let frame = null, status = {}, target = null, fixText = null;
  const track = NG.tracker();

  function fix(l) {
    if (!l || !l.text) return;
    fixText = l;
    track.fix(NT.fromGame(l.text, l.at, l.system || undefined));
  }

  function card(cls, title, note, body) { return `<div class="card ${cls}"><h4>${esc(title)}<i>${esc(note || '')}</i></h4>${body}</div>`; }

  function draw() {
    const c = prefs.cards || {};
    const out = [];
    const r = NG.readings(frame);
    const spot = track.spot;
    // where you are
    if (c.location !== false && spot) {
      if (spot.inSpace) {
        out.push(card('', 'Your spot', '/showlocation', `<div class="big">In space</div>${spot.near ? `<div class="dim">${km(spot.near.km)} from ${esc(spot.near.name)}</div>` : ''}`));
      } else {
        const lt = NT.at(spot.body, Date.now(), NT.fromLatLon(spot.body, spot.lat, spot.lon, Math.max(0, spot.alt || 0)));
        const near = NT.nearest(spot.body, NT.fromLatLon(spot.body, spot.lat, spot.lon, 0), 1)[0];
        const age = Math.round((Date.now() - spot.fixAt) / 60000);
        const est = track.moved > 0.05 ? `estimated, ${km(track.moved)} flown since` : age ? `${age} min ago` : 'just now';
        out.push(card('', spot.body, est,
          `<div class="row"><span>${deg(spot.lat, 'N', 'S')}</span><span>${deg(spot.lon, 'E', 'W')}</span></div>` +
          `<div class="row dim"><span>${lt && lt.local != null ? 'Local ' + NT.clock(lt.local) + ' · ' + esc(lt.phase) : ''}</span><span>${r.ground != null ? Math.round(r.ground).toLocaleString() + ' m AGL' : ''}</span></div>` +
          (near ? `<div class="dim">Nearest: ${esc(near.p.n)} · ${km(near.km)}</div>` : '') +
          (track.moved > 150 || age > 45 ? '<div class="dim">Type /showlocation again for a fresh fix</div>' : '')));
      }
    }
    // directions
    const d = NG.directions(spot, target, frame);
    if (c.nav !== false && target) {
      let body;
      if (!d || d.state === 'nofix') body = `<div class="big">${esc(target.name)}</div><div class="dim">On ${esc(target.body)}. Type /showlocation in chat to start the directions.</div>`;
      else if (d.state === 'otherbody') body = `<div class="big">${esc(target.name)}</div><div class="dim">It's on ${esc(d.body)}; you're at ${esc(d.from)}. Quantum to ${esc(d.body)} first, then /showlocation.</div>`;
      else if (d.arrived) body = `<div class="big">${esc(target.name)}</div><div>You're there.</div>`;
      else {
        const turn = d.turn == null ? '' : Math.abs(d.turn) < 3 ? 'straight on' : `turn ${d.turn > 0 ? 'right' : 'left'} ${Math.round(Math.abs(d.turn))}°`;
        body = `<div class="row"><span class="big">${km(d.km)}</span><span class="arrow" style="transform:rotate(${d.turn == null ? 0 : Math.round(d.turn)}deg)"><svg viewBox="0 0 20 20"><path d="M10 1 L18 18 L10 13.5 L2 18 Z"/></svg></span></div>` +
          `<div class="row"><span>Head ${Math.round(d.bearing)}° ${d.compass}</span><span>${esc(turn)}</span></div>` +
          `<div class="row dim"><span>${esc(target.name)}</span><span>${d.eta != null ? 'ETA ' + time(d.eta) : ''}</span></div>`;
      }
      out.push(card('nav', 'Directions', target.body, body));
    }
    // quantum travel
    const v = frame && frame.vehicle && frame.vehicle.state;
    const q = v && v.quantum;
    if (c.quantum !== false && q && ['ALIGNING', 'TRAVELING', 'COOLDOWN'].includes(q.state)) {
      const dest = q.destination ? q.destination.name || q.destination.id : '';
      const body = q.state === 'TRAVELING'
        ? `<div class="row"><span class="big">${time(q.eta_seconds)}</span><span>${km((q.distance_m || 0) / 1000)}</span></div>`
        : q.state === 'ALIGNING' ? `<div>Spooling ${Math.round((q.spool || 0) * 100)}% · calibrated ${Math.round((q.calibration || 0) * 100)}%</div><div class="bar"><b style="width:${Math.round((q.spool || 0) * 100)}%"></b></div>` : '<div>Cooling down</div>';
      out.push(card('qt', 'Quantum', dest, body));
    }
    // vitals and ship warnings
    if (c.vitals !== false) {
      const a = [];
      const vit = frame && frame.actor && frame.actor.vitals;
      const pct = (g) => (g && g.max ? (g.current || 0) / g.max : null);
      const o2 = pct(vit && vit.oxygen), hp = pct(vit && vit.health);
      if (o2 != null && o2 < 0.25) a.push(`Oxygen ${Math.round(o2 * 100)}%`);
      if (hp != null && hp < 0.35) a.push(`Health ${Math.round(hp * 100)}%`);
      if (v && v.health != null && v.health > 0 && v.health < 0.35) a.push(`Hull ${Math.round(v.health * 100)}%`);
      const fuel = v && v.flight && v.flight.instruments && v.flight.instruments.hydrogen_fuel;
      if (fuel != null && fuel > 0 && fuel < 0.15) a.push(`Hydrogen ${Math.round(fuel * 100)}%`);
      if (a.length) out.push(card('alert', 'Warning', '', a.map((x) => `<div>${esc(x)}</div>`).join('')));
    }
    if (out.length) out.push(`<div class="foot">Dead Orbit${prefs.hideKey ? ' · ' + esc(prefs.hideKey.replace(/Control/, 'Ctrl').replace(/\+/g, '+')) + ' hides' : ''}</div>`);
    const cards = $('cards');
    cards.className = 'cards ' + (prefs.corner || 'top-right');
    cards.innerHTML = out.join('');

    // heading tape (near a planet, with a heading)
    const tape = $('tape');
    if (c.guide !== false && r.heading != null && r.inVehicle) {
      tape.hidden = false;
      const w = tape.clientWidth || 420, span = 90; // degrees across
      let h = '';
      for (let a = Math.ceil((r.heading - span / 2) / 5) * 5; a <= r.heading + span / 2; a += 5) {
        const x = ((a - r.heading) / span + 0.5) * w;
        const n = ((a % 360) + 360) % 360;
        h += `<div class="tick" style="left:${x}px;height:${n % 15 ? 6 : 12}px"></div>`;
        if (n % 15 === 0) h += `<div class="lab" style="left:${x}px">${n % 90 === 0 ? ['N', 'E', 'S', 'W'][n / 90] : n}</div>`;
      }
      h += '<div class="mid"></div>';
      if (d && d.state === 'route' && !d.arrived && d.turn != null) {
        if (Math.abs(d.turn) <= span / 2) h += `<div class="tgt" style="left:${(d.turn / span + 0.5) * w}px"></div>`;
        else h += `<div class="tgt off" style="left:${d.turn > 0 ? w - 14 : 14}px"><svg viewBox="0 0 20 20"><path d="${d.turn > 0 ? 'M3 2 L18 10 L3 18 Z' : 'M17 2 L2 10 L17 18 Z'}"/></svg></div>`;
      }
      tape.innerHTML = h;
    } else tape.hidden = true;

    const warn = c.alerts !== false ? NG.warning(frame) : '';
    $('warn').hidden = !warn;
    $('warn').textContent = warn;
  }

  let drawT = null;
  const soon = () => { if (!drawT) drawT = setTimeout(() => { drawT = null; draw(); }, 50); };
  const o = window.orbit;
  o.on('telemetry', (f) => { frame = f; track.frame(f); soon(); });
  o.on('telemetry-status', (s) => { status = s || {}; if (status.state !== 'connected') frame = null; soon(); });
  o.on('showlocation', (l) => { fix(l); soon(); });
  o.on('nav-target', (t) => { target = t; soon(); });
  o.on('overlay', (p) => { prefs = p || prefs; document.body.style.setProperty('--s', prefs.scale || 1); soon(); });
  o.call('game.status').then((s) => {
    if (!s) return;
    status = s;
    target = s.target || null;
    if (s.location) fix(s.location);
    if (s.overlay && s.overlay.prefs) { prefs = s.overlay.prefs; document.body.style.setProperty('--s', prefs.scale || 1); }
    draw();
  }).catch(() => {});
  setInterval(draw, 5000); // the clock and "x min ago"
})();
