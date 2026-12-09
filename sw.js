/* Service worker: guarda o app no aparelho para funcionar sem internet.
   Com internet busca sempre a versão nova (rede primeiro); sem internet usa a cópia guardada. */
const CACHE = 'orcamento-solar-v1.4.0';
const ARQUIVOS = ['./', './index.html', './styles.css', './calc.js', './graficos.js', './proposta.js', './conta.js', './drive.js', './pdfgen.js', './html2canvas.min.js', './jspdf.umd.min.js', './pdf.min.mjs', './pdf.worker.min.mjs', './app.js', './cidades.json', './manifest.webmanifest', './logo.png', './icon-192.png', './icon-512.png', './maskable-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.all(ARQUIVOS.map(u => fetch(new Request(u, { cache: 'reload' })).then(r => { if (r.ok) return c.put(u, r); }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const resp = await fetch(req, { cache: 'no-cache' });
      if (resp.ok) cache.put(req, resp.clone());
      return resp;
    } catch (err) {
      return (await cache.match(req, { ignoreSearch: true })) || (await cache.match('./index.html'));
    }
  })());
});
