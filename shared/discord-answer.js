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

  // The answer's HTML -> a small tree, without a browser (the same code runs in the Supabase
  // function, supabase/functions/discord). Answers are the assistant's own simple HTML.
  const VOID = new Set(['BR', 'HR', 'IMG', 'INPUT', 'WBR', 'META', 'LINK', 'SOURCE', 'COL', 'AREA', 'BASE', 'EMBED', 'PARAM', 'TRACK']);
  const DROP = new Set(['DETAILS', 'SCRIPT', 'STYLE', 'BUTTON']);
  const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', middot: '·', times: '×', rarr: '→', larr: '←', hellip: '…', ndash: '–', mdash: '—', bull: '•', deg: '°', copy: '©', reg: '®', trade: '™' };
  const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m; }
    return Object.prototype.hasOwnProperty.call(NAMED, e.toLowerCase()) ? NAMED[e.toLowerCase()] : m;
  });
  function parse(html) {
    const root = { nodeType: 1, tagName: 'DIV', childNodes: [], cls: '' };
    const stack = [root];
    const re = /<!--[\s\S]*?-->|<\/\s*([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:\s+[^\s"'>\/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*(\/?)>|([^<]+|<)/g;
    let m;
    while ((m = re.exec(String(html)))) {
      const top = stack[stack.length - 1];
      if (m[5] !== undefined) top.childNodes.push({ nodeType: 3, nodeValue: decode(m[5]) });
      else if (m[2]) {
        const tag = m[2].toUpperCase(), cl = /\sclass\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i.exec(m[3] || '');
        const el = { nodeType: 1, tagName: tag, childNodes: [], cls: cl ? decode(cl[1] ?? cl[2] ?? cl[3]) : '' };
        top.childNodes.push(el);
        if (!VOID.has(tag) && !m[4]) stack.push(el);
      } else if (m[1]) {
        const tag = m[1].toUpperCase();
        for (let i = stack.length - 1; i > 0; i--) if (stack[i].tagName === tag) { stack.length = i; break; }
      }
    }
    return root;
  }
  const dropped = (n) => DROP.has(n.tagName) || /(^|\s)aic-(acts|also)(\s|$)/.test(n.cls);
  const textOf = (n) => (n.nodeType === 3 ? n.nodeValue : n.childNodes.map(textOf).join(''));

  // The answer's HTML -> Discord markdown: bold, lists, line breaks; tables as lines.
  function toMarkdown(html) {
    const box = parse(html);
    const walk = (n) => {
      if (n.nodeType === 3) return esc(n.nodeValue.replace(/\s+/g, ' '));
      if (n.nodeType !== 1 || dropped(n)) return '';
      const inner = () => n.childNodes.map(walk).join('');
      switch (n.tagName) {
        case 'B': case 'STRONG': { const t = inner().trim(); return t ? `**${t}**` : ''; }
        case 'I': case 'EM': { const t = inner().trim(); return t ? `*${t}*` : ''; }
        case 'CODE': return '`' + textOf(n).replace(/`/g, "'") + '`';
        case 'BR': return '\n';
        case 'LI': return '\n• ' + inner().trim();
        case 'UL': case 'OL': return inner() + '\n';
        case 'P': case 'DIV': return '\n' + inner().trim() + '\n';
        case 'TR': return '\n' + n.childNodes.filter((c) => c.nodeType === 1).map((c) => walk(c).trim()).filter(Boolean).join(' · ');
        case 'TABLE': return inner() + '\n';
        case 'A': return inner();
        default: return inner();
      }
    };
    return walk(box).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  return Object.assign(answer, { toMarkdown });
})();
