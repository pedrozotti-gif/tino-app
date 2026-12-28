/* O plano: uma pergunta por vez. As mesmas perguntas servem ao primeiro acesso (comeco.js), à tela "Meu plano"
   de quem pulou o começo e ao botão "Mudar" de cada resposta (num diálogo). */
import { $, ic, esc, campo, mostrarErros, parseValor, valorInput, fmt, fmt0, fmtP, fmtData, plural, nomeMes, toast } from '../util.js';
import { S, comPessoas } from '../estado.js';
import { hojeISO, mesDe, addMes } from '../calculos.js';
import { montarPlano, respostas, REGRAS, sugestaoGuardar } from '../plano.js';
import { ctx } from '../mercado.js';
import { CONFIG } from '../config.js';
import { ordemDePagar } from '../dividas.js';
import { ABAS_PLANO } from './dividas.js';
import { abas, termo, topo, minhaCarteira, abrirDialogo, mudou } from '../nucleo.js';
import { respostasVivas, gravarGuia, classeReserva } from '../guia.js';
import { itensDe, rendaDoExtrato, mediaMensal, NOME_EXTRA } from '../gastos.js';
import * as G from './gastosplano.js';
import { guiaBancos, ACEITA } from './extrato.js';
import { lerArquivo, lerEscolhas, fecharRevisao, revisaoHtml, mexeuRevisao, seloLocal } from './importacao.js';
import { poteHtml, pintarPote, esvaziarPote } from './pote.js';
import { NIVEIS } from '../ondeguardar.js';

const mesAno = m => `${nomeMes(m)} de ${m.slice(0, 4)}`;
export const meses = n => n < 24 ? plural(n, 'mês', 'meses') : `${Math.floor(n / 12)} anos${n % 12 ? ` e ${plural(n % 12, 'mês', 'meses')}` : ''}`;
const NOMES = { leve: 'Leve', medio: 'Médio', forte: 'Forte' };

/* ---------- textos de cada etapa, usados aqui e no painel ---------- */
function prazoDa(p, e) {
  if (e.feita || !e.alvo) return '';
  if (p.cara) return p.valor > 0 && e.n > 0 ? `Leva cerca de ${meses(e.n)} depois que a dívida acabar.` : 'Começa depois que a dívida acabar.';
  if (!(p.valor > 0)) return 'Começa quando sobrar algum dinheiro no mês.';
  if (e.n == null) return 'Neste ritmo demora demais. Tente um valor maior.';
  return `Fica pronto em ${mesAno(e.quando)}, guardando ${fmt0(p.valor)} por mês.`;
}
export function etapaHtml(p, e) {
  const o = p.p.objetivo, prazo = prazoDa(p, e), junto = o && !p.etapas.find(x => x.id === 'objetivo').feita;
  switch (e.id) {
    case 'divida': return { t: 'Acabar com a dívida cara', ler: 'dividas', x: `Cartão e cheque especial cobram muito mais do que a reserva rende. ${p.valor > 0 ? `Por mês, ${fmt0(p.divisao.divida)} vão para a dívida${p.divisao.reserva > 0 ? ` e ${fmt0(p.divisao.reserva)} para um colchão de até ${fmt0(REGRAS.colchao)}, para um imprevisto não virar dívida nova` : ''}.` : 'O primeiro passo é parar de usar esse crédito e renegociar para uma parcela que caiba no mês.'}` };
    case 'sobra': return { t: 'Achar uma sobra no mês', ler: 'contas', x: p.falta > 0 && !(p.valor > 0) ? `Hoje os gastos passam o que você ganha em ${fmt0(p.falta)} por mês. Antes de guardar, feche essa diferença: comece pela conta mais pesada.` : `${p.soEssencial ? 'Tudo o que você gasta é essencial, e isso é comum.' : 'Hoje não sobra quase nada, e isso é comum.'} Comece com ${fmt0(p.valor)} por mês, só para criar o hábito, enquanto ${p.soEssencial ? 'tenta baixar o preço das contas' : 'procura gastos que dá para reduzir'}.` };
    case 'umMes': return { t: `Guardar 1 mês de gastos: ${fmt0(e.alvo)}`, ler: 'reserva', x: `A primeira meta, para um imprevisto não virar dívida. ${prazo}` };
    case 'reserva': return { t: `Completar a reserva: ${fmt0(e.alvo)}`, ler: 'reserva', x: `${p.poucoGasto ? 'Como você gasta pouco, a conta usa 30% do que você ganha como gasto do mês. ' : ''}${junto && !p.cara ? 'Metade vai para a reserva e metade para o seu objetivo. ' : ''}${prazo}` };
    case 'objetivo': {
      const v = e.feita || !o.prazo || p.cara ? '' : e.noPrazo ? ` Dá tempo: você queria para ${mesAno(o.prazo)}.` : e.precisa ? ` Você queria para ${mesAno(o.prazo)}. Para dar tempo, seriam ${fmt0(e.precisa)} por mês.` : ' O prazo que você colocou já passou.';
      return { t: `${esc(o.nome)}: ${fmt0(o.valor)}`, ler: 'selic', x: prazo + v };
    }
    default: return { t: 'Pensar no longo prazo', ler: 'juros', x: p.valor > 0 ? `Com a reserva pronta, o dinheiro pode crescer. Como exemplo, ${fmt0(p.valor)} por mês durante 10 anos viram cerca de ${fmt0(e.em10)} em dinheiro de hoje, supondo 4% ao ano acima da inflação. Aqui o Tino explica os tipos de investimento e você escolhe.` : 'Com a reserva pronta, o Tino explica os tipos de investimento e você escolhe.' };
  }
}
export function listaEtapas(p, comLer = true) {
  return `<ol class="etapas-plano">${p.etapas.map((e, i) => {
    const t = etapaHtml(p, e), agora = e.id === p.atual;
    return `<li class="${e.feita ? 'feita' : agora ? 'agora' : ''}" ${agora ? 'aria-current="step"' : ''}><span class="c-n" aria-hidden="true">${e.feita ? ic('ok', 18) : i + 1}</span><div><strong>${t.t}</strong> ${e.feita ? '<span class="selo verde">Pronto</span>' : agora ? '<span class="selo roxo">Você está aqui</span>' : ''}<p>${e.feita ? 'Essa parte já está feita.' : t.x}</p>${comLer && agora && e.id === 'divida' ? `<button type="button" class="link" data-ir="dividas">${S.D.dividas.length ? 'Ver a ordem e a data' : 'Ver qual pagar primeiro'} ${ic('seta', 16)}</button>` : ''}${comLer && agora ? `<button type="button" class="link" data-acao="ler" data-id="${t.ler}">${ic('aprenda', 16)}Entender melhor</button>` : ''}</div></li>`;
  }).join('')}</ol>`;
}
const comTermos = s => s.replace('Selic', termo('Selic')).replace('FGC', termo('FGC')).replace('CDI', termo('CDI'));
export function ondeGuardar(comLer = true) {
  const c = ctx();
  return `<ul class="onde">${CONFIG.ondeGuardar.map(([n, d, id]) => `<li><span class="vazio-ic">${ic(id === 'selic' ? 'escudo' : 'banco', 20)}</span><div><strong>${termo(n === 'Tesouro Selic' ? 'Tesouro Selic' : 'CDB', n)}</strong><p>${comTermos(d)}.</p>${comLer ? `<button type="button" class="link" data-acao="ler" data-id="${id}">Como funciona</button>` : ''}</div></li>`).join('')}</ul>
    <p class="muted pequeno">${c ? `A Selic está em ${fmtP(c.selic)} ao ano. ` : ''}São exemplos simples para dinheiro que você pode precisar a qualquer hora, iguais para todo mundo.</p>${comLer ? `<button type="button" class="link" data-ir="onde" data-arg="seguro:diaria">${ic('escudo', 16)}Ver o que existe em cada nível</button>` : ''}`;
}

