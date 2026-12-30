/* Meus gastos: "Este mês" (anotar, importar e acompanhar ao vivo) e "Por categoria" (para onde vai, e se, fôlego, assinaturas e comparação). */
import { caixaDois } from './dois.js';
import { compartilhado } from '../dois.js';
import { $, $$, ic, esc, campo, seletor, mostrarErros, parseValor, valorInput, fmt, fmt0, fmtN, fmtPp, fmtData, cap, nomeMes, plural, novoId, toast } from '../util.js';
import { S, MAX_LANC, comPessoas } from '../estado.js';
import { hojeISO, mesDe, soma } from '../calculos.js';
import { montarPlano } from '../plano.js';
import * as G from '../gastos.js';
import { topo, vazio, abas, termo, minhaCarteira, abrirDialogo, mudou } from '../nucleo.js';
import { respostasVivas, classeReserva, gravarGuia } from '../guia.js';
import { listaPesadas } from './gastosplano.js';
import { lerArquivo, lerEscolhas, fecharRevisao, revisaoHtml, mexeuRevisao, rotuloGuardado, porNoCartao, cartaoDaRevisao, faturasPagas } from './importacao.js';
import { meses as emMeses } from './plano.js';
import { ABAS_GASTOS } from './contas.js';
import { ACEITA, faixaLembrete } from './extrato.js';
import { deSempre } from '../dores.js';
import { registrarEntrada } from './vida.js';
import { mesEmNumeros } from '../dia.js';
import { planoVelho } from '../planogastos.js';
import { lerCartao, registrarCompra, valorParcela, MAX_COMPRAS } from '../cartoes.js';
import { opcoesCartao } from './cartoes.js';
import { ICONE } from './gastosplano.js';
import { tinoVivo } from '../tino.js';
import { corCat, cartaoRosca, cartaoDias } from '../vivos.js';

const M = v => `<span class="m">${fmt0(v)}</span>`, ABAS = ABAS_GASTOS;
const emOrdem = l => [...l].sort((a, b) => a.data.localeCompare(b.data));
const optsCat = () => S.D.orcamento.map(c => [c.id, c.nome]);
const importar = () => `<label class="btn arq">${ic('subir', 18)}Importar extrato<input type="file" id="extrato" ${ACEITA}></label>`;
const card = (id, titulo, corpo, { s = 's6', acao = '', classe = '' } = {}) => `<section class="card ${s} ${classe}" aria-labelledby="h-${id}"><div class="card-cab"><h2 id="h-${id}">${titulo}</h2>${acao}</div>${corpo}</section>`;

