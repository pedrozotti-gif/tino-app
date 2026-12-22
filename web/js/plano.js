/* O plano a partir do que a pessoa ganha. Funções puras, sem tela nem rede (testadas em testes/plano.test.mjs).
   Regra do produto: o plano diz QUANTO guardar, em que ORDEM e em quanto TEMPO. Não escolhe ações, fundos nem
   percentuais por tipo de investimento: isso é recomendação individual, reservada a consultor autorizado (CVM). */
import { soma, projetar, addMes, hojeISO, mesDe, resumoMes } from './calculos.js';
import { gastoDoMes } from './dia.js';
import { rendaDoMes } from './vida.js';

/* Pontos de partida. São escolhas do produto, mude aqui. Fontes em LEIA-ME.md */
export const REGRAS = {
  sobraPadrao: .2,                                   // enquanto a pessoa não diz quanto sobra (a regra popular 50-30-20)
  ritmos: { leve: .3, medio: .5, forte: .8 },        // parte do que SOBRA, não do que ganha
  cortes: { leve: .15, medio: .3, forte: .5 },       // parte do que DÁ PARA AJUSTAR (festas, delivery...) que o plano sugere guardar
  meses: { fixa: 3, varia: 6 },                      // tamanho da reserva, em meses de gastos
  gastoMinimo: .3,                                   // quem quase não gasta: a reserva usa 30% da renda como base
  colchao: 500, parteColchao: .2,                    // com dívida cara: 20% vai para um colchão até R$ 500, o resto para a dívida
  comeco: 20,                                        // quando não sobra nada
  maxMeses: 720,
};
export const TIPOS_RENDA = ['fixa', 'varia'], DIVIDAS = ['nao', 'emdia', 'cara'], RITMOS = ['leve', 'medio', 'forte'];
export const respostas = (x = {}) => ({ renda: null, tipo: 'fixa', sobra: null, divida: 'nao', meses: null, ritmo: null, valor: null, itens: null, objetivo: null, temReserva: 0, temObjetivo: 0, alvoReserva: null, ...x });

const cent = v => Math.round(v * 100) / 100;
export const arredondar = v => { const p = v < 100 ? 5 : v < 1000 ? 10 : 50; return Math.round(v / p) * p; };

/* para onde vai o dinheiro de um mês, dado o que já está guardado. É a única regra de ordem do plano */
export function repartir(v, p, tem = {}) {
  const r = { divida: 0, reserva: 0, objetivo: 0, longo: 0 }, R = tem.reserva || 0, O = tem.objetivo || 0;
  v = cent(Math.max(0, v || 0));
  if (p.divida === 'cara') {
    r.reserva = cent(Math.min(v * REGRAS.parteColchao, Math.max(0, REGRAS.colchao - R)));
    r.divida = cent(v - r.reserva);
    return r;
  }
  r.reserva = Math.min(v, Math.max(0, p.umMes - R));           // 1. o primeiro mês de gastos
  let resto = v - r.reserva;
  const fR = Math.max(0, p.alvo - R - r.reserva), fO = p.objetivo ? Math.max(0, p.objetivo.valor - O) : 0;
  let paraO = Math.min(fO, fR > 0 ? resto / 2 : resto), paraR = Math.min(fR, resto - paraO);  // 2. metade para cada um
  paraO = Math.min(fO, resto - paraR);                          //    e o que um não precisa vai para o outro
  r.objetivo = cent(paraO); r.reserva = Math.min(cent(r.reserva + paraR), cent(v - r.objetivo));  // a soma nunca passa do valor
  r.longo = cent(v - r.reserva - r.objetivo);                   // 3. o que passa é do longo prazo
  return r;
}

/* em quantos aportes cada parte fica pronta (0 = já está). null = não chega em 60 anos */
export function simular(v, p, tem = {}) {
  const at = { reserva: tem.reserva || 0, objetivo: tem.objetivo || 0 }, q = { ...p, divida: 'nao' }, r = { umMes: null, reserva: null, objetivo: null };
  for (let n = 0; n <= REGRAS.maxMeses; n++) {
    if (r.umMes == null && at.reserva >= p.umMes - .005) r.umMes = n;
    if (r.reserva == null && at.reserva >= p.alvo - .005) r.reserva = n;
    if (p.objetivo && r.objetivo == null && at.objetivo >= p.objetivo.valor - .005) r.objetivo = n;
    if (r.reserva != null && (!p.objetivo || r.objetivo != null)) break;
    if (!(v > 0)) break;
    const d = repartir(v, q, at); at.reserva = cent(at.reserva + d.reserva); at.objetivo = cent(at.objetivo + d.objetivo);
  }
  return r;
}

