// Hyperton offline support. Plain service worker, no build step.
//
// * Install: caches the app shell plus every built file listed in precache.json (written at build time),
//   so the whole game works offline after one visit.
// * Pages: network first, so an update shows up as soon as you're online; the cached shell when you're not.
// * Built assets have content hashes in their names, so they are served from the cache first.
// Game saves live in localStorage and are never touched here.

const CACHE = "hyperton-v1";
const SCOPE = self.registration.scope; // e.g. https://host/Hyperton/

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const shell = [SCOPE, `${SCOPE}manifest.webmanifest`, `${SCOPE}favicon.svg`, `${SCOPE}icon-192.png`];
    let files = [];
    try {
      const res = await fetch(`${SCOPE}precache.json`, { cache: "no-store" });
      if (res.ok) files = (await res.json()).map((f) => `${SCOPE}${f}`);
    } catch { /* Offline during install: cache as we go instead. */ }
    await Promise.allSettled([...shell, ...files].map((url) => cache.add(url)));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith("hyperton-") && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        const cache = await caches.open(CACHE);
        cache.put(SCOPE, fresh.clone());
        return fresh;
      } catch {
        return (await caches.match(SCOPE, { ignoreVary: true })) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(req, { ignoreVary: true });
    if (cached) return cached;
    const res = await fetch(req);
    if (res.ok && (url.pathname.includes("/assets/") || /\.(png|svg|webmanifest|woff2?)$/.test(url.pathname))) {
      const cache = await caches.open(CACHE);
      cache.put(req, res.clone());
    }
    return res;
  })());
});
