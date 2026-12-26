/* Cartão de crédito e compras parceladas. Funções puras, sem tela (testadas em testes/cartoes.test.mjs).
   Cartão: { id, nome, limite ou null, fecha (dia), vence (dia), cor, antes: { mes, valor } ou null (o que já estava na fatura ao cadastrar), pagas: { 'AAAA-MM' (mês em que vence): { em, valor } } }
   Compra parcelada: { id, desc, valor (total), n, data (dia da 1ª parcela), cat, cartao: id ou null (carnê, boleto), ate (última parcela que já virou gasto), parcela? (valor de cada, quando veio da fatura) }
   Cada parcela só vira gasto no dia dela. Até lá é compromisso: já sai do "quanto posso gastar" daquele mês. */
import { soma, mesDe, addMes, diasEntre } from './calculos.js';
import { limpo, pagouCheio } from './gastos.js';
import { bancoDe } from './bandeiras.js';

export const MAX_CARTOES = 12, MAX_COMPRAS = 200, MAX_PARCELAS = 48;
const cent = v => Math.round(v * 100) / 100, p2 = n => String(n).padStart(2, '0');
const noDia = (mes, dia) => { const [a, m] = mes.split('-').map(Number); return `${mes}-${p2(Math.min(dia, new Date(a, m, 0).getDate()))}`; };
const entreMeses = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + +b.slice(5, 7) - +a.slice(5, 7);
const cartoesDe = D => D.cartoes || [], comprasDe = D => D.compras || [];

/* ---------- a fatura ----------
   A fatura tem o nome do mês em que vence. Compra feita no dia do fechamento já cai na seguinte, como na maioria dos bancos. */
export function mesFatura(c, data) {
  const m = mesDe(data), fecha = data < noDia(m, c.fecha) ? m : addMes(m, 1);
  return c.vence > c.fecha ? fecha : addMes(fecha, 1);
}
export const fechaEm = (c, mes) => noDia(c.vence > c.fecha ? mes : addMes(mes, -1), c.fecha);
export const venceFatura = (c, mes) => noDia(mes, c.vence);

/* ---------- as parcelas ---------- */
/* os centavos que sobram da divisão vão na primeira */
export function valorParcela(p, k) {
  if (p.parcela) return p.parcela;
  const v = Math.floor(p.valor / p.n * 100 + 1e-6) / 100;
  return k === 1 ? cent(p.valor - v * (p.n - 1)) : v;
}
export const dataParcela = (p, k) => noDia(addMes(mesDe(p.data), k - 1), +p.data.slice(8));
const faturaDaParcela = (c, p, k) => addMes(mesFatura(c, p.data), k - 1);
export const nomeParcela = (p, k) => `${p.desc.slice(0, 68)} (${k}/${p.n})`;
/* as parcelas que caem num mês. lancada = já virou gasto */
export function parcelasDoMes(D, mes) {
  return comprasDe(D).map(p => { const k = entreMeses(mesDe(p.data), mes) + 1; return k >= 1 && k <= p.n ? { p, k, valor: valorParcela(p, k), data: dataParcela(p, k), lancada: k <= p.ate } : null; }).filter(Boolean)
    .sort((a, b) => a.data.localeCompare(b.data) || b.valor - a.valor);
}
export const parcelasPendentes = (D, mes) => parcelasDoMes(D, mes).filter(x => !x.lancada);
/* cria o gasto das parcelas que já chegaram. O id é sempre o mesmo, para dois aparelhos não lançarem a mesma parcela duas vezes */
export function lancarParcelas(D, hoje) {
  let n = 0; const tem = new Set(D.lancamentos.map(l => l.id));
  for (const p of comprasDe(D)) while (p.ate < p.n && dataParcela(p, p.ate + 1) <= hoje) {
    const k = ++p.ate, id = `${p.id}-${k}`; if (tem.has(id)) continue;
    D.lancamentos.push({ id, data: dataParcela(p, k), valor: valorParcela(p, k), cat: p.cat, desc: nomeParcela(p, k), origem: 'auto', compra: p.id, parc: [k, p.n], ...(p.cartao ? { cartao: p.cartao } : {}) }); n++;
  }
  if (n) D.lancamentos.sort((a, b) => a.data.localeCompare(b.data));
  return n;
}
/* o que já está comprometido nos próximos meses: [{ mes, total, itens }], só os meses com alguma parcela */
export function compromissos(D, hoje, meses = 12) {
  return Array.from({ length: meses }, (_, i) => addMes(mesDe(hoje), i + 1)).map(mes => { const itens = parcelasDoMes(D, mes); return { mes, itens, total: cent(soma(itens.map(x => x.valor))) }; }).filter(x => x.total > 0);
}
export const faltaPagar = p => cent(soma(Array.from({ length: p.n - p.ate }, (_, i) => valorParcela(p, p.ate + 1 + i))));

