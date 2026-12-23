/* Painel: cada cartão é independente. O usuário liga, desliga, ordena e muda o tamanho. */
import { ic, esc, fmt, fmt0, fmtP, fmtPp, fmtN, fmtC, sinal, nomeMes, cap, saudacao, plural, fmtData } from '../util.js';
import { S, classeDe, corDe, PAINEL_PADRAO } from '../estado.js';
import { resumoMes, sequencia, registroDe, mesParaFechar, entradasIniciais, linhaDoPlano, aporteDoMes, proventosDoMes, serieMensal, desvios, divisaoValida, valorDaMeta, aporteNecessario, mesesAte, hojeISO, mesDe, addMes, difMes, diasEntre } from '../calculos.js';
import { ctx, precoDe } from '../mercado.js';
import { rosca, sparkline, corTend, evolucao, anel } from '../graficos.js';
import { termo, topo, vazio, minhaCarteira, semMercado } from '../nucleo.js';
import { APRENDA } from '../aprenda.js';
import { planoVivo, classeReserva, usouReserva, conquistas } from '../guia.js';
import { esteMes, mesNoVermelho, meses } from './plano.js';
import { rotuloFechar } from './fechar.js';
import { mesAoVivo, comLimites } from '../gastos.js';
import { resumoVivo, avisosDeLimite } from './gastos.js';
import { faixaLembrete, textoLembrete } from './extrato.js';
import { cartaoContas } from './contas.js';
import { listaSugestoes, sugestoesHtml } from './sugestoes.js';
import { mostraRelatorio, relatorioHtml } from './relatorio.js';
import { nuncaInvestiu, mostraPrimeiros, cartaoPrimeiros } from './primeiros.js';

const btnNovo = `<button type="button" class="btn btn-primario" data-acao="novo-ativo">${ic('mais', 18)}Adicionar investimento</button>`;
export const diaNoMes = (mes, dia) => { const [a, m] = mes.split('-').map(Number), ult = new Date(a, m, 0).getDate(); return `${mes}-${String(Math.min(dia, ult)).padStart(2, '0')}`; };

/* barras "onde está x onde você quer". Usado aqui e na tela Aporte */
export function barrasAlvo(C) {
  const fora = S.D.classes.filter(c => c.alvo == null && C.classes[c.id] > 0).map(c => c.nome);
  return `<ul class="barras">${desvios(S.D.classes, C.classes).map(d => { const c = classeDe(d.classe); return `<li><div class="cab-b"><span>${esc(c.nome)}</span><span class="muted">tem ${fmtPp(d.atual)}, quer ${fmtPp(d.alvo)}</span></div><div class="trilho" role="img" aria-label="${esc(c.nome)}: está em ${fmtPp(d.atual)}, a sua meta é ${fmtPp(d.alvo)}"><div class="ench" style="width:${Math.min(100, d.atual)}%;background:${corDe(c)}"></div><span class="marca-lim" style="left:${d.alvo}%"></span></div></li>`; }).join('')}</ul><p class="muted pequeno nota">A bolinha marca a meta que você definiu.${fora.length ? ` A conta deixa de fora ${esc(fora.join(', '))}, que não tem fatia.` : ''}</p>`;
}
export function cartaoMeta(m, C, editar = false) {
  const tem = valorDaMeta(m, C), p = Math.min(1, tem / m.valor), mA = mesDe(hojeISO()), n = m.prazo ? difMes(mA, m.prazo) : null, P = S.D.plano;
  let sub;
  if (p >= 1) sub = '<span class="pos">Meta alcançada</span>';
  else if (n != null && n <= 0) sub = `O prazo era ${nomeMes(m.prazo)} de ${m.prazo.slice(0, 4)}. Faltam ${fmt0(m.valor - tem)}.`;
  else if (n != null) sub = `Para chegar em ${nomeMes(m.prazo)} de ${m.prazo.slice(0, 4)}: cerca de <strong class="m">${fmt0(aporteNecessario(m.valor, tem, n, P.rendimento))}</strong> por mês.`;
  else if (P.aporteMensal > 0 && (m.conta || 'tudo') === 'tudo') { const k = mesesAte(m.valor, tem, P.aporteMensal, P.rendimento); sub = k ? `No ritmo de ${fmt0(P.aporteMensal)} por mês, chega em ${nomeMes(addMes(mA, k))} de ${addMes(mA, k).slice(0, 4)}.` : `Faltam ${fmt0(m.valor - tem)}.`; }
  else sub = `Faltam <span class="m">${fmt0(m.valor - tem)}</span>.`;
  return `<div class="meta"><div class="topo-meta"><strong>${esc(m.nome)}</strong>${editar ? `<button type="button" class="icone-redondo" data-acao="editar-meta" data-id="${m.id}" aria-label="Editar ${esc(m.nome)}">${ic('editar', 16)}</button>` : `<span class="muted">${fmtPp(Math.floor(p * 1000) / 10)}</span>`}</div>
    <span><strong class="m">${fmt0(tem)}</strong> <span class="muted">de <span class="m">${fmt0(m.valor)}</span></span></span><div class="barrinha" role="img" aria-label="${fmtPp(Math.floor(p * 1000) / 10)} da meta"><span style="width:${p * 100}%"></span></div><small class="muted">${sub}</small></div>`;
}

