/* Meu perfil e amigos: capa, foto, moldura, @, frase, selos, quem você segue e as conquistas de vocês.
   As contas ficam em ../perfil.js e a nuvem em nuvem/amigos.js. Nenhum valor em reais aparece ou sai daqui. */
import { $, ic, esc, campo, mostrarErros, plural, toast, fmtData } from '../util.js';
import { S, salvar } from '../estado.js';
import { hojeISO, diasEntre } from '../calculos.js';
import { app, abrirDialogo, fecharDialogo, topo, abas } from '../nucleo.js';
import { nuvem, estadoBot, avisosBot, canal } from '../bot.js';
import { minhaChave } from '../desafio.js';
import { svgChama, svgMisterio } from '../fogo.js';
import { svgEmblema } from '../emblema.js';
import { cartaoPix } from './amigos.js';
import { ofensiva, notaDoMes, nivelFogo, faixaNota } from '../ofensiva.js';
import { AVATARES, CAPAS, MOLDURAS, SELOS, ARROBA_OK, COD_OK, MAX_FOTO, limparArroba, selosDe, conquistasDe, fraseConquista, paraEnviar, avatar, linkPerfil, lerConvite, molduraAberta } from '../perfil.js';

const CONVITE = 'tino-app:seguir', NOTA_MIN = 60e3;
export const REACOES = [['boa', 'Boa!', 'certo'], ['bora', 'Bora!', 'raio'], ['orgulho', 'Que orgulho', 'coracao']];
const EST = { tem: null, dados: null, em: 0, erro: '', indo: null, enviado: '' };
const p = () => S.D.perfil, publicado = () => !!p().cod;
const naTela = () => location.hash.startsWith('#perfil') || location.hash.startsWith('#racha');
const pe = (t, i = 'ok') => `<div class="dlg-rodape"><button type="submit" class="btn btn-primario">${ic(i, 18)}${t}</button></div></form>`;

