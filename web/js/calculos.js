/* Contas do Tino. Funções puras: recebem os dados e devolvem números, sem tela nem rede.
   Regra do produto: aqui só se faz conta com o que o USUÁRIO definiu. Nada escolhe investimento por ele.
   O plano a partir da renda (quanto guardar e em que ordem) fica em plano.js. */

import { metaGuardar } from './gastos.js';

/* ---------- datas (sempre no fuso da pessoa, nunca UTC) ---------- */
const p2 = n => String(n).padStart(2, '0');
export const isoDe = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const hojeISO = () => isoDe(new Date());
export const mesDe = iso => iso.slice(0, 7);
export function addMes(m, n) { const [a, mm] = m.split('-').map(Number), t = a * 12 + mm - 1 + n; return `${Math.floor(t / 12)}-${p2(t % 12 + 1)}`; }
export function difMes(a, b) { const [y1, m1] = a.split('-').map(Number), [y2, m2] = b.split('-').map(Number); return (y2 - y1) * 12 + m2 - m1; }
export function diasEntre(a, b) { const f = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((f(b) - f(a)) / 864e5); }
const fimDoMes = m => m + '-31';

export const soma = l => l.reduce((a, b) => a + (+b || 0), 0);
const cent = v => Math.round(v * 100) / 100;

/* ---------- posição de um investimento ----------
   modo 'valor'   : a pessoa informa o saldo (caixinha, CDB, fundo...)
   modo 'cotas'   : quantidade x preço do código na bolsa
   modo 'tesouro' : quantidade x preço do título
   Movimentos: compra, venda, saldo (atualização do valor) e provento. */
export const usaQtd = ativo => ativo.modo !== 'valor';
export const emOrdem = movs => movs.map((m, i) => [m, i]).sort((a, b) => a[0].data.localeCompare(b[0].data) || a[1] - b[1]).map(x => x[0]);

export function posicao(ativo, movs, preco = null, ate = '9999-12-31') {
  const q = usaQtd(ativo);
  let qtd = 0, custo = 0, valor = 0, realizado = 0, proventos = 0, ultPreco = null, ultData = null;
  for (const m of emOrdem(movs)) {
    if (m.ativo !== ativo.id || m.data > ate) continue;
    const v = +m.valor || 0, n = +m.qtd || 0;
    if (m.tipo !== 'provento') ultData = m.data;
    if (m.tipo === 'compra') {
      custo += v;
      if (q) { qtd += n; if (n > 0) ultPreco = v / n; } else valor += v;
    } else if (m.tipo === 'venda') {
      const parte = q ? (qtd > 0 ? Math.min(1, n / qtd) : 0) : (valor > 0 ? Math.min(1, v / valor) : 0);
      realizado += v - custo * parte;
      custo -= custo * parte;
      if (q) { qtd = Math.max(0, qtd - n); if (n > 0) ultPreco = v / n; } else valor = Math.max(0, valor - v);
    } else if (m.tipo === 'saldo') {
      if (q) { if (qtd > 0) ultPreco = v / qtd; } else valor = v;
    } else if (m.tipo === 'provento') proventos += v;
  }
  if (qtd < 1e-9) qtd = 0;
  const aoVivo = q && preco != null && qtd > 0, usado = preco ?? ultPreco;
  if (q) valor = qtd * (usado || 0);
  return { qtd, custo, valor, realizado, proventos, ganho: valor - custo + realizado + proventos, precoMedio: q && qtd > 0 ? custo / qtd : null, preco: q ? usado : null, aoVivo, ultData };
}

/* primeira venda que tira mais do que havia (ou null). Serve para validar antes de salvar ou apagar */
export function vendaDescoberta(ativo, movs) {
  if (!usaQtd(ativo)) return null;
  let qtd = 0;
  for (const m of emOrdem(movs)) {
    if (m.ativo !== ativo.id) continue;
    if (m.tipo === 'compra') qtd += +m.qtd || 0;
    if (m.tipo === 'venda') { if ((+m.qtd || 0) > qtd + 1e-9) return { mov: m, havia: qtd }; qtd -= +m.qtd || 0; }
  }
  return null;
}

