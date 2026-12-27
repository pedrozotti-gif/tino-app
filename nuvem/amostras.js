/* As amostras de extrato que o Tino não leu (web/js/telas/amostra.js). A pessoa toca em Enviar e a equipe recebe no WhatsApp.
   Vem sem conta e sem nome: ninguém sabe de quem é. O texto passa de novo pela máscara aqui, então nem um app mexido consegue mandar dado de alguém.
   Variável: DONO (o número da equipe, com 55 e DDD). Sem o WhatsApp ligado, as amostras esperam guardadas; o dono manda "amostras" para receber.
   Guarda (some em 90 dias): am:<quando><acaso> { em, banco, motivo, texto, visto }, ami:<resumo> (a mesma amostra não entra duas vezes), amn:<dia> (quantas no dia), amv:<dia> (já avisei hoje), dono (o chat do dono). */
import { mascarar } from '../web/js/mascara.js';
import { BANCOS } from '../web/js/bancos.js';
import { ehZap, zapLigado } from './zap.js';

const DIAS = 90 * 86400, POR_DIA = 40, PARTE = 3800;
const MOTIVO = { 'nao-abriu': 'não abriu', 'nao-bateu': 'faltou lançamento' };
/* o WhatsApp às vezes tira o 9 dos números do Brasil: 5511 9 8888-7777 e 5511 8888-7777 são o mesmo */
const semNove = n => String(n).replace(/\D/g, '').replace(/^(55\d{2})9(\d{8})$/, '$1$2');
export const ehDono = (env, chat) => !!env.DONO && ehZap(chat) && semNove(chat) === semNove(env.DONO);
const chatDono = async env => await env.KV.get('dono') || 'w' + String(env.DONO).replace(/\D/g, '');
const guardar = (env, k, a) => env.KV.put(k, JSON.stringify(a), { expirationTtl: DIAS });

/* devolve { erro, status } ou { ok }. O aviso ao dono fica em `depois`, para a pessoa não esperar por ele */
export async function receberAmostra(env, corpo, dizer, hoje) {
  const cru = typeof corpo?.texto === 'string' ? corpo.texto.slice(0, 20000).split('\n') : [], tipo = /^[A-Z0-9]{1,5}$/.exec(cru[0]?.trim())?.[0] || 'arquivo', texto = mascarar(cru.slice(1));
  if (texto.length < 10) return { erro: 'Essa amostra veio vazia.', status: 400 };
  const banco = BANCOS.find(b => b.id === corpo.banco)?.nome || 'banco não informado', motivo = MOTIVO[corpo.motivo] || MOTIVO['nao-abriu'], a = { em: hoje, banco, tipo, motivo, texto };
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(banco + tipo + texto)))].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('');
  if (await env.KV.get('ami:' + h)) return { ok: true };
  const n = +(await env.KV.get('amn:' + hoje) || 0); if (n >= POR_DIA) return { erro: 'Recebemos muitas amostras hoje. Tente de novo amanhã.', status: 429 };
  await env.KV.put('amn:' + hoje, String(n + 1), { expirationTtl: 2 * 86400 }); await env.KV.put('ami:' + h, '1', { expirationTtl: DIAS });
  const k = `am:${Date.now().toString(36)}${h.slice(0, 6)}`; await guardar(env, k, a);
  return { ok: true, depois: () => avisar(env, k, a, dizer, hoje) };
}
/* com a conversa aberta (24 horas) vai a amostra; fora dela só cabe o recado aprovado, que é pago: um por dia */
async function avisar(env, k, a, dizer, hoje) {
  if (!env.DONO || !zapLigado(env)) return;
  const chat = await chatDono(env);
  if (await env.KV.get('zw:' + chat)) return entregar(env, chat, k, a, dizer);
  if (await env.KV.get('amv:' + hoje)) return;
  await env.KV.put('amv:' + hoje, '1', { expirationTtl: 2 * 86400 });
  await dizer(env, chat, `Chegou uma amostra de extrato (${a.banco}, ${a.tipo}: ${a.motivo}). Responda "amostras" para receber.`, { nome: 'equipe' });
}
async function entregar(env, chat, k, a, dizer) {
  const partes = ['']; for (const l of a.texto.split('\n')) { if (partes.at(-1).length + l.length > PARTE) partes.push(''); partes[partes.length - 1] += (partes.at(-1) ? '\n' : '') + l; }
  for (const [i, p] of partes.entries()) await dizer(env, chat, `${i ? '(continua)' : `Amostra de extrato: ${a.banco}, ${a.tipo}. Motivo: ${a.motivo}. Dia ${a.em.slice(8)}/${a.em.slice(5, 7)}.`}\n\n${p}`);
  await guardar(env, k, { ...a, visto: true });
}
/* o dono escreveu. Devolve true se era o pedido das amostras */
export async function doDono(env, chat, cmd, dizer) {
  if (!ehDono(env, chat)) return false;
  if (await env.KV.get('dono') !== chat) await env.KV.put('dono', chat);
  if (!/^\/?amostras?[.!]?$/.test(cmd)) return false;
  const novas = []; let cursor;
  do { const r = await env.KV.list({ prefix: 'am:', cursor }); for (const { name } of r.keys) { const v = await env.KV.get(name), a = v && JSON.parse(v); if (a && !a.visto) novas.push([name, a]); } cursor = r.list_complete ? null : r.cursor; } while (cursor);
  for (const [k, a] of novas.slice(0, 5)) await entregar(env, chat, k, a, dizer);
  await dizer(env, chat, novas.length > 5 ? `Faltam ${novas.length - 5}. Mande "amostras" de novo para receber.` : novas.length ? 'Essas são todas as amostras novas.' : 'Nenhuma amostra nova por enquanto.');
  return true;
}
