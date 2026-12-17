/*
  Service worker del Pianificatore allenamenti: fa funzionare l'app anche senza rete.
  - La pagina e config.js si prendono sempre da internet quando c'è (così gli
    aggiornamenti arrivano subito) e dalla copia salvata quando manca la rete.
  - Icone e caratteri si prendono dalla copia salvata.
  - I dati (foglio Google) non passano di qui: li gestisce l'app.
  Quando cambi icone o caratteri, aumenta VERSION.
*/
const VERSION = '4.0.6';
const CACHE = 'pianificatore-' + VERSION;
const CORE = [
  './',
  'index.html',
  'config.js',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'apple-touch-icon.png',
  'favicon-32.png',
  'atkinson-hyperlegible-latin-400-normal.woff2',
  'atkinson-hyperlegible-latin-700-normal.woff2',
  'barlow-condensed-latin-600-normal.woff2',
  'barlow-condensed-latin-700-normal.woff2',
  'jspdf.umd.min.js',
  'jspdf.plugin.autotable.min.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('pianificatore-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function networkFirst(req) {
  const fromNet = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then(res => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req.mode === 'navigate' ? './' : req, copy));
    }
    return res;
  });
  const fromCache = () => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./'));
  // con segnale debole non si aspetta più di 4 secondi
  const timeout = new Promise(res => setTimeout(res, 4000));
  return Promise.race([fromNet.catch(() => null), timeout]).then(r => r || fromCache().then(c => c || fromNet));
}

function cacheFirst(req) {
  return caches.match(req).then(r => r || fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }));
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const p = url.pathname;
  if (req.mode === 'navigate' || p.endsWith('/') || p.endsWith('index.html') || p.endsWith('config.js')) {
    e.respondWith(networkFirst(req));
  } else {
    e.respondWith(cacheFirst(req));
  }
});
