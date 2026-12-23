/* "Plano de gastos": duas perguntas, uma por tela, e a sugestão numa página só dela. Nada muda até a pessoa tocar em "Usar este plano". */
import { $, ic, esc, fmt0, parseValor, nomeMes, cap, toast } from '../util.js';
import { S } from '../estado.js';
import { hojeISO, mesDe } from '../calculos.js';
import { pixPessoas } from '../gastos.js';
import { topo, mudou, app } from '../nucleo.js';
import { orcamentoMudou } from '../guia.js';
import { rendaDoMes } from '../vida.js';
import * as PG from '../planogastos.js';

let R = null, dedo = false, volta = false, semExtra = false;   // dedo: o mouse (ou o toque) está apertado agora; volta: está mudando uma resposta e volta para o plano; semExtra: mostra o mês só com a renda
addEventListener('pointerdown', () => { dedo = true; }, true); ['pointerup', 'pointercancel'].forEach(e => addEventListener(e, () => { dedo = false; }, true));
const ICONE = { moradia: 'casa', contas: 'celular', comida: 'carrinho', transporte: 'carro', saude: 'livro', familia: 'pessoas', parcelas: 'recibo', lazer: 'musica', delivery: 'sacola', compras: 'presente', assinaturas: 'celular', pessoas: 'pessoas' };
const conta = () => PG.montarGastos(S.D, hojeISO(), R), ir = a => app.irPara('planogastos', a);
const doSalvo = () => { const g = S.D.planoGastos; return { paga: g ? [...g.paga] : PG.pagaVisto(S.D, hojeISO()), fica: g ? [...g.fica] : [], valores: {}, fixos: { ...g?.fixos }, mexidos: { ...g?.varia }, pct: null }; };
const temFica = () => PG.opcoesFica(S.D).length > 0;

export function abrirPlanoGastos() { R = doSalvo(); volta = false; semExtra = false; ir(S.D.planoGastos ? 'plano' : null); }
export function vPlanoGastos(arg) {
  R ||= doSalvo();
  if (!conta()) return semDados();
  return `<div class="pg-tela">${arg === 'plano' ? plano() : pergunta(arg === 'fica' && temFica() ? 'fica' : 'paga')}</div>`;
}
function semDados() {
  const renda = !(rendaDoMes(S.D) > 0);
  return `${topo('Plano de gastos')}<section class="card pg-card pg-vazio"><h2>${renda ? 'Quanto entra por mês?' : 'Ainda não sei quanto você gasta'}</h2><p>${renda ? 'O Tino precisa saber disso para montar o plano.' : 'E não vou inventar. Traga o extrato do banco, ou anote seus gastos por uns 10 dias, e o Tino sugere um limite para cada coisa.'}</p><div class="dlg-rodape"><button type="button" class="btn" data-acao="abrir-orcamento">Colocar limites à mão</button>${renda ? '<button type="button" class="btn btn-primario" data-ir="plano">Dizer quanto entra</button>' : '<button type="button" class="btn btn-primario" data-acao="extrato-guia">Trazer o extrato</button>'}</div></section>`;
}

