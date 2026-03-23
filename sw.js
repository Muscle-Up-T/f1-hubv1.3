const CACHE = 'f1hub-v2';
const API_CACHE = 'f1hub-api-v1';
const CORE  = ['/', '/index.html.html', '/manifest.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE && k !== API_CACHE).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const url = e.request.url;

  // Network-first for our own API endpoints — cache response as offline fallback
  if (url.includes('/api/news') || url.includes('/api/live')) {
    e.respondWith(
      fetch(e.request)
        .then(res => {
          const clone = res.clone();
          caches.open(API_CACHE).then(c => c.put(e.request, clone));
          return res;
        })
        .catch(() => caches.match(e.request).then(cached => cached || new Response('{"articles":[],"isLive":false}', { headers: { 'Content-Type': 'application/json' } })))
    );
    return;
  }

  // External APIs & fonts — network only, empty fallback
  if (url.includes('api.openf1.org') || url.includes('ergast.com') ||
      url.includes('fonts.googleapis.com')) {
    e.respondWith(fetch(e.request).catch(() => new Response('')));
    return;
  }

  // Static assets — cache first, network fallback
  e.respondWith(
    caches.match(e.request).then(cached => cached || fetch(e.request))
  );
});
