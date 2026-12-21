/* Tino offline: sempre tenta a rede primeiro (para nunca prender uma versão velha) e, sem internet, usa a última cópia.
   Só guarda arquivos do próprio app. Os dados da pessoa ficam no navegador, fora daqui. */
const CACHE = 'tino-v2';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', ev => ev.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', ev => {
  const r = ev.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return;
  ev.respondWith((async () => {
    try {
      const resp = await fetch(r);
      if (resp.ok) { const c = await caches.open(CACHE); c.put(r, resp.clone()); }
      return resp;
    } catch {
      return (await caches.match(r, { ignoreSearch: true })) || (r.mode === 'navigate' && (await caches.match('./index.html') || await caches.match('./'))) || Response.error();
    }
  })());
});