/* ---------- cada fatura e o limite ---------- */
export const faturaDoGasto = (D, c, l) => { const p = l.compra && comprasDe(D).find(x => x.id === l.compra); return p && l.parc ? faturaDaParcela(c, p, l.parc[0]) : mesFatura(c, l.data); };
export function fatura(D, c, mes) {
  const L = D.lancamentos.filter(l => l.cartao === c.id && faturaDoGasto(D, c, l) === mes).map(l => ({ id: l.id, desc: l.desc, data: l.data, valor: pagouCheio(l), cat: l.cat }));
  const P = comprasDe(D).filter(p => p.cartao === c.id).map(p => { const k = entreMeses(mesFatura(c, p.data), mes) + 1; return k > p.ate && k >= 1 && k <= p.n ? { compra: p.id, desc: nomeParcela(p, k), data: dataParcela(p, k), valor: valorParcela(p, k), cat: p.cat } : null; }).filter(Boolean);
  const antes = c.antes?.mes === mes ? c.antes.valor : 0, itens = [...L, ...P].sort((a, b) => b.data.localeCompare(a.data));
  return { mes, itens, antes, total: cent(soma(itens.map(x => x.valor)) + antes), fecha: fechaEm(c, mes), vence: venceFatura(c, mes), paga: c.pagas?.[mes] || null };
}
/* aberta: a que recebe a compra de hoje. fechada: a anterior, se ainda não foi paga (some 30 dias depois do vencimento: a pessoa só esqueceu de marcar) */
export function situacaoCartao(D, c, hoje) {
  const mes = mesFatura(c, hoje), aberta = fatura(D, c, mes), ant = fatura(D, c, addMes(mes, -1)), fechada = !c.semDatas && ant.total > .004 && !ant.paga && diasEntre(ant.vence, hoje) <= 30 ? ant : null;
  const ultima = Math.max(0, ...comprasDe(D).filter(p => p.cartao === c.id).map(p => entreMeses(mes, faturaDaParcela(c, p, p.n))));
  const proximas = Array.from({ length: ultima }, (_, i) => fatura(D, c, addMes(mes, i + 1))).filter(f => f.total > .004);
  const usado = cent((aberta.paga ? 0 : aberta.total) + (fechada?.total || 0) + soma(proximas.map(f => f.total)));
  return { c, aberta, fechada, proximas, usado, livre: c.limite ? cent(c.limite - usado) : null, parte: c.limite ? usado / c.limite : null };
}
/* faturas que vencem num mês, no mesmo formato das contas a pagar */
export function faturasDoMes(D, mes, hoje) {
  return cartoesDe(D).map(c => {
    const f = fatura(D, c, mes); if (c.semDatas || f.total <= .004 && !f.paga) return null;
    const n = diasEntre(hoje, f.vence), paga = !!f.paga;
    return { c: { id: 'cartao:' + c.id, nome: `Fatura ${c.nome}`, valor: f.total, dia: c.vence, cat: 'parcelas', pagas: c.pagas || {}, cartao: c.id }, data: f.vence, n, valor: paga ? f.paga.valor : f.total, paga, fecha: f.fecha, estado: paga ? 'paga' : n < 0 ? 'atrasada' : n === 0 ? 'hoje' : n <= 3 ? 'perto' : 'depois' };
  }).filter(Boolean);
}
/* parcela fora do cartão (carnê, boleto) que ainda vai cair no mês */
export const carnesDoMes = (D, mes, hoje) => parcelasPendentes(D, mes).filter(x => !x.p.cartao).map(x => ({ c: { id: 'compra:' + x.p.id, nome: nomeParcela(x.p, x.k), valor: x.valor, dia: +x.data.slice(8), cat: x.p.cat, pagas: {}, compra: x.p.id }, data: x.data, n: diasEntre(hoje, x.data), valor: x.valor, paga: false, estado: diasEntre(hoje, x.data) <= 3 ? 'perto' : 'depois' }));
/* quanto saiu da conta para pagar faturas depois que a pessoa informou o saldo */
export function faturasPagasDesde(D, x, hoje) {
  const ja = new Set(x.ja || []);
  return cent(soma(cartoesDe(D).flatMap(c => Object.entries(c.pagas || {}).filter(([m, p]) => p.em <= hoje && (p.em > x.em || (p.em === x.em && !ja.has(`fatura-${c.id}-${m}`)))).map(([, p]) => p.valor))));
}
/* o que passou no cartão depois do saldo e só vence depois do próximo salário: já foi gasto, então não está livre */
export function noCartaoDesde(D, x, hoje, abertas) {
  const ja = new Set(x.ja || []), conta = new Set(abertas.filter(a => a.c.cartao).map(a => a.c.cartao + mesDe(a.data)));
  return cent(soma(D.lancamentos.filter(l => l.cartao && l.data <= hoje && (l.data > x.em || (l.data === x.em && !ja.has(l.id)))).filter(l => {
    const c = cartoesDe(D).find(k => k.id === l.cartao); if (!c) return false;
    const m = faturaDoGasto(D, c, l); return !c.pagas?.[m] && !conta.has(c.id + m);
  }).map(l => l.valor)));
}

