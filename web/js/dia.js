/* O dia a dia: quanto ainda dá para gastar hoje, a semana, a retrospectiva e as metas do ano.
   Só contas, sem tela (testadas em testes/dia.test.mjs). As telas ficam em telas/hoje.js, telas/retro.js e telas/metasano.js. */
import { hojeISO, mesDe, addMes, diasEntre, soma, aporteDoMes, resumoMes, isoDe } from './calculos.js';
import { mesAoVivo, ehFixa, metaGuardar, catDe, guardadoNoMes, pixPessoas, pixEntre } from './gastos.js';
import { rendaDoMes } from './vida.js';
import { ateReceber } from './contas.js';
import { parcelasDoMes } from './cartoes.js';

const cent = v => Math.round(v * 100) / 100;
const semAcento = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const LETRAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
export const diaMais = (iso, n) => { const [a, m, d] = iso.split('-').map(Number); return isoDe(new Date(a, m - 1, d + n)); };
/* da 2ª parcela em diante já estava combinado: não é gasto daquele dia */
const variavel = (D, l) => !ehFixa(D, l.cat) && !(l.parc && l.parc[0] > 1);
export const doDia = (D, dia) => cent(soma(D.lancamentos.filter(l => l.data === dia && variavel(D, l)).map(l => l.valor)));

/* As contas fixas do mês: o que a pessoa respondeu no começo ou, sem resposta, as contas a vencer cadastradas */
export function fixasDoMes(D) {
  if (D.guia?.fixas != null) return D.guia.fixas;
  const c = soma(D.contas.filter(x => !x.uma).map(x => x.valor));
  return c > 0 ? cent(c) : null;
}

/* as parcelas do mês, já lançadas ou não. A 1ª parcela de uma compra em categoria do dia a dia fica fora: ela já conta como gasto do dia */
export const parcelasNovas = (D, mes) => cent(soma(parcelasDoMes(D, mes).filter(x => !(x.lancada && x.k === 1 && !ehFixa(D, x.p.cat))).map(x => x.valor)));

/* o que já foi guardado no mês: o maior entre a Carteira e o extrato, para não contar duas vezes.
   O bot não tem a Carteira: recebe o número pronto em D.guardadoMes */
export const guardadoMes = (D, mes) => D.guardadoMes?.[mes] ?? cent(Math.max(D.movimentos ? aporteDoMes(D, mes) : 0, D.guardados ? guardadoNoMes(D, mes).total : 0, 0));

/* ---------- quanto dá para gastar hoje ----------
   1. Com o saldo da conta em dia (modo 'saldo'): o dinheiro de verdade, menos as contas que vencem e o que falta guardar,
      dividido pelos dias até o próximo dinheiro.
   2. Com limites por categoria: a conta de "Meus gastos" (mesAoVivo). É o combinado no plano, não o saldo.
   3. Sem eles, o pote: o que ganha, menos o que o plano guarda, menos as contas fixas. Também é o combinado. */
