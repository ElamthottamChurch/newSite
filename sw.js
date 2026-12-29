/**
 * Elamthottam Pally — Progressive Web App Service Worker
 *
 * Caching strategy:
 *   - Core app shell & public pages pre-cached on install.
 *   - HTML navigations & JSON/Sheet data: Network-first with cache fallback
 *     (and offline.html fallback for uncached pages when offline).
 *   - Same-origin static assets (CSS, JS, fonts, icons, images): Stale-while-revalidate.
 *   - Never caches news-admin.html, non-GET requests, or Apps Script endpoints.
 */
'use strict';

var CACHE_VERSION = 'elamthottam-pwa-v4';
var CORE_ASSETS = [
  './',
  './index.html',
  './about_church.html',
  './about_patron.html',
  './more_patron.html',
  './our_priests.html',
  './news.html',
  './offline.html',
  './site.webmanifest',
  './assets/css/style.css',
  './assets/vendor/bootstrap-icons/bootstrap-icons.min.css',
  './assets/js/i18n-ml.js',
  './assets/js/site.js',
  './assets/js/site-config.js',
  './assets/js/pwa.js',
  './assets/data/site-config.json',
  './assets/data/content.json',
  './assets/data/news.json',
  './assets/img/optimized/logo-128.png',
  './assets/img/optimized/logo-128.webp',
  './assets/img/optimized/logo-512.png',
  './assets/img/optimized/churchLarge-900.webp'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(function (cache) {
      return Promise.all(
        CORE_ASSETS.map(function (url) {
          return cache.add(new Request(url, { cache: 'reload' })).catch(function () {
            /* Skip optional asset if unavailable without failing install */
          });
        })
      );
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys
          .filter(function (k) { return k !== CACHE_VERSION; })
          .map(function (k) { return caches.delete(k); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  // Only handle http/https requests
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return;

  // Never intercept admin composer or Apps Script backend
  if (/\/(news-admin|members|directory)\.html$/i.test(url.pathname) || /\/(firebase-config|members|directory)\.js$/i.test(url.pathname) || /script\.google\.com|firebase|googleapis\.com/i.test(url.hostname)) {
    return;
  }

  var isSameOrigin = url.origin === self.location.origin;
  var isNavigation = req.mode === 'navigate' || (req.headers.get('accept') || '').indexOf('text/html') !== -1;
  var isJsonData = isSameOrigin && /\/assets\/data\/.*\.json$/i.test(url.pathname);
  var isExternalSheet = /docs\.google\.com/i.test(url.hostname) && /gviz\/tq/i.test(url.pathname);

  // Network-first for HTML pages and dynamic JSON / Sheet feeds
  if (isNavigation || isJsonData || isExternalSheet) {
    event.respondWith(
      fetch(req)
        .then(function (res) {
          if (res && res.status === 200 && (isSameOrigin || isExternalSheet)) {
            var clone = res.clone();
            caches.open(CACHE_VERSION).then(function (cache) {
              cache.put(req, clone).catch(function () {});
            });
          }
          return res;
        })
        .catch(function () {
          return caches.match(req).then(function (cached) {
            if (cached) return cached;
            if (isNavigation) {
              return caches.match('./offline.html');
            }
            return new Response('', { status: 503, statusText: 'Offline' });
          });
        })
    );
    return;
  }

  // Stale-while-revalidate for same-origin static assets (CSS, JS, fonts, images)
  if (isSameOrigin) {
    event.respondWith(
      caches.match(req).then(function (cached) {
        var networkFetch = fetch(req)
          .then(function (res) {
            if (res && res.status === 200) {
              var clone = res.clone();
              caches.open(CACHE_VERSION).then(function (cache) {
                cache.put(req, clone).catch(function () {});
              });
            }
            return res;
          })
          .catch(function () {
            return cached;
          });
        return cached || networkFetch;
      })
    );
  }
});
