/* O que a pessoa pede ao bot e muda o Tino: pagar conta, guardar, dividir, mudar limite e criar conta.
   A mesma conta roda no bot (com o pedaço dos dados que ele tem) e no app (com tudo), para os dois nunca discordarem. Só contas, sem tela.
   Uma ação: { id, acao: { t, ... } }. aplicar() muda D e devolve true se valeu; inversa() diz qual ação a desfaz (chame antes de aplicar). */
import { mesDe } from './calculos.js';
import { catDe, limpo } from './gastos.js';
import { contasDoMes } from './contas.js';
import { chave, abertos } from './amigos.js';
import { TIPOS_DIVIDA } from './dividas.js';
import { CONFIG } from './config.js';
import { codigoOk } from './boleto.js';

const cent = v => Math.round(v * 100) / 100, dinheiro = (v, max = 1e8) => Number.isFinite(+v) && +v > 0 && +v <= max;
const maiuscula = s => s.charAt(0).toUpperCase() + s.slice(1);
/* o bot usa a hora de Brasília: em Manaus ou no Acre, perto da meia-noite, o dia dele é o amanhã do celular */
const amanha = h => new Date(Date.parse(h + 'T12:00Z') + 864e5).toISOString().slice(0, 10);
const DIA = /^\d{4}-\d{2}-\d{2}$/, MES = /^\d{4}-\d{2}$/;
export const MAX_CONTAS = 60;

/* a conta dividida: cada um paga a parte arredondada para baixo e os centavos que sobram ficam com a pessoa (igual à tela Dividir) */
export function partes(total, n) { const parte = Math.floor(total / (n + 1) * 100 + 1e-6) / 100; return { parte, minha: cent(total - parte * n) }; }

const gasto = (D, g) => { if (D.lancamentos.some(l => l.id === g.id)) return false; D.lancamentos.push(g); D.lancamentos.sort((a, b) => a.data.localeCompare(b.data)); return true; };
const semFotos = (D, mes) => { if (D.fotos) for (const m of Object.keys(D.fotos)) if (m >= mes) delete D.fotos[m]; };
const novoCurto = () => 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
/* onde a reserva é registrada na Carteira; cria se ainda não existe */
function ondeReserva(D) {
  let c = D.classes.find(x => x.id === D.guia?.reserva) || D.classes.find(x => limpo(x.nome) === 'reserva');
  if (!c) D.classes.push(c = { id: novoCurto(), nome: 'Reserva', cor: CONFIG.cores.find(k => !D.classes.some(x => x.cor === k)) || 'k8', alvo: null, primeiroAte: null });
  let a = D.ativos.find(x => x.classe === c.id && x.modo === 'valor');
  if (!a) D.ativos.push(a = { id: novoCurto(), nome: 'Minha reserva', classe: c.id, instituicao: '', modo: 'valor' });
  return a.id;
}
const somaBot = (D, v, hoje) => {   /* o bot não tem a Carteira: soma nos totais prontos */
  const m = mesDe(hoje); D.guardadoMes = { ...D.guardadoMes, [m]: cent(Math.max(0, (D.guardadoMes?.[m] || 0) + v)) };
  if (D.reserva) D.reserva.tem = cent(Math.max(0, D.reserva.tem + v));
  if (D.geral) { D.geral.total = cent(Math.max(0, D.geral.total + v)); if (D.geral.reserva) D.geral.reserva.tem = cent(Math.max(0, D.geral.reserva.tem + v)); }
};
/* o bot guarda também os totais por pessoa: saem sempre da mesma lista */
const refaz = D => { if (D.geral && D.racha) { const A = abertos(D.racha), q = L => L.map(p => ({ pessoa: p.pessoa, total: p.total })); D.geral.meDevem = q(A.meDevem); D.geral.devo = q(A.devo); } };
/* o mesmo dia no mês que vem; dia 31 vira o último dia do mês */
export function mesQueVem(iso, dia = +iso.slice(8)) { const y = +iso.slice(0, 4), m = +iso.slice(5, 7), a = m === 12 ? y + 1 : y, b = m === 12 ? 1 : m + 1, u = new Date(a, b, 0).getDate(); return `${a}-${String(b).padStart(2, '0')}-${String(Math.min(dia, u)).padStart(2, '0')}`; }
/* o que esse pagamento acerta: [[item, quanto]]. Sem valor: uma parcela, ou tudo se não tem parcela. null = não fecha com o que está anotado */
export function oQueAcerta(racha, pessoa, lado, v = null, item = null) {
  const L = (racha || []).filter(r => !r.pago && (r.tipo === 'devo') === (lado === 'devo') && (item ? r.id === item : chave(r.pessoa) === chave(pessoa))).sort((a, b) => (a.prazo || '9').localeCompare(b.prazo || '9') || a.data.localeCompare(b.data)); if (!L.length) return null;
  const daVez = r => Math.min(r.valor, r.parcela || r.valor);
  if (v == null) { const p = L.find(r => r.parcela); return p ? [[p, daVez(p)]] : L.map(r => [r, r.valor]); }
  const um = L.find(r => Math.abs(daVez(r) - v) < .005) || L.find(r => Math.abs(r.valor - v) < .005); if (um) return [[um, cent(Math.min(v, um.valor))]];
  if (v > L.reduce((t, r) => t + r.valor, 0) + .005) return null;
  let resta = v; const S = []; for (const r of L) if (resta > .004) { const q = cent(Math.min(resta, r.valor)); S.push([r, q]); resta = cent(resta - q); } return S;
}
export function baixar(r, q, data) {
  const resta = cent(r.valor - q);
  if (resta < .01) { r.pago = data; r.valor = cent(q); if (r.n) r.feitas = r.n; return; }
  r.valor = resta; if (r.parcela) { const k = Math.floor(q / r.parcela + .01); r.feitas = Math.min(r.n - 1, (r.feitas || 0) + k); for (let i = 0; i < k && r.prazo; i++) r.prazo = mesQueVem(r.prazo, r.dia || undefined); }
}
const desejoDe = (D, nome) => (D.desejos || []).find(d => !d.comprado && limpo(d.nome) === limpo(nome));

