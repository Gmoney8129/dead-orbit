// Spoken alerts (window.AlertVoice), for the app and the cockpit screens. Every line below was
// recorded once per voice with Kokoro (Apache 2.0; scripts/record-alert-voices.js) into
// shared/alert-voices/<voice>/<line>.aac, so nothing is made up on the spot and nothing goes online.
// A line with no recording is spoken by the system's own voice.
(function (root) {
  'use strict';
  const LINES = {
    // flying (the game's readings, src/ui/mfd/flight-watch.js)
    pull: 'Pull up! Pull up!', sink: 'Sink rate!', low: 'Too low. Gear.', hull: 'Warning. Hull critical.', shields: 'Shields down!',
    oxygen: 'Warning. Low oxygen.', downed: 'You are downed.', quantum10: 'Quantum exit in ten seconds.', arrived: 'Quantum jump complete. You have arrived.',
    // SCM and NAV mode (the Rude one is for donors), armistice zones
    scm: 'Combat mode. Weapons ready.', scmRude: "It's time to kill some shit!", nav: 'Gotta go fast!', armIn: 'Entering armistice zone.', armOut: 'Leaving armistice zone.',
    crime1: 'Crime stat, one.', crime2: 'Crime stat, two.', crime3: 'Crime stat, three.', crime4: 'Crime stat, four.', crime5: 'Crime stat, five.',
    // you: food and water at 25%, health under 30%. Two lines each, taking turns; the Rude ones are for donors
    health: 'Warning. Low health.', health2: 'You are hurt. Time to heal up.', healthRude: 'Heal, you dumb bitch!',
    water: 'Hydrate or die!', water2: 'You are getting thirsty. Time for a drink.',
    food: 'You are getting hungry. Time to eat.', food2: 'Time for a snack, pilot.', foodRude: 'Eat something, you fat fuck!',
    // missions
    t604800: 'Mission countdown. Seven days to launch.', t259200: 'Mission countdown. Three days to launch.', t86400: 'Mission countdown. Twenty-four hours to launch.',
    t43200: 'Mission countdown. Twelve hours to launch.', t3600: 'Mission countdown. One hour to launch.', t900: 'Mission countdown. Fifteen minutes to launch.',
    countdown: 'Mission countdown alert.', launch: 'Launch! The mission is starting now.',
    n10: 'Ten.', n9: 'Nine.', n8: 'Eight.', n7: 'Seven.', n6: 'Six.', n5: 'Five.', n4: 'Four.', n3: 'Three.', n2: 'Two.', n1: 'One.', liftoff: 'Liftoff!',
    // the crew
    sos: 'S.O.S. A crew member needs help.', message: 'New message.', announce: 'New announcement from command.', request: 'New crew request.', challenge: 'New challenge.',
    // the party and friends (the game's log, src/core/game-log.js)
    partyJoin: 'Someone joined your party.', partyLeft: 'Someone left your party.', partyGone: 'Your party was disbanded.', friendAsk: 'You have a new friend request.',
    partyInvite: 'You have a party invite.', missionShare: 'A mission was shared with you.',
    // the cockpit's Crew and Map pages (src/core/crew-live.js)
    beacon: 'A crew member put up a beacon.', offer: 'Someone offered to help you.', accepted: 'Your help was accepted.', danger: 'Danger reported by the crew.',
    // injuries: the medical bed they need (1 is the worst) and where (the game's log)
    inj1head: 'Tier one injury. Head.', inj1torso: 'Tier one injury. Torso.', inj1armL: 'Tier one injury. Left arm.', inj1armR: 'Tier one injury. Right arm.', inj1legL: 'Tier one injury. Left leg.', inj1legR: 'Tier one injury. Right leg.',
    inj2head: 'Tier two injury. Head.', inj2torso: 'Tier two injury. Torso.', inj2armL: 'Tier two injury. Left arm.', inj2armR: 'Tier two injury. Right arm.', inj2legL: 'Tier two injury. Left leg.', inj2legR: 'Tier two injury. Right leg.',
    inj3head: 'Tier three injury. Head.', inj3torso: 'Tier three injury. Torso.', inj3armL: 'Tier three injury. Left arm.', inj3armR: 'Tier three injury. Right arm.', inj3legL: 'Tier three injury. Left leg.', inj3legR: 'Tier three injury. Right leg.',
    // timers
    refinery: 'Your refinery order is ready.', hangarSoon: 'The Executive Hangar opens soon.', hangarOpen: 'The Executive Hangar is open.',
    // the switch and the settings' play button
    on: 'Voice alerts on.', test: 'Dead Orbit online. All systems nominal.',
  };
  // [id, name, accent, m or f]: Atlas and every English voice of Kokoro
  const VOICES = [['atlas', 'Atlas', 'Ship AI', 'm']];
  for (const [accent, sex, names] of [
    ['American', 'm', 'adam echo eric fenrir liam michael onyx puck santa'], ['British', 'm', 'george daniel fable lewis'],
    ['American', 'f', 'heart alloy aoede bella jessica kore nicole nova river sarah sky'], ['British', 'f', 'emma alice isabella lily'],
  ]) for (const n of names.split(' ')) VOICES.push([n, n[0].toUpperCase() + n.slice(1), accent, sex]);
  // what can be switched off by itself in Settings
  const KINDS = {
    flight: ['pull', 'sink', 'low', 'hull', 'shields', 'oxygen', 'downed', 'quantum10', 'arrived', 'crime1', 'crime2', 'crime3', 'crime4', 'crime5'],
    modes: ['scm', 'scmRude', 'nav'], zones: ['armIn', 'armOut'],
    needs: ['health', 'health2', 'healthRude', 'water', 'water2', 'food', 'food2', 'foodRude'],
    injuries: ['inj1head', 'inj1torso', 'inj1armL', 'inj1armR', 'inj1legL', 'inj1legR', 'inj2head', 'inj2torso', 'inj2armL', 'inj2armR', 'inj2legL', 'inj2legR', 'inj3head', 'inj3torso', 'inj3armL', 'inj3armR', 'inj3legL', 'inj3legR'],
    missions: ['t604800', 't259200', 't86400', 't43200', 't3600', 't900', 'countdown', 'launch', 'n10', 'n9', 'n8', 'n7', 'n6', 'n5', 'n4', 'n3', 'n2', 'n1', 'liftoff'],
    sos: ['sos'], messages: ['message', 'announce', 'request', 'challenge'],
    social: ['partyJoin', 'partyLeft', 'partyGone', 'partyInvite', 'friendAsk', 'missionShare', 'beacon', 'offer', 'accepted', 'danger'], timers: ['refinery', 'hangarSoon', 'hangarOpen'],
  };
  const URGENT = new Set(['pull', 'sink', 'hull', 'shields', 'sos', 'oxygen', 'quantum10']); // these cut in; the rest wait their turn
  // still true a few seconds later: a warning that cuts in doesn't lose these, they are said after it
  const KEEP = new Set(['social', 'messages', 'timers', 'needs', 'injuries']);
  // alerts with more than one line. With rude on (someone who donated, unless they switched it off) it is always the last one
  const TURNS = { health: [['health', 'health2'], 'healthRude'], water: [['water', 'water2'], 'water'], food: [['food', 'food2'], 'foodRude'], scm: [['scm'], 'scmRude'] }, turn = {};
  const pick = (id, rude) => { const t = TURNS[id]; if (!t) return id; if (rude) return t[1]; turn[id] = ((turn[id] == null ? -1 : turn[id]) + 1) % t[0].length; return t[0][turn[id]]; };
  if (typeof module === 'object' && module.exports) { module.exports = { LINES, VOICES, KINDS, URGENT }; return; }

  const kindOf = {}; for (const [k, l] of Object.entries(KINDS)) for (const x of l) kindOf[x] = k;
  let set = { on: false, muted: false, who: 'emma', vol: 0.9, off: [], rude: false }, base = 'shared/alert-voices/';
  let player = null, now = null, queue = [];
  const said = new Map();
  // The browser's voice, for a line that can't be played
  function speak(id, vol, done) {
    const s = root.speechSynthesis; if (!s) return done();
    try { const u = new SpeechSynthesisUtterance(LINES[id]); u.rate = 1.05; u.volume = vol; u.onend = u.onerror = done; s.speak(u); } catch { done(); }
  }
  function next() {
    if (now || !queue.length) return;
    const job = now = queue.shift(); let over = false;
    const done = () => { if (over) return; over = true; clearTimeout(job.late); if (now === job) now = null; next(); };
    job.stop = () => { over = true; clearTimeout(job.late); try { player.pause(); } catch {} if (root.speechSynthesis) speechSynthesis.cancel(); if (now === job) now = null; };
    job.late = setTimeout(done, 9000); // never stuck on one line
    // one player for all: a phone only lets a player that a tap started play by itself later
    if (!player) player = new Audio();
    player.onended = done; player.onerror = () => { if (!over) speak(job.id, job.vol, done); };
    player.src = `${base}${job.who}/${job.id}.aac`; player.volume = job.vol;
    const p = player.play(); if (p && p.catch) p.catch((e) => { if (!over && e.name !== 'AbortError' && !player.error) { if (e.name === 'NotAllowedError') done(); else speak(job.id, job.vol, done); } });
  }
  // say one line. force: the switch or a play button, whatever is set. -> whether it will be heard
  function say(id, { force, who, again = 20000 } = {}) {
    if (!LINES[id] || (!force && (!set.on || set.muted || set.off.includes(kindOf[id])))) return false;
    const t = Date.now();
    if (!force && said.has(id) && t - said.get(id) < again) return false;
    said.set(id, t);
    const job = { id: pick(id, set.rude), who: who || set.who, vol: Math.max(0, Math.min(1, set.vol)) };
    if (force) { queue = queue.filter((q) => URGENT.has(q.id)); if (now) now.stop(); queue.push(job); }
    else if (URGENT.has(id)) {
      const cut = now && !URGENT.has(now.id) ? now : null; if (cut) cut.stop();
      const wait = [...(cut ? [{ id: cut.id, who: cut.who, vol: cut.vol }] : []), ...queue.filter((q) => !URGENT.has(q.id))].filter((q) => KEEP.has(kindOf[q.id]));
      queue = [...queue.filter((q) => URGENT.has(q.id)), job, ...wait];
    } else queue.push(job);
    while (queue.length > 6) queue.splice(Math.max(0, queue.findIndex((q) => !URGENT.has(q.id))), 1); // old news
    next(); return true;
  }
  root.AlertVoice = {
    LINES, VOICES, KINDS, say,
    set(v) { set = { ...set, ...v }; if (!set.on || set.muted) { queue = []; if (now) now.stop(); } },
    get: () => ({ ...set }), base(b) { base = b; }, playing: () => (now ? now.id : null),
  };
})(typeof window === 'object' ? window : globalThis);
