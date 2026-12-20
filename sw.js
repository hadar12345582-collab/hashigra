/* Service worker · השגרה שלי
   רשת קודם (בלי מטמון הדפדפן), ורק כשאין רשת – העותק השמור. כך גרסה חדשה ב-GitHub מגיעה בפתיחה הבאה. */
const VERSION = '3.0.0';
const CACHE = 'hashigra-' + VERSION;
const JS = ['app','cal','crm','store','home','fin','biz2','content2','life2','core3','book3','grow3','biz3','boot'];
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', ...JS.map(f => `./${f}.js?v=${VERSION}`)];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => fetch(f, {cache:'no-store'}).then(r => r.ok && c.put(f, r)).catch(() => {})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;  // שירותים חיצוניים: הדפדפן מטפל בהם לבד
  e.respondWith(
    fetch(req.url, {cache:'no-store', credentials:'same-origin'}).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, {ignoreSearch: req.mode === 'navigate'}).then(r => r || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
  );
});

// התראות על לידים חדשים
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { title: 'פנייה חדשה מהאתר', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'פנייה חדשה מהאתר', {
    body: d.body || '', icon: 'icon-192.png', badge: 'icon-192.png', data: { url: d.url || './#leads' }, tag: 'lead-' + Date.now()
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data && e.notification.data.url || './#leads', self.location.href).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if ('focus' in c) { c.navigate(url); return c.focus(); } }
    return clients.openWindow(url);
  }));
});
