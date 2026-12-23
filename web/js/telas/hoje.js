/* Hoje: a tela inicial. Uma resposta só (como está o dia e quanto ainda dá), o próximo passo e até três lembretes.
   O resto mora nas abas Gastos, Guardar e Mais. As contas ficam em dia.js. */
import { temNuvem } from './backup.js';
import { cofreLigado } from '../cofre.js';
import { ic, esc, fmt0, nomeMes, cap, saudacao, plural, MESES, novoId } from '../util.js';
import { S } from '../estado.js';
import { hojeISO, mesDe, addMes, diasEntre, mesParaFechar, registroDe } from '../calculos.js';
import { topo, minhaCarteira, mascote, abrirDialogo, mudou } from '../nucleo.js';
import { lacuna, previsao, vazamentos } from '../dores.js';
import { planoVivo } from '../guia.js';
import { mesNoVermelho } from './plano.js';
import { rotuloFechar } from './fechar.js';
import { avisos } from './painel.js';
import { listaSugestoes } from './sugestoes.js';
import { contasDoMes } from '../contas.js';
import { porOrganizar, NOME_EXTRA } from '../gastos.js';
import { mostraPrimeiros } from './primeiros.js';
import { textoLembrete } from './extrato.js';
import { poteDoDia, retrospectiva, fixasDoMes, mesEmNumeros } from '../dia.js';
import { abertos, partilhaDoMes, diaDaPartilha } from '../amigos.js';
import { minhaOfensiva, minhaNota, seloOfensiva, cartaoOfensiva, cartaoNota } from './ofensiva.js';
import { cartaoConferir, cartaoConectar } from './automatico.js';

const M0 = v => `<span class="m">${fmt0(v)}</span>`;
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const ESTADOS = {
  zero: ['Dia de boa', 'ok', 'verde'], ok: ['Dia de boa', 'ok', 'verde'], perto: ['Quase no limite de hoje', 'aviso', 'ambar'],
  passou: ['Hoje estourou', 'alerta', 'coral'], acabou: ['O combinado do mês acabou', 'alerta', 'coral'],
};
/* com o saldo, "acabou" é sobre o dinheiro de verdade; sem ele, é sobre o combinado no plano */
const ACABOU_SALDO = ['O saldo já tem destino', 'alerta', 'coral'];
const RITMO = { folga: 'Mês tranquilo', ritmo: 'Mês no ritmo', apertado: 'Mês apertado', acabou: 'Segura até o próximo dinheiro cair' };

/* os últimos 7 dias em barras: a altura é o que gastou, a linha tracejada é o limite de um dia */
export function bolinhas(sem, lim = null) {
  const no = sem.filter(x => x.estado === 'zero' || x.estado === 'ok').length, conta = sem.filter(x => x.estado !== 'antes').length;
  const rot = { zero: 'sem gastos', ok: 'no limite', passou: 'passou do limite', antes: 'antes de começar' };
  const topo = Math.max(lim ? lim * 1.5 : 0, ...sem.map(x => x.v), 1), h = v => Math.max(v > 0 ? 8 : 4, Math.round(v / topo * 100));
  const linha = lim ? `<span class="sb-lim" style="--y:${Math.min(100, Math.round(lim / topo * 100))}" aria-hidden="true"></span>` : '';
  return { no, conta, html: `<div class="sb-caixa">${linha}<ol class="bolinhas" aria-label="Últimos 7 dias: ${no} de ${conta} no limite">${sem.map(x => `<li class="b-${x.estado}${x.hoje ? ' b-hoje' : ''}" title="${x.d.split('-').reverse().slice(0, 2).join('/')}: ${rot[x.estado]}"><span class="sb-col" aria-hidden="true"><i style="height:${h(x.v)}%"></i></span><span class="sb-letra" aria-hidden="true">${x.hoje ? 'hoje' : x.letra}</span><span class="sr-only">${SEMANA[new Date(x.d + 'T12:00').getDay()]}${x.hoje ? ' (hoje)' : ''}: ${fmt0(x.v)}, ${rot[x.estado]}</span></li>`).join('')}</ol></div>` };
}

