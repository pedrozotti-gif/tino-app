/* Diálogos e formulários: investimento, movimentação, meta, tipos e divisão, painel. */
import { $, $$, ic, esc, campo, seletor, mostrarErros, parseValor, valorInput, qtdInput, novoId, fmt, fmtPp, fmtData, fmtN, plural, semAcento, toast } from './util.js';
import { S, classeDe, ativoDe, corLivre, codigoOk } from './estado.js';
import { posicao, vendaDescoberta, usaQtd, hojeISO, mesDe, addMes, somaAlvos, divisaoValida } from './calculos.js';
import { precoDe, titulosOrdenados, nomeTitulo, prefixoTaxa, cotacao } from './mercado.js';
import { CONFIG } from './config.js';
import { app, abrirDialogo, mudou, minhaCarteira } from './nucleo.js';
import { CARTOES, ZONAS, zonaDe } from './telas/painel.js';
import { orcamentoMudou } from './guia.js';
import { GRUPOS } from './gastos.js';

const v = id => $('#' + id)?.value.trim() ?? '';
const rodape = (txt, esquerda = '') => `<div class="dlg-rodape">${esquerda}<button type="submit" class="btn btn-primario">${ic('ok', 18)}${txt}</button></div>`;
const mesmoNome = (a, b) => semAcento(a).trim() === semAcento(b).trim();

