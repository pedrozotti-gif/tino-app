/* Tela "Onde guardar": a pessoa escolhe o nível (seguro, médio, arriscado) e vê o que existe nele, explicado.
   Ensina a escolher; nunca escolhe pela pessoa (CVM): sem banco, sem marca, sem porcentagem de divisão, sem "melhor para você". */
import { $, ic, esc, fmt, fmt0, fmtP, campo, parseValor, valorInput, plural } from '../util.js';
import { S } from '../estado.js';
import { hojeISO, diasEntre } from '../calculos.js';
import { app, topo, termo, avisoLegal, semMercado } from '../nucleo.js';
import { ctx } from '../mercado.js';
import { planoVivo } from '../guia.js';
import { NIVEIS, tiposDo, precisaDe, lerOferta, conferirOferta } from '../ondeguardar.js';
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
  return `<li class="card tipo" id="tipo-${t.id}"><div class="tipo-cab"><h3>${t.termo ? termo(t.termo, t.nome) : t.nome}</h3><span class="selo ${t.liquidez === 'diaria' ? 'verde' : 'roxo'}">${TIRAR[t.liquidez]}</span></div>
    <p>${esc(t.oque)}</p>
    <dl class="tipo-dl"><div><dt>Risco</dt><dd>${esc(t.risco)}</dd></div><div><dt>Pra tirar</dt><dd>${esc(t.tirar)}</dd></div><div><dt>Garantia</dt><dd>${esc(t.fgc)}</dd></div><div><dt>Imposto</dt><dd>${esc(t.ir)}</dd></div><div><dt>Pra começar</dt><dd>${esc(t.minimo)}</dd></div></dl>
    <div class="tipo-ac">${t.comparar ? `<button type="button" class="btn" data-acao="onde-comparar">${ic('comparar', 18)}Quanto renderia?</button>` : ''}${t.artigo ? `<button type="button" class="btn btn-fantasma" data-acao="ler" data-id="${t.artigo}">${ic('aprenda', 18)}Entender melhor</button>` : ''}${passo ? `<button type="button" class="btn btn-fantasma" data-ir="aporte">${ic('bandeira', 18)}Como aplicar pela 1ª vez</button>` : ''}</div></li>`;
}

/* ---------- o que cada objetivo do plano precisa ter ---------- */
function objetivos() {
  if (!S.D.guia) return '';
  const p = planoVivo(), o = p.p?.objetivo, h = hojeISO();
  const meses = o?.prazo ? Math.max(0, Math.round(diasEntre(h, o.prazo.length === 7 ? `${o.prazo}-01` : o.prazo) / 30.42)) : null;
  const L = [['Reserva pra emergência', precisaDe('reserva')], o && [esc(o.nome), precisaDe('objetivo', meses ?? 24)], ['Longo prazo (anos)', precisaDe('longo')]].filter(Boolean);
  return `<section class="card" aria-labelledby="hObj"><div class="card-cab"><div><h2 id="hObj">Seus objetivos</h2><p class="muted pequeno">O que o dinheiro de cada um precisa ter. É a mesma regra pra todo mundo.</p></div></div>
    <ul class="onde-obj">${L.map(([nome, r]) => `<li><div><strong>${nome}</strong><p>${r.precisa}.</p></div><button type="button" class="btn btn-p" data-acao="onde-nivel" data-id="${r.nivel}" ${r.filtro ? `data-filtro="${r.filtro}"` : ''}>Ver o nível ${NIVEIS[r.nivel].curto.toLowerCase()}</button></li>`).join('')}</ul></section>`;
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
    <section aria-labelledby="hTipos"><h2 class="sr-only" id="hTipos">O que existe no nível ${N.nome.toLowerCase()}</h2><ul class="tipos">${lista.map(cartaoTipo).join('')}</ul>
      ${c?.selic ? `<p class="muted pequeno">Hoje a Selic está em ${fmtP(c.selic)} ao ano${c.cdi ? ` e o CDI em ${fmtP(c.cdi)}` : ''}.</p>` : ''}</section>
    ${objetivos()}
    <section class="card" aria-labelledby="hOf"><div class="card-cab"><div><h2 id="hOf">Confere essa oferta</h2><p class="muted pequeno">Viu uma oferta no app do banco? Escreva aqui e veja quanto rende e o que ela tem.</p></div></div>
      <div class="campos c-of">${campo({ id: 'of-txt', rotulo: 'A oferta', valor: OF.txt, dica: 'como aparece no banco', attrs: 'maxlength="120"' })}${campo({ id: 'of-valor', rotulo: 'Quanto colocaria', tipo: 'dinheiro', valor: valorInput(OF.valor) })}</div>
      <p class="of-ex"><span class="muted pequeno">Exemplos:</span> ${EXEMPLOS.map(t => `<button type="button" class="chip" data-acao="oferta-ex" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</p>
      <div id="ofRes" aria-live="polite">${resultadoOferta()}</div></section>
  </div>${avisoLegal()}`;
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
  return story({ arquivo: 'tino-comecei.png', cor: 'menta', cara: 'uau', kicker: 'Comecei a investir', titulo: 'Primeiro passo dado', frase: 'Começando pela reserva, no meu ritmo.',
    destaques: [['Investimentos', String(n)], ['Desde', `${diasEntre(d, hojeISO()) < 1 ? 'hoje' : plural(diasEntre(d, hojeISO()), 'dia', 'dias') + ' atrás'}`]] });
}
