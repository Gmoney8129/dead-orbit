// What just happened, worked out from the game's readings (window.FlightWatch): quantum jumps, landing,
// damage, zones, contract steps, aUEC. The cockpit's event log and its voice use it, and so do the app's
// own voice alerts. logEvent(text, level '' | 'ok' | 'warn' | 'bad', the line to say (alert-voice.js) or nothing).
(function (root) {
  'use strict';
  const pct = (v) => Math.round(v * 100) + '%';
  const gauge = (g) => (g && g.max ? (g.current || 0) / g.max : null);
  const words = (s) => String(s || '').replace(/_/g, ' ').toLowerCase();
  const shieldLevel = (v) => (!v.shields ? null : v.shields.level != null ? v.shields.level : Math.max(0, ...(v.shields.faces || [])));
  function create(logEvent) {
    let prev = null, prevEv = '';
    return function watch(f) {
      if (!f || !f.frames) { prev = null; return; }
      const v = f.vehicle && f.vehicle.state, a = f.actor || {}, st = a.state || {}, vi = a.vitals || {};
      const q = v && v.quantum, fl = (v && v.flight) || {};
      const where = st.location && st.location.hierarchy && st.location.hierarchy.length ? st.location.hierarchy[st.location.hierarchy.length - 1].name : '';
      const c = st.contract && st.contract.details;
      const o2 = gauge(vi.oxygen), hp = gauge(vi.health), food = gauge(vi.hunger), water = gauge(vi.thirst);
      const now = {
        ship: v ? v.name || v.class_name || 'a ship' : '', q: q ? q.state : '', eta: q && q.state === 'TRAVELING' ? q.eta_seconds : null, qd: q && q.destination ? q.destination.name || q.destination.id : '',
        landed: fl.state ? !!fl.state.is_landed : null, gear: fl.state ? fl.state.gear : '', mode: v && v.master_mode ? v.master_mode.mode : '',
        hull: v ? v.health : null, sh: v ? shieldLevel(v) : null, where, arm: st.location ? !!st.location.armistice : null,
        obj: c && c.objective ? c.objective.text : '', done: c ? c.done || 0 : null, title: c ? c.title : '', crime: st.crime_stat || 0, uec: st.uec, o2, hp, food, water,
        warn: root.NavGuide.warning(f),
      };
      const p = prev; prev = now;
      // the last events part stays in every reading: only a new one is logged
      const evj = JSON.stringify((f.events && f.events.list) || []), newEv = p && evj !== prevEv;
      prevEv = evj;
      if (newEv) for (const ev of (f.events && f.events.list) || []) {
        const t = ev.type;
        if (t === 'DEAD') logEvent('You died', 'bad'); else if (t === 'DOWNED') logEvent('You are downed', 'bad', 'downed');
        else if (t === 'RESPAWN' || t === 'SPAWN') logEvent('Spawned', ''); else if (t === 'ENTER_SEAT') logEvent('Took a seat' + (now.ship ? ' in ' + now.ship : ''), '');
        else if (t === 'LEAVE_SEAT') logEvent('Left the seat', '');
      }
      if (!p) return;
      if (now.ship !== p.ship) logEvent(now.ship ? 'In ' + now.ship : 'Out of the ship', '');
      if (now.q !== p.q) {
        if (now.q === 'SPOOLING' || now.q === 'CALIBRATING') logEvent('Quantum spooling' + (now.qd ? ' to ' + now.qd : ''), '');
        else if (now.q === 'TRAVELING') logEvent('Quantum jump' + (now.qd ? ' to ' + now.qd : ''), 'ok');
        else if (p.q === 'TRAVELING') logEvent('Quantum jump finished' + (p.qd ? ' at ' + p.qd : ''), 'ok', 'arrived');
      }
      if (now.eta > 0 && now.eta <= 10 && p.eta > 10) logEvent('Quantum exit in 10 s', '', 'quantum10');
      if (now.landed != null && p.landed != null && now.landed !== p.landed) logEvent(now.landed ? 'Landed' : 'Took off', '');
      if (now.gear && p.gear && now.gear !== p.gear && (now.gear === 'DEPLOYED' || now.gear === 'RETRACTED')) logEvent('Gear ' + words(now.gear), '');
      if (now.mode && p.mode && now.mode !== p.mode) logEvent(words(now.mode).toUpperCase() + ' mode', '', now.ship === p.ship ? { SCM: 'scm', NAVIGATION: 'nav' }[now.mode] : '');
      if (now.hull != null && p.hull != null) {
        if (now.hull < 0.25 && p.hull >= 0.25) logEvent('Hull critical: ' + pct(now.hull), 'bad', 'hull');
        else if (now.hull < 0.5 && p.hull >= 0.5) logEvent('Hull damaged: ' + pct(now.hull), 'warn');
      }
      if (now.sh != null && p.sh != null && now.ship && now.ship === p.ship) {
        if (now.sh < 0.1 && p.sh >= 0.1) logEvent('Shields down', 'bad', 'shields');
        else if (now.sh < 0.3 && p.sh >= 0.3) logEvent('Shields low: ' + pct(now.sh), 'warn');
      }
      if (now.where && p.where && now.where !== p.where) logEvent('Now at ' + now.where, '');
      if (now.arm != null && p.arm != null && now.arm !== p.arm) logEvent(now.arm ? 'Entered an armistice zone' : 'Left the armistice zone', now.arm ? 'ok' : 'warn', now.arm ? 'armIn' : 'armOut');
      if (now.title && now.title !== p.title) logEvent('Tracking: ' + now.title, '');
      else if (now.obj && p.obj && now.obj !== p.obj) logEvent('New objective: ' + now.obj, '');
      if (now.done != null && p.done != null && now.done > p.done && now.title === p.title) logEvent(`Objective done (${now.done})`, 'ok');
      if (now.crime > p.crime) logEvent('Crime stat ' + now.crime, 'bad', 'crime' + Math.max(1, Math.min(5, Math.round(now.crime))));
      if (now.uec != null && p.uec != null && now.uec !== p.uec) { const d = now.uec - p.uec; if (Math.abs(d) >= 1) logEvent(`${d > 0 ? '+' : '−'}${Math.abs(d).toLocaleString()} aUEC`, d > 0 ? 'ok' : ''); }
      if (now.o2 != null && p.o2 != null && now.o2 < 0.25 && p.o2 >= 0.25) logEvent('Low oxygen: ' + pct(now.o2), 'bad', 'oxygen');
      if (now.hp != null && p.hp != null && now.hp < 0.3 && p.hp >= 0.3) logEvent('Low health: ' + pct(now.hp), 'bad', 'health');
      if (now.water != null && p.water != null && now.water <= 0.25 && p.water > 0.25) logEvent('Water at ' + pct(now.water), 'warn', 'water');
      if (now.food != null && p.food != null && now.food <= 0.25 && p.food > 0.25) logEvent('Food at ' + pct(now.food), 'warn', 'food');
      if (now.warn && now.warn !== p.warn) logEvent(now.warn, 'bad', { 'PULL UP': 'pull', 'SINK RATE': 'sink', 'TOO LOW': 'low' }[now.warn]);
    };
  }
  // Armistice zones for the voice: say('armIn' | 'armOut'). On the edge of one the game reports in, out and in again
  // within a second, and its log leaves some out: wait for it to settle, and don't repeat what was just said.
  function zones(say, settle = 1500) {
    let last = '', at = 0, next = '', seen = new Set(), t = 0;
    return (id) => {
      next = id; seen.add(id); clearTimeout(t);
      t = setTimeout(() => {
        const edge = seen.size > 1; seen = new Set();
        if (next === last && (edge || Date.now() - at < 60000)) return;
        last = next; at = Date.now(); say(next);
      }, settle);
    };
  }
  root.FlightWatch = { create, zones };
})(typeof window === 'object' ? window : globalThis);
