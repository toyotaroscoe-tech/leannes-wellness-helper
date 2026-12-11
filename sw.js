const CACHE_NAME = 'leanne-wellness-v13';
const ASSETS = [
  './',
  './index.html',
  './coach.js',
  './coach-ui.js',
  './coach-3d.js',
  './voice.js',
  './nutrition.js',
  './coach-avatar.png',
  './coach-3d.glb',
  './anims/Talking.fbx',
  './anims/Head Nod Yes.fbx',
  './anims/Arm Stretching.fbx',
  './anims/Squat.fbx',
  './anims/Clapping.fbx',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-512.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(ASSETS.map((u) => cache.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  const isLocal = url.origin === self.location.origin;
  const isThreeCdn = url.origin === 'https://esm.sh' && url.pathname.includes('three@0.160.0');
  if (!isLocal && !isThreeCdn) return;

  // Big, rarely-changing assets: pure cache-first. The old stale-while-revalidate path re-downloaded
  // the 2 MB .glb and the .fbx clips on every launch. Bump CACHE_NAME to ship a new model.
  const isHeavy = /\.(glb|fbx|png|svg)$/i.test(url.pathname);
  if (isHeavy) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        });
      })
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const networkFetch = fetch(event.request)
        .then((response) => {
          if (response && (response.status === 200 || response.type === 'opaque')) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
