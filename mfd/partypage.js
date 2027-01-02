// The Party page (window.MfdParty): everyone in your party in the game who shares with the crew, across the
// top; tap one to see them big: what they wear in its real colors with their injuries glowing on it, their
// ship in 3D with its shield and the systems in trouble, their gear and where they are. Who is in the party
// but can't be shown is listed too, with what is missing.
window.MfdParty = (() => {
  'use strict';
  const W = window.MfdWhere;
  const SYS = { pwr: 'Power plant', wpn: 'Weapons', thr: 'Engines', shld: 'Shield gen.', cool: 'Coolers', qdrv: 'Quantum drive', radr: 'Radar' };

  // api: esc, km, pct, patchHtml, act, foot(): the On foot page's parts, ship3d(place, person), map(id)
  function create(api) {
    const { esc, km, pct } = api;
    let root = null, last = null, sel = '', note = '', noteT = null;
    const level = (v) => (v == null ? '' : v < 0.25 ? 'bad' : v < 0.6 ? 'warn' : '');
    const bar = (name, v, cls = '') => `<div class="pt-bar ${cls || level(v)}"><span>${name}</span><u><i style="--v:${Math.round(Math.max(0, Math.min(1, v || 0)) * 100)}%"></i></u><b>${pct(v)}</b></div>`;
    const kv = (k, v, c = '') => (v ? `<div class="kv"><span>${k}</span><b class="${c}">${esc(v)}</b></div>` : '');
    const redraw = () => { if (last && root && root.isConnected) draw(root.parentNode, last); };
    const say = (t) => { note = t; clearTimeout(noteT); noteT = setTimeout(() => { note = ''; redraw(); }, 5000); redraw(); };

    // you first, then the party by name
    function people(d) {
      const party = d.party || {}, row = (party.people || []).find((x) => x.mine), me = d.me ? { ...(row || {}), ...d.me, id: party.me || 'me', had: row && row.had } : row;
      return [...(me ? [{ ...me, mine: true, name: 'You', gear: d.gear || me.gear }] : []), ...(party.people || []).filter((x) => x.mate && !x.mine).sort((a, b) => String(a.name).localeCompare(String(b.name)))];
    }
    const hurtOf = (p) => (p.gear ? Object.keys(api.foot().hurtOf(p.gear)).length : 0);
    const old = (p) => !p.mine && Date.now() - (p.updated || 0) > 90e3;

    function card(p) {
      const n = hurtOf(p), ill = (p.bad || []).length + (p.warn || []).length;
      return `<button type="button" class="pt-card ${p.id === sel ? 'on' : ''} ${old(p) ? 'away' : ''}" data-who="${esc(p.id)}"><span class="pt-n"><i style="${p.color ? 'background:' + p.color : ''}"></i><b>${esc(p.name)}</b></span><small>${esc(old(p) ? 'No news for a while' : p.foot ? 'On foot' : p.ship || 'Ship')}</small>
        ${bar('Health', p.hp)}${p.foot ? '' : bar('Hull', p.hull)}${p.foot || p.shields == null ? '' : bar('Shields', p.shields, 'sh')}
        <span class="pt-flags">${n ? `<em class="warn">${n} ${n === 1 ? 'injury' : 'injuries'}</em>` : ''}${!p.foot && ill ? `<em class="${(p.bad || []).length ? 'bad' : 'warn'}">Ship damage</em>` : ''}${!n && (p.foot || !ill) ? '<em class="ok">OK</em>' : ''}</span></button>`;
    }
    // in the party but not here: who, and what is missing
    function absent(party) {
      const names = party.missing || [], more = party.more || 0; if (!names.length && !more) return '';
      return `<div class="pt-card pt-miss"><b>${names.length ? names.map(esc).join(', ') + (more ? ` and ${more} more` : '') : `${more} more in your party`}</b><small>Not shown yet. They need Dead Orbit 1.92 or newer, to be in this crew, and “Show the crew my ship” turned on.</small></div>`;
    }
    const share = (party) => `<button type="button" class="pt-share ${party.sharing ? 'on' : ''}" data-share="${party.sharing ? '' : '1'}">${party.sharing ? 'Your party sees you · stop' : 'Show the crew my ship'}</button>`;

    function suit(p) {
      const n = hurtOf(p);
      return `<section class="pt-stage fstage"><div class="gl gl-suit"></div><div class="fnosuit">The 3D character needs Star Citizen's files on the PC that runs Dead Orbit.</div><div class="ftag ${n ? 'bad' : ''}">${n ? `${n} ${n === 1 ? 'injury' : 'injuries'}` : 'No injuries'}</div>${p.gear ? '' : `<div class="fhint">${p.mine ? 'What you wear shows here once you are in the game.' : 'Their armor hasn’t come in yet.'}</div>`}<i class="credit">Armor from your game files · © Cloud Imperium</i></section>`;
    }
    function ship(p) {
      const had = p.foot && p.had && p.had.cls, cls = p.foot ? had : p.cls, name = p.foot ? (p.had || {}).name : p.ship;
      if (!cls) return `<section class="pt-stage"><div class="pt-none">${p.mine ? 'You are' : esc(p.name) + ' is'} on foot.</div></section>`;
      const how = (k) => ((p.bad || []).includes(k) ? 'bad' : (p.warn || []).includes(k) ? 'warn' : '');
      return `<section class="pt-stage pt-ship"><div class="gl gl-ship"></div><div class="pt-name"><small>${p.foot ? 'Last ship' : 'Ship'}</small><b>${esc(name)}</b></div>${p.foot ? '<div class="pt-side">Left behind: the game sends no readings of it</div>' : `<div class="pt-read">${bar('Hull', p.hull)}${p.shields == null ? '' : bar('Shields', p.shields, 'sh')}<div class="pt-sys">${Object.entries(SYS).map(([k, n]) => `<span class="${how(k)}"><b>${n}</b>${{ bad: 'Failing', warn: 'Warning' }[how(k)] || 'OK'}</span>`).join('')}</div></div>`}<i class="credit">Ship shape from your game files · © Cloud Imperium</i></section>`;
    }
    function details(p, mine) {
      const f = api.foot().parts, far = !p.mine && mine && mine.w && p.w && p.w.sys === mine.w.sys ? km(Math.hypot(...[0, 1, 2].map((i) => mine.w.g[i] - p.w.g[i]))) : '', tile = (t, h) => `<section class="panel"><h3>${t}</h3>${h}</section>`;
      return tile(esc(p.name), `${bar('Health', p.hp)}${kv('Where', W.names(p.w))}${kv('Away', far)}${kv('Now', p.foot ? 'On foot' : p.mode === 'NAVIGATION' ? 'Flying · NAV' : p.mode ? 'Flying · ' + p.mode : 'In a ship')}${kv('Jumping to', p.left != null ? p.dest : '')}
          <div class="cm-btns"><button type="button" data-map="${esc(p.mine ? 'p:me' : 'p:' + p.id)}">On the map</button>${!p.mine && p.w && p.w.body && p.w.p ? '<button type="button" data-goto="1">Directions</button>' : ''}</div>`) +
        (p.gear ? tile('Injuries', f.injuries(p.gear, !p.mine)) + tile('Weapons and gear', f.carry(p.gear, true)) + tile('Wearing', f.wear(p.gear)) : '');
    }

    function draw(page, d) {
      last = d;
      if (!root) { root = document.createElement('div'); root.className = 'pt'; root.innerHTML = '<div class="pt-top"></div><div class="pt-main"></div><div class="cm-note"></div>'; root.addEventListener('click', tap); }
      if (root.parentNode !== page) page.replaceChildren(root);
      const party = d.party || {}, now = Date.now(), all = people(d); for (const p of all) p.w = W.of(p, now);
      const mine = all.find((x) => x.mine), mates = all.filter((x) => !x.mine);
      if (!all.some((x) => x.id === sel)) sel = ((mates[0] || mine) || {}).id || '';
      const p = all.find((x) => x.id === sel);
      api.patchHtml(root.querySelector('.pt-top'), all.map(card).join('') + absent(party) + share(party));
      api.patchHtml(root.querySelector('.pt-main'), p ? `${suit(p)}${ship(p)}<div class="pt-info">${mates.length ? '' : how(party)}${details(p, mine)}</div>` : `<div class="pt-empty">${how(party)}</div>`);
      if (p) { api.foot().show(root, 'party', p.gear, true); const at = root.querySelector('.gl-ship'); if (at) api.ship3d(at, p); }
      const n = root.querySelector('.cm-note'); if (n.textContent !== note) n.textContent = note;
    }
    const how = () => '<section class="panel"><h3>Nobody from your party yet</h3><div class="none">1. Be in the same party in the game.<br>2. You each have Dead Orbit 1.92 or newer and are in this crew.<br>3. You each press <b>Show the crew my ship</b> at the top of this page, with the game running.</div></section>';

    async function tap(e) {
      const b = e.target.closest('button'); if (!b) return; const x = b.dataset;
      if (x.who) { sel = x.who; return redraw(); }
      if (x.map) return api.map(x.map);
      if ('share' in x) { const r = await api.act({ do: 'share', on: !!x.share }); return say(r.ok ? (x.share ? 'The crew sees you now.' : 'You stopped sharing.') : r.why || 'That didn\'t work.'); }
      if (x.goto) { const p = people(last).find((o) => o.id === sel), w = p && W.of(p, Date.now()); if (!w || !w.p) return; const r = await api.act({ do: 'goto', name: p.name, body: w.body, sys: w.sys, p: w.p }); return say(r.ok ? `Directions to ${p.name} are on your screens and the overlay.` : r.why || 'That didn\'t work.'); }
    }
    return { draw, pick(id) { sel = id; } };
  }
  return { create };
})();
