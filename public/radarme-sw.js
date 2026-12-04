// Bump this whenever the caching strategy changes so old caches are purged.
const CACHE_NAME = "radarme-app-v8";

// Only immutable, content-addressed or rarely-changing assets belong here.
// Never add "/" or any HTML document: a cached document points at hashed
// chunks from the build that created it, and after a redeploy those chunks no
// longer exist. That is what produces "Importing a module script failed".
const STATIC_ASSETS = [
  "/manifest.webmanifest",
  "/favicon.ico",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/backgrounds/main-bg.webp",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      ),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Navigations and HTML are always network-first. The cache is only a
  // fallback for when the network is genuinely unavailable, so a fresh deploy
  // is picked up immediately instead of serving a stale document.
  const isNavigation = event.request.mode === "navigate";
  const isHtml = (event.request.headers.get("accept") || "").includes("text/html");

  if (isNavigation || isHtml) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            void caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return response;
        })
        .catch(() => caches.match(event.request).then((cached) => cached || Response.error())),
    );
    return;
  }

  // Hashed build output is immutable: cache-first is safe and fast.
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(
      caches.match(event.request).then(
        (cached) =>
          cached ||
          fetch(event.request).then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              void caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
            }
            return response;
          }),
      ),
    );
    return;
  }

  if (!STATIC_ASSETS.includes(url.pathname)) return;

  event.respondWith(
    caches
      .match(event.request)
      .then((cached) => cached || fetch(event.request))
      .catch(() => caches.match(event.request)),
  );
});
