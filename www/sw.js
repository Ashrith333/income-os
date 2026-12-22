'use strict';
const prefix = 'income-os-public-shell:' + self.registration.scope + ':';
const cacheName = prefix + '50';
const legacy = new Set(['income-os-shell-v1', 'income-os-shell-v2']);
const publicUrls = ['./', './index.html', './core.js', './offer-events.js', './ride-economics.js', './decisions.js', './work-readiness.js', './eligibility-directory.js', './activation.js', './dev-account.js', './pilot-measurement.js', './income-growth.js', './work-passport.js', './financial-sandbox.js', './manifest.webmanifest', './icon-192.png', './icon-512.png']
  .map(path => new URL(path, self.registration.scope).href);
self.addEventListener('install', event => event.waitUntil((async () => {
  const files = await Promise.all(publicUrls.map(async url => {
    const res = await fetch(url, {credentials:'omit', cache:'reload', redirect:'error'});
    if (!res.ok || res.redirected || res.url !== url
        || /\b(private|no-store)\b/i.test(res.headers.get('cache-control') || '')
        || /(^|,)\s*(authorization|cookie|\*)\s*(,|$)/i.test(res.headers.get('vary') || '')) {
      throw new Error('Public shell response is not cacheable');
    }
    return [url, res];
  }));
  const cache = await caches.open(cacheName);
  try { for (const [url, res] of files) await cache.put(url, res); }
  catch (error) { await caches.delete(cacheName); throw error; }
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key !== cacheName && (legacy.has(key) || key.startsWith(prefix))) await caches.delete(key);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || !publicUrls.includes(req.url)
      || req.headers.has('authorization') || req.headers.has('range')) return;
  event.respondWith(caches.open(cacheName).then(cache => cache.match(req.url)).then(res => res || fetch(req)));
});