/* ---------- o cartão grande ---------- */
const CARA = { zero: 'feliz', ok: 'feliz', perto: 'atento', passou: 'preocupado', acabou: 'preocupado' };
function heroi(P) {
  const anotar = `<button type="button" class="btn btn-claro btn-largo c-anotar" data-acao="anotar">${ic('mais', 20)}Anotar gasto</button>`;
  if (!P.modo) {
    const sem = !S.D.guia;
    return `<section class="card hoje-heroi h-roxo" aria-labelledby="hHeroi"><div class="hh-topo"><span class="hh-status">${mascote('uau', 34)}<h2 id="hHeroi">${sem ? 'Vamos montar o seu plano?' : 'Falta uma resposta'}</h2></span></div>
      <p class="heroi-linha">${sem ? 'Seis perguntas rápidas e o Tino mostra quanto dá para gastar por dia.' : 'Quanto vai para as contas fixas? Com isso o Tino calcula quanto dá para gastar por dia.'}</p>
      <div class="heroi-acoes">${sem ? `<button type="button" class="btn btn-claro btn-largo" data-ir="plano">${ic('bandeira', 20)}Montar meu plano</button>` : `<button type="button" class="btn btn-claro btn-largo" data-acao="q-mudar" data-q="fixas">${ic('editar', 20)}Responder agora</button>`}<button type="button" class="btn btn-vidro btn-largo" data-acao="anotar">${ic('mais', 20)}Anotar gasto</button></div></section>`;
  }
  const sal = P.modo === 'saldo', k = P.conta, [tit, , cor] = sal && P.estado === 'acabou' ? ACABOU_SALDO : ESTADOS[P.estado], resta = Math.max(0, P.limiteHoje - P.gastoHoje);
  const quando = sal && k.recebe ? `até dia ${+k.recebe.slice(8)}` : `até o fim de ${nomeMes(P.mes)}`, amanhaNovo = sal && k.recebe ? 'Amanhã cai o dinheiro novo.' : 'Amanhã começa um mês novo.';
  const destino = [k?.contas > .005 && `${fmt0(k.contas)} de contas que vencem`, k?.guardar > .005 && `${fmt0(k.guardar)} que falta guardar`].filter(Boolean).join(' e ');
  const [rot, valor, frase] = P.estado === 'acabou'
    ? (sal ? (P.pode < -.5 ? ['Faltam', fmt0(-P.pode), `Você tem ${fmt0(k.saldo)} na conta, mas ${destino || 'o que já foi anotado'} passa disso. Segura o que der ${quando}.`] : ['Livre para gastar', fmt0(0), `Os ${fmt0(k.saldo)} da conta já têm destino: ${destino || 'o que você anotou'}.`])
      : (P.pode < -.5 ? ['Passou do combinado no plano', fmt0(-P.pode), `O plano combinava ${fmt0(P.pote)} para o dia a dia de ${nomeMes(P.mes)} e você já gastou ${fmt0(P.pote - P.pode)}. Isso é o plano, não o seu saldo.`] : ['Sobrou do combinado', fmt0(0), `O combinado para o dia a dia de ${nomeMes(P.mes)} acabou. Isso é o plano, não o seu saldo.`]))
    : P.estado === 'passou' ? ['Passou hoje', fmt0(P.gastoHoje - P.limiteHoje), P.amanha == null ? amanhaNovo : P.amanha < .5 ? (sal ? 'O que sobrou na conta já tem destino.' : `O combinado de ${nomeMes(P.mes)} acabou.`) : `Amanhã é outro dia: dá ${fmt0(P.amanha)} por dia.`]
    : ['Ainda dá hoje', fmt0(resta), `De ${fmt0(P.limiteHoje)} por dia ${sal ? `pelo seu saldo, ${quando}` : 'pelo combinado no plano'}. ${P.gastoHoje > .009 ? `Você já gastou ${fmt0(P.gastoHoje)} hoje.` : 'Nada gasto hoje ainda.'}`];
  const dFim = sal && k.recebe ? `${plural(P.restam - 1, 'dia', 'dias')} até receber` : `${plural(P.restam - 1, 'dia', 'dias')} até o fim do mês`;
  const sub = [sal ? `Saldo de ${fmt0(k.saldo)}${k.em === hojeISO() ? ' (hoje)' : ` (dia ${+k.em.slice(8)})`}` : RITMO[P.ritmo], P.restam > 1 ? dFim : sal && k.recebe ? 'amanhã cai o dinheiro' : 'último dia do mês'].filter(Boolean).join(' · ');
  const btnSaldo = `<button type="button" class="hh-saldo" data-acao="saldo-conta">${ic(sal ? 'atualizar' : 'editar', 16)}${sal ? 'Atualizar saldo' : P.velho ? 'Atualizar o saldo' : 'Usar meu saldo'}</button>`;
  const B = bolinhas(P.semana, P.limDia);
  return `<section class="card hoje-heroi h-${cor}" aria-labelledby="hHeroi">
    <div class="hh-topo"><span class="hh-status">${mascote(CARA[P.estado], 34)}<h2 id="hHeroi">${tit}</h2></span>${btnSaldo}</div>
    <div class="hh-meio"><div class="hh-num"><p class="hh-rot">${rot}</p><p class="hh-valor"><span class="m">${valor}</span></p><p class="hh-frase">${frase}</p></div></div>
    <p class="heroi-sub">${sub}</p>
    <div class="semana"><div class="semana-cab"><h3>Últimos 7 dias</h3><span>${B.conta ? `${B.no} de ${B.conta} no limite` : 'começa hoje'}</span></div>${B.html}</div>
    <div class="hh-acoes">${anotar}<button type="button" class="btn btn-vidro btn-largo" data-acao="posso">${ic('interroga', 20)}Posso comprar isso?</button></div></section>`;
}
/* "Como?": de onde vem o número do dia, em contas simples */
export function abrirComoDia() {
  const D = S.D, P = poteDoDia(D, hojeISO()); if (!P.modo) return;
  const lin = (a, b, c = '') => `<li class="${c}"><span>${a}</span><strong class="m">${b}</strong></li>`, gasto = Math.max(0, P.pote - P.pode), fx = fixasDoMes(D) || 0;
  const k = P.conta, conta = P.modo === 'saldo'
    ? lin('Na conta agora', fmt0(k.saldo)) + lin('Menos contas que vencem', '− ' + fmt0(k.contas)) + lin('Menos o que falta guardar no mês', '− ' + fmt0(k.guardar)) + lin('Livre', fmt0(P.pode), 'cc-soma')
    : (P.modo === 'pote'
      ? lin('Você ganha (o que disse no plano)', fmt0(D.guia.renda)) + lin('Menos o que o plano guarda', '− ' + fmt0(D.plano.aporteMensal || 0)) + lin('Menos as contas fixas', '− ' + fmt0(fx)) + lin(`Combinado pro dia a dia de ${nomeMes(P.mes)}`, fmt0(P.pote), 'cc-soma')
      : lin('Combinado no plano (seus limites, sem as contas fixas)', fmt0(P.pote), 'cc-soma')) + lin('Já gasto no mês (sem as fixas)', '− ' + fmt0(gasto)) + lin('Sobra do combinado', fmt0(P.pode), 'cc-soma');
  abrirDialogo('Como o Tino chegou nisso', P.modo === 'saldo' ? 'Pelo dinheiro que você tem na conta.' : 'Pelo combinado no plano. Para usar o dinheiro de verdade, diga quanto tem na conta.', `<ol class="como-conta">${conta}${lin(`Dividido por ${plural(P.restam, 'dia que falta', 'dias que faltam')} (com hoje)`, fmt0(P.limiteHoje) + ' por dia')}${lin('Já gasto hoje', '− ' + fmt0(P.gastoHoje))}${lin('Ainda dá hoje', fmt0(Math.max(0, P.limiteHoje - P.gastoHoje)), 'cc-soma')}</ol>
    <p class="muted">${P.modo === 'saldo' ? 'Recebeu ou o saldo mudou? Atualize quando quiser.' : P.modo === 'pote' ? 'Mudou o que ganha ou as contas fixas? Ajuste em Meu plano.' : 'Os limites se ajustam em Meus gastos.'}</p><div class="dlg-rodape">${P.modo === 'saldo' ? '<button type="button" class="btn" data-acao="saldo-conta">Atualizar saldo</button>' : `<button type="button" class="btn btn-fantasma" data-acao="saldo-conta">Usar meu saldo</button><button type="button" class="btn" data-ir="${P.modo === 'pote' ? 'plano' : 'gastos'}">${P.modo === 'pote' ? 'Abrir Meu plano' : 'Abrir Meus gastos'}</button>`}</div>`);
}