/* ===================================================================== INVESTIMENTO */
const valorTesouro = t => `${t.tipo}|${t.vencimento}`;
export function camposAtivo(a = null, classe = null, p = 'a') {
  const novo = !a, modo = a?.modo || 'valor', temMov = a && S.D.movimentos.some(m => m.ativo === a.id);
  const ts = titulosOrdenados().map(t => [valorTesouro(t), `${nomeTitulo(t)}${t.tipo.includes('Semestrais') ? ' (juros semestrais)' : ''} · ${prefixoTaxa(t.tipo)}${fmtN(t.taxa)}%`]);
  if (a?.tesouro && !ts.some(t => t[0] === valorTesouro(a.tesouro))) ts.unshift([valorTesouro(a.tesouro), nomeTitulo(a.tesouro)]);
  const inst = [...new Set(S.D.ativos.map(x => x.instituicao).filter(Boolean))];
  return `<div class="campos c2">
      ${campo({ id: p + '-nome', rotulo: 'Nome', valor: a?.nome, ph: 'Como você chama', attrs: 'maxlength="60" data-foco' })}
      ${seletor({ id: p + '-classe', rotulo: 'Tipo', valor: a?.classe || classe || '', opcoes: [...S.D.classes.map(c => [c.id, c.nome]), ...CONFIG.tiposComuns.filter(([n]) => !S.D.classes.some(c => mesmoNome(c.nome, n))).map(([n, d]) => ['novo:' + n, `${n} (${d})`])] })}
      ${seletor({ id: p + '-modo', rotulo: 'Como acompanhar o valor', valor: modo, opcoes: Object.entries(CONFIG.modos).map(([k, m]) => [k, m.nome]), dica: temMov ? 'não dá para trocar depois que há movimentações' : CONFIG.modos[modo].dica, attrs: `data-troca-modo="${p}" ${temMov ? 'disabled' : ''}` })}
      ${campo({ id: p + '-inst', rotulo: 'Banco ou corretora', valor: a?.instituicao, ph: 'Opcional', attrs: `maxlength="40" list="${p}-insts"` })}
    </div><datalist id="${p}-insts">${inst.map(i => `<option value="${esc(i)}">`).join('')}</datalist>
    <div class="campos c2" data-so="cotas" ${modo === 'cotas' ? '' : 'hidden'}>${campo({ id: p + '-codigo', rotulo: 'Código na bolsa', valor: a?.codigo, ph: 'Ex.: ABCD3', dica: 'o código que aparece na corretora', attrs: 'maxlength="8" style="text-transform:uppercase" spellcheck="false"', classe: 'inteiro' })}</div>
    <div class="campos c2" data-so="tesouro" ${modo === 'tesouro' ? '' : 'hidden'}>${ts.length ? seletor({ id: p + '-titulo', rotulo: 'Qual título', valor: a?.tesouro ? valorTesouro(a.tesouro) : ts[0][0], opcoes: ts, dica: 'nome e ano iguais aos da corretora', classe: 'inteiro' }) : '<p class="muted inteiro">A lista de títulos não carregou. Confira a internet ou escolha "Eu informo o valor".</p>'}</div>
    ${novo ? `<fieldset class="bloco-inicial"><legend>Já tem dinheiro nele? <span class="muted">Se não tem, deixe vazio.</span></legend>
      <div class="campos c2" data-so="valor" ${modo === 'valor' ? '' : 'hidden'}>
        ${campo({ id: p + '-vale', rotulo: 'Quanto vale hoje', tipo: 'dinheiro', ph: '0' })}
        ${campo({ id: p + '-pos', rotulo: 'Quanto você colocou', tipo: 'dinheiro', ph: 'igual ao valor de hoje', dica: 'opcional, para calcular o ganho' })}</div>
      <div class="campos c2" data-so="cotas tesouro" ${modo === 'valor' ? 'hidden' : ''}>
        ${campo({ id: p + '-qtd', rotulo: 'Quantidade', tipo: 'numero', ph: '0', dica: 'aceita frações, como 0,35' })}
        ${campo({ id: p + '-pm', rotulo: 'Preço médio pago', tipo: 'dinheiro', ph: 'preço de hoje', dica: 'opcional, para calcular o ganho' })}</div></fieldset>` : ''}`;
}
export function trocarModo(sel) {
  const f = sel.closest('form'), m = sel.value;
  $$('[data-so]', f).forEach(e => e.hidden = !e.dataset.so.split(' ').includes(m));
  $('#' + sel.id + '-d', f).textContent = CONFIG.modos[m].dica;
}
/* lê e confere; devolve { erros } ou { ativo, movs } */
export function lerAtivo(a = null, p = 'a') {
  const e = {}, modo = a && S.D.movimentos.some(m => m.ativo === a.id) ? a.modo : v(p + '-modo'), nome = v(p + '-nome'), codigo = v(p + '-codigo').toUpperCase();
  if (!nome) e[p + '-nome'] = 'Dê um nome, do jeito que você chama.';
  else if (S.D.ativos.some(x => x.id !== a?.id && mesmoNome(x.nome, nome) && mesmoNome(x.instituicao, v(p + '-inst')))) e[p + '-nome'] = 'Você já tem um investimento com esse nome nesse lugar.';
  if (modo === 'cotas' && !codigoOk(codigo)) e[p + '-codigo'] = 'O código tem 4 letras e um número, como ABCD3 ou ABCD11.';
  if (modo === 'tesouro' && !v(p + '-titulo')) e[p + '-modo'] = 'Sem a lista de títulos agora. Escolha "Eu informo o valor".';
  const ativo = { id: a?.id || novoId(), nome, classe: v(p + '-classe'), instituicao: v(p + '-inst'), modo };
  if (modo === 'cotas') ativo.codigo = codigo;
  if (modo === 'tesouro' && v(p + '-titulo')) { const [tipo, vencimento] = v(p + '-titulo').split('|'); ativo.tesouro = { tipo, vencimento }; }
  const movs = [], data = hojeISO(), mv = (tipo, valor, qtd) => movs.push({ id: novoId(), ativo: ativo.id, data, tipo, valor, inicial: true, ...(qtd ? { qtd } : {}) });
  const ler = (id, nomeCampo) => { const n = parseValor(v(id)); if (isNaN(n) || n < 0) e[id] = `Use só números em "${nomeCampo}".`; return n; };
  if (!a && modo === 'valor') {
    const vale = ler(p + '-vale', 'Quanto vale hoje'), pos = ler(p + '-pos', 'Quanto você colocou');
    if (pos > 0 && !vale) e[p + '-vale'] = 'Diga também quanto vale hoje.';
    if (vale > 0) { mv('compra', pos > 0 ? pos : vale); if (pos > 0 && pos !== vale) mv('saldo', vale); }
  } else if (!a) {
    const qtd = ler(p + '-qtd', 'Quantidade'), pm = ler(p + '-pm', 'Preço médio'), hoje = modo === 'tesouro' && ativo.tesouro ? precoDe(ativo) : cotacao(codigo)?.preco;
    if (pm > 0 && !qtd) e[p + '-qtd'] = 'Diga também a quantidade.';
    if (qtd > 0) { if (pm > 0 || hoje) mv('compra', Math.round(qtd * (pm || hoje) * 100) / 100, qtd); else if (!e[p + '-codigo']) e[p + '-pm'] = 'Ainda não tenho a cotação desse código. Informe o preço médio.'; }
  }
  return { erros: e, ativo, movs };
}
export function abrirAtivo(id = null, classe = null) {
  const a = id && ativoDe(id);
  abrirDialogo(a ? 'Editar investimento' : 'Novo investimento', '', `<form data-form="ativo" data-id="${a?.id || ''}" novalidate>${camposAtivo(a, classe)}${rodape(a ? 'Salvar' : 'Adicionar', a ? `<button type="button" class="btn btn-perigo" data-acao="apagar-ativo" data-id="${a.id}">${ic('lixo', 16)}Apagar</button>` : '')}</form>`);
}
function enviarAtivo(f) {
  const antigo = f.dataset.id ? ativoDe(f.dataset.id) : null, { erros, ativo, movs } = lerAtivo(antigo);
  if (mostrarErros(f, erros)) return;
  const buscar = ativo.modo === 'cotas' && !cotacao(ativo.codigo);
  mudou(antigo ? 'Investimento atualizado.' : `${ativo.nome} foi adicionado.`, () => {
    /* um tipo comum que a pessoa ainda não usava é criado na hora */
    if (ativo.classe.startsWith('novo:')) { const c = { id: novoId(), nome: ativo.classe.slice(5), cor: corLivre(S.D.classes), alvo: null, primeiroAte: null }; S.D.classes.push(c); ativo.classe = c.id; }
    if (antigo) S.D.ativos[S.D.ativos.indexOf(antigo)] = ativo; else S.D.ativos.push(ativo);
    S.D.movimentos.push(...movs);
  });
  if (buscar) app.atualizarMercado().then(() => { if (!cotacao(ativo.codigo)) toast(`Não achei a cotação de ${ativo.codigo}. Confira o código na Carteira.`, 'erro'); });
}
export function apagarAtivo(id) {
  const a = ativoDe(id), n = S.D.movimentos.filter(m => m.ativo === id).length;
  mudou(`${a.nome} foi apagado${n ? `, com ${plural(n, 'movimentação', 'movimentações')}` : ''}.`, () => {
    S.D.ativos = S.D.ativos.filter(x => x.id !== id);
    S.D.movimentos = S.D.movimentos.filter(m => m.ativo !== id);
    S.D.metas.forEach(m => { if (m.conta === 'ativo:' + id) m.conta = 'tudo'; });
  }, { desdeMes: '0000-00' });
}

