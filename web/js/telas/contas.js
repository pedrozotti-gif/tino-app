/* Contas a vencer: aba de Meus gastos. Calendário do mês, "Paguei" num toque e quanto sobra até o salário. */
import { $, $$, ic, esc, campo, seletor, mostrarErros, parseValor, valorInput, fmt, fmt0, cap, nomeMes, plural, novoId, fmtData, toast } from '../util.js';
import { S, MAX_LANC } from '../estado.js';
import { hojeISO, mesDe, soma } from '../calculos.js';
import * as B from '../contas.js';
import { topo, vazio, abas, abrirDialogo, mudou } from '../nucleo.js';
import { chaveDe, catDe, reconhecer } from '../gastos.js';
import { lerBoleto } from '../boleto.js';
import { aplicar } from '../acoes.js';

export const ABAS_GASTOS = [['gastos', 'Gastos'], ['contas', 'Contas'], ['cartoes', 'Cartão'], ['raiox', 'Economizar']];
const MAX_CONTAS = 60;
const M = v => `<span class="m">${fmt0(v)}</span>`, dm = d => fmtData(d).slice(0, 5);
const ESTADO = { paga: ['verde', 'Paga'], atrasada: ['vermelho', 'Venceu'], hoje: ['amarelo', 'Vence hoje'], perto: ['amarelo', ''], depois: ['cinza', ''] };
const selo = x => { const [cor, t] = ESTADO[x.estado]; return `<span class="selo ${cor}">${t || (x.n === 1 ? 'Amanhã' : `Em ${x.n} dias`)}</span>`; };
const botao = x => x.c.compra ? '<small class="muted">entra sozinha</small>' : x.c.cartao ? (x.paga ? `<button type="button" class="link" data-acao="fatura-desfaz" data-id="${x.c.cartao}" data-mes="${mesDe(x.data)}" aria-label="Desmarcar ${esc(x.c.nome)}">Desmarcar</button>` : x.n <= 3 || x.fecha <= hojeISO() ? `<button type="button" class="btn ${x.n <= 3 ? 'btn-primario' : ''}" data-acao="fatura-paguei" data-id="${x.c.cartao}" data-mes="${mesDe(x.data)}" aria-label="Paguei: ${esc(x.c.nome)}">Paguei</button>` : '<small class="muted">ainda aberta</small>') : x.paga
  ? (Object.hasOwn(x.c.pagas, mesDe(x.data)) ? `<button type="button" class="link" data-acao="conta-desfaz" data-id="${x.c.id}" data-mes="${mesDe(x.data)}" aria-label="Desmarcar ${esc(x.c.nome)}">Desmarcar</button>` : '<small class="muted">veio dos gastos</small>')
  : `<button type="button" class="btn ${x.n <= 3 ? 'btn-primario' : ''}" data-acao="conta-paguei" data-id="${x.c.id}" data-mes="${mesDe(x.data)}" aria-label="Paguei: ${esc(x.c.nome)}">Paguei</button>`;
const item = x => `<li class="${x.paga ? 'paga' : ''}"><span class="ct-dia" aria-hidden="true"><b>${+x.data.slice(8)}</b>${nomeMes(x.data).slice(0, 3)}</span>
  ${x.c.cartao || x.c.compra ? `<button type="button" class="ct-nome" data-ir="cartoes" aria-label="Ver ${esc(x.c.nome)} em Cartão, dia ${+x.data.slice(8)}"><strong>${esc(x.c.nome)}</strong><small>${x.c.cartao ? 'Cartão de crédito' : 'Parcela'}</small></button>` : `<button type="button" class="ct-nome" data-acao="conta-editar" data-id="${x.c.id}" aria-label="Editar: ${esc(x.c.nome)}, dia ${+x.data.slice(8)}"><strong>${esc(x.c.nome)}</strong><small>${esc(catDe(x.c.cat, S.D.orcamento).nome)}</small></button>`}
  ${selo(x)}<strong class="ct-v m">${fmt(x.valor)}</strong><span class="ct-ac${x.codigo && !x.paga ? ' com-cod' : ''}">${x.codigo && !x.paga ? `<button type="button" class="link" data-acao="boleto-copiar" data-id="${x.c.id}" aria-label="Copiar o código: ${esc(x.c.nome)}">Copiar código</button>` : ''}${botao(x)}</span></li>`;

