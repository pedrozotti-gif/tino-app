/* =====================================================================
   O BOT DO TINO NO TELEGRAM (um bot só, para todos os clientes). Roda na Cloudflare (Workers + KV).

   Como a pessoa liga: no app, "Ligar no Telegram" cria um código e abre t.me/<bot>?start=<código>.
   O bot recebe /start <código>, acha a conta e passa a falar só com aquele chat.

   A conta não tem senha nem e-mail: o app guarda uma chave aleatória (64 letras) e manda no cabeçalho.
   Aqui fica só o resumo dela (sha-256), então quem lê o KV não consegue se passar pelo app.

   Onde fica guardado: no D1 (banco SQLite da Cloudflare), numa tabela chave-valor (kv). É consistente na hora
   (o que o bot anota aparece no app no pedido seguinte) e o plano grátis aguenta 100 mil gravações por dia.
   Sem D1 (nos testes), usa um KV comum. O que fica guardado:
     c:<id>  { chat, avisos, em, fatia }   fatia = o pedaço dos dados que o bot precisa (limites, contas, gastos recentes)
     x:<id>  { itens, ultimo }             gastos anotados pelo bot que o app ainda não buscou
     t:<chat> id                           de qual conta é esse chat
     k:<código> id                         link de ligar, vale 1 hora
     v:<id>  { rev, em, dados }            backup dos aparelhos, cifrado no aparelho (ninguém aqui lê; ver web/js/cofre.js)
     a:<idAtalho> { dono, cats, em }       atalho do iPhone (Central de Controle): a chave dele só ANOTA, na caixa x:<dono>
     ia:<id>:<dia> { audio, frase, pergunta, foto }   quantas vezes a IA foi usada no dia (some em 2 dias); o áudio, a frase e a foto não ficam guardados
     pl:<id> { nome, alvo, opcoes }        o último plano montado, para o botão "Salvar" (some em 1 dia)
     q:<id>  { q, ... }                    a última pergunta, para entender "e mês passado?" (some em 15 minutos)
     g:<grupo>    { nome, dono, criado }   desafio entre amigos (o código do grupo é o convite)
     gm:<grupo>:<membro> { apelido, entrou, em, mes, nota, faixa, fogo, nivel, missao, fechadas }   só apelido e pontos, nunca reais
   Variáveis: DB (D1) ou KV, TG (token do bot), SEGREDO (confere que a mensagem veio do Telegram), BOT (nome do bot), AI (Workers AI, opcional: áudio e frases soltas, ver ia.js).
   ===================================================================== */
import { lerAnotacao, tipoExtra, tipoEntrada, NOME_EXTRA, reconhecer } from '../web/js/gastos.js';
import { lerAvisos } from '../web/js/automatico.js';
import { poteDoDia, possoComprar, mesEmNumeros } from '../web/js/dia.js';
import { saldoAgora, contasDoMes } from '../web/js/contas.js';
import { lerCartao, lancarParcelas, registrarCompra, apagarCompra, valorParcela } from '../web/js/cartoes.js';
import { entender, responder, pareceConversa, semanaDosPlanos } from './conversa.js';
import '../web/js/planejar.js';
import { diaMais } from '../web/js/dia.js';
import { ouvir, separar, qualPergunta, verFoto, fraseSolta, numerosPorExtenso, numerosDo, MAX_SEGUNDOS } from './ia.js';

const P = globalThis.Planejar, MAX_TEXTO = 400, MAX_CAIXA = 300;
/* limite por pessoa, para ninguém travar o bot dos outros (por instância; conta aproximada, mas barata) */
const LIMITES = { chat: [20, 60e3], app: [40, 60e3], cofre: [30, 60e3], atalho: [30, 60e3], desafio: [30, 60e3] }, BALDES = new Map();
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
  'Dinheiro que entrou também:',
  '• recebi 800 cliente',
  '• recebi pix 50 Ana (racha, devolução)',
  '• recebi 13º 1500 (férias, comissão e bônus também)',
  '',
  'E pode perguntar (ou tocar nos botões aqui embaixo):',
  '• quanto posso gastar hoje',
  '• quanto tenho na conta',
  '• quanto gastei de iFood esse mês?',
  '• onde gastei mais?',
  '• quero ir para a Itália em julho (eu monto o plano)',
  '• quanto está a fatura?',
  '• posso comprar 120',
  '• contas: as próximas contas a vencer',
  '• desfazer: apaga o último que eu anotei',
  '• avisos: liga ou desliga a mensagem das 9h',
  '• ia: liga ou desliga o áudio, a foto e as frases com vários gastos',
].join('\n');
const TECLADO = { keyboard: [[{ text: 'Quanto posso gastar hoje?' }, { text: 'Quanto tenho na conta?' }], [{ text: 'Quanto gastei?' }, { text: 'Próximas contas' }], [{ text: 'Desfazer o último' }, { text: 'Ajuda' }]], resize_keyboard: true, is_persistent: true };
/* o que eu respondo quando a mensagem não é gasto nem pergunta que eu conheço */
const NAO_SEI = ['Essa eu ainda não sei responder. Toque num botão aqui embaixo ou mande:', '• quanto posso gastar hoje', '• quanto tenho na conta', '• quanto gastei', '• próximas contas', '• posso comprar 120', '', 'Para anotar um gasto: mercado 52,30', 'Dinheiro que entrou: recebi pix 50'].join('\n');
const COM_BOTOES = { reply_markup: TECLADO };

