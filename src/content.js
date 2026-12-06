// Loads the chapter index and chapter files, caching parsed chapters.
import { parseChapter } from './story.js';

let index = null;
const cache = new Map();

export async function loadIndex(fetchFn = fetch) {
  if (!index) index = await (await fetchFn('content/index.json')).json();
  return index;
}

export function chapterList() {
  return index.books.flatMap((b) => b.chapters.map((c) => ({ ...c, book: b.title })));
}

export async function loadChapter(id, fetchFn = fetch) {
  if (cache.has(id)) return cache.get(id);
  await loadIndex(fetchFn);
  const entry = chapterList().find((c) => c.id === id);
  if (!entry) throw new Error('No such chapter: ' + id);
  const res = await fetchFn(entry.file);
  if (!res.ok) throw new Error('Could not load ' + entry.file);
  const ch = { ...parseChapter(await res.text()), book: entry.book };
  cache.set(id, ch);
  return ch;
}
