// Service worker for The Aethon Codex.
// Bump CACHE_VERSION whenever a script, stylesheet or index.html changes so
// players receive the new files. Art under assets/ is cached as it is used and
// does not need a bump.
const CACHE_VERSION = 'aethon-codex-v13.0.0';
const SHELL = [
  './', 'index.html', 'styles.css', 'manifest.json',
  'scripts/01-config-and-haggling.js', 'scripts/02-save-system.js', 'scripts/03-spellbooks.js',
  'scripts/04-art-assets.js', 'scripts/05-game-data.js', 'scripts/06-equipment-and-loot.js',
  'scripts/07-party-roster.js', 'scripts/08-potions-afflictions.js', 'scripts/09-game-state-and-saves.js',
  'scripts/10-dice-and-party-helpers.js', 'scripts/11-battle.js', 'scripts/12-game-flow-and-traders.js',
  'scripts/13-explore-and-unmapped-road.js', 'scripts/14-navigation-and-quests.js',
  'scripts/15-inventory-and-crafting.js', 'scripts/16-party-ui-and-boot.js',
  'assets/icons/icon-192.png', 'assets/icons/icon-512.png'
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
  if (isArt) {
    // art: cache first, fill on demand
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE_VERSION).then((c) => c.put(req, copy)); }
      return res;
    })));
  } else {
    // code: network first so updates show up, cache as the offline fallback
    event.respondWith(fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE_VERSION).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req)));
  }
});