/* ---------- avisos: fatos sobre os dados e as regras do próprio usuário ---------- */
export function avisos(C) {
  const A = [], D = S.D, P = D.plano, h = hojeISO(), mA = mesDe(h);
  if (P.diaAporte && D.ativos.length && h >= diaNoMes(mA, P.diaAporte) && aporteDoMes(D, mA) <= 0) A.push({ n: 'info', t: `Hora de guardar em ${nomeMes(mA)}`, x: `Você recebe no dia ${P.diaAporte} e ainda não registrou nada neste mês.`, ir: 'aporte', b: 'Dividir o valor' });
  D.meses.filter(m => m.pendente && m.mes < mA).slice(0, 2).forEach(m => A.push({ n: 'aviso', t: `Lance os gastos de ${nomeMes(m.mes)}`, x: 'O que você guardou já está salvo. Com os gastos, o mês fica fechado.', ir: 'fechar', b: 'Lançar agora' }));
  if (D.guia && !D.guia.gastos) A.push({ n: 'info', t: 'Falta saber para onde vai o seu dinheiro', x: 'Com os seus gastos, o plano usa os seus números em vez de uma estimativa.', acao: 'data-acao="q-mudar" data-q="gastos"', b: 'Achar os meus gastos' });
  const lem = textoLembrete(); if (lem && !D.painel.some(c => c.id === 'vivo' && c.on)) A.push({ n: 'info', t: lem.t, x: lem.x, acao: 'data-acao="extrato-guia"', b: 'Trazer o extrato' });   // com o cartão de gastos ligado, o lembrete fica nele
  avisosDeLimite(mesAoVivo(D, h)).slice(0, 2).forEach(v => A.push({ n: 'aviso', ir: 'gastos', b: 'Ver os gastos', ...(v.estado === 'passou' ? { t: `${v.c.nome}: passou do limite`, x: `Foram ${fmt0(v.gasto)} de ${fmt0(v.limite)} em ${nomeMes(mA)}.` } : { t: `${v.c.nome}: perto do limite`, x: `Já foram ${fmt0(v.gasto)} de ${fmt0(v.limite)}. Restam ${fmt0(v.limite - v.gasto)} até o fim do mês.` }) }));
  const ant = resumoMes(D, addMes(mA, -1));
  if (ant.sobra > 50 && !registroDe(D, mA)) A.push({ n: 'info', t: `${fmt0(ant.sobra)} ficaram na conta em ${nomeMes(addMes(mA, -1))}`, x: 'Se não for usar, esse dinheiro também pode ir para o plano.', ir: 'aporte', b: 'Dividir o valor' });
  if (divisaoValida(D.classes) && C.total > 0) {
    const l = desvios(D.classes, C.classes).filter(d => Math.abs(d.dif) > P.tolerancia + 1e-9).sort((a, b) => Math.abs(b.dif) - Math.abs(a.dif));
    l.slice(0, 2).forEach(d => A.push({ n: 'aviso', t: `${classeDe(d.classe).nome} está ${d.dif > 0 ? 'acima' : 'abaixo'} da sua meta`, x: `Está em ${fmtPp(d.atual)} e você definiu ${fmtPp(d.alvo)}.`, ir: 'aporte', b: 'Ver a divisão' }));
  }
  D.ativos.forEach(a => {
    const p = C.ativos[a.id];
    if (a.modo === 'tesouro' && p.qtd > 0) { const d = diasEntre(h, a.tesouro.vencimento); if (d <= 60) A.push({ n: 'aviso', t: d < 0 ? `${a.nome} já venceu` : `${a.nome} vence em ${plural(d, 'dia', 'dias')}`, x: `Vencimento em ${fmtData(a.tesouro.vencimento)}. Quando o dinheiro cair, registre o resgate.` }); }
    if (a.modo === 'cotas' && p.qtd > 0 && S.MERC && !S.MERC.pendente && !p.aoVivo && !D.exemplo) A.push({ n: 'aviso', t: `Sem cotação para ${a.codigo || a.nome}`, x: 'O Tino está usando o último preço que você registrou. Confira o código na Carteira.', ir: 'carteira', b: 'Abrir a Carteira' });
  });
  const velhos = D.ativos.filter(a => a.modo === 'valor' && C.ativos[a.id].valor > 0 && diasEntre(C.ativos[a.id].ultData, h) > 35);
  if (velhos.length) A.push({ n: 'info', t: velhos.length === 1 ? `Atualize o saldo de ${velhos[0].nome}` : `${velhos.length} saldos para atualizar`, x: 'Faz mais de um mês. Com o valor em dia, o ganho fica certo.', ir: 'carteira', b: 'Abrir a Carteira' });
  return A;
}
const ROT = { ok: 'Tudo certo', aviso: 'Atenção', alerta: 'Importante', info: 'Informação' };

