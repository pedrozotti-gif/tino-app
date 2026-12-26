/* Tino a dois, a tela: criar a casa, convidar, ver os gastos juntos, acertar o mês e os objetivos da casa. As contas e a nuvem ficam em ../dois.js. */
import { $, $$, ic, esc, campo, mostrarErros, parseValor, valorInput, fmt, fmt0, cap, nomeMes, plural, novoId, fmtData, toast } from '../util.js';
import { S, salvar } from '../estado.js';
import { hojeISO, mesDe } from '../calculos.js';
import { app, topo, abrirDialogo, fecharDialogo, mudou } from '../nucleo.js';
import { temNuvem } from './backup.js';
import * as K from '../dois.js';

const CONVITE = 'tino-app:dois-convite', dm = d => fmtData(d).slice(0, 5), M = v => `<span class="m">${fmt0(v)}</span>`;
const pe = (t, antes = '') => `<div class="dlg-rodape">${antes}<button type="submit" class="btn btn-primario">${ic('ok', 18)}${t}</button></div></form>`;
const ini = n => `<span class="rc-ini" aria-hidden="true">${esc(String(n).slice(0, 1).toUpperCase())}</span>`;
const eu = () => S.D.dois?.eu, primeiroNome = () => String(S.D.perfil?.nome || '').trim().split(/\s+/)[0].slice(0, 20);
const nomeDe = (doc, id) => id === eu() ? 'você' : esc(doc.pessoas[id]?.nome || 'quem saiu');
const DA_CASA = ['moradia', 'contas', 'comida', 'mercado', 'casa'];
const sugeridas = () => S.D.orcamento.map(c => c.id).filter(id => DA_CASA.includes(id));
const noDois = () => location.hash.startsWith('#dois');

/* chegou coisa nova: só redesenha se a pessoa está nesta tela e não está escrevendo */
K.ouvintes.add(m => {
  if (m === 'acabou') { toast('O Tino a dois foi encerrado. Seus gastos continuam aqui.'); if (noDois()) app.redesenhar(); return; }
  if (noDois() && m !== 'ok' && !document.querySelector('dialog[open]') && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) app.redesenhar();
});

const caixasCats = marcadas => `<fieldset class="dois-cats"><legend>O que aparece para vocês</legend><p class="muted pequeno">Os gastos novos destas categorias entram sozinhos. O resto continua só seu.</p><div class="dois-cats-l">${S.D.orcamento.map(c => `<label class="caixa-check"><input type="checkbox" name="dois-cat" value="${esc(c.id)}"${marcadas.includes(c.id) ? ' checked' : ''}><span>${esc(c.nome)}</span></label>`).join('')}</div></fieldset>`;
const lerCats = f => $$('[name=dois-cat]:checked', f).map(x => x.value);