/* ===================================================================== MOVIMENTAÇÃO */
export function abrirMovimento({ id = null, ativo = null, tipo = 'compra', valor = null, classe = null } = {}) {
  if (!S.D.ativos.length) return abrirAtivo(null, classe);
  const m = id && S.D.movimentos.find(x => x.id === id);
  if (m) ({ ativo, tipo, valor } = m);
  let lista = S.D.ativos;
  if (classe && !ativo) { const da = lista.filter(a => a.classe === classe); if (!da.length) return abrirAtivo(null, classe); ativo = da[0].id; lista = da; }
  abrirDialogo(m ? 'Editar movimentação' : 'Nova movimentação', '', `<form data-form="movimento" data-id="${m?.id || ''}" data-inicial="${m?.inicial ? 1 : ''}" novalidate>
    <fieldset class="escolha"><legend>O que aconteceu?</legend><div class="chips">${Object.entries(CONFIG.movimentos).map(([k, t]) => `<label class="chip-radio"><input type="radio" name="m-tipo" value="${k}" ${k === tipo ? 'checked' : ''}><span>${ic(t.icone, 16)}${t.nome}</span></label>`).join('')}</div></fieldset>
    <div class="campos c2">
      ${seletor({ id: 'm-ativo', rotulo: 'Em qual investimento', valor: ativo || '', opcoes: lista.map(a => [a.id, a.nome + (a.instituicao ? ` (${a.instituicao})` : '')]) })}
      ${campo({ id: 'm-data', rotulo: 'Quando', tipo: 'date', valor: m?.data || hojeISO(), attrs: `max="${hojeISO()}"` })}
      ${campo({ id: 'm-valor', rotulo: 'Valor total', tipo: 'dinheiro', valor: valorInput(valor), ph: '0', attrs: 'data-foco' })}
      ${campo({ id: 'm-qtd', rotulo: 'Quantidade', tipo: 'numero', valor: qtdInput(m?.qtd), ph: '0' })}
      ${campo({ id: 'm-nota', rotulo: 'Anotação', valor: m?.nota, ph: 'Opcional', attrs: 'maxlength="120"', classe: 'inteiro' })}
    </div>${rodape(m ? 'Salvar' : 'Registrar', m ? `<button type="button" class="btn btn-perigo" data-acao="apagar-mov" data-id="${m.id}">${ic('lixo', 16)}Apagar</button>` : '')}</form>`);
  ajustarMovimento();
}
/* mostra ou esconde a quantidade e explica o campo conforme o tipo e o investimento */
export function ajustarMovimento() {
  const f = $('form[data-form="movimento"]'); if (!f) return;
  const a = ativoDe(v('m-ativo')), tipo = f.elements['m-tipo'].value, q = usaQtd(a) && (tipo === 'compra' || tipo === 'venda'), p = precoDe(a), outros = S.D.movimentos.filter(m => m.id !== f.dataset.id), pos = posicao(a, outros, p);
  const cq = $('#m-qtd', f).closest('.campo'); cq.hidden = !q;
  $('label[for="m-valor"]', f).textContent = tipo === 'saldo' ? 'Quanto vale agora' : tipo === 'provento' ? 'Quanto você recebeu' : 'Valor total';
  $('#m-valor-d', f).textContent = tipo === 'saldo' ? `hoje está em ${fmt(pos.valor)} no Tino` : tipo === 'venda' ? (q ? 'o que caiu na conta' : `você tem ${fmt(pos.valor)} nele`) : '';
  if (q) {
    const val = parseValor(v('m-valor')), d = $('#m-qtd-d', f);
    d.textContent = tipo === 'venda' ? `você tem ${fmtN(pos.qtd, 8)}` : p ? `preço de hoje: ${fmt(p)}${val > 0 ? `, dá ${a.modo === 'tesouro' ? fmtN(Math.floor(val / p * 100) / 100) : fmtN(Math.floor(val / p), 0)}` : ''}` : 'quantas cotas ou títulos';
  }
}
function enviarMovimento(f) {
  const e = {}, a = ativoDe(v('m-ativo')), tipo = f.elements['m-tipo'].value, antigo = S.D.movimentos.find(m => m.id === f.dataset.id), q = usaQtd(a) && (tipo === 'compra' || tipo === 'venda');
  const valor = parseValor(v('m-valor')), qtd = q ? parseValor(v('m-qtd')) : 0, data = v('m-data');
  if (isNaN(valor) || valor < 0 || (valor === 0 && tipo !== 'saldo') || v('m-valor') === '') e['m-valor'] = 'Informe um valor maior que zero.';
  if (tipo === 'saldo' && valor === 0 && v('m-valor') !== '') delete e['m-valor'];
  if (q && !(qtd > 0)) e['m-qtd'] = 'Informe a quantidade.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || data < '1990-01-01') e['m-data'] = 'Escolha uma data.'; else if (data > hojeISO()) e['m-data'] = 'A data ainda não chegou.';
  const novo = { id: antigo?.id || novoId(), ativo: a.id, data, tipo, valor: Math.round(valor * 100) / 100, ...(q ? { qtd } : {}), ...(antigo?.inicial && tipo !== 'provento' ? { inicial: true } : {}), ...(v('m-nota') ? { nota: v('m-nota') } : {}) };
  if (!Object.keys(e).length) {
    const depois = antigo ? S.D.movimentos.map(m => m === antigo ? novo : m) : [...S.D.movimentos, novo];
    const ruim = [a, antigo && antigo.ativo !== a.id ? ativoDe(antigo.ativo) : null].filter(Boolean).map(x => [x, vendaDescoberta(x, depois)]).find(x => x[1]);
    if (ruim) e[q ? 'm-qtd' : 'm-ativo'] = `Em ${fmtData(ruim[1].mov.data)} você tinha ${fmtN(ruim[1].havia, 8)} de ${ruim[0].nome}. Não dá para vender ${fmtN(ruim[1].mov.qtd, 8)}.`;
    else if (tipo === 'venda' && !usaQtd(a)) { const pos = posicao(a, S.D.movimentos.filter(m => m !== antigo), null, data); if (pos.valor <= 0) e['m-valor'] = `Não havia saldo em ${a.nome} nessa data.`; }
  }
  if (mostrarErros(f, e)) return;
  const meses = [data, antigo?.data].filter(Boolean).map(mesDe).sort();
  mudou(antigo ? 'Movimentação atualizada.' : `${CONFIG.movimentos[tipo].nome} de ${fmt(novo.valor)} registrado.`, () => { if (antigo) S.D.movimentos[S.D.movimentos.indexOf(antigo)] = novo; else S.D.movimentos.push(novo); }, { desdeMes: meses[0] });
}
export function apagarMovimento(id) {
  const m = S.D.movimentos.find(x => x.id === id), a = ativoDe(m.ativo), ruim = vendaDescoberta(a, S.D.movimentos.filter(x => x !== m));
  if (ruim) return toast(`Sem essa compra, a venda de ${fmtData(ruim.mov.data)} fica sem origem. Apague a venda primeiro.`, 'erro');
  mudou('Movimentação apagada.', () => { S.D.movimentos = S.D.movimentos.filter(x => x !== m); }, { desdeMes: mesDe(m.data) });
}

