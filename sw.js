// Service worker: makes the app installable, fast on repeat visits, and able to open offline.
// Bump VERSION on every deploy so phones pick up the new files.
const VERSION = '1.1.2';
const SHELL = `sm-shell-${VERSION}`;
const IMAGES = 'sm-images-v1';
const IMAGE_LIMIT = 220;

const SHELL_FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/app.js',
  'js/config.js',
  'js/api.js',
  'js/store.js',
  'js/ui.js',
  'js/install.js',
  'js/native.js',
  'js/views-main.js',
  'js/views-catalog.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((cache) => cache.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('sm-shell-') && k !== SHELL).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function trim(cacheName, limit) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - limit))) await cache.delete(key);
}

// App files: answer from cache at once, then refresh the cache in the background.
async function staleWhileRevalidate(request) {
  const cache = await caches.open(SHELL);
  const cached = await cache.match(request, { ignoreSearch: true });
  const fresh = fetch(request).then((res) => {
    if (res.ok) cache.put(request, res.clone());
    return res;
  }).catch(() => null);
  return cached || (await fresh) || new Response('Offline', { status: 503, statusText: 'Offline' });
}

// Page loads: try the network first so updates arrive, fall back to the cached shell offline.
async function pageRequest(request) {
  try {
    const res = await fetch(request);
    if (res.ok) (await caches.open(SHELL)).put('index.html', res.clone());
    return res;
  } catch {
    return (await caches.match('index.html')) || new Response('Offline', { status: 503 });
  }
}

// Product photos: keep the most recent ones so pages already seen still show offline.
async function imageRequest(request) {
  const cache = await caches.open(IMAGES);
  const cached = await cache.match(request);
  if (cached) return cached;
  const res = await fetch(request);
  if (res.ok || res.type === 'opaque') {
    cache.put(request, res.clone());
    trim(IMAGES, IMAGE_LIMIT);
  }
  return res;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return; // catalog and cart calls always go straight to Shopify
  const url = new URL(request.url);
  if (url.pathname.includes('/tv/') || url.pathname.endsWith('/tv')) return; // the in-store TV page is separate from the app
  if (url.origin === self.location.origin) {
    event.respondWith(request.mode === 'navigate' ? pageRequest(request) : staleWhileRevalidate(request));
  } else if (url.hostname === 'cdn.shopify.com' && request.destination === 'image') {
    event.respondWith(imageRequest(request).catch(() => fetch(request)));
  }
});