/* o calendário é só um desenho: a lista abaixo diz tudo para quem usa leitor de tela */
function calendario(L, hoje) {
  const mes = mesDe(hoje), [a, m] = mes.split('-').map(Number), n = new Date(a, m, 0).getDate(), vazios = new Date(a, m - 1, 1).getDay(), rec = S.D.plano.diaAporte ? +B.venceEm(mes, S.D.plano.diaAporte).slice(8) : 0;
  const dia = d => {
    const c = L.filter(x => +x.data.slice(8) === d), pior = ['atrasada', 'hoje', 'perto', 'depois', 'paga'].find(e => c.some(x => x.estado === e));
    return `<span class="${[d === +hoje.slice(8) && 'hj', pior && 'tem ' + pior, d === rec && 'sal'].filter(Boolean).join(' ')}">${d}${pior ? '<i></i>' : ''}</span>`;
  };
  return `<div class="cal" aria-hidden="true">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(x => `<b>${x}</b>`).join('')}${'<span></span>'.repeat(vazios)}${Array.from({ length: n }, (_, i) => dia(i + 1)).join('')}</div>
    <p class="cal-leg" aria-hidden="true"><span><i class="aberta"></i>a pagar</span><span><i class="paga"></i>paga</span>${rec ? '<span><i class="sal"></i>salário</span>' : ''}</p>`;
}
/* o número principal, usado aqui e no painel */
export function resumoContas(h = hojeISO()) {
  const A = B.ateReceber(S.D, h), ate = A.recebe ? `até o dia ${+A.fim.slice(8)}` : `até o fim de ${nomeMes(A.fim)}`;
  if (A.sobra == null) return { A, rot: `Contas a pagar ${ate}`, v: A.falta, neg: false, x: A.saldo ? 'O saldo que você informou ficou antigo. Atualize para ver quanto sobra.' : 'Diga quanto tem na conta e o Tino mostra quanto sobra.' };
  return A.sobra < 0 ? { A, rot: `Vai faltar ${ate}`, v: -A.sobra, neg: true, x: 'As contas passam o que você tem hoje. Veja qual dá para adiar sem multa.' }
    : { A, rot: `Sobra ${ate}`, v: A.sobra, neg: false, x: `Já separando as contas. Dá ${M(A.porDia)} por dia, por ${plural(A.dias, 'dia', 'dias')}.` };
}
const btnSaldo = (classe = 'btn') => `<button type="button" class="${classe}" data-acao="saldo-conta">${ic('editar', 18)}${S.D.caixa ? 'Atualizar o saldo' : 'Dizer o saldo'}</button>`;