/* ===================================================================== META */
export function abrirMeta(id = null) {
  const m = id && S.D.metas.find(x => x.id === id);
  abrirDialogo(m ? 'Editar meta' : 'Nova meta', 'O Tino acompanha o progresso com o valor da sua carteira.', `<form data-form="meta" data-id="${m?.id || ''}" novalidate><div class="campos c2">
    ${campo({ id: 'g-nome', rotulo: 'Nome da meta', valor: m?.nome, ph: 'Ex.: Viagem, casa, primeiros R$ 10 mil', attrs: 'maxlength="60" data-foco', classe: 'inteiro' })}
    ${campo({ id: 'g-valor', rotulo: 'Quanto quer juntar', tipo: 'dinheiro', valor: valorInput(m?.valor), ph: '0' })}
    ${campo({ id: 'g-prazo', rotulo: 'Até quando', tipo: 'month', valor: m?.prazo || '', dica: 'opcional; com prazo, o Tino calcula o valor por mês', attrs: `min="${addMes(mesDe(hojeISO()), 1)}"` })}
    ${seletor({ id: 'g-conta', rotulo: 'O que conta para ela', valor: m?.conta || 'tudo', opcoes: [['tudo', 'Toda a carteira'], ...S.D.classes.map(c => ['classe:' + c.id, 'Só o tipo: ' + c.nome]), ...S.D.ativos.map(a => ['ativo:' + a.id, 'Só o investimento: ' + a.nome])], classe: 'inteiro' })}
  </div>${rodape(m ? 'Salvar' : 'Criar meta', m ? `<button type="button" class="btn btn-perigo" data-acao="apagar-meta" data-id="${m.id}">${ic('lixo', 16)}Apagar</button>` : '')}</form>`);
}
function enviarMeta(f) {
  const e = {}, valor = parseValor(v('g-valor')), prazo = v('g-prazo') || null, antiga = S.D.metas.find(m => m.id === f.dataset.id);
  if (!v('g-nome')) e['g-nome'] = 'Dê um nome para a meta.';
  if (!(valor > 0)) e['g-valor'] = 'Informe um valor maior que zero.';
  if (prazo && prazo !== antiga?.prazo && !(prazo > mesDe(hojeISO()))) e['g-prazo'] = 'Escolha um mês que ainda não chegou.';
  if (mostrarErros(f, e)) return;
  const nova = { id: antiga?.id || novoId(), nome: v('g-nome'), valor, prazo, conta: v('g-conta') };
  mudou(antiga ? 'Meta atualizada.' : 'Meta criada.', () => { if (antiga) S.D.metas[S.D.metas.indexOf(antiga)] = nova; else S.D.metas.push(nova); });
}
export const apagarMeta = id => mudou('Meta apagada.', () => { S.D.metas = S.D.metas.filter(m => m.id !== id); });

