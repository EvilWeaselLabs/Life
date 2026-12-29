'use strict';

// Offline cache for the app files; the data lives in IndexedDB, not here.
// Change this with every release so the whole app is downloaded fresh and swapped in at once.
const CACHE = 'life-1.52';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/util.js', 'js/dates.js', 'js/store.js', 'js/sync.js', 'js/people.js', 'js/events.js', 'js/gifts.js', 'js/jobs.js',
  'js/calendar.js', 'js/today.js', 'js/tags.js', 'js/connections.js', 'js/search.js', 'js/vcard.js', 'js/sample.js', 'js/weather.js', 'js/update.js', 'js/app.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});

// A new release waits until the page asks for it; it also tells the page its version.
self.addEventListener('message', e => {
  if (e.data === 'skip') self.skipWaiting();
  else if (e.data === 'version' && e.ports[0]) e.ports[0].postMessage(CACHE.replace(/^life-/, ''));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Serves the cached release; the data address and anything not cached go to the network.
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('/data')) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(req.mode === 'navigate' ? 'index.html' : req, { ignoreSearch: true });
    if (cached) return cached;
    try { return await fetch(req); } catch (err) { return new Response('Offline', { status: 503 }); }
  }));
});
