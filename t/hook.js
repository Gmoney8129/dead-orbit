
// ---- test hook (this branch only) ----
if (process.env.DO_HOOK) app.whenReady().then(async () => {
  const say = (m) => console.log('HOOK ' + m), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  while (!overlay) await wait(200);
  say('mode onX11=' + linuxOnX11 + ' args=' + process.argv.slice(1).join(' '));
  say('displays ' + JSON.stringify(screen.getAllDisplays().map((d) => [d.id === screen.getPrimaryDisplay().id ? 'PRIMARY' : '', d.bounds.x, d.bounds.y, d.bounds.width, d.bounds.height, 'x' + d.scaleFactor])));
  if (process.env.DO_HOOK === 'test') setTimeout(async () => say('Test button -> ' + JSON.stringify(await game.overlayTest())), +(process.env.DO_DELAY || 6000));
  let old = '', painted = null;
  for (;;) {
    if (process.env.DO_HOOK !== 'test') overlay.setWant(true);
    const w = BrowserWindow.getAllWindows().find((x) => /src.ui.overlay.overlay\.html/.test(x.webContents.getURL()));
    if (w && painted !== w && !w.webContents.isLoading()) { painted = w; w.webContents.executeJavaScript(`(()=>{const d=document.createElement('div');d.style.cssText='position:fixed;inset:0;border:14px solid magenta;z-index:99999;pointer-events:none';document.body.append(d)})()`).catch(() => {}); }
    let h = ''; try { h = w ? w.getNativeWindowHandle().readUInt32LE(0) : ''; } catch {}
    const L = linuxFront(), s = 'front=' + (L ? L.last() : '') + ' kwin=' + (L && L.kwin ? L.kwin() : '') + ' overlay=' + (w ? (w.isVisible() ? 'visible ' : 'hidden ') + JSON.stringify(Object.values(w.getBounds())) + ' xid=' + h : 'none');
    if (s !== old) { old = s; say(s); }
    await wait(400);
  }
});
