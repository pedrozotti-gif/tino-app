/* Dívidas: aba de Meu plano. Em que ordem pagar, quando acaba e quanto se economiza de juros. */
import { $, ic, esc, campo, seletor, mostrarErros, parseValor, valorInput, fmt0, fmtN, novoId, mesLabel, toast } from '../util.js';
import { S } from '../estado.js';
import { hojeISO, mesDe, addMes } from '../calculos.js';
import * as V from '../dividas.js';
import { topo, vazio, abas, abrirDialogo, mudou } from '../nucleo.js';
import { planoVivo, dividasMudaram } from '../guia.js';
import { meses } from './plano.js';

export const ABAS_PLANO = [['plano', 'O plano'], ['plano/ajustar', 'Ajustar'], ['dividas', 'Dívidas']];
const MAX_DIVIDAS = 30;
const M = v => `<strong class="m">${fmt0(v)}</strong>`, mesDaqui = n => mesLabel(addMes(mesDe(hojeISO()), n)).toLowerCase();
const suposta = d => d.juros == null && !!V.JUROS_REF[d.tipo], taxa = d => `${fmtN(V.jurosDe(d), 2)}% ao mês${suposta(d) ? ' (estimativa)' : ''}`;
let extra = null;   // "quanto a mais por mês", testado na tela. null = o que o plano separa
const doPlano = () => { const p = S.D.guia && planoVivo(); return p?.cara ? p.divisao.divida : 0; };
const valorExtra = () => extra ?? doPlano();
export const largarDividas = () => { extra = null; };

function resultado() {
  const P = V.planoDividas(S.D.dividas, valorExtra()), c = P.com, cresce = V.abertas(S.D.dividas).filter(V.naoCobre), st = (t, x) => `<div><dt>${t}</dt><dd class="m">${x}</dd></div>`;
  if (c.meses == null) return `<h2 class="rotulo" id="h-dv">Neste ritmo, a dívida não acaba</h2><div class="valor-heroi"><span class="m">${fmt0(P.total)}</span></div><p class="heroi-frase">${cresce.length ? `${esc(cresce[0].nome)} cresce mais do que você paga.` : 'O que você paga quase não passa dos juros.'} Aumente o valor por mês ou peça uma taxa menor.</p>`;
  const ganho = valorExtra() > 0 && P.economia > 1 ? `Você economiza ${M(P.economia)} de juros${P.antes > 0 ? ` e termina ${meses(P.antes)} antes` : ''}.` : P.sem.meses == null ? 'Só com as parcelas de hoje, ela não acabaria.' : '';
  return `<h2 class="rotulo" id="h-dv">Sem dívida em</h2><div class="valor-heroi dv-mes">${mesDaqui(c.meses)}</div><p class="heroi-frase">Daqui a ${meses(c.meses)}, pagando ${M(c.mensal)} por mês. ${ganho}</p>
    <dl class="heroi-stats">${st('Deve hoje', fmt0(P.total))}${st('Juros até o fim', fmt0(c.juros))}${st('Por mês', fmt0(c.mensal))}</dl>`;
}
function fila() {
  const c = V.planoDividas(S.D.dividas, valorExtra()).com, varias = c.ordem.length > 1;
  return c.ordem.map(({ d, fim }, i) => `<li class="${i ? '' : 'agora'}"><span class="c-n" aria-hidden="true">${i + 1}</span><div><strong>${esc(d.nome)}</strong>${!i && varias ? ' <span class="selo roxo">Pague esta primeiro</span>' : ''}
    <p>${M(d.saldo)}, juros de ${taxa(d)}. ${d.parcela > 0 ? `Parcela de ${M(d.parcela)}.` : 'Sem parcela fixa.'}${V.naoCobre(d) ? ' <span class="dv-alerta">A parcela não cobre os juros.</span>' : ''}</p><small class="muted">${fim ? `Acaba em ${mesDaqui(fim)}` : 'Ainda sem data para acabar'}</small></div>
    <div class="dv-ac"><button type="button" class="btn" data-acao="divida-editar" data-id="${d.id}" aria-label="Atualizar ${esc(d.nome)}">Atualizar</button><button type="button" data-segura="Segure para quitar" data-acao="divida-quitei" data-id="${d.id}" aria-label="Quitei ${esc(d.nome)}"><span>Segure para quitar</span></button></div></li>`).join('');
}
export function refazerDividas() {
  const el = $('#dv-extra'), t = el.value.trim(), v = parseValor(t), ok = !t || (v >= 0 && v <= 1e8);
  el.setAttribute('aria-invalid', String(!ok)); if (!ok) return;
  extra = t ? v : 0; $('#dvRes').innerHTML = resultado(); $('#dvFila').innerHTML = fila();
}