export function vContas() {
  const D = S.D, h = hojeISO(), L = B.contasDoMes(D, mesDe(h), h), r = resumoContas(h), A = r.A, achadas = B.acharContas(D, h);
  const nova = `<button type="button" class="btn" data-acao="conta-nova">${ic('mais', 18)}Nova conta</button>`;
  const cab = topo('Meus gastos', 'O que vence até o salário', D.contas.length || D.cartoes.length ? nova : '') + abas(ABAS_GASTOS, 'contas', 'Meus gastos');
  const faixa = achadas.length ? `<div class="lembrete">${ic('lista', 20)}<div><strong>${achadas.length === 1 ? '1 conta se repete' : `${achadas.length} contas se repetem`} nos seus gastos</strong><p>Confira e o Tino passa a avisar antes de vencer.</p></div><div class="lembrete-ac"><button type="button" class="btn" data-acao="contas-achadas">Conferir</button></div></div>` : '';
  if (!D.contas.length && !L.length && !A.abertas.length) return `${cab}${faixa}<section class="card">${vazio('fechar', 'Nenhuma conta cadastrada', 'Coloque aluguel, luz, internet e o que mais vence todo mês. O Tino avisa antes e mostra quanto sobra até o salário.', `<button type="button" class="btn btn-primario" data-acao="conta-nova">${ic('mais', 18)}Cadastrar a primeira</button><button type="button" class="btn" data-acao="boleto-novo">Colar um boleto</button>`)}</section>`;
  const st = (t, x) => `<div><dt>${t}</dt><dd class="m">${x}</dd></div>`, prox = A.abertas.filter(x => mesDe(x.data) > mesDe(h)), pagas = L.filter(x => x.paga), ab = L.filter(x => !x.paga);
  return `${cab}${faixa}<div class="grid entrar contas-tela">
    <section class="card cartao-roxo s7 vivo-heroi g-heroi g-heroi-so" aria-labelledby="h-ct"><h2 id="h-ct" class="rotulo">${r.rot}</h2><div class="valor-heroi" style="--n:${fmt0(r.v).length}"><span class="m">${fmt0(r.v)}</span></div><p class="heroi-frase">${r.x}</p>
      <div class="ct-saldo">${btnSaldo('btn btn-branco')}${A.saldo ? `<small>${A.saldo.em === h ? 'informado hoje' : `informado em ${dm(A.saldo.em)}, menos o que você anotou depois`}</small>` : ''}</div>
      <dl class="heroi-stats">${st('Na conta', A.saldo ? fmt0(A.saldo.valor) : '—')}${st('Contas até lá', fmt0(A.falta))}${st('Por dia', A.porDia == null ? '—' : fmt0(A.porDia))}</dl></section>
    <section class="card s5" aria-labelledby="h-cal"><div class="card-cab"><h2 id="h-cal">${cap(nomeMes(h))}</h2><span class="muted">${M(soma(L.map(x => x.valor)))} em contas</span></div>${calendario(L, h)}</section>
    <section class="card s12" aria-labelledby="h-lst"><div class="card-cab"><h2 id="h-lst">A pagar</h2><button type="button" class="link" data-acao="boleto-novo">Colar um boleto</button></div>${ab.length ? `<ul class="contas">${ab.map(item).join('')}</ul>` : `<p class="tudo-ok pos">${ic('ok', 18)}Tudo pago em ${nomeMes(h)}.</p>`}
      ${prox.length ? `<h3>Antes do salário, em ${nomeMes(prox[0].data)}</h3><ul class="contas">${prox.map(item).join('')}</ul>` : ''}${pagas.length ? `<details class="mais"><summary>Pagas em ${nomeMes(h)} (${pagas.length})</summary><ul class="contas">${pagas.map(item).join('')}</ul></details>` : ''}</section></div>`;
}
/* no painel: o número e as três próximas */
export function cartaoContas() {
  const D = S.D, cab = `<div class="card-cab"><h2 id="h-contas">Contas a vencer</h2><button type="button" class="link" data-ir="contas">Todas ${ic('seta', 16)}</button></div>`;
  if (!D.contas.length && !B.ateReceber(D, hojeISO()).abertas.length) return cab + vazio('fechar', 'O que vence este mês?', 'Cadastre as contas fixas e o Tino avisa antes.', '<button type="button" class="btn" data-acao="conta-nova">Cadastrar</button>');
  const r = resumoContas(), L = r.A.abertas.slice(0, 3);
  return `${cab}<div class="pn-contas"><div><span class="rotulo">${r.rot}</span><p class="vivo-num"><strong class="m numero ${r.neg ? 'neg' : ''}">${fmt0(r.v)}</strong></p><p class="muted pequeno">${r.x}</p>${r.A.sobra == null ? btnSaldo('link') : ''}</div>
    ${L.length ? `<ul class="contas curta">${L.map(item).join('')}</ul>` : `<p class="tudo-ok pos">${ic('ok', 18)}Nada a pagar ${r.A.recebe ? 'até o salário' : 'até o fim do mês'}.</p>`}</div>`;
}

