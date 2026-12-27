/* Liga o plano (plano.js, só contas) aos dados da pessoa: lê os saldos, guarda as escolhas e registra o que foi guardado. */
import { S, corLivre, ativoDe, salvar, MAX_LANC } from './estado.js';
import { montarPlano, repartir, faltaNoMes } from './plano.js';
import { itensDe, guardarPix } from './gastos.js';
import { situacaoDividas, abertas } from './dividas.js';
import { distribuir, divisaoValida, hojeISO, mesDe, diasEntre, emOrdem, sequencia, valorDaMeta } from './calculos.js';
import { minhaCarteira, mudou } from './nucleo.js';
import { novoId, semAcento, fmt, fmt0, mesLabel, plural } from './util.js';
import { tirarDoGuardado } from './juntar.js';

const mesAtual = () => mesDe(hojeISO());
export const metaDoGuia = () => S.D.metas.find(m => m.id === S.D.guia?.meta) || null;
export const classeReserva = () => S.D.classes.find(c => c.id === S.D.guia?.reserva) || (S.D.guia ? null : S.D.classes.find(c => semAcento(c.nome) === 'reserva')) || null;

/* quanto entrou neste mês em um tipo (aportes menos resgates; o que a pessoa já tinha não conta) */
function entrouNoMes(classe) {
  const ids = new Set(S.D.ativos.filter(a => a.classe === classe).map(a => a.id)), m = mesAtual();
  return S.D.movimentos.filter(x => ids.has(x.ativo) && !x.inicial && mesDe(x.data) === m).reduce((t, x) => t + (x.tipo === 'compra' ? x.valor : x.tipo === 'venda' ? -x.valor : 0), 0);
}
export function feitoNoMes() {
  const g = S.D.guia, r = entrouNoMes(g.reserva), o = g.objetivo ? entrouNoMes(g.objetivo) : 0;
  const outros = S.D.classes.filter(c => c.id !== g.reserva && c.id !== g.objetivo).reduce((t, c) => t + entrouNoMes(c.id), 0);
  return { reserva: r, objetivo: o, longo: outros };
}
/* respostas guardadas + o que está na carteira agora. A meta e o valor da reserva editados em outras telas valem aqui */
export function respostasVivas(C = minhaCarteira()) {
  const g = S.D.guia, m = metaDoGuia(), r = classeReserva();
  return { ...g, itens: itensDe(g, S.D.orcamento), objetivo: m ? { nome: m.nome, valor: m.valor, prazo: m.prazo } : null, temReserva: C.classes[g.reserva] || 0, temObjetivo: m ? C.classes[g.objetivo] || 0 : 0, alvoReserva: r?.primeiroAte || null };
}
export function planoVivo(C = minhaCarteira()) {
  const x = respostasVivas(C), feito = feitoNoMes(), p = montarPlano(x, mesAtual()), mes = faltaNoMes(p, feito);
  return { ...(mes.pronto ? montarPlano(x, mesAtual(), true) : p), mes, feito };
}
/* a pessoa tirou dinheiro da reserva há pouco tempo? */
export const usouReserva = () => S.D.movimentos.some(m => m.tipo === 'venda' && ativoDe(m.ativo)?.classe === S.D.guia?.reserva && diasEntre(m.data, hojeISO()) <= 45);

