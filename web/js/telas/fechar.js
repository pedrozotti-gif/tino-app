/* Fechar o mês: quanto entrou, quanto foi guardado e quanto foi gasto, em 4 passos. Depois, a tela "mês fechado" e o Histórico.
   O que foi guardado vira movimentação normal da carteira; renda e gastos ficam em D.meses. */
import { $, $$, ic, esc, campo, seletor, mostrarErros, parseValor, valorInput, qtdInput, fmt, fmt0, fmtN, fmtPp, cap, nomeMes, mesLabel, plural, novoId, reduzMovimento } from '../util.js';
import { S, classeDe, corDe } from '../estado.js';
import { hojeISO, mesDe, addMes, soma, registroDe, resumoMes, sequencia, mesParaFechar, mesesComDados, aporteDoMes, carteira, serieMensal, usaQtd } from '../calculos.js';
import { precoDe } from '../mercado.js';
import { topo, vazio, abas, minhaCarteira, mudou } from '../nucleo.js';
import { dividirEntreAtivos, classeReserva } from '../guia.js';
import { somaPorCategoria, pixPessoas, comLimites, metaGuardar } from '../gastos.js';
import { opcoesMesHtml } from './onde.js';

const PASSOS = ['Ganhos', 'Guardado', 'Gastos', 'Revisão'], mesOk = m => /^\d{4}-(0[1-9]|1[0-2])$/.test(m || '');
const atual = () => mesDe(hojeISO()), ultimoDia = m => { const [a, b] = m.split('-').map(Number); return `${m}-${String(new Date(a, b, 0).getDate()).padStart(2, '0')}`; };
let R = null, passo = 1;

/* texto do botão que leva para cá, conforme a situação do mês */
export function rotuloFechar() {
  const m = mesParaFechar(S.D, hojeISO()), r = registroDe(S.D, m);
  return r?.pendente ? `Lançar os gastos de ${nomeMes(m)}` : r ? `Editar ${nomeMes(m)}` : `Fechar ${nomeMes(m)}`;
}
function novo(mes) {
  const D = S.D, r = registroDe(D, mes), ant = D.meses.filter(m => m.mes < mes).at(-1);
  return { mes, editando: !!r, pendente: !!r?.pendente, renda: r ? r.renda : D.guia?.renda ?? ant?.renda ?? null, extra: r?.extra || Math.round(100 * soma((D.entradas || []).filter(e => e.tipo && e.tipo !== 'pessoa' && mesDe(e.data) === mes).map(e => e.valor)) + 100 * pixPessoas(D, mes).sobra) / 100 || null, divida: r?.divida || null, gastos: r && Object.keys(r.gastos).length ? { ...r.gastos } : somaPorCategoria(D, mes), nota: r?.nota || '', novos: {}, qtds: {}, saldos: {} };
}
/* Mês que já acabou e já tem o que mostrar: abre direto no resumo pronto, e a pessoa só confirma ou muda uma parte */
function comecar(mes) {
  R = novo(mes);
  R.rapido = mes < atual() && (!R.editando || R.pendente) && R.renda != null && (Object.keys(R.gastos).length > 0 || aporteDoMes(S.D, mes) > 0);
  passo = R.rapido ? 4 : R.pendente ? 3 : 1;
}
export const largarFechar = () => { R = null; passo = 1; };
export function vFechar(arg) {
  if (!R || (mesOk(arg) && R.mes !== arg)) comecar(mesOk(arg) && arg <= atual() ? arg : mesParaFechar(S.D, hojeISO()));
  const n = nomeMes(R.mes);
  return `${topo(`Fechar <em>${n}</em>`, R.rapido ? 'O resumo já está pronto. Confira e salve.' : R.pendente ? `O que você guardou em ${n} já está salvo. Falta só lançar os gastos.` : R.editando ? `${mesLabel(R.mes)} já foi fechado. Mude o que precisar.` : 'Quatro passos curtos: o que entrou, o que guardou e o que gastou.')}
  <div class="grid fechar"><section class="card s8" aria-label="${R.rapido ? PASSOS[passo - 1] : `Passo ${passo} de 4: ${PASSOS[passo - 1]}`}">
    ${R.rapido ? '' : `<ol class="passos">${PASSOS.map((p, i) => `<li class="${i + 1 < passo ? 'feito' : i + 1 === passo ? 'atual' : ''}"><div class="tr"><span></span></div><button type="button" data-acao="f-passo" data-i="${i + 1}" ${i + 1 > passo ? 'disabled' : ''} ${i + 1 === passo ? 'aria-current="step"' : ''}><span class="n">${i + 1}</span><span class="rot-passo">${p}</span></button></li>`).join('')}</ol>
    <p class="passo-movel" aria-hidden="true">Passo ${passo} de 4: ${PASSOS[passo - 1]}</p>`}
    <form class="etapa" id="formFechar" data-form="fechar" novalidate>${[ganhos, guardado, gastos, revisao][passo - 1]()}${rodape()}</form></section>
    <aside class="card s4 lateral cartao-roxo lado-meta" id="ladoFechar" aria-label="Resumo do mês">${lado()}</aside></div>`;
}
const rodape = () => `<div class="etapa-rodape"><div>${R.rapido && passo < 4 ? '' : passo > 1 && !R.rapido ? `<button type="button" class="btn btn-ghost" data-acao="f-passo" data-i="${passo - 1}">${ic('voltar', 18)}Voltar</button>` : '<button type="button" class="btn btn-ghost" data-ir="painel">Cancelar</button>'}</div>
  <div class="rod-dir">${passo === 4 && R.editando ? `<button type="button" class="btn btn-perigo" data-acao="f-apagar">${ic('lixo', 18)}Apagar este fechamento</button>` : ''}${passo === 3 && R.mes === atual() ? `<button type="button" class="btn" data-acao="f-depois">Lançar no fim do mês</button>` : ''}<button type="submit" class="btn btn-primario">${passo === 4 ? `${ic('ok', 18)}Salvar o mês` : R.rapido ? 'Voltar ao resumo' : `Continuar ${ic('seta', 18)}`}</button></div></div>`;

