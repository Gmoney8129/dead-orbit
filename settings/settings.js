// Command Console — theme, notifications, sync, crew and data settings.
Views.settings = (() => {
  const { esc, fmt, icons, primary } = UI;
  let root = null, drawnFor = ''; // who the page was drawn for: refresh()
  const MS = [[604800, 'T-7d'], [259200, 'T-3d'], [86400, 'T-24h'], [43200, 'T-12h'], [3600, 'T-1h'], [900, 'T-15m']];

  const perfNote = (v) => {
    const on = window.Perf ? Perf.level : 'high', name = on[0].toUpperCase() + on.slice(1);
    if (window.Perf && Perf.game) return 'Star Citizen is running: Low until you close it';
    return { auto: `Picks for this PC: ${name} right now`, low: 'For weak PCs: no glows, moving parts stand still, simpler 3D ships', medium: 'Fewer frames and no blur', high: 'Everything, as smooth as your screen allows' }[v];
  };
  const pctLabel = (v) => Math.round(v * 100) + '%';
  const slider = (id, label, v, min, max, step, show) =>
    `<label class="sl"><span>${label}</span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${v}"><b id="${id}-v">${show(+v)}</b></label>`;
  const tog = (id, on, label, disabled = false) =>
    `<label class="tog"><input type="checkbox" id="${id}" ${on ? 'checked' : ''} ${disabled ? 'disabled' : ''}><span class="track"><span class="knob"></span></span><span>${label}</span></label>`;

  let group = 'all'; // which themes the grid shows
  let paintShips = null;
  function render(el) {
    root = el;
    drawnFor = about();
    const p = App.S.prefs;
    const admin = App.can('sync');
    const web = App.S.boot.platform === 'web';
    const lanOk = App.S.lan.available !== false;
    root.innerHTML = `
      <div class="console">
        <div class="view-head"><div><h1>Command Console</h1><div class="sub">Systems configuration</div></div></div>
        <div class="console-grid scroll">
          ${window.StyleStudio ? StyleStudio.looksHtml(p) : ''}

          <section class="panel theme-panel" style="--i:0">
            <div class="panel-title">Theme Selection<span class="grow"></span><span class="count">${Themes.names().length} themes</span></div>
            <div class="scene-pick th-groups">${LookOptions.GROUPS.map(([k, n]) => `<button type="button" data-thgroup="${k}" class="${k === group ? 'on' : ''}">${esc(n)}</button>`).join('')}</div>
            <div class="theme-grid" data-group="${group}">${Themes.names().map((t) => { const g = Themes.get(t)[5].g; const n = LookOptions.needs('theme', t), lv = LookOptions.levelOf(App.S.me); return n > lv ? `
              <button type="button" class="theme-card locked" data-g="${g}" data-locked="${esc(t)}" data-needs="${n}" title="${esc(Themes.get(t)[0])} · ${n === 2 ? 'for Super Donors' : 'for people who donated to Dead Orbit'}">
                ${Themes.preview(t)}
                <b>${esc(t)} ${icons.lock}</b><small>${n === 2 ? 'Super Donors' : 'For people who donated'}</small>
              </button>` : `
              <label class="theme-card ${(p.theme || 'Dark') === t ? 'on' : ''} ${Themes.isDonor(t) ? 'donor' : ''}" data-g="${g}" title="${esc(Themes.get(t)[0])}">
                <input type="radio" name="theme" value="${esc(t)}" ${(p.theme || 'Dark') === t ? 'checked' : ''}>
                ${Themes.preview(t)}
                <b>${esc(t)}</b><small>${esc(Themes.get(t)[0])}</small>
              </label>`; }).join('')}${window.LookPanels ? LookPanels.themeCards(p) : ''}</div>
            ${window.StyleStudio ? StyleStudio.flowHtml(p) : ''}
            ${window.LookPanels ? LookPanels.themeExtras() : ''}
            <div class="accent-row" id="accent-row" ${LookOptions.THEMES[p.theme] && Themes.get(p.theme)[5].g === 'donor' ? 'hidden' : ''}>
              <span class="label">Accent colour</span>
              <input type="color" id="p-accent" value="${p.accent || Themes.get(p.theme)[1]}" title="Pick any colour for buttons, glows and highlights">
              <span class="accent-note" id="accent-note">${p.accent ? 'Custom colour' : 'The theme’s own colour'}</span>
              <button class="btn-ghost" id="accent-reset" ${p.accent ? '' : 'hidden'}>Use theme colour</button>
            </div>
            <div class="accent-row">
              <span class="label">Background</span>
              <div class="scene-pick sc-wrap" id="p-scene">
                ${LookOptions.SCENES.filter(([k]) => k !== 'picture' || !web).map(([k, n, d]) => { const lock = (d || 0) > LookOptions.levelOf(App.S.me); return `<button type="button" data-scene="${k}" data-needs="${d || 0}" class="${(p.scene || 'stars') === k ? 'on' : ''} ${d ? 'donor' : ''} ${lock ? 'locked' : ''}" title="${d === 2 ? 'For Super Donors' : d ? 'For people who donated' : ''}">${k === 'stars' || k === 'planet' ? `<i class="sc-ico sc-${k}"></i>` : k === 'picture' ? '<i class="sc-ico sc-pic"></i>' : ''}${lock ? '🔒 ' : ''}${LookOptions.mark(d)}${esc(n)}</button>`; }).join('')}
              </div>
              <span class="accent-note">Works with every theme</span>
            </div>
            ${window.LookPanels ? LookPanels.pictureRow(p) : ''}
          </section>

          ${window.StyleStudio ? StyleStudio.studioHtml() : ''}

          <section class="panel" style="--i:0">
            <div class="panel-title">Display & Controls</div>
            <div class="accent-row perf-row">
              <span class="label">Performance</span>
              <div class="scene-pick" id="p-perf">${[['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']].map(([v, n]) => `<button type="button" data-perf="${v}" aria-pressed="${(p.perf || 'auto') === v}" class="${(p.perf || 'auto') === v ? 'on' : ''}">${n}</button>`).join('')}</div>
              <span class="accent-note" id="p-perf-note">${perfNote(p.perf || 'auto')}</span>
            </div>
            <div class="sl-list">
              ${slider('p-scale', 'Interface size', p.scale ?? 1, 0.7, 1.4, 0.05, pctLabel)}
              ${slider('p-opacity', 'Panel darkness', p.opacity ?? 0.19, 0, 1, 0.05, pctLabel)}
              ${slider('p-stars', 'Star density', p.stars ?? 1, 0, 2, 0.1, pctLabel)}
              ${slider('p-volume', 'Sound volume', p.volume ?? 0.7, 0, 1, 0.05, pctLabel)}
            </div>
            <div class="tog-list">
              ${tog('p-easy', p.easy !== false, 'Go easy while Star Citizen runs (saves the most)')}
              ${tog('p-glow', p.glow !== false, 'Neon glow')}
              ${tog('p-motion', p.motion !== false, 'Animations (off uses the least CPU)')}
              ${tog('p-sound', p.sound !== false, 'Console sound cues')}
              ${tog('p-ship', p.shipCursor !== false, 'Starship cursor (fires lasers when you click)')}
              ${tog('p-foes', p.enemies !== false, `Enemy ships to shoot down: click for lasers, right-click for a lock-on missile (${(window.ShipCursor && ShipCursor.kills) || 0} kills so far)`)}
              ${tog('p-clock', !!p.clock24, '24-hour clock (13:00 instead of 1:00 PM)')}
            </div>
            ${window.ShipCursor && ShipCursor.models ? `<div class="label ship-pick-h">Starship <small>the ship your cursor flies</small></div>
            <div class="ship-grid">${ShipCursor.models.map((s) => (s.donor > LookOptions.levelOf(App.S.me) ? `
              <button type="button" class="ship-card locked" data-shiplocked="${esc(s.name)}" data-needs="${s.donor}" title="${s.donor === 2 ? 'For Super Donors' : s.donor ? 'For people who donated' : ''}">
                <canvas data-shipprev="${s.id}"></canvas><b>${esc(s.name)} ${icons.lock}</b><small>${esc(s.note)}</small></button>` : `
              <label class="ship-card ${(p.shipModel || 'fighter') === s.id ? 'on' : ''} ${s.donor ? 'donor' : ''}" title="${esc(s.note)}">
                <input type="radio" name="shipmodel" value="${s.id}" ${(p.shipModel || 'fighter') === s.id ? 'checked' : ''}>
                <canvas data-shipprev="${s.id}"></canvas><b>${esc(s.name)}</b><small>${esc(s.note)}</small></label>`)).join('')}</div>` : ''}
            ${window.LookPanels ? LookPanels.shipHtml(p) : ''}
            <button class="btn-ghost" id="disp-reset" style="margin-top:14px">Reset display to defaults</button>
          </section>

          ${window.LookPanels ? LookPanels.fontSoundPanel(p) : ''}

          ${web ? '' : GameLink.html()}
          ${!web && ['win32', 'linux'].includes(App.S.boot.platform) && window.OverlayLook ? OverlayLook.html() : ''}

          ${web ? '' : GameFolder.html()}

          <section class="panel" style="--i:1">
            <div class="panel-title">Tab Bar</div>
            <p class="hint">Drag the tabs along the top bar to put them in any order. Untick a tab to hide it; everything stays on the left rail.</p>
            <div class="field"><span class="label">Open on start</span><div id="p-start"></div></div>
            <div class="tab-list" id="tab-list"></div>
            <button class="btn-ghost" id="tabs-reset">Reset order and show all</button>
            ${window.QuickBar ? `<div class="label" style="margin-top:16px">Quick actions bar <small>up to 6 buttons in the top bar, in the order you pick them</small></div>
            <div class="mn-chips qb-pick">${Object.entries(QuickBar.ACTIONS).filter(([, a]) => !(a[3] && web)).map(([id, a]) => { const i = (p.quick || []).indexOf(id); return `<button type="button" class="mn-chip ${i >= 0 ? 'on' : ''}" data-qbpick="${id}" title="${esc(a[2])}">${i >= 0 ? `<b>${i + 1}</b> ` : ''}${a[1]} ${esc(a[0])}</button>`; }).join('')}</div>` : ''}
          </section>

          ${web ? '' : `<section class="panel" style="--i:1">
            <div class="panel-title">In-game Helper<span class="grow"></span><span class="count" id="hp-state"></span></div>
            <p class="hint">A small window with the AI and search that pops up over your game with a hotkey, then hides again. It is only a window of this app: it never reads or touches the game, so Easy Anti-Cheat has nothing to object to. Set the game to <b>Borderless</b> or <b>Windowed</b>; nothing can show over exclusive full screen.</p>
            ${tog('hp-on', p.helper !== false, 'Hotkey on')}
            <div class="field" style="margin-top:12px"><span class="label">Hotkey</span><div id="hp-key"></div></div>
            <div class="sl-list">${slider('hp-op', 'Window opacity', p.helperOpacity ?? 1, 0.35, 1, 0.05, pctLabel)}</div>
            <div class="tog-list">${tog('hp-auto', p.helperAutoHide !== false, 'Hide when I click back into the game')}${tog('hp-soft', false, 'Draw without the graphics card')}</div>
            <p class="hint">Helper shows up black? Keep opacity at 100%, or turn on <b>Draw without the graphics card</b> and restart Dead Orbit.</p>
            <div class="console-actions">
              <button class="btn-secondary" id="hp-show">Show it now</button>
              <button class="btn-ghost" id="hp-reset">Reset position</button>
            </div>
          </section>`}

          ${web ? '' : `<section class="panel" style="--i:1">
            <div class="panel-title">Discord Bot<span class="grow"></span><span class="count" id="dc-state"></span></div>
            <p class="hint">Let people in your Discord server ask the Dead Orbit AI with <b>/ask</b>, by mentioning the bot, or in a DM. It answers game questions only (ships, trade, mining, crafting, parts, Wikelo): your crew's missions, members, requests and fleet are never shared. It answers while Dead Orbit is open on this PC.</p>
            <details class="dc-how"><summary>How to make the bot (about 3 minutes)</summary><ol>
              <li>Open the <b>Discord Developer Portal</b> (button below), click <b>New Application</b> and name it, e.g. Dead Orbit.</li>
              <li>On the <b>Bot</b> page click <b>Reset Token</b>, then <b>Copy</b>, and paste it below. Keep it secret: anyone with it can run your bot.</li>
              <li>Turn <b>Bot on</b>, then click <b>Invite to a server</b> and pick your server. No special intents need switching on.</li>
            </ol></details>
            <div class="dc-token-row">
              <input class="holo" id="dc-token" type="password" autocomplete="off" spellcheck="false" placeholder="Paste the bot token">
              <button class="btn-secondary" id="dc-save">Save token</button>
            </div>
            ${tog('dc-on', false, 'Bot on')}
            <p class="hint" id="dc-info"></p>
            <div class="console-actions">
              <button class="btn-secondary" id="dc-invite" disabled>Invite to a server</button>
              <button class="btn-ghost" id="dc-portal">Open Developer Portal</button>
              <button class="btn-ghost" id="dc-clear" hidden>Remove token</button>
            </div>
          </section>`}

          <section class="panel" style="--i:1">
            <div class="panel-title">Notifications</div>
            <div class="tog-list">
              ${tog('n-on', p.notifications.enabled, 'T-minus alerts on')}
              ${tog('n-desk', p.notifications.desktop, web ? 'Phone notifications too' : 'Desktop notifications too')}
            </div>
            <div class="field" style="margin-top:14px"><span class="label">Default alerts for new missions</span>
              <div class="ms-row">${MS.map(([s, l]) => `<label class="chk"><input type="checkbox" value="${s}" ${p.notifications.milestones.includes(s) ? 'checked' : ''}><span class="box"><svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3L13 4.5"/></svg></span>${l}</label>`).join('')}</div>
            </div>
            <button class="btn-secondary" id="n-test">${'Send test alert'}</button>
          </section>

          ${lanOk ? `<section class="panel" style="--i:2">
            <div class="panel-title">LAN Sync<span class="grow"></span><span class="count" id="lan-state"></span></div>
            <p class="hint">Copies of Dead Orbit on the same network that share a crew passcode find each other and keep missions, supplies and crew in step. Traffic is encrypted with the passcode.</p>
            ${tog('lan-on', App.S.lan.enabled, 'Peer-to-peer sync on this network', !admin)}
            <div class="row" style="margin-top:14px">
              <div class="field"><label>Crew passcode</label><input class="holo" type="password" id="lan-pass" placeholder="${App.S.lan.hasPasscode ? '•••••• (set)' : 'At least 4 characters'}" ${admin ? '' : 'disabled'}></div>
            </div>
            <div class="console-actions">
              <button class="btn-secondary" id="lan-save" ${admin ? '' : 'disabled'}>Apply</button>
              <button class="btn-secondary" id="lan-sync">${'Sync now'}</button>
            </div>
            <div class="peer-list" id="lan-peers"></div>
          </section>` : ''}

          <section class="panel" style="--i:3">
            <div class="panel-title">Internet Crew Link<span class="grow"></span><span class="count" id="cloud-state"></span></div>
            <div id="cl-body"></div>
          </section>

          <section class="panel" style="--i:4">
            <div class="panel-title">Your Name & Callsign<span class="grow"></span><span class="count" id="pf-state"></span></div>
            <p class="hint">What the crew sees in Comms, the roster and missions. You can change them once every 24 hours.</p>
            <div class="pf-fields">
              <label class="field"><span class="label">Name</span><input class="holo" id="pf-name" maxlength="60" value="${esc(App.S.me.name)}"></label>
              <label class="field"><span class="label">Callsign</span><input class="holo" id="pf-call" maxlength="16" placeholder="Optional" value="${esc(App.S.me.callsign || '')}"></label>
            </div>
            <div class="console-actions"><button class="btn-secondary" id="pf-save">Save name</button><span class="hint pf-note" id="pf-note"></span></div>
          </section>

          ${window.ProfilePanel ? ProfilePanel.html() : ''}

          <section class="panel" style="--i:4">
            <div class="panel-title">Rank & Permissions</div>
            <div class="me-row"><span class="avatar">${esc(UI.initials(App.S.me.name))}</span><div><b>${esc(App.S.me.name)}</b>${UI.rankBadge(App.S.me.role)}</div></div>
            <p class="hint"><span id="crew-n">${App.S.users.length}</span> crew on the roster. Generals and Administrators assign ranks and grant or remove permissions from the Crew Roster.</p>
            <button class="btn-secondary" data-go="crew">Open Crew Roster</button>
          </section>

          <section class="panel" style="--i:5">
            <div class="panel-title">Dead Orbit Discord</div>
            <p class="hint">Join the Dead Orbit server: <b>${esc(App.DISCORD_URL.replace('https://', ''))}</b></p>
            <div class="console-actions"><button class="btn-secondary" id="discord-join">Join the Discord</button></div>
          </section>

          <section class="panel" style="--i:5">
            <div class="panel-title">Support Dead Orbit</div>
            <p class="hint">Dead Orbit is free. If you want to chip in, donations go through PayPal, in your browser: <b>${esc(App.DONATE_URL.replace('https://www.', ''))}</b></p>
            <p class="hint">${App.S.me.superDonor ? 'You are a <b>Super Donor</b>. <b>Thank you!</b> Look for the ♥ and the ★ in Settings:' : App.S.me.rainbow ? 'You have all the donor extras. <b>Thank you!</b> Look for the ♥ in Settings:' : 'People who donate get these extras. Tell an Administrator after you donate, and they turn them on for you:'}</p>
            <ul class="donor-list">
              <li><b>${Themes.DONORS.length - LookOptions.SUPER_THEMES.length} themes</b>, many that move or shine: Phoenix, Holo Prism, Galaxy Core, Platinum, Donor Gold, Rainbow RGB… and <b>My Flow</b>, your own moving colours</li>
              <li><b>${LookOptions.SCENES.filter((s) => s[2] === 1).length} backgrounds:</b> Black hole, Aurora, Neon horizon, Wormhole, Supernova, Phoenix nebula, Golden world…</li>
              <li><b>Starships:</b> Sabre Firebird, Mauler, Inferno, Idris-P and the Odin battlecruiser, each with a special weapon on middle-click. <b>F8A Lightnings</b> fly with the Odin, Vanduul <b>Stingers</b> with the Mauler, and <b>orbs</b> can circle any ship</li>
              <li><b>Effects:</b> gold and rainbow trails, lightning and comet lasers, black hole explosions, gold coins or confetti on every click, flowing panel borders</li>
              <li><b>Profile card:</b> moving name colours, foil banners, gold and fire frames, and a title of your own</li>
            </ul>
            <div class="label super-h">★ Super Donors get all of that, and</div>
            <ul class="donor-list">
              <li><b>The Javelin and the Bengal</b> to fly: a siege torpedo on one, a main gun on the other</li>
              <li><b>F8A Lightnings</b> that fly and shoot with those two as well, and a <b>squad of six</b> for any ship with an escort</li>
              <li><b>Fleet battle</b> background, the <b>Fleet Admiral</b> and <b>Singularity</b> themes, two ready-made looks</li>
              <li><b>White gold</b> lasers, <b>Torpedo hit</b> explosions, Fleet Admiral ship paint</li>
              <li><b>Fleet Admiral</b> banner, frame and name colour, and the Super Donor badge ♛</li>
            </ul>
            <div class="console-actions"><button class="btn-secondary" id="donate">Donate with PayPal</button></div>
          </section>

          <section class="panel" style="--i:5">
            <div class="panel-title">Data Vault</div>
            <div class="vault">
              <div><span class="label">Storage</span><div>SQLite, ${App.S.boot.storage.encrypted === 'web' ? 'AES-256 encrypted, kept in this app on this device' : App.S.boot.storage.encrypted === true ? 'AES-256 encrypted with a key held by the system keystore' : 'encrypted (no system keystore available: key stored beside the data)'}</div></div>
              <div><span class="label">Location</span><div class="mono">${esc(App.S.boot.storage.dir)}</div></div>
              <div><span class="label">Version</span><div>Dead Orbit ${esc(App.S.boot.version)}${App.S.boot.edition ? ' · <b>' + esc(App.S.boot.edition) + '</b>' : ''}</div></div>
            </div>
            <p class="hint">Dead Orbit is an unofficial Star Citizen fan app, not affiliated with the Cloud Imperium group of companies. Star Citizen ship art belongs to Cloud Imperium; pictures made by fans are credited under each one.</p>
            ${web ? '' : '<button class="btn-secondary" id="open-data">Open data folder</button>'}
            ${web ? '' : `<div class="upd-box">
              <span class="label">Updates</span>
              <div id="upd-status" class="hint">Checking…</div>
              ${tog('upd-auto', true, 'Update automatically')}
              <div class="console-actions"><button class="btn-secondary" id="upd-check">Check for updates</button><button class="btn-secondary" id="upd-restart" hidden>Restart now</button></div>
            </div>`}
          </section>
        </div>
      </div>`;

    const savePrefs = async (patch) => {
      try {
        App.S.prefs = await App.call('prefs.set', patch);
        App.applyPrefs();
      } catch {}
    };
    // Theme cards, accent colour
    UI.$$('input[name="theme"]', root).forEach((r) => r.addEventListener('change', async () => {
      UI.$$('.theme-card', root).forEach((c) => c.classList.toggle('on', c.contains(r)));
      const { shuffle, ...st } = App.S.prefs.style || {}; // picking one stops the theme changing by itself
      await savePrefs({ theme: r.value, ...(shuffle ? { style: st } : {}) });
      if (r.value === 'My Flow' || root.querySelector('#flow-box')) return render(root); // its colours show under the themes
      root.querySelector('#accent-row').hidden = !!LookOptions.THEMES[App.S.prefs.theme] && Themes.get(App.S.prefs.theme)[5].g === 'donor'; // moving and metal themes keep their own colours
      if (!App.S.prefs.accent) root.querySelector('#p-accent').value = Themes.get(r.value)[1];
      FX.sound('confirm');
    }));
    UI.$$('[data-locked]', root).forEach((locked) => locked.addEventListener('click', () => {
      StyleStudio.say(locked.dataset.locked, +locked.dataset.needs);
      root.querySelector('#donate').closest('.panel').scrollIntoView({ block: 'center', behavior: 'smooth' });
    }));
    const accent = root.querySelector('#p-accent');
    const paintAccent = () => {
      root.querySelector('#accent-note').textContent = App.S.prefs.accent ? 'Custom colour' : 'The theme’s own colour';
      root.querySelector('#accent-reset').hidden = !App.S.prefs.accent;
    };
    // Live while picking, saved when the picker closes.
    accent.addEventListener('input', () => Themes.apply(App.themeNow(), { accent: accent.value, opacity: App.S.prefs.opacity ?? null }));
    accent.addEventListener('change', async () => { await savePrefs({ accent: accent.value }); paintAccent(); });
    root.querySelector('#accent-reset').addEventListener('click', async () => {
      await savePrefs({ accent: '' });
      accent.value = Themes.get(App.S.prefs.theme)[1];
      paintAccent();
    });

    UI.$$('#p-scene [data-scene]', root).forEach((b) => b.addEventListener('click', async () => {
      if (b.classList.contains('locked')) return StyleStudio.say('That background', +b.dataset.needs);
      UI.$$('#p-scene [data-scene]', root).forEach((x) => x.classList.toggle('on', x === b));
      const bgp = root.querySelector('#bgp');
      if (bgp) bgp.hidden = b.dataset.scene !== 'picture';
      // My picture with none picked yet: pick one first
      if (b.dataset.scene === 'picture' && !(await App.call('app.background').catch(() => null))) { root.querySelector('[data-bgpick]').click(); return; }
      await savePrefs({ scene: b.dataset.scene });
      FX.sound('confirm');
    }));

    // Sliders: preview while dragging, save on release.
    const live = {
      'p-opacity': (v) => Themes.apply(App.themeNow(), { accent: App.S.prefs.accent || '', opacity: v }),
      'p-stars': (v) => FX.setStars(v),
      'p-volume': (v) => { FX.setVolume(v); FX.sound('click'); },
    };
    const key = { 'p-scale': 'scale', 'p-opacity': 'opacity', 'p-stars': 'stars', 'p-volume': 'volume' };
    for (const id of Object.keys(key)) {
      const el = root.querySelector('#' + id);
      el.addEventListener('input', () => {
        root.querySelector(`#${id}-v`).textContent = pctLabel(+el.value);
        if (live[id]) live[id](+el.value);
      });
      el.addEventListener('change', () => savePrefs({ [key[id]]: +el.value }));
    }
    root.querySelectorAll('[data-perf]').forEach((b) => b.addEventListener('click', async () => {
      await savePrefs({ perf: b.dataset.perf });
      root.querySelectorAll('[data-perf]').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
      root.querySelector('#p-perf-note').textContent = perfNote(b.dataset.perf);
    }));
    root.querySelector('#p-easy').addEventListener('change', async (e) => { await savePrefs({ easy: e.target.checked }); const n = root.querySelector('#p-perf-note'); if (n) n.textContent = perfNote(App.S.prefs.perf || 'auto'); });
    root.querySelector('#p-glow').addEventListener('change', (e) => savePrefs({ glow: e.target.checked }));
    root.querySelector('#disp-reset').addEventListener('click', async () => {
      await savePrefs({ scale: 1, opacity: null, stars: 1, volume: 0.7, glow: true, accent: '', perf: 'auto' });
      render(root);
    });
    paintTabList();
    root.querySelector('#p-motion').addEventListener('change', (e) => savePrefs({ motion: e.target.checked }));
    root.querySelector('#p-sound').addEventListener('change', (e) => savePrefs({ sound: e.target.checked }));
    root.querySelector('#p-ship').addEventListener('change', (e) => savePrefs({ shipCursor: e.target.checked }));
    // Starship picker: a picture of each ship; some are for donors, two for Super Donors.
    const drawShips = () => UI.$$('[data-shipprev]', root).forEach((cv) => requestAnimationFrame(() => cv.isConnected && ShipCursor.preview(cv, cv.dataset.shipprev)));
    drawShips();
    removeEventListener('ship-hull', paintShips); paintShips = drawShips; addEventListener('ship-hull', paintShips); // a real ship was read from the game files
    UI.$$('input[name="shipmodel"]', root).forEach((r) => r.addEventListener('change', async () => {
      UI.$$('.ship-card', root).forEach((c) => c.classList.toggle('on', c.contains(r)));
      await savePrefs({ shipModel: r.value, ...(App.S.prefs.shipCursor === false ? { shipCursor: true } : {}) });
      if (App.S.prefs.shipCursor !== false) root.querySelector('#p-ship').checked = true;
      FX.sound('confirm');
    }));
    UI.$$('[data-shiplocked]', root).forEach((b) => b.addEventListener('click', () => {
      StyleStudio.say(`The ${b.dataset.shiplocked}`, +b.dataset.needs);
      root.querySelector('#donate').closest('.panel').scrollIntoView({ block: 'center', behavior: 'smooth' });
    }));
    root.querySelector('#p-foes').addEventListener('change', (e) => savePrefs({ enemies: e.target.checked }));
    root.querySelector('#p-clock').addEventListener('change', async (e) => {
      await savePrefs({ clock24: e.target.checked });
      UI.toast('Clock set', e.target.checked ? '24-hour: 13:00' : '12-hour: 1:00 PM');
    });
    if (!web) { wireHelper(savePrefs); wireDiscord(); }
    if (window.OverlayLook) OverlayLook.wire(root);
    GameFolder.wire(root);
    if (!web) GameLink.wire(root);
    // App.go('settings', { panel: 'gamelink' }): straight to that panel, once
    const want = App.S.params && App.S.params.panel && root.querySelector('#' + CSS.escape(App.S.params.panel));
    if (want) { App.S.params = {}; for (const ms of [60, 400]) setTimeout(() => want.isConnected && want.scrollIntoView({ block: 'start' }), ms); } // again once the panels above have loaded
    if (window.LookPanels) LookPanels.wire(root, savePrefs);
    if (window.StyleStudio) StyleStudio.wire(root, savePrefs);
    UI.$$('[data-thgroup]', root).forEach((b) => b.addEventListener('click', () => { group = b.dataset.thgroup; root.querySelector('.theme-grid').dataset.group = group; UI.$$('[data-thgroup]', root).forEach((x) => x.classList.toggle('on', x === b)); }));
    if (window.ProfilePanel) ProfilePanel.wire(root);
    UI.$$('[data-qbpick]', root).forEach((b) => b.addEventListener('click', async () => {
      const id = b.dataset.qbpick, cur = App.S.prefs.quick || [];
      if (!cur.includes(id) && cur.length >= 6) return UI.toast('Quick actions', 'Up to 6 buttons: take one off first.', 'info');
      await savePrefs({ quick: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] });
      render(root);
    }));
    wireProfile();
    root.querySelector('#n-on').addEventListener('change', (e) => savePrefs({ notifications: { enabled: e.target.checked } }));
    root.querySelector('#n-desk').addEventListener('change', async (e) => {
      // Phones/browsers only show notifications after the person allows them.
      if (web && e.target.checked && 'Notification' in window && Notification.permission !== 'granted') {
        const ok = await Notification.requestPermission().catch(() => 'denied');
        if (ok !== 'granted') {
          e.target.checked = false;
          return UI.toast('Notifications blocked', 'Allow notifications for Dead Orbit in your phone or browser settings. On iPhone, add it to the Home Screen first.', 'error');
        }
      }
      savePrefs({ notifications: { desktop: e.target.checked } });
    });
    UI.$$('.ms-row input', root).forEach((c) => c.addEventListener('change', () => {
      const ms = UI.$$('.ms-row input:checked', root).map((i) => Number(i.value));
      if (!ms.length) { c.checked = true; return UI.toast('Keep at least one alert', '', 'error'); }
      savePrefs({ notifications: { milestones: ms } });
    }));
    root.querySelector('#n-test').addEventListener('click', () => App.call('app.testAlert').catch(() => {}));
    root.querySelector('#discord-join').addEventListener('click', App.openDiscord);
    root.querySelector('#donate').addEventListener('click', App.openDonate);
    if (!web) root.querySelector('#open-data').addEventListener('click', () => App.call('app.openDataFolder').catch(() => {}));
    if (!web) {
      App.call('update.status').then(paintUpdate).catch(() => {});
      root.querySelector('#upd-auto').addEventListener('change', (e) => App.call('update.setAuto', e.target.checked).catch(() => {}));
      root.querySelector('#upd-check').addEventListener('click', async (e) => {
        e.target.disabled = true;
        try { paintUpdate(await App.call('update.check')); } catch {} finally { e.target.disabled = false; }
      });
      root.querySelector('#upd-restart').addEventListener('click', () => App.call('update.restart').catch(() => {}));
    }

    // LAN (desktop only)
    if (lanOk) {
    const lanApply = async () => {
      const pass = root.querySelector('#lan-pass');
      try {
        App.S.lan = await App.call('lan.configure', { enabled: root.querySelector('#lan-on').checked, passcode: pass.value });
        pass.value = '';
        pass.placeholder = App.S.lan.hasPasscode ? '•••••• (set)' : 'At least 4 characters';
        UI.toast('LAN sync', App.S.lan.running ? `Listening on port ${App.S.lan.port}` : 'Off');
        App.paintBadge();
        onSync();
      } catch {
        root.querySelector('#lan-on').checked = App.S.lan.enabled;
        UI.shake(pass);
      }
    };
    root.querySelector('#lan-on').addEventListener('change', lanApply);
    root.querySelector('#lan-save').addEventListener('click', lanApply);
    root.querySelector('#lan-sync').addEventListener('click', async () => {
      try {
        const r = await App.call('lan.syncNow');
        UI.toast('LAN sync complete', r.peers ? `${r.peers} peer${r.peers === 1 ? '' : 's'}, ${r.changed} change${r.changed === 1 ? '' : 's'} received${r.errors.length ? ' · ' + r.errors[0] : ''}` : 'No peers found yet', r.errors.length ? 'error' : 'info');
      } catch {}
    });
    }

    paintCloud();
    onSync();
  }

  // In-game Helper panel. The keys match HELPER_KEYS in src/core/api.js.
  const HELPER_KEYS = [['Control+Shift+Space', 'Ctrl + Shift + Space'], ['Alt+Shift+Space', 'Alt + Shift + Space'], ['Control+Shift+H', 'Ctrl + Shift + H'],
    ['Alt+Shift+D', 'Alt + Shift + D'], ['Control+Shift+F1', 'Ctrl + Shift + F1'], ['Capslock', 'Caps Lock'], ['Shift+Capslock', 'Shift + Caps Lock']];
  async function paintHelper() {
    const el = root && root.querySelector('#hp-state');
    if (!el) return;
    let s = null;
    try { s = await App.call('helper.status'); } catch {}
    if (!s || !s.available) { el.textContent = ''; return; }
    const label = (HELPER_KEYS.find(([k]) => k === s.key) || [0, s.key])[1];
    el.textContent = !s.on ? 'Off' : s.registered ? `Ready · ${label}` : 'Key unavailable';
    el.classList.toggle('bad', s.on && !s.registered);
    if (s.on && s.error) el.title = s.error; else el.removeAttribute('title');
  }
  // Your name and callsign: once every 24 hours (the core checks it too).
  const waitText = (ms) => { const m = Math.max(1, Math.ceil(ms / 60000)), h = Math.floor(m / 60); return h ? (m % 60 ? `${h} h ${m % 60} min` : `${h} h`) : `${m} min`; };
  let pfTimer = null;
  function paintProfile() {
    const name = root && root.querySelector('#pf-name');
    if (!name || !name.isConnected) { clearInterval(pfTimer); pfTimer = null; return; }
    const me = App.S.me, wait = (me.nextRenameAt || 0) - Date.now();
    const call = root.querySelector('#pf-call'), save = root.querySelector('#pf-save');
    const locked = wait > 0;
    name.disabled = call.disabled = save.disabled = locked;
    const changed = name.value.trim() !== me.name || call.value.trim() !== (me.callsign || '');
    if (!locked) save.disabled = !changed || !name.value.trim();
    root.querySelector('#pf-state').textContent = locked ? 'Locked' : 'Can change';
    root.querySelector('#pf-note').textContent = locked ? `Next change in ${waitText(wait)}` : changed ? 'Saving starts a 24-hour wait.' : '';
  }
  function wireProfile() {
    const name = root.querySelector('#pf-name'), call = root.querySelector('#pf-call');
    name.addEventListener('input', paintProfile);
    call.addEventListener('input', paintProfile);
    root.querySelector('#pf-save').addEventListener('click', async () => {
      if (!name.value.trim()) { name.classList.add('error'); UI.shake(name); return; }
      const ok = await UI.confirm({ title: 'Change your name?', text: `The crew will see you as ${name.value.trim()}${call.value.trim() ? ' · ' + call.value.trim() : ''}. You can't change it again for 24 hours.`, ok: 'Change it' }).catch(() => true);
      if (!ok) return;
      try {
        const u = await App.call('users.update', App.S.me.id, { name: name.value, callsign: call.value });
        App.S.me = { ...App.S.me, ...u };
        App.paintBadge();
        UI.toast('Name changed', `The crew now sees ${u.name}${u.callsign ? ' · ' + u.callsign : ''}. Next change in 24 hours.`);
      } catch {} // App.call shows why
      paintProfile();
    });
    paintProfile();
    clearInterval(pfTimer);
    pfTimer = setInterval(paintProfile, 30000);
  }

  function wireHelper(savePrefs) {
    const p = App.S.prefs;
    const save = async (patch) => { await savePrefs(patch); paintHelper(); };
    root.querySelector('#hp-on').addEventListener('change', (e) => save({ helper: e.target.checked }));
    root.querySelector('#hp-auto').addEventListener('change', (e) => save({ helperAutoHide: e.target.checked }));
    const soft = root.querySelector('#hp-soft');
    App.call('helper.softDraw').then((on) => { soft.checked = !!on; }).catch(() => {});
    soft.addEventListener('change', async () => {
      await App.call('helper.softDraw', soft.checked).catch(() => {});
      UI.toast('Restart Dead Orbit', soft.checked ? 'It draws without the graphics card after a restart.' : 'It uses the graphics card again after a restart.');
    });
    UI.holoSelect(root.querySelector('#hp-key'), {
      options: HELPER_KEYS.map(([value, label]) => ({ value, label })),
      value: p.helperKey || HELPER_KEYS[0][0],
      onChange: async (v) => {
        await save({ helperKey: v });
        const s = await App.call('helper.status').catch(() => null);
        if (s && s.on && !s.registered) UI.toast('Hotkey taken', s.error || 'Another program uses that key. Pick a different one.', 'error');
      },
    });
    const op = root.querySelector('#hp-op');
    op.addEventListener('input', () => { root.querySelector('#hp-op-v').textContent = pctLabel(+op.value); });
    op.addEventListener('change', () => save({ helperOpacity: +op.value }));
    root.querySelector('#hp-show').addEventListener('click', () => App.call('helper.toggle').catch(() => {}));
    root.querySelector('#hp-reset').addEventListener('click', async () => {
      await App.call('helper.resetPosition').catch(() => {});
      UI.toast('Helper moved', 'It opens at the top right of your screen again.');
    });
    paintHelper();
  }

  // Discord Bot panel: the token goes to the main process and is never read back.
  function paintDiscord(st) {
    const el = root && root.querySelector('#dc-state');
    if (!el || !el.isConnected || !st || !st.available) return;
    const label = { off: 'Off', connecting: 'Connecting…', online: 'Online', error: 'Problem' }[st.state] || st.state;
    el.textContent = label;
    el.classList.toggle('bad', st.state === 'error');
    const on = root.querySelector('#dc-on');
    on.checked = !!st.on;
    on.disabled = !st.hasToken;
    const tok = root.querySelector('#dc-token');
    tok.placeholder = st.hasToken ? 'Token saved (paste a new one to replace it)' : 'Paste the bot token';
    root.querySelector('#dc-clear').hidden = !st.hasToken;
    const inv = root.querySelector('#dc-invite');
    inv.disabled = !st.invite;
    inv.dataset.url = st.invite || '';
    root.querySelector('#dc-info').textContent = st.state === 'error' ? st.error
      : st.state === 'online' ? `Online as ${st.user} in ${st.servers} server${st.servers === 1 ? '' : 's'}${st.answered ? ` · ${st.answered} question${st.answered === 1 ? '' : 's'} answered` : ''}.${st.servers ? '' : ' Click Invite to a server to add it to one.'}`
      : st.state === 'connecting' ? 'Connecting to Discord…'
      : st.hasToken ? 'Token saved. Turn the bot on to start answering.' : 'Paste your bot token to start.';
  }
  async function refreshDiscord() { paintDiscord(await App.call('discord.status').catch(() => null)); }
  let dcListening = false;
  function wireDiscord() {
    if (!dcListening && window.orbit && window.orbit.on) { dcListening = true; window.orbit.on('discord', () => refreshDiscord()); }
    const tok = root.querySelector('#dc-token');
    const saveTok = async () => {
      const v = tok.value.trim();
      if (!v) { UI.shake(tok); return; }
      try {
        paintDiscord(await App.call('discord.setToken', v));
        tok.value = '';
        UI.toast('Token saved', 'Kept encrypted on this PC. Turn the bot on to start.');
      } catch (e) { UI.toast('Not saved', e.message, 'error'); }
    };
    root.querySelector('#dc-save').addEventListener('click', saveTok);
    tok.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveTok(); });
    root.querySelector('#dc-on').addEventListener('change', async (e) => {
      try { paintDiscord(await App.call('discord.setOn', e.target.checked)); } catch (err) { UI.toast('Discord bot', err.message, 'error'); refreshDiscord(); }
    });
    root.querySelector('#dc-clear').addEventListener('click', async () => {
      const ok = await UI.confirm({ title: 'Remove the bot token?', text: 'The bot goes offline and the token is deleted from this PC. You can paste it again later.', ok: 'Remove' }).catch(() => true);
      if (ok) paintDiscord(await App.call('discord.clearToken').catch(() => null));
    });
    root.querySelector('#dc-invite').addEventListener('click', (e) => { const u = e.currentTarget.dataset.url; if (u) App.call('app.openUrl', u).catch(() => {}); });
    root.querySelector('#dc-portal').addEventListener('click', () => App.call('app.openUrl', 'https://discord.com/developers/applications').catch(() => {}));
    refreshDiscord();
  }

  // The Tab Bar panel: show/hide per tab and the start tab. The order comes from dragging in the top bar.
  async function saveTabs(patch) {
    try { App.S.prefs = await App.call('prefs.set', patch); } catch { return; }
    App.paintTabs();
    paintTabList();
  }
  function paintTabList() {
    const box = root && root.querySelector('#tab-list');
    if (!box) return;
    const p = App.S.prefs, hidden = new Set(p.hiddenTabs || []), label = Object.fromEntries(App.TABS);
    box.innerHTML = App.tabOrder().map((id, k) => `
      <label class="chk tab-row ${hidden.has(id) && id !== 'settings' ? 'hid' : ''}"><input type="checkbox" data-tab="${id}" ${!hidden.has(id) || id === 'settings' ? 'checked' : ''} ${id === 'settings' ? 'disabled title="Settings always stays, so you can undo this"' : ''}>
        <span class="box"><svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3L13 4.5"/></svg></span><em>${k + 1}</em>${esc(label[id])}</label>`).join('');
    UI.$$('input[data-tab]', box).forEach((c) => c.addEventListener('change', () => {
      const h = new Set(App.S.prefs.hiddenTabs || []);
      if (c.checked) h.delete(c.dataset.tab); else h.add(c.dataset.tab);
      saveTabs({ hiddenTabs: [...h] });
    }));
    const views = App.TABS.filter(([id]) => !hidden.has(id) || id === 'settings');
    UI.holoSelect(root.querySelector('#p-start'), {
      options: views.map(([value, l]) => ({ value, label: l })),
      value: p.startTab && views.some(([id]) => id === p.startTab) ? p.startTab : 'dashboard',
      onChange: (v) => saveTabs({ startTab: v }),
    });
    root.querySelector('#tabs-reset').onclick = () => saveTabs({ tabOrder: [], hiddenTabs: [] });
  }
  // A tab was dragged in the top bar while Settings is open.
  const onPrefs = () => paintTabList();

  // Settings → Data Vault → Updates (desktop): what the auto updater is doing.
  function paintUpdate(u) {
    const el = root && root.querySelector('#upd-status');
    if (!el || !u) return;
    if (typeof u.auto === 'boolean') root.querySelector('#upd-auto').checked = u.auto;
    const v = esc(u.latest || '');
    el.innerHTML = {
      idle: 'Checks for a new version a minute after Dead Orbit starts, then every 6 hours.',
      checking: 'Checking GitHub for a new version…',
      latest: `You have the newest version (${esc(u.current || '')}).`,
      downloading: `Downloading Dead Orbit ${v}… ${u.progress || 0}%`,
      ready: `Dead Orbit ${v} is downloaded. Restart now, or it updates the next time you close Dead Orbit.`,
      available: `Dead Orbit ${v} is out. ${u.canInstall ? 'Press Check for updates to download it.' : 'Download it from the Releases page (this copy can’t update itself).'}`,
      error: `Couldn’t check for updates: ${esc(u.error || 'unknown error')}`,
      off: 'Updates are not available here.',
    }[u.state] || '';
    root.querySelector('#upd-restart').hidden = u.state !== 'ready';
  }

  // Live sync status (peers, cloud sign-in).
  function onSync() {
    if (!root || !root.isConnected) return;
    const lan = App.S.lan;
    if (root.querySelector('#lan-state')) {
    root.querySelector('#lan-state').textContent = lan.running ? `online · port ${lan.port || '—'}` : 'offline';
    const peers = lan.peers || [];
    root.querySelector('#lan-peers').innerHTML = lan.blocked
      ? `<div class="peer-wait">${esc(lan.blocked)}</div>`
      : lan.running
      ? (peers.length ? peers.map((p) => `<div class="peer"><span class="sync-dot on"></span><b>${esc(p.name)}</b><span>${esc(p.address)}:${p.port}</span><small>${p.lastSync ? 'synced ' + fmt.time(p.lastSync) : 'found'}</small></div>`).join('')
        : '<div class="peer-wait"><span class="sync-dot on"></span>Scanning for crew on this network…</div>')
      : '';
    }
    const c = App.S.cloud;
    root.querySelector('#cloud-state').textContent = c.member ? (c.signedIn ? 'linked' : 'signed out') : 'not set up';
    // Only redraw the panel when its mode changes, so typing isn't wiped by status pings.
    const mode = c.member ? (c.signedIn ? 'linked' : 'signin') : 'setup';
    const body = root.querySelector('#cl-body');
    if (body.dataset.mode !== mode) paintCloud();
    else if (mode === 'linked') paintLinked();
  }

  // The Supabase setup SQL on the clipboard, for the project's SQL Editor (the docs
  // folder is not inside the exe, so the app carries its own copy).
  async function copySetupSql() {
    const sql = await App.call('cloud.schemaSql').catch(() => null);
    if (!sql) return;
    try {
      await navigator.clipboard.writeText(sql);
      UI.toast('Setup SQL copied', /dorb_link_owner\('/.test(sql) ? 'In Supabase open SQL Editor → New query, paste it and click Run. Its last line links your login, so the crew server knows you run the crew.' : 'In Supabase open SQL Editor → New query, paste it and click Run.');
    } catch { UI.toast('Could not copy', 'Your system blocked the clipboard.', 'warn'); }
  }

  // Internet crew link: set up (host), sign back in, or linked.
  function paintCloud() {
    const c = App.S.cloud;
    const admin = App.can('sync');
    const body = root.querySelector('#cl-body');
    const mode = c.member ? (c.signedIn ? 'linked' : 'signin') : 'setup';
    body.dataset.mode = mode;
    const creds = `<div class="row"><div class="field"><label>Email</label><input class="holo" id="cl-email" type="email" autocomplete="username"></div>
      <div class="field"><label>Password</label><input class="holo" type="password" id="cl-pw" autocomplete="current-password" placeholder="At least 6 characters"></div></div>`;

    if (mode === 'setup') {
      body.innerHTML = `<p class="hint">Lets crew on other networks join with an invite code, RSVP and chat. Runs on your own free Supabase project at supabase.com: create one, press <b>Copy setup SQL</b> below, paste it into the project's <b>SQL Editor</b> and click Run. Then, under Authentication, turn on anonymous sign-ins and turn off email confirmation, and paste the project URL and anon key (Project Settings → API) here.</p>
        <p class="hint">Joining someone else's crew instead? Use <b>Crew → Join</b> with their invite code.</p>
        <div class="field"><label>Supabase project URL</label><input class="holo" id="cl-url" placeholder="https://xyz.supabase.co" value="${esc(c.config.url || '')}" ${admin ? '' : 'disabled'}></div>
        <div class="field"><label>Anon (public) key</label><input class="holo" id="cl-key" placeholder="eyJ…" value="${esc(c.config.anonKey || '')}" ${admin ? '' : 'disabled'}></div>
        <div class="field"><label>Crew name</label><input class="holo" id="cl-name" maxlength="60" placeholder="e.g. Orbit Squadron" value="${esc(c.config.crewName || '')}" ${admin ? '' : 'disabled'}></div>
        <span class="label">Your crew login</span>
        ${creds}
        ${c.error ? `<div class="err">${esc(c.error)}</div>` : ''}
        <div class="console-actions">${primary(`${icons.link} Create crew`, `id="cl-create" ${admin ? '' : 'disabled'}`)}<button class="btn-secondary" id="cl-sql">Copy setup SQL</button></div>`;
      body.querySelector('#cl-sql').addEventListener('click', copySetupSql);
      const create = body.querySelector('#cl-create');
      create.addEventListener('click', async () => {
        const f = (id) => body.querySelector(id);
        for (const id of ['#cl-url', '#cl-key', '#cl-email', '#cl-pw']) {
          if (!f(id).value.trim()) { f(id).classList.add('error'); UI.shake(f(id)); f(id).focus(); return; }
        }
        create.disabled = true;
        try {
          await App.call('cloud.configure', { url: f('#cl-url').value, anonKey: f('#cl-key').value, crewName: f('#cl-name').value });
          App.S.cloud = await App.call('cloud.createCrew', f('#cl-email').value.trim(), f('#cl-pw').value);
          UI.toast('Crew online', `${App.S.cloud.crewName || 'Your crew'} is linked. Invite people from the Crew Roster.`);
          App.paintBadge();
          onSync();
        } catch {} finally { create.disabled = false; }
      });
      return;
    }

    if (mode === 'signin') {
      body.innerHTML = `<p class="hint">This console belongs to <b>${esc(c.crewName || 'a crew')}</b> but is signed out, so nothing is syncing. Sign in with your crew login.</p>
        ${creds}
        <div class="console-actions"><button class="btn-secondary" id="cl-in">Sign in</button></div>`;
      body.querySelector('#cl-in').addEventListener('click', async () => {
        try {
          App.S.cloud = await App.call('cloud.signIn', body.querySelector('#cl-email').value.trim(), body.querySelector('#cl-pw').value);
          UI.toast('Crew link established', App.S.cloud.email);
          App.paintBadge();
          onSync();
        } catch { UI.shake(body.querySelector('#cl-pw')); }
      });
      return;
    }

    body.innerHTML = `<div class="cl-crew"><span class="orb">${esc(c.crewName || 'Dead Orbit crew')}</span><small>${esc((c.config.url || '').replace(/^https?:\/\//, ''))}</small></div>
      <div class="cl-status" id="cl-status"></div>
      <div class="console-actions">
        <button class="btn-secondary" id="cl-sync">Sync now</button>
        <button class="btn-secondary" data-go="crew" data-tab="invite" ${App.can('invite') ? '' : 'disabled'}>Invite crew</button>
        ${admin ? '<button class="btn-secondary" id="cl-sql" title="Run it again in Supabase after an update that adds crew features">Copy setup SQL</button>' : ''}
        <button class="btn-ghost" id="cl-out">Sign out</button>
      </div>`;
    paintLinked();
    if (admin) body.querySelector('#cl-sql').addEventListener('click', copySetupSql);
    // Joined with just the code: offer to save a login so this profile can come back.
    if (c.anonymous) {
      const box = document.createElement('div');
      box.className = 'cl-save';
      box.innerHTML = `<span class="label">Save your login</span>
        <div class="cl-ranks warn">${App.linkLeft(c) ? `Save a login within <b>${App.linkLeft(c)}</b>` : 'Save a login within 24 hours of joining'}, or the crew server removes you from the crew automatically.</div>
        <p class="hint">You joined with just the code, so this profile is kept only on this device. Save an email and password to get the same profile and rank back on another phone, browser or computer, or if this one's data is cleared: use <b>Crew → Join</b> with an invite code and this login.</p>
        ${creds.replace('current-password', 'new-password')}
        <div class="console-actions"><button class="btn-secondary" id="cl-save">Save login</button></div>`;
      body.appendChild(box);
      box.querySelector('#cl-save').addEventListener('click', async () => {
        const em = box.querySelector('#cl-email'), pw = box.querySelector('#cl-pw');
        if (!em.value.trim()) { UI.shake(em); em.focus(); return; }
        if (pw.value.length < 6) { UI.shake(pw); pw.focus(); UI.toast('Password too short', 'Use at least 6 characters.', 'warn'); return; }
        const btn = box.querySelector('#cl-save');
        btn.disabled = true;
        try {
          const r = await App.call('cloud.saveLogin', { email: em.value.trim(), password: pw.value });
          App.S.cloud = r.cloud;
          if (r.restored) { await App.load(); UI.toast('Welcome back', `That login belongs to ${r.me.name}: this device is now ${r.me.name} again.`); }
          else UI.toast('Login saved', `Join with an invite code and ${r.cloud.email} on any device to get this profile back.`);
          App.paintBadge();
          onSync();
        } catch {} finally { btn.disabled = false; }
      });
    }
    // Signed in with an email login: choose a new password.
    if (!c.anonymous && c.email) {
      const box = document.createElement('details');
      box.className = 'cl-save cl-pw';
      box.innerHTML = `<summary class="label">Change password</summary>
        <p class="hint">For ${esc(c.email)}. Your other devices stay signed in. Forgot it on another device? A General or Administrator can give you a reset code (Crew Roster → your card → Reset password).</p>
        <div class="row"><div class="field"><label for="cl-npw">New password</label><input class="holo" type="password" id="cl-npw" autocomplete="new-password" placeholder="At least 6 characters"></div>
        <div class="field"><label for="cl-npw2">Type it again</label><input class="holo" type="password" id="cl-npw2" autocomplete="new-password"></div></div>
        <div class="console-actions"><button class="btn-secondary" id="cl-npw-go">Change password</button></div>`;
      body.appendChild(box);
      box.querySelector('#cl-npw-go').addEventListener('click', async (e) => {
        const a1 = box.querySelector('#cl-npw'), a2 = box.querySelector('#cl-npw2');
        if (a1.value.length < 6) { UI.shake(a1); a1.focus(); UI.toast('Password too short', 'Use at least 6 characters.', 'warn'); return; }
        if (a1.value !== a2.value) { UI.shake(a2); a2.focus(); UI.toast('Passwords differ', 'Type the same new password twice.', 'warn'); return; }
        e.currentTarget.disabled = true;
        try {
          await App.call('cloud.changePassword', a1.value);
          a1.value = a2.value = '';
          box.open = false;
          UI.toast('Password changed', `Use it next time you sign in as ${c.email}`);
        } catch {} finally { box.querySelector("#cl-npw-go").disabled = false; }
      });
    }
    if (admin && App.can('ranks') && c.canSetMin) paintMinVersion(body, c);
    body.querySelector('#cl-sync').addEventListener('click', async () => {
      const s = await App.call('cloud.syncNow').catch(() => null);
      if (!s) return;
      App.S.cloud = s;
      UI.toast(s.error ? 'Sync problem' : 'Crew synced', s.error || 'Up to date with the crew', s.error ? 'error' : 'info');
      onSync();
    });
    body.querySelector('#cl-out').addEventListener('click', async () => {
      if (c.anonymous) {
        const ok = await UI.confirm({ title: 'Leave the crew link', text: 'You joined without an email, so there is nothing to sign back in with. To reconnect later you will need an invite code (Crew → Join). Your data on this device stays.', ok: 'Leave', danger: true });
        if (!ok) return;
      }
      App.S.cloud = await App.call('cloud.signOut');
      App.paintBadge();
      onSync();
    });
  }

  // Generals and Administrators: the oldest version of Dead Orbit the crew accepts.
  const FIRST_MIN = 23; // 1.23 is the first version that says which one it is
  function paintMinVersion(body, c) {
    const [major, minor] = String(App.S.boot.version).split('.').map(Number);
    const choices = [];
    for (let m = minor; major === 1 && m >= FIRST_MIN; m--) choices.push(`1.${m}`);
    if (c.minVersion && !choices.includes(c.minVersion)) choices.push(c.minVersion);
    const box = document.createElement('div');
    box.className = 'cl-save';
    box.innerHTML = `<span class="label">Oldest version allowed</span>
      <p class="hint">Anyone on an older version of Dead Orbit can't read or change anything on the crew until they update. Your own version is the newest you can pick.</p>
      <div class="cl-min"><select class="holo" id="cl-min" aria-label="Oldest version allowed"><option value="">Any version</option>${choices.map((v) => `<option value="${esc(v)}">${esc(v)} or newer</option>`).join('')}</select>
        <button class="btn-secondary" id="cl-min-set" disabled>Apply</button></div>
      <div class="hint" id="cl-min-who"></div>`;
    body.appendChild(box);
    const sel = box.querySelector('#cl-min'), set = box.querySelector('#cl-min-set');
    sel.value = c.minVersion || '';
    sel.addEventListener('change', () => { set.disabled = sel.value === (App.S.cloud.minVersion || ''); });
    const older = (a, v) => { const x = String(a || '0').split('.').map(Number), y = v.split('.').map(Number); return (x[0] - y[0] || (x[1] || 0) - (y[1] || 0)) < 0; };
    const names = (l) => l.map((p) => p.name).join(', ');
    let crew = null;
    const load = async () => {
      crew = await App.call('crew.versions').catch(() => null);
      const el = box.querySelector('#cl-min-who');
      if (!crew || !el) return;
      const mine = App.S.boot.version, old = crew.filter((p) => older(p.app, mine)), noLogin = crew.filter((p) => !p.email);
      el.innerHTML = (old.length ? `Not on ${esc(mine)} yet: ${old.map((p) => `<b>${esc(p.name)}</b> (${p.app ? esc(p.app) : p.app === '' ? '1.22 or older' : 'not seen yet'})`).join(', ')}.` : `Everyone is on ${esc(mine)}.`)
        + (noLogin.length ? ` No email login saved: <b>${esc(names(noLogin))}</b>.` : '');
    };
    load();
    set.addEventListener('click', async () => {
      const v = sel.value;
      await load();
      const out = v && crew ? crew.filter((p) => older(p.app, v)) : [];
      const ok = await UI.confirm(v ? {
        title: `Allow only ${v} or newer`,
        text: `Everyone on an older version is shut out of the crew until they update.${out.length ? ` That is ${names(out)} right now.` : crew ? ' Nobody on the roster is on an older version right now.' : ''} You can change it back here at any time.`,
        ok: 'Shut out older versions', danger: true,
      } : { title: 'Allow any version', text: 'Every version of Dead Orbit can use the crew again, also the ones from before sign-in was required.', ok: 'Allow any version' });
      if (!ok) return;
      set.disabled = true;
      try {
        App.S.cloud = await App.call('crew.setMinVersion', v);
        UI.toast(v ? `Only ${v} or newer` : 'Any version allowed', v ? 'Older versions are shut out of the crew.' : 'Older versions work again.');
        paintCloud();
      } catch { set.disabled = false; }
    });
  }

  function paintLinked() {
    const c = App.S.cloud;
    const el = root.querySelector('#cl-status');
    if (!el) return;
    // Whether the crew server itself checks ranks (setup SQL from 1.03 or later).
    const ranks = c.ranksChecked
      ? `<div class="cl-ranks ok">✓ Ranks are checked by the crew server: a modified app can't get around them.</div>${App.can('ranks') && !c.canReset ? '<div class="cl-ranks warn">The crew server is missing the newest rules (blocking, the oldest version allowed, Remove also ending the login, or Reset password). Press <b>Copy setup SQL</b>, paste it into the Supabase SQL Editor and click Run again. Nothing on the crew is lost.</div>' : ''}`
      : App.can('ranks') ? '<div class="cl-ranks warn">The crew server does not check ranks yet. Press <b>Copy setup SQL</b>, paste it into the Supabase SQL Editor and click Run. Update everyone\'s Dead Orbit to 1.03 or later first: older versions can\'t send changes once it is on.</div>' : '';
    el.innerHTML = `<span class="sync-dot on"></span>${c.anonymous ? `Linked as <b>${esc(App.S.me ? App.S.me.name : '')}</b> · login kept on this device` : `Signed in as <b>${esc(c.email || '')}</b>`}${c.lastSync ? ` · synced ${fmt.time(c.lastSync)}` : ''}${ranks}${c.linkProblem ? `<div class="err">${esc(c.linkProblem)}</div>` : ''}${c.error ? `<div class="err">${esc(c.error)}</div>` : ''}`;
  }

  // Crew data arrived. The page stays as it is (what you're typing, where you scrolled); only what
  // is about you (name, rank, donor looks) draws it again, and not while you're typing.
  const about = () => { const m = App.S.me || {}; return JSON.stringify([m.id, m.name, m.callsign, m.role, m.rainbow, m.superDonor, m.nextRenameAt]); };
  function refresh() {
    if (!root || !root.isConnected) return;
    onSync();
    const n = root.querySelector('#crew-n');
    if (n) n.textContent = App.S.users.length;
    const a = document.activeElement, typing = a && root.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
    if (about() === drawnFor || typing) return;
    const at = [root, ...root.querySelectorAll('*')].filter((x) => x.scrollTop > 0).map((x) => [x === root ? '' : x.id ? '#' + CSS.escape(x.id) : '.' + CSS.escape(x.classList[0] || 'x'), x.scrollTop]);
    render(root);
    const back = () => at.forEach(([sel, y]) => { const x = sel ? root.querySelector(sel) : root; if (x) x.scrollTop = y; });
    back(); setTimeout(back, 300); // again once the panels above have loaded
  }

  return { render, refresh, onSync, onPrefs, paintUpdate };
})();
