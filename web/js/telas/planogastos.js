/* "Plano de gastos": duas perguntas numa tela só e, em seguida, a sugestão. Nada muda até a pessoa tocar em "Usar este plano". */
import { $, ic, esc, fmt0, parseValor, nomeMes, toast } from '../util.js';
import { S } from '../estado.js';
import { hojeISO, mesDe } from '../calculos.js';
import { abrirDialogo, mudou } from '../nucleo.js';
import { orcamentoMudou } from '../guia.js';
import { rendaDoMes } from '../vida.js';
import * as PG from '../planogastos.js';

let R = null, dedo = false;   // dedo: o botão do mouse (ou o toque) está apertado agora
addEventListener('pointerdown', () => { dedo = true; }, true); ['pointerup', 'pointercancel'].forEach(e => addEventListener(e, () => { dedo = false; }, true));
const ICONE = { moradia: 'casa', contas: 'recibo', comida: 'carrinho', transporte: 'carro', saude: 'livro', familia: 'pessoas', parcelas: 'recibo', lazer: 'musica', delivery: 'sacola', compras: 'presente', assinaturas: 'celular', pessoas: 'pessoas' };
const conta = () => PG.montarGastos(S.D, hojeISO(), R);

export function abrirPlanoGastos() {
  const g = S.D.planoGastos; R = { paga: g ? [...g.paga] : PG.pagaVisto(S.D, hojeISO()), fica: g ? [...g.fica] : [], valores: {}, mexidos: {}, guardar: null };
  if (!conta()) return semDados();
  if (g) verPlano(); else perguntas();
}
function semDados() {
  const renda = !(rendaDoMes(S.D) > 0);
  abrirDialogo('Plano de gastos', renda ? 'Antes, o Tino precisa saber quanto entra por mês.' : 'Ainda não sei quanto você gasta, e não vou inventar.', `${renda ? '' : '<p>Traga o extrato do banco, ou anote seus gastos por uns 10 dias. Com isso o Tino sugere um limite para cada coisa.</p>'}<div class="dlg-rodape"><button type="button" class="btn" data-acao="abrir-orcamento">Colocar limites à mão</button>${renda ? '<button type="button" class="btn btn-primario" data-ir="plano">Dizer quanto entra</button>' : '<button type="button" class="btn btn-primario" data-acao="extrato-guia">Trazer o extrato</button>'}</div>`);
}

/* ---------- as duas perguntas ---------- */
const chips = (q, L) => `<div class="pg-chips">${L.map(([id, n]) => { const on = R[q].includes(id), cheio = q === 'fica' && !on && R.fica.length >= PG.MAX_FICA; return `<button type="button" class="pg-chip" data-acao="pg-chip" data-q="${q}" data-id="${esc(id)}" aria-pressed="${on}" ${cheio ? 'aria-disabled="true"' : ''}>${ic(on ? 'ok' : ICONE[id] || 'mais', 18)}${esc(n)}</button>`; }).join('')}</div>`;
export function perguntas() {
  const visto = !S.D.planoGastos && R.paga.length, fica = PG.opcoesFica(S.D);
  abrirDialogo('Plano de gastos', 'Responda e o Tino sugere os limites.', `<div id="areaPg"><section class="pg-q"><h3>O que sai do seu bolso?</h3><p class="muted">${visto ? 'Já marquei o que vi. Falta algo?' : 'Marque o que você paga, mesmo que só uma parte.'}</p>${chips('paga', PG.opcoesPaga(S.D))}</section>
    ${fica.length ? `<section class="pg-q"><h3>Do que você não abre mão?</h3><p class="muted">Escolha até 2.</p>${chips('fica', fica)}</section>` : ''}</div>
    <div class="dlg-rodape"><button type="button" class="btn btn-primario btn-largo" data-acao="pg-ver" data-foco>Ver meu plano ${ic('seta', 18)}</button></div>`);
}
export function tocarChip(b) {
  const { q, id } = b.dataset; if (b.getAttribute('aria-disabled') === 'true') return toast('São no máximo 2. Tire uma para escolher outra.', 'info');
  R[q] = R[q].includes(id) ? R[q].filter(x => x !== id) : [...R[q], id]; R.mexidos = {}; R.guardar = null;
  perguntas(); $(`#dialogo [data-q="${q}"][data-id="${CSS.escape(id)}"]`)?.focus();
}