/* ---------- cartões ---------- */
const cab = (id, titulo, acao = '') => `<div class="card-cab"><h2 id="h-${id}">${titulo}</h2>${acao}</div>`;
const link = (ir, txt) => `<button type="button" class="link" data-ir="${ir}">${txt} ${ic('seta', 16)}</button>`;
export const CARTOES = {
  patrimonio: { nome: 'Patrimônio', dica: 'total e evolução no tempo', classe: 'heroi-pat cartao-roxo', html(C) {
    const [r, c] = fmt(C.total).split(',');
    return `<span class="fenda" aria-hidden="true"></span><h2 id="h-patrimonio" class="rotulo">Patrimônio</h2><div class="valor-heroi"><span class="m">${r}<span class="centavos">,${c}</span></span></div>
      ${S.D.movimentos.length ? `<div class="deltas"><span class="delta">${ic('tendencia', 14)}<strong class="m">${sinal(C.ganho)}</strong> de ${C.ganho < -0.005 ? 'perda' : 'ganho'}</span><span class="delta"><strong class="m">${fmt0(C.custo)}</strong> aplicados hoje</span></div><div class="graf" id="grafEvo"></div><div class="legenda"><span><i style="border-color:var(--accent)"></i>${S.D.plano.aporteMensal > 0 ? 'Real' : 'Quanto vale'}</span><span><i class="trac" style="border-color:var(--plano)"></i>${S.D.plano.aporteMensal > 0 ? `Plano: ${fmt0(S.D.plano.aporteMensal)} por mês, ${fmtPp(S.D.plano.rendimento)} ao ano acima da inflação` : 'Quanto você colocou'}</span></div>`
      : `<p class="heroi-vazio">O gráfico começa quando você adicionar o primeiro investimento.</p><div><button type="button" class="btn btn-branco" data-acao="novo-ativo">${ic('mais', 18)}Adicionar investimento</button></div>`}`;
  } },
  divisao: { nome: 'Onde está o dinheiro', dica: 'a carteira por tipo', html: C => cab('divisao', 'Onde está o dinheiro', link('carteira', 'Carteira')) + (C.total > 0 ? rosca(S.D.classes.map(c => ({ k: c.id, nome: c.nome, valor: C.classes[c.id], cor: corDe(c) })), C.total) : vazio('carteira', 'Nada por aqui ainda', 'Cada investimento que você adicionar aparece aqui.')) },
  reserva: { nome: 'Reserva de emergência', dica: 'quanto falta para completar', html(C) {
    const r = classeReserva(), alvo = r?.primeiroAte;
    if (!(alvo > 0)) return cab('reserva', 'Reserva de emergência') + vazio('escudo', 'Quanto seria a sua reserva?', 'Responda algumas perguntas e o Tino calcula, junto com o plano.', '<button type="button" class="btn" data-ir="plano">Montar meu plano</button>');
    const tem = C.classes[r.id] || 0, p = tem / alvo, e = S.D.guia && planoVivo(C).etapas.find(x => x.id === 'reserva' || (x.id === 'umMes' && x.alvo >= alvo)), pc = fmtPp(Math.floor(Math.min(1, p) * 100)), ln = (t, v) => `<div class="linha"><span>${t}</span><strong>${v}</strong></div>`;
    return cab('reserva', 'Reserva de emergência') + anel(p, `<span class="p">${pc}</span><small>de <span class="m">${fmt0(alvo)}</span></small>`, `${pc} da reserva de ${fmt0(alvo)}`)
      + (p >= 1 ? `<p class="tudo-ok pos centro-txt">${ic('ok', 18)}Reserva completa</p>` : `<div class="anel-pe">${ln('Faltam', `<span class="m">${fmt0(alvo - tem)}</span>`)}${e?.n > 0 ? ln('Previsão', meses(e.n)) : ''}</div>`);
  } },
  gastos: { nome: 'Gastos do mês', dica: 'por categoria, do último mês fechado', html() {
    const D = S.D, m = D.meses.filter(x => Object.keys(x.gastos).length).at(-1), orc = m ? comLimites(D, m.mes) : [], lim = orc.reduce((t, c) => t + (c.limite || 0), 0);
    if (!m) return cab('gastos', 'Gastos do mês') + vazio('recibo', 'Para onde vai o dinheiro?', 'Ao fechar o mês, diga quanto gastou em cada categoria.', `<button type="button" class="btn" data-ir="fechar">${rotuloFechar()}</button>`);
    const t = resumoMes(D, m.mes).gastos, mx = Math.max(1, ...D.orcamento.map(c => m.gastos[c.id] || 0)), l = orc.map(c => ({ c, v: m.gastos[c.id] || 0 })), fora = t - l.reduce((x, y) => x + y.v, 0);
    return `<div class="card-cab"><div><h2 id="h-gastos">Gastos de ${nomeMes(m.mes)}</h2><p class="muted pequeno"><span class="m">${fmt0(t)}</span>${lim ? ` de um limite de <span class="m">${fmt0(lim)}</span>` : ' no total'}</p></div>${link('raiox', 'Raio-X')}</div>
      <ul class="barras b-gastos">${l.filter(x => x.v || x.c.limite).map(({ c, v }) => { const passou = c.limite && v > c.limite + .005; return `<li><div class="cab-b"><span>${esc(c.nome)}</span><span class="${passou ? 'neg' : 'muted'} m">${fmt0(v)}${c.limite ? ` / ${fmt0(c.limite)}` : ''}</span></div><div class="trilho" role="img" aria-label="${esc(c.nome)}: ${fmt0(v)}${c.limite ? ` de ${fmt0(c.limite)}${passou ? ', passou do limite' : ''}` : ''}"><div class="ench" style="width:${Math.min(100, v / (c.limite || mx) * 100)}%;background:${passou ? 'var(--negative)' : `var(--${c.cor})`}"></div></div></li>`; }).join('')}</ul>${fora > .5 ? `<p class="muted pequeno nota">Mais <span class="m">${fmt0(fora)}</span> em categorias que você tirou.</p>` : ''}`;
  } },
  passo: { nome: 'Próximo passo', dica: 'o que guardar neste mês', classe: 'cartao-lilas passo-card', html(C) {
    const mA = mesDe(hojeISO()), n = nomeMes(mA), fechado = registroDe(S.D, mA), tit = t => `<h2 id="h-passo" class="rotulo">Próximo passo</h2><p class="titulo-passo">${t}</p>`;
    const pe = (extra = '') => `<div class="rodape-passo"><button type="button" class="btn btn-primario" data-ir="fechar">${ic('fechar', 18)}${rotuloFechar()}</button>${extra}</div>`;
    if (!S.D.guia) return tit('Monte um plano a partir do que você ganha.') + `<p class="apoio">O Tino mostra quanto guardar por mês, em que ordem e em quanto tempo.</p><div class="rodape-passo"><button type="button" class="btn btn-primario" data-ir="plano">${ic('bandeira', 18)}Montar meu plano</button><button type="button" class="link" data-ir="fechar">${rotuloFechar()}</button></div>`;
    const p = planoVivo(C), falta = p.mes.falta.reserva + p.mes.falta.objetivo + p.mes.falta.longo, nota = usouReserva() && p.atual !== 'longo' ? `<p class="apoio">Você usou a reserva, e é para isso que ela existe. O plano já foi refeito para completar de novo.</p>` : '';
    const t = mesNoVermelho(p) ? `Em ${n}, o passo é <strong>equilibrar o mês</strong>.` : p.mes.pronto && !p.cara ? (fechado ? `Tudo certo em ${n}. <strong>Até o mês que vem!</strong>` : `O de ${n} já está guardado. <strong>Falta só fechar o mês.</strong>`) : p.cara ? `Em ${n}, <strong>a dívida vem primeiro</strong>.` : `Em ${n}, guarde <strong class="m">${fmt0(falta)}</strong> antes de gastar.`;
    return tit(t) + nota + esteMes(p) + pe(`<button type="button" class="link" data-ir="plano">Ver o plano ${ic('seta', 16)}</button>`);
  } },
  vivo: { nome: 'Gastos ao vivo', dica: 'quanto dá para gastar por dia', html() {
    const v = mesAoVivo(S.D, hojeISO()), r = resumoVivo(v), p = v.limite ? Math.min(100, v.gasto / v.limite * 100) : 0, L = avisosDeLimite(v).slice(0, 3);
    return `${cab('vivo', `Gastos de ${nomeMes(v.mes)}, ao vivo`, link('gastos', 'Meus gastos'))}${faixaLembrete()}<div class="vivo-grade"><div><span class="rotulo">${r.rot}</span><p class="vivo-num"><strong class="m numero ${r.passou ? 'neg' : ''}">${r.num}</strong> ${r.unid}</p></div>
      <div class="vivo-meio">${v.limite ? `<div class="cab-b"><span>Gastou <span class="m">${fmt0(v.gasto)}</span></span><span class="muted">de <span class="m">${fmt0(v.limite)}</span></span></div><div class="barrinha" role="img" aria-label="${fmtPp(Math.round(p))} do combinado"><span style="width:${p}%${v.gasto > v.limite ? ';background:var(--negative)' : ''}"></span></div>` : `<p class="muted">${r.frase}</p>`}${L.length ? `<p class="vivo-al">${L.map(x => `<span class="selo ${x.estado === 'passou' ? 'vermelho' : 'amarelo'}">${esc(x.c.nome)}${x.estado === 'passou' ? ': passou do limite' : ': perto do limite'}</span>`).join(' ')}</p>` : ''}</div>
      <button type="button" class="btn btn-primario" data-acao="anotar">${ic('mais', 18)}Anotar gasto</button></div>`;
  } },
  contas: { nome: 'Contas a vencer', dica: 'o que vence e quanto sobra até o salário', html: () => cartaoContas() },
  sugestoes: { nome: 'Sugestões do Tino', dica: 'até três ideias com os seus números', html: C => sugestoesHtml(listaSugestoes(C), mostraRelatorio() ? 2 : 3) },
  mes: { nome: 'Resumo do mês', dica: 'meta, parte da renda e sequência', html() {
    const D = S.D, mA = mesDe(hojeISO()), ult = D.meses.filter(m => !m.pendente).at(-1)?.mes || mA, r = resumoMes(D, ult), seq = sequencia(D, mA), pc = r.meta > 0 ? r.guardado / r.meta : 0, esc100 = Math.max(1, pc), renda = r.renda || D.guia?.renda || 0, tx = renda ? Math.max(0, r.guardado / renda * 100) : null;
    const seis = Array.from({ length: 6 }, (_, i) => addMes(mA, i - 5)).map(m => ({ m, r: resumoMes(D, m) })), tem = seis.filter(x => x.m < mA || x.r.ok), mxS = Math.max(1, ...seis.map(x => x.r.guardado));
    return cab('mes', cap(nomeMes(ult)) + (r.renda == null ? ' até agora' : ''), link('historico', 'Histórico')) + `<div class="mes-stats">
      <div class="stat"><span class="rotulo">Guardado</span><span class="v m">${fmt0(r.guardado)}</span><span class="sub">${r.meta > 0 ? `meta <span class="m">${fmt0(r.meta)}</span>${r.ok ? ', <span class="pos">batida</span>' : ''}` : 'sem meta definida'}</span>${r.meta > 0 ? `<div class="bala" role="img" aria-label="${fmtPp(pc * 100)} da meta"><span class="${r.ok ? 'ok' : ''}" style="width:${Math.max(0, pc / esc100 * 100)}%"></span><i class="${r.ok ? 'ok' : ''}" style="left:${Math.min(96, 100 / esc100)}%"></i></div>` : ''}</div>
      <div class="stat"><span class="rotulo">Do que ganhou</span><span class="v">${tx == null ? '—' : fmtPp(Math.round(tx))}</span><span class="sub">${renda ? `de <span class="m">${fmt0(renda)}</span>` : 'feche o mês para ver'}</span>${tx == null ? '' : `<div class="bala" aria-hidden="true"><span style="width:${Math.min(100, tx)}%"></span></div>`}</div>
      <div class="stat"><span class="rotulo">Sequência</span><span class="v">${seq} <small>${seq === 1 ? 'mês' : 'meses'}</small></span><span class="sub">${D.plano.aporteMensal > 0 ? 'seguidos na meta' : 'seguidos guardando'}</span><div class="pontos" role="img" aria-label="Últimos meses na meta: ${tem.filter(x => x.r.ok).length} de ${seis.length}">${seis.map(x => `<i class="${x.r.ok ? 'ok' : ''}" title="${cap(nomeMes(x.m))}"></i>`).join('')}</div></div></div>
      ${seis.some(x => x.r.guardado > 0) ? `<div class="seis"><p class="rotulo">Guardado nos últimos 6 meses</p><ul>${seis.map(x => `<li><span class="q m">${fmt0(x.r.guardado)}</span><span class="col"><i class="${x.r.ok ? 'ok' : ''}" style="height:${Math.max(2, x.r.guardado / mxS * 100)}%"></i></span><span class="r">${nomeMes(x.m).slice(0, 3)}</span></li>`).join('')}</ul></div>` : '<p class="muted pequeno seis">Aqui aparece quanto você guardou em cada mês.</p>'}`;
  } },
  conquistas: { nome: 'Conquistas', dica: 'o que você já alcançou', html(C) {
    const L = conquistas(C), ok = L.filter(x => x.ok), prox = L.find(x => !x.ok), m = x => `<div class="marco ${x.ok ? 'ok' : ''}"><span class="t">${ic(x.ok ? 'ok' : 'bandeira', 18)}${esc(x.t)}</span><small class="m">${x.sub}</small></div>`;
    return `<div class="card-cab"><h2 id="h-conquistas">Conquistas</h2><span class="selo roxo">${ok.length} de ${L.length}</span></div><div class="conq">${ok.slice(-3).map(m).join('')}${prox ? `<div class="marco proxima"><span class="t">${ic('bandeira', 18)}Próxima: ${esc(prox.t)}</span><small class="m">${prox.sub}</small></div>` : ''}</div>
      <details class="mais conq-todas"><summary>Ver todas (${L.length})</summary><div class="conq">${L.map(m).join('')}</div></details>`;
  } },
  alvos: { nome: 'Sua divisão', dica: 'onde está e onde você quer', html(C) {
    const ok = divisaoValida(S.D.classes);
    return cab('alvos', 'Sua divisão', `<button type="button" class="link" data-acao="abrir-divisao">${ic('editar', 16)}Mudar</button>`) + (ok ? barrasAlvo(C) : vazio('dividir', 'Você ainda não definiu a divisão', 'Diga quanto quer em cada tipo e o Tino mostra o que falta.', `<button type="button" class="btn" data-acao="abrir-divisao">Definir a divisão</button>`));
  } },
  metas: { nome: 'Metas', dica: 'progresso das suas metas', html: C => cab('metas', 'Metas', link('metas', 'Todas')) + (S.D.metas.length ? `<div class="metas">${S.D.metas.slice(0, 3).map(m => cartaoMeta(m, C)).join('')}</div>` : vazio('plano', 'Nenhuma meta ainda', 'Um valor, um nome e, se quiser, um prazo.', `<button type="button" class="btn" data-acao="nova-meta">${ic('mais', 18)}Criar uma meta</button>`)) },
  avisos: { nome: 'Avisos', dica: 'o que pede atenção, pelas suas regras', html(C) {
    const A = avisos(C);
    return cab('avisos', 'Avisos') + (A.length ? `<ul class="avisos">${A.slice(0, 5).map(a => `<li class="${a.n}">${ic(a.n)}<div><strong><span class="sr-only">${ROT[a.n]}: </span>${esc(a.t)}</strong><p>${esc(a.x)}</p>${a.b ? `<button type="button" class="link" ${a.acao || `data-ir="${a.ir}"`}>${a.b}</button>` : ''}</div></li>`).join('')}</ul>` : `<p class="muted tudo-ok">${ic('ok', 18)}Nada pedindo atenção agora.</p>`);
  } },
  mercado: { nome: 'Mercado', dica: 'Selic, inflação, dólar e bolsa', html() {
    const c = ctx(); if (!c) return cab('mercado', 'Mercado hoje') + semMercado();
    const it = (n, v, sub, sp = '') => `<div class="radar-item"><span class="rotulo">${n === 'Dólar' ? n : termo(n)}</span><span class="v">${v}</span><small>${sub}</small>${sp ? `<div class="spark">${sp}</div>` : ''}</div>`, X = S.MERC;
    const vd = c.ibov ? (c.ibov.preco / c.ibov.anterior - 1) * 100 : null;
    return cab('mercado', 'Mercado hoje', link('radar', 'Radar')) + `<div class="radar-faixa">${it('Selic', fmtP(c.selic), X.selic.anterior != null ? `antes, ${fmtP(X.selic.anterior)}` : 'ao ano')}${it('CDI', fmtP(c.cdi), 'ao ano')}${it('Inflação', fmtP(c.ipca12), 'em 12 meses', sparkline((X.ipcaMensal || []).map(p => p.valor), 'var(--k4)', 26))}${it('Juro real', fmtP(c.juroReal, 1), 'acima da inflação')}${it('Dólar', c.dolar ? fmt(c.dolar) : '—', c.dolar3m != null ? `${c.dolar3m >= 0 ? '+' : ''}${fmtP(c.dolar3m, 1)} em 3 meses` : '', sparkline(X.dolar?.historico, 'var(--k2)', 26))}${it('Ibovespa', c.ibov ? fmtC(c.ibov.preco).replace('R$ ', '') : '—', vd != null ? `<span class="${vd >= 0 ? 'delta-up' : 'delta-down'}">${vd >= 0 ? '+' : ''}${fmtP(vd)}</span> no dia` : '', sparkline(c.ibov?.historico, corTend(c.ibov?.historico), 26))}</div>`;
  } },
  ativos: { nome: 'Maiores investimentos', dica: 'os cinco com mais dinheiro', html(C) {
    const l = S.D.ativos.map(a => [a, C.ativos[a.id]]).filter(x => x[1].valor > 0).sort((a, b) => b[1].valor - a[1].valor).slice(0, 5);
    return cab('ativos', 'Maiores investimentos', link('carteira', 'Carteira')) + (l.length ? l.map(([a, p]) => `<div class="linha"><span><i class="bola" style="background:${corDe(classeDe(a.classe))}"></i>${esc(a.nome)}</span><strong class="m">${fmt(p.valor)}</strong></div>`).join('') : vazio('carteira', 'Sem investimentos ainda', 'Adicione o primeiro para ver a lista.', btnNovo));
  } },
  proventos: { nome: 'Dividendos e juros', dica: 'o que caiu nos últimos 12 meses', html() {
    const mA = mesDe(hojeISO()), l = Array.from({ length: 12 }, (_, i) => addMes(mA, i - 11)).map(m => ({ m, v: proventosDoMes(S.D, m) })), t = l.reduce((a, b) => a + b.v, 0), mx = Math.max(...l.map(x => x.v), 1);
    return cab('proventos', 'Dividendos e juros') + `<div class="mes-num"><strong class="m numero">${fmt(t)}</strong><span class="muted">em 12 meses</span></div>${t > 0 ? `<div class="colunas6" role="img" aria-label="Recebido por mês: ${l.map(x => `${nomeMes(x.m)} ${fmt(x.v)}`).join(', ')}">${l.map(x => `<div title="${cap(nomeMes(x.m))}: ${fmt(x.v)}"><span class="cx"><i style="height:${x.v / mx * 100}%"></i></span><small>${nomeMes(x.m).slice(0, 1).toUpperCase()}</small></div>`).join('')}</div>` : '<p class="muted pequeno nota">Registre em Movimentações quando cair um dividendo ou juros.</p>'}`;
  } },
  aprenda: { nome: 'Aprenda', dica: 'o próximo texto da trilha', html() {
    const p = APRENDA.artigos.find(a => !S.D.lidos.includes(a.id));
    return cab('aprenda', 'Aprenda', link('aprenda', 'Todos')) + (p ? `<p class="titulo-aprenda">${p.titulo}</p><p class="muted">${p.resumo}</p><button type="button" class="btn nota" data-acao="ler" data-id="${p.id}">${ic('aprenda', 18)}Ler agora</button>` : '<p class="muted">Você leu todos os textos.</p>');
  } },
};

