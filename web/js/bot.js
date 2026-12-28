/* O Tino no Telegram, do lado do app.
   - A "conta" no bot é uma chave aleatória guardada só neste navegador (fora dos dados, para não ir em backup nem em exportação).
   - Ligar: o app cria um código, avisa o bot e abre t.me/<bot>?start=<código>. Um toque e pronto.
   - Sincronizar: o app manda a fatia dos dados que o bot precisa e busca o que foi anotado pelo Telegram.
   O endereço do bot fica em nuvem.json (gravado por nuvem/instalar.py). Sem ele, o recurso aparece como "em breve". */
import { mesDe, addMes, hojeISO } from './calculos.js';
import { faltaPagar, lancarParcelas, registrarCompra, apagarCompra } from './cartoes.js';
import { rendaDoMes } from './vida.js';
import { guardadoMes } from './dia.js';
import { gastoTipico, pixPessoas, comLimites, metaGuardar, separarPix, somaPorCategoria, reconhecer, catDoTexto, limpo } from './gastos.js';
import { quemPagou } from './automatico.js';
import { comPessoas } from './estado.js';
import { bancoDe } from './bandeiras.js';
import { abertos, partilhaDoMes } from './amigos.js';
import { abertas } from './dividas.js';
import { baixar, aplicar } from './acoes.js';
import { ofensiva, notaDoMes } from './ofensiva.js';

const CHAVE_BOT = 'tino-app:bot';

/* outras partes do app põem aqui o que o bot também precisa saber (dois.js: os dias das contas da casa) */
export const daCasa = { dias: () => [] };

