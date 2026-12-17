const CACHE_NAME = 'poketracker-v4';
const APP_SHELL = [
  './',
  './index.html',
  './style.css',
  './data.js',
  './quest.js',
  './terrain.js',
  './scene.js',
  './vendor/three.module.min.js',
  './app.js',
  './manifest.json',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith('poketracker-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    let response;
    try {
      // Always check the server for fresh code; images can use the normal cache.
      response = await fetch(request, /\.png$/.test(url.pathname) ? undefined : { cache: 'no-cache' });
    } catch (error) {
      if (cached) return cached;
      if (request.mode === 'navigate') {
        const fallback = await cache.match(new URL('./index.html', self.registration.scope));
        if (fallback) return fallback;
      }
      throw error;
    }

    if (response.ok && response.type === 'basic') {
      const cacheKey = request.mode === 'navigate'
        ? new URL('./index.html', self.registration.scope)
        : request;
      try {
        await cache.put(cacheKey, response.clone());
      } catch (error) {
        console.error('PokéTracker could not cache an app resource.', error);
      }
    }
    return response;
  })());
});
