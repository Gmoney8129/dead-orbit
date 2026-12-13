// Answers for the Discord bot (src/logic/discord/bot.js asks through main.js). Same assistant
// as the AI panel, in public mode: game data only, never the crew's missions, roster,
// requests or fleet, because a Discord server can have people outside the crew.
window.DiscordAnswer = (() => {
  const last = new Map(); // "channel:user" -> what they asked about last, for follow-ups
  const CREW = /\b(missions?|ops|operations?|events?|rsvp\w*|signed up|crew|members?|roster|online|ranks?|requests?|my fleet|our fleet|who has|who is (in|on|online))\b/i;

  async function answer(q, key) {
    if (!window.Assistant || !window.Search) return 'The app is still starting. Ask again in a moment.';
    const ctx = { last: last.get(key) || null, public: true };
    const a = await Search.withoutCrew(() => Assistant.ask(String(q || '').slice(0, 300), ctx));
    if (a.hit && a.hit.kind !== 'Mission') {
      last.set(key, a.base || a.hit);
      if (last.size > 300) last.delete(last.keys().next().value);
    }
    // Questions about the crew itself get a plain "that stays in the app", not a stray match.
    if (CREW.test(String(q)) && (!a.hit || a.hit.kind === 'Page' || a.hit.kind === 'Mission')) {
      return 'Crew missions, members, requests and fleets stay inside the Dead Orbit app. Here I answer Star Citizen questions: ships, trade, mining, crafting, parts and Wikelo.';
    }
    let text = toMarkdown(a.html || '');
    const others = (a.others || []).filter((o) => o.kind !== 'Mission').map((o) => o.name);
    if (others.length) text += `\n-# Also matched: ${others.slice(0, 5).map(esc).join(', ')}`;
    return text;
  }

  // Discord treats * _ ` ~ | > \ as formatting; data text is shown as typed.
  const esc = (s) => String(s).replace(/[\\*_`~|>]/g, '\\$&');

  // The answer's HTML -> Discord markdown: bold, lists, line breaks; tables as lines.
  function toMarkdown(html) {
    const box = document.createElement('div');
    box.innerHTML = html;
    box.querySelectorAll('details, script, style, button, .aic-acts, .aic-also').forEach((el) => el.remove());
    const walk = (n) => {
      if (n.nodeType === 3) return esc(n.nodeValue.replace(/\s+/g, ' '));
      if (n.nodeType !== 1) return '';
      const inner = () => [...n.childNodes].map(walk).join('');
      switch (n.tagName) {
        case 'B': case 'STRONG': { const t = inner().trim(); return t ? `**${t}**` : ''; }
        case 'I': case 'EM': { const t = inner().trim(); return t ? `*${t}*` : ''; }
        case 'CODE': return '`' + n.textContent.replace(/`/g, "'") + '`';
        case 'BR': return '\n';
        case 'LI': return '\n• ' + inner().trim();
        case 'UL': case 'OL': return inner() + '\n';
        case 'P': case 'DIV': return '\n' + inner().trim() + '\n';
        case 'TR': return '\n' + [...n.children].map((c) => walk(c).trim()).filter(Boolean).join(' · ');
        case 'TABLE': return inner() + '\n';
        case 'A': return inner();
        default: return inner();
      }
    };
    return walk(box).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  return Object.assign(answer, { toMarkdown });
})();
