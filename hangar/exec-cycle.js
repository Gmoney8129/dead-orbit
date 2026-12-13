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

  // The eight reward ships and the reward terminal's 13 weighted entries (they add up to 100%).
  // Names: Star Citizen Wiki (Guide: Executive Hangars). Builds and drop chances: Citizen Starter
  // Guide's contested zone ship list (read from the game files, rechecked 8 December 2026).
  // Roles cross-checked with contestedzonetimers.com/ships and the app's ship data.
  // [name, maker, role, edition, [[build, drop chance %], ...]]
  const EXEC = [['Exec Military', 5], ['Exec Stealth', 5]];
  const SHIPS = [
    ['Meteor Executive', 'Roberts Space Industries', 'Medium fighter', 'PYAM Exec', [['Collector Military', 20]]],
    ['Guardian MX Wikelo War Special', 'Mirai', 'Heavy fighter', 'Wikelo War Special', [['Collector Military', 20]]],
    ['Scorpius Wikelo War Special', 'Roberts Space Industries', 'Heavy fighter', 'Wikelo War Special', [['Stealth', 10]]],
    ['F7A Hornet Mk II Executive', 'Anvil Aerospace', 'Medium fighter', 'PYAM Exec', EXEC],
    ['F8C Lightning Executive', 'Anvil Aerospace', 'Heavy fighter', 'PYAM Exec', EXEC],
    ['Cutlass Black Executive', 'Drake Interplanetary', 'Medium freight / fighter', 'PYAM Exec', EXEC],
    ['Corsair Executive', 'Drake Interplanetary', 'Expedition', 'PYAM Exec', [['Exec Military', 5], ['Exec Stealth Industrial', 5]]],
    ['Syulen Executive', 'Gatac Manufacture', 'Starter / pathfinder', 'PYAM Exec', EXEC],
  ];
  const chance = (s) => s[4].reduce((n, [, p]) => n + p, 0); // a ship's total drop chance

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
      'Military and Stealth builds are the same ship with different parts fitted.',
      'Fuse doors: carry a fuse from the red sparking boxes into the slot low on the door; it shuts again after 30 to 60 seconds.',
      'Ruin Station\'s Vault door opens on its own for 1 minute every 20 minutes; blue lights come on 30 seconds before.',
      'Lights all off during the green phase usually means another player already put the compboards in and opened it. The cycle carries on as normal.',
      'All lights can also show black from a graphics bug; they come back right at the next light change.',
      'The cycle is the same on every server and region. After a patch it can be off for a day or two: use "It just opened / closed" on this tab.',
    ],
  };

  const api = { SHIPS, GUIDE, chance, state, schedule, saved, FALLBACK, CYCLE, OPEN, CLOSE, RESET_AT, LIGHT_OUT, LIGHT_ON, DRIFT };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ExecCycle = api;
})(typeof window !== 'undefined' ? window : globalThis);
