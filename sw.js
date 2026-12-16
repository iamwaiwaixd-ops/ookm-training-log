/**
 * OOKM Fitness Volume Tracker - Offline-First Service Worker
 * Precaches all app shell assets + local wger exercise dataset so the app
 * runs 100% offline with zero external network dependencies.
 */

const CACHE_NAME = 'ookm-volume-tracker-v15';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css',
  './js/app.js',
  './js/i18n.js',
  './js/db.js',
  './js/backup.js',
  './js/exercises.js',
  './js/muscle-sim-map.js',
  './js/analytics.js',
  './js/timer.js',
  './js/charts.js',
  './js/ui.js',
  './js/views/today.js',
  './js/views/analytics.js',
  './js/views/history.js',
  './js/views/settings.js',
  './data/wger-exercises.json',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Cache-first for offline reliability; refresh cache in background when online
  event.respondWith(
    caches.match(request).then((cached) => {
      const fetchPromise = fetch(request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => null);

      if (cached) return cached;
      return fetchPromise.then((res) => res || caches.match('./index.html'));
    })
  );
});
