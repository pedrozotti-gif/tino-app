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
