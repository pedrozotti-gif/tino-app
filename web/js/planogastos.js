/* Plano de gastos: um limite por categoria a partir do que a pessoa gasta e de duas respostas (o que paga, do que não abre mão).
   Funções puras, sem tela (testadas em testes/planogastos.test.mjs).
   Regras: só números da pessoa, nada inventado; todo limite diz de onde veio.
   Valor fechado (conta, mensalidade) nunca é cortado. O que varia a pessoa mexe à vontade, e o limite acompanha o que entra no mês (limitesDoMes, em gastos.js). */
import { mesDe, soma } from './calculos.js';
import { FIXAS, catDe, mesesCheios, mesAoVivo, limpo, recorrentes, extrasDoMes } from './gastos.js';
import { rendaDoMes } from './vida.js';

/* igual ao fmt0 de util.js, que precisa da tela */
const nf = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }), fmt0 = v => nf.format(v);

const cent = v => Math.round(v * 100) / 100;
export const AJUSTES = { corte: .1, folga: .1, pequeno: 60, maxPct: 90, grande: .3, diasMin: 10 };
/* o que varia com os dias dá para estimar pelo mês pela metade. Uma compra ou uma mensalidade, não */
const PROJETA = new Set(['comida', 'transporte', 'lazer', 'delivery']);
const APP = /\buber|\b99\b|\b99 ?(app|pop|tec)|indrive|cabify|\btaxi/, CARRO = /posto|combust|gasolin|etanol|ipiranga|shell|petrobras|estaciona|pedagio|sem parar|veloe|oficina|mecanic|\bipva\b/;
export const PAGA = [['moradia', 'Aluguel ou ajuda em casa'], ['contas', 'Celular, luz, internet'], ['comida', 'Mercado'], ['saude', 'Faculdade ou curso'], ['parcelas', 'Parcelas']];

const cats = D => D.orcamento;
export const opcoesPaga = D => PAGA.filter(([id]) => cats(D).some(c => c.id === id));
export const opcoesFica = D => cats(D).filter(c => c.grupo === 'ajustavel' && !['outros', 'pessoas', 'assinaturas'].includes(c.id)).map(c => [c.id, c.nome]);

/* quanto a pessoa gasta por mês em cada categoria e de onde saiu o número. Meses completos valem mais; depois o mês de agora; por último, o que ela respondeu */
export function baseGastos(D, hoje) {
  const r = {}, por = (id, media, base) => { const c = catDe(id, cats(D)).id; if (media >= .5 && !r[c]) r[c] = { media, base }; };
  const ms = mesesCheios(D, hoje).slice(0, 3), v = mesAoVivo(D, hoje), dias = v.dia - v.desde + 1, vale = v.n >= 5 && dias >= AJUSTES.diasMin;
  /* uma compra só de 30% da renda ou mais (tênis, celular) não é gasto de todo mês */
  const renda = rendaDoMes(D), grandes = {}, tira = (id, mes) => id !== 'compras' || !(renda > 0) ? 0 : soma(D.lancamentos.filter(l => l.cat === id && mesDe(l.data) === mes && l.valor >= renda * AJUSTES.grande).map(l => l.valor));
  const semGrande = (id, x, mes) => { const t = Math.min(x, tira(id, mes)); if (t) grandes[id] = (grandes[id] || 0) + t; return x - t; };
  const contas = id => soma((D.contas || []).filter(c => !c.uma && catDe(c.cat, cats(D)).id === id).map(c => c.valor));
  if (ms.length) {
    const g = {}; ms.forEach(m => Object.entries(m.gastos).forEach(([k, x]) => { const id = catDe(k, cats(D)).id; g[id] = (g[id] || 0) + semGrande(id, x, m.mes) / ms.length; }));
    Object.entries(g).forEach(([id, x]) => por(id, x, ms.length > 1 ? `Sua média de ${ms.length} meses é ${fmt0(x)}.` : `No último mês completo foram ${fmt0(x)}.`));
  } else if (vale) {
    v.cats.filter(x => x.gasto > 0).forEach(x => {
      const gasto = semGrande(x.c.id, x.gasto, v.mes), cheio = gasto / dias * v.dias, c = contas(x.c.id);
      if (PROJETA.has(x.c.id) && dias < v.dias) por(x.c.id, cheio, `${fmt0(x.gasto)} em ${dias} dias dá uns ${fmt0(cheio)} por mês.`);
      else if (c > gasto) por(x.c.id, c, `Suas contas cadastradas somam ${fmt0(c)}.`); else por(x.c.id, gasto, `Neste mês foram ${fmt0(gasto)}.`);
    });
  }
  Object.entries(D.guia?.gastos || {}).forEach(([id, x]) => por(id, x, `No seu plano, você gasta ${fmt0(x)}.`));
  cats(D).forEach(c => por(c.id, contas(c.id), `Suas contas cadastradas somam ${fmt0(contas(c.id))}.`));
  const de = ms.length ? 'meses' : vale ? 'mes' : Object.keys(r).length ? 'respostas' : null;
  /* limite que a pessoa já tinha posto onde ainda não há gasto: continua */
  if (de) cats(D).forEach(c => { if (c.limite > 0) por(c.id, c.limite, `Você já tinha um limite de ${fmt0(c.limite)} aqui.`); });
  return { de, n: ms.length, dias, cats: r, grandes, foi: Object.fromEntries(v.cats.map(x => [x.c.id, x.gasto])) };
}