/* ---------- as duas perguntas ---------- */
const PERG = {
  paga: { t: 'O que sai do seu bolso?', s: 'Marque tudo o que você paga, mesmo que só uma parte.', pq: 'Se marcar algo que não está nos seus gastos, o Tino pergunta o valor. Ele nunca inventa.', ops: () => PG.opcoesPaga(S.D) },
  fica: { t: 'Do que você não abre mão?', s: 'Marque quantos quiser. Neles o Tino não sugere gastar menos.', pq: 'Plano que tira tudo o que você gosta não dura um mês.', ops: () => PG.opcoesFica(S.D) },
};
function pergunta(q) {
  const P = PERG[q], n = temFica() ? 2 : 1, k = q === 'paga' ? 1 : 2, visto = q === 'paga' && !S.D.planoGastos && !volta && R.paga.length;
  return `<section class="q-tela pg-q" aria-labelledby="cTit"><div class="q-prog"><button type="button" class="icone-redondo" data-acao="pg-voltar" data-q="${q}" aria-label="Voltar">${ic('voltar', 18)}</button><div class="barrinha" role="img" aria-label="Pergunta ${k} de ${n}"><span style="width:${k / n * 100}%"></span></div><span class="muted">${k} de ${n}</span></div>
    <h1 id="cTit" tabindex="-1">${P.t}</h1><p class="q-sub">${P.s}</p>${visto ? `<p class="pg-vi">${ic('ok', 18)}<span>Já marquei o que vi nos seus gastos.</span></p>` : ''}
    <div class="q-ops">${P.ops().map(([id, nome]) => { const on = R[q].includes(id); return `<button type="button" class="q-op" data-acao="pg-chip" data-q="${q}" data-id="${esc(id)}" aria-pressed="${on}"><span class="vazio-ic">${ic(ICONE[id] || 'recibo', 20)}</span><span><strong>${esc(nome)}</strong></span><span class="pg-marca">${ic('certo', 16)}</span></button>`; }).join('')}</div>
    <p class="pg-pq">${ic('info', 18)}<span><strong>Por que pergunto:</strong> ${P.pq}</span></p>
    <button type="button" class="btn btn-primario btn-largo" data-acao="pg-seguir" data-q="${q}">${volta || q === 'fica' || n === 1 ? 'Ver meu plano' : 'Continuar'} ${ic('seta', 18)}</button></section>`;
}
export const seguir = q => { ir(!volta && q === 'paga' && temFica() ? 'fica' : 'plano'); };
export const voltar = q => { if (volta) ir('plano'); else if (q === 'fica') ir(null); else app.irPara('gastos'); };
export const mudarResposta = q => { volta = true; ir(q === 'fica' ? 'fica' : null); };
export function tocarChip(b) {
  const { q, id } = b.dataset;
  R[q] = R[q].includes(id) ? R[q].filter(x => x !== id) : [...R[q], id]; delete R.mexidos[id];
  $('.pg-tela').innerHTML = pergunta(q); $(`.pg-tela [data-q="${q}"][data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
}

/* ---------- a sugestão ---------- */
const PCT = 'pct';
const passo = (id, nome, v, menos) => { const p = id === PCT; return `<div class="pg-passo" role="group" aria-label="${esc(nome)}"><button type="button" data-acao="pg-passo" data-id="${esc(id)}" data-d="-1" aria-label="Diminuir ${esc(nome)}" ${menos ? '' : 'aria-disabled="true"'}>${ic('menos', 18)}</button><label>${p ? '' : '<span aria-hidden="true">R$</span>'}<input type="text" class="m" inputmode="numeric" data-pg="${esc(id)}" value="${Math.round(v)}" maxlength="9" style="width:${Math.max(2, String(Math.round(v)).length) + .6}ch" aria-label="${esc(nome)}, ${p ? 'porcentagem do que entra' : 'valor por mês em reais'}">${p ? '<span aria-hidden="true">%</span>' : ''}</label><button type="button" data-acao="pg-passo" data-id="${esc(id)}" data-d="1" aria-label="Aumentar ${esc(nome)}" ${p && v >= PG.AJUSTES.maxPct ? 'aria-disabled="true"' : ''}>${ic('mais', 18)}</button></div>`; };
const nomeCat = x => x.id === 'pessoas' ? 'Pix com pessoas' : x.c.nome, mesNome = () => nomeMes(mesDe(hojeISO()));
const linhaFixa = (x, p) => `<li><div class="pg-lin"><span class="pg-ic">${ic(ICONE[x.id] || 'recibo', 20)}</span><div><strong>${esc(x.c.nome)}</strong><button type="button" class="link pg-tirar" data-acao="pg-tirar" data-id="${esc(x.id)}" aria-label="${esc(x.c.nome)}: ${x.conta ? 'tirar do plano' : 'passar para o que varia'}">${x.conta ? 'Tirar do plano' : 'Passar para o que varia'}</button></div>${passo('f:' + x.id, x.c.nome, x.valor, x.valor > p.passo)}</div>${x.foi > x.valor + .5 ? `<p class="pg-dica pg-ja">${ic('info', 16)}<span>Em ${mesNome()} foram <span class="m">${fmt0(x.foi)}</span>. Se for sempre assim, aumente aqui.</span></p>` : ''}</li>`;
function linha(x, M) {
  const cabe = M.lims[x.id], menos = cabe < x.lim - .5;
  return `<li><div class="pg-lin"><span class="pg-ic">${ic(ICONE[x.id] || 'recibo', 20)}</span><div><strong>${esc(nomeCat(x))}</strong><small>${menos ? `com o que entrou cabe <span class="m">${fmt0(cabe)}</span>` : x.media ? `costuma ser <span class="m">${fmt0(x.media)}</span>` : 'sem gastos ainda'}</small>${x.protege ? `<span class="pg-tag">${ic('coracao', 13)}não abro mão</span>` : ''}</div>${passo(x.id, nomeCat(x), x.lim, x.lim > 0)}</div>
    <p class="pg-por">${x.base ? `<strong>${x.base}</strong> ` : ''}${x.mudou ? `Você escolheu ${fmt0(x.lim)}. <button type="button" class="link" data-acao="pg-sugestao" data-id="${esc(x.id)}">Voltar para ${fmt0(x.sug)}</button>` : x.por}</p>${x.dica && !x.mudou ? `<p class="pg-dica">${ic('tendencia', 16)}<span>${x.dica}</span></p>` : ''}</li>`;
}
const cartao = (t, s, corpo) => `<section class="card pg-card"><h2>${t}</h2>${s ? `<p>${s}</p>` : ''}${corpo}</section>`;
const aviso = (i, h, k = '') => `<p class="pg-aviso ${k}">${ic(i, 20)}<span>${h}</span></p>`;
function vida() {
  const nomes = (q, L) => PERG[q].ops().filter(([id]) => L.includes(id)).map(([, n]) => n.toLowerCase()).join(', '), anda = PG.comoAnda(S.D);
  const b = (q, i, t) => `<li><button type="button" data-acao="pg-mudar" data-q="${q}" aria-label="Mudar: ${esc(t)}">${ic(i, 18)}<span>${esc(t)}</span>${ic('editar', 16)}</button></li>`, pg = nomes('paga', R.paga), fi = nomes('fica', R.fica);
  return cartao('O que entendi da sua vida', 'Toque para mudar. As sugestões se refazem.', `<ul class="pg-vida">${b('paga', 'recibo', pg ? `Paga: ${pg}` : 'Não marcou nenhuma conta')}${temFica() ? b('fica', 'coracao', fi ? `Não abre mão: ${fi}` : 'Pode sugerir menos em tudo') : ''}${anda ? `<li><div>${ic('carro', 18)}<span>${anda === 'app' ? 'Anda mais de carro de aplicativo' : 'Anda de carro ou moto'}<small>vi nos seus gastos</small></span></div></li>` : ''}</ul>`);
}
function plano() {
  const p = conta(), extra = p.agora.alem > .5, M = extra && !semExtra ? p.agora : p.fixo, mes = mesNome(), pct = Math.round(p.pct), pix = extra ? Math.min(p.agora.alem, pixPessoas(S.D, mesDe(hojeISO())).sobra) : 0;
  const partes = [['guardar', 'Guardar', M.guardar, `${pct}% do que entra`], ['contas', 'Valores fechados', M.fechado, [...p.F.map(x => x.c.nome.toLowerCase()), ...(p.resto ? [`${fmt0(p.resto)} que você informou no começo`] : [])].join(', ')], ['dia', 'O que varia', M.varia, M.falta > .5 ? `você escolheu ${fmt0(p.varia)}` : 'comida, transporte e o resto'], ['livre', 'Livre', M.livre, 'sem destino, para imprevisto']].filter(x => x[2] > .5);
  const aba = (v, t) => `<button type="button" data-acao="pg-visao" data-v="${v}" aria-pressed="${semExtra === (v === 'renda')}">${t}</button>`, livres = S.D.orcamento.filter(c => c.id !== 'pessoas' && !p.F.some(x => x.id === c.id));
  return `${topo('Seu plano de gastos', 'Mexa no que quiser. Os limites acompanham o que entra no mês, e só valem quando você aceitar.')}
  <div class="pg-grade"><div class="pg-col">
    <section class="heroi-area pg-heroi" aria-labelledby="pgEntra">${extra ? `<div class="pg-abas" role="group" aria-label="Qual mês mostrar">${aba('mes', cap(mes))}${aba('renda', 'Sem extras')}</div>` : ''}<h2 id="pgEntra">${extra && !semExtra ? `Entra em ${mes}, com os extras` : 'Entra por mês'}</h2><strong class="pg-num m">${fmt0(M.entra)}</strong><div class="pg-barra" aria-hidden="true">${partes.map(([k, , v]) => `<i class="pg-${k}" style="flex:${v} 0 0"></i>`).join('')}</div><ul>${partes.map(([k, n, v, s]) => `<li><i class="pg-${k}"></i><span>${n}<small>${esc(s)}</small></span><strong class="m">${fmt0(v)}</strong></li>`).join('')}</ul>
      ${extra && !semExtra ? `<p class="pg-extra">${fmt0(p.renda)} de renda e ${fmt0(p.agora.alem)} a mais${pix > .5 ? `. Nisso estão ${fmt0(pix)} que sobraram dos Pix com pessoas` : ''}.</p>` : ''}</section>
    ${vida()}</div>
  <div class="pg-col">
    ${p.estimativa ? aviso('info', `<strong>Ainda é estimativa.</strong> Só vi ${p.B.dias} dias dos seus gastos. Quando o mês fechar, o Tino te avisa para refazer.`) : ''}
    ${p.fixo.naoCabe > 0 ? aviso('aviso', `<strong>Os valores fechados não cabem: faltam ${fmt0(p.fixo.naoCabe)}.</strong> ${p.pct > 0 ? 'Diminua a parte de guardar, ou veja se dá para renegociar uma conta.' : 'Veja se dá para renegociar uma conta fixa.'}`)
      : p.precisa > 0 ? aviso(p.agora.falta > .5 ? 'tendencia' : 'ok', `<strong>Para viver assim${pct ? ` e guardar ${pct}%` : ''}, precisa entrar ${fmt0(p.precisa)} além da renda.</strong> ${p.agora.falta > .5 ? `${extra ? `Em ${mes} já entraram ${fmt0(p.agora.alem)}. ` : ''}Enquanto falta, o que varia fica menor.${p.pct > 0 ? ' Guardar um pouco menos também resolve.' : ''}` : `Em ${mes} já entraram ${fmt0(p.agora.alem)}: deu.`}`, p.agora.falta > .5 ? '' : 'pg-bateu') : ''}
    ${p.semValor.length || p.falta.some(f => f.valor) ? cartao('Falta um valor', 'Você disse que paga, mas não achei nos seus gastos.', `<div class="pg-faltam">${p.falta.map(f => `<label><span>${f.nome}, por mês</span><input type="text" inputmode="numeric" data-pg-falta="${f.id}" value="${f.valor || ''}" placeholder="R$" maxlength="9"></label>`).join('')}</div>`) : ''}
    ${cartao('Guardar', 'Vale para tudo o que entra: a renda e os extras.', `<ul class="pg-lista"><li><div class="pg-lin"><span class="pg-ic">${ic('escudo', 20)}</span><div><strong>Minha parte</strong><small><span class="m">${fmt0(p.guardar)}</span> da renda</small></div>${passo(PCT, 'Guardar', p.pct, p.pct > 0)}</div></li></ul>`)}
    ${cartao('Valor fechado', 'Conta, mensalidade e preço certo. O Tino nunca corta aqui.', `${p.F.length ? `<ul class="pg-lista">${p.F.map(x => linhaFixa(x, p)).join('')}</ul>` : ''}${livres.length ? `<label class="pg-add"><span>Adicionar</span><select data-pg-add><option value="">Escolha um gasto</option>${livres.map(c => `<option value="${esc(c.id)}">${esc(c.nome)}</option>`).join('')}</select></label>` : ''}`)}
    ${p.L.length ? cartao('O que varia', 'É uma sugestão. Coloque quanto quiser em cada um.', `<ul class="pg-lista">${p.L.map(x => linha(x, M)).join('')}</ul>`) : ''}
    <button type="button" class="link pg-cats" data-acao="abrir-orcamento">${ic('lista', 16)}Criar ou mudar categorias</button>
  </div></div>
  <div class="pg-pe"><p aria-live="polite">Gastos por mês<strong class="m">${fmt0(p.fechado + p.varia)}</strong></p><button type="button" class="btn btn-primario" data-acao="pg-usar" ${p.fixo.naoCabe > 0 || p.semValor.length ? 'disabled' : ''}>${p.semValor.length ? 'Preencha o que falta' : p.fixo.naoCabe > 0 ? 'Ainda não cabe' : 'Usar este plano'}</button></div>`;
}
function repintar(sel) { const y = scrollY; $('.pg-tela').innerHTML = plano(); scrollTo(0, y); if (sel) $(`.pg-tela ${sel}`)?.focus({ preventScroll: true }); }
const por = (id, v) => { if (id === PCT) R.pct = Math.min(PG.AJUSTES.maxPct, Math.max(0, v)); else if (id.startsWith('f:')) R.fixos[id.slice(2)] = Math.max(1, v); else R.mexidos[id] = Math.max(0, v); };
export function mexerPasso(b) {
  const { id, d } = b.dataset, p = conta(), f = id.startsWith('f:'), at = id === PCT ? p.pct : f ? p.F.find(x => x.id === id.slice(2))?.valor : p.L.find(x => x.id === id)?.lim; if (at == null || b.getAttribute('aria-disabled') === 'true') return;
  if (id === PCT) por(id, +d > 0 ? Math.floor(at / 5 + 1e-6) * 5 + 5 : Math.ceil(at / 5 - 1e-6) * 5 - 5); else por(id, Math.max(f ? p.passo : 0, at + p.passo * +d));
  repintar(`[data-acao="pg-passo"][data-id="${CSS.escape(id)}"][data-d="${d}"]`);
}
export const verMes = v => { semExtra = v === 'renda'; repintar(`[data-v="${v}"]`); };
export const voltarSugestao = id => { delete R.mexidos[id]; repintar(`[data-pg="${CSS.escape(id)}"]`); };
export const tirarFixo = id => { delete R.valores[id]; R.fixos[id] = 0; delete R.mexidos[id]; repintar('[data-pg-add]'); };
/* digitou um valor. Devolve true se o campo era daqui */
export function mudouCampo(t) {
  if (R && t.dataset?.pgAdd !== undefined) { const c = t.value, x = c && conta().L.find(y => y.id === c); if (c) { R.fixos[c] = Math.max(1, Math.round(x?.media || PG.baseGastos(S.D, hojeISO()).cats[c]?.media || 5)); delete R.mexidos[c]; repintar(); const e = $(`[data-pg="f:${CSS.escape(c)}"]`); e?.focus(); e?.select(); } return true; }
  const id = t.dataset?.pg, f = t.dataset?.pgFalta; if (!R || (!id && !f)) return false;
  const v = Math.round(parseValor(t.value));
  if (f) { if (v > 0 && v <= 1e8) R.valores[f] = v; else delete R.valores[f]; }
  else if (v >= (id.startsWith('f:') ? 1 : 0) && v <= 1e8 && /\d/.test(t.value)) por(id, v); else toast('Use só números.', 'info');
  /* o foco já foi para outro lugar: volta para ele depois de redesenhar. Se foi um toque num botão, espera ele terminar, para não perder o clique */
  const refaz = () => { if (!$('.pg-tela .pg-pe')) return; const a = document.activeElement, s = a?.dataset?.pg ? `[data-pg="${CSS.escape(a.dataset.pg)}"]` : a?.dataset?.acao === 'pg-passo' ? `[data-acao="pg-passo"][data-id="${CSS.escape(a.dataset.id)}"][data-d="${a.dataset.d}"]` : a?.dataset?.acao ? `[data-acao="${a.dataset.acao}"]` : ''; repintar(s); };
  if (dedo) addEventListener('pointerup', () => setTimeout(refaz, 30), { once: true }); else setTimeout(refaz);
  return true;
}
/* aceitou: volta para Meus gastos, já no cartão do mês por categoria, com os limites novos */
function mostrarCategorias() { const h = $('#h-limites'); if (!h) return; h.tabIndex = -1; h.closest('.card').scrollIntoView({ block: 'start' }); h.focus({ preventScroll: true }); }
export function usarPlano() {
  const p = conta(); if (!p || p.fixo.naoCabe > 0 || p.semValor.length) return;
  mudou('Plano de gastos valendo.', () => {
    const D = S.D, antes = D.orcamento, lim = p.limites;
    D.orcamento = antes.map(c => ({ ...c, limite: lim[c.id] ?? null })); orcamentoMudou(antes);
    if ((D.plano.aporteMensal || 0) !== p.guardar) { D.plano.aporteMensal = p.guardar || null; if (D.guia) D.guia.valor = p.guardar || null; }
    D.planoGastos = { em: hojeISO(), paga: R.paga, fica: R.fica, fixos: p.fixos, varia: Object.fromEntries(p.L.filter(x => x.mudou).map(x => [x.id, x.lim])), pct: p.pct, alvos: p.alvos, base: lim };
    R = null; volta = false;
  }, { ir: ['gastos'] });
  mostrarCategorias();
}