/* ---------- os quatro passos ---------- */
function ganhos() {
  const a = atual(), cara = S.D.guia?.divida === 'cara' || R.divida > 0;
  return `<h2>Quanto caiu na sua conta?</h2><p class="muted">O que você ganhou em ${nomeMes(R.mes)}. Se teve algo fora do normal, coloque em "Extra".</p><div class="campos c1 f-estreito">
    ${seletor({ id: 'f-mes', rotulo: 'Mês', valor: R.mes, opcoes: Array.from({ length: 24 }, (_, i) => addMes(a, -i)).concat(R.mes < addMes(a, -23) ? [R.mes] : []).map(m => [m, mesLabel(m)]) })}
    ${campo({ id: 'f-renda', rotulo: 'Ganho do mês', tipo: 'dinheiro', valor: valorInput(R.renda), ph: '0' }).replace('class="moeda"', 'class="moeda grande"')}
    ${campo({ id: 'f-extra', rotulo: 'Extra', tipo: 'dinheiro', valor: valorInput(R.extra), ph: '0', dica: 'opcional: bônus, décimo terceiro, venda de algo' })}
    ${cara ? campo({ id: 'f-divida', rotulo: 'Quanto pagou da dívida cara', tipo: 'dinheiro', valor: valorInput(R.divida), ph: '0', dica: 'conta para a meta do mês, porque é o primeiro passo do seu plano' }) : ''}</div>`;
}
const digitado = () => soma(Object.values(R.novos));
function resumo() {
  const b = resumoMes(S.D, R.mes, { renda: R.renda, extra: R.extra, divida: R.divida, gastos: R.gastos, meta: registroDe(S.D, R.mes)?.meta ?? metaGuardar(S.D, R.mes) }), g = b.guardado + digitado();
  return { ...b, guardado: g, investido: b.investido + digitado(), ok: b.meta > 0 ? g >= b.meta - .5 : g > 0, taxa: b.renda > 0 ? g / b.renda : null, sobra: b.gastos == null ? null : b.renda - b.gastos - g };
}
function guardado() {
  const D = S.D, ja = aporteDoMes(D, R.mes), r = resumo(), falta = Math.max(0, r.meta - r.guardado), n = nomeMes(R.mes), C = minhaCarteira();
  if (!D.ativos.length) return `<h2>Quanto você guardou?</h2>${vazio('carteira', 'Falta dizer onde o dinheiro fica', 'Adicione a sua reserva, uma caixinha ou qualquer investimento. Depois volte aqui.', `<button type="button" class="btn" data-acao="novo-ativo">${ic('mais', 18)}Adicionar investimento</button>`)}`;
  const sug = falta > .5 ? dividirEntreAtivos(falta, C).ativos : {}, ids = Object.keys(sug);
  return `<h2>Quanto você guardou?</h2><p class="muted">Coloque só o que ainda não registrou. Cada valor entra na sua carteira.</p>
    ${ja ? `<p class="status-meta ok">${ic('ok', 18)}<span>Em ${n} você já registrou <strong class="m">${fmt(ja)}</strong>. <button type="button" class="link" data-ir="movimentos">Ver</button></span></p>` : ''}
    ${ids.length ? `<div class="card destaque f-sug"><div><strong>Faltam <span class="m">${fmt(falta)}</span> para a meta do mês</strong><small>${ids.map(id => `${esc(D.ativos.find(a => a.id === id).nome)} <span class="m">${fmt0(sug[id])}</span>`).join(', ')}, ${D.guia ? 'pelo seu plano' : 'pela sua divisão'}</small></div><button type="button" class="btn" data-acao="f-sugestao">Preencher assim</button></div>` : ''}
    ${opcoesMesHtml()}
    <div>${D.ativos.map(a => { const c = classeDe(a.classe), q = usaQtd(a), p = precoDe(a); return `<div class="linha-inv"><div class="nome"><strong>${esc(a.nome)}</strong><span class="tag"><i style="background:${corDe(c)}"></i>${esc(c.nome)}</span></div>
      ${campo({ id: 'f-v-' + a.id, rotulo: 'Guardei', tipo: 'dinheiro', valor: valorInput(R.novos[a.id]), ph: '0', attrs: `data-fv="${a.id}"` })}
      ${q ? campo({ id: 'f-q-' + a.id, rotulo: 'Quantidade comprada', tipo: 'numero', valor: qtdInput(R.qtds[a.id]), ph: '0', dica: p ? `preço de hoje: ${fmt(p)}` : 'cotas ou títulos', attrs: `data-fq="${a.id}"` })
        : campo({ id: 'f-s-' + a.id, rotulo: R.mes === atual() ? 'Saldo hoje' : `Saldo no fim de ${n}`, tipo: 'dinheiro', valor: valorInput(R.saldos[a.id]), ph: 'opcional', dica: 'olhe no app do banco, já com o que guardou', attrs: `data-fs="${a.id}"` })}</div>`; }).join('')}</div>
    <p class="nota"><button type="button" class="link" data-acao="novo-ativo">${ic('mais', 16)}Comprou algo novo? Adicione à carteira</button></p>`;
}
const larguraGasto = (v, lim) => lim ? Math.min(100, v / lim * 100) : v > 0 ? 100 : 0;
function gastos() {
  const O = comLimites(S.D, R.mes), ant = S.D.meses.filter(m => m.mes < R.mes && Object.keys(m.gastos).length).at(-1), lim = O.some(c => c.limite > 0), anot = Object.keys(somaPorCategoria(S.D, R.mes)).length, outros = O.find(c => c.id === 'outros');
  return `<h2>Quanto você gastou?</h2><p class="muted">O total de cada categoria, sem precisar ser exato.${outros ? ` Se não separa por categoria, coloque tudo em "${esc(outros.nome)}".` : ''}</p>${anot && (!R.editando || R.pendente) ? `<p class="status-meta ok">${ic('ok', 18)}<span>Já trouxe o que você anotou em ${nomeMes(R.mes)}. Confira e complete o que faltar.</span></p>` : ''}
    <div class="chips f-atalhos">${anot ? '<button type="button" class="chip" data-acao="f-gastos" data-como="anotado">Igual ao que anotei</button>' : ''}${ant ? `<button type="button" class="chip" data-acao="f-gastos" data-como="anterior">Igual a ${nomeMes(ant.mes)}</button>` : ''}${lim ? '<button type="button" class="chip" data-acao="f-gastos" data-como="limite">Igual aos limites</button>' : ''}<button type="button" class="chip" data-acao="f-gastos" data-como="limpar">Limpar</button><button type="button" class="chip" data-acao="abrir-orcamento">${ic('editar', 14)}Categorias e limites</button></div>
    <div class="f-gastos">${O.map(c => { const v = +R.gastos[c.id] || 0, passou = c.limite && v > c.limite; return `<div class="grupo-gasto">${campo({ id: 'f-g-' + c.id, rotulo: `<i class="bola" style="background:var(--${c.cor})"></i>${esc(c.nome)}`, tipo: 'dinheiro', valor: valorInput(R.gastos[c.id]), ph: '0', dica: c.limite ? `limite de ${fmt0(c.limite)}` : '', attrs: `data-fg="${c.id}"` })}${c.limite ? `<div class="trilho" aria-hidden="true"><span id="tr-${c.id}" style="width:${larguraGasto(v, c.limite)}%;background:${passou ? 'var(--negative)' : `var(--${c.cor})`}"></span></div>` : ''}</div>`; }).join('') || '<p class="muted">Nenhuma categoria. Crie a primeira em "Categorias e limites".</p>'}</div>`;
}
function revisao() {
  const r = resumo(), n = nomeMes(R.mes), L = S.D.ativos.filter(a => R.novos[a.id] > 0);
  const muda = [1, 3, 2], bt = i => R.rapido && muda[i] ? `<button type="button" class="link" data-acao="f-passo" data-i="${muda[i]}" aria-label="Mudar: ${PASSOS[muda[i] - 1].toLowerCase()}">Mudar</button>` : '';
  return `<h2>${R.rapido ? 'É isso mesmo?' : 'Tudo certo?'}</h2><p class="muted">${R.rapido ? `A gente juntou o que você já registrou em ${n}. Faltou alguma coisa? Toque em "Mudar".` : `Confira ${mesLabel(R.mes).toLowerCase()} antes de salvar.`}</p>
    <div class="resumo-final">${[['Ganhou', r.renda, ''], ['Gastou', r.gastos, ''], [r.divida ? 'Guardou e quitou' : 'Guardou', r.guardado, 'ac'], ['Ficou na conta', r.sobra, r.sobra < -.5 ? 'neg' : '']].map(([t, v, c], i) => `<div class="card"><span class="rotulo">${t}</span><div class="v m ${c}">${v == null ? '—' : fmt0(v)}</div>${bt(i)}</div>`).join('')}</div>
    ${r.meta > 0 ? `<div class="status-meta ${r.ok ? 'ok' : 'falta'}">${ic(r.ok ? 'ok' : 'aviso', 20)}<span>${r.ok ? `Meta batida!${r.taxa ? ` Você guardou ${fmtPp(r.taxa * 100)} do que ganhou.` : ''}` : `Faltaram ${fmt(r.meta - r.guardado)} para a meta de ${fmt(r.meta)}. Acontece: o mês que vem é outro.`}</span></div>` : ''}
    ${r.sobra < -.5 ? `<div class="status-meta falta">${ic('alerta', 20)}<span>Gastos e guardado passam o que entrou em ${fmt(-r.sobra)}. Vale voltar e conferir.</span></div>` : ''}
    ${r.gastos == null ? `<p class="muted pequeno">Sem os gastos, o Tino não calcula quanto ficou na conta. Dá para lançar depois.</p>` : ''}
    ${L.length ? `<h3>Entra agora na carteira</h3>${L.map(a => `<div class="linha"><span>${esc(a.nome)}${R.qtds[a.id] > 0 ? ` · ${fmtN(R.qtds[a.id], 8)}` : ''}</span><strong class="m">${fmt(R.novos[a.id])}</strong></div>`).join('')}` : ''}
    <div class="nota">${campo({ id: 'f-nota', rotulo: 'Anotação', valor: R.nota, ph: `Opcional. Ex.: em ${n} teve o conserto do carro`, attrs: 'maxlength="200"' })}</div>`;
}
/* o resumo ao lado, que muda enquanto a pessoa digita */
function lado() {
  const r = resumo(), p = r.meta ? Math.min(1, Math.max(0, r.guardado / r.meta)) : r.guardado > 0 ? 1 : 0, C = 2 * Math.PI * 46, ln = (t, v, cl = '') => `<div class="linha"><span>${t}</span><span class="m ${cl}">${v == null ? '—' : fmt(v)}</span></div>`;
  return `<h2 class="h2">${r.meta ? 'Meta do mês' : 'Seu mês'}</h2><div class="meta-anel"><div class="cx"><svg viewBox="0 0 112 112" aria-hidden="true"><circle cx="56" cy="56" r="46" fill="none" stroke="var(--trilho)" stroke-width="10"/><circle class="arco" cx="56" cy="56" r="46" fill="none" stroke="${r.ok ? 'var(--mint-300)' : '#fff'}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - p)).toFixed(1)}" ${p ? '' : 'opacity="0"'}/></svg><b>${fmtPp(Math.round(p * 100))}</b></div>
    <div><div class="vm m">${fmt0(r.guardado)}</div><span class="pequeno">${r.meta ? `de <span class="m">${fmt0(r.meta)}</span>` : 'guardados'}</span></div></div>
    ${ln('Ganhou', r.renda)}${r.divida ? ln('Pagou da dívida', r.divida) : ''}${ln('Guardou', r.investido)}${ln('Gastou', r.gastos)}${ln('Ficou na conta', r.sobra)}
    ${r.meta && r.guardado > 0 ? `<p class="status-meta ${r.ok ? 'ok' : 'falta'}">${ic(r.ok ? 'ok' : 'aviso', 18)}<span>${r.ok ? 'Meta batida!' : `Faltam ${fmt(r.meta - r.guardado)} para a meta.`}</span></p>` : ''}`;
}

