/* ==========================================================================
   SANCTUARY 2.0 — Offline PWA Service Worker (Cache v4)
   ========================================================================== */

const CACHE_NAME = 'sanctuary-2-cache-v10';
const APP_SHELL = [
  './',
  './index.html',
  './projector.html',
  './stage.html',
  './overlay.html',
  './remote.html',
  './manifest.json',
  './css/style.css',
  './css/sanctuary-theme.css',
  './css/responsive.css',
  './js/app-db.js',
  './js/storage.js',
  './js/live-sync.js',
  './js/app.js',
  './js/sanctuary-studio.js',
  './js/bible-studio.js',
  './assets/icons/logo.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request, { cache: 'no-store' })
      .then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