export default {
  async fetch(req, envBruto, ctx) {
    const res = await atender(req, envBruto, ctx);
    /* só o próprio Tino (o site e o servidor local) pode chamar daqui de dentro de um navegador */
    const o = req.headers.get('Origin') || '';
    if (ORIGENS.test(o)) { res.headers.set('Access-Control-Allow-Origin', o); res.headers.set('Vary', 'Origin'); }
    return res;
  },
  async scheduled(ev, envBruto, ctx) { const env = comLoja(envBruto); ctx.waitUntil(manha(env).finally(() => env.KV.limpar?.())); },
};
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
      if (u.pathname.startsWith('/app/') && req.method === 'POST') return await doApp(req, env, u.pathname.slice(5));
      if (u.pathname.startsWith('/cofre/') && req.method === 'POST') return await doCofre(req, env, u.pathname.slice(7));
      if (u.pathname.startsWith('/atalho/') && req.method === 'POST') return await doAtalho(req, env, u.pathname.slice(8));
      if (u.pathname.startsWith('/desafio/') && req.method === 'POST') return await doDesafio(req, env, u.pathname.slice(9));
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
  const r = await fetch(`https://api.telegram.org/bot${env.TG}/${metodo}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p) });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) throw new Error(j.description || `Telegram ${r.status}`);
  return j.result;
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
    await env.KV.put('k:' + cod, id, { expirationTtl: 3600 });
    return json({ bot: env.BOT });
  }
  /* o atalho do iPhone: o app diz qual é a chave dele (só o resumo) e quais são as categorias */
  if (rota === 'atalho') {
    if (typeof corpo.apagar === 'string') {
      const a = await ler(env, 'a:' + corpo.apagar);
      if (a?.dono === id) await env.KV.delete('a:' + corpo.apagar);
      return json({ ok: true });
    }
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
    return json({ caixa: x.itens });
  }
  const c = (await ler(env, 'c:' + id)) || { chat: null, avisos: true };
  if (rota === 'sync') {
    if (corpo.fatia && typeof corpo.fatia === 'object') { c.fatia = limparFatia(corpo.fatia); c.em = Date.now(); await gravar(env, 'c:' + id, c); }
    const x = (await ler(env, 'x:' + id)) || { itens: [] }, vistos = new Set(Array.isArray(corpo.vistos) ? corpo.vistos : []);
    if (vistos.size && x.itens.some(i => vistos.has(i.id))) { x.itens = x.itens.filter(i => !vistos.has(i.id)); await gravar(env, 'x:' + id, x); }
    return json({ ligado: !!c.chat, avisos: c.avisos !== false, fatia: !!c.fatia, caixa: x.itens });
  }
  if (rota === 'desligar') {
    if (c.chat) {
      await env.KV.delete('t:' + c.chat);
      await dizer(env, c.chat, 'Pronto, desliguei este chat do seu Tino. Para ligar de novo, é só tocar em "Ligar no Telegram" no app.', { reply_markup: { remove_keyboard: true } }).catch(() => {});
    }
    await env.KV.delete('c:' + id); await env.KV.delete('x:' + id);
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
    if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');   /* 1.500 = mil e quinhentos */
    n = t ? Number(t) : NaN;
  }
  if (!Number.isFinite(n)) return null;
  n = Math.round(n * 100) / 100;
  return n >= 0.01 && n <= 99999.99 ? n : null;
}
const ATALHO_SEM_CHAVE = 'Chave do atalho inválida. Abra o Tino e toque em Instalar atalho de novo.';
const TRINTA_DIAS = 30 * 864e5;
async function doAtalho(req, env, rota) {
  rota = decodeURIComponent(rota).replace(/[^a-z]/gi, '').toLowerCase();   /* endereço colado com crase ou espaço no fim ainda vale */
  /* anotar responde só a frase, em texto puro (até nos erros): o atalho mostra a resposta direto na notificação */
  const json = rota === 'anotar' || rota === 'aviso' ? (o, s) => textoPuro(o.texto || o.erro, s) : (o, s) => jsonPadrao(o.erro && !o.texto ? { ...o, texto: o.erro } : o, s);
  /* colar no iPhone às vezes traz espaço, quebra de linha ou letra maiúscula: vale a chave de 64 letras que estiver no meio */
  /* a chave vem no cabeçalho Authorization ou, mais fácil de montar no iPhone, no campo "chave" do JSON */
  /* o app que manda o aviso do banco (MacroDroid, Atalhos) às vezes manda texto puro ou formulário em vez de JSON */
  const cru = await req.text().catch(() => ''); let corpo = {};
  try { corpo = JSON.parse(cru) || {}; } catch { corpo = /x-www-form-urlencoded/i.test(req.headers.get('Content-Type') || '') && /(^|&)(texto|valor)=/.test(cru) ? Object.fromEntries(new URLSearchParams(cru)) : { texto: cru }; }
  if (typeof corpo !== 'object') corpo = { texto: String(corpo) };
  const achar = t => (String(t || '').toLowerCase().match(/[a-f0-9]{64}/) || [''])[0];
  const id = await idDaChave(achar(req.headers.get('Authorization')) || achar(corpo.chave) || (rota === 'aviso' ? achar(new URL(req.url).searchParams.get('c')) : ''));
  if (!id) {
    /* diz o que chegou (nunca a chave): ajuda quem monta o atalho a achar o erro */
    const cab = req.headers.get('Authorization') || (corpo.chave ? String(corpo.chave) : '');
    const motivo = !cab ? ' (não chegou a chave: nem no cabeçalho Authorization, nem no campo chave)' : ` (chegou o cabeçalho, mas sem a chave inteira: ${(cab.replace(/^\s*bearer:?/i, '').match(/[a-f0-9]/gi) || []).length} de 64 letras e números)`;
    return json({ erro: ATALHO_SEM_CHAVE + motivo }, 401);
  }
  if (passouLimite('atalho', id)) return json({ erro: 'Muitos gastos seguidos. Espere um minutinho.' }, 429);
  const a = await ler(env, 'a:' + id);
  if (!a?.dono) return json({ erro: ATALHO_SEM_CHAVE + ' (a chave chegou inteira, mas não está ligada: copie de novo no Tino)' }, 401);
  if (rota === 'aviso') return json({ ok: true, texto: await receberAviso(env, a, corpo) });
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
    const cat = achada || cats.find(c => c.id === 'outros') || { id: 'outros', nome: 'Outros' };
    const aviso = achada || !pedido ? '' : ` (não achei a categoria "${String(bruto).slice(0, 30)}")`;
    const x = (await ler(env, 'x:' + a.dono)) || { itens: [] }, agora = Date.now();
    x.itens = x.itens.filter(i => !(i.em && agora - i.em > TRINTA_DIAS));
    if (x.itens.length >= MAX_CAIXA) return json({ erro: 'Tem muita coisa esperando. Abra o Tino uma vez para ele buscar, e depois continue anotando.' }, 429);
    const item = { id: 'at' + agora.toString(36) + Math.random().toString(36).slice(2, 6), data: hojeBR(agora), valor, cat: cat.id,
      desc: String(corpo.desc ?? '').trim().slice(0, 80), origem: 'atalho', em: agora };
    x.itens.push(item); await gravar(env, 'x:' + a.dono, x);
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
const curto = id => id.slice(0, 8);
function placarDo(g, meta, membros, eu) {
  const T = trofeus(membros), conta = {};
  for (const t of Object.values(T)) conta[t.membro] = (conta[t.membro] || 0) + 1;
  return {
    id: g, nome: meta.nome, souDono: meta.dono === eu, total: membros.length,
    trofeus: Object.entries(T).slice(-12).map(([mes, t]) => ({ mes, apelido: t.apelido, nota: t.nota, eu: t.membro === eu })),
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
    for (const x of ids) {
      const meta = await ler(env, 'g:' + x);
      if (!meta) { grupos[x] = { erro: 'Esse desafio acabou.', sumiu: true }; continue; }
      const eu = await ler(env, `gm:${x}:${id}`);
      if (!eu) { grupos[x] = { erro: 'Você não está mais neste desafio.', sumiu: true }; continue; }
      if (pts) await gravarMembro(x, { ...eu, ...pts, em: Date.now() });
      await gravar(env, 'g:' + x, meta, { expirationTtl: TTL_GRUPO });   /* grupo ativo não vence */
      grupos[x] = placarDo(x, meta, await membrosDoGrupo(env, x), id);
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
  const corpo = await req.json().catch(() => ({})), k = 'v:' + id, atual = await ler(env, k);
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
  if (rota === 'apagar') { await env.KV.delete(k); return json({ ok: true }); }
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
    orcamento: lista(f.orcamento, 40).map(c => ({ id: String(c.id).slice(0, 30), nome: String(c.nome).slice(0, 40), limite: +c.limite || null })),
    contas: lista(f.contas, 60).map(c => ({ id: String(c.id).slice(0, 30), nome: String(c.nome).slice(0, 40), valor: +c.valor || 0, dia: +c.dia || 1, cat: String(c.cat || 'contas').slice(0, 30), pagas: c.pagas && typeof c.pagas === 'object' ? c.pagas : {} })),
    lancamentos: lista(f.lancamentos, 1500).filter(l => /^\d{4}-\d{2}-\d{2}$/.test(l.data) && +l.valor > 0).map(l => ({ id: String(l.id).slice(0, 40), data: l.data, valor: +l.valor, cat: String(l.cat).slice(0, 30), desc: String(l.desc || '').slice(0, 80), ...(ID_OK.test(l.cartao) ? { cartao: l.cartao } : {}), ...(ID_OK.test(l.compra) && Array.isArray(l.parc) ? { compra: l.compra, parc: [+l.parc[0] || 1, +l.parc[1] || 1] } : {}), ...(l.origem === 'extrato' ? { origem: 'extrato' } : {}) })),
    regrasGasto: f.regrasGasto && typeof f.regrasGasto === 'object' ? f.regrasGasto : {},
    desde: DIA_OK.test(f.desde) ? f.desde : null,
    porMes: Object.fromEntries(Object.entries(f.porMes && typeof f.porMes === 'object' ? f.porMes : {}).filter(([m, g]) => MES_OK.test(m) && g && typeof g === 'object').slice(0, 12).map(([m, g]) => [m, Object.fromEntries(Object.entries(g).slice(0, 40).filter(([, v]) => +v > 0).map(([k, v]) => [k.slice(0, 30), +v]))])),
    desejos: lista(f.desejos, 20).map(d => ({ nome: String(d.nome || '').slice(0, 40), alvo: +d.alvo || 0, guardado: +d.guardado || 0, ...(MES_OK.test(d.ate) ? { ate: d.ate, porMes: +d.porMes || 0 } : {}), ...(DIA_OK.test(d.ini?.em) ? { ini: { em: d.ini.em, tem: +d.ini.tem || 0 } } : {}), ...(['EUR', 'USD'].includes(d.moeda) ? { moeda: d.moeda } : {}) })),
    cartoes: lista(f.cartoes, 12).filter(c => ID_OK.test(c.id) && dia(c.fecha) && dia(c.vence)).map(c => ({ id: c.id, nome: String(c.nome || 'Cartão').slice(0, 30), limite: +c.limite || null, fecha: +c.fecha, vence: +c.vence, ...(c.semDatas === true ? { semDatas: true } : {}), antes: MES_OK.test(c.antes?.mes) && +c.antes.valor > 0 ? { mes: c.antes.mes, valor: +c.antes.valor } : null,
      pagas: Object.fromEntries(Object.entries(c.pagas && typeof c.pagas === 'object' ? c.pagas : {}).filter(([m, p]) => MES_OK.test(m) && DIA_OK.test(p?.em)).slice(-24).map(([m, p]) => [m, { em: p.em, valor: +p.valor || 0 }])) })),
    compras: lista(f.compras, 200).filter(p => ID_OK.test(p.id) && DIA_OK.test(p.data) && +p.valor > 0 && Number.isInteger(p.n) && p.n >= 2 && p.n <= 48).map(p => ({ id: p.id, desc: String(p.desc || 'Compra').slice(0, 60), valor: +p.valor, n: p.n, data: p.data, cat: String(p.cat).slice(0, 30), cartao: ID_OK.test(p.cartao) ? p.cartao : null, ate: Math.min(p.n, Math.max(0, Math.floor(+p.ate) || 0)), ...(+p.parcela > 0 ? { parcela: +p.parcela } : {}) })),
  };
}

/* ---------- os dados de agora: o que o app mandou + o que o bot anotou depois ---------- */
export function dadosDeAgora(c, x, hoje = hojeBR()) {
  const f = c?.fatia || {};
  const D = { perfil: { nome: '' }, guia: null, plano: { aporteMensal: 0 }, caixa: null, orcamento: [], contas: [], lancamentos: [], entradas: [], cartoes: [], compras: [], desejos: [], regrasGasto: {}, ...structuredClone(f) };
  const apagar = new Set((x?.itens || []).filter(i => i.apagar).map(i => i.apagar)), ja = new Set([...D.lancamentos, ...D.compras].map(l => l.id));
  /* plano salvo aqui e ainda não buscado pelo app */
  for (const i of x?.itens || []) if (i.desejo && !apagar.has(i.id)) D.desejos.push({ ...i.desejo });
  for (const i of x?.itens || []) if (!i.apagar && !i.entrada && !i.desejo && !ja.has(i.id) && !apagar.has(i.id)) registrarCompra(D, { id: i.id, data: i.data, valor: i.valor, cat: i.cat, desc: i.desc, n: i.n || 1, cartao: i.cartao || null, origem: 'bot' }, hoje);
  lancarParcelas(D, hoje);   // as parcelas que chegaram no dia, mesmo com o app fechado
  /* "recebi pix 50" anotado aqui e ainda não buscado pelo app: soma no saldo também */
  const jaE = new Set(D.entradas.map(e => e.id));
  for (const i of x?.itens || []) if (i.entrada && !apagar.has(i.id) && !jaE.has(i.id)) { D.entradas.push({ id: i.id, data: i.data, valor: i.valor, ...(i.tipo === 'pessoa' ? { tipo: 'pessoa' } : {}) }); const m = String(i.data).slice(0, 7); if (i.tipo === 'pessoa' && D.pixRecebido?.[m] != null) D.pixRecebido[m] = Math.round((D.pixRecebido[m] + i.valor) * 100) / 100; }
  apagar.forEach(a => { if (D.compras.some(p => p.id === a)) apagarCompra(D, a); });
  D.lancamentos = D.lancamentos.filter(l => !apagar.has(l.id)); D.entradas = D.entradas.filter(e => !apagar.has(e.id));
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
  const id = await env.KV.get('t:' + chat);
  if (!id) return dizer(env, chat, 'Oi! Eu sou o Tino. Para começar, abra o app do Tino, vá em Mais > Atalho e Telegram e toque em "Ligar no Telegram".');
  const c = await ler(env, 'c:' + id);
  if (!c || c.chat !== chat) { await env.KV.delete('t:' + chat); return dizer(env, chat, 'Este chat não está mais ligado a um Tino. Abra o app e toque em "Ligar no Telegram".'); }
  const hoje = hojeBR();
  if (ehFoto(m)) return doFoto(env, chat, id, c, m, hoje);
  if (m.voice) {
    const r = await doAudio(env, chat, id, c, m, hoje); if (!r) return;
    ouvi = `Ouvi: "${r}"\n`; texto = r.replace(/[.!\s]+$/, '');
  }
  /* número falado vira número escrito ("gastei dezoito" é gasto, não a pergunta "gastei?"); quem já escreveu número fica como escreveu */
  if (ouvi || !/\d/.test(texto)) texto = numerosPorExtenso(texto);
  cmd = semAcentoMin(texto);
  const x = (await ler(env, 'x:' + id)) || { itens: [] };
  if (/^\/?ia[.!]?$/.test(cmd)) { if (!env.AI) return dizer(env, chat, NAO_SEI, COM_BOTOES); if (c.ia !== true) return pedirIA(env, chat, m); c.ia = false; await gravar(env, 'c:' + id, c); return dizer(env, chat, 'Combinado: desliguei a IA. Mande "ia" para ligar de novo.'); }
  if (/^\/?fotos?[.!]?$/.test(cmd)) { if (!env.AI) return dizer(env, chat, NAO_SEI, COM_BOTOES); if (c.foto !== true) return pedirFoto(env, chat, m); c.foto = false; await gravar(env, 'c:' + id, c); return dizer(env, chat, 'Combinado: não leio mais foto. Mande "foto" para ligar de novo.'); }
  if (/^\/?(ajuda|help|menu|oi|ola|start)\b/.test(cmd)) return dizer(env, chat, AJUDA, COM_BOTOES);
  /* perguntas: as regras respondem na hora; a IA só entra lá embaixo, se elas não souberem */
  const conversa = pareceConversa(texto) || cmd.split(' ').length <= 6 ? await ler(env, 'q:' + id) : null, D0 = dadosDeAgora(c, x), p0 = entender(texto, D0, hoje, conversa);
  if (p0) return falar(env, chat, id, D0, p0, hoje, ouvi);
  if (/^\/?hoje\b|quanto (ainda )?(posso|da|dá) gastar|posso gastar hoje/.test(cmd)) return dizer(env, chat, textoHoje(dadosDeAgora(c, x), hoje), COM_BOTOES);
  if (/^\/?saldo\b|quanto (eu )?(tenho|tem|sobrou)|tenho na conta|meu saldo|saldo da conta|dinheiro na conta/.test(cmd) && !/\d/.test(cmd)) return dizer(env, chat, textoSaldo(dadosDeAgora(c, x), hoje), COM_BOTOES);
  if (/quanto (eu )?gastei|^\/?gastei\b|^\/?gastos\b/.test(cmd) && !/\d/.test(cmd)) return dizer(env, chat, textoGastei(dadosDeAgora(c, x), hoje), COM_BOTOES);
  if (/^\/?(proximas )?contas\b/.test(cmd)) return dizer(env, chat, textoContas(dadosDeAgora(c, x), hoje), COM_BOTOES);
  if (/^\/?desfazer\b/.test(cmd)) return desfazer(env, chat, id, x, x.ultimo);
  if (/^\/?avisos?\b/.test(cmd)) { c.avisos = c.avisos === false; await gravar(env, 'c:' + id, c); return dizer(env, chat, c.avisos ? 'Combinado: todo dia às 9h eu mando quanto dá para gastar e as contas do dia.' : 'Combinado: parei a mensagem das 9h. Mande "avisos" para ligar de novo.'); }
  if (/^\/?posso( comprar)?\b/.test(cmd)) return dizer(env, chat, textoPosso(dadosDeAgora(c, x), texto, hoje), COM_BOTOES);
  /* pergunta que as regras não conhecem: a IA diz qual é, e a conta continua sendo do Tino */
  if (env.AI && pareceConversa(texto) && cmd.split(' ').length > 1) {
    if (c.ia == null) return pedirIA(env, chat, m);
    if (c.ia && await podeIA(env, id, 'pergunta', hoje)) {
      const p = await qualPergunta(env, texto, D0, hoje).catch(e => { console.log('IA (pergunta)', e?.message); return null; });
      if (p) return falar(env, chat, id, D0, p, hoje, ouvi, texto);
    }
    return dizer(env, chat, ouvi + NAO_SEI, COM_BOTOES);
  }
  /* "tênis 300 em 6x": o 6 é parcela, não outro gasto */
  if (env.AI && fraseSolta(lerCartao(texto, D0.cartoes).texto)) {
    if (c.ia == null) return pedirIA(env, chat, m);
    if (c.ia) {
      const D = dadosDeAgora(c, x), L = await podeIA(env, id, 'frase', hoje) ? await separar(env, texto, hoje, D.orcamento.length ? D.orcamento : SO_OUTROS, D.regrasGasto).catch(e => { console.log('IA (frase)', e?.message); return null; }) : null;
      if (L?.length) return guardar(env, chat, id, c, L, hoje, ouvi);
      if (L) return dizer(env, chat, ouvi + NAO_SEI, COM_BOTOES);
      /* a IA falhou: com um número só, a regra de sempre resolve; com vários, melhor perguntar do que errar */
      if (numerosDo(texto).length > 1) return dizer(env, chat, ouvi + 'Não consegui separar esses gastos agora. Mande um por mensagem, assim: lanche 18', COM_BOTOES);
    }
  }
  return anotar(env, chat, id, c, x, texto, hoje, ouvi);
}

/* ---------- áudio e frases soltas (IA, só para quem deixou) ---------- */
const SO_OUTROS = [{ id: 'outros', nome: 'Outros' }];
/* por pessoa e por dia, para uma pessoa só não gastar a cota grátis de todo mundo */
export const COTA_IA = { audio: 20, frase: 40, pergunta: 30, foto: 15 };
async function podeIA(env, id, tipo, hoje) {
  const k = `ia:${id}:${hoje}`, u = (await ler(env, k)) || {};
  if ((u[tipo] || 0) >= COTA_IA[tipo]) return false;
  u[tipo] = (u[tipo] || 0) + 1; await gravar(env, k, u, { expirationTtl: 2 * 86400 }); return true;
}
/* o pedido responde à mensagem da pessoa: quando ela toca em "Pode usar", o Telegram manda a mensagem junto e eu anoto na hora */
const pedirIA = (env, chat, m) => dizer(env, chat, 'Para entender áudio, perguntas soltas e frases com vários gastos, a gente usa uma IA da Cloudflare, a empresa que hospeda o Tino.\n\nEla recebe só essa mensagem e os nomes das suas categorias. A gente não guarda o áudio, e a Cloudflare não usa nada disso para treinar IA.\n\nPode usar?', {
  ...(m.message_id ? { reply_parameters: { message_id: m.message_id, allow_sending_without_reply: true } } : {}),
  reply_markup: { inline_keyboard: [[{ text: 'Pode usar', callback_data: 'ia:sim' }, { text: 'Agora não', callback_data: 'ia:nao' }]] } });
/* devolve o que a pessoa falou, ou null se já respondeu */
async function doAudio(env, chat, id, c, m, hoje) {
  const diz = t => dizer(env, chat, t, COM_BOTOES).then(() => null);
  if (!env.AI) return diz('Ainda não entendo áudio. Mande escrito, assim: lanche 18');
  if (c.ia == null) return pedirIA(env, chat, m).then(() => null);
  if (!c.ia) return diz('Para eu entender áudio, mande "ia" e ligue a IA. Ou escreva assim: lanche 18');
  if (!(m.voice.duration <= MAX_SEGUNDOS) || m.voice.file_size > 2e6) return diz('Esse áudio ficou longo. Mande um de até 1 minuto.');
  if (!await podeIA(env, id, 'audio', hoje)) return diz(`Hoje já foram ${COTA_IA.audio} áudios, que é o máximo por dia. Amanhã volta. Escrito continua valendo: lanche 18`);
  try {
    const a = await tg(env, 'getFile', { file_id: m.voice.file_id }), r = await fetch(`https://api.telegram.org/file/bot${env.TG}/${a.file_path}`);
    if (!r.ok) throw new Error('arquivo ' + r.status);
    const t = (await ouvir(env, await r.arrayBuffer())).slice(0, MAX_TEXTO);
    return t || diz('Não ouvi nada nesse áudio. Tente de novo, mais perto do microfone.');
  } catch (e) { console.log('IA (áudio)', e?.message); return diz('Não consegui ouvir agora. Mande escrito, assim: lanche 18'); }
}