/* ---------- guardar o plano: cria só o que falta e nunca apaga o que a pessoa já tem ---------- */
function lugar(nome, idAtual, extra) {
  const D = S.D; let c = D.classes.find(x => x.id === idAtual) || D.classes.find(x => semAcento(x.nome) === semAcento(nome));
  if (!c) { c = { id: novoId(), nome: nome.slice(0, 40), cor: corLivre(D.classes), alvo: null, primeiroAte: null }; D.classes.push(c); }
  Object.assign(c, extra);
  if (!D.ativos.some(a => a.classe === c.id)) D.ativos.push({ id: novoId(), nome: nome === 'Reserva' ? 'Minha reserva' : nome, classe: c.id, instituicao: '', modo: 'valor' });
  return c.id;
}
const ondeRegistrar = classe => S.D.ativos.find(a => a.classe === classe && a.modo === 'valor');
/* r = as respostas. r.cats = as categorias de gasto como ficaram na pergunta (nomes, grupos, criadas); r.lancamentos = os que vieram de um extrato */
export function gravarGuia(r, primeiroAcesso) {
  const D = S.D, antigo = D.guia || {};
  if (r.divida === 'nao') abertas(D.dividas).forEach(d => { d.quitada = hojeISO(); });   // disse que não tem dívida: as da lista foram pagas
  if (r.cats) D.orcamento = r.cats.map(({ id, nome, cor, grupo, limite }) => ({ id, nome, cor, grupo, limite: limite ?? null }));
  const itens = itensDe(r, D.orcamento), p = montarPlano({ ...r, itens }, mesAtual());
  if (r.lancamentos?.length || r.guardados?.length) D.extrato.em = hojeISO();
  if (r.guardados?.length) D.guardados = [...D.guardados, ...r.guardados].sort((a, b) => a.data.localeCompare(b.data)).slice(-MAX_LANC);
  Object.assign(D.regrasGasto, r.regras);
  if (r.caixinha) D.caixinha = r.caixinha;
  guardarPix(D, r);   // 13º, férias... e os Pix de pessoas que o extrato mostrou
  if (r.lancamentos?.length) D.lancamentos = [...D.lancamentos, ...r.lancamentos].sort((a, b) => a.data.localeCompare(b.data)).slice(-MAX_LANC);
  const g = { renda: r.renda, tipo: r.tipo, sobra: r.sobra, divida: r.divida, risco: r.risco || null, meses: r.meses, ritmo: r.ritmo, valor: r.valor, reserva: null, objetivo: null, meta: null, gastos: r.gastos || null, falta: r.falta || null, novos: r.novos || {}, fixas: r.fixas ?? antigo.fixas ?? null };
  limitesDoPlano(p);
  g.reserva = lugar('Reserva', antigo.reserva, { primeiroAte: p.alvo });
  if (r.objetivo) {
    const o = r.objetivo, m = D.metas.find(x => x.id === antigo.meta);
    g.objetivo = lugar(semAcento(o.nome) === 'reserva' ? o.nome + ' (objetivo)' : o.nome, antigo.objetivo, m ? { nome: o.nome } : {});
    if (m) Object.assign(m, o, { conta: 'classe:' + g.objetivo }); else D.metas.push({ id: novoId(), ...o, conta: 'classe:' + g.objetivo });
    g.meta = (m || D.metas.at(-1)).id;
  } else if (antigo.meta) D.metas = D.metas.filter(x => x.id !== antigo.meta);
  const inicial = (classe, v) => { const a = ondeRegistrar(classe); if (v > 0 && a && !D.movimentos.some(m => m.ativo === a.id)) D.movimentos.push({ id: novoId(), ativo: a.id, data: hojeISO(), tipo: 'compra', valor: v, inicial: true }); };
  inicial(g.reserva, r.temReserva);
  D.guia = g; D.plano.aporteMensal = p.valor || null; if (r.dia !== undefined) D.plano.diaAporte = r.dia;
  if (primeiroAcesso) D.pronto = true;
  return salvar();
}
/* o valor combinado de cada gasto vira o limite do mês, conferido em "Meus gastos" e em "Fechar o mês" */
function limitesDoPlano(p) {
  const O = S.D.orcamento;
  (p.itens || []).forEach(i => { let c = O.find(x => x.id === i.id); if (!c) O.push(c = { id: i.id, nome: i.nome, cor: i.cor, grupo: i.grupo, limite: null }); c.limite = i.novo > 0 ? i.novo : null; });
}
/* a pessoa mexeu em "Categorias e limites": os limites novos entram no plano, e o que era de uma categoria tirada vai para "Outros" */
export function orcamentoMudou(antes) {
  const D = S.D, g = D.guia, O = D.orcamento, tirada = antes.filter(c => !O.some(x => x.id === c.id)).map(c => c.id), destino = O.some(c => c.id === 'outros') ? 'outros' : O[0]?.id;
  if (!g?.gastos) return;
  for (const id of tirada) { if (g.gastos[id] > 0 && destino) g.gastos[destino] = (g.gastos[destino] || 0) + g.gastos[id]; delete g.gastos[id]; delete g.novos[id]; }
  let mexeu = tirada.length > 0;
  for (const c of O) { const a = antes.find(x => x.id === c.id); if ((g.gastos[c.id] > 0 || (c.id === 'outros' && g.falta === 'sumiu')) && a && (a.limite || null) !== (c.limite || null)) { if (c.limite > 0) g.novos[c.id] = c.limite; else delete g.novos[c.id]; mexeu = true; } }
  if (!Object.keys(g.gastos).length) g.gastos = null;
  if (mexeu && !(g.valor > 0)) D.plano.aporteMensal = montarPlano(respostasVivas(), mesAtual()).valor || null;
}
/* mexeu na lista de dívidas: o plano segue o que está nela */
export function dividasMudaram() {
  const g = S.D.guia; if (!g) return;
  const antes = g.divida; g.divida = situacaoDividas(S.D.dividas); if (antes === 'cara' && g.divida !== 'cara') g.ritmo ||= 'forte';
  if (!(g.valor > 0)) S.D.plano.aporteMensal = montarPlano(respostasVivas(), mesAtual()).valor || null;
}
/* um toque: registra o que a pessoa acabou de guardar */
export function guardei(destino, valor) {
  const g = S.D.guia, classe = g[destino], a = classe && ondeRegistrar(classe); if (!a || !(valor > 0)) return false;
  mudou(`${fmt(valor)} em ${a.nome}. Muito bem!`, () => S.D.movimentos.push({ id: novoId(), ativo: a.id, data: hojeISO(), tipo: 'compra', valor }), { desdeMes: mesAtual() });
  return true;
}
/* a tela Hoje: guarda um valor rápido na meta de agora. Sem plano ainda, vai para a Reserva (criada na hora).
   Vários toques no mesmo dia viram um registro só, para a Carteira não encher de linhas. aoGravar recebe o id do registro, antes de redesenhar */
