const CACHE_NAME = 'wellness-coach-offline-v8';

const APP_SHELL = [
  './',
  './index.html',
  './coach.js',
  './voice.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-512.svg',
  './coach-avatar-hd.png'
];

const VIDEO_ASSETS = [
  './coach-idle.mp4',
  './coach-talk.mp4',
  './coach-arms.mp4',
  './coach-squat.mp4',
  './coach-breathe.mp4'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(APP_SHELL);
      for (const video of VIDEO_ASSETS) {
        try {
          const res = await fetch(video);
          if (res.ok) await cache.put(video, res);
        } catch (err) {
          // Skip missing optional video clips without blocking install
        }
      }
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => (key !== CACHE_NAME ? caches.delete(key) : null))
      )
    ).then(() => self.clients.claim())
  );
});

async function handleRangeRequest(request) {
  const cache = await caches.open(CACHE_NAME);
  const cachedResponse = await cache.match(request.url, { ignoreSearch: true });
  const response = cachedResponse || (await fetch(request.url));

  if (!response || !response.ok) {
    return response;
  }

  const arrayBuffer = await response.arrayBuffer();
  const totalBytes = arrayBuffer.byteLength;
  const rangeHeader = request.headers.get('range');

  if (!rangeHeader) {
    return new Response(arrayBuffer, {
      status: 200,
      headers: {
        'Content-Type': response.headers.get('Content-Type') || 'video/mp4',
        'Content-Length': String(totalBytes),
        'Accept-Ranges': 'bytes'
      }
    });
  }

  const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
  const start = match ? Number(match[1]) : 0;
  const end = match && match[2] ? Math.min(Number(match[2]), totalBytes - 1) : totalBytes - 1;
  const chunk = arrayBuffer.slice(start, end + 1);

  return new Response(chunk, {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': response.headers.get('Content-Type') || 'video/mp4',
      'Content-Range': `bytes ${start}-${end}/${totalBytes}`,
      'Content-Length': String(chunk.byteLength),
      'Accept-Ranges': 'bytes'
    }
  });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.headers.has('range') || url.pathname.endsWith('.mp4')) {
    event.respondWith(handleRangeRequest(request));
    return;
  }

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((networkRes) => {
        if (networkRes && networkRes.status === 200) {
          const clone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return networkRes;
      });
    })
  );
});