export function vDividas() {
  const D = S.D, A = V.abertas(D.dividas), quit = D.dividas.filter(d => d.quitada), p = doPlano();
  const cab = topo('Meu plano', 'Qual dívida pagar primeiro e quando ela acaba', A.length ? `<button type="button" class="btn" data-acao="divida-nova">${ic('mais', 18)}Nova dívida</button>` : '') + abas(ABAS_PLANO, 'dividas', 'Meu plano');
  const feitas = quit.length ? `<section class="card s12" aria-labelledby="h-qt"><div class="card-cab"><h2 id="h-qt">Já quitadas</h2></div><ul class="quitadas">${quit.map(d => `<li>${ic('ok', 18)}<span>${esc(d.nome)}</span><button type="button" class="link" data-acao="divida-apagar" data-id="${d.id}" aria-label="Tirar ${esc(d.nome)} da lista">Tirar</button></li>`).join('')}</ul></section>` : '';
  if (!A.length) return `${cab}<div class="grid entrar"><section class="card s12">${vazio(quit.length ? 'ok' : 'fogo', quit.length ? 'Nenhuma dívida em aberto' : 'Tem alguma dívida?', quit.length ? 'Agora o dinheiro das parcelas pode ir para a sua reserva.' : 'Cartão que não foi pago inteiro, cheque especial, empréstimo. Com o valor e os juros, o Tino mostra a ordem e o mês em que acaba.', `<button type="button" class="btn ${quit.length ? '' : 'btn-primario'}" data-acao="divida-nova">${ic('mais', 18)}Adicionar dívida</button>`)}</section>${feitas}</div>`;
  return `${cab}<div class="grid entrar dividas-tela">
    <section class="card cartao-roxo s7 vivo-heroi" aria-labelledby="h-dv"><div id="dvRes" aria-live="polite">${resultado()}</div></section>
    <section class="card s5" aria-labelledby="h-ex"><div class="card-cab"><h2 id="h-ex">E se pagar mais por mês?</h2></div>${campo({ id: 'dv-extra', rotulo: 'Além das parcelas de hoje', tipo: 'dinheiro', valor: valorInput(valorExtra()), ph: '0', dica: p > 0 ? `seu plano separa ${fmt0(p)} por mês para isso` : 'teste um valor e veja a data mudar', attrs: 'data-div' })}
      ${A.length > 1 ? '<p class="muted">Quando uma dívida acaba, a parcela dela passa para a próxima. É isso que faz a conta andar rápido.</p>' : '<p class="muted">É só um teste: nada muda no seu plano.</p>'}</section>
    <section class="card s7" aria-labelledby="h-or"><div class="card-cab"><h2 id="h-or">${A.length > 1 ? 'A ordem para pagar' : 'Sua dívida'}</h2></div><ol class="etapas-plano fila-dv" id="dvFila">${fila()}</ol><p class="muted pequeno nota">${A.length > 1 ? 'A de juros mais altos vem primeiro porque é assim que se paga menos no total. Continue pagando a parcela das outras.' : ''}${A.some(d => d.tipo === 'cartao') ? ' No cartão, a lei não deixa os juros passarem do valor da dívida original.' : ''}</p></section>
    <section class="card s5" aria-labelledby="h-an"><div class="card-cab"><h2 id="h-an">Antes de pagar</h2></div><ul class="dicas"><li>Pare de usar o cartão ou o limite que está na dívida.</li><li>Ligue e peça desconto para quitar ou uma taxa menor. Peça a proposta por escrito.</li><li>Compare com um empréstimo mais barato em outro banco. Chama-se portabilidade de crédito.</li><li>Nunca pague adiantado para alguém "liberar" um empréstimo. É golpe.</li></ul><button type="button" class="link" data-acao="ler" data-id="dividas">${ic('aprenda', 16)}Entender melhor</button></section>${feitas}</div>
    <p class="muted pequeno nota">É uma estimativa com juros iguais até o fim, sem multa nem tarifa. ${A.some(suposta) ? 'Onde diz "estimativa", usamos a média do cartão rotativo no Banco Central (março de 2026) ou o teto do cheque especial. Troque pela taxa da sua fatura.' : ''}</p>`;
}

