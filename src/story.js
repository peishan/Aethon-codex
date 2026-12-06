// Chapter files are markdown with a small front matter block and a few directives.
//
//   ---
//   id: b1c1
//   title: The Summoning
//   quote: Some journeys are not chosen.
//   art: assets/art/b1c1.webp        (optional, shown at reading width, never the story itself)
//   next: b1c2                        (optional)
//   ---
//   Plain paragraphs, separated by blank lines. *italics* and **bold** work.
//
//   @join soel                        add a character to the party
//   @choice Label | flag=value | reply=Text shown after choosing   (consecutive lines form one choice)
//   @battle static_wisp,static_wisp   start a fight; reading continues on a win
//   @reward xp=60 gold=20 item=tonic  grants rewards
//   @codex Text                       a system-voice aside
//
// Anything else is prose. A paragraph starting with "> " is a quote.

export function parseChapter(text) {
  const m = text.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error('Chapter is missing front matter');
  const meta = {};
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(':');
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  for (const k of ['id', 'title']) if (!meta[k]) throw new Error(`Chapter front matter needs "${k}"`);

  const blocks = [];
  const paras = m[2].split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  for (const p of paras) {
    const lines = p.split('\n');
    if (!lines[0].startsWith('@')) {
      blocks.push(p.startsWith('> ') ? { type: 'quote', text: p.replace(/^> ?/gm, '') } : { type: 'prose', text: lines.join(' ') });
      continue;
    }
    for (const line of lines) blocks.push(parseDirective(line.trim()));
  }
  return { meta, blocks: groupChoices(blocks) };
}

function parseDirective(line) {
  const sp = line.indexOf(' ');
  const name = (sp < 0 ? line : line.slice(0, sp)).slice(1);
  const rest = sp < 0 ? '' : line.slice(sp + 1).trim();
  switch (name) {
    case 'join': return { type: 'join', id: rest };
    case 'codex': return { type: 'codex', text: rest };
    case 'battle': return { type: 'battle', enemies: rest.split(',').map((s) => s.trim()).filter(Boolean) };
    case 'reward': {
      const r = { type: 'reward', xp: 0, gold: 0, items: [] };
      for (const kv of rest.split(/\s+/)) {
        const [k, v] = kv.split('=');
        if (k === 'xp' || k === 'gold') r[k] = Number(v) || 0;
        else if (k === 'item') r.items.push(v);
      }
      return r;
    }
    case 'choice': {
      const [label, ...parts] = rest.split('|').map((s) => s.trim());
      const c = { type: 'choiceOption', label, flag: null, value: true, reply: '' };
      for (const part of parts) {
        if (part.startsWith('reply=')) c.reply = part.slice(6);
        else if (part.includes('=')) { const [f, v] = part.split('='); c.flag = f; c.value = v; }
      }
      return c;
    }
    default: throw new Error('Unknown directive @' + name);
  }
}

function groupChoices(blocks) {
  const out = [];
  for (const b of blocks) {
    if (b.type === 'choiceOption') {
      const last = out[out.length - 1];
      if (last && last.type === 'choice') last.options.push(b); else out.push({ type: 'choice', options: [b] });
    } else out.push(b);
  }
  return out;
}

// Inline markdown to safe HTML: escape first, then apply emphasis.
export function inline(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>');
}
