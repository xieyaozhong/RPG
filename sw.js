const CACHE = 'ashen-hollow-pwa-v6';
const ROOT = new URL('./', self.location.href);
const THREE_PREFIX = 'https://cdn.jsdelivr.net/npm/three@0.160.1/';
const ENGINE = `${THREE_PREFIX}build/three.module.js`;
const CORE = [
  './',
  './index.html',
  './styles.css?v=5',
  './game.js?v=6',
  './models.js?v=5',
  './characters.js?v=5',
  './textures.js?v=5',
  './postfx.js?v=5',
  './audio.js?v=6',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png'
].map(p => new URL(p, ROOT).href);

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(CORE);
    try {
      await c.add(new Request(ENGINE, { mode: 'cors', credentials: 'omit' }));
    } catch {
      // Allow install even if CDN is briefly unreachable; engine caches on fetch.
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith('ashen-hollow-pwa-') && name !== CACHE) {
        await caches.delete(name);
      }
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const sameScope = u.origin === ROOT.origin && u.pathname.startsWith(ROOT.pathname);

  // Network-first for HTML navigations so deployments update promptly
  if (r.mode === 'navigate' && sameScope) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      try {
        const res = await fetch(r);
        if (res.ok) {
          c.put(r, res.clone());
          c.put(new URL('./index.html', ROOT).href, res.clone());
        }
        return res;
      } catch {
        return (await c.match(r)) || (await c.match(new URL('./index.html', ROOT).href)) || Response.error();
      }
    })());
    return;
  }

  // Network-first for same-origin JS/CSS/manifest so edits never get stuck behind stale cache
  if (sameScope && /\.(js|css|webmanifest)$/i.test(u.pathname)) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      try {
        const res = await fetch(r);
        if (res.ok) c.put(r, res.clone());
        return res;
      } catch {
        return (await c.match(r)) || Response.error();
      }
    })());
    return;
  }

  // Cache-first for pinned Three.js CDN modules/addons & immutable icons
  if (r.url.startsWith(THREE_PREFIX) || sameScope) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const cached = await c.match(r);
      if (cached) return cached;
      try {
        const res = await fetch(r);
        if (res.ok) c.put(r, res.clone());
        return res;
      } catch {
        return Response.error();
      }
    })());
  }
});