/* ===================================================================== ESTE MÊS */
/* quanto dá para gastar por dia, usado aqui e no painel */
export function resumoVivo(v) {
  const n = nomeMes(v.mes), passou = v.livre != null && v.livre < -.5;
  const num = v.porDia == null ? fmt0(v.gasto) : passou ? fmt0(-v.livre) : fmt0(v.porDia);
  const rot = v.porDia == null ? `Você já gastou em ${n}` : passou ? `Passou do combinado em ${n}` : 'Você pode gastar';
  const frase = v.porDia == null ? 'Defina um limite por categoria e o Tino diz quanto dá para gastar por dia.' : passou ? 'Segure o que puder até o fim do mês: cada gasto evitado agora conta.' : `Até o fim de ${n}, já separando as contas fixas. ${v.desde > 1 ? `O que você gastou antes do dia ${v.desde} não está anotado, então a conta vale daí em diante.` : v.restam === 1 ? 'Hoje é o último dia.' : `Faltam ${v.restam} dias.`}`;
  return { rot, num, passou, unid: v.porDia == null || passou ? '' : 'por dia', frase };
}
export const avisosDeLimite = v => v.cats.filter(x => x.estado).sort((a, b) => (b.estado === 'passou') - (a.estado === 'passou') || b.gasto / b.limite - a.gasto / a.limite);
/* Pix com pessoas: o saldo, não só o que saiu. Tocar abre cada Pix */
function linhaPix(p, x, mx) {
  const lim = x?.limite, passou = x?.estado === 'passou', v = p.saldo > .005 ? `+${fmt0(p.saldo)}` : p.saldo < -.005 ? `−${fmt0(-p.saldo)}` : fmt0(0);
  return `<li><button type="button" class="pix-linha" data-acao="pix-pessoas">${icCat(x?.c || { cor: 'k7', id: 'pessoas' })}<span class="cab-b"><span>Pix com pessoas${passou ? ' <span class="selo vermelho">passou</span>' : ''}</span><span class="${passou ? 'neg' : p.saldo > .005 ? 'pos' : 'muted'} m">${v}${lim ? ` de ${fmt0(lim)}` : ''}</span></span><span class="trilho" aria-hidden="true"><span class="ench" style="width:${Math.min(100, p.gasto / (lim || mx) * 100)}%;background:${passou ? 'var(--negative)' : `var(--${x?.c.cor || 'k7'})`}"></span></span>
    <small class="pix-det">Recebeu <span class="m">${fmt0(p.recebeu)}</span> · Enviou <span class="m">${fmt0(p.enviou)}</span>${ic('seta', 14)}</small></button>${p.falta ? `<p class="pix-falta">${ic('aviso', 16)}<span>Faltam os Pix que você recebeu. Importe o extrato deste mês de novo para fechar a conta. Os gastos não se repetem.</span></p>` : ''}</li>`;
}
export function abrirPixPessoas() {
  const mes = mesDe(hojeISO()), p = G.pixPessoas(S.D, mes), n = nomeMes(mes), Ls = [...p.env.map(l => ({ ...l, env: true })), ...p.rec].sort((a, b) => b.data.localeCompare(a.data)), Lig = (S.D.entradas || []).filter(e => e.de && mesDe(e.data) === mes);
  const li = x => x.env ? itemLanc(x).replace('<strong class="m">', '<strong class="m">−') : `<li class="pix-rec"><div class="mov"><span class="mov-ic lanc-ic pos">${ic('baixar', 18)}</span><span class="mov-nome"><strong>${esc(x.desc || 'Pix recebido')}</strong><small>Recebido</small></span><span class="mov-val"><strong class="m pos">+${fmt(x.valor)}</strong><small>${fmtData(x.data).slice(0, 5)}</small></span></div>${G.comprasDoPix(S.D, x).length ? `<button type="button" class="link pix-parte" data-acao="pix-parte" data-id="${x.id}" aria-label="${esc(x.desc || 'Pix recebido')}, ${fmt(x.valor)}: pagou parte de uma compra minha">Pagou parte de uma compra</button>` : ''}<button type="button" class="icone-redondo" data-acao="pix-apagar" data-id="${x.id}" aria-label="Apagar: ${esc(x.desc || 'Pix recebido')}, ${fmt(x.valor)}">${ic('lixo', 16)}</button></li>`;
  const res = p.saldo < -.005 ? `Você enviou ${fmt(-p.saldo)} a mais do que recebeu. Só isso conta como gasto.` : p.saldo > .005 ? `Você recebeu ${fmt(p.saldo)} a mais do que enviou. Nada disso conta como gasto, e a sobra entra em "Entrou".` : 'Enviou e recebeu o mesmo valor: nada conta como gasto.';
  abrirDialogo(`Pix com pessoas em ${n}`, res, `<dl class="fichas"><div class="ficha f-entra"><dt>Recebeu</dt><dd class="m">${fmt(p.recebeu)}</dd></div><div class="ficha f-gasto"><dt>Enviou</dt><dd class="m">${fmt(p.enviou)}</dd></div></dl>
    ${p.falta ? `<p class="pix-falta">${ic('aviso', 16)}<span>Faltam os Pix recebidos de parte do mês. Importe o extrato de novo.</span></p>` : ''}<ul class="lista-mov">${Ls.map(li).join('')}</ul>
    ${Lig.length ? `<h3 class="pix-tit">Já descontados de compras</h3><ul class="lista-mov">${Lig.map(e => `<li class="pix-rec"><div class="mov"><span class="mov-ic lanc-ic pos">${ic('ok', 18)}</span><span class="mov-nome"><strong>${esc(e.desc || 'Pix recebido')}</strong><small>Pagou parte de ${esc(nomeGasto(e.de))}</small></span><span class="mov-val"><strong class="m">${fmt(e.valor)}</strong><small>${fmtData(e.data).slice(0, 5)}</small></span></div><button type="button" class="link pix-parte" data-acao="pix-separar" data-id="${e.id}" aria-label="Separar o Pix de ${esc(e.desc || 'Pix recebido')} da compra">Separar</button></li>`).join('')}</ul>` : ''}
    <p class="muted pequeno">Pix de trabalho e da sua outra conta ficam fora daqui. Para mudar quem é quem, importe o extrato de novo e responda "Quem te mandou Pix".</p>`);
}
const nomeGasto = id => { const l = S.D.lancamentos.find(x => x.id === id); return l ? l.desc || G.catDe(l.cat, S.D.orcamento).nome : 'uma compra'; };
/* "este Pix pagou parte de qual compra?" Tocar numa liga os dois: a compra passa a contar só a parte da pessoa */
export function escolherCompra(id) {
  const e = (S.D.entradas || []).find(x => x.id === id); if (!e) return;
  abrirDialogo('Qual compra?', `Os ${fmt(e.valor)}${e.desc ? ` de ${e.desc.replace(/^pix (recebido )?de /i, '')}` : ''} pagaram parte de qual destas?`, `<ul class="lista-mov">${G.comprasDoPix(S.D, e).map(l => { const c = G.catDe(l.cat, S.D.orcamento); return `<li><button type="button" class="mov" data-acao="pix-ligar" data-id="${e.id}" data-gasto="${l.id}"><span class="mov-ic lanc-ic"><i class="bola" style="background:var(--${c.cor})"></i></span><span class="mov-nome"><strong>${esc(l.desc || c.nome)}</strong><small>${fmtData(l.data).slice(0, 5)} · fica ${fmt(l.valor - e.valor)} para você</small></span><span class="mov-val"><strong class="m">${fmt(l.valor)}</strong></span></button></li>`; }).join('')}</ul>`);
}
export function ligarPix(id, gasto) { const l = S.D.lancamentos.find(x => x.id === gasto), e = S.D.entradas.find(x => x.id === id); if (l && e) mudou(`${l.desc || 'A compra'} agora conta ${fmt(l.valor - e.valor)}.`, () => G.ligarPix(S.D, id, gasto)); }
export const separarPix = id => mudou('Separado. A compra voltou ao valor de antes.', () => G.separarPix(S.D, id));
export const apagarPix = id => mudou('Pix recebido apagado.', () => { S.D.entradas = (S.D.entradas || []).filter(e => e.id !== id); });
const doMes = (id, mes) => S.D.lancamentos.filter(l => mesDe(l.data) === mes && G.catDe(l.cat, S.D.orcamento).id === id);
/* o que está dentro do número de uma categoria: cada gasto, e o Pix que descontou uma parte dele. Tocar num gasto troca a categoria */
export function abrirCategoria(id, mes) {
  const c = G.catDe(id, S.D.orcamento), L = doMes(id, mes).sort((a, b) => b.valor - a.valor || b.data.localeCompare(a.data)), total = L.reduce((s, l) => s + l.valor, 0), pagos = (S.D.entradas || []).filter(e => e.de && L.some(l => l.id === e.de));
  abrirDialogo(`${esc(c.nome)} em ${nomeMes(mes)}`, L.length ? `${plural(L.length, 'gasto soma', 'gastos somam')} ${fmt(total)}. Algum não é daqui? Toque nele para mudar.` : 'Nenhum gasto nesta categoria neste mês.', `${L.length ? `<ul class="lista-mov">${L.map(itemLanc).join('')}</ul>` : ''}
    ${pagos.length ? `<h3 class="pix-tit">Pix que descontaram uma parte</h3><ul class="lista-mov">${pagos.map(e => `<li class="pix-rec"><div class="mov"><span class="mov-ic lanc-ic pos">${ic('ok', 18)}</span><span class="mov-nome"><strong>${esc(e.desc || 'Pix recebido')}</strong><small>Pagou parte de ${esc(nomeGasto(e.de))}</small></span><span class="mov-val"><strong class="m pos">−${fmt(e.valor)}</strong><small>${fmtData(e.data).slice(0, 5)}</small></span></div><button type="button" class="link pix-parte" data-acao="pix-separar" data-id="${e.id}" aria-label="Separar o Pix de ${esc(e.desc || 'Pix recebido')} da compra">Separar</button></li>`).join('')}</ul>` : ''}
    <div class="dlg-rodape"><button type="button" class="btn btn-primario" data-acao="fechar-dialogo">${ic('ok', 18)}Pronto</button></div>`);
}
const barras = v => {
  const pix = G.pixPessoas(S.D, v.mes), temPix = pix.enviou > 0 || pix.recebeu > 0, xPix = v.cats.find(x => x.c.id === 'pessoas');
  const L = v.cats.filter(x => (x.gasto || x.limite) && !(temPix && x.c.id === 'pessoas')), mx = Math.max(1, pix.gasto, ...L.map(x => x.gasto));
  return `<ul class="barras b-gastos">${L.map(({ c, gasto, limite, estado }) => `<li><button type="button" class="pix-linha" data-acao="cat-abrir" data-id="${c.id}" data-mes="${v.mes}">${icCat(c)}<span class="cab-b"><span>${esc(c.nome)}${estado ? ` <span class="selo ${estado === 'passou' ? 'vermelho' : 'amarelo'}">${estado === 'passou' ? 'passou' : 'perto do limite'}</span>` : ''}</span><span class="${estado === 'passou' ? 'neg' : 'muted'} m">${fmt0(gasto)}${limite ? ` de ${fmt0(limite)}` : ''}</span></span><span class="trilho" aria-hidden="true"><span class="ench" style="width:${Math.min(100, gasto / (limite || mx) * 100)}%;background:${estado === 'passou' ? 'var(--negative)' : corCat(c)}"></span></span><small class="pix-det">${(n => n ? `Ver ${plural(n, 'gasto', 'gastos')}` : 'Nenhum gasto ainda')(doMes(c.id, v.mes).length)}${ic('seta', 14)}</small></button></li>`).join('')}${temPix ? linhaPix(pix, xPix, mx) : ''}</ul>`;
};
const itemLanc = l => { const c = G.catDe(l.cat, S.D.orcamento); return `<li><button type="button" class="mov" data-acao="lanc-editar" data-id="${l.id}" aria-label="Editar: ${esc(l.desc || c.nome)}, ${fmt(l.valor)}"><span class="mov-ic lanc-ic lanc-cat" style="--c:${corCat(c)}">${ic(ICONE[c.id] || 'moeda', 20)}</span><span class="mov-nome"><strong>${esc(l.desc || c.nome)}</strong><small>${esc(c.nome)}</small></span><span class="mov-val"><strong class="m">${fmt(l.valor)}</strong><small>${l.bruto ? `de <span class="m">${fmt(l.bruto)}</span> · ` : ''}${fmtData(l.data).slice(0, 5)}</small></span></button></li>`; };

