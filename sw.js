/* Service worker del housebook: abilita l'uso offline.
   Il contenuto resta cifrato (index.html + housebook.enc): qui si salvano solo quei file. */
const VERSION = 'hb-pwa-v1';
const CORE = [
  './',
  'index.html',
  'housebook.enc',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'apple-touch-icon.png',
  'anteprima.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION)
      // I file non essenziali non devono bloccare l'installazione
      .then((cache) => Promise.all(CORE.map((u) => cache.add(new Request(u, { cache: 'reload' })).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== VERSION + '-fonts').map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Font Google usati dal housebook: salvati al primo uso, così restano anche offline.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(VERSION + '-fonts').then((cache) =>
        cache.match(req).then((cached) => {
          const network = fetch(req)
            .then((res) => { if (res.ok || res.type === 'opaque') cache.put(req, res.clone()); return res; })
            .catch(() => cached);
          return cached || network;
        })
      )
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Pagina: prima la rete (così gli aggiornamenti arrivano subito), se offline la copia salvata.
  // ignoreSearch: ?v=2, ?source=pwa ecc. puntano alla stessa pagina (l'hash non arriva al server).
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put('index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('index.html').then((r) => r || caches.match('./')))
    );
    return;
  }

  // Altri file (housebook.enc, icone...): subito dalla copia salvata e aggiornamento in background.
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(url.pathname.split('/').pop() || './', copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
