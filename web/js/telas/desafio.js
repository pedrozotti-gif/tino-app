/* Desafio entre amigos: o cartão na aba Amigos, criar, convidar, entrar pelo link, sair.
   As contas e a nuvem ficam em ../desafio.js. Aqui só a tela. Nenhum valor em reais aparece ou sai daqui. */
import { svgChama } from '../fogo.js';
import { $, ic, esc, campo, mostrarErros, nomeMes, plural, toast } from '../util.js';
import { S, salvar } from '../estado.js';
import { hojeISO, mesDe } from '../calculos.js';
import { app, abrirDialogo, fecharDialogo } from '../nucleo.js';
import { svgEmblema } from '../emblema.js';
import { estadoBot } from '../bot.js';
import { linkAvisos } from './perfil.js';
import { MAX_GRUPOS, pontosParaEnviar, ranking, ordinal, linkConvite, minhaChave, pedir, disponivel, jaSabe, SemDesafio, CODIGO_OK } from '../desafio.js';

const CONVITE = 'tino-app:convite';
const EST = { placares: {}, erros: {}, em: 0, indo: null };
const grupos = () => S.D.desafio?.grupos || [];
const primeiroNome = () => String(S.D.perfil?.nome || '').trim().split(/\s+/)[0].slice(0, 20);
const pe = t => `<div class="dlg-rodape"><button type="submit" class="btn btn-primario">${ic('ok', 18)}${t}</button></div></form>`;
const AVISO = 'Para o grupo vão só o seu apelido, a Nota do mês, os dias de ofensiva e se você cumpriu a missão. Nenhum valor em reais.';
const redesenharSe = () => { if (location.hash.startsWith('#racha') || location.hash.startsWith('#painel') || !location.hash) app.redesenhar(); };

/* ---------- conversar com a nuvem ---------- */
export async function sincronizar(forcar = false) {
  if (!grupos().length || S.D.exemplo || !S.D.pronto) return;
  if (EST.indo) return EST.indo;
  if (!forcar && Date.now() - EST.em < 60e3) return;
  EST.indo = (async () => {
    try {
      const b = estadoBot(), r = await pedir('sincronizar', { ...(b.ligado && b.chave ? { bot: b.chave } : {}), ids: grupos().map(g => g.id), pontos: pontosParaEnviar(S.D, hojeISO()) }, minhaChave(S.D));
      const sumiram = [];
      for (const [id, p] of Object.entries(r.grupos || {})) {
        if (p.sumiu) { sumiram.push(grupos().find(g => g.id === id)?.nome || 'um desafio'); delete EST.placares[id]; continue; }
        if (p.erro) { EST.erros[id] = p.erro; continue; }
        EST.placares[id] = p; delete EST.erros[id];
        const g = grupos().find(x => x.id === id); if (g && g.nome !== p.nome) g.nome = p.nome;
      }
      if (sumiram.length) { S.D.desafio.grupos = grupos().filter(g => !r.grupos[g.id]?.sumiu); salvar(); toast(`Você não está mais em ${sumiram.join(', ')}.`); }
      EST.em = Date.now();
    } catch (e) { if (!(e instanceof SemDesafio)) grupos().forEach(g => { if (!EST.placares[g.id]) EST.erros[g.id] = e.message; }); }
    finally { EST.indo = null; }
    redesenharSe();
  })();
  return EST.indo;
}
/* confere uma vez se a nuvem já tem o desafio; se tiver, redesenha */
function conferir() { if (jaSabe() !== null) return; disponivel().then(ok => { if (ok) { redesenharSe(); sincronizar(); } }); }