/* ---------- carteira inteira ---------- */
export function carteira(D, precoDe = () => null, ate) {
  const ativos = {}, classes = Object.fromEntries(D.classes.map(c => [c.id, 0]));
  let total = 0, ganho = 0, custo = 0, proventos = 0;
  for (const a of D.ativos) {
    const p = posicao(a, D.movimentos, precoDe(a), ate);
    ativos[a.id] = p; total += p.valor; ganho += p.ganho; custo += p.custo; proventos += p.proventos;
    if (a.classe in classes) classes[a.classe] += p.valor;
  }
  return { ativos, classes, total, ganho, custo, proventos };
}

/* dinheiro novo no mês: compras menos vendas. O que a pessoa já tinha ao começar não conta como aporte */
export function aporteDoMes(D, mes) {
  return cent(soma(D.movimentos.filter(m => mesDe(m.data) === mes && !m.inicial).map(m => m.tipo === 'compra' ? m.valor : m.tipo === 'venda' ? -m.valor : 0)));
}
export const proventosDoMes = (D, mes) => cent(soma(D.movimentos.filter(m => m.tipo === 'provento' && mesDe(m.data) === mes).map(m => m.valor)));

/* ---------- o mês fechado ----------
   D.meses guarda o que a pessoa informou (renda, gastos, dívida). O que ela investiu vem sempre das movimentações. */
export const registroDe = (D, mes) => D.meses.find(m => m.mes === mes) || null;
export function resumoMes(D, mes, r = registroDe(D, mes)) {
  const renda = r ? cent((+r.renda || 0) + (+r.extra || 0)) : null, gs = Object.values(r?.gastos || {}), gastos = gs.length ? cent(soma(gs)) : null;
  const divida = +r?.divida || 0, investido = aporteDoMes(D, mes), guardado = cent(investido + divida), meta = r?.meta ?? metaGuardar(D, mes);
  return { registro: r, pendente: !!r?.pendente, renda, gastos, divida, investido, guardado, meta, ok: meta > 0 ? guardado >= meta - .5 : guardado > 0, taxa: renda > 0 ? guardado / renda : null, sobra: renda == null || gastos == null ? null : cent(renda - gastos - guardado) };
}
/* meses seguidos na meta. O mês atual só conta se já bateu; se ainda não, não quebra a sequência */
export function sequencia(D, mesAtual) {
  let m = resumoMes(D, mesAtual).ok ? mesAtual : addMes(mesAtual, -1), n = 0;
  while (n < 600 && resumoMes(D, m).ok) { n++; m = addMes(m, -1); }
  return n;
}
/* meses com algo registrado, do mais novo para o mais antigo */
export const mesesComDados = D => [...new Set([...D.meses.map(m => m.mes), ...D.movimentos.filter(m => !m.inicial).map(m => mesDe(m.data))])].sort().reverse();
/* qual mês a tela "Fechar o mês" abre: gastos que ficaram para depois, o mês passado (até o dia 10) ou o atual */
export function mesParaFechar(D, hoje) {
  const atual = mesDe(hoje), ant = addMes(atual, -1), pend = D.meses.filter(m => m.pendente && m.mes < atual).map(m => m.mes).sort()[0];
  if (pend) return pend;
  const jaUsava = D.meses.some(m => m.mes <= ant) || D.movimentos.some(m => mesDe(m.data) <= ant);
  return +hoje.slice(8) <= 10 && jaUsava && !registroDe(D, ant) ? ant : atual;
}
/* o que a pessoa já tinha ao começar, pelo valor que informou, no mês em que entrou */
export function entradasIniciais(D) {
  const r = {};
  for (const a of D.ativos) {
    const ms = emOrdem(D.movimentos.filter(m => m.ativo === a.id && m.inicial)); if (!ms.length) continue;
    const mes = mesDe(ms[0].data); r[mes] = cent((r[mes] || 0) + posicao(a, ms).valor);
  }
  return r;
}
/* quanto haveria se tudo tivesse ido para o CDI, ou se só acompanhasse a inflação. taxas: { 'AAAA-MM': % do mês }.
   Sem a taxa de um mês, usa a padrão (% ao ano); no mês atual, só a parte que já passou */
