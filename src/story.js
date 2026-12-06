// Chapter files are markdown with a small front matter block and a few directives.
//
//   ---
//   id: c001
//   title: The Rain and the Kitten
//   quote: A beginning beneath a grey sky.      (optional)
//   ---
//   Plain paragraphs are narration, separated by blank lines. *italics* and **bold** work.
//
//   @say Joel | “Spoken line.”        dialogue, shown with the speaker's name
//   @codex Text                       a system-voice aside
//
// A paragraph starting with "> " is a quote. Battles, rewards and party joins are not written in the text:
// the quest system attaches them from content/index.json (level, boss, join).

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
  return { meta, blocks };
}

function parseDirective(line) {
  const sp = line.indexOf(' ');
  const name = (sp < 0 ? line : line.slice(0, sp)).slice(1);
  const rest = sp < 0 ? '' : line.slice(sp + 1).trim();
  switch (name) {
    case 'say': {
      const i = rest.indexOf(' | ');
      if (i < 0) throw new Error('@say needs "Speaker | text"');
      return { type: 'say', speaker: rest.slice(0, i).trim(), text: rest.slice(i + 3).trim() };
    }
    case 'codex': return { type: 'codex', text: rest };
    default: throw new Error('Unknown directive @' + name);
  }
}

// Inline markdown to safe HTML: escape first, then apply emphasis.
export function inline(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>');
}