/* ---------- partes puras (testadas em testes/bot-app.test.mjs) ---------- */
/* só o que o bot usa: limites, contas, renda e os gastos do mês passado para cá (a semana do Hoje pode pegar o mês anterior) */
export function fatiaParaBot(D, hoje, guardado = null) {
  const casaDias = D.dois ? daCasa.dias(hoje) : [];
  /* com cartão, a fatura que vence agora pode ter compra de dois meses atrás */
  const temCartao = D.cartoes?.length > 0, desde = `${addMes(mesDe(hoje), temCartao ? -2 : -1)}-01`, primeiro = D.lancamentos[0]?.data, porMes = {};
  /* dos meses mais antigos vai só o total de cada categoria, para responder "quanto gastei em agosto?" */
  for (let i = 1; i <= 12; i++) { const m = addMes(mesDe(desde), -i); if (primeiro && m >= mesDe(primeiro)) { const g = somaPorCategoria(D, m); if (Object.keys(g).length) porMes[m] = g; } }
  return {
    perfil: { nome: D.perfil?.nome || '' },
    guia: D.guia ? { renda: rendaDoMes(D) ?? null, fixas: D.guia.fixas ?? null } : null,
    plano: { aporteMensal: metaGuardar(D, mesDe(hoje)), diaAporte: D.plano?.diaAporte || null },
    caixa: D.caixa ? { valor: D.caixa.valor, em: D.caixa.em, ja: (D.caixa.ja || []).slice(0, 100) } : null,
    /* o que entrou depois do saldo, para o bot somar: só valor e dia */
    entradas: D.caixa ? (D.entradas || []).filter(e => e.origem !== 'extrato' && e.data >= D.caixa.em).slice(-60).map(e => ({ id: e.id, data: e.data, valor: e.valor, ...(e.tipo === 'pessoa' ? { tipo: 'pessoa' } : {}) })) : [],
    /* o total de Pix recebidos de pessoas no mês: o bot faz a mesma conta do app (só a diferença é gasto) */
    pixRecebido: { [mesDe(hoje)]: pixPessoas(D, mesDe(hoje)).recebeu },
    guardadoMes: { [mesDe(hoje)]: guardadoMes(D, mesDe(hoje)) },
    ...(D.planoGastos?.fixos ? { planoGastos: { fixos: D.planoGastos.fixos } } : {}),   // valor fechado não entra no "por dia"
    orcamento: comLimites(D, mesDe(hoje)).map(c => ({ id: c.id, nome: c.nome, limite: c.limite ?? null })),
    contas: D.contas.map(c => ({ id: c.id, nome: c.nome, valor: c.valor, dia: c.dia, cat: c.cat, pagas: c.pagas || {}, ...(c.uma ? { uma: c.uma, codigo: c.codigo } : c.boleto ? { boleto: c.boleto } : {}) })),
    desde, ...(Object.keys(porMes).length ? { porMes } : {}),
    ...(D.desejos?.some(d => !d.comprado) ? { desejos: D.desejos.filter(d => !d.comprado).slice(-20).map(d => ({ nome: d.nome, alvo: d.alvo, guardado: d.guardado, ...(d.ate ? { ate: d.ate, porMes: d.porMes || 0 } : {}), ...(d.ini ? { ini: d.ini } : {}), ...(d.moeda ? { moeda: d.moeda } : {}) })) } : {}),
    ...tipicoParaBot(D, hoje),
    ...(casaDias.length ? { casa: casaDias } : {}),
    ...(guardado ? { geral: geralParaBot(D, hoje, guardado), ...(guardado.alvoReserva > 0 ? { reserva: { tem: guardado.reserva, alvo: guardado.alvoReserva } } : {}) } : {}),
    ...(temCartao ? { cartoes: D.cartoes } : {}),
    ...(D.compras?.length ? { compras: D.compras.filter(p => faltaPagar(p) > 0 || D.lancamentos.some(l => l.compra === p.id && l.data >= desde)) } : {}),
    ...(guardado ? { racha: (D.racha || []).filter(r => !r.pago).slice(-80) } : {}),
    lancamentos: D.lancamentos.filter(l => l.data >= desde).map(l => ({ id: l.id, data: l.data, valor: l.valor, cat: l.cat, desc: l.desc, ...(l.cartao ? { cartao: l.cartao } : {}), ...(l.compra ? { compra: l.compra, parc: l.parc } : {}), ...(l.origem === 'extrato' ? { origem: 'extrato' } : {}) })),
    regrasGasto: D.regrasGasto || {},
  };
}
/* para o bot saber como anda tudo. guardado = { total, reserva, alvoReserva }, que só o app calcula. Vai só para quem ligou o WhatsApp */
function geralParaBot(D, hoje, G) {
  const mes = mesDe(hoje), A = abertos(D.racha || []), n = notaDoMes(D, mes, hoje), q = L => L.slice(0, 20).map(p => ({ pessoa: p.pessoa, total: p.total }));
  return { total: G.total || 0, reserva: { tem: G.reserva || 0, alvo: G.alvoReserva || 0 }, ...(n ? { nota: { n: n.nota, faixa: n.faixa?.nome || '' } } : {}), fogo: ofensiva(D, hoje).dias,
    dividas: abertas(D.dividas || []).slice(0, 20).map(d => ({ nome: d.nome, saldo: d.saldo, parcela: d.parcela || 0 })), meDevem: q(A.meDevem), devo: q(A.devo),
    partilhas: (D.partilhas || []).slice(0, 20).map(p => { const m = partilhaDoMes(p, mes); return { nome: p.nome, falta: m.aReceber, quem: m.faltam }; }).filter(p => p.falta > 0) };
}
/* para o bot montar um plano: quanto a pessoa gasta por mês e em que dá para mexer */
function tipicoParaBot(D, hoje) {
  const T = gastoTipico({ ...D, meses: D.meses || [] }, hoje); if (!T) return {};
  return { tipico: { total: Math.round(T.itens.reduce((t, i) => t + i.valor, 0)), ajusta: T.itens.filter(i => i.grupo === 'ajustavel' && i.id !== 'outros' && i.valor > 0).map(i => ({ nome: i.nome, v: Math.round(i.valor) })) } };
}
/* junta o que veio do Telegram. Devolve os ids que o app já tem (para o bot apagar da caixa) e se algo mudou */
export function mesclarCaixa(D, itens) {
  const tem = new Set([...D.lancamentos, ...(D.compras || [])].map(l => l.id)), vistos = [], cats = new Set(D.orcamento.map(c => c.id));
  let novos = 0, apagados = 0, atalho = 0, avisos = 0, mudancas = 0; const limites = (itens || []).some(i => i?.acao?.t === 'limite') ? structuredClone(D.orcamento) : null;
  for (const i of itens || []) {
    if (typeof i?.id !== 'string') continue;
    vistos.push(i.id);
    /* "paguei a luz", "guardei 50": o bot mudou algo. Os ids vêm em ordem, então o que já foi feito não se repete */
    if (i.acao) { D.vistos ||= {}; if (!(i.id > (D.vistos.acao || ''))) continue; if (aplicar(D, i, hojeISO())) mudancas++; D.vistos.acao = i.id.slice(0, 20); continue; }
    if (i.apagar) { const n = D.lancamentos.length + (D.entradas || []).length + (D.desejos || []).length; if (/^pl/.test(i.apagar)) D.desejos = (D.desejos || []).filter(d => d.id !== i.apagar); if (D.compras?.some(p => p.id === i.apagar)) apagarCompra(D, i.apagar); D.lancamentos = D.lancamentos.filter(l => l.id !== i.apagar); separarPix(D, i.apagar); D.entradas = (D.entradas || []).filter(e => e.id !== i.apagar); D.entradas.forEach(e => { if (e.de === i.apagar) delete e.de; }); apagados += n - D.lancamentos.length - D.entradas.length - (D.desejos || []).length; continue; }
    /* "quero ir para a Itália" no Telegram: vira um desejo com data */
    if (i.desejo) {
      const d = i.desejo, ds = D.desejos ||= [], ok = typeof d.nome === 'string' && d.nome.trim() && +d.alvo > 0 && /^\d{4}-(0[1-9]|1[0-2])$/.test(d.ate);
      const igual = ok && ds.find(k => !k.comprado && limpo(k.nome) === limpo(d.nome));
      if (ok && !ds.some(k => k.id === i.id) && (igual || ds.length < 40)) {
        const novo = { alvo: +d.alvo, ate: d.ate, porMes: +d.porMes || 0, ini: { em: hojeISO(), tem: igual?.guardado || +d.guardado || 0 }, ...(['EUR', 'USD'].includes(d.moeda) ? { moeda: d.moeda } : {}) };
        if (igual) Object.assign(igual, novo); else ds.push({ id: i.id, nome: d.nome.trim().slice(0, 40), guardado: +d.guardado || 0, criado: hojeISO(), comprado: null, ic: d.ic === 'aviao' ? 'aviao' : 'coracao', cor: d.ic === 'aviao' ? 'azul' : 'roxo', ...novo });
        novos++;
      }
      continue;
    }
    if (i.origem === 'aviso' && !tem.has(i.id) && +i.valor > 0 && /^\d{4}-\d{2}-\d{2}$/.test(i.data)) { if (porAviso(D, i)) { novos++; avisos++; } tem.add(i.id); continue; }
    if (tem.has(i.id) || !(+i.valor > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(i.data)) continue;
    /* "recebi 13º 1500" no Telegram: dinheiro que entrou */
    if (i.entrada) { if (!(D.entradas || []).some(e => e.id === i.id)) { D.entradas = [...(D.entradas || []), { id: i.id, data: i.data, valor: Math.round(+i.valor * 100) / 100, desc: String(i.desc || '').slice(0, 60), ...(['decimo', 'ferias', 'comissao', 'bonus', 'outro', 'pessoa'].includes(i.tipo) ? { tipo: i.tipo } : {}) }].sort((a, b) => a.data.localeCompare(b.data)).slice(-3000); novos++; } tem.add(i.id); continue; }
    /* "tênis 300 em 6x" no Telegram: vira uma compra parcelada */
    const cartao = D.cartoes?.some(c => c.id === i.cartao) ? i.cartao : null;
    if (Number.isInteger(i.n) && i.n >= 2 && i.n <= 48 && /^[\w-]{1,34}$/.test(i.id)) { registrarCompra(D, { id: i.id, desc: String(i.desc || '').slice(0, 60), valor: Math.round(+i.valor * 100) / 100, n: i.n, data: i.data, cat: cats.has(i.cat) ? i.cat : 'outros', cartao }, hojeISO()); tem.add(i.id); novos++; continue; }
    D.lancamentos.push({ ...(cartao ? { cartao } : {}), id: i.id, data: i.data, valor: Math.round(+i.valor * 100) / 100, cat: i.origem === 'atalho' ? catDoTexto(i.cat, i.desc, D.orcamento, D.regrasGasto) : cats.has(i.cat) ? i.cat : 'outros', desc: String(i.desc || '').slice(0, 80), origem: i.origem === 'atalho' ? 'atalho' : 'bot' });
    tem.add(i.id); novos++; if (i.origem === 'atalho') atalho++;
  }
  if (novos) D.lancamentos.sort((a, b) => a.data.localeCompare(b.data));
  return { vistos, novos, apagados, atalho, avisos, mudancas, limites };
}
/* um aviso do banco que chegou sozinho. O que já foi anotado de outro jeito no mesmo dia, com o mesmo valor, não entra de novo */
function porAviso(D, i) {
  const valor = Math.round(+i.valor * 100) / 100, desc = String(i.desc || '').slice(0, 80), igual = v => Math.abs(v - valor) < .005;
  if (i.entrada) {
    if ((D.entradas || []).some(e => e.id === i.id || (igual(e.valor) && e.data === i.data && !/^av/.test(e.id)))) return false;
    const p = quemPagou(D.racha || [], { tipo: 'entrou', valor, pessoa: i.pessoa }); if (p) D.racha.forEach(r => { if (p.ids.includes(r.id)) baixar(r, Math.min(r.valor, p.ids.length > 1 ? r.valor : p.valor), i.data); });
    D.entradas = [...(D.entradas || []), { id: i.id, data: i.data, valor, desc: desc.slice(0, 60), ...(i.tipo === 'pessoa' ? { tipo: 'pessoa' } : {}) }].sort((a, b) => a.data.localeCompare(b.data)).slice(-3000); return true;
  }
  if (D.lancamentos.some(l => l.origem !== 'aviso' && l.data === i.data && igual(l.bruto ?? l.valor))) return false;
  /* a categoria é decidida aqui, com o que a pessoa já ensinou */
  const r = reconhecer(desc.replace(/^Pix para /, ''), D.orcamento, D.regrasGasto, { pessoa: !!i.pessoa }); if (r.cat === 'pessoas') comPessoas(D.orcamento);
  const cartao = cartaoDoAviso(D.cartoes || [], i);
  D.lancamentos.push({ id: i.id, data: i.data, valor, cat: D.orcamento.some(c => c.id === r.cat) ? r.cat : 'outros', desc, origem: 'aviso', ...(cartao ? { cartao } : {}) }); return true;
}
/* o nome do banco diz qual cartão é. Compra no crédito com um cartão só cadastrado é nele */
export function cartaoDoAviso(cartoes, i) {
  const b = limpo(i.banco || ''), c = b.length > 1 && cartoes.find(k => { const n = limpo(k.nome); return (k.banco && k.banco === bancoDe(b)) || n.length > 1 && (` ${b} `.includes(` ${n} `) || ` ${n} `.includes(` ${b} `)); });
  return c ? c.id : i.credito && !b && cartoes.length === 1 ? cartoes[0].id : null;
}

/* ---------- o estado do bot neste navegador ---------- */
export const estadoBot = () => { try { return JSON.parse(localStorage.getItem(CHAVE_BOT)) || {}; } catch { return {}; } };
const gravarBot = b => localStorage.setItem(CHAVE_BOT, JSON.stringify(b));
const aleatorio = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
let NUVEM;
const resumo = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return h.toString(36) + t.length; };
export async function nuvem() {
  if (NUVEM !== undefined) return NUVEM;
  try { const r = await fetch('nuvem.json', { cache: 'no-store' }); const j = r.ok ? await r.json() : null; NUVEM = j?.url && (j?.bot || j?.zap) ? j : null; } catch { NUVEM = null; }
  return NUVEM;
}
async function pedir(rota, corpo) {
  const n = await nuvem(), b = estadoBot(); if (!n || !b.chave) throw new Error('sem bot');
  const r = await fetch(`${n.url}/app/${rota}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + b.chave }, body: JSON.stringify({ ...corpo, v: 2 }), keepalive: true });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || 'O bot não respondeu.');
  return j;
}
/* o que a pessoa não quer saber de amigos e do desafio. Sem lista, só pergunta */
export const avisosBot = async nao => (await pedir('avisos', nao ? { nao } : {})).nao || [];
/* o link de ligar: criado antes do toque, para o navegador abrir o Telegram sem bloquear */
export function prepararLigar(n) {
  const b = estadoBot();
  if (!b.chave) b.chave = aleatorio(32);
  if (!b.codigo || Date.now() - (b.codigoEm || 0) > 50 * 60e3) { b.codigo = aleatorio(12); b.codigoEm = Date.now(); }
  gravarBot(b);
  return n.zap ? `https://wa.me/${n.zap}?text=${encodeURIComponent('Ligar meu Tino ' + b.codigo)}` : `https://t.me/${n.bot}?start=${b.codigo}`;
}
/* onde o bot está: no WhatsApp quando o número já existe (nuvem.json), senão no Telegram */
export const canal = n => n?.zap ? 'WhatsApp' : 'Telegram';
export const abrirBot = n => n.zap ? `https://wa.me/${n.zap}` : `https://t.me/${n.bot}`;
export async function ligar(D, hoje, guardado, salvar) {
  const b = estadoBot();
  await pedir('ligar', { codigo: b.codigo });
  b.pedido = Date.now(); gravarBot(b);
  b.canal = canal(await nuvem()); gravarBot(b);
  return sincronizar(D, hoje, guardado, salvar);
}
/* devolve { ligado, novos, apagados } ou null quando não há bot */
export async function sincronizar(D, hoje, guardado = null, salvar = () => {}) {
  /* só depois do toque em "Ligar no Telegram": abrir a tela cria a chave (para o link ficar pronto), mas não manda nada */
  const b = estadoBot(); if (!b.chave || !(b.ligado || b.pedido) || !(await nuvem())) return null;
  /* o KV grátis aceita poucas gravações por dia: a fatia só vai quando mudou */
  const fatia = JSON.stringify(fatiaParaBot(D, hoje, b.canal === 'WhatsApp' ? guardado : null)), marca = resumo(fatia), mandar = marca !== b.enviado;
  let r = await pedir('sync', mandar ? { fatia: JSON.parse(fatia) } : {});
  if (!mandar && r.fatia === false) r = await pedir('sync', { fatia: JSON.parse(fatia) });  /* o bot perdeu a fatia: manda de novo */
  { const e = estadoBot(); e.enviado = marca; gravarBot(e); }
  const r0 = r.caixa, m = mesclarCaixa(D, r.caixa);
  if (m.vistos.length) salvar(m);   // guarda antes de avisar o bot: fechar o app no meio não perde nada
  if (m.vistos.length) {
    /* junto, os dados já com o que o bot fez: senão ele esquece até a próxima vez */
    const nova = JSON.stringify(fatiaParaBot(D, hoje, b.canal === 'WhatsApp' ? guardado : null)); r = await pedir('sync', { vistos: m.vistos, fatia: JSON.parse(nova) }); const e = estadoBot(); e.enviado = resumo(nova); gravarBot(e);
  }
  const n = estadoBot(); n.ligado = !!r.ligado; n.avisos = r.avisos !== false; n.em = Date.now(); if (r.ligado) { delete n.codigo; delete n.pedido; } gravarBot(n);
  return { ligado: n.ligado, novos: m.novos, apagados: m.apagados, mudancas: m.mudancas, dividas: (r0 || []).some(i => /ivida$/.test(i?.acao?.t || '')) };
}
/* antes de desligar, busca o que o bot anotou e o app ainda não tinha. Sem internet não desliga: senão esses gastos se perdiam.
   Se chegar algo bem no meio, a nuvem responde que ainda está ligado e busca de novo */
export async function desligar(D, hoje, guardado = null, salvar = () => {}) {
  for (let i = 0; i < 4; i++) {
    const s = await sincronizar(D, hoje, guardado, salvar), r = await pedir('desligar', { vazio: true });
    if (!r.ligado) { localStorage.removeItem(CHAVE_BOT); return { novos: s?.novos || 0 }; }
  }
  throw new Error('O bot ainda está recebendo gastos. Tente de novo em instantes.');
}