/* ===================================================================== TIPOS E DIVISÃO (usado em Ajustes e no começo) */
let R = []; // rascunho dos tipos
export function iniciarRascunho(classes) { R = classes.map(c => ({ ...c })); }
function novoTipo(nome = '') { R.push({ id: novoId(), nome, cor: corLivre(R), alvo: null, primeiroAte: null }); }
export function htmlDivisao() {
  return `<ul class="tipos-edit">${R.map((c, i) => `<li data-i="${i}">
      <label class="cor-edit" title="Cor"><span class="sr-only">Cor de ${esc(c.nome || 'novo tipo')}</span><i style="background:var(--${c.cor})"></i><select data-t="cor">${CONFIG.cores.map(k => `<option value="${k}" ${k === c.cor ? 'selected' : ''}>${CONFIG.nomesCores[k]}</option>`).join('')}</select></label>
      <div class="t-nome"><label class="rotulo" for="t-nome-${i}">Tipo</label><input type="text" id="t-nome-${i}" data-t="nome" maxlength="40" value="${esc(c.nome)}" placeholder="Nome do tipo"></div>
      <div class="t-alvo"><label class="rotulo" for="t-alvo-${i}">Quanto da carteira</label><div class="caixa"><input type="text" inputmode="decimal" id="t-alvo-${i}" data-t="alvo" value="${qtdInput(c.alvo)}" placeholder="sem meta"><span class="suf">%</span></div></div>
      <div class="t-prim"><label class="rotulo" for="t-prim-${i}">Completar primeiro até</label><div class="caixa"><span class="pre">R$</span><input type="text" inputmode="decimal" id="t-prim-${i}" data-t="primeiroAte" value="${valorInput(c.primeiroAte)}" placeholder="não usar"></div></div>
      <div class="t-acoes"><button type="button" class="icone-redondo" data-acao="tipo-sobe" data-i="${i}" ${i ? '' : 'disabled'} aria-label="Subir ${esc(c.nome)}">${ic('cima', 18)}</button><button type="button" class="icone-redondo" data-acao="tipo-desce" data-i="${i}" ${i < R.length - 1 ? '' : 'disabled'} aria-label="Descer ${esc(c.nome)}">${ic('baixo', 18)}</button><button type="button" class="icone-redondo remover" data-acao="tipo-tira" data-i="${i}" aria-label="Tirar ${esc(c.nome)}">${ic('lixo', 16)}</button></div></li>`).join('')}</ul>
    <div class="divisao-pe"><button type="button" class="btn" data-acao="tipo-novo">${ic('mais', 18)}Criar outro tipo</button><p class="soma" id="somaAlvos" role="status"></p></div>
    <div class="erro-caixa" id="erroTipos" role="alert" tabindex="-1"></div>
    <details class="mais ajuda-div"><summary>${ic('info', 16)}Como funciona</summary><p class="muted"><strong>Quanto da carteira</strong> é a fatia que você quer para cada tipo. As fatias somam 100%. Se preferir não usar metas, deixe todas vazias.</p><p class="muted"><strong>Completar primeiro até</strong> serve para um tipo que deve encher antes dos outros, como uma reserva. Ele recebe todo o aporte até chegar no valor. Um tipo só com esse valor fica fora dos 100%.</p></details>`;
}
export function lerRascunho() {
  $$('.tipos-edit li').forEach(li => { const c = R[+li.dataset.i]; if (!c) return;
    $$('[data-t]', li).forEach(el => { const k = el.dataset.t, x = el.value.trim(); c[k] = k === 'nome' || k === 'cor' ? x : x === '' ? null : parseValor(x); });
    $('.cor-edit i', li).style.background = `var(--${c.cor})`; });
  atualizarSoma();
}
export function atualizarSoma() {
  const el = $('#somaAlvos'); if (!el) return;
  const com = R.filter(c => c.alvo != null), s = somaAlvos(com), ok = divisaoValida(com);
  el.className = 'soma ' + (!com.length ? '' : isNaN(s) ? 'neg' : ok ? 'pos' : 'warn');
  el.textContent = !com.length ? 'Sem metas de divisão' : isNaN(s) ? 'Use só números' : ok ? 'Soma 100%. Certo!' : s < 100 ? `Soma ${fmtPp(s)}. Faltam ${fmtPp(100 - s)}` : `Soma ${fmtPp(s)}. Passou ${fmtPp(s - 100)}`;
}
/* devolve a mensagem de erro, ou null se está tudo certo */
export function conferirRascunho() {
  lerRascunho();
  const nomes = R.map(c => semAcento(c.nome));
  if (!R.length) return 'Crie pelo menos um tipo.';
  if (nomes.some(n => !n)) return 'Dê um nome para cada tipo, ou tire o que não vai usar.';
  if (new Set(nomes).size < nomes.length) return 'Há dois tipos com o mesmo nome.';
  if (R.some(c => [c.alvo, c.primeiroAte].some(x => x != null && (isNaN(x) || x < 0)))) return 'Use só números positivos nas metas.';
  const com = R.filter(c => c.alvo != null);
  if (com.length && !divisaoValida(com)) return `As fatias precisam somar 100%. Agora somam ${fmtPp(somaAlvos(com))}. Se não quiser metas, deixe todas vazias.`;
  return null;
}
export function erroTipos(msg) { const e = $('#erroTipos'); if (!e) return; e.textContent = msg || ''; e.classList.toggle('on', !!msg); if (msg) e.focus(); }
export function mexerTipo(acao, i) {
  lerRascunho();
  if (acao === 'novo') novoTipo();
  if (acao === 'sobe' && i > 0) [R[i - 1], R[i]] = [R[i], R[i - 1]];
  if (acao === 'desce' && i < R.length - 1) [R[i + 1], R[i]] = [R[i], R[i + 1]];
  if (acao === 'tira') {
    const n = S.D.ativos.filter(a => a.classe === R[i].id).length;
    if (n) return erroTipos(`${R[i].nome} tem ${plural(n, 'investimento', 'investimentos')}. Mude o tipo ${n === 1 ? 'dele' : 'deles'} na Carteira antes de tirar.`);
    R.splice(i, 1);
  }
  const alvo = $('#areaDivisao'); alvo.innerHTML = htmlDivisao(); atualizarSoma();
  const foco = acao === 'novo' ? $(`#t-nome-${R.length - 1}`) : acao === 'sobe' ? $(`[data-acao="tipo-${i - 1 ? 'sobe' : 'desce'}"][data-i="${i - 1}"]`) : acao === 'desce' ? $(`[data-acao="tipo-${i + 1 < R.length - 1 ? 'desce' : 'sobe'}"][data-i="${i + 1}"]`) : $('[data-acao="tipo-novo"]');
  foco?.focus();
}
export function abrirDivisao(sub = 'Você decide os tipos, as fatias e a ordem. O Tino só faz as contas.') {
  iniciarRascunho(S.D.classes); if (!R.length) novoTipo();
  abrirDialogo('Tipos e divisão', sub, `<form data-form="divisao" novalidate><div id="areaDivisao">${htmlDivisao()}</div>${rodape('Salvar divisão')}</form>`, true);
  atualizarSoma();
}
export function aplicarRascunho() {
  S.D.classes = R.map(c => ({ ...c, nome: c.nome.trim() }));
  S.D.metas.forEach(m => { if (m.conta.startsWith('classe:') && !classeDe(m.conta.slice(7))) m.conta = 'tudo'; });
}
function enviarDivisao() { const e = conferirRascunho(); erroTipos(e); if (!e) mudou('Divisão salva.', aplicarRascunho); }

