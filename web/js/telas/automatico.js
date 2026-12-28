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
const ehIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent), ehAnd = () => /android/i.test(navigator.userAgent);
const passo = (n, t) => `<li><b>${n}</b><span>${t}</span></li>`;
/* cada parte: um ícone, uma frase, um botão e o vídeo. O passo a passo escrito fica fechado, para quem prefere ler */
const cabAu = (id, icone, cor, t, x, st = '') => `<div class="au-cab"><span class="acao-ic t-${cor}">${ic(icone, 22)}</span><div><h2 id="${id}">${t}</h2>${st}<p class="muted">${x}</p></div></div>`;
const ligado = t => `<span class="au-tag on">${ic('ok', 14)}${t}</span>`, falta = t => `<span class="au-tag">${t}</span>`;
const verVideo = (v, t = 'Ver tutorial') => `<button type="button" class="btn au-ver" data-acao="au-video" data-v="${v}">${ic('play', 18)}${t}</button>`;
const ler = (passos, extra = '', t = 'Prefiro ler') => `<details class="au-det"><summary>${ic('livro', 16)}${t}</summary><ol class="au-passos">${passos.map((x, i) => passo(i + 1, x)).join('')}</ol>${extra}</details>`;
const priv = t => `<details class="au-det au-priv"><summary>${ic('cadeado', 16)}Privacidade</summary><p class="muted">${t}</p></details>`;
/* no computador não dá para saber qual é o celular: mostra os dois */
const videosDe = v => ehIos() ? verVideo(v + '-iphone') : ehAnd() ? verVideo(v + '-android') : verVideo(v + '-iphone', 'Tutorial iPhone') + verVideo(v + '-android', 'Tutorial Android');

