/* "Monta um plano pra mim": a pessoa escreve o que quer, o Tino estima o custo, mostra os prazos e salva como desejo com data.
   As contas ficam em planejar.js, que o bot e o Tino pessoal também usam. */
import '../planejar.js';
import { $, ic, esc, campo, mostrarErros, parseValor, valorInput, fmt0, novoId, toast } from '../util.js';
import { S } from '../estado.js';
import { hojeISO, soma } from '../calculos.js';
import { gastoTipico } from '../gastos.js';
import { app, abrirDialogo, fecharDialogo, mudou } from '../nucleo.js';

const P = globalThis.Planejar, M = v => `<span class="m">${fmt0(v)}</span>`;
const EXEMPLOS = ['Ir para a Itália em julho', 'Quero um celular de 2.500', 'Montar uma reserva'];
let R = null;   /* o pedido aberto: { nome, dest, dias, pessoas, valor, ate, id, tem, escolha } */

/* quanto já guarda por mês sem estar prometido para outro plano */
const livre = id => Math.max(0, (S.D.plano?.aporteMensal || 0) - soma(S.D.desejos.filter(d => d.id !== id && !d.comprado && d.ate && d.guardado < d.alvo).map(d => d.porMes || 0)));
const ajustaveis = () => (gastoTipico(S.D, hojeISO())?.itens || []).filter(i => i.grupo === 'ajustavel' && i.id !== 'outros').map(i => ({ nome: i.nome, v: i.valor }));

