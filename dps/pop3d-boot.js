// Stand-ins for the parts of the main app that ship3d.js and cursor.js expect.
window.POP3D = true;
window.App = { S: { boot: null, prefs: {}, me: null }, call: (method, ...args) => window.orbit.call(method, ...args) };
window.FX = (() => {
  let audio = null, vol = 0;
  const kinds = { laser: [1700, 240, 0.035, 0.13, 'sawtooth'], boom: [190, 32, 0.16, 0.55, 'sawtooth'], missile: [260, 1300, 0.08, 0.34, 'sawtooth'], lock: [1560, 1560, 0.045, 0.06, 'square'] };
  return {
    volume(v) { vol = v; },
    sound(kind) {
      const k = kinds[kind]; if (!k || vol <= 0) return;
      try {
        audio = audio || new AudioContext();
        const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain(), [f0, f1, v, dur, type] = k;
        o.connect(g); g.connect(audio.destination); o.type = type;
        o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
        g.gain.setValueAtTime(v * vol / 0.7, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.start(t); o.stop(t + dur + 0.02);
      } catch {}
    },
  };
})();
