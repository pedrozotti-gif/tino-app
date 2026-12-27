/* Cópias automáticas neste aparelho, para nenhuma atualização custar os dados de alguém.
   Antes de o Tino mexer no que estava salvo, o texto como veio vai para o IndexedDB: uma por dia de uso (as últimas 7), e sempre que a leitura der erro ou deixar algo de fora (as últimas 3).
   Ficam no mesmo navegador: não valem para celular perdido nem para quem apaga os dados do navegador. Para isso existe o backup (cofre.js). */
const BANCO = 'tino-copias', DIAS = 7, AVISOS = 3;
const pedido = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function loja(modo) {
  const p = indexedDB.open(BANCO, 1); p.onupgradeneeded = () => p.result.createObjectStore('c', { keyPath: 'id' });
  const db = await pedido(p), t = db.transaction('c', modo); t.oncomplete = t.onabort = () => db.close(); return t.objectStore('c');
}
export const listarCopias = async () => { try { return (await pedido((await loja('readonly')).getAll())).sort((a, b) => b.em - a.em); } catch { return []; } };
/* motivo: 'dia', 'erro' (não deu para ler), 'faltou' (algo ficou de fora) ou 'troca' (antes de abrir outra cópia) */
export async function guardarCopia(txt, motivo, agora = Date.now()) {
  if (!txt) return false;
  try {
    const L = await listarCopias(), dia = new Date(agora - 3 * 36e5).toISOString().slice(0, 10);
    if (motivo === 'dia' ? L.some(c => c.id === 'dia-' + dia) : L.some(c => c.motivo === motivo && c.txt === txt)) return false;
    let n = null; try { n = JSON.parse(txt).lancamentos?.length ?? 0; } catch { /* texto quebrado: guarda assim mesmo */ }
    const s = await loja('readwrite'); await pedido(s.put({ id: motivo === 'dia' ? 'dia-' + dia : `${motivo}-${agora}`, em: agora, motivo, n, txt }));
    const velhas = f => L.filter(f), some = [...velhas(c => c.motivo === 'dia').slice(DIAS - 1), ...velhas(c => c.motivo !== 'dia').slice(AVISOS - 1)].filter(c => (c.motivo === 'dia') === (motivo === 'dia'));
    for (const c of some) (await loja('readwrite')).delete(c.id);
    return true;
  } catch { return false; }   /* navegador sem IndexedDB (janela anônima antiga): o Tino segue igual */
}
/* pede ao navegador para não apagar os dados do Tino quando faltar espaço. No Firefox isso abre uma pergunta, então lá não pede */
export async function pedirPermanencia() { try { if (navigator.storage?.persist && !/firefox/i.test(navigator.userAgent) && !await navigator.storage.persisted()) await navigator.storage.persist(); } catch { /* segue */ } }
