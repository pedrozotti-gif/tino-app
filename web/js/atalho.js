/* O ATALHO DO IPHONE (Central de Controle, Botão de Ação, Tela Bloqueada), do lado do app.
   - O atalho manda o gasto para a nuvem (nuvem/bot.js, rotas /atalho/*) e ele espera na caixa até o app abrir e puxar.
   - Duas chaves, guardadas só neste navegador (fora dos dados: não vão em backup nem exportação):
       chaveApp: a conta deste app na nuvem. Se o Telegram já está ligado, é a mesma do bot (a caixa é uma só).
                 Senão, é uma chave só do atalho: NÃO liga o bot e não manda dado nenhum para a nuvem.
       chave:    a chave do atalho. Fica dentro do atalho do iPhone e só consegue ANOTAR.
   - Para a nuvem vão só o resumo da chave do atalho e os nomes das categorias. */
import { nuvem, estadoBot, mesclarCaixa } from './bot.js';

const CHAVE_ATALHO = 'tino-app:atalho';

/* ---------- partes puras (testadas em testes/atalho-app.test.mjs) ---------- */
export const catsParaAtalho = D => (D.orcamento || []).map(c => ({ id: String(c.id), nome: String(c.nome || '').trim() })).filter(c => c.nome);
export const resumoCats = cats => cats.map(c => `${c.id}=${c.nome}`).join('|');
/* o mesmo resumo que a nuvem faz da chave (sha-256, 16 bytes em hex) */
export async function idDaChave(chave) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(chave));
  return [...new Uint8Array(h)].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
}
/* puxar pela rota própria do atalho, ou deixar para a sincronização do Telegram (que já busca a mesma caixa) */
export function precisaPuxar(at, bot) {
  if (!at?.chave || !at.chaveApp) return false;
  return !(bot?.ligado && bot.chave === at.chaveApp);
}

/* ---------- o estado neste navegador ---------- */
export const estadoAtalho = () => { try { return JSON.parse(localStorage.getItem(CHAVE_ATALHO)) || {}; } catch { return {}; } };
const gravarAtalho = a => localStorage.setItem(CHAVE_ATALHO, JSON.stringify(a));
const aleatorio = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
/* o endereço que o celular chama quando chega um aviso do banco. Leva a chave que só anota */
export const linkAviso = n => { const at = estadoAtalho(); return n?.url && at.chave ? `${n.url}/atalho/aviso?c=${at.chave}` : ''; };
/* o que o celular chama quando a pessoa fecha o app do banco: o bot pergunta se teve gasto */
export const linkFechou = n => linkAviso(n).replace('/atalho/aviso?', '/atalho/fechou?');
/* quando o celular avisou de uma compra pela última vez e no que deu: { em, r } ou null */
export async function ultimoSinal() { const at = estadoAtalho(); return at.chaveId && at.chaveApp ? (await pedir('atalho', { sinal: at.chaveId }, at.chaveApp)).sinal : undefined; }
export const atalhoLigado = () => !!estadoAtalho().chave;

async function pedir(rota, corpo, chaveApp) {
  const n = await nuvem(); if (!n) throw new Error('sem nuvem');
  const r = await fetch(`${n.url}/app/${rota}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + chaveApp }, body: JSON.stringify({ ...corpo, v: 2 }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || 'A nuvem não respondeu.');
  return j;
}

/* liga (ou troca a chave, se já estava ligado). Depois disso a pessoa instala o atalho */
export async function ligarAtalho(D) {
  const at = estadoAtalho(), b = estadoBot();
  const chaveApp = at.chaveApp || (b.ligado && b.chave) || aleatorio(32);
  const chave = aleatorio(32), chaveId = await idDaChave(chave), cats = catsParaAtalho(D);
  await pedir('atalho', { chaveId, cats, ...(at.chaveId ? { antigo: at.chaveId } : {}) }, chaveApp);
  gravarAtalho({ chaveApp, chave, chaveId, catsEnviadas: resumoCats(cats), em: Date.now() });
  return estadoAtalho();
}
export async function desligarAtalho() {
  const at = estadoAtalho();
  try { if (at.chaveId && at.chaveApp) await pedir('atalho', { apagar: at.chaveId }, at.chaveApp); }
  finally { localStorage.removeItem(CHAVE_ATALHO); }
}
/* as categorias mudaram no app: a lista do atalho acompanha */
export async function atualizarCats(D) {
  const at = estadoAtalho(); if (!at.chave) return false;
  const cats = catsParaAtalho(D), marca = resumoCats(cats);
  if (marca === at.catsEnviadas) return false;
  await pedir('atalho', { chaveId: at.chaveId, cats }, at.chaveApp);
  gravarAtalho({ ...estadoAtalho(), catsEnviadas: marca });
  return true;
}
/* busca o que o atalho anotou. Devolve { novos } ou null quando não há o que fazer */
export async function puxarAtalho(D) {
  const at = estadoAtalho();
  if (!precisaPuxar(at, estadoBot())) return null;
  /* o bot foi ligado depois do atalho: o atalho passa para a conta do bot, senão as perguntas e os avisos não acham o chat.
     Primeiro muda o dono da chave, depois busca pela última vez o que ficou na caixa antiga */
  const b = estadoBot(), mudar = !!(b.ligado && b.chave && b.chave !== at.chaveApp);
  if (mudar) { await pedir('atalho', { apagar: at.chaveId }, at.chaveApp); await pedir('atalho', { chaveId: at.chaveId, cats: catsParaAtalho(D) }, b.chave); }
  const r = await pedir('caixa', {}, at.chaveApp);
  const m = mesclarCaixa(D, r.caixa);
  if (m.vistos.length) await pedir('caixa', { vistos: m.vistos }, at.chaveApp);
  if (mudar) gravarAtalho({ ...estadoAtalho(), chaveApp: b.chave });
  return { novos: m.novos, avisos: m.avisos };
}
