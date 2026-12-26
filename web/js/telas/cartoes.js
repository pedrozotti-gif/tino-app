/* Cartão: aba de Meus gastos. A fatura de cada cartão, o limite, as compras parceladas e quanto dos próximos meses já está comprometido. As contas ficam em cartoes.js. */
import { $, ic, esc, campo, seletor, mostrarErros, parseValor, valorInput, fmt, fmt0, cap, nomeMes, plural, novoId, fmtData, toast } from '../util.js';
import { S, CORES_DESEJO } from '../estado.js';
import { hojeISO, mesDe, addMes } from '../calculos.js';
import { limpo, catDe, chaveDe } from '../gastos.js';
import * as K from '../cartoes.js';
import { topo, vazio, abas, abrirDialogo, mudou } from '../nucleo.js';
import { ABAS_GASTOS } from './contas.js';

const M = v => `<span class="m">${fmt0(v)}</span>`, dm = d => fmtData(d).slice(0, 5);
const NOMES_COR = { roxo: 'Roxo', coral: 'Coral', menta: 'Verde', azul: 'Azul', ambar: 'Amarelo', rosa: 'Rosa' };
const pe = (t, antes = '') => `<div class="dlg-rodape">${antes}<button type="submit" class="btn btn-primario">${ic('ok', 18)}${t}</button></div></form>`;
const pct = f => Math.round(Math.min(1, Math.max(0, f)) * 100);

const linhaItem = x => `<li><span><strong>${esc(x.desc || 'Compra')}</strong><small>${dm(x.data)}${x.compra && !x.id ? ', ainda vai entrar' : ''}</small></span><strong class="m">${fmt(x.valor)}</strong></li>`;
const compras = f => f.itens.length || f.antes ? `<ul class="cc-itens">${f.itens.map(linhaItem).join('')}${f.antes ? `<li><span><strong>O que já estava na fatura</strong><small>quando você cadastrou o cartão</small></span><strong class="m">${fmt(f.antes)}</strong></li>` : ''}</ul>` : '<p class="muted">Nenhuma compra nesta fatura.</p>';

function cartao(x, hoje, so) {
  const { c, aberta, fechada } = x, nome = esc(c.nome);
  const lim = c.limite ? `<div class="cc-lim"><div class="cc-lim-cab"><span>Limite usado</span><span class="m">${fmt0(x.usado)} de ${fmt0(c.limite)}</span></div><div class="barra ${x.parte > .8 ? 'cc-alto' : ''}" role="img" aria-label="${pct(x.parte)}% do limite usado"><i style="width:${pct(x.parte)}%"></i></div><small class="muted">${x.livre >= 0 ? `Sobram ${M(x.livre)}, já contando as parcelas que faltam.` : `Passou ${M(-x.livre)} do limite que você cadastrou.`}</small></div>` : '';
  const fech = fechada ? `<div class="cc-fechada"><div><strong>Fatura de ${nomeMes(fechada.mes)}: <span class="m">${fmt(fechada.total)}</span></strong><small>${fechada.vence < hoje ? `Venceu dia ${dm(fechada.vence)}. Já pagou?` : fechada.vence === hoje ? 'Fechou e vence hoje.' : `Fechou e vence dia ${dm(fechada.vence)}.`}</small></div><button type="button" class="btn btn-primario" data-acao="fatura-paguei" data-id="${c.id}" data-mes="${fechada.mes}" aria-label="Paguei a fatura de ${nomeMes(fechada.mes)} do ${nome}">Paguei</button></div>` : '';
  const pagas = Object.keys(c.pagas || {}).sort().slice(-1).filter(m => m >= addMes(mesDe(hoje), -1))[0];
  return `<section class="card ${so ? 's5' : 's6'} cc cor-${c.cor}" aria-labelledby="hcc-${c.id}"><div class="cc-cab"><span class="cc-ic">${ic('cartao', 22)}</span><h2 id="hcc-${c.id}">${nome}</h2><button type="button" class="icone-redondo" data-acao="cartao-editar" data-id="${c.id}" aria-label="Editar ${nome}">${ic('editar', 18)}</button></div>
    ${fech}
    <p class="rotulo">Fatura aberta</p><p class="cc-v"><strong class="m numero">${fmt0(aberta.total)}</strong></p>
    <p class="muted">Fecha dia ${dm(aberta.fecha)} e vence dia ${dm(aberta.vence)}. ${aberta.paga ? 'Ela já está paga.' : c.auto ? 'Está no débito automático.' : ''}</p>${lim}
    <details class="mais"><summary>Ver as compras (${aberta.itens.length + (aberta.antes ? 1 : 0)})</summary>${compras(aberta)}</details>
    ${pagas ? `<p class="muted pequeno">Fatura de ${nomeMes(pagas)} paga. <button type="button" class="link" data-acao="fatura-desfaz" data-id="${c.id}" data-mes="${pagas}">Desmarcar</button></p>` : ''}</section>`;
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
  return `<section class="card ${S.D.cartoes.length === 1 ? 's12' : 's5'}" aria-labelledby="h-pc"><div class="card-cab"><h2 id="h-pc">Compras parceladas</h2></div><ul class="cc-parc">${L.map(p => `<li><button type="button" data-acao="compra-editar" data-id="${p.id}" aria-label="Editar: ${esc(p.desc)}"><span><strong>${esc(p.desc)}</strong><small>${p.ate} de ${p.n} pagas, ${esc(onde(p))}</small></span><span class="cc-parc-v"><strong class="m">${fmt(K.valorParcela(p, Math.min(p.n, p.ate + 1)))}</strong><small>faltam <span class="m">${fmt0(K.faltaPagar(p))}</span></small></span></button></li>`).join('')}</ul></section>`;
}