/* ---------- a tela ---------- */
export function vDois() {
  const D = S.D, cab = topo('Tino a dois', 'Os gastos da casa juntos, o resto só seu');
  if (!D.dois) return `${cab}<div class="tela-pilha entrar"><section class="card dois-inicio" aria-labelledby="hDi"><span class="acao-ic">${ic('casa', 24)}</span><h2 id="hDi">Cuidem da casa juntos</h2>
    <p>Para casal, família ou quem divide o apê. Cada um usa o próprio Tino e vocês veem juntos só o que é da casa.</p>
    <ul class="dois-pontos"><li>${ic('ok', 18)}<span><strong>Cada um escolhe o que mostra.</strong> Renda, saldo e os outros gastos não aparecem para ninguém.</span></li>
      <li>${ic('dividir', 18)}<span><strong>O Tino faz o acerto do mês.</strong> Quem pagou mais, quem passa quanto para quem.</span></li>
      <li>${ic('bandeira', 18)}<span><strong>Objetivos da casa.</strong> A viagem ou o sofá, com a parte que cada um guardou.</span></li></ul>
    ${D.exemplo ? '<p class="muted">No exemplo não dá para convidar alguém. Comece com os seus dados para usar.</p>'
    : temNuvem() ? `<div class="dados-acoes"><button type="button" class="btn btn-primario" data-acao="dois-criar">${ic('pessoas', 18)}Criar e convidar</button><button type="button" class="btn" data-acao="dois-tenho">Recebi um convite</button></div>` : '<p class="muted">Precisa de internet para começar. Tente de novo em instantes.</p>'}
    <p class="muted pequeno">${ic('cadeado', 14)} O que é da casa vai trancado para a nuvem: só abre quem tem o convite. <a class="link" href="privacidade.html">Como funciona</a></p></section></div>`;
  const e = K.estadoDois(), doc = e.doc, h = hojeISO(), mes = mesDe(h), c = K.contaDoMes(doc, mes), P = c.pessoas, metas = K.metasDaCasa(doc), abertos = K.mesesEmAberto(doc, mes), div = K.partes(doc), so = P.length < 2;
  const nome = esc(doc.casa.casa?.nome || 'Nossa casa');
  const linhaPassa = (p, m) => `<li><span>${p.de === eu() ? `Você passa <strong class="m">${fmt(p.valor)}</strong> para ${nomeDe(doc, p.para)}` : `${cap(nomeDe(doc, p.de))} passa <strong class="m">${fmt(p.valor)}</strong> para ${nomeDe(doc, p.para)}`}</span><button type="button" class="btn" data-acao="dois-acertar" data-mes="${m}" data-de="${p.de}" data-para="${p.para}" data-valor="${p.valor}">${ic('ok', 18)}Acertado</button></li>`;
  const heroi = `<section class="card heroi-area dois-heroi" aria-labelledby="hDh"><h2 id="hDh">${nome} em ${nomeMes(mes)}</h2><p class="dois-total m">${fmt0(c.total)}</p>
    <ul class="dois-quem">${P.map(p => `<li>${ini(p.nome)}<span><strong>${esc(p.nome)}${p.id === eu() ? ' (você)' : ''}</strong><small>pagou <span class="m">${fmt0(p.pagou)}</span>${so ? '' : `, a parte é <span class="m">${fmt0(p.parte)}</span>`}</small></span></li>`).join('')}</ul></section>`;
  const convite = so ? `<section class="card dois-falta" aria-labelledby="hDc"><h2 id="hDc">Falta chamar a outra pessoa</h2><p>Mande o convite. Quem abrir escolhe o que quer mostrar e entra.</p><button type="button" class="btn btn-primario" data-acao="dois-convidar">${ic('conversa', 18)}Mandar o convite</button></section>` : '';
  const acerto = so ? '' : `<section class="card" aria-labelledby="hDa"><div class="card-cab"><h2 id="hDa">Acerto do mês</h2><button type="button" class="link" data-acao="dois-divisao">${div.igual ? 'Dividido igual' : P.map(p => `${Math.round(div.de[p.id] * 100)}%`).join(' e ')}</button></div>
    ${c.passa.length ? `<ul class="dois-passa">${c.passa.map(p => linhaPassa(p, mes)).join('')}</ul><p class="muted pequeno">Ainda dá para esperar: a conta muda a cada gasto até o mês acabar.</p>` : `<p class="muted">${c.total ? 'Tudo certo entre vocês.' : 'Nada para acertar ainda.'}</p>`}
    ${c.acertos.length ? `<ul class="racha-pagos">${c.acertos.map(a => `<li><span>${cap(nomeDe(doc, a.de))} passou para ${nomeDe(doc, a.para)}</span><span class="m">${fmt(a.valor)}</span><button type="button" class="link" data-acao="dois-desacertar" data-id="${esc(a.id)}">Desmarcar</button></li>`).join('')}</ul>` : ''}
    ${abertos.length ? `<h3 class="dois-sub">De outros meses</h3>${abertos.slice(0, 6).map(x => `<p class="rotulo">${cap(nomeMes(x.mes))}</p><ul class="dois-passa">${x.passa.map(p => linhaPassa(p, x.mes)).join('')}</ul>`).join('')}` : ''}</section>`;
  const max = Math.max(1, ...c.cats.map(x => x.valor));
  const gastos = `<section class="card" aria-labelledby="hDg"><div class="card-cab"><h2 id="hDg">Gastos da casa</h2><button type="button" class="link" data-acao="dois-escolher">Escolher dos meus</button></div>
    ${c.gastos.length ? `<ul class="barras b-gastos">${c.cats.slice(0, 6).map(x => `<li><div class="cab-b"><span>${esc(x.nome)}</span>${M(x.valor)}</div><div class="trilho" aria-hidden="true"><div class="ench" style="width:${Math.round(x.valor / max * 100)}%;background:var(--accent)"></div></div></li>`).join('')}</ul>
    <details class="mais"><summary>Ver ${c.gastos.length === 1 ? 'o gasto' : `os ${c.gastos.length} gastos`}</summary><ul class="cc-itens">${c.gastos.slice(0, 200).map(g => `<li><span><strong>${esc(g.desc || g.cat)}</strong><small>${dm(g.data)}, ${g.p === eu() ? 'você pagou' : `${nomeDe(doc, g.p)} pagou`}</small></span><strong class="m">${fmt(g.valor)}</strong></li>`).join('')}</ul></details>`
    : '<p class="muted">Nenhum gasto da casa este mês. Os novos das categorias que vocês marcaram aparecem aqui sozinhos.</p>'}</section>`;
  const cardMeta = m => `<li class="dois-meta"><div class="cab-b"><strong>${esc(m.nome)}</strong><span class="m">${fmt0(m.tem)} de ${fmt0(m.alvo)}</span></div><div class="barra" role="img" aria-label="${Math.round(m.f * 100)}% do objetivo"><i style="width:${Math.round(m.f * 100)}%"></i></div>
    <p class="muted pequeno">${m.quem.length ? m.quem.map(q => `${cap(q.id === eu() ? 'você' : esc(q.nome))}: <span class="m">${fmt0(q.valor)}</span>`).join(', ') + '. ' : ''}${m.falta ? `Faltam <span class="m">${fmt0(m.falta)}</span>.` : 'Vocês conseguiram!'}</p>
    <div class="dados-acoes">${m.falta ? `<button type="button" class="btn" data-acao="dois-guardei" data-id="${m.id}">${ic('mais', 18)}Guardei</button>` : ''}<button type="button" class="btn btn-ghost" data-acao="dois-meta" data-id="${m.id}">Editar</button></div></li>`;
  const objetivos = `<section class="card" aria-labelledby="hDm"><div class="card-cab"><h2 id="hDm">Objetivos da casa</h2>${metas.length && metas.length < 10 ? '<button type="button" class="link" data-acao="dois-meta">Novo</button>' : ''}</div>
    ${metas.length ? `<ul class="dois-metas">${metas.map(cardMeta).join('')}</ul>` : `<p class="muted">Uma viagem, um sofá, a entrada do apê. Cada um anota o que guardou e vocês veem chegar.</p><div class="dados-acoes"><button type="button" class="btn" data-acao="dois-meta">${ic('bandeira', 18)}Criar o primeiro</button></div>`}</section>`;
  const cats = D.dois.cats.map(id => D.orcamento.find(x => x.id === id)?.nome).filter(Boolean);
  const meu = `<section class="card" aria-labelledby="hDp"><h2 id="hDp">O que você mostra</h2><p>${cats.length ? `Vai sozinho: ${esc(cats.join(', '))}.` : 'Nenhuma categoria vai sozinha.'} Renda, saldo e o resto ficam só com você.</p><p class="muted pequeno">Para esconder um gasto, um presente por exemplo, abra ele em Meus gastos e desmarque "Gasto da casa".</p>
    <div class="dados-acoes"><button type="button" class="btn" data-acao="dois-cats">Mudar</button>${so ? '' : `<button type="button" class="btn" data-acao="dois-convidar">${ic('pessoas', 18)}Convidar mais alguém</button>`}<button type="button" class="btn btn-ghost" data-acao="dois-sair">Sair</button></div></section>`;
  const st = e.erro ? `<p class="status-meta falta" role="status">${ic('aviso', 18)}<span>${esc(e.erro)} O que você mudou vai assim que der.</span></p>` : '';
  if (!e.em || Date.now() - e.em > 30e3) setTimeout(() => K.agendarDois(0), 0);
  return `${cab}<div class="tela-pilha entrar dois-tela">${st}${heroi}${convite}<div class="bento">${[acerto, gastos, objetivos, meu].filter(Boolean).map((x, i, L) => x.replace('class="card"', `class="card ${L.length % 2 && i === L.length - 1 ? 's12' : 's6'}"`)).join('')}</div></div>`;
}
/* o cartão em Dividir com amigos */
export function cartaoDois() {
  const d = S.D.dois, doc = d && K.estadoDois().doc, c = d && K.contaDoMes(doc, mesDe(hojeISO())), meu = c?.passa.find(p => p.de === eu() || p.para === eu());
  const x = !d ? 'Para casal e família: os gastos da casa juntos, o resto só seu' : c.pessoas.length < 2 ? 'Falta mandar o convite' : meu ? (meu.de === eu() ? `Você passa ${fmt0(meu.valor)} para ${nomeDe(doc, meu.para)}` : `${cap(nomeDe(doc, meu.de))} te passa ${fmt0(meu.valor)}`) : `${fmt0(c.total)} em ${nomeMes(c.mes)}`;
  return `<button type="button" class="atalho" data-ir="dois"><span class="atalho-ic">${ic('casa', 22)}</span><span class="atalho-txt"><strong>${d ? esc(doc.casa.casa?.nome || 'Tino a dois') : 'Tino a dois'}</strong><small${d ? ' class="m"' : ''}>${x}</small></span>${ic('seta', 18)}</button>`;
}
/* a caixinha na janela de editar um gasto */
export const caixaDois = l => S.D.dois ? `<label class="caixa-check"><input type="checkbox" id="l-dois"${K.compartilhado(S.D, l) ? ' checked' : ''}><span>Gasto da casa (aparece no Tino a dois)</span></label>` : '';