/* o painel em três partes. Os cartões de cada parte aparecem na ordem que a pessoa escolheu */
export const ZONAS = [
  ['agora', 'Sugestões do Tino', 'Com os seus números, para você decidir.', ['sugestoes']],
  ['cofre', 'Seu cofrinho', 'Quanto você já juntou e onde está.', ['patrimonio', 'reserva', 'divisao', 'metas', 'gastos', 'alvos', 'ativos']],
  ['mes', 'Este mês', 'O que fazer agora e como foi o último mês.', ['passo', 'mes', 'contas', 'vivo']],
  ['explorar', 'Para explorar', 'Recados, o mercado e o que você já conquistou.', ['avisos', 'aprenda', 'mercado', 'conquistas', 'proventos']],
];
/* quem nunca investiu vê só o essencial; o resto aparece com o primeiro registro */
const COMECANDO = ['patrimonio', 'reserva', 'passo', 'vivo', 'aprenda'];
export const zonaDe = id => ZONAS.find(z => z[3].includes(id))[0];
const FASES = { divida: 'saindo da dívida', sobra: 'achando uma sobra', umMes: 'juntando o primeiro mês de gastos', reserva: 'montando a reserva', objetivo: 'juntando para o objetivo', longo: 'reserva completa, de olho no longo prazo' };
/* com o relatório no topo e nada guardado, o "R$ 0,00" não ajuda: a reserva vai para "Este mês", ao lado do próximo passo */
const zonasDoComeco = () => ZONAS.map(([z, t, sub, ids]) => [z, t, sub, z === 'cofre' ? ids.filter(i => i !== 'reserva') : z === 'mes' ? ['passo', 'reserva', ...ids.slice(1)] : ids]);
export function vPainel() {
  const C = minhaCarteira(), n = S.D.perfil.nome, rel = mostraRelatorio(), novo = nuncaInvestiu() && PAINEL_PADRAO.every((c, i) => { const x = S.D.painel[i]; return x.id === c.id && x.on === c.on && x.tam === c.tam; }), on = S.D.painel.filter(c => c.on && (c.id !== 'sugestoes' || listaSugestoes(C).length) && (!novo || c.id === 'sugestoes' || (c.id === 'contas' && S.D.contas.length) || (COMECANDO.includes(c.id) && !(rel && c.id === 'patrimonio' && !(C.total > 0))) || (c.id === 'metas' && S.D.metas.length) || (c.id === 'avisos' && avisos(C).length) || (c.id === 'gastos' && S.D.meses.length))), dia = cap(new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }));
  const junta = novo && rel && !(C.total > 0), zonas = junta ? zonasDoComeco() : ZONAS, ordem = (l, ids) => junta ? l.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)) : l;
  /* no começo há poucos cartões: cada linha fecha inteira, senão um cartão sobe para a parte de cima */
  const largura = (c, l) => l.length === 1 || c.id === 'metas' || c.id === 'gastos' ? 12 : c.id === 'passo' ? (junta && l.some(x => x.id === 'reserva') ? 8 : 12) : c.tam;
  return `${topo(saudacao() + (n ? `, ${esc(n)}` : ''), dia + (S.D.guia ? ` · ${FASES[planoVivo(C).atual]}` : ''), `<button type="button" class="btn btn-icone" data-acao="abrir-painel" aria-label="Personalizar o painel" title="Personalizar o painel">${ic('ajustes')}</button>`)}
  ${on.length ? `<div class="bento livre entrar">${rel ? `<div class="zona"><h2>O seu relatório</h2><p>Feito com as suas respostas.</p></div>${relatorioHtml(C)}` : ''}${mostraPrimeiros() && !(rel && mesNoVermelho(planoVivo(C))) ? `<div class="zona"><h2>Comece por aqui</h2><p>Do zero, um passo de cada vez.</p></div>${cartaoPrimeiros()}` : ''}${zonas.map(([z, t, sub, ids]) => { const l = ordem(on.filter(c => ids.includes(c.id)), ids); return l.length ? `<div class="zona"><h2>${t}</h2><p>${sub}</p></div>${l.map(c => `<section class="card b-${novo ? largura(c, l) : c.tam} c-${c.id} ${CARTOES[c.id].classe || ''}" aria-labelledby="h-${c.id}">${CARTOES[c.id].html(C)}</section>`).join('')}` : ''; }).join('')}</div>${novo ? `<p class="muted pequeno nota">${rel ? 'Quando você registrar o primeiro valor, o seu patrimônio vem para o topo e aparecem outros cartões, como gastos, conquistas e divisão. O relatório continua em Meu plano e no Raio-X.' : 'Outros cartões, como gastos, conquistas e divisão, aparecem quando você registrar o primeiro valor.'}</p>` : ''}` : vazio('painel', 'Seu painel está vazio', 'Escolha os cartões que quer ver aqui.', `<button type="button" class="btn btn-primario" data-acao="abrir-painel">Escolher cartões</button>`)}
  `;
}
export function depoisPainel(animar) {
  const g = document.getElementById('grafEvo'); if (!g) return;
  const s = serieMensal(S.D, precoDe), ini = entradasIniciais(S.D)[s[0].mes] || 0, n = s.length;
  evolucao(g, [{ mes: addMes(s[0].mes, -1), inicio: true, total: ini, aplicado: ini }, ...s], animar, linhaDoPlano(S.D, Math.max(6, n + Math.min(12, Math.max(3, Math.ceil(n / 2))))));
}
