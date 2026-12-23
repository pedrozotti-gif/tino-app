/* Plano de gastos: um limite por categoria a partir do que a pessoa gasta e de duas respostas (o que paga, do que não abre mão).
   Funções puras, sem tela (testadas em testes/planogastos.test.mjs).
   Regras: só números da pessoa, nada inventado; todo limite diz de onde veio; contas + guardar + limites nunca passam do que entra. */
import { mesDe, soma } from './calculos.js';
import { FIXAS, catDe, mesesCheios, mesAoVivo, limpo } from './gastos.js';
import { rendaDoMes } from './vida.js';

/* igual ao fmt0 de util.js, que precisa da tela */
const nf = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }), fmt0 = v => nf.format(v);

export const AJUSTES = { corte: .1, folga: .1, pisoLeve: .75, piso: .5, pisoFica: .8, diasMin: 10 };
/* o que varia com os dias dá para estimar pelo mês pela metade. Uma compra ou uma mensalidade, não */
const PROJETA = new Set(['comida', 'transporte', 'lazer', 'delivery']);
const APP = /\buber|\b99\b|\b99 ?(app|pop|tec)|indrive|cabify|\btaxi/, CARRO = /posto|combust|gasolin|etanol|ipiranga|shell|petrobras|estaciona|pedagio|sem parar|veloe|oficina|mecanic|\bipva\b/;
export const PAGA = [['moradia', 'Aluguel ou ajuda em casa'], ['contas', 'Celular, luz, internet'], ['comida', 'Mercado'], ['saude', 'Faculdade ou curso'], ['parcelas', 'Parcelas']];
export const MAX_FICA = 2;

const cats = D => D.orcamento;
export const opcoesPaga = D => PAGA.filter(([id]) => cats(D).some(c => c.id === id));
export const opcoesFica = D => cats(D).filter(c => c.grupo === 'ajustavel' && !['outros', 'pessoas', 'assinaturas'].includes(c.id)).map(c => [c.id, c.nome]);

/* quanto a pessoa gasta por mês em cada categoria e de onde saiu o número. Meses completos valem mais; depois o mês de agora; por último, o que ela respondeu */
export function baseGastos(D, hoje) {
  const r = {}, por = (id, media, base) => { const c = catDe(id, cats(D)).id; if (media >= .5 && !r[c]) r[c] = { media, base }; };
  const ms = mesesCheios(D, hoje).slice(0, 3), v = mesAoVivo(D, hoje), dias = v.dia - v.desde + 1, vale = v.n >= 5 && dias >= AJUSTES.diasMin;
  const contas = id => soma((D.contas || []).filter(c => catDe(c.cat, cats(D)).id === id).map(c => c.valor));
  if (ms.length) {
    const g = {}; ms.forEach(m => Object.entries(m.gastos).forEach(([k, x]) => { const id = catDe(k, cats(D)).id; g[id] = (g[id] || 0) + x / ms.length; }));
    Object.entries(g).forEach(([id, x]) => por(id, x, ms.length > 1 ? `Sua média de ${ms.length} meses é ${fmt0(x)}.` : `No último mês completo foram ${fmt0(x)}.`));
  } else if (vale) {
    v.cats.filter(x => x.gasto > 0).forEach(x => {
      const cheio = x.gasto / dias * v.dias, c = contas(x.c.id);
      if (PROJETA.has(x.c.id) && dias < v.dias) por(x.c.id, cheio, `${fmt0(x.gasto)} em ${dias} dias dá uns ${fmt0(cheio)} por mês.`);
      else if (c > x.gasto) por(x.c.id, c, `Suas contas cadastradas somam ${fmt0(c)}.`); else por(x.c.id, x.gasto, `Neste mês foram ${fmt0(x.gasto)}.`);
    });
  }
  Object.entries(D.guia?.gastos || {}).forEach(([id, x]) => por(id, x, `No seu plano, você gasta ${fmt0(x)}.`));
  cats(D).forEach(c => por(c.id, contas(c.id), `Suas contas cadastradas somam ${fmt0(contas(c.id))}.`));
  const de = ms.length ? 'meses' : vale ? 'mes' : Object.keys(r).length ? 'respostas' : null;
  /* limite que a pessoa já tinha posto onde ainda não há gasto: continua */
  if (de) cats(D).forEach(c => { if (c.limite > 0) por(c.id, c.limite, `Você já tinha um limite de ${fmt0(c.limite)} aqui.`); });
  return { de, n: ms.length, dias, cats: r, foi: Object.fromEntries(v.cats.map(x => [x.c.id, x.gasto])) };
}