export function abrirDivida(id = null) {
  const d = id && S.D.dividas.find(x => x.id === id);
  abrirDialogo(d ? 'Atualizar dívida' : 'Nova dívida', d ? '' : 'Os dados ficam só neste aparelho.', `<form data-form="divida" data-id="${d?.id || ''}" novalidate><div class="campos c2">
    ${campo({ id: 'dv-nome', rotulo: 'Nome', valor: d?.nome, ph: 'Ex.: Cartão azul', attrs: 'maxlength="60"' })}${seletor({ id: 'dv-tipo', rotulo: 'Tipo', opcoes: Object.entries(V.TIPOS_DIVIDA), valor: d?.tipo || 'cartao' })}
    ${campo({ id: 'dv-saldo', rotulo: 'Quanto deve hoje', tipo: 'dinheiro', valor: valorInput(d?.saldo), ph: '0', classe: 'inteiro' })}
    ${campo({ id: 'dv-juros', rotulo: 'Juros', tipo: 'numero', valor: valorInput(d?.juros), suf: '% ao mês', dica: 'está na fatura ou no contrato. Em cartão e cheque especial, pode deixar em branco' })}${campo({ id: 'dv-parcela', rotulo: 'Quanto paga por mês', tipo: 'dinheiro', valor: valorInput(d?.parcela || null), ph: '0', dica: 'zero, se não está pagando' })}</div>
    <div class="dlg-rodape">${d ? `<button type="button" class="btn btn-perigo" data-acao="divida-apagar" data-id="${d.id}">${ic('lixo', 18)}Apagar</button>` : ''}<button type="submit" class="btn btn-primario">${ic('ok', 18)}Salvar</button></div></form>`);
}
function salvarDivida(f) {
  const D = S.D, d = D.dividas.find(x => x.id === f.dataset.id), tipo = $('#dv-tipo').value, saldo = parseValor($('#dv-saldo').value), tj = $('#dv-juros').value.trim(), juros = tj ? parseValor(tj) : null, parcela = parseValor($('#dv-parcela').value), e = {};
  if (!(saldo > 0) || saldo > 1e8) e['dv-saldo'] = 'Coloque quanto falta pagar.';
  if (juros == null ? !V.JUROS_REF[tipo] : !(juros >= 0)) e['dv-juros'] = 'Coloque a taxa por mês. Está no contrato.'; else if (juros > 40) e['dv-juros'] = 'Essa taxa é por ano? Coloque a do mês.';
  if (!(parcela >= 0) || parcela > 1e8) e['dv-parcela'] = 'Use só números.';
  if (mostrarErros(f, e)) return;
  if (!d && D.dividas.length >= MAX_DIVIDAS) return toast(`O limite é de ${MAX_DIVIDAS} dívidas.`, 'erro');
  const x = { nome: $('#dv-nome').value.trim() || V.TIPOS_DIVIDA[tipo], tipo, saldo, juros, parcela, quitada: null }; extra = null;
  mudou(D.guia ? 'Dívida salva. O plano já considera.' : 'Dívida salva.', () => { if (d) Object.assign(d, x); else D.dividas.push({ id: novoId(), ...x }); dividasMudaram(); });
}
export function quiteiDivida(id) {
  const d = S.D.dividas.find(x => x.id === id); if (!d) return; extra = null; const ultima = V.abertas(S.D.dividas).length === 1;
  mudou(ultima ? 'Parabéns! Nenhuma dívida em aberto.' : `${d.nome} quitada. A parcela dela vai para a próxima.`, () => { d.quitada = hojeISO(); dividasMudaram(); });
}
export function apagarDivida(id) {
  const d = S.D.dividas.find(x => x.id === id); if (!d) return; extra = null;
  mudou('Dívida apagada.', () => { S.D.dividas = S.D.dividas.filter(x => x.id !== id); if (!d.quitada) dividasMudaram(); });
}
export const ENVIOS = { divida: salvarDivida };
