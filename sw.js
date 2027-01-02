const CACHE_NAME = 'studyvault-pro-v2';
const APP_SHELL = ['./', './index.html', './manifest.json'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = req.url || '';
  // Always keep Supabase API & Storage calls live
  if (url.includes('supabase.co')) return;

  const isNavOrShell =
    req.mode === 'navigate' ||
    url.endsWith('/') ||
    url.includes('/index.html') ||
    url.includes('/manifest.json');

  if (isNavOrShell) {
    // Network-first so GitHub Pages updates load immediately when online, with offline cache fallback
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        try {
          const fresh = await fetch(req, { cache: 'no-cache' });
          if (fresh && fresh.ok) {
            try { cache.put(req, fresh.clone()); } catch (_) {}
          }
          return fresh;
        } catch (_) {
          const cached = await cache.match(req);
          return cached || cache.match('./index.html') || Response.error();
        }
      })
    );
    return;
  }

  // Stale-while-revalidate for other static assets
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(req);
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            try { cache.put(req, res.clone()); } catch (_) {}
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
