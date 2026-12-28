/* Carteira, Aporte, Movimentações e Metas */
import { $, ic, esc, fmt, fmt0, fmtN, fmtPp, fmtP, fmtData, sinal, mesLabel, campo, parseValor, valorInput, plural } from '../util.js';
import { S, classeDe, ativoDe, corDe } from '../estado.js';
import { distribuir, divisaoValida, projetar, mesesAte, soma, mesDe, emOrdem, hojeISO, compararIndices, paraViverDeRenda } from '../calculos.js';
import { nomeTitulo, ctx } from '../mercado.js';
import { CONFIG } from '../config.js';
import { termo, topo, vazio, abas, minhaCarteira } from '../nucleo.js';
import { ABAS_HIST } from './fechar.js';
import { mostraPrimeiros, guiaPrimeiros } from './primeiros.js';
import { meses as emMeses } from './plano.js';
import { barrasAlvo, cartaoMeta } from './painel.js';
import { dividirAporte } from '../guia.js';

/* ===================================================================== CARTEIRA */
/* a carteira contra o CDI e a inflação, com os mesmos aportes nas mesmas datas */
function comparacao(C) {
  const c = ctx(), mapa = l => Object.fromEntries((l || []).map(p => [p.data.slice(0, 7), p.valor])), b = c?.cdi != null && compararIndices(S.D, C.total, hojeISO(), mapa(S.MERC.cdiMensal), mapa(S.MERC.ipcaMensal), { cdi: c.cdi, ipca: c.ipcaEsp ?? c.ipca12 ?? 0 });
  const corpo = !c ? '<p class="muted">Aparece quando os dados do mercado carregarem.</p>' : !b ? '<p class="muted">Aparece depois do primeiro mês inteiro. Antes disso, a comparação não diz nada.</p>' : (() => {
    const l = [['Sua carteira', b.real, 'var(--accent)'], ['Se tudo rendesse o CDI', b.cdi, 'var(--k2)'], ['Só acompanhando a inflação', b.inflacao, 'var(--k4)']], mx = Math.max(...l.map(x => x[1]), 1), d = b.real - b.inflacao;
    return `<ul class="vbar">${l.map(([t, v, cor]) => `<li><span class="r">${t}</span><span class="tr"><span style="width:${Math.max(1, v / mx * 100)}%;background:${cor}"></span></span><strong class="m">${fmt0(v)}</strong></li>`).join('')}</ul><p class="muted pequeno nota">Mesmos valores, nas mesmas datas, desde ${mesLabel(b.desde).toLowerCase()}. ${d >= 0 ? `Você está <span class="m">${fmt0(d)}</span> acima da inflação.` : `Você está <span class="m">${fmt0(-d)}</span> abaixo da inflação. Se os saldos estiverem desatualizados, o número fica menor do que o real.`} O ${termo('CDI')} é antes do imposto.</p>`;
  })();
  return `<section class="card c-compara" aria-labelledby="hCmp"><div class="card-cab"><h2 id="hCmp">Você, o CDI e a inflação</h2></div>${corpo}</section>`;
}
export function vCarteira() {
  const D = S.D, C = minhaCarteira(), acoes = `<button type="button" class="btn btn-primario" data-acao="novo-ativo">${ic('mais', 18)}Adicionar</button>`;
  if (!D.ativos.length) return topo('Carteira', 'Tudo o que você tem, num lugar só') + `<section class="card">${vazio('carteira', 'Adicione o primeiro investimento', 'Pode ser uma caixinha, um CDB, uma ação, um título do Tesouro ou o que você quiser acompanhar.', `<button type="button" class="btn btn-primario" data-acao="novo-ativo">${ic('mais', 18)}Adicionar investimento</button>`)}</section>`;
  const com = D.classes.filter(c => C.classes[c.id] > 0);
  const linha = a => {
    const p = C.ativos[a.id], det = [a.instituicao, a.modo === 'cotas' ? a.codigo : a.modo === 'tesouro' && a.nome !== nomeTitulo(a.tesouro) ? nomeTitulo(a.tesouro) : ''].filter(Boolean).map(esc).join(' · '), pos = p.custo > 0 ? p.ganho / p.custo * 100 : null;
    const como = p.qtd > 0 ? `${fmtN(p.qtd, 8)} × ${fmt(p.preco)}${p.aoVivo ? '' : ' (último preço registrado)'}` : a.modo === 'valor' && p.ultData ? `atualizado em ${fmtData(p.ultData)}` : 'sem saldo';
    return `<li class="inv"><div class="inv-nome"><strong>${esc(a.nome)}</strong>${det ? `<small>${det}</small>` : ''}</div>
      <div class="inv-valor"><strong class="m">${fmt(p.valor)}</strong><small class="m">${como}</small></div>
      <div class="inv-ganho"><strong class="m ${p.ganho > .005 ? 'pos' : p.ganho < -.005 ? 'neg' : ''}">${sinal(p.ganho)}</strong><small>${pos != null ? `${pos > 0 ? '+' : ''}${fmtP(pos, 1)}` : 'ganho'}${p.precoMedio ? ` · médio <span class="m">${fmt(p.precoMedio)}</span>` : ''}</small></div>
      <div class="inv-acoes"><button type="button" class="btn btn-p" data-acao="mov" data-ativo="${a.id}" data-tipo="${a.modo === 'valor' && p.valor > 0 ? 'saldo' : 'compra'}">${a.modo === 'valor' && p.valor > 0 ? 'Atualizar saldo' : 'Registrar compra'}</button><button type="button" class="icone-redondo" data-acao="editar-ativo" data-id="${a.id}" aria-label="Editar ${esc(a.nome)}" title="Editar">${ic('editar', 16)}</button></div></li>`;
  };
  return `${topo('Carteira', plural(D.ativos.length, 'investimento', 'investimentos'), acoes)}<div class="entrar">
    <section class="card cartao-roxo heroi-tela" aria-labelledby="hCart"><div><h2 id="hCart" class="rotulo">Sua carteira vale hoje</h2><div class="valor-heroi m">${fmt(C.total)}</div><div class="deltas"><span class="delta"><strong class="m">${sinal(C.ganho)}</strong> de ${C.ganho < -.005 ? 'perda' : 'ganho'}</span>${C.proventos > 0 ? `<span class="delta"><strong class="m">${fmt(C.proventos)}</strong> em dividendos e juros</span>` : ''}</div></div>
      ${C.total > 0 ? `<div class="divisao"><div class="barra-div" role="img" aria-label="${esc(com.map(c => `${c.nome} ${fmtPp(C.classes[c.id] / C.total * 100)}`).join(', '))}">${com.map(c => `<span style="flex:${C.classes[c.id]};background:${corDe(c)}"></span>`).join('')}</div><ul class="leg-div">${com.map(c => `<li><i style="background:${corDe(c)}"></i><span>${esc(c.nome)}</span><strong class="m">${fmt0(C.classes[c.id])}</strong><small>${fmtPp(C.classes[c.id] / C.total * 100)}</small></li>`).join('')}</ul></div>` : ''}</section>
    ${D.classes.filter(c => D.ativos.some(a => a.classe === c.id)).map(c => `<section class="card grupo-inv" aria-labelledby="hc-${c.id}"><div class="card-cab"><h2 id="hc-${c.id}"><i class="bola" style="background:${corDe(c)}"></i>${esc(c.nome)}</h2><span><strong class="m">${fmt(C.classes[c.id])}</strong></span></div><ul class="lista-inv">${D.ativos.filter(a => a.classe === c.id).map(linha).join('')}</ul></section>`).join('')}
    ${comparacao(C)}<p class="muted pequeno nota">O ganho soma valorização, dividendos e vendas já feitas. Não desconta imposto nem taxas.</p><p><button type="button" class="link" data-ir="movimentos">Ver todas as movimentações ${ic('seta', 16)}</button></p></div>`;
}

