// Offline shell for the AURUM demo: cache-first only for fonts and icons
// (content-stable), network-first for html/css/js so deploys and dev edits
// show up on next load; cache is the offline fallback.

const CACHE_NAME = 'aurum-shell-v2';
const CACHE_FIRST_PATTERN = /\/(assets\/fonts|icons)\//;
const SHELL_ASSETS = [
  '.',
  'css/style.css',
  'js/app.js',
  'js/ui.js',
  'js/wallet.js',
  'js/slot.js',
  'assets/fonts/cinzel-700.woff2',
  'assets/fonts/manrope-var.woff2',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (installEvent) => {
  installEvent.waitUntil(
    caches.open(CACHE_NAME).then((shellCache) => shellCache.addAll(SHELL_ASSETS)),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (activateEvent) => {
  activateEvent.waitUntil(
    caches.keys().then((cacheNames) => Promise.all(
      cacheNames.filter((cacheName) => cacheName !== CACHE_NAME)
        .map((staleCacheName) => caches.delete(staleCacheName)),
    )).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (fetchEvent) => {
  const { request } = fetchEvent;
  if (request.method !== 'GET') return;

  if (CACHE_FIRST_PATTERN.test(new URL(request.url).pathname)) {
    fetchEvent.respondWith(
      caches.match(request).then((cachedAsset) => cachedAsset ?? fetch(request)),
    );
    return;
  }

  fetchEvent.respondWith(
    fetch(request)
      .then((liveResponse) => {
        const responseCopy = liveResponse.clone();
        caches.open(CACHE_NAME).then((shellCache) => shellCache.put(request, responseCopy));
        return liveResponse;
      })
      .catch(() => caches.match(request).then((cachedAsset) => cachedAsset ?? caches.match('.'))),
  );
});
