/* Pillole di tedesco – service worker: funzionamento offline e aggiornamenti.
   Regola: l'app usa sempre una copia salvata completa, tutta della stessa versione.
   La versione nuova si scarica per intero in una copia a parte e resta in attesa; subentra quando
   l'utente tocca "Aggiorna" (messaggio 'attiva') o alla prima apertura dopo aver chiuso l'app. */
const VERSION = '0.3.2'; // deve coincidere con js/version.js e version.json
const CACHE = 'pillole-' + VERSION;
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/version.js', 'js/util.js', 'js/mazzo.js', 'js/srs.js', 'js/check.js', 'js/session.js',
  'js/store.js', 'js/backup.js', 'js/speech.js', 'js/ui.js', 'js/app.js',
  'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'
];

// Scarica tutti i file; se ne manca uno, o l'hosting serve ancora file vecchi, l'installazione fallisce
// e si riprova più tardi: nel frattempo l'app continua con la copia che ha.
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(FILES.map(async f => {
      const res = await fetch(f + '?v=' + VERSION, { cache: 'reload' });
      if (!res.ok) throw new Error(f + ': ' + res.status);
      if (f === 'js/version.js' && !(await res.clone().text()).includes("'" + VERSION + "'")) throw new Error('file non ancora aggiornati');
      await cache.put(f, res);
    }));
  })());
});

self.addEventListener('message', e => { if (e.data === 'attiva') self.skipWaiting(); });

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('pillole-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/version.json')) return; // sempre dalla rete
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req.mode === 'navigate' ? 'index.html' : req, { ignoreSearch: true });
    return hit || fetch(req);
  })());
});
