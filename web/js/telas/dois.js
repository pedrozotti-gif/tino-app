/* Tino a dois, a tela: criar a casa, convidar, ver os gastos juntos, acertar o mês e os objetivos da casa. As contas e a nuvem ficam em ../dois.js. */
import { $, $$, ic, esc, campo, mostrarErros, parseValor, valorInput, fmt, fmt0, cap, nomeMes, plural, novoId, fmtData, toast } from '../util.js';
import { S, salvar } from '../estado.js';
import { hojeISO, mesDe } from '../calculos.js';
import { app, topo, abrirDialogo, fecharDialogo, mudou } from '../nucleo.js';
import { temNuvem } from './backup.js';
import * as K from '../dois.js';
import { TIPOS, CORES, cena, chuva, tinoSozinho } from '../casinha.js';
import { fundoCasa } from '../mundo.js';
import { story } from '../story.js';

const CONVITE = 'tino-app:dois-convite', dm = d => fmtData(d).slice(0, 5), M = v => `<span class="m">${fmt0(v)}</span>`;
const pe = (t, antes = '') => `<div class="dlg-rodape">${antes}<button type="submit" class="btn btn-primario">${ic('ok', 18)}${t}</button></div></form>`;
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
let VER = 'casal';   // o tipo que a pessoa está olhando antes de criar
const rosto = i => `<span class="dz-rosto" style="${cor(i)}" aria-hidden="true">${tinoSozinho(i % 6)}</span>`;
const cor = i => `--p1:${CORES[i % 6][0]};--p2:${CORES[i % 6][1]}`;
const escolhaTipo = (atual, nome) => `<fieldset class="dz-tipos"><legend>Para quem é</legend><div>${Object.entries(TIPOS).map(([id, t]) => `<label><input type="radio" name="${nome}" value="${id}"${id === atual ? ' checked' : ''}><span>${ic(t.icone, 20)}${t.nome}</span></label>`).join('')}</div></fieldset>`;
function inicio(cab) {
  const D = S.D, T = TIPOS[VER], n = VER === 'casal' ? 2 : 3;
  return `${cab}<div class="tela-pilha entrar dois-tela"><section class="card dz dz-${VER} dz-inicio dois-inicio" aria-labelledby="hDi">${fundoCasa(VER)}<div class="dz-palco">${cena(VER, n, .62, VER === 'casal' ? 'Dois Tinos de mãos dadas enchendo um coração' : 'Três Tinos enchendo a mesma casa')}</div>
      <div class="dz-visor"><div class="dz-txt"><div class="dz-ver" role="group" aria-label="Para quem é">${Object.entries(TIPOS).map(([id, t]) => `<button type="button" data-acao="dois-ver" data-tipo="${id}" aria-pressed="${id === VER}">${ic(t.icone, 18)}${t.nome}</button>`).join('')}</div>
      <h2 id="hDi">${T.titulo}</h2><p>${T.texto}</p>
      ${D.exemplo ? '<p>No exemplo não dá para convidar alguém. Comece com os seus dados para usar.</p>'
    : temNuvem() ? `<div class="dz-ac"><button type="button" class="btn dz-btn" data-acao="dois-criar">${ic(T.icone, 20)}Começar ${T.quem}</button><button type="button" class="btn dz-btn2" data-acao="dois-tenho">Recebi um convite</button></div>` : '<p>Precisa de internet para começar. Tente de novo em instantes.</p>'}</div></div></section>
    <ul class="dz-pontos"><li class="card"><span class="dz-ic dz-ic1">${ic(T.icone, 26)}</span><strong>Sonhos juntos</strong><span>A viagem, a festa, o sofá. Cada um guarda um pouco e todo mundo vê encher.</span></li>
      <li class="card"><span class="dz-ic dz-ic2">${ic('dividir', 26)}</span><strong>Contas sem briga</strong><span>O Tino soma o que é da casa e diz quem passa quanto para quem.</span></li>
      <li class="card"><span class="dz-ic dz-ic3">${ic('cadeado', 26)}</span><strong>O resto é só seu</strong><span>Renda, saldo e os outros gastos não aparecem para ninguém.</span></li></ul>
    <p class="muted pequeno dz-nota">${ic('cadeado', 14)} O que é da casa vai trancado para a nuvem: só abre quem tem o convite. <a class="link" href="privacidade.html">Como funciona</a></p></div>`;
}
export function vDois() {
  const D = S.D, cab = topo('Tino a dois', 'Para casal e família: os sonhos e as contas juntos, o resto só seu');
  if (!D.dois) return inicio(cab);
  const e = K.estadoDois(), doc = e.doc, h = hojeISO(), mes = mesDe(h), c = K.contaDoMes(doc, mes), P = c.pessoas, metas = K.metasDaCasa(doc), abertos = K.mesesEmAberto(doc, mes), div = K.partes(doc), so = P.length < 2, tipo = K.tipoDaCasa(doc), T = TIPOS[tipo];
  const ordem = P.map(p => p.id), iCor = id => Math.max(0, ordem.indexOf(id)), nome = esc(doc.casa.casa?.nome || 'Nossa casa');
  const linhaPassa = (p, m) => `<li><span>${p.de === eu() ? `Você passa <strong class="m">${fmt(p.valor)}</strong> para ${nomeDe(doc, p.para)}` : `${cap(nomeDe(doc, p.de))} passa <strong class="m">${fmt(p.valor)}</strong> para ${nomeDe(doc, p.para)}`}</span>${p.para === eu() ? `<button type="button" class="btn" data-acao="pix-qr" data-valor="${p.valor}" data-de="${esc(doc.pessoas[p.de]?.nome || 'casa')}">${ic('celular', 18)}QR do Pix</button>` : ''}<button type="button" class="btn" data-acao="dois-acertar" data-mes="${m}" data-de="${p.de}" data-para="${p.para}" data-valor="${p.valor}">${ic('ok', 18)}Acertado</button></li>`;
  /* o sonho da vez: o primeiro que ainda não encheu. Os outros ficam na lista de baixo */
  const sonho = metas.find(m => m.falta) || metas.at(-1), outros = metas.filter(m => m !== sonho);
  const barra = m => `<div class="dz-barra" role="img" aria-label="${Math.floor(m.f * 100)}% do objetivo">${m.quem.map(q => `<i style="${cor(iCor(q.id))};width:${(q.valor / Math.max(m.alvo, m.tem) * 100).toFixed(2)}%"></i>`).join('')}</div>`;
  const quemPos = m => m.quem.length ? `<ul class="dz-quem">${m.quem.map(q => `<li><i style="${cor(iCor(q.id))}"></i><span>${cap(q.id === eu() ? 'você' : esc(q.nome))}: <span class="m">${fmt0(q.valor)}</span></span></li>`).join('')}</ul>` : '';
  const ideias = `<div class="dz-ideias">${T.ideias.map(([i, t]) => `<button type="button" data-acao="dois-ideia" data-nome="${t}">${ic(i, 18)}${t}</button>`).join('')}<button type="button" data-acao="dois-meta">${ic('mais', 18)}Outro</button></div>`;
  const bloco = sonho ? `<p class="dz-rot">${sonho.falta ? 'O sonho da vez' : 'Vocês conseguiram!'}</p><h3>${esc(sonho.nome)}</h3><p class="dz-v"><strong class="m">${fmt0(sonho.tem)}</strong><span class="m"> de ${fmt0(sonho.alvo)}</span></p>${barra(sonho)}${quemPos(sonho)}
      <p>${sonho.falta ? `Faltam <span class="m">${fmt0(sonho.falta)}</span>${sonho.tem ? '' : '. O primeiro real é o que começa tudo'}.` : 'Encheu até a boca. Bora escolher o próximo?'}</p>
      <div class="dz-ac">${sonho.falta ? `<button type="button" class="btn dz-btn" data-acao="dois-guardei" data-id="${sonho.id}">${ic('coracao', 20)}Guardei um pouco</button>` : `<button type="button" class="btn dz-btn" data-acao="dois-meta">${ic('mais', 20)}Próximo sonho</button>`}<button type="button" class="btn dz-btn2" data-acao="dois-meta" data-id="${sonho.id}">Editar</button><button type="button" class="btn dz-btn2 dz-btn-ic" data-acao="dois-postar" data-id="${sonho.id}" aria-label="Postar este sonho" title="Postar">${ic('compartilhar', 20)}</button></div>`
    : `<p class="dz-rot">Para começar</p><h3>Qual é o próximo sonho de vocês?</h3><p>Escolham um. Cada um guarda o que puder e o ${tipo === 'casal' ? 'coração' : 'desenho da casa'} vai enchendo.</p>${ideias}`;
  const heroi = `<section class="card dz dz-${tipo} dois-heroi" aria-labelledby="hDh">${fundoCasa(tipo)}<div class="dz-cab"><h2 id="hDh">${nome}</h2><button type="button" class="dz-mudar" data-acao="dois-casa" aria-label="Mudar o nome ou o tipo">${ic(T.icone, 18)}${T.nome}</button></div>
    <div class="dz-palco">${cena(tipo, P.length, sonho ? sonho.f : null, sonho ? `${plural(P.length, 'Tino', 'Tinos')} juntos: ${Math.floor(sonho.f * 100)}% de ${esc(sonho.nome)}` : `${plural(P.length, 'Tino', 'Tinos')} juntos`)}<ul class="dz-nomes">${P.map((p, i) => `<li style="${cor(i)}">${esc(p.nome)}${p.id === eu() ? '<small>você</small>' : ''}</li>`).join('')}${so ? `<li class="dz-vaga"><button type="button" data-acao="dois-convidar">${ic('mais', 16)}Chamar</button></li>` : ''}</ul></div>
    <div class="dz-visor"><div class="dz-txt">${bloco}</div></div></section>`;
  const juntos = metas.reduce((a, m) => a + m.tem, 0), meuAcerto = c.passa.find(q => q.de === eu() || q.para === eu());
  const placas = so && !c.total && !juntos ? '' : `<ul class="dz-placas"><li class="card"><span class="dz-ic dz-ic1">${ic('coracao', 24)}</span><span><small>Guardado juntos</small><strong class="m">${fmt0(juntos)}</strong></span></li><li class="card"><span class="dz-ic dz-ic2">${ic('casa', 24)}</span><span><small>Gastos de ${nomeMes(mes)}</small><strong class="m">${fmt0(c.total)}</strong></span></li><li class="card"><span class="dz-ic dz-ic3">${ic('dividir', 24)}</span><span><small>${meuAcerto ? (meuAcerto.de === eu() ? 'Você passa' : 'Você recebe') : 'Acerto do mês'}</small><strong${meuAcerto ? ' class="m"' : ''}>${meuAcerto ? fmt0(meuAcerto.valor) : 'Tudo certo'}</strong></span></li></ul>`;
  const convite = so ? `<section class="card dois-falta" aria-labelledby="hDc"><h2 id="hDc">Falta chamar a outra pessoa</h2><p>Mande o convite. Quem abrir escolhe o que quer mostrar e entra.</p><button type="button" class="btn btn-primario" data-acao="dois-convidar">${ic('conversa', 18)}Mandar o convite</button></section>` : '';
  /* quem pagou o quê, na cor de cada um */
  const mesCasa = `<section class="card" aria-labelledby="hDa"><div class="card-cab"><h2 id="hDa">${cap(nomeMes(mes))} na casa</h2>${so ? '' : `<button type="button" class="link" data-acao="dois-divisao">${div.igual ? 'Dividido igual' : P.map(p => `${Math.round(div.de[p.id] * 100)}%`).join(' e ')}</button>`}</div>
    <p class="dois-total m">${fmt0(c.total)}</p>${c.total ? `<div class="dz-barra dz-barra-mes" aria-hidden="true">${P.map((p, i) => p.pagou ? `<i style="${cor(i)};width:${(p.pagou / c.total * 100).toFixed(2)}%"></i>` : '').join('')}</div>` : ''}
    <ul class="dois-quem">${P.map((p, i) => `<li>${rosto(i)}<span><strong>${esc(p.nome)}${p.id === eu() ? ' (você)' : ''}</strong><small>pagou <span class="m">${fmt0(p.pagou)}</span>${so ? '' : `, a parte é <span class="m">${fmt0(p.parte)}</span>`}</small></span></li>`).join('')}</ul>
    ${so ? '' : `${c.passa.length ? `<ul class="dois-passa">${c.passa.map(p => linhaPassa(p, mes)).join('')}</ul><p class="muted pequeno">Ainda dá para esperar: a conta muda a cada gasto até o mês acabar.</p>` : `<p class="dz-certo">${c.total ? `${ic('ok', 18)}Tudo certo entre vocês.` : 'Nada para acertar ainda.'}</p>`}
    ${c.acertos.length ? `<ul class="racha-pagos">${c.acertos.map(a => `<li><span>${cap(nomeDe(doc, a.de))} passou para ${nomeDe(doc, a.para)}</span><span class="m">${fmt(a.valor)}</span><button type="button" class="link" data-acao="dois-desacertar" data-id="${esc(a.id)}">Desmarcar</button></li>`).join('')}</ul>` : ''}
    ${abertos.length ? `<h3 class="dois-sub">De outros meses</h3>${abertos.slice(0, 6).map(x => `<p class="rotulo">${cap(nomeMes(x.mes))}</p><ul class="dois-passa">${x.passa.map(p => linhaPassa(p, x.mes)).join('')}</ul>`).join('')}` : ''}`}</section>`;
  const max = Math.max(1, ...c.cats.map(x => x.valor));
  const gastos = `<section class="card" aria-labelledby="hDg"><div class="card-cab"><h2 id="hDg">Gastos da casa</h2><button type="button" class="link" data-acao="dois-escolher">Escolher dos meus</button></div>
    ${c.gastos.length ? `<ul class="barras b-gastos">${c.cats.slice(0, 6).map(x => `<li><div class="cab-b"><span>${esc(x.nome)}</span>${M(x.valor)}</div><div class="trilho" aria-hidden="true"><div class="ench" style="width:${Math.round(x.valor / max * 100)}%;background:var(--accent)"></div></div></li>`).join('')}</ul>
    <details class="mais"><summary>Ver ${c.gastos.length === 1 ? 'o gasto' : `os ${c.gastos.length} gastos`}</summary><ul class="cc-itens">${c.gastos.slice(0, 200).map(g => `<li><span><strong>${esc(g.desc || g.cat)}</strong><small>${dm(g.data)}, ${g.p === eu() ? 'você pagou' : `${nomeDe(doc, g.p)} pagou`}</small></span><strong class="m">${fmt(g.valor)}</strong></li>`).join('')}</ul></details>`
    : '<p class="muted">Nenhum gasto da casa este mês. Os novos das categorias que vocês marcaram aparecem aqui sozinhos.</p>'}</section>`;
  const cardMeta = m => `<li class="dois-meta"><div class="cab-b"><strong>${esc(m.nome)}</strong><span class="m">${fmt0(m.tem)} de ${fmt0(m.alvo)}</span></div>${barra(m)}${quemPos(m)}<p class="muted pequeno">${m.falta ? `Faltam <span class="m">${fmt0(m.falta)}</span>.` : 'Vocês conseguiram!'}</p>
    <div class="dados-acoes">${m.falta ? `<button type="button" class="btn" data-acao="dois-guardei" data-id="${m.id}">${ic('mais', 18)}Guardei</button>` : ''}<button type="button" class="btn btn-ghost" data-acao="dois-meta" data-id="${m.id}">Editar</button></div></li>`;
  /* os últimos depósitos, de quem for: é o que dá vontade de guardar também */
  const passos = metas.flatMap(m => m.deps.map(d => ({ ...d, meta: m.nome }))).sort((a, b) => b.data.localeCompare(a.data) || b.t - a.t).slice(0, 5);
  const objetivos = metas.length ? `<section class="card" aria-labelledby="hDm"><div class="card-cab"><h2 id="hDm">${outros.length ? 'Outros sonhos' : 'Cada passo conta'}</h2>${metas.length < 10 ? '<button type="button" class="link" data-acao="dois-meta">Novo sonho</button>' : ''}</div>
    ${outros.length ? `<ul class="dois-metas">${outros.map(cardMeta).join('')}</ul>` : ''}
    ${passos.length ? `${outros.length ? '<h3 class="dois-sub">Últimos passos</h3>' : ''}<ul class="dz-passos">${passos.map(d => `<li>${rosto(iCor(d.p))}<span><strong>${cap(nomeDe(doc, d.p))} guardou <span class="m">${fmt0(d.valor)}</span></strong><small>${esc(d.meta)}, ${d.data === h ? 'hoje' : dm(d.data)}</small></span></li>`).join('')}</ul>` : '<p class="muted">Quando alguém guardar, aparece aqui para todo mundo.</p>'}</section>` : '';
  const cats = D.dois.cats.map(id => D.orcamento.find(x => x.id === id)?.nome).filter(Boolean);
  const meu = `<section class="card" aria-labelledby="hDp"><h2 id="hDp">O que você mostra</h2>${cats.length ? `<ul class="dz-chips">${cats.map(x => `<li>${ic('ok', 16)}${esc(x)}</li>`).join('')}</ul>` : '<p>Nenhuma categoria vai sozinha.</p>'}<p class="dz-seg">${ic('cadeado', 18)}<span>Renda, saldo e o resto ficam só com você.</span></p><p class="muted pequeno">Para esconder um gasto, um presente por exemplo, abra ele em Meus gastos e desmarque "Gasto da casa".</p>
    <div class="dados-acoes"><button type="button" class="btn" data-acao="dois-cats">Mudar</button>${so || P.length >= K.MAX_PESSOAS ? '' : `<button type="button" class="btn" data-acao="dois-convidar">${ic('pessoas', 18)}Convidar mais alguém</button>`}<button type="button" class="btn btn-ghost" data-acao="dois-sair">Sair</button></div></section>`;
  const st = e.erro ? `<p class="status-meta falta" role="status">${ic('aviso', 18)}<span>${esc(e.erro)} O que você mudou vai assim que der.</span></p>` : '';
  if (!e.em || Date.now() - e.em > 30e3) setTimeout(() => K.agendarDois(0), 0);
  return `${cab}<div class="tela-pilha entrar dois-tela">${st}${heroi}${convite}${placas}<div class="dz-cols"><div>${mesCasa}${gastos}</div><div>${objetivos}${meu}</div></div></div>`;
}
/* o cartão em Dividir com amigos */
export function cartaoDois() {
  const d = S.D.dois, doc = d && K.estadoDois().doc, c = d && K.contaDoMes(doc, mesDe(hojeISO())), meu = c?.passa.find(p => p.de === eu() || p.para === eu()), tipo = d ? K.tipoDaCasa(doc) : 'casal', ms = d ? K.metasDaCasa(doc) : [], m = ms.find(q => q.falta);
  const x = !d ? 'Para casal e família: juntem para o mesmo sonho' : c.pessoas.length < 2 ? 'Falta mandar o convite' : meu ? (meu.de === eu() ? `Você passa ${fmt0(meu.valor)} para ${nomeDe(doc, meu.para)}` : `${cap(nomeDe(doc, meu.de))} te passa ${fmt0(meu.valor)}`) : m ? `${esc(m.nome)}: faltam ${fmt0(m.falta)}` : `${fmt0(c.total)} em ${nomeMes(c.mes)}`;
  return `<button type="button" class="dz dz-${tipo} dz-cartao" data-ir="dois"><span class="dz-mini" aria-hidden="true">${cena(tipo, d ? c.pessoas.length : 2, m ? m.f : null, '')}</span><span class="dz-cartao-t"><strong>${d ? esc(doc.casa.casa?.nome || 'Tino a dois') : 'Tino a dois'}</strong><small${d ? ' class="m"' : ''}>${x}</small></span>${ic('seta', 20)}</button>`;
}
/* a caixinha na janela de editar um gasto */
export const caixaDois = l => S.D.dois ? `<label class="caixa-check"><input type="checkbox" id="l-dois"${K.compartilhado(S.D, l) ? ' checked' : ''}><span>Gasto da casa (aparece no Tino a dois)</span></label>` : '';

