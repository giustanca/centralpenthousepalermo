/* Housebook: la pagina viene sempre presa dalla rete (così è sempre l'ultima versione);
   se non c'è connessione si apre l'ultima copia salvata. */
const CACHE = 'housebook-v1';
const PAGINA = new URL('index.html', self.registration.scope).href;

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE)
    .then(c => c.add(new Request(PAGINA, { cache: 'reload' })))
    .catch(() => {})
    .then(() => self.skipWaiting())
));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(k => Promise.all(k.filter(n => n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || r.mode !== 'navigate') return;
  e.respondWith(
    fetch(r).then(res => {
      if (res.ok && res.type === 'basic') {
        const copia = res.clone();
        caches.open(CACHE).then(c => c.put(PAGINA, copia));
      }
      return res;
    }).catch(() => caches.match(PAGINA).then(x => x || Response.error()))
  );
});