const icCat = c => `<span class="g-ic" style="--c:${corCat(c)}">${ic(ICONE[c?.id] || 'moeda', 22)}</span>`;
const formAnotar = () => `<form data-form="anotar" class="anotar" novalidate>${chipsSempre()}${campo({ id: 'an-txt', rotulo: 'O que você gastou?', ph: 'Ex.: 30 mercado', dica: 'escreva do seu jeito: "ontem uber 18,90"', attrs: 'maxlength="100" enterkeyhint="done"' })}
    ${seletor({ id: 'an-cat', rotulo: 'Categoria', opcoes: [['', 'O Tino reconhece'], ...optsCat()] })}${S.D.cartoes.length ? seletor({ id: 'an-cartao', rotulo: 'Pagou com', opcoes: opcoesCartao() }) : ''}<p class="an-previa" id="anPrevia" role="status"></p><button type="submit" class="btn btn-primario">${ic('mais', 18)}Anotar</button><button type="button" class="link an-colar" data-acao="colar">${ic('copiar', 16)}Tem o aviso do banco? Cole aqui</button></form>`;
/* os de sempre: um toque anota (valor fixo) ou preenche o nome (valor que varia) */
let SEMPRE = [];
/* nome curto no botão: "Pix para Maria Clara Casagrande" vira "Pix Maria Clara" (o nome inteiro fica no aria-label e no gasto) */
export const nomeCurto = d => { const m = String(d).match(/^pix\s+(?:enviado\s+)?(?:para|p\/)\s+(.+)$/i); return m ? `Pix ${m[1].split(/\s+/).slice(0, 2).join(' ')}` : String(d); };
function chipsSempre() {
  SEMPRE = deSempre(S.D, hojeISO()); if (!SEMPRE.length) return '';
  return `<div class="sempre" role="group" aria-labelledby="sempreT"><p class="sempre-t" id="sempreT">${ic('raio', 14)}Os de sempre</p><div class="sempre-chips">${SEMPRE.map((x, i) => `<button type="button" class="chip" data-acao="sempre" data-i="${i}" aria-label="${x.valor ? `Anotar ${esc(x.desc)}, ${fmt(x.valor)}` : `Escrever ${esc(x.desc)}`}"><span class="sempre-nome">${esc(nomeCurto(x.desc))}</span>${x.valor ? `<span class="m">${fmt(x.valor)}</span>` : ''}</button>`).join('')}</div></div>`;
}
export function usarSempre(i) {
  const x = SEMPRE[+i]; if (!x) return;
  if (!x.valor) { const c = $('#an-txt'); if (c) { c.value = x.desc + ' '; c.focus(); mexeuAnotar(c); } return; }
  const c = G.catDe(x.cat, S.D.orcamento);
  mudou(`${fmt(x.valor)} em ${c.nome}.`, () => {
    S.D.lancamentos = emOrdem([...S.D.lancamentos, { id: novoId(), data: hojeISO(), valor: x.valor, cat: c.id, desc: x.desc, origem: 'mao' }]).slice(-MAX_LANC);
  });
}
let catMexida = false;   // a pessoa escolheu a categoria, em vez de aceitar a reconhecida
let cartaoMexido = false;
/* "tênis 300 em 6x no nubank": tira o cartão e as parcelas do texto e lê o resto como sempre */
const lerAn = () => { const k = lerCartao($('#an-txt').value, S.D.cartoes); return { ...G.lerAnotacao(k.texto, hojeISO(), S.D.orcamento, S.D.regrasGasto), n: k.n, cartao: k.cartao }; };
export function mexeuAnotar(t) {
  if (t.id === 'an-cat') catMexida = !!t.value;
  if (t.id === 'an-cartao') cartaoMexido = true;
  const a = lerAn(), cat = catMexida ? $('#an-cat').value : a.cat, cc = $('#an-cartao'); if (cc && !cartaoMexido) cc.value = a.cartao || '';
  if (!catMexida) $('#an-cat').value = a.valor && a.desc ? a.cat : '';
  $('#anPrevia').innerHTML = a.valor ? `${ic('ok', 16)}<span><strong class="m">${fmt(a.valor)}</strong> em ${a.n > 1 ? `${a.n}x de <span class="m">${fmt(valorParcela({ valor: a.valor, n: a.n }, a.n))}</span>` : esc(G.catDe(cat, S.D.orcamento).nome)}, ${a.data === hojeISO() ? 'hoje' : fmtData(a.data).slice(0, 5)}</span>` : '';
}
function anotar(f) {
  const a = lerAn(), sel = $('#an-cat').value, e = {};
  /* "recebi 800 cliente": é dinheiro que entrou, vai para o caixa do salário */
  if (/^\s*(recebi|ganhei|caiu|entrou)\b/i.test($('#an-txt').value) && a.valor > 0 && a.valor <= 1e8 && a.data <= hojeISO()) return registrarEntrada(a.valor, a.desc.replace(/^(recebi|ganhei|caiu|entrou)\s*/i, ''), a.data, G.tipoEntrada($('#an-txt').value));
  if (!a.valor) e['an-txt'] = 'Faltou o valor. Ex.: 30 mercado'; else if (a.valor > 1e7) e['an-txt'] = 'Confira o valor.'; else if (a.data > hojeISO()) e['an-txt'] = 'Essa data ainda não chegou.';
  if (mostrarErros(f, e)) return;
  const cat = catMexida && sel ? sel : a.cat, c = G.catDe(cat, S.D.orcamento), k = G.chaveDe(a.desc), noCartao = $('#an-cartao') ? $('#an-cartao').value || null : a.cartao, mexeu = catMexida; catMexida = false; cartaoMexido = false;
  if (a.n > 1) { if (S.D.compras.length >= MAX_COMPRAS) return toast('Você chegou ao limite de compras parceladas.', 'erro'); mudou(`${a.desc || 'Compra'}: ${a.n}x de ${fmt(valorParcela({ valor: a.valor, n: a.n }, a.n))}.`, () => registrarCompra(S.D, { id: novoId(), desc: a.desc, valor: a.valor, n: a.n, data: a.data, cat: c.id, cartao: noCartao, catFixa: mexeu }, hojeISO())); return $('#an-txt')?.focus({ preventScroll: true }); }
  mudou(`${fmt(a.valor)} em ${c.nome}.`, () => {
    if (k && cat !== a.cat) S.D.regrasGasto[k] = cat;
    S.D.lancamentos = emOrdem([...S.D.lancamentos, { id: novoId(), data: a.data, valor: a.valor, cat: c.id, desc: a.desc, origem: 'mao', ...(noCartao ? { cartao: noCartao } : {}) }]).slice(-MAX_LANC);
  });
  $('#an-txt')?.focus({ preventScroll: true });
}
export function abrirAnotar(txt = '') {
  catMexida = false; cartaoMexido = false; abrirDialogo('Anotar um gasto', 'O Tino reconhece a categoria pelo que você escreve.', formAnotar());
  const c = $('#an-txt'); if (txt && c) { c.value = txt; mexeuAnotar(c); c.setSelectionRange(c.value.length, c.value.length); }
}