/* como a pessoa anda, pelo nome dos gastos com transporte */
export function comoAnda(D) {
  const L = D.lancamentos.filter(l => l.cat === 'transporte').slice(-60), tot = soma(L.map(l => l.valor)), parte = re => soma(L.filter(l => re.test(limpo(l.desc))).map(l => l.valor)) / tot;
  return !tot ? null : parte(APP) >= .5 ? 'app' : parte(CARRO) >= .5 ? 'carro' : null;
}
/* o que já dá para marcar sozinho na primeira pergunta */
export const pagaVisto = (D, hoje) => { const b = baseGastos(D, hoje).cats; return opcoesPaga(D).map(x => x[0]).filter(id => id !== 'comida' && b[id]); };

/* mensalidade: quase tudo que a pessoa gasta nessa categoria é uma cobrança igual todo mês */
const mensalidade = (D, hoje, B) => { const R = recorrentes(D, hoje), r = {}; cats(D).forEach(c => { const v = soma(R.filter(x => catDe(x.cat, cats(D)).id === c.id).map(x => x.valor)); if (v > 0 && c.id !== 'pessoas' && B.cats[c.id] && Math.abs(B.cats[c.id].media - v) <= v * .1) r[c.id] = v; }); return r; };
/* divide v entre [id, peso] na proporção do peso, em reais inteiros, sem criar nem perder 1 real */
export function repartir(v, P) {
  const t = soma(P.map(x => x[1])); if (!(t > 0) || v >= t) return Object.fromEntries(P); const L = P.map(([id, w]) => { const x = Math.max(0, v) * w / t; return [id, Math.floor(x + 1e-9), x % 1]; });
  let sobra = Math.floor(Math.max(0, v) + 1e-9) - soma(L.map(x => x[1])); [...L].sort((a, b) => b[2] - a[2]).forEach(x => { if (sobra > 0) { x[1]++; sobra--; } }); return Object.fromEntries(L.map(x => [x[0], x[1]]));
}

/* r = { paga: [ids], fica: [ids], valores: { id: R$ que a pessoa completou }, fixos: { id: R$ fechado; 0 = tirou }, mexidos: { id: R$ do que varia }, pct: % para guardar (null = o que ela já guarda) }.
   O Tino não espreme o dia a dia para a conta fechar: ele diz quanto precisa entrar. null = falta a renda ou não há gasto nenhum */