/* ---------- criar e convidar ---------- */
const campoNome = () => campo({ id: 'dois-nome', rotulo: 'Seu nome na casa', valor: primeiroNome(), ph: 'como te chamam', attrs: 'maxlength="20"' });
function abrirCriar() {
  if (S.D.dois) return app.irPara('dois');
  abrirDialogo('Tino a dois', 'Depois o Tino te dá o convite para mandar.', `<form data-form="dois-criar" novalidate>${campoNome()}${campo({ id: 'dois-casa', rotulo: 'Nome da casa', valor: 'Nossa casa', attrs: 'maxlength="30"' })}${caixasCats(sugeridas())}${pe('Criar')}`);
}
function abrirConvidar() {
  const link = K.linkDois(location.origin + location.pathname, S.D.dois.codigo), t = `Vamos cuidar da casa juntos no Tino? Abre este link e escolhe o que quer mostrar: ${link}`;
  abrirDialogo('Mandar o convite', 'Mande só para quem mora com você: quem tem o link entra e vê os gastos da casa.', `<div class="dsf-convite"><p class="dsf-link m" id="dois-link">${esc(link)}</p><div class="dsf-conv-ac"><a class="btn btn-primario" href="https://wa.me/?text=${encodeURIComponent(t)}" target="_blank" rel="noopener">${ic('conversa', 18)}Mandar no WhatsApp</a><button type="button" class="btn" data-acao="dois-copiar">${ic('copiar', 18)}Copiar link</button></div></div>`);
}
/* trava o botão enquanto fala com a nuvem e mostra o erro no campo */
async function comEspera(f, id, fn) { const b = f.querySelector('[type=submit]'); b.disabled = true; try { await fn(); } catch (e) { if (b.isConnected) { b.disabled = false; mostrarErros(f, { [id]: e.message }); } else toast(e.message, 'erro'); } }

