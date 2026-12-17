/**
 * OOKM Fitness Volume Tracker - Offline-First Service Worker
 * Precaches all app shell assets + local wger exercise dataset so the app
 * runs 100% offline with zero external network dependencies.
 */

const CACHE_NAME = 'ookm-volume-tracker-v20';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css',
  './css/theme-bold-v3.css',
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
  './icons/apple-touch-icon.png',
  './assets/theme-bold/ookm-logo-lockup.svg',
  './assets/theme-bold/ookm-logo-mark.svg',
  './assets/theme-bold/bg-gym-desktop.webp',
  './assets/theme-bold/bg-gym-mobile.webp',
  './assets/theme-bold/BebasNeue-Bold.otf'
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

  const isCode = request.mode === 'navigate' || /\.(?:html|js|css|webmanifest)$/.test(url.pathname);
  event.respondWith(
    caches.match(request).then((cached) => {
      const fetchPromise = fetch(request, isCode ? { cache: 'no-store' } : undefined)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic') {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => null);

      if (isCode) return fetchPromise.then((res) => res || cached || caches.match('./index.html'));
      if (cached) return cached;
      return fetchPromise.then((res) => res || caches.match('./index.html'));
    })
  );
});
