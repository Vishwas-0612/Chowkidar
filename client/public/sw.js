const CACHE_NAME = 'chaowkidar-shell-v2';
const PRECACHE_MEDIA = [
  '/manifest.webmanifest',
  '/audio/en/partB_urgent.mp3',
  '/audio/hi/partB_urgent.mp3',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_MEDIA).catch(() => {})),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || event.request.url.includes('/api/')) {
    return;
  }

  // Always network-first for HTML navigations so hashed Vite assets never go stale
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(() => caches.match('/')),
    );
    return;
  }

  // Cache-first only for immutable audio & manifest assets
  if (event.request.url.includes('/audio/') || event.request.url.endsWith('/manifest.webmanifest')) {
    event.respondWith(
      caches.match(event.request).then((cached) => cached || fetch(event.request)),
    );
  }
});