/* ---------- diálogos ---------- */
const pe = (t, antes = '') => `<div class="dlg-rodape">${antes}<button type="submit" class="btn btn-primario">${ic('ok', 18)}${t}</button></div></form>`;
export function abrirConta(id = null) {
  const c = id && S.D.contas.find(x => x.id === id); if (c?.uma) return abrirBoleto(c);
  abrirDialogo(c ? 'Editar conta' : 'Nova conta', c ? '' : 'Só o que vence todo mês, como aluguel, luz e internet.', `<form data-form="conta" data-id="${c?.id || ''}" novalidate><div class="campos c2">
    ${campo({ id: 'ct-nome', rotulo: 'Nome', valor: c?.nome, ph: 'Ex.: Aluguel', attrs: 'maxlength="60"', classe: 'inteiro' })}
    ${campo({ id: 'ct-valor', rotulo: 'Valor', tipo: 'dinheiro', valor: valorInput(c?.valor), ph: '0', dica: 'se muda todo mês, coloque uma média' })}
    ${campo({ id: 'ct-dia', rotulo: 'Vence no dia', tipo: 'numero', valor: c?.dia ?? '', ph: '10', attrs: 'maxlength="2"' })}
    ${seletor({ id: 'ct-cat', rotulo: 'Categoria', opcoes: S.D.orcamento.map(x => [x.id, x.nome]), valor: c ? catDe(c.cat, S.D.orcamento).id : 'contas', classe: 'inteiro' })}</div>
    <label class="caixa-check"><input type="checkbox" id="ct-auto" ${!c || c.auto ? 'checked' : ''}><span>Entrar sozinha nos gastos no dia <small class="muted">(o Tino pergunta se caiu certo)</small></span></label>
    ${pe('Salvar', c ? `<button type="button" class="btn btn-perigo" data-acao="conta-apagar" data-id="${c.id}">${ic('lixo', 18)}Apagar</button>` : '')}`);
}
/* boleto: não se repete. O código colado preenche o valor e o vencimento */
export function abrirBoleto(c = null) {
  abrirDialogo(c ? 'Editar boleto' : 'Novo boleto', c ? '' : 'Cole o código e o Tino lê o valor e o vencimento. Ele avisa antes e guarda o código para você copiar.', `<form data-form="boleto" data-id="${c?.id || ''}" novalidate><div class="campos c2">
    ${campo({ id: 'bo-codigo', rotulo: 'Código do boleto', valor: c?.codigo, ph: '47 ou 48 números', attrs: 'maxlength="90" inputmode="numeric" autocomplete="off"', classe: 'inteiro', dica: 'opcional: sem ele, preencha o resto' })}
    ${campo({ id: 'bo-nome', rotulo: 'De quem é', valor: c?.nome, ph: 'Ex.: Faculdade', attrs: 'maxlength="40"', classe: 'inteiro' })}
    ${campo({ id: 'bo-valor', rotulo: 'Valor', tipo: 'dinheiro', valor: valorInput(c?.valor), ph: '0' })}
    ${campo({ id: 'bo-data', rotulo: 'Vence em', tipo: 'date', valor: c?.uma || '' })}</div>
    <p class="muted pequeno" id="bo-lido" role="status"></p>
    ${pe('Salvar', c ? `<button type="button" class="btn btn-perigo" data-acao="conta-apagar" data-id="${c.id}">${ic('lixo', 18)}Apagar</button>` : '')}`);
  $('#bo-codigo').addEventListener('input', e => {
    const b = lerBoleto(e.target.value, hojeISO()), s = $('#bo-lido'); if (!b) { s.textContent = ''; return; }
    if (b.erro) { s.textContent = 'Algum número não confere. Copie o código de novo.'; return; }
    if (b.valor) $('#bo-valor').value = valorInput(b.valor); if (b.vence) $('#bo-data').value = b.vence; if (!$('#bo-nome').value.trim()) $('#bo-nome').value = b.nome;
    s.textContent = `Código certo${b.banco ? `, do banco ${b.banco}` : ''}.${b.vence ? '' : ' Ele não diz o vencimento: escolha o dia.'}${b.valor ? '' : ' Ele não diz o valor: escreva quanto é.'}`;
  });
}
function salvarBoleto(f) {
  const D = S.D, c = D.contas.find(x => x.id === f.dataset.id), h = hojeISO(), cod = $('#bo-codigo').value.trim(), b = cod ? lerBoleto(cod, h) : null, nome = $('#bo-nome').value.trim(), v = parseValor($('#bo-valor').value), data = $('#bo-data').value, e = {};
  if (cod && (!b || b.erro)) e['bo-codigo'] = 'O código não confere. Copie de novo ou deixe em branco.';
  else if (b && D.contas.some(x => x !== c && x.codigo === b.codigo)) e['bo-codigo'] = 'Esse boleto já está na lista.';
  if (!nome) e['bo-nome'] = 'Diga de quem é o boleto.'; if (!(v > 0) || v > 1e7) e['bo-valor'] = 'Coloque um valor.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || Math.abs(Date.parse(data) - Date.parse(h)) > 400 * 864e5) e['bo-data'] = 'Escolha o dia do vencimento.'; if (mostrarErros(f, e)) return;
  if (!c && D.contas.length >= MAX_CONTAS) return toast(`O limite é de ${MAX_CONTAS} contas.`, 'erro');
  mudou(c ? 'Boleto salvo.' : `${nome}: o Tino avisa antes do dia ${dm(data)}.`, () => {
    if (c) { Object.assign(c, { nome, valor: v, uma: data, dia: +data.slice(8) }); if (b) c.codigo = b.codigo; else delete c.codigo; }
    else aplicar(D, { id: 'ac' + novoId(), acao: { t: 'boleto', nome, valor: v, data, cat: b?.segmento >= 2 && b.segmento <= 4 ? 'contas' : reconhecer(nome, D.orcamento, D.regrasGasto).cat, ...(b ? { codigo: b.codigo } : {}) } }, h);
  });
}
export async function copiarCodigo(id) {
  const c = S.D.contas.find(x => x.id === id), k = c?.codigo || c?.boleto?.codigo; if (!k) return;
  try { await navigator.clipboard.writeText(k); toast('Código copiado. Cole no app do banco e confira quem recebe.'); } catch { toast('Não deu para copiar. Toque no nome do boleto para ver o código.', 'erro'); }
}
/* conta cadastrada depois do vencimento já conta como paga neste mês, para não nascer atrasada */
const jaPassou = dia => { const h = hojeISO(), m = mesDe(h); return B.venceEm(m, dia) < h ? { [m]: 'antes' } : {}; };
const diaOk = d => Number.isInteger(d) && d >= 1 && d <= 31;
function salvarConta(f) {
  const D = S.D, c = D.contas.find(x => x.id === f.dataset.id), nome = $('#ct-nome').value.trim(), v = parseValor($('#ct-valor').value), dia = +$('#ct-dia').value.trim(), e = {};
  if (!nome) e['ct-nome'] = 'Dê um nome para a conta.';
  if (!(v > 0) || v > 1e8) e['ct-valor'] = 'Coloque um valor.';
  if (!diaOk(dia)) e['ct-dia'] = 'Um dia de 1 a 31.';
  if (mostrarErros(f, e)) return;
  if (!c && D.contas.length >= MAX_CONTAS) return toast(`O limite é de ${MAX_CONTAS} contas.`, 'erro');
  const x = { nome, valor: v, dia, cat: $('#ct-cat').value }, auto = $('#ct-auto').checked;
  const liga = y => { if (auto && !y.auto) { y.auto = true; y.desde = hojeISO(); } else if (!auto) { delete y.auto; delete y.desde; } return y; };
  mudou(c ? 'Conta salva.' : auto ? `${nome}: entra sozinha nos gastos no dia ${dia}.` : `${nome}: o Tino avisa antes do dia ${dia}.`, () => { if (c) liga(Object.assign(c, x)); else D.contas.push(liga({ id: novoId(), ...x, chave: '', pagas: jaPassou(dia) })); });
}
export const apagarConta = id => mudou('Conta apagada.', () => { S.D.contas = S.D.contas.filter(c => c.id !== id); });

