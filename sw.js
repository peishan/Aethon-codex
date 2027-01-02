// Service worker for The Aethon Codex.
// Bump CACHE_VERSION whenever code, styles or chapter text change so players get the new files.
// SHELL is the code needed to start offline; it is checked against the files on disk by tests/check-project.js.
// Chapters and art are cached the first time they are opened.
const CACHE_VERSION = 'aethon-codex-v14-43';
const SHELL = [
  './',
  'index.html',
  'styles.css',
  'manifest.json',
  'content/index.json',
  'src/content.js',
  'src/data/characters.js',
  'src/data/enemies.js',
  'src/data/scenes.js',
  'src/data/crops.js',
  'src/data/gear.js',
  'src/engine/gear.js',
  'src/audio.js',
  'src/engine/battle.js',
  'src/engine/progress.js',
  'src/engine/quests.js',
  'src/engine/rng.js',
  'src/main.js',
  'src/state.js',
  'src/story.js',
  'src/ui/battle.js',
  'src/ui/dom.js',
  'src/ui/hud.js',
  'src/ui/hunt.js',
  'src/ui/menu.js',
  'src/ui/party.js',
  'src/ui/quests.js',
  'src/ui/reader.js',
  'src/ui/status.js',
  'assets/icons/icon-192.png',
  'assets/splash/cover.jpg',
  'assets/icons/icon-512.png',
  'assets/icons/maskable-512.png',
  'assets/icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_VERSION).then(async (c) => {
    await c.addAll(SHELL);
    // every chapter is a small text file, so keep them all for offline reading (best effort, never blocks install)
    try {
      const idx = await (await fetch('content/index.json')).json();
      const files = idx.books.flatMap((b) => b.chapters.map((ch) => ch.file));
      await Promise.all(files.map((f) => c.add(f).catch(() => {})));
    } catch (e) { /* offline install of chapters is optional */ }
  }).then(() => self.skipWaiting()));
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
  const path = new URL(req.url).pathname;
  if (path.includes('/assets/audio/') || path.includes('/comic/')) return; // music and the comic stream from the network and are never cached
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
