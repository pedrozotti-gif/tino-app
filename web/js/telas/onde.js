/* Tela "Onde guardar": a pessoa escolhe o nível (seguro, médio, arriscado) e vê o que existe nele, explicado.
   Ensina a escolher; nunca escolhe pela pessoa (CVM): sem banco, sem marca, sem porcentagem de divisão, sem "melhor para você". */
import { $, ic, esc, fmt, fmt0, fmtP, campo, parseValor, valorInput, plural } from '../util.js';
import { S } from '../estado.js';
import { hojeISO, diasEntre } from '../calculos.js';
import { app, topo, termo, semMercado } from '../nucleo.js';
import { ctx } from '../mercado.js';
import { planoVivo } from '../guia.js';
import { NIVEIS, tiposDo, lerOferta, conferirOferta, opcoesDoMes } from '../ondeguardar.js';
import { reservaHoje } from './sugestoes.js';
import { mostraPrimeiros } from './primeiros.js';
import { story } from '../story.js';

let nivel = 'seguro', filtro = null;
const OF = { txt: '', valor: 1000 };
const reduz = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const M = v => `<span class="m">${fmt(v)}</span>`;
const TIRAR = { diaria: 'Tira quando quiser', vencimento: 'Fica preso até a data', varia: 'Depende do produto', pregao: 'Vende em dia útil' };

/* ---------- os 3 níveis ---------- */
const botaoNivel = (id, n) => `<button type="button" class="niv niv-${n.cor}${id === nivel ? ' on' : ''}" aria-pressed="${id === nivel}" data-acao="onde-nivel" data-id="${id}">
  <span class="niv-ic">${ic(n.icone, 22)}</span><span class="niv-txt"><strong>${n.nome}</strong><small>${plural(tiposDo(id).length, 'tipo', 'tipos')}</small></span></button>`;

function lembreteReserva() {
  if (!S.D.guia) return `<p class="status-meta falta">${ic('escudo', 18)}<span><strong>Antes de arriscar, tenha a reserva pronta.</strong> Dinheiro de emergência fica no nível seguro, pra não precisar vender na hora errada.</span></p>`;
  const alvo = planoVivo().alvo, tem = reservaHoje().tem, f = alvo ? Math.min(1, tem / alvo) : 0, pc = Math.floor(f * 100);
  if (f >= 1) return `<p class="status-meta ok">${ic('ok', 18)}<span>Sua reserva está completa. Ela continua no nível seguro; aqui entra só o dinheiro que pode esperar anos.</span></p>`;
  return `<div class="onde-reserva"><p><strong>Antes de arriscar, tenha a reserva pronta.</strong> Se surgir um imprevisto, você não precisa vender na hora errada.</p>
    <div class="rl-cab"><span>${ic('escudo', 18)}Sua reserva</span><strong>${pc}%</strong></div><div class="barra" role="img" aria-label="Reserva: ${pc}% de ${fmt0(alvo)}"><i style="width:${pc}%"></i></div>
    <small class="muted"><span class="m">${fmt0(tem)}</span> de <span class="m">${fmt0(alvo)}</span></small></div>`;
}

function cartaoTipo(t) {
  const passo = t.nivel === 'seguro' && t.id !== 'poupanca' && mostraPrimeiros();
  return `<li class="tipo" id="tipo-${t.id}"><details><summary><span class="tipo-cab"><strong>${t.nome}</strong><small>${TIRAR[t.liquidez]} · ${GARANTIA(t)}</small></span>${ic('baixo', 18)}</summary>
    <div class="tipo-corpo"><p>${esc(t.oque)}</p>
    <dl class="tipo-dl"><div><dt>Risco</dt><dd>${esc(t.risco)}</dd></div><div><dt>Pra tirar</dt><dd>${esc(t.tirar)}</dd></div><div><dt>Garantia</dt><dd>${esc(t.fgc)}</dd></div><div><dt>Imposto</dt><dd>${esc(t.ir)}</dd></div><div><dt>Pra começar</dt><dd>${esc(t.minimo)}</dd></div></dl>
    <div class="tipo-ac">${t.comparar ? `<button type="button" class="btn" data-acao="onde-comparar">${ic('comparar', 18)}Quanto renderia?</button>` : ''}${t.artigo ? `<button type="button" class="btn btn-fantasma" data-acao="ler" data-id="${t.artigo}">${ic('aprenda', 18)}Entender melhor</button>` : ''}${passo ? `<button type="button" class="btn btn-fantasma" data-ir="aporte">${ic('bandeira', 18)}Como aplicar pela 1ª vez</button>` : ''}</div></div></details></li>`;
}