/* ===================================================================== APORTE */
let valorAporte = null;
export const mudarAporte = v => { valorAporte = v; };
function resultado(C) {
  const D = S.D, v = valorAporte ?? D.plano.aporteMensal ?? 0;
  if (isNaN(v) || v < 0) return '<p class="neg">Use só números no valor.</p>';
  if (!v) return '<p class="muted">Digite um valor para ver a conta.</p>';
  const r = D.guia ? dividirAporte(v, C) : distribuir(v, D.classes, C.classes);
  if (!r.itens.length && !r.divida) return vazio('dividir', 'Falta definir a sua divisão', 'Diga quanto quer em cada tipo. A conta aparece aqui na hora.', `<button type="button" class="btn btn-primario" data-acao="abrir-divisao">Definir a divisão</button>`);
  const motivo = m => m.tipo === 'guia' ? m.texto : m.tipo === 'primeiro' ? `Você pediu para completar primeiro até ${fmt0(m.ate)}. Tem ${fmt0(m.tinha)}.` : `Sua meta é ${fmtPp(m.alvo)} e hoje está em ${fmtPp(m.atual)}.`;
  return `${r.divida > 0 ? `<p class="status-meta falta">${ic('info', 18)}<span><strong class="m">${fmt(r.divida)}</strong> vão para a dívida cara, pelo seu plano.</span></p>` : ''}<ul class="sug">${r.itens.map(i => { const c = classeDe(i.classe); return `<li><span class="faixa" style="background:${corDe(c)}"></span><div><div class="prod">${esc(c.nome)}</div><ul class="motivos">${i.motivos.map(m => `<li>${motivo(m)}</li>`).join('')}</ul></div><div class="val"><span class="m">${fmt(i.valor)}</span><button type="button" class="link" data-acao="mov" data-classe="${c.id}" data-tipo="compra" data-valor="${i.valor}">Registrar</button></div></li>`; }).join('')}</ul>
    ${r.sobra > 0 ? `<p class="status-meta falta">${ic('info', 18)}<span>${fmt(r.sobra)} ficaram sem destino porque a sua divisão não tem fatias somando 100%. <button type="button" class="link" data-acao="abrir-divisao">Completar a divisão</button></span></p>` : ''}`;
}
export const refazerAporte = () => { const el = $('#resAporte'); if (el) el.innerHTML = resultado(minhaCarteira()); };
export function vAporte() {
  if (mostraPrimeiros()) return topo('Investir', 'Do zero, um passo de cada vez') + guiaPrimeiros();
  const D = S.D, C = minhaCarteira(), v = valorAporte ?? D.plano.aporteMensal;
  return `${topo('Investir', D.guia ? 'Diga quanto tem e o Tino divide pelo seu plano' : 'Diga quanto tem e o Tino divide do jeito que você definiu')}<div class="grid entrar">
    <section class="card s7" aria-labelledby="hAp"><div class="card-cab"><h2 id="hAp">Quanto vai guardar agora?</h2></div><div class="aporte-valor">${campo({ id: 'ap-valor', rotulo: '<span class="sr-only">Valor do aporte</span>', tipo: 'dinheiro', valor: valorInput(v), ph: '0' }).replace('class="moeda"', 'class="moeda grande"')}</div><div id="resAporte" aria-live="polite">${resultado(C)}</div></section>
    <section class="card s5" aria-labelledby="hDv"><div class="card-cab"><h2 id="hDv">Sua divisão</h2><button type="button" class="link" data-acao="abrir-divisao">${ic('editar', 16)}Mudar</button></div>
      ${divisaoValida(D.classes) ? barrasAlvo(C) : '<p class="muted">Você ainda não definiu quanto quer em cada tipo.</p>'}
      ${D.classes.filter(c => c.primeiroAte > 0).map(c => { const p = Math.min(1, C.classes[c.id] / c.primeiroAte); return `<div class="primeiro"><div class="cab-b"><span>${esc(c.nome)} <span class="selo roxo">completa primeiro</span></span><span class="muted m">${fmt0(C.classes[c.id])} de ${fmt0(c.primeiroAte)}</span></div><div class="barrinha" role="img" aria-label="${fmtPp(p * 100)}"><span style="width:${p * 100}%;background:${corDe(c)}"></span></div></div>`; }).join('')}</section>
  </div>`;
}

