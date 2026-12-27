/* O que o Tino faz sozinho: contas que entram no dia, avisos do banco colados, o app no celular e os lembretes na agenda.
   As regras ficam em automatico.js (puras e testadas); aqui ficam a tela, os diálogos e o "rodar" que lança as contas. */
import { $, $$, ic, esc, fmt, fmt0, fmtData, plural, novoId, toast } from '../util.js';
import { S, salvar } from '../estado.js';
import { hojeISO, diasEntre } from '../calculos.js';
import { catDe } from '../gastos.js';
import { contasDevidas, lerAvisos, avisosNovos, quemPagou, agenda, itensAgenda } from '../automatico.js';
import { app, topo, abrirDialogo, mudou, mascote } from '../nucleo.js';
import * as BOT from '../bot.js';
import * as AT from '../atalho.js';
import { tenho } from './bolsos.js';
import { orcamentoMudou, dividasMudaram } from '../guia.js';
import { baixar } from '../acoes.js';
import { CONFIG } from '../config.js';
import { lancarParcelas, pagarSozinhas } from '../cartoes.js';

const MAX_LANC = 3000;
const somaDias = (iso, n) => { const [a, m, d] = iso.split('-').map(Number), x = new Date(a, m - 1, d + n), p = v => String(v).padStart(2, '0'); return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`; };
const dm = d => fmtData(d).slice(0, 5);

/* ---------- contas que entram sozinhas ---------- */
/* roda ao abrir o app e ao voltar para ele: lança o que venceu e põe em "conferir". Conferência com mais de 5 dias some sozinha */
export function rodarAuto() {
  const D = S.D, h = hojeISO(); if (!D.pronto) return 0;
  const parc = lancarParcelas(D, h);   // as parcelas que chegaram no dia
  const pagas = pagarSozinhas(D, h); if (pagas.length) toast(pagas.length === 1 ? `Fatura do ${pagas[0].c.nome} marcada como paga: está no débito automático.` : 'Faturas no débito automático marcadas como pagas.');
  const antes = D.conferir.length; D.conferir = D.conferir.filter(k => diasEntre(k.em, h) <= 5);
  const L = contasDevidas(D, h);
  L.forEach(({ c, mes, data, valor }) => {
    const g = { id: novoId(), data, valor, cat: catDe(c.cat, D.orcamento).id, desc: c.nome, origem: 'auto' };
    D.lancamentos.push(g); c.pagas[mes] = g.id; delete c.espera;
    D.conferir.push({ id: g.id, conta: c.id, mes, em: h });
  });
  if (L.length) D.lancamentos = D.lancamentos.sort((a, b) => a.data.localeCompare(b.data)).slice(-MAX_LANC);
  if (L.length || parc || pagas.length || antes !== D.conferir.length) salvar();
  return L.length + parc + pagas.length;
}
export function cartaoConferir() {
  const D = S.D, L = D.conferir.map(k => ({ k, g: D.lancamentos.find(l => l.id === k.id) })).filter(x => x.g);
  if (!L.length) return '';
  return `<section class="card conferir" aria-labelledby="hConf"><div class="conf-cab">${mascote('feliz', 40)}<div><h2 id="hConf">O Tino lançou sozinho</h2><p class="muted">Confira se caiu certinho.</p></div></div>
    <ul class="conf-lista">${L.map(({ g }) => `<li><div class="conf-txt"><strong>${esc(g.desc)}</strong><small>venceu ${dm(g.data)}</small></div><span class="m conf-v">${fmt(g.valor)}</span>
      <div class="conf-ac"><button type="button" class="btn btn-p" data-acao="auto-ok" data-id="${g.id}">${ic('ok', 16)}Certo</button><button type="button" class="btn btn-p" data-acao="auto-mudou" data-id="${g.id}">${ic('editar', 16)}Mudou o valor</button><button type="button" class="btn btn-p btn-fantasma" data-acao="auto-nao" data-id="${g.id}">Não caiu</button></div></li>`).join('')}</ul>
    ${L.length > 1 ? `<button type="button" class="link" data-acao="auto-tudo">${ic('ok', 16)}Está tudo certo</button>` : ''}</section>`;
}
const tirar = id => { S.D.conferir = S.D.conferir.filter(k => k.id !== id); };
export const autoOk = id => mudou(null, () => tirar(id));
export const autoTudo = () => mudou('Conferido. Até o mês que vem!', () => { S.D.conferir = []; });
export function autoMudou(id) { tirar(id); salvar(); app.editarLanc(id); }
export function autoNao(id) {
  const D = S.D, k = D.conferir.find(x => x.id === id); if (!k) return;
  const c = D.contas.find(x => x.id === k.conta);
  mudou(`Tudo bem: o Tino tenta de novo em 2 dias${c ? ` (${c.nome})` : ''}.`, () => {
    D.lancamentos = D.lancamentos.filter(l => l.id !== id); tirar(id);
    if (c) { delete c.pagas[k.mes]; c.espera = somaDias(hojeISO(), 2); }
  });
}
export function trocarAuto(id) {
  const c = S.D.contas.find(x => x.id === id); if (!c) return;
  mudou(c.auto ? `${c.nome}: o Tino só lembra, você marca quando pagar.` : `${c.nome}: entra sozinha no dia ${c.dia}.`, () => {
    if (c.auto) { delete c.auto; delete c.desde; } else { c.auto = true; c.desde = hojeISO(); }
  });
}

/* ---------- colar aviso do banco ---------- */
let ULT = { itens: [], ignorados: 0, secretos: 0 };
const EXEMPLO = 'Ex.: Compra de R$ 45,90 aprovada em PADARIA para o cartão final 1234';
export function abrirColar(txt = '') {
  const pode = !!navigator.clipboard?.readText;
  abrirDialogo('Colar aviso do banco', 'Copie a notificação ou o SMS da compra e cole aqui. Pode colar vários de uma vez.', `<form data-form="colar" novalidate>
    <div class="campo"><label for="cl-txt">Avisos</label><textarea id="cl-txt" rows="5" maxlength="8000" placeholder="${EXEMPLO}" autocomplete="off"></textarea></div>
    ${pode ? `<button type="button" class="btn btn-p" data-acao="colar-area">${ic('copiar', 16)}Colar o que copiei</button>` : ''}
    <div id="clLista" class="cl-lista" aria-live="polite"></div>
    <div class="dlg-rodape"><button type="submit" class="btn btn-primario">${ic('ok', 18)}Anotar</button></div></form>`);
  const c = $('#cl-txt'); if (txt && c) { c.value = txt; mexeuColar(); }
}
export async function colarArea() {
  try { const t = await navigator.clipboard.readText(), c = $('#cl-txt'); if (!c) return; c.value = (c.value ? c.value + '\n\n' : '') + t; mexeuColar(); }
  catch { toast('O navegador não deixou ler o que você copiou. Segure no campo e escolha Colar.', 'erro'); }
}
export function mexeuColar() {
  const D = S.D, el = $('#clLista'); if (!el) return;
  const r = lerAvisos($('#cl-txt').value, hojeISO(), D.orcamento, D.regrasGasto);
  ULT = { ...r, itens: avisosNovos(r.itens, D.lancamentos).map(x => ({ ...x, paga: quemPagou(D.racha, x), ...(x.tipo === 'entrou' && (D.entradas || []).some(e => Math.abs(e.valor - x.valor) < .005 && Math.abs(diasEntre(e.data, x.data)) <= 1) ? { repetido: true } : {}) })) };
  const linha = (x, i) => x.tipo === 'gasto'
    ? `<li class="${x.repetido ? 'cl-rep' : ''}"><label class="caixa-check"><input type="checkbox" name="cl" value="${i}" ${x.repetido ? '' : 'checked'}><span><strong>${esc(x.desc)}</strong><small>${esc(catDe(x.cat, D.orcamento).nome)} · ${dm(x.data)}${x.repetido ? ' · já estava no Tino' : ''}</small></span><span class="m">${fmt(x.valor)}</span></label></li>`
    : x.paga ? `<li class="cl-entrou"><label class="caixa-check"><input type="checkbox" name="clp" value="${i}" checked><span><strong>${esc(x.paga.pessoa)} pagou ${fmt(x.paga.valor)}</strong><small>Pix que entrou: marcar como pago em Amigos</small></span></label></li>`
    : `<li class="cl-entrou ${x.repetido ? 'cl-rep' : ''}"><label class="caixa-check"><input type="checkbox" name="cle" value="${i}" ${x.repetido ? '' : 'checked'}><span><strong>Entrou ${fmt(x.valor)}${x.pessoa ? ` de ${esc(x.pessoa)}` : ''}</strong><small>${x.repetido ? 'já estava no Tino' : 'Soma no saldo da conta. Não é gasto.'}</small></span></label></li>`;
  const notas = [ULT.secretos ? `${ic('cadeado', 16)}${plural(ULT.secretos, 'aviso com código ou senha foi descartado', 'avisos com código ou senha foram descartados')} e não ficou guardado.` : '',
    ULT.ignorados ? `${ic('info', 16)}${plural(ULT.ignorados, 'aviso não é compra', 'avisos não são compra')} (recusada, estorno ou fatura).` : ''].filter(Boolean);
  el.innerHTML = ULT.itens.length || notas.length ? `${ULT.itens.length ? `<ul>${ULT.itens.map(linha).join('')}</ul>` : '<p class="muted">Não achei nenhum valor com R$ no texto.</p>'}${notas.map(n => `<p class="cl-nota">${n}</p>`).join('')}` : '';
}
function salvarColar(f) {
  const D = S.D, G = $$('input[name=cl]:checked', f).map(i => ULT.itens[+i.value]).filter(Boolean), PI = $$('input[name=clp]:checked', f).map(i => ULT.itens[+i.value]).filter(x => x?.paga), P = PI.map(x => x.paga), E = [...PI, ...$$('input[name=cle]:checked', f).map(i => ULT.itens[+i.value]).filter(Boolean)];
  if (!G.length && !E.length) return toast(ULT.itens.length ? 'Marque o que quer anotar.' : 'Cole um aviso com o valor em R$.', 'erro');
  const h = hojeISO();
  mudou([G.length ? plural(G.length, 'gasto anotado', 'gastos anotados') : '', E.length ? `${fmt(E.reduce((s, x) => s + x.valor, 0))} que entrou` : '', P.length ? plural(P.length, 'pagamento marcado', 'pagamentos marcados') : ''].filter(Boolean).join(', ') + '.', () => {
    G.forEach(x => D.lancamentos.push({ id: novoId(), data: x.data, valor: x.valor, cat: x.cat, desc: x.desc, origem: 'aviso' }));
    D.lancamentos = D.lancamentos.sort((a, b) => a.data.localeCompare(b.data)).slice(-MAX_LANC);
    P.forEach(p => D.racha.forEach(r => { if (p.ids.includes(r.id)) baixar(r, Math.min(r.valor, p.ids.length > 1 ? r.valor : p.valor), h); }));
    /* o Pix que entrou soma no saldo da conta (não é renda: é dinheiro de alguém) */
    E.forEach(x => { D.entradas = [...(D.entradas || []), { id: novoId(), data: x.data, valor: x.valor, desc: String(x.desc || 'Pix recebido').slice(0, 60), ...(x.pessoa ? { tipo: 'pessoa' } : {}) }]; });
    D.entradas = (D.entradas || []).sort((a, b) => a.data.localeCompare(b.data)).slice(-3000);
  });
}

/* ---------- agenda ---------- */
export function baixarAgenda() {
  const D = S.D, h = hojeISO(), n = itensAgenda(D, h).length;
  if (!n) return toast('Ainda não há contas, cobranças nem dia de guardar para pôr na agenda.', 'erro');
  const blob = new Blob([agenda(D, h)], { type: 'text/calendar;charset=utf-8' }), nome = 'tino-lembretes.ics', arq = new File([blob], nome, { type: 'text/calendar' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [arq] })) { navigator.share({ files: [arq], title: 'Lembretes do Tino' }).catch(() => {}); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast(`${plural(n, 'lembrete pronto', 'lembretes prontos')}. Abra o arquivo para pôr na agenda.`);
}

/* ---------- a tela ---------- */
const base = () => location.href.split('#')[0];
export const linkAtalho = () => `${base()}#colar?t=`;
export function copiarAtalho() {
  const t = `${linkAtalho()}Compra R$ `;
  navigator.clipboard?.writeText(t).then(() => toast('Link copiado. Cole no app Atalhos.'), () => toast(t));
}
export function vAuto() {
  const D = S.D, h = hojeISO(), nA = itensAgenda(D, h).length, ios = /iphone|ipad|ipod/i.test(navigator.userAgent), inst = matchMedia('(display-mode: standalone)').matches;
  const conta = c => `<li><div><strong>${esc(c.nome)}</strong><small>${fmt0(c.valor)} · todo dia ${c.dia}</small></div><button type="button" class="chip${c.auto ? ' on' : ''}" aria-pressed="${!!c.auto}" data-acao="conta-auto" data-id="${c.id}"><span class="sr-only">${esc(c.nome)}: </span>${c.auto ? `${ic('ok', 16)}Sozinha` : 'Só lembrar'}</button></li>`;
  const passo = (n, t) => `<li><b>${n}</b><span>${t}</span></li>`;
  return `${topo('Atalho e mensagens', 'E tudo o que o Tino faz sozinho por você', `<button type="button" class="btn" data-ir="mais">${ic('voltar', 18)}Voltar</button>`)}<div class="tela-pilha entrar">
    ${secaoAtalho(ios)}
    ${secaoBot()}
    <section class="card au" aria-labelledby="hAu1"><div class="au-cab"><span class="acao-ic t-coral">${ic('calendario', 22)}</span><div><h2 id="hAu1">Contas que entram sozinhas</h2><p class="muted">No dia do vencimento, o Tino lança o gasto e pergunta na tela Hoje se caiu certo.</p></div></div>
      ${D.contas.some(c => !c.uma) ? `<ul class="au-contas">${D.contas.filter(c => !c.uma).map(conta).join('')}</ul>` : `<p class="muted">Você ainda não cadastrou contas fixas.</p><button type="button" class="btn" data-ir="contas">${ic('mais', 18)}Cadastrar contas</button>`}</section>
    <section class="card au" aria-labelledby="hAu2"><div class="au-cab"><span class="acao-ic t-azul">${ic('conversa', 22)}</span><div><h2 id="hAu2">Avisos do banco</h2><p class="muted">A compra entra no Tino quando o aviso do banco chega no celular. Você configura uma vez e não anota mais.</p></div></div>
      ${avisoSozinho()}
      <button type="button" class="btn" data-acao="colar">${ic('copiar', 18)}Colar um aviso à mão</button></section>
    <section class="card au" aria-labelledby="hAu3"><div class="au-cab"><span class="acao-ic t-roxo">${ic('celular', 22)}</span><div><h2 id="hAu3">O Tino no celular</h2><p class="muted">${inst ? 'O Tino já está instalado. Segure o ícone para abrir direto em Anotar gasto.' : 'Com o Tino na tela de início, ele abre como um app e funciona até sem internet.'}</p></div></div>
      ${inst ? '' : app.instalar ? `<button type="button" class="btn btn-primario" data-acao="instalar">${ic('baixar', 18)}Instalar o Tino</button>` : `<ol class="au-passos">${ios ? passo(1, 'Abra o Tino no <b>Safari</b>.') + passo(2, 'Toque em <b>Compartilhar</b> (o quadrado com a seta).') + passo(3, 'Escolha <b>Adicionar à Tela de Início</b>.') : passo(1, 'Abra o Tino no <b>Chrome</b>.') + passo(2, 'Toque nos <b>três pontinhos</b>, no alto.') + passo(3, 'Escolha <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.')}</ol>`}</section>
    <section class="card au" aria-labelledby="hAu4"><div class="au-cab"><span class="acao-ic t-menta">${ic('sino', 22)}</span><div><h2 id="hAu4">Lembretes na agenda</h2><p class="muted">A agenda do celular avisa na véspera, mesmo com o Tino fechado: contas, dia de guardar e cobranças dos amigos.</p></div></div>
      <button type="button" class="btn btn-primario" data-acao="agenda-baixar" ${nA ? '' : 'aria-disabled="true"'}>${ic('baixar', 18)}${nA ? `Pôr ${plural(nA, 'lembrete', 'lembretes')} na agenda` : 'Nada para pôr na agenda ainda'}</button>
      <p class="muted au-obs">${ic('info', 16)}<span>${ios ? 'No iPhone, abra o arquivo e toque em <b>Adicionar tudo</b>.' : 'No celular, abra o arquivo com o app de agenda. No Google Agenda pelo computador: Configurações, Importar.'} Mudou alguma conta? Baixe de novo.</span></p></section>
  </div>`;
}

/* ---------- o convite na tela Hoje: o atalho e o Telegram logo de cara ----------
   Some sozinho quando os dois estão em uso; "Agora não" esconde por 30 dias. O atalho só aparece no iPhone, onde funciona. */
export function cartaoConectar(h) {
  const D = S.D; if (D.exemplo || (D.sugestoes?.conectar || '') >= h) return '';
  if (NUVEM === undefined) BOT.nuvem().then(n => { NUVEM = n; if (n && document.querySelector('.hoje')) app.redesenhar(); });
  if (!NUVEM) return '';
  const at = AT.estadoAtalho(), b = BOT.estadoBot(), L = [];
  const linha = (alvo, icone, cor, t, bt) => `<li><button type="button" class="con-op t-${cor}" data-acao="conectar" data-v="${alvo}"><span class="lemb-ic">${ic(icone, 20)}</span><span class="con-t"><strong>${t}</strong><span class="con-b">${bt}${ic('seta', 14)}</span></span></button></li>`;
  /* com a chave criada mas nenhum gasto vindo dele, provavelmente falta instalar no iPhone */
  if (CONFIG.linkAtalho && /iphone|ipad|ipod/i.test(navigator.userAgent) && !(at.chave && D.lancamentos.some(l => l.origem === 'atalho'))) L.push(linha('hAuAt', 'raio', 'roxo', 'Atalho no iPhone', at.chave ? 'Terminar' : 'Ligar'));
  if (!b.ligado) L.push(linha('hAu0', 'enviar', 'azul', BOT.canal(NUVEM), b.pedido ? 'Terminar' : 'Ligar'));
  if (!L.length) return '';
  return `<section class="card conectar" aria-labelledby="hCon"><div class="con-cab"><h2 id="hCon">Anote sem abrir o Tino</h2><button type="button" class="link" data-acao="conectar-nao">Agora não</button></div><ul class="con-lista">${L.join('')}</ul></section>`;
}
export function conectar(alvo) {
  app.irPara('auto');
  const t = document.getElementById(alvo); if (!t) return;
  t.tabIndex = -1; t.focus({ preventScroll: true }); t.closest('.card').scrollIntoView({ block: 'start' });
}
export const conectarDepois = () => mudou('Combinado. Fica em Mais › Atalho e mensagens.', () => { S.D.sugestoes = { ...S.D.sugestoes, conectar: somaDias(hojeISO(), 30) }; });

export const ENVIOS = { colar: salvarColar };

/* ---------- o Tino no WhatsApp (ou no Telegram, enquanto o número do WhatsApp não existe) ---------- */
let NUVEM, ESPERA = false;
const naTela = () => !!document.getElementById('hAu0');
/* o total guardado e a reserva, para o bot saber como anda tudo */
const guardado = () => { const { total, reserva, alvoReserva } = tenho(); return { total, reserva, alvoReserva }; };
/* onde está ligado agora; quem ainda não ligou vê o canal novo */
const CANAL = () => { const b = BOT.estadoBot(); return b.ligado ? b.canal || 'Telegram' : BOT.canal(NUVEM); };
function secaoBot() {
  if (NUVEM === undefined) BOT.nuvem().then(n => { NUVEM = n; if (n && naTela()) app.redesenhar(); });
  const b = BOT.estadoBot(), cn = CANAL(), zap = cn === 'WhatsApp', cab = st => `<div class="au-cab"><span class="acao-ic t-azul">${ic('enviar', 22)}</span><div><h2 id="hAu0">O Tino no ${cn}</h2>${st}<p class="muted">Anote mandando mensagem, áudio ou a foto do comprovante. Pergunte do seu jeito, até "como estou?", e receba ${zap ? 'o resumo da semana' : 'as contas do dia às 9h'}.</p><p class="muted">Faz parte do Pro. Durante os testes está liberado.</p></div></div>`;
  const abre = `<section class="card au au-bot" aria-labelledby="hAu0">`;
  if (!NUVEM) return `${abre}${cab('<span class="au-tag">Em breve</span>')}</section>`;
  if (b.ligado) return `${abre}${cab(`<span class="au-tag on">${ic('ok', 14)}Ligado</span>`)}
      <p class="au-ex muted"><span>Experimente mandar: <b>um áudio</b> · <b>a foto de uma notinha</b> · <b>quanto gastei com ifood esse mês?</b> · <b>18 no lanche e 30 de uber</b> · <b>uber 18,90</b> · <b>paguei a luz</b> · <b>guardei 50</b> · <b>120 da pizza dividido com Bia e Leo</b> · <b>o que eu corto para sobrar 200?</b> · <b>o código, a foto ou o PDF de um boleto</b> · <b>recebi pix 50</b> · <b>quanto tenho na conta?</b> · <b>posso comprar 120</b> · <b>como estou?</b>. ${zap ? 'Mande "ajuda" para ver as perguntas prontas.' : 'Os botões do Telegram trazem as perguntas prontas.'}</span></p>
      <div class="au-botoes"><a class="btn btn-primario" href="${esc(zap ? BOT.abrirBot(NUVEM) : `https://t.me/${NUVEM.bot}`)}" target="_blank" rel="noopener">${ic('externo', 18)}Abrir o ${cn}</a>
      ${!zap && NUVEM.zap ? `<button type="button" class="btn" data-acao="tg-desligar">Mudar para o WhatsApp</button>` : ''}
      <button type="button" class="btn" data-acao="tg-sync">${ic('atualizar', 18)}Buscar agora</button>
      <button type="button" class="btn btn-fantasma" data-acao="tg-desligar">Desligar</button></div>
      <p class="muted au-obs">${ic('cadeado', 16)}O bot só recebe o necessário para responder: limites, contas, cartões, desejos, o total por categoria e os gastos dos últimos dois meses. ${zap ? 'Para responder "como estou?", vão também o total guardado, a reserva, as dívidas e quem te deve. Cada investimento e a sua chave Pix ficam só aqui.' : 'Investimentos e amigos ficam só aqui.'}</p></section>`;
  const link = BOT.prepararLigar(NUVEM), esperando = ESPERA || b.pedido;
  return `${abre}${cab('')}
      ${esperando ? `<p class="au-ex">${ic('info', 16)}<span>${zap ? 'No WhatsApp, toque em <b>enviar</b>: a mensagem já vai pronta. Depois volte aqui.' : 'No Telegram, toque em <b>Começar</b>. Depois volte aqui.'}</span></p>` : ''}
      <div class="au-botoes"><a class="btn btn-primario" href="${link}" target="_blank" rel="noopener" data-acao="tg-ligar">${ic('enviar', 18)}${esperando ? `Abrir o ${cn} de novo` : `Ligar no ${cn}`}</a>
      ${esperando ? `<button type="button" class="btn" data-acao="tg-sync">${ic('ok', 18)}${zap ? 'Já enviei' : 'Já toquei em Começar'}</button>` : ''}</div>
      <p class="muted au-obs">${ic('cadeado', 16)}Sem senha e sem cadastro: um toque liga este app à sua conversa. ${zap ? 'O Tino passa a ver o número do seu WhatsApp.' : 'Precisa ter o Telegram instalado.'}</p></section>`;
}
/* logo que a caixa chega: um limite novo também acerta o plano, e tudo é salvo antes de o bot esquecer */
const guardarCaixa = m => { if (m.limites && m.mudancas) orcamentoMudou(m.limites); salvar(); };
function juntar(r) {
  if (!r) return;
  if (r.mudancas && !r.novos && !r.apagados) return toast(`${plural(r.mudancas, 'mudança chegou', 'mudanças chegaram')} do ${CANAL()}.`, 'ok');
  const tg = (r.novos || 0) - (r.atalho || 0);
  if (r.novos || r.apagados) { salvar(); toast(r.avisos && r.avisos === r.novos ? `${plural(r.avisos, 'aviso do banco entrou sozinho', 'avisos do banco entraram sozinhos')}.` : tg > 0 ? `${plural(r.novos, 'gasto chegou', 'gastos chegaram')} do ${CANAL()}${r.atalho ? ' e do atalho' : ''}.` : r.atalho ? `${plural(r.atalho, 'gasto chegou', 'gastos chegaram')} pelo atalho.` : `Gasto desfeito no ${CANAL()}.`, 'ok'); }
}

/* ---------- o atalho do iPhone (Central de Controle) ---------- */
let AT_OCUPADO = false;
/* modo de teste (Pedro montando o atalho antes do link do iCloud existir): abrir com ?atalho=teste */
function modoTesteAtalho() {
  try { if (/[?&]atalho=teste/.test(location.search)) localStorage.setItem('tino-app:atalho-teste', 'sim'); return localStorage.getItem('tino-app:atalho-teste') === 'sim'; } catch { return false; }
}
function secaoAtalho(ios) {
  if (NUVEM === undefined) BOT.nuvem().then(n => { NUVEM = n; if (n && naTelaAtalho()) app.redesenhar(); });
  const at = AT.estadoAtalho(), passo = (n, t) => `<li><b>${n}</b><span>${t}</span></li>`;
  const cab = st => `<div class="au-cab"><span class="acao-ic t-roxo">${ic('raio', 22)}</span><div><h2 id="hAuAt">Anotar pela Central de Controle</h2>${st}<p class="muted">Gastou? Abra a Central de Controle do iPhone, toque no Tino, digite o valor e escolha a categoria. Sem abrir o app.</p></div></div>`;
  const abre = `<section class="card au au-atalho" aria-labelledby="hAuAt">`;
  const teste = !CONFIG.linkAtalho && modoTesteAtalho();
  if (!NUVEM || (!CONFIG.linkAtalho && !teste)) return `${abre}${cab('<span class="au-tag">Em breve</span>')}</section>`;
  if (!ios && (!at.chave || /android/i.test(navigator.userAgent))) return `${abre}${cab('')}<p class="muted au-obs">${ic('info', 16)}<span>Funciona no iPhone (app Atalhos). Abra o Tino no iPhone para ligar. No Android, segure o ícone do Tino e toque em <b>Anotar gasto</b>.</span></p></section>`;
  if (!at.chave) return `${abre}${cab('')}
      <div class="au-botoes"><button type="button" class="btn btn-primario" data-acao="at-ligar" ${AT_OCUPADO ? 'disabled aria-busy="true"' : ''}>${ic('raio', 18)}${AT_OCUPADO ? 'Ligando…' : 'Ligar o atalho'}</button></div>
      <p class="muted au-obs">${ic('cadeado', 16)}Sem bot e sem cadastro. Na nuvem ficam só os nomes das suas categorias e o gasto até o Tino abrir e buscar.</p></section>`;
  return `${abre}${cab(`<span class="au-tag on">${ic('ok', 14)}Ligado</span>`)}
      <ol class="au-passos">${passo(1, 'Toque em <b>Instalar atalho</b>. A sua chave já vai copiada.')}${passo(2, 'No app Atalhos, quando ele pedir, <b>cole a chave</b> e toque em <b>Adicionar atalho</b>.')}${passo(3, 'Abra a <b>Central de Controle</b> (deslize do canto de cima à direita), toque em <b>+</b>, <b>Adicionar um controle</b>, procure <b>Atalhos</b> e escolha <b>Anotar no Tino</b>.')}</ol>
      ${teste ? `<p class="muted au-obs">${ic('info', 16)}<span>Modo de teste: copie a chave e cole no atalho que você montou.</span></p>` : ''}
      <div class="au-botoes">${teste ? '' : `<button type="button" class="btn btn-primario" data-acao="at-instalar">${ic('baixar', 18)}Instalar atalho</button>`}
      <button type="button" class="btn" data-acao="at-copiar">${ic('copiar', 18)}Copiar a chave</button>
      <button type="button" class="btn" data-acao="at-sync">${ic('atualizar', 18)}Buscar agora</button></div>
      <details class="au-det"><summary>${ic('celular', 16)}Também no Botão de Ação e na Tela Bloqueada</summary>
        <ol class="au-passos">${passo(1, '<b>Botão de Ação</b> (iPhone 15 Pro ou mais novo): Ajustes, Botão de Ação, Atalho, escolha <b>Anotar no Tino</b>.')}${passo(2, '<b>Tela Bloqueada</b>: segure a tela bloqueada, Personalizar, toque num dos botões de baixo, procure <b>Atalhos</b> e escolha <b>Anotar no Tino</b>.')}</ol></details>
      <p class="muted au-obs">${ic('cadeado', 16)}A chave do atalho só anota gastos: não lê nada do seu Tino. Os gastos esperam na nuvem até 30 dias, até o app abrir. Alguém viu a sua chave? Troque.</p>
      <div class="au-botoes"><button type="button" class="btn btn-fantasma" data-acao="at-trocar" ${AT_OCUPADO ? 'disabled' : ''}>Trocar a chave</button>
      <button type="button" class="btn btn-fantasma" data-acao="at-desligar">Desligar</button></div></section>`;
}
/* o aviso do banco entra sozinho: um link com a chave que só anota, chamado pelo próprio celular */
function avisoSozinho() {
  if (!NUVEM) return ''; const at = AT.estadoAtalho(), ios = /iphone|ipad|ipod/i.test(navigator.userAgent), and = /android/i.test(navigator.userAgent), passo = (n, t) => `<li><b>${n}</b><span>${t}</span></li>`;
  const bot = BOT.estadoBot().ligado;
  if (!at.chave && !ios && !and && !bot) return `<p class="muted au-obs">${ic('info', 16)}Para deixar no automático, abra o Tino no celular em que chegam os avisos.</p>`;
  if (!at.chave) return `<div class="au-botoes"><button type="button" class="btn btn-primario" data-acao="av-ligar" ${AT_OCUPADO ? 'disabled aria-busy="true"' : ''}>${ic('raio', 18)}${AT_OCUPADO ? 'Ligando…' : 'Deixar no automático'}</button></div><p class="muted au-obs">${ic('cadeado', 16)}O aviso é lido e descartado na hora. Ficam só o valor, o lugar e o dia, até o Tino buscar. Mensagem com código ou senha é descartada.</p>`;
  const deu = S.D.lancamentos.some(l => l.origem === 'aviso' && /^av/.test(l.id));
  const gi = `<ol class="au-passos">${passo(1, 'No app <b>Atalhos</b>, abra <b>Automação</b>, toque em <b>+</b> e escolha <b>Transação</b>. Marque os seus cartões e <b>Executar Imediatamente</b>.')}${passo(2, 'Crie um atalho em branco, procure a ação <b>Obter Conteúdo de URL</b> e cole o link no campo da URL.')}${passo(3, 'Abra as opções da ação. Em <b>Método</b>, escolha <b>POST</b>. Em <b>Corpo</b>, <b>JSON</b>.')}${passo(4, 'Adicione três campos de texto: <b>valor</b>, <b>lugar</b> e <b>cartao</b>. Em cada um, escolha <b>Entrada do Atalho</b> e depois <b>Valor</b>, <b>Comerciante</b> e <b>Cartão ou Passe</b>.')}</ol>
    <p class="muted">O banco manda SMS? Crie outra automação, de <b>Mensagem</b>, que contenha <b>R$</b>. Use a mesma ação e o mesmo link, com um campo só: <b>texto</b>, com a <b>Mensagem</b>.</p><p class="muted au-obs">${ic('info', 16)}O iPhone não deixa ler a notificação de outros apps. Por isso, compra pela internet só entra por SMS, foto ou extrato.</p>`;
  const ga = `<ol class="au-passos">${passo(1, 'Instale o <b>MacroDroid</b> na Play Store e crie uma macro.')}${passo(2, 'No gatilho, escolha <b>Notificação recebida</b> e marque <b>só os apps dos seus bancos</b>.')}${passo(3, 'Na ação, escolha <b>Requisição HTTP</b>, método <b>POST</b>, e cole o link.')}${passo(4, 'No corpo da requisição, use o botão de variáveis para pôr o <b>título</b> e o <b>texto da notificação</b>. Salve e ligue a macro.')}</ol>`;
  /* fechou o banco: vale para qualquer banco, uma automação só */
  const fechou = `<details class="au-det"><summary>${ic('sino', 16)}Me perguntar quando eu fechar o banco</summary>
      <p class="muted">Você faz um Pix, fecha o app do banco e o Tino pergunta na hora o que foi. É só responder pela notificação.</p>
      ${bot ? '' : `<p class="muted au-obs">${ic('info', 16)}Precisa do bot ligado neste aparelho, na parte de cima desta tela.</p>`}
      <div class="au-botoes"><button type="button" class="btn" data-acao="av-fechou">${ic('copiar', 18)}Copiar o link da pergunta</button></div>
      ${and ? '' : `<p class="rotulo">No iPhone</p><ol class="au-passos">${passo(1, 'No app <b>Atalhos</b>, abra <b>Automação</b>, toque em <b>+</b> e escolha <b>App</b>.')}${passo(2, 'Marque os seus bancos, por exemplo o <b>Nubank</b>. Deixe só <b>É Fechado</b> e escolha <b>Executar Imediatamente</b>.')}${passo(3, 'Crie um atalho em branco, procure <b>Obter Conteúdo de URL</b> e cole o link no campo da URL. Mais nada.')}</ol>`}
      ${ios ? '' : `<p class="rotulo">No Android</p><ol class="au-passos">${passo(1, 'No <b>MacroDroid</b>, crie uma macro com o gatilho <b>Aplicativo aberto/fechado</b>, opção <b>fechado</b>, e marque os seus bancos.')}${passo(2, 'Na ação, escolha <b>Requisição HTTP</b>, método <b>GET</b>, e cole o link.')}</ol>`}</details>`;
  return `<p>${deu ? `<span class="au-tag on">${ic('ok', 14)}Funcionando</span>` : `<span class="au-tag">Falta configurar o celular</span>`}</p>
      <div class="au-botoes"><button type="button" class="btn btn-primario" data-acao="av-link">${ic('copiar', 18)}Copiar o meu link</button></div>
      ${and ? '' : `<details class="au-det" ${ios && !deu ? 'open' : ''}><summary>${ic('celular', 16)}Configurar no iPhone</summary>${gi}</details>`}
      ${ios ? '' : `<details class="au-det" ${and && !deu ? 'open' : ''}><summary>${ic('celular', 16)}Configurar no Android</summary>${ga}</details>`}
      ${fechou}
      <p class="muted au-obs">${ic('cadeado', 16)}<span>O link é só seu e só consegue anotar. ${and ? 'Alguém viu? <button type="button" class="link" data-acao="at-trocar">Troque a chave</button> ou <button type="button" class="link" data-acao="at-desligar">desligue</button>.' : 'Alguém viu? Troque a chave na parte do atalho.'}</span></p>`;
}
export function avLink(fechou = false) {
  const t = fechou ? AT.linkFechou(NUVEM) : AT.linkAviso(NUVEM); if (!t) return;
  navigator.clipboard?.writeText(t).then(() => toast('Link copiado. Cole na automação do celular.', 'ok'), () => toast('O navegador não deixou copiar. Toque de novo.', 'erro'));
}
const naTelaAtalho = () => !!document.getElementById('hAuAt');
export async function atLigar(troca = false) {
  AT_OCUPADO = true; app.redesenhar();
  try { await AT.ligarAtalho(S.D); toast(troca ? 'Chave trocada. A antiga parou de funcionar: refaça o atalho e o link dos avisos.' : 'Ligado. Falta só configurar no celular.', 'ok'); }
  catch { toast('Não consegui falar com a nuvem. Confira a internet e tente de novo.', 'erro'); }
  AT_OCUPADO = false; if (naTelaAtalho()) app.redesenhar();
}
/* copiar e abrir no mesmo toque (o iPhone só deixa copiar logo depois do toque) */
export function atInstalar() {
  const at = AT.estadoAtalho(); if (!at.chave || !CONFIG.linkAtalho) return;
  navigator.clipboard?.writeText(at.chave).catch(() => {});
  location.href = CONFIG.linkAtalho;
}
export function atCopiar() {
  const at = AT.estadoAtalho(); if (!at.chave) return;
  navigator.clipboard?.writeText(at.chave).then(() => toast('Chave copiada. Cole no app Atalhos.', 'ok'), () => toast(at.chave));
}
export async function atSync(manual = true) {
  try {
    await AT.atualizarCats(S.D).catch(() => {});
    const r = await AT.puxarAtalho(S.D);
    if (r?.novos) { juntar({ novos: r.novos, atalho: r.novos - (r.avisos || 0), avisos: r.avisos }); app.redesenhar(); }
    else if (manual) toast('Nada novo do atalho por enquanto.');
    return r;
  } catch { if (manual) toast('Não consegui falar com a nuvem. Confira a internet e tente de novo.', 'erro'); return null; }
}
export async function atDesligar() {
  try { await AT.desligarAtalho(); } catch { /* o app esquece a chave mesmo sem internet */ }
  toast('O atalho foi desligado. Ele para de anotar.'); app.redesenhar();
}
export function tgLigar() {
  ESPERA = true;
  BOT.ligar(S.D, hojeISO(), guardado(), guardarCaixa).then(r => { juntar(r); if (naTela()) app.redesenhar(); })
    .catch(() => toast('Não consegui falar com o bot. Confira a internet e tente de novo.', 'erro'));
  setTimeout(() => naTela() && app.redesenhar(), 400);
}
export async function tgSync(manual = true) {
  try {
    const r = await BOT.sincronizar(S.D, hojeISO(), guardado(), guardarCaixa);
    juntar(r); if (r?.dividas) { dividasMudaram(); salvar(); }
    if (manual) { if (r?.ligado) { ESPERA = false; toast(r.novos || r.apagados || r.mudancas ? 'Tudo em dia.' : 'Ligado e em dia.', 'ok'); } else toast(CANAL() === 'WhatsApp' ? 'Ainda não ligou. No WhatsApp, envie a mensagem que já vai pronta e tente de novo.' : 'Ainda não ligou. No Telegram, toque em Começar e tente de novo.'); }
    if (manual || r?.novos || r?.apagados || r?.mudancas) app.redesenhar();
    return r;
  } catch { if (manual) toast('Não consegui falar com o bot. Confira a internet e tente de novo.', 'erro'); return null; }
}
export async function tgDesligar() {
  const cn = CANAL(); try { await BOT.desligar(); } catch { /* o app esquece a chave mesmo sem internet */ }
  ESPERA = false; toast(`O ${cn} foi desligado deste app.`); app.redesenhar();
}
