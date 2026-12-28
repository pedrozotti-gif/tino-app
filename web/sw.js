/* Tino offline: sempre tenta a rede primeiro (para nunca prender uma versão velha) e, sem internet, usa a última cópia.
   Só guarda arquivos do próprio app. Os dados da pessoa ficam no navegador, fora daqui. */
const CACHE = 'tino-v2', ENTRADA = 'tino-entrada';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', ev => ev.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE && k !== ENTRADA) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', ev => {
  const r = ev.request, u = new URL(r.url);
  if (r.method === 'POST' && u.origin === location.origin && u.pathname.endsWith('/compartilhar')) return ev.respondWith(receber(r));
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/') || u.pathname.includes('/videos/')) return;   /* vídeo vem em pedaços: o navegador cuida */
  ev.respondWith((async () => {
    try {
      /* sinal que falha por um instante ao abrir o app: tenta mais uma vez antes de usar a cópia */
      const resp = await fetch(r).catch(async e => { if (r.mode !== 'navigate') throw e; await new Promise(k => setTimeout(k, 400)); return fetch(r.url); });
      if (resp.ok) { const copia = resp.clone(); ev.waitUntil(caches.open(CACHE).then(c => c.put(r, copia)).catch(() => { /* sem espaço: segue sem a cópia */ })); }
      return resp;
    } catch {
      return (await caches.match(r, { ignoreSearch: true })) || (r.mode === 'navigate' && (await caches.match('./index.html') || await caches.match('./'))) || Response.error();
    }
  })());
});
/* "Compartilhar" no app do banco e escolher o Tino: o arquivo fica só neste aparelho, até o app abrir e ler */
async function receber(r) {
  let vai = './#painel';
  try {
    const f = await r.formData(), a = f.get('arquivo'), t = [f.get('titulo'), f.get('texto')].filter(x => typeof x === 'string' && x).join('\n');
    if (a && a.size) { const c = await caches.open(ENTRADA); await c.put('./entrada', new Response(a, { headers: { 'X-Nome': encodeURIComponent(a.name || 'arquivo') } })); vai = './#importar'; }
    else if (t) vai = './#colar?t=' + encodeURIComponent(t.slice(0, 1500));
  } catch { /* abre o Tino mesmo assim */ }
  return Response.redirect(new URL(vai, self.registration.scope).href, 303);
}