/* ===================================================================== MOVIMENTAÇÕES */
let filtro = '';
export const filtrarMov = f => { filtro = f; abertos = null; };
/* um mês aberto por vez no começo; os que a pessoa abriu continuam abertos depois de editar */
let abertos = null;
document.addEventListener('toggle', e => { const m = e.target.dataset?.mes; if (m && e.target.matches('.mv-mes') && abertos) abertos[e.target.open ? 'add' : 'delete'](m); }, true);
export function vMovimentos() {
  const D = S.D, acoes = `<button type="button" class="btn btn-primario" data-acao="mov">${ic('mais', 18)}Registrar</button>`;
  if (filtro && !ativoDe(filtro)) filtro = '';
  if (!D.movimentos.length) return topo('Histórico', 'Tudo que entrou, saiu e rendeu') + abas(ABAS_HIST, 'movimentos', 'Histórico') + `<section class="card">${vazio('lista', 'Nenhuma movimentação ainda', 'Depósitos, saques, saldos e dividendos aparecem aqui, por mês.', `<button type="button" class="btn btn-primario" data-acao="mov">${ic('mais', 18)}Registrar a primeira</button>`)}</section>`;
  const l = emOrdem(D.movimentos).reverse().filter(m => !filtro || m.ativo === filtro), meses = [...new Set(l.map(m => mesDe(m.data)))];
  abertos ||= new Set(meses.slice(0, 1));
  const item = m => { const a = ativoDe(m.ativo), t = CONFIG.movimentos[m.tipo], sin = m.tipo === 'venda' ? '−' : m.tipo === 'saldo' ? '=' : '+';
    return `<li><button type="button" class="mov" data-acao="editar-mov" data-id="${m.id}"><span class="mov-ic ${m.tipo}">${ic(t.icone, 18)}</span><span class="mov-nome"><strong>${esc(a.nome)}</strong><small>${m.inicial ? 'Saldo ao começar' : t.nome}${m.qtd ? ` · ${fmtN(m.qtd, 8)}` : ''}${m.nota ? ` · ${esc(m.nota)}` : ''}</small></span><span class="mov-val"><strong class="m">${sin} ${fmt(m.valor)}</strong><small>${fmtData(m.data).slice(0, 5)}</small></span></button></li>`; };
  return `${topo('Histórico', plural(D.movimentos.length, 'movimentação', 'movimentações'), acoes)}${abas(ABAS_HIST, 'movimentos', 'Histórico')}<div class="entrar">
    <div class="filtro"><label for="f-ativo">Mostrar</label><select id="f-ativo"><option value="">Todos os investimentos</option>${D.ativos.map(a => `<option value="${a.id}" ${a.id === filtro ? 'selected' : ''}>${esc(a.nome)}</option>`).join('')}</select></div>
    ${meses.length ? `<section class="card mv-card" aria-label="Movimentações por mês">${meses.map(me => { const ms = l.filter(m => mesDe(m.data) === me), ap = soma(ms.filter(m => !m.inicial).map(m => m.tipo === 'compra' ? m.valor : m.tipo === 'venda' ? -m.valor : 0)); return `<details class="mv-mes" data-mes="${me}" ${abertos.has(me) ? 'open' : ''}><summary><h2>${mesLabel(me)}</h2><small>${plural(ms.length, 'movimentação', 'movimentações')}</small><span class="mv-ap"><small>${ap < 0 ? 'Tirou' : 'Guardou'}</small> <strong class="m">${fmt(Math.abs(ap))}</strong></span>${ic('seta', 16)}</summary><ul class="lista-mov">${ms.map(item).join('')}</ul></details>`; }).join('')}</section>` : '<p class="muted">Nada registrado nesse investimento.</p>'}</div>`;
}

