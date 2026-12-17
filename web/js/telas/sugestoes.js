/* Sugestões do Tino no painel: até três, com um botão para agir e outro para esconder. As regras estão em sugestoes.js */
import { ic, esc, fmt0 } from '../util.js';
import { S } from '../estado.js';
import { hojeISO, isoDe } from '../calculos.js';
import { minhaCarteira, mudou } from '../nucleo.js';
import { planoVivo, classeReserva } from '../guia.js';
import { ateReceber, acharContas } from '../contas.js';
import { sugestoes, limparVelhas, DIAS_ESCONDIDA } from '../sugestoes.js';
import { rendeEmCada } from '../mercado.js';

/* quanto a pessoa tem na reserva e se ela está toda na poupança (pelo nome que deu ao investimento) */
export function reservaHoje(C = minhaCarteira()) {
  const c = classeReserva(), tem = c ? C.classes[c.id] || 0 : 0, l = c ? S.D.ativos.filter(a => a.classe === c.id) : [];
  return { tem, naPoupanca: tem > 0 && l.length > 0 && l.every(a => /poupan/i.test(`${a.nome} ${a.instituicao}`)) };
}
export function listaSugestoes(C = minhaCarteira()) {
  const D = S.D, hoje = hojeISO(), { tem, naPoupanca } = reservaHoje(C), R = tem >= 200 ? rendeEmCada(tem) : [], pior = R.find(x => x.id === 'poupanca'), m = R.find(x => x.id !== 'poupanca');
  const rende = pior && m ? { valor: tem, pior: pior.liquido, melhor: m.liquido, dif: m.liquido - pior.liquido, em: m.em } : null;
  return sugestoes({ D, hoje, p: D.guia ? planoVivo(C) : null, ate: ateReceber(D, hoje), achadas: acharContas(D, hoje), naPoupanca, rende, r: v => `<span class="m">${fmt0(v)}</span>`, e: esc });
}
export const sugestoesHtml = (L, n = 3) => `<h3 class="sr-only" id="h-sugestoes">Sugestões do Tino</h3><ul class="sugs">${L.slice(0, n).map(s => `<li><span class="vazio-ic">${ic(s.ic, 20)}</span><div><strong>${s.t}</strong><p>${s.x}</p></div><div class="sug-ac"><button type="button" class="btn" ${s.b[1]}>${s.b[0]}</button><button type="button" class="link" data-acao="sug-depois" data-id="${esc(s.id)}">Agora não</button></div></li>`).join('')}</ul>`;
export function esconderSugestao(id) {
  const d = new Date(); d.setDate(d.getDate() + DIAS_ESCONDIDA);
  mudou('Tudo bem. O Tino só volta a falar disso em duas semanas.', () => { S.D.sugestoes = { ...limparVelhas(S.D.sugestoes, hojeISO()), [id]: isoDe(d) }; });
}