export function montarGastos(D, hoje, { paga = [], fica = [], valores = {}, fixos = {}, mexidos = {}, pct = null } = {}) {
  const renda = rendaDoMes(D), B = baseGastos(D, hoje), anda = comoAnda(D); if (!(renda > 0) || (!B.de && !Object.keys(valores).length && !Object.values(fixos).some(v => v > 0))) return null;
  const passo = 5 * Math.max(1, Math.ceil(renda / 10000)), cima = (v, p = passo) => Math.ceil(v / p - 1e-9) * p, visto = mensalidade(D, hoje, B);
  const falta = opcoesPaga(D).filter(([id]) => id !== 'comida' && paga.includes(id) && !B.cats[id] && fixos[id] == null).map(([id, nome]) => ({ id, nome, valor: valores[id] || null }));
  /* valor fechado: o que a pessoa disse; senão, conta fixa ou mensalidade que o Tino viu */
  const fecha = c => fixos[c.id] ?? (valores[c.id] > 0 ? valores[c.id] : FIXAS.has(c.id) && B.cats[c.id] ? cima(B.cats[c.id].media, 1) : visto[c.id] ? cima(visto[c.id], 1) : null);
  const F = cats(D).map(c => ({ id: c.id, c, valor: fecha(c), foi: B.foi[c.id] || 0, conta: FIXAS.has(c.id) })).filter(x => x.valor > 0), fechados = new Set(F.map(x => x.id));
  const deFora = Math.max(0, (D.guia?.fixas || 0) - soma(cats(D).filter(c => FIXAS.has(c.id)).map(c => F.find(x => x.id === c.id)?.valor || B.cats[c.id]?.media || 0)) - soma((D.contas || []).filter(c => !c.uma && !FIXAS.has(catDe(c.cat, cats(D)).id)).map(c => c.valor)) - soma(Object.entries(valores).filter(([id]) => !FIXAS.has(id)).map(x => x[1])));
  const resto = Math.round(deFora) >= 1 ? cima(deFora, 1) : 0;   // contas que ela informou no começo e não aparecem em nenhuma categoria
  const semValor = resto > 0 ? [] : falta.filter(f => !f.valor), fechado = resto + soma(F.map(x => x.valor));

  const L = cats(D).filter(c => !fechados.has(c.id) && !FIXAS.has(c.id) && (B.cats[c.id] || mexidos[c.id] != null || c.id in fixos)).map(c => {
    const { media = 0, base = '' } = B.cats[c.id] || {}, essencial = c.grupo === 'essencial', x = { id: c.id, c, media, base, pct: essencial ? 0 : -AJUSTES.corte, por: essencial ? 'É necessidade, então sugeri igual.' : 'Sugeri um passo pequeno: menos 10%.', dica: '', foi: B.foi[c.id] || 0, protege: false };
    if (!media) Object.assign(x, { pct: 0, por: 'Sem gastos de todo mês aqui. Coloque quanto quiser.' });
    else if (c.id === 'comida') Object.assign(x, paga.includes('comida') ? { pct: AJUSTES.folga, por: 'O mercado é por sua conta, então tem folga de 10%.' } : { pct: -AJUSTES.corte, por: 'O mercado de casa não é com você, então sugeri 10% a menos.' });
    else if (c.id === 'transporte') Object.assign(x, anda === 'app' ? { pct: -AJUSTES.corte, por: 'A maior parte é corrida de aplicativo: sugeri 10% a menos.', dica: 'Rachar a corrida ou trocar uma por semana já resolve.' } : anda === 'carro' ? { pct: AJUSTES.folga, por: 'Carro e moto têm imprevisto, então tem folga de 10%.' } : { por: 'O caminho de todo dia não dá para cortar. Sugeri igual.' });
    else if (c.id === 'pessoas') Object.assign(x, { pct: 0, por: 'É a diferença entre o que você enviou e recebeu. Sugeri igual.' });
    if (fica.includes(c.id)) Object.assign(x, { protege: true, dica: '', ...(x.pct < 0 ? { pct: 0, por: 'Você não abre mão, então sugeri igual.' } : {}) });
    if (x.pct < 0 && media < AJUSTES.pequeno) Object.assign(x, { pct: 0, por: 'É pouco, então sugeri igual.', dica: '' });
    if (B.grandes[c.id]) x.por += ` Deixei de fora ${fmt0(B.grandes[c.id])} em compra grande, que não é de todo mês.`;
    x.sug = cima(media * (1 + x.pct)); x.lim = mexidos[c.id] ?? x.sug; x.mudou = x.lim !== x.sug; return x;
  });

  const varia = soma(L.map(x => x.lim)), pesos = L.map(x => [x.id, x.lim]), aporte = Math.min(D.plano?.aporteMensal || 0, renda * AJUSTES.maxPct / 100);
  /* sem meta de guardar, a sugestão é o que sobra da vida de hoje, até metade */
  if (pct == null) pct = aporte > 0 ? aporte / renda * 100 : Math.min(50, Math.max(0, Math.floor((renda - fechado - varia) / renda * 20 + 1e-9) * 5));
  pct = Math.min(AJUSTES.maxPct, Math.max(0, pct)); const guardar = Math.round(renda * pct / 100);
  /* um mês com `alem` reais a mais que a renda: guarda pct% de tudo, paga o fechado e reparte o resto */
  const mes = alem => { const g = cent(guardar + alem * pct / 100), sobra = cent(renda + alem - g - fechado); return { entra: cent(renda + alem), alem, guardar: g, fechado, lims: repartir(sobra, pesos), varia: Math.min(varia, Math.max(0, sobra)), livre: Math.max(0, cent(sobra - varia)), falta: Math.max(0, cent(varia - sobra)), naoCabe: Math.max(0, cent(-sobra)) }; };
  const fixo = mes(0), min1 = (v, x) => x.lim > 0 ? Math.max(1, v) : 0;
  return { renda, B, passo, pct, guardar, resto, falta, semValor, F, fechado, L, varia, fixo, agora: mes(extrasDoMes(D, mesDe(hoje))), precisa: Math.max(0, Math.ceil((fechado + varia) / (1 - pct / 100) - renda - 1e-6)),
    fixos: Object.fromEntries([...Object.entries(fixos).filter(([, v]) => v === 0), ...F.map(x => [x.id, x.valor])]),
    limites: Object.fromEntries([...F.map(x => [x.id, x.valor]), ...L.filter(x => x.lim > 0).map(x => [x.id, min1(fixo.lims[x.id], x)])]), alvos: Object.fromEntries(L.filter(x => x.lim > 0).map(x => [x.id, x.lim])), estimativa: B.de === 'mes' };
}

/* o plano ficou de um mês que já acabou e há gastos novos: vale refazer */
export const planoVelho = (D, hoje) => { const m = D.planoGastos && mesDe(D.planoGastos.em); return m && m < mesDe(hoje) && mesesCheios(D, hoje).some(x => x.mes >= m) ? m : null; };
