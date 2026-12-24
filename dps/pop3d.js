// The 3D ship's own window: it shows what the calculator last sent, in the app's theme and with its cursor.
(() => {
  let now = null;
  const box = document.body, paint = () => { if (now) { document.title = now.ship.n; Ship3D.mount(box, now.ship, now.parts, paint, now.range); } };
  async function look() {
    try {
      const b = await orbit.call('bootstrap'), p = b.prefs || {}, level = LookOptions.levelOf(b.me);
      Object.assign(App.S, { boot: b, prefs: p, me: b.me });
      if (Themes.setCustom) Themes.setCustom(p.customThemes || []);
      if (Themes.setFlow) Themes.setFlow(p.flow);
      Themes.apply(Themes.known && !Themes.known(p.theme) ? 'Dark' : p.theme || 'Dark', { accent: p.accent || '', opacity: p.opacity == null ? null : p.opacity });
      document.body.classList.toggle('no-motion', p.motion === false);
      FX.volume(p.sound === false ? 0 : p.volume == null ? 0.7 : p.volume);
      ShipCursor.enemies(false); // no enemy ships here: the ship is the target
      ShipCursor.model(LookOptions.needs('ship', p.shipModel) > level ? 'fighter' : p.shipModel || 'fighter');
      ShipCursor.paint(p.shipPaint || {}, p.weapon || {}, level);
      ShipCursor.style(p.style || {}, level);
      ShipCursor.set(p.shipCursor !== false);
    } catch {}
  }
  orbit.on('pop3d-ship', (s) => { now = s; paint(); });
  orbit.on('changed', look);
  look().then(() => orbit.call('game.pop3dState')).then((s) => { if (s && !now) { now = s; paint(); } }).catch(() => {});
})();
