/* =====================================================================
   Asistente Vestal: service worker
   Does three things:
   1) caches the app shell so it opens offline (static files only),
   2) shows lock-screen notifications when a Web Push arrives,
   3) opens/focuses the app when a notification is tapped.
   It NEVER caches anything from n8n or other sites.
   ===================================================================== */
const BUILD = 25;   // same number as version.json and APP_BUILD in app.js (tools/bump-build.py sets all)
const CACHE = 'vestal-app-v' + BUILD;
const SHELL = [
  './', './index.html', './styles.css?v=' + BUILD, './app.js?v=' + BUILD, './manifest.json',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // Only handle GET requests to our own site. Everything else (n8n POSTs, other domains) goes straight to the network.
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;

  // version.json: always from the network, never cached (that's how the app spots a new build)
  if (url.pathname.endsWith('/version.json')) return;

  // Pages: network first, fall back to the cached shell when offline
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req, { cache: 'no-store' }).catch(() => caches.match('./index.html', { ignoreSearch: true }))
    );
    return;
  }

  // Static files: cache first, refresh in the background
  event.respondWith(
    caches.match(req).then((hit) => {
      const fresh = fetch(req).then((res) => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      }).catch(() => hit);
      return hit || fresh;
    })
  );
});

/* ---------- Web Push ----------
   n8n sends JSON like:
   { "title": "Tu informe está listo", "body": "Ya puedes verlo en el portal.", "url": "./", "tag": "informe-1" }
   Only title and body are needed. */
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; }
  catch { data = { body: event.data ? event.data.text() : '' }; }

  const title = data.title || 'Vestal';
  const options = {
    body: data.body || 'Tienes algo nuevo. Ábrelo para verlo.',
    icon: data.icon || './icons/icon-192.png',
    badge: data.badge || './icons/badge-72.png',
    tag: data.tag || undefined,
    data: { url: data.url || './' }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

/* ---------- Notification tap: focus the installed app or open it ---------- */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || './', self.registration.scope).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if (w.url.startsWith(self.registration.scope) && 'focus' in w) return w.focus();
      }
      return self.clients.openWindow(target);
    })
  );
});