/* ---------- Fechar o mês: onde colocar o dinheiro deste mês, pelo nível que a pessoa escolheu no começo ---------- */
const mesesAte = prazo => prazo ? Math.max(0, Math.round(diasEntre(hojeISO(), prazo.length === 7 ? `${prazo}-01` : prazo) / 30.42)) : null;
const GARANTIA = t => /^Sim/.test(t.fgc) ? 'tem FGC' : /Tesouro/.test(t.fgc) ? 'garantido pelo Tesouro' : /^Quase/.test(t.fgc) ? 'quase sempre tem FGC' : 'sem garantia';
export function opcoesMesHtml() {
  const g = S.D.guia; if (!g) return '';
  const p = planoVivo(), o = p.p?.objetivo, L = opcoesDoMes({ divisao: p.mes.plano, risco: g.risco, objetivoMeses: mesesAte(o?.prazo), nomeObjetivo: o && esc(o.nome), cara: p.cara });
  if (!L.length) return '';
  return `<section class="card f-onde" aria-labelledby="hFo"><h3 id="hFo">Onde colocar este mês</h3>
    <p class="muted pequeno fo-pref">${g.risco ? `Pra longe, você prefere: <strong>${NIVEIS[g.risco].nome.toLowerCase()}</strong>.` : 'Você ainda não disse como prefere guardar pra longe.'} <button type="button" class="link" data-acao="q-mudar" data-q="risco">${g.risco ? 'Mudar' : 'Responder'}</button></p>
    ${L.map(x => `<div class="fo-parte"><div class="fo-cab"><strong>${x.nome}</strong><span class="m">${fmt0(x.valor)}</span></div><ul class="fo-tipos">${x.tipos.map(t => `<li><span class="fo-nome">${t.nome}</span><small>${TIRAR[t.liquidez].toLowerCase()} · ${GARANTIA(t)}</small></li>`).join('')}</ul></div>`).join('')}
    <div class="fo-pe"><p class="aviso-edu">${ic('info', 16)}Explicação, não recomendação. A escolha é sua.</p><button type="button" class="link" data-ir="onde" data-arg="${g.risco || 'seguro'}">Entender cada um ${ic('seta', 16)}</button></div></section>`;
}