/* ---------- o que a pessoa escreve: "tênis 300 em 6x no nubank", "celular 12x de 150", "mercado 80 no crédito" ---------- */
const plano = t => [...t].map(c => { const b = c.normalize('NFD')[0].toLowerCase(); return b.length === c.length ? b : c; }).join('');
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function lerCartao(texto, cartoes = []) {
  let t = String(texto ?? '').normalize('NFC'), n = 1, cartao = null, credito = false, m;
  const corta = x => { t = `${t.slice(0, x.index)} ${t.slice(x.index + x[0].length)}`.replace(/\s+/g, ' ').trim(); };
  /* 12x de 150: o total é a conta */
  if ((m = plano(t).match(/\b(?:em |parcelad[oa] em )?(\d{1,2}) ?(?:x|vezes|parcelas) (?:de|por) (?:r\$ ?)?(\d[\d.]*(?:,\d{1,2})?)(?: reais)?(?=\s|$|,)/)) && +m[1] >= 2 && +m[1] <= MAX_PARCELAS) {
    const v = m[2].includes(',') ? +m[2].replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(m[2]) ? +m[2].replace(/\./g, '') : +m[2];
    if (v > 0) { n = +m[1]; const total = cent(v * n).toFixed(2).replace('.', ','); t = `${t.slice(0, m.index)} R$ ${total} ${t.slice(m.index + m[0].length)}`.replace(/\s+/g, ' ').trim(); }
  } else if ((m = plano(t).match(/\b(?:(?:parcelad[oa]|parcelei|dividid[oa]|dividi)(?: em)? |em )(\d{1,2}) ?(?:x|vezes|parcelas)?(?: iguais)?(?: sem juros)?(?=\s|$|,|\.)/)) && (/(x|vezes|parcelas)/.test(m[0]) || /^(parcel|divid)/.test(m[0])) && +m[1] >= 2 && +m[1] <= MAX_PARCELAS) { n = +m[1]; corta(m); }
  else if ((m = plano(t).match(/\b(\d{1,2})x(?: sem juros)?(?=\s|$|,|\.)/)) && +m[1] >= 2 && +m[1] <= MAX_PARCELAS && /\d/.test(t.replace(m[0], ''))) { n = +m[1]; corta(m); }
  /* em qual cartão */
  for (const c of [...cartoes].sort((a, b) => b.nome.length - a.nome.length)) {
    const nome = escRe(plano(c.nome.normalize('NFC')).trim()); if (!nome) continue;
    if ((m = plano(t).match(new RegExp(String.raw`(?:^|\s)(?:(?:no|na|do|da|com o|com a|pelo|pela) )?(?:cartao|credito)(?: de credito)?(?: (?:do|da))? ${nome}(?=\s|$|,|\.)|\s(?:no|na|com o|pelo|pela) ${nome}(?=\s|$|,|\.)`)))) { cartao = c.id; credito = true; corta(m); break; }
  }
  if (!cartao && (m = plano(t).match(/(?:^|\s)(?:no|na|com o|pelo) (?:cartao de credito|credito|cartao)(?=\s|$|,|\.)/))) { credito = true; cartao = cartoes[0]?.id || null; corta(m); }
  /* parcelou e não disse onde: quase sempre é no cartão. Com um só cadastrado, é nele */
  if (n > 1 && !cartao && cartoes.length === 1 && !/\b(carne|boleto|crediario)\b/.test(plano(t))) cartao = cartoes[0].id;
  return { texto: t, n, cartao, credito };
}
/* guarda o gasto: à vista vira um lançamento; parcelado vira uma compra, e a 1ª parcela já entra se o dia chegou. Devolve os ids criados */
export function registrarCompra(D, { id, desc, valor, n = 1, data, cat, cartao = null, origem = 'mao', catFixa = false }, hoje) {
  const c = cartao && cartoesDe(D).some(x => x.id === cartao) ? cartao : null;
  if (!(n > 1)) { D.lancamentos.push({ id, data, valor: cent(valor), cat, desc, origem, ...(c ? { cartao: c } : {}) }); D.lancamentos.sort((a, b) => a.data.localeCompare(b.data)); return { id }; }
  /* parcela é compromisso de todo mês: vai para "Parcelas", que não entra no gasto do dia a dia */
  const p = { id, desc: desc || 'Compra parcelada', valor: cent(valor), n: Math.min(MAX_PARCELAS, n), data, cat: !catFixa && D.orcamento.some(x => x.id === 'parcelas') ? 'parcelas' : cat, cartao: c, ate: 0 };
  D.compras = [...comprasDe(D), p]; lancarParcelas(D, hoje); return { id, compra: p };
}
export function apagarCompra(D, id) {
  D.compras = comprasDe(D).filter(p => p.id !== id); D.lancamentos = D.lancamentos.filter(l => l.compra !== id);
}
/* tirar o cartão não apaga gasto nenhum: eles só deixam de estar ligados a ele */
export function apagarCartao(D, id) {
  D.cartoes = cartoesDe(D).filter(c => c.id !== id); comprasDe(D).forEach(p => { if (p.cartao === id) p.cartao = null; }); D.lancamentos.forEach(l => { if (l.cartao === id) delete l.cartao; });
}