/* ---------- o cartão na aba Amigos ---------- */
function linhaMembro(m, mes) {
  const nv = m.nivel || 'apagado', semMes = m.pos == null;
  return `<li class="dsf-linha${m.eu ? ' dsf-eu' : ''}">
    <span class="dsf-pos m${m.pos === 1 ? ' dsf-ouro' : ''}" aria-label="${semMes ? 'sem posição' : ordinal(m.pos) + ' lugar'}">${semMes ? '–' : m.pos === 1 ? ic('coroa', 18) : ordinal(m.pos)}</span>
    <span class="dsf-quem"><strong>${esc(m.apelido)}${m.eu ? ' <small>(você)</small>' : ''}</strong>
      <small>${semMes ? `ainda não apareceu em ${nomeMes(mes)}` : `<span class="dsf-fogo fogo-${nv}">${svgChama(nv, 18)}${plural(m.fogo, 'dia', 'dias')}</span>${m.missao?.semana ? ` · ${ic('ok', 13)} missão` : ''}${m.trofeus ? ` · ${plural(m.trofeus, 'troféu', 'troféus')}` : ''}`}</small></span>
    ${semMes ? '<span class="dsf-nota muted">–</span>' : `<span class="dsf-nota"><span class="dsf-emb" aria-hidden="true">${svgEmblema(m.faixa, 26)}</span><strong class="m">${m.nota}</strong></span>`}
  </li>`;
}
/* os três primeiros no pódio, com o segundo e o terceiro dos lados */
function podio(L) {
  const T = L.filter(m => m.pos != null).slice(0, 3), alt = [100, 76, 58];
  return `<ol class="dsf-podio" aria-hidden="true">${[1, 0, 2].map(i => T[i] ? `<li class="p${i + 1}${T[i].eu ? ' eu' : ''}"><span class="dsf-emb">${svgEmblema(T[i].faixa, 44)}</span><strong>${T[i].eu ? 'Você' : esc(T[i].apelido)}</strong><b style="height:${alt[i]}px"><em>${ordinal(T[i].pos)}</em><span class="m">${T[i].nota}</span></b></li>` : '').join('')}</ol>`;
}
function cartaoGrupo(g, mes) {
  const p = EST.placares[g.id], erro = EST.erros[g.id], nome = esc(p?.nome || g.nome), conv = `<button type="button" class="hj-guardar" data-acao="dsf-convidar" data-id="${g.id}">Convidar</button>`;
  if (!p) return `<section class="card s12 dsf dsf-grupo"><h2 class="dsf-nome">${nome}</h2><p class="muted">${erro ? esc(erro) : 'Buscando o placar…'}</p>${erro ? `<button type="button" class="btn" data-acao="dsf-atualizar">${ic('tendencia', 16)}Tentar de novo</button>` : ''}</section>`;
  const L = ranking(p.membros, mes), eu = L.find(m => m.eu), ult = p.trofeus.at(-1), n = L.filter(m => m.pos != null).length, acima = eu?.pos > 1 && L.filter(m => m.pos != null && m.nota > eu.nota).at(-1);
  const frase = p.total < 2 ? 'Só você por enquanto. Chame a galera pelo link.' : !eu?.pos ? 'Você ainda não apareceu este mês.' : `de ${n} em ${nomeMes(mes)}${L.some(m => !m.eu && m.pos === eu.pos) ? ', empatado' : ''}. ${acima ? `${plural(acima.nota - eu.nota, 'ponto', 'pontos')} para alcançar ${esc(acima.apelido)}.` : eu.pos === 1 ? 'Segura a liderança!' : ''}`;
  return `<section class="card cartao-roxo s12 g-heroi dsf dsf-topo" aria-labelledby="hD-${g.id}"><div class="gh-txt"><h2 id="hD-${g.id}" class="rotulo">${nome}</h2><div class="valor-heroi"><span>${eu?.pos ? `${ordinal(eu.pos)} lugar` : 'Bora?'}</span></div><p class="heroi-frase dsf-frase">${frase}</p><div class="hj-acao dz-uma">${conv}</div></div>${podio(L)}</section>
    <section class="card s12 dsf dsf-grupo" aria-label="Placar de ${nome}"><div class="card-cab"><h2>Placar de ${nomeMes(mes)}</h2><button type="button" class="link" data-acao="dsf-atualizar">Atualizar</button></div>
    <ol class="dsf-lista">${L.map(m => linhaMembro(m, mes)).join('')}</ol>
    ${ult ? `<p class="dsf-trofeu">${ic('coroa', 16)}<span>Campeão de ${nomeMes(ult.mes)}: <strong>${ult.eu ? 'você' : esc(ult.apelido)}</strong> com ${ult.nota}</span></p>` : ''}
    <div class="dsf-acoes">${linkAvisos()}<button type="button" class="link" data-acao="dsf-gerenciar" data-id="${g.id}">Apelido e sair</button></div></section>`;
}
/* a aba só existe quando a nuvem tem o desafio */
export const temDesafio = () => { conferir(); return jaSabe() === true; };
export function telaDesafio() {
  if (!temDesafio()) return '<section class="card s12"><p class="muted">Buscando o desafio…</p></section>';
  const mes = mesDe(hojeISO()), G = grupos();
  if (S.D.exemplo) return `<section class="card s12 dsf" aria-labelledby="hDsf"><h2 id="hDsf">Desafio entre amigos</h2><p class="muted">No exemplo não dá para desafiar amigos. Comece com os seus dados para criar um grupo.</p></section>`;
  if (G.length && Date.now() - EST.em > 60e3) setTimeout(() => sincronizar(), 0);
  if (!G.length) return `<section class="card cartao-roxo s12 g-heroi dsf dsf-topo" aria-labelledby="hDsf"><div class="gh-txt"><h2 id="hDsf" class="dz-perg">Quem fecha o mês com a maior Nota?</h2><p class="heroi-frase">Crie um grupo e chame a galera pelo link. Ninguém vê valores, só a nota e o fogo.</p><div class="hj-acao dz-uma"><button type="button" class="hj-guardar" data-acao="dsf-criar">Criar um desafio</button></div></div><span class="dsf-selo" aria-hidden="true">${svgEmblema('craque', 150)}</span></section>`;
  return `${G.map(g => cartaoGrupo(g, mes)).join('')}${G.length < MAX_GRUPOS ? `<div class="s12 dsf-mais"><button type="button" class="btn" data-acao="dsf-criar">${ic('mais', 18)}Outro desafio</button></div>` : ''}<p class="muted pequeno s12 dz-nota">${ic('cadeado', 14)} ${AVISO}</p>`;
}
/* a linha no cartão da Nota (Hoje): a posição no primeiro desafio */
export function linhaNoHoje() {
  if (jaSabe() !== true || S.D.exemplo) return '';
  const g = grupos()[0], p = g && EST.placares[g.id]; if (!p || p.total < 2) return '';
  const mes = mesDe(hojeISO()), eu = ranking(p.membros, mes).find(m => m.eu);
  return eu?.pos ? `<button type="button" class="nota-dsf" data-ir="racha" data-arg="desafio">${ic('coroa', 16)}<span>${ordinal(eu.pos)} lugar no desafio <strong>${esc(p.nome)}</strong></span>${ic('seta', 14)}</button>` : '';
}