const NOTA_TINO = 'Guardado na tela Hoje';
function ondeGuardar(destino) {
  const D = S.D, classe = D.guia?.[destino] || D.guia?.reserva || classeReserva()?.id || lugar('Reserva', null, {});
  let a = ondeRegistrar(classe); if (!a) D.ativos.push(a = { id: novoId(), nome: 'Minha reserva', classe, instituicao: '', modo: 'valor' });
  return a;
}
/* o extrato mostrou x.valor guardado fora do total: 'meu' entra na Carteira, o resto deixa de contar no mês */
export function acertarExtrato(x, meu) {
  mudou(meu > 0 ? `${fmt(meu)} no seu total.` : 'Combinado: não conta como guardado.', () => {
    const D = S.D; if (x.valor - meu > .005) tirarDoGuardado(D, x.mes, x.valor - meu);
    if (meu > 0) D.movimentos.push({ id: 'ext-' + novoId(), ativo: ondeGuardar('reserva').id, data: hojeISO(), tipo: 'compra', valor: meu, nota: 'Veio do extrato' });
  }, { desdeMes: x.mes });
}
export function guardarNoTino(v, destino = 'reserva', aoGravar = () => {}) {
  if (!(v > 0)) return;
  mudou('', () => {
    const D = S.D, a = ondeGuardar(destino);
    let m = D.movimentos.find(x => x.ativo === a.id && x.data === hojeISO() && x.tipo === 'compra' && x.nota === NOTA_TINO);
    if (m) m.valor = Math.round((m.valor + v) * 100) / 100; else D.movimentos.push(m = { id: novoId(), ativo: a.id, data: hojeISO(), tipo: 'compra', valor: v, nota: NOTA_TINO });
    D.vistos.passar = String(Math.round(((+D.vistos.passar || 0) + v) * 100) / 100); aoGravar(m.id);
  }, { desdeMes: mesAtual(), fechar: false });
}
export function tirarDoTino(id, v) {
  const m = S.D.movimentos.find(x => x.id === id); if (!m) return false;
  mudou('', () => {
    m.valor = Math.round((m.valor - v) * 100) / 100; if (m.valor < .005) S.D.movimentos = S.D.movimentos.filter(x => x !== m);
    const r = Math.round(((+S.D.vistos.passar || 0) - v) * 100) / 100; if (r > .005) S.D.vistos.passar = String(r); else delete S.D.vistos.passar;
  }, { desdeMes: mesAtual(), fechar: false });
  return true;
}
/* tela Aporte: reserva e objetivo seguem o plano; o que passa segue a divisão que a própria pessoa definiu */
export function dividirAporte(v, C) {
  const g = S.D.guia, p = planoVivo(C), d = repartir(v, p.p, p.tem), itens = [];
  if (d.reserva > 0) itens.push({ classe: g.reserva, valor: d.reserva, motivos: [{ tipo: 'guia', texto: `Sua reserva tem ${fmt0(p.tem.reserva)} de ${fmt0(p.alvo)}.` }] });
  if (d.objetivo > 0) itens.push({ classe: g.objetivo, valor: d.objetivo, motivos: [{ tipo: 'guia', texto: `Seu objetivo tem ${fmt0(p.tem.objetivo)} de ${fmt0(p.p.objetivo.valor)}.` }] });
  const r = distribuir(d.longo, S.D.classes.map(c => c.id === g.reserva || c.id === g.objetivo ? { ...c, primeiroAte: null } : c), C.classes);
  return { itens: [...itens, ...r.itens], sobra: r.sobra, divida: d.divida };
}
/* divide um valor entre os investimentos que a pessoa já tem. Devolve { ativos: { id: R$ }, divida } */
export function dividirEntreAtivos(v, C) {
  const r = S.D.guia ? dividirAporte(v, C) : divisaoValida(S.D.classes) || S.D.classes.some(c => c.primeiroAte > 0) ? distribuir(v, S.D.classes, C.classes) : { itens: [] }, ativos = {};
  for (const i of r.itens) { const a = ondeRegistrar(i.classe) || S.D.ativos.find(x => x.classe === i.classe); if (a) ativos[a.id] = i.valor; }
  return { ativos, divida: r.divida || 0 };
}