/* ---------- respostas ---------- */
const CAMPOS = { 'f-renda': 'renda', 'f-extra': 'extra', 'f-divida': 'divida' };
export function mexeuFechar(t) {
  if (!R) return;
  const v = t.value.trim() === '' ? null : parseValor(t.value), bom = v == null || (!isNaN(v) && v >= 0), por = (o, k) => { if (v == null) delete o[k]; else if (bom) o[k] = v; };
  if (t.id === 'f-nota') { R.nota = t.value; return; }
  if (CAMPOS[t.id]) { if (bom) R[CAMPOS[t.id]] = v; }
  else if (t.dataset.fv) por(R.novos, t.dataset.fv); else if (t.dataset.fq) por(R.qtds, t.dataset.fq); else if (t.dataset.fs) por(R.saldos, t.dataset.fs);
  else if (t.dataset.fg) { const c = comLimites(S.D, R.mes).find(x => x.id === t.dataset.fg), tr = $('#tr-' + c.id); por(R.gastos, c.id); if (tr) { const g = R.gastos[c.id] || 0; tr.style.width = larguraGasto(g, c.limite) + '%'; tr.style.background = g > c.limite ? 'var(--negative)' : `var(--${c.cor})`; } }
  else return;
  $('#ladoFechar').innerHTML = lado();
}
function conferir() {
  const f = $('#formFechar'), e = {};
  $$('input[inputmode="decimal"]', f).forEach(i => { const v = parseValor(i.value); if (isNaN(v) || v < 0) e[i.id] = 'Use só números.'; else if (v > 1e9) e[i.id] = 'Confira o valor.'; });
  if (passo === 1 && R.renda == null && !e['f-renda']) e['f-renda'] = 'Coloque quanto entrou, ou 0 se não entrou nada.';
  if (passo === 2) S.D.ativos.filter(usaQtd).forEach(a => {
    if (R.novos[a.id] > 0 && !(R.qtds[a.id] > 0)) e['f-q-' + a.id] ||= 'Quantas cotas ou títulos?';
    if (R.qtds[a.id] > 0 && !(R.novos[a.id] > 0)) e['f-v-' + a.id] ||= 'Quanto pagou por eles?';
  });
  return !mostrarErros(f, e);
}
/* devolve true se a tela deve ser redesenhada */
export function seguirFechar() {
  if (!conferir()) return false;
  if (passo === 4) { salvarMes(false); return false; }
  if (R.rapido) { passo = 4; return true; }
  passo++; return true;
}
export function irPasso(i) { if (i < passo) passo = i; return true; }
export function trocarMes(m) { comecar(m); }
export function usarSugestao() {
  const r = resumo(), s = dividirEntreAtivos(Math.max(0, r.meta - r.guardado), minhaCarteira()).ativos;
  Object.entries(s).forEach(([id, v]) => { R.novos[id] = Math.round(((R.novos[id] || 0) + v) * 100) / 100; });
}
export function preencherGastos(como) {
  if (como === 'limpar') R.gastos = {};
  if (como === 'anotado') R.gastos = somaPorCategoria(S.D, R.mes);
  if (como === 'limite') comLimites(S.D, R.mes).forEach(c => { if (c.limite) R.gastos[c.id] = c.limite; });
  if (como === 'anterior') R.gastos = { ...S.D.meses.filter(m => m.mes < R.mes && Object.keys(m.gastos).length).at(-1).gastos };
}
export function deixarGastos() { if (conferir()) salvarMes(true); }
function salvarMes(pendente) {
  const x = R, data = x.mes === atual() ? hojeISO() : ultimoDia(x.mes), meta = registroDe(S.D, x.mes)?.meta ?? metaGuardar(S.D, x.mes);
  const reg = { mes: x.mes, renda: x.renda || 0, extra: x.extra || 0, divida: x.divida || 0, meta: meta > 0 ? meta : null, gastos: { ...x.gastos }, ...(pendente ? { pendente: true } : {}), ...(x.nota.trim() ? { nota: x.nota.trim() } : {}) };
  mudou(pendente ? `O que você guardou em ${nomeMes(x.mes)} está salvo.` : `${mesLabel(x.mes)} fechado.`, () => {
    const D = S.D, mv = (ativo, tipo, valor, qtd) => D.movimentos.push({ id: novoId(), ativo, data, tipo, valor: Math.round(valor * 100) / 100, ...(qtd > 0 ? { qtd } : {}) });
    D.ativos.forEach(a => {
      if (x.novos[a.id] > 0) mv(a.id, 'compra', x.novos[a.id], usaQtd(a) ? x.qtds[a.id] : 0);
      if (!usaQtd(a) && x.saldos[a.id] != null) mv(a.id, 'saldo', x.saldos[a.id]);
    });
    D.meses = [...D.meses.filter(m => m.mes !== x.mes), reg].sort((a, b) => a.mes.localeCompare(b.mes)); largarFechar();
  }, { desdeMes: x.mes, ir: ['concluido', x.mes] });
}