/* ---------- a nuvem ---------- */
async function pedir(rota, corpo = {}) {
  const n = await nuvem(); if (!n?.amigos) throw new Error('Os amigos ainda não estão ligados.');
  let r; try { r = await fetch(`${n.url}/amigos/${rota}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + minhaChave(S.D) }, body: JSON.stringify(corpo) }); } catch { throw new Error('Sem internet agora. Tente de novo daqui a pouco.'); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.erro || 'Não deu certo. Tente de novo.'), { campo: j.campo, semPerfil: j.semPerfil }); return j;
}
function conferir() { if (EST.tem === null) { EST.tem = false; nuvem().then(n => { EST.tem = !!n?.amigos; if (EST.tem && naTela()) app.redesenhar(); }).catch(() => {}); } return EST.tem; }
/* manda o perfil só quando mudou algo que os amigos veem */
export async function enviarPerfil(forcar = false) {
  if (S.D.exemplo || (!publicado() && !forcar)) return;
  const x = paraEnviar(S.D, hojeISO()), b = estadoBot(), bot = b.ligado && b.chave || '', marca = JSON.stringify(x) + bot; if (!forcar && marca === EST.enviado) return;
  const r = await pedir('salvar', { perfil: x, ...(bot ? { bot } : {}) });   /* sem bot aqui não quer dizer sem bot no outro aparelho */
  EST.enviado = marca; if (r.cod !== p().cod) { p().cod = r.cod; salvar(); }
}
export async function sincronizarAmigos(forcar = false) {
  if (S.D.exemplo || !S.D.pronto || !publicado() || !conferir()) return;
  if (EST.indo) return EST.indo; if (!forcar && Date.now() - EST.em < NOTA_MIN) return;
  EST.indo = (async () => {
    try { await enviarPerfil(); EST.dados = await pedir('lista'); EST.erro = ''; }
    catch (e) { EST.erro = e.message; if (e.semPerfil) EST.enviado = ''; }
    EST.em = Date.now(); EST.indo = null; if (naTela()) app.redesenhar();
  })(); return EST.indo;
}

/* ---------- pedaços ---------- */
const mini = (a, t) => avatar(a, t);
const quando = d => { const n = diasEntre(d, hojeISO()); return n <= 0 ? 'hoje' : n === 1 ? 'ontem' : n < 30 ? `há ${n} dias` : fmtData(d); };
const icConquista = c => c.t === 'fogo' ? svgChama(nivelFogo(c.n).id, 34) : c.t === 'nota' ? svgEmblema(faixaNota(c.n).id, 36) : `<span class="acao-ic t-${c.t === 'meta' ? 'menta' : 'rosa'}">${ic(c.t === 'meta' ? 'bandeira' : 'presente', 20)}</span>`;
const desenhoSelo = s => s.fogo ? svgChama(s.fogo, 46) : s.emblema ? svgEmblema(s.emblema, 46) : `<span class="pf-selo-ic t-${s.cor}">${ic(s.ic, 24)}</span>`;
function heroi(x, acoes, eu) {
  const n = x.pontos || {}, num = [n.fogo != null ? [n.fogo, n.fogo === 1 ? 'dia seguido' : 'dias seguidos'] : null, n.nota != null ? [n.nota, 'Nota do mês'] : null, [x.selos?.length || 0, x.selos?.length === 1 ? 'selo' : 'selos'], x.seguindo != null ? [x.seguindo, x.seguindo === 1 ? 'amigo' : 'amigos'] : null].filter(Boolean);
  return `<section class="card s12 pf-heroi" aria-labelledby="hPf"><div class="pf-capa capa-${x.capa}">${eu ? `<button type="button" class="pf-mudar" data-acao="pf-visual">${ic('editar', 16)}Mudar a capa</button>` : ''}</div>
    <div class="pf-topo"><div class="pf-foto">${avatar(x, 112, eu ? '' : `Foto de ${x.nome}`)}${eu ? `<label class="pf-cam">${ic('camera', 18)}<span class="sr-only">Trocar a foto</span><input type="file" id="pf-arquivo" accept="image/*"></label>` : ''}</div>
      <div class="pf-quem"><h2 id="hPf">${esc(x.nome || 'Seu nome')}</h2>${x.arroba ? `<p class="pf-arroba">@${esc(x.arroba)}</p>` : ''}</div></div>
    ${x.frase ? `<p class="pf-frase">${esc(x.frase)}</p>` : eu ? '<p class="pf-frase muted">Escreva uma frase. Ex.: juntando para conhecer o mar.</p>' : ''}
    <dl class="pf-num">${num.map(([v, t]) => `<div><dd class="m">${v}</dd><dt>${t}</dt></div>`).join('')}</dl>
    <div class="pf-acoes">${acoes}</div></section>`;
}
const selosLista = (ids, eu) => {
  const L = [...SELOS.filter(s => ids.includes(s.id)), ...(eu ? SELOS.filter(s => !ids.includes(s.id)) : [])];
  return `<ul class="pf-selos">${L.map(s => { const ok = ids.includes(s.id); return `<li class="${ok ? '' : 'falta'}">${s.fogo && !ok ? svgMisterio(46) : desenhoSelo(s)}<strong>${s.nome}</strong>${ok ? '' : `<small>${s.como}</small>`}</li>`; }).join('')}</ul>`;
};
const selosHtml = ids => ids.length ? `<section class="card" aria-labelledby="hSe"><div class="card-cab"><h2 id="hSe">Selos</h2><span class="muted">${ids.length}</span></div>${selosLista(ids, false)}</section>` : '';
const reacoes = (a, c) => { const minha = (a.reagi || []).includes(c.id); return minha ? `<p class="pf-reagiu">${ic('ok', 16)}Você reagiu <button type="button" class="link" data-acao="pf-reagir" data-cod="${a.cod}" data-id="${c.id}" data-tipo="">Tirar</button></p>` : `<div class="pf-reacoes">${REACOES.map(([t, n, i]) => `<button type="button" class="btn btn-p" data-acao="pf-reagir" data-cod="${a.cod}" data-id="${c.id}" data-tipo="${t}">${ic(i, 16)}${n}</button>`).join('')}</div>`; };
const conquista = (c, a, eu) => `<li>${a && !eu ? `<button type="button" class="pf-de" data-ir="perfil" data-arg="${a.cod}" aria-label="Ver o perfil de ${esc(a.nome)}">${mini(a, 40)}</button>` : icConquista(c)}<div><strong>${a && !eu ? `${esc(a.nome)}: ` : ''}${fraseConquista(c)}</strong><small>${quando(c.dia)}</small>${a ? reacoes(a, c) : recebidas(c)}</div>${a && !eu ? icConquista(c) : ''}</li>`;
const recebidas = c => { const L = (EST.dados?.recebi || []).filter(r => r.conquista === c.id); return L.length ? `<p class="pf-reagiu">${ic('coracao', 16)}${esc(L.slice(0, 2).map(r => `${r.de}: ${REACOES.find(x => x[0] === r.tipo)?.[1] || ''}`).join(' · '))}${L.length > 2 ? ` e mais ${L.length - 2}` : ''}</p>` : ''; };

/* ---------- a tela ---------- */
export function vPerfil(arg) {
  if (arg && COD_OK.test(arg) && arg !== p().cod) return vAmigo(arg);
  conferir(); const D = S.D, h = hojeISO(), o = ofensiva(D, h), n = notaDoMes(D, h.slice(0, 7), h), ids = selosDe(D, h), C = conquistasDe(D, h), A = EST.dados?.amigos || [];
  if (publicado()) setTimeout(() => sincronizarAmigos(), 0);
  const x = { ...p(), moldura: molduraAberta(p().moldura, o.recorde) ? p().moldura : 'nenhuma', pontos: { fogo: o.dias, ...(n ? { nota: n.nota, mes: n.mes } : {}) }, selos: ids, ...(publicado() && EST.dados ? { seguindo: A.length } : {}) };
  const P = EST.dados?.pedidos || [], am = arg === 'amigos', cab = `${topo('Meu perfil', am ? 'Quem você acompanha' : 'Do seu jeito, e sem nenhum valor em reais')}${abas([['perfil', 'Meu perfil'], ['perfil/amigos', `Amigos${P.length ? '<i class="tem-novo"></i><span class="sr-only"> (pedido novo)</span>' : ''}`]], am ? 'perfil/amigos' : 'perfil', 'Meu perfil')}`;
  if (am) return `${cab}<div class="grid entrar perfil perfil-tela">${blocoAmigos(A)}</div>`;
  return `${cab}<div class="grid entrar perfil perfil-tela">
    ${heroi(x, `<button type="button" class="btn btn-primario" data-acao="pf-editar">${ic('editar', 18)}Editar perfil</button><button type="button" class="btn" data-acao="pf-visual">${ic('estrela', 18)}Personalizar</button>`, true)}
    ${conquistasCard(ids, C, o)}${cartaoPix()}
  </div>`;
}
/* três em destaque: o maior fogo, o maior emblema e o resto do mais raro para o mais comum */
function destaques(ids) {
  const L = SELOS.filter(s => ids.includes(s.id)).reverse(), um = [L.find(s => s.fogo), L.find(s => s.emblema)].filter(Boolean);
  return [...um, ...L.filter(s => !um.includes(s) && !s.fogo), ...L.filter(s => !um.includes(s) && s.fogo)].slice(0, 3);
}
function conquistasCard(ids, C, o) {
  const L = destaques(ids), R = EST.dados?.recebi || [], c = C.find(x => R.some(r => r.conquista === x.id)), falta = o.proximoMarco ? o.proximoMarco - o.dias : 0;
  return `<section class="card s7 pf-cq" aria-labelledby="hCo"><div class="card-cab"><h2 id="hCo">Conquistas</h2><button type="button" class="link" data-acao="pf-conquistas">Ver todas</button></div>
    ${L.length ? `<ul class="pf-tres">${L.map(s => `<li>${desenhoSelo(s)}<strong>${s.nome}</strong></li>`).join('')}</ul>` : '<p class="muted">Com 3 dias seguidos anotando, a primeira aparece aqui.</p>'}
    ${c ? `<div class="pf-recado">${recebidas(c)}<small class="muted">${fraseConquista(c)}</small></div>` : ''}
    ${falta ? `<p class="pf-prox"><span>Próxima: <strong>${o.proximoMarco} dias seguidos</strong></span><span class="muted">${falta === 1 ? 'falta 1 dia' : `faltam ${falta} dias`}</span></p><div class="barra" role="img" aria-label="${o.dias} de ${o.proximoMarco} dias"><i style="width:${Math.round(o.dias / o.proximoMarco * 100)}%"></i></div>` : ''}</section>`;
}
export function abrirConquistas() {
  const D = S.D, h = hojeISO(), ids = selosDe(D, h), C = conquistasDe(D, h);
  abrirDialogo('Conquistas', `${ids.length} de ${SELOS.length} selos`, `${selosLista(ids, true)}${C.length ? `<h3 class="pf-quando">Quando foi</h3><ul class="pf-conq">${C.map(c => conquista(c, null, true)).join('')}</ul>` : ''}`);
}
/* ---------- os avisos de amigos e do desafio ---------- */
const AVISOS = { reacao: 'Quando alguém reage a uma conquista sua', passou: 'Quando alguém passa você no desafio', campeao: 'Quem ganhou o mês no desafio' };
let CANAL = 'WhatsApp'; nuvem().then(n => { if (n) CANAL = canal(n); }).catch(() => {});
const canalBot = () => estadoBot().ligado && estadoBot().canal || CANAL;
export const linkAvisos = () => `<button type="button" class="link av-link" data-acao="av-amigos">Avisos no ${canalBot()}</button>`;
async function abrirAvisos(b) {
  const c = canalBot();
  if (!estadoBot().ligado) return abrirDialogo(`Avisos no ${c}`, 'Uma reação, alguém que passou você, quem ganhou o mês: o Tino te avisa na conversa.', `<p>Para receber, ligue o Tino no ${c}.</p><div class="dlg-rodape"><button type="button" class="btn btn-primario" data-acao="dois-ligar-bot">Ligar no ${c}</button></div>`);
  b.disabled = true; let nao; try { nao = await avisosBot(); } catch { return toast('Não consegui falar com a nuvem agora. Tente de novo.', 'erro'); } finally { b.disabled = false; }
  abrirDialogo(`Avisos no ${c}`, 'O que você quer saber dos amigos.', `<form data-form="av-amigos" novalidate><div class="dz-avisos">${Object.entries(AVISOS).map(([id, t]) => `<label class="caixa-check"><input type="checkbox" name="av-am" value="${id}"${nao.includes(id) ? '' : ' checked'}><span>${t}</span></label>`).join('')}</div>
    <p class="muted pequeno">${ic('cadeado', 14)} O aviso diz só quem foi e o que aconteceu, sem valores. "Passou você" vem no máximo uma vez por dia. Das 22h às 9h ele espera.</p>${pe('Salvar')}`);
}
async function salvarAvisos(f) {
  const b = f.querySelector('[type=submit]'); b.disabled = true;
  try { await avisosBot([...f.querySelectorAll('[name=av-am]:not(:checked)')].map(x => x.value)); fecharDialogo(); toast('Salvo.', 'ok'); }
  catch { b.disabled = false; toast('Não consegui salvar agora. Tente de novo.', 'erro'); }
}
function blocoAmigos(A) {
  if (S.D.exemplo) return '<section class="card s12"><h2>Amigos</h2><p class="muted">No exemplo não dá para seguir ninguém. Comece com os seus dados para criar o seu perfil.</p></section>';
  if (!EST.tem) return '';
  if (!publicado()) return `<section class="card s12 pf-convida" aria-labelledby="hAm"><h2 id="hAm">Siga os seus amigos</h2><p>Escolha um @ e chame quem você quer acompanhar. Vocês veem os dias seguidos, os selos e as conquistas um do outro. <strong>Dinheiro, nunca.</strong></p><button type="button" class="btn btn-primario" data-acao="pf-publicar">${ic('pessoas', 18)}Escolher o meu @</button></section>`;
  const P = EST.dados?.pedidos || [], nov = A.flatMap(a => a.conquistas.map(c => ({ a, c }))).sort((x, y) => y.c.dia.localeCompare(x.c.dia)).slice(0, 8);
  return `<div class="pf-col ${nov.length ? 's5' : 's12'}">${P.length ? `<section class="card" aria-labelledby="hPe"><h2 id="hPe">${plural(P.length, 'pessoa quer', 'pessoas querem')} seguir você</h2><ul class="pf-pedidos">${P.map(a => `<li><span class="pf-letra" aria-hidden="true">${esc((a.nome || '?').charAt(0).toUpperCase())}</span><div><strong>${esc(a.nome)}</strong><small>@${esc(a.arroba)}</small></div><span class="pf-bts"><button type="button" class="btn btn-p btn-primario" data-acao="pf-aceitar" data-cod="${a.cod}">Aceitar</button><button type="button" class="btn btn-p" data-acao="pf-recusar" data-cod="${a.cod}" aria-label="Recusar ${esc(a.nome)}">Recusar</button></span></li>`).join('')}</ul><p class="muted">Quem você aceita vê o seu perfil, e você vê o dessa pessoa.</p></section>` : ''}
    <section class="card" aria-labelledby="hAm"><div class="card-cab"><h2 id="hAm">Amigos</h2><button type="button" class="btn btn-p" data-acao="pf-achar">${ic('mais', 16)}Seguir</button></div>
      ${EST.erro ? `<p class="muted">${esc(EST.erro)} <button type="button" class="link" data-acao="pf-atualizar">Tentar de novo</button></p>` : !EST.dados ? '<p class="muted" role="status">Buscando os seus amigos…</p>' : A.length ? `<ul class="pf-fila">${A.map(a => `<li><button type="button" data-ir="perfil" data-arg="${a.cod}">${mini(a, 60)}<span>${esc(a.nome.split(' ')[0])}</span></button></li>`).join('')}</ul>` : '<p class="muted">Ninguém por aqui ainda. Mande o seu link para um amigo.</p>'}
      <div class="pf-chama"><button type="button" class="btn btn-primario" data-acao="pf-convidar">${ic('compartilhar', 18)}Mandar o meu link</button>${linkAvisos()}</div></section></div>
    ${nov.length ? `<section class="card s7" aria-labelledby="hNo"><h2 id="hNo">Novidades dos amigos</h2><ul class="pf-conq">${nov.map(({ a, c }) => conquista(c, a)).join('')}</ul></section>` : ''}`;
}
function vAmigo(cod) {
  conferir(); const a = EST.dados?.amigos.find(x => x.cod === cod), voltar = `<button type="button" class="btn" data-ir="perfil" data-arg="amigos">${ic('voltar', 18)}Voltar</button>`;
  if (!a) {
    if (publicado() && !EST.dados && !EST.erro) { setTimeout(() => sincronizarAmigos(), 0); return `${topo('Perfil', '', voltar)}<p class="muted" role="status">Buscando…</p>`; }
    if (EST.tem) setTimeout(() => location.hash === '#perfil/' + cod && !$('#dialogo').open && abrirConvite({ cod }), 0);
    return `${topo('Perfil', '', voltar)}<section class="card"><h2>Vocês ainda não se seguem</h2><p class="muted">O perfil aparece depois que a pessoa aceita o seu pedido.</p><button type="button" class="btn btn-primario" data-acao="pf-abrir-convite" data-cod="${cod}">${ic('pessoas', 18)}Ver o convite</button></section>`;
  }
  return `${topo(esc(a.nome), 'Vocês se seguem', voltar)}<div class="tela-pilha entrar perfil">${heroi(a, `<button type="button" class="btn" data-acao="pf-opcoes" data-cod="${cod}">${ic('pontos', 18)}Opções</button>`, false)}
    ${selosHtml(a.selos)}
    <section class="card" aria-labelledby="hCo"><h2 id="hCo">Conquistas</h2>${a.conquistas.length ? `<ul class="pf-conq">${a.conquistas.map(c => conquista(c, a, true)).join('')}</ul>` : '<p class="muted">Ainda sem conquistas para mostrar.</p>'}</section></div>`;
}
/* a foto no menu */
export const fotoMenu = () => avatar({ ...p(), moldura: molduraAberta(p().moldura, ofensiva(S.D, hojeISO()).recorde) ? p().moldura : 'nenhuma' }, 26);

/* ---------- editar ---------- */
const chave = (id, t, x) => `<label class="pf-chave"><input type="checkbox" id="pf-m-${id}" ${p().mostra[id] ? 'checked' : ''}><span><strong>${t}</strong><small>${x}</small></span></label>`;
function formulario(titulo, sub, publicar) {
  abrirDialogo(titulo, sub, `<form data-form="${publicar ? 'pf-publicar' : 'pf-editar'}" novalidate>
    ${campo({ id: 'pf-nome', rotulo: 'Nome ou apelido', valor: p().nome, attrs: 'maxlength="30" autocomplete="nickname"' })}
    ${EST.tem && !S.D.exemplo ? campo({ id: 'pf-arroba', rotulo: 'Seu @', valor: p().arroba, pre: '@', ph: 'ana.silva', attrs: 'maxlength="20" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off"', dica: publicar || publicado() ? 'é por ele que os amigos acham você' : 'opcional: só precisa para seguir amigos' }) : ''}
    ${campo({ id: 'pf-frase', rotulo: 'Uma frase', valor: p().frase, ph: 'Juntando para conhecer o mar', attrs: 'maxlength="80"' })}
    ${EST.tem && !S.D.exemplo ? `<fieldset class="pf-mostra"><legend>O que os seus amigos veem</legend>${chave('fogo', 'Dias seguidos', 'a sua ofensiva')}${chave('nota', 'Nota do mês', 'de 0 a 1000')}${chave('selos', 'Selos', 'os que você já ganhou')}${chave('conquistas', 'Conquistas', 'com a data de cada uma')}</fieldset>
    <p class="muted pequeno">${ic('cadeado', 14)} Só quem você aceita vê o perfil. Valores em reais nunca aparecem.</p>` : ''}
    ${!publicar && publicado() ? '<p><button type="button" class="link" data-acao="pf-sair">Tirar o meu perfil do ar</button></p>' : ''}${pe(publicar ? 'Criar o meu perfil' : 'Salvar')}`);
}
export const abrirEditar = () => formulario('Editar perfil', '', false), abrirPublicar = () => formulario('Escolha o seu @', 'É assim que os amigos vão achar você.', true);
async function salvarForm(f, publicar) {
  const nome = $('#pf-nome').value.trim(), at = $('#pf-arroba'), arroba = at ? limparArroba(at.value) : p().arroba, precisa = publicar || publicado();
  if (mostrarErros(f, { ...(!nome ? { 'pf-nome': 'Escreva um nome ou apelido.' } : {}), ...(at && (arroba || precisa) && !ARROBA_OK.test(arroba) ? { 'pf-arroba': 'Use de 4 a 20 letras ou números, sem espaço.' } : {}) })) return;
  const antes = structuredClone(p()), b = $('[type=submit]', f); b.disabled = true;
  Object.assign(p(), { nome, arroba, frase: $('#pf-frase').value.trim().slice(0, 80) }); if (at) for (const k of Object.keys(p().mostra)) p().mostra[k] = $('#pf-m-' + k).checked;
  try { if (precisa) await enviarPerfil(true); }
  catch (e) { S.D.perfil = antes; b.disabled = false; return mostrarErros(f, { [e.campo === 'nome' ? 'pf-nome' : 'pf-arroba']: e.message }); }
  salvar(); fecharDialogo(); toast(publicar ? 'Seu perfil está pronto. Chame os amigos!' : 'Perfil salvo.'); EST.em = 0; app.redesenhar(); if (publicar) seguirPendente();
}
const mandar = () => enviarPerfil().catch(e => toast(`Salvei aqui. ${e.message}`, 'erro'));

/* ---------- personalizar: capa, Tino e moldura ---------- */
export function abrirVisual() {
  const r = ofensiva(S.D, hojeISO()).recorde, g = (t, id, itens) => `<fieldset class="pf-esc"><legend>${t}</legend><div class="pf-ops ops-${id}">${itens.join('')}</div></fieldset>`;
  const op = (id, v, nome, desenho, extra = '', off = false) => `<label class="pf-op${off ? ' fechada' : ''}"><input type="radio" name="pf-${id}" value="${v}" ${p()[id] === v ? 'checked' : ''} ${off ? 'disabled' : ''}><span>${desenho}</span><small>${nome}${extra ? `<br>${extra}` : ''}</small></label>`;
  abrirDialogo('Personalizar', 'Toque para escolher. Já vale na hora.', `<div class="pf-visual" id="pfVisual">
    ${g('Capa', 'capa', CAPAS.map(([v, n]) => op('capa', v, n, `<i class="pf-mcapa capa-${v}"></i>`)))}
    ${g('Foto', 'avatar', AVATARES.map(([v, n]) => op('avatar', v, n, avatar({ avatar: v }, 60))))}
    ${p().foto ? `<p class="muted pequeno">Você está usando uma foto. <button type="button" class="link" data-acao="pf-sem-foto">Tirar a foto e usar o Tino</button></p>` : ''}
    ${g('Moldura', 'moldura', MOLDURAS.map(m => op('moldura', m.id, m.de > r ? 'Surpresa' : m.nome, avatar({ ...p(), moldura: m.de > r ? 'nenhuma' : m.id }, 56), m.de > r ? `com ${m.de} dias` : '', m.de > r)))}
    <p class="muted pequeno">As molduras abrem com a sua ofensiva. Seu recorde: ${plural(r, 'dia seguido', 'dias seguidos')}.</p></div>
    <div class="dlg-rodape"><button type="button" class="btn btn-primario" data-acao="fechar-dialogo">${ic('ok', 18)}Pronto</button></div>`);
}
let espera; document.addEventListener('change', ev => {
  const e = ev.target; if (e.id === 'pf-arquivo') { const f = e.files[0]; e.value = ''; if (f) abrirRecorte(f); return; }
  const m = /^pf-(capa|avatar|moldura)$/.exec(e.name || ''); if (!m) return;
  p()[m[1]] = e.value; salvar(); app.redesenhar(); clearTimeout(espera); espera = setTimeout(mandar, 1200);
});
export function semFoto() { p().foto = ''; salvar(); app.redesenhar(); abrirVisual(); mandar(); }

/* ---------- a foto: recorta num quadrado neste aparelho; refazer a imagem também tira o local e a data da foto ---------- */
let REC = null;
async function abrirRecorte(f) {
  if (!/^image\//.test(f.type || 'image/') || f.size > 30e6) return toast('Escolha uma foto de até 30 MB.', 'erro');
  let img; try { img = await createImageBitmap(f); } catch { return toast('Não consegui abrir essa imagem. Tente uma foto JPG ou PNG.', 'erro'); }
  REC = { img, z: 1, x: .5, y: .5 };
  abrirDialogo('Sua foto', 'Arraste para ajeitar.', `<form data-form="pf-foto" novalidate><canvas id="pfCorte" width="320" height="320" tabindex="0" role="img" aria-label="Sua foto recortada. Use as setas para mover"></canvas>
    <div class="campo"><label for="pf-zoom">Aproximar</label><input type="range" id="pf-zoom" min="1" max="3" step="0.02" value="1"></div>${pe('Usar esta foto')}`);
  const c = $('#pfCorte'); let ult = null; pinta();
  const anda = (dx, dy) => { const l = lado(); REC.x -= dx * l / REC.img.width; REC.y -= dy * l / REC.img.height; pinta(); };
  c.addEventListener('pointerdown', e => { ult = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); });
  c.addEventListener('pointermove', e => { if (!ult) return; const w = c.clientWidth; anda((e.clientX - ult[0]) / w, (e.clientY - ult[1]) / w); ult = [e.clientX, e.clientY]; });
  c.addEventListener('pointerup', () => { ult = null; }); c.addEventListener('pointercancel', () => { ult = null; });
  c.addEventListener('keydown', e => { const k = { ArrowLeft: [.05, 0], ArrowRight: [-.05, 0], ArrowUp: [0, .05], ArrowDown: [0, -.05] }[e.key]; if (k) { e.preventDefault(); anda(...k); } });
  $('#pf-zoom').addEventListener('input', e => { REC.z = +e.target.value; pinta(); });
}
const lado = () => Math.min(REC.img.width, REC.img.height) / REC.z;
function pinta() {
  const { img } = REC, l = lado(), c = $('#pfCorte'); if (!c) return; const pr = (v, t) => Math.min(1 - l / 2 / t, Math.max(l / 2 / t, v)); REC.x = pr(REC.x, img.width); REC.y = pr(REC.y, img.height);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 320, 320); x.imageSmoothingQuality = 'high'; x.drawImage(img, REC.x * img.width - l / 2, REC.y * img.height - l / 2, l, l, 0, 0, 320, 320);
}
function salvarFoto() {
  const c = $('#pfCorte'); let q = .86, u = c.toDataURL('image/jpeg', q); while (u.length > MAX_FOTO && q > .3) { q -= .08; u = c.toDataURL('image/jpeg', q); }
  if (u.length > MAX_FOTO) return toast('Essa foto ficou grande demais. Tente outra.', 'erro');
  p().foto = u; REC = null; salvar(); fecharDialogo(); toast('Foto nova no ar.'); app.redesenhar(); mandar();
}

/* ---------- seguir ---------- */
const meuLink = () => linkPerfil(location.href, p().cod);
export async function convidar() {
  const url = meuLink(), text = 'Me segue no Tino? A gente acompanha a ofensiva um do outro (e ninguém vê dinheiro):';
  if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ text, url }); } catch { /* a pessoa desistiu */ } return; }
  abrirDialogo('Chamar um amigo', 'Quem abrir o link pede para seguir você. Aí é só aceitar.', `<div class="campo"><label for="pf-link">Seu link</label><input id="pf-link" readonly value="${esc(url)}"></div><div class="dlg-rodape pf-lado"><button type="button" class="btn" data-acao="pf-copiar">${ic('copiar', 18)}Copiar o link</button><a class="btn btn-primario" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(text + '\n' + url)}">${ic('conversa', 18)}Mandar no WhatsApp</a></div>`);
}
const copiar = () => navigator.clipboard?.writeText(meuLink()).then(() => toast('Link copiado.'), () => toast('Não consegui copiar. Segure o link para copiar.', 'erro'));
export const abrirAchar = () => abrirDialogo('Seguir alguém', 'Peça o @ ou o link para a pessoa.', `<form data-form="pf-achar" novalidate>${campo({ id: 'pf-quem', rotulo: '@ ou link', ph: '@ana.silva', attrs: 'autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off"' })}${pe('Procurar', 'seta')}`);
async function achar(f) {
  const c = lerConvite($('#pf-quem').value); if (mostrarErros(f, !c ? { 'pf-quem': 'Escreva o @ da pessoa ou cole o link dela.' } : {})) return;
  const b = $('[type=submit]', f); b.disabled = true; try { const v = await pedir('ver', c); mostraConvite(v); } catch (e) { b.disabled = false; mostrarErros(f, { 'pf-quem': e.message }); }
}
export async function abrirConvite(c) {
  if (S.D.exemplo) return toast('No exemplo não dá para seguir ninguém. Comece com os seus dados.', 'erro');
  if (!publicado()) { try { sessionStorage.setItem(CONVITE, JSON.stringify(c)); } catch { /* segue */ } return formulario('Escolha o seu @', 'Para seguir alguém, crie o seu perfil. Leva 10 segundos.', true); }
  try { mostraConvite(await pedir('ver', c)); } catch (e) { toast(e.message, 'erro'); }
}
function seguirPendente() { let c = null; try { c = JSON.parse(sessionStorage.getItem(CONVITE)); sessionStorage.removeItem(CONVITE); } catch { /* sem convite */ } if (c) abrirConvite(c); }
function mostraConvite(v) {
  const d = `data-cod="${v.cod}"`;
  abrirDialogo(v.amigo ? 'Vocês já se seguem' : v.pediu ? 'Quer seguir você' : 'Seguir no Tino', '', `<div class="pf-conv"><span class="pf-letra grande" aria-hidden="true">${esc((v.nome || '?').charAt(0).toUpperCase())}</span><h3>${esc(v.nome)}</h3><p class="pf-arroba">@${esc(v.arroba)}</p>
    <p class="muted">${v.amigo ? '' : v.pedi ? 'Pedido enviado. Quando a pessoa aceitar, vocês veem o perfil um do outro.' : 'Se vocês dois toparem, cada um vê os dias seguidos, os selos e as conquistas do outro. Valores em reais, nunca.'}</p></div>
    <div class="dlg-rodape">${v.amigo ? `<button type="button" class="btn btn-primario" data-ir="perfil" data-arg="${v.cod}">Ver o perfil</button>` : v.pedi ? `<button type="button" class="btn" data-acao="fechar-dialogo">Fechar</button>` : `<button type="button" class="btn btn-primario" data-acao="${v.pediu ? 'pf-aceitar' : 'pf-pedir'}" ${d}>${ic('pessoas', 18)}${v.pediu ? 'Aceitar' : 'Seguir'}</button>`}</div>`);
}
async function fazer(b, rota, msg, corpo = {}) {
  b.disabled = true; try { const r = await pedir(rota, { cod: b.dataset.cod, ...corpo }); fecharDialogo(); if (msg) toast(typeof msg === 'function' ? msg(r) : msg); await sincronizarAmigos(true); return r; } catch (e) { b.disabled = false; toast(e.message, 'erro'); }
}
function opcoes(cod) {
  const a = EST.dados?.amigos.find(x => x.cod === cod); if (!a) return;
  abrirDialogo(esc(a.nome), 'A pessoa não recebe aviso.', `<div class="pf-op2"><button type="button" class="btn" data-acao="pf-tirar" data-cod="${cod}">Deixar de seguir</button><p class="muted pequeno">Vocês param de ver o perfil um do outro.</p><button type="button" class="btn btn-perigo" data-acao="pf-bloquear" data-cod="${cod}">Bloquear</button><p class="muted pequeno">Além disso, a pessoa não consegue mais achar você nem pedir para seguir.</p></div>`);
}
async function reagir(b) {
  const a = EST.dados?.amigos.find(x => x.cod === b.dataset.cod), { id, tipo } = b.dataset; if (!a) return; const antes = a.reagi;
  a.reagi = tipo ? [...antes, id] : antes.filter(x => x !== id); app.redesenhar();
  try { await pedir('reagir', { cod: a.cod, conquista: id, tipo }); } catch (e) { a.reagi = antes; app.redesenhar(); toast(e.message, 'erro'); }
}
async function sair(b) {
  if (!b.classList.contains('confirmar')) { b.classList.add('confirmar'); b.textContent = 'Tocar de novo: apaga o @, os amigos e as reações'; return; }
  b.disabled = true; try { await pedir('apagar'); Object.assign(p(), { cod: '', arroba: '' }); Object.assign(EST, { dados: null, em: 0, enviado: '' }); salvar(); fecharDialogo(); toast('Seu perfil saiu do ar. A foto e os selos continuam só com você.'); app.redesenhar(); } catch (e) { b.disabled = false; toast(e.message, 'erro'); }
}
/* chegou pelo link sem ter Tino ainda: o convite espera as perguntas do começo */
export function guardarConvite() { const c = /^#perfil\/([a-z2-9]{10})$/.exec(location.hash); if (c && !S.D.pronto) try { sessionStorage.setItem(CONVITE, JSON.stringify({ cod: c[1] })); } catch { /* segue */ } }
export function talvezSeguir() { if (!S.D.pronto || S.D.exemplo || $('#dialogo').open || !conferir()) return; let tem = false; try { tem = !!sessionStorage.getItem(CONVITE); } catch { /* sem */ } if (tem && !location.hash.startsWith('#perfil')) seguirPendente(); }

export const ACOES = {
  'av-amigos': abrirAvisos,
  'pf-conquistas': abrirConquistas, 'pf-editar': abrirEditar, 'pf-publicar': abrirPublicar, 'pf-visual': abrirVisual, 'pf-sem-foto': semFoto, 'pf-convidar': convidar, 'pf-copiar': copiar, 'pf-achar': abrirAchar, 'pf-atualizar': () => sincronizarAmigos(true),
  'pf-abrir-convite': b => abrirConvite({ cod: b.dataset.cod }), 'pf-opcoes': b => opcoes(b.dataset.cod), 'pf-reagir': reagir, 'pf-sair': sair,
  'pf-pedir': b => fazer(b, 'pedir', r => r.amigo ? 'Agora vocês se seguem!' : 'Pedido enviado.'), 'pf-aceitar': b => fazer(b, 'aceitar', 'Agora vocês se seguem!'), 'pf-recusar': b => fazer(b, 'recusar', 'Pedido recusado.'),
  'pf-tirar': async b => { if (await fazer(b, 'tirar', 'Vocês não se seguem mais.')) app.irPara('perfil', 'amigos'); }, 'pf-bloquear': async b => { if (await fazer(b, 'bloquear', 'Pessoa bloqueada.')) app.irPara('perfil', 'amigos'); },
};
export const ENVIOS = { 'av-amigos': salvarAvisos, 'pf-editar': f => salvarForm(f, false), 'pf-publicar': f => salvarForm(f, true), 'pf-foto': salvarFoto, 'pf-achar': achar };