/* ===================================================================== CATEGORIAS E LIMITES DE GASTO */
let RO = [];
const htmlOrcamento = () => `<ul class="orc-edit">${RO.map((c, i) => `<li><i class="bola" style="background:var(--${c.cor})"></i>
  <div><label class="rotulo" for="o-nome-${i}">Categoria</label><input type="text" id="o-nome-${i}" data-on="${i}" maxlength="40" value="${esc(c.nome)}"></div>
  <div><label class="rotulo" for="o-lim-${i}">Limite por mês</label><div class="caixa"><span class="pre">R$</span><input type="text" inputmode="decimal" id="o-lim-${i}" data-ol="${i}" value="${valorInput(c.limite)}" placeholder="sem limite"></div></div>
  <div class="o-grupo"><label class="rotulo" for="o-gr-${i}">Grupo</label><select id="o-gr-${i}" data-og="${i}">${Object.entries(GRUPOS).map(([k, n]) => `<option value="${k}" ${k === c.grupo ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
  <button type="button" class="icone-redondo" data-acao="orc-tira" data-i="${i}" aria-label="Tirar ${esc(c.nome || 'categoria')}">${ic('lixo', 16)}</button></li>`).join('')}</ul><button type="button" class="btn" data-acao="orc-novo">${ic('mais', 18)}Nova categoria</button><div class="erro-caixa nota" id="erroOrc" role="alert" tabindex="-1"></div>`;
const lerOrcamento = () => { $$('[data-og]').forEach(e => RO[+e.dataset.og].grupo = e.value); $$('[data-on]').forEach(e => RO[+e.dataset.on].nome = e.value.trim()); $$('[data-ol]').forEach(e => RO[+e.dataset.ol].limite = parseValor(e.value) || (e.value.trim() && isNaN(parseValor(e.value)) ? NaN : null)); };
export function abrirOrcamento() {
  RO = S.D.orcamento.map(c => ({ ...c }));
  abrirDialogo('Categorias e limites', 'Deixe só o que faz sentido para você. O limite é opcional e vale também no seu plano.', `<form data-form="orcamento" novalidate><div id="areaOrc">${htmlOrcamento()}</div>${rodape('Salvar')}</form>`, true);
}
export function mexerOrcamento(acao, i) {
  lerOrcamento();
  if (acao === 'novo') RO.push({ id: novoId(), nome: '', cor: corLivre(RO), grupo: 'ajustavel', limite: null }); else RO.splice(i, 1);
  $('#areaOrc').innerHTML = htmlOrcamento(); (acao === 'novo' ? $(`#o-nome-${RO.length - 1}`) : $('[data-acao="orc-novo"]')).focus();
}
function enviarOrcamento() {
  lerOrcamento(); const n = RO.map(c => semAcento(c.nome)), e = n.some(x => !x) ? 'Dê um nome para cada categoria, ou tire a que não vai usar.' : new Set(n).size < n.length ? 'Há duas categorias com o mesmo nome.' : RO.some(c => c.limite != null && !(c.limite > 0)) ? 'Use só números nos limites.' : '';
  if (e) { const b = $('#erroOrc'); b.textContent = e; b.classList.add('on'); b.focus(); return; }
  mudou('Categorias salvas.', () => { const antes = S.D.orcamento; S.D.orcamento = RO; orcamentoMudou(antes); });
}

