// Service worker for The Aethon Codex.
// Bump CACHE_VERSION whenever code, styles or chapter text change so players get the new files.
// The shell list is checked against the files on disk by tests/check-project.js.
const CACHE_VERSION = 'aethon-codex-v13-0';
const SHELL = [
  './',
  'index.html',
  'styles.css',
  'manifest.json',
  'content/index.json',
  'src/content.js',
  'src/data/characters.js',
  'src/engine/battle.js',
  'src/engine/progress.js',
  'src/engine/rng.js',
  'src/main.js',
  'src/state.js',
  'src/story.js',
  'content/book1/01-the-summoning.md',
  'content/book1/02-the-arrival.md',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  const isArt = new URL(req.url).pathname.includes('/assets/');
  const store = (res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE_VERSION).then((c) => c.put(req, copy)); }
    return res;
  };
  // art: cache first. code and text: network first so updates show, cache as the offline fallback.
  event.respondWith(isArt
    ? caches.match(req).then((hit) => hit || fetch(req).then(store))
    : fetch(req).then(store).catch(() => caches.match(req)));
});