/* ===================================================================== MÊS FECHADO */
function confete() {
  const cores = ['var(--violet-400)', 'var(--mint-300)', 'var(--sky-400)', 'var(--amber-400)', 'var(--violet-600)', 'var(--pink-300)'];
  return `<div class="confete" aria-hidden="true">${Array.from({ length: 28 }, (_, i) => { const a = i / 28 * Math.PI * 2 + Math.random() * .3, d = 90 + Math.random() * 110; return `<i style="background:${cores[i % 6]};--x:${(Math.cos(a) * d).toFixed(0)}px;--y:${(Math.sin(a) * d - 30).toFixed(0)}px;--r:${(Math.random() * 540 - 270).toFixed(0)}deg;animation-delay:${(550 + Math.random() * 120).toFixed(0)}ms"></i>`; }).join('')}</div>`;
}
export function vConcluido(arg) {
  const D = S.D, m = mesOk(arg) && registroDe(D, arg); if (!m) return vHistorico();
  const r = resumoMes(D, m.mes), n = nomeMes(m.mes), seq = sequencia(D, m.mes), c = classeReserva(), noFim = (mes, p) => c ? carteira(D, p, mes + '-31').classes[c.id] || 0 : 0, dep = noFim(m.mes, m.mes === atual() ? precoDe : () => null), ja = c ? soma(D.movimentos.filter(x => x.inicial && x.data.startsWith(m.mes) && D.ativos.some(a => a.id === x.ativo && a.classe === c.id)).map(x => x.tipo === 'compra' ? x.valor : 0)) : 0, ant = noFim(addMes(m.mes, -1), () => null) + ja;   // o que a pessoa já tinha ao começar não é do mês
  const cls = D.classes.map(k => { const ids = new Set(D.ativos.filter(a => a.classe === k.id).map(a => a.id)); return { k, v: aporteDoMes({ movimentos: D.movimentos.filter(x => ids.has(x.ativo)) }, m.mes) }; }).filter(x => x.v > 0), tot = soma(cls.map(x => x.v));
  const cor = r.ok ? 'positive' : 'warning', alvo = c?.primeiroAte || 0, pc = alvo ? Math.min(100, dep / alvo * 100) : 0;
  const card = (t, v, s, cl = 'm') => `<div class="card"><span class="rotulo">${t}</span><div class="v ${cl}">${v}</div><span class="muted pequeno">${s}</span></div>`;
  return `<div class="concluido"><div class="selo-ok">${r.ok && !reduzMovimento ? confete() : ''}<svg viewBox="0 0 112 112" aria-hidden="true"><circle class="fundo" cx="56" cy="56" r="48" fill="var(--${cor}-soft)"/><circle class="circ" cx="56" cy="56" r="48" fill="none" stroke="var(--${cor})" stroke-width="5" stroke-linecap="round" transform="rotate(-90 56 56)"/><path class="vist" d="M37 57.5 50 70l26-27" fill="none" stroke="var(--${cor})" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg></div>
    <h1 id="tituloView" tabindex="-1">${r.pendente ? `${cap(n)}: guardado e salvo` : `${cap(n)} fechado`}</h1><p>${r.pendente ? 'Os gastos ficam para o fim do mês. A tela Hoje lembra você.' : r.ok ? `Meta batida.${r.taxa ? ` Você guardou ${fmtPp(r.taxa * 100)} do que ganhou.` : ''}` : r.meta > 0 ? `Faltaram ${fmt(r.meta - r.guardado)} para a meta. Se o dinheiro ainda está na conta, dá tempo de guardar.` : 'Mês registrado.'}</p>
    <div class="conc-stats entrar">${card(r.divida ? 'Guardado e quitado' : 'Guardado', fmt0(r.guardado), r.meta > 0 ? `meta <span class="m">${fmt0(r.meta)}</span>` : 'no mês')}${card('Do que ganhou', r.taxa == null ? '—' : fmtPp(r.taxa * 100), `de <span class="m">${fmt0(r.renda)}</span>`, '')}${card('Ficou na conta', r.sobra == null ? '—' : fmt0(r.sobra), r.gastos == null ? 'faltam os gastos' : `gastou <span class="m">${fmt0(r.gastos)}</span>`)}${card('Sequência', plural(seq, 'mês', 'meses'), r.meta > 0 ? 'seguidos na meta' : 'seguidos guardando', '')}</div>
    <div class="bento"><section class="card b-6 conc-bloco" aria-labelledby="hFoi"><h2 id="hFoi" class="h2">Para onde foi</h2>${tot ? `<div class="empilhada" aria-hidden="true">${cls.map((x, i) => `<span style="width:${x.v / tot * 100}%;background:${corDe(x.k)};animation-delay:${300 + i * 120}ms"></span>`).join('')}</div>${cls.map(x => `<div class="linha"><span><i class="bola" style="background:${corDe(x.k)}"></i>${esc(x.k.nome)}</span><strong class="m">${fmt0(x.v)}</strong></div>`).join('')}` : '<p class="muted nota">Nada entrou na carteira neste mês.</p>'}</section>
      <section class="card b-6 conc-bloco" aria-labelledby="hRv"><h2 id="hRv" class="h2">Sua reserva</h2>${c ? `<div class="valor-heroi conc-res"><span class="m">${fmt0(dep)}</span></div><p class="muted pequeno">${dep > ant + .5 ? `<span class="pos m">+${fmt0(dep - ant)}</span> neste mês` : 'sem mudança neste mês'}${alvo ? `, ${fmtPp(Math.floor(pc))} de <span class="m">${fmt0(alvo)}</span>` : ''}</p>${alvo ? `<div class="barrinha" aria-hidden="true"><span style="width:${pc}%"></span></div>` : ''}` : '<p class="muted nota">Monte o plano para criar a sua reserva.</p>'}</section></div>
    <div class="conc-acoes"><button type="button" class="btn btn-primario" data-ir="painel">${ic('painel', 18)}Voltar para Hoje</button><button type="button" class="btn" data-ir="historico">${ic('historico', 18)}Histórico</button></div></div>`;
}