/* responde a pergunta e lembra dela por 15 minutos, para "e mês passado?" e para o valor que faltou */
async function falar(env, chat, id, D, p, hoje, ouvi = '', texto = '') {
  const pronta = { contas: () => textoContas(D, hoje), saldo: () => textoSaldo(D, hoje), hoje: () => textoHoje(D, hoje), posso: () => textoPosso(D, 'posso ' + texto.replace(/\?/g, ' '), hoje) }[p.q];
  const r = pronta ? { texto: pronta() } : responder(D, p, hoje); if (!r) return dizer(env, chat, ouvi + NAO_SEI, COM_BOTOES);
  if (!pronta) await gravar(env, 'q:' + id, r.espera || p, { expirationTtl: 900 });
  if (r.plano) {
    await gravar(env, 'pl:' + id, r.plano, { expirationTtl: 86400 });
    return dizer(env, chat, ouvi + r.texto, { reply_markup: { inline_keyboard: r.plano.opcoes.map((o, i) => [{ text: `Salvar: até ${P.mesTxt(o.ate, hoje)}, ${reais(o.porMes).slice(0, -3)}/mês`, callback_data: `plano:${i}` }]) } });
  }
  return dizer(env, chat, ouvi + r.texto, COM_BOTOES);
}

/* ---------- foto da notinha ou do comprovante ---------- */
const ehFoto = m => Array.isArray(m.photo) && m.photo.length > 0 || /^image\/(jpeg|png|webp)$/.test(m.document?.mime_type || '');
const MAX_FOTO = 3e6;
const pedirFoto = (env, chat, m) => dizer(env, chat, 'Para ler a foto, a gente usa uma IA da Cloudflare, a empresa que hospeda o Tino.\n\nEla recebe a foto inteira, com tudo o que aparecer nela, como nome e CPF. A gente não guarda a foto, e a Cloudflare não usa nada disso para treinar IA. Se preferir, corte a foto ou cubra o que não quiser mostrar.\n\nPode usar?', {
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
  let r; try {
    const a = await tg(env, 'getFile', { file_id: f.file_id }), b = await fetch(`https://api.telegram.org/file/bot${env.TG}/${a.file_path}`); if (!b.ok) throw new Error('arquivo ' + b.status);
    r = await verFoto(env, await b.arrayBuffer(), m.document?.mime_type || 'image/jpeg', hoje, cats, D.regrasGasto, leg);
  } catch (e) { console.log('IA (foto)', e?.message); return diz('Não consegui ler a foto agora. Mande escrito, assim: mercado 52,30'); }
  if (!r) return diz('Não achei o valor total nessa foto. Tente de novo mais de perto e com luz, ou mande escrito: mercado 52,30');
  return guardar(env, chat, id, c, [r], hoje, 'Li na foto. Confira o valor.\n');
}

async function ligar(env, chat, cod) {
  const id = /^[A-Za-z0-9_-]{16,40}$/.test(cod) ? await env.KV.get('k:' + cod) : null;
  if (!id) return dizer(env, chat, 'Esse link de ligar já venceu (ele vale 1 hora). Abra o Tino e toque de novo em "Ligar no Telegram".');
  const c = (await ler(env, 'c:' + id)) || { avisos: true };
  if (c.chat && c.chat !== chat) await env.KV.delete('t:' + c.chat);
  const antigo = await env.KV.get('t:' + chat);
  if (antigo && antigo !== id) { const a = await ler(env, 'c:' + antigo); if (a) { a.chat = null; await gravar(env, 'c:' + antigo, a); } }
  c.chat = chat; await gravar(env, 'c:' + id, c); await env.KV.put('t:' + chat, id); await env.KV.delete('k:' + cod);
  const nome = c.fatia?.perfil?.nome;
  return dizer(env, chat, `Pronto${nome ? `, ${nome}` : ''}! Agora eu sou o seu Tino aqui no Telegram.\n\n${AJUDA}`, { reply_markup: TECLADO });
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
async function desfazer(env, chat, id, x, alvo, msg = null) {
  if (!alvo) return dizer(env, chat, 'Não tem nada recente para desfazer.');
  const L = alvosDe(alvo); let fez = 0;
  L.forEach((a, n) => {
    const i = x.itens.findIndex(v => v.id === a && !v.apagar);
    if (i >= 0) { x.itens.splice(i, 1); fez++; }
    else if (!x.itens.some(v => v.apagar === a)) { x.itens.push({ id: 'tgx' + Date.now().toString(36) + (n || ''), apagar: a }); fez++; }
  });
  if (!fez) return dizer(env, chat, 'Esse já foi desfeito.');
  if (x.ultimo === alvo) x.ultimo = null;
  await gravar(env, 'x:' + id, x);
  if (msg) await tg(env, 'editMessageText', { chat_id: chat, message_id: msg.message_id, text: (msg.text || '') + '\n\nDesfeito.' }).catch(() => {});
  else return dizer(env, chat, L.length > 1 ? `Desfeito: apaguei os ${L.length} últimos que eu tinha anotado.` : 'Desfeito: apaguei o último que eu tinha anotado.');
}

async function botao(env, q) {
  const chat = q.message?.chat?.id, id = chat && await env.KV.get('t:' + chat);
  await tg(env, 'answerCallbackQuery', { callback_query_id: q.id }).catch(() => {});
  if (!id) return;
  const [acao, alvo] = String(q.data || '').split(':');
  if (acao === 'desfazer') { const x = (await ler(env, 'x:' + id)) || { itens: [] }; return desfazer(env, chat, id, x, alvo, q.message); }
  if (acao === 'plano') {
    const pl = await ler(env, 'pl:' + id), o = pl?.opcoes?.[+alvo], hoje = hojeBR();
    if (!o) return dizer(env, chat, 'Esse plano já venceu. Me peça de novo, por exemplo: quero ir para a Itália em julho', COM_BOTOES);
    const x = (await ler(env, 'x:' + id)) || { itens: [] }; if (x.itens.length >= MAX_CAIXA) return dizer(env, chat, 'Tenho muita coisa guardada esperando o app. Abra o Tino uma vez para ele buscar, e depois salve o plano.');
    const it = { id: 'pl' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), desejo: { nome: pl.nome, alvo: pl.alvo, guardado: pl.tem || 0, ate: o.ate, porMes: o.porMes, ini: { em: hoje, tem: pl.tem || 0 }, ic: pl.ic, ...(pl.moeda ? { moeda: pl.moeda } : {}) }, em: Date.now() };
    x.itens.push(it); x.ultimo = it.id; await gravar(env, 'x:' + id, x); await env.KV.delete('pl:' + id);
    await tg(env, 'editMessageText', { chat_id: chat, message_id: q.message.message_id, text: `${q.message.text || pl.nome}\n\nSalvo: ${pl.nome}, até ${P.mesTxt(o.ate, hoje)}, ${reais(o.porMes).slice(0, -3)} por mês. Toda segunda eu digo quanto separar na semana.${pl.moeda ? ` Também fico de olho no ${NOME_MOEDA[pl.moeda]} e aviso quando ele cair.` : ''}` }).catch(() => {});
    return;
  }
  if (acao === 'foto') {
    const c = await ler(env, 'c:' + id); if (!c || c.chat !== chat) return;
    c.foto = alvo === 'sim'; await gravar(env, 'c:' + id, c);
    await tg(env, 'editMessageText', { chat_id: chat, message_id: q.message.message_id, text: c.foto ? 'Combinado. Pode mandar a foto da notinha ou do comprovante. Para desligar, mande "foto".' : 'Tudo bem, não leio foto. Se mudar de ideia, mande "foto".' }).catch(() => {});
    const dela = q.message.reply_to_message; if (c.foto && dela && ehFoto(dela)) return tratar(env, { message: { ...dela, chat: { id: chat, type: 'private' } } });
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
  if (!s) return 'Ainda não sei o seu saldo. No app, toque em Mais > Contas e saldo e anote quanto tem na conta. Daí eu vou tirando o que você gasta e somando o que entra.';
  const l = [`Na conta: uns ${reais(s.valor)}.`, s.em === hoje ? 'É o saldo que você anotou hoje.' : `É o saldo que você anotou em ${dm(s.em)}, menos o que gastou e mais o que entrou desde então.`];
  if (s.velho) return [...l, 'Esse saldo já está antigo. Atualize no app, em Mais > Contas e saldo, para eu acertar a conta.'].join('\n');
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
  return contasDoMes(D, hoje.slice(0, 7), hoje).filter(x => !x.paga && x.n >= 0 && x.n < dias && x.valor > 0).map(x => ({ ...x.c, valor: x.valor, d: +x.data.slice(8) }));
}
export function textoContas(D, hoje) {
  if (!D.contas.length && !D.cartoes?.length && !D.compras?.length) return 'Você ainda não tem contas cadastradas. No app, em Gastos > Contas, dá para pôr aluguel, luz, celular...';
  const L = vencendo(D, hoje, 15), d0 = +hoje.slice(8);
  if (!L.length) return 'Nenhuma conta para pagar nos próximos 15 dias. Tudo em dia!';
  return 'Próximas contas:\n' + L.map(c => `• ${c.nome}: ${reais(c.valor)} ${c.d === d0 ? 'vence hoje' : c.d === d0 + 1 ? 'vence amanhã' : `dia ${c.d}`}`).join('\n');
}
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
  if (!L.length) return 'Nada para anotar nesse aviso.';
  const banco = semAcentoMin(v != null ? corpo.cartao : texto).slice(0, v != null ? 40 : 2000), qual = (v != null ? banco : (banco.match(BANCOS_AVISO) || [''])[0]).trim();
  const x = (await ler(env, 'x:' + a.dono)) || { itens: [] }; x.itens = x.itens.filter(i => !(i.em && agora - i.em > TRINTA_DIAS));
  /* a mesma compra avisa duas vezes (SMS, notificação e carteira): mesmo valor em 2 minutos é uma só */
  x.vistos = (x.vistos || []).filter(k => agora - k.em < 2 * 60e3); const novos = [];
  for (const i of L) {
    const k = `${i.tipo}${i.valor}`; if (x.vistos.some(z => z.k === k)) continue;
    if (x.itens.length >= MAX_CAIXA) return 'Tem muita coisa esperando. Abra o Tino uma vez para ele buscar.';
    x.vistos.push({ k, em: agora });
    const item = { id: 'av' + agora.toString(36) + Math.random().toString(36).slice(2, 6), data: i.data, valor: i.valor, desc: i.desc.slice(0, 80), origem: 'aviso', em: agora,
      ...(i.tipo === 'entrou' ? { entrada: true, ...(i.pessoa ? { tipo: 'pessoa', pessoa: i.pessoa } : {}) } : { cat: i.cat, ...(i.pessoa ? { pessoa: i.pessoa } : {}), ...(i.credito ? { credito: true } : {}), ...(qual && (i.credito || v != null) ? { banco: qual } : {}) }) };
    x.itens.push(item); novos.push(item);
  }
  if (!novos.length) return 'Esse eu já tinha anotado.';
  x.ultimo = novos.at(-1).id; await gravar(env, 'x:' + a.dono, x);
  const linha = i => i.entrada ? `Entrou ${reais(i.valor)}${i.pessoa ? ` de ${i.pessoa}` : ''}` : `${reais(i.valor)} em ${i.desc} (${cats.find(k => k.id === i.cat)?.nome || 'Outros'})`;
  /* com o Telegram ligado, a pessoa vê o que entrou e desfaz com um toque */
  if (c?.chat && c.avisos !== false) for (const i of novos) await dizer(env, c.chat, `Anotei sozinho: ${linha(i)}.`, { disable_notification: true, reply_markup: { inline_keyboard: [[{ text: 'Desfazer', callback_data: 'desfazer:' + i.id }]] } }).catch(() => {});
  return `Anotado: ${novos.map(linha).join('; ')}`;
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
      const chat = +k.name.slice(2), id = await env.KV.get(k.name), c = id && await ler(env, 'c:' + id);
      if (!c || c.avisos === false || c.chat !== chat || !c.fatia) continue;
      const D = dadosDeAgora(c, await ler(env, 'x:' + id)), partes = [textoManha(D, hoje), segunda ? semanaDosPlanos(D, hoje) : null];
      /* fora da segunda, a queda do euro ou do dólar é avisada no máximo uma vez a cada 10 dias */
      if (D.desejos.some(d => d.moeda && !d.comprado) && (segunda || !(await env.KV.get('cb:' + id)))) {
        L ||= await cotacoes(env, hoje); const m = textoCambio(D, L, segunda); if (m) { partes.push(m); if (/menor valor/.test(m)) await env.KV.put('cb:' + id, hoje, { expirationTtl: 10 * 86400 }); }
      }
      const t = partes.filter(Boolean).join('\n\n');
      if (t) await dizer(env, chat, t).catch(() => {});
    }
    cursor = r.list_complete ? null : r.cursor;
  } while (cursor);
}
