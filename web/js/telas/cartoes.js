/* Cartão: aba de Meus gastos. A fatura de cada cartão, o limite, as compras parceladas e quanto dos próximos meses já está comprometido. As contas ficam em cartoes.js. */
import { $, ic, esc, campo, seletor, mostrarErros, parseValor, valorInput, fmt, fmt0, cap, nomeMes, plural, novoId, fmtData, toast } from '../util.js';
import { S, CORES_DESEJO } from '../estado.js';
import { hojeISO, mesDe, addMes } from '../calculos.js';
import { limpo, catDe, chaveDe } from '../gastos.js';
import * as K from '../cartoes.js';
import { BANDEIRAS, visual, bandeira, bancoDe, nomeLivre } from '../bandeiras.js';
import { topo, vazio, abas, abrirDialogo, mudou } from '../nucleo.js';
import { ABAS_GASTOS } from './contas.js';

const M = v => `<span class="m">${fmt0(v)}</span>`, dm = d => fmtData(d).slice(0, 5);
const NOMES_COR = { roxo: 'Roxo', coral: 'Coral', menta: 'Verde', azul: 'Azul', ambar: 'Amarelo', rosa: 'Rosa' };
const pe = (t, antes = '') => `<div class="dlg-rodape">${antes}<button type="submit" class="btn btn-primario">${ic('ok', 18)}${t}</button></div></form>`;
const pct = f => Math.round(Math.min(1, Math.max(0, f)) * 100);

const linhaItem = x => `<li><span><strong>${esc(x.desc || 'Compra')}</strong><small>${dm(x.data)}${x.compra && !x.id ? ', ainda vai entrar' : ''}</small></span><strong class="m">${fmt(x.valor)}</strong></li>`;
const compras = f => f.itens.length || f.antes ? `<ul class="cc-itens">${f.itens.map(linhaItem).join('')}${f.antes ? `<li><span><strong>O que já estava na fatura</strong><small>quando você cadastrou o cartão</small></span><strong class="m">${fmt(f.antes)}</strong></li>` : ''}</ul>` : '<p class="muted">Nenhuma compra ainda. Ao anotar, escolha este cartão em "Pagou com".</p>';

/* ---------- o cartão em 3D ----------
   Feito só com CSS: a espessura são camadas, o brilho segue o dedo ou o mouse, e tocar de novo vira o cartão. */