/* gastos do extrato que o Tino não soube o que são */
function faixaOrganizar() {
  const n = G.porOrganizar(S.D).length; if (!n) return '';
  return `<div class="lembrete">${ic('lista', 20)}<div><strong>${plural(n, 'gasto precisa', 'gastos precisam')} da sua ajuda</strong><p>O banco só mostrou o nome. Diga o que foi e o Tino lembra nas próximas vezes.</p></div><div class="lembrete-ac"><button type="button" class="btn" data-acao="organizar">Organizar</button></div></div>`;
}
/* o dinheiro que saiu da conta mas continua sendo da pessoa */
function cartaoGuardado(mes) {
  const { L, total } = G.guardadoNoMes(S.D, mes); if (!L.length) return '';
  const [rot, v] = rotuloGuardado(total), por = {}; L.forEach(g => { const k = g.desc.replace(/^(aplicação|resgate|aplicacao) (?=\S)/i, ''); por[k] = (por[k] || 0) + g.valor; });
  return card('gua', `${rot} em ${nomeMes(mes)}`, `<p class="gua-v m">${fmt0(v)}</p><p class="muted">Não conta como gasto: o dinheiro continua seu. É o que você aplicou menos o que resgatou.</p><ul class="lista-gua">${Object.entries(por).filter(([, x]) => Math.abs(x) >= .5).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 6).map(([k, x]) => `<li><span>${esc(k)}</span><strong class="m ${x < 0 ? 'neg' : 'pos'}">${x < 0 ? '−' : '+'}${fmt(Math.abs(x))}</strong></li>`).join('')}</ul>${total > .5 ? `<button type="button" class="link" data-acao="mov" data-tipo="compra" data-valor="${total}">${ic('mais', 16)}Registrar na Carteira</button>` : ''}`, { s: 's12', classe: 'c-guardado' });
}
/* o mês por categoria, contra o limite de cada uma: na tela Gastos */
function cartaoLimites() {
  const D = S.D, v = G.mesAoVivo(D, hojeISO()), mn = mesEmNumeros(D, hojeISO()), n = nomeMes(v.mes), comLim = v.cats.some(x => x.limite), velho = planoVelho(D, hojeISO());
  return `${card('limites', `${cap(n)} por categoria`, (velho ? `<p class="pg-velho">${ic('fechar', 18)}<span>Seu plano de gastos é de ${nomeMes(velho)}. <button type="button" class="link" data-acao="pg-abrir">Refazer com os gastos novos</button></span></p>` : '') + (comLim || v.gasto || mn.entrou?.pessoas ? barras(v) + (comLim ? '' : '<p class="muted pequeno nota">Sem limites definidos, a barra compara as categorias entre si.</p>') : vazio('lista', 'Nada por aqui ainda', 'Anote o primeiro gasto ou importe o extrato. Os limites vêm do seu plano.', D.guia ? '' : '<button type="button" class="btn" data-ir="plano">Montar meu plano</button>')), { s: 's12', acao: `<button type="button" class="link" data-acao="pg-abrir">${D.planoGastos ? 'Meu plano de gastos' : 'Montar plano de gastos'}</button>` })}`;
}
/* o mês inteiro numa tela: o resumo com o Tino, anotar, os gastos e as categorias */
export function vGastos() {
  const D = S.D, v = G.mesAoVivo(D, hojeISO()), mn = mesEmNumeros(D, hojeISO()), L = D.lancamentos.filter(l => mesDe(l.data) === v.mes).reverse(), n = nomeMes(v.mes); catMexida = false; cartaoMexido = false;
  const st = (t, x) => `<div><dt>${t}</dt><dd class="m">${x}</dd></div>`;
  return `${topo('Meus gastos', `O que saiu em ${n}`, importar())}${abas(ABAS, 'gastos', 'Meus gastos')}${faixaLembrete() || faixaOrganizar()}<div class="grid entrar gastos-tela">
    <section class="card cartao-roxo s12 vivo-heroi g-heroi" aria-labelledby="h-vivo"><div class="gh-txt"><h2 id="h-vivo" class="rotulo">Gastou em ${n}</h2><div class="valor-heroi" style="--n:${fmt0(v.gasto).length}"><span class="m">${fmt0(v.gasto)}</span></div><p class="heroi-frase">${plural(v.n, 'gasto anotado', 'gastos anotados')}${v.limite ? `, de um limite de ${M(v.limite)} no mês` : ''}.</p>${mn.P.pote > 0 ? (() => { const fd = Math.min(1, Math.max(0, 1 - mn.P.pode / mn.P.pote)), ft = (v.dia - v.desde + 1) / (v.dias - v.desde + 1), pc = x => Math.round(x * 100); return `<div class="g-ritmo"><div><div class="g-r-cab"><span>Dinheiro do dia a dia usado</span><span class="m">${pc(fd)}%</span></div><div class="g-trilho ${fd > ft + .05 ? 'g-alto' : ''}" role="img" aria-label="${pc(fd)}% do dinheiro do dia a dia usado"><i style="width:${pc(fd)}%"></i></div></div><div><div class="g-r-cab"><span>Mês que já passou</span><span>dia ${v.dia} de ${v.dias}</span></div><div class="g-trilho g-tempo" role="img" aria-label="${pc(ft)}% do mês já passou"><i style="width:${pc(ft)}%"></i></div></div><p class="g-r-leg">${fd > ft + .05 ? 'O dia a dia está indo mais rápido que o mês. Segura um pouco.' : 'O dia a dia está acompanhando o mês. As contas do mês ficam de fora.'}</p></div>`; })() : ''}
      <dl class="heroi-stats">${st('Sobra pro mês', mn.pode == null ? '—' : fmt0(Math.max(0, mn.pode)))}${st('Por dia', mn.porDia == null ? '—' : fmt0(mn.porDia))}${st('Previsão', v.previsao ? fmt0(v.previsao) : '—')}</dl>${v.previsao && v.limite ? `<p class="pequeno vivo-prev">${v.previsao > v.limite + 1 ? `Neste ritmo, ${n} fecha ${M(v.previsao - v.limite)} acima do limite.` : `Neste ritmo, ${n} fecha dentro do limite.`}</p>` : v.gasto && !v.previsao ? '<p class="pequeno vivo-prev">"Se continuar assim" aparece depois de 5 dias de anotações.</p>' : ''}</div>${tinoVivo(mn.P.pote > 0 ? mn.P.pode / mn.P.pote : .5)}</section>
    ${(d => { const r = cartaoRosca(v.mes, d ? 's5' : 's12'); return r ? r + d.replace(' s12 ', ' s7 ') : d; })(cartaoDias(v.mes, 's12'))}
    ${card('anotar', 'Anotar um gasto', formAnotar(), { s: 's5', classe: 'c-anotar' })}
    ${card('lanc', 'Últimos gastos', L.length ? `<ul class="lista-mov">${L.slice(0, 5).map(itemLanc).join('')}</ul>${L.length > 5 ? `<details class="mais"><summary>Ver todos (${L.length})</summary><ul class="lista-mov">${L.slice(5).map(itemLanc).join('')}</ul></details>` : ''}` : `<p class="muted">Nenhum gasto em ${n}. O extrato do banco traz tudo de uma vez, já com a categoria. O arquivo é lido aqui e não sai do seu aparelho.</p>`, { s: 's7', classe: 'c-lanc', acao: '<button type="button" class="link" data-acao="extrato-guia">Como baixar o extrato</button>' })}
    ${cartaoLimites()}${cartaoGuardado(v.mes)}
  </div>`;
}

