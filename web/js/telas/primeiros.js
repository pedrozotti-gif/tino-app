/* "Seu primeiro investimento": o passo a passo de quem nunca investiu. Igual para todo mundo, sem indicar banco nem corretora. */
import { ic, fmt0 } from '../util.js';
import { S } from '../estado.js';
import { termo, minhaCarteira } from '../nucleo.js';
import { planoVivo, classeReserva } from '../guia.js';
import { ondeGuardar } from './plano.js';

/* ninguém comprou nada ainda e a carteira só tem o que o plano criou */
export const nuncaInvestiu = () => { const D = S.D, doPlano = new Set([D.guia?.reserva, D.guia?.objetivo].filter(Boolean));
  return !D.exemplo && !D.movimentos.some(m => m.tipo === 'compra' && !m.inicial) && D.ativos.every(a => doPlano.has(a.classe)); };
export const mostraPrimeiros = () => nuncaInvestiu() && !S.D.passos.includes('oculto') && S.D.guia?.divida !== 'cara';

const quanto = C => S.D.guia ? planoVivo(C).mes.falta.reserva || 0 : 0;
const PASSOS = [
  { id: 'entender', t: 'Entenda a ideia', d: '1 minuto', html: () => `<p>Investir é colocar o dinheiro num lugar em que ele rende. Existem dois grandes grupos:</p>
    <div class="dois"><div><strong>${termo('Renda fixa')}</strong><span>Você sabe como vai render. Balança pouco. É onde quase todo mundo começa.</span></div><div><strong>${termo('Renda variável')}</strong><span>Ações e fundos da bolsa. Pode render mais, mas também pode cair.</span></div></div>
    <p>Por isso o primeiro passo é a ${termo('Reserva de emergência', 'reserva')}: dinheiro seguro, que você tira quando precisar.</p><button type="button" class="link" data-acao="ler" data-id="investir">${ic('aprenda', 16)}Ler com calma</button>` },
  { id: 'conta', t: 'Tenha uma conta que investe', d: 'pelo celular', html: () => `<p>Pode ser o banco que você já usa ou uma ${termo('Corretora', 'corretora')}. Abrir costuma ser grátis: você precisa do CPF e de um documento com foto.</p>
    <ul class="dicas"><li>Veja se o app tem uma parte chamada "Investir" ou "Investimentos".</li><li>Confira se a instituição é autorizada, no site do Banco Central.</li><li>Tem menos de 18 anos? A conta precisa do seu responsável.</li></ul>
    <a class="link" href="https://www.bcb.gov.br/meubc/encontreinstituicao" target="_blank" rel="noopener noreferrer">Conferir no Banco Central ${ic('externo', 14)}</a><p class="muted pequeno">O Tino não indica banco nem corretora e não ganha nada com a sua escolha.</p>` },
  { id: 'escolher', t: 'Escolha onde deixar a reserva', d: 'dois exemplos', html: () => `<p>Para a reserva, o que importa é a ${termo('Liquidez', 'liquidez')}: poder tirar a qualquer hora. Estes dois servem, e a diferença entre eles é pequena:</p>${ondeGuardar()}` },
  { id: 'aplicar', t: 'Invista pelo app do banco', d: 'com o valor que puder', html: C => { const v = quanto(C); return `<ol class="dicas"><li>Mande o dinheiro por Pix para a <strong>sua</strong> conta.</li><li>Em "Investir", procure por "Tesouro Direto" ou "CDB".</li><li>No CDB, veja se diz "liquidez diária".</li><li>Digite o valor${v > 0 ? `. Pelo seu plano, <strong class="m">${fmt0(v)}</strong> neste mês` : ''}, leia o resumo e confirme.</li></ol>
    <p class="status-meta falta">${ic('aviso', 18)}<span><strong>Cuidado com golpe:</strong> nunca mande dinheiro para a conta de uma pessoa, nem acredite em lucro garantido.</span></p>`; } },
  { id: 'registrar', t: 'Anote aqui no Tino', d: 'último passo', html: C => { const v = quanto(C), r = classeReserva(); return `<p>O dinheiro fica no seu banco. Aqui você só anota, para acompanhar o caminho.</p><div class="pri-botoes">${v > 0 ? `<button type="button" class="btn btn-primario" data-acao="guardei" data-para="reserva" data-valor="${v}">${ic('ok', 18)}Guardei ${fmt0(v)}</button>` : ''}${r && S.D.guia ? `<button type="button" class="btn" data-acao="mov" data-classe="${r.id}" data-tipo="compra">Foi outro valor</button>` : `<button type="button" class="btn btn-primario" data-acao="novo-ativo">${ic('mais', 18)}Anotar meu investimento</button>`}</div>`; } },
];
const feito = id => S.D.passos.includes(id);
const agora = () => PASSOS.findIndex(p => !feito(p.id));
export const proximoPasso = id => PASSOS[PASSOS.findIndex(p => p.id === id) + 1]?.id;
const barra = n => `<div class="pri-barra" role="img" aria-label="${n} de ${PASSOS.length} passos feitos">${PASSOS.map((p, k) => `<i class="${k < n ? 'ok' : ''}"></i>`).join('')}</div>`;

/* no painel: só o passo de agora */
export function cartaoPrimeiros() {
  const n = agora(), p = PASSOS[n];
  return `<section class="card cartao-lilas c-primeiros b-12 pri-curto" aria-labelledby="hPri"><span class="vazio-ic">${ic('bandeira', 24)}</span><div><h2 id="hPri" class="rotulo">Seu primeiro investimento</h2><p class="titulo-passo">${n + 1}. ${p.t}</p>${barra(n)}</div>
    <div class="pri-botoes"><button type="button" class="btn btn-primario" data-ir="aporte">${n ? 'Continuar' : 'Começar'} ${ic('seta', 18)}</button><button type="button" class="link" data-acao="pri-ocultar">Já invisto</button></div></section>`;
}
/* em Investir: os cinco passos. O de agora vem aberto e os outros podem ser espiados */
export function guiaPrimeiros() {
  const C = minhaCarteira(), n = agora();
  return `<section class="card c-primeiros" aria-labelledby="hPri"><div class="card-cab"><div><h2 id="hPri">Seu primeiro investimento</h2><p class="muted pequeno">Cinco passos, no seu tempo. O Tino lembra onde você parou.</p></div><button type="button" class="link" data-acao="pri-ocultar">Já invisto</button></div>
    <ol class="primeiros">${PASSOS.map((p, k) => `<li class="${feito(p.id) ? 'feito' : k === n ? 'agora' : ''}"><details id="pri-${p.id}" ${k === n ? 'open' : ''}><summary><span class="c-n" aria-hidden="true">${feito(p.id) ? ic('ok', 18) : k + 1}</span><span><strong>${p.t}</strong><small>${feito(p.id) ? 'feito' : p.d}</small></span>${ic('baixo', 18)}</summary>
      <div class="pri-corpo">${p.html(C)}${p.id !== 'registrar' && !feito(p.id) ? `<button type="button" class="btn btn-primario" data-acao="pri-ok" data-id="${p.id}">${ic('ok', 18)}Feito, próximo passo</button>` : ''}</div></details></li>`).join('')}</ol></section>`;
}
