/* Dados do usuário. No protótipo eles ficam só neste navegador (localStorage).
   Na etapa 2 (login + banco de dados) troca-se o objeto Armazem: o resto do app não sabe onde os dados moram. */
import { PADRAO, lerPerfil } from './perfil.js';
import { lancarParcelas } from './cartoes.js';
import { CONFIG } from './config.js';
import { hojeISO, addMes, mesDe, diasEntre } from './calculos.js';
import { codigoOk as codBoleto } from './boleto.js';
import { TIPOS_RENDA, DIVIDAS, RITMOS } from './plano.js';
import { TIPOS_DIVIDA } from './dividas.js';
import { quemRecebeu, descAntiga, chaveDe, reconhecer, ehCorretora, limpo } from './gastos.js';

/* caixinha do banco (no Nubank, a RDB): é dinheiro da conta guardado de lado, não investimento. Igual ao Tino pessoal */
const TIPOS_EXTRA = ['decimo', 'ferias', 'comissao', 'bonus', 'outro', 'pessoa'];
const CAIXINHA = /caixinha|cofrinho|\brdb\b|dinheiro (guardado|retirado|resgatado)/i;
export const Armazem = {
  ler() { const s = localStorage.getItem(CONFIG.chaveDados); return s ? JSON.parse(s) : null; },
  gravar(D) { localStorage.setItem(CONFIG.chaveDados, JSON.stringify(D)); },
};

/* O número do formato dos dados. SOME 1 SEMPRE que um campo novo entrar no modelo ou mudar de jeito.
   Uma aba ou um aparelho com o Tino antigo não conhece o campo novo e apagaria ele ao salvar: vendo um número maior que o seu, ele não grava e pede para atualizar. */
export const FORMATO = 3;
const CH_FORMATO = CONFIG.chaveDados + ':formato';
const VELHO = 'Este Tino está numa versão antiga. Feche e abra de novo para atualizar. Seus dados estão guardados.';
export const S = { travado: false, faltou: [], cru: null, D: null, MERC: null, carregandoMercado: false, erroDados: null };

/* a ordem vale dentro de cada parte do painel (ver ZONAS em telas/painel.js) */
export const PAINEL_PADRAO = [
  { id: 'patrimonio', tam: 8, on: true }, { id: 'reserva', tam: 4, on: true },
  { id: 'divisao', tam: 4, on: true }, { id: 'metas', tam: 4, on: true }, { id: 'gastos', tam: 4, on: true },
  { id: 'alvos', tam: 6, on: false }, { id: 'ativos', tam: 6, on: false },
  { id: 'passo', tam: 6, on: true }, { id: 'mes', tam: 6, on: true }, { id: 'vivo', tam: 12, on: true }, { id: 'contas', tam: 12, on: true },
  { id: 'avisos', tam: 6, on: true }, { id: 'aprenda', tam: 6, on: true },
  { id: 'mercado', tam: 12, on: true }, { id: 'conquistas', tam: 12, on: true }, { id: 'proventos', tam: 6, on: false },
  { id: 'sugestoes', tam: 12, on: true },
];

export const modelo = () => ({
  versao: 1, formato: FORMATO, pronto: false, exemplo: false,
  guia: null,       // plano a partir da renda: { renda, tipo, sobra, divida, meses, ritmo, valor, reserva: id do tipo, objetivo: id do tipo, meta: id da meta,
                    //   gastos: { categoria: R$ } ou null (não respondeu), falta: 'sobra' | 'sumiu' | null, novos: { categoria: R$ que a pessoa combinou } }
  perfil: { nome: '', pix: '', horas: null, ...structuredClone(PADRAO) },   // pix: a chave que vai no texto da cobrança do racha (opcional); horas: de trabalho por semana ("quanto custa em horas")
  plano: { aporteMensal: null, diaAporte: null, rendimento: 4, tolerancia: 5, rendaDesejada: null },
  classes: [],      // { id, nome, cor, alvo (%) ou null, primeiroAte (R$) ou null }
  ativos: [],       // { id, nome, classe, instituicao, modo, codigo?, tesouro? }
  movimentos: [],   // { id, ativo, data, tipo, valor, qtd?, inicial?, nota? }
  metas: [],        // { id, nome, valor, prazo, conta: 'tudo' | 'classe:ID' | 'ativo:ID' }
  meses: [],        // { mes, renda, extra, divida, meta, gastos: { categoria: R$ }, pendente?, nota? }: o que a pessoa informou ao fechar o mês
  orcamento: CONFIG.gastos.map(c => ({ id: c.id, nome: c.nome, cor: c.cor, grupo: c.grupo, limite: null })),   // grupo: 'essencial' | 'ajustavel'; limite (R$) ou null
  lancamentos: [],  // gastos um a um: { id, data, valor (só a parte da pessoa), bruto? (preço da compra, se devolveram uma parte), cat, desc, origem: 'mao' | 'extrato' | 'auto' (conta que entrou sozinha) | 'aviso' (aviso do banco colado) | 'bot' (Telegram) | 'atalho' (atalho do iPhone) | 'estimativa' (dias sem anotar) }
  guardados: [],    // o que o extrato mostrou indo para investimento ou outra conta da pessoa: { id, data, valor (+ guardou, − tirou), desc, nada? (não é gasto nem guardado) }
  regrasGasto: {},  // o que a pessoa corrigiu: { 'nome de quem recebeu': categoria, 'meu' (conta da própria pessoa) ou 'pessoas' }
  contas: [],       // o que vence todo mês: { id, nome, valor, dia, cat, chave (para achar no extrato), pagas: { mes: id do gasto, 'antes' ou 'sim' }, auto (entra sozinha no dia), desde (ligada em), espera (não lançar antes de) }
  cartoes: [],      // cartões de crédito: { id, nome, limite ou null, fecha (dia), vence (dia), cor, antes: { mes, valor } ou null, pagas: { 'AAAA-MM': { em, valor } } } (ver cartoes.js)
  compras: [],      // compras parceladas: { id, desc, valor (total), n, data, cat, cartao ou null, ate (última parcela que já virou gasto), parcela? }
  dois: null,       // Tino a dois: { codigo, eu (id da pessoa), nome, desde, cats: [categorias que vão sozinhas] } (ver dois.js)
  conferir: [],     // gastos que o Tino lançou sozinho e a pessoa ainda não conferiu: { id (do gasto), conta, mes, em }
  caixa: null,      // quanto tem na conta: { valor, em }
  dividas: [],      // { id, nome, tipo, saldo, juros (% ao mês) ou null, parcela, quitada: data ou null }
  sugestoes: {},    // as que a pessoa escondeu: { id: até que dia }
  quemManda: {},    // quem mandou Pix e não é acerto: { nome: 'trabalho' (é renda) ou 'meu' (a outra conta da pessoa) }
  extrato: { em: null, depois: null, banco: null, pix: [] },   // último dia em que trouxe um extrato, lembrar só depois de, o banco escolhido no guia e os períodos em que os Pix recebidos vieram junto: [[de, até]]
  acompanhar: [], fotos: {}, lidos: [],
  passos: [],       // o que já fez em "Seu primeiro investimento"; 'oculto' = disse que já investe
  painel: PAINEL_PADRAO.map(c => ({ ...c })),
  desejos: [],      // o que a pessoa está juntando para comprar: { id, nome, alvo, guardado, criado, comprado: data ou null, ic, cor }
  racha: [],        // acertos com amigos: { id, pessoa, valor, motivo, data, pago: data ou null, tipo: 'racha' | 'emprestei' (te devem) | 'devo' (você deve), prazo: data ou null (a próxima, se tem parcelas), n, feitas, parcela, dia (em parcelas; valor = o que falta), gasta (cada pagamento vira gasto nesta categoria) }
  roles: [],        // rolês e vaquinhas: { id, tipo: 'role' | 'vaquinha', nome, data, pessoas: [nomes, sem você], contas: [{ id, desc, valor, pagou: 'eu' ou nome }], alvo, pagos: [nomes], fechado: data ou null }
  partilhas: [],    // assinaturas divididas: { id, nome, valor, dia, pessoas: [nomes], pagos: { 'AAAA-MM': [nomes] }, criado }
  metasAno: null,   // { ano, metas: [{ id, tipo: 'reserva' | 'guardar' | 'limite' | 'juntar' | 'propria', valor, ate (mês) ou null, minimo (meses) ou null }] }. A 'propria' tem nome, tem (quanto já juntou) e feita; o valor dela pode ser null
  salario: null,    // salário de si mesmo (renda que varia): { valor, desde: 'AAAA-MM', caixa0 (o que já tinha separado) }
  entradas: [],     // dinheiro que entrou: { id, data, valor, desc, tipo? ('decimo' | 'ferias' | 'comissao' | 'bonus' | 'outro': extra, além da renda de sempre; 'pessoa': Pix de alguém, como racha ou devolução), origem? ('extrato') }
  caixinha: null,   // como contar a caixinha do banco: 'reserva' (guardado, o padrão) ou 'dia' (dinheiro do dia a dia)
  desafios: [],     // desafios de guardar: { id, tipo: '52' | 'troco' | 'sem', inicio, mult?, cat?, desejo?, feitos? (semanas), guardado? (R$), fim? }
  economias: [],   // o que a pessoa cortou com a ajuda do Tino: { id, desc, valor (por mês), data }
  vistos: {},       // o que já foi mostrado uma vez: { retro: '2026', semana: '2026-12-20', ... }
  planoGastos: null, // o plano de gastos aceito: { em: data, paga: [categorias que ela paga], fica: [as que não abre mão], fixos: { cat: R$ fechado }, varia: { cat: R$ que ela mudou }, pct: % para guardar, alvos: { cat: R$ escolhido }, base: { cat: limite sem extras } }. O limite do mês sai de comLimites (gastos.js)
  semGasto: [],     // dias em que a pessoa disse "Não gastei nada" (ofensiva de dias): ['2026-12-23', ...]
  notas: {},        // a Nota do mês dos meses que já acabaram (0 a 1000): { '2026-11': 720 }
  desafio: { chave: null, grupos: [] },   // desafio entre amigos: a chave (64 letras) e os grupos { id, nome, apelido, entrou }
  missoes: {},      // as missões da semana: { sábado: { o: [{ t (tipo), v (nível), n (alvo), c? (categoria, desejo ou pessoa) }], e: tipo escolhido ou null } }
});