/* ---------- editar um gasto ---------- */
export function abrirLanc(id) {
  const l = S.D.lancamentos.find(x => x.id === id); if (!l) return;
  const k = G.chaveDe(l.desc), iguais = k ? S.D.lancamentos.filter(x => x.id !== id && G.chaveDe(x.desc) === k).length : 0, pix = G.devolvidoPix(S.D, id);
  abrirDialogo('Editar gasto', l.origem === 'extrato' ? 'Veio do extrato.' : '', `<form data-form="lanc" data-id="${l.id}" novalidate><div class="campos c2">${campo({ id: 'l-desc', rotulo: 'O que foi', valor: l.desc, attrs: 'maxlength="80"', classe: 'inteiro' })}${campo({ id: 'l-valor', rotulo: 'Valor da compra', tipo: 'dinheiro', valor: valorInput(G.pagouCheio(l)) })}${campo({ id: 'l-data', rotulo: 'Dia', tipo: 'date', valor: l.data, attrs: `max="${hojeISO()}"` })}${campo({ id: 'l-dev', rotulo: 'Quanto te devolveram', tipo: 'dinheiro', valor: l.bruto ? valorInput(Math.round((l.bruto - l.valor) * 100) / 100) : '', ph: '0', classe: 'inteiro', dica: pix ? `já com ${fmt(pix)} de Pix. Para tirar, use "Separar" em Pix com pessoas` : 'se alguém pagou uma parte, só o resto conta como gasto seu' })}${seletor({ id: 'l-cat', rotulo: 'Categoria', opcoes: optsCat(), valor: G.catDe(l.cat, S.D.orcamento).id, classe: 'inteiro', dica: iguais ? `se mudar, ${plural(iguais, 'gasto parecido muda', 'gastos parecidos mudam')} junto, e os próximos também` : k ? 'se mudar, o Tino lembra na próxima vez' : '' })}${S.D.cartoes.length && !l.compra ? seletor({ id: 'l-cartao', rotulo: 'Pagou com', opcoes: opcoesCartao(), valor: l.cartao || '', classe: 'inteiro' }) : ''}</div>${l.compra ? `<p class="muted">Parcela ${l.parc[0]} de ${l.parc[1]}. <button type="button" class="link" data-acao="compra-editar" data-id="${l.compra}">Ver a compra inteira</button></p>` : ''}${caixaDois(l)}
    <div class="dlg-rodape"><button type="button" class="btn btn-perigo" data-acao="lanc-apagar" data-id="${l.id}">${ic('lixo', 18)}Apagar</button><button type="submit" class="btn btn-primario">${ic('ok', 18)}Salvar</button></div></form>`);
}
function salvarLanc(f) {
  const D = S.D, l = D.lancamentos.find(x => x.id === f.dataset.id), v = parseValor($('#l-valor').value), data = $('#l-data').value, cat = $('#l-cat').value, desc = $('#l-desc').value.trim(), dev = parseValor($('#l-dev').value) || 0, pix = G.devolvidoPix(D, l.id), e = {};
  if (!(v > 0) || v > 1e8) e['l-valor'] = 'Coloque um valor.';
  if (dev < 0 || dev > v + .005) e['l-dev'] = 'Não pode passar do valor da compra.'; else if (dev < pix - .005) e['l-dev'] = `Há ${fmt(pix)} de Pix ligados a esta compra. Separe o Pix primeiro.`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || data > hojeISO()) e['l-data'] = 'Escolha um dia até hoje.';
  if (mostrarErros(f, e)) return;
  const antiga = G.catDe(l.cat, D.orcamento).id, k = G.chaveDe(l.desc), casa = $('#l-dois')?.checked, mexeuCasa = casa !== undefined && casa !== compartilhado(D, l);
  mudou('Gasto salvo.', () => {
    if (k && cat !== antiga) { D.regrasGasto[k] = cat; D.lancamentos.forEach(x => { if (G.chaveDe(x.desc) === k) x.cat = cat; }); }
    const cc = $('#l-cartao'); if (cc) { if (cc.value) l.cartao = cc.value; else delete l.cartao; }
    const cp = l.compra && D.compras.find(x => x.id === l.compra); if (cp) cp.cat = cat;
    if (mexeuCasa) l.dois = casa;
    if (l.origem === 'extrato' && desc !== l.desc && !l.doBanco) l.doBanco = l.desc;   // o extrato trazido de novo ainda reconhece este gasto
    Object.assign(l, { data, cat, desc }); G.porDevolvido(l, v, dev); D.lancamentos = emOrdem(D.lancamentos);
  });
}
export const apagarLanc = id => mudou('Gasto apagado.', () => { S.D.lancamentos = S.D.lancamentos.filter(l => l.id !== id); (S.D.entradas || []).forEach(e => { if (e.de === id) delete e.de; }); });