/* ---------- a sugestão ---------- */
const passo = (id, nome, v, menos) => `<div class="pg-passo" role="group" aria-label="${esc(nome)}"><button type="button" data-acao="pg-passo" data-id="${esc(id)}" data-d="-1" aria-label="Diminuir ${esc(nome)}" ${menos ? '' : 'aria-disabled="true"'}>${ic('menos', 18)}</button><input type="text" inputmode="numeric" data-pg="${esc(id)}" value="${Math.round(v)}" maxlength="9" aria-label="${esc(nome)}, limite por mês em reais"><button type="button" data-acao="pg-passo" data-id="${esc(id)}" data-d="1" aria-label="Aumentar ${esc(nome)}">${ic('mais', 18)}</button></div>`;
function linha(x, p) {
  return `<li><div class="pg-lin"><span class="pg-ic">${ic(ICONE[x.id] || 'recibo', 20)}</span><div><strong>${esc(x.id === 'pessoas' ? 'Pix com pessoas' : x.c.nome)}</strong><small>hoje uns <span class="m">${fmt0(x.media)}</span></small></div>${passo(x.id, x.c.nome, x.lim, x.lim > p.passo)}</div>
    <p class="pg-por"><strong>${x.base}</strong> ${x.por}</p>${x.dica ? `<p class="pg-dica">${ic('tendencia', 16)}<span>${x.dica}</span></p>` : ''}${x.foi > x.lim + .5 ? `<p class="pg-dica pg-ja">${ic('info', 16)}<span>Em ${nomeMes(mesDe(hojeISO()))} já foram ${fmt0(x.foi)}, então este mês aparece como passado.</span></p>` : ''}</li>`;
}
const grupo = (t, s, L, p) => L.length ? `<section class="pg-g"><h3>${t}</h3><p class="muted">${s}</p><ul>${L.map(x => linha(x, p)).join('')}</ul></section>` : '';
const aviso = (i, h) => `<p class="pg-aviso">${ic(i, 20)}<span>${h}</span></p>`;
function htmlPlano(p) {
  const partes = [['contas', 'Contas', p.fixas], ['guardar', 'Guardar', p.guardar], ['dia', 'Dia a dia', p.dia], ['livre', p.livre < 0 ? 'Falta' : 'Livre', p.livre]], G = t => p.L.filter(x => x.tipo === t);
  return `<section class="heroi-area pg-heroi"><p>Entra por mês</p><strong class="pg-num m">${fmt0(p.renda)}</strong><div class="pg-barra" aria-hidden="true">${partes.map(([k, , v]) => v > 0 ? `<i class="pg-${k}" style="flex:${v} 0 0"></i>` : '').join('')}</div><dl>${partes.map(([k, n, v]) => `<div><dt><i class="pg-${k}"></i>${n}</dt><dd class="m">${fmt0(Math.abs(v))}</dd></div>`).join('')}</dl></section>
    ${p.estimativa ? aviso('info', `<strong>Ainda é estimativa.</strong> Só vi ${p.B.dias} dias dos seus gastos. Quando o mês fechar, vale refazer.`) : ''}
    ${p.livre < 0 ? aviso('aviso', `<strong>A conta não fecha: faltam ${fmt0(-p.livre)}.</strong> Diminua algum limite, ou veja se dá para renegociar uma conta fixa.`) : p.aperto ? aviso('aviso', `<strong>Hoje sai mais do que entra.</strong> Por isso alguns valores caíram mais${p.sugerido < p.meta ? `, e guardar ficou em ${fmt0(p.sugerido)} por enquanto` : ''}.`) : ''}
    ${p.falta.length && (p.semValor.length || p.falta.some(f => f.valor)) ? `<section class="pg-g pg-faltam"><h3>Falta um valor</h3><p class="muted">Você disse que paga, mas não achei nos seus gastos.</p>${p.falta.map(f => `<label><span>${f.nome}, por mês</span><input type="text" inputmode="numeric" data-pg-falta="${f.id}" value="${f.valor || ''}" placeholder="R$" maxlength="9"></label>`).join('')}</section>` : ''}
    ${p.resto ? `<p class="muted pequeno">Em Contas estão ${fmt0(p.resto)} que você informou no começo e que não aparecem nos seus gastos.</p>` : ''}
    ${grupo('Dá para melhorar', 'Um passo pequeno agora. No mês que vem, dá para dar o próximo.', G('ajuste'), p)}${grupo('Você não abre mão', 'Só mexo aqui se a conta não fechar.', G('fica'), p)}${grupo('Você precisa', 'Aqui não tem corte.', G('preciso'), p)}
    <section class="pg-g"><h3>Guardar</h3><ul><li><div class="pg-lin"><span class="pg-ic">${ic('escudo', 20)}</span><div><strong>Todo mês</strong><small>${p.meta ? 'do seu plano de guardar' : 'opcional'}</small></div>${passo('guardar', 'Guardar', p.guardar, p.guardar > 0)}</div></li></ul></section>
    <p class="pg-links"><button type="button" class="link" data-acao="pg-perguntas">${ic('editar', 16)}Mudar respostas</button><button type="button" class="link" data-acao="abrir-orcamento">${ic('lista', 16)}Categorias e limites</button></p>`;
}
const pe = p => `<p>${p.livre < 0 ? 'Ainda falta' : 'Livre no mês'}<strong class="m">${fmt0(Math.abs(p.livre))}</strong></p><button type="button" class="btn btn-primario" data-acao="pg-usar" ${p.livre < 0 || p.semValor.length ? 'disabled' : ''}>${p.semValor.length ? 'Preencha o que falta' : 'Usar este plano'}</button>`;
export function verPlano() {
  const p = conta(); if (!p) return semDados();
  abrirDialogo('Seu plano de gastos', 'É uma sugestão. Mude o que quiser: só vale quando você aceitar.', `<div id="areaPg">${htmlPlano(p)}</div><div class="pg-pe" id="pePg" aria-live="polite">${pe(p)}</div>`);
  $('#dialogo .exp-corpo').scrollTop = 0; $('#dialogo [data-acao="fechar-dialogo"]').focus({ preventScroll: true });
}
function repintar(sel) { const p = conta(); $('#areaPg').innerHTML = htmlPlano(p); $('#pePg').innerHTML = pe(p); if (sel) $(`#dialogo ${sel}`)?.focus({ preventScroll: true }); }
const por = (p, id, v) => { if (id === 'guardar') R.guardar = Math.max(0, v); else R.mexidos[id] = Math.max(1, v); };
export function mexerPasso(b) {
  const { id, d } = b.dataset, p = conta(), at = id === 'guardar' ? p.guardar : p.L.find(x => x.id === id)?.lim; if (at == null || b.getAttribute('aria-disabled') === 'true') return;
  if (+d > 0 && p.livre < p.passo) return toast('Não sobra dinheiro livre. Diminua outro valor primeiro.', 'info');
  por(p, id, Math.max(id === 'guardar' ? 0 : p.passo, at + p.passo * +d)); repintar(`[data-acao="pg-passo"][data-id="${CSS.escape(id)}"][data-d="${d}"]`);
}
/* digitou um valor. Devolve true se o campo era daqui */
export function mudouCampo(t) {
  const id = t.dataset?.pg, f = t.dataset?.pgFalta; if (!R || (!id && !f)) return false;
  const v = Math.round(parseValor(t.value));
  if (f) { if (v > 0 && v <= 1e8) R.valores[f] = v; else delete R.valores[f]; R.mexidos = {}; R.guardar = null; }
  else if ((v > 0 || (id === 'guardar' && v === 0)) && v <= 1e8) por(null, id, v); else toast('Use só números.', 'info');
  /* o foco já foi para outro lugar: volta para ele depois de redesenhar. Se foi um toque num botão, espera ele terminar, para não perder o clique */
  const refaz = () => { if (!$('#dialogo').open) return; const a = document.activeElement, s = a?.dataset?.pg ? `[data-pg="${CSS.escape(a.dataset.pg)}"]` : a?.dataset?.acao === 'pg-passo' ? `[data-acao="pg-passo"][data-id="${CSS.escape(a.dataset.id)}"][data-d="${a.dataset.d}"]` : a?.dataset?.acao ? `[data-acao="${a.dataset.acao}"]` : ''; if ($('#areaPg') && $('#pePg')) repintar(s); };
  if (dedo) addEventListener('pointerup', () => setTimeout(refaz, 30), { once: true }); else setTimeout(refaz);
  return true;
}
export function usarPlano() {
  const p = conta(); if (!p || p.livre < 0 || p.semValor.length) return;
  mudou('Plano de gastos valendo.', () => {
    const D = S.D, antes = D.orcamento, lim = Object.fromEntries(p.L.map(x => [x.id, x.lim]));
    D.orcamento = antes.map(c => ({ ...c, limite: lim[c.id] ?? null })); orcamentoMudou(antes);
    if ((D.plano.aporteMensal || 0) !== p.guardar) { D.plano.aporteMensal = p.guardar || null; if (D.guia) D.guia.valor = p.guardar || null; }
    D.planoGastos = { em: hojeISO(), paga: R.paga, fica: R.fica };
  });
}