/* como a pessoa anda, pelo nome dos gastos com transporte */
export function comoAnda(D) {
  const L = D.lancamentos.filter(l => l.cat === 'transporte').slice(-60), tot = soma(L.map(l => l.valor)), parte = re => soma(L.filter(l => re.test(limpo(l.desc))).map(l => l.valor)) / tot;
  return !tot ? null : parte(APP) >= .5 ? 'app' : parte(CARRO) >= .5 ? 'carro' : null;
}
/* o que já dá para marcar sozinho na primeira pergunta */
export const pagaVisto = (D, hoje) => { const b = baseGastos(D, hoje).cats; return opcoesPaga(D).map(x => x[0]).filter(id => id !== 'comida' && b[id]); };

/* r = { paga: [ids], fica: [ids], valores: { id: R$ que a pessoa completou }, mexidos: { id: limite }, guardar }. null = falta a renda ou não há gasto nenhum */
export function montarGastos(D, hoje, { paga = [], fica = [], valores = {}, mexidos = {}, guardar: pedido = null } = {}) {
  const renda = rendaDoMes(D), B = baseGastos(D, hoje), anda = comoAnda(D); if (!(renda > 0) || (!B.de && !Object.keys(valores).length)) return null;
  const total = Math.max(renda, soma(Object.values(B.cats).map(x => x.media))), passo = 5 * Math.max(1, Math.ceil(total / 10000)), cima = (v, p = passo) => Math.ceil(v / p - 1e-9) * p, baixo = v => Math.max(passo, Math.floor(v / passo + 1e-9) * passo);
  const deFora = Math.max(0, (D.guia?.fixas || 0) - soma(Object.entries(B.cats).filter(([id]) => FIXAS.has(id)).map(x => x[1].media)) - soma((D.contas || []).filter(c => !FIXAS.has(catDe(c.cat, cats(D)).id)).map(c => c.valor)) - soma(Object.values(valores)));
  const resto = Math.round(deFora) >= 1 ? cima(deFora, 1) : 0;   // contas que ela informou no começo e não aparecem em nenhuma categoria
  const falta = opcoesPaga(D).filter(([id]) => id !== 'comida' && paga.includes(id) && !B.cats[id]).map(([id, nome]) => ({ id, nome, valor: valores[id] || null }));
  falta.forEach(f => { if (f.valor > 0) B.cats[f.id] = { media: f.valor, base: `Você informou ${fmt0(f.valor)}.` }; });
  const semValor = resto > 0 ? [] : falta.filter(f => !f.valor);

  const L = cats(D).filter(c => B.cats[c.id]).map(c => {
    const { media, base } = B.cats[c.id], x = { id: c.id, c, media, base, tipo: c.grupo === 'essencial' ? 'preciso' : 'ajuste', pct: c.grupo === 'essencial' ? 0 : -AJUSTES.corte, por: c.grupo === 'essencial' ? 'É necessidade, então fica igual.' : 'Um passo pequeno: menos 10%.', dica: '', fixo: false, foi: B.foi[c.id] || 0 };
    if (FIXAS.has(c.id)) { x.fixo = true; x.pct = 0; x.por = 'O valor é fixo, então fica igual.'; if (c.id === 'assinaturas') x.dica = 'Tem alguma que você quase não usa? Cancelar uma já ajuda.'; }
    else if (c.id === 'comida') {
      if (paga.includes('comida')) Object.assign(x, { tipo: 'preciso', pct: AJUSTES.folga, por: 'O mercado é por sua conta, então tem folga de 10%.' });
      else Object.assign(x, { tipo: 'ajuste', pct: -AJUSTES.corte, por: 'O mercado de casa não é com você, então dá para reduzir 10%.' });
    } else if (c.id === 'transporte') {
      if (anda === 'app') Object.assign(x, { tipo: 'ajuste', pct: -AJUSTES.corte, por: 'A maior parte é corrida de aplicativo: menos 10%.', dica: 'Rachar a corrida ou trocar uma por semana já resolve.' });
      else if (anda === 'carro') Object.assign(x, { tipo: 'preciso', pct: AJUSTES.folga, por: 'Carro e moto têm imprevisto, então tem folga de 10%.' });
      else x.por = 'O caminho de todo dia não dá para cortar. Fica igual.';
    } else if (c.id === 'pessoas') Object.assign(x, { fixo: true, pct: 0, por: 'É a diferença entre o que você enviou e recebeu. Fica igual.' });
    if (fica.includes(c.id) && x.tipo === 'ajuste' && !x.fixo) Object.assign(x, { tipo: 'fica', pct: 0, por: 'Você não abre mão, então fica igual.', dica: '' });
    x.lim = x.pct < 0 ? baixo(media * (1 + x.pct)) : x.fixo ? cima(media, 1) : cima(media * (1 + x.pct));
    return x;
  });

  /* não coube no que entra: corta até 25% do ajustável, depois diminui o guardar, depois corta mais, e só no fim mexe no que a pessoa quis manter */
  const meta = Math.max(0, D.plano?.aporteMensal || 0); let guardar = meta;
  const livre = () => Math.round((renda - resto - guardar - soma(L.map(x => x.lim))) * 100) / 100;
  const tira = (tipo, piso) => { while (livre() < 0) { const c = L.filter(x => x.tipo === tipo && !x.fixo && x.lim - passo >= x.media * piso).sort((a, b) => b.lim / b.media - a.lim / a.media)[0]; if (!c) return; c.lim -= passo; c.apertou = true; } };
  tira('ajuste', AJUSTES.pisoLeve); if (livre() < 0) guardar = Math.max(0, Math.floor((guardar + livre()) / 5) * 5); tira('ajuste', AJUSTES.piso); tira('fica', AJUSTES.pisoFica);
  const aperto = L.some(x => x.apertou) || guardar < meta, sugerido = guardar;
  L.forEach(x => {
    if (x.apertou) { const p = Math.round((1 - x.lim / x.media) * 100); x.por = x.tipo === 'fica' ? `Você não abre mão, mas a conta não fechava: menos ${p}%.` : `Menos ${p}%, para caber no que entra por mês.`; }
    x.sug = x.lim; if (mexidos[x.id] > 0) { x.lim = mexidos[x.id]; if (x.lim !== x.sug) x.por = `Você mudou. O Tino tinha sugerido ${fmt0(x.sug)}.`; }
  });
  if (pedido != null) guardar = pedido;
  const fixas = resto + soma(L.filter(x => FIXAS.has(x.id)).map(x => x.lim)), dia = soma(L.filter(x => !FIXAS.has(x.id)).map(x => x.lim));
  return { renda, B, passo, resto, falta, semValor, L, guardar, sugerido, meta, aperto, fixas, dia, livre: livre(), estimativa: B.de === 'mes' };
}

/* o plano ficou de um mês que já acabou e há gastos novos: vale refazer */
export const planoVelho = (D, hoje) => { const m = D.planoGastos && mesDe(D.planoGastos.em); return m && m < mesDe(hoje) && mesesCheios(D, hoje).some(x => x.mes >= m) ? m : null; };
