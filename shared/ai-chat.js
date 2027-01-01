// The AI chat panel: open it from the rail (sparkle button), with Ctrl+J, or from the search
// box, and ask questions in a conversation. Answers come from shared/assistant.js, so every
// fact is the app's own data; follow-ups like "where do I sell it?" use the last thing
// talked about. The conversation lasts while the app is open.
window.AIChat = (() => {
  const { esc } = UI;
  const SUGGEST = ['Where do I sell laranite?', 'How do I craft a P4-AR?', 'What does Wikelo want for the Meteor?', 'Cheapest S3 cooler grade A',
    'Cutlass Black vs Freelancer', 'Cheapest ship with at least 100 SCU', 'Profit on gold with a Cutlass Black', 'Where do I mine agricium?'];
  const msgs = []; // {who: 'me'|'ai', text|a}
  let panel = null, last = null, busy = false;
  // Voice (voice/voice.js): the mic asks out loud; answers to spoken questions are read aloud
  // unless the speaker in the header is off (remembered on this device).
  const V = () => window.Voice;
  const SVG = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const MIC = SVG('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>');
  const SPK = SVG('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>');
  const SPK_OFF = SVG('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m16 9 6 6M22 9l-6 6"/>');
  const speakOn = () => localStorage.getItem('aic-speak') !== '0';

  function open(q) {
    if (!panel) build();
    if (window.Search) Search.close();
    panel.classList.add('in');
    document.body.classList.add('aic-open');
    const input = panel.querySelector('textarea');
    setTimeout(() => input.focus(), 60);
    if (q) send(q);
  }
  function close() {
    if (!panel) return;
    if (V()) { V().stop(); V().hush(); }
    panel.classList.remove('in');
    document.body.classList.remove('aic-open');
  }
  const toggle = () => (panel && panel.classList.contains('in') ? close() : open());

  function build() {
    panel = document.createElement('aside');
    panel.className = 'aic';
    panel.setAttribute('aria-label', 'Dead Orbit AI');
    panel.innerHTML = `
      <header class="aic-head">
        <span class="aic-orb">${UI.icons.ai || ''}</span>
        <div class="aic-title"><b>Dead Orbit AI</b><small class="aic-status">Built in · offline · answers from the app's data</small></div>
        <button class="aic-btn aic-spk" data-act="speak"></button>
        <button class="aic-btn" data-act="clear" title="New conversation">${UI.icons.sync || '↺'}</button>
        <button class="aic-btn" data-act="close" title="Close (Esc)">✕</button>
      </header>
      <div class="aic-log" aria-live="polite"></div>
      <div class="aic-vnote" aria-live="polite" hidden></div>
      <form class="aic-form">
        <textarea rows="1" placeholder="${V() && V().supported() ? 'Ask a question or tap the mic…' : 'Ask about a ship, part, ore, blueprint, commodity or Wikelo…'}" spellcheck="false"></textarea>
        ${V() && V().supported() ? `<button type="button" class="aic-mic" data-act="mic" title="Ask with your voice (${Keys.text('mic')})" aria-label="Ask with your voice">${MIC}</button>` : ''}
        <button type="submit" class="aic-send" title="Ask (Enter)">${UI.icons.send || '➤'}</button>
      </form>`;
    document.body.appendChild(panel);
    const input = panel.querySelector('textarea');
    panel.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); send(input.value); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input.value); }
      else if (Keys.hit(e, 'mic')) { e.preventDefault(); mic(); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'ArrowUp' && !input.value) { const mine = msgs.filter((m) => m.who === 'me'); if (mine.length) { e.preventDefault(); input.value = mine[mine.length - 1].text; } }
    });
    input.addEventListener('input', grow);
    panel.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act], [data-ask], [data-go-i], [data-other], [data-say]');
      if (!b) return;
      if (b.dataset.act === 'close') close();
      else if (b.dataset.act === 'mic') mic();
      else if (b.dataset.act === 'speak') { localStorage.setItem('aic-speak', speakOn() ? '0' : '1'); if (!speakOn() && V()) V().hush(); paintSpeak(); }
      else if (b.dataset.say != null) { const m = msgs[+b.dataset.say]; if (b.classList.contains('making') || b.classList.contains('talking')) V().hush(); else if (m && m.a && V()) V().say(m.a.html, sayState(+b.dataset.say)); }
      else if (b.dataset.act === 'clear') { if (V()) V().hush(); msgs.length = 0; last = null; paint(); input.focus(); }
      else if (b.dataset.ask != null) send(b.dataset.ask);
      else if (b.dataset.goI != null) { const m = msgs[+b.dataset.goI]; if (m && m.a.hit) { close(); App.go(m.a.hit.go[1], m.a.hit.go[2]); } }
      else if (b.dataset.other != null) {
        const [i, j] = b.dataset.other.split(':').map(Number), m = msgs[i], o = m && m.a.others[j];
        if (o) ask(`What about ${o.name}?`, o, m.a.intent);
      }
    });
    // Check the model once and say so in the header.
    if (window.Assistant) Assistant.status().then((s) => {
      const el = panel.querySelector('.aic-status');
      if (s && s.ready) el.textContent = `${s.model} · built in · offline · answers from the app's data`;
      else if (s && s.error) el.textContent = 'Reading questions by their wording · answers from the app\'s data';
    });
    paintSpeak();
    paint();
  }

  function paintSpeak() {
    const b = panel.querySelector('.aic-spk');
    if (!b) return;
    b.hidden = !(V() && V().canSpeak());
    b.innerHTML = speakOn() ? SPK : SPK_OFF;
    b.title = speakOn() ? 'Answers to spoken questions are read aloud (click to turn off)' : 'Answers are not read aloud (click to turn on)';
    b.classList.toggle('off', !speakOn());
  }

  // The speaker button under an answer shows when it is being made or read; a click stops it.
  let saying = -1, sayingAs = '';
  const SAY_T = { '': 'Read this answer aloud', making: 'Getting the voice ready… (click to stop)', talking: 'Reading aloud (click to stop)' };
  const sayState = (i) => (s) => {
    saying = s ? i : -1; sayingAs = s;
    panel.querySelectorAll('.aic-say').forEach((b) => { const on = +b.dataset.say === saying ? s : ''; b.classList.toggle('making', on === 'making'); b.classList.toggle('talking', on === 'talking'); b.title = SAY_T[on]; });
  };

  // A short line above the box: listening, working it out, or what went wrong.
  let noteTimer = 0;
  function note(text, keep) {
    const el = panel.querySelector('.aic-vnote');
    clearTimeout(noteTimer);
    el.textContent = text || '';
    el.hidden = !text;
    if (text && !keep) noteTimer = setTimeout(() => { el.hidden = true; }, 5000);
  }

  // Ask with the voice: record until a moment of quiet (or a second click), turn it into
  // text on this device, then ask it like a typed question.
  // tell(state, text): asked with the talk key from inside the game (talk()): beeps, and says how it goes.
  async function mic(tell) {
    const v = V(), btn = panel && panel.querySelector('.aic-mic'), hot = typeof tell === 'function', on = hot ? tell : () => {};
    if (!v || !btn) return on('error', 'There is no microphone here.');
    if (v.listening()) { v.stop(); return; }
    if (busy || btn.classList.contains('busy')) return;
    if (hot && saying >= 0) { v.hush(); return on('quiet'); } // the key while it talks: enough heard
    v.hush();
    v.load().catch(() => {}); // get the model ready while you talk
    if (speakOn()) v.warm();
    btn.classList.add('on');
    note('Listening… ask your question (it stops when you stop talking).', true);
    on('listening');
    try {
      const { samples, heard } = await v.listen({ beep: hot, onLevel: (l) => btn.style.setProperty('--lvl', l.toFixed(2)) });
      btn.classList.remove('on');
      btn.style.removeProperty('--lvl');
      if (!heard) { note('I didn’t hear anything. Check your microphone and try again.'); return on('error', 'I didn’t hear anything'); }
      on('thinking');
      btn.classList.add('busy');
      note('Working out what you said…', true);
      const heardText = await v.transcribe(samples, (s) => note(s, true));
      const text = v.fix(heardText, window.Search && Search.names ? Search.names() : []);
      if (!text) { note('I couldn’t make that out. Try again, a little closer to the mic.'); return on('error', 'I couldn’t make that out: try again'); }
      on('asked', text);
      note('');
      ask(text, null, null, true, on);
    } catch (e) {
      const blocked = e && /NotAllowed|Permission|denied/i.test(e.name + ' ' + e.message);
      const none = e && /NotFound|DevicesNotFound/i.test(e.name);
      const why = blocked ? (document.body.classList.contains('web') ? 'The microphone is blocked. Allow it for this app in your browser or phone settings.' : 'The microphone is blocked. Allow desktop apps to use it in Windows Settings → Privacy & security → Microphone.')
        : none ? 'No microphone found.' : 'Voice didn’t work: ' + ((e && e.message) || e);
      note(why); on('error', why);
    } finally {
      btn.classList.remove('on', 'busy');
      btn.style.removeProperty('--lvl');
    }
  }

  function grow() {
    const t = panel.querySelector('textarea');
    t.style.height = 'auto';
    t.style.height = Math.min(120, t.scrollHeight) + 'px';
  }

  function send(text) {
    const q = String(text || '').trim();
    if (!q || busy) return;
    const input = panel.querySelector('textarea');
    input.value = '';
    grow();
    ask(q);
  }

  // forced: a result picked from "also matched", asked about with the last question's intent.
  async function ask(q, forced, intent, spoken, on) {
    busy = true;
    msgs.push({ who: 'me', text: q });
    msgs.push({ who: 'ai', wait: true });
    paint();
    let a;
    try {
      a = forced ? Assistant.answerFor(forced, intent) : await Assistant.ask(q, { last });
    } catch (e) {
      a = { html: 'Something went wrong reading the app’s data. Try asking another way.' };
    }
    msgs[msgs.length - 1] = { who: 'ai', a };
    if (a.hit) last = a.base || a.hit;
    busy = false;
    paint();
    const aloud = spoken && speakOn() && V();
    if (on && V()) on('answer', a.say || V().toSpeech(a.html));
    if (aloud) V().say(a.say ? esc(a.say) : a.html, sayState(msgs.length - 1));
    if (a.course) course(a.course, aloud);
  }

  // "Set a course for …": the app does it on the game's star map, then says how it went.
  async function course(c, aloud) {
    let r;
    try { r = await App.call('game.setCourse', c); } catch (e) { r = { ok: false, text: (e && e.message) || 'Setting the course didn’t work.' }; }
    if (!r || !r.text) return;
    msgs.push({ who: 'ai', a: { html: `${r.ok ? '✓' : '✕'} ${esc(r.text)}` } });
    paint();
    if (aloud && r.why !== 'stopped') V().say(esc(r.text), sayState(msgs.length - 1));
  }

  const OPEN = { Ship: 'Open in Ships', 'Special ship': 'See it in 3D', Component: 'Open in Parts', Commodity: 'Open in Trade', Ore: 'Open in Mining', 'Mining spot': 'Open in Mining', Blueprint: 'Open in Crafting', Resource: 'Open in Crafting', 'Wikelo trade': 'Open in Wikelo', 'Wikelo item': 'Open in Wikelo', Page: 'Open', Mission: 'Open mission' };
  const TAB = { shipyard: 'Ships', parts: 'Parts', finder: 'Find It', trade: 'Trade', mining: 'Mining', crafting: 'Crafting', wikelo: 'Wikelo', dps: 'DPS', gear: 'Gear', countdown: 'Countdown', blueprints: 'Blueprints', fleet: 'My Fleet', locations: 'Locations' };

  function paint() {
    const log = panel.querySelector('.aic-log');
    if (!msgs.length) {
      log.innerHTML = `<div class="aic-hello">
          <div class="aic-big">${UI.icons.ai || ''}</div>
          <p>${Assistant.HELP}</p>
          ${panel.querySelector('.aic-mic') ? `<p class="aic-vhelp">${MIC} Tap the mic${document.body.classList.contains('web') ? '' : ` (or ${Keys.text('mic')})`} and ask out loud: it stops when you stop talking, and reads the answer back. Your voice is turned into text on this device and never sent anywhere.</p>` : ''}
          <div class="aic-sugs">${SUGGEST.map((s) => `<button class="aic-sug" data-ask="${esc(s)}">${esc(s)}</button>`).join('')}</div>
        </div>`;
      return;
    }
    log.innerHTML = msgs.map((m, i) => {
      if (m.who === 'me') return `<div class="aic-msg me"><div class="aic-bub">${esc(m.text)}</div></div>`;
      if (m.wait) return '<div class="aic-msg ai"><div class="aic-bub aic-dots"><i></i><i></i><i></i></div></div>';
      const a = m.a, hit = a.hit;
      const tab = hit && TAB[hit.go[1]];
      const open = hit ? `<button class="aic-open" data-go-i="${i}">${esc(tab ? 'Open in ' + tab : OPEN[hit.kind] || 'Open')} →</button>` : '';
      const others = (a.others || []).length ? `<div class="aic-also"><span>Also matched:</span>${a.others.map((o, j) => `<button class="aic-chip" data-other="${i}:${j}">${esc(o.name)}</button>`).join('')}</div>` : '';
      // How a worked-out answer got there (comparisons, filters, sums).
      const why = (a.steps || []).length ? `<details class="aic-why"><summary>How I worked it out</summary><ol>${a.steps.map((s) => `<li>${s}</li>`).join('')}</ol></details>` : '';
      const isLast = i === msgs.length - 1;
      const say = V() && V().canSpeak() ? `<button class="aic-say ${i === saying ? sayingAs : ''}" data-say="${i}" title="${SAY_T[i === saying ? sayingAs : '']}" aria-label="Read aloud">${SPK}</button>` : '';
      const next = isLast && hit ? followUps(hit).map((s) => `<button class="aic-chip ghost" data-ask="${esc(s)}">${esc(s)}</button>`).join('') : '';
      return `<div class="aic-msg ai"><div class="aic-bub">${a.html}${why}${open || others || say ? `<div class="aic-acts">${open}${say}</div>${others}` : ''}</div>${next ? `<div class="aic-next">${next}</div>` : ''}</div>`;
    }).join('');
    log.scrollTop = log.scrollHeight;
  }

  // Questions that make sense next for what was just answered.
  function followUps(hit) {
    switch (hit.kind) {
      case 'Ship': return ['Where can I buy it?', 'What are its stats?', 'What does Wikelo want for it?'];
      case 'Component': return ['Where can I buy it?', 'What are its stats?', 'How do I craft it?'];
      case 'Commodity': return ['Where do I sell it?', 'Where can I buy it?', 'Where do I mine it?'];
      case 'Ore': return ['Where do I mine it?', 'Where do I sell it?', 'What is it used to craft?'];
      case 'Blueprint': return ['How do I craft it?'];
      case 'Item': return ['Where can I buy it?', 'Where do I sell it?', 'How do I craft it?'];
      case 'Wikelo trade': return ['What does Wikelo want for it?'];
      default: return [];
    }
  }

  document.addEventListener('keydown', (e) => {
    if (Keys.hit(e, 'chat')) { e.preventDefault(); toggle(); }
    else if (e.key === 'Escape' && panel && panel.classList.contains('in') && !document.querySelector('.srch')) close();
  });

  return { open, close, toggle, talk: (tell) => mic(tell) };
})();