const FAZ = {
  pagar(D, id, a, hoje) {
    if (!MES.test(a.mes) || !DIA.test(a.data) || a.data > amanha(hoje)) return false;
    const x = contasDoMes(D, a.mes, hoje).find(k => k.c.id === a.conta); if (!x || x.paga) return false;
    if (x.c.cartao) { const c = D.cartoes.find(k => k.id === x.c.cartao); c.pagas = { ...c.pagas, [a.mes]: { em: a.data, valor: x.valor } }; return true; }
    if (x.c.compra) return false;
    const c = D.contas.find(k => k.id === a.conta);
    if (!gasto(D, { id, data: a.data, valor: cent(dinheiro(a.valor) ? +a.valor : x.valor), cat: catDe(c.cat, D.orcamento).id, desc: c.nome, origem: 'bot' })) return false;
    c.pagas = { ...c.pagas, [a.mes]: id }; delete c.espera; return true;
  },
  despagar(D, id, a) {
    const k = a.conta.startsWith('cartao:') ? D.cartoes?.find(c => 'cartao:' + c.id === a.conta) : D.contas.find(c => c.id === a.conta); if (!k?.pagas?.[a.mes]) return false;
    if (a.gasto) { if (k.pagas[a.mes] !== a.gasto) return false; D.lancamentos = D.lancamentos.filter(l => l.id !== a.gasto); }
    k.pagas = { ...k.pagas }; delete k.pagas[a.mes]; return true;
  },
  guardar(D, id, a, hoje) {
    if (a.desejo) {
      const d = desejoDe(D, a.desejo); if (!d || !Number.isFinite(+a.v) || Math.abs(+a.v) > 1e8) return false;
      d.guardado = cent(Math.max(0, d.guardado + +a.v)); if (a.v > 0) d.ult = hoje; return true;
    }
    if (!dinheiro(a.v)) return false;
    if (!D.movimentos) { somaBot(D, +a.v, hoje); return true; }
    if (D.movimentos.some(m => m.id === id)) return false;
    D.movimentos.push({ id, ativo: ondeReserva(D), data: hoje, tipo: 'compra', valor: cent(+a.v), nota: 'Guardado pela conversa' }); semFotos(D, mesDe(hoje)); return true;
  },
  desguardar(D, id, a, hoje) {
    if (!D.movimentos) { somaBot(D, -a.v, hoje); return true; }
    const m = D.movimentos.find(k => k.id === a.mov); if (!m) return false;
    D.movimentos = D.movimentos.filter(k => k !== m); semFotos(D, mesDe(m.data)); return true;
  },
  dividir(D, id, a, hoje) {
    if (!dinheiro(a.valor) || !DIA.test(a.data) || a.data > amanha(hoje) || !Array.isArray(a.pessoas) || !a.pessoas.length || a.pessoas.length > 20) return false;
    const nomes = a.pessoas.map(p => String(p).trim().slice(0, 40)).filter(Boolean), { parte, minha } = partes(+a.valor, nomes.length); if (parte < .01) return false;
    const desc = String(a.desc || '').slice(0, 60);
    if (!gasto(D, { id, data: a.data, valor: minha, cat: D.orcamento.some(c => c.id === a.cat) ? a.cat : 'outros', desc, origem: 'bot' })) return false;
    if (D.racha) nomes.forEach((n, i) => D.racha.push({ id: `${id}-${i + 1}`, pessoa: D.racha.find(r => chave(r.pessoa) === chave(n))?.pessoa || n, valor: parte, motivo: desc.toLowerCase(), data: a.data, pago: null, tipo: 'racha', prazo: null }));
    if (D.geral) nomes.forEach(n => { const p = D.geral.meDevem.find(k => chave(k.pessoa) === chave(n)); if (p) p.total = cent(p.total + parte); else D.geral.meDevem.push({ pessoa: n, total: parte }); });
    refaz(D); return true;
  },
  junta(D, id, a) {
    const n = D.lancamentos.length; D.lancamentos = D.lancamentos.filter(l => l.id !== a.gasto);
    if (D.racha) D.racha = D.racha.filter(r => r.pago || !r.id.startsWith(a.gasto + '-'));   /* quem já pagou fica */
    refaz(D);
    return D.lancamentos.length < n;
  },
  /* alguém deve para a pessoa, ou ela deve para alguém: de uma vez ou em parcelas. g = o que ela já pagou agora, que é gasto */
  acerto(D, id, a) {
    if (!['devo', 'emprestei', 'racha'].includes(a.tipo) || !DIA.test(a.data) || !Array.isArray(a.pessoas) || !a.pessoas.length || a.pessoas.length > 20 || a.pessoas.some(x => !String(x?.p || '').trim() || !dinheiro(x.v, 1e7))) return false;
    if (a.n && !(Number.isInteger(a.n) && a.n >= 2 && a.n <= 120 && a.feitas >= 0 && a.feitas < a.n)) return false;
    if (a.g && (!dinheiro(a.g.v) || !gasto(D, { id, data: a.data, valor: cent(+a.g.v), cat: catDe(a.g.cat, D.orcamento).id, desc: String(a.g.desc || '').slice(0, 60), origem: 'bot' }))) return false;
    if (D.racha) a.pessoas.forEach((x, i) => { const p = String(x.p).trim().slice(0, 40), v = cent(+x.v), resta = a.n ? a.n - a.feitas : 0;
      D.racha.push({ id: `${id}-${i + 1}`, pessoa: D.racha.find(r => chave(r.pessoa) === chave(p))?.pessoa || p, valor: v, motivo: String(a.motivo || '').slice(0, 60), data: a.data, pago: null, tipo: a.tipo, prazo: DIA.test(a.prazo) ? a.prazo : null,
        ...(a.n ? { n: a.n, feitas: a.feitas, parcela: Math.ceil(v / resta * 100 - 1e-6) / 100, ...(DIA.test(a.prazo) ? { dia: +a.prazo.slice(8) } : {}) } : {}), ...(a.tipo === 'devo' ? { gasta: String(a.cat || 'outros').slice(0, 30) } : {}) }); });
    refaz(D); return true;
  },
  tiraAcerto(D, id, a) { D.lancamentos = D.lancamentos.filter(l => l.id !== a.de); if (D.racha) D.racha = D.racha.filter(r => !r.id.startsWith(a.de + '-')); refaz(D); return true; },
  /* pagou ou recebeu: dá baixa. O que a pessoa devia e ainda não era gasto vira gasto agora */
  acertar(D, id, a) {
    if (!DIA.test(a.data) || !Array.isArray(a.pessoas) || (a.v != null && !dinheiro(a.v))) return false; let fez = false, g = 0, cat = null, desc = '';
    for (const p of a.pessoas.slice(0, 20)) for (const [r, q] of oQueAcerta(D.racha, String(p), a.lado, a.v ?? null, a.item || null) || []) { if (r.gasta) { g = cent(g + q); cat = r.gasta; desc = `${r.motivo ? maiuscula(r.motivo) + ', ' : ''}${r.pessoa}`; } baixar(r, q, a.data); fez = true; }
    if (g) gasto(D, { id, data: a.data, valor: g, cat: catDe(cat, D.orcamento).id, desc: desc.slice(0, 60), origem: 'bot' }); refaz(D); return fez;
  },
  desacertar(D, id, a) { D.lancamentos = D.lancamentos.filter(l => l.id !== a.gasto); for (const k of a.antes || []) { let r = D.racha?.find(x => x.id === k.id); if (!r && D.racha && k.pessoa) { r = { ...k }; D.racha.push(r); }   /* o bot só recebe o que está em aberto: o que já estava pago volta inteiro */
    if (r) { r.valor = k.valor; r.pago = null; r.prazo = k.prazo; if (r.n) r.feitas = k.feitas; } } refaz(D); return true; },
  /* dívida de banco, cartão ou loja: vai para a tela Dívidas */
  divida(D, id, a) {
    const nome = String(a.nome || '').trim().slice(0, 40), L = D.dividas || D.geral?.dividas; if (!nome || !dinheiro(a.saldo) || !L || L.length >= 30 || L.some(d => !d.quitada && limpo(d.nome) === limpo(nome))) return false;
    L.push({ id, nome, tipo: Object.hasOwn(TIPOS_DIVIDA, a.tipo) ? a.tipo : 'outra', saldo: cent(+a.saldo), juros: null, parcela: dinheiro(a.parcela) ? cent(+a.parcela) : 0, quitada: null }); return true;
  },
  tiraDivida(D, id, a) { for (const o of [D, D.geral]) if (o?.dividas) o.dividas = o.dividas.filter(d => d.id !== a.de && !(o === D.geral && limpo(d.nome) === limpo(a.nome))); return true; },
  pagarDivida(D, id, a) {
    const d = (D.dividas || D.geral?.dividas || []).find(x => !x.quitada && limpo(x.nome) === limpo(a.nome)); if (!d || !dinheiro(a.v) || !DIA.test(a.data)) return false;
    if (!gasto(D, { id, data: a.data, valor: cent(+a.v), cat: catDe(D.orcamento.some(c => c.id === 'parcelas') ? 'parcelas' : 'contas', D.orcamento).id, desc: d.nome, origem: 'bot' })) return false;
    const resta = cent(d.saldo - a.v); if (resta < .01) d.quitada = a.data; else d.saldo = resta; return true;
  },
  voltaDivida(D, id, a) { const L = D.dividas || D.geral?.dividas || []; let d = L.find(x => limpo(x.nome) === limpo(a.nome)); if (!d && a.era) { d = { ...a.era }; L.push(d); } D.lancamentos = D.lancamentos.filter(l => l.id !== a.gasto); if (d) { d.quitada = null; d.saldo = a.saldo; } return true; },
  limite(D, id, a) {
    const c = D.orcamento.find(k => k.id === a.cat); if (!c || !(a.v == null || dinheiro(a.v))) return false;
    c.limite = a.v == null ? null : cent(+a.v); return true;
  },
  conta(D, id, a, hoje) {
    const nome = String(a.nome || '').trim().slice(0, 40), dia = +a.dia, mes = mesDe(hoje); if (!nome || !dinheiro(a.valor) || !Number.isInteger(dia) || dia < 1 || dia > 31 || D.contas.length >= MAX_CONTAS || D.contas.some(c => c.id === id || limpo(c.nome) === limpo(nome))) return false;
    const c = { id, nome, valor: cent(+a.valor), dia, cat: D.orcamento.some(k => k.id === a.cat) ? a.cat : 'outros', chave: '', pagas: {} };
    const n = contasDoMes({ ...D, contas: [c], cartoes: [], compras: [] }, mes, hoje)[0].n; if (n < 0) c.pagas[mes] = 'antes';   /* o dia já passou: começa no mês que vem */
    D.contas.push(c); return true;
  },
  /* conta = a conta fixa que esse boleto cobra neste mês; sem ela, vira uma conta que não se repete */
  boleto(D, id, a) {
    const nome = String(a.nome || '').trim().slice(0, 40); if (!nome || !dinheiro(a.valor, 1e7) || !DIA.test(a.data) || isNaN(Date.parse(a.data)) || (a.codigo && !codigoOk(a.codigo))) return false;
    const b = { valor: cent(+a.valor), ...(a.codigo ? { codigo: a.codigo } : {}) };
    if (a.conta) { const c = D.contas.find(k => k.id === a.conta && !k.uma); if (!c) return false; c.boleto = { mes: a.mes || mesDe(a.data), data: a.data, ...b }; return true; }
    if (D.contas.length >= MAX_CONTAS || D.contas.some(c => c.id === id || (a.codigo && c.codigo === a.codigo))) return false;
    D.contas.push({ id, nome, dia: +a.data.slice(8), cat: D.orcamento.some(k => k.id === a.cat) ? a.cat : 'outros', chave: '', pagas: {}, uma: a.data, ...b }); return true;
  },
  soltaBoleto(D, id, a) { const c = D.contas.find(k => k.id === a.conta); if (!c?.boleto) return false; if (a.antes) c.boleto = a.antes; else delete c.boleto; return true; },
  tirarConta(D, id, a) { const n = D.contas.length; D.contas = D.contas.filter(c => c.id !== a.conta); return D.contas.length < n; },
};
export function aplicar(D, i, hoje) {
  const a = i?.acao; if (!a || typeof i.id !== 'string' || !/^ac[\w-]{1,30}$/.test(i.id) || !Object.hasOwn(FAZ, a.t)) return false;
  return FAZ[a.t](D, i.id, a, hoje) === true;
}
/* qual ação desfaz esta */
export function inversa(D, { id, acao: a }) {
  if (a.t === 'pagar') return { t: 'despagar', conta: a.conta, mes: a.mes, ...(a.conta.startsWith('cartao:') ? {} : { gasto: id }) };
  if (a.t === 'guardar') return a.desejo ? { t: 'guardar', desejo: a.desejo, v: -a.v } : { t: 'desguardar', mov: id, v: a.v };
  if (a.t === 'dividir') return { t: 'junta', gasto: id };
  if (a.t === 'limite') return { t: 'limite', cat: a.cat, v: D.orcamento.find(c => c.id === a.cat)?.limite || null };
  if (a.t === 'boleto') return a.conta ? { t: 'soltaBoleto', conta: a.conta, antes: D.contas.find(c => c.id === a.conta)?.boleto || null } : { t: 'tirarConta', conta: id };
  if (a.t === 'conta') return { t: 'tirarConta', conta: id };
  if (a.t === 'acerto') return { t: 'tiraAcerto', de: id };
  if (a.t === 'acertar') return { t: 'desacertar', gasto: id, antes: a.pessoas.flatMap(p => oQueAcerta(D.racha, String(p), a.lado, a.v ?? null, a.item || null) || []).map(([r]) => ({ ...r, prazo: r.prazo || null, pago: null, ...(r.n ? { feitas: r.feitas || 0 } : {}) })) };
  if (a.t === 'divida') return { t: 'tiraDivida', de: id, nome: a.nome };
  if (a.t === 'pagarDivida') return { t: 'voltaDivida', nome: a.nome, gasto: id, ...(d => d ? { saldo: d.saldo, era: { ...d } } : {})((D.dividas || D.geral?.dividas || []).find(x => !x.quitada && limpo(x.nome) === limpo(a.nome))) };
  return null;
}