/* ---------- importar o extrato: mostra o que achou, pergunta só o que não reconheceu e guarda ---------- */
let IMP = null;
const pe = t => `<div class="dlg-rodape"><button type="button" class="btn btn-ghost" data-acao="fechar-dialogo">Cancelar</button><button type="submit" class="btn btn-primario">${ic('ok', 18)}${t}</button></div></form>`;
export async function abrirImportacao(arquivo) {
  const cats = comPessoas(S.D.orcamento.map(c => ({ ...c }))), I = await lerArquivo(arquivo, cats);
  const outros = I.guardado.length || I.caixinha.length || I.recebidos.some(r => r.extra || r.pessoa);
  if (!I.novos.length && !outros && (I.repetidos || I.pagos.length)) return mudou(I.repetidos ? 'Todos os gastos desse arquivo já estão no Tino.' : 'Só havia pagamento de fatura nesse arquivo.', () => { Object.assign(S.D.extrato, { em: hojeISO(), depois: null }); faturasPagas(S.D, I); });
  if (!I.novos.length && !outros && !I.naoLi.length) return toast('Não há gastos nesse arquivo, só entradas e transferências.', 'erro');
  IMP = I; abrirDialogo(I.novos.length ? `Achei ${plural(I.novos.length, 'gasto', 'gastos')}` : 'Nenhum gasto novo', `De ${fmtData(I.de)} a ${fmtData(I.ate)}.`, `<form data-form="importar" novalidate>${revisaoHtml(I, cats)}${pe('Guardar')}`, true);
}
/* o que já entrou e ficou sem resposta: a mesma revisão, só com as perguntas */
export function abrirOrganizar() {
  const L = G.porOrganizar(S.D), cats = comPessoas(S.D.orcamento.map(c => ({ ...c }))); if (!L.length) return toast('Tudo em ordem: nenhum gasto esperando categoria.');
  IMP = { novos: L.map(l => ({ ...l, certo: false, cat: / \([^)]+\)$/.test(l.desc) && /^Pix para /.test(l.desc) ? 'meu' : G.catDe(l.cat, cats).id })), guardado: [], recebidos: [], fora: {}, repetidos: 0, mapa: {}, de: L[0].data, ate: L.at(-1).data, existentes: new Set(L.map(l => l.id)) };
  abrirDialogo('Organizar os gastos', 'Só os que o Tino não reconheceu.', `<form data-form="importar" novalidate>${revisaoHtml(IMP, cats, true)}${pe('Salvar')}`, true);
}
export const mexeuImportacao = () => mexeuRevisao(IMP);
function guardarImportacao() {
  if (!IMP) return;
  const I = lerEscolhas(IMP), { lancamentos, guardados, regras, extras, quemManda, cobrePix, caixinha } = fecharRevisao(I), org = I.existentes; IMP = null;
  mudou(org ? 'Gastos organizados.' : lancamentos.length ? `${plural(lancamentos.length, 'gasto guardado', 'gastos guardados')}.` : 'Extrato guardado.', () => {
    const D = S.D; if (!org) Object.assign(D.extrato, { em: hojeISO(), depois: null });
    if (lancamentos.some(l => l.cat === 'pessoas')) comPessoas(D.orcamento);
    Object.assign(D.regrasGasto, regras); D.lancamentos = emOrdem([...D.lancamentos.filter(l => !org?.has(l.id)), ...porNoCartao(D, lancamentos, cartaoDaRevisao(D, I)).L]).slice(-MAX_LANC); D.guardados = emOrdem([...D.guardados, ...guardados]).slice(-MAX_LANC);
    if (!org) faturasPagas(D, I);   // o extrato mostra o pagamento: a fatura fica paga
    G.aplicarRegras(D, regras);   // o mesmo lugar em gastos antigos, ainda sem categoria, muda junto
    if (caixinha) D.caixinha = caixinha;
    if (!org) G.guardarPix(D, { extras, quemManda, cobrePix });   // 13º, férias... e Pix de pessoas entram no mês certo
  });
}

