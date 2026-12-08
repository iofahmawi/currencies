const CACHE = 'currency-v1';
const FLAGS = 'currency-flags';
const ASSETS = ['./', './index.html', './manifest.json', './icon-1440.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

// delete only this app's old caches, other apps on the same domain keep theirs
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('currency-') && k !== CACHE && k !== FLAGS).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);

  // flags never change: cache first, so they show offline
  if (url.hostname === 'flagcdn.com') {
    e.respondWith(
      caches.open(FLAGS).then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(res => {
        if (res.ok || res.type === 'opaque') c.put(e.request, res.clone());
        return res;
      })))
    );
    return;
  }

  // rates are saved by the page itself
  if (url.origin !== location.origin) return;

  // network first (so updates show up), cache as offline fallback
  e.respondWith(
    fetch(e.request)
      .then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
  );
});
