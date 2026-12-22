/* Primeiro acesso: o app abre direto na primeira pergunta (telas/plano.js) e entra direto no painel, com o plano salvo. A apresentação do Tino fica na página de vendas, fora daqui. */
import { avisoLegal } from './nucleo.js';
import { fluxoHtml, iniciarFluxo, irFluxo, emFluxo, largarPlano, passoFluxo } from './telas/plano.js';

export const reiniciarComeco = largarPlano;
/* o botão voltar do navegador anda pelas perguntas. Sem p, é a primeira */
export function irComeco(p) { if (emFluxo()) irFluxo(p || { i: 0 }); }

export function vComeco(logo) {
  if (!emFluxo()) iniciarFluxo();
  const primeira = passoFluxo().i === 0;
  return `<div class="comeco comeco-perg"><div class="comeco-topo">${logo}<button type="button" class="link" data-acao="comeco-pular">Pular as perguntas</button></div>${fluxoHtml()}
    ${primeira ? '<div class="comeco-links"><button type="button" class="link" data-acao="ver-exemplo">Ver um exemplo pronto</button><button type="button" class="link" data-acao="cofre-entrar">Já uso o Tino em outro aparelho</button><label class="link arq">Já tenho uma cópia<input type="file" id="arquivo" accept="application/json,.json"></label><a class="link" href="privacidade.html">Privacidade</a></div>' : ''}${avisoLegal()}</div>`;
}
