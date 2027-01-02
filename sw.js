// Усе лежить у кеші, тож додаток відкривається без інтернету. Після змін підняти V.
const V = 'zamir-1.13.0';
const FILES = ['./', 'index.html', 'app.css', 'manifest.webmanifest', 'js/app.js', 'js/geo.js', 'js/draw.js', 'js/link.js', 'js/top.js', 'js/mods.js', 'js/view3d.js', 'js/comm.js', 'js/comm-data.js', 'js/snap.js', 'js/store.js', 'js/laser.js', 'js/texts.js', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('zamir-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