/* ---------- criar e convidar ---------- */
const campoNome = () => campo({ id: 'dois-nome', rotulo: 'Seu nome na casa', valor: primeiroNome(), ph: 'como te chamam', attrs: 'maxlength="20"' });
function abrirCriar() {
  if (S.D.dois) return app.irPara('dois');
  abrirDialogo('Tino a dois', 'Depois o Tino te dá o convite para mandar.', `<form data-form="dois-criar" novalidate>${escolhaTipo(VER, 'dois-tipo')}${campoNome()}${campo({ id: 'dois-casa', rotulo: 'Como vocês se chamam', valor: TIPOS[VER].casa, attrs: 'maxlength="30"' })}${caixasCats(sugeridas())}${pe('Criar')}`);
}
const casaDe = x => { const c = K.estadoDois().doc.casa.casa || {}; return { nome: c.nome || 'Nossa casa', ...(c.tipo ? { tipo: c.tipo } : {}), ...(c.pct ? { pct: c.pct } : {}), ...x }; };
const tipoMarcado = f => f.querySelector('[name=dois-tipo]:checked')?.value || 'casal';
/* trocou o tipo: o nome sugerido acompanha, se a pessoa ainda não escreveu o dela */
document.addEventListener('change', ev => { if (ev.target.name !== 'dois-tipo') return; const n = $('#dois-casa'); if (n && [...Object.values(TIPOS).map(t => t.casa), 'Nossa casa'].includes(n.value.trim())) n.value = TIPOS[ev.target.value].casa; });
function abrirCasa() {
  const doc = K.estadoDois().doc;
  abrirDialogo('Do jeito de vocês', 'Muda para todo mundo da casa.', `<form data-form="dois-casa" novalidate>${escolhaTipo(K.tipoDaCasa(doc), 'dois-tipo')}${campo({ id: 'dois-casa', rotulo: 'Como vocês se chamam', valor: casaDe({}).nome, attrs: 'maxlength="30"' })}${pe('Salvar')}`);
}
function abrirConvidar() {
  const link = K.linkDois(location.origin + location.pathname, S.D.dois.codigo), t = `${TIPOS[K.tipoDaCasa(K.estadoDois().doc)].convite} ${link}`;
  abrirDialogo('Mandar o convite', 'Mande só para quem é da casa: quem tem o link entra e vê os gastos de vocês.', `<div class="dz dz-${K.tipoDaCasa(K.estadoDois().doc)} dz-bilhete"><div>${cena(K.tipoDaCasa(K.estadoDois().doc), 2, null, 'Dois Tinos juntos')}</div><p><small>Convite para</small><strong>${esc(casaDe({}).nome)}</strong><span>de ${esc(K.estadoDois().doc.pessoas[eu()]?.nome || 'alguém especial')}</span></p></div><div class="dsf-convite"><p class="dsf-link m" id="dois-link">${esc(link)}</p><div class="dsf-conv-ac"><a class="btn btn-primario" href="https://wa.me/?text=${encodeURIComponent(t)}" target="_blank" rel="noopener">${ic('conversa', 18)}Mandar no WhatsApp</a><button type="button" class="btn" data-acao="dois-copiar">${ic('copiar', 18)}Copiar link</button></div></div>`);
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
function abrirMeta(id, sugere = '') {
  const m = id && K.metasDaCasa(K.estadoDois().doc).find(x => x.id === id);
  abrirDialogo(m ? 'Editar o sonho' : 'O próximo sonho', '', `<form data-form="dois-meta" data-id="${m ? m.id : ''}" novalidate><div class="campos c2">${campo({ id: 'dm-nome', rotulo: 'Para quê', valor: m?.nome || sugere, ph: 'Ex.: viagem de julho', attrs: 'maxlength="40"' })}${campo({ id: 'dm-alvo', rotulo: 'Quanto custa', tipo: 'dinheiro', valor: m ? valorInput(m.alvo) : '', ph: '0', attrs: sugere ? 'data-foco' : '' })}</div>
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
  'dois-ver': b => { VER = b.dataset.tipo; app.redesenhar(); document.querySelector(`[data-acao=dois-ver][data-tipo=${VER}]`)?.focus({ preventScroll: true }); }, 'dois-casa': abrirCasa, 'dois-ideia': b => abrirMeta(null, b.dataset.nome),
  'dois-postar': b => { const doc = K.estadoDois().doc, m = K.metasDaCasa(doc).find(q => q.id === b.dataset.id), t = K.tipoDaCasa(doc); if (m) return story({ arquivo: 'tino-nosso-sonho.png', mundo: t === 'casal' ? 'sol' : t === 'ape' ? 'mar' : 'ouro', cara: m.falta ? 'feliz' : 'uau', aderece: m.falta ? 'estrela' : 'coroa', fita: m.falta ? 'Juntando a gente chega' : 'A gente conseguiu!', titulo: m.nome, grande: `${Math.floor(m.f * 100)}%`, unidade: m.falta ? 'já está guardado' : 'Sonho completo', nivel: m.f, destaques: [['Quem está junto', plural(m.quem.length || 1, 'pessoa', 'pessoas')], ['Vezes que guardamos', String(m.deps.length)]] }); },
  'dois-meta': b => abrirMeta(b.dataset.id), 'dois-guardei': b => abrirGuardei(b.dataset.id),
  'dois-meta-apagar': b => casa('Sonho apagado.', [['metas', b.dataset.id, null]]),
  'dois-dep-apagar': b => casa('Anotação apagada.', [['dep', b.dataset.id, null]]),
  'dois-igual': () => casa('Dividido igual.', [['casa', 'casa', (({ pct, ...r }) => r)(casaDe({}))]]),
  /* o valor guardado é o total já acertado no mês: se os dois tocarem ao mesmo tempo, não conta duas vezes */
  'dois-acertar': b => { const { mes, de, para, valor } = b.dataset, id = `${mes}.${de}.${para}`, a = K.estadoDois().doc.acertos[id]; casa('Acerto anotado.', [['acertos', id, { mes, de, para, valor: Math.round(((a && !a.x ? a.valor : 0) + +valor) * 100) / 100 }]]); },
  'dois-desacertar': b => casa('Acerto desmarcado.', [['acertos', b.dataset.id, null]]),
  'dois-cats': () => abrirDialogo('O que você mostra', 'Vale para os gastos a partir do dia em que você entrou.', `<form data-form="dois-cats" novalidate>${caixasCats(S.D.dois.cats)}${pe('Salvar')}`),
  'dois-sair': () => abrirDialogo('Sair do Tino a dois?', '', `<p>Os seus gastos somem da casa e continuam só no seu Tino. O que foi guardado nos objetivos continua lá para quem ficar.</p><div class="dlg-rodape"><button type="button" class="btn" data-acao="fechar-dialogo" data-foco>Ficar</button><button type="button" class="btn btn-perigo" data-acao="dois-sair-ja">Sair</button></div>`),
  'dois-sair-ja': async b => { b.disabled = true; try { await K.sairDaCasa(); fecharDialogo(); app.redesenhar(); toast('Você saiu. Seus gastos continuam aqui.', 'ok'); } catch (e) { b.disabled = false; toast(e.message, 'erro'); } },
};
export const ENVIOS = {
  'dois-criar': f => { const n = $('#dois-nome').value.trim(), c = $('#dois-casa').value.trim(); if (mostrarErros(f, { 'dois-nome': n ? '' : 'Escreva o seu nome.', 'dois-casa': c ? '' : 'Dê um nome à casa.' })) return; return comEspera(f, 'dois-nome', async () => { await K.criarCasa(n, c, lerCats(f), tipoMarcado(f)); app.redesenhar(); abrirConvidar(); }); },
  'dois-casa': f => { const n = $('#dois-casa').value.trim(); if (mostrarErros(f, { 'dois-casa': n ? '' : 'Escrevam um nome.' })) return; casa('Pronto, ficou com a cara de vocês.', [['casa', 'casa', casaDe({ nome: n, tipo: tipoMarcado(f) })]]); },
  'dois-tenho': f => comEspera(f, 'dois-cod', () => olhar($('#dois-cod').value)),
  'dois-entrar': f => { const n = $('#dois-nome').value.trim(); if (mostrarErros(f, { 'dois-nome': n ? '' : 'Escreva o seu nome.' })) return; return comEspera(f, 'dois-nome', async () => { await K.entrarCasa(VISTO, n, lerCats(f)); VISTO = null; fecharDialogo(); app.irPara('dois'); toast('Pronto, vocês estão juntos no Tino.', 'ok'); }); },
  'dois-cats': f => mudou('Salvo.', () => { S.D.dois.cats = lerCats(f); }),
  'dois-divisao': f => {
    const doc = K.estadoDois().doc, P = K.vivos(doc, 'pessoas'), pct = {}, e = {}; P.forEach(p => { const v = parseValor($(`#dp-${CSS.escape(p.id)}`).value); if (v == null || v < 0 || v > 100 || !Number.isInteger(v)) e[`dp-${p.id}`] = 'De 0 a 100, sem vírgula.'; pct[p.id] = v; });
    const t = Object.values(pct).reduce((a, b) => a + (b || 0), 0); if (!Object.keys(e).length && t !== 100) e[`dp-${P.at(-1).id}`] = `Precisa somar 100%. Agora dá ${t}%.`;
    if (!mostrarErros(f, e)) casa('Divisão salva.', [['casa', 'casa', casaDe({ pct })]]);
  },
  'dois-meta': f => { const n = $('#dm-nome').value.trim(), v = parseValor($('#dm-alvo').value); if (mostrarErros(f, { 'dm-nome': n ? '' : 'Diga para que é.', 'dm-alvo': v > 0 && v <= 1e8 ? '' : 'Coloque um valor.' })) return; casa('Sonho salvo.', [['metas', f.dataset.id || novoId(), { nome: n, alvo: v }]]); },
  'dois-guardei': f => { const v = parseValor($('#dg-valor').value); if (mostrarErros(f, { 'dg-valor': v > 0 && v <= 1e8 ? '' : 'Coloque um valor.' })) return; const m = K.metasDaCasa(K.estadoDois().doc).find(x => x.id === f.dataset.id), encheu = m && m.falta > 0 && v >= m.falta - .005; casa(encheu ? `Vocês conseguiram: ${m.nome}!` : `${fmt(v)} mais perto.`, [['dep', novoId(), { meta: f.dataset.id, p: eu(), valor: v, data: hojeISO() }]]); chuva(K.tipoDaCasa(K.estadoDois().doc), encheu); },
  /* só marca à mão o que a pessoa mudou: o resto segue a categoria */
  'dois-escolher': f => mudou('Salvo.', () => { $$('[name=dois-g]', f).forEach(x => { const l = S.D.lancamentos.find(q => q.id === x.value); if (l && x.checked !== K.compartilhado(S.D, l)) l.dois = x.checked; }); }),
};