/* ===================================================================== METAS E SIMULADOR */
const SIM = { aporte: null, anos: 10, cresc: 0, taxa: null };
export function simular() {
  if (!$('#simRes')) return;
  const C = minhaCarteira(), ap = parseValor($('#s-aporte').value), tx = parseValor($('#s-taxa').value);
  SIM.anos = +$('#s-anos').value; SIM.cresc = +$('#s-cresc').value; SIM.aporte = ap; SIM.taxa = tx;
  $('#s-anos-v').textContent = plural(SIM.anos, 'ano', 'anos'); $('#s-cresc-v').textContent = SIM.cresc + '%';
  if (isNaN(ap) || isNaN(tx) || ap < 0 || tx < -20 || tx > 50) { $('#simRes').textContent = '—'; $('#simDet').textContent = 'Confira os números.'; return; }
  const r = projetar(C.total, ap, tx, SIM.anos * 12, SIM.cresc / 100);
  $('#simRes').textContent = fmt0(r.v);
  $('#simDet').textContent = `${fmt0(r.colocado)} seriam dinheiro seu, contando o que já tem, e ${fmt0(r.v - r.colocado)} viriam do rendimento que você supôs.`;
}
/* viver de renda: a regra dos 4%, com o valor que a pessoa quer por mês */
const viverRes = () => {
  const P = S.D.plano, C = minhaCarteira(), x = P.rendaDesejada; if (!(x > 0)) return '<p class="heroi-frase">Escreva um valor para ver a conta.</p>';
  const alvo = paraViverDeRenda(x), n = P.aporteMensal > 0 ? mesesAte(alvo, C.total, P.aporteMensal, P.rendimento) : null, p = Math.min(100, C.total / alvo * 100);
  return `<p>Você precisaria ter cerca de</p><div class="valor-heroi m">${fmt0(alvo)}</div><div class="barrinha" role="img" aria-label="${fmtPp(p)} do caminho"><span style="width:${p}%"></span></div><p class="heroi-frase">${n === 0 ? 'Você já chegou lá.' : n ? `Guardando ${fmt0(P.aporteMensal)} por mês, levaria cerca de <strong>${emMeses(n)}</strong>. Guardar mais encurta muito esse tempo.` : P.aporteMensal > 0 ? `Guardando ${fmt0(P.aporteMensal)} por mês, levaria mais de 60 anos. Guardar mais encurta muito esse tempo.` : 'Defina quanto quer guardar por mês para ver em quanto tempo.'}</p>`;
};
export function mudarViver(t) { const v = parseValor(t.value); if (isNaN(v) || v < 0 || v > 1e8) { $('#viverRes').innerHTML = '<p class="heroi-frase">Use só números.</p>'; return false; } S.D.plano.rendaDesejada = v || null; $('#viverRes').innerHTML = viverRes(); return true; }
export function vMetas() {
  const D = S.D, C = minhaCarteira();
  return `${topo('Metas', 'Onde você quer chegar', `<button type="button" class="btn btn-primario" data-acao="nova-meta">${ic('mais', 18)}Nova meta</button>`)}<div class="grid entrar">
    <section class="card s7" aria-labelledby="hMt"><div class="card-cab"><h2 id="hMt">Suas metas</h2></div>${D.metas.length ? `<div class="metas">${D.metas.map(m => cartaoMeta(m, C, true)).join('')}</div>` : vazio('plano', 'Crie a primeira meta', 'Pode contar a carteira toda, só um tipo ou só um investimento.', `<button type="button" class="btn" data-acao="nova-meta">${ic('mais', 18)}Criar uma meta</button>`)}</section>
    <section class="card s5" aria-labelledby="hSim"><div class="card-cab"><h2 id="hSim">E se eu continuar investindo?</h2></div><div class="campos c2">
      ${campo({ id: 's-aporte', rotulo: 'Por mês', tipo: 'dinheiro', valor: valorInput(SIM.aporte ?? D.plano.aporteMensal), ph: '0', attrs: 'data-sim' })}
      ${campo({ id: 's-taxa', rotulo: 'Rendimento suposto', tipo: 'numero', valor: valorInput(SIM.taxa ?? D.plano.rendimento), suf: '% ao ano', dica: 'acima da inflação', attrs: 'data-sim' })}</div>
      <div class="campo"><label for="s-anos">Durante <strong id="s-anos-v"></strong></label><input type="range" id="s-anos" min="1" max="40" value="${SIM.anos}" data-sim></div>
      <div class="campo"><label for="s-cresc">Guardando mais a cada ano: <strong id="s-cresc-v"></strong></label><input type="range" id="s-cresc" min="0" max="20" value="${SIM.cresc}" data-sim></div>
      <p class="muted sim-rot">Você teria, em dinheiro de hoje</p><div class="sim-res numero m" id="simRes">—</div><p class="muted pequeno m" id="simDet"></p><p class="muted pequeno nota">É uma conta com a taxa que você supôs, não uma promessa. Na vida real o rendimento varia.</p></section>
    <section class="card cartao-roxo s12 viver" aria-labelledby="hViv"><div><h2 id="hViv" class="h2">Viver de renda</h2>${campo({ id: 'v-renda', rotulo: 'Quanto quer receber por mês', tipo: 'dinheiro', valor: valorInput(D.plano.rendaDesejada), ph: '0' })}<p class="pequeno">Usa a regra dos 4%: tirar 4% por ano costuma não acabar com o dinheiro. É uma referência, não uma garantia.</p></div><div id="viverRes" aria-live="polite">${viverRes()}</div></section></div>`;
}