/* ===================================================================== HISTÓRICO */
export const ABAS_HIST = [['historico', 'Mês a mês'], ['movimentos', 'Movimentações']];
export function vHistorico() {
  const D = S.D, ms = mesesComDados(D), L = ms.map(m => resumoMes(D, m)), fechados = L.filter(r => r.renda != null), ganho = soma(fechados.map(r => r.renda)), guard = soma(L.map(r => r.guardado)), guardF = soma(fechados.map(r => r.guardado)), seq = sequencia(D, atual());
  const pat = Object.fromEntries(serieMensal(D, precoDe).map(p => [p.mes, p.total])), pc = ganho ? Math.max(0, guardF / ganho * 100) : 0;
  const acao = `<button type="button" class="btn btn-primario" data-ir="fechar">${ic('fechar', 18)}${rotuloFechar()}</button>`;
  return `${topo('Histórico', 'Tudo o que você registrou, mês a mês', acao)}${abas(ABAS_HIST, 'historico', 'Histórico')}${!ms.length ? `<section class="card">${vazio('historico', 'Nenhum mês por aqui ainda', 'Feche o primeiro mês e acompanhe quanto entrou, quanto gastou e quanto guardou.', acao)}</section>` : `<div class="entrar">
    <section class="card cartao-roxo heroi-tela hist-heroi" aria-labelledby="hTg"><div><h2 id="hTg" class="rotulo">Total guardado</h2><div class="valor-heroi m">${fmt0(guard)}</div>${ganho ? `<p class="heroi-sub"><strong>${fmtPp(pc)}</strong> do que você ganhou nos meses fechados.</p><div class="barrinha" aria-hidden="true"><span style="width:${Math.min(100, pc)}%"></span></div>` : ''}</div>
      <dl class="heroi-stats"><div><dt>Total ganho</dt><dd class="m">${ganho ? fmt0(ganho) : '—'}</dd></div><div><dt>Meses fechados</dt><dd>${fechados.length}</dd></div><div><dt>Seguidos na meta</dt><dd>${plural(seq, 'mês', 'meses')}</dd></div></dl></section>
    <section class="card" aria-labelledby="hMm"><div class="card-cab"><h2 id="hMm">Mês a mês</h2></div><div class="tabela-wrap"><table class="tab-meses"><thead><tr><th>Mês</th><th class="d">Ganhou</th><th class="d">Gastou</th><th class="d">Guardou</th><th class="d">Do ganho</th><th class="d">Patrimônio</th><th><span class="sr-only">Ação</span></th></tr></thead><tbody>${ms.map((m, i) => { const r = L[i], nota = r.registro?.nota;
      return `<tr><td><strong>${mesLabel(m)}</strong>${nota ? `<small class="muted">${esc(nota)}</small>` : ''}</td><td class="d" data-r="Ganhou"><span class="m">${r.renda == null ? '—' : fmt(r.renda)}</span></td><td class="d" data-r="Gastou">${r.pendente ? '<span class="muted">em aberto</span>' : `<span class="m">${r.gastos == null ? '—' : fmt(r.gastos)}</span>`}</td><td class="d" data-r="Guardou"><span class="m ${r.meta > 0 ? r.ok ? 'pos' : 'warn' : ''}">${fmt(r.guardado)}</span></td><td class="d" data-r="Do ganho">${r.taxa == null ? '—' : fmtPp(r.taxa * 100)}</td><td class="d" data-r="Patrimônio"><span class="m">${pat[m] == null ? '—' : fmt(pat[m])}</span></td><td class="d"><button type="button" class="btn btn-p" data-acao="abrir-mes" data-mes="${m}" aria-label="${r.registro ? 'Editar' : 'Fechar'} ${mesLabel(m)}">${r.registro ? 'Editar' : 'Fechar'}</button></td></tr>`; }).join('')}</tbody></table></div></section></div>`}`;
}
/* tira um mês fechado do histórico (as movimentações continuam) */
export function apagarMes() { const m = R.mes; mudou(`${mesLabel(m)} reaberto. O que você guardou continua na carteira.`, () => { S.D.meses = S.D.meses.filter(x => x.mes !== m); largarFechar(); }, { ir: ['historico'] }); }
