// PYAM Executive Hangar cycle, with the timing Arkanis publishes (exec.arkanis.cc, rechecked
// after server restarts and patches; REDLINE's was used until 1.67 and was left behind by 5.0):
//   open 65 min: all five lights green, one goes out every 12 min (light 5 → 1); after the
//                last one (60 min) a 5 min reset with every light off
//   closed 120 min: all red, one turns green every 24 min (light 1 → 5)
//   the whole cycle runs 279 ms long each time, so it drifts from a whole 185 minutes.
// epoch = a moment the hangar opened. state() and schedule() take that alone, or a sync
// { epoch, open, close } with the lengths (ms) published with it.
(function (root) {
  const MIN = 60e3;
  const OPEN = 65 * MIN + 98;
  const CLOSE = 120 * MIN + 181;
  const CYCLE = OPEN + CLOSE;
  const DRIFT = CYCLE - 185 * MIN;
  function timing(sync) {
    const s = sync && typeof sync === 'object' ? sync : { epoch: sync };
    const open = s.open || OPEN, close = s.close || CLOSE;
    return {
      epoch: s.epoch, OPEN: open, CYCLE: open + close,
      LIGHT_OUT: (open * 12) / 65, // one green light goes out
      RESET_AT: (open * 60) / 65, // the last one is out: reset until OPEN
      LIGHT_ON: close / 5, // one red light turns green
    };
  }
  // Arkanis's config.json -> { epoch, open, close, resync, src }, or null when it isn't that.
  function parse(j) {
    const t = (j && j.serverStartTimes) || {}, epoch = Date.parse(t.initialOpenTime);
    if (!Number.isFinite(epoch)) return null;
    const len = (v, d) => (Number.isFinite(v) && v > 5 * MIN && v < 24 * 60 * MIN ? v : d);
    const v = String((j.versionInfo) || ''), day = v.match(/Updated\s+([A-Z][a-z]+ \d{1,2}, \d{4})/), patch = v.match(/Patch\s+([\w.-]+)/);
    return { epoch, open: len(t.openDurationMs, OPEN), close: len(t.closeDurationMs, CLOSE), resync: [day && day[1], patch && patch[1]].filter(Boolean).join(', ').slice(0, 60), src: 'arkanis' };
  }

  // Where the hangar is at `now`: phase, the five lights and the next changes.
  function state(now, sync) {
    const { epoch, OPEN, CYCLE, LIGHT_OUT, RESET_AT, LIGHT_ON } = timing(sync);
    const t = (((now - epoch) % CYCLE) + CYCLE) % CYCLE;
    const start = now - t; // when this cycle opened
    if (t < OPEN) {
      const reset = t >= RESET_AT;
      const greens = reset ? 0 : 5 - Math.floor(t / LIGHT_OUT);
      return {
        open: true, phase: reset ? 'reset' : 'open', t, cycle: CYCLE,
        lights: [1, 2, 3, 4, 5].map((i) => (i <= greens ? 'green' : 'off')),
        nextLight: reset ? start + OPEN : start + (Math.floor(t / LIGHT_OUT) + 1) * LIGHT_OUT,
        change: start + OPEN, // closes
        opened: start,
      };
    }
    const c = t - OPEN;
    const greens = Math.min(4, Math.floor(c / LIGHT_ON));
    return {
      open: false, phase: 'closed', t, cycle: CYCLE,
      lights: [1, 2, 3, 4, 5].map((i) => (i <= greens ? 'green' : 'red')),
      nextLight: start + OPEN + (greens + 1) * LIGHT_ON,
      change: start + CYCLE, // opens
      opened: start,
    };
  }

  // The next openings from `now`: [{ open, close }] for `hours` ahead.
  function schedule(now, sync, hours = 48) {
    const s = state(now, sync), { OPEN, CYCLE } = timing(sync);
    const out = [];
    let open = s.open ? s.opened : s.change;
    while (open < now + hours * 60 * MIN) {
      out.push({ open, close: open + OPEN, now: open <= now });
      open += CYCLE;
    }
    return out;
  }

  // The sync to use: your own (set on the tab, until a newer restart is known), else Arkanis's
  // last one (both kept in localStorage by the Executive Hangar tab; the Discord bot keeps its
  // in EXEC_SYNC), else the one known when this version was made. One saved from REDLINE is out.
  const FALLBACK = { epoch: Date.parse('2026-12-23T23:49:17.924Z'), open: OPEN, close: CLOSE, resync: 'December 24, 2026, 5.0.0-LIVE', src: 'arkanis', at: 0 };
  const usable = (s) => (s && s.src === 'arkanis' && Number.isFinite(s.epoch) && s.epoch > FALLBACK.epoch - 24 * 60 * MIN ? s : null);
  const pick = (own, sync) => { const s = usable(sync) || FALLBACK; return own && Number.isFinite(own.epoch) && own.at > s.epoch ? { ...own, own: true, open: s.open, close: s.close } : s; };
  function saved() {
    const get = (k) => { try { return JSON.parse((root.localStorage && root.localStorage.getItem(k)) || 'null'); } catch { return null; } };
    const s = pick(get('hangar.own'), get('hangar.sync') || root.EXEC_SYNC);
    return { ...s, from: s.own ? 'your own timer' : `Arkanis${s.resync ? ` (${s.resync})` : ''}` };
  }

  // The nine reward ships of 5.0. Ships, builds and drop chances: Citizen Starter Guide's contested zone ship
  // list (30 December 2026). The names the game gives them: its own files (5.0). Meteor, Guardian MX, M80 and
  // Scorpius come as one build only; the other five as a Military or a Stealth one.
  // A build's weight is out of 22: a ship with one build weighs as much as the two of another, and the
  // Meteor and the Guardian MX twice that.
  // [name, maker, role, its name in the game, [[build, drop chance %, weight], ...]]
  const of = (w) => Math.round((w * 1e4) / 22) / 100;
  const builds = (...l) => l.map(([b, w]) => [b, of(w), w]);
  const BOTH = builds(['Military', 1], ['Stealth', 1]);
  const SHIPS = [
    ['Meteor', 'Roberts Space Industries', 'Medium fighter', 'Meteor PYAM Exec', builds(['Military', 4])],
    ['Guardian MX', 'Mirai', 'Heavy fighter', 'Guardian MX Wikelo War Special', builds(['Military', 4])],
    ['M80', 'Origin Jumpworks', 'Heavy fighter', 'M80 Wikelo Sneak Special', builds(['Stealth', 2])],
    ['Scorpius', 'Roberts Space Industries', 'Heavy fighter', 'Scorpius Wikelo Sneak Special', builds(['Stealth', 2])],
    ['F7A Hornet Mk II', 'Anvil Aerospace', 'Medium fighter', 'Hornet F7A Mk II PYAM Exec', BOTH],
    ['F8C Lightning', 'Anvil Aerospace', 'Heavy fighter', 'F8C Lightning PYAM Exec', BOTH],
    ['Cutlass Black', 'Drake Interplanetary', 'Medium freight / fighter', 'Cutlass Black PYAM Exec', BOTH],
    ['Corsair', 'Drake Interplanetary', 'Expedition', 'Corsair PYAM Exec', builds(['Military', 1], ['Stealth and Industrial', 1])],
    ['Syulen', 'Gatac Manufacture', 'Starter / pathfinder', 'Syulen PYAM Exec', BOTH],
  ];
  const chance = (s) => of(s[4].reduce((n, [, , w]) => n + w, 0)); // a ship's total drop chance
  const buildText = (s) => (s[4].length === 1 ? `${s[4][0][0]} build only` : s[4].map(([b, p]) => `${b} ${p}%`).join(', '));

  // How to get in (Star Citizen Wiki, Guide: Executive Hangars; contestedzonetimers.com;
  // Citizen Starter Guide; The Orbital Ledger), in our own words. Where they differ, the wiki's.
  // boards: [number, zone, how to reach it, keycards needed]
  const GUIDE = {
    where: 'PYAM-EXHANG-0-1: three asteroid bases close to the Pyro star, to its south-west. Only one of the three is active at a time, and all three have the same layout. The hangar door is round the far side of the asteroid from the entrance, on the same level.',
    stations: [
      ['Checkmate Station', 'at the L4 Lagrange point of Pyro II, about 10.6 Gm from the star', 'boards 1, 2, 3'],
      ['Orbituary', 'in orbit above Pyro III (Bloom)', 'boards 4, 7'],
      ['Ruin Station', 'in orbit around Pyro VI (Terminus), about 68.3 Gm from the star', 'boards 5, 6'],
    ],
    boards: [
      [1, 'Checkmate', 'behind a fuse door, then the red door', 'Red'],
      [2, 'Checkmate', 'in its hangar: fuse door, red door, blue door (or two fuse doors and two blue doors)', 'Blue'],
      [3, 'Checkmate', 'in its hangar, next to board 2', 'Blue'],
      [4, 'Orbituary', 'behind a fuse door, the red door and a second fuse door', 'Red'],
      [5, 'Ruin Station', 'in the Vault, behind the Crypt door', 'Crypt'],
      [6, 'Ruin Station', 'in the Vault (through the timer door), above the entry floor of the second room', 'Vault timer'],
      [7, 'Orbituary', 'in its hangar: fuse door, red door, another fuse door, two blue doors', 'Red + Blue'],
    ],
    keys: [
      ['Red (Supervisor)', 'printed at PYAM-SUPVISR-3-4 (PYR3 L4) or PYAM-SUPVISR-3-5 (PYR3 L5), the asteroid bases sharing Bloom\'s orbit. Not in Starmap search: pan to them. Climb the boxes into the ceiling passage to reach the printer room. 30 min cooldown. Boards 1, 4 and 7 need one each.'],
      ['Blue (Security)', 'printers at Checkmate (4, two fuse doors in) and Orbituary (2, behind the red door). Cooldown 15 to 30 min (sources differ).'],
      ['Crypt, Wasteland, Last Resort', 'at Ruin Station\'s Ghost Arena, each behind its own fuse door. The Crypt card opens the door to board 5.'],
    ],
    steps: [
      'Print your red keycards at the Supervisor stations first, then collect all seven compboards from the contested zones.',
      'Fly to the active base at PYAM-EXHANG-0-1 and go in to the zero-g room with the five lights.',
      'While at least one light is green and none is red (the OPEN phase on this tab), put the seven compboards in their slots along the pipes.',
      'The door to Engineering opens and stays open 30 minutes; an alarm sounds before it shuts, and anyone or any ship still inside is killed.',
      'Claim the ship at the ASOP terminal (one player only). The hangar door then opens for 10 minutes and does not open again.',
    ],
    tips: [
      'Bring a cargo ship: Grade A ship components and rare FPS weapons (grenade launchers, railguns) spawn in the hangar too.',
      'Anything you carry drops where you die, so many squads give the boards to one runner.',
      'Logging out or a server crash loses your progress; other players may already have used a printer or board (cooldowns).',
      'The contested zone elevators can stash loot you can\'t carry; bring a tractor beam for heavy components.',
      'Military and Stealth builds are the same ship with different parts fitted. Meteor, Guardian MX, M80 and Scorpius come as one build only.',
      'Fuse doors: carry a fuse from the red sparking boxes into the slot low on the door; it shuts again after 30 to 60 seconds.',
      'Ruin Station\'s Vault door opens on its own for 1 minute every 20 minutes; blue lights come on 30 seconds before.',
      'Lights all off during the green phase usually means another player already put the compboards in and opened it. The cycle carries on as normal.',
      'All lights can also show black from a graphics bug; they come back right at the next light change.',
      'The cycle is the same on every server and region. After a patch it can be off for a day or two: use "It just opened / closed" on this tab.',
    ],
  };

  // Room-by-room maps on the Citizen Starter Guide (CMDR Quattro's own work): opened there, not copied here.
  const CSG = 'https://citizen-starter-guide.com/star-citizen-contested-zone-timer-ship-list/#maps';
  const MAPS = [['Checkmate', 'checkmate'], ['Orbituary', 'orbituary'], ['Ruin Station', 'ruin'], ['Executive Hangar', 'exec'], ['Supervisor Outpost', 'outpost']]
    .map(([n, f]) => [n, `https://csg-cz-maps.quattrobaje3na.workers.dev/${f}.html`]);

  const api = { MAPS, CSG, SHIPS, GUIDE, chance, buildText, state, schedule, saved, parse, pick, usable, FALLBACK, CYCLE, OPEN, CLOSE, DRIFT };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ExecCycle = api;
})(typeof window !== 'undefined' ? window : globalThis);
