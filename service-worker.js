const CACHE_VERSION = "catopuss-living-reef-pwa-v1-20260730-public2";
const CORE = [
  "./",
  "./index.html",
  "./404.html",
  "./styles.css",
  "./legal.css",
  "./manifest.webmanifest",
  "./privacy.html",
  "./terms.html",
  "./purchase-policy.html",
  "./js/main.js",
  "./js/model.js",
  "./js/renderer.js",
  "./js/storage.js",
  "./js/pwa.js",
  "./js/audio.js",
  "./js/monetization.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./assets/catopuss/catopuss_v2_master.png",
  "./assets/catopuss/catopuss_v2_motion_body_base.png",
  "./assets/catopuss/catopuss_v2_motion_body_glow.png",
  "./assets/catopuss/catopuss_v2_motion_eyes_base.png",
  "./assets/catopuss/catopuss_v2_motion_pupils.png",
  "./assets/catopuss/catopuss_v2_motion_tentacles_left.png",
  "./assets/catopuss/catopuss_v2_motion_tentacles_right.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(CORE))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(async () => (await caches.match(request)) || (await caches.match("./index.html")))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (!response || !response.ok || response.type !== "basic") return response;
        const clone = response.clone();
        caches.open(CACHE_VERSION).then((cache) => cache.put(request, clone));
        return response;
      });
    })
  );
});