export function vAuto() {
  const D = S.D, h = hojeISO(), nA = itensAgenda(D, h).length, ios = ehIos(), and = ehAnd(), inst = matchMedia('(display-mode: standalone)').matches;
  const conta = c => `<li><div><strong>${esc(c.nome)}</strong><small>${fmt0(c.valor)} · todo dia ${c.dia}</small></div><button type="button" class="chip${c.auto ? ' on' : ''}" aria-pressed="${!!c.auto}" data-acao="conta-auto" data-id="${c.id}"><span class="sr-only">${esc(c.nome)}: </span>${c.auto ? `${ic('ok', 16)}Sozinha` : 'Só lembrar'}</button></li>`;
  const pIos = ['Abra o Tino no <b>Safari</b>.', 'Toque em <b>Compartilhar</b> (o quadrado com a seta).', 'Escolha <b>Adicionar à Tela de Início</b>.'], pAnd = ['Abra o Tino no <b>Chrome</b>.', 'Toque nos <b>três pontinhos</b>, no alto.', 'Escolha <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.'];
  return `${topo('Atalho e mensagens', 'Configure uma vez, com vídeo, e o Tino anota por você', `<button type="button" class="btn" data-ir="mais">${ic('voltar', 18)}Voltar</button>`)}<div class="tela-pilha entrar">
    ${secaoBot()}
    ${secaoAtalho(ios)}
    ${secaoAvisos(ios, and)}
    ${secaoFechou(ios, and)}
    ${inst ? '' : `<section class="card au" aria-labelledby="hAu3">${cabAu('hAu3', 'celular', 'roxo', 'O Tino no celular', 'Na tela de início, ele abre como um app e funciona até sem internet.')}
      <div class="au-botoes">${app.instalar ? `<button type="button" class="btn btn-primario" data-acao="instalar">${ic('baixar', 18)}Instalar o Tino</button>` : ''}${videosDe('instalar')}</div>${app.instalar ? '' : ler(ios ? pIos : pAnd)}</section>`}
    <section class="card au" aria-labelledby="hAu1">${cabAu('hAu1', 'calendario', 'coral', 'Contas que entram sozinhas', 'No vencimento, o Tino lança o gasto e só pergunta se caiu certo.')}
      ${D.contas.some(c => !c.uma) ? `<ul class="au-contas">${D.contas.filter(c => !c.uma).map(conta).join('')}</ul>` : `<div class="au-botoes"><button type="button" class="btn" data-ir="contas">${ic('mais', 18)}Cadastrar contas</button></div>`}</section>
    <section class="card au" aria-labelledby="hAu4">${cabAu('hAu4', 'sino', 'menta', 'Lembretes na agenda', 'A agenda do celular avisa na véspera: contas, dia de guardar e cobranças.')}
      <div class="au-botoes"><button type="button" class="btn" data-acao="agenda-baixar" ${nA ? '' : 'aria-disabled="true"'}>${ic('baixar', 18)}${nA ? `Pôr ${plural(nA, 'lembrete', 'lembretes')} na agenda` : 'Nada para pôr na agenda ainda'}</button></div>
      <p class="muted au-obs">${ic('info', 16)}<span>${ios ? 'Abra o arquivo e toque em <b>Adicionar tudo</b>.' : and ? 'Abra o arquivo com o app de agenda.' : 'No Google Agenda pelo computador: Configurações, Importar.'} Mudou alguma conta? Baixe de novo.</span></p></section>
  </div>`;
}
/* ---------- o vídeo: abre por cima, com o botão de copiar junto, e no iPhone dá para deixar flutuando enquanto mexe no outro app ---------- */
const VIDEOS = { whatsapp: 'Ligar no WhatsApp', telegram: 'Ligar no Telegram', atalho: 'Central de Controle', 'aviso-iphone': 'Avisos do banco no iPhone', 'aviso-android': 'Avisos do banco no Android', 'fechou-iphone': 'Pergunta ao fechar o banco, no iPhone', 'fechou-android': 'Pergunta ao fechar o banco, no Android', 'instalar-iphone': 'O Tino no iPhone', 'instalar-android': 'O Tino no Android' };
export function auVideo(v) {
  if (!VIDEOS[v]) return; const at = AT.estadoAtalho(), copia = !at.chave ? '' : v.startsWith('aviso') ? ['av-link', 'Copiar o meu link'] : v.startsWith('fechou') ? ['av-fechou', 'Copiar o link da pergunta'] : v === 'atalho' ? ['at-copiar', 'Copiar a chave'] : '';
  abrirDialogo('Tutorial', VIDEOS[v], `<div class="au-player"><video id="auVid" src="./videos/${v}.mp4" poster="./videos/${v}.jpg" width="1080" height="1920" controls playsinline autoplay muted preload="metadata" aria-label="Tutorial sem som: ${VIDEOS[v]}. O mesmo passo a passo está escrito em Prefiro ler"></video><p class="muted au-erro" role="status" hidden>O vídeo não abriu. Confira a internet ou use "Prefiro ler".</p></div>
    <div class="au-botoes au-pe"><button type="button" class="btn btn-primario" id="auPip" data-acao="au-flutuar" hidden>${ic('celular', 18)}Ver por cima do outro app</button>${copia ? `<button type="button" class="btn" data-acao="${copia[0]}">${ic('copiar', 18)}${copia[1]}</button>` : ''}</div>
    <p class="muted pequeno">Sem som. Pause quando quiser. Os nomes podem mudar um pouco no seu celular.</p>`);
  const e = $('#auVid'), ver = () => { const b = $('#auPip'); if (b) b.hidden = !(document.pictureInPictureEnabled && e.requestPictureInPicture) && !e.webkitSupportsPresentationMode?.('picture-in-picture'); };
  e.addEventListener('loadedmetadata', ver); ver(); e.addEventListener('error', () => { $('.au-erro').hidden = false; });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { e.autoplay = false; e.pause(); } e.focus({ preventScroll: true });
}
export async function auFlutuar() {
  const e = $('#auVid'); if (!e) return;
  try { if (e.requestPictureInPicture) await e.requestPictureInPicture(); else e.webkitSetPresentationMode('picture-in-picture'); await e.play(); toast('Pronto. Abra o outro app: o vídeo vai junto.', 'ok'); }
  catch { toast('Este celular não deixou. Dá para pausar aqui e voltar depois.', 'erro'); }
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
export const conectarDepois = () => mudou('Combinado. Fica em Mais, em Anotar sem esforço.', () => { S.D.sugestoes = { ...S.D.sugestoes, conectar: somaDias(hojeISO(), 30) }; });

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
  const b = BOT.estadoBot(), cn = CANAL(), zap = cn === 'WhatsApp', cab = (st, x) => cabAu('hAu0', 'enviar', 'azul', `O Tino no ${cn}`, x, st), abre = `<section class="card au au-bot" aria-labelledby="hAu0">`;
  const oque = 'Mande mensagem, áudio ou foto e o Tino anota.';
  if (!NUVEM) return `${abre}${cab(falta('Em breve'), oque)}</section>`;
  if (b.ligado) return `${abre}${cab(ligado('Ligado'), oque)}
      <div class="au-botoes"><a class="btn btn-primario" href="${esc(zap ? BOT.abrirBot(NUVEM) : `https://t.me/${NUVEM.bot}`)}" target="_blank" rel="noopener">${ic('externo', 18)}Abrir o ${cn}</a>
      <button type="button" class="btn" data-acao="tg-sync">${ic('atualizar', 18)}Buscar agora</button></div>
      <details class="au-det"><summary>${ic('conversa', 16)}O que dá para mandar</summary><ul class="au-chips">${['um áudio', 'a foto da notinha', 'uber 18,90', '18 no lanche e 30 de uber', 'paguei a luz', 'guardei 50', '120 da pizza dividido com Bia e Leo', 'quanto gastei com ifood?', 'posso comprar 120', 'o que eu corto para sobrar 200?', 'um boleto', 'como estou?'].map(x => `<li>${x}</li>`).join('')}</ul></details>
      <details class="au-det"><summary>${ic('ajustes', 16)}Privacidade e desligar</summary><p class="muted">O bot só recebe o necessário para responder: limites, contas, cartões, desejos, o total por categoria e os gastos dos últimos dois meses. ${zap ? 'Para responder "como estou?", vão também o total guardado, a reserva, as dívidas e quem te deve. Cada investimento e a sua chave Pix ficam só aqui.' : 'Investimentos e amigos ficam só aqui.'}</p>
      <div class="au-botoes">${!zap && NUVEM.zap ? `<button type="button" class="btn" data-acao="tg-desligar">Mudar para o WhatsApp</button>` : ''}<button type="button" class="btn btn-fantasma" data-acao="tg-desligar">Desligar</button></div></details></section>`;
  const link = BOT.prepararLigar(NUVEM), esperando = ESPERA || b.pedido;
  return `${abre}${cab('', `${oque} Um toque liga, sem senha. Faz parte do Pro, liberado durante os testes.`)}
      ${esperando ? `<p class="au-ex">${ic('info', 16)}<span>${zap ? 'No WhatsApp, toque em <b>enviar</b>: a mensagem já vai pronta. Depois volte aqui.' : 'No Telegram, toque em <b>Começar</b>. Depois volte aqui.'}</span></p>` : ''}
      <div class="au-botoes"><a class="btn btn-primario" href="${link}" target="_blank" rel="noopener" data-acao="tg-ligar">${ic('enviar', 18)}${esperando ? `Abrir o ${cn} de novo` : `Ligar no ${cn}`}</a>
      ${esperando ? `<button type="button" class="btn" data-acao="tg-sync">${ic('ok', 18)}${zap ? 'Já enviei' : 'Já toquei em Começar'}</button>` : ''}${verVideo(zap ? 'whatsapp' : 'telegram')}</div>
      <p class="muted au-obs">${ic('info', 16)}${zap ? 'O Tino passa a ver o número do seu WhatsApp.' : 'Precisa ter o Telegram instalado.'}</p></section>`;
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
  const at = AT.estadoAtalho(), cab = st => cabAu('hAuAt', 'raio', 'roxo', 'Anotar pela Central de Controle', 'Gastou? Um toque, o valor e pronto. Sem abrir o app.', st);
  const abre = `<section class="card au au-atalho" aria-labelledby="hAuAt">`;
  const teste = !CONFIG.linkAtalho && modoTesteAtalho();
  if (!NUVEM || (!CONFIG.linkAtalho && !teste)) return `${abre}${cab(falta('Em breve'))}</section>`;
  if (!ios && (!at.chave || ehAnd())) return `${abre}${cab(falta('Só no iPhone'))}<p class="muted au-obs">${ic('info', 16)}<span>${ehAnd() ? 'No Android, segure o ícone do Tino e toque em <b>Anotar gasto</b>.' : 'Abra o Tino no iPhone para ligar. No Android, segure o ícone do Tino e toque em <b>Anotar gasto</b>.'}</span></p></section>`;
  if (!at.chave) return `${abre}${cab('')}
      <div class="au-botoes"><button type="button" class="btn btn-primario" data-acao="at-ligar" ${AT_OCUPADO ? 'disabled aria-busy="true"' : ''}>${ic('raio', 18)}${AT_OCUPADO ? 'Ligando…' : 'Ligar o atalho'}</button>${verVideo('atalho')}</div>
      ${priv('Sem bot e sem cadastro. Na nuvem ficam só os nomes das suas categorias e o gasto, até o Tino abrir e buscar.')}</section>`;
  const deu = S.D.lancamentos.some(l => l.origem === 'atalho');
  return `${abre}${cab(deu ? ligado('Funcionando') : falta('Falta instalar no iPhone'))}
      <div class="au-botoes">${teste ? '' : `<button type="button" class="btn btn-primario" data-acao="at-instalar">${ic('baixar', 18)}Instalar atalho</button>`}${verVideo('atalho')}
      ${deu ? `<button type="button" class="btn" data-acao="at-sync">${ic('atualizar', 18)}Buscar agora</button>` : ''}</div>
      ${teste ? `<p class="muted au-obs">${ic('info', 16)}<span>Modo de teste: copie a chave e cole no atalho que você montou.</span></p>` : ''}
      ${ler(['Toque em <b>Instalar atalho</b>. A sua chave já vai copiada.', 'No app Atalhos, quando ele pedir, <b>cole a chave</b> e toque em <b>Adicionar atalho</b>.', 'Abra a <b>Central de Controle</b> (deslize do canto de cima à direita), toque em <b>+</b>, <b>Adicionar um controle</b>, procure <b>Atalhos</b> e escolha <b>Anotar no Tino</b>.'],
    `<p class="rotulo">Também no Botão de Ação e na Tela Bloqueada</p><ol class="au-passos">${passo(1, '<b>Botão de Ação</b> (iPhone 15 Pro ou mais novo): Ajustes, Botão de Ação, Atalho, escolha <b>Anotar no Tino</b>.')}${passo(2, '<b>Tela Bloqueada</b>: segure a tela bloqueada, Personalizar, toque num dos botões de baixo, procure <b>Atalhos</b> e escolha <b>Anotar no Tino</b>.')}</ol>`)}
      ${daChave()}</section>`;
}
/* a chave que só anota é a mesma do atalho e dos links: um lugar só para copiar, trocar ou desligar */
const daChave = () => `<details class="au-det"><summary>${ic('cadeado', 16)}A sua chave e privacidade</summary><p class="muted">A chave só anota gastos: não lê nada do seu Tino. Os gastos esperam na nuvem até 30 dias, até o app abrir. Alguém viu a sua chave? Troque.</p>
      <div class="au-botoes"><button type="button" class="btn" data-acao="at-copiar">${ic('copiar', 18)}Copiar a chave</button><button type="button" class="btn btn-fantasma" data-acao="at-trocar" ${AT_OCUPADO ? 'disabled' : ''}>Trocar a chave</button><button type="button" class="btn btn-fantasma" data-acao="at-desligar">Desligar</button></div></details>`;
/* o aviso do banco entra sozinho: um link com a chave que só anota, chamado pelo próprio celular */
const botaoLigar = t => `<button type="button" class="btn btn-primario" data-acao="av-ligar" ${AT_OCUPADO ? 'disabled aria-busy="true"' : ''}>${ic('raio', 18)}${AT_OCUPADO ? 'Ligando…' : t}</button>`;
/* a automação do celular falha calada: aqui aparece se o aviso chegou e no que deu */
let SINAL, SINAL_EM = 0;
function buscarSinal() { if (Date.now() - SINAL_EM < 20e3) return; SINAL_EM = Date.now(); AT.ultimoSinal().then(s => { const mudou = JSON.stringify(s) !== JSON.stringify(SINAL); SINAL = s; if (mudou && document.getElementById('hAu2') && !document.querySelector('dialog[open]')) app.redesenhar(); }, () => {}); }
const NO_QUE_DEU = { ok: 'e entrou no Tino', repetido: 'e já estava anotado', valor: 'mas sem o valor da compra: confira o campo <b>valor</b>', vazio: 'mas vazio: confira os campos da automação', nada: 'e não era uma compra', cheio: 'mas a caixa estava cheia: abra o Tino mais vezes' };
function linhaSinal() {
  buscarSinal(); if (SINAL === undefined) return '';
  if (!SINAL) return `<p class="status-meta falta" role="status">${ic('aviso', 18)}<span>Nenhum aviso chegou do celular ainda.</span></p>`;
  const d = new Date(SINAL.em), h = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), dia = d.toDateString() === new Date().toDateString() ? 'hoje' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }), bem = ['ok', 'repetido', 'nada'].includes(SINAL.r);
  return `<p class="status-meta ${bem ? 'ok' : 'falta'}" role="status">${ic(bem ? 'ok' : 'aviso', 18)}<span>Último aviso do celular: ${dia}, ${h}, ${NO_QUE_DEU[SINAL.r] || 'recebido'}.</span></p>`;
}
const naoEntrou = `<details class="au-det"><summary>${ic('ajuda', 16)}Paguei e não entrou</summary><ul class="au-passos-l"><li>O iPhone só avisa quando você paga <b>aproximando o iPhone ou o Apple Watch</b>. Com o cartão de plástico ou pela internet, ele não avisa.</li><li>O cartão que você usou precisa estar marcado na automação, no app Atalhos.</li><li>Deixe <b>Executar Imediatamente</b>. Com <b>Perguntar Antes de Executar</b>, ela espera um toque seu.</li><li>Na hora da compra, o iPhone precisa estar com internet.</li></ul></details>`;
function secaoAvisos(ios, and) {
  const at = AT.estadoAtalho(), bot = BOT.estadoBot().ligado, deu = S.D.lancamentos.some(l => l.origem === 'aviso' && /^av/.test(l.id)), pode = ios || and || bot || at.chave;
  const cab = cabAu('hAu2', 'conversa', 'azul', 'Avisos do banco', 'Passou o cartão, entrou no Tino. Sem anotar nada.', !NUVEM || !at.chave ? '' : deu ? ligado('Funcionando') : falta('Falta configurar o celular'));
  const mao = `<button type="button" class="btn${at.chave || !pode ? '' : ' btn-fantasma'}" data-acao="colar">${ic('copiar', 18)}Colar um aviso à mão</button>`, abre = `<section class="card au" aria-labelledby="hAu2">${cab}`;
  if (!NUVEM) return `${abre}<div class="au-botoes">${mao}</div></section>`;
  if (!pode) return `${abre}<p class="muted au-obs">${ic('info', 16)}Para deixar no automático, abra o Tino no celular em que chegam os avisos.</p><div class="au-botoes">${videosDe('aviso')}${mao}</div></section>`;
  if (!at.chave) return `${abre}<div class="au-botoes">${botaoLigar('Deixar no automático')}${videosDe('aviso')}</div><div class="au-botoes">${mao}</div>
      ${priv('O aviso é lido e descartado na hora. Ficam só o valor, o lugar e o dia, até o Tino buscar. Mensagem com código ou senha é descartada.')}</section>`;
  const pI = ['No app <b>Atalhos</b>, abra <b>Automação</b>, toque em <b>+</b> e escolha <b>Transação</b>. Marque os seus cartões e <b>Executar Imediatamente</b>.', 'Crie uma automação em branco, procure a ação <b>Obter Conteúdo do URL</b> e cole o link no campo da URL.', 'Abra <b>Mostrar Mais</b> na ação. Em <b>Método</b>, escolha <b>POST</b>. Em <b>Pedir Corpo</b>, deixe <b>JSON</b>.', 'Adicione três campos de texto: <b>valor</b>, <b>lugar</b> e <b>cartao</b>. Em cada um, escolha <b>Entrada do Atalho</b> e depois <b>Valor</b>, <b>Comerciante</b> e <b>Cartão ou Passe</b>.'];
  const pA = ['Instale o <b>MacroDroid</b> na Play Store e crie uma macro.', 'No gatilho, escolha <b>Notificação recebida</b> e marque <b>só os apps dos seus bancos</b>.', 'Na ação, escolha <b>Requisição HTTP</b>, método <b>POST</b>, e cole o link.', 'No corpo da requisição, use o botão de variáveis para pôr o <b>título</b> e o <b>texto da notificação</b>. Salve e ligue a macro.'];
  const sms = '<p class="muted"><b>O banco manda SMS?</b> Crie outra automação, de <b>Mensagem</b>, que contenha <b>R$</b>. Use a mesma ação e o mesmo link, com um campo só: <b>texto</b>, com a <b>Mensagem</b>.</p>';
  return `${abre}${linhaSinal()}<div class="au-botoes"><button type="button" class="btn btn-primario" data-acao="av-link">${ic('copiar', 18)}Copiar o meu link</button>${videosDe('aviso')}</div>
      ${and ? '' : ler(pI, sms, ios ? 'Prefiro ler' : 'Prefiro ler: iPhone')}${ios ? '' : ler(pA, '', and ? 'Prefiro ler' : 'Prefiro ler: Android')}
      ${and ? daChave() : `<p class="muted au-obs">${ic('info', 16)}No iPhone, vale para compra por aproximação e SMS. Compra pela internet entra por foto ou extrato.</p>${naoEntrou}`}
      <div class="au-botoes">${mao}</div></section>`;
}
/* fechou o banco: vale para qualquer banco, uma automação só */
function secaoFechou(ios, and) {
  if (!NUVEM) return ''; const at = AT.estadoAtalho(), bot = BOT.estadoBot().ligado; if (!at.chave && !ios && !and && !bot) return '';
  const abre = `<section class="card au" aria-labelledby="hAu5">${cabAu('hAu5', 'sino', 'ambar', 'Pergunta ao fechar o banco', 'Fez um Pix? Ao fechar o app do banco, o bot pergunta o que foi. Você só responde.')}`;
  if (!at.chave) return `${abre}<div class="au-botoes">${botaoLigar('Ligar a pergunta')}${videosDe('fechou')}</div></section>`;
  const pI = ['No app <b>Atalhos</b>, abra <b>Automação</b>, toque em <b>+</b> e escolha <b>App</b>.', 'Marque os seus bancos, por exemplo o <b>Nubank</b>. Deixe só <b>É Fechado</b> e escolha <b>Executar Imediatamente</b>.', 'Crie uma automação em branco, procure <b>Obter Conteúdo do URL</b> e cole o link no campo da URL. Mais nada.'];
  const pA = ['No <b>MacroDroid</b>, crie uma macro com o gatilho <b>Aplicativo aberto/fechado</b>, opção <b>fechado</b>, e marque os seus bancos.', 'Na ação, escolha <b>Requisição HTTP</b>, método <b>GET</b>, e cole o link.'];
  return `${abre}${bot ? '' : `<p class="muted au-obs">${ic('info', 16)}Precisa do bot ligado neste aparelho, no começo desta tela.</p>`}
      <div class="au-botoes"><button type="button" class="btn btn-primario" data-acao="av-fechou">${ic('copiar', 18)}Copiar o link da pergunta</button>${videosDe('fechou')}</div>
      ${and ? '' : ler(pI, '', ios ? 'Prefiro ler' : 'Prefiro ler: iPhone')}${ios ? '' : ler(pA, '', and ? 'Prefiro ler' : 'Prefiro ler: Android')}</section>`;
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
  const cn = CANAL(); try { await BOT.desligar(S.D, hojeISO(), guardado(), guardarCaixa); } catch (e) { return toast(/fetch|network|load failed/i.test(e.message) ? `Sem internet, o ${cn} continua ligado. Assim nenhum gasto que você mandou se perde. Tente de novo com internet.` : e.message, 'erro'); }
  ESPERA = false; toast(`O ${cn} foi desligado deste app.`); app.redesenhar();
}
