/* Contas a vencer: o que vence, o que já foi pago e quanto sobra até o próximo salário. Funções puras (testadas em testes/contas.test.mjs).
   Boleto: uma conta com uma (a data, 'AAAA-MM-DD', porque não se repete) e codigo (o de copiar e pagar).
   Conta fixa que chegou por boleto neste mês guarda boleto: { mes, data, valor, codigo }.
   Conta: { id, nome, valor, dia, cat, chave (para achar no extrato), pagas: { 'AAAA-MM': id do gasto, 'antes' ou 'sim' } } */
import { soma, mesDe, addMes, diasEntre } from './calculos.js';
import { chaveDe, catDe } from './gastos.js';
import { faturasDoMes, carnesDoMes, faturasPagasDesde, noCartaoDesde } from './cartoes.js';

const cent = v => Math.round(v * 100) / 100, p2 = n => String(n).padStart(2, '0');
const ultimoDia = mes => { const [a, m] = mes.split('-').map(Number); return new Date(a, m, 0).getDate(); };
/* dia 31 num mês de 30 vira o último dia */
export const venceEm = (mes, dia) => `${mes}-${p2(Math.min(dia, ultimoDia(mes)))}`;
export const chaveDaConta = c => c.chave || chaveDe(c.nome);

export const contasFixas = D => (D.contas || []).filter(c => !c.uma);
/* o boleto fica no mês dele; se não foi pago, continua aparecendo como atrasado (até 60 dias) */
function boletoDoMes(c, gastos, todos, mes, hoje) {
  const m = mesDe(c.uma), n = diasEntre(hoje, c.uma), marca = Object.keys(c.pagas).length ? c.pagas[m] || Object.values(c.pagas)[0] : null;
  if (mes !== m && !(mes > m && mes === mesDe(hoje) && n >= -60)) return null;
  /* pago por fora: o extrato mostra o mesmo valor, com o nome dele ou como pagamento de boleto */
  const k = chaveDaConta(c), g = marca ? todos.find(l => l.id === marca) : todos.find(l => Math.abs(l.valor - c.valor) < .005 && Math.abs(diasEntre(c.uma, l.data)) <= 60 && ((k && chaveDe(l.desc) === k) || (l.origem === 'extrato' && /boleto|pagamento|pagto|titulo/i.test(l.desc))));
  if ((marca || g) && mes !== m) return null;
  return { c, data: c.uma, n, valor: g ? g.valor : c.valor, codigo: c.codigo || null, paga: !!(marca || g), estado: marca || g ? 'paga' : n < 0 ? 'atrasada' : n === 0 ? 'hoje' : n <= 3 ? 'perto' : 'depois' };
}
/* as contas de um mês, por data, com as faturas dos cartões e as parcelas de carnê junto. estado: paga, atrasada, hoje, perto (até 3 dias) ou depois */
export function contasDoMes(D, mes, hoje) {
  const gastos = D.lancamentos.filter(l => mesDe(l.data) === mes);
  return [...D.contas.map(c => {
    if (c.uma) return boletoDoMes(c, gastos, D.lancamentos, mes, hoje);
    const b = c.boleto?.mes === mes ? c.boleto : null, data = b?.data || venceEm(mes, c.dia), k = chaveDaConta(c), marca = Object.hasOwn(c.pagas, mes) ? c.pagas[mes] : null;
    const g = (marca && gastos.find(l => l.id === marca)) || (k && gastos.find(l => chaveDe(l.desc) === k)) || null, n = diasEntre(hoje, data);
    return { c, data, n, valor: g ? g.valor : b ? b.valor : c.valor, codigo: b?.codigo || null, paga: !!(marca || g), estado: marca || g ? 'paga' : n < 0 ? 'atrasada' : n === 0 ? 'hoje' : n <= 3 ? 'perto' : 'depois' };
  }).filter(Boolean), ...faturasDoMes(D, mes, hoje), ...carnesDoMes(D, mes, hoje)].sort((a, b) => a.data.localeCompare(b.data) || b.valor - a.valor);
}

