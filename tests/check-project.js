// Consistency checks: every chapter parses, directives reference real things,
// the service worker precache matches the files on disk, and referenced files exist.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseChapter } from '../src/story.js';
import { CHARACTERS, ENEMIES, ITEMS } from '../src/data/characters.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const has = (f) => fs.existsSync(path.join(root, f));
let errors = 0, warnings = 0;
const fail = (m) => { errors++; console.error('ERROR   ' + m); };
const warn = (m) => { warnings++; console.warn('warning ' + m); };

const index = JSON.parse(rd('content/index.json'));
const ids = new Set();
for (const book of index.books) for (const entry of book.chapters) {
  if (ids.has(entry.id)) fail('duplicate chapter id ' + entry.id);
  ids.add(entry.id);
  if (!has(entry.file)) { fail('missing chapter file ' + entry.file); continue; }
  let ch;
  try { ch = parseChapter(rd(entry.file)); } catch (e) { fail(`${entry.file}: ${e.message}`); continue; }
  if (ch.meta.id !== entry.id) fail(`${entry.file}: front matter id "${ch.meta.id}" does not match index id "${entry.id}"`);
  if (ch.meta.art && !has(ch.meta.art)) warn(`${entry.file}: art file ${ch.meta.art} is missing (the game skips it)`);
  const words = ch.blocks.filter((b) => b.type === 'prose').join(' ').split(/\s+/).length;
  for (const b of ch.blocks) {
    if (b.type === 'join' && !CHARACTERS[b.id]) fail(`${entry.file}: @join unknown character ${b.id}`);
    if (b.type === 'battle') for (const e of b.enemies) if (!ENEMIES[e]) fail(`${entry.file}: @battle unknown enemy ${e}`);
    if (b.type === 'reward') for (const i of b.items) if (!ITEMS[i]) fail(`${entry.file}: @reward unknown item ${i}`);
  }
}
for (const book of index.books) for (const entry of book.chapters) {
  if (!has(entry.file)) continue;
  const next = parseChapter(rd(entry.file)).meta.next;
  if (next && !ids.has(next)) fail(`${entry.file}: next chapter "${next}" does not exist`);
}
for (const c of Object.values(CHARACTERS)) if (!has(c.portrait)) warn(`portrait missing for ${c.id}: ${c.portrait}`);

// service worker precache vs. disk
const sw = rd('sw.js');
const listed = [...sw.matchAll(/^\s*'([^']+)',?$/gm)].map((m) => m[1]).filter((f) => f !== './');
for (const f of listed) if (!has(f)) fail('sw.js lists missing file ' + f);
const walk = (d) => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
for (const f of [...walk('src'), ...walk('content')]) if (!listed.includes(f)) fail(`${f} is not in the sw.js precache list`);
// index.html references
for (const m of rd('index.html').matchAll(/(?:src|href)="([^"#?]+)"/g)) if (!/^https?:/.test(m[1]) && !has(m[1])) fail('index.html references missing ' + m[1]);
for (const icon of JSON.parse(rd('manifest.json')).icons) if (!has(icon.src)) fail('manifest icon missing ' + icon.src);

console.log(`project check: ${ids.size} chapters, ${errors} errors, ${warnings} warnings`);
process.exit(errors ? 1 : 0);
