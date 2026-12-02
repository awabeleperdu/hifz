// Service worker Hifz : permet d'ouvrir l'appli sans internet.
// - fichiers de l'appli : réseau d'abord (pour toujours avoir la dernière version), copie de secours en cache
// - Firebase SDK + polices Google : cache d'abord
// - l'audio téléchargé est géré directement par l'appli (cache « hifz-audio-v1 »), pas ici
var SHELL = 'hifz-shell-v12';
var EXT = 'hifz-ext-v1';
var FILES = ['./', 'index.html', 'manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'css/style.css?v=12',
  'js/errors.js?v=12', 'js/firebase-config.js?v=12', 'js/data.js?v=12', 'js/quran.js?v=12', 'js/store.js?v=12', 'js/app.js?v=12'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(SHELL).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('hifz-shell-') === 0 && k !== SHELL; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin === self.location.origin) {
    e.respondWith(fetch(req).then(function (res) {
      if (res.ok) { var copy = res.clone(); caches.open(SHELL).then(function (c) { c.put(req, copy); }); }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) { return hit || caches.match(req.mode === 'navigate' ? './' : req, { ignoreSearch: true }); });
    }));
    return;
  }
  if (url.hostname === 'www.gstatic.com' || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(EXT).then(function (c) {
      return c.match(req).then(function (hit) {
        return hit || fetch(req).then(function (res) { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; });
      });
    }));
  }
});