/* ===================================================================== RAIO-X */
const SE = { id: null, corte: 30 };
const rotMes = n => { const r = Math.round(n * 10) / 10; return r < 1 ? 'menos de 1 mês' : `${fmtN(r, 1)} ${r < 2 ? 'mês' : 'meses'}`; };
const itemSe = t => t.itens.find(i => i.id === SE.id) || [...t.itens].sort((a, b) => (b.grupo === 'ajustavel') - (a.grupo === 'ajustavel') || b.valor - a.valor)[0];
function resSe(t) {
  const i = itemSe(t), v = Math.round(i.valor * SE.corte / 100), g = S.D.guia, noPlano = g?.gastos?.[i.id] > 0; if (!v) return '<p class="muted">Arraste a barra para ver o efeito.</p>';
  const novo = Math.round(i.valor - v); let plano = '';
  if (noPlano && g.divida !== 'cara') {
    /* o plano como está contra o plano com este gasto no valor novo */
    const x = respostasVivas(), mA = mesDe(hojeISO()), y = { ...x, valor: null, itens: x.itens.map(k => k.id === i.id ? { ...k, novo } : k) }, n = z => { const E = montarPlano(z, mA).etapas; return (E.find(e => e.id === 'reserva') || E.find(e => e.id === 'umMes'))?.n; }, na = n(x), nb = n(y);
    if (na > 0 && nb > 0 && nb < na) plano = `<p>No seu plano, a reserva ficaria pronta em <strong>${emMeses(nb)}</strong>, e não em ${emMeses(na)}.</p>`;
  }
  return `<p class="muted">${esc(i.nome)}: de ${M(i.valor)} para ${M(i.valor - v)}. Você guardaria</p><dl class="se-nums"><div><dt>por mês</dt><dd class="m">${fmt0(v)}</dd></div><div><dt>em 1 ano</dt><dd class="m">${fmt0(v * 12)}</dd></div><div class="se-dez"><dt>em 10 anos</dt><dd class="m">${fmt0(G.efeito(v, 10))}</dd></div></dl>${plano}<p class="muted pequeno">Em 10 anos, supondo 4% ao ano acima da ${termo('Inflação', 'inflação')}, em dinheiro de hoje. É uma conta, não uma promessa.</p>
    ${noPlano ? `<button type="button" class="btn" data-acao="se-combinar" data-id="${i.id}" data-valor="${novo}">${ic('ok', 18)}Combinar ${fmt0(novo)} no meu plano</button>` : ''}`;
}
export function mexeuSe() { const t = G.gastoTipico(S.D, hojeISO()); if (!t || !$('#seRes')) return; SE.id = $('#se-item').value; SE.corte = +$('#se-corte').value; $('#se-corte-v').textContent = SE.corte + '%'; $('#seRes').innerHTML = resSe(t); }
export const combinarSe = (id, valor) => mudou(`${G.catDe(id, S.D.orcamento).nome}: combinado ${fmt0(valor)} por mês.`, () => gravarGuia({ ...respostasVivas(), alvoReserva: null, valor: null, novos: { ...S.D.guia.novos, [id]: valor } }));

