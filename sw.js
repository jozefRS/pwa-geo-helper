// sw.js — Service Worker de la demo de geolocalización.
// Cachea el app shell, incluido ./geo-helper.js en el precaché,
// para que la página funcione sin conexión.
// 100% Vanilla JS. Sin librerias externas.
// Toda la asincronia usa new Promise(), .then(), .catch() y Promise.all().

var CACHE_NAME = 'pwa-geo-v1';
var APP_SHELL = [
  './',
  './index.html',
  './geo-helper.js',
  './manifest.webmanifest'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(APP_SHELL);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      var trabajos = keys.map(function (key) {
        if (key !== CACHE_NAME) {
          return caches.delete(key);
        }
        return Promise.resolve(true);
      });
      return Promise.all(trabajos);
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') {
    return;
  }
  event.respondWith(
    caches.match(event.request).then(function (cached) {
      if (cached) {
        return cached;
      }
      return fetch(event.request).then(function (response) {
        var copy = response.clone();
        caches.open(CACHE_NAME).then(function (cache) {
          cache.put(event.request, copy);
        }).catch(function () {
          // Si el cache falla, la respuesta sigue sirviendo.
        });
        return response;
      }).catch(function () {
        return caches.match('./index.html');
      });
    })
  );
});