/* ---------- Confere essa oferta ---------- */
const EXEMPLOS = ['CDB 100% do CDI, liquidez diária', 'LCI 92% do CDI, 2 anos', 'Tesouro IPCA+ 6,5%'];
const prazoTxt = m => m < 12 ? `${m} meses` : m % 12 ? `${(m / 12).toFixed(1).replace('.', ',')} anos` : plural(m / 12, 'ano', 'anos');
const NOME_TIPO = { cdb: 'CDB ou caixinha', lci: 'LCI', lca: 'LCA', poupanca: 'Poupança', 'tesouro-selic': 'Tesouro Selic', ipca: 'Tesouro IPCA+', pre: 'Prefixado' };
export function resultadoOferta() {
  const o = lerOferta(OF.txt);
  if (!o) return '<p class="muted">Escreva a oferta do jeito que o banco mostra. Ex.: "CDB 100% do CDI, liquidez diária".</p>';
  const c = ctx(); if (!c) return semMercado();
  const r = conferirOferta(o, OF.valor, c);
  const entendi = [o.tipo && NOME_TIPO[o.tipo], o.indexador === 'cdi' && `${fmtP(o.taxa, 0)} do CDI`, o.indexador === 'ipca' && `IPCA + ${fmtP(o.taxa, 1)}`, o.indexador === 'pre' && `${fmtP(o.taxa, 1)} ao ano`, o.liquidez === 'diaria' && 'liquidez diária', o.liquidez === 'vencimento' && 'só no vencimento', o.prazoMeses && prazoTxt(o.prazoMeses)].filter(Boolean);
  const cab = `<p class="of-entendi"><span class="muted">Entendi:</span> ${entendi.map(x => `<span class="of-tag">${esc(x)}</span>`).join('') || '<span class="muted">nada ainda</span>'}</p>`;
  if (!r || r.falta) return `${cab}<p class="status-meta falta">${ic('info', 18)}<span>Falta a taxa. Escreva quanto rende, como "100% do CDI", "IPCA + 6%" ou "13% ao ano".</span></p>`;
  const linha = l => `<tr><th scope="row">${prazoTxt(l.meses)}</th><td class="m-col"><strong>+${M(l.oferta)}</strong></td><td class="m-col">${l.poupanca != null ? `+${M(l.poupanca)}` : '—'}</td><td class="m-col">+${M(l.selic)}</td></tr>`;
  return `${cab}${r.estranha ? `<p class="status-meta erro">${ic('alerta', 18)}<span><strong>Taxa bem acima do comum.</strong> Isso pode ser golpe ou uma instituição frágil. Confira se ela é autorizada no <a href="https://www.bcb.gov.br/meubc/encontreinstituicao" target="_blank" rel="noopener noreferrer">site do Banco Central</a> antes de colocar dinheiro.</span></p>` : ''}
    <p class="muted pequeno">Quanto <span class="m">${fmt0(OF.valor)}</span> rendem, já sem o imposto, com as taxas de hoje paradas:</p>
    <div class="tabela-rolar"><table class="of-tab"><thead><tr><th scope="col">Em</th><th scope="col">Esta oferta</th><th scope="col">Poupança</th><th scope="col">Tesouro Selic</th></tr></thead><tbody>${r.linhas.map(linha).join('')}</tbody></table></div>
    <h3 class="of-h">O que esta oferta tem</h3>
    <ul class="of-check"><li>${ic('escudo', 18)}<span>${esc(r.check.garantia)}</span></li><li>${ic('relogio', 18)}<span>${esc(r.check.tirar)}</span></li><li>${ic('recibo', 18)}<span>${esc(r.check.imposto)}</span></li></ul>
    <p class="muted pequeno">Isto descreve a oferta; não diz se ela é boa pra você. Taxas mudam: confira no app do banco antes de aplicar.</p>`;
}
export function mexeuOferta() {
  OF.txt = $('#of-txt')?.value || ''; const v = parseValor($('#of-valor')?.value); OF.valor = v > 0 && v < 1e9 ? v : 1000;
  const r = $('#ofRes'); if (r) r.innerHTML = resultadoOferta();
}
export const valorOferta = () => OF.valor;
export function exemploOferta(b) { const t = $('#of-txt'); if (!t) return; t.value = b.dataset.t; mexeuOferta(); t.focus(); }

