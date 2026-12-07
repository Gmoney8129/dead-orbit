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
        <button class="aic-btn" data-act="clear" title="New conversation">${UI.icons.sync || '↺'}</button>
        <button class="aic-btn" data-act="close" title="Close (Esc)">✕</button>
      </header>
      <div class="aic-log" aria-live="polite"></div>
      <form class="aic-form">
        <textarea rows="1" placeholder="Ask about a ship, part, ore, blueprint, commodity or Wikelo…" spellcheck="false"></textarea>
        <button type="submit" class="aic-send" title="Ask (Enter)">${UI.icons.send || '➤'}</button>
      </form>`;
    document.body.appendChild(panel);
    const input = panel.querySelector('textarea');
    panel.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); send(input.value); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input.value); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'ArrowUp' && !input.value) { const mine = msgs.filter((m) => m.who === 'me'); if (mine.length) { e.preventDefault(); input.value = mine[mine.length - 1].text; } }
    });
    input.addEventListener('input', grow);
    panel.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act], [data-ask], [data-go-i], [data-other]');
      if (!b) return;
      if (b.dataset.act === 'close') close();
      else if (b.dataset.act === 'clear') { msgs.length = 0; last = null; paint(); input.focus(); }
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
    paint();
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
  async function ask(q, forced, intent) {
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
  }

  const OPEN = { Ship: 'Open in Ships', Component: 'Open in Parts', Commodity: 'Open in Trade', Ore: 'Open in Mining', 'Mining spot': 'Open in Mining', Blueprint: 'Open in Crafting', 'Wikelo trade': 'Open in Wikelo', 'Wikelo item': 'Open in Wikelo', Page: 'Open', Mission: 'Open mission' };
  const TAB = { shipyard: 'Ships', parts: 'Parts', trade: 'Trade', mining: 'Mining', crafting: 'Crafting', wikelo: 'Wikelo', dps: 'DPS', countdown: 'Countdown', blueprints: 'Blueprints', fleet: 'My Fleet' };

  function paint() {
    const log = panel.querySelector('.aic-log');
    if (!msgs.length) {
      log.innerHTML = `<div class="aic-hello">
          <div class="aic-big">${UI.icons.ai || ''}</div>
          <p>${Assistant.HELP}</p>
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
      const next = isLast && hit ? followUps(hit).map((s) => `<button class="aic-chip ghost" data-ask="${esc(s)}">${esc(s)}</button>`).join('') : '';
      return `<div class="aic-msg ai"><div class="aic-bub">${a.html}${why}${open || others ? `<div class="aic-acts">${open}</div>${others}` : ''}</div>${next ? `<div class="aic-next">${next}</div>` : ''}</div>`;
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
      case 'Wikelo trade': return ['What does Wikelo want for it?'];
      default: return [];
    }
  }

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'j') { e.preventDefault(); toggle(); }
    else if (e.key === 'Escape' && panel && panel.classList.contains('in') && !document.querySelector('.srch')) close();
  });

  return { open, close, toggle };
})();
