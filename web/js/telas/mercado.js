/* Radar Brasil e Comparador de renda fixa */
import { $, ic, esc, fmt, fmt0, fmtN, fmtP, fmtData, fmtHora, campo, seletor, parseValor, valorInput } from '../util.js';
import { S } from '../estado.js';
import { ctx, leitura, cotacao, titulosOrdenados, prefixoTaxa, nomeTitulo, compararHoje, rendeEmCada } from '../mercado.js';
import { sparkline, corTend } from '../graficos.js';
import { topo, abas, semMercado, avisoLegal, termo } from '../nucleo.js';
import { planoVivo } from '../guia.js';
import { ordemDePagar, jurosDe, eCara } from '../dividas.js';
import { reservaHoje } from './sugestoes.js';
import { CONFIG } from '../config.js';

const ABAS = id => abas([['radar', 'Juros, inflação e dólar'], ['comparar', 'Comparar onde guardar']], id, 'Números do Brasil');

const dia = q => { if (!q?.anterior) return ''; const v = (q.preco / q.anterior - 1) * 100; return `<span class="${v >= 0 ? 'delta-up' : 'delta-down'}">${v >= 0 ? '+' : ''}${fmtP(v)}</span> no dia`; };
const lin = (nome, val, sub, txt, sp = '') => `<li class="ind-l"><span class="nome">${nome}</span><span class="spk">${sp}</span><strong class="val">${val}</strong><small class="txt">${txt}</small><small class="sub">${sub}</small></li>`;