/* ---------- a tela ---------- */
export function vOnde(arg) {
  if (arg) { const [n, f] = String(arg).split(':'); if (NIVEIS[n]) { nivel = n; filtro = f || null; } }
  const N = NIVEIS[nivel], lista = tiposDo(nivel).filter(t => !filtro || t.liquidez === filtro), c = ctx();
  return `${topo('Onde guardar', 'O que existe em cada nível, explicado. A escolha é sua.')}<div class="tela-pilha entrar">
    <section class="card" aria-labelledby="hNiv" id="ondeNiveis"><h2 id="hNiv">Que tipo de guardar você procura?</h2>
      <div class="niveis" role="group" aria-label="Nível de risco">${Object.entries(NIVEIS).map(([id, n]) => botaoNivel(id, n)).join('')}</div>
      <p class="niv-frase">${N.frase}</p>
      ${filtro ? `<p class="of-entendi"><span class="chip on">${ic('ok', 16)}Só os que dá pra tirar no mesmo dia</span><button type="button" class="link" data-acao="onde-nivel" data-id="${nivel}">Ver todos</button></p>` : ''}
      ${nivel === 'arriscado' ? lembreteReserva() : ''}
      <p class="aviso-edu">${ic('info', 16)}Isto é explicação, não recomendação. A escolha é sua.</p></section>
    <section class="card" aria-labelledby="hTipos"><h2 id="hTipos">O que existe no nível ${N.nome.toLowerCase()}</h2><p class="muted pequeno">Toque num tipo pra ver os detalhes.</p><ul class="tipos">${lista.map(cartaoTipo).join('')}</ul>
      ${c?.selic ? `<p class="muted pequeno">Hoje a Selic está em ${fmtP(c.selic)} ao ano${c.cdi ? ` e o CDI em ${fmtP(c.cdi)}` : ''}.</p>` : ''}</section>
    <section class="card" aria-labelledby="hOf"><details class="of-det" ${OF.txt ? 'open' : ''}><summary><span><h2 id="hOf">Confere essa oferta</h2><small class="muted">Viu uma oferta no banco? Veja quanto rende e o que ela tem.</small></span>${ic('baixo', 18)}</summary>
      <div class="campos c-of">${campo({ id: 'of-txt', rotulo: 'A oferta', valor: OF.txt, dica: 'como aparece no banco', attrs: 'maxlength="120"' })}${campo({ id: 'of-valor', rotulo: 'Quanto colocaria', tipo: 'dinheiro', valor: valorInput(OF.valor) })}</div>
      <p class="of-ex"><span class="muted pequeno">Exemplos:</span> ${EXEMPLOS.map(t => `<button type="button" class="chip" data-acao="oferta-ex" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</p>
      <div id="ofRes" aria-live="polite">${resultadoOferta()}</div></details></section>
  </div>`;
}
export function escolherNivel(b) {
  nivel = b.dataset.id; filtro = b.dataset.filtro || null;
  const voltar = !b.closest('#ondeNiveis');
  app.redesenhar();
  const alvo = $('#ondeNiveis'); if (voltar && alvo) alvo.scrollIntoView({ block: 'start', behavior: reduz() ? 'auto' : 'smooth' });
  $(`[data-acao="onde-nivel"][data-id="${nivel}"]`, alvo)?.focus({ preventScroll: true });
}

/* ---------- story "Comecei a investir": só contagem e nível, sem valores ---------- */
export const primeiraCompra = () => S.D.movimentos.filter(m => m.tipo === 'compra' && !m.inicial).map(m => m.data).sort()[0] || null;
export function postarComeco() {
  const d = primeiraCompra(); if (!d) return;
  const n = new Set(S.D.movimentos.filter(m => m.tipo === 'compra' && !m.inicial).map(m => m.ativo)).size;
  return story({ arquivo: 'tino-comecei.png', mundo: 'jardim', cara: 'uau', aderece: 'broto', fita: 'Comecei a investir', titulo: 'Primeiro passo dado', frase: 'Começando pela reserva, no meu ritmo.', selo: 'Plantei a primeira',
    destaques: [['Investimentos', String(n)], ['Desde', `${diasEntre(d, hojeISO()) < 1 ? 'hoje' : plural(diasEntre(d, hojeISO()), 'dia', 'dias') + ' atrás'}`]] });
}