/* O saldo é uma foto: o que sai depois dela é descontado em contas.js (saldoAgora), sem mexer no valor guardado */
export function paguei(id, mes) {
  const D = S.D, c = D.contas.find(x => x.id === id), h = hojeISO(); if (!c) return;
  mudou(`${c.nome} paga. Já entrou nos seus gastos.`, () => {
    const g = { id: novoId(), data: h, valor: B.contasDoMes(D, mes, h).find(x => x.c === c)?.valor || c.valor, cat: catDe(c.cat, D.orcamento).id, desc: c.nome, origem: 'mao' };
    D.lancamentos = [...D.lancamentos, g].sort((a, b) => a.data.localeCompare(b.data)).slice(-MAX_LANC); c.pagas[mes] = g.id;
  });
}
export function desfazerPago(id, mes) {
  const D = S.D, c = D.contas.find(x => x.id === id); if (!c) return;
  mudou(`${c.nome} voltou para a lista.`, () => {
    const g = D.lancamentos.find(l => l.id === c.pagas[mes]);
    if (g) D.lancamentos = D.lancamentos.filter(l => l !== g);
    delete c.pagas[mes];
  });
}
export function abrirSaldo() {
  const D = S.D, a = B.saldoAgora(D, hojeISO());
  abrirDialogo('Quanto tem na conta?', 'Olhe no app do banco. Fica só neste aparelho.', `<form data-form="saldo" novalidate><div class="campos c2">
    ${campo({ id: 'sd-valor', rotulo: 'Saldo de agora', tipo: 'dinheiro', valor: valorInput(a && !a.velho ? a.valor : null), ph: '0', dica: 'some as contas e a caixinha que usa no dia a dia, sem a reserva' })}
    ${campo({ id: 'sd-dia', rotulo: 'Dia em que recebe', tipo: 'numero', valor: D.plano.diaAporte ?? '', ph: '5', attrs: 'maxlength="2"', dica: 'sem ele, a conta vai até o fim do mês' })}</div>${pe('Salvar')}`);
}
function salvarSaldo(f) {
  const t = $('#sd-valor').value.trim(), v = parseValor(t), d = $('#sd-dia').value.trim(), dia = d ? +d : null, e = {};
  if (!t || isNaN(v) || Math.abs(v) > 1e9) e['sd-valor'] = 'Coloque o saldo, só com números.';
  if (dia != null && !diaOk(dia)) e['sd-dia'] = 'Um dia de 1 a 31.';
  if (mostrarErros(f, e)) return;
  const h = hojeISO();   /* os gastos de hoje já anotados já saíram desse saldo */
  mudou('Saldo atualizado. O Hoje agora conta com ele.', () => { S.D.caixa = { valor: v, em: h, ja: [...[...S.D.lancamentos, ...(S.D.entradas || [])].filter(l => l.data === h).map(l => l.id), ...S.D.cartoes.flatMap(c => Object.entries(c.pagas).filter(([, p]) => p.em === h).map(([m]) => `fatura-${c.id}-${m}`))] }; S.D.plano.diaAporte = dia; });
}
export function abrirAchadas() {
  const L = B.acharContas(S.D, hojeISO()); if (!L.length) return toast('Não achei contas que se repetem.', 'erro');
  abrirDialogo(L.length === 1 ? 'Achei 1 conta' : `Achei ${L.length} contas`, 'Desmarque o que não for conta fixa. Depois dá para mudar tudo.', `<form data-form="achadas" novalidate><ul class="achadas">${L.map(c => `<li><label><input type="checkbox" name="achada" value="${esc(c.chave)}" checked><span><strong>${esc(c.nome)}</strong><small>perto do dia ${c.dia}</small></span><strong class="m">${fmt(c.valor)}</strong></label></li>`).join('')}</ul>${pe('Guardar')}`);
}
function salvarAchadas(f) {
  const ch = new Set($$('[name=achada]:checked', f).map(x => x.value)), sim = B.acharContas(S.D, hojeISO()).filter(c => ch.has(c.chave)).slice(0, MAX_CONTAS - S.D.contas.length);
  if (!sim.length) return toast(ch.size ? `O limite é de ${MAX_CONTAS} contas.` : 'Marque pelo menos uma.', 'erro');
  mudou(sim.length === 1 ? '1 conta guardada.' : `${sim.length} contas guardadas.`, () => sim.forEach(c => S.D.contas.push({ id: novoId(), nome: c.nome, valor: c.valor, dia: c.dia, cat: c.cat, chave: c.chave || chaveDe(c.nome), pagas: jaPassou(c.dia) })));
}
export const ENVIOS = { conta: salvarConta, boleto: salvarBoleto, saldo: salvarSaldo, achadas: salvarAchadas };