export function compararIndices(D, total, hoje, cdi = {}, ipca = {}, padrao = {}) {
  if (!D.movimentos.length) return null;
  const ini = mesDe(emOrdem(D.movimentos)[0].data), fim = mesDe(hoje), E = entradasIniciais(D);
  if (fim <= ini) return null;
  let vc = 0, vi = 0;
  for (let m = ini; m <= fim; m = addMes(m, 1)) {
    const parte = m === fim ? Math.min(1, +hoje.slice(8) / 30) : 1, t = (l, anual) => 1 + (l[m] ?? taxaMensal(anual) * 100 * parte) / 100;
    if (m !== ini) { vc *= t(cdi, padrao.cdi); vi *= t(ipca, padrao.ipca); }
    const f = (E[m] || 0) + aporteDoMes(D, m); vc += f; vi += f;
  }
  return { desde: ini, real: cent(total + soma(D.movimentos.filter(m => m.tipo === 'provento').map(m => m.valor))), cdi: cent(vc), inflacao: cent(vi) };
}
/* a linha do plano no gráfico: o que havia no começo, mais o valor combinado todo mês. Devolve [início, mês 1, mês 2...] */
export function linhaDoPlano(D, meses) {
  if (!D.movimentos.length || !(D.plano.aporteMensal > 0)) return null;
  const ini = mesDe(emOrdem(D.movimentos)[0].data), E = entradasIniciais(D), r = taxaMensal(D.plano.rendimento); let v = E[ini] || 0; const l = [v];
  for (let i = 0; i < meses; i++) { v = v * (1 + r) + D.plano.aporteMensal + (i ? E[addMes(ini, i)] || 0 : 0); l.push(cent(v)); }
  return l;
}
/* regra dos 4%: quanto precisa ter para tirar x por mês sem acabar com o dinheiro */
export const paraViverDeRenda = porMes => Math.max(0, porMes || 0) * 12 / .04;

/* um ponto por mês: total e dinheiro aplicado. Usa a foto do mês quando existe; senão, o último preço conhecido na época */
export function serieMensal(D, precoDe, mesAtual = mesDe(hojeISO())) {
  if (!D.movimentos.length) return [];
  const ini = mesDe(emOrdem(D.movimentos)[0].data), n = Math.max(0, difMes(ini, mesAtual)), pts = [];
  for (let i = 0; i <= n; i++) {
    const mes = addMes(ini, i), atual = i === n;
    const aplicado = soma(D.movimentos.filter(m => m.data <= fimDoMes(mes)).map(m => m.tipo === 'compra' ? m.valor : m.tipo === 'venda' ? -m.valor : 0));
    const total = atual ? carteira(D, precoDe).total : D.fotos?.[mes]?.total ?? carteira(D, () => null, fimDoMes(mes)).total;
    pts.push({ mes, total: cent(total), aplicado: cent(aplicado) });
  }
  return pts;
}

/* ---------- divisão do aporte ----------
   1. Tipos com "completar primeiro até R$" recebem antes, na ordem em que a pessoa deixou.
   2. O resto é dividido entre os tipos com meta em %, na proporção do que falta para cada um chegar nela. */
export const somaAlvos = classes => soma(classes.map(c => c.alvo));
export const divisaoValida = classes => Math.abs(somaAlvos(classes) - 100) < 0.01;