/* ---------- entrar pelo link ---------- */
let VISTO = null;
export function guardarConviteDoisDoEndereco() {
  const c = /^#dois\/./.test(location.hash) && K.codigoDoConvite(location.hash); if (!/^#dois\/./.test(location.hash)) return;
  if (c) try { localStorage.setItem(CONVITE, c); } catch { /* segue */ }
  history.replaceState(null, '', location.pathname + location.search + '#dois');
}
export function talvezConviteDois() {
  let c = null; try { c = localStorage.getItem(CONVITE); } catch { return; }
  if (!c || !S.D.pronto || document.querySelector('dialog[open]')) return;
  try { localStorage.removeItem(CONVITE); } catch { /* segue */ }
  if (S.D.exemplo) return toast('Saia do exemplo e comece com os seus dados para entrar no Tino a dois.');
  if (S.D.dois) { app.irPara('dois'); return S.D.dois.codigo === c ? undefined : toast('Você já está numa casa. Saia dela para entrar em outra.'); }
  olhar(c).catch(e => toast(e.message, 'erro'));
}
async function olhar(t) {
  VISTO = await K.verConvite(t); if (VISTO.pessoas.length >= K.MAX_PESSOAS) throw new Error('Essa casa já está cheia.');
  abrirDialogo(`Entrar em ${esc(VISTO.casa)}`, `Com ${esc(VISTO.pessoas.map(p => p.nome).join(', ')) || 'quem te convidou'}. Só aparece o que você marcar, de hoje em diante.`, `<form data-form="dois-entrar" novalidate>${campoNome()}${caixasCats(sugeridas())}${pe('Entrar')}`);
}

