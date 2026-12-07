// PYAM Executive Hangar cycle, the same timing REDLINE's tracker uses
// (exec.redline-arsenal.net, HangarStatus bot v2.7.3):
//   open 65 min: all five lights green, one goes out every 12 min (light 5 → 1); after the
//                last one (60 min) a 5 min reset with every light off
//   closed 120 min: all red, one turns green every 24 min (light 1 → 5)
//   the whole cycle runs 266 ms long each time, so it drifts from a whole 185 minutes.
// epoch = a moment the hangar opened (REDLINE publishes it after each resync).
(function (root) {
  const MIN = 60e3;
  const DRIFT = 266;
  const CYCLE = 185 * MIN + DRIFT;
  const OPEN = Math.round((CYCLE * 65) / 185);
  const CLOSE = CYCLE - OPEN;
  const LIGHT_OUT = (OPEN * 12) / 65; // one green light goes out
  const RESET_AT = (OPEN * 60) / 65; // the last one is out: reset until OPEN
  const LIGHT_ON = CLOSE / 5; // one red light turns green

  // Where the hangar is at `now`: phase, the five lights and the next changes.
  function state(now, epoch) {
    const t = (((now - epoch) % CYCLE) + CYCLE) % CYCLE;
    const start = now - t; // when this cycle opened
    if (t < OPEN) {
      const reset = t >= RESET_AT;
      const greens = reset ? 0 : 5 - Math.floor(t / LIGHT_OUT);
      return {
        open: true, phase: reset ? 'reset' : 'open', t,
        lights: [1, 2, 3, 4, 5].map((i) => (i <= greens ? 'green' : 'off')),
        nextLight: reset ? start + OPEN : start + (Math.floor(t / LIGHT_OUT) + 1) * LIGHT_OUT,
        change: start + OPEN, // closes
        opened: start,
      };
    }
    const c = t - OPEN;
    const greens = Math.min(4, Math.floor(c / LIGHT_ON));
    return {
      open: false, phase: 'closed', t,
      lights: [1, 2, 3, 4, 5].map((i) => (i <= greens ? 'green' : 'red')),
      nextLight: start + OPEN + (greens + 1) * LIGHT_ON,
      change: start + CYCLE, // opens
      opened: start,
    };
  }

  // The next openings from `now`: [{ open, close }] for `hours` ahead.
  function schedule(now, epoch, hours = 48) {
    const s = state(now, epoch);
    const out = [];
    let open = s.open ? s.opened : s.change;
    while (open < now + hours * 60 * MIN) {
      out.push({ open, close: open + OPEN, now: open <= now });
      open += CYCLE;
    }
    return out;
  }

  // The sync time to use: your own (set on the tab), else REDLINE's last one (both kept in
  // localStorage by the Executive Hangar tab), else REDLINE's 4.10.2 resync.
  const FALLBACK = { epoch: Date.parse('2026-11-20T02:46:58.401Z'), resync: 'November 20', at: 0 };
  function saved() {
    const get = (k) => { try { return JSON.parse((root.localStorage && root.localStorage.getItem(k)) || 'null'); } catch { return null; } };
    const own = get('hangar.own'), sync = get('hangar.sync');
    if (own && Number.isFinite(own.epoch)) return { epoch: own.epoch, from: 'your own timer' };
    if (sync && Number.isFinite(sync.epoch)) return { epoch: sync.epoch, from: `REDLINE's resync${sync.resync ? ` (${sync.resync})` : ''}` };
    return { epoch: FALLBACK.epoch, from: `REDLINE's resync (${FALLBACK.resync})` };
  }

  // Ships seen in the hangars, from REDLINE's ship index (updated for 4.8).
  const SHIPS = [
    ['F7A Hornet Mk II', 'Anvil Aerospace', 'Military fighter', 'PYAM Exec livery'],
    ['F8C Lightning', 'Anvil Aerospace', 'Space superiority fighter', 'PYAM Exec livery'],
    ['Cutlass Black', 'Drake Interplanetary', 'Utility gunship', 'PYAM Exec livery'],
    ['Corsair', 'Drake Interplanetary', 'Expedition gunship', 'PYAM Exec livery'],
    ['Syulen', 'Gatac Manufacture', 'Light cargo', 'PYAM Exec livery'],
    ['Meteor', 'RSI', 'Heavy fighter', 'PYAM Exec livery'],
    ['Scorpius Wikelo Stealth', 'RSI', 'Heavy fighter', 'Seen there, probably not meant to be'],
    ['Guardian MX Wikelo', 'Mirai', 'Heavy fighter', 'Seen there, probably not meant to be'],
  ];

  const api = { SHIPS, state, schedule, saved, FALLBACK, CYCLE, OPEN, CLOSE, RESET_AT, LIGHT_OUT, LIGHT_ON, DRIFT };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ExecCycle = api;
})(typeof window !== 'undefined' ? window : globalThis);
