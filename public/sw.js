/* QEngine project-site service worker. All paths are scoped to /QEngine/. */
const CACHE_PREFIX = 'qengine-shell-';
const CACHE_NAME = `${CACHE_PREFIX}v3`;
const SCOPE_URL = new URL(self.registration.scope);
const SCOPE_PATH = SCOPE_URL.pathname;
const APP_SHELL = [
  SCOPE_PATH,
  new URL('offline.html', SCOPE_URL).href,
  new URL('manifest.webmanifest', SCOPE_URL).href,
  new URL('icon.svg', SCOPE_URL).href,
  new URL('icon-maskable.svg', SCOPE_URL).href,
  new URL('icon-192.png', SCOPE_URL).href,
  new URL('icon-512.png', SCOPE_URL).href,
  new URL('icon-maskable-512.png', SCOPE_URL).href,
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // One missing optional icon must not abort the whole service-worker install.
    await Promise.allSettled(APP_SHELL.map(async (url) => {
      try {
        const response = await fetch(url, { cache: 'reload' });
        if (response.ok) await cache.put(url, response);
      } catch {
        // Network may be unavailable on first install; app startup remains online-first.
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE_PATH)) return;
  if (url.pathname.startsWith(`${SCOPE_PATH}api/`)) return;
  if (url.pathname.includes('/__/auth/')) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok && response.headers.get('content-type')?.includes('text/html')) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      } catch {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match(request))
          || (await cache.match(SCOPE_PATH))
          || (await cache.match(new URL('offline.html', SCOPE_URL).href))
          || Response.error();
      }
    })());
    return;
  }

  const isBuildAsset = url.pathname.startsWith(`${SCOPE_PATH}assets/`);
  const isPwaAsset = APP_SHELL.includes(url.href);
  if (!isBuildAsset && !isPwaAsset) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok && response.type === 'basic') await cache.put(request, response.clone());
      return response;
    } catch {
      return Response.error();
    }
  })());
});