/* ---------- outras janelas ---------- */
function abrirDivisao() {
  const doc = K.estadoDois().doc, P = K.vivos(doc, 'pessoas'), de = K.partes(doc).de;
  abrirDialogo('Como dividir', 'Igual, ou quem ganha mais paga mais. Vale para todos os meses que ainda não foram acertados.', `<form data-form="dois-divisao" novalidate><div class="campos c2">${P.map(p => campo({ id: `dp-${p.id}`, rotulo: `${esc(p.nome)}${p.id === eu() ? ' (você)' : ''}`, tipo: 'numero', suf: '%', valor: String(Math.round(de[p.id] * 100)) })).join('')}</div>${pe('Salvar', '<button type="button" class="btn" data-acao="dois-igual">Dividir igual</button>')}`);
}
function abrirMeta(id) {
  const m = id && K.metasDaCasa(K.estadoDois().doc).find(x => x.id === id);
  abrirDialogo(m ? 'Editar objetivo' : 'Objetivo da casa', '', `<form data-form="dois-meta" data-id="${m ? m.id : ''}" novalidate><div class="campos c2">${campo({ id: 'dm-nome', rotulo: 'Para quê', valor: m?.nome || '', ph: 'Ex.: viagem de julho', attrs: 'maxlength="40"' })}${campo({ id: 'dm-alvo', rotulo: 'Quanto custa', tipo: 'dinheiro', valor: m ? valorInput(m.alvo) : '', ph: '0' })}</div>
    ${m?.deps.length ? `<details class="mais"><summary>Ver o que foi guardado</summary><ul class="racha-pagos">${m.deps.slice(0, 50).map(d => `<li><span>${dm(d.data)}, ${nomeDe(K.estadoDois().doc, d.p)}</span><span class="m">${fmt(d.valor)}</span>${d.p === eu() ? `<button type="button" class="link" data-acao="dois-dep-apagar" data-id="${d.id}">Apagar</button>` : ''}</li>`).join('')}</ul></details>` : ''}
    ${pe('Salvar', m ? `<button type="button" class="btn btn-perigo" data-acao="dois-meta-apagar" data-id="${m.id}">${ic('lixo', 18)}Apagar</button>` : '')}`);
}
function abrirGuardei(id) {
  const m = K.metasDaCasa(K.estadoDois().doc).find(x => x.id === id); if (!m) return;
  abrirDialogo(`Guardei para ${esc(m.nome)}`, `Faltam ${fmt0(m.falta)}. Aqui vocês só anotam: o dinheiro fica onde vocês combinarem.`, `<form data-form="dois-guardei" data-id="${m.id}" novalidate>${campo({ id: 'dg-valor', rotulo: 'Quanto você guardou', tipo: 'dinheiro', ph: '0' })}${pe('Anotar')}`);
}
function abrirEscolher() {
  const mes = mesDe(hojeISO()), L = S.D.lancamentos.filter(l => mesDe(l.data) === mes && l.valor > 0).reverse().slice(0, 150);
  if (!L.length) return toast('Você ainda não anotou gastos este mês.');
  abrirDialogo('Quais são da casa?', `Seus gastos de ${nomeMes(mes)}. Só os marcados aparecem para vocês.`, `<form data-form="dois-escolher" novalidate><div class="dois-esc">${L.map(l => `<label class="caixa-check"><input type="checkbox" name="dois-g" value="${l.id}"${K.compartilhado(S.D, l) ? ' checked' : ''}><span><strong>${esc(l.desc || 'Gasto')}</strong><small>${dm(l.data)}</small></span><span class="m">${fmt(l.valor)}</span></label>`).join('')}</div>${pe('Salvar')}`);
}
/* muda algo da casa, fecha a janela e oferece desfazer */
function casa(msg, L) { const volta = K.mexer(L); fecharDialogo(); app.redesenhar(); toast(msg, 'ok', { rotulo: 'Desfazer', fn: () => { volta(); app.redesenhar(); toast('Pronto, voltou como estava.'); } }); }

