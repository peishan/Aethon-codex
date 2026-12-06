// One-off importer: converts chapters-data.js from the Legends of Daybreak v2 repo into this
// project's markdown chapters. Usage:
//   node tools/import-journey.mjs <path to journey2daybreak/chapters-data.js>
// Safe to re-run: it rewrites content/story/ and content/index.json from the source each time.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const src = process.argv[2];
if (!src) { console.error('usage: node tools/import-journey.mjs <chapters-data.js>'); process.exit(1); }
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ctx = {};
vm.runInNewContext(fs.readFileSync(src, 'utf8') + '\n;this.CHAPTERS = CHAPTERS;', ctx);
const chapters = ctx.CHAPTERS;

const outDir = path.join(root, 'content', 'story');
// Chapters written in this project (front matter "written: true") are kept as they are; the source only has summaries for them.
const kept = new Map();
if (fs.existsSync(outDir)) for (const f of fs.readdirSync(outDir)) {
  const text = fs.readFileSync(path.join(outDir, f), 'utf8');
  if (/^written: true$/m.test(text)) kept.set(Number(text.match(/^number: (\d+)$/m)[1]), text);
}
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
const one = (s) => String(s ?? '').replace(/\s*\n\s*/g, ' ').trim();
const pad = (n) => String(n).padStart(3, '0');
const entries = [];
let summaryOnly = [];

// Party members by the name the source uses for them.
const MEMBER_IDS = { 'san': 'san', 'joel': 'joel', 'aisyah': 'aisyah', 'eliz': 'eliz', 'mezstorm': 'mezstorm', 'senedra': 'senedra',
  'zaki': 'zaki', 'soel': 'soel', 'ser aldric': 'aldric', 'sister wren': 'wren' };
const joinIds = (s) => String(s || '').split(',').map((n) => n.trim().toLowerCase()).filter(Boolean).map((n) => {
  if (!MEMBER_IDS[n]) throw new Error('unknown party member in join: ' + n);
  return MEMBER_IDS[n];
});
// Level needed to start each chapter. The source sets levels for chapters 1-8; after that the
// requirement keeps climbing by one level per three chapters so every stretch has some hunting in it.
let lastLevel = 1;
const requiredLevel = (c) => {
  const lvl = c.unlock || (c.id <= 8 ? lastLevel : 16 + Math.floor((c.id - 8) / 3));
  lastLevel = Math.max(lastLevel, lvl);
  return lastLevel;
};

for (const c of chapters) {
  const fm = ['---', `id: c${pad(c.id)}`, `number: ${c.id}`, `title: ${one(c.title)}`];
  if (c.quote) fm.push(`quote: ${one(c.quote)}`);
  if (c.summary) fm.push(`summary: ${one(c.summary)}`);
  const level = requiredLevel(c);
  const joins = joinIds(c.join);
  fm.push(`level: ${level}`);
  if (joins.length) fm.push(`join: ${joins.join(', ')}`);
  if (c.boss && c.bossName) fm.push(`boss: ${one(c.bossName)}`);
  if (c.boss && c.bossArt) fm.push(`bossArt: ${path.basename(c.bossArt)}`);
  fm.push('---');
  const body = [];
  if (kept.has(c.id)) {
    // keep the hand-written chapter, refreshing only the computed level
    const file = `content/story/${pad(c.id)}-${slug(c.title)}.md`;
    fs.writeFileSync(path.join(root, file), kept.get(c.id).replace(/^level: .*$/m, `level: ${level}`));
    const e = { id: `c${pad(c.id)}`, number: c.id, title: one(c.title), file, level, written: true };
    if (c.boss && c.bossName) e.boss = one(c.bossName);
    if (joins.length) e.join = joins;
    entries.push(e);
    continue;
  }
  if (c.scenes && c.scenes.length) {
    for (const [speaker, text] of c.scenes) {
      const t = one(text);
      if (/^(@|---|> )/.test(t)) throw new Error(`chapter ${c.id}: text starts with a directive character`);
      body.push(speaker === 'Narrator' ? t : `@say ${one(speaker)} | ${t}`);
    }
  } else {
    summaryOnly.push(c.id);
    body.push(one(c.summary) || 'This chapter has not been written yet.');
  }
  const file = `content/story/${pad(c.id)}-${slug(c.title)}.md`;
  fs.writeFileSync(path.join(root, file), fm.join('\n') + '\n' + body.join('\n\n') + '\n');
  const e = { id: `c${pad(c.id)}`, number: c.id, title: one(c.title), file, level };
  if (c.boss && c.bossName) e.boss = one(c.bossName);
  if (joins.length) e.join = joins;
  if (!(c.scenes && c.scenes.length)) e.draft = true;
  entries.push(e);
}
fs.writeFileSync(path.join(root, 'content', 'index.json'),
  JSON.stringify({ books: [{ id: 'daybreak', title: 'Legends of Daybreak', chapters: entries }] }, null, 2) + '\n');
console.log(`imported ${entries.length} chapters (${kept.size} hand-written kept); ${summaryOnly.length} have only a summary: ${summaryOnly.join(', ') || 'none'}`);