/* ---------- o próximo passo ---------- */
function proximo(C) {
  const D = S.D; if (!D.guia) return null;
  const p = planoVivo(C), h = hojeISO(), mA = mesDe(h), n = nomeMes(mA), dia = D.plano.diaAporte;
  if (p.cara) return { ic: 'alerta', t: 'A dívida cara vem primeiro', x: 'Antes de guardar, pague a de juros mais altos. Em Guardar está quanto separar este mês.', b: ['Ver o mês', 'data-ir="guardar"'] };
  if (mesNoVermelho(p)) return { ic: 'aviso', t: 'Primeiro, equilibrar o mês', x: 'Os gastos passam o que você ganha. Veja qual categoria pesa mais.', b: ['Ver por categoria', 'data-ir="raiox"'] };
  const f = p.mes.falta, falta = f.reserva + f.objetivo + f.longo;
  if (falta > .01) {
    const partes = ['reserva', 'objetivo', 'longo'].filter(k => f[k] > .01), um = partes.length === 1 && partes[0] !== 'longo', obj = D.metas.find(x => x.id === D.guia.meta), nome = { reserva: 'na reserva', objetivo: obj ? `para ${esc(obj.nome)}` : '' }[partes[0]] || '';
    const quando = !dia ? 'Guarde primeiro e gaste depois: é o que faz o plano andar.' : +h.slice(8) >= dia ? 'O dinheiro já caiu: separe antes de gastar.' : `No dia ${dia}, quando o dinheiro cair.`;
    if (mostraPrimeiros()) return { ic: 'bandeira', t: `Guardar ${M0(falta)} ${um ? nome : ''} em ${n}`, x: 'Nunca investiu? O Tino mostra o caminho, do zero, em cinco passos curtos.', b: ['Ver o passo a passo', 'data-ir="aporte"'], cls: 'c-primeiros' };
    return { ic: 'moeda', t: `Guardar ${M0(falta)} ${um ? nome : ''} em ${n}`, x: quando, b: um ? [`Guardei ${fmt0(falta)}`, `data-acao="guardei" data-para="${partes[0]}" data-valor="${f[partes[0]]}"`] : ['Ver como dividir', 'data-ir="guardar"'] };
  }
  const mf = mesParaFechar(D, h);
  if (mf < mA || (+h.slice(8) >= 25 && !registroDe(D, mA))) return { ic: 'fechar', t: rotuloFechar(), x: 'Leva um minuto e mostra como foi o mês.', b: ['Fechar o mês', 'data-ir="fechar"'] };
  return { ic: 'ok', t: `O de ${n} já está guardado`, x: 'Agora é só seguir o dia a dia. Até o mês que vem!', b: null };
}

