/* Moje AVANTI 2.9.224 – safe mobile update repair.
   Scope: /moje-avanti/test/. Does not read, overwrite or clear app data. */
'use strict';
const CACHE = 'moje-avanti-v224';
const ROOT = new URL('./', self.registration.scope);
const CURRENT = new URL('./moje-avanti.html', ROOT).href;
const RELEASE = new URL('./moje-avanti-release.json', ROOT).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    // Never install with an old offline application shell.
    const response = await fetch(CURRENT, {cache:'no-store'});
    if (!response.ok) throw new Error('Current Moje AVANTI not available');
    const cache = await caches.open(CACHE);
    await cache.put(CURRENT, response);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => /^moje-avanti-v\d+$/.test(name) && name !== CACHE)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(ROOT.pathname)) return;
  const filename = url.pathname.substring(ROOT.pathname.length);
  const documentNavigation = request.mode === 'navigate';
  const applicationPage = filename === '' || filename === 'index.html' ||
    filename === 'moje-avanti.html' || /^moje-avanti-2\.9\.\d+\.html$/.test(filename);

  // Home-screen icons may still point to e.g. 2.9.162. Give them the live app,
  // not the old archived HTML or a permanently cached older document.
  if (documentNavigation && applicationPage) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const live = await fetch(CURRENT, {cache:'no-store'});
        if (!live.ok) throw new Error('HTTP '+live.status);
        await cache.put(CURRENT, live.clone());
        return live;
      } catch (_) {
        return (await cache.match(CURRENT)) || Response.error();
      }
    })());
    return;
  }

  // Never reuse a cached release manifest: new versions must be detected.
  if (url.href.split('?')[0] === RELEASE) {
    event.respondWith(fetch(request, {cache:'no-store'}));
    return;
  }

  // Any other resources (icons, etc.) use the browser's normal HTTP caching.
  // Do not cache unrelated files, imported user data or third-party assets.
});
