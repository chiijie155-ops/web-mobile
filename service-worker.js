const CACHE_NAME = "vybe-shell-v4";
const APP_ROOT = new URL("./", self.registration.scope);
const APP_SHELL = [
  new URL("./", APP_ROOT).href,
  new URL("./index.html", APP_ROOT).href,
  new URL("./manifest.webmanifest", APP_ROOT).href,
  new URL("./icon.svg", APP_ROOT).href
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith("vybe-shell-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith(new URL("./api/", APP_ROOT).pathname)) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const updateCache = caches.open(CACHE_NAME)
              .then((cache) => cache.put(APP_SHELL[1], response.clone()));
            event.waitUntil(updateCache);
          }
          return response;
        })
        .catch(async () => {
          const cachedPage = await caches.match(request);
          return cachedPage || caches.match(APP_SHELL[1]);
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request))
  );
});
