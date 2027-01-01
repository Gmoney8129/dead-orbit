// The Crew page (window.MfdCrew): squads on the left, everyone's ship in 3D with hull and shields in the
// middle, and beacons (asking for help or people, offering it, taking or turning down offers) on the right.
window.MfdCrew = (() => {
  'use strict';
  const W = window.MfdWhere, NT = window.NavTime;
  const hex = (c) => { const m = /^#(..)(..)(..)$/.exec(c || ''); return m ? m.slice(1).map((x) => parseInt(x, 16) / 255) : null; };
  const STARTS = [[0, 'Now'], [30, 'In 30 min'], [60, 'In 1 hour'], [120, 'In 2 hours']];

  // Where the ships stand: squad by squad, up to four side by side, the next row behind and higher
  function stand(list, narrow) {
    const out = [], per = narrow ? Math.min(2, Math.max(1, list.length)) : list.length > 9 ? 5 : list.length > 4 ? 4 : Math.max(1, list.length), rows = Math.ceil(list.length / per);
    for (let r = 0; r < rows; r++) { const row = list.slice(r * per, (r + 1) * per); row.forEach((x, i) => out.push({ x, p: [(i - (row.length - 1) / 2) * 2.3 + (r % 2 ? 0.35 : 0), r * 2.1, r * 1.35 - (rows - 1) * 0.45] })); }
    return { list: out, wide: per * 2.3, rows };
  }

  // api: esc, km, pct, ago, patchHtml, shape, colors, act, map(id): show someone on the map
  function create(api) {
    const { esc, km, pct, ago } = api;
    let root = null, view = null, last = null, sel = '', note = '', noteT = null, type = '', max = 1, start = 0, edit = null, sent = '';
    // while you type in a box, the panels stay as they are; a tap on a button leaves the box
    const typing = () => { const a = document.activeElement; return !!(a && a.tagName === 'INPUT' && root && root.contains(a)); };
    const redraw = () => { if (last && root && root.isConnected) draw(root.parentNode, last); };
    const say = (t) => { note = t; clearTimeout(noteT); noteT = setTimeout(() => { note = ''; redraw(); }, 5000); redraw(); };
    async function send(j, done) { const r = await api.act(j); say(r.ok ? done || '' : r.why || 'That didn\'t work.'); return r.ok; }

    function mount(page) {
      if (!root) {
        root = document.createElement('div'); root.className = 'cr';
        root.innerHTML = '<div class="cm-side cr-left"></div><div class="cm-view"><canvas></canvas><div class="cm-tags"></div><div class="cr-head"></div><div class="cm-note"></div><i class="credit">Ship shapes from your game files · © Cloud Imperium</i></div><div class="cm-side cr-right"></div>';
        view = window.Scene3D && Scene3D.create(root.querySelector('canvas'), root.querySelector('.cm-tags'), { shape: api.shape, onPick: (id) => { sel = id === sel ? '' : id; redraw(); } });
        root.addEventListener('click', tap);
      }
      if (root.parentNode !== page) { page.replaceChildren(root); if (view) view.wake(); }
    }
    const people = (d) => { const me = d.me ? { ...d.me, id: (d.party || {}).me || 'me', mine: true, name: 'You', gear: d.gear } : null, all = ((d.party || {}).people || []).filter((x) => !(x.mine && me)); return [...(me ? [me] : []), ...all]; };
    const meter = (v, cls) => `<span class="cr-m"><u class="${cls}" style="--v:${Math.round(Math.max(0, Math.min(1, v || 0)) * 100)}%"></u></span>`;
    const inShip = (x) => (x.foot ? !!(x.had && x.had.cls) : !!(x.cls || x.ship)); // on foot in your party: the ship they left
    const doing = (x) => (x.foot ? (x.had ? `On foot · last in ${x.had.name}` : 'On foot') : x.ship || 'Ship');
    // what someone in your party (or you) wears and carries, as on the On foot page
    function worn(p) {
      const f = api.foot && api.foot(), g = p.gear; if (!f || !g) return '';
      const hurt = Object.keys(f.hurtOf(g)).length;
      return `<section class="panel cr-gear"><h3>Armor</h3><div class="fstage cr-suit"><div class="gl gl-suit"></div><div class="fnosuit">The hologram needs Star Citizen's files on the PC that runs Dead Orbit.</div><div class="ftag ${hurt ? 'bad' : ''}">${hurt ? `${hurt} ${hurt === 1 ? 'injury' : 'injuries'}` : 'No injuries'}</div><i class="credit">Suit shape from your game files · © Cloud Imperium</i></div>${f.parts.wear(g)}
        <h4>Weapons and gear</h4>${f.parts.carry(g, true)}${hurt ? `<h4>Injuries</h4>${f.parts.injuries(g, true)}` : ''}</section>`;
    }
    const hullCls = (v) => (v < 0.25 ? 'bad' : v < 0.6 ? 'warn' : '');

    function draw(page, d) {
      last = d; mount(page); const now = Date.now(), party = d.party || {}, all = people(d), squads = party.squads || [];
      const squadOf = (id) => squads.findIndex((s) => s.who.some((w) => w.id === id)), leads = new Set(squads.map((s) => s.lead));
      const order = [...all].sort((a, b) => ((squadOf(a.id) + 99) % 99) - ((squadOf(b.id) + 99) % 99) || (leads.has(b.id) - leads.has(a.id)) || String(a.name).localeCompare(String(b.name)));
      for (const p of all) p.w = W.of(p, now);
      const mine = all.find((x) => x.mine);

      // ---- the fleet over the planet most of them are at
      if (view) {
        const count = {}; for (const p of all) if (p.w && p.w.body) count[p.w.body] = (count[p.w.body] || 0) + 1;
        const at = Object.keys(count).sort((a, b) => count[b] - count[a])[0], b = NT.body(at || 'Hurston'), cv = root.querySelector('canvas'), shape = cv.clientWidth / (cv.clientHeight || 1), narrow = shape < 0.85, s = stand(order, narrow), R = 16;
        view.colors(api.colors());
        view.set({
          bodies: b && b.r ? [{ id: 'planet', name: b.n, p: [0, 12, -R - 2.6], r: R, glow: 0.42, col: (b.c || b.col || [130, 130, 140]).map((x) => x / 255), m: [0.82, 0.57, 0, -0.5, 0.72, 0.48, 0.27, -0.39, 0.88], sun: [-0.45, -0.5, 0.74], air: 0.9 }] : [],
          ships: s.list.filter(({ x }) => inShip(x)).map(({ x, p }) => ({ id: x.id, cls: x.foot ? x.had.cls : x.cls, ship: x.foot ? x.had.name : x.ship, p, size: 1.75, real: true, fwd: [0.55, -0.85, 0], up: [0, 0, 1], col: hex(x.color) || undefined, hurt: x.foot ? '' : x.bad && x.bad.length ? 'bad' : x.hull < 0.25 ? 'bad' : x.hull < 0.6 ? 'warn' : '', faces: x.faces && x.faces.length ? x.faces : x.shields != null ? [x.shields] : [], label: card(x), tag: 'card', old: !x.mine && now - (x.updated || now) > 90e3 })),
          marks: s.list.filter(({ x }) => !inShip(x)).map(({ x, p }) => ({ id: x.id, p, label: card(x), cls: 'card walk', order: 95 })),
        });
        const key = s.rows + '|' + s.wide + narrow + shape.toFixed(1); if (sent !== key) { view.look([0, (s.rows - 1) * 0.9, narrow ? -1 : 0.1], narrow ? Math.max(6, s.wide * 2.15 + s.rows * 0.9) : Math.max(5, s.wide * 1.02 * Math.max(1, 1.2 / shape) + s.rows * 0.9), { yaw: 0, pitch: 0.24, min: 3, max: 40, now: !sent }); sent = key; }
      }
      function card(p) {
        const c = p.color ? 'color:' + p.color : '';
        return `<b style="${c}">${leads.has(p.id) ? '★ ' : ''}${esc(p.name)}</b><small>${esc(doing(p))}</small>` + (p.foot ? (p.hp == null ? '' : `<span class="cr-l">Health ${pct(p.hp)}</span>${meter(p.hp, hullCls(p.hp))}`) : `<span class="cr-l">Hull ${pct(p.hull)}${p.shields == null ? '' : ` · Shields ${pct(p.shields)}`}</span>${meter(p.hull, hullCls(p.hull))}${p.shields == null ? '' : meter(p.shields, 'sh')}`);
      }

      // ---- left: squads, and who is in none
      const row = (p, lead) => { const live = all.find((x) => x.id === p.id), w = live && live.w; return `<div class="cm-row pick ${sel === p.id ? 'on' : ''} ${live ? '' : 'away'}" data-sel="${esc(p.id)}"><i style="${p.color ? 'background:' + p.color : ''}"></i><div><b>${lead ? '★ ' : ''}${esc(live ? live.name : p.name)}</b><small>${live ? esc(`${doing(live)} · ${W.names(w)}`) : 'not sharing'}</small></div><span>${live && !live.foot ? pct(live.hull) : ''}</span></div>`; };
      const loose = all.filter((p) => squadOf(p.id) < 0 && !p.mate), mates = all.filter((p) => p.mate);
      const left = `${mates.length && !edit ? `<section class="panel"><h3>Your party <span class="hint">${mates.length + 1}</span></h3>${mates.map((p) => row(p)).join('')}<div class="none">Tap someone to see their armor and gear.</div></section>` : ''}<section class="panel"><h3>Squads ${party.lead ? `<button type="button" class="mini" data-edit>${edit ? 'Cancel' : squads.length ? 'Change' : 'Set up'}</button>` : ''}</h3>${edit ? editor(all) : squads.map((s) => `<div class="cr-sq"><h4>${esc(s.name)} <span class="hint">${s.who.filter((w) => all.some((x) => x.id === w.id)).length} of ${s.who.length} online</span></h4>${s.who.map((w) => row(w, w.id === s.lead)).join('')}</div>`).join('') || `<div class="none">${party.lead ? 'Put people in squads: everyone in the crew sees them.' : 'No squads yet. A Squad Leader or higher sets them up.'}</div>`}</section>
        ${edit ? '' : `<section class="panel"><h3>${squads.length ? 'In no squad' : mates.length ? 'You and others online' : 'Online'} <span class="hint">${loose.length}</span></h3>${loose.map((p) => row(p)).join('') || '<div class="none">Nobody.</div>'}</section>`}
        <section class="panel"><button type="button" class="wide ${party.sharing ? 'on' : ''}" data-do='{"do":"share","on":${!party.sharing}}'>${party.sharing ? 'The crew sees your ship · stop' : 'Show the crew my ship'}</button><div class="none">Shares your ship, hull, shields, health, name in the game and where you are. In a party with crew members, also what you wear and carry. Never your money, contracts or crime stat.</div></section>`;
      if (!typing()) api.patchHtml(root.querySelector('.cr-left'), left);

      // ---- right: who you tapped, your beacon, everyone else's, a new one
      const p = all.find((x) => x.id === sel), mineB = (party.beacons || []).find((x) => x.mine), others = (party.beacons || []).filter((x) => !x.mine), far = (w) => (mine && mine.w && w && w.sys === mine.w.sys ? km(Math.hypot(...[0, 1, 2].map((i) => mine.w.g[i] - w.g[i]))) : '');
      const kv = (k, v, c) => (v ? `<div class="kv"><span>${k}</span><b class="${c || ''}">${esc(v)}</b></div>` : '');
      const who = p ? `<section class="panel"><h3>${esc(p.name)}</h3>${p.foot ? kv('Now', 'On foot') + kv('Last ship', p.had && p.had.name) : kv('Ship', p.ship)}${kv('Where', W.names(p.w))}${kv('Away', p.mine ? '' : far(p.w))}${p.foot ? '' : kv('Hull', pct(p.hull), hullCls(p.hull)) + kv('Shields', p.shields == null ? '' : pct(p.shields))}${kv('Health', p.hp == null ? '' : pct(p.hp), hullCls(p.hp))}${kv('Mode', p.mode === 'NAVIGATION' ? 'NAV' : p.mode)}${kv('Jumping to', p.left != null ? p.dest : '')}${window.MfdPower ? (p.bad || []).concat(p.warn || []).map((k) => kv(MfdPower.TROUBLE.find((x) => x[0] === k)?.[1] || k, (p.bad || []).includes(k) ? 'failing' : 'warning', (p.bad || []).includes(k) ? 'bad' : 'warn')).join('') : ''}
          <div class="cm-btns"><button type="button" data-map="${esc(p.mine ? 'p:me' : 'p:' + p.id)}">On the map</button>${!p.mine && p.w && p.w.body && p.w.p ? `<button type="button" data-goto="${esc(p.id)}">Directions</button>` : ''}</div>${!p.mine && !p.mate ? '<div class="none">Armor and gear show when you are in the same party in the game.</div>' : p.gear ? '' : '<div class="none">Armor and gear haven’t come in yet.</div>'}</section>${worn(p)}` : '';
      const when = (x) => (x.start && x.start > now ? `starts in ${Math.max(1, Math.round((x.start - now) / 60e3))} min` : ago(x.made)), place = (x) => W.names(W.of({ ...x, updated: now }, now));
      const own = mineB ? `<section class="panel cr-mine"><h3>Your beacon <span class="hint">${esc(when(mineB))}</span></h3><b class="cr-t">${esc(party.names[mineB.type])}</b><div class="none">${esc([place(mineB), mineB.note].filter(Boolean).join(' · '))}</div>
          <h4>Offers <span class="hint">${mineB.ok.length} of ${mineB.max} taken</span></h4>${mineB.offers.map((o) => `<div class="cr-o"><div><b>${esc(o.who.name)}</b><small>${esc(o.note || (o.state === 'yes' ? 'On the way' : 'Wants to help'))}</small></div>${o.state === 'yes' ? '<em class="ok">Accepted</em>' : o.state === 'no' ? '<em>Declined</em>' : `<button type="button" class="yes" data-do='${esc(JSON.stringify({ do: 'answer', who: o.who.id, yes: true }))}'>Accept</button><button type="button" data-do='${esc(JSON.stringify({ do: 'answer', who: o.who.id, yes: false }))}'>Decline</button>`}</div>`).join('') || '<div class="none">Nobody yet. The crew got a pop-up.</div>'}
          <div class="cm-in"><input type="text" data-note maxlength="200" placeholder="Change the note" aria-label="Note"><button type="button" data-savenote>Save</button></div><button type="button" class="wide" data-do='{"do":"close"}'>Close my beacon</button></section>` : '';
      const list = `<section class="panel"><h3>Beacons <span class="hint">${others.length}</span></h3>${others.map((x) => { const w = W.of({ ...x, updated: now }, now); return `<div class="cr-b"><div class="cr-bt"><b class="cr-t">${esc(party.names[x.type] || x.type)}</b><span class="hint">${esc(when(x))}</span></div><div>${esc(x.by.name)} · ${esc(place(x))}${far(w) ? ' · ' + far(w) : ''}</div>${x.note ? `<div class="none">${esc(x.note)}</div>` : ''}<div class="none">${x.ok.length} of ${x.max} taken · ${x.offers.length} offered</div>
          <div class="cm-btns">${x.took ? '<em class="ok">They took your offer</em>' : x.refused ? '<em>Not needed this time</em>' : x.offered ? '<em>Offered: waiting</em>' : `<button type="button" class="yes" data-do='${esc(JSON.stringify({ do: 'offer', id: x.id }))}'>${x.type === 'group' ? 'Ask to join' : 'Offer help'}</button>`}${x.offered && !x.refused ? `<button type="button" data-do='${esc(JSON.stringify({ do: 'unoffer', id: x.id }))}'>Take back</button>` : ''}<button type="button" data-map="k:${esc(x.id)}">Map</button></div></div>`; }).join('') || '<div class="none">Nobody needs anything right now.</div>'}</section>`;
      const make = mineB || !party.can ? '' : `<section class="panel"><h3>New beacon</h3><div class="cm-chips">${Object.entries(party.names || {}).map(([k, n]) => `<button type="button" data-type="${k}" class="${type === k ? 'on' : ''}">${esc(n)}</button>`).join('')}</div>${type ? `<div class="cr-n"><span>People</span><button type="button" data-max="-1">−</button><b>${max}</b><button type="button" data-max="1">+</button></div>${type === 'group' ? `<div class="cm-chips">${STARTS.map(([m, n]) => `<button type="button" data-start="${m}" class="${start === m ? 'on' : ''}">${n}</button>`).join('')}</div>` : ''}<div class="cm-in"><input type="text" data-new maxlength="200" placeholder="A note: what, how much, how to reach you" aria-label="Note"></div><button type="button" class="wide yes" data-send>Send to the crew</button>` : '<div class="none">Pick what you need. Everyone in the crew sees it, with where you are.</div>'}</section>`;
      if (!typing()) { const r = root.querySelector('.cr-right'); api.patchHtml(r, who + own + list + make); if (p && p.gear && api.foot) api.foot().show(r, 'crew', p.gear); }
      api.patchHtml(root.querySelector('.cr-head'), `<b>${all.length ? `${all.length} online` : 'Nobody is sharing yet'}</b><span>${all.length ? esc([...new Set(all.map((x) => W.names(x.w)).filter((x) => x !== 'somewhere'))].slice(0, 3).join(' · ')) : 'Each person taps “Show the crew my ship” with the game running.'}</span>`);
      const n = root.querySelector('.cm-note'); if (n.textContent !== note) n.textContent = note;
    }
    // squads being put together: tap a person to move them to the next squad
    function editor(all) {
      const known = new Map([...((last.party || {}).squads || []).flatMap((s) => s.who), ...all].map((p) => [p.id, p])), used = new Set(edit.flatMap((s) => s.who));
      const chip = (id, i) => { const p = known.get(id); return p ? `<button type="button" data-move="${esc(id)}" class="${i >= 0 && edit[i].lead === id ? 'on' : ''}">${i >= 0 && edit[i].lead === id ? '★ ' : ''}${esc(p.name === 'You' ? 'You' : p.name)}</button>` : ''; };
      return `${edit.map((s, i) => `<div class="cr-sq"><div class="cm-in"><input type="text" data-sqname="${i}" maxlength="24" value="${esc(s.name)}" aria-label="Squad name"><button type="button" data-sqdel="${i}" aria-label="Delete squad">✕</button></div><div class="cm-chips">${s.who.map((id) => chip(id, i)).join('') || '<div class="none">Empty</div>'}</div></div>`).join('')}
        <h4>In no squad</h4><div class="cm-chips">${[...known.keys()].filter((id) => !used.has(id)).map((id) => chip(id, -1)).join('') || '<div class="none">Nobody</div>'}</div><div class="none">Tap a name to move it to the next squad; tap and hold to make them the leader.</div>
        <div class="cm-btns"><button type="button" data-sqadd>+ Squad</button><button type="button" class="yes" data-sqsave>Save for the crew</button></div>`;
    }
    const keepNames = () => { for (const i of root.querySelectorAll('[data-sqname]')) if (edit && edit[+i.dataset.sqname]) edit[+i.dataset.sqname].name = i.value.trim() || 'Squad'; };
    let held = 0, holdT = null;
    function lead(id) { keepNames(); const s = edit && edit.find((x) => x.who.includes(id)); if (s) { s.lead = id; redraw(); } }

    async function tap(e) {
      const b = e.target.closest('button, [data-sel]'); if (!b || b.disabled) return; const x = b.dataset; if (typing()) document.activeElement.blur(); if (held && Date.now() - held < 700) { held = 0; return; }
      if (x.do) return send(JSON.parse(x.do), { offer: 'Offered: they can accept it now.', close: 'Your beacon is closed.' }[JSON.parse(x.do).do]);
      if (x.map) return api.map(x.map);
      if (x.goto) { const p = people(last).find((o) => o.id === x.goto), w = p && W.of(p); return w && w.p && send({ do: 'goto', name: p.name, body: w.body, sys: w.sys, p: w.p }, `Directions to ${p.name} are on your screens and the overlay.`); }
      if (x.type) { type = x.type === type ? '' : x.type; max = type === 'group' ? 4 : 1; start = 0; return redraw(); }
      if (x.max) { max = Math.max(1, Math.min(40, max + +x.max)); return redraw(); }
      if (x.start) { start = +x.start; return redraw(); }
      if ('send' in x) { const i = root.querySelector('[data-new]'); if (await send({ do: 'beacon', type, max, note: i ? i.value : '', start: start ? Date.now() + start * 60e3 : 0 }, 'Sent to the crew.')) { type = ''; redraw(); } return; }
      if ('savenote' in x) { const i = root.querySelector('[data-note]'); if (await send({ do: 'note', note: i.value }, 'Saved.')) i.value = ''; return; }
      if ('edit' in x) { edit = edit ? null : ((last.party || {}).squads || []).map((s) => ({ name: s.name, lead: s.lead, who: s.who.map((w) => w.id) })); if (edit && !edit.length) edit = [{ name: 'Alpha', lead: '', who: [] }]; return redraw(); }
      if (edit) {
        keepNames();
        if ('sqadd' in x) { if (edit.length < 12) edit.push({ name: ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot'][edit.length] || 'Squad', lead: '', who: [] }); return redraw(); }
        if (x.sqdel) { edit.splice(+x.sqdel, 1); return redraw(); }
        if (x.move) { const i = edit.findIndex((s) => s.who.includes(x.move)); if (i >= 0) { edit[i].who = edit[i].who.filter((y) => y !== x.move); if (edit[i].lead === x.move) edit[i].lead = edit[i].who[0] || ''; } const n = edit[i + 1]; if (n) { n.who.push(x.move); if (!n.lead) n.lead = x.move; } return redraw(); }
        if ('sqsave' in x) { if (await send({ do: 'squads', list: edit.filter((s) => s.who.length) }, 'The crew sees the squads.')) { edit = null; redraw(); } return; }
      }
      if (x.sel) { sel = sel === x.sel ? '' : x.sel; redraw(); }
    }
    document.addEventListener('pointerdown', (e) => { const b = e.target.closest && e.target.closest('[data-move]'); clearTimeout(holdT); if (b && edit) holdT = setTimeout(() => { held = Date.now(); lead(b.dataset.move); }, 550); });
    for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, () => { clearTimeout(holdT); if (held) held = Date.now(); });
    return { draw };
  }
  return { create, stand };
})();
