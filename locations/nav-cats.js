// What kind of place it is, more exactly than the map data's own type: "Onyx facility", "Jump gateway",
// "Security post"... from its type and name. Used by the Locations tab's category chips.
//   NavCats.of(place) -> key; NavCats.LIST -> [[key, label, group]]; NavCats.label(key)
(function () {
  'use strict';
  // [key, label, group on the map, the type, the name] : the first that fits wins
  const L = [
    ['gateway', 'Jump gateways', 'station', /station/i, /gateway/i],
    ['wikelo', 'Wikelo Emporiums', 'station', null, /^wikelo emporium/i],
    ['contested', 'Contested zones', 'station', null, /^(checkmate|orbituary|ruin station|pyam-(supvisr|exhang)\b.*)$/i],
    ['breaker', 'Breaker stations', 'station', null, /breaker station/i],
    ['onyx', 'Onyx facilities', 'bunker', null, /^asd onyx/i],
    ['city', 'Cities', 'city', /^(city|landing zone)$/i],
    ['spaceport', 'Spaceports', 'city', /spaceport/i],
    ['prison', 'Prisons', 'station', /prison/i],
    ['station', 'Space stations', 'station', /^space station$/i],
    ['grim', 'Space stations', 'station', /asteroid base/i, /^grimhex$/i, 'station'],
    ['asteroid', 'Asteroid bases', 'station', /asteroid base/i],
    ['laser', 'Orbital laser platforms', 'bunker', /laser platform/i],
    ['align', 'Alignment facilities', 'bunker', /planetary alignment/i],
    ['shelter', 'Aid shelters', 'bunker', /emergency shelter/i],
    ['shelter2', 'Aid shelters', 'bunker', null, /aid shelter/i, 'shelter'],
    ['fob', 'Forward operating bases', 'bunker', /forward operating/i],
    ['fob2', 'Forward operating bases', 'bunker', null, /\bfob\b/i, 'fob'],
    ['security', 'Security posts', 'outpost', null, /\bsecurity ?(post|center|depot)?\b/i],
    ['data', 'Data and ops centers', 'outpost', null, /\b(data ?center|opcenter)\b/i],
    ['bunker', 'Bunkers', 'bunker', /bunker/i],
    ['farm', 'Farms', 'outpost', /^farm$/i],
    ['research', 'Research outposts', 'outpost', /research/i],
    ['research2', 'Research outposts', 'outpost', /outpost/i, /research/i, 'research'],
    ['mine', 'Mining outposts', 'outpost', /mining/i],
    ['mine2', 'Mining outposts', 'outpost', /outpost/i, /\bmining\b|^hdms-|extraction|\bore\b/i, 'mine'],
    ['build', 'Construction sites', 'outpost', null, /construction site/i],
    ['logistics', 'Depots and logistics', 'outpost', /distribution|depot/i],
    ['logistics2', 'Depots and logistics', 'outpost', /outpost/i, /depot|logistics|storage|transport hub/i, 'logistics'],
    ['scrap', 'Salvage yards', 'outpost', /scrapyard/i],
    ['outlaw', 'Outlaw caches', 'outpost', /outlaw/i],
    ['settlement', 'Settlements', 'outpost', /settlement/i],
    ['outpost', 'Other outposts', 'outpost', /^outpost$/i],
    ['cave', 'Caves', 'other', /^cave$/i],
    ['race', 'Racetracks', 'other', /racetrack/i],
    ['comm', 'Comm arrays', 'other', /commarray/i],
    ['rocks', 'Asteroid fields and belts', 'other', /asteroid|^multiple$/i],
    ['transit', 'Transit points', 'other', /transit/i],
    ['event', 'Event platforms', 'other', null, /event platform/i],
    ['sight', 'Landmarks, ruins and wrecks', 'other', /./],
  ];
  const known = new WeakMap();
  function of(p) {
    if (!known.has(p)) { const m = L.find(([, , , t, n]) => (!t || t.test(p.t || '')) && (!n || n.test(p.n || ''))) || L[L.length - 1]; known.set(p, m[5] || m[0]); }
    return known.get(p);
  }
  const LIST = L.filter((x) => !x[5]).map(([k, l, g]) => [k, l, g]);
  const byKey = Object.fromEntries(LIST.map((x) => [x[0], x]));
  window.NavCats = { of, LIST, label: (k) => (byKey[k] || ['', ''])[1], group: (k) => (byKey[k] || ['', '', 'other'])[2] };
})();