/* ---------- conquistas: fatos sobre o que a pessoa já fez, iguais para todo mundo ---------- */
export function conquistas(C) {
  const D = S.D, L = [], prim = emOrdem(D.movimentos.filter(m => m.tipo === 'compra' && !m.inicial))[0], seq = maiorSequencia(), p = D.guia && planoVivo(C), r = classeReserva(), tem = r ? C.classes[r.id] || 0 : 0;
  const add = (id, t, ok, sub, icone = 'ok') => L.push({ id, t, ok, sub, icone });
  add('primeiro', 'Primeiro valor guardado', !!prim, prim ? mesLabel(mesDe(prim.data)) : 'registre o primeiro depósito');
  add('fechou', 'Primeiro mês fechado', D.meses.length > 0, D.meses.length ? mesLabel(D.meses[0].mes) : 'em Fechar o mês');
  if (p) add('umMes', '1 mês de gastos guardado', tem >= p.umMes - .005, `${fmt0(Math.min(tem, p.umMes))} de ${fmt0(p.umMes)}`);
  if (r?.primeiroAte > 0) add('reserva', 'Reserva completa', tem >= r.primeiroAte - .005, `${fmt0(Math.min(tem, r.primeiroAte))} de ${fmt0(r.primeiroAte)}`);
  D.metas.slice(0, 5).forEach(m => { const x = valorDaMeta(m, C); add('meta-' + m.id, m.nome, x >= m.valor - .005, `${fmt0(Math.min(x, m.valor))} de ${fmt0(m.valor)}`); });
  [3, 6, 12].forEach(n => add('seq' + n, `${n} meses seguidos na meta`, seq >= n, `${plural(Math.min(seq, n), 'mês', 'meses')} de ${n}`));
  [1e3, 5e3, 1e4, 25e3, 5e4, 1e5].forEach(v => add('v' + v, `${fmt0(v)} no total`, C.total >= v, `${fmt0(Math.min(C.total, v))} de ${fmt0(v)}`));
  return L;
}
/* a maior sequência que já aconteceu, para a conquista não sumir quando um mês falha */
function maiorSequencia() {
  const ms = [...new Set([...S.D.meses.map(m => m.mes), ...S.D.movimentos.filter(m => !m.inicial).map(m => mesDe(m.data)), mesAtual()])];
  return Math.max(0, ...ms.map(m => sequencia(S.D, m)));
}