/* o menor valor por mês que entrega o objetivo em n meses, respeitando a ordem do plano */
function valorParaPrazo(n, p, tem) {
  if (n <= 0) return null;
  let a = 1, b = Math.ceil(p.alvo + p.objetivo.valor);
  while (a < b) { const m = Math.floor((a + b) / 2), k = simular(m, p, tem).objetivo; if (k != null && k <= n) b = m; else a = m + 1; }
  return a;
}

/* quanto o plano consegue guardar em cada ritmo: parte do que sobra + parte do que dá para ajustar.
   itens = os gastos da pessoa ({ id, valor, grupo, novo }); novo = o valor que ela mesma combinou.
   Se hoje ela gasta mais do que ganha, o ajuste cobre primeiro esse buraco (falta). */
function fontes(itens, sobra, falta, ritmo, comNovos) {
  const daSobra = sobra < REGRAS.comeco ? 0 : Math.min(sobra, Math.max(5, arredondar(sobra * REGRAS.ritmos[ritmo])));
  const L = itens.map(i => {
    const sugerido = i.grupo === 'ajustavel' ? cent(i.valor - Math.min(i.valor, Math.round(i.valor * REGRAS.cortes[ritmo] / 5) * 5)) : i.valor, mexido = comNovos && i.novo != null, novo = mexido ? i.novo : sugerido;
    return { ...i, sugerido, novo, mexido, corte: cent(i.valor - novo) };
  });
  let total = cent(daSobra + soma(L.map(i => i.corte)) - falta); if (falta > 0) total = Math.floor(total / 5) * 5;
  return { itens: L, daSobra, total };
}