let SEL = null;
const estilo = v => `--c1:${v.cor[0]};--c2:${v.cor[1]};--ct:${v.tinta}`;
const ONDAS = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M7 8.5a6 6 0 0 1 0 7M11 6a10 10 0 0 1 0 12M15 3.5a14 14 0 0 1 0 17"/></svg>';
function plastico(c, frente, verso = '') {
  const v = visual(c), marca = v.b.marca || c.nome || 'Seu cartão', apelido = v.b.marca && limpo(c.nome) !== limpo(v.b.nome) ? c.nome : '';
  return `<span class="c3-in arte-${v.arte}" style="${estilo(v)}">${'<i class="c3-borda"></i>'.repeat(5)}<span class="c3-face c3-frente"><span class="c3-topo"><b class="c3-marca">${esc(marca)}</b>${ONDAS}</span><span class="c3-chip"></span><span class="c3-pe">${frente}${apelido ? `<span class="c3-apelido">${esc(apelido)}</span>` : ''}</span><span class="c3-luz"></span></span>${verso ? `<span class="c3-face c3-verso"><span class="c3-tarja"></span><span class="c3-dados">${verso}</span><span class="c3-luz"></span></span>` : ''}</span>`;
}
const diz = c => c.semDatas ? `Gastos em ${nomeMes(mesDe(hojeISO()))}` : 'Fatura aberta';
function carteira(X) {
  const item = ({ c, aberta, livre }) => { const on = c.id === SEL, d = (t, v) => `<span><small>${t}</small><b class="m">${v}</b></span>`;
    return `<li><button type="button" class="c3${on ? ' on' : ''}" data-acao="cartao-ver" data-id="${c.id}" aria-pressed="${on}" aria-label="${esc(c.nome)}: ${diz(c).toLowerCase()} ${fmt(aberta.total)}">${plastico(c, `<span class="c3-valor"><small>${diz(c)}</small><b class="m">${fmt(aberta.total)}</b></span>`, (c.semDatas ? d('Compras no mês', aberta.itens.length) : d('Fecha', dm(aberta.fecha)) + d('Vence', dm(aberta.vence))) + (c.limite ? d('Limite livre', fmt0(livre)) : ''))}</button></li>`; };
  return `<section class="s12 carteira-c" aria-label="Seus cartões"><ul class="carteira" id="carteira">${X.map(item).join('')}<li><button type="button" class="c3-novo" data-acao="cartao-novo">${ic('mais', 24)}<span>Outro cartão</span></button></li></ul></section>`;
}
function verCartao(id, rolar = true) {
  const b = document.querySelector(`.c3[data-id="${CSS.escape(id)}"]`), h = hojeISO(), c = S.D.cartoes.find(x => x.id === id); if (!b || !c) return;
  if (id !== SEL) {
    SEL = id; document.querySelectorAll('.carteira .c3').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.classList.remove('virado'); x.setAttribute('aria-pressed', on); });
    const p = document.getElementById('ccPainel'); if (p) p.outerHTML = cartao(K.situacaoCartao(S.D, c, h), h, p.classList.contains('s5'));
  } else if (rolar) b.classList.toggle('virado');
  if (rolar) centrar(b, true);
}
/* a rolagem que o próprio app faz não escolhe cartão: num aparelho lento ela pararia no meio e voltaria ao anterior */
let guiado = true; ['touchstart', 'wheel', 'pointerdown'].forEach(n => document.addEventListener(n, ev => { if (ev.target.closest?.('#carteira')) guiado = false; }, { passive: true }));
function centrar(b, suave) { guiado = true; const l = b.closest('.carteira'), li = b.parentElement; l.scrollTo({ left: li.offsetLeft - (l.clientWidth - li.offsetWidth) / 2, behavior: suave && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant' }); }
/* inclina com o mouse ou o dedo */
const solta = b => ['--rx', '--ry', '--gx', '--gy'].forEach(k => b.style.removeProperty(k));
document.addEventListener('pointermove', ev => {
  const b = ev.target.closest?.('.c3'); if (!b || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = b.getBoundingClientRect(), x = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), y = Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height));
  b.style.setProperty('--ry', `${(x - .5) * 34}deg`); b.style.setProperty('--rx', `${(.5 - y) * 26}deg`); b.style.setProperty('--gx', `${x * 100}%`); b.style.setProperty('--gy', `${y * 100}%`);
}, { passive: true });
['pointerout', 'pointercancel'].forEach(n => document.addEventListener(n, ev => { const b = ev.target.closest?.('.c3'); if (b && !b.contains(ev.relatedTarget)) solta(b); }));
/* deslizou a carteira: vale o cartão que parou no meio */
let tRola; document.addEventListener('scroll', ev => {
  const l = ev.target; if (l?.id !== 'carteira') return; clearTimeout(tRola);
  tRola = setTimeout(() => { if (!l.isConnected || guiado) return; const m = l.scrollLeft + l.clientWidth / 2, B = [...l.querySelectorAll('.c3')].map(b => ({ b, d: Math.abs(b.parentElement.offsetLeft + b.parentElement.offsetWidth / 2 - m) })).sort((a, z) => a.d - z.d)[0]; if (B && B.b.dataset.id !== SEL) verCartao(B.b.dataset.id, false); }, 140);
}, { capture: true, passive: true });
/* ao desenhar a tela, a carteira já abre no cartão escolhido */
const posicionar = () => requestAnimationFrame(() => { const l = document.getElementById('carteira'), b = l?.querySelector('.c3.on'); if (b) centrar(b, false); });

function cartao(x, hoje, so) {
  const { c, aberta, fechada } = x, nome = esc(c.nome);
  const lim = c.limite ? `<div class="cc-lim"><div class="cc-lim-cab"><span>Limite usado</span><span class="m">${fmt0(x.usado)} de ${fmt0(c.limite)}</span></div><div class="barra ${x.parte > .8 ? 'cc-alto' : ''}" role="img" aria-label="${pct(x.parte)}% do limite usado"><i style="width:${pct(x.parte)}%"></i></div><small class="muted">${x.livre >= 0 ? `Sobram ${M(x.livre)}, já contando as parcelas que faltam.` : `Passou ${M(-x.livre)} do limite que você cadastrou.`}</small></div>` : '';
  const fech = fechada ? `<div class="cc-fechada"><div><strong>Fatura de ${nomeMes(fechada.mes)}: <span class="m">${fmt(fechada.total)}</span></strong><small>${fechada.vence < hoje ? `Venceu dia ${dm(fechada.vence)}. Já pagou?` : fechada.vence === hoje ? 'Fechou e vence hoje.' : `Fechou e vence dia ${dm(fechada.vence)}.`}</small></div><button type="button" class="btn btn-primario" data-acao="fatura-paguei" data-id="${c.id}" data-mes="${fechada.mes}" aria-label="Paguei a fatura de ${nomeMes(fechada.mes)} do ${nome}">Paguei</button></div>` : '';
  const pagas = Object.keys(c.pagas || {}).sort().slice(-1).filter(m => m >= addMes(mesDe(hoje), -1))[0];
  return `<section class="card ${so ? 's5' : 's12'} cc" id="ccPainel" aria-labelledby="hcc-${c.id}"><div class="cc-cab"><h2 id="hcc-${c.id}">${nome}</h2><button type="button" class="icone-redondo" data-acao="cartao-editar" data-id="${c.id}" aria-label="Editar ${nome}">${ic('editar', 18)}</button></div>
    ${fech}
    <p class="rotulo">${diz(c)}</p><p class="cc-v"><strong class="m numero">${fmt(aberta.total)}</strong></p>
    ${c.semDatas ? `<p class="muted">Quer ver a fatura e ser avisado antes de vencer? <button type="button" class="link" data-acao="cartao-editar" data-id="${c.id}">Coloque os dias</button> ou traga a fatura, que o Tino preenche.</p>${lim}` : `<p class="muted">Fecha dia ${dm(aberta.fecha)} e vence dia ${dm(aberta.vence)}. ${aberta.paga ? 'Ela já está paga.' : c.auto ? 'Está no débito automático.' : ''}</p>${lim}`}
    ${compras({ ...aberta, itens: aberta.itens.slice(0, 5) })}${aberta.itens.length > 5 ? `<details class="mais"><summary>Ver mais ${plural(aberta.itens.length - 5, 'compra', 'compras')}</summary>${compras({ itens: aberta.itens.slice(5), antes: 0 })}</details>` : ''}
    ${pagas ? `<p class="muted pequeno">Fatura de ${nomeMes(pagas)} paga. <button type="button" class="link" data-acao="fatura-desfaz" data-id="${c.id}" data-mes="${pagas}">Desmarcar</button></p>` : ''}
    <p class="muted pequeno">Ao anotar, escreva "tênis 300 em 6x no ${nome}" e o Tino divide sozinho.</p></section>`;
}
/* os próximos meses: o que já tem dono antes de o mês começar */
function proximos(hoje) {
  const L = K.compromissos(S.D, hoje); if (!L.length) return '';
  const mx = Math.max(...L.map(x => x.total)), p = L[0], linha = x => `<li><details><summary><span class="pm-mes">${cap(nomeMes(x.mes))}${x.mes.slice(0, 4) !== hoje.slice(0, 4) ? ` <small>${x.mes.slice(0, 4)}</small>` : ''}</span><span class="pm-b" aria-hidden="true"><i style="width:${Math.max(3, x.total / mx * 100)}%"></i></span><strong class="m">${fmt0(x.total)}</strong></summary><ul class="cc-itens">${x.itens.map(i => linhaItem({ desc: K.nomeParcela(i.p, i.k), data: i.data, valor: i.valor })).join('')}</ul></details></li>`;
  return `<section class="card s7" aria-labelledby="h-pm"><div class="card-cab"><h2 id="h-pm">Os próximos meses</h2></div><p>Em ${nomeMes(p.mes)}, ${M(p.total)} já estão comprometidos com parcelas${S.D.guia?.renda ? `, ${pct(p.total / S.D.guia.renda)}% do que você ganha` : ''}.</p><ul class="pm">${L.slice(0, 6).map(linha).join('')}</ul>${L.length > 6 ? `<details class="mais"><summary>Ver até ${nomeMes(L.at(-1).mes)} de ${L.at(-1).mes.slice(0, 4)}</summary><ul class="pm">${L.slice(6).map(linha).join('')}</ul></details>` : ''}</section>`;
}
function parceladas() {
  const L = (S.D.compras || []).filter(p => p.ate < p.n).sort((a, b) => (a.n - a.ate) - (b.n - b.ate)); if (!L.length) return '';
  const onde = p => S.D.cartoes.find(c => c.id === p.cartao)?.nome || 'fora do cartão';
  return `<section class="card s12" aria-labelledby="h-pc"><div class="card-cab"><h2 id="h-pc">Compras parceladas</h2></div><ul class="cc-parc">${L.map(p => `<li><button type="button" data-acao="compra-editar" data-id="${p.id}" aria-label="Editar: ${esc(p.desc)}"><span><strong>${esc(p.desc)}</strong><small>${p.ate} de ${p.n} pagas, ${esc(onde(p))}</small></span><span class="cc-parc-v"><strong class="m">${fmt(K.valorParcela(p, Math.min(p.n, p.ate + 1)))}</strong><small>faltam <span class="m">${fmt0(K.faltaPagar(p))}</span></small></span></button></li>`).join('')}</ul></section>`;
}

export function vCartoes() {
  const D = S.D, h = hojeISO(), bt = `<button type="button" class="btn btn-primario" data-acao="cartao-novo">${ic('mais', 18)}Cadastrar cartão</button>`, parc = `<button type="button" class="btn" data-acao="compra-nova">${ic('mais', 18)}Compra parcelada</button>`;
  const cab = topo('Meus gastos', 'A fatura, o limite e o que ainda falta pagar', D.cartoes.length ? parc : '') + abas(ABAS_GASTOS, 'cartoes', 'Meus gastos'), resto = proximos(h) + parceladas();
  if (!D.cartoes.length) return `${cab}<div class="grid entrar cartoes-tela"><section class="card s12">${vazio('cartao', 'Quanto vem na próxima fatura?', 'Toque no seu banco e pronto: o Tino mostra o que você gasta em cada cartão. Com o dia em que vence, ele também avisa antes. Não pedimos o número do cartão.', `<div class="vazio-ac">${bt}${parc}</div>`)}</section>${resto}</div>`;
  if (!D.cartoes.some(c => c.id === SEL)) SEL = D.cartoes[0].id; const X = D.cartoes.map(c => K.situacaoCartao(D, c, h)); posicionar();
  return `${cab}<div class="grid entrar cartoes-tela">${carteira(X)}${cartao(X.find(x => x.c.id === SEL), h, !!proximos(h))}${resto}</div>`;
}

/* ---------- cadastrar e editar o cartão ---------- */
/* uma conta "Fatura" ou "Nubank" em Contas a pagar contaria a mesma fatura duas vezes */
const contaIgual = nome => S.D.contas.find(c => { const n = limpo(c.nome), k = limpo(nome); return /\b(fatura|cartao)\b/.test(n) && (!k || n.includes(k) || /^(fatura|cartao)( do cartao| de credito)?$/.test(n)); });
export function abrirCartao(id = null) {
  const c = id && S.D.cartoes.find(x => x.id === id); if (!c && S.D.cartoes.length >= K.MAX_CARTOES) return toast(`O limite é de ${K.MAX_CARTOES} cartões.`, 'erro');
  const cor = c?.cor || CORES_DESEJO[S.D.cartoes.length % CORES_DESEJO.length], dup = !c && contaIgual(''), banco = c ? c.banco || bancoDe(c.nome) || 'outro' : '', d = c && !c.semDatas;
  abrirDialogo(c ? 'Editar cartão' : 'Qual é o seu cartão?', c ? '' : 'Toque no banco. O resto é opcional.', `<form data-form="cartao" data-id="${c?.id || ''}" novalidate>
    <div class="c3 c3-previa on" id="ccPrevia" aria-hidden="true">${plastico({ nome: c?.nome || '', banco: banco || 'outro', cor, preto: c?.preto }, '')}</div>
    <fieldset class="bancos"><legend class="sr-only">Banco</legend>${BANDEIRAS.map(b => `<label><input type="radio" name="cc-banco" value="${b.id}" ${b.id === banco ? 'checked' : ''}><span><i style="background:linear-gradient(135deg,${b.cor[0]},${b.cor[1]})"></i>${esc(b.nome)}</span></label>`).join('')}</fieldset>
    <div class="campos c2">${campo({ id: 'cc-nome', rotulo: 'Nome', valor: c?.nome, ph: 'Ex.: Nubank', attrs: 'maxlength="30"', dica: 'só o apelido, nunca o número' })}
    <label class="caixa-check"><input type="checkbox" id="cc-preto" ${c?.preto ? 'checked' : ''}><span>É a versão preta <small class="muted">(black)</small></span></label></div>
    <fieldset class="escolha-cor" id="ccCores" ${banco === 'outro' ? '' : 'hidden'}><legend>Cor</legend>${CORES_DESEJO.map(x => `<label class="cor-${x}"><input type="radio" name="cc-cor" value="${x}" ${x === cor ? 'checked' : ''}><span><span class="sr-only">${NOMES_COR[x]}</span></span></label>`).join('')}</fieldset>
    <details class="mais" id="ccMais" ${c ? 'open' : ''}><summary>Dias e limite (opcional)</summary><p class="muted pequeno">Com o dia em que vence, o Tino mostra a fatura e avisa antes. Trazendo a fatura em PDF, ele preenche sozinho.</p><div class="campos c2">
    ${campo({ id: 'cc-vence', rotulo: 'Vence no dia', tipo: 'numero', valor: d ? c.vence : '', ph: '10', attrs: 'maxlength="2"' })}
    ${campo({ id: 'cc-fecha', rotulo: 'Fecha no dia', tipo: 'numero', valor: d ? c.fecha : '', ph: '3', attrs: 'maxlength="2"', dica: 'vazio: 7 dias antes de vencer' })}
    ${campo({ id: 'cc-limite', rotulo: 'Limite', tipo: 'dinheiro', valor: valorInput(c?.limite), ph: '0' })}
    ${campo({ id: 'cc-antes', rotulo: 'Já tem na fatura aberta', tipo: 'dinheiro', valor: valorInput(c?.antes && c.antes.mes === K.mesFatura(c, hojeISO()) ? c.antes.valor : null), ph: '0', dica: 'só o que você ainda não anotou no Tino' })}</div>
    <label class="caixa-check"><input type="checkbox" id="cc-auto" ${c?.auto ? 'checked' : ''}><span>Está no débito automático <small class="muted">(o Tino marca como paga no vencimento)</small></span></label></details>
    ${dup ? `<label class="caixa-check"><input type="checkbox" id="cc-dup" value="${dup.id}" checked><span>Tirar "${esc(dup.nome)}" de Contas a pagar <small class="muted">(a fatura já aparece lá sozinha)</small></span></label>` : ''}
    ${pe('Salvar', c ? `<button type="button" class="btn btn-perigo" data-acao="cartao-apagar" data-id="${c.id}">${ic('lixo', 18)}Apagar</button>` : '')}`, true);
}
/* escolheu o banco: o cartão de cima muda e o nome já vem escrito */
document.addEventListener('input', ev => {
  const f = ev.target.form; if (f?.dataset.form !== 'cartao') return; const id = f.querySelector('[name=cc-banco]:checked')?.value || 'outro', n = $('#cc-nome');
  if (ev.target.name === 'cc-banco') { if (!n.value.trim() || n.dataset.auto === n.value) { n.value = id === 'outro' ? '' : nomeLivre(bandeira(id).nome, S.D.cartoes.filter(c => c.id !== f.dataset.id)); n.dataset.auto = n.value; } $('#ccCores').hidden = id !== 'outro'; }
  $('#ccPrevia').innerHTML = plastico({ nome: n.value.trim(), banco: id, cor: f.querySelector('[name=cc-cor]:checked')?.value, preto: $('#cc-preto').checked }, '');
});
function salvarCartao(f) {
  const D = S.D, c = D.cartoes.find(x => x.id === f.dataset.id), nome = $('#cc-nome').value.trim(), num = (id, vz) => { const t = $(id).value.trim(); return t ? parseValor(t) : vz; }, limite = num('#cc-limite', null), antes = num('#cc-antes', null), vTxt = $('#cc-vence').value.trim(), fTxt = $('#cc-fecha').value.trim(), liga = $('#cc-auto').checked, semDatas = !vTxt && !fTxt && !liga && !antes, vence = +vTxt, fecha = fTxt ? +fTxt : K.fechaPorVence(vence), dia = d => Number.isInteger(d) && d >= 1 && d <= 31, e = {};
  if (!nome) e['cc-nome'] = 'Dê um nome.'; else if (D.cartoes.some(x => x !== c && limpo(x.nome) === limpo(nome))) e['cc-nome'] = 'Já existe um cartão com esse nome.';
  if (limite != null && !(limite >= 0 && limite <= 1e8)) e['cc-limite'] = 'Coloque um valor ou deixe vazio.';
  if (antes != null && !(antes >= 0 && antes <= 1e8)) e['cc-antes'] = 'Coloque um valor ou deixe vazio.';
  if (semDatas) { /* só o banco já basta */ } else if (!dia(vence)) e['cc-vence'] = vTxt ? 'Um dia de 1 a 31.' : 'Falta o dia em que vence.'; else if (fecha === vence) e['cc-vence'] = 'O vencimento é alguns dias depois de fechar.';
  if (!semDatas && fTxt && !dia(fecha)) e['cc-fecha'] = 'Um dia de 1 a 31.';
  if (Object.keys(e).some(k => k !== 'cc-nome')) $('#ccMais').open = true;
  if (mostrarErros(f, e)) return;
  const banco = f.querySelector('[name=cc-banco]:checked')?.value || bancoDe(nome) || 'outro', dup = $('#cc-dup')?.checked ? $('#cc-dup').value : null, x = { nome, limite: limite || null, ...(semDatas ? K.SEM_DATAS : { fecha, vence }), banco, preto: $('#cc-preto').checked, cor: f.querySelector('[name=cc-cor]:checked')?.value || 'roxo' };
  x.antes = antes > 0 ? { mes: K.mesFatura(x, hojeISO()), valor: antes } : c?.antes && c.antes.mes !== K.mesFatura(c, hojeISO()) ? c.antes : null;
  mudou(c ? 'Cartão salvo.' : `${nome} cadastrado.`, () => { const k = c || { id: novoId(), pagas: {} }; Object.assign(k, x); if (!semDatas) delete k.semDatas; if (!k.preto) delete k.preto; SEL = k.id; if (!c) D.cartoes.push(k); if (!liga) { delete k.auto; delete k.desde; } else if (!k.auto) { k.auto = true; k.desde = hojeISO(); } if (dup) D.contas = D.contas.filter(k => k.id !== dup); });
}
export function pagueiFatura(id, mes) {
  const c = S.D.cartoes.find(x => x.id === id); if (!c) return; const f = K.fatura(S.D, c, mes);
  /* as compras já entraram nos gastos uma a uma: pagar a fatura só mexe no saldo da conta */
  mudou(`Fatura do ${c.nome} paga.${S.D.caixa ? ' Já saiu do seu saldo.' : ''}`, () => { c.pagas[mes] = { em: hojeISO(), valor: f.total }; });
}
export const desfazerFatura = (id, mes) => { const c = S.D.cartoes.find(x => x.id === id); if (c) mudou('A fatura voltou para a lista.', () => { delete c.pagas[mes]; }); };

/* ---------- compra parcelada ---------- */
export const opcoesCartao = (nada = 'Pix, débito ou dinheiro') => [['', nada], ...S.D.cartoes.map(c => [c.id, c.nome])];
export function abrirCompra(id = null) {
  const p = id && S.D.compras.find(x => x.id === id), cat = p ? p.cat : S.D.orcamento.some(c => c.id === 'parcelas') ? 'parcelas' : 'compras';
  if (!p && S.D.compras.length >= K.MAX_COMPRAS) return toast('Você chegou ao limite de compras parceladas. Apague as que já acabaram.', 'erro');
  abrirDialogo(p ? 'Editar compra' : 'Compra parcelada', p ? `${plural(p.ate, 'parcela já entrou', 'parcelas já entraram')} nos gastos.` : 'Cada parcela entra nos gastos no dia dela.', `<form data-form="compra" data-id="${p?.id || ''}" novalidate><div class="campos c2">
    ${campo({ id: 'cp-desc', rotulo: 'O que comprou', valor: p?.desc, ph: 'Ex.: Tênis', attrs: 'maxlength="60"', classe: 'inteiro' })}
    ${campo({ id: 'cp-valor', rotulo: 'Valor total', tipo: 'dinheiro', valor: valorInput(p?.valor), ph: '300' })}
    ${campo({ id: 'cp-n', rotulo: 'Em quantas vezes', tipo: 'numero', valor: p?.n ?? '', ph: '6', attrs: 'maxlength="2"' })}
    ${campo({ id: 'cp-data', rotulo: 'Dia da compra', tipo: 'date', valor: p?.data || hojeISO(), attrs: `max="${hojeISO()}"`, dica: 'pode ser antiga: o Tino conta quantas já passaram' })}
    ${seletor({ id: 'cp-cartao', rotulo: 'Pagou com', opcoes: opcoesCartao('Carnê, boleto ou outro'), valor: p ? p.cartao || '' : S.D.cartoes[0]?.id || '' })}
    ${seletor({ id: 'cp-cat', rotulo: 'Categoria', opcoes: S.D.orcamento.map(c => [c.id, c.nome]), valor: catDe(cat, S.D.orcamento).id, classe: 'inteiro' })}</div>
    ${pe('Salvar', p ? `<button type="button" class="btn btn-perigo" data-acao="compra-apagar" data-id="${p.id}">${ic('lixo', 18)}Apagar todas as parcelas</button>` : '')}`);
}
function salvarCompra(f) {
  const D = S.D, h = hojeISO(), p = D.compras.find(x => x.id === f.dataset.id), desc = $('#cp-desc').value.trim(), valor = parseValor($('#cp-valor').value), n = +$('#cp-n').value, data = $('#cp-data').value, cartao = $('#cp-cartao').value || null, cat = $('#cp-cat').value, e = {};
  if (!desc) e['cp-desc'] = 'Diga o que comprou.';
  if (!(valor > 0) || valor > 1e8) e['cp-valor'] = 'Coloque o valor total.';
  if (!(Number.isInteger(n) && n >= 2 && n <= K.MAX_PARCELAS)) e['cp-n'] = `De 2 a ${K.MAX_PARCELAS} vezes.`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || data > h) e['cp-data'] = 'Escolha um dia até hoje.';
  if (mostrarErros(f, e)) return;
  if (!p) return mudou(`${desc}: ${n}x de ${fmt(K.valorParcela({ valor, n }, n))}.`, () => K.registrarCompra(D, { id: novoId(), desc, valor, n, data, cat, cartao, catFixa: true }, h));
  mudou('Compra salva.', () => {
    const conta = p.valor !== valor || p.n !== n || p.data !== data, k = chaveDe(desc);
    Object.assign(p, { desc, cat, cartao });
    if (conta) { D.lancamentos = D.lancamentos.filter(l => l.compra !== p.id); delete p.parcela; Object.assign(p, { valor, n, data, ate: 0 }); K.lancarParcelas(D, h); }
    else D.lancamentos.filter(l => l.compra === p.id).forEach(l => { l.desc = K.nomeParcela(p, l.parc[0]); l.cat = cat; if (cartao) l.cartao = cartao; else delete l.cartao; });
    if (k && cat !== 'parcelas') D.regrasGasto[k] = cat;
  });
}
export const apagarCompra = id => mudou('Compra apagada, com todas as parcelas.', () => K.apagarCompra(S.D, id));

export const ACOES = { 'cartao-ver': b => verCartao(b.dataset.id),
  'cartao-novo': () => abrirCartao(), 'cartao-editar': b => abrirCartao(b.dataset.id), 'cartao-apagar': b => mudou('Cartão apagado. Os gastos continuam.', () => K.apagarCartao(S.D, b.dataset.id)),
  'fatura-paguei': b => pagueiFatura(b.dataset.id, b.dataset.mes), 'fatura-desfaz': b => desfazerFatura(b.dataset.id, b.dataset.mes),
  'compra-nova': () => abrirCompra(), 'compra-editar': b => abrirCompra(b.dataset.id), 'compra-apagar': b => apagarCompra(b.dataset.id),
};
export const ENVIOS = { cartao: salvarCartao, compra: salvarCompra };
