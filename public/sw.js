// Minimal offline shell: pages and static files are served from cache when the gym Wi-Fi drops.
// Game data itself is kept in IndexedDB by the app (src/lib/offline/queue.ts), not here.
const CACHE = 'league-v12';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/login', '/favicon.ico', '/android-chrome-192x192.png'])).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Supabase calls go straight to the network

  // static build files: cache first
  if (url.pathname.startsWith('/_next/static/') || /^\/(favicon|apple-touch-icon|android-chrome)/.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      })),
    );
    return;
  }

  // pages: network first, fall back to the last cached copy
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then((res) => {
        // don't store redirects (e.g. "/" → "/moderator") or moderator pages under the statistician's URLs
        if (res.ok && !res.redirected && !/^\/(moderator|admin|registry|live|overlay)/.test(url.pathname)) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => caches.match(req).then((hit) => hit || caches.match('/'))),
    );
  }
});