/* ---------- conferência de tudo que vem de fora (arquivo importado, versão antiga) ----------
   O que não serve é descartado e os textos são cortados: um arquivo ruim nunca quebra a tela. */
export const ICONES_DESEJO = ['coracao', 'sacola', 'musica', 'celular', 'jogo', 'aviao', 'carro', 'presente', 'casa', 'livro'];
export const CORES_DESEJO = ['roxo', 'coral', 'menta', 'azul', 'ambar', 'rosa'];
const txt = (v, n = 60) => String(v ?? '').slice(0, n).trim();
const num = v => v == null || v === '' || !isFinite(+v) ? null : +v;
const idOk = v => typeof v === 'string' && /^[\w-]{1,40}$/.test(v);
const dataOk = v => typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v);
const mesOk = v => typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
const lista = v => Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : [];
const chaveOk = k => typeof k === 'string' && k.length > 0 && k.length <= 80 && k !== '__proto__';
const reais = (o, max = 1e9) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, v]) => idOk(k) && k !== '__proto__' && num(v) != null).slice(0, 60).map(([k, v]) => [k, Math.min(max, Math.max(0, +v))]));
export const MAX_LANC = 6000;
const NOVOS = new Set(['vivo', 'contas', 'sugestoes']);   // cartões criados depois: aparecem também para quem já tinha painel
const faixa = (v, a, b) => v == null ? null : Math.min(b, Math.max(a, v));
export const codigoOk = c => /^[A-Z]{4}\d{1,2}[A-Z]?$/.test(c);