/* ---------- criar ---------- */
export function abrirCriar() {
  if (grupos().length >= MAX_GRUPOS) return toast(`Dá para estar em até ${MAX_GRUPOS} desafios.`);
  abrirDialogo('Criar um desafio', AVISO, `<form data-form="dsf-criar" novalidate>
    ${campo({ id: 'dsf-nome', rotulo: 'Nome do grupo', ph: 'Galera da facul', attrs: 'maxlength="30"' })}
    ${campo({ id: 'dsf-apelido', rotulo: 'Seu apelido no grupo', valor: primeiroNome(), ph: 'como a galera te chama', attrs: 'maxlength="20"' })}${pe('Criar e chamar a galera')}`);
}
async function criar(f) {
  const nome = $('#dsf-nome').value.trim(), apelido = $('#dsf-apelido').value.trim();
  if (mostrarErros(f, { ...(!nome ? { 'dsf-nome': 'Dê um nome ao grupo.' } : {}), ...(!apelido ? { 'dsf-apelido': 'Escolha um apelido.' } : {}) })) return;
  const b = f.querySelector('[type=submit]'); b.disabled = true;
  try {
    const chave = minhaChave(S.D), p = await pedir('criar', { nome, apelido, pontos: pontosParaEnviar(S.D, hojeISO()) }, chave);
    S.D.desafio.grupos = [...grupos(), { id: p.id, nome: p.nome, apelido, entrou: hojeISO() }]; salvar();
    EST.placares[p.id] = p; EST.em = Date.now();
    abrirConvite(p.id, true); app.redesenhar();
  } catch (e) { b.disabled = false; mostrarErros(f, { 'dsf-nome': e.message }); }
}

