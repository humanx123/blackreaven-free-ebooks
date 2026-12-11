const CACHE = 'blackreaven-web-shell-v2';
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const base = new URL('./', self.registration.scope);
    const cache = await caches.open(CACHE);
    const response = await fetch(base, { cache: 'reload' });
    if (!response.ok) throw new Error('App shell unavailable');
    await cache.put(base, response.clone());
    const html = await response.text();
    const assets = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
      .map((match) => new URL(match[1], base))
      .filter((url) => url.origin === self.location.origin);
    await cache.addAll(assets);
    await cache.add(new URL('blackreaven-raven-logo.png', base));
    await cache.add(new URL('manifest.webmanifest', base));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith('blackreaven-web-shell-') && key !== CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) return response;
      } catch {}
      const cache = await caches.open(CACHE);
      return (await cache.match(request)) || (await cache.match(new URL('./', self.registration.scope))) || Response.error();
    })());
    return;
  }
  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    return fetch(request);
  })());
});