/* ===================================================================== PAINEL DO SEU JEITO */
let RP = [];
const htmlPainel = () => ZONAS.map(([z, t]) => { const ids = RP.map((c, i) => i).filter(i => zonaDe(RP[i].id) === z); return `<h3 class="pe-zona">${t}</h3><ul class="painel-edit">${ids.map(i => [RP[i], i, ids]).map(([c, i, g]) => `<li><label class="liga"><input type="checkbox" data-p="${i}" ${c.on ? 'checked' : ''}><span><strong>${CARTOES[c.id].nome}</strong><small>${CARTOES[c.id].dica}</small></span></label>
  <label class="p-tam"><span class="sr-only">Tamanho de ${CARTOES[c.id].nome}</span><select data-ptam="${i}">${Object.entries(CONFIG.tamanhos).map(([k, n]) => `<option value="${k}" ${+k === c.tam ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
  <span class="t-acoes"><button type="button" class="icone-redondo" data-acao="cartao-sobe" data-i="${i}" ${i !== g[0] ? '' : 'disabled'} aria-label="Subir ${CARTOES[c.id].nome}">${ic('cima', 18)}</button><button type="button" class="icone-redondo" data-acao="cartao-desce" data-i="${i}" ${i !== g.at(-1) ? '' : 'disabled'} aria-label="Descer ${CARTOES[c.id].nome}">${ic('baixo', 18)}</button></span></li>`).join('')}</ul>`; }).join('');
function lerPainel() { $$('[data-p]').forEach(e => RP[+e.dataset.p].on = e.checked); $$('[data-ptam]').forEach(e => RP[+e.dataset.ptam].tam = +e.value); }
export function abrirPainel() {
  RP = S.D.painel.map(c => ({ ...c }));
  abrirDialogo('Seu painel', 'Escolha o que aparece, o tamanho e a ordem.', `<form data-form="painel" novalidate><div id="areaPainel">${htmlPainel()}</div>${rodape('Salvar painel')}</form>`);
}
export function mexerCartao(d, i) {
  lerPainel(); let j = i + d; while (RP[j] && zonaDe(RP[j].id) !== zonaDe(RP[i].id)) j += d; if (!RP[j]) return; [RP[i], RP[j]] = [RP[j], RP[i]]; $('#areaPainel').innerHTML = htmlPainel();
  const b = $(`[data-acao="cartao-${d < 0 ? 'sobe' : 'desce'}"][data-i="${j}"]`); (b.disabled ? $(`[data-acao="cartao-${d < 0 ? 'desce' : 'sobe'}"][data-i="${j}"]`) : b).focus();
}
function enviarPainel() { lerPainel(); mudou('Painel salvo.', () => { S.D.painel = RP; }); }

/* ===================================================================== PERFIL E PLANO (tela Ajustes) */
function enviarPlano(f) {
  const e = {}, n = (id, a, b, msg) => { const x = v(id); if (x === '') return null; const k = parseValor(x); if (isNaN(k) || k < a || k > b) e[id] = msg; return k; };
  const plano = {
    aporteMensal: n('p-aporte', 0, 1e9, 'Informe um valor válido.'), diaAporte: n('p-dia', 1, 31, 'Um dia de 1 a 31.'),
    rendaDesejada: S.D.plano.rendaDesejada, rendimento: n('p-rend', -20, 50, 'Um número entre -20 e 50.') ?? 4, tolerancia: n('p-tol', 1, 50, 'Um número entre 1 e 50.') ?? 5,
  };
  if (plano.diaAporte != null && !Number.isInteger(plano.diaAporte)) e['p-dia'] = 'Um dia de 1 a 31.';
  if (mostrarErros(f, e)) return;
  mudou('Ajustes salvos.', () => { if (S.D.guia && plano.aporteMensal !== S.D.plano.aporteMensal) S.D.guia.valor = plano.aporteMensal; S.D.plano = plano; S.D.perfil.nome = v('p-nome').slice(0, 40); });
}

export const ENVIOS = { ativo: enviarAtivo, movimento: enviarMovimento, meta: enviarMeta, divisao: enviarDivisao, orcamento: enviarOrcamento, painel: enviarPainel, plano: enviarPlano };
