/* Retrospectiva (do mês ou do ano, em telas que passam de lado), Metas do ano e o resumo da semana.
   As contas ficam em dia.js. */
import { $, $$, ic, esc, fmt0, nomeMes, cap, plural, novoId, parseValor, valorInput, campo, mostrarErros, toast, MESES } from '../util.js';
import { S, salvar } from '../estado.js';
import { hojeISO, mesDe, addMes } from '../calculos.js';
import { app, topo, vazio, abrirDialogo, fecharDialogo, mudou, mascote } from '../nucleo.js';
import { retrospectiva, resumoSemana, situacaoMetas, metasSugeridas, TIPOS_META, estiloDoAno, conquistas } from '../dia.js';
import { story } from '../story.js';
import { tenho } from './bolsos.js';

const M = v => `<span class="m">${fmt0(v)}</span>`;
const dm = d => `${+d.slice(8)} de ${MESES[+d.slice(5, 7) - 1]}`;
const nomeP = p => p.length === 4 ? p : `${nomeMes(p)} de ${p.slice(0, 4)}`;

/* ---------- retrospectiva ----------
   Telas cheias, uma de cada vez, que passam sozinhas (com pausa) como um story. Cada tela tem a sua cor e o seu desenho.
   Toque à direita: próxima. À esquerda: volta. Setas do teclado e espaço também. Sem movimento quando o sistema pede menos movimento. */
const TEMPO = 6500;
const RT = { i: 0, n: 0, timer: null, pausa: false };
const reduz = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const conta = v => `<span class="m wr-conta" data-conta="${v}">${fmt0(v)}</span>`;
const num = v => `<span class="wr-conta" data-conta="${v}" data-int="1">${v}</span>`;
const formas = (...c) => c.map(x => `<span class="wr-forma ${x}" aria-hidden="true"></span>`).join('');

