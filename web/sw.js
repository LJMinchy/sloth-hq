// Minimal service worker: lets phones install Sloth HQ to the home screen and opens instantly.
// Data always comes live from Supabase; only the app's own files are cached.
const CACHE = 'sloth-hq-v141';
const FILES = ['./', './index.html', './menu.html', './config.js', './facts.js', './menu.css', './menu-ui.js', './report.js', './sloth-avatar.js', './logo.png', './wordmark-cream.png', './wordmark-navy.png', './sloth-sleeping.svg', './coffee-map.js', './icon-192.png', './vendor/supabase-2.120.0.js', './vendor/qrcode-1.4.4.js', './manifest.webmanifest', './game.html'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // network first, so updates show straight away; fall back to cache when offline
  // cache: 'no-cache' makes the browser check GitHub for a newer copy every time, instead of reusing one for up to 10 minutes
  e.respondWith(fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(m => m || fetch(e.request))));
});
// Low-stock alerts sent by the scheduled job (.github/workflows/jobs.yml)
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Sloth HQ', { body: d.body || '', icon: './icon-192.png', badge: './icon-192.png', tag: d.tag || 'sloth-low', data: { url: d.url || './index.html#today' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './index.html';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => { const w = ws.find(x => x.url.includes('index.html') || x.url.endsWith('/')); return w ? w.focus() : self.clients.openWindow(url); }));
});
