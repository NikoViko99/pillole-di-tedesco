/* Pillole di tedesco – service worker: funzionamento offline.
   Strategia "prima la rete": con connessione arrivano sempre i file aggiornati,
   senza connessione, se la rete tarda più di 4 secondi o se l'hosting dà errore
   si usano quelli salvati. */
const VERSION = '0.3.0'; // deve coincidere con js/version.js e version.json
const CACHE = 'pillole-' + VERSION;
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/version.js', 'js/util.js', 'js/mazzo.js', 'js/srs.js', 'js/check.js', 'js/session.js',
  'js/store.js', 'js/backup.js', 'js/speech.js', 'js/ui.js', 'js/app.js',
  'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('pillole-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function timeout(ms) { return new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms)); }

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/version.json')) return; // sempre dalla rete
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = req.mode === 'navigate' ? 'index.html' : req;
    try {
      const res = await Promise.race([fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' }), timeout(4000)]);
      if (res.ok) { cache.put(key, res.clone()); return res; }
      // l'hosting risponde con un errore (404, 503…): meglio la copia salvata, se c'è
      return (await cache.match(key, { ignoreSearch: true })) || res;
    } catch (err) {
      const hit = await cache.match(key, { ignoreSearch: true });
      if (hit) return hit;
      throw err;
    }
  })());
});
