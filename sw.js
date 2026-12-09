const CACHE_VERSION = 'velvet-cache-v0.1.1';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './styles/velvet.css',
  './src/core/index.js',
  './src/core/errors.js',
  './src/core/lexer.js',
  './src/core/grammar.js',
  './src/core/parser.js',
  './src/core/validator.js',
  './src/core/stdlib.js',
  './src/core/interpreter.js',
  './src/core/translator.js',
  './src/core/formatter.js',
  './src/core/tutor-extension.js',
  './src/runtime/velvet-worker.js',
  './src/runtime/worker-client.js',
  './src/runtime/canvas-renderer.js',
  './src/storage/storage.js',
  './src/data/examples.js',
  './src/data/academy.js',
  './src/data/docs.js',
  './src/ui/highlighter.js',
  './src/ui/lens-panel.js',
  './src/ui/views.js',
  './src/ui/app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(event.request, clone));
        }
        return response;
      });
    })
  );
});