export function poteDoDia(D, hoje = hojeISO()) {
  const v = mesAoVivo(D, hoje), { mes, dia, desde } = v, gHoje = doDia(D, hoje);
  let { dias, restam } = v, parcelas = v.parcelas, modo = null, pote = null, pode = null, conta = null, inicio = desde;
  const A = D.caixa ? ateReceber(D, hoje) : null;
  if (A?.saldo && !A.saldo.velho) {
    modo = 'saldo';
    const meta = metaGuardar(D, mes), guardar = cent(Math.max(0, meta - guardadoMes(D, mes)));
    pode = cent(A.saldo.valor - A.falta - A.noCartao - guardar);
    restam = A.dias;
    /* desde o dia do saldo: o que dava naquele dia, para o ritmo e o limite de um dia */
    const gDepois = cent(D.caixa.valor - A.saldo.valor - A.saldo.faturas + A.noCartao);
    pote = cent(pode + gDepois); dias = restam + diasEntre(D.caixa.em, hoje); inicio = 1;
    conta = { saldo: A.saldo.valor, em: D.caixa.em, contas: A.falta, nContas: A.abertas.length, noCartao: A.noCartao, guardar, recebe: A.recebe, fim: A.fim };
  } else if (v.porDia != null) {
    modo = 'limites';
    const lVar = soma(v.cats.filter(x => !x.fixa).map(x => x.limite));
    pote = cent(desde > 1 ? lVar * (dias - desde + 1) / dias : lVar);
    pode = cent(v.porDia * restam);
    if (v.livre != null && v.livre < 0) pode = cent(v.livre);
  } else {
    const renda = rendaDoMes(D), fixas = fixasDoMes(D);   /* com o salário de si mesmo ligado, o dia a dia usa o salário */
    if (renda > 0 && fixas != null) {
      modo = 'pote';
      const cheio = Math.max(0, renda - (D.plano.aporteMensal || 0) - fixas);
      pote = cent(desde > 1 ? cheio * (dias - desde + 1) / dias : cheio);
      const gVar = soma(D.lancamentos.filter(l => mesDe(l.data) === mes && variavel(D, l)).map(l => l.valor));
      parcelas = parcelasNovas(D, mes);
      pode = cent(pote - gVar - parcelas + pixPessoas(D, mes).desconto);   // o Pix que voltou não é gasto
    }
  }
  const limDia = modo ? Math.max(0, pote) / Math.max(1, dias - inicio + 1) : null;
  const r = { modo, conta, parcelas: modo === 'saldo' ? 0 : parcelas, velho: !!A?.saldo?.velho, mes, dia, dias, restam, pote, pode, gastoHoje: gHoje, porDia: null, amanha: null, limDia, limiteHoje: null, estado: 'sem', ritmo: null, semana: semana(D, hoje, limDia) };
  if (!modo) return r;
  r.porDia = Math.max(0, pode / restam);
  r.amanha = restam > 1 ? Math.max(0, pode) / (restam - 1) : null;   // null: amanhã já é outro mês
  r.limiteHoje = Math.max(0, (pode + gHoje) / restam);
  r.estado = pode + gHoje <= .5 ? 'acabou' : gHoje < .01 ? 'zero' : gHoje <= r.limiteHoje * .8 ? 'ok' : gHoje <= r.limiteHoje + .005 ? 'perto' : 'passou';
  /* hoje segue o cartão do dia (que conta a folga do mês), para a barra e o cartão nunca discordarem */
  const h = r.semana[6]; if (h && h.estado !== 'antes') h.estado = r.estado === 'zero' ? 'zero' : r.estado === 'passou' || (r.estado === 'acabou' && gHoje > .009) ? 'passou' : gHoje < .01 ? 'zero' : 'ok';
  const sobra = pote > 0 ? pode / pote : 0, tempo = restam / Math.max(1, dias - inicio + 1);
  r.ritmo = pode <= .5 ? 'acabou' : sobra >= tempo + .05 ? 'folga' : sobra >= tempo - .1 ? 'ritmo' : 'apertado';
  return r;
}

/* os últimos 7 dias, com o limite médio de um dia. 'antes' = antes de a pessoa começar a usar o Tino */
export function semana(D, hoje, limDia) {
  const inicio = D.vistos?.inicio || D.lancamentos[0]?.data || hoje;
  return Array.from({ length: 7 }, (_, i) => {
    const d = diaMais(hoje, i - 6), v = doDia(D, d), [a, m, dd] = d.split('-').map(Number);
    const estado = d < inicio && !v ? 'antes' : limDia == null ? (v ? 'ok' : 'zero') : v < .01 ? 'zero' : v <= limDia + .005 ? 'ok' : 'passou';
    return { d, letra: LETRAS[new Date(a, m - 1, dd).getDay()], v, estado, hoje: d === hoje };
  });
}

/* dias até o próximo pagamento (null sem o dia) */
export function diasAtePagamento(D, hoje = hojeISO()) {
  const p = D.plano.diaAporte; if (!p) return null;
  const [a, m, d] = hoje.split('-').map(Number), ult = (y, mm) => new Date(y, mm, 0).getDate();
  if (d <= Math.min(p, ult(a, m))) return Math.min(p, ult(a, m)) - d;
  const prox = new Date(a, m, Math.min(p, ult(a, m + 1)));
  return diasEntre(hoje, isoDe(prox));
}

