/* Dinheiro com amigos: as contas, sem tela (testadas em testes/amigos.test.mjs). A tela fica em telas/amigos.js.
   "eu" é sempre a pessoa que usa o app. */

const cent = v => Math.round(v * 100) / 100;
export const chave = n => String(n).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

/* o que está aberto, por pessoa: quem te deve (racha e emprestei) e para quem você deve */
export function abertos(racha) {
  const junta = L => {
    const por = {};
    L.forEach(r => { const k = Object.keys(por).find(n => chave(n) === chave(r.pessoa)) || r.pessoa; (por[k] ||= []).push(r); });
    return Object.entries(por).map(([pessoa, itens]) => ({ pessoa, itens, total: cent(itens.reduce((t, r) => t + r.valor, 0)) })).sort((a, b) => b.total - a.total);
  };
  const ab = racha.filter(r => !r.pago);
  const meDevem = junta(ab.filter(r => r.tipo !== 'devo')), devo = junta(ab.filter(r => r.tipo === 'devo'));
  return { meDevem, devo, aReceber: cent(meDevem.reduce((t, p) => t + p.total, 0)), aPagar: cent(devo.reduce((t, p) => t + p.total, 0)) };
}

/* ---------- conta dividida pelo que cada um consumiu ----------
   itens: [{ valor, quem: ['eu', 'Ana'] }]; quem vazio = todo mundo. A taxa (em %) acompanha o consumo de cada um.
   A soma das partes dá sempre o total, no centavo: o que sobra do arredondamento vai para quem perdeu mais nele, e no empate para você. */
export function porConsumo(itens, pessoas, taxa = 0) {
  const todos = ['eu', ...pessoas], bruto = Object.fromEntries(todos.map(p => [p, 0]));
  let soma = 0;
  itens.forEach(i => { const c = Math.round(i.valor * 100), q = todos.filter(p => i.quem.includes(p)), L = q.length ? q : todos; soma += c; L.forEach(p => { bruto[p] += c / L.length; }); });
  const k = 1 + taxa / 100, total = Math.round(soma * k + 1e-6), base = Object.fromEntries(todos.map(p => [p, Math.floor(bruto[p] * k + 1e-6)]));
  let falta = total - todos.reduce((t, p) => t + base[p], 0);
  const resto = todos.filter(p => bruto[p] > 0).map(p => ({ p, r: Math.round((bruto[p] * k - base[p]) * 1e6) })).sort((a, b) => b.r - a.r);
  for (let i = 0; falta > 0 && resto.length; i++, falta--) base[resto[i % resto.length].p]++;
  return { subtotal: soma / 100, taxa: (total - soma) / 100, total: total / 100, partes: Object.fromEntries(todos.map(p => [p, base[p] / 100])) };
}

/* a notinha lida da foto: a prova é a própria notinha. bate: true, false ou null (ela não mostra o total) */
const reais = s => { const v = +String(s || '').replace(/\./g, '').replace(',', '.'); return v > 0 ? v : 0; };
export function conferirNotinha(n) {
  const itens = n.itens.map(i => ({ nome: i.nome, qtd: i.qtd, valor: reais(i.valor), ...('duvida' in i ? { duvida: reais(i.duvida) } : {}) })), soma = cent(itens.reduce((t, i) => t + i.valor, 0)), sub = reais(n.subtotal), taxa = reais(n.taxa), desconto = reais(n.desconto), total = reais(n.total), perto = (a, b) => Math.abs(a - b) < .015;
  /* a taxa em %: a mais redonda que dá os mesmos reais */
  let pct = 0; if (taxa && soma) for (const c of [1, 10, 100]) { pct = Math.round(taxa / soma * 100 * c) / c; if (Math.abs(soma * pct / 100 - taxa) < .015) break; }
  const certo = sub || (total ? cent(total - taxa + desconto) : 0), bate = !certo ? null : perto(soma, certo) && (!total || !sub || perto(sub + taxa - desconto, total));
  return { itens, soma, certo, taxa, pct: pct <= 30 ? pct : 0, desconto, total, bate };
}
/* "3 chopes" vira três itens de um, para cada pessoa marcar o seu; os centavos fecham com a linha */
export function separarItem(valor, n) { const c = Math.round(valor * 100), b = Math.floor(c / n); return Array.from({ length: n }, (_, i) => (b + (i < c - b * n ? 1 : 0)) / 100); }

/* ---------- rolê: várias contas, cada uma paga por alguém, divididas igualmente entre todos ---------- */
export function acertoRole(role) {
  const todos = ['eu', ...role.pessoas], n = todos.length, total = cent(role.contas.reduce((t, c) => t + c.valor, 0));
  const parte = n ? total / n : 0, pagou = Object.fromEntries(todos.map(p => [p, 0]));
  role.contas.forEach(c => { if (c.pagou in pagou) pagou[c.pagou] += c.valor; });
  const saldo = Object.fromEntries(todos.map(p => [p, cent(pagou[p] - parte)]));   // + recebe, - paga
  /* quem deve paga para quem tem a receber, do maior para o menor: o menor número de Pix */
  const credores = todos.filter(p => saldo[p] > .009).map(p => ({ p, v: saldo[p] })).sort((a, b) => b.v - a.v);
  const devedores = todos.filter(p => saldo[p] < -.009).map(p => ({ p, v: -saldo[p] })).sort((a, b) => b.v - a.v);
  const pix = [];
  let i = 0, j = 0;
  while (i < devedores.length && j < credores.length) {
    const v = cent(Math.min(devedores[i].v, credores[j].v));
    if (v >= .01) pix.push({ de: devedores[i].p, para: credores[j].p, valor: v });
    devedores[i].v = cent(devedores[i].v - v); credores[j].v = cent(credores[j].v - v);
    if (devedores[i].v < .01) i++;
    if (credores[j].v < .01) j++;
  }
  return { total, parte: cent(parte), pagou: Object.fromEntries(todos.map(p => [p, cent(pagou[p])])), saldo, pix, minhaParte: cent(parte) };
}

/* ---------- vaquinha: um valor dividido entre você e os amigos; você junta ---------- */
export function vaquinha(role) {
  const n = role.pessoas.length + 1, cota = role.alvo ? Math.ceil(role.alvo / n * 100) / 100 : 0;
  const faltam = role.pessoas.filter(p => !role.pagos.includes(p));
  return { cota, n, juntou: cent(cota * (role.pagos.length + 1)), faltam, alvo: role.alvo || 0, completa: !faltam.length };
}

/* ---------- assinatura dividida: o valor dividido entre você e quem usa junto, todo mês ---------- */
export function partilhaDoMes(p, mes) {
  const parte = Math.ceil(p.valor / (p.pessoas.length + 1) * 100) / 100, pagos = p.pagos[mes] || [];
  const faltam = p.pessoas.filter(n => !pagos.includes(n));
  return { parte, pagos, faltam, aReceber: cent(parte * faltam.length) };
}
/* a partir de que dia do mês a cobrança faz sentido (o dia da assinatura, no máximo o último dia do mês) */
export const diaDaPartilha = (p, mes) => Math.min(p.dia, new Date(+mes.slice(0, 4), +mes.slice(5), 0).getDate());