export function vCartoes() {
  const D = S.D, h = hojeISO(), bt = `<button type="button" class="btn btn-primario" data-acao="cartao-novo">${ic('mais', 18)}Cadastrar cartão</button>`, parc = `<button type="button" class="btn" data-acao="compra-nova">${ic('mais', 18)}Compra parcelada</button>`;
  const cab = topo('Meus gastos', 'A fatura, o limite e o que ainda falta pagar', D.cartoes.length ? parc : '') + abas(ABAS_GASTOS, 'cartoes', 'Meus gastos'), resto = proximos(h) + parceladas();
  if (!D.cartoes.length) return `${cab}<div class="grid entrar cartoes-tela"><section class="card s12">${vazio('cartao', 'Quanto vem na próxima fatura?', 'Cadastre o cartão com o dia em que fecha e o dia em que vence. O Tino soma as compras, avisa antes de vencer e mostra as parcelas dos próximos meses. Não pedimos o número do cartão.', `<div class="vazio-ac">${bt}${parc}</div>`)}</section>${resto}</div>`;
  return `${cab}<div class="grid entrar cartoes-tela">${D.cartoes.map(c => cartao(K.situacaoCartao(D, c, h), h, D.cartoes.length === 1 && !!resto)).join('')}${resto}
    <p class="s12 cc-pe"><button type="button" class="btn" data-acao="cartao-novo">${ic('mais', 18)}Outro cartão</button><span class="muted">Ao anotar, escreva "tênis 300 em 6x no ${esc(D.cartoes[0].nome)}" e o Tino divide sozinho.</span></p></div>`;
}