/* ---------- respostas em edição ---------- */
let R = null, i = 0, feitas = new Set();   // i = pergunta do fluxo
/* quem traz o extrato passa por uma tela a mais, e as seguintes já vêm preenchidas */
/* o começo é curto: quem traz o extrato já tem os gastos; quem responde à mão diz só o total das contas fixas. O resto (gastos por categoria, guardado, objetivo) fica para depois */
const fluxo = () => ['nome', 'inicio', ...(R?.caminho === 'extrato' ? ['extrato', 'renda', 'tipo', 'gastos'] : ['renda', 'tipo', 'fixas']), 'divida', 'risco'], fim = () => fluxo().length;
function vivas() {
  const cats = S.D.orcamento.map(c => ({ ...c }));
  if (S.D.guia) return { ...respostasVivas(), gastos: S.D.guia.gastos && { ...S.D.guia.gastos }, novos: { ...S.D.guia.novos }, cats, alvoReserva: null, dia: S.D.plano.diaAporte, nome: S.D.perfil.nome };
  const C = minhaCarteira(), c = classeReserva();
  return { ...respostas({ temReserva: c ? C.classes[c.id] || 0 : 0 }), gastos: null, falta: null, novos: {}, cats, caminho: null, rev: null, vista: null, pg: 0, tudo: false, dia: S.D.plano.diaAporte, nome: S.D.perfil.nome, ritmo: null };
}
export const largarPlano = () => { R = null; i = 0; feitas.clear(); esvaziarPote(); };
/* depois que há registros, o saldo vem da carteira e não se digita aqui */
const guardadoFixo = () => { const c = classeReserva(); return !!c && S.D.movimentos.some(m => S.D.ativos.some(a => a.id === m.ativo && a.classe === c.id)); };
const plano = () => montarPlano({ ...R, itens: itensDe(R, R.cats) }, mesDe(hojeISO()));

/* ---------- as perguntas ----------
   t título, s explicação, ops (cartões: [valor, nome, detalhe, ícone]) ou campos(), atalhos: [valor, texto], ler(valor do atalho) */
