/* Hoje: a tela inicial. Uma resposta só (como está o dia e quanto ainda dá), o próximo passo e até três lembretes.
   O resto mora nas abas Gastos, Guardar e Mais. As contas ficam em dia.js. */
import { ic, esc, fmt0, nomeMes, cap, saudacao, plural, MESES } from '../util.js';
import { S } from '../estado.js';
import { hojeISO, mesDe, addMes, diasEntre, mesParaFechar, registroDe } from '../calculos.js';
import { topo, minhaCarteira, avisoLegal } from '../nucleo.js';
import { planoVivo } from '../guia.js';
import { mesNoVermelho } from './plano.js';
import { rotuloFechar } from './fechar.js';
import { avisos } from './painel.js';
import { listaSugestoes } from './sugestoes.js';
import { contasDoMes } from '../contas.js';
import { porOrganizar } from '../gastos.js';
import { mostraPrimeiros } from './primeiros.js';
import { textoLembrete } from './extrato.js';
import { poteDoDia, diasAtePagamento, retrospectiva } from '../dia.js';

const M0 = v => `<span class="m">${fmt0(v)}</span>`;
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const ESTADOS = {
  zero: ['Nada gasto hoje', 'ok', 'verde'], ok: ['Dia tranquilo', 'ok', 'verde'], perto: ['Perto do limite de hoje', 'aviso', 'ambar'],
  passou: ['Passou do limite hoje', 'alerta', 'coral'], acabou: ['O dinheiro do mês acabou', 'alerta', 'coral'],
};
const RITMO = { folga: 'Mês com folga', ritmo: 'Mês no ritmo', apertado: 'Mês apertado', acabou: 'Segure até o pagamento' };

/* as 7 bolinhas dos últimos dias */
export function bolinhas(sem, comLetra = true) {
  const no = sem.filter(x => x.estado === 'zero' || x.estado === 'ok').length, conta = sem.filter(x => x.estado !== 'antes').length;
  const rot = { zero: 'sem gastos', ok: 'no limite', passou: 'passou do limite', antes: 'antes de começar' };
  return { no, conta, html: `<ol class="bolinhas" aria-label="Últimos 7 dias: ${no} de ${conta} no limite">${sem.map(x => `<li class="b-${x.estado}${x.hoje ? ' b-hoje' : ''}" title="${x.d.split('-').reverse().slice(0, 2).join('/')}: ${rot[x.estado]}"><span aria-hidden="true">${comLetra ? x.letra : ''}</span><span class="sr-only">${SEMANA[new Date(x.d + 'T12:00').getDay()]}${x.hoje ? ' (hoje)' : ''}: ${rot[x.estado]}</span></li>`).join('')}</ol>` };
}

/* ---------- o cartão grande ---------- */
function heroi(P) {
  const anotar = `<button type="button" class="btn btn-primario btn-largo c-anotar" data-acao="anotar">${ic('mais', 20)}Anotar gasto</button>`;
  if (!P.modo) {
    const sem = !S.D.guia;
    return `<section class="card hoje-heroi" aria-labelledby="hHeroi"><div class="heroi-status"><span class="status-bola s-roxo">${ic(sem ? 'bandeira' : 'info', 22)}</span>
      <div><h2 id="hHeroi">${sem ? 'Vamos montar o seu plano?' : 'Falta uma resposta'}</h2><p class="heroi-linha">${sem ? 'Seis perguntas rápidas e o Tino mostra quanto dá para gastar por dia.' : 'Quanto vai para as contas fixas? Com isso o Tino calcula quanto dá para gastar por dia.'}</p></div></div>
      <div class="heroi-acoes">${sem ? `<button type="button" class="btn btn-primario btn-largo" data-ir="plano">${ic('bandeira', 20)}Montar meu plano</button>` : `<button type="button" class="btn btn-primario btn-largo" data-acao="q-mudar" data-q="fixas">${ic('editar', 20)}Responder agora</button>`}<button type="button" class="btn btn-largo" data-acao="anotar">${ic('mais', 20)}Anotar gasto</button></div></section>`;
  }
  const [tit, icone, cor] = ESTADOS[P.estado], resta = Math.max(0, P.limiteHoje - P.gastoHoje), pag = diasAtePagamento(S.D);
  const linha = P.estado === 'acabou' ? `Passou ${M0(-P.pode)} do combinado em ${nomeMes(P.mes)}`
    : P.estado === 'passou' ? `Amanhã dá ${M0(P.porDia)} por dia`
    : `Ainda dá <strong class="m">${fmt0(resta)}</strong> hoje`;
  const sub = [RITMO[P.ritmo], pag != null ? (pag === 0 ? 'o pagamento cai hoje' : `${plural(pag, 'dia', 'dias')} pro pagamento`) : `${plural(P.restam - 1, 'dia', 'dias')} até o fim do mês`].filter(Boolean).join(' · ');
  const B = bolinhas(P.semana);
  return `<section class="card hoje-heroi h-${cor}" aria-labelledby="hHeroi">
    <div class="bolso heroi-bolso"><div class="heroi-status"><span class="status-bola s-${cor}">${ic(icone, 22)}</span><div><h2 id="hHeroi">${tit}</h2><p class="heroi-linha">${linha}</p><p class="heroi-sub">${sub}</p></div></div></div>
    <div class="semana"><div class="semana-cab"><h3>Últimos 7 dias</h3><span class="muted">${B.conta ? `${B.no} de ${B.conta} no limite` : 'começa hoje'}</span></div>${B.html}</div>
    ${anotar}</section>`;
}