let movidas = 0;   // quantos envios para corretora a última leitura passou de gasto para guardado
export function normalizar(x) {
  movidas = 0;
  if (!x || typeof x !== 'object' || Array.isArray(x) || x.versao !== 1) throw new Error('Este arquivo não é uma cópia do Tino.');
  if (num(x.formato) > FORMATO) throw new Error(VELHO);
  const D = modelo(), p = x.plano || {};
  D.pronto = !!x.pronto; D.exemplo = !!x.exemplo; D.perfil = { ...D.perfil, ...lerPerfil(x.perfil) }; D.perfil.nome = txt(x.perfil?.nome, 40); D.perfil.pix = txt(x.perfil?.pix, 80); D.perfil.horas = faixa(num(x.perfil?.horas), 1, 100);
  D.plano = {
    aporteMensal: faixa(num(p.aporteMensal), 0, 1e9), diaAporte: faixa(num(p.diaAporte), 1, 31),
    rendimento: faixa(num(p.rendimento), -20, 50) ?? 4, tolerancia: faixa(num(p.tolerancia), 1, 50) ?? 5,
    rendaDesejada: num(p.rendaDesejada) > 0 ? Math.min(1e8, +p.rendaDesejada) : null,
  };
  D.classes = lista(x.classes).filter(c => idOk(c.id) && txt(c.nome)).map(c => ({
    id: c.id, nome: txt(c.nome, 40), cor: CONFIG.cores.includes(c.cor) ? c.cor : 'k8',
    alvo: faixa(num(c.alvo), 0, 100), primeiroAte: faixa(num(c.primeiroAte), 0, 1e12),
  }));
  const cls = new Set(D.classes.map(c => c.id));
  D.ativos = lista(x.ativos).filter(a => idOk(a.id) && txt(a.nome) && cls.has(a.classe) && Object.hasOwn(CONFIG.modos, a.modo)).map(a => {
    const r = { id: a.id, nome: txt(a.nome), classe: a.classe, instituicao: txt(a.instituicao, 40), modo: a.modo };
    if (a.modo === 'cotas') r.codigo = txt(a.codigo, 8).toUpperCase();
    if (a.modo === 'tesouro') r.tesouro = { tipo: txt(a.tesouro?.tipo), vencimento: dataOk(a.tesouro?.vencimento) ? a.tesouro.vencimento : hojeISO() };
    return r;
  });
  const ats = new Set(D.ativos.map(a => a.id));
  D.movimentos = lista(x.movimentos)
    .filter(m => idOk(m.id) && ats.has(m.ativo) && dataOk(m.data) && Object.hasOwn(CONFIG.movimentos, m.tipo) && num(m.valor) != null && +m.valor >= 0)
    .map(m => ({
      id: m.id, ativo: m.ativo, data: m.data, tipo: m.tipo, valor: +m.valor,
      ...(num(m.qtd) > 0 ? { qtd: +m.qtd } : {}), ...(m.inicial ? { inicial: true } : {}), ...(txt(m.nota) ? { nota: txt(m.nota, 120) } : {}),
    }));
  D.metas = lista(x.metas).filter(m => idOk(m.id) && txt(m.nome) && num(m.valor) > 0).map(m => {
    const [t, id] = String(m.conta || 'tudo').split(':'), vale = (t === 'classe' && cls.has(id)) || (t === 'ativo' && ats.has(id));
    return { id: m.id, nome: txt(m.nome), valor: +m.valor, prazo: mesOk(m.prazo) ? m.prazo : null, conta: vale ? `${t}:${id}` : 'tudo' };
  });
  const g = x.guia && typeof x.guia === 'object' ? x.guia : null;
  if (num(g?.renda) > 0) {
    const pos = (v, max = 1e9) => num(v) > 0 ? Math.min(max, num(v)) : null, um = (v, l) => l.includes(v) ? v : null;
    D.guia = {
      renda: pos(g.renda), tipo: um(g.tipo, TIPOS_RENDA) || 'fixa', sobra: faixa(num(g.sobra), 0, 1e9), divida: um(g.divida, DIVIDAS) || 'nao', risco: um(g.risco, ['seguro', 'medio', 'arriscado']),
      meses: pos(g.meses, 60), ritmo: um(g.ritmo, RITMOS), valor: pos(g.valor),
      reserva: cls.has(g.reserva) ? g.reserva : null, objetivo: cls.has(g.objetivo) ? g.objetivo : null, meta: D.metas.some(m => m.id === g.meta) ? g.meta : null,
      gastos: g.gastos && Object.keys(reais(g.gastos)).length ? reais(g.gastos) : null, falta: um(g.falta, ['sobra', 'sumiu']), novos: reais(g.novos),
      fixas: faixa(num(g.fixas), 0, 1e9),
    };
  }
  const vm = new Set(), din = v => faixa(num(v), 0, 1e9) ?? 0;
  D.meses = lista(x.meses).filter(m => mesOk(m.mes) && !vm.has(m.mes) && vm.add(m.mes)).map(m => ({
    mes: m.mes, renda: din(m.renda), extra: din(m.extra), divida: din(m.divida), meta: faixa(num(m.meta), 0, 1e9),
    gastos: reais(m.gastos),
    ...(m.pendente ? { pendente: true } : {}), ...(txt(m.nota) ? { nota: txt(m.nota, 200) } : {}),
  })).sort((a, b) => a.mes.localeCompare(b.mes));
  if (Array.isArray(x.orcamento)) {
    const vc = new Set(), L = lista(x.orcamento), G = ['essencial', 'ajustavel'], pad = Object.fromEntries(CONFIG.gastos.map(c => [c.id, c]));
    D.orcamento = L.filter(c => idOk(c.id) && txt(c.nome) && !vc.has(c.id) && vc.add(c.id)).slice(0, 30)
      .map(c => ({ id: c.id, nome: txt(c.nome, 40), cor: CONFIG.cores.includes(c.cor) ? c.cor : 'k8', grupo: G.includes(c.grupo) ? c.grupo : Object.hasOwn(pad, c.id) ? pad[c.id].grupo : 'essencial', limite: num(c.limite) > 0 ? din(c.limite) : null }));
    /* até a versão 0.2 não havia grupos: atualiza os nomes que a pessoa não mudou e traz as categorias novas */
    if (L.length && !L.some(c => G.includes(c.grupo))) {
      D.orcamento.forEach(c => { if (Object.hasOwn(CONFIG.nomesAntigos, c.id) && CONFIG.nomesAntigos[c.id] === c.nome) c.nome = pad[c.id].nome; });
      const fim = D.orcamento.filter(c => c.id === 'outros'), novas = modelo().orcamento.filter(c => !vc.has(c.id));
      D.orcamento = [...D.orcamento.filter(c => c.id !== 'outros'), ...novas, ...fim].slice(0, 30);
    }
  }
  const vl = new Set();
  D.lancamentos = lista(x.lancamentos).filter(l => idOk(l.id) && !vl.has(l.id) && vl.add(l.id) && dataOk(l.data) && (num(l.valor) > 0 || (num(l.valor) === 0 && num(l.bruto) > 0)) && +l.valor <= 1e8)
    .map(l => ({ id: l.id, data: l.data, valor: +l.valor, ...(num(l.bruto) > +l.valor && +l.bruto <= 1e8 ? { bruto: +l.bruto } : {}), cat: idOk(l.cat) ? l.cat : 'outros', desc: txt(l.desc, 80), origem: ['extrato', 'auto', 'aviso', 'bot', 'atalho', 'estimativa'].includes(l.origem) ? l.origem : 'mao',
      ...(idOk(l.cartao) ? { cartao: l.cartao } : {}), ...(idOk(l.compra) && Array.isArray(l.parc) && l.parc.length === 2 && l.parc.every(n => Number.isInteger(n) && n >= 1 && n <= 48) ? { compra: l.compra, parc: [l.parc[0], l.parc[1]] } : {}), ...(typeof l.dois === 'boolean' ? { dois: l.dois } : {}), ...(l.origem === 'extrato' && txt(l.doBanco, 80) ? { doBanco: txt(l.doBanco, 80) } : {}) })).sort((a, b) => a.data.localeCompare(b.data)).slice(-MAX_LANC);
  D.regrasGasto = Object.fromEntries(Object.entries(x.regrasGasto && typeof x.regrasGasto === 'object' ? x.regrasGasto : {}).filter(([k, v]) => chaveOk(k) && idOk(v)).slice(-500));
  D.guardados = lista(x.guardados).filter(l => idOk(l.id) && dataOk(l.data) && (l.caixinha === true || !CAIXINHA.test(txt(l.desc, 80))) && num(l.valor) && Math.abs(+l.valor) <= 1e8).map(l => ({ id: l.id, data: l.data, valor: +l.valor, desc: txt(l.desc, 80), ...(l.nada ? { nada: true } : {}), ...(num(l.fora) > 0 && +l.fora <= +l.valor ? { fora: +l.fora } : {}), ...(l.caixinha === true ? { caixinha: true } : {}) })).sort((a, b) => a.data.localeCompare(b.data)).slice(-MAX_LANC);
  /* versão 0.9: envio para corretora que entrou como gasto ("Pix para Clear Corretora") é a pessoa investindo. Passa para o guardado */
  const inv = D.lancamentos.filter(l => l.origem === 'extrato' && ['outros', 'pessoas'].includes(l.cat) && ehCorretora(limpo(l.desc.replace(/^Pix para /, ''))));
  if (inv.length) {
    const ids = new Set(inv.map(l => l.id));
    D.lancamentos = D.lancamentos.filter(l => !ids.has(l.id));
    D.guardados = [...D.guardados, ...inv.map(l => ({ id: l.id, data: l.data, valor: l.valor, desc: l.desc.replace(/^Pix para /, '') }))].sort((a, b) => a.data.localeCompare(b.data)).slice(-MAX_LANC);
    inv.forEach(l => { const k = chaveDe(l.desc); if (k && ['outros', 'pessoas'].includes(D.regrasGasto[k])) delete D.regrasGasto[k]; });
    movidas = inv.length;
  }
  /* extrato importado antes da versão 0.4: tira CPF e conta do texto e tenta reconhecer de novo o que ficou em "Outros" */
  D.lancamentos.filter(l => l.origem === 'extrato' && descAntiga(l.desc)).forEach(l => {
    const antes = chaveDe(l.desc), q = quemRecebeu(l.desc), k = chaveDe(q.desc); l.desc = q.desc;
    if (k && Object.hasOwn(D.regrasGasto, antes)) D.regrasGasto[k] = D.regrasGasto[antes];
    if (l.cat === 'outros' && !q.corretora) { const r = reconhecer(l.desc, D.orcamento, D.regrasGasto, q); if (r.cat !== 'meu') l.cat = r.cat; }
  });
  if (D.lancamentos.some(l => l.cat === 'pessoas')) comPessoas(D.orcamento);
  const vct = new Set();
  D.contas = lista(x.contas).filter(c => idOk(c.id) && !vct.has(c.id) && vct.add(c.id) && txt(c.nome) && num(c.valor) > 0).slice(0, 60).map(c => ({
    id: c.id, nome: txt(c.nome), valor: din(c.valor), dia: Math.round(faixa(num(c.dia), 1, 31) ?? 1), cat: idOk(c.cat) ? c.cat : 'contas', chave: txt(c.chave, 80),
    pagas: Object.fromEntries(Object.entries(c.pagas && typeof c.pagas === 'object' ? c.pagas : {}).filter(([m, v]) => mesOk(m) && idOk(v)).sort(([a], [b]) => a.localeCompare(b)).slice(-24)),
    ...(c.auto ? { auto: true, desde: dataOk(c.desde) ? c.desde : null } : {}), ...(dataOk(c.espera) ? { espera: c.espera } : {}),
    ...(dataOk(c.uma) ? { uma: c.uma, ...(codBoleto(c.codigo) ? { codigo: c.codigo } : {}) } : {}),
    ...(!c.uma && c.boleto && mesOk(c.boleto.mes) && dataOk(c.boleto.data) && num(c.boleto.valor) > 0 ? { boleto: { mes: c.boleto.mes, data: c.boleto.data, valor: din(c.boleto.valor), ...(codBoleto(c.boleto.codigo) ? { codigo: c.boleto.codigo } : {}) } } : {}),
  })).filter(c => !c.uma || diasEntre(c.uma, hojeISO()) <= 90);   /* boleto antigo sai da lista; o gasto fica */
  const vcc = new Set(), diaDe = v => Math.round(faixa(num(v), 1, 31) ?? 1);
  D.cartoes = lista(x.cartoes).filter(c => idOk(c.id) && !vcc.has(c.id) && vcc.add(c.id) && txt(c.nome, 30)).slice(0, 12).map(c => ({
    id: c.id, nome: txt(c.nome, 30), limite: num(c.limite) > 0 ? din(c.limite) : null, fecha: diaDe(c.fecha), vence: diaDe(c.vence), ...(c.semDatas === true ? { semDatas: true } : {}), ...(/^[a-z0-9]{1,14}$/.test(c.banco || '') ? { banco: c.banco } : {}), ...(c.preto === true ? { preto: true } : {}), cor: CORES_DESEJO.includes(c.cor) ? c.cor : 'roxo', ...(c.auto === true ? { auto: true, desde: dataOk(c.desde) ? c.desde : hojeISO() } : {}),
    antes: mesOk(c.antes?.mes) && num(c.antes.valor) > 0 ? { mes: c.antes.mes, valor: din(c.antes.valor) } : null,
    pagas: Object.fromEntries(Object.entries(c.pagas && typeof c.pagas === 'object' ? c.pagas : {}).filter(([m, v]) => mesOk(m) && dataOk(v?.em) && num(v.valor) >= 0).sort(([a], [b]) => a.localeCompare(b)).slice(-24).map(([m, v]) => [m, { em: v.em, valor: din(v.valor) }])),
  }));
  const vcp = new Set();
  D.compras = lista(x.compras).filter(p => idOk(p.id) && !vcp.has(p.id) && vcp.add(p.id) && dataOk(p.data) && num(p.valor) > 0 && +p.valor <= 1e8 && Number.isInteger(p.n) && p.n >= 2 && p.n <= 48).slice(-200).map(p => ({
    id: p.id, desc: txt(p.desc, 60) || 'Compra parcelada', valor: +p.valor, n: p.n, data: p.data, cat: idOk(p.cat) ? p.cat : 'outros', cartao: vcc.has(p.cartao) ? p.cartao : null, ate: Number.isInteger(p.ate) ? faixa(p.ate, 0, p.n) : 0, ...(num(p.parcela) > 0 ? { parcela: +p.parcela } : {}),
  }));
  D.lancamentos.forEach(l => { if (l.cartao && !vcc.has(l.cartao)) delete l.cartao; });
  const dd = x.dois;
  D.dois = dd && /^[0-9A-HJKMNP-TV-Z-]{39}$/.test(dd.codigo || '') && idOk(dd.eu) ? { codigo: dd.codigo, eu: dd.eu, nome: txt(dd.nome, 20) || 'Eu', desde: dataOk(dd.desde) ? dd.desde : hojeISO(), cats: (Array.isArray(dd.cats) ? dd.cats : []).filter(idOk).slice(0, 30) } : null;
  const idsL = new Set(D.lancamentos.map(l => l.id)), idsC = new Set(D.contas.map(c => c.id));
  D.conferir = lista(x.conferir).filter(k => idsL.has(k?.id) && idsC.has(k.conta) && mesOk(k.mes) && dataOk(k.em)).slice(-20).map(k => ({ id: k.id, conta: k.conta, mes: k.mes, em: k.em }));
  /* ja: gastos do próprio dia do saldo que já estavam nele. Sem a lista (versão antiga), vale tudo o que havia naquele dia */
  D.caixa = num(x.caixa?.valor) != null && dataOk(x.caixa.em) ? { valor: faixa(num(x.caixa.valor), -1e9, 1e9), em: x.caixa.em, ja: Array.isArray(x.caixa.ja) ? x.caixa.ja.filter(idOk).slice(0, 300) : D.lancamentos.filter(l => l.data === x.caixa.em).map(l => l.id) } : null;
  const vdv = new Set();
  D.dividas = lista(x.dividas).filter(d => idOk(d.id) && !vdv.has(d.id) && vdv.add(d.id) && num(d.saldo) > 0).slice(0, 30).map(d => ({
    id: d.id, nome: txt(d.nome) || 'Dívida', tipo: Object.hasOwn(TIPOS_DIVIDA, d.tipo) ? d.tipo : 'outra', saldo: din(d.saldo), juros: faixa(num(d.juros), 0, 40), parcela: din(d.parcela), quitada: dataOk(d.quitada) ? d.quitada : null,
  }));
  D.sugestoes = Object.fromEntries(Object.entries(x.sugestoes && typeof x.sugestoes === 'object' ? x.sugestoes : {}).filter(([k, v]) => chaveOk(k) && dataOk(v)).slice(-60));
  D.extrato = { em: dataOk(x.extrato?.em) ? x.extrato.em : null, depois: dataOk(x.extrato?.depois) ? x.extrato.depois : null, banco: idOk(x.extrato?.banco) ? x.extrato.banco : null, pix: lista(x.extrato?.pix).filter(p => Array.isArray(p) && dataOk(p[0]) && dataOk(p[1]) && p[0] <= p[1]).slice(-60).map(p => [p[0], p[1]]) };
  D.quemManda = Object.fromEntries(Object.entries(x.quemManda && typeof x.quemManda === 'object' ? x.quemManda : {}).filter(([k, v]) => chaveOk(k) && ['trabalho', 'meu'].includes(v)).slice(-300));
  D.acompanhar = (Array.isArray(x.acompanhar) ? x.acompanhar : []).filter(c => typeof c === 'string' && codigoOk(c)).slice(0, 30);
  D.passos = [...new Set((Array.isArray(x.passos) ? x.passos : []).filter(idOk))].slice(0, 10);
  D.lidos = (Array.isArray(x.lidos) ? x.lidos : []).filter(idOk);
  Object.entries(x.fotos || {}).forEach(([m, f]) => { if (mesOk(m) && num(f?.total) != null) D.fotos[m] = { total: +f.total }; });
  const vds = new Set();
  D.desejos = lista(x.desejos).filter(d => idOk(d.id) && !vds.has(d.id) && vds.add(d.id) && txt(d.nome) && num(d.alvo) > 0).slice(0, 40).map(d => ({
    id: d.id, nome: txt(d.nome, 40), alvo: din(d.alvo), guardado: din(d.guardado), criado: dataOk(d.criado) ? d.criado : hojeISO(), comprado: dataOk(d.comprado) ? d.comprado : null, ...(dataOk(d.ult) ? { ult: d.ult } : {}), ...(mesOk(d.ate) ? { ate: d.ate, porMes: din(d.porMes) || 0 } : {}), ...(dataOk(d.ini?.em) ? { ini: { em: d.ini.em, tem: din(d.ini.tem) || 0 } } : {}), ...(['EUR', 'USD'].includes(d.moeda) ? { moeda: d.moeda } : {}),
    ic: ICONES_DESEJO.includes(d.ic) ? d.ic : 'coracao', cor: CORES_DESEJO.includes(d.cor) ? d.cor : 'roxo',
  }));
  const vrc = new Set();
  D.racha = lista(x.racha).filter(r => idOk(r.id) && !vrc.has(r.id) && vrc.add(r.id) && txt(r.pessoa) && num(r.valor) > 0 && dataOk(r.data)).slice(-200).map(r => ({
    id: r.id, pessoa: txt(r.pessoa, 40), valor: din(r.valor), motivo: txt(r.motivo, 60), data: r.data, pago: dataOk(r.pago) ? r.pago : null,
    tipo: ['racha', 'emprestei', 'devo'].includes(r.tipo) ? r.tipo : 'racha', prazo: dataOk(r.prazo) ? r.prazo : null,
    ...(Number.isInteger(r.n) && r.n >= 2 && r.n <= 120 && num(r.parcela) > 0 ? { n: r.n, feitas: Math.min(r.n, Math.max(0, Math.floor(num(r.feitas) || 0))), parcela: din(r.parcela), ...(r.dia >= 1 && r.dia <= 31 ? { dia: Math.floor(r.dia) } : {}) } : {}), ...(typeof r.gasta === 'string' && chaveOk(r.gasta) ? { gasta: r.gasta.slice(0, 30) } : {}),
  }));
  const nomesOk = v => [...new Set((Array.isArray(v) ? v : []).map(n => txt(n, 40)).filter(Boolean))].slice(0, 20);
  const vro = new Set();
  D.roles = lista(x.roles).filter(r => idOk(r.id) && !vro.has(r.id) && vro.add(r.id) && txt(r.nome) && dataOk(r.data)).slice(-30).map(r => {
    const pessoas = nomesOk(r.pessoas), quem = new Set(['eu', ...pessoas]);
    return { id: r.id, tipo: r.tipo === 'vaquinha' ? 'vaquinha' : 'role', nome: txt(r.nome, 40), data: r.data, pessoas,
      contas: lista(r.contas).filter(c => idOk(c.id) && num(c.valor) > 0 && quem.has(c.pagou)).slice(0, 60).map(c => ({ id: c.id, desc: txt(c.desc, 40), valor: din(c.valor), pagou: c.pagou })),
      alvo: num(r.alvo) > 0 ? din(r.alvo) : null, pagos: nomesOk(r.pagos).filter(n => pessoas.includes(n)), fechado: dataOk(r.fechado) ? r.fechado : null };
  });
  const vpa = new Set();
  D.partilhas = lista(x.partilhas).filter(p => idOk(p.id) && !vpa.has(p.id) && vpa.add(p.id) && txt(p.nome) && num(p.valor) > 0).slice(0, 20).map(p => {
    const pessoas = nomesOk(p.pessoas);
    return { id: p.id, nome: txt(p.nome, 40), valor: din(p.valor), dia: Math.round(faixa(num(p.dia), 1, 31) ?? 1), pessoas, criado: dataOk(p.criado) ? p.criado : hojeISO(),
      pagos: Object.fromEntries(Object.entries(p.pagos && typeof p.pagos === 'object' ? p.pagos : {}).filter(([m]) => mesOk(m)).slice(-24).map(([m, L]) => [m, nomesOk(L).filter(n => pessoas.includes(n))])) };
  });
  const ma = x.metasAno, TM = ['reserva', 'guardar', 'limite', 'juntar'];
  const metasOk = ma && lista(ma.metas).filter(m => idOk(m.id) && (m.tipo === 'propria' ? txt(m.nome, 60) : TM.includes(m.tipo) && num(m.valor) > 0));
  if (ma && Number.isInteger(ma.ano) && ma.ano >= 2020 && ma.ano <= 2100 && metasOk.length) D.metasAno = {
    ano: ma.ano, desde: mesOk(ma.desde) ? ma.desde : null, metas: metasOk.slice(0, 30).map(m => m.tipo === 'propria' ? { id: m.id, tipo: 'propria', nome: txt(m.nome, 60), valor: num(m.valor) > 0 ? faixa(num(m.valor), 0, 1e9) : null, ate: mesOk(m.ate) ? m.ate : null, minimo: null, tem: faixa(num(m.tem), 0, 1e9) ?? 0, feita: m.feita === true } : ({
      id: m.id, tipo: m.tipo, valor: faixa(num(m.valor), 0, 1e9), ate: mesOk(m.ate) ? m.ate : null, minimo: m.minimo == null ? null : Math.round(faixa(num(m.minimo), 1, 12) ?? 10),
    })),
  };
  D.salario = num(x.salario?.valor) > 0 && mesOk(x.salario.desde) ? { valor: Math.min(1e7, +x.salario.valor), desde: x.salario.desde, caixa0: faixa(num(x.salario.caixa0), -1e9, 1e9) ?? 0 } : null;
  const ven = new Set();
  D.caixinha = ['reserva', 'dia'].includes(x.caixinha) ? x.caixinha : null;
  D.entradas = lista(x.entradas).filter(e => idOk(e.id) && !ven.has(e.id) && ven.add(e.id) && dataOk(e.data) && num(e.valor) > 0 && +e.valor <= 1e8).slice(-3000).map(e => ({ id: e.id, data: e.data, valor: +e.valor, desc: txt(e.desc, 60), ...(TIPOS_EXTRA.includes(e.tipo) ? { tipo: e.tipo } : {}), ...(e.origem === 'extrato' ? { origem: 'extrato' } : {}), ...(e.tipo === 'pessoa' && D.lancamentos.some(l => l.id === e.de && l.bruto) ? { de: e.de } : {}) })).sort((a, b) => a.data.localeCompare(b.data));
  const vdf = new Set();
  D.desafios = lista(x.desafios).filter(d => idOk(d.id) && !vdf.has(d.id) && vdf.add(d.id) && ['52', 'troco', 'sem'].includes(d.tipo) && dataOk(d.inicio)).slice(-20).map(d => ({
    id: d.id, tipo: d.tipo, inicio: d.inicio, ...(d.tipo === '52' ? { mult: [1, 2, 5, 10].includes(+d.mult) ? +d.mult : 1, feitos: [...new Set((Array.isArray(d.feitos) ? d.feitos : []).map(Number).filter(k => Number.isInteger(k) && k >= 1 && k <= 52))] } : {}),
    ...(d.tipo === 'sem' && idOk(d.cat) ? { cat: d.cat } : {}), ...(idOk(d.desejo) ? { desejo: d.desejo } : {}), guardado: faixa(num(d.guardado), 0, 1e8) ?? 0, ...(dataOk(d.fim) ? { fim: d.fim } : {}),
  })).filter(d => d.tipo !== 'sem' || d.cat);
  D.economias = lista(x.economias).filter(e => idOk(e.id) && txt(e.desc) && num(e.valor) > 0 && dataOk(e.data)).slice(-60).map(e => ({ id: e.id, desc: txt(e.desc, 60), valor: Math.min(1e6, +e.valor), data: e.data }));
  const pg = x.planoGastos, idsPg = L => (Array.isArray(L) ? L : []).filter(i => D.orcamento.some(c => c.id === i));
  const reaisPg = o => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, v]) => D.orcamento.some(c => c.id === k) && num(v) >= 0 && +v <= 1e8).map(([k, v]) => [k, +v]));
  D.planoGastos = pg && typeof pg === 'object' && dataOk(pg.em) ? { em: pg.em, paga: idsPg(pg.paga), fica: idsPg(pg.fica), ...(pg.alvos && pg.base ? { fixos: reaisPg(pg.fixos), varia: reaisPg(pg.varia), alvos: reaisPg(pg.alvos), base: reaisPg(pg.base), pct: faixa(num(pg.pct), 0, 90) ?? 0 } : {}) } : null;
  D.semGasto = [...new Set((Array.isArray(x.semGasto) ? x.semGasto : []).filter(dataOk))].sort().slice(-400);
  D.notas = Object.fromEntries(Object.entries(x.notas && typeof x.notas === 'object' ? x.notas : {}).filter(([k, v]) => /^\d{4}-(0[1-9]|1[0-2])$/.test(k) && Number.isInteger(v) && v >= 0 && v <= 1000).sort().slice(-36));
  const dsf = x.desafio && typeof x.desafio === 'object' ? x.desafio : {};
  D.desafio = { chave: /^[a-f0-9]{64}$/.test(dsf.chave || '') ? dsf.chave : null,
    grupos: (Array.isArray(dsf.grupos) ? dsf.grupos : []).filter(g => g && /^[a-z2-9]{10}$/.test(g.id)).filter((g, i, L) => L.findIndex(o => o.id === g.id) === i).slice(0, 5)
      .map(g => ({ id: g.id, nome: String(g.nome || 'Desafio').slice(0, 30), apelido: String(g.apelido || '').slice(0, 20), entrou: dataOk(g.entrou) ? g.entrou : null })) };
  const NIV = ['facil', 'media', 'dificil'];
  D.missoes = Object.fromEntries(Object.entries(x.missoes && typeof x.missoes === 'object' ? x.missoes : {}).filter(([k, g]) => dataOk(k) && g && Array.isArray(g.o)).sort().slice(-16).map(([k, g]) => {
    const o = g.o.filter(m => m && /^[a-zA-Z]{1,20}$/.test(m.t) && NIV.includes(m.v) && Number.isFinite(+m.n)).slice(0, 3).map(m => ({ t: m.t, v: m.v, n: +m.n, ...(typeof m.c === 'string' && m.c.length <= 60 ? { c: m.c } : {}) }));
    return [k, { o, e: o.some(m => m.t === g.e) ? g.e : null }];
  }));
  D.vistos = Object.fromEntries(Object.entries(x.vistos && typeof x.vistos === 'object' ? x.vistos : {}).filter(([k, v]) => chaveOk(k) && typeof v === 'string' && v.length <= 20).slice(-40));
  const vistos = new Set(), pad = Object.fromEntries(PAINEL_PADRAO.map(c => [c.id, c]));
  /* painel guardado antes da versão 0.2: os cartões mudaram, então começa pelo padrão novo */
  const salvo = lista(x.painel), pn = (salvo.some(c => c.id === 'plano') ? [] : salvo).filter(c => Object.hasOwn(pad, c.id) && !vistos.has(c.id) && vistos.add(c.id))
    .map(c => ({ id: c.id, tam: Object.hasOwn(CONFIG.tamanhos, c.tam) ? +c.tam : pad[c.id].tam, on: !!c.on }));
  D.painel = [...pn, ...PAINEL_PADRAO.filter(c => !vistos.has(c.id)).map(c => ({ ...c, on: pn.length && !NOVOS.has(c.id) ? false : c.on }))];
  if (!vistos.has('contas')) { const [c] = D.painel.splice(D.painel.findIndex(x => x.id === 'contas'), 1); D.painel.splice(D.painel.findIndex(x => x.id === 'vivo') + 1, 0, c); }   // ao lado dos gastos, como no painel de fábrica
  /* campo que este Tino não conhece: fica guardado como veio, em vez de sumir */
  for (const k of Object.keys(x)) if (!Object.hasOwn(D, k) && !['__proto__', 'simples'].includes(k)) D[k] = x[k];   /* 'simples' saiu na 0.2 */
  return D;
}
/* listas que encolheram na leitura. Mudar de lugar (gasto que virou guardado) e boleto antigo que saiu não contam como perda */
export function oQueFaltou(x, D) {
  const n = (o, k) => Array.isArray(o?.[k]) ? o[k].length : 0, F = ['classes', 'ativos', 'movimentos', 'metas', 'meses', 'orcamento', 'cartoes', 'compras', 'dividas', 'desejos', 'racha', 'roles', 'partilhas', 'entradas', 'desafios', 'economias'].filter(k => n(D, k) < n(x, k));
  if (n(D, 'lancamentos') + n(D, 'guardados') < n(x, 'lancamentos') + n(x, 'guardados')) F.push('lancamentos');
  if (n(D, 'contas') < (Array.isArray(x?.contas) ? x.contas.filter(c => !c?.uma).length : 0)) F.push('contas');
  return F;
}