/* ---------- pagas sem a pessoa marcar ---------- */
/* débito automático: no dia do vencimento a fatura fica paga. Só vale do dia em que foi ligado em diante. Devolve as que marcou */
export function pagarSozinhas(D, hoje) {
  const L = [];
  for (const c of cartoesDe(D)) if (c.auto && !c.semDatas) for (const mes of [addMes(mesDe(hoje), -1), mesDe(hoje)]) {
    const f = fatura(D, c, mes); if (f.paga || f.total <= .004 || f.vence > hoje || f.vence < (c.desde || hoje)) continue;
    c.pagas = { ...c.pagas, [mes]: { em: f.vence, valor: f.total } }; L.push({ c, mes });
  }
  return L;
}
/* o extrato da conta mostra "pagamento de fatura": acha de qual cartão é. Pagou menos que a fatura (o mínimo, por exemplo)? Não marca */
export function pagarPeloExtrato(D, pagos) {
  let n = 0;
  for (const p of pagos || []) {
    const C = cartoesDe(D).filter(c => !c.semDatas).flatMap(c => [-1, 0, 1].map(k => addMes(mesDe(p.data), k)).map(mes => ({ c, mes, f: fatura(D, c, mes) }))).filter(({ f }) => !f.paga && f.total > .004 && p.data >= f.fecha && diasEntre(f.vence, p.data) <= 15);
    const k = C.find(x => Math.abs(x.f.total - p.valor) < 1) || (cartoesDe(D).length === 1 && C.length === 1 && p.valor >= C[0].f.total ? C[0] : null);
    if (k) { k.c.pagas = { ...k.c.pagas, [k.mes]: { em: p.data, valor: p.valor } }; n++; }
  }
  return n;
}

/* ---------- a fatura que veio em arquivo ---------- */
/* de qual cartão é: pelo nome do banco e, se não der, pelo dia em que vence */
export function cartaoDaFatura(cartoes, d) {
  const b = limpo(d?.nome || ''), dia = d?.vence ? +d.vence.slice(8) : null;
  const id = bancoDe(d?.nome);
  return (b && cartoes.find(c => limpo(c.nome).includes(b))) || (id && cartoes.find(c => c.banco === id)) || (dia && cartoes.find(c => !c.semDatas && c.vence === dia)) || null;
}
/* cartão cadastrado só pelo banco: fechar dia 1 faz a "fatura aberta" ser o que foi gasto neste mês. Nada vence nem é cobrado até a pessoa pôr os dias */
export const SEM_DATAS = { fecha: 1, vence: 10, semDatas: true };
export const fechaPorVence = v => v > 7 ? v - 7 : v + 23;
/* a fatura chegou: os dias e o limite que faltavam entram sozinhos */
export function completarCartao(c, novo) {
  if (!c || !novo) return false; let mudou = false;
  if (c.semDatas) { c.fecha = novo.fecha; c.vence = novo.vence; delete c.semDatas; mudou = true; } if (!c.limite && novo.limite) { c.limite = novo.limite; mudou = true; }
  return mudou;
}
/* a fatura já diz quase tudo do cartão. Sem o dia de fechar escrito, vale 7 dias antes de vencer, o mais comum */
export function cartaoPelaFatura(d) {
  if (!d?.vence) return null; const v = +d.vence.slice(8), [a, m] = d.vence.split('-').map(Number), x = new Date(a, m - 1, v - 7).getDate(), f = d.fecha && d.fecha !== v ? d.fecha : x;
  return { nome: d.nome || 'Meu cartão', ...(bancoDe(d.nome) ? { banco: bancoDe(d.nome) } : {}), limite: d.limite || null, fecha: f, vence: v, certo: f === d.fecha };
}

