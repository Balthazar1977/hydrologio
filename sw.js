/* Service worker: app shell cache-first, fonts cached at runtime. Bump VERSION on every release. */
const VERSION = 'hydrolog-1.3.1';
const SHELL = ['./', 'index.html', 'styles.css', 'gear.js', 'db.js', 'ui.js', 'app.js', 'life.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== 'hydrolog-fonts').map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open('hydrolog-fonts').then(async c => { const hit = await c.match(req); if (hit) return hit; try { const res = await fetch(req); c.put(req, res.clone()); return res; } catch (err) { return Response.error(); } }));
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') { e.respondWith(caches.match('index.html').then(hit => hit || fetch(req))); return; }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req)));
});