export function vRaioX() {
  const D = S.D, h = hojeISO(), t = G.gastoTipico(D, h), cabeca = topo('Meus gastos', 'Onde dá para economizar', importar()) + abas(ABAS, 'raiox', 'Meus gastos'), cmp = G.compararMeses(D, h), cCmp = card('cmp', 'Um mês contra o outro', comparacao(cmp), { s: 's12' });
  if (!t?.itens.length) return `${cabeca}<div class="grid entrar raiox-tela"><section class="card s12">${vazio('lista', 'Esta tela precisa dos seus gastos', 'Diga quanto gasta em cada coisa, ou importe o extrato de um mês inteiro.', `<button type="button" class="btn btn-primario" ${D.guia ? 'data-acao="q-mudar" data-q="gastos"' : 'data-ir="plano"'}>${ic('lista', 18)}Achar os meus gastos</button>`)}</section>${cCmp}</div>`;
  const renda = D.guia?.renda || 0, r = G.raioX(t.itens, renda), C = minhaCarteira(), c = classeReserva(), tem = c ? C.classes[c.id] || 0 : 0, f = G.folego(tem, t.itens), rec = G.recorrentes(D, h), i = itemSe(t), soEss = !t.itens.some(x => x.grupo === 'ajustavel') || r.pE >= 85;
  const parte = (n, v, p, cor, x) => `<li><span class="tag"><i style="background:${cor}"></i>${n}</span><strong>${fmtPp(Math.round(p))}</strong><span class="m">${fmt0(v)}</span><small>${x}</small></li>`, mx = r.maiores[0].valor, pE = Math.round(r.pE), pA = Math.round(r.pA);
  return `${cabeca}<div class="grid entrar raiox-tela">
    <section class="card cartao-roxo s12 vivo-heroi g-heroi" aria-labelledby="h-rx"><div class="gh-txt"><div class="card-cab"><h2 id="h-rx">Para onde vai um mês</h2><span class="selo cinza">${t.de === 'meses' ? (t.n === 1 ? 'último mês completo' : `média de ${t.n} meses`) : 'pelas suas respostas'}</span></div>
      <p class="rx-total"><strong class="m numero" style="--n:${fmt0(r.total).length}">${fmt0(r.total)}</strong> <span class="muted">por mês, ou ${M(r.total * 12)} em um ano</span></p>
      <div class="empilhada" aria-hidden="true"><span style="width:${r.pE}%;background:var(--k1)"></span><span style="width:${r.pA}%;background:var(--k5)"></span>${r.livre ? `<span style="width:${r.pL}%;background:var(--k3)"></span>` : ''}</div>
      <ul class="rx-partes">${parte('Essencial', r.essencial, pE, 'var(--k1)', 'contas que não dá para parar')}${parte('Dá para ajustar', r.ajustavel, pA, 'var(--k5)', 'muda conforme a sua vontade')}${renda ? parte('Fica com você', r.livre, r.livre ? 100 - pE - pA : 0, 'var(--k3)', 'para guardar e investir') : ''}</ul>
      ${r.passa ? `<p class="status-meta falta">${ic('aviso', 18)}<span>Os gastos passam o que você ganha em <strong class="m">${fmt0(r.passa)}</strong> por mês.</span></p>` : ''}</div>${tinoVivo(r.livre ? r.pL / 100 : .06)}</section>
    ${card('se', 'E se você gastasse menos?', `${seletor({ id: 'se-item', rotulo: 'Em quê', opcoes: t.itens.map(x => [x.id, x.nome]), valor: i.id, attrs: 'data-se' })}<div class="campo"><label for="se-corte">Quanto a menos: <strong id="se-corte-v">${SE.corte}%</strong></label><input type="range" id="se-corte" min="0" max="100" step="5" value="${SE.corte}" data-se></div><div id="seRes" aria-live="polite">${resSe(t)}</div>`, { s: 's7', classe: 'c-se' })}
    ${card('ass', 'Cobranças que se repetem', rec.length ? `<p class="muted">Juntas, são ${M(soma(rec.map(x => x.valor)))} por mês, ou ${M(soma(rec.map(x => x.ano)))} por ano. Ainda usa todas?</p><ul class="rec">${rec.map(x => `<li><div><strong>${esc(x.desc)}</strong><small>${x.subiu ? `<span class="warn">subiu: era <span class="m">${fmt(x.subiu)}</span></span>` : `apareceu em ${x.meses} meses`}</small></div><span class="rec-v"><strong class="m">${fmt(x.valor)}</strong><small><span class="m">${fmt0(x.ano)}</span> por ano</small></span></li>`).join('')}</ul>` : '<p class="muted">Com dois meses de extrato, o Tino acha sozinho as assinaturas e mostra quanto pesam no ano.</p>', { s: 's5' })}
    ${card('fol', 'Seu fôlego', tem > 0 ? `<p class="muted">Se a renda parasse hoje, sua reserva de ${M(tem)} pagaria:</p><dl class="fol"><div><dt>Vivendo como hoje</dt><dd>${rotMes(f.hoje)}</dd></div><div><dt>Só com o essencial</dt><dd>${f.essencial ? rotMes(f.essencial) : '—'}</dd></div></dl><p class="muted pequeno">Quanto mais leve o mês, mais longe a mesma reserva vai.</p>` : vazio('escudo', 'Ainda sem fôlego', `Com 1 mês guardado (${fmt0(r.total)}), um imprevisto já não vira dívida.`, '<button type="button" class="btn" data-ir="plano">Ver meu plano</button>'), { s: 's5', classe: 'c-folego' })}
    ${card('mai', 'Quanto custa por ano', `<ul class="barras b-gastos">${r.maiores.slice(0, 6).map(x => `<li class="com-ic">${icCat(G.catDe(x.id, D.orcamento))}<div class="cab-b"><span>${esc(x.nome)}</span><strong class="m">${fmt0(x.ano)}</strong></div><div class="trilho" aria-hidden="true"><div class="ench" style="width:${x.valor / mx * 100}%;background:${x.grupo === 'essencial' ? 'var(--k1)' : 'var(--k5)'}"></div></div><small class="muted"><span class="m">${fmt0(x.valor)}</span> por mês, ${fmtPp(Math.round(x.parte))} ${renda ? 'do que ganha' : 'do total'}</small></li>`).join('')}</ul>`, { s: 's12' })}
    ${cCmp}
    ${soEss ? card('pes', 'As contas que mais pesam', `<p class="muted">Quase tudo no seu mês é essencial. Em vez de cortar, tente pagar menos pela mesma coisa.</p>${listaPesadas(t.itens)}`, { s: 's12', classe: 'c-pesadas' }) : ''}
  </div>`;
}
function comparacao(c) {
  if (!c) return '<p class="muted">Aparece quando você fechar o mês ou importar um mês inteiro do extrato.</p>';
  const li = x => `<li><span>${esc(x.c.nome)}</span><span class="muted m cmp-de">${fmt0(x.antes)} para ${fmt0(x.depois)}</span><strong class="m ${x.dif > 0 ? 'neg' : 'pos'}">${x.dif > 0 ? '+' : '−'}${fmt0(Math.abs(x.dif))}</strong></li>`, dif = c.totalAntes == null ? null : c.total - c.totalAntes;
  return `${dif == null ? `<p>${cap(nomeMes(c.mes))} fechou em <strong class="m">${fmt0(c.total)}</strong>. Com mais um mês, o Tino compara os dois.</p>` : `<p>${Math.abs(dif) < 1 ? 'Você gastou praticamente o mesmo.' : `Você gastou <strong class="${dif > 0 ? 'neg' : 'pos'}"><span class="m">${fmt0(Math.abs(dif))}</span> a ${dif > 0 ? 'mais' : 'menos'}</strong>: foi de ${M(c.totalAntes)} para ${M(c.total)}.`}</p>
    <div class="cmp">${c.subiu.length ? `<div><h3>Subiu</h3><ul>${c.subiu.slice(0, 4).map(li).join('')}</ul></div>` : ''}${c.caiu.length ? `<div><h3>Caiu</h3><ul>${c.caiu.slice(0, 4).map(li).join('')}</ul></div>` : ''}</div>`}
    ${c.limites ? `<p class="status-meta ${c.passou.length ? 'falta' : 'ok'}">${ic(c.passou.length ? 'aviso' : 'ok', 18)}<span>${c.passou.length ? `Dos ${c.limites} limites de hoje, ${c.passou.length === 1 ? '1 ficou' : `${c.passou.length} ficaram`} acima: ${c.passou.slice(0, 3).map(x => `${esc(x.c.nome)} (<span class="m">+${fmt0(x.mais)}</span>)`).join(', ')}${c.passou.length > 3 ? ' e outros' : ''}.` : `Dentro dos ${c.limites} limites combinados. Muito bem!`}</span></p>` : ''}`;
}

export const ENVIOS = { anotar, lanc: salvarLanc, importar: guardarImportacao };