/* confete: pedaços em posições fixas (o mesmo desenho toda vez), só nas telas de comemorar */
const CORES_CONF = ['#5EF2C2', '#FFC66B', '#FF8FB1', '#7CC6FF', '#fff', '#A57CFF'];
const confete = () => `<div class="wr-confete" aria-hidden="true">${Array.from({ length: 22 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${(i * 0.23) % 2.4}s;--r:${(i * 47) % 360}deg;--c:${CORES_CONF[i % 6]};--t:${2.6 + (i % 5) * .35}s"></i>`).join('')}</div>`;

function telasRetro(r, est, C) {
  const D = S.D, ano = r.ano, nomeP = ano ? r.periodo : cap(nomeMes(r.periodo)), T = [], I = r.invest, cu = r.curiosas;
  const t = (cor, html, extra = {}) => T.push({ cor, html, ...extra });
  t('roxo', `${formas('f-bola', 'f-anel', 'f-pilula')}<p class="wr-kick">Retrospectiva</p><h2 class="wr-ano">${nomeP}</h2><div class="wr-masc">${mascote('uau', 132)}</div><p class="wr-sub">O seu ${ano ? 'ano' : 'mês'} no Tino${D.perfil.nome ? `, ${esc(D.perfil.nome)}` : ''}. Bora ver?</p>`);
  t('coral', `${formas('f-recibo r1', 'f-recibo r2', 'f-recibo r3')}<p class="wr-kick">Você anotou</p><p class="wr-gigante">${conta(r.total)}</p><p class="wr-sub">em ${plural(r.n, 'gasto', 'gastos')}${r.ini > `${r.periodo}-01` ? ` desde ${dm(r.ini)}` : ''}. Dá ${M(r.porDia)} por dia.</p>`);
  /* quiz: a pessoa chuta antes de ver */
  const topo3 = r.grupos, max = topo3[0].v;
  if (topo3.length >= 2) {
    const ops = [...topo3].sort((a, b) => a.nome.localeCompare(b.nome));
    t('noite', `${formas('f-bola b4')}<p class="wr-kick">Rodada rápida</p><h2 class="wr-nome wr-pergunta">Para onde você acha que foi mais dinheiro?</h2>
      <div class="wr-quiz" role="group" aria-label="Escolha uma resposta">${ops.map(g => `<button type="button" class="wr-op" data-acao="wr-quiz" data-ok="${g.id === topo3[0].id ? 1 : 0}">${esc(g.nome)}</button>`).join('')}</div>
      <p class="wr-quiz-res" aria-live="polite"></p>`, { quiz: true });
  }
  t('azul', `${formas('f-bola b2')}<p class="wr-kick">Para onde mais foi</p><h2 class="wr-nome">${esc(topo3[0].nome)}</h2><p class="wr-sub">${Math.round(topo3[0].v / r.total * 100)}% de tudo o que você anotou</p>
    <ol class="wr-barras-h">${topo3.map((g, i) => `<li style="--w:${Math.max(8, Math.round(g.v / max * 100))}%;--d:${i * 140}ms"><span>${i + 1}. ${esc(g.nome)}</span><i></i><b class="m">${fmt0(g.v)}</b></li>`).join('')}</ol>`);
  if (r.lugar) t('ambar', `<p class="wr-kick">Seu lugar</p><h2 class="wr-nome">${esc(r.lugar.nome)}</h2><p class="wr-sub">Você passou por lá ${num(r.lugar.vezes)} vezes.</p>
    <ul class="wr-tickets" aria-hidden="true">${Array.from({ length: Math.min(r.lugar.vezes, 30) }, (_, i) => `<li style="--d:${i * 45}ms"></li>`).join('')}</ul>`);
  t('rosa', `${formas('f-bola b3')}<p class="wr-kick">O maior gasto</p><div class="wr-etiqueta"><span class="wr-furo" aria-hidden="true"></span><p class="wr-gigante">${conta(r.maior.valor)}</p></div><p class="wr-sub">${esc(r.maior.nome)}, em ${dm(r.maior.data)}.</p>`);
  t('verde', `<p class="wr-kick">Dias sem gastar nada</p><p class="wr-gigante">${num(r.semGastar)}</p><p class="wr-sub">de ${r.dias} dias. ${r.semGastar >= r.dias / 4 ? 'Muita gente não chega nisso!' : r.semGastar ? 'Cada um conta.' : 'O importante é saber para onde vai.'}</p>
    <ol class="wr-dias ${r.marcas.length > 62 ? 'ano' : ''}" aria-hidden="true">${r.marcas.map(m => `<li class="${m ? '' : 'z'}"></li>`).join('')}</ol>`);
  const fatos = [[ 'calendario', `Seu dia de gastar é <b>${cu.dia}</b>`, `${M(cu.diaV)} somando ${cu.dia === 'sábado' || cu.dia === 'domingo' ? 'todos os' : 'todas as'} ${cu.dia}s` ],
    cu.repetido && ['historico', `<b>${esc(cu.repetido.nome)}</b> apareceu ${cu.repetido.vezes} vezes`, 'O gasto que mais se repetiu'],
    cu.pizzas >= 2 && ['garfo', `O delivery dava <b>${cu.pizzas} pizzas</b>`, 'contando uma pizza a R$ 45'],
    r.maior && ['raio', `Gasto mais rápido do mundo: <b>${esc(r.maior.nome)}</b>`, 'foi o maior de uma vez só']].filter(Boolean).slice(0, 3);
  t('rosa', `<p class="wr-kick">Curiosidades</p><h2 class="wr-nome">Coisas que só o Tino sabe</h2><ul class="wr-fatos">${fatos.map(([i, a, b], k) => `<li style="--d:${k * 160}ms"><span>${ic(i, 24)}</span><div><p>${a}</p><small>${b}</small></div></li>`).join('')}</ul>`);
  if (ano && r.economico) { const ms = Object.entries(r.porMes), mx = Math.max(...ms.map(([, v]) => v), 1);
    t('azul', `<p class="wr-kick">O mês mais leve</p><h2 class="wr-nome">${cap(nomeMes(r.economico))}</h2><p class="wr-sub">${M(r.porMes[r.economico])} em gastos.</p>
      <ol class="wr-meses" aria-hidden="true">${ms.map(([m, v], i) => `<li class="${m === r.economico ? 'on' : ''}" style="--h:${Math.max(4, Math.round(v / mx * 100))}%;--d:${i * 50}ms"><i></i><span>${nomeMes(m).slice(0, 1).toUpperCase()}</span></li>`).join('')}</ol>`); }
  const am = r.amigos, nAm = am.contas + am.roles;
  if (nAm) t('azul', `<p class="wr-kick">Com a galera</p><p class="wr-gigante">${num(nAm)}</p><p class="wr-sub">${plural(am.contas, 'conta dividida', 'contas divididas')}${am.roles ? ` e ${plural(am.roles, 'rolê', 'rolês')}` : ''}, com ${plural(am.pessoas, 'pessoa', 'pessoas')}. Ninguém ficou devendo no esquecimento.</p>
    <div class="wr-gente" aria-hidden="true">${Array.from({ length: Math.min(am.pessoas, 8) }, (_, i) => `<span style="--d:${i * 70}ms">${ic('pessoas', 22)}</span>`).join('')}</div>`);
  /* investimentos: só o que a pessoa registrou. O Tino não comenta nem sugere (CVM) */
  if (I.total > 0) {
    const somaC = I.classes.reduce((a, c) => a + c.v, 0) || 1;
    t('verde', `${formas('f-moeda m1', 'f-moeda m2', 'f-moeda m3')}<p class="wr-kick">Você investiu</p><p class="wr-gigante">${conta(I.total)}</p>
      <p class="wr-sub">em ${plural(I.aportes, 'aporte', 'aportes')}, ${plural(I.meses, 'mês', 'meses')} com dinheiro guardado.${I.rendeu > 0 ? ` E ainda rendeu ${M(I.rendeu)} em juros e dividendos.` : ''}</p>
      ${I.classes.length ? `<div class="wr-pilha" role="img" aria-label="${I.classes.map(c => `${esc(c.nome)}: ${Math.round(c.v / somaC * 100)}%`).join(', ')}">${I.classes.map(c => `<i style="--p:${c.v / somaC * 100}%;background:var(--${c.cor})"></i>`).join('')}</div>
      <ul class="wr-leg">${I.classes.map(c => `<li><i style="background:var(--${c.cor})"></i>${esc(c.nome)} <b>${Math.round(c.v / somaC * 100)}%</b></li>`).join('')}</ul>` : ''}`);
    if (I.ativos.length) { const mA = I.ativos[0].v;
      t('menta', `<p class="wr-kick">Onde você investiu</p><h2 class="wr-nome">${esc(I.ativos[0].nome)}</h2><p class="wr-sub">foi para onde mais foi dinheiro${I.ativos.length > 1 ? `, entre ${plural(I.ativos.length, 'investimento', 'investimentos')}` : ''}.</p>
        <ol class="wr-ativos">${I.ativos.map((a, i) => `<li style="--w:${Math.max(6, Math.round(a.v / mA * 100))}%;--d:${i * 120}ms"><div><strong>${esc(a.nome)}</strong><small>${esc(a.classe)}</small></div><b class="m">${fmt0(a.v)}</b><i></i></li>`).join('')}</ol>`); }
  } else if (r.desejos.length) t('menta', `<p class="wr-kick">O que ficou com você</p><p class="wr-gigante">${num(r.desejos.length)}</p><p class="wr-sub">${r.desejos.length === 1 ? 'desejo realizado' : 'desejos realizados'}: ${r.desejos.map(esc).join(', ')}.</p>`);
  /* conquistas */
  if (C.length) t('ouro', `${confete()}<p class="wr-kick">Suas conquistas</p><h2 class="wr-nome">${C.length === 1 ? 'Uma conquista' : `${C.length} conquistas`}</h2>
    <ul class="wr-medalhas">${C.map((c, i) => `<li style="--d:${i * 110}ms"><span class="wr-medalha">${ic(c.ic, 26)}</span><div><strong>${esc(c.t)}</strong><small>${esc(c.x)}</small></div></li>`).join('')}</ul>`);
  t('noite', `${confete()}${formas('f-anel a2', 'f-bola b4')}<p class="wr-kick">Seu estilo ${ano ? 'do ano' : 'do mês'}</p><span class="wr-selo">${ic(est.ic, 48)}</span><h2 class="wr-nome wr-estilo">${est.nome}</h2><p class="wr-sub">${esc(est.frase)}</p>`);
  t('final', `<div class="wr-masc">${mascote('feliz', 96)}</div><p class="wr-kick">${ano ? `E ${+r.periodo + 1}?` : 'E agora?'}</p><h2 class="wr-nome">${ano ? 'Bora escolher as metas' : 'Mais um mês pela frente'}</h2>
    <div class="st-ac wr-ac"><button type="button" class="btn btn-branco" data-acao="retro-imagem" data-p="${r.periodo}">${ic('baixar', 18)}Imagem para o story</button>
    ${ano ? `<button type="button" class="btn btn-vidro" data-ir="metasano">${ic('bandeira', 18)}Escolher as metas</button>` : ''}<button type="button" class="btn btn-vidro" data-acao="retro-copiar" data-p="${r.periodo}">${ic('copiar', 18)}Copiar o resumo</button></div>
    <p class="wr-nota">A imagem mostra o seu estilo e as conquistas, sem valores em reais.</p>`);
  return T;
}
/* as conquistas com o que só a tela sabe: reserva completa e metas do ano cumpridas */
function conquistasDe(r) {
  const D = S.D, T = tenho(), anoR = r.periodo.slice(0, 4);
  const metas = D.metasAno && String(D.metasAno.ano) === anoR ? situacaoMetas(D, T, hojeISO()).filter(m => m.estado === 'feita').length : 0;
  return conquistas(r, { reserva: T.alvoReserva > 0 && T.reserva >= T.alvoReserva, metas });
}
/* quiz: mostra se acertou e segue depois de um tempinho */
export function responderQuiz(b) {
  const box = b.closest('.wr-quiz'); if (!box || box.dataset.feito) return;
  box.dataset.feito = '1'; const ok = b.dataset.ok === '1', certo = box.querySelector('[data-ok="1"]');
  box.querySelectorAll('.wr-op').forEach(x => { x.disabled = true; x.classList.toggle('certa', x === certo); x.classList.toggle('errada', x === b && !ok); });
  const res = box.parentElement.querySelector('.wr-quiz-res'); if (res) res.textContent = ok ? 'Acertou! Você conhece o seu dinheiro.' : `Quase! Foi ${certo.textContent}.`;
  clearTimeout(RT.timer); if (!RT.pausa) RT.timer = setTimeout(() => mostrar(RT.i + 1), 2600);
}

export function vRetro(periodo) {
  const h = hojeISO(), per = /^\d{4}(-\d{2})?$/.test(periodo || '') ? periodo : (h.slice(5, 7) === '12' ? h.slice(0, 4) : addMes(mesDe(h), -1));
  const r = retrospectiva(S.D, per, h), titulo = `Retrospectiva ${per.length === 4 ? per : cap(nomeMes(per))}`;
  const voltar = `<button type="button" class="btn" data-ir="mais">${ic('voltar', 18)}Voltar</button>`;
  if (!r) return `${topo(titulo, '')}<section class="card">${vazio('historico', 'Ainda é pouco para contar uma história', `Com mais gastos anotados em ${per.length === 4 ? per : nomeMes(per)}, o Tino monta a sua retrospectiva.`, `<button type="button" class="btn btn-primario" data-acao="anotar">${ic('mais', 18)}Anotar gasto</button>`)}</section>`;
  const T = telasRetro(r, estiloDoAno(r), conquistasDe(r)), n = T.length;
  return `${topo(titulo, `${plural(n, 'tela', 'telas')} · toque para passar`, voltar)}
    <div class="wr" id="wr">
      <div class="wr-progresso" aria-hidden="true">${T.map(() => '<span><i></i></span>').join('')}</div>
      <div class="wr-palco stories" id="stories" tabindex="0" role="region" aria-roledescription="retrospectiva" aria-label="${titulo}. Use as setas para passar.">
        <button type="button" class="wr-toque wr-esq" data-acao="st-ant" aria-label="Tela anterior" tabindex="-1"></button><button type="button" class="wr-toque wr-dir" data-acao="st-prox" aria-label="Próxima tela" tabindex="-1"></button>
        ${T.map((x, i) => `<section class="story wr-tela wr-${x.cor}${i ? '' : ' on'}" role="group" aria-roledescription="tela" aria-label="${i + 1} de ${n}"${i ? ' aria-hidden="true" inert' : ''}>${x.html}</section>`).join('')}
      </div>
      <div class="st-nav"><button type="button" class="icone-redondo" data-acao="st-ant" aria-label="Tela anterior">${ic('voltar', 20)}</button>
        <button type="button" class="icone-redondo" data-acao="st-pausa" id="wrPausa" aria-pressed="false" aria-label="Pausar">${ic('pausa', 20)}</button>
        <ol class="st-pontos" aria-hidden="true">${T.map((_, i) => `<li${i ? '' : ' class="on"'}></li>`).join('')}</ol>
        <button type="button" class="icone-redondo" data-acao="st-prox" aria-label="Próxima tela">${ic('seta', 20)}</button></div>
    </div>`;
}
/* depois de desenhar: marca como vista e começa a passar */
export function depoisRetro(periodo) {
  const box = $('#stories'); if (!box) return;
  const k = (periodo || '').length === 4 ? 'retro' : 'retroMes';
  if (periodo && S.D.vistos[k] !== periodo) { S.D.vistos[k] = periodo; salvar(); }
  clearTimeout(RT.timer); RT.i = 0; RT.n = $$('.wr-tela').length; RT.pausa = reduz();
  box.addEventListener('keydown', ev => {
    if (ev.key === 'ArrowRight') { ev.preventDefault(); passarStory(1); } else if (ev.key === 'ArrowLeft') { ev.preventDefault(); passarStory(-1); }
    else if (ev.key === ' ' && ev.target === box) { ev.preventDefault(); pausarStory(); }
  });
  mostrar(0);
}
function mostrar(i) {
  const wr = $('#wr'); if (!wr) return clearTimeout(RT.timer);
  RT.i = Math.max(0, Math.min(RT.n - 1, i));
  $$('.wr-tela').forEach((s, j) => { const on = j === RT.i; s.classList.toggle('on', on); s.toggleAttribute('inert', !on); on ? s.removeAttribute('aria-hidden') : s.setAttribute('aria-hidden', 'true'); });
  $$('.wr-progresso span').forEach((s, j) => { s.className = j < RT.i ? 'feita' : j === RT.i ? 'agora' : ''; });
  $$('.st-pontos li').forEach((p, j) => p.classList.toggle('on', j === RT.i));
  wr.style.setProperty('--tempo', `${TEMPO}ms`); wr.classList.toggle('pausado', RT.pausa);
  const b = $('#wrPausa'); if (b) { b.setAttribute('aria-pressed', String(RT.pausa)); b.setAttribute('aria-label', RT.pausa ? 'Continuar passando' : 'Pausar'); b.innerHTML = ic(RT.pausa ? 'tocar' : 'pausa', 20); }
  subir($$('.wr-tela')[RT.i]);
  clearTimeout(RT.timer);
  const q = $$('.wr-tela')[RT.i]?.querySelector('.wr-quiz:not([data-feito])');
  if (!RT.pausa && !q && RT.i < RT.n - 1) RT.timer = setTimeout(() => { if (document.visibilityState === 'visible') mostrar(RT.i + 1); else { RT.pausa = true; mostrar(RT.i); } }, TEMPO);
}
/* os números sobem do zero até o valor */
function subir(tela) {
  if (!tela) return;
  tela.querySelectorAll('[data-conta]').forEach(el => {
    const v = +el.dataset.conta, int = !!el.dataset.int, f = x => int ? String(Math.round(x)) : fmt0(x);
    if (reduz()) { el.textContent = f(v); return; }
    const t0 = performance.now(), dur = 1100;
    const passo = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = f(v * e); if (k < 1 && tela.classList.contains('on')) requestAnimationFrame(passo); else el.textContent = f(v); };
    requestAnimationFrame(passo);
  });
}
export function passarStory(n) { if (!$('#wr')) return; mostrar(RT.i + n); }
export function pausarStory() { RT.pausa = !RT.pausa; mostrar(RT.i); }

/* a imagem para o story (1080x1920): o estilo e os destaques, sem valores em reais */
export async function imagemRetro(p) {
  const r = retrospectiva(S.D, p, hojeISO()); if (!r) return;
  const est = estiloDoAno(r);
  return story({ arquivo: `tino-retrospectiva-${p}.png`, fita: r.ano ? `Minha retrospectiva ${r.periodo}` : `Meu ${nomeMes(r.periodo)}`, titulo: est.nome, frase: est.frase, nivel: .7, feliz: true });
}
export function textoRetro(p) {
  const r = retrospectiva(S.D, p, hojeISO()); if (!r) return '';
  const est = estiloDoAno(r);
  return [`Minha retrospectiva ${nomeP(p)} no Tino:`, `- Meu estilo: ${est.nome}`, `- Gastei ${fmt0(r.total)}, mais em ${r.grupos[0].nome}`, r.lugar ? `- Lugar preferido: ${r.lugar.nome} (${r.lugar.vezes} vezes)` : '', `- ${r.semGastar} dias sem gastar nada`, r.invest?.total > 0 ? `- Investi ${fmt0(r.invest.total)} em ${r.invest.aportes} aportes` : r.guardado > 0 ? `- Guardei ${fmt0(r.guardado)}` : '', ...conquistasDe(r).slice(0, 3).map(c => `- Conquista: ${c.t}`)].filter(Boolean).join('\n');
}

/* ---------- metas do ano ---------- */
let editando = false;   // "Mudar": mostra a escolha de novo, sem apagar as metas até salvar. Volta a falso ao sair da tela
let RASC = null;        // { ano, L, meus }: a escolha ainda não salva. Ao sair da tela, só as metas que a pessoa criou continuam aqui
let ANO = 0;            // o ano que está na tela
let OPC = [];           // as opções da tela de escolha, na ordem dos campos (o salvar usa as mesmas)
const anoAlvo = h => h.slice(5, 7) === '12' && +h.slice(8) >= 10 ? +h.slice(0, 4) + 1 : +h.slice(0, 4);
const descreve = m => ({
  reserva: `${M(m.valor)}${m.ate ? ` até ${nomeMes(m.ate)}` : ''}`, guardar: `${M(m.valor)} por mês, todo mês`,
  limite: `gastar até ${M(m.valor)} em ${m.minimo || 10} meses do ano`, juntar: `chegar a ${M(m.valor)}${m.ate ? ` até ${nomeMes(m.ate)}` : ''}`,
  propria: [m.valor > 0 && `chegar a ${M(m.valor)}`, m.ate && `até ${nomeMes(m.ate)}`].filter(Boolean).join(' ') || 'criada por você',
}[m.tipo]);
const criar = `<button type="button" class="btn ma-criar" data-acao="minha-meta">${ic('mais', 20)}Criar minha meta</button>`;
const ESTADO = { feita: ['ok', 'Feita!'], ritmo: ['tendencia', 'No ritmo'], atrasada: ['aviso', 'Atrasada'], falhou: ['info', 'Não deu este ano'], antes: ['bandeira', 'Começa em janeiro'], andando: ['bandeira', 'Em andamento'], passou: ['aviso', 'Passou do prazo'] };
export function vMetasAno() {
  const D = S.D, h = hojeISO(), alvo = anoAlvo(h), T = tenho(), M0 = D.metasAno;
  const novoAno = M0 && M0.ano < alvo && D.vistos.metasDepois !== String(alvo);
  ANO = !M0 || novoAno ? alvo : M0.ano;
  if (!M0 || novoAno || editando) return escolher(editando && M0 ? M0.ano : alvo, T, M0);
  const L = situacaoMetas(D, T, h), feitas = L.filter(m => m.estado === 'feita').length;
  const item = (m, g) => { const [i, t] = ESTADO[m.estado];
    return `<li class="ma ma-${m.estado}"><div class="ma-cab"><span class="ma-ic">${ic(i, 20)}</span><div><strong>${esc(m.nome)}</strong><small>${descreve(g)}</small></div><span class="selo">${t}</span></div>
      ${m.tipo === 'propria' ? minha(m) : `<div class="barra" role="img" aria-label="${esc(m.nome)}: ${m.curto}"><i style="width:${Math.round(m.f * 100)}%"></i></div><p class="ma-pe"><span>${m.tipo === 'reserva' || m.tipo === 'juntar' ? `${M(m.tem)} de ${M(m.alvo)}${m.porMes > 0 && m.estado !== 'feita' ? ` · ${M(m.porMes)} por mês até lá` : ''}` : `${m.curto} meses${m.agora != null ? ` · este mês: ${M(m.agora)}` : ''}`}</span></p>`}</li>`; };
  const minha = m => `${m.alvo ? `<div class="barra" role="img" aria-label="${esc(m.nome)}: ${m.curto}"><i style="width:${Math.round(m.f * 100)}%"></i></div><p class="ma-pe"><span>${M(m.tem)} de ${M(m.alvo)}${m.porMes > 0 && m.estado === 'andando' ? ` · ${M(m.porMes)} por mês até lá` : ''}</span></p>` : ''}
      <div class="ma-acoes">${m.alvo ? `<button type="button" class="btn" data-acao="minha-tem" data-id="${m.id}">Atualizar quanto tenho</button>` : `<button type="button" class="btn" data-acao="minha-fiz" data-id="${m.id}">${m.estado === 'feita' ? 'Ainda não fiz' : ic('ok', 18) + 'Já fiz'}</button>`}<button type="button" class="btn btn-fantasma" data-acao="minha-meta" data-id="${m.id}" aria-label="Editar ${esc(m.nome)}">Editar</button></div>`;
  return `${topo(`Metas de ${M0.ano}`, feitas ? `${feitas} de ${L.length} já ${feitas === 1 ? 'feita' : 'feitas'}` : 'O Tino confere sozinho, com o que você anota', M0.ano < alvo ? `<button type="button" class="btn btn-primario" data-acao="metas-novo">${ic('bandeira', 18)}Metas de ${alvo}</button>` : `<button type="button" class="btn" data-acao="metas-mudar">${ic('editar', 18)}Mudar</button>`)}
    <div class="tela-pilha entrar"><ul class="metas-ano">${L.map((m, i) => item(m, M0.metas[i])).join('')}</ul><div class="ma-rodape">${criar}</div>
    <p class="muted nota-metas">${ic('info', 16)}As metas de cada mês são conferidas quando o mês fecha. As que você criou, você mesmo atualiza.</p></div>`;
}
/* as sugestões do ano; ao mudar metas do mesmo ano, começa pelas que a pessoa já tem, com os valores dela */
function opcoes(ano, T, antigas) {
  const sug = metasSugeridas(S.D, T, ano);
  if (!antigas || antigas.ano !== ano) return sug.map(m => ({ ...m, on: true }));
  const L = antigas.metas.map(m => ({ ...m, on: true }));
  sug.forEach(m => { if (!L.some(x => x.tipo === m.tipo)) L.push({ ...m, on: false }); });
  return L;
}
function escolher(ano, T, antigas) {
  const S0 = OPC = RASC?.ano === ano ? RASC.L || [...opcoes(ano, T, antigas), ...RASC.meus] : opcoes(ano, T, antigas);
  if (!S0.length) return `${topo(`Metas de ${ano}`, '')}<section class="card">${vazio('bandeira', 'Primeiro, o plano', 'Com o plano montado, o Tino sugere metas que cabem no seu bolso. Se preferir, comece pela sua.', `<button type="button" class="btn btn-primario" data-ir="plano">${ic('bandeira', 18)}Montar meu plano</button>`)}</section>${criar}`;
  const linha = (m, i) => `<li><label class="ma-esc"><input type="checkbox" name="ma" value="${i}"${m.on ? ' checked' : ''}><span><strong>${m.tipo === 'propria' ? esc(m.nome) : TIPOS_META[m.tipo]}</strong><small>${descreve(m)}</small></span></label>
    ${m.tipo === 'propria' && !m.valor ? '' : campo({ id: `ma-v${i}`, rotulo: m.tipo === 'limite' ? 'Limite por mês' : m.tipo === 'guardar' ? 'Por mês' : 'Valor', tipo: 'dinheiro', valor: valorInput(m.valor), classe: 'ma-campo' })}</li>`;
  return `${topo(`Metas de ${ano}`, 'Fique com as sugestões que fizerem sentido e crie as suas.')}
    <form data-form="metasano" data-ano="${ano}" class="tela-pilha entrar" novalidate><section class="card"><ul class="ma-lista">${S0.map(linha).join('')}</ul></section>
    <div class="dlg-rodape ma-rodape">${criar}${antigas ? `<button type="button" class="btn" data-acao="metas-cancelar">Agora não</button>` : ''}<button type="submit" class="btn btn-primario">${ic('ok', 18)}Começar ${ano}</button></div></form>`;
}
function salvarMetas(f) {
  const ano = +f.dataset.ano, S0 = OPC, e = {}, L = [], h = hojeISO(), velhas = S.D.metasAno?.ano === ano ? S.D.metasAno : null;
  const desde = velhas ? velhas.desde || null : String(ano) === h.slice(0, 4) && mesDe(h) > `${ano}-01` ? mesDe(h) : null;
  $$('input[name="ma"]:checked', f).forEach(c => { const i = +c.value, m = S0[i]; if (m.tipo === 'propria' && !m.valor) return L.push(limpa(m)); const v = parseValor($(`#ma-v${i}`).value); if (!(v > 0) || v > 1e9) e[`ma-v${i}`] = 'Coloque um valor.'; else if (m.tipo === 'propria') L.push({ ...limpa(m), valor: v }); else L.push({ id: S0[i].id || novoId(), tipo: S0[i].tipo, valor: v, ate: S0[i].ate || null, minimo: S0[i].minimo || null }); });
  if (mostrarErros(f, e)) return;
  if (!L.length) { toast('Marque pelo menos uma meta.', 'erro'); return $('input[name="ma"]', f)?.focus(); }
  editando = false; RASC = null;
  mudou(`${plural(L.length, 'meta', 'metas')} para ${ano}. Boa!`, () => { S.D.metasAno = { ano, desde, metas: L }; delete S.D.vistos.metasDepois; });
}
export const mudarMetas = (sim = true) => {
  editando = sim; RASC = null;
  /* "Agora não" na escolha do ano novo: continua mostrando as metas de agora, e o lembrete some até a pessoa pedir */
  if (!sim && S.D.metasAno && S.D.metasAno.ano < anoAlvo(hojeISO())) { S.D.vistos.metasDepois = String(anoAlvo(hojeISO())); salvar(); }
  app.redesenhar();
};
export const metasNovoAno = () => { delete S.D.vistos.metasDepois; editando = false; salvar(); app.redesenhar(); };
export const sairMetas = () => { editando = false; if (RASC?.L) { const meus = RASC.L.filter(m => m.tipo === 'propria' && !m.id); RASC = meus.length ? { ano: RASC.ano, L: null, meus } : null; } };

