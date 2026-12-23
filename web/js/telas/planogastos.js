/* "Plano de gastos": duas perguntas, uma por tela, e a sugestão numa página só dela. Nada muda até a pessoa tocar em "Usar este plano". */
import { $, ic, esc, fmt0, parseValor, nomeMes, toast } from '../util.js';
import { S } from '../estado.js';
import { hojeISO, mesDe } from '../calculos.js';
import { mesAoVivo } from '../gastos.js';
import { topo, mudou, app } from '../nucleo.js';
import { orcamentoMudou } from '../guia.js';
import { rendaDoMes } from '../vida.js';
import * as PG from '../planogastos.js';

let R = null, dedo = false, volta = false;   // dedo: o mouse (ou o toque) está apertado agora; volta: está mudando uma resposta e volta para o plano
addEventListener('pointerdown', () => { dedo = true; }, true); ['pointerup', 'pointercancel'].forEach(e => addEventListener(e, () => { dedo = false; }, true));
const ICONE = { moradia: 'casa', contas: 'celular', comida: 'carrinho', transporte: 'carro', saude: 'livro', familia: 'pessoas', parcelas: 'recibo', lazer: 'musica', delivery: 'sacola', compras: 'presente', assinaturas: 'celular', pessoas: 'pessoas' };
const conta = () => PG.montarGastos(S.D, hojeISO(), R), ir = a => app.irPara('planogastos', a);
const doSalvo = () => { const g = S.D.planoGastos; return { paga: g ? [...g.paga] : PG.pagaVisto(S.D, hojeISO()), fica: g ? [...g.fica] : [], valores: {}, mexidos: {}, guardar: null }; };
const temFica = () => PG.opcoesFica(S.D).length > 0;

export function abrirPlanoGastos() { R = doSalvo(); volta = false; ir(S.D.planoGastos ? 'plano' : null); }
export function vPlanoGastos(arg) {
  R ||= doSalvo();
  if (!conta()) return semDados();
  if (arg === 'pronto' && S.D.planoGastos) return pronto();
  return `<div class="pg-tela">${arg === 'plano' || arg === 'pronto' ? plano() : pergunta(arg === 'fica' && temFica() ? 'fica' : 'paga')}</div>`;
}
function semDados() {
  const renda = !(rendaDoMes(S.D) > 0);
  return `${topo('Plano de gastos')}<section class="card pg-card pg-vazio"><h2>${renda ? 'Quanto entra por mês?' : 'Ainda não sei quanto você gasta'}</h2><p>${renda ? 'O Tino precisa saber disso para montar o plano.' : 'E não vou inventar. Traga o extrato do banco, ou anote seus gastos por uns 10 dias, e o Tino sugere um limite para cada coisa.'}</p><div class="dlg-rodape"><button type="button" class="btn" data-acao="abrir-orcamento">Colocar limites à mão</button>${renda ? '<button type="button" class="btn btn-primario" data-ir="plano">Dizer quanto entra</button>' : '<button type="button" class="btn btn-primario" data-acao="extrato-guia">Trazer o extrato</button>'}</div></section>`;
}

