/* O relatório de quem acabou de entrar: para onde vai o dinheiro, quanto dá para guardar, o que mais pesa e o primeiro passo.
   Fica no topo do painel até o primeiro registro. Usa as contas do plano, então nunca diz um número diferente de "Meu plano". */
import { ic, esc, fmt0, fmtPp } from '../util.js';
import { S } from '../estado.js';
import { planoVivo } from '../guia.js';
import { raioX } from '../gastos.js';
import { nuncaInvestiu } from './primeiros.js';
import { etapaHtml } from './plano.js';
import { poteParado } from './pote.js';

export const mostraRelatorio = () => !!S.D.guia && nuncaInvestiu();
const M = v => `<strong class="m">${fmt0(v)}</strong>`;

function destaque(p) {
  if (!(p.valor > 0)) return { rot: p.falta > 0 ? 'Seus gastos passam o que você ganha em' : 'Dá para guardar', v: p.falta, x: p.cara ? 'Primeiro, parar a dívida cara. Guardar vem depois.' : 'O primeiro passo é equilibrar o mês. Depois, o plano começa a guardar.' };
  const parte = p.renda ? p.valor / p.renda * 100 : 0, ano = `Em um ano, são ${M(p.valor * 12)}.`;
  if (p.cara) return { rot: 'Dá para separar', v: p.valor, x: `${M(p.divisao.divida)} vão para a dívida${p.divisao.reserva > 0 ? ` e ${M(p.divisao.reserva)} para um colchão` : ''}.` };
  return { rot: p.semSobra ? 'Dá para começar com' : 'Dá para guardar', v: p.valor, x: `${parte >= 1 ? `É ${fmtPp(Math.round(parte))} do que você ganha. ` : ''}${ano}` };
}
function maiores(p) {
  if (!p.itens) return `<h3>O que mais pesa</h3><p class="muted">${p.estimada ? `Por enquanto o Tino supõe que sobram ${M(p.sobra)} por mês.` : `Você disse que sobram ${M(p.sobra)} por mês.`} Com os seus gastos, este relatório fica com os seus números.</p><button type="button" class="btn btn-primario" data-acao="q-mudar" data-q="gastos">${ic('lista', 18)}Achar os meus gastos</button>`;
  const L = raioX(p.itens, p.renda).maiores.slice(0, 3), mx = L[0].valor;
  return `<h3>${L.length > 1 ? `Os ${L.length === 2 ? 'dois' : 'três'} gastos que mais pesam` : 'O gasto que mais pesa'}</h3><ul class="barras b-gastos">${L.map(x => `<li><div class="cab-b"><span>${esc(x.nome)}</span>${M(x.valor)}</div><div class="trilho" aria-hidden="true"><div class="ench" style="width:${x.valor / mx * 100}%;background:${x.grupo === 'essencial' ? 'var(--k1)' : 'var(--k5)'}"></div></div>
    <small class="muted">${fmtPp(Math.round(x.parte))} do mês, ${x.grupo === 'essencial' ? 'essencial' : x.corte > 0 ? `${x.mexido ? 'combinado' : 'sugestão'}: <span class="m">${fmt0(x.novo)}</span>` : 'dá para ajustar'}</small></li>`).join('')}</ul><button type="button" class="link" data-ir="raiox">Ver o Raio-X ${ic('seta', 16)}</button>`;
}
export function relatorioHtml(C) {
  const p = planoVivo(C), d = destaque(p), e = etapaHtml(p, p.etapas.find(x => x.id === p.atual));
  return `<section class="card b-12 c-relatorio" aria-labelledby="h-rel">${poteParado(p)}<div class="rel-corpo">
      <div class="rel-topo"><h2 class="rotulo" id="h-rel">${d.rot}</h2><p class="valor-heroi"><span class="m">${fmt0(d.v)}</span> <span class="por-mes">por mês</span></p><p class="rel-frase">${d.x}</p></div>
      <div class="rel-dois"><div>${maiores(p)}</div><div class="rel-passo"><h3>O primeiro passo</h3><p class="rel-tit">${e.t}</p><p>${e.x}</p><button type="button" class="link" data-ir="plano">Ver o plano completo ${ic('seta', 16)}</button></div></div></div></section>`;
}