/* ---------- o próximo passo ---------- */
function proximo(C) {
  const D = S.D; if (!D.guia) return null;
  const p = planoVivo(C), h = hojeISO(), mA = mesDe(h), n = nomeMes(mA), dia = D.plano.diaAporte;
  if (p.cara) return { ic: 'alerta', t: 'A dívida cara vem primeiro', x: 'Antes de guardar, pague a de juros mais altos. Em Guardar está quanto separar este mês.', b: ['Ver o mês', 'data-ir="guardar"'] };
  if (mesNoVermelho(p)) return { ic: 'aviso', t: 'Primeiro, equilibrar o mês', x: 'Os gastos passam o que você ganha. O Raio-X mostra a conta mais pesada.', b: ['Abrir o Raio-X', 'data-ir="raiox"'] };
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
  const dev = D.racha.filter(r => !r.pago && diasEntre(r.data, h) >= 2), pessoas = [...new Set(dev.map(r => r.pessoa))];
  if (dev.length) L.push({ ic: 'pessoas', t: pessoas.length === 1 ? `Cobrar ${esc(pessoas[0])}` : `Cobrar ${pessoas.length} pessoas`, x: `${M0(dev.reduce((t, r) => t + r.valor, 0))} do racha ainda não voltaram.`, a: 'data-ir="racha"' });
  if (dd >= 20 && mA.endsWith('-12') || (mA.endsWith('-01') && dd <= 10)) {
    const ano = mA.endsWith('-12') ? +mA.slice(0, 4) : +mA.slice(0, 4) - 1;
    if (D.vistos.retro !== String(ano) && retrospectiva(D, String(ano), h)) L.push({ ic: 'fogo', t: `Sua retrospectiva de ${ano} está pronta`, x: 'Para onde foi o dinheiro, o que você conquistou e mais.', a: `data-ir="retro" data-arg="${ano}"` });
    const prox = ano + 1;
    if (!D.metasAno || D.metasAno.ano < prox) L.push({ ic: 'bandeira', t: `Escolha suas metas de ${prox}`, x: 'O Tino sugere a partir do seu plano. Você escolhe.', a: 'data-ir="metasano"' });
  } else if (dd <= 5) {
    const ant = addMes(mA, -1);
    if (D.vistos.retroMes !== ant && retrospectiva(D, ant, h)) L.push({ ic: 'historico', t: `Como foi ${nomeMes(ant)}`, x: 'O resumo do mês em quatro telas.', a: `data-ir="retro" data-arg="${ant}"` });
  }
  const dia = new Date(h + 'T12:00').getDay();
  if ((dia === 0 || dia === 1) && D.vistos.semana !== h && D.lancamentos.some(l => diasEntre(l.data, h) <= 7)) L.push({ ic: 'tendencia', t: 'Sua semana em 10 segundos', x: 'Quanto foi, onde mais pesou e o que você guardou.', a: 'data-acao="ver-semana"' });
  D.desejos.filter(d => !d.comprado && d.guardado < d.alvo && d.guardado / d.alvo >= .9).slice(0, 1).forEach(d => L.push({ ic: 'coracao', t: `Falta pouco para ${esc(d.nome)}`, x: `Só ${M0(d.alvo - d.guardado)}.`, a: 'data-ir="guardar"' }));
  avisos(C).slice(0, 3).forEach(a => L.push({ ic: a.n === 'aviso' ? 'aviso' : a.n === 'alerta' ? 'alerta' : 'info', t: esc(a.t), x: esc(a.x), a: a.acao || (a.ir ? `data-ir="${a.ir}"` : '') }));
  try { listaSugestoes(C).slice(0, 1).forEach(s => L.push({ ic: s.ic, t: s.t, x: s.x, a: s.b[1] })); } catch (e) { /* sem sugestão */ }

  const vistos = new Set(); return L.filter(x => !vistos.has(x.t) && vistos.add(x.t));
}
const linhaLembrete = x => `<li><button type="button" class="lemb" ${x.a}><span class="lemb-ic">${ic(x.ic, 20)}</span><span class="lemb-txt"><strong>${x.t}</strong><small>${x.x}</small></span>${ic('seta', 18)}</button></li>`;

export function vHoje() {
  const D = S.D, C = minhaCarteira(), h = hojeISO(), P = poteDoDia(D, h), n = D.perfil.nome, d = new Date(h + 'T12:00');
  const quando = `${cap(SEMANA[d.getDay()])}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
  const pp = proximo(C), L = lembretes(C);
  return `${topo(saudacao() + (n ? `, ${esc(n)}` : ''), quando)}
  <div class="hoje entrar">
    ${heroi(P)}
    ${pp ? `<section class="card passo-hoje c-proximo ${pp.cls || ''}" aria-labelledby="hPasso"><span class="passo-ic">${ic(pp.ic, 22)}</span><div class="passo-txt"><h2 class="rotulo" id="hPasso">Próximo passo</h2><p class="passo-tit">${pp.t}</p><p class="muted">${pp.x}</p></div>${pp.b ? `<button type="button" class="btn" ${pp.b[1]}>${pp.b[0]}</button>` : ''}</section>` : ''}
    <section class="lembretes" aria-labelledby="hLemb"><h2 id="hLemb">Lembretes</h2>${L.length ? `<ul class="lemb-lista">${L.slice(0, 3).map(linhaLembrete).join('')}</ul>${L.length > 3 ? `<details class="mais"><summary>Ver mais ${plural(L.length - 3, 'lembrete', 'lembretes')}</summary><ul class="lemb-lista">${L.slice(3).map(linhaLembrete).join('')}</ul></details>` : ''}` : `<p class="tudo-ok">${ic('ok', 18)}Nada pendente. Bom dia para você!</p>`}</section>
    <button type="button" class="link link-hoje" data-ir="guardar">${ic('moeda', 18)}Ver o que você já guardou ${ic('seta', 16)}</button>
  </div>${avisoLegal()}`;
}
