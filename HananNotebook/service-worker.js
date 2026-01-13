
const CACHE_NAME = 'hanan-notebook-cache-v2';
const ASSETS = [
  './index.html','./style.css','./app.js','./manifest.json',
  './assets/icons/icon-192.png','./assets/icons/icon-512.png','./assets/icons/favicon.ico',
  './assets/patterns/flower_pattern_1.png','./assets/patterns/flower_pattern_2.png'
];
self.addEventListener('install', e=>{ e.waitUntil(caches.open(CACHE_NAME).then(c=>c.addAll(ASSETS))); self.skipWaiting(); });
self.addEventListener('activate', e=>{ e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', e=>{ e.respondWith(caches.match(e.request).then(r=> r || fetch(e.request))); });