/* ---------- convidar ---------- */
export function abrirConvite(id, novo = false) {
  const g = grupos().find(x => x.id === id); if (!g) return;
  const link = linkConvite(location.origin + location.pathname, id), txt = `Bora ver quem fecha ${nomeMes(mesDe(hojeISO()))} com a maior Nota no Tino? Entra no desafio "${g.nome}": ${link}`;
  abrirDialogo(novo ? 'Desafio criado!' : 'Chamar a galera', 'Quem abrir o link entra no grupo com um apelido.', `<div class="dsf-convite">
    <p class="dsf-link m" id="dsf-link">${esc(link)}</p>
    <div class="dsf-conv-ac"><a class="btn btn-primario" href="https://wa.me/?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener">${ic('conversa', 18)}Mandar no WhatsApp</a>
    ${navigator.share ? `<button type="button" class="btn" data-acao="dsf-compartilhar" data-id="${id}">${ic('compartilhar', 18)}Compartilhar</button>` : ''}
    <button type="button" class="btn" data-acao="dsf-copiar" data-id="${id}">${ic('lista', 18)}Copiar link</button></div></div>`);
}
const textoConvite = id => { const g = grupos().find(x => x.id === id); return { link: linkConvite(location.origin + location.pathname, id), nome: g?.nome || 'Desafio' }; };
export function copiar(id) { const { link } = textoConvite(id); navigator.clipboard?.writeText(link).then(() => toast('Link copiado.'), () => toast(link)); }
export function compartilhar(id) { const { link, nome } = textoConvite(id); navigator.share?.({ title: `Desafio ${nome}`, text: `Entra no desafio "${nome}" do Tino:`, url: link }).catch(() => {}); }

/* ---------- entrar pelo link ---------- */
export function guardarConviteDoEndereco() {
  const m = location.search.match(/[?&]desafio=([a-z2-9]{10})/i); if (!m) return;
  try { localStorage.setItem(CONVITE, m[1].toLowerCase()); } catch { /* segue */ }
  history.replaceState(null, '', location.pathname + location.hash);
}
export async function talvezConvite() {
  let id = null; try { id = localStorage.getItem(CONVITE); } catch { return; }
  if (!id || !S.D.pronto || document.querySelector('dialog[open]')) return;
  try { localStorage.removeItem(CONVITE); } catch { /* segue */ }
  if (!CODIGO_OK.test(id)) return;
  if (S.D.exemplo) return toast('Saia do exemplo e comece com os seus dados para entrar no desafio.');
  if (grupos().some(g => g.id === id)) { app.irPara('racha', 'desafio'); return sincronizar(true); }
  if (grupos().length >= MAX_GRUPOS) return toast(`Você já está em ${MAX_GRUPOS} desafios. Saia de um para entrar neste.`);
  try {
    const v = await pedir('ver', { id }, minhaChave(S.D)); salvar();
    if (v.cheio) return toast('Esse desafio já está cheio.');
    abrirDialogo(`Entrar no desafio ${esc(v.nome)}`, `${plural(v.total, 'pessoa já está', 'pessoas já estão')} no grupo. ${AVISO}`, `<form data-form="dsf-entrar" data-id="${id}" data-nome="${esc(v.nome)}" novalidate>
      ${campo({ id: 'dsf-apelido', rotulo: 'Seu apelido no grupo', valor: primeiroNome(), ph: 'como a galera te chama', attrs: 'maxlength="20"' })}${pe('Entrar no desafio')}`);
  } catch (e) { toast(e instanceof SemDesafio ? 'O desafio entre amigos ainda está chegando. Tente o link de novo mais tarde.' : e.message, 'erro'); }
}
async function entrar(f, id = f.dataset.id) {
  const apelido = $('#dsf-apelido').value.trim(); if (mostrarErros(f, !apelido ? { 'dsf-apelido': 'Escolha um apelido.' } : {})) return;
  const b = f.querySelector('[type=submit]'); b.disabled = true;
  try {
    const p = await pedir('entrar', { id, apelido, pontos: pontosParaEnviar(S.D, hojeISO()) }, minhaChave(S.D));
    const ja = grupos().find(g => g.id === id);
    if (ja) ja.apelido = apelido; else S.D.desafio.grupos = [...grupos(), { id, nome: p.nome, apelido, entrou: hojeISO() }];
    salvar(); EST.placares[id] = p; EST.em = Date.now();
    fecharDialogo(); toast(ja ? 'Apelido trocado.' : `Você entrou em ${p.nome}. Boa sorte!`); app.irPara('racha', 'desafio');
  } catch (e) { b.disabled = false; mostrarErros(f, { 'dsf-apelido': e.message }); }
}

