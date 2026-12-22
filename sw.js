// SCHNITT · Offline-Speicher
// App-Dateien: zuerst aus dem Netz, am Browser-Zwischenspeicher vorbei (damit Änderungen nach dem
// nächsten Öffnen da sind), offline aus dem Speicher.
// Schnitte, Bilder, Schriften, PDF-Ansicht: einmal laden, dann aus dem Speicher (Pfade ändern sich nie).
// Wenn sich lib/, fonts/ oder icons/ ändern: SHELL_CACHE hochzählen.
const SHELL_CACHE = 'schnitt-shell-v1';
const FILES_CACHE = 'schnitt-files';
const SHELL = [
  './', 'index.html', 'app.css', 'app.js', 'data.json', 'manifest.webmanifest',
  'fonts/fonts.css', 'fonts/BodoniModa-normal-latin.woff2', 'fonts/BodoniModa-italic-latin.woff2', 'fonts/Jost-normal-latin.woff2',
  'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/favicon-32.png',
  'lib/pdf.min.js', 'lib/pdf.worker.min.js'
];
const STATIC = /\/(files|img|wissen|lib|fonts|icons)\//;
const CONTENT = /\/(files|img|wissen)\//;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL_CACHE)
    .then(c => c.addAll(SHELL.map(u => new Request(u, {cache: 'reload'}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('schnitt-shell-') && k !== SHELL_CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(STATIC.test(url.pathname) ? cacheFirst(req, url) : networkFirst(req));
});

async function cacheFirst(req, url) {
  const hit = await caches.match(req, {ignoreSearch: true});
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) {
    const c = await caches.open(CONTENT.test(url.pathname) ? FILES_CACHE : SHELL_CACHE);
    c.put(req, res.clone()).catch(() => {});
  }
  return res;
}

async function networkFirst(req) {
  const c = await caches.open(SHELL_CACHE);
  // no-cache: beim Server nachfragen, ob es eine neue Fassung gibt (sonst bis zu 10 Minuten alter Stand)
  const net = fetch(req.url, {cache: 'no-cache', credentials: 'same-origin'}).then(res => {
    if (res.ok) c.put(req, res.clone()).catch(() => {});
    return res;
  });
  const fallback = () => c.match(req, {ignoreSearch: true})
    .then(m => m || (req.mode === 'navigate' ? c.match('./') : undefined));
  try {
    return await Promise.race([net, new Promise(r => setTimeout(r, 4000)).then(async () => (await fallback()) || net)]);
  } catch (err) {
    const m = await fallback();
    if (m) return m;
    throw err;
  }
}
