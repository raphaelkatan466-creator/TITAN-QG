/* TITAN QG offline app shell. Cloud account actions still require a network connection. */
const CACHE_NAME = 'titan-qg-shell-v1';
const BASE_URL = new URL('./', self.location).pathname;
const CORE_ASSETS = [
  BASE_URL,
  BASE_URL + 'manifest.webmanifest',
  BASE_URL + 'favicon.svg',
  BASE_URL + 'favicon-48.png',
  BASE_URL + 'apple-touch-icon.png',
  BASE_URL + 'icon-192.png',
  BASE_URL + 'icon-512.png',
  BASE_URL + 'icon-512-maskable.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(CORE_ASSETS);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith('titan-qg-shell-') && key !== CACHE_NAME)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(BASE_URL)) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(BASE_URL, response.clone());
          await cache.put(request, response.clone());
        }
        return response;
      } catch {
        return (await caches.match(request)) ||
          (await caches.match(BASE_URL)) ||
          new Response('TITAN QG est hors connexion. Reconnecte-toi pour synchroniser tes données.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' }
          });
      }
    })());
    return;
  }

  if (['script', 'style', 'image', 'font'].includes(request.destination)) {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    })());
  }
});
