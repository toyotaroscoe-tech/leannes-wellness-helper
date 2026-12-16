const CACHE_NAME = "wellness-coach-offline-v36";

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./coach.js",
  "./voice.js",
  "./coach-avatar.png",
  "./coach-idle.mp4",
  "./coach-talk.mp4",
  "./coach-arms.mp4",
  "./coach-squat.mp4",
  "./coach-breathe.mp4"
];

const OPTIONAL_CUSTOM_VIDEOS = [
  "./coach-pushup.mp4",
  "./coach-plank.mp4",
  "./coach-lunge.mp4",
  "./coach-neck.mp4",
  "./coach-hips.mp4"
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        CORE_ASSETS.map((url) =>
          fetch(new Request(url, { cache: "reload" }))
            .then((res) => (res.ok ? cache.put(url, res) : null))
            .catch(() => null)
        )
      );
      await Promise.allSettled(
        OPTIONAL_CUSTOM_VIDEOS.map((url) =>
          fetch(new Request(url, { cache: "reload" }))
            .then((res) => (res.ok ? cache.put(url, res) : null))
            .catch(() => null)
        )
      );
    })
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => (key !== CACHE_NAME ? caches.delete(key) : null))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.endsWith(".mp4") || url.pathname.endsWith(".png")) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