export function abrirMontar() {
  R = null;
  abrirDialogo('Monta um plano pra mim', 'Escreva o que você quer. O Tino faz a conta e mostra o caminho.', `<form data-form="montar" novalidate>
    ${campo({ id: 'mp-frase', rotulo: 'O que você quer?', ph: 'Ex.: ir para a Itália em julho', attrs: 'maxlength="140"', dica: 'Se já sabe o preço ou a data, conte também.' })}
    <div class="mp-ex" role="group" aria-label="Exemplos">${EXEMPLOS.map(t => `<button type="button" class="btn" data-acao="mp-ex" data-t="${t}">${t}</button>`).join('')}</div>
    <div class="dlg-rodape"><button type="submit" class="btn btn-primario">${ic('raio', 18)}Montar o plano</button></div></form>`);
}
function pedir() {
  const f = $('form[data-form="montar"]'), t = $('#mp-frase').value.trim();
  if (mostrarErros(f, t.length < 3 ? { 'mp-frase': 'Conte o que você quer, do seu jeito.' } : {})) return;
  const frase = P.ehPedido(t) ? t : `quero ${t}`, p = P.lerPedido(frase, hojeISO());
  if (p.reserva) { fecharDialogo(); app.irPara('plano'); return toast('A sua reserva fica aqui, passo a passo.'); }
  R = { ...p, nome: p.nome || t.charAt(0).toUpperCase() + t.slice(1, 40), tem: 0, escolha: 0 };
  const e = p.dest && P.estimar(p.dest, p.dias, p.pessoas); if (e) { R.dias = e.dias; R.moeda = e.moeda; }
  resultado();
}
/* mudar um plano que já existe (ou pôr data num desejo) */
export function refazer(id) {
  const d = S.D.desejos.find(x => x.id === id); if (!d) return;
  R = { id, nome: d.nome, valor: d.alvo, tem: d.guardado, ate: d.ate && `${d.ate}-01` > hojeISO() ? d.ate : null, dest: null, pessoas: 1, moeda: d.moeda, viagem: d.ic === 'aviao', escolha: 0 };
  resultado();
}
const custo = () => R.valor || (R.dest ? P.estimar(R.dest, R.dias, R.pessoas).total : null);
function resultado() {
  const e = R.dest ? P.estimar(R.dest, R.dias, R.pessoas) : null, h = hojeISO();
  abrirDialogo(esc(R.nome), e ? 'O preço é uma estimativa. Mude o que quiser.' : 'Confira o preço e escolha o prazo.', `<form data-form="montar-salvar" novalidate><div class="campos c2">
    ${campo({ id: 'mp-custo', rotulo: R.tem > 0 ? 'Quanto custa ao todo' : 'Quanto custa', tipo: 'dinheiro', valor: valorInput(custo()), ph: '0' })}
    ${campo({ id: 'mp-ate', rotulo: 'Até quando', tipo: 'month', valor: R.ate || '', dica: 'opcional', attrs: `min="${P.addMes(h.slice(0, 7), 1)}"` })}
    ${e ? campo({ id: 'mp-dias', rotulo: 'Dias', tipo: 'numero', valor: R.dias }) + campo({ id: 'mp-pessoas', rotulo: 'Pessoas', tipo: 'numero', valor: R.pessoas }) : ''}</div>
    <div id="mpSaida" aria-live="polite">${saida()}</div>
    <div class="dlg-rodape">${R.id ? '' : `<button type="button" class="btn btn-ghost" data-acao="montar">Pedir outro</button>`}<button type="submit" class="btn btn-primario">${ic('ok', 18)}Salvar este plano</button></div></form>`, true);
  $('form[data-form="montar-salvar"]').addEventListener('input', mexeu);
}
function mexeu(ev) {
  const t = ev.target;
  if (t.name === 'mp-prazo') { R.escolha = +t.value; $('#mpComo').innerHTML = como(); return; }
  const n = Math.floor(parseValor(t.value));
  if (t.id === 'mp-custo') { const v = parseValor(t.value); R.valor = v > 0 && v <= 1e8 ? v : null; R.zerou = !R.valor; }
  if (t.id === 'mp-ate') R.ate = /^\d{4}-(0[1-9]|1[0-2])$/.test(t.value) && t.value > hojeISO().slice(0, 7) ? t.value : null;
  if (t.id === 'mp-dias' && n >= 1 && n <= 60) { R.dias = n; R.valor = null; R.zerou = false; $('#mp-custo').value = valorInput(custo()); }
  if (t.id === 'mp-pessoas' && n >= 1 && n <= 10) { R.pessoas = n; R.valor = null; R.zerou = false; $('#mp-custo').value = valorInput(custo()); }
  R.escolha = 0; $('#mpSaida').innerHTML = saida();
}
const conta = () => { const alvo = R.zerou ? null : custo(); return alvo ? P.plano({ alvo, tem: R.tem || 0, hoje: hojeISO(), ate: R.ate, guarda: livre(R.id), gastos: ajustaveis() }) : null; };
function saida() {
  const r = conta(), h = hojeISO(), e = R.dest && !R.valor && !R.zerou ? P.estimar(R.dest, R.dias, R.pessoas) : null;
  if (!r) return '<p class="muted mp-vazio">Coloque quanto custa, mesmo que aproximado, e o plano aparece aqui.</p>';
  if (!r.falta) return '<p class="mp-vazio">Você já tem o valor inteiro. É só decidir a hora.</p>';
  return `${e ? `<p class="mp-est">${ic('info', 18)}<span>Voo de uns ${M(e.voo)} e ${M(e.porDia)} por dia, por pessoa, viajando econômico. Preço muda muito: confira antes de comprar.</span></p>` : ''}
    <fieldset class="mp-prazos"><legend>Em quanto tempo?</legend><div>${r.opcoes.map((o, i) => `<label><input type="radio" name="mp-prazo" value="${i}" ${i === R.escolha ? 'checked' : ''}><span><small>até ${P.mesTxt(o.ate, h)}</small><strong class="m">${fmt0(o.porMes)}</strong><small>por mês, ou ${M(o.porSemana)} por semana</small></span></label>`).join('')}</div></fieldset>
    <div id="mpComo">${como()}</div>`;
}
/* de onde sai o dinheiro, no prazo escolhido */
function como() {
  const o = conta()?.opcoes[R.escolha]; if (!o) return '';
  if (o.jeito === 'cabe') return `<div class="mp-como"><h3>${ic('ok', 18)}Cabe no que você já guarda</h3><p>O seu plano guarda ${M(S.D.plano.aporteMensal)} por mês. Uma parte passa a ir para cá.</p></div>`;
  return `<div class="mp-como"><h3>${ic('bandeira', 18)}Como chegar lá</h3><p>Faltam ${M(o.extra)} por mês além do que você já guarda.</p>
    ${o.cortes.length ? `<ul>${o.cortes.map(c => `<li><span>${esc(c.nome)} <small>hoje uns ${M(c.de)}</small></span><strong class="m">− ${fmt0(c.v)}</strong></li>`).join('')}</ul>` : ''}
    ${o.resta ? `<p>${o.cortes.length ? `Com isso, ainda faltam ${M(o.resta)} por mês. ` : ''}Um prazo maior deixa mais leve.</p>` : ''}</div>`;
}
function salvarPlano(f) {
  const r = conta(), o = r?.opcoes[R.escolha], h = hojeISO();
  if (mostrarErros(f, r ? {} : { 'mp-custo': 'Quanto custa, mesmo que aproximado.' })) return;
  if (!o) return fecharDialogo();
  if (!R.id && S.D.desejos.length >= 40) return toast('O limite é de 40 desejos.', 'erro');
  const p = R;
  mudou(`Plano salvo: ${fmt0(o.porMes)} por mês até ${P.mesTxt(o.ate, h)}.`, () => {
    const novo = { alvo: r.alvo, ate: o.ate, porMes: o.porMes, ini: { em: h, tem: p.tem || 0 }, ...(p.moeda ? { moeda: p.moeda } : {}) }, d = p.id && S.D.desejos.find(x => x.id === p.id);
    if (d) Object.assign(d, novo); else S.D.desejos.push({ id: novoId(), nome: p.nome.slice(0, 40), guardado: 0, criado: h, comprado: null, ic: p.viagem ? 'aviao' : 'coracao', cor: p.viagem ? 'azul' : 'roxo', ...novo });
  }, { ir: ['guardar', 'desejos'] });
}
/* a linha do plano dentro do cartão do desejo */
export function linhaPlano(d) {
  const a = !d.comprado && P.andamento(d, hojeISO()); if (!a || a.pronto) return '';
  return `<p class="mp-linha">${ic('bandeira', 16)}<span>${a.venceu ? 'A data que você marcou chegou. Quer escolher outra?' : `Até ${P.mesTxt(d.ate, hojeISO())}: separe ${M(a.porSemana)} por semana.`}</span></p>`;
}
export const ENVIOS = { montar: pedir, 'montar-salvar': salvarPlano };
export const ACOES = { montar: abrirMontar, 'mp-ex': b => { $('#mp-frase').value = b.dataset.t; pedir(); }, 'plano-refazer': b => refazer(b.dataset.id) };
