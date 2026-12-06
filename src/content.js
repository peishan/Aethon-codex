// Loads the chapter index (small, has titles/levels/bosses) and individual chapter files on demand.
import { parseChapter } from './story.js';

let chapters = null;
const cache = new Map();

export async function loadIndex(fetchFn = fetch) {
  if (!chapters) {
    const idx = await (await fetchFn('content/index.json')).json();
    chapters = idx.books.flatMap((b) => b.chapters.map((c) => ({ ...c, book: b.title })));
  }
  return chapters;
}

export async function loadChapter(entry, fetchFn = fetch) {
  if (cache.has(entry.id)) return cache.get(entry.id);
  const res = await fetchFn(entry.file);
  if (!res.ok) throw new Error('Could not load ' + entry.file);
  const ch = parseChapter(await res.text());
  cache.set(entry.id, ch);
  return ch;
}