/* próximo dia de receber, depois de hoje. null = a pessoa não disse o dia */
export function proximoRecebimento(D, hoje) {
  const dia = D.plano.diaAporte; if (!dia) return null;
  const m = mesDe(hoje), d = venceEm(m, dia); return d > hoje ? d : venceEm(addMes(m, 1), dia);
}
/* o saldo que a pessoa informou, menos o que anotou nos dias seguintes. velho = já não dá para confiar nele */
export function saldoAgora(D, hoje) {
  const x = D.caixa; if (!x) return null;
  /* sem a lista ja (saldo antigo), o que foi anotado no próprio dia conta como já incluído */
  const ja = x.ja ? new Set(x.ja) : null, depois = soma(D.lancamentos.filter(l => !l.cartao && l.origem !== 'extrato' && l.data <= hoje && (l.data > x.em || (ja && l.data === x.em && !ja.has(l.id)))).map(l => l.valor)), dia = D.plano.diaAporte;
  const recebeu = !!dia && [mesDe(x.em), mesDe(hoje)].some(m => { const d = venceEm(m, dia); return d > x.em && d <= hoje; });
  /* o que entrou depois do saldo (Pix de alguém, um extra, um pagamento anotado) soma. O que veio de extrato não: o saldo informado já é a verdade */
  const entrou = soma((D.entradas || []).filter(e => e.origem !== 'extrato' && e.data <= hoje && (e.data > x.em || (ja && e.data === x.em && !ja.has(e.id)))).map(e => e.valor));
  /* compra no cartão não sai da conta: o que sai é a fatura, quando a pessoa paga */
  const faturas = faturasPagasDesde(D, x, hoje);
  return { valor: cent(x.valor - depois - faturas + entrou), faturas, em: x.em, velho: recebeu || diasEntre(x.em, hoje) > 7 };
}
/* daqui até o salário (ou até o fim do mês): contas em aberto, quanto sobra e quanto dá por dia */
export function ateReceber(D, hoje) {
  const m = mesDe(hoje), r = proximoRecebimento(D, hoje), fim = r || venceEm(m, 31), L = [m, ...(mesDe(fim) > m ? [mesDe(fim)] : [])].flatMap(x => contasDoMes(D, x, hoje));
  const abertas = L.filter(x => !x.paga && (r ? x.data < fim : x.data <= fim)), falta = cent(soma(abertas.map(x => x.valor))), s = saldoAgora(D, hoje), dias = Math.max(1, diasEntre(hoje, fim) + (r ? 0 : 1));
  const noCartao = s && !s.velho ? noCartaoDesde(D, D.caixa, hoje, abertas) : 0, sobra = s && !s.velho ? cent(s.valor - falta - noCartao) : null;
  return { recebe: r, noCartao, fim, dias, abertas, falta, saldo: s, sobra, porDia: sobra == null ? null : Math.max(0, sobra / dias) };
}

/* contas que o extrato mostra todo mês e ainda não estão na lista */
const VARIA = new Set(['comida', 'delivery', 'transporte', 'lazer', 'compras']);
const meio = l => { const s = [...l].sort((a, b) => a - b); return s[s.length >> 1]; };
export function acharContas(D, hoje) {
  const tem = new Set(D.contas.map(chaveDaConta)), G = {};
  D.lancamentos.forEach(l => { const k = chaveDe(l.desc), cat = catDe(l.cat, D.orcamento).id; if (k && !tem.has(k) && !VARIA.has(cat) && diasEntre(l.data, hoje) <= 130) (G[k] ||= []).push(l); });
  return Object.entries(G).map(([chave, ls]) => {
    ls.sort((a, b) => a.data.localeCompare(b.data)); const u = ls.at(-1), ms = new Set(ls.map(l => mesDe(l.data))).size, v = meio(ls.map(l => l.valor)), dia = meio(ls.map(l => +l.data.slice(8))), [a, b] = u.cat === 'contas' ? [.5, 1.8] : [.75, 1.3];
    if (ms < 2 || ls.length > ms || diasEntre(u.data, hoje) > 45 || !ls.every(l => l.valor >= v * a && l.valor <= v * b && Math.abs(+l.data.slice(8) - dia) <= 6)) return null;
    return { chave, nome: u.desc, valor: u.valor, dia, cat: catDe(u.cat, D.orcamento).id };
  }).filter(Boolean).sort((a, b) => b.valor - a.valor).slice(0, 12);
}