/* ---------- apelido, sair e tirar alguém ---------- */
export function abrirGerenciar(id) {
  const g = grupos().find(x => x.id === id), p = EST.placares[id]; if (!g) return;
  const outros = p?.souDono ? p.membros.filter(m => !m.eu) : [];
  abrirDialogo(esc(p?.nome || g.nome), p?.souDono ? 'Você criou este desafio.' : '', `<form data-form="dsf-apelido" data-id="${id}" novalidate>
    ${campo({ id: 'dsf-apelido', rotulo: 'Seu apelido no grupo', valor: g.apelido, attrs: 'maxlength="20"' })}${pe('Trocar apelido')}
    ${outros.length ? `<h3 class="of-sub">Quem está no grupo</h3><ul class="dsf-ger">${outros.map(m => `<li><span>${esc(m.apelido)}</span><button type="button" class="btn btn-p" data-acao="dsf-tirar" data-id="${id}" data-membro="${m.id}">Tirar do grupo</button></li>`).join('')}</ul>` : ''}
    <div class="dsf-sair"><button type="button" class="btn btn-perigo" data-acao="dsf-sair" data-id="${id}">Sair do desafio</button></div>`);
}
export async function sair(id, b) {
  if (!b.classList.contains('confirmar')) { b.classList.add('confirmar'); b.textContent = 'Tocar de novo para sair'; setTimeout(() => { if (b.isConnected) { b.classList.remove('confirmar'); b.textContent = 'Sair do desafio'; } }, 5000); return; }
  b.disabled = true;
  try { await pedir('sair', { id }, minhaChave(S.D)); } catch (e) { if (!(e instanceof SemDesafio) && !/não existe/.test(e.message)) { b.disabled = false; return toast(e.message, 'erro'); } }
  const g = grupos().find(x => x.id === id);
  S.D.desafio.grupos = grupos().filter(x => x.id !== id); salvar(); delete EST.placares[id];
  fecharDialogo(); toast(`Você saiu de ${g?.nome || 'um desafio'}.`); app.redesenhar();
}
export async function tirar(id, membro, b) {
  b.disabled = true;
  try { EST.placares[id] = await pedir('remover', { id, membro }, minhaChave(S.D)); b.closest('li')?.remove(); toast('Tirei do grupo.'); app.redesenhar(); }
  catch (e) { b.disabled = false; toast(e.message, 'erro'); }
}

export const ENVIOS = { 'dsf-criar': criar, 'dsf-entrar': f => entrar(f), 'dsf-apelido': f => entrar(f) };