const largarExtrato = () => { if (R.rev) R.gastos = null; R.rev = R.vista = null; R.lancamentos = []; R.guardados = []; R.regras = {}; R.extras = []; R.caixinha = null; };
const num = (id, erros, { vazio = 'Coloque um valor, mesmo que aproximado.', zero = false } = {}) => {
  const s = $('#' + id).value.trim(), v = parseValor(s);
  if (!s || (!v && !zero && v === 0)) erros[id] = vazio; else if (isNaN(v) || v < 0) erros[id] = 'Use só números.'; else if (v > 1e8) erros[id] = 'Confira o valor.';
  return v;
};
const grande = c => c.replace('class="moeda"', 'class="moeda grande"');
const PERGUNTAS = {
  nome: { t: () => 'Como quer ser chamado?', s: () => 'Pode ser um apelido.', campos: () => campo({ id: 'q-nome', rotulo: 'Nome ou apelido', valor: R.nome, attrs: 'maxlength="40"' }), atalhos: () => [['', 'Prefiro não dizer']],
    ler: (v, e) => { const n = v == null ? $('#q-nome').value.trim() : ''; if (v == null && !n) e['q-nome'] = 'Escreva um nome ou toque em "Prefiro não dizer".'; R.nome = n; } },
  inicio: { t: () => `${R.nome ? `${esc(R.nome)}, como` : 'Como'} quer começar?`, s: () => 'Primeiro o Tino descobre pra onde vai o seu dinheiro. Depois mostra quanto dá pra guardar.',
    ops: [['extrato', 'Com o extrato do banco', 'o Tino lê o arquivo e preenche quase tudo', 'subir', 'Mais fácil'], ['mao', 'Respondendo do meu jeito', 'valores aproximados, uma parte por vez', 'editar']], rodape: seloLocal, atual: () => R.caminho, ler: v => { R.caminho = v; if (v === 'mao') largarExtrato(); } },
  extrato: { t: () => R.rev ? (R.rev.novos.length ? `Achei ${plural(R.rev.novos.length, 'gasto', 'gastos')}` : 'Extrato lido') : 'Traga o extrato', s: () => R.rev ? `De ${fmtData(R.rev.de)} a ${fmtData(R.rev.ate)}. Confira e siga em frente.` : 'Escolha o seu banco para ver onde baixar. O ideal são os últimos 3 meses.', largo: true, semBotao: () => !R.rev,
    campos: () => R.rev ? `${revisaoHtml(R.rev, R.cats)}<label class="btn arq imp-mais">${ic('mais', 18)}Trazer outro arquivo, como o do cartão<input type="file" id="g-extrato" ${ACEITA}></label>` : `${guiaBancos()}<label class="solta">${ic('subir', 26)}<strong>Já baixei, abrir o arquivo</strong><small>OFX, CSV, Excel ou PDF</small><input type="file" id="g-extrato" ${ACEITA}></label>${seloLocal()}`,
    atalhos: () => [['mao', R.rev ? 'Descartar e responder do meu jeito' : 'Responder sem o extrato']],
    ler: v => { if (v === 'mao') { R.caminho = 'mao'; largarExtrato(); return; } G.usarRevisao(R, lerEscolhas(R.rev), false); R.vista = rendaDoExtrato(R.rev.recebidos); if (R.vista && !feitas.has('renda')) R.renda = R.vista.valor; } },
  renda: { t: () => 'Quanto dinheiro entra por mês?', s: () => R.vista ? `No extrato caíram <strong class="m">${fmt0(R.vista.valor)}</strong> por mês, ${R.vista.varios ? 'a maior parte ' : ''}de ${esc(R.vista.de)}.${R.vista.extras ? ` Fora isso, entraram <strong class="m">${fmt0(R.vista.extras.total)}</strong> de extra (${R.vista.extras.tipos.map(t => NOME_EXTRA[t].toLowerCase()).join(', ')}), que contam só no mês em que caíram.` : ''} Se não for isso, corrija.` : 'Estágio, salário, mesada, freela: tudo o que cai pra você, somado. Se muda todo mês, coloque um mês fraco.', campos: () => grande(campo({ id: 'q-renda', rotulo: 'Por mês', tipo: 'dinheiro', valor: valorInput(R.renda), ph: '0', attrs: 'maxlength="14"' })),
    ler: (v, e) => { const x = num('q-renda', e); if (!e['q-renda']) { R.renda = x; if (R.sobra > x) { R.sobra = null; return 'A sobra voltou a ser estimada, porque era maior do que o ganho.'; } } } },
  tipo: { t: () => 'Esse valor é igual todo mês?', s: () => 'Quem ganha diferente todo mês precisa de uma reserva maior.', ops: [['fixa', 'É igual todo mês', 'estágio, salário, mesada', 'fechar'], ['varia', 'Muda de mês pra mês', 'freela, bico, comissão', 'tendencia']], atual: () => R.tipo, ler: v => { R.tipo = v; } },
  gastos: { t: () => R.tudo ? 'Para onde vai o seu dinheiro?' : G.PAGS[R.pg].t, s: () => R.tudo ? 'Coloque quanto gasta por mês em cada coisa. Um valor aproximado já serve.' : R.rev && R.pg === G.ULTIMA ? 'É a média por mês do seu extrato. Mude o que quiser.' : G.PAGS[R.pg].s, campos: () => G.camposGastos(R), atalhos: () => R.tudo || !R.pg || (R.pg === G.ULTIMA && !Object.keys(R.gastos || {}).length) ? [['estimar', 'Não sei agora, estime por mim']] : [], largo: true,
    ler: (v, e) => { if (v != null) { G.semResposta(R); return; } G.responderGastos(R, e); } },
  fixas: { t: () => 'Quanto você paga todo mês, sem falta?', s: () => 'Celular, assinaturas, ajuda em casa, aluguel ou república, parcelas: o que sai todo mês, somado. Um valor aproximado já serve.', campos: () => grande(campo({ id: 'q-fixas', rotulo: 'Por mês', tipo: 'dinheiro', valor: valorInput(R.fixas ?? null), ph: '0', attrs: 'maxlength="14"' })), atalhos: () => [['0', 'Não pago nada fixo']],
    ler: (v, e) => { const x = v != null ? 0 : num('q-fixas', e, { zero: true, vazio: 'Coloque um valor aproximado ou toque em "Não pago nada fixo".' }); if (e['q-fixas']) return; if (R.renda > 0 && x >= R.renda) { e['q-fixas'] = 'Isso passa o que entra por mês. Confere o valor?'; return; } R.fixas = x; } },
  divida: { t: () => 'Você tem alguma dívida?', s: () => 'Só para montar o plano na ordem certa. A maioria das parcelas não atrapalha.', ops: [['nao', 'Não tenho', '', 'ok'], ['emdia', 'Só parcelas em dia', 'celular parcelado, compra no cartão', 'recibo'], ['cara', 'Tenho dívida cara ou atrasada', 'rotativo do cartão, cheque especial, conta atrasada', 'alerta']], atual: () => R.divida, ler: v => { R.divida = v; } },
  risco: { t: () => 'Quando pensa em guardar pra longe, o que combina com você?', s: () => 'Pra reserva o Tino sempre mostra o mais seguro. Isto vale pro dinheiro que pode esperar anos. Dá pra mudar quando quiser.',
    ops: [['seguro', 'Não quero ver o dinheiro cair', 'rende menos, mas dorme tranquilo', 'escudo'], ['medio', 'Aceito oscilar um pouco pra render mais', 'sobe e desce no caminho, levando até o prazo', 'tendencia'], ['arriscado', 'Topo sobe e desce pra tentar ganhar mais', 'pode ganhar mais, e pode perder', 'fogo']],
    atalhos: () => [['', 'Ainda não sei']], atual: () => R.risco || '', ler: v => { R.risco = v || null; } },
  guardado: { t: () => 'Já tem algum dinheiro guardado?', s: () => 'Só o que dá para usar numa emergência. Ações, fundos e títulos você adiciona depois, na Carteira.', campos: () => grande(campo({ id: 'q-guardado', rotulo: 'Guardado hoje', tipo: 'dinheiro', valor: valorInput(R.temReserva || null), ph: '0', attrs: 'maxlength="14"' })), atalhos: () => [['0', 'Ainda não']],
    ler: (v, e) => { const x = v != null ? 0 : num('q-guardado', e, { zero: true, vazio: 'Coloque um valor ou toque em "Ainda não".' }); if (!e['q-guardado']) R.temReserva = x; } },
  objetivo: { t: () => 'Quer juntar para alguma coisa?', s: () => 'Uma viagem, um curso, um carro. O plano divide o dinheiro entre isso e a sua reserva.', campos: () => { const o = R.objetivo; return `${campo({ id: 'q-obj', rotulo: 'O que é', valor: o?.nome, ph: 'Ex.: Viagem', attrs: 'maxlength="40"' })}<div class="campos c2">${campo({ id: 'q-custa', rotulo: 'Quanto custa', tipo: 'dinheiro', valor: valorInput(o?.valor), ph: '0' })}${campo({ id: 'q-prazo', rotulo: 'Para quando', tipo: 'month', valor: o?.prazo || '', dica: 'opcional', attrs: `min="${addMes(mesDe(hojeISO()), 1)}"` })}</div>`; }, atalhos: () => [['', R.objetivo ? 'Tirar o objetivo' : 'Por enquanto não']],
    ler: (v, e) => {
      if (v != null) { R.objetivo = null; return; }
      const nome = $('#q-obj').value.trim(), prazo = $('#q-prazo').value || null, valor = num('q-custa', e, { vazio: 'Quanto custa, mesmo que aproximado.' });
      if (!nome) e['q-obj'] = 'Dê um nome para o objetivo.';
      if (prazo && !/^\d{4}-(0[1-9]|1[0-2])$/.test(prazo)) e['q-prazo'] = 'Escolha um mês e um ano.';
      if (!Object.keys(e).length) R.objetivo = { nome, valor, prazo };
    } },
  /* só em "Meu plano" */
  valor: { t: () => 'Quanto quer guardar por mês?', s: () => { const x = sugestaoGuardar(S.D); return x?.valor ? `Pelos seus gastos de verdade, dá para guardar uns ${fmt0(x.valor)} por mês sem apertar. O plano se refaz com o valor que você puser.` : 'O plano se refaz com esse valor.'; }, campos: () => grande(campo({ id: 'q-valor', rotulo: 'Por mês', tipo: 'dinheiro', valor: valorInput(R.valor || plano().valor || null), ph: '0' })), atalhos: () => R.valor ? [['', 'Voltar para o ritmo sugerido']] : [],
    ler: (v, e) => { const x = v != null ? null : num('q-valor', e); if (!e['q-valor']) R.valor = x; } },
  meses: { t: () => 'De que tamanho quer a reserva?', s: () => 'Em meses de gastos. Mais meses, mais tranquilidade e mais tempo para completar.', ops: [['', 'O Tino escolhe', '3 meses com renda fixa, 6 se varia', 'escudo'], ['3', '3 meses', '', ''], ['6', '6 meses', '', ''], ['9', '9 meses', '', ''], ['12', '12 meses', '', '']], atual: () => String(R.meses || ''), ler: v => { R.meses = +v || null; } },
  dia: { t: () => 'Em que dia você recebe?', s: () => 'O painel lembra de guardar nesse dia, antes de gastar.', campos: () => campo({ id: 'q-dia', rotulo: 'Dia do mês', tipo: 'numero', valor: R.dia ?? '', pre: 'dia' }), atalhos: () => [['', 'Não tenho um dia certo']],
    ler: (v, e) => { if (v != null) { R.dia = null; return; } const d = parseValor($('#q-dia').value); if (!(Number.isInteger(d) && d >= 1 && d <= 31)) e['q-dia'] = 'Um dia de 1 a 31.'; else R.dia = d; } },
};
/* o formulário de uma pergunta. Com opções, o toque já responde */
function perguntaForm(id, botao) {
  const q = PERGUNTAS[id], at = q.atalhos?.() || [];
  return `<form class="q-form" data-form="pergunta" data-q="${id}" novalidate>${q.ops ? `<div class="q-ops">${q.ops.map(([v, n, d, ico, selo]) => `<button type="button" class="q-op" data-acao="q-resp" data-q="${id}" data-v="${v}" aria-pressed="${q.atual() === v && (feitas.has(id) || !!S.D.guia)}">${ico ? `<span class="vazio-ic">${ic(ico, 20)}</span>` : ''}<span><strong>${n}${selo ? ` <span class="selo verde">${selo}</span>` : ''}</strong>${d ? `<small>${d}</small>` : ''}</span>${ic('seta', 18)}</button>`).join('')}</div>${q.rodape?.() || ''}`
    : `${q.campos()}${q.semBotao?.() ? '' : `<button type="submit" class="btn btn-primario q-ok">${botao} ${ic('seta', 18)}</button>`}`}${at.length ? `<div class="q-atalhos">${at.map(([v, n]) => `<button type="button" class="btn btn-ghost" data-acao="q-resp" data-q="${id}" data-v="${v}">${n}</button>`).join('')}</div>` : ''}</form>`;
}
/* lê a resposta. v = valor do atalho ou cartão; sem ele, lê os campos. Devolve true se valeu */
function responder(id, v) {
  const erros = {}, msg = PERGUNTAS[id].ler(v, erros);
  if (mostrarErros($('.q-form'), erros)) return false;
  feitas.add(id); if (msg) toast(msg); return true;
}

