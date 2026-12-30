/* FiscoIA PWA Service Worker v2.6 — Privacy-First (never caches webhooks/APIs/invoices) */
const CACHE_NAME = 'fiscoia-ar-tabs-v4';
const STATIC_ASSETS = [
  './',
  './index.html',
  './agente-contador.html',
  './tabs-scroll.css',
  './tabs-scroll.js',
  './pwa-glass.css',
  './pwa-backdrop.jpg',
  './guia-completa.html',
  './terminos.html',
  './bento.css',
  './bot-widget.js',
  './carpetas-clientes.js',
  './videos-tutoriales.js',
  './tracker.js',
  './manifest.json',
  './favicon.svg',
  './favicon.ico',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // NEVER cache external APIs, webhooks, Google Auth, or invoices
  if (url.origin !== self.location.origin) return;

  // Network-first for HTML & JS so updates always appear immediately
  const isDocOrCode = req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('.js') || url.pathname.endsWith('.css');
  if (isDocOrCode) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone));
          }
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('./agente-contador.html')))
    );
    return;
  }

  // Cache-first for static icons/images
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone));
        }
        return res;
      });
    })
  );
});