/* ---------- lembretes: o que pede a pessoa agora, do mais importante para o menos ---------- */
export function lembretes(C) {
  const D = S.D, h = hojeISO(), mA = mesDe(h), L = [], dd = +h.slice(8);
  const org = porOrganizar(D).length;
  if (org) L.push({ ic: 'lista', t: `Revisar ${plural(org, 'gasto', 'gastos')} do extrato`, x: 'Pix sem nome e o que o Tino não reconheceu.', a: 'data-acao="organizar"' });
  const ex = textoLembrete(); if (ex) L.push({ ic: 'subir', t: esc(ex.t), x: esc(ex.x), a: 'data-acao="extrato-guia"' });
  contasDoMes(D, mA, h).filter(c => !c.paga && c.n <= 3).slice(0, 2).forEach(c => L.push({ ic: c.n < 0 ? 'alerta' : 'fechar', t: c.n < 0 ? `${esc(c.c.nome)} venceu` : c.n === 0 ? `${esc(c.c.nome)} vence hoje` : `${esc(c.c.nome)} vence em ${plural(c.n, 'dia', 'dias')}`, x: `${M0(c.valor)}. Pagou? Marque em Contas.`, a: 'data-ir="contas"' }));
  /* amigos: o que você deve com prazo perto, empréstimo vencido, racha parado há 2 dias, assinatura do mês */
  const A = abertos(D.racha);
  A.devo.filter(p => p.itens.some(r => r.prazo ? diasEntre(h, r.prazo) <= 2 : diasEntre(r.data, h) >= 3)).slice(0, 1).forEach(p => L.push({ ic: 'recibo', t: `Pagar ${esc(p.pessoa)}`, x: `${M0(p.total)} de ${esc(p.itens[0].motivo || 'uma conta')}.`, a: 'data-ir="racha"' }));
  const venc = D.racha.filter(r => !r.pago && r.tipo === 'emprestei' && r.prazo && r.prazo <= h);
  if (venc.length) L.push({ ic: 'maoMoeda', t: venc.length === 1 ? `Cobrar o empréstimo de ${esc(venc[0].pessoa)}` : `Cobrar ${venc.length} empréstimos`, x: `${M0(venc.reduce((t, r) => t + r.valor, 0))} combinados até ${venc[0].prazo.split('-').reverse().slice(0, 2).join('/')}.`, a: 'data-ir="racha"' });
  const dev = D.racha.filter(r => !r.pago && r.tipo === 'racha' && diasEntre(r.data, h) >= 2), pessoas = [...new Set(dev.map(r => r.pessoa))];
  if (dev.length) L.push({ ic: 'pessoas', t: pessoas.length === 1 ? `Cobrar ${esc(pessoas[0])}` : `Cobrar ${pessoas.length} pessoas`, x: `${M0(dev.reduce((t, r) => t + r.valor, 0))} do racha ainda não voltaram.`, a: 'data-ir="racha"' });
  D.partilhas.filter(p => dd >= diaDaPartilha(p, mA) && partilhaDoMes(p, mA).faltam.length).slice(0, 1).forEach(p => { const f = partilhaDoMes(p, mA).faltam; L.push({ ic: 'calendario', t: `Cobrar ${esc(p.nome)} de ${nomeMes(mA)}`, x: `Falta${f.length > 1 ? 'm' : ''}: ${esc(f.join(', '))}.`, a: 'data-ir="racha"' }); });
  if (dd >= 20 && mA.endsWith('-12') || (mA.endsWith('-01') && dd <= 10)) {
    const ano = mA.endsWith('-12') ? +mA.slice(0, 4) : +mA.slice(0, 4) - 1;
    if (D.vistos.retro !== String(ano) && retrospectiva(D, String(ano), h)) L.push({ ic: 'fogo', t: `Sua retrospectiva de ${ano} está pronta`, x: 'Para onde foi o dinheiro, o que você conquistou e mais.', a: `data-ir="retro" data-arg="${ano}"` });
    const prox = ano + 1;
    if ((!D.metasAno || D.metasAno.ano < prox) && D.vistos.metasDepois !== String(prox)) L.push({ ic: 'bandeira', t: `Escolha suas metas de ${prox}`, x: 'O Tino sugere a partir do seu plano. Você escolhe.', a: 'data-ir="metasano"' });
  } else if (dd <= 5) {
    const ant = addMes(mA, -1);
    if (D.vistos.retroMes !== ant && retrospectiva(D, ant, h)) L.push({ ic: 'historico', t: `Como foi ${nomeMes(ant)}`, x: 'O resumo do mês em quatro telas.', a: `data-ir="retro" data-arg="${ant}"` });
  }
  if (temNuvem() && !cofreLigado() && !D.exemplo && D.lancamentos.length >= 5) L.push({ ic: 'cadeado', t: 'Ligue o backup', x: 'Para não perder seus dados e usar o Tino no celular e no computador.', a: 'data-ir="ajustes"' });
  const dia = new Date(h + 'T12:00').getDay();
  if ((dia === 0 || dia === 1) && D.vistos.semana !== h && D.lancamentos.some(l => diasEntre(l.data, h) <= 7)) L.push({ ic: 'tendencia', t: 'Sua semana em 10 segundos', x: 'Quanto foi, onde mais pesou e o que você guardou.', a: 'data-acao="ver-semana"' });
  D.desejos.filter(d => !d.comprado && d.guardado < d.alvo && d.guardado / d.alvo >= .9).slice(0, 1).forEach(d => L.push({ ic: 'coracao', t: `Falta pouco para ${esc(d.nome)}`, x: `Só ${M0(d.alvo - d.guardado)}.`, a: 'data-ir="guardar"' }));
  avisos(C).slice(0, 3).forEach(a => L.push({ ic: a.n === 'aviso' ? 'aviso' : a.n === 'alerta' ? 'alerta' : 'info', t: esc(a.t), x: esc(a.x), a: a.acao || (a.ir ? `data-ir="${a.ir}"` : '') }));
  try { listaSugestoes(C).slice(0, 1).forEach(s => L.push({ ic: s.ic, t: s.t, x: s.x, a: s.b[1] })); } catch (e) { /* sem sugestão */ }

  const vistos = new Set(); return L.filter(x => !vistos.has(x.t) && vistos.add(x.t));
}
const COR_IC = { alerta: 'coral', fogo: 'coral', fechar: 'ambar', aviso: 'ambar', pessoas: 'azul', recibo: 'azul', maoMoeda: 'azul', calendario: 'azul', coracao: 'rosa', moeda: 'menta', ok: 'menta' };
const linhaLembrete = x => `<li><button type="button" class="lemb t-${COR_IC[x.ic] || 'roxo'}" ${x.a}><span class="lemb-ic">${ic(x.ic, 20)}</span><span class="lemb-txt"><strong>${x.t}</strong><small>${x.x}</small></span>${ic('seta', 18)}</button></li>`;

