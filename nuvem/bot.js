/* =====================================================================
   O BOT DO TINO NO TELEGRAM E NO WHATSAPP (um só, para todos os clientes). Roda na Cloudflare (Workers + KV).
   Este arquivo fala "telegramês"; zap.js traduz para o WhatsApp. O chat do WhatsApp começa com 'w'.

   Como a pessoa liga: no app, "Ligar no Telegram" cria um código e abre t.me/<bot>?start=<código>.
   O bot recebe /start <código>, acha a conta e passa a falar só com aquele chat.

   A conta não tem senha nem e-mail: o app guarda uma chave aleatória (64 letras) e manda no cabeçalho.
   Aqui fica só o resumo dela (sha-256), então quem lê o KV não consegue se passar pelo app.

   Onde fica guardado: no D1 (banco SQLite da Cloudflare), numa tabela chave-valor (kv). É consistente na hora
   (o que o bot anota aparece no app no pedido seguinte) e o plano grátis aguenta 100 mil gravações por dia.
   Sem D1 (nos testes), usa um KV comum. O que fica guardado:
     c:<id>  { chat, avisos, em, fatia }   fatia = o pedaço dos dados que o bot precisa (limites, contas, gastos recentes)
     h:<id>  [{ p, r }]                    as últimas 3 trocas da conversa com a IA (some em 15 min)
     bl:<id> { codigo, valor, vence, nome }  o boleto que espera o valor ou o vencimento (some em 15 min)
     x:<id>  { itens, ultimo, inv }        o que o bot mudou (ação) tem a volta em inv: { id: ação que desfaz }; gastos anotados pelo bot que o app ainda não buscou
     t:<chat> id                           de qual conta é esse chat
     ac:<id> { falta, ... }                a dívida que espera os nomes ou o valor (some em 15 min)
     k:<código> id                         link de ligar, vale 1 hora
     v:<id>  { rev, em, dados }            backup dos aparelhos, cifrado no aparelho (ninguém aqui lê; ver web/js/cofre.js)
     a:<idAtalho> { dono, cats, em }       atalho do iPhone (Central de Controle): a chave dele só ANOTA, na caixa x:<dono>
     ia:<id>:<dia> { audio, frase, pergunta, foto }   quantas vezes a IA foi usada no dia (some em 2 dias); o áudio, a frase e a foto não ficam guardados
     pl:<id> { nome, alvo, opcoes }        o último plano montado, para o botão "Salvar" (some em 1 dia)
     p:<id>  { ate }                       até que dia o plano pago vale (só conta com SO_PRO = 1; durante os testes o bot é de todos)
     q:<id>  { q, ... }                    a última pergunta, para entender "e mês passado?" (some em 15 minutos)
     g:<grupo>    { nome, dono, criado }   desafio entre amigos (o código do grupo é o convite)
     gm:<grupo>:<membro> { apelido, entrou, em, mes, nota, faixa, fogo, nivel, missao, fechadas }   só apelido e pontos, nunca reais
   Variáveis: DB (D1) ou KV, TG (token do bot), SEGREDO (confere que a mensagem veio do Telegram), BOT (nome do bot), CONTATO (e-mail da ajuda humana, opcional), DONO (número da equipe que recebe as amostras, ver amostras.js), SO_PRO (1 = só quem paga), ZAP_* (WhatsApp, ver zap.js), AI (Workers AI, opcional: áudio e frases soltas, ver ia.js).
   ===================================================================== */
import { doAmigos } from './amigos.js';
import { receberAmostra, doDono } from './amostras.js';
import { lerExtratoFoto } from './extrato-foto.js';
import { doCasa, apagarCasa, entregarTodas, casaDaManha, contasDaCasa, avisar as avisarFila, esquecer, escolhas } from './casa.js';
import { catDoTexto, lerAnotacao, tipoExtra, tipoEntrada, NOME_EXTRA, reconhecer, limpo } from '../web/js/gastos.js';
import { lerAvisos } from '../web/js/automatico.js';
import { poteDoDia, possoComprar, mesEmNumeros } from '../web/js/dia.js';
import { saldoAgora, contasDoMes } from '../web/js/contas.js';
import { lerCartao, lancarParcelas, registrarCompra, apagarCompra, valorParcela } from '../web/js/cartoes.js';
import { entender, responder, pareceConversa, semanaDosPlanos, avisoLimites } from './conversa.js';
import { ehZap, zap, zapLigado, baixarZap, receberZap, conferirEndereco, assinaturaOk } from './zap.js';
import { lerAcao, contarAcao, cobrancas } from './acoes.js';
import { continuarAcerto, falaDeDivida, acertoIA, cobrancasDe, lembrarAcertos } from './acertos.js';
import { aberta, conversar } from './papo.js';
import { mesDe, addMes } from '../web/js/calculos.js';
import { lerBoleto, codigoOk, PARECE } from '../web/js/boleto.js';
import { aplicar, inversa, oQueAcerta } from '../web/js/acoes.js';
import '../web/js/planejar.js';
import { diaMais } from '../web/js/dia.js';
import { ouvir, separar, qualPergunta, verFoto, fraseSolta, numerosPorExtenso, numerosDo, MAX_SEGUNDOS } from './ia.js';

const P = globalThis.Planejar, MAX_TEXTO = 400, MAX_CAIXA = 300;
/* limite por pessoa, para ninguém travar o bot dos outros (por instância; conta aproximada, mas barata) */
const LIMITES = { chat: [20, 60e3], app: [40, 60e3], cofre: [60, 60e3], atalho: [30, 60e3], desafio: [30, 60e3], amigos: [40, 60e3], amostra: [6, 3600e3], foto: [12, 3600e3] }, BALDES = new Map();
export function passouLimite(tipo, quem, agora = Date.now()) {
  const [max, janela] = LIMITES[tipo], k = tipo + ':' + quem, l = (BALDES.get(k) || []).filter(t => agora - t < janela);
  l.push(agora); BALDES.set(k, l);
  if (BALDES.size > 5000) for (const [kk, v] of BALDES) if (!v.length || agora - v.at(-1) > janela) BALDES.delete(kk);
  return l.length > max;
}

/* ---------- armazenamento: D1 com a mesma cara de um KV ---------- */
export const TABELA = 'CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL, expira INTEGER)';
export function loja(env) {
  if (!env.DB) return env.KV;
  const db = env.DB;
  return {
    get: async k => (await db.prepare('SELECT v FROM kv WHERE k = ?1 AND (expira IS NULL OR expira > ?2)').bind(k, Date.now()).first())?.v ?? null,
    put: async (k, v, opt) => { await db.prepare('INSERT INTO kv (k, v, expira) VALUES (?1, ?2, ?3) ON CONFLICT(k) DO UPDATE SET v = excluded.v, expira = excluded.expira').bind(k, v, opt?.expirationTtl ? Date.now() + opt.expirationTtl * 1000 : null).run(); },
    delete: async k => { await db.prepare('DELETE FROM kv WHERE k = ?1').bind(k).run(); },
    /* grava só se a versão guardada ainda for a esperada, numa ordem só (dois aparelhos ao mesmo tempo: um ganha, o outro junta e tenta de novo) */
    trocar: async (k, v, rev) => (await db.prepare("INSERT INTO kv (k, v, expira) VALUES (?1, ?2, NULL) ON CONFLICT(k) DO UPDATE SET v = excluded.v, expira = NULL WHERE json_extract(kv.v, '$.rev') = ?3").bind(k, v, rev).run()).meta?.changes > 0,
    list: async ({ prefix, cursor }) => {
      const { results } = await db.prepare('SELECT k FROM kv WHERE k > ?1 AND k < ?2 ORDER BY k LIMIT 500').bind(cursor || prefix, prefix + '\uffff').all();
      return { keys: results.map(r => ({ name: r.k })), list_complete: results.length < 500, cursor: results.at(-1)?.k };
    },
    limpar: async () => { await db.prepare('DELETE FROM kv WHERE expira IS NOT NULL AND expira <= ?1').bind(Date.now()).run(); },
  };
}
const comLoja = env => env.DB ? { ...env, KV: loja(env) } : env;
const AJUDA = [
  'É só me mandar o gasto do jeito que você falaria:',
  '• uber 18,90',
  '• mercado 52 ontem',
  '• lanche 25 dia 12/12',
  '• tênis 300 em 6x no cartão',
  'Ou mande a foto da notinha ou do comprovante.',
  '',
  'Boleto: cole o código, ou mande a foto ou o PDF. Eu anoto o valor e lembro no dia.',
  '',
  'Dinheiro que entrou também:',
  '• recebi 800 cliente',
  '• recebi pix 50 Ana (racha, devolução)',
  '• recebi 13º 1500 (férias, comissão e bônus também)',
  '',
  'E eu mudo o Tino por você:',
  '• paguei a luz (dou baixa na conta)',
  '• guardei 50 · guardei 50 pro celular',
  '• 120 da pizza dividido com Bia e Leo',
  '• paguei 72 pra minha mãe, uma parcela de 6',
  '• Ana, Bia e Leo me devem 50 cada do churrasco',
  '• emprestei 100 pro João até dia 10',
  '• cobrar (as mensagens prontas) · a Ana me pagou',
  '• limite do mercado 500',
  '• cria a conta de internet, 99 no dia 10',
  '',
  'E pode perguntar (ou tocar nos botões aqui embaixo):',
  '• quanto posso gastar hoje',
  '• quanto tenho na conta',
  '• quanto gastei de iFood esse mês?',
  '• onde gastei mais?',
  '• quero ir para a Itália em julho (eu monto o plano)',
  '• quanto está a fatura?',
  '• como estou? (o resumo de tudo)',
  '• vou estourar algum limite?',
  '• por que meu dinheiro acabou? o que eu corto para sobrar 200? (a gente conversa)',
  '• quem me deve? · minhas dívidas · meus desejos',
  '• posso comprar 120',
  '• contas: as próximas contas a vencer',
  '• desfazer: apaga o último que eu anotei',
  '• avisos: liga ou desliga a mensagem das 9h',
  '• conversa: liga ou desliga a conversa sobre o seu dinheiro',
  '• ia: liga ou desliga o áudio, a foto e as frases com vários gastos',
].join('\n');
const TECLADO = { keyboard: [[{ text: 'Quanto posso gastar hoje?' }, { text: 'Quanto tenho na conta?' }], [{ text: 'Quanto gastei?' }, { text: 'Próximas contas' }], [{ text: 'Desfazer o último' }, { text: 'Ajuda' }]], resize_keyboard: true, is_persistent: true };
/* o que eu respondo quando a mensagem não é gasto nem pergunta que eu conheço */
const NAO_SEI = ['Essa eu ainda não sei responder. Toque num botão aqui embaixo ou mande:', '• quanto posso gastar hoje', '• quanto tenho na conta', '• quanto gastei', '• próximas contas', '• posso comprar 120', '', 'Para anotar um gasto: mercado 52,30', 'Dinheiro que entrou: recebi pix 50'].join('\n');
const COM_BOTOES = { reply_markup: TECLADO };
/* no WhatsApp não há botões fixos: junto da ajuda vai um menu [título, o que ele pergunta, explicação] */
const MENU = [['Quanto posso gastar?', 'Quanto posso gastar hoje?', 'O que ainda dá hoje'], ['Como estou?', 'Como estou?', 'O resumo de tudo'], ['Quanto tenho na conta?', 'Quanto tenho na conta?'], ['Quanto gastei?', 'Quanto gastei?', 'Hoje e no mês'], ['Próximas contas', 'Próximas contas', 'O que vence em 15 dias'], ['Fatura do cartão', 'Quanto está a fatura?'], ['Meus desejos', 'Meus desejos', 'Quanto falta para cada um'], ['Desfazer o último', 'Desfazer', 'Apaga o que eu anotei']];
const COM_MENU = { ...COM_BOTOES, menu: MENU };
const onde = chat => ehZap(chat) ? 'WhatsApp' : 'Telegram';
/* o bot é do plano pago. SO_PRO só é ligado quando a cobrança existir */
export const temPlano = async (env, id, hoje = hojeBR()) => env.SO_PRO !== '1' || ((await ler(env, 'p:' + id))?.ate || '') >= hoje;
const SEM_PLANO = 'O Tino por mensagem faz parte do plano Pro. Assine no app e volte aqui: os seus dados continuam guardados no seu aparelho.';

export default {
  async fetch(req, envBruto, ctx) {
    const res = await atender(req, envBruto, ctx);
    /* só o próprio Tino (o site e o servidor local) pode chamar daqui de dentro de um navegador */
    const o = req.headers.get('Origin') || '';
    if (ORIGENS.test(o)) { res.headers.set('Access-Control-Allow-Origin', o); res.headers.set('Vary', 'Origin'); }
    return res;
  },
  /* dois relógios: o das 9h e o de 5 em 5 minutos, que só entrega os avisos da casa que estavam esperando */
  async scheduled(ev, envBruto, ctx) { const env = comLoja(envBruto); if (String(ev?.cron).includes('/5')) return ctx.waitUntil(entregarTodas(env, AJUDA_CASA)); ctx.waitUntil(fecharDesafios(env).catch(e => console.log('desafio', e?.message)).then(() => manha(env)).finally(() => env.KV.limpar?.())); },
};
const AJUDA_CASA = { idDaChave: c => idDaChave(c), limpar: n => limparApelido(n), dizer: (...a) => dizer(...a), ehZap: c => ehZap(c), temPlano: (e, i) => temPlano(e, i), hora: t => horaBR(t) };
export const ORIGENS = /^(https:\/\/([a-z0-9-]+\.)?meutino\.pages\.dev|https:\/\/pedrozotti-gif\.github\.io|http:\/\/(localhost|127\.0\.0\.1):\d{2,5})$/;
const MAX_PEDIDO = 2_000_000;
async function atender(req, envBruto, ctx) {
    const u = new URL(req.url), env = comLoja(envBruto);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors() });
    if (+(req.headers.get('Content-Length') || 0) > MAX_PEDIDO) return json({ erro: 'Pedido grande demais.' }, 413);
    try {
      if (u.pathname === '/tg' && req.method === 'POST') {
        if (req.headers.get('X-Telegram-Bot-Api-Secret-Token') !== env.SEGREDO) return new Response('não', { status: 403 });
        const upd = await req.json().catch(() => null);
        if (upd) ctx.waitUntil(tratar(env, upd).catch(e => console.log('erro no update', e?.message)));
        return new Response('ok');
      }
      if (u.pathname === '/zap' && zapLigado(env)) {
        if (req.method === 'GET') return conferirEndereco(u, env);
        const cru = await req.text(); if (!await assinaturaOk(cru, req.headers.get('X-Hub-Signature-256'), env.ZAP_APP)) return new Response('não', { status: 403 });
        ctx.waitUntil(receberZap(env, JSON.parse(cru), tratar).catch(e => console.log('erro no WhatsApp', e?.message)));
        return new Response('ok');
      }
      if (u.pathname.startsWith('/app/') && req.method === 'POST') return await doApp(req, env, u.pathname.slice(5));
      if (u.pathname.startsWith('/cofre/') && req.method === 'POST') return await doCofre(req, env, u.pathname.slice(7));
      /* fechou o app do banco: no iPhone a ação mais simples só abre o link, por isso vale GET */
      if (u.pathname.startsWith('/atalho/') && (req.method === 'POST' || (req.method === 'GET' && /^\/atalho\/fechou\/?$/.test(u.pathname)))) return await doAtalho(req, env, u.pathname.slice(8));
      /* a amostra de um extrato que o Tino não leu: sem conta, só o formato */
      if (u.pathname === '/amostra' && req.method === 'POST') {
        if (passouLimite('amostra', req.headers.get('CF-Connecting-IP') || 'x')) return json({ erro: 'Já recebemos várias amostras suas. Tente mais tarde.' }, 429);
        const { status, depois, ...r } = await receberAmostra(env, await req.json().catch(() => null), dizer, hojeBR());
        if (depois) ctx.waitUntil(depois().catch(e => console.log('amostra', e?.message)));
        return json(r, status);
      }
      /* uma página de extrato em foto: só com a permissão da pessoa, e a imagem não fica guardada */
      if (u.pathname === '/extrato-foto' && req.method === 'POST') {
        if (!ORIGENS.test(req.headers.get('Origin') || '')) return json({ erro: 'Abra pelo Tino.' }, 403);
        const ip = req.headers.get('CF-Connecting-IP') || 'x'; if (passouLimite('foto', ip)) return json({ erro: 'Muitas fotos seguidas. Espere um pouco.' }, 429);
        const { status, ...r } = await lerExtratoFoto(env, await req.json().catch(() => null), ip, hojeBR()); return json(r, status);
      }
      if (u.pathname.startsWith('/desafio/') && req.method === 'POST') return await doDesafio(req, env, u.pathname.slice(9));
      if (u.pathname.startsWith('/amigos/') && req.method === 'POST') {
        const id = await idDaChave((req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '')); if (!id) return json({ erro: 'Chave inválida.' }, 401);
        if (passouLimite('amigos', id)) return json({ erro: 'Muitos pedidos seguidos. Espere um minutinho.' }, 429);
        const corpo = (await req.json().catch(() => null)) || {}, idBot = corpo.bot === undefined ? null : await idDaChave(String(corpo.bot)) || '';
        return await doAmigos(u.pathname.slice(8), id, corpo, env, json, { idBot, avisar: (b, t, q, c) => avisarAmigo(env, b, t, q, c) });
      }
    } catch (e) {
      return json({ erro: 'Algo deu errado aqui. Tente de novo em instantes.' }, 500);
    }
    return new Response('', { status: 404 });
}