/* ---------- fluxo: uma pergunta por tela. Depois da última, o app salva o plano e a pessoa entra direto no Tino ---------- */
export const iniciarFluxo = () => { R = vivas(); i = R.nome ? 1 : 0; if (i) feitas.add('nome'); return passoFluxo(); };
export const emFluxo = () => !!R && !S.D.guia;
export const fluxoNoFim = () => i >= fim();
export const passoFluxo = () => ({ i, pg: R?.pg || 0 });
/* devolve false se a resposta tem erro */
export function avancar(id, v) {
  const depois = fluxo()[i + 1]; if (!R || !responder(id, v)) return false;
  if (id === 'gastos' && v == null && R.pg < G.ULTIMA) { feitas.delete(id); R.pg++; return true; }
  const j = fluxo().indexOf(id === 'inicio' ? (R.caminho === 'extrato' ? 'extrato' : 'renda') : depois); i = j < 0 ? fim() : j; if (fluxo()[i] === 'gastos') R.pg = R.rev ? G.ULTIMA : 0; return true;
}
/* nunca pula uma pergunta que ainda não foi respondida */
export function irFluxo(p) { if (!R) return false; const falta = fluxo().findIndex(q => !feitas.has(q)); i = Math.max(0, Math.min(falta < 0 ? fim() - 1 : falta, p.i)); R.pg = Math.min(G.ULTIMA, p.pg || 0); return true; }
/* um passo para trás, quando não há histórico do navegador (tela "Meu plano") */
export const passoAtras = () => { const g = fluxo()[i] === 'gastos'; return g && R.pg > 0 && !R.rev ? { i, pg: R.pg - 1 } : { i: i - 1, pg: fluxo()[i - 1] === 'gastos' ? G.ULTIMA : 0 }; };
/* o que o pote mostra. Com o extrato aberto, ele já se enche, antes de virar resposta */
const noPote = () => R?.rev && fluxo()[i] === 'extrato' ? { ...R, falta: null, renda: rendaDoExtrato(R.rev.recebidos)?.valor || R.renda, gastos: (f => mediaMensal(f.lancamentos, f.extras))(fecharRevisao(R.rev)) } : R;
export function fluxoHtml(h = 'h1') {
  const F = fluxo(), n = F.length, id = F[i], q = PERGUNTAS[id], meio = id === 'gastos' && !R.tudo ? R.pg / G.PAGS.length : 0;
  requestAnimationFrame(() => requestAnimationFrame(() => pintarPote(noPote(), feitas)));
  return `<div class="palco"><section class="q-tela ${q.largo ? 'q-larga' : ''}" aria-labelledby="cTit"><div class="q-prog">${i || S.D.pronto ? `<button type="button" class="icone-redondo" data-acao="q-voltar" aria-label="Voltar">${ic('voltar', 18)}</button>` : ''}<div class="barrinha" role="img" aria-label="Pergunta ${i + 1} de ${n}"><span style="width:${Math.round((i + meio + 1) / n * 100)}%"></span></div><span class="muted">${i + 1} de ${n}</span></div>
    <${h} id="cTit" tabindex="-1">${id === 'renda' && R.nome ? `${esc(R.nome)}, quanto entra por mês?` : q.t()}</${h}><p class="q-sub">${q.s()}</p>${perguntaForm(id, i === n - 1 ? 'Entrar no Tino' : 'Continuar')}</section>${poteHtml(noPote(), feitas)}</div>`;
}
/* a pessoa está digitando: o pote acompanha */
export function mexeuFluxo(t) { if (!R) return; if (t.id === 'q-renda') { const v = parseValor(t.value); R.renda = v > 0 && v < 1e8 ? v : null; } if (t.id === 'q-fixas') { const v = parseValor(t.value); R.fixas = v >= 0 && v < 1e8 ? v : null; } if ($('.palco')) pintarPote(noPote(), feitas); }
export const mexeuNaRevisao = () => { if (!R?.rev) return; mexeuRevisao(R.rev); if ($('.palco')) pintarPote(noPote(), feitas); };