/* ---------- resumo da semana: os 7 dias até ontem contra os 7 anteriores ---------- */
export function resumoSemana(D, hoje = hojeISO()) {
  const fim = diaMais(hoje, -1), ini = diaMais(hoje, -7), antes = [diaMais(hoje, -14), diaMais(hoje, -8)];
  const de = (a, b) => D.lancamentos.filter(l => l.data >= a && l.data <= b && variavel(D, l));
  const pixS = pixEntre(D, ini, fim).desconto, L = de(ini, fim), total = cent(soma(L.map(l => l.valor)) - pixS), anterior = cent(soma(de(...antes).map(l => l.valor)) - pixEntre(D, ...antes).desconto);
  const porCat = {}; L.forEach(l => { const c = catDe(l.cat, D.orcamento); porCat[c.id] = { nome: c.nome, v: cent((porCat[c.id]?.v || 0) + l.valor) }; }); if (porCat.pessoas) porCat.pessoas.v = cent(porCat.pessoas.v - pixS);
  const top = Object.values(porCat).sort((a, b) => b.v - a.v)[0] || null;
  const guardado = cent(soma(D.movimentos.filter(m => !m.inicial && m.data >= ini && m.data <= fim).map(m => m.tipo === 'compra' ? m.valor : m.tipo === 'venda' ? -m.valor : 0)));
  const lim = poteDoDia(D, hoje).limDia;   // o mesmo limite das bolinhas
  const dias = Array.from({ length: 7 }, (_, i) => diaMais(ini, i)), noLimite = lim == null ? null : dias.filter(d => doDia(D, d) <= lim + .005).length;
  const zerados = dias.filter(d => doDia(D, d) < .01).length;
  return { ini, fim, total, anterior, top, guardado, noLimite, zerados, n: L.length, desejos: D.desejos.filter(d => d.comprado && d.comprado >= ini && d.comprado <= fim).map(d => d.nome) };
}