/* mes = mês atual (AAAA-MM). jaFez = o aporte deste mês já foi feito, então a conta começa no próximo */
export function montarPlano(x, mes, jaFez = false) {
  const r = respostas(x), renda = Math.max(0, r.renda || 0), itens = r.itens?.length ? r.itens : null, estimada = !itens && r.sobra == null;
  const gastoHoje = itens ? cent(soma(itens.map(i => i.valor))) : 0, falta = itens ? cent(Math.max(0, gastoHoje - renda)) : 0;
  const sobra = itens ? cent(Math.max(0, renda - gastoHoje)) : Math.min(renda, Math.max(0, r.sobra ?? renda * REGRAS.sobraPadrao)), gastos = itens ? gastoHoje : renda - sobra;
  const base = Math.max(gastos, renda * REGRAS.gastoMinimo), meses = r.meses || REGRAS.meses[r.tipo], cara = r.divida === 'cara';
  const alvo = r.alvoReserva > 0 ? r.alvoReserva : Math.max(5, arredondar(base * meses));
  const p = { divida: r.divida, objetivo: r.objetivo, alvo, umMes: Math.min(alvo, Math.max(5, arredondar(base))) };
  const tem = { reserva: r.temReserva || 0, objetivo: r.temObjetivo || 0 };
  const porRitmo = id => itens ? fontes(itens, sobra, falta, id, false).total : Math.min(sobra, Math.max(5, arredondar(sobra * REGRAS.ritmos[id])));
  const caminhos = (itens ? porRitmo('forte') : sobra) < REGRAS.comeco ? [] : RITMOS.map(id => ({ id, valor: porRitmo(id) })).filter(c => c.valor >= Math.min(5, sobra || 5)).map(c => ({ ...c, ...simular(c.valor, p, tem) }));
  const pedido = RITMOS.includes(r.ritmo) ? r.ritmo : cara ? 'forte' : 'medio', escolhido = caminhos.find(c => c.id === pedido) || caminhos[0], ritmo = escolhido?.id || pedido;
  const f = itens && fontes(itens, sobra, falta, ritmo, true), mexeu = !!f && f.itens.some(i => i.mexido), semSobra = mexeu ? f.total < REGRAS.comeco : !caminhos.length;
  const minimo = cara || falta > 0 ? 0 : REGRAS.comeco;
  const valor = r.valor > 0 ? r.valor : mexeu ? (f.total >= 5 ? f.total : minimo) : escolhido ? escolhido.valor : minimo;
  const fim = simular(valor, p, tem), quando = n => n == null || cara ? null : n === 0 ? mes : addMes(mes, n - 1 + (jaFez ? 1 : 0));

  const etapas = [];
  const pronta = { umMes: fim.umMes === 0, reserva: fim.reserva === 0, objetivo: fim.objetivo === 0 };
  if (cara) etapas.push({ id: 'divida', feita: false });
  else if (semSobra && !pronta.umMes) etapas.push({ id: 'sobra', feita: false });
  etapas.push({ id: 'umMes', feita: pronta.umMes, alvo: p.umMes, n: fim.umMes, quando: quando(fim.umMes) });
  if (p.alvo > p.umMes) etapas.push({ id: 'reserva', feita: pronta.reserva, alvo: p.alvo, n: fim.reserva, quando: quando(fim.reserva) });
  if (p.objetivo) {
    const e = { id: 'objetivo', feita: pronta.objetivo, alvo: p.objetivo.valor, n: fim.objetivo, quando: quando(fim.objetivo) };
    if (p.objetivo.prazo && !e.feita && !cara) {
      const [a, b] = [mes, p.objetivo.prazo].map(m => +m.slice(0, 4) * 12 + +m.slice(5)), disp = b - a + (jaFez ? 0 : 1);
      e.noPrazo = e.n != null && e.n <= disp; if (!e.noPrazo) e.precisa = valorParaPrazo(disp, p, tem);
    }
    etapas.push(e);
  }
  etapas.push({ id: 'longo', feita: false, em10: projetar(0, valor, 4, 120).v });
  const atual = etapas.find(e => !e.feita).id;
  return { renda, sobra, estimada, falta, itens: f?.itens || null, daSobra: f?.daSobra ?? null, disponivel: f ? Math.max(0, f.total) : null, soEssencial: !!itens && !itens.some(i => i.grupo === 'ajustavel'), gastos, base, poucoGasto: base > gastos + .005, meses, semSobra, cara, alvo: p.alvo, umMes: p.umMes, p, tem, ritmo, manual: r.valor > 0 || mexeu, caminhos, valor, etapas, atual, divisao: repartir(valor, p, tem) };
}
/* o que falta guardar neste mês, por destino. feito = o que já entrou no mês em cada um */
export function faltaNoMes(plano, feito = {}) {
  const antes = { reserva: Math.max(0, plano.tem.reserva - (feito.reserva || 0)), objetivo: Math.max(0, plano.tem.objetivo - (feito.objetivo || 0)) };
  const d = repartir(plano.valor, plano.p, antes), f = k => cent(Math.max(0, d[k] - Math.max(0, feito[k] || 0)));
  return { plano: d, falta: { reserva: f('reserva'), objetivo: f('objetivo'), longo: f('longo') }, pronto: soma(['reserva', 'objetivo', 'longo'].map(f)) < .01 };
}

/* quanto dá para guardar por mês pelos gastos de verdade: a renda de sempre menos o gasto médio dos últimos meses cheios (até 3),
   e metade do que sobra (o ritmo médio do plano), para não apertar. Só conta mês que o Tino viu inteiro (fechado, ou com gastos desde o começo) */
export function sugestaoGuardar(D, hoje = hojeISO()) {
  const renda = rendaDoMes(D); if (!(renda > 0)) return null;
  const mes = mesDe(hoje), prim = D.lancamentos.reduce((m, l) => l.data < m ? l.data : m, '9999');
  const M = [1, 2, 3].map(i => addMes(mes, -i)).filter(m => resumoMes(D, m).gastos != null || prim <= `${m}-05`).map(m => gastoDoMes(D, m)).filter(g => g > 0);
  if (!M.length) return null;
  const gasto = cent(soma(M) / M.length), sobra = cent(renda - gasto);
  const valor = sobra < REGRAS.comeco ? 0 : Math.min(sobra, Math.max(5, arredondar(sobra * REGRAS.ritmos.medio)));
  return { renda, gasto, meses: M.length, sobra, valor };
}