/* ---------- o plano, mostrado em "Meu plano" ---------- */
function heroi(p, fino) {
  const alvo = p.etapas.find(e => e.id === 'reserva') || p.etapas.find(e => e.id === 'umMes');
  const frase = p.cara ? (p.valor > 0 ? `<strong class="m">${fmt0(p.divisao.divida)}</strong> para a dívida${p.divisao.reserva > 0 ? ` e <strong class="m">${fmt0(p.divisao.reserva)}</strong> para um colchão` : ''}, todo mês.` : 'Primeiro, parar a dívida cara. Guardar vem depois.')
    : !(p.valor > 0) ? 'Hoje os gastos passam o que você ganha. O primeiro passo é equilibrar o mês.' : alvo.feita ? 'Sua reserva já está pronta. Este valor vai para o próximo passo.' : alvo.n != null ? `Em cerca de <strong>${meses(alvo.n)}</strong> você tem uma reserva de <strong class="m">${fmt0(p.alvo)}</strong>.` : `Sua reserva seria de <strong class="m">${fmt0(p.alvo)}</strong>, mas neste ritmo demora demais.`;
  return `<div class="plano-num"><h2 class="rotulo" id="hPlano">Ganhando <span class="m">${fmt0(p.renda)}</span> por mês, o plano é ${p.cara ? 'separar' : 'guardar'}</h2>
    <div class="valor-heroi"><span class="m">${fmt0(p.valor)}</span> <span class="por-mes">por mês</span></div><p class="heroi-frase" role="status">${frase}</p></div>
    ${p.caminhos.length && !fino ? `<fieldset class="opc-ritmo"><legend>${p.manual ? 'Você ajustou os valores. Quer voltar para um destes ritmos?' : 'Escolha o ritmo'}</legend><div>${p.caminhos.map(c => `<label class="um-ritmo"><input type="radio" name="r-ritmo" id="r-${c.id}" value="${c.id}" ${!p.manual && c.id === p.ritmo ? 'checked' : ''}><span><strong>${NOMES[c.id]}</strong><b class="m">${fmt0(c.valor)}</b><small>${!p.cara && c.reserva > 0 ? `reserva em ${meses(c.reserva)}` : 'por mês'}</small></span></label>`).join('')}</div></fieldset>` : ''}`;
}
/* o que a pessoa respondeu, com "Mudar" em cada linha */
function listaRespostas(p) {
  const o = R.objetivo, fixo = guardadoFixo(), L = [
    ['renda', 'Ganha por mês', fmt0(R.renda)], ['tipo', 'A renda', R.tipo === 'varia' ? 'Varia de mês a mês' : 'Igual todo mês'],
    ['gastos', 'Gasta por mês', p.itens ? `${fmt0(p.gastos)}, em ${plural(p.itens.length, 'gasto', 'gastos')}` : `${fmt0(p.gastos)} (${p.estimada ? 'estimativa' : 'sem detalhar'})`], ...(p.itens ? [] : [['fixas', 'Contas fixas', R.fixas != null ? `${fmt0(R.fixas)} por mês` : 'Não informado']]), ['divida', 'Dívidas', { nao: 'Não tem', emdia: 'Parcelas em dia', cara: 'Cara ou atrasada' }[R.divida]],
    ['guardado', 'Guardado na reserva', fmt0(R.temReserva), fixo], ['objetivo', 'Objetivo', o ? `${esc(o.nome)}, ${fmt0(o.valor)}${o.prazo ? ` até ${mesAno(o.prazo)}` : ''}` : 'Nenhum'],
    ['valor', 'Valor por mês', R.valor ? `${fmt0(R.valor)}, escolhido por você` : `Pelo ritmo ${NOMES[p.ritmo]?.toLowerCase() || ''}`], ['meses', 'Tamanho da reserva', `${p.meses} meses de gastos`], ['risco', 'Como prefere guardar pra longe', R.risco ? NIVEIS[R.risco].nome : 'Ainda não sabe'], ['dia', 'Dia em que recebe', R.dia ? `Dia ${R.dia}` : 'Não definido'],
  ];
  return `<ul class="respostas">${L.map(([id, r, v, fx]) => `<li><div><small>${r}</small><strong>${v}</strong></div>${fx ? `<button type="button" class="link" data-acao="mov" data-classe="${S.D.guia?.reserva || classeReserva().id}" data-tipo="saldo">Atualizar</button>` : `<button type="button" class="link" data-acao="q-mudar" data-q="${id}" aria-label="Mudar: ${r}">Mudar</button>`}</li>`).join('')}</ul>`;
}
/* na aba Ajustar o número vira uma faixa fina: quem ajusta um gasto vê o plano mudar na hora */
const cartaoPl = (s, id, h, t, x) => `<section class="card ${s}" ${id ? `id="${id}" ` : ''}aria-labelledby="${h}">${t ? `<div class="card-cab"><h2 id="${h}">${t}</h2></div>` : ''}${x}</section>`;
const corpoPlano = (p, ajustar) => `<section class="card cartao-roxo plano-heroi${ajustar ? ' fino' : ''}" id="plHeroi" aria-labelledby="hPlano">${heroi(p, ajustar)}</section>
    <div class="grid plano-cols">${ajustar
    ? cartaoPl('s7', 'plOrigem', 'hOrig', '', G.origemHtml(p)) + cartaoPl('s5', '', 'hResp', 'Suas respostas', `<div id="plResp">${listaRespostas(p)}</div>`)
    : cartaoPl('s7', '', 'hPassos', 'O seu caminho', `<div id="plEtapas">${listaEtapas(p)}</div>`) + cartaoPl('s5', '', 'hOnde', 'Onde deixar esse dinheiro', ondeGuardar())}</div>`;
