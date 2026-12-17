/* Dados públicos do mercado: vêm do servidor, que busca no Banco Central, no Tesouro e nas cotações. */
import { S, codigoOk } from './estado.js';
import { addMes, mesDe, hojeISO, comparar } from './calculos.js';
import { CONFIG } from './config.js';
import { fmtP, fmtData } from './util.js';

export const codigosUsados = () => [...new Set([...S.D.ativos.filter(a => a.modo === 'cotas').map(a => a.codigo), ...S.D.acompanhar])].filter(codigoOk);

/* O servidor responde logo com o que já tem e avisa se falta algo (pendente): a tela vai se completando. */
let pedido = 0, aplicado = 0;
export async function carregarMercado(forcar = false) {
  const n = ++pedido;
  S.carregandoMercado = true;
  try {
    const q = new URLSearchParams({ codigos: codigosUsados().join(','), ...(forcar ? { forcar: '1' } : {}) });
    // no computador pergunta ao servidor; na versão de teste online lê o arquivo que o GitHub refaz a cada 3 horas
    const local = ['127.0.0.1', 'localhost'].includes(globalThis.location?.hostname);
    const r = await fetch(local ? '/api/mercado?' + q : 'api/mercado.json', { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status);
    const x = await r.json();
    if (n > aplicado) { aplicado = n; S.MERC = x; } // resposta atrasada não apaga uma mais nova
    return true;
  } catch (e) { return false; } finally { if (n === pedido) S.carregandoMercado = !!S.MERC?.pendente; }
}

export const cotacao = c => S.MERC?.cotacoes?.[String(c || '').toUpperCase()] || null;
export const titulos = tipo => (S.MERC?.tesouro?.titulos || []).filter(t => !tipo || t.tipo === tipo);
export const nomeTitulo = t => `${t.tipo.replace(' Aposentadoria Extra', '')} ${t.vencimento.slice(0, 4)}`;
export const prefixoTaxa = tipo => tipo === 'Tesouro Selic' ? 'Selic + ' : tipo.startsWith('Tesouro Prefixado') ? '' : 'IPCA + ';
const ORDEM = ['Tesouro Selic', 'Tesouro IPCA+', 'Tesouro IPCA+ com Juros Semestrais', 'Tesouro Prefixado', 'Tesouro Prefixado com Juros Semestrais', 'Tesouro Educa+', 'Tesouro Renda+ Aposentadoria Extra'];
export const titulosOrdenados = () => titulos().filter(t => ORDEM.includes(t.tipo)).sort((a, b) => ORDEM.indexOf(a.tipo) - ORDEM.indexOf(b.tipo) || a.vencimento.localeCompare(b.vencimento));

/* preço de hoje de um investimento, ou null quando não há cotação */
export function precoDe(a) {
  if (a.modo === 'cotas') return cotacao(a.codigo)?.preco ?? null;
  if (a.modo === 'tesouro') { const t = titulos(a.tesouro.tipo).find(x => x.vencimento === a.tesouro.vencimento); return t ? t.puBase || t.pu || null : null; }
  return null;
}

export function variacao(h, n) { return !h || h.length < 2 ? null : (h.at(-1) / h[Math.max(0, h.length - 1 - n)] - 1) * 100; }
function tituloPerto(tipo, ano) {
  const dist = t => Math.abs(+t.vencimento.slice(0, 4) - ano);
  return titulos(tipo).filter(t => t.vencimento.slice(0, 7) > mesDe(hojeISO())).sort((a, b) => dist(a) - dist(b) || a.vencimento.localeCompare(b.vencimento))[0] || null;
}
export function ctx() {
  const X = S.MERC;
  if (!X?.selic) return null;
  const a = new Date().getFullYear(), f = X.focus || {}, selic = X.selic.valor;
  const ipcaEsp = f.ipca?.anos?.[a + 1] ?? f.ipca?.anos?.[a] ?? X.ipca12m?.valor ?? null;
  return {
    a, selic, cdi: X.cdi?.valor ?? null, ipcaEsp, selicFut: f.selic?.anos?.[a + 1] ?? null, ipca12: X.ipca12m?.valor ?? null,
    juroReal: ipcaEsp == null ? null : ((1 + selic / 100) / (1 + ipcaEsp / 100) - 1) * 100,
    ipcaT: tituloPerto('Tesouro IPCA+', a + 8), selicT: tituloPerto('Tesouro Selic', a + 3),
    poupanca: X.poupanca ? (Math.pow(1 + X.poupanca.valor / 100, 12) - 1) * 100 : null,
    dolar: X.dolar?.valor ?? null, dolar3m: variacao(X.dolar?.historico, 62),
    ibov: cotacao('^BVSP'), ibov3m: variacao(cotacao('^BVSP')?.historico, 62),
  };
}

/* O que os números querem dizer. Explica o efeito geral; nunca diz o que comprar, vender ou evitar. */
export function leitura(c) {
  const L = [], X = S.MERC;
  if (!c) return L;
  if (X.selic.anterior != null) {
    const subiu = c.selic > X.selic.anterior;
    L.push([`Selic em ${fmtP(c.selic)}`, `O Banco Central ${subiu ? 'subiu' : 'cortou'} a taxa, que era ${fmtP(X.selic.anterior)}. Vale desde ${fmtData(X.selic.desde)}. O que segue a Selic ou o CDI passou a render ${subiu ? 'mais' : 'menos'}.`]);
  }
  if (c.juroReal != null) L.push([`Juro real de ${fmtP(c.juroReal, 1)} ao ano`, `É a Selic descontada da inflação esperada, de ${fmtP(c.ipcaEsp)}. Mostra quanto o dinheiro que rende a Selic cresce acima dos preços, antes do imposto.`]);
  if (c.selicFut != null) {
    const d = c.selicFut - c.selic;
    L.push([`Mercado espera Selic de ${fmtP(c.selicFut)} em ${c.a + 1}`, (d <= -.5 ? 'A previsão do Boletim Focus é de queda. Quando os juros caem, títulos com taxa travada costumam subir de preço antes do vencimento.'
      : d >= .5 ? 'A previsão do Boletim Focus é de alta. Quando os juros sobem, títulos com taxa travada costumam cair de preço antes do vencimento.'
      : 'A previsão do Boletim Focus é de juros estáveis.') + ' Previsão não é garantia.']);
  }
  if (c.ipca12 != null) L.push([`Inflação de ${fmtP(c.ipca12)} em 12 meses`, c.ipca12 > 4.5 ? 'Está acima do teto da meta do Banco Central: 3%, com tolerância até 4,5%.' : c.ipca12 > 3 ? 'Está acima do centro da meta, de 3%, mas dentro da tolerância, que vai até 4,5%.' : 'Está no centro da meta do Banco Central, de 3%, ou abaixo dele.']);
  return L;
}

/* o que um valor rende em 12 meses nos três lugares de onde se tira o dinheiro a qualquer hora. O que rende mais vem primeiro */
export function rendeEmCada(valor, meses = 12) {
  const c = ctx(); if (!c || c.cdi == null || c.poupanca == null) return [];
  return comparar(valor, meses, [
    { id: 'poupanca', nome: 'Poupança', anual: c.poupanca, isento: true }, { id: 'cdb', nome: 'CDB a 100% do CDI', em: 'em um CDB a 100% do CDI', anual: c.cdi },
    ...(c.selicT ? [{ id: 'selic', nome: 'Tesouro Selic', em: 'no Tesouro Selic', anual: c.selic + c.selicT.taxa }] : []),
  ]);
}

export function compararHoje(valor, meses, { cdb, lci } = CONFIG.comparador) {
  const c = ctx();
  if (!c || c.cdi == null) return [];
  const o = [
    { nome: `CDB ou caixinha a ${cdb}% do CDI`, anual: c.cdi * cdb / 100, nota: 'Coberto pelo FGC, até o limite.' },
    { nome: `LCI ou LCA a ${lci}% do CDI`, anual: c.cdi * lci / 100, isento: true, nota: 'Tem prazo mínimo antes de resgatar.' },
  ];
  if (c.poupanca != null) o.push({ nome: 'Poupança', anual: c.poupanca, isento: true, nota: 'Rende só no aniversário mensal.' });
  if (c.selicT) o.push({ nome: nomeTitulo(c.selicT), anual: c.selic + c.selicT.taxa, nota: `Selic + ${fmtP(c.selicT.taxa)}.` });
  const alvo = addMes(mesDe(hojeISO()), meses);
  const pre = titulos('Tesouro Prefixado').filter(t => t.vencimento.slice(0, 7) >= alvo).sort((a, b) => a.vencimento.localeCompare(b.vencimento))[0];
  if (pre) o.push({ nome: nomeTitulo(pre), anual: pre.taxa, nota: 'A taxa só é garantida no vencimento.' });
  if (c.ipcaT && c.ipcaEsp != null) o.push({ nome: nomeTitulo(c.ipcaT), anual: ((1 + c.ipcaEsp / 100) * (1 + c.ipcaT.taxa / 100) - 1) * 100, nota: `IPCA + ${fmtP(c.ipcaT.taxa)}, usando a inflação esperada. Só garantida no vencimento.` });
  return comparar(valor, meses, o);
}
