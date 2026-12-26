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
//   @choice Prompt | ACCEPT | DECLINE !     a system popup. An option ending in " !" is a wrong answer: the Codex
//                                           rejects it with an error and asks again until a right one is chosen.
//   @choice Prompt | OBSERVE => reply | TOUCH => reply     free choice; each option may carry a system reply.
//   An option written "error: text" sets the rejection message for the wrong answers.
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
    case 'choice': {
      const parts = rest.split(' | ').map((x) => x.trim()).filter(Boolean);
      const prompt = parts.shift();
      let error = null;
      const options = [];
      for (const part of parts) {
        if (/^error:/i.test(part)) { error = part.replace(/^error:\s*/i, ''); continue; }
        const [head, ...r] = part.split(' => ');
        const wrong = /\s!$/.test(head);
        options.push({ label: head.replace(/\s!$/, '').trim(), wrong, reply: r.join(' => ').trim() || null });
      }
      if (!prompt || options.length < 2) throw new Error('@choice needs a prompt and at least two options');
      if (options.every((o) => o.wrong)) throw new Error('@choice needs at least one right option');
      return { type: 'choice', prompt, options, error };
    }
    default: throw new Error('Unknown directive @' + name);
  }
}

// Inline markdown to safe HTML: escape first, then apply emphasis.
export function inline(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>');
}