export function distribuir(valor, classes, valores) {
  const at = { ...valores }, itens = {};
  let resto = cent(Math.max(0, +valor || 0));
  const por = (c, v, motivo) => { v = cent(v); if (v <= 0) return; (itens[c.id] ||= { classe: c.id, valor: 0, motivos: [] }); itens[c.id].valor = cent(itens[c.id].valor + v); itens[c.id].motivos.push(motivo); at[c.id] = (at[c.id] || 0) + v; resto = cent(resto - v); };
  for (const c of classes) {
    const falta = (+c.primeiroAte || 0) - (at[c.id] || 0);
    if (falta > 0.005 && resto > 0) por(c, Math.min(falta, resto), { tipo: 'primeiro', ate: +c.primeiroAte, tinha: at[c.id] || 0, falta: cent(falta) });
  }
  const com = classes.filter(c => +c.alvo > 0);
  if (resto > 0 && com.length && divisaoValida(classes)) {
    const base = soma(com.map(c => at[c.id])), alvoTotal = base + resto;
    const def = com.map(c => ({ c, d: Math.max(0, alvoTotal * c.alvo / 100 - (at[c.id] || 0)) })), sd = soma(def.map(x => x.d)), disp = resto;
    const partes = def.filter(x => x.d > 0).map(x => ({ ...x, v: cent(x.d / sd * disp) }));
    /* o centavo do arredondamento vai para a maior parte, para a soma bater */
    if (partes.length) partes.reduce((a, b) => b.v > a.v ? b : a).v += cent(disp - soma(partes.map(x => x.v)));
    partes.forEach(({ c, d, v }) => por(c, v, { tipo: 'alvo', alvo: +c.alvo, atual: base > 0 ? (at[c.id] || 0) / base * 100 : 0, falta: cent(d) }));
  }
  return { itens: classes.map(c => itens[c.id]).filter(Boolean), sobra: resto };
}

/* quanto cada tipo está longe da meta, em pontos percentuais. Só entram os tipos com meta */
export function desvios(classes, valores) {
  const com = classes.filter(c => +c.alvo > 0), base = soma(com.map(c => valores[c.id]));
  return com.map(c => { const atual = base > 0 ? (valores[c.id] || 0) / base * 100 : 0; return { classe: c.id, atual, alvo: +c.alvo, dif: base > 0 ? atual - c.alvo : 0 }; });
}

/* ---------- metas e simulador ---------- */
export const taxaMensal = anual => Math.pow(1 + (+anual || 0) / 100, 1 / 12) - 1;
export function projetar(P0, aporte, anual, meses, crescAnual = 0) {
  const r = taxaMensal(anual); let v = P0, a = aporte, colocado = P0;
  for (let m = 0; m < meses; m++) { if (m && m % 12 === 0) a *= 1 + crescAnual; v = v * (1 + r) + a; colocado += a; }
  return { v, colocado };
}
export function mesesAte(alvo, P0, aporte, anual) {
  const r = taxaMensal(anual); let v = P0;
  for (let m = 0; m <= 720; m++) { if (v >= alvo - 0.005) return m; v = v * (1 + r) + aporte; }
  return null;
}
export function aporteNecessario(alvo, P0, meses, anual) {
  if (P0 >= alvo) return 0;
  if (meses <= 0) return null;
  const r = taxaMensal(anual);
  if (Math.abs(r) < 1e-12) return (alvo - P0) / meses;
  const f = Math.pow(1 + r, meses);
  return Math.max(0, (alvo - P0 * f) * r / (f - 1));
}
export function valorDaMeta(meta, C) {
  const [t, id] = String(meta.conta || 'tudo').split(':');
  return t === 'classe' ? C.classes[id] || 0 : t === 'ativo' ? C.ativos[id]?.valor || 0 : C.total;
}

/* ---------- comparador de renda fixa ---------- */
export const aliquotaIR = dias => dias <= 180 ? 22.5 : dias <= 360 ? 20 : dias <= 720 ? 17.5 : 15;
export function comparar(valor, meses, opcoes) {
  const ir = aliquotaIR(Math.round(meses * 30.42));
  return opcoes.map(o => { const bruto = valor * (Math.pow(1 + o.anual / 100, meses / 12) - 1); return { ...o, ir: o.isento ? 0 : ir, bruto, liquido: o.isento ? bruto : bruto * (1 - ir / 100) }; }).sort((a, b) => b.liquido - a.liquido);
}