/* trocar o ritmo já salva */
export function trocarRitmo(v) {
  R = vivas(); R.ritmo = v; R.valor = null; R.novos = {};
  mudou(`Ritmo ${NOMES[v].toLowerCase()}: ${fmt0(plano().valor)} por mês.`, () => gravarGuia(R));
}
/* um gasto com valor combinado: o plano se refaz enquanto a pessoa digita e salva ao sair do campo */
export function mexeuNovo(t) {
  if (!R || !G.lerNovo(R, t)) return false;
  const p = plano(); $('#plHeroi').innerHTML = heroi(p, true); G.atualizarOrigem(p); return true;
}
export function salvarNovo(t) {
  if (!R || !G.lerNovo(R, t)) return toast('Use só números.', 'erro');
  const r = R; mudou(`Combinado: ${fmt0(plano().valor)} por mês.`, () => gravarGuia(r));
}
export function voltarSugestao() { R = vivas(); R.novos = {}; R.valor = null; mudou(`Voltou para a sugestão: ${fmt0(plano().valor)} por mês.`, () => gravarGuia(R)); }
/* a pergunta dos gastos, que tem botões próprios */
export const gastosPergunta = {
  mexeu: () => R && G.mexeuGastos(R), grupo: id => toast(G.trocarGrupo(R, id)), tira: id => G.tirarGasto(R, id), media: () => { G.lerGastos(R); G.usarMedia(R); toast('Coloquei a média por mês do que você anotou. Confira os valores.'); },
  novo: g => { const m = G.novoGasto(R, g); if (m) toast(m, 'erro'); },
  /* na tela do extrato, o arquivo abre a revisão. Na lista inteira, preenche os campos. Devolve { msg } ou { redesenha } */
  extrato: async f => {
    if (R.tudo) return { msg: await G.preencherComExtrato(R, f) };
    comPessoas(R.cats); const n = await lerArquivo(f, R.cats, R.rev && lerEscolhas(R.rev)); if (!n.novos.length && !n.guardado.length && !n.caixinha.length) throw new Error(n.repetidos ? 'Tudo o que está nesse arquivo já está no Tino.' : 'Não há gastos nesse arquivo, só entradas e transferências.');
    n.comeco = true; R.rev = n; return { redesenha: true };
  },
};
export function usarPlano(primeiroAcesso) {
  S.D.perfil.nome = R.nome || '';
  if (!gravarGuia(R, primeiroAcesso)) toast('Não consegui salvar neste navegador.', 'erro');
  largarPlano();
}