/* ---------- as duas perguntas ---------- */
const PERG = {
  paga: { t: 'O que sai do seu bolso?', s: 'Marque tudo o que você paga, mesmo que só uma parte.', pq: 'Se marcar algo que não está nos seus gastos, o Tino pergunta o valor. Ele nunca inventa.', ops: () => PG.opcoesPaga(S.D) },
  fica: { t: 'Do que você não abre mão?', s: 'Escolha até 2. O Tino deixa como está e só mexe se a conta não fechar.', pq: 'Plano que tira tudo o que você gosta não dura um mês.', ops: () => PG.opcoesFica(S.D) },
};
function pergunta(q) {
  const P = PERG[q], n = temFica() ? 2 : 1, k = q === 'paga' ? 1 : 2, visto = q === 'paga' && !S.D.planoGastos && !volta && R.paga.length;
  return `<section class="q-tela pg-q" aria-labelledby="cTit"><div class="q-prog"><button type="button" class="icone-redondo" data-acao="pg-voltar" data-q="${q}" aria-label="Voltar">${ic('voltar', 18)}</button><div class="barrinha" role="img" aria-label="Pergunta ${k} de ${n}"><span style="width:${k / n * 100}%"></span></div><span class="muted">${k} de ${n}</span></div>
    <h1 id="cTit" tabindex="-1">${P.t}</h1><p class="q-sub">${P.s}</p>${visto ? `<p class="pg-vi">${ic('ok', 18)}<span>Já marquei o que vi nos seus gastos.</span></p>` : ''}
    <div class="q-ops">${P.ops().map(([id, nome]) => { const on = R[q].includes(id), cheio = q === 'fica' && !on && R.fica.length >= PG.MAX_FICA; return `<button type="button" class="q-op" data-acao="pg-chip" data-q="${q}" data-id="${esc(id)}" aria-pressed="${on}" ${cheio ? 'aria-disabled="true"' : ''}><span class="vazio-ic">${ic(ICONE[id] || 'recibo', 20)}</span><span><strong>${esc(nome)}</strong></span><span class="pg-marca">${ic('certo', 16)}</span></button>`; }).join('')}</div>
    <p class="pg-pq">${ic('info', 18)}<span><strong>Por que pergunto:</strong> ${P.pq}</span></p>
    <button type="button" class="btn btn-primario btn-largo" data-acao="pg-seguir" data-q="${q}">${volta || q === 'fica' || n === 1 ? 'Ver meu plano' : 'Continuar'} ${ic('seta', 18)}</button></section>`;
}
export const seguir = q => { ir(!volta && q === 'paga' && temFica() ? 'fica' : 'plano'); };
export const voltar = q => { if (volta) ir('plano'); else if (q === 'fica') ir(null); else app.irPara('gastos'); };
export const mudarResposta = q => { volta = true; ir(q === 'fica' ? 'fica' : null); };
export function tocarChip(b) {
  const { q, id } = b.dataset; if (b.getAttribute('aria-disabled') === 'true') return toast('São no máximo 2. Tire uma para escolher outra.', 'info');
  R[q] = R[q].includes(id) ? R[q].filter(x => x !== id) : [...R[q], id]; R.mexidos = {}; R.guardar = null;
  $('.pg-tela').innerHTML = pergunta(q); $(`.pg-tela [data-q="${q}"][data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
}

/* ---------- a sugestão ---------- */
const passo = (id, nome, v, menos) => `<div class="pg-passo" role="group" aria-label="${esc(nome)}"><button type="button" data-acao="pg-passo" data-id="${esc(id)}" data-d="-1" aria-label="Diminuir ${esc(nome)}" ${menos ? '' : 'aria-disabled="true"'}>${ic('menos', 18)}</button><label><span aria-hidden="true">R$</span><input type="text" class="m" inputmode="numeric" data-pg="${esc(id)}" value="${Math.round(v)}" maxlength="9" style="width:${Math.max(2, String(Math.round(v)).length) + .6}ch" aria-label="${esc(nome)}, limite por mês em reais"></label><button type="button" data-acao="pg-passo" data-id="${esc(id)}" data-d="1" aria-label="Aumentar ${esc(nome)}">${ic('mais', 18)}</button></div>`;
const nomeCat = x => x.id === 'pessoas' ? 'Pix com pessoas' : x.c.nome;
function linha(x, p) {
  return `<li><div class="pg-lin"><span class="pg-ic">${ic(ICONE[x.id] || 'recibo', 20)}</span><div><strong>${esc(nomeCat(x))}</strong>${x.tipo === 'fica' ? `<span class="pg-tag">${ic('coracao', 13)}não abro mão</span>` : `<small>hoje uns <span class="m">${fmt0(x.media)}</span></small>`}</div>${passo(x.id, nomeCat(x), x.lim, x.lim > p.passo)}</div>
    <p class="pg-por"><strong>${x.base}</strong> ${x.por}</p>${x.dica ? `<p class="pg-dica">${ic('tendencia', 16)}<span>${x.dica}</span></p>` : ''}${x.foi > x.lim + .5 ? `<p class="pg-dica pg-ja">${ic('info', 16)}<span>Em ${nomeMes(mesDe(hojeISO()))} já foram ${fmt0(x.foi)}, então este mês aparece como passado.</span></p>` : ''}</li>`;
}
const cartao = (t, s, corpo) => `<section class="card pg-card"><h2>${t}</h2>${s ? `<p>${s}</p>` : ''}${corpo}</section>`;
const grupo = (t, s, L, p) => L.length ? cartao(t, s, `<ul class="pg-lista">${L.map(x => linha(x, p)).join('')}</ul>`) : '';
const aviso = (i, h) => `<p class="pg-aviso">${ic(i, 20)}<span>${h}</span></p>`;
function vida() {
  const nomes = (q, L) => PERG[q].ops().filter(([id]) => L.includes(id)).map(([, n]) => n.toLowerCase()).join(', '), anda = PG.comoAnda(S.D);
  const b = (q, i, t) => `<li><button type="button" data-acao="pg-mudar" data-q="${q}" aria-label="Mudar: ${esc(t)}">${ic(i, 18)}<span>${esc(t)}</span>${ic('editar', 16)}</button></li>`, pg = nomes('paga', R.paga), fi = nomes('fica', R.fica);
  return cartao('O que entendi da sua vida', 'Toque para mudar. O plano se refaz.', `<ul class="pg-vida">${b('paga', 'recibo', pg ? `Paga: ${pg}` : 'Não marcou nenhuma conta')}${temFica() ? b('fica', 'coracao', fi ? `Não abre mão: ${fi}` : 'Pode mexer em tudo') : ''}${anda ? `<li><div>${ic('carro', 18)}<span>${anda === 'app' ? 'Anda mais de carro de aplicativo' : 'Anda de carro ou moto'}<small>vi nos seus gastos</small></span></div></li>` : ''}</ul>`);
}
function plano() {
  const p = conta(), G = t => p.L.filter(x => x.tipo === t), contas = p.L.filter(x => x.fixo && x.id !== 'pessoas').map(x => x.c.nome.toLowerCase());
  const partes = [['contas', 'Contas', p.fixas, [...contas, ...(p.resto ? [`${fmt0(p.resto)} que você informou no começo`] : [])].join(', ')], ['guardar', 'Guardar', p.guardar, ''], ['dia', 'Dia a dia', p.dia, 'os outros limites desta tela'], ['livre', p.livre < 0 ? 'Falta' : 'Livre', p.livre, p.livre < 0 ? 'a conta ainda não fecha' : 'sem destino, para imprevisto']];
  return `${topo('Seu plano de gastos', 'É uma sugestão feita com as suas respostas e os seus gastos. Mude o que quiser: só vale quando você aceitar.')}
  <div class="pg-grade"><div class="pg-col">
    <section class="heroi-area pg-heroi" aria-labelledby="pgEntra"><h2 id="pgEntra">Entra por mês</h2><strong class="pg-num m">${fmt0(p.renda)}</strong><div class="pg-barra" aria-hidden="true">${partes.map(([k, , v]) => v > 0 ? `<i class="pg-${k}" style="flex:${v} 0 0"></i>` : '').join('')}</div><ul>${partes.map(([k, n, v, s]) => `<li><i class="pg-${k}"></i><span>${n}${s ? `<small>${esc(s)}</small>` : ''}</span><strong class="m">${fmt0(Math.abs(v))}</strong></li>`).join('')}</ul></section>
    ${vida()}</div>
  <div class="pg-col">
    ${p.estimativa ? aviso('info', `<strong>Ainda é estimativa.</strong> Só vi ${p.B.dias} dias dos seus gastos. Quando o mês fechar, o Tino te avisa para refazer.`) : ''}
    ${p.livre < 0 ? aviso('aviso', `<strong>A conta não fecha: faltam ${fmt0(-p.livre)}.</strong> Diminua algum limite, ou veja se dá para renegociar uma conta fixa.`) : p.aperto ? aviso('aviso', `<strong>Hoje sai mais do que entra.</strong> Por isso alguns valores caíram mais${p.sugerido < p.meta ? `, e guardar ficou em ${fmt0(p.sugerido)} por enquanto` : ''}.`) : ''}
    ${p.semValor.length || p.falta.some(f => f.valor) ? cartao('Falta um valor', 'Você disse que paga, mas não achei nos seus gastos.', `<div class="pg-faltam">${p.falta.map(f => `<label><span>${f.nome}, por mês</span><input type="text" inputmode="numeric" data-pg-falta="${f.id}" value="${f.valor || ''}" placeholder="R$" maxlength="9"></label>`).join('')}</div>`) : ''}
    ${grupo('Você precisa', 'Aqui não tem corte.', G('preciso'), p)}${grupo('Você não abre mão', 'Só mexo aqui se a conta não fechar.', G('fica'), p)}${grupo('Dá para melhorar', 'Um passo pequeno agora. No mês que vem, dá para dar o próximo.', G('ajuste'), p)}
    ${cartao('Guardar', '', `<ul class="pg-lista"><li><div class="pg-lin"><span class="pg-ic">${ic('escudo', 20)}</span><div><strong>Todo mês</strong><small>${p.meta ? 'do seu plano de guardar' : 'opcional'}</small></div>${passo('guardar', 'Guardar', p.guardar, p.guardar > 0)}</div></li></ul>`)}
    <button type="button" class="link pg-cats" data-acao="abrir-orcamento">${ic('lista', 16)}Mudar as categorias à mão</button>
  </div></div>
  <div class="pg-pe"><p aria-live="polite">${p.livre < 0 ? 'Ainda falta' : 'Livre no mês'}<strong class="m">${fmt0(Math.abs(p.livre))}</strong></p><button type="button" class="btn btn-primario" data-acao="pg-usar" ${p.livre < 0 || p.semValor.length ? 'disabled' : ''}>${p.semValor.length ? 'Preencha o que falta' : 'Usar este plano'}</button></div>`;
}
/* aceitou: mostra como ficou o mês, com os números de verdade */
function pronto() {
  const v = mesAoVivo(S.D, hojeISO()), L = v.cats.filter(x => x.limite);
  return `<div class="pg-tela pg-fim"><h1 id="cTit" tabindex="-1">Combinado. Já está valendo.</h1><p class="q-sub">É assim que ${nomeMes(v.mes)} está até agora:</p><section class="card pg-card"><ul class="pg-barras">${L.map(x => { const passou = x.gasto > x.limite + .5; return `<li><div><span>${esc(x.c.id === 'pessoas' ? 'Pix com pessoas' : x.c.nome)}</span><span class="m">${fmt0(x.gasto)} de ${fmt0(x.limite)}</span></div><div class="pg-t" aria-hidden="true"><i class="${passou ? 'passou' : ''}" style="width:${Math.min(100, x.gasto / x.limite * 100)}%"></i></div><small>${passou ? `passou ${fmt0(x.gasto - x.limite)}` : `ainda dá ${fmt0(x.limite - x.gasto)}`}</small></li>`; }).join('')}</ul></section><button type="button" class="btn btn-primario btn-largo" data-ir="gastos">Ir para Meus gastos ${ic('seta', 18)}</button><button type="button" class="btn btn-largo" data-acao="pg-abrir">Mudar o plano</button></div>`;
}
function repintar(sel) { const y = scrollY; $('.pg-tela').innerHTML = plano(); scrollTo(0, y); if (sel) $(`.pg-tela ${sel}`)?.focus({ preventScroll: true }); }
const por = (id, v) => { if (id === 'guardar') R.guardar = Math.max(0, v); else R.mexidos[id] = Math.max(1, v); };
export function mexerPasso(b) {
  const { id, d } = b.dataset, p = conta(), at = id === 'guardar' ? p.guardar : p.L.find(x => x.id === id)?.lim; if (at == null || b.getAttribute('aria-disabled') === 'true') return;
  if (+d > 0 && p.livre < p.passo) return toast('Não sobra dinheiro livre. Diminua outro valor primeiro.', 'info');
  por(id, Math.max(id === 'guardar' ? 0 : p.passo, at + p.passo * +d)); repintar(`[data-acao="pg-passo"][data-id="${CSS.escape(id)}"][data-d="${d}"]`);
}
/* digitou um valor. Devolve true se o campo era daqui */
export function mudouCampo(t) {
  const id = t.dataset?.pg, f = t.dataset?.pgFalta; if (!R || (!id && !f)) return false;
  const v = Math.round(parseValor(t.value));
  if (f) { if (v > 0 && v <= 1e8) R.valores[f] = v; else delete R.valores[f]; R.mexidos = {}; R.guardar = null; }
  else if ((v > 0 || (id === 'guardar' && v === 0)) && v <= 1e8) por(id, v); else toast('Use só números.', 'info');
  /* o foco já foi para outro lugar: volta para ele depois de redesenhar. Se foi um toque num botão, espera ele terminar, para não perder o clique */
  const refaz = () => { if (!$('.pg-tela .pg-pe')) return; const a = document.activeElement, s = a?.dataset?.pg ? `[data-pg="${CSS.escape(a.dataset.pg)}"]` : a?.dataset?.acao === 'pg-passo' ? `[data-acao="pg-passo"][data-id="${CSS.escape(a.dataset.id)}"][data-d="${a.dataset.d}"]` : a?.dataset?.acao ? `[data-acao="${a.dataset.acao}"]` : ''; repintar(s); };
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
  }, { ir: ['planogastos', 'pronto'] });
}
