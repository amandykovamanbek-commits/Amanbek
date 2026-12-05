// IRON CAGE service worker: after the first visit the site and the game open without a connection
// (fights against the computer work offline; online fights still need the internet).
// Fresh copies come from the network first; a slow or missing connection falls back to the saved copy.
const CACHE = 'ironcage-79e088ef1a46';
const CORE = ['./', 'play.html', 'manifest.webmanifest', 'icons/favicon-48.png', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/apple-touch-icon.png', 'fonts/oswald-lat.woff2', 'fonts/oswald-cyr.woff2'];
const WAIT = 3500;  // ms to wait for the network before answering from the cache

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('ironcage-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;  // the PeerJS signalling server and STUN go straight out
  let saved;
  const stored = new Promise(r => { saved = r; });
  const net = fetch(req).then(res => {
    if (res.ok && res.type === 'basic') {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy)).then(saved, saved);
    } else saved();
    return res;
  }, err => { saved(); throw err; });
  e.waitUntil(stored);
  e.respondWith(caches.match(req, {ignoreSearch: true}).then(cached => {
    if (!cached) {
      return net.catch(() => (req.mode === 'navigate' ? caches.match('play.html') : Promise.resolve(null))
        .then(r => r || Response.error()));
    }
    return Promise.race([net.then(res => (res.ok ? res : cached), () => cached), new Promise(r => setTimeout(() => r(cached), WAIT))]);
  }));
});