/* "MAGALU - Parcela 3/6", "TENIS PARC 03/06", "LOJA 3 de 6": devolve { k, n, desc } ou null. Datas como 12/11 não passam: k tem de ser até n e precisa da palavra parcela, ou vir no fim com k menor ou igual a n */
export function lerParcela(desc) {
  const t = String(desc ?? ''), m = t.match(/[\s–(-]*\b(?:parcelas?|parc\.?|pc)\s*[-:]?\s*(\d{1,2})\s*(?:\/|de)\s*(\d{1,2})\)?/i) || t.match(/[\s–(-]+(\d{1,2})\s*\/\s*(\d{1,2})\)?\s*$/);
  if (!m) return null; const k = +m[1], n = +m[2];
  return n >= 2 && n <= MAX_PARCELAS && k >= 1 && k <= n ? { k, n, desc: `${t.slice(0, m.index)} ${t.slice(m.index + m[0].length)}`.replace(/\s+/g, ' ').trim() } : null;
}
const mesmoNome = (a, b) => { const x = limpo(a).replace(/[^a-z0-9]+/g, ' ').trim(), y = limpo(b).replace(/[^a-z0-9]+/g, ' ').trim(); return x === y || (x.length >= 5 && y.startsWith(x)) || (y.length >= 5 && x.startsWith(y)); };
/* a parcela da fatura já é de uma compra que o Tino conhece? */
export const compraDaParcela = (D, q, valor, cartao) => comprasDe(D).find(p => p.n === q.n && p.cartao === cartao && Math.abs(valorParcela(p, q.k) - valor) < .06 && mesmoNome(p.desc, q.desc)) || null;
/* liga os gastos que vieram da fatura ao cartão. A parcela 3/6 ensina as que faltam (4, 5 e 6). Devolve os que ainda precisam entrar */
/* muitos bancos repetem na fatura o dia da compra em toda parcela: "14/08 GELADEIRA 05/10" na fatura de dezembro. A 5ª parcela é de dezembro, não de agosto */
export function acertarDatas(gastos, c = null) {
  const ult = gastos.map(g => g.data).sort().at(-1);
  return gastos.map(g => {
    const q = lerParcela(g.desc); if (!q || q.k < 2 || !(c ? mesFatura(c, g.data) < mesFatura(c, ult) : diasEntre(g.data, ult) > 31)) return g;
    const d = noDia(addMes(mesDe(g.data), q.k - 1), +g.data.slice(8)); return { ...g, data: d > ult ? ult : d };
  });
}
export function ligarFatura(D, gastos, cartao, hoje, novoId) {
  const c = cartoesDe(D).find(x => x.id === cartao); if (!c) return { entram: gastos, parceladas: 0, repetidas: 0 };
  const entram = []; let parceladas = 0, repetidas = 0;
  for (const g of acertarDatas(gastos, c)) {
    const q = lerParcela(g.desc); if (!q) { entram.push({ ...g, cartao }); continue; }
    let p = compraDaParcela(D, q, g.valor, cartao);
    if (p && (q.k <= p.ate && D.lancamentos.some(l => l.compra === p.id && l.parc?.[0] === q.k))) { repetidas++; continue; }
    if (!p && comprasDe(D).length < MAX_COMPRAS) {
      const d = g.data.slice(8), base = noDia(addMes(mesDe(g.data), 1 - q.k), +d);
      p = { id: novoId(), desc: (q.desc || 'Compra parcelada').slice(0, 60), valor: cent(g.valor * q.n), n: q.n, data: base, cat: g.cat, cartao, ate: q.k, parcela: g.valor };
      D.compras = [...comprasDe(D), p]; parceladas++;
    }
    if (p) { p.ate = Math.max(p.ate, q.k); entram.push({ ...g, id: `${p.id}-${q.k}`, desc: nomeParcela(p, q.k), cat: g.cat, cartao, compra: p.id, parc: [q.k, q.n] }); } else entram.push({ ...g, cartao });
  }
  return { entram, parceladas, repetidas };
}