/* os números do Brasil no dinheiro da própria pessoa: a reserva, a inflação, a última mudança da Selic e a dívida */
function paraVoce(c) {
  const { tem, naPoupanca } = reservaHoje(), p = S.D.guia && planoVivo(), v = tem >= 100 ? tem : p?.umMes || 1000, R = rendeEmCada(v); if (!R.length) return '';
  const pior = R.find(x => x.id === 'poupanca'), mx = R[0].liquido, M = x => `<strong class="m">${fmt0(x)}</strong>`, mensal = (Math.pow(1 + c.cdi / 100, 1 / 12) - 1) * 100;
  const infl = c.ipcaEsp != null ? v * c.ipcaEsp / 100 : null, d = ordemDePagar(S.D.dividas)[0], ant = S.MERC.selic?.anterior, dif = ant != null ? v * (c.selic - ant) / 100 : 0;
  const L = [
    infl != null && ['porcento', `Para não perder da inflação, precisa render ${M(infl)}`, `É quanto os preços devem subir em um ano sobre ${M(v)}. ${pior.liquido < infl ? 'A poupança fica abaixo disso.' : 'Hoje os três passam.'}`],
    Math.abs(dif) >= 1 && ['tendencia', `A última mudança da Selic vale ${M(Math.abs(dif))} por ano`, `A taxa foi de ${fmtP(ant)} para ${fmtP(c.selic)}. Em ${M(v)}, isso é ganhar ${dif > 0 ? 'mais' : 'menos'}, antes do imposto.`],
    d && eCara(d) && ['fogo', `${esc(d.nome)} cobra ${fmtN(jurosDe(d), 1)}% ao mês`, `A reserva rende perto de ${fmtN(mensal, 1)}%. Cada real que paga essa dívida vale ${fmtN(jurosDe(d) / mensal, 0)} vezes o que renderia guardado.`],
  ].filter(Boolean);
  const nome = x => x.id === 'selic' ? termo('Tesouro Selic') : x.id === 'cdb' ? termo('CDB', x.nome) : x.nome + (naPoupanca ? ' <span class="selo roxo">a sua está aqui</span>' : '');
  return `<section class="card c-voce" aria-labelledby="hVc"><div class="card-cab"><div><h2 id="hVc">${tem >= 100 ? 'O que isso faz com a sua reserva' : 'O que isso faria com a sua reserva'}</h2><p class="muted pequeno">${tem >= 100 ? `Seus ${fmt0(v)}` : p ? `${fmt0(v)}, o seu primeiro mês de gastos` : `Exemplo com ${fmt0(v)}`}, por 12 meses e já sem imposto.</p></div><button type="button" class="link" data-ir="comparar">Testar outro valor ${ic('seta', 16)}</button></div>
    <div class="voce"><div><ul class="barras">${R.map(x => `<li><div class="cab-b"><span>${nome(x)}</span><strong class="m">+${fmt(x.liquido)}</strong></div><div class="trilho" aria-hidden="true"><div class="ench" style="width:${Math.max(2, x.liquido / mx * 100)}%;background:${x.id === 'poupanca' ? 'var(--k8)' : 'var(--accent)'}"></div></div></li>`).join('')}</ul>${mx - pior.liquido >= 1 ? `<p class="voce-dif">Entre o que mais rende e a poupança, são ${M(mx - pior.liquido)} de diferença em um ano.</p>` : ''}</div>
    <ul class="voce-l">${L.map(([i, t, x]) => `<li>${ic(i, 20)}<div><p class="voce-t">${t}</p><p>${x}</p></div></li>`).join('')}</ul></div><p class="muted pequeno nota">Conta com as taxas de hoje paradas por um ano. Nem todo CDB paga 100% do CDI: confira no app do banco.</p></section>`;
}
export function vRadar() {
  const c = ctx(), X = S.MERC, sub = 'Os números da economia que mexem com o seu dinheiro';
  if (!c) return topo('Juros, inflação e dólar', sub) + ABAS('radar') + `<section class="card">${semMercado()}</section>`;
  const f = X.focus || {}, anos = [0, 1, 2, 3].map(n => c.a + n), tes = titulosOrdenados(), tipos = [...new Set(tes.map(t => t.tipo))];
  const grupo = (t, l) => `<div class="ind-grupo"><h3>${t}</h3><ul>${l.filter(Boolean).join('')}</ul></div>`;
  return `${topo('Juros, inflação e dólar', `Dados públicos, atualizados em ${fmtHora(X.atualizadoEm)}`, `<button type="button" class="btn" data-acao="atualizar-mercado">${ic('atualizar', 18)}Atualizar</button>`)}${ABAS('radar')}<div class="entrar">
    <section class="card cartao-roxo radar-heroi" aria-labelledby="hLei"><h2 id="hLei">O que os números dizem</h2><ul class="leit-top">${leitura(c).slice(0, 3).map(([t, x]) => `<li><strong>${esc(t)}</strong><p>${esc(x)}</p></li>`).join('')}</ul></section>
    ${paraVoce(c)}
    <section class="card" aria-labelledby="hNum"><div class="card-cab"><h2 id="hNum">Os números de hoje</h2></div><div class="ind-grupos">
      ${grupo('Juros', [lin('Selic', fmtP(c.selic), X.selic.anterior != null ? `antes, ${fmtP(X.selic.anterior)}` : 'ao ano', 'A taxa básica da economia.'), lin('CDI', fmtP(c.cdi), 'ao ano', 'Referência de CDBs e caixinhas.'), c.juroReal != null && lin('Juro real', fmtP(c.juroReal, 1), 'ao ano', 'Selic menos a inflação esperada.'), c.poupanca != null && lin('Poupança', fmtP(c.poupanca, 1), 'ao ano', 'Isenta de imposto de renda.')])}
      ${grupo('Inflação e dólar', [lin('Inflação (IPCA)', fmtP(c.ipca12), '12 meses', 'Meta de 3%, com tolerância até 4,5%.', sparkline((X.ipcaMensal || []).map(p => p.valor), 'var(--k4)', 24)), c.dolar && lin('Dólar', fmt(c.dolar), c.dolar3m != null ? `${c.dolar3m >= 0 ? '+' : ''}${fmtP(c.dolar3m, 1)} em 3 meses` : '', 'Cotação de venda do Banco Central.', sparkline(X.dolar?.historico, 'var(--k2)', 24))])}
      <div class="ind-grupo"><h3>Bolsa e o que você acompanha</h3><ul>${c.ibov ? lin('Ibovespa', fmtN(c.ibov.preco, 0), dia(c.ibov), 'O principal índice da bolsa.', sparkline(c.ibov.historico, corTend(c.ibov.historico), 24)) : ''}
        ${S.D.acompanhar.map(k => { const q = cotacao(k); return lin(`${k} <button type="button" class="tirar" data-acao="tirar-codigo" data-id="${k}" aria-label="Parar de acompanhar ${k}">${ic('xis', 14)}</button>`, q ? fmt(q.preco) : '—', q ? dia(q) : '', q ? 'Últimos meses.' : S.carregandoMercado ? 'Buscando…' : 'Código não encontrado.', q ? sparkline(q.historico, corTend(q.historico), 24) : ''); }).join('')}</ul>
        <form data-form="acompanhar" class="acompanhar" novalidate>${campo({ id: 'k-codigo', rotulo: 'Acompanhar um código', ph: 'Ex.: ABCD3', attrs: 'maxlength="7" style="text-transform:uppercase" spellcheck="false"' })}<button type="submit" class="btn">${ic('mais', 18)}Incluir</button></form></div></div></section>
    <div class="grid"><section class="card s5" aria-labelledby="hFoc"><div class="card-cab"><div><h2 id="hFoc">O que o mercado espera</h2><p class="muted pequeno">Boletim Focus${f.selic?.data ? `, ${fmtData(f.selic.data)}` : ''}</p></div></div><div class="tabela-wrap"><table><thead><tr><th>Ano</th><th class="d">Selic</th><th class="d">Inflação</th></tr></thead><tbody>${anos.map(a => `<tr><td>${a}</td><td class="d">${fmtP(f.selic?.anos?.[a])}</td><td class="d">${fmtP(f.ipca?.anos?.[a])}</td></tr>`).join('')}</tbody></table></div><p class="muted pequeno nota">Previsão de economistas, não garantia. Muda toda semana.</p></section>
      <section class="card s7" aria-labelledby="hTes"><div class="card-cab"><div><h2 id="hTes">Taxas do Tesouro Direto</h2><p class="muted pequeno">${X.tesouro?.data ? fmtData(X.tesouro.data) : ''}</p></div></div>${tipos.map(tp => `<details class="tes"><summary><span>${tp.replace(' Aposentadoria Extra', '')}</span><span class="muted pequeno">${(() => { const x = tes.filter(t => t.tipo === tp).map(t => t.taxa), a = Math.min(...x), b = Math.max(...x); return prefixoTaxa(tp) + (a === b ? fmtP(a) : `${fmtP(a)} a ${fmtP(b)}`); })()}</span></summary><div class="tabela-wrap"><table><thead><tr><th>Vencimento</th><th class="d">Taxa</th><th class="d">Preço do título</th></tr></thead><tbody>${tes.filter(t => t.tipo === tp).map(t => `<tr><td>${fmtData(t.vencimento)}</td><td class="d">${prefixoTaxa(tp)}${fmtP(t.taxa)}</td><td class="d">${fmt(t.pu)}</td></tr>`).join('')}</tbody></table></div></details>`).join('') || '<p class="muted">As taxas não carregaram agora.</p>'}</section></div>
    <p class="muted pequeno nota">Fontes: Banco Central, Boletim Focus e Tesouro Transparente. Cotações da bolsa com atraso.</p></div>`;
}