/* ---------- a meta que a pessoa cria: com valor ou só o nome ---------- */
const limpa = m => ({ id: m.id || novoId(), tipo: 'propria', nome: m.nome, valor: m.valor || null, ate: m.ate || null, minimo: null, tem: m.tem || 0, feita: !!m.feita });
const achar = id => S.D.metasAno?.metas.find(m => m.id === id && m.tipo === 'propria');
export function abrirMinha(id = null) {
  const m = id && achar(id), h = mesDe(hojeISO()), ini = `${ANO}-01`;
  abrirDialogo(m ? 'Editar meta' : 'Criar minha meta', 'Pode ser de dinheiro ou não. Só o nome já basta.', `<form data-form="minhameta" data-id="${m ? m.id : ''}" novalidate>
    ${campo({ id: 'mm-nome', rotulo: 'Qual é a sua meta?', valor: m?.nome || '', ph: 'Ex.: Viajar em julho, sair do cheque especial', attrs: 'maxlength="60" data-foco' })}
    <div class="campos c2">${campo({ id: 'mm-valor', rotulo: 'Valor (se tiver)', tipo: 'dinheiro', valor: m?.valor ? valorInput(m.valor) : '', ph: '0' })}
    ${campo({ id: 'mm-ate', rotulo: 'Até quando (se tiver)', tipo: 'month', valor: m?.ate || '', attrs: `min="${h > ini ? h : ini}" max="${ANO}-12"` })}</div>
    <div class="dlg-rodape">${m ? `<button type="button" class="btn btn-perigo" data-acao="minha-apagar" data-id="${m.id}">${ic('lixo', 16)}Apagar</button>` : ''}<button type="submit" class="btn btn-primario">${m ? 'Salvar' : 'Criar meta'}</button></div></form>`);
}
function salvarMinha(f) {
  const D = S.D, e = {}, nome = $('#mm-nome').value.trim(), tv = $('#mm-valor').value.trim(), valor = tv ? parseValor(tv) : null, ate = $('#mm-ate').value || null, m = f.dataset.id && achar(f.dataset.id), h = mesDe(hojeISO());
  if (!nome) e['mm-nome'] = 'Escreva a sua meta.';
  if (tv && (!(valor > 0) || valor > 1e9)) e['mm-valor'] = 'Coloque um valor, como 500, ou deixe em branco.';
  if (ate && ate !== m?.ate && (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ate) || ate < h || ate.slice(0, 4) !== String(ANO))) e['mm-ate'] = `Escolha um mês de ${ANO} que ainda não passou.`;
  const esc_ = $('form[data-form="metasano"]'), qtd = esc_ ? OPC.length : D.metasAno?.metas.length || 0;
  if (!m && qtd >= 30) e['mm-nome'] = 'Você já tem 30 metas. Apague uma antes.';
  if (mostrarErros(f, e)) return;
  if (m) return mudou('Meta atualizada.', () => Object.assign(m, { nome, valor, ate, ...(valor ? { feita: false } : {}) }));
  const nova = { tipo: 'propria', nome, valor, ate };
  if (esc_) {   /* ainda escolhendo: entra na lista, sem perder o que já foi marcado ou digitado */
    OPC.forEach((x, i) => { x.on = !!$(`input[name="ma"][value="${i}"]`, esc_)?.checked; const v = parseValor($(`#ma-v${i}`)?.value || ''); if (v > 0) x.valor = v; });
    RASC = { ano: ANO, L: [...OPC, { ...nova, on: true }] }; fecharDialogo(); app.redesenhar();
    return toast(`Entrou na lista. Agora toque em "${$('form[data-form="metasano"] [type=submit]').textContent.trim()}".`);
  }
  const ano = ANO, igual = D.metasAno?.ano === ano;
  mudou('Meta criada. Boa!', () => { if (igual) S.D.metasAno.metas.push(limpa(nova)); else { S.D.metasAno = { ano, desde: String(ano) === h.slice(0, 4) && h > `${ano}-01` ? h : null, metas: [limpa(nova)] }; delete S.D.vistos.metasDepois; } });
}
export function abrirTem(id) {
  const m = achar(id); if (!m) return;
  abrirDialogo(esc(m.nome), `A meta é ${M(m.valor)}.`, `<form data-form="minhatem" data-id="${m.id}" novalidate>${campo({ id: 'mt-tem', rotulo: 'Quanto você já tem', tipo: 'dinheiro', valor: valorInput(m.tem || 0), attrs: 'data-foco' })}
    <div class="dlg-rodape"><button type="submit" class="btn btn-primario">Salvar</button></div></form>`);
}
function salvarTem(f) {
  const m = achar(f.dataset.id), t = $('#mt-tem').value.trim(), v = parseValor(t); if (!m) return;
  if (mostrarErros(f, !t || !(v >= 0) || v > 1e9 ? { 'mt-tem': 'Coloque um valor, como 150.' } : {})) return;
  mudou(v >= m.valor ? 'Meta feita. Parabéns!' : 'Atualizado.', () => { m.tem = v; m.feita = false; });
}
export const fizMinha = id => { const m = achar(id); if (m) mudou(m.feita ? 'Voltou para a lista.' : 'Meta feita. Parabéns!', () => { m.feita = !m.feita; }); };
export const apagarMinha = id => mudou('Meta apagada.', () => { const A = S.D.metasAno; A.metas = A.metas.filter(m => m.id !== id); if (!A.metas.length) S.D.metasAno = null; });

