/* O cofrinho: o mês da pessoa se organizando ao lado das perguntas. Cada resposta troca a cor das moedas.
   Ele só mostra o que já está nas respostas (R). Os valores também estão escritos na legenda, então o desenho é decorativo. */
import { $, $$, ic, esc, fmt0 } from '../util.js';
import { soma } from '../calculos.js';
import { porquinho, repartirMoedas } from '../cofrinho.js';

let antes = [];   // as moedas da tela anterior, para a mudança aparecer

function partes(R) {
  const g = R.gastos || {}, de = k => soma(R.cats.filter(c => c.grupo === k).map(c => g[c.id] || 0)), E = R.gastos ? de('essencial') : R.fixas || 0, A = de('ajustavel'), renda = R.renda || 0, base = Math.max(renda, E + A), resto = Math.max(0, renda - E - A);
  return { E, A, renda, resto, base, passa: Math.max(0, E + A - renda), sumiu: R.falta === 'sumiu' };
}
/* e = essencial, j = dá para ajustar, r = o que resta */
const moedas = p => repartirMoedas([{ k: 'e', v: p.E }, { k: 'j', v: p.A }, { k: 'r', v: p.resto }], p.base);

function legenda(R) {
  const p = partes(R); if (!p.renda) return '<p class="pote-vazio">Cada resposta coloca moedas aqui dentro.</p>';
  const li = (c, t, v) => `<li><i class="${c}"></i><span>${t}</span><strong class="m">${fmt0(v)}</strong></li>`;
  return `<ul>${p.E ? li('pt-e', 'Essencial', p.E) : ''}${p.A ? li('pt-a', 'Dá para ajustar', p.A) : ''}${p.passa ? li('pt-x', 'Passa do que entra', p.passa) : p.resto >= 1 ? li('pt-r', !p.E && !p.A ? 'Entra por mês' : p.sumiu ? 'Some sem você ver' : R.falta === 'sobra' ? 'Sobra' : 'Ainda sem destino', p.resto) : ''}</ul>`;
}
/* o que já foi respondido e não cabe no pote */
function notas(R, feitas) {
  const L = [feitas.has('guardado') && ['escudo', R.temReserva > 0 ? `${fmt0(R.temReserva)} guardados` : 'Reserva começando do zero'], feitas.has('divida') && ['recibo', { nao: 'Sem dívidas', emdia: 'Parcelas em dia', cara: 'Dívida cara primeiro' }[R.divida]], feitas.has('objetivo') && R.objetivo && ['bandeira', R.objetivo.nome]].filter(Boolean);
  return L.map(([i, t]) => `<span>${ic(i, 15)}${esc(t)}</span>`).join('');
}
export function poteHtml(R, feitas) {
  return `<aside class="pote" aria-label="O seu mês até aqui"><div class="pote-in">${porquinho(antes)}
    <div class="pote-txt"><h2>O seu mês</h2><div id="poteLeg">${legenda(R)}</div><div class="pote-notas" id="poteNotas">${notas(R, feitas)}</div></div></div></aside>`;
}
/* põe nas moedas a cor das respostas. O movimento respeita quem pediu menos animação */
export function pintarPote(R, feitas) {
  if (!R || !$('.pote')) return;
  const novas = moedas(partes(R)), mudou = novas.join() !== antes.join(); antes = novas;
  $$('.pote .moe[style]').forEach((m, i) => { m.setAttribute('class', `moe mo-${novas[i] || 'fora'}`); });
  $('#poteLeg').innerHTML = legenda(R); $('#poteNotas').innerHTML = notas(R, feitas);
  if (mudou && novas.length && !matchMedia('(prefers-reduced-motion: reduce)').matches) $('.cf-cai .moe').animate([{ transform: 'translateY(0)' }, { transform: 'translateY(46px)', offset: .4 }, { transform: 'translateY(-60px)', offset: .41 }, { transform: 'translateY(0)' }], { duration: 900, easing: 'cubic-bezier(.4, 0, .3, 1)' });
}
export const esvaziarPote = () => { antes = []; };
/* o mesmo cofrinho no relatório do painel, já cheio com os números do plano (p) */
export function poteParado(p) {
  const L = p.itens || [], R = { renda: p.renda, cats: L, gastos: Object.fromEntries(L.map(i => [i.id, i.valor])), falta: 'sobra' };
  return `<div class="pote pote-rel"><div class="pote-in">${porquinho(moedas(partes(R)))}<div class="pote-txt"><h3>Para onde vai o seu mês</h3>${legenda(R)}</div></div></div>`;
}
