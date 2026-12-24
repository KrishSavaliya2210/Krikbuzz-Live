// Service worker: lets the app open with no network.
// The build fills in FILES (every built file) and VERSION (changes when any file changes).
const FILES = self.__FILES__;
// Some hosts add "Vary: Origin" to every file, which would stop a saved copy from matching. We do not need that check.
const MATCH = { ignoreVary: true };
const CACHE = "krikbuzz-" + self.__VERSION__;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  // Only our own files. Live data (API calls and the WebSocket) always goes to the network.
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  // Opening the app: try the network for a fresh page, fall back to the saved one.
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match("/", MATCH)));
    return;
  }

  // Built files have a hash in their name, so a saved copy is always right.
  event.respondWith(caches.match(request, MATCH).then((saved) => saved || fetch(request)));
});
