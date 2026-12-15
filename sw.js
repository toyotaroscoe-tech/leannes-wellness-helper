// sw.js — v22 Offline Cache (App Shell + 5 Coach Videos + Kokoro-82M Neural Voice Model)
const CACHE_NAME = "wellness-coach-offline-v22";
const KOKORO_CACHE = "kokoro-voice-model-v12";

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./coach.js",
  "./voice.js",
  "./sw.js",
  "./manifest.json",
  "./coach-idle.mp4",
  "./coach-talk.mp4",
  "./coach-arms.mp4",
  "./coach-squat.mp4",
  "./coach-breathe.mp4"
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(CORE_ASSETS.map((url) => cache.add(url)))
    )
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== KOKORO_CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

async function handleRangeVideo(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request.url, { ignoreSearch: true });
  if (!cached) {
    return fetch(request);
  }
  const buf = await cached.arrayBuffer();
  const rangeHeader = request.headers.get("range") || "";
  const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
  const start = match ? parseInt(match[1], 10) : 0;
  const end = match && match[2] ? parseInt(match[2], 10) : buf.byteLength - 1;
  const chunk = buf.slice(start, end + 1);

  return new Response(chunk, {
    status: 206,
    statusText: "Partial Content",
    headers: {
      "Content-Type": "video/mp4",
      "Content-Range": `bytes ${start}-${end}/${buf.byteLength}`,
      "Accept-Ranges": "bytes",
      "Content-Length": String(chunk.byteLength)
    }
  });
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Never intercept live Gemini API calls
  if (url.hostname.includes("generativelanguage.googleapis.com")) {
    return;
  }

  // Cache Kokoro-82M ONNX/WASM assets permanently across updates
  if (
    url.hostname.includes("huggingface.co") ||
    url.hostname.includes("jsdelivr.net") ||
    url.pathname.endsWith(".onnx") ||
    url.pathname.endsWith(".wasm")
  ) {
    event.respondWith(
      caches.open(KOKORO_CACHE).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const fresh = await fetch(req);
        if (fresh && fresh.ok) {
          cache.put(req, fresh.clone());
        }
        return fresh;
      })
    );
    return;
  }

  // Serve cached MP4 range requests cleanly offline
  if (url.pathname.endsWith(".mp4") && req.headers.has("range")) {
    event.respondWith(handleRangeVideo(req));
    return;
  }

  // Cache-first for app assets with network update
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.ok && url.origin === self.location.origin) {
            caches.open(CACHE_NAME).then((c) => c.put(req, res.clone()));
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
