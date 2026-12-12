// Service worker Hifz : permet d'ouvrir l'appli sans internet.
// - fichiers de l'appli : réseau d'abord (pour toujours avoir la dernière version), mais copie en cache si le réseau
//   ne répond pas en 4 s ou s'il n'y a pas de connexion
// - Firebase SDK + polices Google : mis en cache dès l'installation, puis cache d'abord
// - l'audio téléchargé est géré directement par l'appli (cache « hifz-audio-v1 »), pas ici
var SHELL = 'hifz-shell-v21';
var EXT = 'hifz-ext-v1';
var FILES = ['./', 'index.html', 'manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png', 'css/style.css?v=21',
  'js/errors.js?v=21', 'js/firebase-config.js?v=21', 'js/data.js?v=21', 'js/quran.js?v=21', 'js/store.js?v=21', 'js/app.js?v=21'];
// indispensables pour démarrer : avant, ils n'étaient gardés qu'à la 2e ouverture
var EXT_FILES = ['https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js',
  'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js'];
var FONTS_CSS = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Amiri:wght@400;700&family=Amiri+Quran&display=swap';
var TIMEOUT = 4000;

self.addEventListener('install', function (e) {
  e.waitUntil(Promise.all([
    caches.open(SHELL).then(function (c) { return c.addAll(FILES); }),
    // au mieux : si un fichier externe échoue, l'installation continue quand même
    caches.open(EXT).then(function (c) {
      return Promise.all(EXT_FILES.map(function (u) {
        return c.match(u).then(function (hit) { return hit || fetch(u, { mode: 'cors' }).then(function (r) { if (r.ok) return c.put(u, r); }); }).catch(function () {});
      }).concat([fetch(FONTS_CSS, { mode: 'no-cors' }).then(function (r) { return c.put(FONTS_CSS, r); }).catch(function () {})]));
    })
  ]).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('hifz-shell-') === 0 && k !== SHELL; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function fromCache(req) {
  return caches.match(req).then(function (hit) {
    return hit || caches.match(req.mode === 'navigate' ? './' : req, { ignoreSearch: true });
  });
}
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin === self.location.origin) {
    e.respondWith(new Promise(function (resolve) {
      var done = false;
      function give(res) { if (!done && res) { done = true; resolve(res); } }
      // réseau lent ou absent : on sert la copie en cache
      var timer = setTimeout(function () { fromCache(req).then(give); }, TIMEOUT);
      fetch(req).then(function (res) {
        if (res.ok) { var copy = res.clone(); caches.open(SHELL).then(function (c) { c.put(req, copy); }); }
        clearTimeout(timer); give(res);
      }).catch(function () {
        clearTimeout(timer);
        fromCache(req).then(function (hit) { give(hit || new Response('Hors connexion : ce fichier n\'est pas encore gardé sur l\'appareil.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })); });
      });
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