export const ACOES = {
  'dois-criar': abrirCriar, 'dois-convidar': abrirConvidar, 'dois-divisao': abrirDivisao, 'dois-escolher': abrirEscolher,
  'dois-tenho': () => abrirDialogo('Recebi um convite', 'Cole o link que te mandaram.', `<form data-form="dois-tenho" novalidate>${campo({ id: 'dois-cod', rotulo: 'Link do convite', attrs: 'maxlength="300" spellcheck="false"' })}${pe('Continuar')}`),
  'dois-copiar': () => { const l = K.linkDois(location.origin + location.pathname, S.D.dois.codigo); navigator.clipboard?.writeText(l).then(() => toast('Link copiado.', 'ok'), () => toast('Não consegui copiar. Segure o dedo no link para copiar.', 'erro')); },
  'dois-meta': b => abrirMeta(b.dataset.id), 'dois-guardei': b => abrirGuardei(b.dataset.id),
  'dois-meta-apagar': b => casa('Objetivo apagado.', [['metas', b.dataset.id, null]]),
  'dois-dep-apagar': b => casa('Anotação apagada.', [['dep', b.dataset.id, null]]),
  'dois-igual': () => casa('Dividido igual.', [['casa', 'casa', { nome: K.estadoDois().doc.casa.casa?.nome || 'Nossa casa' }]]),
  /* o valor guardado é o total já acertado no mês: se os dois tocarem ao mesmo tempo, não conta duas vezes */
  'dois-acertar': b => { const { mes, de, para, valor } = b.dataset, id = `${mes}.${de}.${para}`, a = K.estadoDois().doc.acertos[id]; casa('Acerto anotado.', [['acertos', id, { mes, de, para, valor: Math.round(((a && !a.x ? a.valor : 0) + +valor) * 100) / 100 }]]); },
  'dois-desacertar': b => casa('Acerto desmarcado.', [['acertos', b.dataset.id, null]]),
  'dois-cats': () => abrirDialogo('O que você mostra', 'Vale para os gastos a partir do dia em que você entrou.', `<form data-form="dois-cats" novalidate>${caixasCats(S.D.dois.cats)}${pe('Salvar')}`),
  'dois-sair': () => abrirDialogo('Sair do Tino a dois?', '', `<p>Os seus gastos somem da casa e continuam só no seu Tino. O que foi guardado nos objetivos continua lá para quem ficar.</p><div class="dlg-rodape"><button type="button" class="btn" data-acao="fechar-dialogo" data-foco>Ficar</button><button type="button" class="btn btn-perigo" data-acao="dois-sair-ja">Sair</button></div>`),
  'dois-sair-ja': async b => { b.disabled = true; try { await K.sairDaCasa(); fecharDialogo(); app.redesenhar(); toast('Você saiu. Seus gastos continuam aqui.', 'ok'); } catch (e) { b.disabled = false; toast(e.message, 'erro'); } },
};
export const ENVIOS = {
  'dois-criar': f => { const n = $('#dois-nome').value.trim(), c = $('#dois-casa').value.trim(); if (mostrarErros(f, { 'dois-nome': n ? '' : 'Escreva o seu nome.', 'dois-casa': c ? '' : 'Dê um nome à casa.' })) return; return comEspera(f, 'dois-nome', async () => { await K.criarCasa(n, c, lerCats(f)); app.redesenhar(); abrirConvidar(); }); },
  'dois-tenho': f => comEspera(f, 'dois-cod', () => olhar($('#dois-cod').value)),
  'dois-entrar': f => { const n = $('#dois-nome').value.trim(); if (mostrarErros(f, { 'dois-nome': n ? '' : 'Escreva o seu nome.' })) return; return comEspera(f, 'dois-nome', async () => { await K.entrarCasa(VISTO, n, lerCats(f)); VISTO = null; fecharDialogo(); app.irPara('dois'); toast('Pronto, vocês estão juntos no Tino.', 'ok'); }); },
  'dois-cats': f => mudou('Salvo.', () => { S.D.dois.cats = lerCats(f); }),
  'dois-divisao': f => {
    const doc = K.estadoDois().doc, P = K.vivos(doc, 'pessoas'), pct = {}, e = {}; P.forEach(p => { const v = parseValor($(`#dp-${CSS.escape(p.id)}`).value); if (v == null || v < 0 || v > 100 || !Number.isInteger(v)) e[`dp-${p.id}`] = 'De 0 a 100, sem vírgula.'; pct[p.id] = v; });
    const t = Object.values(pct).reduce((a, b) => a + (b || 0), 0); if (!Object.keys(e).length && t !== 100) e[`dp-${P.at(-1).id}`] = `Precisa somar 100%. Agora dá ${t}%.`;
    if (!mostrarErros(f, e)) casa('Divisão salva.', [['casa', 'casa', { nome: doc.casa.casa?.nome || 'Nossa casa', pct }]]);
  },
  'dois-meta': f => { const n = $('#dm-nome').value.trim(), v = parseValor($('#dm-alvo').value); if (mostrarErros(f, { 'dm-nome': n ? '' : 'Diga para que é.', 'dm-alvo': v > 0 && v <= 1e8 ? '' : 'Coloque um valor.' })) return; casa('Objetivo salvo.', [['metas', f.dataset.id || novoId(), { nome: n, alvo: v }]]); },
  'dois-guardei': f => { const v = parseValor($('#dg-valor').value); if (mostrarErros(f, { 'dg-valor': v > 0 && v <= 1e8 ? '' : 'Coloque um valor.' })) return; casa(`${fmt(v)} anotados.`, [['dep', novoId(), { meta: f.dataset.id, p: eu(), valor: v, data: hojeISO() }]]); },
  /* só marca à mão o que a pessoa mudou: o resto segue a categoria */
  'dois-escolher': f => mudou('Salvo.', () => { $$('[name=dois-g]', f).forEach(x => { const l = S.D.lancamentos.find(q => q.id === x.value); if (l && x.checked !== K.compartilhado(S.D, l)) l.dois = x.checked; }); }),
};