/* ---------- cadastrar e editar o cartão ---------- */
/* uma conta "Fatura" ou "Nubank" em Contas a pagar contaria a mesma fatura duas vezes */
const contaIgual = nome => S.D.contas.find(c => { const n = limpo(c.nome), k = limpo(nome); return /\b(fatura|cartao)\b/.test(n) && (!k || n.includes(k) || /^(fatura|cartao)( do cartao| de credito)?$/.test(n)); });
export function abrirCartao(id = null) {
  const c = id && S.D.cartoes.find(x => x.id === id); if (!c && S.D.cartoes.length >= K.MAX_CARTOES) return toast(`O limite é de ${K.MAX_CARTOES} cartões.`, 'erro');
  const cor = c?.cor || CORES_DESEJO[S.D.cartoes.length % CORES_DESEJO.length], dup = !c && contaIgual('');
  abrirDialogo(c ? 'Editar cartão' : 'Novo cartão', c ? '' : 'Os dias e o limite estão no app do banco, na parte da fatura.', `<form data-form="cartao" data-id="${c?.id || ''}" novalidate><div class="campos c2">
    ${campo({ id: 'cc-nome', rotulo: 'Nome', valor: c?.nome, ph: 'Ex.: Nubank', attrs: 'maxlength="30"', dica: 'só o apelido, nunca o número' })}
    ${campo({ id: 'cc-limite', rotulo: 'Limite', tipo: 'dinheiro', valor: valorInput(c?.limite), ph: '0', dica: 'opcional' })}
    ${campo({ id: 'cc-fecha', rotulo: 'Fecha no dia', tipo: 'numero', valor: c?.fecha ?? '', ph: '3', attrs: 'maxlength="2"' })}
    ${campo({ id: 'cc-vence', rotulo: 'Vence no dia', tipo: 'numero', valor: c?.vence ?? '', ph: '10', attrs: 'maxlength="2"' })}
    ${campo({ id: 'cc-antes', rotulo: 'Quanto já tem na fatura aberta', tipo: 'dinheiro', valor: valorInput(c?.antes && c.antes.mes === K.mesFatura(c, hojeISO()) ? c.antes.valor : null), ph: '0', classe: 'inteiro', dica: 'opcional. Só o que você ainda não anotou no Tino' })}</div>
    <fieldset class="escolha-cor"><legend>Cor</legend>${CORES_DESEJO.map(x => `<label class="cor-${x}"><input type="radio" name="cc-cor" value="${x}" ${x === cor ? 'checked' : ''}><span><span class="sr-only">${NOMES_COR[x]}</span></span></label>`).join('')}</fieldset>
    <label class="caixa-check"><input type="checkbox" id="cc-auto" ${c?.auto ? 'checked' : ''}><span>Está no débito automático <small class="muted">(o Tino marca como paga no vencimento)</small></span></label>
    ${dup ? `<label class="caixa-check"><input type="checkbox" id="cc-dup" value="${dup.id}" checked><span>Tirar "${esc(dup.nome)}" de Contas a pagar <small class="muted">(a fatura já aparece lá sozinha)</small></span></label>` : ''}
    ${pe('Salvar', c ? `<button type="button" class="btn btn-perigo" data-acao="cartao-apagar" data-id="${c.id}">${ic('lixo', 18)}Apagar</button>` : '')}`);
}
function salvarCartao(f) {
  const D = S.D, c = D.cartoes.find(x => x.id === f.dataset.id), nome = $('#cc-nome').value.trim(), num = (id, vz) => { const t = $(id).value.trim(); return t ? parseValor(t) : vz; }, limite = num('#cc-limite', null), antes = num('#cc-antes', null), fecha = +$('#cc-fecha').value, vence = +$('#cc-vence').value, dia = d => Number.isInteger(d) && d >= 1 && d <= 31, e = {};
  if (!nome) e['cc-nome'] = 'Dê um nome.'; else if (D.cartoes.some(x => x !== c && limpo(x.nome) === limpo(nome))) e['cc-nome'] = 'Já existe um cartão com esse nome.';
  if (limite != null && !(limite >= 0 && limite <= 1e8)) e['cc-limite'] = 'Coloque um valor ou deixe vazio.';
  if (antes != null && !(antes >= 0 && antes <= 1e8)) e['cc-antes'] = 'Coloque um valor ou deixe vazio.';
  if (!dia(fecha)) e['cc-fecha'] = 'Um dia de 1 a 31.';
  if (!dia(vence)) e['cc-vence'] = 'Um dia de 1 a 31.'; else if (dia(fecha) && fecha === vence) e['cc-vence'] = 'O vencimento é alguns dias depois de fechar.';
  if (mostrarErros(f, e)) return;
  const liga = $('#cc-auto').checked, dup = $('#cc-dup')?.checked ? $('#cc-dup').value : null, x = { nome, limite: limite || null, fecha, vence, cor: f.querySelector('[name=cc-cor]:checked')?.value || 'roxo' };
  x.antes = antes > 0 ? { mes: K.mesFatura(x, hojeISO()), valor: antes } : c?.antes && c.antes.mes !== K.mesFatura(c, hojeISO()) ? c.antes : null;
  mudou(c ? 'Cartão salvo.' : `${nome} cadastrado.`, () => { const k = c || { id: novoId(), pagas: {} }; Object.assign(k, x); if (!c) D.cartoes.push(k); if (!liga) { delete k.auto; delete k.desde; } else if (!k.auto) { k.auto = true; k.desde = hojeISO(); } if (dup) D.contas = D.contas.filter(k => k.id !== dup); });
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

export const ACOES = {
  'cartao-novo': () => abrirCartao(), 'cartao-editar': b => abrirCartao(b.dataset.id), 'cartao-apagar': b => mudou('Cartão apagado. Os gastos continuam.', () => K.apagarCartao(S.D, b.dataset.id)),
  'fatura-paguei': b => pagueiFatura(b.dataset.id, b.dataset.mes), 'fatura-desfaz': b => desfazerFatura(b.dataset.id, b.dataset.mes),
  'compra-nova': () => abrirCompra(), 'compra-editar': b => abrirCompra(b.dataset.id), 'compra-apagar': b => apagarCompra(b.dataset.id),
};
export const ENVIOS = { cartao: salvarCartao, compra: salvarCompra };