/* ---------- retrospectiva de um mês ou de um ano ---------- */
const lugar = d => semAcento(d || '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 3).join(' ');
const MIUDAS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'em', 'na', 'no', 'com']);
const bonito = s => s.split(' ').map((w, i) => i && MIUDAS.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
export function retrospectiva(D, periodo, hoje = hojeISO()) {
  const ano = periodo.length === 4, ini = ano ? `${periodo}-01-01` : `${periodo}-01`, ultimo = ano ? `${periodo}-12-31` : `${periodo}-${new Date(+periodo.slice(0, 4), +periodo.slice(5), 0).getDate()}`;
  const fim = ultimo < hoje ? ultimo : hoje, L = D.lancamentos.filter(l => l.data >= ini && l.data <= fim);
  if (L.length < 5) return null;
  const desde = L[0].data, dias = diasEntre(desde, fim) + 1, meses = []; for (let m = mesDe(desde); m <= mesDe(fim); m = addMes(m, 1)) meses.push(m);
  const pixM = Object.fromEntries(meses.map(m => [m, pixPessoas(D, m).desconto])), pixT = soma(Object.values(pixM)), total = cent(soma(L.map(l => l.valor)) - pixT);   // Pix com pessoas: só a diferença é gasto
  const porCat = {}; L.forEach(l => { const c = catDe(l.cat, D.orcamento); porCat[c.id] = { id: c.id, nome: c.nome, v: cent((porCat[c.id]?.v || 0) + l.valor) }; }); if (porCat.pessoas && (porCat.pessoas.v = cent(porCat.pessoas.v - pixT)) < .01) delete porCat.pessoas;
  const grupos = Object.values(porCat).sort((a, b) => b.v - a.v);
  const maior = L.reduce((a, b) => b.valor > a.valor ? b : a);
  const vezes = {}; L.filter(l => l.desc && l.cat !== 'pessoas').forEach(l => { const k = lugar(l.desc); if (k.length > 2) vezes[k] = (vezes[k] || 0) + 1; });
  const [lg, nv] = Object.entries(vezes).sort((a, b) => b[1] - a[1])[0] || [];
  const comGasto = new Set(L.map(l => l.data));
  const porMes = Object.fromEntries(meses.map(m => [m, cent(soma(L.filter(l => mesDe(l.data) === m).map(l => l.valor)) - pixM[m])]));
  const cheios = meses.filter(m => m > mesDe(desde) && m < mesDe(hoje));
  const guardado = cent(soma(meses.map(m => aporteDoMes(D, m))));
  return {
    periodo, ano, ini: desde, fim, dias, total, n: L.length, porDia: total / dias, grupos: grupos.slice(0, 3), maior: { nome: maior.desc || catDe(maior.cat, D.orcamento).nome, valor: maior.valor, data: maior.data },
    lugar: nv >= 3 ? { nome: bonito(lg), vezes: nv } : null, semGastar: dias - comGasto.size, porMes, economico: cheios.length > 1 ? cheios.reduce((a, b) => porMes[b] < porMes[a] ? b : a) : null,
    guardado, desejos: D.desejos.filter(d => d.comprado && d.comprado >= ini && d.comprado <= fim).map(d => d.nome),
    racha: D.racha.filter(r => r.pago && r.pago >= ini && r.pago <= fim).length,
    marcas: Array.from({ length: Math.min(dias, 366) }, (_, i) => comGasto.has(diaMais(desde, i)) ? 1 : 0),
    nCats: grupos.length, amigos: amigosDoPeriodo(D, ini, fim),
    invest: investDoPeriodo(D, ini, fim), curiosas: curiosidades(L, porCat),
  };
}
/* o que a pessoa investiu no período: o que ela mesma registrou (nunca uma sugestão do Tino) */
function investDoPeriodo(D, ini, fim) {
  const M = (D.movimentos || []).filter(m => !m.inicial && m.data >= ini && m.data <= fim), ativo = id => (D.ativos || []).find(a => a.id === id);
  const C = M.filter(m => m.tipo === 'compra'), V = M.filter(m => m.tipo === 'venda');
  const total = cent(soma(C.map(m => m.valor)) - soma(V.map(m => m.valor))), rendeu = cent(soma(M.filter(m => m.tipo === 'provento').map(m => m.valor)));
  const porA = {}, porC = {};
  C.forEach(m => { const a = ativo(m.ativo); if (!a) return; const c = (D.classes || []).find(x => x.id === a.classe);
    porA[a.id] = { nome: a.nome, classe: c?.nome || '', v: cent((porA[a.id]?.v || 0) + m.valor) };
    if (c) porC[c.id] = { nome: c.nome, cor: c.cor, v: cent((porC[c.id]?.v || 0) + m.valor) }; });
  const meses = [...new Set(C.map(m => mesDe(m.data)))].sort();
  let seq = 0, melhor = 0, ant = null; meses.forEach(m => { seq = ant && addMes(ant, 1) === m ? seq + 1 : 1; melhor = Math.max(melhor, seq); ant = m; });
  const antes = (D.movimentos || []).some(m => m.tipo === 'compra' && m.data < ini && !m.inicial) || (D.movimentos || []).some(m => m.inicial && m.data < ini);
  const acumulado = cent(soma((D.movimentos || []).filter(m => m.data <= fim).map(m => m.tipo === 'compra' ? m.valor : m.tipo === 'venda' ? -m.valor : 0)));
  return { total, aportes: C.length, meses: meses.length, seguidos: melhor, rendeu, primeiro: !antes && C.length > 0, acumulado,
    ativos: Object.values(porA).sort((a, b) => b.v - a.v).slice(0, 5), classes: Object.values(porC).sort((a, b) => b.v - a.v) };
}
/* fatos divertidos dos gastos: o dia da semana preferido, o gasto que mais se repete e o delivery em pizzas */
const DIAS_SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
function curiosidades(L, porCat) {
  const sem = Array(7).fill(0); L.forEach(l => { const [a, m, d] = l.data.split('-').map(Number); sem[new Date(a, m - 1, d).getDay()] += l.valor; });
  const iD = sem.indexOf(Math.max(...sem)), rep = {}; L.filter(l => l.desc).forEach(l => { const k = l.desc.trim(); rep[k] = (rep[k] || 0) + 1; });
  const [rd, rn] = Object.entries(rep).sort((a, b) => b[1] - a[1])[0] || [];
  return { dia: DIAS_SEMANA[iD], diaV: cent(sem[iD]), repetido: rn >= 3 ? { nome: rd, vezes: rn } : null, pizzas: porCat.delivery ? Math.floor(porCat.delivery.v / 45) : 0 };
}
/* as conquistas do período: cada uma é algo que a pessoa fez de verdade, contado pelos próprios dados */
export function conquistas(r, extra = {}) {
  if (!r) return [];
  const I = r.invest || {}, am = r.amigos || {}, L = [];
  const marco = [100000, 50000, 25000, 10000, 5000, 1000].find(v => I.acumulado >= v && I.acumulado - Math.max(0, I.total) < v);
  if (I.primeiro) L.push({ id: 'primeiro', ic: 'bandeira', t: 'Primeiro investimento', x: 'O passo mais difícil já foi.' });
  if (marco) L.push({ id: 'marco', ic: 'cofre', t: `Passou de R$ ${marco.toLocaleString('pt-BR')} investidos`, x: 'E continua subindo.' });
  if (I.seguidos >= 3) L.push({ id: 'seguidos', ic: 'fogo', t: `${I.seguidos} meses seguidos investindo`, x: 'Constância é o segredo.' });
  if (I.rendeu > 0) L.push({ id: 'rendeu', ic: 'moeda', t: 'Dinheiro trabalhando por você', x: 'Recebeu rendimentos e dividendos.' });
  if (extra.reserva) L.push({ id: 'reserva', ic: 'escudo', t: 'Reserva completa', x: 'Imprevisto não te derruba.' });
  if (extra.metas) L.push({ id: 'metas', ic: 'ok', t: `${extra.metas} ${extra.metas === 1 ? 'meta cumprida' : 'metas cumpridas'}`, x: 'Do jeito que você combinou.' });
  r.desejos.forEach(d => L.push({ id: 'desejo', ic: 'presente', t: `Realizou: ${d}`, x: 'Juntou antes de comprar.' }));
  if (r.semGastar >= 30) L.push({ id: 'zen', ic: 'sol', t: `${r.semGastar} dias sem gastar`, x: 'Mais de um mês inteiro, somando tudo.' });
  if (r.n >= 100) L.push({ id: 'anotador', ic: 'lista', t: `${r.n} gastos anotados`, x: 'Sabe para onde vai cada real.' });
  if ((am.contas || 0) + (am.roles || 0) >= 3) L.push({ id: 'parceiro', ic: 'pessoas', t: 'Parceiro de rolê', x: `${am.contas + am.roles} contas divididas sem confusão.` });
  if (extra.semDivida) L.push({ id: 'divida', ic: 'ok', t: 'Quitou uma dívida', x: 'Um peso a menos.' });
  return L.slice(0, 9);
}
/* o que aconteceu com os amigos no período: contas divididas, rolês e com quantas pessoas */
function amigosDoPeriodo(D, ini, fim) {
  const R = (D.racha || []).filter(r => r.data >= ini && r.data <= fim), O = (D.roles || []).filter(r => r.data >= ini && r.data <= fim);
  const gente = new Set([...R.map(r => r.pessoa), ...O.flatMap(r => r.pessoas)].map(n => semAcento(n).trim()));
  return { contas: R.length, roles: O.length, pessoas: gente.size };
}
/* o estilo do ano: o traço que mais aparece. Sempre um elogio: a retrospectiva é para dar vontade de continuar */
export function estiloDoAno(r) {
  if (!r) return null;
  const am = r.amigos || { contas: 0, roles: 0, pessoas: 0 };
  const L = [
    r.guardado > 0 && r.guardado >= r.total * .2 && { id: 'guardiao', nome: 'O Guardião', ic: 'cofre', frase: 'Antes de gastar, você separou. Quem guarda assim chega mais longe.' },
    am.contas + am.roles >= 5 && { id: 'rolezeiro', nome: 'O Parceiro', ic: 'pessoas', frase: `Dividiu ${am.contas + am.roles} contas e rolês com ${am.pessoas} ${am.pessoas === 1 ? 'pessoa' : 'pessoas'} sem perder um centavo.` },
    r.semGastar >= r.dias / 4 && { id: 'zen', nome: 'O Zen', ic: 'sol', frase: `${r.semGastar} dias sem gastar nada. Calma que vale dinheiro.` },
    r.desejos.length > 0 && { id: 'realizador', nome: 'O Realizador', ic: 'presente', frase: `Juntou e realizou: ${r.desejos.slice(0, 2).join(' e ')}.` },
    r.lugar && r.lugar.vezes >= 8 && { id: 'fiel', nome: 'O Fiel', ic: 'coracao', frase: `${r.lugar.vezes} vezes em ${r.lugar.nome}. Isso é amor.` },
  ].filter(Boolean);
  return L[0] || { id: 'explorador', nome: 'O Explorador', ic: 'aviao', frase: `Seu dinheiro passou por ${r.nCats} cantos diferentes. Agora você sabe para onde ele vai.` };
}

/* ---------- metas do ano ----------
   reserva: completar a reserva até um mês. guardar: guardar o valor todo mês. limite: gastar até o valor em pelo menos N meses. juntar: chegar a um total guardado.
   propria: a pessoa escreve o nome. Com valor, ela diz quanto já tem; sem valor, marca quando fizer.
   tem: { reserva, alvoReserva, total } vem da carteira (quem chama passa, para isto continuar sem tela) */
export const TIPOS_META = {
  reserva: 'Completar a reserva', guardar: 'Guardar todo mês', limite: 'Ficar no limite de gastos', juntar: 'Juntar um total', propria: 'Meta sua',
};
export function gastoDoMes(D, mes) {
  const r = resumoMes(D, mes);
  if (r.gastos != null) return r.gastos;
  const l = D.lancamentos.filter(x => mesDe(x.data) === mes);
  return l.length ? cent(soma(l.map(x => x.valor)) - pixPessoas(D, mes).desconto) : null;
}
export function situacaoMetas(D, tem, hoje = hojeISO()) {
  const M = D.metasAno; if (!M?.metas?.length) return [];
  /* meta escolhida no meio do ano conta a partir do mês em que foi escolhida */
  const ano = M.ano, mesH = mesDe(hoje), ini = M.desde && M.desde.slice(0, 4) === String(ano) ? M.desde : `${ano}-01`, comecou = mesH >= ini;
  const doAno = Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}`).filter(m => m >= ini), nM = doAno.length;
  const fechados = doAno.filter(m => m < mesH);
  return M.metas.map(g => {
    const x = { id: g.id, tipo: g.tipo, nome: TIPOS_META[g.tipo], f: 0, estado: 'ritmo', curto: '', valor: g.valor };
    if (g.tipo === 'reserva' || g.tipo === 'juntar') {
      const alvo = g.tipo === 'reserva' ? (g.valor || tem.alvoReserva) : g.valor, v = g.tipo === 'reserva' ? tem.reserva : tem.total;
      x.alvo = alvo; x.tem = v; x.f = alvo > 0 ? Math.min(1, v / alvo) : 0;
      const prazo = g.ate || `${ano}-12`, meses = Math.max(1, (+prazo.slice(0, 4) - +mesH.slice(0, 4)) * 12 + +prazo.slice(5) - +mesH.slice(5) + 1);
      x.prazo = prazo; x.porMes = alvo > v ? cent((alvo - v) / meses) : 0;
      x.estado = x.f >= .999 ? 'feita' : mesH > prazo ? 'falhou' : !(D.plano.aporteMensal > 0) || x.porMes <= D.plano.aporteMensal + .5 ? 'ritmo' : 'atrasada';
      x.curto = x.estado === 'feita' ? 'feita' : `${Math.floor(x.f * 100)}%`;
      if (g.tipo === 'reserva') x.nome = 'Reserva completa';
      return x;
    }
    if (g.tipo === 'propria') {
      const v = g.tem || 0, prazo = g.ate || `${ano}-12`, meses = Math.max(1, (+prazo.slice(0, 4) - +mesH.slice(0, 4)) * 12 + +prazo.slice(5) - +mesH.slice(5) + 1), feita = !!g.feita || (g.valor > 0 && v >= g.valor - .005);
      return Object.assign(x, { nome: g.nome, alvo: g.valor || null, tem: v, prazo, f: feita ? 1 : g.valor > 0 ? v / g.valor : 0, porMes: g.valor > v ? cent((g.valor - v) / meses) : 0,
        estado: feita ? 'feita' : mesH > `${ano}-12` ? 'falhou' : mesH > prazo ? 'passou' : 'andando', curto: feita ? 'feita' : g.valor > 0 ? `${Math.floor(v / g.valor * 100)}%` : 'a fazer' });
    }
    const valor = g.valor || (g.tipo === 'guardar' ? D.plano.aporteMensal : null) || 0, alvo = g.tipo === 'guardar' ? nM : Math.min(g.minimo || 10, nM);
    const bate = m => g.tipo === 'guardar' ? aporteDoMes(D, m) >= valor * .95 : (v => v != null && v <= valor + .5)(gastoDoMes(D, m));
    const feitos = fechados.filter(bate).length, perdidos = fechados.length - feitos;
    Object.assign(x, { alvo, feitos, perdidos, valorMes: valor, f: Math.min(1, feitos / alvo) });
    x.estado = !comecou ? 'antes' : feitos >= alvo ? 'feita' : (g.tipo === 'guardar' ? perdidos > 0 : perdidos > nM - alvo) ? 'falhou' : 'ritmo';
    x.curto = x.estado === 'antes' ? 'ainda não' : `${feitos} de ${alvo}`;
    if (g.tipo === 'guardar') x.agora = aporteDoMes(D, mesH); else x.agora = gastoDoMes(D, mesH);
    return x;
  });
}
/* metas que o Tino sugere para o ano, a partir do plano da pessoa. Ela escolhe quais quer */
export function metasSugeridas(D, tem, ano) {
  const L = [], ap = D.plano.aporteMensal, lim = soma(D.orcamento.map(c => c.limite || 0)) || (D.guia?.renda && ap != null ? D.guia.renda - ap : null);
  if (tem.alvoReserva > 0 && tem.reserva < tem.alvoReserva) L.push({ tipo: 'reserva', valor: tem.alvoReserva, ate: `${ano}-${tem.alvoReserva - tem.reserva <= (ap || 0) * 6 ? '06' : '12'}` });
  if (ap > 0) L.push({ tipo: 'guardar', valor: ap });
  if (lim > 0) L.push({ tipo: 'limite', valor: Math.round(lim), minimo: 10 });
  const prox = [1000, 5000, 10000, 25000, 50000, 100000].find(v => v > tem.total + 100);
  if (prox) L.push({ tipo: 'juntar', valor: prox, ate: `${ano}-12` });
  return L;
}

/* ---------- "posso comprar isso?" ----------
   Compara o preço com o que ainda dá hoje e no mês. diasDeFolga: quantos dias do dia a dia o preço custa */
export function possoComprar(D, preco, hoje = hojeISO()) {
  const P = poteDoDia(D, hoje); if (!P.modo || !(preco > 0)) return null;
  const restaHoje = Math.max(0, P.limiteHoje - P.gastoHoje), depois = cent(P.pode - preco);
  return {
    preco, restaHoje: cent(restaHoje), cabeHoje: preco <= restaHoje + .005, cabeMes: depois >= -.005, passaMes: depois < -.005 ? cent(-depois) : 0,
    sobraMes: cent(Math.max(0, depois)), porDiaAntes: P.amanha, porDiaDepois: P.restam > 1 ? cent(Math.max(0, depois) / (P.restam - 1)) : null,
    diasDeFolga: P.limDia > 0 ? Math.round(preco / P.limDia * 10) / 10 : null, ultimoDia: P.restam <= 1,
  };
}

/* ---------- o mês em 4 números (Entrou, Gastou, Guardou, Pode gastar) e a conta do "pode gastar", linha por linha ----------
   É a mesma conta na Hoje e em Meus gastos: um número de "pode gastar" só, no app inteiro. */
export function mesEmNumeros(D, hoje = hojeISO()) {
  const P = poteDoDia(D, hoje), mes = P.mes, L = D.lancamentos.filter(l => mesDe(l.data) === mes);
  /* o que entrou: o que a pessoa anotou ou, sem nada anotado, a renda do plano. Extra (13º, férias...) soma por cima */
  const ent = (D.entradas || []).filter(e => mesDe(e.data) === mes), renda = rendaDoMes(D), ex = ent.filter(e => e.tipo && e.tipo !== 'pessoa'), reg = ent.filter(e => !e.tipo), extra = cent(soma(ex.map(e => e.valor))), pix = pixPessoas(D, mes), pessoas = pix.sobra;   // dos Pix de pessoas, só a sobra é dinheiro que entrou
  const base = reg.length ? { v: cent(soma(reg.map(e => e.valor))), plano: false } : renda > 0 ? { v: renda, plano: true } : null;
  const entrou = base || extra || pessoas ? { v: cent((base?.v || 0) + extra + pessoas), plano: !!base?.plano, base: base?.v || 0, extra, extras: [...new Set(ex.map(e => e.tipo))], ...(pessoas ? { pessoas } : {}) } : null;
  const gastou = cent(soma(L.map(l => l.valor)) - pix.desconto), fixas = cent(soma(L.filter(l => ehFixa(D, l.cat)).map(l => l.valor)));
  /* o que a pessoa registrou na Carteira ou o que o extrato mostrou indo para investimento: o maior, para não contar duas vezes */
  const guardou = guardadoMes(D, mes), meta = metaGuardar(D, mes), k = P.conta, ate = k?.recebe ? `até dia ${+k.recebe.slice(8)}` : 'até o fim do mês';
  const conta = !P.modo ? [] : P.modo === 'saldo'
    ? [['Na conta agora', k.saldo], ...(k.contas > .005 ? [[`Menos contas que vencem ${ate}`, -k.contas]] : []), ...(k.guardar > .005 ? [['Menos o que falta guardar no mês', -k.guardar]] : []), ...(k.noCartao > .005 ? [['Menos o que passou no cartão e vence depois', -k.noCartao]] : []), [`Livre ${ate}`, P.pode, 'soma']]
    : [...(P.modo === 'pote' ? [['Entra no mês (o que você disse no plano)', renda], ['Menos o que você guarda', -meta], ['Menos as contas do mês', -(fixasDoMes(D) || 0)], ['Combinado pro dia a dia', P.pote, 'soma']] : [['Combinado no plano pro dia a dia (seus limites)', P.pote, 'soma']]), ...(P.parcelas > .005 ? [['Menos as parcelas do mês', -P.parcelas]] : []), ['Menos o que já gastou no dia a dia', -cent(Math.max(0, P.pote - P.pode - P.parcelas))], [P.pode < -.5 ? 'Passou do combinado' : 'Sobra do combinado', P.pode, 'soma']];
  return { P, mes, entrou, gastou, fixas, guardou, meta, pode: P.modo ? P.pode : null, porDia: P.modo ? P.limiteHoje : null, hoje: P.modo ? Math.max(0, P.limiteHoje - P.gastoHoje) : null, conta };
}

/* dias "de boa" no mês: os dias, até hoje, em que o dia a dia ficou dentro do limite de um dia */
export function diasDeBoa(D, hoje = hojeISO()) {
  const P = poteDoDia(D, hoje); if (!P.limDia) return null;
  const ini = D.lancamentos.filter(l => mesDe(l.data) === P.mes).map(l => +l.data.slice(8)).sort((a, b) => a - b)[0] ?? P.dia;
  let boa = 0, total = 0;
  for (let d = Math.min(ini, P.dia); d <= P.dia; d++) { const dia = `${P.mes}-${String(d).padStart(2, '0')}`; total++; if (doDia(D, dia) <= P.limDia + .005) boa++; }
  return { boa, total };
}