/* ---------- resumo da semana ---------- */
export function abrirSemana() {
  const D = S.D, h = hojeISO(), r = resumoSemana(D, h), dif = r.total - r.anterior;
  const comp = r.anterior > 0 ? (Math.abs(dif) < 1 ? 'igual à semana anterior' : `${M(Math.abs(dif))} ${dif < 0 ? 'a menos' : 'a mais'} que na anterior`) : 'a primeira semana com gastos anotados';
  const L = [
    ['recibo', `${M(r.total)} em gastos do dia a dia`, comp],
    r.top && ['tendencia', `Mais em ${esc(r.top.nome)}`, `${M(r.top.v)} dos ${M(r.total)}`],
    r.noLimite != null && ['ok', `${r.noLimite} de 7 dias no limite`, r.noLimite >= 5 ? 'Semana muito boa!' : 'Na próxima dá para melhorar.'],
    r.zerados && ['sol', plural(r.zerados, 'dia sem gastar', 'dias sem gastar'), ''],
    r.guardado > 0 && ['moeda', `${M(r.guardado)} guardados`, 'Isso vai longe.'],
    r.desejos.length && ['coracao', `Realizou: ${r.desejos.map(esc).join(', ')}`, ''],
  ].filter(Boolean);
  if (D.vistos.semana !== h) { D.vistos.semana = h; salvar(); }
  abrirDialogo('Sua semana', `De ${dm(r.ini)} a ${dm(r.fim)}`, `<ul class="semana-lista">${L.map(([i, t, x]) => `<li><span class="lemb-ic">${ic(i, 20)}</span><div><strong>${t}</strong>${x ? `<small>${x}</small>` : ''}</div></li>`).join('')}</ul><div class="dlg-rodape"><button type="button" class="btn btn-primario" data-acao="fechar-dialogo">Fechou!</button></div>`);
}

export const ENVIOS = { metasano: salvarMetas, minhameta: salvarMinha, minhatem: salvarTem };
