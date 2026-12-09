/* Service worker: guarda o app no aparelho para funcionar sem internet */
const CACHE = 'orcamento-solar-v1.2.0';
const ARQUIVOS = ['./', './index.html', './styles.css', './calc.js', './graficos.js', './proposta.js', './conta.js', './pdf.min.mjs', './pdf.worker.min.mjs', './app.js', './cidades.json', './manifest.webmanifest', './logo.png', './icon-192.png', './icon-512.png', './maskable-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(guardado => {
      const rede = fetch(req).then(resp => {
        if (resp.ok) { const copia = resp.clone(); caches.open(CACHE).then(c => c.put(req, copia)); }
        return resp;
      }).catch(() => guardado || caches.match('./index.html'));
      return guardado || rede;
    })
  );
});