/* ===================================================================== COMPARADOR */
const CP = { valor: 1000, meses: 12, ...CONFIG.comparador };
export const compararValor = v => { if (v > 0) CP.valor = v; };
export function refazerComparador() {
  const n = id => parseValor($('#' + id).value), val = n('c-valor'), cdb = n('c-cdb'), lci = n('c-lci');
  CP.meses = +$('#c-meses').value;
  if ([val, cdb, lci].some(x => isNaN(x) || x <= 0 || x > 1e12) || cdb > 500 || lci > 500) { $('#resComp').innerHTML = '<p class="neg">Confira os números: use valores maiores que zero.</p>'; return; }
  Object.assign(CP, { valor: val, cdb, lci }); $('#resComp').innerHTML = resultado();
}
function resultado() {
  const L = compararHoje(CP.valor, CP.meses, CP); if (!L.length) return semMercado();
  const mx = Math.max(...L.map(l => l.liquido), .01);
  return `<div class="comp">${L.map(l => `<div class="comp-l"><div class="nome"><strong>${esc(l.nome)}</strong><small>${fmtP(l.anual, 1)} ao ano · ${l.isento ? 'sem imposto' : `imposto de ${fmtP(l.ir, 1)}`}. ${esc(l.nota)}</small></div><div class="res"><span class="m">+${fmt(l.liquido)}</span><small>já sem imposto</small></div><div class="tr"><span style="width:${l.liquido / mx * 100}%;background:var(--accent)"></span></div></div>`).join('')}</div><p class="muted pequeno nota">Estimativa com as taxas de hoje paradas no período. Não inclui taxa de custódia nem IOF (resgate antes de 30 dias). Render mais não quer dizer ser melhor para você: prazo, risco e liquidez também contam.</p>`;
}
export function vComparar() {
  return `${topo('Comparar onde guardar', 'Quanto cada tipo de renda fixa renderia, já sem o imposto')}${ABAS('comparar')}<div class="grid entrar"><section class="card s4" aria-labelledby="hCp"><div class="card-cab"><h2 id="hCp">O que comparar</h2></div><div class="campos c1">
    ${campo({ id: 'c-valor', rotulo: 'Valor', tipo: 'dinheiro', valor: valorInput(CP.valor), attrs: 'data-comp' })}
    ${seletor({ id: 'c-meses', rotulo: 'Por quanto tempo', valor: CP.meses, opcoes: [[3, '3 meses'], [6, '6 meses'], [12, '1 ano'], [24, '2 anos'], [36, '3 anos'], [60, '5 anos']], attrs: 'data-comp' })}
    ${campo({ id: 'c-cdb', rotulo: 'CDB ou caixinha', tipo: 'numero', valor: valorInput(CP.cdb), suf: '% do CDI', dica: 'a taxa que o seu banco oferece', attrs: 'data-comp' })}
    ${campo({ id: 'c-lci', rotulo: 'LCI ou LCA', tipo: 'numero', valor: valorInput(CP.lci), suf: '% do CDI', attrs: 'data-comp' })}</div></section>
    <section class="card s8" aria-labelledby="hRc"><div class="card-cab"><h2 id="hRc">Rendimento no período</h2></div><div id="resComp" aria-live="polite">${resultado()}</div></section></div>${avisoLegal()}`;
}