export function vHoje() {
  const D = S.D, C = minhaCarteira(), h = hojeISO(), P = poteDoDia(D, h), n = D.perfil.nome, d = new Date(h + 'T12:00');
  const quando = `${cap(SEMANA[d.getDay()])}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
  const pp = proximo(C), L = lembretes(C), O = minhaOfensiva(h), N = minhaNota(h);
  /* um aviso por vez, o mais importante primeiro. A previsão só vira aviso quando o tempo fecha */
  const aviso = cartaoLacuna(h) || cartaoConferir() || cartaoPrevisao(h, true) || cartaoVazou(h) || cartaoSalario(h);
  /* esquerda: o que fazer agora (o dia, o aviso, o próximo passo). Direita: o mês e os lembretes. Assim as colunas fecham juntas */
  return `${topo(saudacao() + (n ? `, ${esc(n)}` : ''), quando, seloOfensiva(O))}
  <div class="hoje hoje-2col entrar"><div class="hoje-col">
    ${cartaoConectar(h)}
    ${heroi(P)}
    ${cartaoOfensiva(O, h)}
    ${aviso}
    ${pp ? `<section class="card passo-hoje c-proximo t-${COR_IC[pp.ic] || 'roxo'} ${pp.cls || ''}" aria-labelledby="hPasso"><span class="passo-ic">${ic(pp.ic, 22)}</span><div class="passo-txt"><h2 class="rotulo" id="hPasso">Próximo passo</h2><p class="passo-tit">${pp.t}</p><p class="muted">${pp.x}</p></div>${pp.b ? `<button type="button" class="btn" ${pp.b[1]}>${pp.b[0]}</button>` : ''}</section>` : ''}
  </div><div class="hoje-col">
    ${cartaoNota(N, h)}
    ${cartaoMes(D, h)}
    <section class="lembretes" aria-labelledby="hLemb"><h2 id="hLemb">Lembretes</h2>${L.length ? `<ul class="lemb-lista">${L.slice(0, 3).map(linhaLembrete).join('')}</ul>${L.length > 3 ? `<details class="mais"><summary>Ver mais ${plural(L.length - 3, 'lembrete', 'lembretes')}</summary><ul class="lemb-lista">${L.slice(3).map(linhaLembrete).join('')}</ul></details>` : ''}` : `<p class="tudo-ok">${ic('ok', 18)}Tudo em dia por aqui.</p>`}</section>
    <button type="button" class="link link-hoje" data-ir="guardar">${ic('moeda', 18)}Ver o que você já guardou ${ic('seta', 16)}</button>
  </div></div>`;
}

/* ---------- o mês em 4 números e, embaixo, de onde vem o "pode gastar" ---------- */
export function cartaoMes(D, h, comConta = true) {
  const M = mesEmNumeros(D, h), n = cap(nomeMes(M.mes)), dfim = M.P.dias;
  const item = (t, v, x, cls = '') => `<div class="m4-i ${cls}"><dt>${t}</dt><dd class="m">${v}</dd><small>${x}</small></div>`;
  const linha = ([t, v, c]) => `<li class="${c === 'soma' ? 'cc-soma' : ''}"><span>${t}</span><strong class="m">${v == null ? '' : v < 0 ? '− ' + fmt0(-v) : fmt0(v)}</strong></li>`;
  return `<section class="card mes4" aria-labelledby="hMes4"><div class="card-cab"><h2 id="hMes4">${n} até agora</h2><span class="m4-acoes"><button type="button" class="btn btn-p btn-fantasma" data-acao="postar-mes">${ic('compartilhar', 16)}Postar</button><button type="button" class="link" data-ir="gastos">Ver os gastos</button></span></div>
    <dl class="m4">
      ${item('Entrou', M.entrou ? fmt0(M.entrou.v) : '—', `${M.entrou ? (M.entrou.extra ? `com ${fmt0(M.entrou.extra)} de ${M.entrou.extras.map(t => NOME_EXTRA[t].toLowerCase()).join(' e ')}` : M.entrou.pessoas ? `com ${fmt0(M.entrou.pessoas)} de sobra do Pix com pessoas` : M.entrou.plano ? 'pelo seu plano' : 'o que você anotou') : ''}${M.entrou ? '<br>' : ''}<button type="button" class="link" data-acao="entrada-nova" ${M.entrou ? 'data-tipo="outro"' : ''}>${M.entrou ? 'Recebi um extra' : 'Anotar'}</button>`, 'm4-ent')}
      ${item('Gastou', fmt0(M.gastou), M.fixas > .5 ? `${fmt0(M.fixas)} em contas do mês` : 'tudo o que anotou', 'm4-gas')}
      ${item('Guardou', fmt0(M.guardou), M.meta ? `de ${fmt0(M.meta)} do plano` : 'neste mês', 'm4-gua')}
      ${item(M.P.modo === 'saldo' ? 'Livre na conta' : 'Sobra do combinado', M.pode == null ? '—' : fmt0(Math.max(0, M.pode)), M.pode == null ? 'monte o plano' : M.pode < -.5 ? (M.P.modo === 'saldo' ? `faltam ${fmt0(-M.pode)}` : `passou ${fmt0(-M.pode)} do plano`) : `${fmt0(M.porDia)} por dia ${M.P.conta?.recebe ? `até dia ${+M.P.conta.recebe.slice(8)}` : `até dia ${dfim}`}`, 'm4-pode')}
    </dl>
    ${comConta && M.conta.length ? `<div class="m4-conta"><h3>De onde vem esse número</h3><ol class="como-conta">${M.conta.map(linha).join('')}</ol><p class="muted pequeno">${M.P.modo === 'saldo' ? `Pelo saldo que você informou${M.P.conta.em === hojeISO() ? ' hoje' : ` no dia ${+M.P.conta.em.slice(8)}`}. <button type="button" class="link" data-acao="saldo-conta">Atualizar saldo</button>` : `Esta conta é o combinado no plano, não o seu saldo. <button type="button" class="link" data-acao="saldo-conta">Usar o saldo da conta</button>`}</p></div>` : ''}
  </section>`;
}

/* ---------- recomeçar sem culpa: dias sem anotar ---------- */
const dmCurto = d => `${+d.slice(8)}/${+d.slice(5, 7)}`;
function cartaoLacuna(h) {
  const L = lacuna(S.D, h); if (!L) return '';
  const quando = L.dias === 1 ? dmCurto(L.desde) : `${dmCurto(L.desde)} a ${dmCurto(L.ate)}`;
  return `<section class="card lacuna" aria-labelledby="hLac"><span class="passo-ic t-azul">${ic('calendario', 22)}</span><div class="lac-txt">
    <h2 id="hLac">${plural(L.dias, 'dia', 'dias')} sem anotar? Tudo bem.</h2><p class="muted">Ninguém anota tudo. De ${quando}, escolha o jeito mais fácil de seguir:</p>
    <div class="lac-acoes">${L.estimativa > 0 ? `<button type="button" class="btn btn-primario" data-acao="lac-estimar">Pôr uma estimativa de ${M0(L.estimativa)}</button>` : ''}
    <button type="button" class="btn" data-acao="anotar">${ic('mais', 18)}Anotar o que lembro</button><button type="button" class="btn btn-fantasma" data-acao="lac-nada">Não gastei nada</button></div></div></section>`;
}
export function lacEstimar() {
  const L = lacuna(S.D, hojeISO()); if (!L) return;
  mudou(`Estimativa de ${fmt0(L.estimativa)} anotada. Dá para mudar quando quiser em Gastos.`, () => {
    S.D.lancamentos = [...S.D.lancamentos, { id: novoId(), data: L.ate, valor: L.estimativa, cat: S.D.orcamento.some(c => c.id === 'livre') ? 'livre' : 'outros', desc: `Estimativa de ${dmCurto(L.desde)} a ${dmCurto(L.ate)}`, origem: 'estimativa' }].sort((a, b) => a.data.localeCompare(b.data));
    S.D.vistos.lacuna = L.ate;
  });
}
export function lacNada() {
  const L = lacuna(S.D, hojeISO()); if (!L) return;
  mudou('Combinado. Segue o jogo a partir de hoje.', () => { S.D.vistos.lacuna = L.ate; });
}

/* ---------- a previsão do tempo do dinheiro ---------- */
const TEMPO = { sol: ['sol', 'Sol', 't-ambar'], nuvem: ['nuvem', 'Nublado', 't-azul'], chuva: ['chuva', 'Chuva', 't-coral'], novo: ['sol', 'Mês novo', 't-menta'] };
function cartaoPrevisao(h, soFechado = false) {
  const R = previsao(S.D, h); if (!R) return '';
  const chuva = R.dias.find(d => d.tempo === 'chuva'), nuvem = R.dias.some(d => d.tempo === 'nuvem');
  if (soFechado && !chuva && !nuvem && !R.acabaEm) return '';
  const [tit, txt] = chuva ? [`Chuva a partir de ${dmCurto(chuva.d)}`, `No ritmo de agora (${M0(R.ritmo)} por dia), o dinheiro do mês acaba antes do fim. Gastando até ${M0(R.limDia)} por dia, o sol volta.`]
    : R.acabaEm ? ['Nuvens no fim do mês', `No ritmo de agora, o dinheiro do mês acaba dia ${+R.acabaEm.slice(8)}. Gastando até ${M0(R.limDia)} por dia, chega até o fim.`]
    : nuvem ? ['Nublado, mas sem chuva', `Você está gastando ${M0(R.ritmo)} por dia, um pouco acima do combinado. Ainda chega ao fim do mês.`]
    : ['Sol na semana', `No ritmo de agora, sobram ${M0(R.sobraFim)} no fim do mês.`];
  const dia = x => { const [icn, nome, cor] = TEMPO[x.tempo]; return `<li class="pv-dia ${cor}" aria-label="Dia ${+x.d.slice(8)}: ${nome}${x.contas.length ? `, vence ${esc(x.contas.join(' e '))}` : ''}"><span class="pv-l" aria-hidden="true">${x.letra}</span>${ic(icn, 24)}<span class="pv-n m" aria-hidden="true">${+x.d.slice(8)}</span><i class="pv-conta" ${x.contas.length ? '' : 'hidden'} aria-hidden="true"></i></li>`; };
  const contas = R.dias.filter(d => d.contas.length);
  return `<section class="card previsao" aria-labelledby="hPrev"><div class="pv-cab"><h2 id="hPrev" class="rotulo">Previsão do seu dinheiro</h2><span class="muted pequeno">próximos 7 dias</span></div>
    <p class="pv-tit">${tit}</p><p class="muted pv-txt">${txt}</p><ul class="pv-dias">${R.dias.map(dia).join('')}</ul>
    ${contas.length ? `<p class="pequeno muted pv-leg"><i class="pv-conta"></i>${contas.map(d => `${esc(d.contas.join(', '))} dia ${+d.d.slice(8)}`).join(' · ')}</p>` : ''}</section>`;
}

/* ---------- o Tino achou dinheiro escapando ---------- */
function cartaoVazou(h) {
  const V = vazamentos(S.D, h); if (!V.total) return '';
  const partes = [V.aumentos.length ? plural(V.aumentos.length, 'assinatura subiu de preço', 'assinaturas subiram de preço') : '', V.repetidas.length ? plural(V.repetidas.length, 'cobrança parece repetida', 'cobranças parecem repetidas') : ''].filter(Boolean);
  return `<button type="button" class="card vazou" data-ir="vazamentos"><span class="passo-ic t-coral">${ic('gota', 22)}</span><span class="vz-txt"><strong>Assinaturas e cobranças para conferir</strong><small>${partes.join(' e ')}. Vale conferir.</small></span>${ic('seta', 18)}</button>`;
}

/* ---------- renda que varia: convite ao salário de si mesmo ---------- */
function cartaoSalario(h) {
  const D = S.D; if (D.guia?.tipo !== 'varia' || D.salario || (D.sugestoes?.salario || '') >= h) return '';
  return `<section class="card lacuna" aria-labelledby="hSalC"><span class="passo-ic t-menta">${ic('moeda', 22)}</span><div class="lac-txt"><h2 id="hSalC">Sua renda varia? Tenha um salário fixo</h2><p class="muted">O Tino junta o que entra num caixa e te paga o mesmo valor todo mês. A sobra dos meses bons cobre os fracos.</p>
    <div class="lac-acoes"><button type="button" class="btn btn-primario" data-ir="salario">Quero ver</button><button type="button" class="btn btn-fantasma" data-acao="sal-nao">Agora não</button></div></div></section>`;
}
export function salarioDepois() {
  const [a, m, d] = hojeISO().split('-').map(Number), x = new Date(Date.UTC(a, m - 1, d + 60)).toISOString().slice(0, 10);
  mudou('Combinado. Fica em Mais › Renda que varia, quando quiser.', () => { S.D.sugestoes.salario = x; });
}
