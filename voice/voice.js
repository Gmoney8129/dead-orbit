// Voice for the Dead Orbit AI: ask out loud, hear the answer.
// - Listening: the microphone is recorded only while the mic button is on, and stops by
//   itself after a moment of quiet. The recording is turned into text on this device by
//   Whisper tiny English (src/ui/voice/models, copied there by scripts/vendor-voice.js)
//   running in ONNX Runtime Web on the CPU. No audio leaves the device.
// - Speaking: the desktop app reads answers in the voice picked in Settings (Voice alerts),
//   made on this computer (src/core/answer-voice.js). The phone app, and a computer where that
//   can't run, use the voices built into the system (speechSynthesis), which work offline.
// On the phone app the model is stored once on the device the first time the mic is used
// (web/sw.js keeps it in its own cache across app updates).
window.Voice = (() => {
  const RATE = 16000;
  // This script's own folder (the main window and the in-game helper sit in different folders).
  const base = new URL('./', document.currentScript.src).href;
  let asr = null; // the speech-to-text pipeline, once loaded
  let loading = null;
  let rec = null; // the recording in progress

  const supported = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && (window.AudioContext || window.webkitAudioContext));

  // Load the engine and model (a second or two; ~57 MB read from the app's own files).
  function load(onStatus = () => {}) {
    if (asr) return Promise.resolve(asr);
    if (loading) return loading;
    loading = (async () => {
      onStatus('Loading the voice model…');
      const t = await import(base + 'lib/transformers.min.js');
      const env = t.env;
      if (/^https?:$/.test(location.protocol)) {
        // Phone/web app: the library only looks for "local" files on disk, so its downloader
        // is pointed at this app's own site instead (still nothing from anywhere else).
        env.allowLocalModels = false;
        env.allowRemoteModels = true;
        env.remoteHost = base + 'models/';
        env.remotePathTemplate = '{model}/';
      } else {
        env.allowRemoteModels = false; // desktop: read from the app's own files only
        env.allowLocalModels = true;
        env.localModelPath = base + 'models/';
      }
      env.useBrowserCache = false; // the phone app's service worker keeps the files
      const wasm = env.backends.onnx.wasm;
      wasm.wasmPaths = { mjs: base + 'lib/ort-wasm-simd-threaded.mjs', wasm: base + 'lib/ort-wasm-simd-threaded.wasm' };
      wasm.numThreads = window.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1;
      wasm.proxy = false;
      asr = await t.pipeline('automatic-speech-recognition', 'whisper-tiny.en', { dtype: 'q8', device: 'wasm' });
      return asr;
    })();
    loading.catch(() => { loading = null; });
    return loading;
  }

  // Record until `stop()` or a quiet moment after speech. Resolves with 16 kHz samples.
  // onLevel(0..1) is called while recording, for a level meter.
  // beep: a short rising tone when it starts and a falling one when it stops (nobody looks at this window).
  async function listen({ onLevel = () => {}, maxMs = 15000, quietMs = 1300, beep = false } = {}) {
    if (rec) throw new Error('Already listening.');
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    const AC = window.AudioContext || window.webkitAudioContext;
    let ctx;
    try { ctx = new AC({ sampleRate: RATE }); } catch { ctx = new AC(); }
    const src = ctx.createMediaStreamSource(stream);
    const node = ctx.createScriptProcessor(4096, 1, 1);
    const chunks = [];
    let heard = false, quietSince = 0, started = performance.now(), done;
    const finished = new Promise((ok) => (done = ok));
    node.onaudioprocess = (e) => {
      const d = e.inputBuffer.getChannelData(0);
      chunks.push(new Float32Array(d));
      let sum = 0;
      for (let i = 0; i < d.length; i++) sum += d[i] * d[i];
      const rms = Math.sqrt(sum / d.length);
      onLevel(Math.min(1, rms * 12));
      const now = performance.now();
      if (beep && now - started < 350) return; // that is our own tone in the microphone
      if (rms > 0.02) { heard = true; quietSince = 0; } else if (heard && !quietSince) quietSince = now;
      if ((heard && quietSince && now - quietSince > quietMs) || now - started > maxMs || (!heard && now - started > 7000)) done();
    };
    src.connect(node);
    node.connect(ctx.destination);
    rec = { stop: () => done() };
    if (beep) tone(ctx, 620, 930);
    await finished;
    node.disconnect(); src.disconnect();
    if (beep) { tone(ctx, 780, 520); await new Promise((r) => setTimeout(r, 170)); }
    stream.getTracks().forEach((tr) => tr.stop());
    const rate = ctx.sampleRate;
    ctx.close().catch(() => {});
    rec = null;
    const all = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
    let o = 0;
    for (const c of chunks) { all.set(c, o); o += c.length; }
    return { samples: rate === RATE ? all : await resample(all, rate), heard };
  }
  function tone(ctx, from, to) {
    try {
      const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(from, t); o.frequency.linearRampToValueAtTime(to, t + 0.12);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.02); g.gain.linearRampToValueAtTime(0, t + 0.15);
      o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.16);
    } catch {}
  }
  const stop = () => rec && rec.stop();
  const listening = () => !!rec;

  async function resample(samples, from) {
    const len = Math.ceil(samples.length * RATE / from);
    const off = new OfflineAudioContext(1, len, RATE);
    const buf = off.createBuffer(1, samples.length, from);
    buf.copyToChannel(samples, 0);
    const s = off.createBufferSource();
    s.buffer = buf;
    s.connect(off.destination);
    s.start();
    return (await off.startRendering()).getChannelData(0);
  }

  // Speech to text. Words Whisper adds for silence or noise come back as ''.
  async function transcribe(samples, onStatus) {
    const p = await load(onStatus);
    const out = await p(samples);
    const text = String((out && out.text) || '').replace(/\s+/g, ' ').trim();
    return /^[\[(].*[\])]$|^(you|thank you\.?|\.+)$/i.test(text) ? '' : text;
  }

  // ---- Star Citizen words ----
  // Whisper knows English, not Star Citizen ("laranite" comes out as "Lara Knight"), so the words
  // it heard are matched by sound against every name in the app and swapped when one sounds the
  // same. Ordinary question words are never swapped.
  const STOP = new Set(('where what which who how when why is are do does can could should would will i me my you your the a an of in on at to for from with and or ' +
    'buy sell sells selling bought sold price prices cost costs cheap cheapest best fastest biggest largest most least more less profit profits route routes trade trading ' +
    'mine mining mined craft crafting crafted make made get find show tell about compare versus vs than stats damage cargo ship ships part parts ore ores commodity ' +
    'commodities blueprint blueprints mission missions location locations station stations planet moon need needs want wants it its that this there their one two three ' +
    'four five size grade class good better worth much many some any all list give use used using does did done go going near nearest closest top highest lowest').split(' '));
  function sound(w) {
    return String(w).toLowerCase().replace(/[^a-z]/g, '').replace(/kn/g, 'n').replace(/ph/g, 'f').replace(/gh/g, '').replace(/ck/g, 'k').replace(/qu/g, 'kw')
      .replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/x/g, 'ks').replace(/z/g, 's').replace(/wr/g, 'r').replace(/y/g, 'i').replace(/e$/, '').replace(/(.)\1+/g, '$1');
  }
  // The consonants alone: Whisper often gets the vowels of an unknown word wrong ("loronite").
  const bones = (k) => k[0] + k.slice(1).replace(/[aeiou]/g, '');
  function dist(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      let low = i;
      for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); low = Math.min(low, cur[j]); }
      if (low > max) return max + 1;
      prev = cur;
    }
    return prev[b.length];
  }
  let vocab = null, vocabFrom = null;
  function fix(text, names) {
    if (!names || !names.length) return text;
    if (vocabFrom !== names.length) {
      const seen = new Set();
      vocab = [];
      for (const n of names) { const k = sound(n); if (k.length >= 5 && !seen.has(k)) { seen.add(k); vocab.push({ n, k, c: bones(k) }); } }
      vocabFrom = names.length;
    }
    const exact = new Set(names.map((n) => n.toLowerCase()));
    const words = String(text).split(/\s+/).filter(Boolean);
    const core = (w) => w.replace(/^[^\w]+|[^\w]+$/g, '');
    const used = new Array(words.length).fill(false);
    const out = words.slice();
    for (let n = 3; n >= 1; n--) {
      for (let i = 0; i + n <= words.length; i++) {
        if (used.slice(i, i + n).some(Boolean)) continue;
        const ws = words.slice(i, i + n).map(core);
        if (STOP.has(ws[0].toLowerCase()) || STOP.has(ws[n - 1].toLowerCase())) continue;
        const phrase = ws.join(' ');
        if (exact.has(phrase.toLowerCase())) { for (let j = i; j < i + n; j++) used[j] = true; continue; }
        const k = sound(phrase);
        if (k.length < 5) continue;
        const max = k.length >= 11 ? 2 : k.length >= 7 ? 1 : 0;
        let best = null, bd = max + 1;
        for (const v of vocab) { const d = dist(k, v.k, Math.max(0, bd - 1)); if (d < bd) { bd = d; best = v; if (!d) break; } }
        if (!best) {
          // Same consonants, vowels a little off.
          const c = bones(k);
          if (c.length >= 4) for (const v of vocab) if (v.c === c && dist(k, v.k, 2) <= 2) { best = v; break; }
        }
        if (!best) continue;
        const tail = (words[i + n - 1].match(/[^\w]+$/) || [''])[0];
        out[i] = best.n + tail;
        for (let j = i + 1; j < i + n; j++) out[j] = null;
        for (let j = i; j < i + n; j++) used[j] = true;
      }
    }
    return out.filter((w) => w !== null).join(' ');
  }

  // ---- Speaking answers ----
  const desktop = () => !!(window.orbit && window.orbit.ai) && !document.body.classList.contains('web');
  const canSpeak = () => 'speechSynthesis' in window || desktop();
  // The system's voice, the nearest to the one picked in Settings when there is one
  const LIKE = { emma: /hazel|susan|sonia|libby/i, heart: /zira|aria|jenny/i, george: /george|ryan/i, michael: /david|mark|guy/i, atlas: /david|mark|guy/i };
  const known = (who) => LIKE[who] || ((window.AlertVoice && AlertVoice.VOICES) || []).find((v) => v[0] === who);
  const female = (who) => { const k = known(who); return /emma|heart/.test(who) || (Array.isArray(k) && k[3] === 'f'); };
  function voice(who) {
    const vs = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
    const same = known(who) && (vs.find((v) => v.localService && LIKE[who] && LIKE[who].test(v.name)) || vs.find((v) => v.localService && LIKE[female(who) ? 'heart' : 'michael'].test(v.name)));
    return same || vs.find((v) => /natural|neural|online/i.test(v.name) && v.localService) || vs.find((v) => v.localService && /en-(us|gb)/i.test(v.lang)) || vs.find((v) => v.localService) || vs[0] || null;
  }
  // Read an answer (its HTML) aloud; a new answer cuts off the last one.
  // onState('making' | 'talking' | '') follows it, for the button that started it.
  let turn = 0, out = null, playing = [], told = null;
  async function say(html, onState = () => {}) {
    if (!canSpeak()) return;
    hush();
    const mine = turn, text = toSpeech(html);
    if (!text) return;
    const state = (s) => { if (told === onState) onState(s); };
    told = onState;
    let set = { who: '', vol: 1 }, rest = text;
    if (desktop()) {
      state('making');
      try {
        set = await window.orbit.call('prefs.voice');
        const parts = await window.orbit.ai('voice-parts', text);
        if (mine !== turn) return;
        if (parts.length) {
          const AC = window.AudioContext || window.webkitAudioContext;
          out = out || new AC(); if (out.state === 'suspended') await out.resume();
          const gain = out.createGain(); gain.gain.value = set.vol; gain.connect(out.destination);
          let at = 0, last = null;
          for (let i = 0; i < parts.length; i++) {
            const a = await window.orbit.ai('voice-say', parts[i], set.who);
            if (mine !== turn) return;
            rest = parts.slice(i + 1).join(' ');
            if (!a.pcm.length) continue;
            const buf = out.createBuffer(1, a.pcm.length, a.rate); buf.copyToChannel(a.pcm, 0);
            const s = out.createBufferSource(); s.buffer = buf; s.connect(gain);
            at = Math.max(at, out.currentTime + 0.03); s.start(at); playing.push(s); last = s;
            at += buf.duration + (/[.!?…]$/.test(parts[i]) ? 0.18 : 0.04);
            state('talking');
            // one piece ahead is enough: the next waits until this one is nearly heard
            while (mine === turn && at - out.currentTime > 9) await new Promise((r) => setTimeout(r, 250));
            if (mine !== turn) return;
          }
          if (!last) return state('');
          last.onended = () => { if (mine === turn) { playing = []; state(''); } };
          if (at <= out.currentTime) state('');
          return;
        }
      } catch { if (mine !== turn) return; } // the system's voice says the rest
    }
    if (!('speechSynthesis' in window)) return state('');
    const u = new SpeechSynthesisUtterance(speakable(rest)), v = voice(set.who);
    if (v) u.voice = v;
    u.lang = (v && v.lang) || 'en-US';
    u.rate = 1.05;
    u.volume = set.vol;
    u.onend = u.onerror = () => { if (mine === turn) state(''); };
    state('talking');
    speechSynthesis.speak(u);
  }
  function hush() {
    turn++;
    for (const s of playing) { s.onended = null; try { s.stop(); } catch {} }
    playing = [];
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    if (told) { const f = told; told = null; f(''); }
  }
  // get the voice ready while the question is still being asked
  const warm = () => { if (desktop()) window.orbit.ai('voice-warm').catch(() => {}); };
  // HTML answer -> plain sentences a voice can read (no tables of numbers read cell by cell).
  function toSpeech(html) {
    const box = document.createElement('div');
    box.innerHTML = String(html || '');
    box.querySelectorAll('details, table, script, style, .aic-acts, .aic-also').forEach((el) => el.remove());
    box.querySelectorAll('li, p, br, div').forEach((el) => el.append('. '));
    let t = box.textContent.replace(/\s+/g, ' ').replace(/(\.\s*){2,}/g, '. ').trim();
    return t.length > 600 ? t.slice(0, t.lastIndexOf('. ', 600) + 1 || 600) : t;
  }
  // the game's short forms, for a system voice (the app's own voice knows them)
  const speakable = (t) => t.replace(/\s*\/\s*(c?SCU)\b/g, ' per $1').replace(/(\d)\s*×/g, '$1').replace(/\baUEC\b/g, 'credits').replace(/\bSCU\b/g, 'S C U').replace(/\bcSCU\b/g, 'centi S C U').replace(/→/g, ' to ');

  return { supported, load, listen, stop, listening, transcribe, fix, canSpeak, say, hush, warm, toSpeech, speakable };
})();
