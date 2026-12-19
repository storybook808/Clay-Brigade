// Cache-first service worker so Clay Brigade works offline once installed.
// GitHub Pages shares one origin across a user's sites, so only this game's own caches are ever deleted.
const CACHE = 'claybrigade-v17';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './docs/cover.jpg', './music/menu.mp3', './music/main.mp3', './music/clockwork.mp3', './music/clockwork.jpg', './music/siege.mp3', './music/siege.jpg', './music/boss.mp3'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('claybrigade-') && k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // The in-game update check must reach the server, never this cache.
  if (new URL(e.request.url).searchParams.has('upd')) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
