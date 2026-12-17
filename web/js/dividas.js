/* Sair da dívida: em que ordem pagar, quando acaba e quanto de juros se economiza. Funções puras (testadas em testes/dividas.test.mjs).
   Dívida: { id, nome, tipo, saldo, juros (% ao mês) ou null, parcela (o que já paga por mês), quitada: 'AAAA-MM-DD' ou null } */
import { soma } from './calculos.js';

export const TIPOS_DIVIDA = { cartao: 'Cartão de crédito', cheque: 'Cheque especial', emprestimo: 'Empréstimo', loja: 'Crediário ou loja', financiamento: 'Financiamento', outra: 'Outra' };
/* Quando a pessoa não sabe a taxa. Cartão: média do rotativo em março de 2026, Banco Central (428,3% ao ano). Cheque especial: teto da Resolução CMN 4.765. */
export const JUROS_REF = { cartao: 14.9, cheque: 8 };
export const CARA = 2;   // % ao mês. Acima disso, pagar a dívida rende mais do que a reserva
const cent = v => Math.round(v * 100) / 100, MAX = 600;

export const jurosDe = d => d.juros ?? JUROS_REF[d.tipo] ?? 0;
export const eCara = d => d.tipo === 'cartao' || d.tipo === 'cheque' || jurosDe(d) > CARA;
export const abertas = L => L.filter(d => !d.quitada && d.saldo > 0);
/* o que o plano precisa saber */
export const situacaoDividas = L => { const a = abertas(L); return a.some(eCara) ? 'cara' : a.length ? 'emdia' : 'nao'; };
/* primeiro a de juros mais altos: é a ordem em que se paga menos no total */
export const ordemDePagar = L => abertas(L).sort((a, b) => jurosDe(b) - jurosDe(a) || a.saldo - b.saldo);
/* a parcela paga os juros do mês? Se não, a dívida cresce. No cartão a lei para os juros em 100% da dívida, então um dia ela acaba */
export const naoCobre = d => d.parcela <= d.saldo * jurosDe(d) / 100 + .005;

/* paga o mínimo de todas e põe o extra na primeira da fila. Quando uma acaba, a parcela dela vai para a próxima.
   juntar = false: cada uma segue só com a própria parcela, como é hoje */
export function simularDividas(L, extra = 0, juntar = true) {
  const ds = ordemDePagar(L).map(d => ({ d, s: d.saldo, j: 0, fim: null })), mensal = cent(soma(ds.map(x => x.d.parcela)) + extra); let juros = 0, n = 0;
  while (ds.some(x => x.s > .005) && n < MAX) {
    n++; let resto = mensal;
    for (const x of ds) if (x.s > .005) { let j = x.s * jurosDe(x.d) / 100; if (x.d.tipo === 'cartao') j = Math.min(j, Math.max(0, x.d.saldo - x.j)); x.s += j; x.j += j; juros += j; }
    const paga = (x, v) => { const q = Math.min(v, x.s); x.s -= q; resto -= q; if (x.s <= .005 && x.fim == null) x.fim = n; };
    for (const x of ds) if (x.s > .005) paga(x, x.d.parcela);
    if (juntar) for (const x of ds) if (x.s > .005 && resto > .005) paga(x, resto);
  }
  const acaba = ds.every(x => x.s <= .005);
  return { meses: acaba ? n : null, juros: acaba ? cent(juros) : null, mensal, ordem: ds.map(x => ({ d: x.d, fim: x.fim })) };
}
/* com o extra, contra seguir como está */
export function planoDividas(L, extra = 0) {
  const com = simularDividas(L, extra), sem = simularDividas(L, 0, false);
  return { com, sem, total: cent(soma(abertas(L).map(d => d.saldo))), economia: com.juros != null && sem.juros != null ? cent(Math.max(0, sem.juros - com.juros)) : null, antes: com.meses != null && sem.meses != null ? sem.meses - com.meses : null };
}
