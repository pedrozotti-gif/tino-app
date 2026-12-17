/* Sugestões do Tino: o que fazer agora, com os números da própria pessoa. Função pura (testada em testes/sugestoes.test.mjs).
   Regra do produto: fala de gasto, conta, dívida, reserva e prazo. Nunca sugere ação, fundo nem percentual por tipo de investimento (CVM).
   Cada uma: { id, ic, t, x, peso, b: [texto do botão, atributos] }. peso maior aparece antes.
   entra = { D, hoje, p (plano vivo ou null), ate (contas.ateReceber), achadas, rende (o que a reserva rende em cada lugar ou null), naPoupanca, r (formata R$), e (protege o texto) } */
import { soma, mesDe, diasEntre } from './calculos.js';
import { simular } from './plano.js';
import * as G from './gastos.js';
import { planoDividas, ordemDePagar, naoCobre, jurosDe, abertas } from './dividas.js';

const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'], nome = m => MES[+m.slice(5) - 1];
const pl = n => `${n} ${n === 1 ? 'mês' : 'meses'}`, quando = n => n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`;

/* guardando v a mais por mês, o que chega antes? Devolve a frase ou '' */
export function adianta(p, v, e = x => x) {
  if (!p || p.cara || !(v > 0) || !(p.valor > 0)) return '';
  const a = simular(p.valor, p.p, p.tem), b = simular(p.valor + v, p.p, p.tem), o = p.p.objetivo;
  if (o && a.objetivo > 0 && b.objetivo != null && a.objetivo - b.objetivo >= 1) return `${e(o.nome)} chega ${pl(a.objetivo - b.objetivo)} antes`;
  return a.reserva > 0 && b.reserva != null && a.reserva - b.reserva >= 1 ? `sua reserva fica pronta ${pl(a.reserva - b.reserva)} antes` : '';
}

export function sugestoes({ D, hoje, p, ate, achadas = [], rende = null, naPoupanca = false, r, e }) {
  const L = [], add = (id, peso, ic, t, x, b) => L.push({ id: id.slice(0, 80), peso, ic, t, x, b }), mes = mesDe(hoje), ab = abertas(D.dividas), cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  /* contas */
  const v = ate.abertas.find(x => x.n <= 3);
  if (v) add(`vence-${v.c.id}-${v.data.slice(0, 7)}`, v.n < 0 ? 100 : 96, 'sino', v.n < 0 ? `${e(v.c.nome)} venceu há ${v.n === -1 ? '1 dia' : `${-v.n} dias`}` : `${e(v.c.nome)} vence ${quando(v.n)}`, `São ${r(v.valor)}.${v.n < 0 ? ' Se já pagou, marque aqui. Se não, pague logo para a multa não crescer.' : ate.sobra != null && ate.sobra >= 0 ? ` Pagando todas até o salário, sobram ${r(ate.sobra)}.` : ''}`, ['Ver as contas', 'data-ir="contas"']);
  if (ate.sobra != null && ate.sobra < 0) add(`aperto-${mes}`, 98, 'aviso', `Faltam ${r(-ate.sobra)} para as contas`, `Até ${ate.recebe ? 'o salário' : 'o fim do mês'} vencem ${r(ate.falta)}. Veja qual dá para adiar sem multa e segure os gastos que podem esperar.`, ['Ver as contas', 'data-ir="contas"']);
  if (!D.contas.length) achadas.length ? add('achei-contas', 62, 'lista', `Achei ${achadas.length === 1 ? '1 conta que se repete' : `${achadas.length} contas que se repetem`}`, `Somam ${r(soma(achadas.map(c => c.valor)))} por mês. Confirme e o Tino avisa antes de vencer.`, ['Conferir', 'data-acao="contas-achadas"'])
    : add('contas-fixas', 30, 'fechar', 'Cadastre as suas contas fixas', 'Com aluguel, luz e internet aqui, o Tino avisa antes de vencer e diz quanto sobra até o salário.', ['Cadastrar', 'data-acao="conta-nova"']);

  /* dívidas */
  if (ab.length) {
    const d = ordemDePagar(ab)[0], extra = p?.cara ? p.divisao.divida : 0, s = planoDividas(ab, extra), ruim = ab.find(naoCobre);
    if (ruim && s.com.meses == null) add('divida-cresce', 94, 'fogo', `${e(ruim.nome)} está crescendo`, `Os juros do mês passam o que você paga. Renegociar a taxa ou aumentar a parcela é o que resolve.`, ['Ver as dívidas', 'data-ir="dividas"']);
    else if (extra > 0 && s.com.meses) add(`divida-${d.id}`, 86, 'fogo', `Pague primeiro: ${e(d.nome)}`, `${jurosDe(d) ? 'É a de juros mais altos. ' : ''}Com ${r(extra)} a mais por mês, as dívidas acabam em ${pl(s.com.meses)}${s.economia > 1 ? ` e você economiza ${r(s.economia)} de juros` : ''}.`, ['Ver a ordem', 'data-ir="dividas"']);
  } else if (D.guia?.divida === 'cara') add('contar-dividas', 88, 'fogo', 'Conte as suas dívidas ao Tino', 'Com o valor e os juros de cada uma, ele mostra qual pagar primeiro e em que mês você fica livre.', ['Começar', 'data-ir="dividas"']);

  /* gastos: o que subiu, o ritmo do mês e o que pesa */
  const c = G.compararMeses(D, hoje), vivo = G.mesAoVivo(D, hoje), sub = c?.seguido && c.subiu.find(x => x.c.grupo === 'ajustavel' && x.antes > 0 && x.dif >= Math.max(20, x.antes * .1));
  if (sub) { const a = adianta(p, sub.dif, e); add(`subiu-${sub.c.id}-${c.mes}`, 78, 'tendencia', `${e(sub.c.nome)} subiu ${r(sub.dif)} em ${nome(c.mes)}`, `Foi de ${r(sub.antes)} para ${r(sub.depois)}. ${a ? `Voltando ao que era, ${a}.` : `Voltando ao que era, são ${r(sub.dif * 12)} em um ano.`}`, ['Testar um valor', 'data-ir="raiox"']); }
  if (vivo.previsao && vivo.limite && vivo.previsao > vivo.limite * 1.03 + 10 && vivo.restam > 2) {
    const m = vivo.cats.filter(x => !x.fixa && x.limite).sort((a, b) => b.gasto / b.limite - a.gasto / a.limite)[0];
    add(`ritmo-${mes}`, 74, 'aviso', `${cap(nome(mes))} pode passar ${r(vivo.previsao - vivo.limite)} do combinado`, `${m ? `O que mais puxa é ${e(m.c.nome)}: ${r(m.gasto)} de ${r(m.limite)}. ` : ''}${vivo.porDia > 0 ? `Até ${r(vivo.porDia)} por dia, o mês fecha certo.` : 'Segure o que puder até virar o mês.'}`, ['Ver os gastos', 'data-ir="gastos"']);
  }
  const rec = G.recorrentes(D, hoje), up = rec.find(x => x.subiu);
  if (up) add(`aumento-${up.chave.replace(/\W+/g, '-')}`, 66, 'tv', `${e(up.desc)} subiu de preço`, `Passou de ${r(up.subiu)} para ${r(up.valor)}. São ${r((up.valor - up.subiu) * 12)} a mais por ano. Ainda vale a pena?`, ['Ver assinaturas', 'data-ir="raiox"']);
  else if (rec.length > 2) add('assinaturas', 44, 'tv', `${rec.length} cobranças se repetem todo mês`, `Juntas, são ${r(soma(rec.map(x => x.ano)))} por ano. Cancelar uma que você não usa já ajuda.`, ['Conferir', 'data-ir="raiox"']);
  const t = !sub && !p?.cara && G.gastoTipico(D, hoje)?.itens.filter(x => x.grupo === 'ajustavel' && x.id !== 'outros').sort((a, b) => b.valor - a.valor)[0], corte = t ? Math.round(t.valor * .2 / 5) * 5 : 0;
  if (corte >= 10) { const a = adianta(p, corte, e); add(`cortar-${t.id}`, 50, 'tendencia', `${r(corte)} a menos em ${e(t.nome)}`, `${a ? `${cap(a)}.` : `Em um ano, são ${r(corte * 12)}.`} Não é cortar tudo: é 1 real a cada 5.`, ['Testar um valor', 'data-ir="raiox"']); }

  /* objetivo e reserva */
  const o = p && !p.cara && p.etapas.find(x => x.id === 'objetivo' && !x.feita && x.noPrazo === false && x.precisa);
  if (o) add('prazo-objetivo', 70, 'bandeira', `${e(p.p.objetivo.nome)} não chega no prazo`, `Para dar tempo, seriam ${r(o.precisa)} por mês, e hoje o plano guarda ${r(p.valor)}. Dá para aumentar o valor ou mudar a data.`, ['Ver o plano', 'data-ir="plano"']);
  if (rende && rende.dif >= 10) add('rende', naPoupanca ? 76 : 40, 'moeda', naPoupanca ? `Sua reserva poderia render ${r(rende.dif)} a mais por ano` : `A reserva rende diferente em cada lugar`, `${naPoupanca ? 'Na' : `Com ${r(rende.valor)}, a`} poupança rende ${r(rende.pior)} em 12 meses. ${cap(rende.em)}, com as taxas de hoje, ${r(rende.melhor)}, já sem imposto.`, ['Comparar', 'data-ir="radar"']);

  return L.filter(s => !(D.sugestoes[s.id] > hoje)).sort((a, b) => b.peso - a.peso);
}
/* "Agora não" esconde por duas semanas */
export const DIAS_ESCONDIDA = 14;
export const limparVelhas = (S, hoje) => Object.fromEntries(Object.entries(S).filter(([, d]) => d > hoje && diasEntre(hoje, d) <= 60));