/* garante a categoria "Pix para pessoas" na lista */
export const comPessoas = cats => { if (!cats.some(c => c.id === 'pessoas') && cats.length < 30) { const { dica, ...c } = CONFIG.gastoPessoas, i = cats.findIndex(x => x.id === 'outros'); cats.splice(i < 0 ? cats.length : i, 0, { ...c, limite: null }); } return cats; };
export function carregar() {
  S.travado = false; S.faltou = []; S.cru = null;
  try {
    S.cru = localStorage.getItem(CONFIG.chaveDados); const x = Armazem.ler();
    /* outra aba já usa um Tino mais novo: mostra o que dá, sem gravar por cima */
    if (num(x?.formato) > FORMATO) { S.D = normalizar({ ...x, formato: FORMATO }); S.travado = true; return; }
    S.D = x ? normalizar(x) : modelo(); if (x) S.faltou = oQueFaltou(x, S.D); S.movidas = movidas; if (movidas) salvar();
  } catch (e) {
    S.erroDados = e.message; S.D = modelo();
    /* guarda o que não deu para ler, para poder recuperar, em vez de gravar por cima */
    try { localStorage.setItem(CONFIG.chaveDados + ':com-erro', localStorage.getItem(CONFIG.chaveDados) || ''); } catch (x) { /* sem armazenamento */ }
  }
}
/* devolve true se gravou. Se o navegador recusar (sem espaço, modo restrito), quem chamou avisa */
/* quem quer saber de cada gravação (o backup, em cofre.js) se inscreve aqui */
export const aoSalvar = new Set();
export function salvar() {
  try {
    if (S.travado || +localStorage.getItem(CH_FORMATO) > FORMATO) { S.travado = true; return false; }
    Armazem.gravar(S.D); localStorage.setItem(CH_FORMATO, String(FORMATO)); S.erroDados = null;
  } catch (e) { return false; }
  aoSalvar.forEach(f => { try { f(); } catch (e) { /* um ouvinte com erro não impede o salvar */ } });
  return true;
}
export const copia = () => JSON.stringify(S.D);
export function restaurar(json) { S.D = normalizar(JSON.parse(json)); return salvar(); }