/* ---------- utilidades ---------- */
const cors = () => ({ 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Max-Age': '86400' });
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...cors() } });
const jsonPadrao = json;
const textoPuro = (t, status = 200) => new Response(String(t), { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...cors() } });
export const hojeBR = (ms = Date.now()) => new Date(ms - 3 * 3600e3).toISOString().slice(0, 10);
const horaBR = (ms = Date.now()) => new Date(ms - 3 * 3600e3).getUTCHours();
export function reais(v) {
  const n = Math.round(Math.abs(v) * 100), int = String(Math.floor(n / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'), c = String(n % 100).padStart(2, '0');
  return `${v < 0 ? '-' : ''}R$ ${int},${c}`;
}
const maiuscula = s => s.charAt(0).toUpperCase() + s.slice(1);
const dm = d => `${+d.slice(8)}/${+d.slice(5, 7)}`;
export async function idDaChave(chave) {
  if (!/^[a-f0-9]{64}$/.test(chave || '')) return null;
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(chave));
  return [...new Uint8Array(h)].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
}
const ler = async (env, k) => { const v = await env.KV.get(k); return v ? JSON.parse(v) : null; };
const gravar = (env, k, v, opt) => env.KV.put(k, JSON.stringify(v), opt);
async function tg(env, metodo, p) {
  if (ehZap(p.chat_id) || p.callback_query_id === 'w') return zap(env, metodo, p);
  const { menu, nome, gratis, ...resto } = p; p = resto;   /* só o WhatsApp usa */
  const r = await fetch(`https://api.telegram.org/bot${env.TG}/${metodo}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p) });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) throw new Error(j.description || `Telegram ${r.status}`);
  return j.result;
}
/* o arquivo que a pessoa mandou (áudio ou foto) */
async function baixar(env, id, max) {
  if (String(id).startsWith('w:')) return baixarZap(env, id, max);
  const a = await tg(env, 'getFile', { file_id: id }), r = await fetch(`https://api.telegram.org/file/bot${env.TG}/${a.file_path}`);
  if (!r.ok) throw new Error('arquivo ' + r.status);
  return { dados: await r.arrayBuffer() };
}
const dizer = (env, chat, text, extra = {}) => tg(env, 'sendMessage', { chat_id: chat, text, ...extra });

/* ---------- o que vem do app ---------- */
async function doApp(req, env, rota) {
  const id = await idDaChave((req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''));
  if (!id) return json({ erro: 'Chave inválida.' }, 401);
  if (passouLimite('app', id)) return json({ erro: 'Muitos pedidos seguidos. Espere um minutinho.' }, 429);
  const corpo = await req.json().catch(() => ({}));
  if (rota === 'ligar') {
    const cod = String(corpo.codigo || '');
    if (!/^[A-Za-z0-9_-]{16,40}$/.test(cod)) return json({ erro: 'Código inválido.' }, 400);
    if (!await temPlano(env, id)) return json({ erro: SEM_PLANO }, 402);
    await env.KV.put('k:' + cod, id, { expirationTtl: 3600 });
    return json({ bot: env.BOT });
  }
  /* o atalho do iPhone: o app diz qual é a chave dele (só o resumo) e quais são as categorias */
  if (rota === 'atalho') {
    if (typeof corpo.apagar === 'string') {
      const a = await ler(env, 'a:' + corpo.apagar);
      if (a?.dono === id) { await env.KV.delete('a:' + corpo.apagar); await env.KV.delete('as:' + corpo.apagar); }
      return json({ ok: true });
    }
    if (typeof corpo.sinal === 'string') { const s = (await ler(env, 'a:' + corpo.sinal))?.dono === id ? await ler(env, 'as:' + corpo.sinal) : null; return json({ sinal: s }); }
    if (!/^[a-f0-9]{32}$/.test(corpo.chaveId || '')) return json({ erro: 'Chave do atalho inválida.' }, 400);
    const dela = await ler(env, 'a:' + corpo.chaveId);
    if (dela && dela.dono !== id) return json({ erro: 'Essa chave já é de outro aparelho.' }, 409);
    if (typeof corpo.antigo === 'string' && corpo.antigo !== corpo.chaveId) {
      const velho = await ler(env, 'a:' + corpo.antigo);
      if (velho?.dono === id) await env.KV.delete('a:' + corpo.antigo);
    }
    await gravar(env, 'a:' + corpo.chaveId, { dono: id, cats: limparCats(corpo.cats), em: Date.now() });
    return json({ ok: true });
  }
  /* quem não ligou o Telegram: só busca o que o atalho anotou, sem mandar dado nenhum */
  if (rota === 'caixa') {
    const x = (await ler(env, 'x:' + id)) || { itens: [] }, vistos = new Set(Array.isArray(corpo.vistos) ? corpo.vistos : []);
    if (vistos.size && x.itens.some(i => vistos.has(i.id))) { x.itens = x.itens.filter(i => !vistos.has(i.id)); await gravar(env, 'x:' + id, x); }
    return json({ caixa: corpo.v >= 2 ? x.itens : x.itens.filter(i => !i.acao) });
  }
  /* o que ela não quer saber de amigos e do desafio */
  if (rota === 'avisos') return json({ nao: await escolhas(env, id, corpo.nao) });
  const c = (await ler(env, 'c:' + id)) || { chat: null, avisos: true };
  if (rota === 'sync') {
    if (corpo.fatia && typeof corpo.fatia === 'object') { c.fatia = limparFatia(corpo.fatia); c.em = Date.now(); await gravar(env, 'c:' + id, c); }
    /* app aberto numa versão antiga não conhece as ações: elas esperam o app novo */
    const v = corpo.v >= 2 ? 2 : 1; if (v > (c.v || 1)) { c.v = v; await gravar(env, 'c:' + id, c); }
    const x = (await ler(env, 'x:' + id)) || { itens: [] }, vistos = new Set(Array.isArray(corpo.vistos) ? corpo.vistos : []);
    if (vistos.size && x.itens.some(i => vistos.has(i.id))) { x.itens = x.itens.filter(i => !vistos.has(i.id)); await gravar(env, 'x:' + id, x); }
    return json({ ligado: !!c.chat, avisos: c.avisos !== false, fatia: !!c.fatia, caixa: v >= 2 ? x.itens : x.itens.filter(i => !i.acao) });
  }
  if (rota === 'desligar') {
    /* ainda há gasto que o app não buscou: não apaga nada, o app busca e pede de novo */
    if (corpo.vazio && c.chat && (await ler(env, 'x:' + id))?.itens?.length) return json({ ligado: true });
    if (c.chat) {
      await env.KV.delete('t:' + c.chat);
      await dizer(env, c.chat, 'Pronto, desliguei este chat do seu Tino. Para ligar de novo, é só tocar em "Ligar no ' + onde(c.chat) + '" no app.', { reply_markup: { remove_keyboard: true } }).catch(() => {});
    }
    await env.KV.delete('c:' + id); await env.KV.delete('x:' + id); await env.KV.delete('h:' + id);
    for (const k of ['np:', 'nq:', 'pd:']) await env.KV.delete(k + id);
    return json({ ligado: false });
  }
  return json({ erro: 'Não conheço esse pedido.' }, 404);
}
/* ---------- o atalho do iPhone (Central de Controle, Botão de Ação, Tela Bloqueada) ----------
   Vem do app Atalhos, não de um navegador. A chave dele só anota: não lê nada e não mexe em mais nada. */
const limparCats = cats => (Array.isArray(cats) ? cats : []).filter(c => c && (typeof c.id === 'string' || typeof c.id === 'number') && typeof c.nome === 'string' && c.nome.trim())
  .slice(0, 40).map(c => ({ id: String(c.id).slice(0, 30), nome: c.nome.trim().slice(0, 40) }));
const semAcentoMin = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
/* "30,50", "R$ 1.234,56", 12.5 ou 30 -> número em reais; fora de R$ 0,01 a R$ 99.999,99 -> null */
export function lerValor(v) {
  let n;
  if (typeof v === 'number') n = v;
  else {
    let t = String(v ?? '').replace(/[^\d.,]/g, '');
    if (/,\d{3}\.\d{1,2}$/.test(t)) t = t.replace(/,/g, '');   /* iPhone em inglês: 1,234.56 */
    else if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');   /* 1.500 = mil e quinhentos */
    n = t ? Number(t) : NaN;
  }
  if (!Number.isFinite(n)) return null;
  n = Math.round(n * 100) / 100;
  return n >= 0.01 && n <= 99999.99 ? n : null;
}
/* quem monta a automação à mão escreve "Valor", "Cartão" ou "Comerciante": vale igual */
const NOMES_CAMPO = { valor: 'valor', quantia: 'valor', amount: 'valor', total: 'valor', lugar: 'lugar', comerciante: 'lugar', loja: 'lugar', merchant: 'lugar', local: 'lugar', cartao: 'cartao', 'cartao ou passe': 'cartao', card: 'cartao', texto: 'texto', mensagem: 'texto' };
const campos = o => { const s = {}; for (const [k, v] of Object.entries(o)) { const n = NOMES_CAMPO[semAcentoMin(k).trim()]; if (n && (s[n] == null || s[n] === '')) s[n] = v; } return s; };
const ATALHO_SEM_CHAVE = 'Chave do atalho inválida. Abra o Tino e toque em Instalar atalho de novo.';
const TRINTA_DIAS = 30 * 864e5;
async function doAtalho(req, env, rota) {
  rota = decodeURIComponent(rota).replace(/[^a-z]/gi, '').toLowerCase();   /* endereço colado com crase ou espaço no fim ainda vale */
  /* anotar responde só a frase, em texto puro (até nos erros): o atalho mostra a resposta direto na notificação */
  const json = rota === 'anotar' || rota === 'aviso' || rota === 'fechou' ? (o, s) => textoPuro(o.texto || o.erro, s) : (o, s) => jsonPadrao(o.erro && !o.texto ? { ...o, texto: o.erro } : o, s);
  /* colar no iPhone às vezes traz espaço, quebra de linha ou letra maiúscula: vale a chave de 64 letras que estiver no meio */
  /* a chave vem no cabeçalho Authorization ou, mais fácil de montar no iPhone, no campo "chave" do JSON */
  /* o app que manda o aviso do banco (MacroDroid, Atalhos) às vezes manda texto puro ou formulário em vez de JSON */
  const cru = await req.text().catch(() => ''); let corpo = {};
  try { corpo = JSON.parse(cru) || {}; } catch { corpo = /x-www-form-urlencoded/i.test(req.headers.get('Content-Type') || '') && /(^|&)(texto|valor)=/.test(cru) ? Object.fromEntries(new URLSearchParams(cru)) : { texto: cru }; }
  if (typeof corpo !== 'object') corpo = { texto: String(corpo) };
  const achar = t => (String(t || '').toLowerCase().match(/[a-f0-9]{64}/) || [''])[0];
  const id = await idDaChave(achar(req.headers.get('Authorization')) || achar(corpo.chave) || (rota === 'aviso' || rota === 'fechou' ? achar(new URL(req.url).searchParams.get('c')) : ''));
  if (!id) {
    /* diz o que chegou (nunca a chave): ajuda quem monta o atalho a achar o erro */
    const cab = req.headers.get('Authorization') || (corpo.chave ? String(corpo.chave) : '');
    const motivo = !cab ? ' (não chegou a chave: nem no cabeçalho Authorization, nem no campo chave)' : ` (chegou o cabeçalho, mas sem a chave inteira: ${(cab.replace(/^\s*bearer:?/i, '').match(/[a-f0-9]/gi) || []).length} de 64 letras e números)`;
    return json({ erro: ATALHO_SEM_CHAVE + motivo }, 401);
  }
  if (passouLimite('atalho', id)) return json({ erro: 'Muitos gastos seguidos. Espere um minutinho.' }, 429);
  const a = await ler(env, 'a:' + id);
  if (!a?.dono) return json({ erro: ATALHO_SEM_CHAVE + ' (a chave chegou inteira, mas não está ligada: copie de novo no Tino)' }, 401);
  if (rota === 'aviso') {
    /* o app mostra "o último aviso chegou às 12h41": assim dá para saber se foi o celular que não mandou. Fica só a hora e o que aconteceu */
    const r = await receberAviso(env, a, campos(corpo)); await gravar(env, 'as:' + id, { em: Date.now(), r: r.r }, { expirationTtl: 60 * 86400 });
    return json({ ok: true, texto: r.texto });
  }
  if (rota === 'fechou') return json({ ok: true, texto: await perguntar(env, a) });
  if (rota === 'categorias') return json({ cats: (a.cats || []).map(c => c.nome) });
  if (rota === 'anotar') {
    const valor = lerValor(corpo.valor);
    if (valor == null) return json({ erro: 'Não entendi o valor. Digite só o número, por exemplo 30,50.' }, 400);
    /* o iPhone às vezes manda a escolha como lista ou dicionário: pega o nome de dentro */
    let bruto = corpo.cat;
    if (Array.isArray(bruto)) bruto = bruto[0];
    if (bruto && typeof bruto === 'object') bruto = bruto.nome ?? bruto.name ?? Object.values(bruto)[0];
    const pedido = semAcentoMin(bruto), cats = a.cats || [];
    const achada = pedido && (cats.find(c => semAcentoMin(c.nome) === pedido || semAcentoMin(c.id) === pedido)
      || cats.find(c => semAcentoMin(c.nome).includes(pedido) || pedido.includes(semAcentoMin(c.nome))));
    /* sem categoria, ou com Outros: vale o que a pessoa escreveu e o que ela já ensinou ao Tino */
    const pelo = catDoTexto(achada?.id, corpo.desc, cats, (await ler(env, 'c:' + a.dono))?.fatia?.regrasGasto || {});
    const cat = cats.find(c => c.id === pelo) || { id: 'outros', nome: 'Outros' };
    const aviso = achada || !pedido || cat.id !== 'outros' ? '' : ` (não achei a categoria "${String(bruto).slice(0, 30)}")`;
    const x = (await ler(env, 'x:' + a.dono)) || { itens: [] }, agora = Date.now();
    x.itens = x.itens.filter(i => !(i.em && agora - i.em > TRINTA_DIAS));
    if (x.itens.length >= MAX_CAIXA) return json({ erro: 'Tem muita coisa esperando. Abra o Tino uma vez para ele buscar, e depois continue anotando.' }, 429);
    const item = { id: 'at' + agora.toString(36) + Math.random().toString(36).slice(2, 6), data: hojeBR(agora), valor, cat: cat.id,
      desc: String(corpo.desc ?? '').trim().slice(0, 80), origem: 'atalho', em: agora };
    x.itens.push(item);
    /* se o aviso do cartão chegar atrasado, já sabe que essa compra entrou */
    x.vistos = [...(x.vistos || []).filter(k => agora - k.em < 2 * 60e3), { k: `gasto${valor}`, em: agora }]; await gravar(env, 'x:' + a.dono, x);
    return json({ ok: true, texto: `Anotado: ${reais(valor)} em ${cat.nome}${aviso}` });
  }
  return json({ erro: 'Não conheço esse pedido.' }, 404);
}
/* ---------- desafio entre amigos ----------
   Um grupo compara a Nota do mês (0 a 1000), a ofensiva e a missão da semana. Aqui só passam apelido e pontos:
   nenhum valor em reais. Quem tem o código do grupo (o link de convite) pode entrar; o grupo tem no máximo 30 pessoas.
   A chave de cada pessoa (64 letras) fica no aparelho dela; aqui só o resumo, como nas outras rotas. */
export const MAX_MEMBROS = 30;
const NIVEIS_FOGO = new Set(['apagado', 'faisca', 'chama', 'rosa', 'roxo', 'azul', 'verde', 'ouro', 'lenda']);
const FAIXAS_NOTA = new Set(['comecando', 'caminho', 'bem', 'craque', 'lenda']);
const TTL_MEMBRO = 150 * 86400, TTL_GRUPO = 400 * 86400;
const MES_OK = /^\d{4}-(0[1-9]|1[0-2])$/, GRUPO_OK = /^[a-z2-9]{10}$/;
export const limparApelido = s => String(s ?? '').replace(/[\u0000-\u001f\u007f<>"`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
const inteiro = (v, max) => Number.isInteger(+v) && +v >= 0 && +v <= max ? +v : 0;
/* os pontos que o app manda, sem nada além do combinado */
export function limparPontos(p) {
  if (!p || typeof p !== 'object' || !MES_OK.test(p.mes)) return null;
  const m = p.missao && typeof p.missao === 'object' ? p.missao : {};
  const fechadas = Object.fromEntries(Object.entries(p.fechadas && typeof p.fechadas === 'object' ? p.fechadas : {})
    .filter(([k, v]) => MES_OK.test(k) && Number.isInteger(v) && v >= 0 && v <= 1000).sort().slice(-12));
  return { mes: p.mes, nota: inteiro(p.nota, 1000), faixa: FAIXAS_NOTA.has(p.faixa) ? p.faixa : 'comecando', fogo: inteiro(p.fogo, 3650),
    nivel: NIVEIS_FOGO.has(p.nivel) ? p.nivel : 'apagado', missao: { feitas: inteiro(m.feitas, 6), total: inteiro(m.total, 6), semana: m.semana === true }, fechadas };
}
async function membrosDoGrupo(env, g) {
  const L = [];
  let cursor; do {
    const r = await env.KV.list({ prefix: `gm:${g}:`, cursor });
    for (const k of r.keys) { const v = await ler(env, k.name); if (v) L.push({ id: k.name.slice(g.length + 4), ...v }); }
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor && L.length < MAX_MEMBROS + 5);
  return L;
}
/* troféu de cada mês fechado: a maior nota, se pelo menos 2 pessoas fecharam aquele mês */
export function trofeus(membros) {
  const meses = [...new Set(membros.flatMap(m => Object.keys(m.fechadas || {})))].sort(), T = {};
  for (const mes of meses) {
    const L = membros.filter(m => m.fechadas?.[mes] != null).sort((a, b) => b.fechadas[mes] - a.fechadas[mes] || (a.entrou || '').localeCompare(b.entrou || ''));
    if (L.length >= 2 && L[0].fechadas[mes] > 0) T[mes] = { membro: L[0].id, apelido: L[0].apelido, nota: L[0].fechadas[mes] };
  }
  return T;
}
/* quem ganhou o mês passado: decide quando todos fecharam ou, no máximo, no dia 3 (aí vale a última nota de quem não abriu o Tino).
   Depois de decidido fica guardado em meta.camp e não muda mais: ninguém recebe "você ganhou" e perde depois.
   Devolve undefined enquanto não dá para decidir, e null se não houve campeão. */
const mesPassado = hoje => { const [a, m] = hoje.split('-').map(Number); return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, '0')}`; };
const esperaCampeao = (meta, mes) => meta.camp?.[mes] === undefined && (meta.criado || '').slice(0, 7) <= mes;
const doMes = (membros, mes) => membros.filter(m => (m.entrou || '').slice(0, 7) <= mes && (m.fechadas?.[mes] != null || m.mes === mes)).map(m => ({ ...m, final: m.fechadas?.[mes] ?? m.nota ?? 0 }));
export function decidirMes(membros, mes, hoje) {
  const L = doMes(membros, mes); if (+hoje.slice(8) < 3 && (L.length < 2 || L.some(m => m.fechadas?.[mes] == null))) return undefined;
  const m = L.sort((a, b) => b.final - a.final || (a.entrou || '').localeCompare(b.entrou || ''))[0];
  return L.length >= 2 && m.final > 0 ? { membro: m.id, apelido: m.apelido, nota: m.final } : null;
}
/* decide, guarda e avisa quem jogou aquele mês. Devolve o grupo como ficou */
async function fecharGrupo(env, g, meta, membros, sozinho) {
  const hoje = hojeBR(), mes = mesPassado(hoje); if (!esperaCampeao(meta, mes)) return meta;
  const c = decidirMes(membros, mes, hoje); if (c === undefined) return meta;
  const novo = { ...meta, camp: Object.fromEntries([...Object.entries(meta.camp || {}), [mes, c]].sort().slice(-12)) };
  await gravar(env, 'g:' + g, novo, { expirationTtl: TTL_GRUPO });
  if (c && +hoje.slice(8) <= 10) for (const m of doMes(membros, mes)) await avisarFila(env, await env.KV.get('db:' + m.id), { ref: `cp.${g}.${mes}`, tipo: 'campeao', nome: c.apelido, grupo: meta.nome, mes, eu: m.id === c.membro }, AJUDA_CASA, sozinho).catch(e => console.log('desafio', e?.message));
  return novo;
}
/* às 9h dos dias 3 a 5: fecha os grupos em que alguém não abriu o Tino. Só deixa na fila, a mensagem das 9h leva junto */
async function fecharDesafios(env) {
  const hoje = hojeBR(), d = +hoje.slice(8); if (horaBR() !== 9 || d < 3 || d > 5) return;
  let cursor; do {
    const r = await env.KV.list({ prefix: 'g:', cursor });
    for (const k of r.keys) { const g = k.name.slice(2), meta = await ler(env, k.name); if (meta && esperaCampeao(meta, mesPassado(hoje))) await fecharGrupo(env, g, meta, await membrosDoGrupo(env, g), false).catch(e => console.log('desafio', e?.message)); }
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
}
/* quem estava na frente neste mês e ficou para trás com a nota nova. antes = como a pessoa estava */
export const passados = (membros, id, antes, pts) => membros.filter(m => m.id !== id && m.mes === pts.mes && m.nota > 0 && m.nota < pts.nota && !(antes?.mes === pts.mes && antes.nota > m.nota));
const curto = id => id.slice(0, 8);
function placarDo(g, meta, membros, eu) {
  const T = trofeus(membros), conta = {}, mp = mesPassado(hojeBR());
  if (esperaCampeao(meta, mp)) delete T[mp];
  for (const [mes, c] of Object.entries(meta.camp || {})) if (c) T[mes] = c; else delete T[mes];
  for (const t of Object.values(T)) conta[t.membro] = (conta[t.membro] || 0) + 1;
  return {
    id: g, nome: meta.nome, souDono: meta.dono === eu, total: membros.length,
    trofeus: Object.entries(T).sort().slice(-12).map(([mes, t]) => ({ mes, apelido: t.apelido, nota: t.nota, eu: t.membro === eu })),
    membros: membros.map(m => ({ id: curto(m.id), eu: m.id === eu, dono: m.id === meta.dono, apelido: m.apelido, mes: m.mes || null, nota: m.nota ?? 0, faixa: m.faixa || 'comecando',
      fogo: m.fogo || 0, nivel: m.nivel || 'apagado', missao: m.missao || { feitas: 0, total: 0, semana: false }, em: m.em || 0, trofeus: conta[m.id] || 0 })),
  };
}
const codigoGrupo = () => { const A = 'abcdefghijkmnpqrstuvwxyz23456789', b = crypto.getRandomValues(new Uint8Array(10)); return [...b].map(x => A[x % A.length]).join(''); };
async function doDesafio(req, env, rota) {
  if (rota === 'ola') return json({ ok: true, desafio: 1 });   /* o app pergunta se esta nuvem já tem o desafio */
  const id = await idDaChave((req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''));
  if (!id) return json({ erro: 'Chave inválida.' }, 401);
  if (passouLimite('desafio', id)) return json({ erro: 'Muitos pedidos seguidos. Espere um minutinho.' }, 429);
  const corpo = await req.json().catch(() => ({})) || {};
  const gravarMembro = (g, v) => gravar(env, `gm:${g}:${id}`, v, { expirationTtl: TTL_MEMBRO });
  if (rota === 'criar') {
    const nome = limparApelido(corpo.nome).slice(0, 30) || 'Desafio', apelido = limparApelido(corpo.apelido), pts = limparPontos(corpo.pontos);
    if (!apelido) return json({ erro: 'Escolha um apelido.' }, 400);
    let g = codigoGrupo(); for (let i = 0; i < 3 && (await env.KV.get('g:' + g)); i++) g = codigoGrupo();
    const meta = { nome, dono: id, criado: hojeBR() };
    await gravar(env, 'g:' + g, meta, { expirationTtl: TTL_GRUPO });
    await gravarMembro(g, { apelido, entrou: hojeBR(), em: Date.now(), ...(pts || {}) });
    return json(placarDo(g, meta, await membrosDoGrupo(env, g), id));
  }
  const g = String(corpo.id || '').toLowerCase();
  if (rota === 'sincronizar') {
    const ids = (Array.isArray(corpo.ids) ? corpo.ids : []).map(x => String(x).toLowerCase()).filter(x => GRUPO_OK.test(x)).slice(0, 5), pts = limparPontos(corpo.pontos), grupos = {};
    /* o chat da mesma pessoa, para os avisos. Abriu o placar, já viu quem passou */
    const meuBot = corpo.bot ? await idDaChave(String(corpo.bot)) : await env.KV.get('db:' + id);
    if (corpo.bot && meuBot) await env.KV.put('db:' + id, meuBot, { expirationTtl: TTL_MEMBRO });
    await esquecer(env, meuBot, y => y.tipo === 'passou');
    for (const x of ids) {
      const meta = await ler(env, 'g:' + x);
      if (!meta) { grupos[x] = { erro: 'Esse desafio acabou.', sumiu: true }; continue; }
      const eu = await ler(env, `gm:${x}:${id}`);
      if (!eu) { grupos[x] = { erro: 'Você não está mais neste desafio.', sumiu: true }; continue; }
      if (pts) await gravarMembro(x, { ...eu, ...pts, em: Date.now() });
      await gravar(env, 'g:' + x, meta, { expirationTtl: TTL_GRUPO });   /* grupo ativo não vence */
      const L = await membrosDoGrupo(env, x), jaFoi = await fecharGrupo(env, x, meta, L, true);
      if (pts?.mes === hojeBR().slice(0, 7)) for (const m of passados(L, id, eu, pts)) { const b = await env.KV.get('db:' + m.id); if (b && b !== meuBot) await avisarFila(env, b, { ref: `ps.${x}`, tipo: 'passou', nome: eu.apelido, grupo: meta.nome }, AJUDA_CASA).catch(e => console.log('desafio', e?.message)); }
      grupos[x] = placarDo(x, jaFoi, L, id);
    }
    return json({ grupos });
  }
  if (!GRUPO_OK.test(g)) return json({ erro: 'Esse convite não existe. Confira o link.' }, 404);
  const meta = await ler(env, 'g:' + g);
  if (!meta) return json({ erro: 'Esse convite não existe mais. Peça um link novo.' }, 404);
  if (rota === 'ver') {
    const L = await membrosDoGrupo(env, g);
    return json({ id: g, nome: meta.nome, total: L.length, cheio: L.length >= MAX_MEMBROS, dentro: L.some(m => m.id === id) });
  }
  if (rota === 'entrar') {
    const apelido = limparApelido(corpo.apelido), pts = limparPontos(corpo.pontos);
    if (!apelido) return json({ erro: 'Escolha um apelido.' }, 400);
    const L = await membrosDoGrupo(env, g), ja = L.find(m => m.id === id);
    if (!ja && L.length >= MAX_MEMBROS) return json({ erro: `Esse desafio já tem ${MAX_MEMBROS} pessoas.` }, 409);
    if (L.some(m => m.id !== id && semAcentoMin(m.apelido) === semAcentoMin(apelido))) return json({ erro: 'Já tem alguém com esse apelido no grupo. Escolha outro.' }, 409);
    await gravarMembro(g, { ...(ja || { entrou: hojeBR() }), apelido, em: Date.now(), ...(pts || {}) });
    return json(placarDo(g, meta, await membrosDoGrupo(env, g), id));
  }
  if (rota === 'sair') {
    await env.KV.delete(`gm:${g}:${id}`);
    const L = await membrosDoGrupo(env, g);
    if (!L.length) await env.KV.delete('g:' + g);
    else if (meta.dono === id) { const novo = [...L].sort((a, b) => (a.entrou || '').localeCompare(b.entrou || ''))[0]; await gravar(env, 'g:' + g, { ...meta, dono: novo.id }, { expirationTtl: TTL_GRUPO }); }
    return json({ ok: true });
  }
  if (rota === 'remover') {
    if (meta.dono !== id) return json({ erro: 'Só quem criou o desafio pode tirar alguém.' }, 403);
    const L = await membrosDoGrupo(env, g), alvo = L.find(m => curto(m.id) === String(corpo.membro || '') && m.id !== id);
    if (!alvo) return json({ erro: 'Essa pessoa não está no grupo.' }, 404);
    await env.KV.delete(`gm:${g}:${alvo.id}`);
    return json(placarDo(g, meta, await membrosDoGrupo(env, g), id));
  }
  return json({ erro: 'Não conheço esse pedido.' }, 404);
}
/* ---------- backup dos aparelhos: aqui só passa um bloco cifrado, com o número da versão ---------- */
export const MAX_COFRE = 1_400_000;
async function doCofre(req, env, rota) {
  const id = await idDaChave((req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''));
  if (!id) return json({ erro: 'Código inválido.' }, 401);
  if (passouLimite('cofre', id)) return json({ erro: 'Muitos pedidos seguidos. Espere um minutinho.' }, 429);
  const corpo = await req.json().catch(() => ({})), k = 'v:' + id;
  if (/^casa-/.test(rota)) { const [r, s] = await doCasa(env, id, rota, corpo && typeof corpo === 'object' ? corpo : {}, AJUDA_CASA); return json(r, s); }
  const atual = await ler(env, k);
  if (rota === 'ler') {
    if (!atual) return json({ vazio: true, rev: 0 });
    if (+corpo.rev === atual.rev) return json({ igual: true, rev: atual.rev, em: atual.em });
    return json({ rev: atual.rev, em: atual.em, dados: atual.dados });
  }
  if (rota === 'gravar') {
    const d = corpo.dados, rev = atual?.rev || 0;
    if (typeof d !== 'string' || !d || d.length > MAX_COFRE || !/^[A-Za-z0-9+/]+={0,2}$/.test(d)) return json({ erro: 'Backup inválido ou grande demais.' }, 400);
    if ((+corpo.base || 0) !== rev) return json({ rev, em: atual?.em }, 409);
    const novo = { rev: rev + 1, em: Date.now(), dados: d };
    if (env.KV.trocar) { if (!(await env.KV.trocar(k, JSON.stringify(novo), rev))) return json({ rev: (await ler(env, k))?.rev || 0 }, 409); }
    else await gravar(env, k, novo);
    return json({ rev: novo.rev, em: novo.em });
  }
  if (rota === 'apagar') { await env.KV.delete(k); await apagarCasa(env, id); return json({ ok: true }); }
  return json({ erro: 'Não conheço esse pedido.' }, 404);
}

/* só o que o bot usa, com tamanho limitado */
const ID_OK = /^[\w-]{1,40}$/, DIA_OK = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, dia = v => Number.isInteger(+v) && +v >= 1 && +v <= 31;
function limparFatia(f) {
  const lista = (v, n) => (Array.isArray(v) ? v : []).slice(-n);
  return {
    perfil: { nome: String(f.perfil?.nome || '').slice(0, 40) },
    guia: f.guia && typeof f.guia === 'object' ? { renda: +f.guia.renda || null, fixas: f.guia.fixas == null ? null : +f.guia.fixas } : null,
    plano: { aporteMensal: +f.plano?.aporteMensal || 0, diaAporte: +f.plano?.diaAporte >= 1 && +f.plano.diaAporte <= 31 ? +f.plano.diaAporte : null },
    caixa: f.caixa && Number.isFinite(+f.caixa.valor) && /^\d{4}-\d{2}-\d{2}$/.test(f.caixa.em) ? { valor: +f.caixa.valor, em: f.caixa.em, ja: lista(f.caixa.ja, 100).map(x => String(x).slice(0, 40)) } : null,
    entradas: lista(f.entradas, 60).filter(e => /^\d{4}-\d{2}-\d{2}$/.test(e.data) && +e.valor > 0 && +e.valor <= 1e8).map(e => ({ id: String(e.id).slice(0, 40), data: e.data, valor: +e.valor, ...(e.tipo === 'pessoa' ? { tipo: 'pessoa' } : {}) })),
    ...(f.pixRecebido && typeof f.pixRecebido === 'object' ? { pixRecebido: Object.fromEntries(Object.entries(f.pixRecebido).filter(([k, v]) => /^\d{4}-\d{2}$/.test(k) && +v >= 0 && +v <= 1e8).slice(0, 2).map(([k, v]) => [k, +v])) } : {}),
    guardadoMes: Object.fromEntries(Object.entries(f.guardadoMes && typeof f.guardadoMes === 'object' ? f.guardadoMes : {}).filter(([k, v]) => /^\d{4}-\d{2}$/.test(k) && Number.isFinite(+v)).slice(0, 2).map(([k, v]) => [k, +v])),
    planoGastos: f.planoGastos?.fixos && typeof f.planoGastos.fixos === 'object' ? { fixos: Object.fromEntries(Object.entries(f.planoGastos.fixos).slice(0, 40).filter(([, v]) => +v > 0).map(([k, v]) => [k.slice(0, 30), +v])) } : null,
    ...(+f.tipico?.total > 0 ? { tipico: { total: +f.tipico.total, ajusta: lista(f.tipico.ajusta, 12).filter(g => +g.v > 0).map(g => ({ nome: String(g.nome || '').slice(0, 40), v: +g.v })) } } : {}),
    ...(+f.reserva?.alvo > 0 ? { reserva: { alvo: +f.reserva.alvo, tem: Math.max(0, +f.reserva.tem || 0) } } : {}),
    ...(f.geral && typeof f.geral === 'object' ? { geral: limparGeral(f.geral) } : {}),
    orcamento: lista(f.orcamento, 40).map(c => ({ id: String(c.id).slice(0, 30), nome: String(c.nome).slice(0, 40), limite: +c.limite || null })),
    contas: lista(f.contas, 60).map(c => ({ id: String(c.id).slice(0, 30), nome: String(c.nome).slice(0, 40), valor: +c.valor || 0, dia: +c.dia || 1, cat: String(c.cat || 'contas').slice(0, 30), pagas: c.pagas && typeof c.pagas === 'object' ? c.pagas : {}, ...(DIA_OK.test(c.uma) ? { uma: c.uma, codigo: codigoOk(c.codigo) ? c.codigo : null } : c.boleto && DIA_OK.test(c.boleto.data) && +c.boleto.valor > 0 ? { boleto: { mes: c.boleto.data.slice(0, 7), ...(/^\d{4}-\d{2}$/.test(c.boleto.mes) ? { mes: c.boleto.mes } : {}), data: c.boleto.data, valor: +c.boleto.valor, ...(codigoOk(c.boleto.codigo) ? { codigo: c.boleto.codigo } : {}) } } : {}) })),
    lancamentos: lista(f.lancamentos, 1500).filter(l => /^\d{4}-\d{2}-\d{2}$/.test(l.data) && +l.valor > 0).map(l => ({ id: String(l.id).slice(0, 40), data: l.data, valor: +l.valor, cat: String(l.cat).slice(0, 30), desc: String(l.desc || '').slice(0, 80), ...(ID_OK.test(l.cartao) ? { cartao: l.cartao } : {}), ...(ID_OK.test(l.compra) && Array.isArray(l.parc) ? { compra: l.compra, parc: [+l.parc[0] || 1, +l.parc[1] || 1] } : {}), ...(l.origem === 'extrato' ? { origem: 'extrato' } : {}) })),
    regrasGasto: f.regrasGasto && typeof f.regrasGasto === 'object' ? f.regrasGasto : {},
    ...(Array.isArray(f.racha) ? { racha: lista(f.racha, 80).filter(r => ID_OK.test(r.id) && String(r.pessoa || '').trim() && +r.valor > 0 && +r.valor <= 1e7 && DIA_OK.test(r.data)).map(r => ({ id: r.id, pessoa: String(r.pessoa).slice(0, 40), valor: +r.valor, motivo: String(r.motivo || '').slice(0, 60), data: r.data, pago: null, tipo: ['racha', 'emprestei', 'devo'].includes(r.tipo) ? r.tipo : 'racha', prazo: DIA_OK.test(r.prazo) ? r.prazo : null, ...(Number.isInteger(r.n) && r.n >= 2 && r.n <= 120 && +r.parcela > 0 ? { n: r.n, feitas: Math.min(r.n, Math.max(0, Math.floor(+r.feitas) || 0)), parcela: +r.parcela, ...(dia(r.dia) ? { dia: +r.dia } : {}) } : {}), ...(r.gasta ? { gasta: String(r.gasta).slice(0, 30) } : {}) })) } : {}),
    ...(Array.isArray(f.casa) ? { casa: lista(f.casa, 40).filter(d => DIA_OK.test(d)) } : {}),
    desde: DIA_OK.test(f.desde) ? f.desde : null,
    porMes: Object.fromEntries(Object.entries(f.porMes && typeof f.porMes === 'object' ? f.porMes : {}).filter(([m, g]) => MES_OK.test(m) && g && typeof g === 'object').slice(0, 12).map(([m, g]) => [m, Object.fromEntries(Object.entries(g).slice(0, 40).filter(([, v]) => +v > 0).map(([k, v]) => [k.slice(0, 30), +v]))])),
    desejos: lista(f.desejos, 20).map(d => ({ nome: String(d.nome || '').slice(0, 40), alvo: +d.alvo || 0, guardado: +d.guardado || 0, ...(MES_OK.test(d.ate) ? { ate: d.ate, porMes: +d.porMes || 0 } : {}), ...(DIA_OK.test(d.ini?.em) ? { ini: { em: d.ini.em, tem: +d.ini.tem || 0 } } : {}), ...(['EUR', 'USD'].includes(d.moeda) ? { moeda: d.moeda } : {}) })),
    cartoes: lista(f.cartoes, 12).filter(c => ID_OK.test(c.id) && dia(c.fecha) && dia(c.vence)).map(c => ({ id: c.id, nome: String(c.nome || 'Cartão').slice(0, 30), limite: +c.limite || null, fecha: +c.fecha, vence: +c.vence, ...(c.semDatas === true ? { semDatas: true } : {}), antes: MES_OK.test(c.antes?.mes) && +c.antes.valor > 0 ? { mes: c.antes.mes, valor: +c.antes.valor } : null,
      pagas: Object.fromEntries(Object.entries(c.pagas && typeof c.pagas === 'object' ? c.pagas : {}).filter(([m, p]) => MES_OK.test(m) && DIA_OK.test(p?.em)).slice(-24).map(([m, p]) => [m, { em: p.em, valor: +p.valor || 0 }])) })),
    compras: lista(f.compras, 200).filter(p => ID_OK.test(p.id) && DIA_OK.test(p.data) && +p.valor > 0 && Number.isInteger(p.n) && p.n >= 2 && p.n <= 48).map(p => ({ id: p.id, desc: String(p.desc || 'Compra').slice(0, 60), valor: +p.valor, n: p.n, data: p.data, cat: String(p.cat).slice(0, 30), cartao: ID_OK.test(p.cartao) ? p.cartao : null, ate: Math.min(p.n, Math.max(0, Math.floor(+p.ate) || 0)), ...(+p.parcela > 0 ? { parcela: +p.parcela } : {}) })),
  };
}

/* como anda o resto do Tino: guardado, reserva, nota, ofensiva, dívidas, quem deve e assinaturas divididas */
function limparGeral(g) {
  const n = v => Number.isFinite(+v) && Math.abs(+v) <= 1e9 ? Math.round(+v * 100) / 100 : 0, t = (v, k = 40) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, k), L = (v, f) => (Array.isArray(v) ? v : []).slice(0, 20).filter(x => x && typeof x === 'object').map(f);
  return { total: n(g.total), reserva: { tem: n(g.reserva?.tem), alvo: n(g.reserva?.alvo) }, ...(g.nota ? { nota: { n: n(g.nota.n), faixa: t(g.nota.faixa, 20) } } : {}), fogo: n(g.fogo),
    dividas: L(g.dividas, d => ({ nome: t(d.nome), saldo: n(d.saldo), parcela: n(d.parcela) })), meDevem: L(g.meDevem, d => ({ pessoa: t(d.pessoa), total: n(d.total) })), devo: L(g.devo, d => ({ pessoa: t(d.pessoa), total: n(d.total) })), partilhas: L(g.partilhas, d => ({ nome: t(d.nome), falta: n(d.falta), quem: (Array.isArray(d.quem) ? d.quem : []).slice(0, 8).map(x => t(x, 30)) })) };
}

/* ---------- os dados de agora: o que o app mandou + o que o bot anotou depois ---------- */
export function dadosDeAgora(c, x, hoje = hojeBR()) {
  const f = c?.fatia || {};
  const D = { perfil: { nome: '' }, guia: null, plano: { aporteMensal: 0 }, caixa: null, orcamento: [], contas: [], lancamentos: [], entradas: [], cartoes: [], compras: [], desejos: [], regrasGasto: {}, ...structuredClone(f) };
  const apagar = new Set((x?.itens || []).filter(i => i.apagar).map(i => i.apagar)), ja = new Set([...D.lancamentos, ...D.compras].map(l => l.id));
  /* plano salvo aqui e ainda não buscado pelo app */
  for (const i of x?.itens || []) if (i.desejo && !apagar.has(i.id)) D.desejos.push({ ...i.desejo });
  for (const i of x?.itens || []) if (!i.apagar && !i.entrada && !i.desejo && !i.acao && !ja.has(i.id) && !apagar.has(i.id)) registrarCompra(D, { id: i.id, data: i.data, valor: i.valor, cat: i.cat, desc: i.desc, n: i.n || 1, cartao: i.cartao || null, origem: 'bot' }, hoje);
  lancarParcelas(D, hoje);   // as parcelas que chegaram no dia, mesmo com o app fechado
  /* "recebi pix 50" anotado aqui e ainda não buscado pelo app: soma no saldo também */
  const jaE = new Set(D.entradas.map(e => e.id));
  for (const i of x?.itens || []) if (i.entrada && !apagar.has(i.id) && !jaE.has(i.id)) { D.entradas.push({ id: i.id, data: i.data, valor: i.valor, ...(i.tipo === 'pessoa' ? { tipo: 'pessoa' } : {}) }); const m = String(i.data).slice(0, 7); if (i.tipo === 'pessoa' && D.pixRecebido?.[m] != null) D.pixRecebido[m] = Math.round((D.pixRecebido[m] + i.valor) * 100) / 100; }
  apagar.forEach(a => { if (D.compras.some(p => p.id === a)) apagarCompra(D, a); });
  D.lancamentos = D.lancamentos.filter(l => !apagar.has(l.id)); D.entradas = D.entradas.filter(e => !apagar.has(e.id));
  for (const i of x?.itens || []) if (i.acao) aplicar(D, i, hoje);   // o que o bot mudou e o app ainda não buscou
  return D;
}
const nomeCat = (D, id) => D.orcamento.find(c => c.id === id)?.nome || 'Outros';

/* ---------- as mensagens do Telegram ---------- */
export async function tratar(env, upd) {
  if (upd.callback_query) return botao(env, upd.callback_query);
  const m = upd.message; if (!m || m.chat?.type !== 'private' || (typeof m.text !== 'string' && !m.voice && !ehFoto(m))) return;
  const chat = m.chat.id; let texto = String(m.text || '').trim().slice(0, MAX_TEXTO), cmd = semAcentoMin(texto), ouvi = '';
  if (passouLimite('chat', chat)) { if (BALDES.get('chat:' + chat).length === LIMITES.chat[0] + 1) await dizer(env, chat, 'Calma, muitas mensagens seguidas. Espere um minutinho e mande de novo.'); return; }
  if (cmd.startsWith('/start')) return ligar(env, chat, texto.split(/\s+/)[1] || '');
  if (await doDono(env, chat, cmd, dizer)) return;
  const id = await env.KV.get('t:' + chat);
  if (!id) return dizer(env, chat, 'Oi! Eu sou o Tino. Para começar, abra o app do Tino, vá em Mais > Anotar sem esforço > Atalho e mensagens e toque em "Ligar no ' + onde(chat) + '".');
  const c = await ler(env, 'c:' + id);
  if (!c || c.chat !== chat) { await env.KV.delete('t:' + chat); return dizer(env, chat, 'Este chat não está mais ligado a um Tino. Abra o app e toque em "Ligar no ' + onde(chat) + '".'); }
  if (!await temPlano(env, id)) return dizer(env, chat, SEM_PLANO);
  const hoje = hojeBR();
  if (ehFoto(m)) return doFoto(env, chat, id, c, m, hoje);
  if (m.voice) {
    const r = await doAudio(env, chat, id, c, m, hoje); if (!r) return;
    ouvi = `Ouvi: "${r}"\n`; texto = r.replace(/[.!\s]+$/, '');
  }
  { const b = lerBoleto(texto, hoje); if (b?.erro) return dizer(env, chat, 'Parece um código de boleto, mas algum número não confere. Copie de novo, inteiro, e cole aqui.'); if (b) return doBoleto(env, chat, id, c, b, texto, hoje);
    const espera = texto.length <= 30 && await ler(env, 'bl:' + id), r = espera && completaBoleto(espera, semAcentoMin(texto).replace(/[!.]+$/, ''), hoje); if (r) { await env.KV.delete('bl:' + id); return doBoleto(env, chat, id, c, r, '', hoje); } }
  /* número falado vira número escrito ("gastei dezoito" é gasto, não a pergunta "gastei?"); quem já escreveu número fica como escreveu */
  if (ouvi || !/\d/.test(texto)) texto = numerosPorExtenso(texto);
  cmd = semAcentoMin(texto);
  const x = (await ler(env, 'x:' + id)) || { itens: [] };
  if (/^\/?ia[.!]?$/.test(cmd)) { if (!env.AI) return dizer(env, chat, NAO_SEI, COM_MENU); if (c.ia !== true) return pedirIA(env, chat, m); c.ia = false; await gravar(env, 'c:' + id, c); return dizer(env, chat, 'Combinado: desliguei a IA. Mande "ia" para ligar de novo.'); }
  if (/^\/?fotos?[.!]?$/.test(cmd)) { if (!env.AI) return dizer(env, chat, NAO_SEI, COM_MENU); if (c.foto !== true) return pedirFoto(env, chat, m); c.foto = false; await gravar(env, 'c:' + id, c); return dizer(env, chat, 'Combinado: não leio mais foto. Mande "foto" para ligar de novo.'); }
  if (/^\/?conversas?[.!]?$/.test(cmd)) { if (!env.AI) return dizer(env, chat, NAO_SEI, COM_MENU); if (c.papo !== true) return pedirPapo(env, chat, m); c.papo = false; await gravar(env, 'c:' + id, c); await env.KV.delete('h:' + id); return dizer(env, chat, 'Combinado: a IA não vê mais os seus números. Mande "conversa" para ligar de novo.'); }
  if (/^\/?(ajuda|help|menu|oi|ola|start)\b/.test(cmd)) return dizer(env, chat, AJUDA, COM_MENU);
  /* pedidos que mudam o Tino: "paguei a luz", "guardei 50 pro celular" */
  { const D = dadosDeAgora(c, x), esp = await ler(env, 'ac:' + id), k = esp && continuarAcerto(esp, texto, D, hoje); if (esp) await env.KV.delete('ac:' + id);
    if (k) return doAcerto(env, chat, id, c, k, hoje, ouvi); const r = lerAcao(texto, D, hoje), ia = r?.fraco && env.AI && c.ia && await podeIA(env, id, 'frase', hoje) ? await dividaIA(env, texto, D, hoje) : null; if (ia || r) return doAcerto(env, chat, id, c, ia || r, hoje, ouvi); }
  /* perguntas: as regras respondem na hora; a IA só entra lá embaixo, se elas não souberem */
  const conversa = pareceConversa(texto) || cmd.split(' ').length <= 6 ? await ler(env, 'q:' + id) : null, D0 = dadosDeAgora(c, x), p0 = entender(texto, D0, hoje, conversa);
  /* "por que acabou?", "o que eu corto?": a IA explica, com as contas do Tino. Plano e resumo já têm resposta pronta */
  if (env.AI && c.papo !== false && aberta(texto) && !['plano', 'juntar', 'geral'].includes(p0?.q)) return papear(env, chat, id, c, D0, m, texto, hoje, ouvi);
  if (p0) return falar(env, chat, id, D0, p0, hoje, ouvi);
  if (/^\/?hoje\b|quanto (ainda )?(posso|da|dá) gastar|posso gastar hoje/.test(cmd)) return dizer(env, chat, textoHoje(dadosDeAgora(c, x), hoje), COM_BOTOES);
  if (/^\/?saldo\b|quanto (eu )?(tenho|tem|sobrou)|tenho na conta|meu saldo|saldo da conta|dinheiro na conta/.test(cmd) && !/\d/.test(cmd)) return dizer(env, chat, textoSaldo(dadosDeAgora(c, x), hoje), COM_BOTOES);
  if (/quanto (eu )?gastei|^\/?gastei\b|^\/?gastos\b/.test(cmd) && !/\d/.test(cmd)) return dizer(env, chat, textoGastei(dadosDeAgora(c, x), hoje), COM_BOTOES);
  if (/^\/?(proximas )?contas\b/.test(cmd)) return dizer(env, chat, textoContas(dadosDeAgora(c, x), hoje), COM_BOTOES);
  if (/^\/?desfazer\b/.test(cmd)) return desfazer(env, chat, id, x, x.ultimo);
  if (/^(ajuda humana|suporte)$|\b(falar|conversar) com (um |uma |o |a )?(atendente|humano|humana|pessoa|suporte|alguem)\b/.test(cmd)) return dizer(env, chat, `Claro. Escreva para ${env.CONTATO || 'o e-mail de contato que está na página de privacidade do Tino'} e a gente responde.`);
  if (/^\/?avisos?\b/.test(cmd)) { c.avisos = c.avisos === false; await gravar(env, 'c:' + id, c); return dizer(env, chat, c.avisos ? ehZap(chat) ? 'Combinado: toda segunda às 9h eu mando como você está, e nos outros dias só quando tiver conta vencendo.' : 'Combinado: todo dia às 9h eu mando quanto dá para gastar e as contas do dia.' : 'Combinado: parei as mensagens das 9h. Mande "avisos" para ligar de novo.'); }
  if (/^\/?posso( comprar)?\b/.test(cmd)) return dizer(env, chat, textoPosso(dadosDeAgora(c, x), texto, hoje), COM_BOTOES);
  /* no meio da conversa, "sim, me mostra" continua o assunto */
  if (env.AI && c.papo && !/\d/.test(cmd) && !/\b(paguei|pagamos|gastei|comprei|recebi|guardei|quitei|anotei|dividi|rachei)\b/.test(cmd) && cmd.split(' ').length > 1 && await env.KV.get('h:' + id)) return papear(env, chat, id, c, D0, m, texto, hoje, ouvi);
  /* pergunta que as regras não conhecem: a IA diz qual é, e a conta continua sendo do Tino */
  if (env.AI && pareceConversa(texto) && cmd.split(' ').length > 1) {
    if (c.ia == null) return pedirIA(env, chat, m);
    if (c.ia && await podeIA(env, id, 'pergunta', hoje)) {
      const p = await qualPergunta(env, texto, D0, hoje).catch(e => { console.log('IA (pergunta)', e?.message); return null; });
      if (p) return falar(env, chat, id, D0, p, hoje, ouvi, texto);
    }
    if (c.papo !== false) return papear(env, chat, id, c, D0, m, texto, hoje, ouvi);
    return dizer(env, chat, ouvi + NAO_SEI, COM_MENU);
  }
  /* dívida contada de um jeito que as regras não pegaram */
  if (env.AI && /\d|\b(cem|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|duzentos|trezentos|quinhentos|mil)\b/.test(cmd) && falaDeDivida(texto) && (lerCartao(texto, D0.cartoes).n < 2 || /\b(?:pagar|devolver|devo|deve|emprest\w+|mim)\b/.test(cmd))) {
    if (c.ia == null) return pedirIA(env, chat, m);
    if (c.ia && await podeIA(env, id, 'frase', hoje)) { const r = await dividaIA(env, texto, D0, hoje); if (r) return doAcerto(env, chat, id, c, r, hoje, ouvi); }
  }
  /* "tênis 300 em 6x": o 6 é parcela, não outro gasto */
  if (env.AI && fraseSolta(lerCartao(texto, D0.cartoes).texto)) {
    if (c.ia == null) return pedirIA(env, chat, m);
    if (c.ia) {
      const D = dadosDeAgora(c, x), L = await podeIA(env, id, 'frase', hoje) ? await separar(env, texto, hoje, D.orcamento.length ? D.orcamento : SO_OUTROS, D.regrasGasto).catch(e => { console.log('IA (frase)', e?.message); return null; }) : null;
      if (L?.length) return guardar(env, chat, id, c, L, hoje, ouvi);
      if (L) return dizer(env, chat, ouvi + NAO_SEI, COM_MENU);
      /* a IA falhou: com um número só, a regra de sempre resolve; com vários, melhor perguntar do que errar */
      if (numerosDo(texto).length > 1) return dizer(env, chat, ouvi + 'Não consegui separar esses gastos agora. Mande um por mensagem, assim: lanche 18', COM_BOTOES);
    }
  }
  return anotar(env, chat, id, c, x, texto, hoje, ouvi);
}

/* ---------- áudio e frases soltas (IA, só para quem deixou) ---------- */
const SO_OUTROS = [{ id: 'outros', nome: 'Outros' }];
/* por pessoa e por dia, para uma pessoa só não gastar a cota grátis de todo mundo */
export const COTA_IA = { audio: 20, frase: 40, pergunta: 30, foto: 15, papo: 15 };
async function podeIA(env, id, tipo, hoje) {
  const k = `ia:${id}:${hoje}`, u = (await ler(env, k)) || {};
  if ((u[tipo] || 0) >= COTA_IA[tipo]) return false;
  u[tipo] = (u[tipo] || 0) + 1; await gravar(env, k, u, { expirationTtl: 2 * 86400 }); return true;
}
/* o pedido responde à mensagem da pessoa: quando ela toca em "Pode usar", o Telegram manda a mensagem junto e eu anoto na hora */
const pedirIA = (env, chat, m) => dizer(env, chat, 'Para entender áudio, perguntas soltas e frases com vários gastos, a gente usa uma IA da Cloudflare, a empresa que hospeda o Tino.\n\nEla recebe só essa mensagem e os nomes das suas categorias. A gente não guarda o áudio, e a Cloudflare não usa nada disso para treinar IA.\n\nPode usar?', {
  ...(m.message_id ? { reply_parameters: { message_id: m.message_id, allow_sending_without_reply: true } } : {}),
  reply_markup: { inline_keyboard: [[{ text: 'Pode usar', callback_data: 'ia:sim' }, { text: 'Agora não', callback_data: 'ia:nao' }]] } });
/* aqui a IA vê os números da pessoa: é outro pedido, separado do áudio */
const pedirPapo = (env, chat, m) => dizer(env, chat, 'Para conversar sobre o seu dinheiro, a IA da Cloudflare (a empresa que hospeda o Tino) precisa ver um resumo dele: renda, gastos, contas, dívidas, quanto você guardou e seus desejos.\n\nO seu nome e o nome das pessoas dos Pix não vão. A Cloudflare não guarda nem usa isso para treinar IA. As contas são do Tino; a IA só explica.\n\nPode usar?', {
  ...(m.message_id ? { reply_parameters: { message_id: m.message_id, allow_sending_without_reply: true } } : {}),
  reply_markup: { inline_keyboard: [[{ text: 'Pode usar', callback_data: 'papo:sim' }, { text: 'Agora não', callback_data: 'papo:nao' }]] } });
async function papear(env, chat, id, c, D, m, texto, hoje, ouvi = '') {
  if (c.papo !== true) return pedirPapo(env, chat, m);
  if (!await podeIA(env, id, 'papo', hoje)) return dizer(env, chat, ouvi + `Hoje a gente já conversou bastante (${COTA_IA.papo} respostas, o máximo por dia). Amanhã volta. As perguntas prontas continuam valendo: mande "ajuda".`);
  if (!ehZap(chat)) tg(env, 'sendChatAction', { chat_id: chat, action: 'typing' }).catch(() => {});
  const antes = (await ler(env, 'h:' + id)) || [], r = await conversar(env, texto, D, hoje, antes);
  if (r.ia) await gravar(env, 'h:' + id, [...antes, { p: texto, r: r.texto }].slice(-3), { expirationTtl: 900 });
  return dizer(env, chat, ouvi + r.texto, COM_BOTOES);
}
/* devolve o que a pessoa falou, ou null se já respondeu */
async function doAudio(env, chat, id, c, m, hoje) {
  const diz = t => dizer(env, chat, t, COM_BOTOES).then(() => null);
  if (!env.AI) return diz('Ainda não entendo áudio. Mande escrito, assim: lanche 18');
  if (c.ia == null) return pedirIA(env, chat, m).then(() => null);
  if (!c.ia) return diz('Para eu entender áudio, mande "ia" e ligue a IA. Ou escreva assim: lanche 18');
  /* o WhatsApp não diz a duração: vale o tamanho (1 minuto de voz tem uns 200 KB) */
  const zapAudio = ehZap(chat), longo = () => diz('Esse áudio ficou longo. Mande um de até 1 minuto.');
  if (!zapAudio && (!(m.voice.duration <= MAX_SEGUNDOS) || m.voice.file_size > 2e6)) return longo();
  if (!await podeIA(env, id, 'audio', hoje)) return diz(`Hoje já foram ${COTA_IA.audio} áudios, que é o máximo por dia. Amanhã volta. Escrito continua valendo: lanche 18`);
  try {
    const a = await baixar(env, m.voice.file_id, zapAudio ? 4e5 : 2e6); if (a.grande) return longo();
    const t = (await ouvir(env, a.dados)).slice(0, MAX_TEXTO);
    return t || diz('Não ouvi nada nesse áudio. Tente de novo, mais perto do microfone.');
  } catch (e) { console.log('IA (áudio)', e?.message); return diz('Não consegui ouvir agora. Mande escrito, assim: lanche 18'); }
}

/* responde a pergunta e lembra dela por 15 minutos, para "e mês passado?" e para o valor que faltou */
async function falar(env, chat, id, D, p, hoje, ouvi = '', texto = '') {
  const pronta = { contas: () => textoContas(D, hoje), saldo: () => textoSaldo(D, hoje), hoje: () => textoHoje(D, hoje), posso: () => textoPosso(D, 'posso ' + texto.replace(/\?/g, ' '), hoje) }[p.q];
  const r = pronta ? { texto: pronta() } : responder(D, p, hoje); if (!r) return dizer(env, chat, ouvi + NAO_SEI, COM_MENU);
  if (!pronta) await gravar(env, 'q:' + id, r.espera || p, { expirationTtl: 900 });
  if (r.plano) {
    await gravar(env, 'pl:' + id, r.plano, { expirationTtl: 86400 });
    return dizer(env, chat, ouvi + r.texto, { reply_markup: { inline_keyboard: r.plano.opcoes.map((o, i) => [{ text: `Salvar: até ${P.mesTxt(o.ate, hoje)}, ${reais(o.porMes).slice(0, -3)}/mês`, callback_data: `plano:${i}` }]) } });
  }
  return dizer(env, chat, ouvi + r.texto, COM_BOTOES);
}

/* ---------- foto da notinha ou do comprovante ---------- */
const ehPdf = m => m.document?.mime_type === 'application/pdf';
const ehFoto = m => ehPdf(m) || Array.isArray(m.photo) && m.photo.length > 0 || /^image\/(jpeg|png|webp)$/.test(m.document?.mime_type || '');
const MAX_FOTO = 3e6;
const pedirFoto = (env, chat, m) => dizer(env, chat, 'Para ler foto ou PDF, a gente usa uma IA da Cloudflare, a empresa que hospeda o Tino.\n\nEla recebe a foto inteira, com tudo o que aparecer nela, como nome e CPF. A gente não guarda a foto, e a Cloudflare não usa nada disso para treinar IA. Se preferir, corte a foto ou cubra o que não quiser mostrar.\n\nPode usar?', {
  ...(m.message_id ? { reply_parameters: { message_id: m.message_id, allow_sending_without_reply: true } } : {}),
  reply_markup: { inline_keyboard: [[{ text: 'Pode usar', callback_data: 'foto:sim' }, { text: 'Agora não', callback_data: 'foto:nao' }]] } });
async function doFoto(env, chat, id, c, m, hoje) {
  const diz = t => dizer(env, chat, t, COM_BOTOES), leg = String(m.caption || '').trim().slice(0, 100), D = dadosDeAgora(c, null), cats = D.orcamento.length ? D.orcamento : SO_OUTROS;
  /* a legenda já diz tudo ("mercado 52"): nem precisa da IA */
  if (leg && lerAnotacao(leg, hoje, cats, D.regrasGasto).valor) return anotar(env, chat, id, c, (await ler(env, 'x:' + id)) || { itens: [] }, leg, hoje);
  if (!env.AI) return diz('Ainda não leio foto. Mande escrito, assim: mercado 52,30');
  if (c.foto == null) return pedirFoto(env, chat, m);
  if (!c.foto) return diz('Para eu ler foto, mande "foto" e deixe a IA ler. Ou escreva assim: mercado 52,30');
  /* o Telegram manda vários tamanhos: o maior que ainda é leve */
  const F = m.document ? [m.document] : [...m.photo].sort((a, b) => (b.width * b.height) - (a.width * a.height)), f = F.find(x => !(x.file_size > MAX_FOTO)); if (!f) return diz('Essa imagem é grande demais. Mande como foto, não como arquivo.');
  if (!await podeIA(env, id, 'foto', hoje)) return diz(`Hoje já foram ${COTA_IA.foto} fotos, que é o máximo por dia. Amanhã volta. Escrito continua valendo: mercado 52,30`);
  if (ehPdf(m)) return doPdf(env, chat, id, c, f, leg, hoje, diz);
  let r; try {
    const a = await baixar(env, f.file_id, MAX_FOTO); if (a.grande) return diz('Essa imagem é grande demais. Mande uma menor, ou escreva: mercado 52,30');
    r = await verFoto(env, a.dados, m.document?.mime_type || (/^image\/(jpeg|png|webp)$/.test(a.tipo) ? a.tipo : 'image/jpeg'), hoje, cats, D.regrasGasto, leg);
  } catch (e) { console.log('IA (foto)', e?.message); return diz('Não consegui ler a foto agora. Mande escrito, assim: mercado 52,30'); }
  if (!r) return diz('Não achei o valor total nessa foto. Tente de novo mais de perto e com luz, ou mande escrito: mercado 52,30');
  if (r.boleto) return doBoleto(env, chat, id, c, r.boleto, leg, hoje, r.boleto.codigo ? 'Li o boleto na foto. ' : 'Li o boleto na foto, mas não o código dele. Confira o valor. ');
  /* o comprovante de um boleto que estava esperando dá baixa nele, em vez de virar outro gasto */
  const Dx = dadosDeAgora(c, await ler(env, 'x:' + id)), esperando = r.entrada ? [] : [-1, 0, 1].flatMap(n => contasDoMes(Dx, addMes(mesDe(hoje), n), hoje)).filter(x => !x.paga && (x.c.uma || x.codigo) && Math.abs(x.valor - r.valor) < .005);
  if (esperando.length === 1) return fazer(env, chat, id, c, { acao: { t: 'pagar', conta: esperando[0].c.id, mes: mesDe(esperando[0].data), data: r.data }, nome: esperando[0].c.nome, valor: r.valor }, hoje, 'Li o comprovante. ');
  return guardar(env, chat, id, c, [r], hoje, 'Li na foto. Confira o valor.\n');
}

/* ---------- boleto ----------
   O código se confere sozinho (web/js/boleto.js). O PDF vira texto na própria Cloudflare, sem IA, e só o código e quem cobra são usados */
async function doPdf(env, chat, id, c, f, leg, hoje, diz) {
  let t = ''; try {
    const a = await baixar(env, f.file_id, MAX_FOTO); if (a.grande) return diz('Esse PDF é grande demais. Copie o código do boleto e cole aqui.');
    const r = await env.AI.toMarkdown([{ name: 'boleto.pdf', blob: new Blob([a.dados], { type: 'application/pdf' }) }]); t = String((Array.isArray(r) ? r[0] : r)?.data || '');
  } catch (e) { console.log('PDF', e?.message); return diz('Não consegui abrir esse PDF. Se ele tem senha, copie o código do boleto e cole aqui.'); }
  const b = lerBoleto(t, hoje); if (!b || b.erro) return diz('Não achei o código de um boleto nesse PDF. Copie o código e cole aqui, ou mande uma foto. Se for o extrato do banco, abra pelo app do Tino.');
  const q = /benefici[aá]rio(?: final)?[\s:*|]*([A-Za-zÀ-ú][^\n|]{2,60})/i.exec(t)?.[1] || '', quem = /^(ag[eê]ncia|cpf|cnpj|endere|c[oó]digo|nome|\/)/i.test(q) ? '' : q.split(/\s{2,}|CNPJ|CPF|Ag[eê]ncia|Endere[cç]o|Vencimento|\d{2}\./i)[0].replace(/[*_#<>]/g, '').trim().slice(0, 40);
  const v = /vencimento[\s:*|]*(\d{2})\/(\d{2})\/(\d{4})/i.exec(t); return doBoleto(env, chat, id, c, { ...b, vence: b.vence || (v ? `${v[3]}-${v[2]}-${v[1]}` : null), nome: quem || b.nome }, leg, hoje, 'Li o boleto no PDF. ');
}
const maius1 = s => s.charAt(0).toUpperCase() + s.slice(1);
async function doBoleto(env, chat, id, c, b, dito, hoje, ouvi = '') {
  const D = dadosDeAgora(c, await ler(env, 'x:' + id)), perto = [addMes(mesDe(hoje), -1), mesDe(hoje), addMes(mesDe(hoje), 1)].flatMap(m => contasDoMes(D, m, hoje));
  /* o nome que a pessoa escreveu junto do código vale mais: "boleto da faculdade 3419..." */
  const seu = String(dito || '').replace(/[\d.\-]{8,}[\d.\- ]*/g, ' ').replace(/^\s*(segue |esse |este |aqui |o |meu )*(boleto|conta|codigo|código)?\s*(d[aoe]s? )?/i, '').replace(/[:\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40), nome = maius1(/[a-zà-ú]{2}/i.test(seu) ? seu : b.nome || 'Boleto');
  const ja = b.codigo && perto.find(x => x.codigo === b.codigo); if (ja) return dizer(env, chat, ouvi + `Esse boleto já está anotado: ${ja.c.nome}, ${reais(ja.valor)}, ${ja.paga ? 'já pago' : `vence ${dm(ja.data)}`}.`);
  if (!b.valor || !b.vence) {
    await gravar(env, 'bl:' + id, { ...b, nome }, { expirationTtl: 900 });
    return dizer(env, chat, ouvi + (b.valor ? `${nome}: ${reais(b.valor)}. O código não diz o dia. Quando vence? Escreva assim: 10/01` : `${nome}: o código não diz o valor. Quanto é? Escreva só o valor, por exemplo: 142,90`));
  }
  const atras = b.vence < hoje, mes = mesDe(b.vence);
  /* a "Luz" que já está nas contas fixas: o boleto só acerta o valor e o dia deste mês */
  const fixas = contasDoMes(D, mes, hoje).filter(x => !x.c.uma && !x.c.cartao && !x.c.compra && !x.paga && Math.abs((Date.parse(x.data) - Date.parse(b.vence)) / 864e5) <= 12 && x.valor > 0 && b.valor / x.valor < 3 && b.valor / x.valor > .33);
  const n = limpo(nome), par = fixas.filter(x => { const k = limpo(x.c.nome); return n.includes(k) || k.includes(n) || (b.segmento && PARECE[b.segmento]?.test(k)); }), fixa = par.length === 1 ? par[0].c : null;
  const cat = fixa ? fixa.cat : b.segmento >= 2 && b.segmento <= 4 && D.orcamento.some(k => k.id === 'contas') ? 'contas' : reconhecer(nome, D.orcamento, D.regrasGasto).cat, acao = { t: 'boleto', nome: fixa ? fixa.nome : nome, valor: b.valor, data: b.vence, cat, ...(b.codigo ? { codigo: b.codigo } : {}), ...(fixa ? { conta: fixa.id, mes } : {}) };
  const texto = `${fixa ? `${fixa.nome} deste mês: ${reais(b.valor)}` : `Boleto anotado: ${nome}, ${reais(b.valor)}`}, ${atras ? `venceu ${dm(b.vence)}. Pode ter multa e juros: confira o valor no app do banco.` : b.vence === hoje ? 'vence hoje.' : `vence ${dm(b.vence)}. Eu lembro você ${b.codigo ? 'no dia, com o código para copiar' : 'no dia'}.`}${b.banco ? `\nBanco: ${b.banco}.` : ''}\nAntes de pagar, confira no app do banco o nome de quem recebe.`;
  return fazer(env, chat, id, c, { acao, texto, boleto: b.codigo }, hoje, ouvi);
}
/* a resposta de "quando vence?" e "quanto é?". Só o que é mesmo um dia ou um valor; o resto segue a conversa normal */
function completaBoleto(b, t, hoje) {
  if (!b.valor) { const m = /^(?:r\$ ?|sao |foi |e |deu )?(\d{1,3}(?:\.\d{3})+|\d{1,7})(?:,(\d{1,2}))?(?: reais)?$/.exec(t), v = m && +`${m[1].replace(/\./g, '')}.${m[2] || 0}`; return v > 0 ? { ...b, valor: v } : null; }
  if (/^(e )?(vence )?hoje$/.test(t)) return { ...b, vence: hoje }; if (/^(e )?(vence )?amanha$/.test(t)) return { ...b, vence: diaMais(hoje, 1) };
  const m = /^(?:e |vence |no |em |dia )*(\d{1,2})(?:[/.-](\d{1,2})(?:[/.-](\d{2}|\d{4}))?)?$/.exec(t); if (!m) return null; const p = n => String(n).padStart(2, '0'), certo = d => !isNaN(Date.parse(d)) && new Date(d + 'T12:00Z').getUTCDate() === +d.slice(8);
  let d; if (m[2]) { const a = m[3] ? (m[3].length === 2 ? '20' + m[3] : m[3]) : hoje.slice(0, 4); d = `${a}-${p(m[2])}-${p(m[1])}`; if (!m[3] && certo(d) && Date.parse(d) < Date.parse(hoje) - 45 * 864e5) d = `${+a + 1}${d.slice(4)}`; } else { d = `${mesDe(hoje)}-${p(m[1])}`; if (d < hoje) d = `${addMes(mesDe(hoje), 1)}-${p(m[1])}`; }
  return certo(d) && Math.abs(Date.parse(d) - Date.parse(hoje)) < 400 * 864e5 ? { ...b, vence: d } : null;
}

async function ligar(env, chat, cod) {
  const id = /^[A-Za-z0-9_-]{16,40}$/.test(cod) ? await env.KV.get('k:' + cod) : null;
  if (!id) return dizer(env, chat, 'Esse link de ligar já venceu (ele vale 1 hora). Abra o Tino e toque de novo em "Ligar no ' + onde(chat) + '".');
  if (!await temPlano(env, id)) return dizer(env, chat, SEM_PLANO);
  const c = (await ler(env, 'c:' + id)) || { avisos: true };
  if (c.chat && c.chat !== chat) await env.KV.delete('t:' + c.chat);
  const antigo = await env.KV.get('t:' + chat);
  if (antigo && antigo !== id) { const a = await ler(env, 'c:' + antigo); if (a) { a.chat = null; await gravar(env, 'c:' + antigo, a); } }
  c.chat = chat; await gravar(env, 'c:' + id, c); await env.KV.put('t:' + chat, id); await env.KV.delete('k:' + cod);
  const nome = c.fatia?.perfil?.nome;
  return dizer(env, chat, `Pronto${nome ? `, ${nome}` : ''}! Agora eu sou o seu Tino aqui no ${onde(chat)}. ${ehZap(chat) ? 'Toda segunda às 9h eu mando como você está, e aviso no dia em que uma conta vence' : 'Todo dia às 9h eu mando o resumo'} (para parar, mande "avisos").\n\n${AJUDA}`, COM_MENU);
}

async function anotar(env, chat, id, c, x, texto, hoje, ouvi = '') {
  const D = dadosDeAgora(c, x), k = lerCartao(texto, D.cartoes), a = lerAnotacao(k.texto, hoje, D.orcamento.length ? D.orcamento : SO_OUTROS, D.regrasGasto);
  /* sem valor: parece um gasto ("mercado") pede o valor; pergunta ou conversa mostra o que eu sei */
  if (!a.valor) return dizer(env, chat, ouvi + (a.cat && a.cat !== 'outros' && !texto.includes('?') ? `Faltou o valor. Escreva assim: ${texto.split(/\s+/)[0].toLowerCase().slice(0, 20)} 52,30` : NAO_SEI), COM_BOTOES);
  /* "recebi 13º 1500": dinheiro que entrou, não gasto */
  const entrada = /^\s*(recebi|ganhei|caiu|entrou)\b/i.test(texto);
  return guardar(env, chat, id, c, [{ ...a, entrada, ...(entrada ? {} : { n: k.n, cartao: k.cartao }), desc: entrada ? String(a.desc || '').replace(/^(recebi|ganhei|caiu|entrou)\s*/i, '') : a.desc, tipo: entrada ? tipoEntrada(texto) : null }], hoje, ouvi);
}

/* grava um ou mais itens de uma vez e conta o que entendeu */
async function guardar(env, chat, id, c, L, hoje, ouvi = '') {
  if (L.some(i => i.valor > 1e7)) return dizer(env, chat, 'Esse valor parece grande demais. Confira e mande de novo.');
  if (L.some(a => a.data > hoje)) return dizer(env, chat, ouvi + 'Essa data ainda não chegou. Anote quando o gasto acontecer.');
  /* lê a caixa de novo: enquanto a IA pensava, o app ou outra mensagem pode ter mexido nela */
  const x = (await ler(env, 'x:' + id)) || { itens: [] }, D = dadosDeAgora(c, x);
  if (x.itens.length + L.length > MAX_CAIXA) return dizer(env, chat, 'Tenho muita coisa guardada esperando o app. Abra o Tino uma vez para ele buscar, e depois continue anotando.');
  const base = 'tg' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), varios = L.length > 1;
  const itens = L.map((a, i) => {
    const comum = { id: varios ? `${base}-${i + 1}` : base, data: a.data, valor: a.valor };
    if (!a.entrada) return { ...comum, cat: a.cat, desc: maiuscula(a.desc || nomeCat(D, a.cat)).slice(0, 80), ...(a.cartao ? { cartao: a.cartao } : {}), ...(a.n > 1 ? { n: a.n } : {}), em: Date.now() };
    /* vai para o app como entrada (extra, se for 13º, férias, comissão ou bônus) */
    const tipo = a.tipo ?? tipoEntrada(a.desc);
    return { ...comum, entrada: true, desc: maiuscula(a.desc || NOME_EXTRA[tipo] || (tipo ? 'Pix recebido' : 'Dinheiro que entrou')).slice(0, 60), ...(tipo ? { tipo } : {}), em: Date.now() };
  });
  const alvo = varios ? `${base}*${L.length}` : base;
  x.itens.push(...itens); x.ultimo = alvo; await gravar(env, 'x:' + id, x);
  const D2 = dadosDeAgora(c, x), quando = i => i.data !== hoje ? ` (${dm(i.data)})` : '';
  const linha = i => i.entrada ? `entrou ${reais(i.valor)}${NOME_EXTRA[i.tipo] ? ` de ${NOME_EXTRA[i.tipo].toLowerCase()}` : varios && i.desc ? `, ${i.desc}` : ''}${quando(i)}` : `${i.desc}, ${i.n > 1 ? `${i.n}x de ${reais(valorParcela({ valor: i.valor, n: i.n }, i.n))}` : `${reais(i.valor)} em ${nomeCat(D2, i.cat)}`}${i.cartao ? ` no ${D2.cartoes.find(k => k.id === i.cartao)?.nome || 'cartão'}` : ''}${quando(i)}`;
  const extra = itens.some(i => NOME_EXTRA[i.tipo]), entrou = itens.some(i => i.entrada), gastou = itens.some(i => !i.entrada);
  const P = gastou && poteDoDia(D2, hoje), resto = P?.modo ? `\n${P.estado === 'passou' ? `Hoje passou ${reais(P.gastoHoje - P.limiteHoje)} do combinado.` : `Ainda dá ${reais(Math.max(0, P.limiteHoje - P.gastoHoje))} hoje.`}` : '';
  const nota = extra ? ' Extra conta só neste mês, sem mudar a sua renda de sempre.' : entrou && c.fatia?.caixa ? ' Soma no saldo da conta.' : '';
  const texto = varios ? `Anotado:\n${itens.map(i => '• ' + maiuscula(linha(i))).join('\n')}${nota && '\n' + nota.trim()}${resto}` : `Anotado: ${linha(itens[0])}.${nota}${resto}`;
  return dizer(env, chat, ouvi + texto, { reply_markup: { inline_keyboard: [[{ text: varios ? 'Desfazer tudo' : 'Desfazer', callback_data: 'desfazer:' + alvo }]] } });
}

/* "abc*3" são os itens abc-1, abc-2 e abc-3, anotados numa mensagem só */
const alvosDe = a => { const m = /^(.+)\*(\d)$/.exec(a); return m ? Array.from({ length: +m[2] }, (_, i) => `${m[1]}-${i + 1}`) : [a]; };
const dividaIA = (env, texto, D, hoje) => acertoIA(env, texto, D, hoje).catch(e => { console.log('IA (dívida)', e?.message); return null; });
/* o pedido entendido: faz, pergunta o que falta, mostra as cobranças ou anota */
async function doAcerto(env, chat, id, c, r, hoje, ouvi = '') {
  if (r.cancelou) return dizer(env, chat, 'Tudo bem, deixei para lá.', COM_BOTOES);
  if (r.erro) return dizer(env, chat, ouvi + r.erro);
  if (r.espera) { await gravar(env, 'ac:' + id, r.espera, { expirationTtl: 900 }); return dizer(env, chat, ouvi + r.texto, r.botoes ? { reply_markup: { inline_keyboard: [r.botoes.map(([text, v]) => ({ text, callback_data: 'acq:' + v }))] } } : undefined); }
  if (r.compra) return guardar(env, chat, id, c, [{ valor: r.compra.valor, n: r.compra.n, desc: r.compra.desc, data: hoje, cat: reconhecer(r.compra.desc, dadosDeAgora(c, null).orcamento, c.fatia?.regrasGasto).cat, entrada: false }], hoje, ouvi);
  if (r.entrada) return guardar(env, chat, id, c, [{ ...r.entrada, entrada: true, tipo: 'pessoa', data: hoje }], hoje, ouvi);
  if (r.cobrar !== undefined) return cobrar(env, chat, id, c, r.cobrar, ouvi);
  return fazer(env, chat, id, c, r, hoje, ouvi);
}
/* a cobrança pronta: o bot não escreve para os amigos (a Meta só deixa falar com quem pediu); a pessoa toca e envia */
async function cobrar(env, chat, id, c, quem, ouvi = '') {
  const D = dadosDeAgora(c, await ler(env, 'x:' + id)), L = cobrancasDe(D, quem), zp = ehZap(chat);
  if (!D.racha) return dizer(env, chat, ouvi + 'Quem te deve fica no app, em Dividir. Lá já tem o botão de cobrar.', COM_BOTOES);
  if (!L.length) return dizer(env, chat, ouvi + (quem ? `Não achei nada em aberto de ${quem.join(' e ')}. Para anotar, mande assim: ${quem[0]} me deve 50` : 'Ninguém te deve nada agora.'), COM_BOTOES);
  return dizer(env, chat, `${ouvi}${L.length > 1 ? 'As cobranças estão prontas. Toque em cada uma, confira e envie:' : 'A cobrança está pronta. Toque, confira e envie:'}${zp ? '\n\n' + L.map(k => `${k.pessoa}, ${reais(k.valor)}:\n${k.url}`).join('\n\n') : ''}`, zp ? {} : { reply_markup: { inline_keyboard: L.map(k => [{ text: `Cobrar ${k.pessoa}: ${reais(k.valor)}`, url: k.url }]) } });
}
/* muda o Tino por ela, conta o que fez e deixa desfazer */
async function fazer(env, chat, id, c, r, hoje, ouvi = '') {
  if (!((c.v || 1) >= 2)) return dizer(env, chat, ouvi + 'Isso é novo e o seu app ainda não conhece. Abra o Tino uma vez para ele se atualizar e me peça de novo.');
  const x = (await ler(env, 'x:' + id)) || { itens: [] }; if (x.itens.length >= MAX_CAIXA) return dizer(env, chat, 'Tenho muita coisa guardada esperando o app. Abra o Tino uma vez para ele buscar e me peça de novo.');
  const D = dadosDeAgora(c, x), a = r.acao, it = { id: idAcao(), acao: a, em: Date.now() }, volta = inversa(D, it), antes = a.t === 'limite' ? D.orcamento.find(k => k.id === a.cat)?.limite : null;
  if (/^(acerto|acertar|divida|pagarDivida)$/.test(a.t) && !(D.racha && D.geral)) return dizer(env, chat, ouvi + 'Para eu cuidar de dívidas e cobranças, abra o Tino uma vez, para ele se atualizar, e me peça de novo.');
  if (a.t === 'acertar') r = { ...r, pago: Math.round(a.pessoas.flatMap(p => oQueAcerta(D.racha, p, a.lado, a.v ?? null, a.item || null) || []).reduce((s, [, q]) => s + q, 0) * 100) / 100, gastou: a.pessoas.some(p => (oQueAcerta(D.racha, p, a.lado, a.v ?? null, a.item || null) || []).some(([k]) => k.gasta)) };
  if (!aplicar(D, it, hoje)) return dizer(env, chat, ouvi + 'Não consegui fazer isso agora. Abra o Tino e confira.');
  x.itens.push(it); x.ultimo = it.id; x.inv = Object.fromEntries([...Object.entries(x.inv || {}), [it.id, volta]].slice(-12)); await gravar(env, 'x:' + id, x);
  const P = ['pagar', 'dividir'].includes(a.t) && !String(a.conta || '').startsWith('cartao:') && poteDoDia(D, hoje), resto = a.t === 'dividir' && P?.modo ? `\n${P.estado === 'passou' ? `Hoje passou ${reais(P.gastoHoje - P.limiteHoje)} do combinado.` : `Ainda dá ${reais(Math.max(0, P.limiteHoje - P.gastoHoje))} hoje.`}` : '';
  const cobrar = a.t === 'dividir' ? cobrancas(a) : a.t === 'acerto' && a.tipo !== 'devo' && !(a.n || a.prazo) ? cobrancasDe({ racha: a.pessoas.map(x => ({ pessoa: x.p, valor: x.v, motivo: a.motivo, tipo: a.tipo, pago: null })) }) : [], zp = ehZap(chat), texto = ouvi + (r.texto || contarAcao(D, a, r, hoje, antes)) + resto, dele = a.t === 'boleto' ? [...(r.boleto && !zp ? [copiar(r.boleto)] : []), { text: 'Já paguei', callback_data: `pago:${a.conta || it.id}:${mesDe(a.data)}` }] : [];
  /* no Telegram o convite para cobrar é um botão; no WhatsApp botão não abre link, então ele vai no texto */
  return dizer(env, chat, zp && cobrar.length ? `${texto}\n\n${cobrar.map(k => `Cobrar ${k.pessoa}: ${k.url}`).join('\n')}` : texto, { reply_markup: { inline_keyboard: [...(zp ? [] : cobrar.map(k => [{ text: `Cobrar ${k.pessoa}`, url: k.url }])), ...(dele.length ? [dele] : []), [{ text: 'Desfazer', callback_data: 'desfazer:' + it.id }]] } });
}
const copiar = (codigo, nome = '') => ({ text: nome ? `Copiar: ${nome.slice(0, 24)}` : 'Copiar código', copy_text: { text: codigo } });
/* o app usa a ordem dos ids para nunca fazer a mesma ação duas vezes */
let ULTIMA = 0;
const idAcao = () => { ULTIMA = Math.max(Date.now(), ULTIMA + 1); return 'ac' + ULTIMA.toString(36) + Math.random().toString(36).slice(2, 5).padEnd(3, '0'); };
async function desfazer(env, chat, id, x, alvo, msg = null) {
  if (!alvo) return dizer(env, chat, 'Não tem nada recente para desfazer.');
  const L = alvosDe(alvo); let fez = 0;
  L.forEach((a, n) => {
    const i = x.itens.findIndex(v => v.id === a && !v.apagar);
    if (i >= 0) { x.itens.splice(i, 1); if (x.inv) delete x.inv[a]; fez++; }
    else if (/^ac/.test(a)) { const volta = x.inv?.[a]; if (volta) { x.itens.push({ id: idAcao(), acao: volta, em: Date.now() }); delete x.inv[a]; fez++; } }
    else if (!x.itens.some(v => v.apagar === a)) { x.itens.push({ id: 'tgx' + Date.now().toString(36) + (n || ''), apagar: a }); fez++; }
  });
  if (!fez) return dizer(env, chat, 'Esse já foi desfeito.');
  if (x.ultimo === alvo) x.ultimo = null;
  await gravar(env, 'x:' + id, x);
  if (msg) await tg(env, 'editMessageText', { chat_id: chat, message_id: msg.message_id, text: (msg.text || '') + '\n\nDesfeito.' }).catch(() => {});
  else return dizer(env, chat, L.length > 1 ? `Desfeito: apaguei os ${L.length} últimos que eu tinha anotado.` : 'Desfeito: ' + (/^ac/.test(alvo) ? 'voltou como estava.' : 'apaguei o último que eu tinha anotado.'));
}

/* alguém quer seguir a pessoa, ou aceitou o pedido dela: chega no chat na hora */
async function avisarAmigo(env, idBot, tipo, quem, conquista) {
  const ref = `rc.${quem.cod}.${conquista}`;
  if (tipo === 'reagiu') return avisarFila(env, idBot, { ref, tipo: 'reacao', nome: quem.nome }, AJUDA_CASA);
  if (tipo === 'desreagiu') return esquecer(env, idBot, x => x.ref === ref);
  const c = await ler(env, 'c:' + idBot); if (!c?.chat || c.avisos === false || !await temPlano(env, idBot, hojeBR())) return;
  if (tipo === 'aceitou') return dizer(env, c.chat, `Agora você e ${quem.nome} (@${quem.arroba}) se seguem no Tino.`, { gratis: true });
  return dizer(env, c.chat, `${quem.nome} (@${quem.arroba}) quer te seguir no Tino.\n\nSe você aceitar, cada um vê os dias seguidos, os selos e as conquistas do outro. Dinheiro, nunca.`,
    { gratis: true, reply_markup: { inline_keyboard: [[{ text: 'Aceitar', callback_data: `amigo:sim:${quem.cod}` }, { text: 'Recusar', callback_data: `amigo:nao:${quem.cod}` }]] } });
}

async function botao(env, q) {
  const chat = q.message?.chat?.id, id = chat && await env.KV.get('t:' + chat);
  await tg(env, 'answerCallbackQuery', { callback_query_id: q.id }).catch(() => {});
  if (!id) return;
  const [acao, alvo] = String(q.data || '').split(':');
  if (acao === 'nada') return ehZap(chat) ? null : tg(env, 'editMessageText', { chat_id: chat, message_id: q.message.message_id, text: 'Certo, nada para anotar.' }).catch(() => {});
  if (acao === 'desfazer') { const x = (await ler(env, 'x:' + id)) || { itens: [] }; return desfazer(env, chat, id, x, alvo, q.message); }
  if (acao === 'amigo') {
    const perfil = await env.KV.get('bp:' + id), cod = String(q.data).split(':')[2], sim = alvo === 'sim';
    const r = perfil ? await (await doAmigos(sim ? 'aceitar' : 'recusar', perfil, { cod }, env, json, { avisar: (b, t, w) => avisarAmigo(env, b, t, w) })).json() : { erro: 'Não achei o seu perfil. Abra o Tino em Mais › Meu perfil.' };
    const fim = r.erro || (sim ? `Aceito. Vocês se seguem no Tino.` : 'Recusado. A pessoa não é avisada.');
    return tg(env, 'editMessageText', { chat_id: chat, message_id: q.message.message_id, text: `${String(q.message.text || '').split('\n')[0]}\n\n${fim}` }).catch(() => {});
  }
  if (acao === 'plano') {
    const pl = await ler(env, 'pl:' + id), o = pl?.opcoes?.[+alvo], hoje = hojeBR();
    if (!o) return dizer(env, chat, 'Esse plano já venceu. Me peça de novo, por exemplo: quero ir para a Itália em julho', COM_BOTOES);
    const x = (await ler(env, 'x:' + id)) || { itens: [] }; if (x.itens.length >= MAX_CAIXA) return dizer(env, chat, 'Tenho muita coisa guardada esperando o app. Abra o Tino uma vez para ele buscar, e depois salve o plano.');
    const it = { id: 'pl' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), desejo: { nome: pl.nome, alvo: pl.alvo, guardado: pl.tem || 0, ate: o.ate, porMes: o.porMes, ini: { em: hoje, tem: pl.tem || 0 }, ic: pl.ic, ...(pl.moeda ? { moeda: pl.moeda } : {}) }, em: Date.now() };
    x.itens.push(it); x.ultimo = it.id; await gravar(env, 'x:' + id, x); await env.KV.delete('pl:' + id);
    await tg(env, 'editMessageText', { chat_id: chat, message_id: q.message.message_id, text: `${q.message.text || pl.nome}\n\nSalvo: ${pl.nome}, até ${P.mesTxt(o.ate, hoje)}, ${reais(o.porMes).slice(0, -3)} por mês. Toda segunda eu digo quanto separar na semana.${pl.moeda ? ` Também fico de olho no ${NOME_MOEDA[pl.moeda]} e aviso quando ele cair.` : ''}` }).catch(() => {});
    return;
  }
  if (acao === 'acq' || acao === 'acp' || acao === 'acob') {
    const c = await ler(env, 'c:' + id), hoje = hojeBR(); if (!c || c.chat !== chat) return; const D = dadosDeAgora(c, await ler(env, 'x:' + id));
    if (acao === 'acob') return cobrar(env, chat, id, c, null);
    if (acao === 'acq') { const e = await ler(env, 'ac:' + id), r = e && continuarAcerto(e, alvo, D, hoje); if (!r) return dizer(env, chat, 'Essa pergunta já venceu. Me conte de novo quem deve e quanto.'); await env.KV.delete('ac:' + id); return doAcerto(env, chat, id, c, r, hoje); }
    const k = D.racha?.find(x => x.id === alvo); if (!k || k.pago) return dizer(env, chat, 'Esse já está pago.');
    /* o lembrete de um dia antigo: a parcela dele já foi dada como paga */
    if (k.prazo && k.prazo > diaMais(hoje, 3)) return dizer(env, chat, `Essa parcela já está paga. A próxima é dia ${dm(k.prazo)}.`);
    return fazer(env, chat, id, c, { acao: { t: 'acertar', pessoas: [k.pessoa], lado: k.tipo === 'devo' ? 'devo' : 'me', item: k.id, v: null, data: hoje }, nome: k.pessoa }, hoje);
  }
  if (acao === 'pago') {
    const c = await ler(env, 'c:' + id); if (!c || c.chat !== chat) return;
    const [, conta, mes] = q.data.split(':'), D = dadosDeAgora(c, await ler(env, 'x:' + id)), x = contasDoMes(D, mes, hojeBR()).find(k => k.c.id === conta);
    if (!x) return dizer(env, chat, 'Não achei mais essa conta. Ela pode ter sido apagada no app.'); if (x.paga) return dizer(env, chat, `${x.c.nome} já está paga.`);
    return fazer(env, chat, id, c, { acao: { t: 'pagar', conta, mes, data: hojeBR() }, nome: x.c.nome, valor: x.valor }, hojeBR());
  }
  if (acao === 'foto') {
    const c = await ler(env, 'c:' + id); if (!c || c.chat !== chat) return;
    c.foto = alvo === 'sim'; await gravar(env, 'c:' + id, c);
    await tg(env, 'editMessageText', { chat_id: chat, message_id: q.message.message_id, text: c.foto ? 'Combinado. Pode mandar a foto da notinha ou do comprovante. Para desligar, mande "foto".' : 'Tudo bem, não leio foto. Se mudar de ideia, mande "foto".' }).catch(() => {});
    const dela = q.message.reply_to_message; if (c.foto && dela && ehFoto(dela)) return tratar(env, { message: { ...dela, chat: { id: chat, type: 'private' } } });
    return;
  }
  if (acao === 'papo') {
    const c = await ler(env, 'c:' + id); if (!c || c.chat !== chat) return;
    c.papo = alvo === 'sim'; await gravar(env, 'c:' + id, c);
    await tg(env, 'editMessageText', { chat_id: chat, message_id: q.message.message_id, text: c.papo ? 'Combinado. Pode perguntar do seu jeito. Para desligar, mande "conversa".' : 'Tudo bem, a IA não vê os seus números. Se mudar de ideia, mande "conversa".' }).catch(() => {});
    const dela = q.message.reply_to_message; if (c.papo && dela && (dela.voice || (dela.text && !/^\/?conversas?[.!]?$/i.test(dela.text.trim())))) return tratar(env, { message: { ...dela, chat: { id: chat, type: 'private' } } });
    return;
  }
  if (acao === 'ia') {
    const c = await ler(env, 'c:' + id); if (!c || c.chat !== chat) return;
    c.ia = alvo === 'sim'; await gravar(env, 'c:' + id, c);
    const dela = q.message.reply_to_message, serve = dela && (dela.voice || (dela.text && !/^\/?ia[.!]?$/i.test(dela.text.trim())));
    await tg(env, 'editMessageText', { chat_id: chat, message_id: q.message.message_id, text: c.ia ? 'IA ligada. Pode mandar áudio, perguntar do seu jeito ou contar vários gastos numa frase só. Para desligar, mande "ia".' : 'Tudo bem, fica sem IA. Se mudar de ideia, mande "ia".' }).catch(() => {});
    /* a mensagem que estava esperando: agora vai */
    if (serve && (c.ia || dela.text)) return tratar(env, { message: { ...dela, chat: { id: chat, type: 'private' } } });
  }
}

/* ---------- respostas ---------- */
/* "quanto tenho na conta?": o saldo que a pessoa anotou, menos o que gastou e mais o que entrou desde então */
export function textoSaldo(D, hoje) {
  const s = saldoAgora(D, hoje);
  if (!s) return 'Ainda não sei o seu saldo. No app, toque em Mais > Controlar os gastos > Contas e saldo e anote quanto tem na conta. Daí eu vou tirando o que você gasta e somando o que entra.';
  const l = [`Na conta: uns ${reais(s.valor)}.`, s.em === hoje ? 'É o saldo que você anotou hoje.' : `É o saldo que você anotou em ${dm(s.em)}, menos o que gastou e mais o que entrou desde então.`];
  if (s.velho) return [...l, 'Esse saldo já está antigo. Atualize no app, em Mais > Controlar os gastos > Contas e saldo, para eu acertar a conta.'].join('\n');
  const P = poteDoDia(D, hoje);
  if (P.modo === 'saldo') l.push(`Livre ${P.conta?.recebe ? `até dia ${+P.conta.recebe.slice(8)}` : 'até o fim do mês'}, já tirando contas e o que falta guardar: ${reais(Math.max(0, P.pode))}.`);
  return l.join('\n');
}
/* "quanto gastei?": hoje e no mês */
export function textoGastei(D, hoje) {
  const M = mesEmNumeros(D, hoje), h = Math.round(D.lancamentos.filter(l => l.data === hoje).reduce((t, l) => t + l.valor, 0) * 100) / 100;
  return [`Hoje: ${reais(h)}.`, `No mês: ${reais(M.gastou)}${M.entrou?.v > 0 ? `, de ${reais(M.entrou.v)} que entraram` : ''}.`].join('\n');
}
export function textoHoje(D, hoje) {
  const P = poteDoDia(D, hoje);
  if (!P.modo) return 'Ainda não sei quanto dá por dia. No app, responda as perguntas do começo (renda e contas fixas) ou ponha limites nos gastos.';
  const resta = Math.max(0, P.limiteHoje - P.gastoHoje);
  const sal = P.modo === 'saldo', de = sal ? 'pelo seu saldo' : 'pelo combinado no plano';
  const l1 = P.estado === 'acabou' ? (sal ? (P.pode < -.5 ? `Pelo seu saldo, faltam ${reais(-P.pode)} para as contas e o que falta guardar.` : 'O saldo da conta já tem destino: contas e o que falta guardar.') : (P.pode < -.5 ? `Passou ${reais(-P.pode)} do combinado no plano (não é o seu saldo).` : 'O combinado no plano para o mês acabou (não é o seu saldo).')) : P.estado === 'passou' ? `Hoje passou ${reais(P.gastoHoje - P.limiteHoje)} do que dava ${de}.` : `Ainda dá ${reais(resta)} hoje, ${de}.`;
  const l2 = P.gastoHoje > .009 ? `Você já gastou ${reais(P.gastoHoje)} hoje.` : 'Nada gasto hoje ainda.';
  const l3 = P.amanha != null && P.estado !== 'acabou' ? `${sal && P.conta?.recebe ? `Até dia ${+P.conta.recebe.slice(8)}` : 'Para o resto do mês'}: ${reais(P.pode)}, ${reais(P.porDia)} por dia.` : '';
  return [l1, l2, l3].filter(Boolean).join('\n');
}
export function textoPosso(D, texto, hoje) {
  const a = lerAnotacao(texto.replace(/^\/?posso( comprar)?/i, ''), hoje, D.orcamento, D.regrasGasto);
  if (!a.valor) return 'Me diga o preço. Por exemplo: posso comprar 120';
  const r = possoComprar(D, a.valor, hoje);
  if (!r) return 'Ainda não sei quanto dá por mês. No app, responda as perguntas do começo ou ponha limites nos gastos.';
  if (r.cabeHoje) return `Cabe hoje: ${reais(a.valor)} está dentro dos ${reais(r.restaHoje)} que ainda dá hoje.`;
  if (r.cabeMes) return `Hoje não cabe, mas no mês cabe. Depois dele, sobram ${reais(r.sobraMes)} para o mês${r.porDiaDepois != null ? `, ${reais(r.porDiaDepois)} por dia` : ''}.${r.diasDeFolga ? `\nEle custa uns ${String(r.diasDeFolga).replace('.', ',')} dias do seu dia a dia.` : ''}`;
  return `Não cabe este mês: passa ${reais(r.passaMes)} do combinado. Que tal guardar para ele? No app, em Guardar, dá para criar um desejo.`;
}
function vencendo(D, hoje, dias = 7) {
  /* a mesma lista do app: contas, faturas do cartão e parcelas fora dele */
  return contasDoMes(D, hoje.slice(0, 7), hoje).filter(x => !x.paga && x.n >= 0 && x.n < dias && x.valor > 0).map(x => ({ ...x.c, valor: x.valor, d: +x.data.slice(8), codigo: x.codigo, mes: mesDe(x.data) }));
}
/* o boleto que venceu ontem e ninguém disse que pagou: pergunto uma vez */
const venceuOntem = (D, hoje) => [mesDe(diaMais(hoje, -1))].flatMap(m => contasDoMes(D, m, hoje)).filter(x => !x.paga && x.n === -1 && (x.c.uma || x.codigo));
/* com o código à mão: no Telegram, um botão que copia; no WhatsApp ele vai escrito */
function botoesBoleto(D, hoje, zp) {
  const L = [...vencendo(D, hoje, zp ? 1 : 2).filter(x => x.codigo || x.uma).map(x => ({ id: x.id, nome: x.nome, mes: x.mes, codigo: x.codigo })), ...venceuOntem(D, hoje).map(x => ({ id: x.c.id, nome: x.c.nome, mes: mesDe(x.data), codigo: x.codigo }))].slice(0, 3);
  return L.map(x => [...(x.codigo && !zp ? [copiar(x.codigo, L.length > 1 ? x.nome : '')] : []), { text: L.length > 1 ? `Paguei ${x.nome}`.slice(0, 20) : 'Já paguei', callback_data: `pago:${x.id}:${x.mes}` }]);
}
export function textoContas(D, hoje) {
  if (!D.contas.length && !D.cartoes?.length && !D.compras?.length) return 'Você ainda não tem contas cadastradas. No app, em Gastos > Contas, dá para pôr aluguel, luz, celular...';
  const L = vencendo(D, hoje, 15), d0 = +hoje.slice(8);
  if (!L.length) return 'Nenhuma conta para pagar nos próximos 15 dias. Tudo em dia!';
  return 'Próximas contas:\n' + L.map(c => `• ${c.nome}: ${reais(c.valor)} ${c.d === d0 ? 'vence hoje' : c.d === d0 + 1 ? 'vence amanhã' : `dia ${c.d}`}`).join('\n');
}
const contasDeHoje = (D, hoje) => vencendo(D, hoje, 1).map(c => `${c.nome} (${reais(c.valor)}) vence hoje.${c.codigo ? ` Código para pagar: ${c.codigo}` : ''}`).join('\n') || null;
export function textoManha(D, hoje) {
  const d0 = +hoje.slice(8), L = vencendo(D, hoje, 2), P = poteDoDia(D, hoje);
  const partes = [];
  if (P.modo && P.estado !== 'acabou') partes.push(`Bom dia! Hoje dá ${reais(Math.max(0, P.limiteHoje - P.gastoHoje))} para gastar.`);
  if (L.length) partes.push(L.map(c => `${c.nome} (${reais(c.valor)}) vence ${c.d === d0 ? 'hoje' : 'amanhã'}.`).join('\n'));
  return partes.length ? partes.join('\n') : null;
}

/* ---------- o aviso do banco que chega sozinho ----------
   O celular manda o texto da notificação ou do SMS (ou valor e lugar, no Apple Pay). O texto é lido e jogado fora na hora:
   ficam só valor, lugar, dia e, se der para saber, o banco. Código e senha são descartados antes de qualquer coisa. */
const BANCOS_AVISO = /\b(nubank|itau|inter|c6|santander|bradesco|caixa|banco do brasil|xp|picpay|mercado pago|will|neon|pan|btg|next|sicredi|sicoob)\b/;
async function receberAviso(env, a, corpo) {
  const hoje = hojeBR(), c = await ler(env, 'c:' + a.dono), D = c?.fatia ? dadosDeAgora(c, null) : null, agora = Date.now();
  const cats = D?.orcamento?.length ? D.orcamento : a.cats?.length ? a.cats : SO_OUTROS, regras = D?.regrasGasto || {};
  const texto = String(corpo.texto ?? '').slice(0, 2000), v = corpo.valor != null && corpo.valor !== '' ? lerValor(corpo.valor) : null;
  const lugar = String(corpo.lugar ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const L = v != null ? [{ tipo: 'gasto', valor: v, data: hoje, desc: lugar || 'Compra (Apple Pay)', ...reconhecer(lugar || 'compra', cats, regras) }] : texto.trim() ? lerAvisos(texto, hoje, cats, regras).itens : [];
  if (!L.length) {
    if (corpo.valor === undefined && !lugar) return { r: texto.trim() ? 'nada' : 'vazio', texto: 'Nada para anotar nesse aviso.' };
    /* passou o cartão, mas o iPhone não mandou o valor: pergunta, em vez de perder a compra calado */
    if (c?.chat && c.avisos !== false) await dizer(env, c.chat, `Vi uma compra${lugar ? ` em ${lugar}` : ''}, mas o celular não me disse o valor. Quanto foi?\nResponda assim: 45 ${lugar || 'mercado'}`, { gratis: true }).catch(() => {});
    return { r: 'valor', texto: 'O aviso chegou, mas sem o valor. Confira o campo valor na automação.' };
  }
  const banco = semAcentoMin(v != null ? corpo.cartao : texto).slice(0, v != null ? 40 : 2000), qual = (v != null ? banco : (banco.match(BANCOS_AVISO) || [''])[0]).trim();
  const x = (await ler(env, 'x:' + a.dono)) || { itens: [] }; x.itens = x.itens.filter(i => !(i.em && agora - i.em > TRINTA_DIAS));
  /* a mesma compra avisa duas vezes (SMS, notificação e carteira): mesmo valor em 2 minutos é uma só */
  x.vistos = (x.vistos || []).filter(k => agora - k.em < 2 * 60e3); const novos = [];
  for (const i of L) {
    const k = `${i.tipo}${i.valor}`; if (x.vistos.some(z => z.k === k)) continue;
    if (x.itens.length >= MAX_CAIXA) return { r: 'cheio', texto: 'Tem muita coisa esperando. Abra o Tino uma vez para ele buscar.' };
    x.vistos.push({ k, em: agora });
    const item = { id: 'av' + agora.toString(36) + Math.random().toString(36).slice(2, 6), data: i.data, valor: i.valor, desc: i.desc.slice(0, 80), origem: 'aviso', em: agora,
      ...(i.tipo === 'entrou' ? { entrada: true, ...(i.pessoa ? { tipo: 'pessoa', pessoa: i.pessoa } : {}) } : { cat: i.cat, ...(i.pessoa ? { pessoa: i.pessoa } : {}), ...(i.credito ? { credito: true } : {}), ...(qual && (i.credito || v != null) ? { banco: qual } : {}) }) };
    x.itens.push(item); novos.push(item);
  }
  if (!novos.length) return { r: 'repetido', texto: 'Esse eu já tinha anotado.' };
  x.ultimo = novos.at(-1).id; await gravar(env, 'x:' + a.dono, x);
  const linha = i => i.entrada ? `Entrou ${reais(i.valor)}${i.pessoa ? ` de ${i.pessoa}` : ''}` : `${reais(i.valor)} em ${i.desc} (${cats.find(k => k.id === i.cat)?.nome || 'Outros'})`;
  /* com o Telegram ligado, a pessoa vê o que entrou e desfaz com um toque */
  if (c?.chat && c.avisos !== false) for (const i of novos) await dizer(env, c.chat, `Anotei sozinho: ${linha(i)}.`, { gratis: true, reply_markup: { inline_keyboard: [[{ text: 'Desfazer', callback_data: 'desfazer:' + i.id }]] } }).catch(() => {});
  return { r: 'ok', texto: `Anotado: ${novos.map(linha).join('; ')}` };
}

/* ---------- fechou o app do banco: o bot pergunta na hora, e a pessoa responde pela própria notificação ----------
   Abrir e fechar o banco várias vezes seguidas vale uma pergunta só. No WhatsApp cada mensagem é cobrada: menos perguntas por dia
   e nunca pelo recado pago (gratis). */
export const PERGUNTAS = { telegram: { espera: 2 * 60e3, dia: 40 }, zap: { espera: 20 * 60e3, dia: 4 } };
async function perguntar(env, a, agora = Date.now()) {
  const c = await ler(env, 'c:' + a.dono), hoje = hojeBR(agora); if (!c?.chat) return 'Falta ligar o bot: no Tino, abra Mais > Anotar sem esforço > Atalho e mensagens.';
  if (!await temPlano(env, a.dono, hoje)) return SEM_PLANO;
  const z = ehZap(c.chat), L = PERGUNTAS[z ? 'zap' : 'telegram'], u = (await ler(env, 'fe:' + a.dono)) || {}, n = u.dia === hoje ? u.n : 0;
  if (agora - (u.em || 0) < L.espera || n >= L.dia) return 'Já perguntei agora há pouco.';
  if (z && !await env.KV.get('zw:' + c.chat)) return 'Mande um oi para o Tino no WhatsApp: ele só pode puxar assunto até 24 horas depois da sua última mensagem.';
  await gravar(env, 'fe:' + a.dono, { dia: hoje, n: n + 1, em: agora }, { expirationTtl: 2 * 86400 });
  await dizer(env, c.chat, 'Fez algum Pix ou compra agora?\nMe diga quanto e no quê, por exemplo: 50 barbeiro', { gratis: true, reply_markup: { inline_keyboard: [[{ text: 'Não foi nada', callback_data: 'nada' }]] } });
  return 'Perguntei no chat.';
}

/* ---------- de olho no euro e no dólar, para quem está juntando para uma viagem ----------
   Cotação de fechamento do Banco Central, pública e sem cadastro. Só conta o que mudou; não diz para comprar. */
const NOME_MOEDA = { EUR: 'euro', USD: 'dólar' };
export async function cotacoes(env, hoje) {
  const k = 'cambio', g = await ler(env, k); if (g?.dia === hoje) return g.L;
  const us = d => `${d.slice(5, 7)}-${d.slice(8)}-${d.slice(0, 4)}`, L = {};
  for (const m of Object.keys(NOME_MOEDA)) try {
    const r = await fetch(`https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoMoedaPeriodo(moeda=@moeda,dataInicial=@i,dataFinalCotacao=@f)?@moeda='${m}'&@i='${us(diaMais(hoje, -31))}'&@f='${us(hoje)}'&$format=json&$filter=${encodeURIComponent("tipoBoletim eq 'Fechamento'")}`, { signal: AbortSignal.timeout(8000) });
    const j = await r.json(); L[m] = P.cambio((j.value || []).map(x => +x.cotacaoVenda));
  } catch (e) { console.log('câmbio', m, e?.message); }
  if (Object.values(L).some(Boolean)) await gravar(env, k, { dia: hoje, L }, { expirationTtl: 2 * 86400 });
  return L;
}
export function textoCambio(D, L, segunda) {
  const ms = [...new Set((D.desejos || []).filter(d => d.moeda && !d.comprado).map(d => d.moeda))].filter(m => L?.[m] && (segunda || L[m].bom));
  return ms.map(m => { const c = L[m], n = maiuscula(NOME_MOEDA[m]), v = `${n} a ${reais(c.hoje)}`; return c.bom ? `${v}: é o menor valor dos últimos 30 dias.` : `${v}, ${Math.abs(c.mudou) < .5 ? 'quase igual a um mês atrás' : `${String(Math.abs(c.mudou)).replace('.', ',')}% mais ${c.mudou < 0 ? 'barato' : 'caro'} que há um mês`}.`; }).join('\n') || null;
}

/* ---------- 9h: a mensagem do dia ---------- */
async function manha(env) {
  if (horaBR() !== 9) return;
  const hoje = hojeBR(), segunda = new Date(hoje + 'T12:00Z').getUTCDay() === 1; let cursor, L;
  do {
    const r = await env.KV.list({ prefix: 't:', cursor });
    for (const k of r.keys) {
      const cru = k.name.slice(2), chat = ehZap(cru) ? cru : +cru, id = await env.KV.get(k.name), c = id && await ler(env, 'c:' + id);
      if (!c || c.avisos === false || c.chat !== chat || !c.fatia || !await temPlano(env, id, hoje)) continue;
      const D = dadosDeAgora(c, await ler(env, 'x:' + id)), zp = ehZap(chat);
      /* cada mensagem do WhatsApp é cobrada: o resumo vai na segunda e, nos outros dias, só se uma conta vence hoje */
      /* no WhatsApp o recado corta em 800 letras: o que pede uma atitude vem antes do resumo */
      const lim = segunda ? avisoLimites(D, hoje) : null, partes = [zp ? lim : null, !zp ? textoManha(D, hoje) : segunda ? responder(D, { q: 'geral' }, hoje).texto : contasDeHoje(D, hoje), zp ? null : lim, segunda ? semanaDosPlanos(D, hoje) : null];
      /* fora da segunda, a queda do euro ou do dólar é avisada no máximo uma vez a cada 10 dias */
      if (D.desejos.some(d => d.moeda && !d.comprado) && (segunda || !(await env.KV.get('cb:' + id)))) {
        L ||= await cotacoes(env, hoje); const m = textoCambio(D, L, segunda); if (m) { partes.push(m); if (/menor valor/.test(m)) await env.KV.put('cb:' + id, hoje, { expirationTtl: 10 * 86400 }); }
      }
      const ontem = venceuOntem(D, hoje); if (ontem.length) partes.push(ontem.map(x => `${x.c.nome} (${reais(x.valor)}) venceu ontem. Você já pagou?`).join('\n'));
      const ac = lembrarAcertos(D, hoje, segunda), bt = botoesBoleto(D, hoje, zp); if (ac) { if (zp) partes.splice(1, 0, ac.texto); else partes.push(ac.texto); bt.push(ac.botoes); }
      const cc = contasDaCasa(c.fatia.casa, hoje, zp ? null : diaMais(hoje, 1)), nc = await casaDaManha(env, id); const outras = [...partes, cc].some(Boolean);
      /* reação e "passou você" não valem uma mensagem cobrada só para elas: ficam na fila e vão com a próxima */
      const vai = nc && !(zp && nc.leve && !outras) ? nc : null; partes.splice(1, 0, cc, vai?.texto);
      const t = partes.filter(Boolean).join('\n\n');
      if (t) await dizer(env, chat, t, { nome: c.fatia.perfil?.nome, ...(bt.length ? { reply_markup: { inline_keyboard: bt } } : {}) }).then(() => vai?.feito()).catch(e => console.log('9h', e?.message));
    }
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
}
