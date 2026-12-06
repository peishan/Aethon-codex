// Consistency checks: every chapter file parses and matches the index, party joins and bosses are valid,
// levels never go down, the service-worker start-up list matches the code on disk, and referenced files exist.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseChapter } from '../src/story.js';
import { CHARACTERS, PORTRAIT_KEYS, portraitFor } from '../src/data/characters.js';
import { bossArtKey, ZONES } from '../src/data/enemies.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const has = (f) => fs.existsSync(path.join(root, f));
let errors = 0, warnings = 0;
const fail = (m) => { errors++; console.error('ERROR   ' + m); };
const warn = (m) => { warnings++; console.warn('warning ' + m); };

const index = JSON.parse(rd('content/index.json'));
const entries = index.books.flatMap((b) => b.chapters);
const ids = new Set(), numbers = new Set();
let prevLevel = 0, drafts = 0, written = 0, words = 0, speakers = new Set();
const missingBossArt = new Set();
for (const e of entries) {
  if (ids.has(e.id)) fail('duplicate chapter id ' + e.id);
  ids.add(e.id);
  if (numbers.has(e.number)) fail('duplicate chapter number ' + e.number);
  numbers.add(e.number);
  if (!(e.level >= prevLevel)) fail(`${e.id}: required level ${e.level} is lower than the chapter before (${prevLevel})`);
  prevLevel = e.level;
  for (const j of e.join || []) if (!CHARACTERS[j]) fail(`${e.id}: join of unknown character ${j}`);
  if (e.draft) drafts++;
  if (e.written) written++;
  if (!has(e.file)) { fail('missing chapter file ' + e.file); continue; }
  let ch;
  try { ch = parseChapter(rd(e.file)); } catch (err) { fail(`${e.file}: ${err.message}`); continue; }
  if (ch.meta.id !== e.id) fail(`${e.file}: front matter id "${ch.meta.id}" does not match index id "${e.id}"`);
  if (Number(ch.meta.number) !== e.number) fail(`${e.file}: front matter number does not match the index`);
  if (!ch.blocks.length) fail(`${e.file}: chapter has no text`);
  for (const b of ch.blocks) {
    if (b.type === 'say') speakers.add(b.speaker);
    if (b.type === 'prose' || b.type === 'say') words += b.text.split(/\s+/).length;
  }
  if (e.boss && !has(`assets/bosses/${bossArtKey(e.boss)}.jpg`)) missingBossArt.add(e.boss);
}
for (let i = 1; i <= entries.length; i++) if (!numbers.has(i)) fail('chapter numbers are not contiguous: missing ' + i);
if (missingBossArt.size) warn(`no boss art (the game shows an icon): ${[...missingBossArt].join(', ')}`);
for (const c of Object.values(CHARACTERS)) if (!has(c.portrait)) warn(`portrait missing for ${c.id}: ${c.portrait}`);
for (const z of ZONES) if (!has(z.art)) warn(`zone art missing: ${z.art}`);
const noFace = [...speakers].filter((s) => !portraitFor(s));
if (noFace.length) console.log(`note: speakers without a portrait (name only): ${noFace.join(', ')}`);

// service worker start-up list vs. code on disk
const sw = rd('sw.js');
const listed = [...sw.matchAll(/^\s*'([^']+)',?$/gm)].map((m) => m[1]).filter((f) => f !== './');
for (const f of listed) if (!has(f)) fail('sw.js lists missing file ' + f);
const walk = (d) => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap((x) =>
  x.isDirectory() ? walk(path.join(d, x.name)) : [path.join(d, x.name)]);
for (const f of walk('src')) if (!listed.includes(f)) fail(`${f} is not in the sw.js start-up list`);
for (const m of rd('index.html').matchAll(/(?:src|href)="([^"#?]+)"/g)) if (!/^https?:/.test(m[1]) && !has(m[1])) fail('index.html references missing ' + m[1]);
for (const icon of JSON.parse(rd('manifest.json')).icons) if (!has(icon.src)) fail('manifest icon missing ' + icon.src);

console.log(`project check: ${entries.length} chapters (${written} newly written drafts, ${drafts} summary-only), ~${words.toLocaleString()} words, ${errors} errors, ${warnings} warnings`);
process.exit(errors ? 1 : 0);