export const classeDe = id => S.D.classes.find(c => c.id === id);
export const ativoDe = id => S.D.ativos.find(a => a.id === id);
export const corDe = c => `var(--${c?.cor || 'k8'})`;
export function corLivre(classes) {
  const u = new Set(classes.map(c => c.cor));
  return CONFIG.cores.find(c => !u.has(c)) || CONFIG.cores[classes.length % CONFIG.cores.length];
}

/* ---------- pessoa fictícia, para conhecer o app sem digitar nada. Os números são inventados ---------- */
export function exemplo() {
  /* um jovem de 19 anos: estágio de R$ 1.400, freela de vez em quando, mora com os pais e ajuda em casa.
     Guarda R$ 200 por mês: primeiro a reserva, depois a viagem com a galera */
  const D = modelo(), h = hojeISO(), mes = mesDe(h), em = (n, dia) => `${addMes(mes, n)}-${dia}`;
  D.pronto = true; D.exemplo = true;
  D.plano = { aporteMensal: 200, diaAporte: 5, rendimento: 4, tolerancia: 5, rendaDesejada: 3000 };
  D.classes = [
    { id: 'ex-res', nome: 'Reserva', cor: 'k1', alvo: null, primeiroAte: 2100 },
    { id: 'ex-via', nome: 'Viagem com a galera', cor: 'k5', alvo: null, primeiroAte: null },
    { id: 'ex-rf', nome: 'Renda fixa', cor: 'k2', alvo: 100, primeiroAte: null },
  ];
  D.ativos = [
    { id: 'ex-1', nome: 'Minha reserva', classe: 'ex-res', instituicao: 'Banco A', modo: 'valor' },
    { id: 'ex-5', nome: 'Viagem', classe: 'ex-via', instituicao: 'Banco A', modo: 'valor' },
    { id: 'ex-2', nome: 'CDB', classe: 'ex-rf', instituicao: 'Banco B', modo: 'valor' },
  ];
  let k = 0;
  const mv = (ativo, data, tipo, valor, qtd, extra) => D.movimentos.push({ id: 'ex-m' + k++, ativo, data, tipo, valor: Math.round(valor * 100) / 100, ...(qtd ? { qtd } : {}), ...extra });
  mv('ex-1', em(-7, '20'), 'compra', 300, 0, { inicial: true }); mv('ex-2', em(-7, '20'), 'compra', 200, 0, { inicial: true });
  /* seis meses seguindo o plano. Num deles o freela não veio e guardou menos */
  let r = 300, v = 0;
  for (let i = -6; i < 0; i++) {
    const [a, b] = i === -6 ? [200, 0] : i === -4 ? [80, 20] : [150, 50];
    r = (r + a) * 1.008; v = (v + b) * 1.008;
    mv('ex-1', em(i, '05'), 'compra', a); if (b) mv('ex-5', em(i, '05'), 'compra', b);
    mv('ex-1', em(i, '28'), 'saldo', r); if (v) mv('ex-5', em(i, '28'), 'saldo', v); mv('ex-2', em(i, '28'), 'saldo', 200 * 1.009 ** (i + 7));
    const x = [0, 20, -15, 25, 5, -10][i + 6], freela = [250, 0, 0, 400, 150, 300][i + 6];
    D.meses.push({ mes: addMes(mes, i), renda: 1400, extra: freela, divida: 0, meta: 200, gastos: { moradia: 150, contas: 45, comida: 160 + x, transporte: 130, saude: 40, lazer: [220, 200, 160, 210, 180, 170][i + 6], delivery: [170, 150, 120, 140, 110, 115][i + 6], compras: [120, 60, 50, 150, 80, 70][i + 6], assinaturas: 32, outros: 30 } });
  }
  if (em(0, '05') <= h) { mv('ex-1', em(0, '05'), 'compra', 150); mv('ex-5', em(0, '05'), 'compra', 50); }   // o deste mês já foi guardado
  D.orcamento = D.orcamento.map(c => ({ ...c, limite: { moradia: 150, contas: 50, comida: 170, transporte: 130, saude: 40, lazer: 180, delivery: 110, compras: 80, assinaturas: 35, outros: 30 }[c.id] ?? null }));
  /* gastos anotados: só os que já aconteceram até hoje */
  const gasto = (n, dia, valor, cat, desc) => { const d = em(n, String(dia).padStart(2, '0')); if (d <= h) D.lancamentos.push({ id: 'ex-l' + k++, data: d, valor, cat, desc, origem: 'mao' }); };
  for (let i = -3; i <= 0; i++) { gasto(i, 8, 11.9, 'assinaturas', 'Música (plano estudante)'); gasto(i, 10, 14.97, 'assinaturas', 'Streaming dividido'); }
  for (let i = -2; i < 0; i++) [[3, 14, 'comida', 'Lanche na facul'], [9, 18.5, 'transporte', 'Uber'], [16, 14, 'comida', 'Lanche na facul'], [23, 18.5, 'transporte', 'Uber']].forEach(x => gasto(i, ...x));
  [[1, 14, 'comida', 'Lanche na facul'], [2, 18.5, 'transporte', 'Uber'], [3, 120, 'transporte', 'Recarga do bilhete'], [4, 38, 'delivery', 'Lanche pelo app'], [5, 150, 'moradia', 'Ajuda em casa'], [6, 25, 'lazer', 'Sinuca com a galera'],
    [8, 14.5, 'comida', 'Açaí'], [9, 59.9, 'compras', 'Camiseta'], [11, 32, 'delivery', 'Pizza dividida'], [12, 14, 'comida', 'Lanche na facul'], [13, 60, 'lazer', 'Ingresso do show'], [16, 22, 'comida', 'Padaria'],
    [18, 35, 'delivery', 'Hambúrguer'], [19, 28, 'lazer', 'Cinema'], [20, 18.5, 'transporte', 'Uber'], [21, 16, 'comida', 'Lanche na facul'], [23, 40, 'lazer', 'Festa da turma'], [27, 45, 'compras', 'Presente de amigo secreto']].forEach(x => gasto(0, ...x));
  D.lancamentos.sort((a, b) => a.data.localeCompare(b.data));
  /* o que entrou no mês: a bolsa do estágio e um freela */
  D.entradas = [[5, 1400, 'Bolsa do estágio'], [12, 250, 'Freela: arte pra uma loja']].map(([dia, valor, desc], i) => ({ id: 'ex-e' + i, data: em(0, String(dia).padStart(2, '0')), valor, desc })).filter(e => e.data <= h);
  const pago = dia => dia < +hojeISO().slice(8) ? { [mes]: 'antes' } : {};
  D.contas = [['Ajuda em casa', 150, 5, 'moradia'], ['Música', 11.9, 8, 'assinaturas'], ['Celular', 45, 15, 'contas'], ['Academia', 69.9, 25, 'saude']].map(([nome, valor, dia, cat], i) => ({ id: 'ex-c' + i, nome, valor, dia, cat, chave: '', pagas: pago(dia) }));
  /* contas automáticas: a última que já venceu aparece em "O Tino lançou sozinho" */
  D.contas.forEach(c => { if (c.cat !== 'moradia') { c.auto = true; c.desde = em(-1, '01'); } });
  const ult = D.contas.find(c => c.nome === 'Celular' && c.dia < +hojeISO().slice(8));
  if (ult) { D.lancamentos.push({ id: 'ex-auto', data: em(0, String(ult.dia).padStart(2, '0')), valor: ult.valor, cat: ult.cat, desc: ult.nome, origem: 'auto' }); ult.pagas = { ...ult.pagas, [mes]: 'ex-auto' }; D.conferir = [{ id: 'ex-auto', conta: ult.id, mes, em: hojeISO() }]; D.lancamentos.sort((a, b) => a.data.localeCompare(b.data)); }
  /* um cartão com uma compra parcelada e o delivery do mês */
  D.cartoes = [{ id: 'ex-cc', nome: 'Cartão roxo', limite: 800, fecha: 28, vence: 5, cor: 'roxo', antes: null, pagas: {} }];
  D.compras = [{ id: 'ex-cp', desc: 'Fone de ouvido', valor: 180, n: 6, data: em(-1, '03'), cat: 'compras', cartao: 'ex-cc', ate: 0 }];
  D.lancamentos.forEach(l => { if (l.cat === 'delivery') l.cartao = 'ex-cc'; }); lancarParcelas(D, h);
  for (const m of [addMes(mes, -1), mes]) D.cartoes[0].pagas[m] = { em: `${m}-05`, valor: 0 };
  D.caixa = { valor: 380, em: hojeISO(), ja: [] };
  D.metas = [
    { id: 'ex-g2', nome: 'Viagem com a galera', valor: 1500, prazo: addMes(mes, 7), conta: 'classe:ex-via' },
    { id: 'ex-g1', nome: 'Primeiros R$ 5 mil', valor: 5000, prazo: null, conta: 'tudo' },
  ];
  D.guia = { renda: 1400, tipo: 'fixa', sobra: null, divida: 'nao', risco: 'medio', meses: null, ritmo: 'medio', valor: null, reserva: 'ex-res', objetivo: 'ex-via', meta: 'ex-g2',
    gastos: { moradia: 150, contas: 45, comida: 170, transporte: 130, saude: 40, lazer: 190, delivery: 130, compras: 90, assinaturas: 32, outros: 30 }, falta: 'sobra', novos: {}, fixas: null };
  D.desejos = [{ id: 'ex-d1', nome: 'Tênis novo', alvo: 400, guardado: 260, criado: em(-2, '10'), comprado: null, ic: 'sacola', cor: 'coral' }, { id: 'ex-d2', nome: 'Fone sem fio', alvo: 250, guardado: 60, criado: em(-1, '02'), comprado: null, ic: 'musica', cor: 'azul' }];
  D.desafios = [{ id: 'ex-ds1', tipo: '52', inicio: em(0, '01'), mult: 1, feitos: [1, 2], desejo: 'ex-d1', guardado: 0 }];
  D.racha = [{ id: 'ex-r1', pessoa: 'Ana', valor: 16, motivo: 'pizza dividida', data: em(0, '11'), pago: null, tipo: 'racha', prazo: null },
    { id: 'ex-r2', pessoa: 'Bruno', valor: 9.25, motivo: 'Uber dividido', data: em(-1, '20'), pago: em(-1, '22'), tipo: 'racha', prazo: null },
    { id: 'ex-r3', pessoa: 'Diego', valor: 30, motivo: 'empréstimo', data: em(0, '02'), pago: null, tipo: 'emprestei', prazo: em(1, '05') },
    { id: 'ex-r4', pessoa: 'Carol', valor: 22, motivo: 'ingresso do cinema', data: em(0, '01'), pago: null, tipo: 'devo', prazo: null }].filter(x => x.data <= h);
  D.roles = [{ id: 'ex-ro1', tipo: 'role', nome: 'Praia no feriado', data: em(0, '01'), pessoas: ['Ana', 'Bruno'], fechado: null, alvo: null, pagos: [],
    contas: [{ id: 'ex-c1', desc: 'Gasolina', valor: 120, pagou: 'eu' }, { id: 'ex-c2', desc: 'Almoço', valor: 150, pagou: 'Ana' }, { id: 'ex-c3', desc: 'Açaí', valor: 36, pagou: 'Bruno' }] }];
  D.partilhas = [{ id: 'ex-p1', nome: 'Streaming', valor: 44.9, dia: 10, pessoas: ['Ana', 'Bruno'], pagos: { [mes]: ['Ana'] }, criado: em(-2, '10') }];
  return D;
}