/* ---------- uma resposta por vez, depois que o plano existe ---------- */
export function abrirPergunta(id) { R = vivas(); R.tudo = true; abrirDialogo(PERGUNTAS[id].t(), PERGUNTAS[id].s(), perguntaForm(id, 'Salvar'), !!PERGUNTAS[id].largo); }
export function salvarPergunta(id, v) { if (responder(id, v)) mudou('Plano refeito.', () => gravarGuia(R)); }

/* ---------- tela "Meu plano" ---------- */
export function vPlano(arg) {
  if (!S.D.guia) { if (!R) iniciarFluxo(); return `${topo('Meu plano', 'Responda e o Tino monta o caminho')}<div class="q-dentro">${fluxoHtml('h2')}</div>`; }
  R = vivas(); const p = plano();
  return `${topo('Meu plano', arg === 'ajustar' ? 'De onde sai o dinheiro e o que você respondeu' : 'Quanto guardar, em que ordem e em quanto tempo')}${abas(ABAS_PLANO, arg === 'ajustar' ? 'plano/ajustar' : 'plano', 'Meu plano')}<div class="plano-tela entrar">${corpoPlano(p, arg === 'ajustar')}</div>`;
}

/* ---------- o que guardar neste mês, usado no painel ---------- */
/* a conta não fecha e nada foi guardado: não há o que guardar neste mês, e isso não é "mês feito" */
export const mesNoVermelho = p => !p.cara && !(p.valor > 0) && !(p.feito.reserva + p.feito.objetivo + p.feito.longo > 0);
export function esteMes(p) {
  const prim = ordemDePagar(S.D.dividas)[0], g = S.D.guia, o = p.p.objetivo, dia = S.D.plano.diaAporte, feito = `<span class="selo verde">${ic('ok', 14)}Feito</span>`;
  const linha = (k, nome, sub, botao) => {
    const falta = p.mes.falta[k], total = p.mes.plano[k];
    if (total < .01) return '';
    return falta < .01 ? `<li><div><strong>${nome}</strong><small><span class="m">${fmt0(total)}</span> neste mês</small></div>${feito}</li>`
      : `<li><div><strong>${nome}</strong><small>${sub}</small></div><span class="val m">${fmt(falta)}</span>${botao || `<button type="button" class="btn btn-primario" data-acao="guardei" data-para="${k}" data-valor="${falta}" aria-label="Guardei: ${nome}">Guardei</button>`}</li>`;
  };
  return `<ul class="este-mes">${p.cara ? `<li><div><strong>${prim ? `Pagar primeiro: ${esc(prim.nome)}` : 'Pagar a dívida cara'}</strong><small>${prim ? '<button type="button" class="link" data-ir="dividas">Ver a ordem e a data</button>' : p.valor > 0 ? 'comece pela que tem os juros mais altos' : 'pare de usar esse crédito e renegocie'}</small></div>${p.valor > 0 ? `<span class="val m">${fmt(p.mes.plano.divida)}</span>` : ''}<button type="button" class="btn" data-acao="quitei">Quitei tudo</button></li>` : ''}
    ${linha('reserva', p.cara ? 'Guardar no colchão' : 'Guardar na reserva', p.cara ? `até ${fmt0(REGRAS.colchao)}, para imprevistos` : `você tem ${fmt0(p.tem.reserva)} de ${fmt0(p.alvo)}`)}
    ${o ? linha('objetivo', esc(o.nome), `você tem ${fmt0(p.tem.objetivo)} de ${fmt0(o.valor)}`) : ''}
    ${linha('longo', 'Longo prazo', 'você escolhe onde, na sua divisão', '<button type="button" class="btn" data-acao="plano-longo">Escolher</button>')}</ul>
    <div class="mes-pe">${mesNoVermelho(p) ? '<p class="muted pequeno">Comece pela conta mais pesada. Em Meus gastos › Categorias você vê qual é.</p>' : p.mes.pronto && !p.cara ? `<p class="tudo-ok pos">${ic('ok', 18)}Mês feito. Até o próximo!</p>` : `<p class="muted pequeno">${dia ? `Você recebe no dia ${dia}. Guarde antes de gastar.` : 'Guarde assim que receber, antes de gastar.'}</p>`}
    <div><button type="button" class="link" data-acao="mov" data-classe="${g.reserva}" data-tipo="compra">Guardei outro valor</button>${p.tem.reserva > 0 ? `<button type="button" class="link" data-acao="mov" data-classe="${g.reserva}" data-tipo="venda">Usei a reserva</button>` : ''}</div></div>`;
}
