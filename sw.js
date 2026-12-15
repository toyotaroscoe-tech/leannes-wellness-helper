/* sw.js - Offline-First Service Worker (v12: Videos + Kokoro-82M Neural Voice Cache) */
const CACHE_NAME = "wellness-coach-offline-v12";
const MODEL_CACHE_NAME = "kokoro-voice-model-v12";

const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icon-512.svg",
  "./coach-avatar.png",
  "./voice.js",
  "./coach.js",
  "./coach-idle.mp4",
  "./coach-talk.mp4",
  "./coach-arms.mp4",
  "./coach-squat.mp4",
  "./coach-breathe.mp4"
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      for (const url of APP_SHELL) {
        try {
          await cache.add(new Request(url, { cache: "reload" }));
        } catch (_) {}
      }
    })
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== MODEL_CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

async function handleRangeVideoRequest(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request.url, { ignoreSearch: true });
  if (!cached) {
    return fetch(request);
  }
  const buf = await cached.arrayBuffer();
  const total = buf.byteLength;
  const rangeHeader = request.headers.get("range") || "";
  const match = /bytes=(\d+)-(\d*)/.exec(rangeHeader);
  if (!match) {
    return new Response(buf, {
      status: 200,
      headers: {
        "Content-Type": "video/mp4",
        "Content-Length": String(total),
        "Accept-Ranges": "bytes"
      }
    });
  }
  const start = Math.min(Number(match[1]), total - 1);
  const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
  const chunk = buf.slice(start, end + 1);
  return new Response(chunk, {
    status: 206,
    statusText: "Partial Content",
    headers: {
      "Content-Type": "video/mp4",
      "Content-Range": `bytes ${start}-${end}/${total}`,
      "Content-Length": String(chunk.byteLength),
      "Accept-Ranges": "bytes"
    }
  });
}

function isKokoroOrCdnAsset(urlStr) {
  return (
    urlStr.includes("huggingface.co/onnx-community/Kokoro-82M") ||
    urlStr.includes("cdn.jsdelivr.net/npm/kokoro-js") ||
    urlStr.includes("cdn.jsdelivr.net/npm/@huggingface/transformers") ||
    urlStr.endsWith(".onnx") ||
    urlStr.endsWith(".wasm") ||
    urlStr.endsWith(".bin")
  );
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  if (req.headers.has("range") && req.url.endsWith(".mp4")) {
    event.respondWith(handleRangeVideoRequest(req));
    return;
  }

  // Cache-first for Kokoro-82M ONNX weights & WASM runtime so neural voice works 100% offline
  if (isKokoroOrCdnAsset(req.url)) {
    event.respondWith(
      caches.open(MODEL_CACHE_NAME).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const fresh = await fetch(req);
        if (fresh && fresh.ok) {
          cache.put(req, fresh.clone()).catch(() => {});
        }
        return fresh;
      })
    );
    return;
  }

  if (req.url.includes("generativelanguage.googleapis.com")) {
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
