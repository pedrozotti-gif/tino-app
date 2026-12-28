/* O que o Tino faz, e quando contar isso para a pessoa. Funções puras (testadas em testes/descobrir.test.mjs).
   O que ela já abriu, dispensou ou respondeu fica só neste aparelho, fora dos dados dela:
   { uso: { id: dia }, nao: { id: dia }, vi: { id: dia em que a dica apareceu }, sug: { id, em }, novo: dia em que começou, quer: grupo ou 'nada' } */
import { diasEntre } from './calculos.js';

export const DIAS_ENTRE = 3, DIAS_NAO = 90, DIAS_REPETE = 30;
/* cada grupo é uma vontade. comece: a função que aparece logo depois de a pessoa dizer que é isso que quer */
export const GRUPOS = [
  { id: 'guardar', ic: 'moeda', cor: 'menta', t: 'Guardar dinheiro', x: 'Desejos, desafios e o seu plano', comece: 'desejos' },
  { id: 'gastos', ic: 'recibo', cor: 'roxo', t: 'Controlar os gastos', x: 'Contas, cartão, assinaturas e o mês', comece: 'contas' },
  { id: 'dividir', ic: 'pessoas', cor: 'azul', t: 'Dividir com alguém', x: 'Amigos, viagens e a casa de vocês', comece: 'dividir' },
  { id: 'anotar', ic: 'raio', cor: 'ambar', t: 'Anotar sem esforço', x: 'Por mensagem, extrato ou aviso do banco', comece: 'extrato' },
  { id: 'aprender', ic: 'aprenda', cor: 'rosa', t: 'Aprender', x: 'Reserva, juros e onde guardar', comece: 'aprenda' },
];
/* a: o que o toque faz (tela ou ação). k: outras palavras para a busca. ja: os dados mostram que a pessoa já usa */
const tem = k => D => !!D[k]?.length;
export const FUNCOES = [
  { id: 'desejos', g: 'guardar', ic: 'coracao', a: ['acao', 'desejo-novo'], t: 'Juntar para um desejo', c: 'Criar um desejo', x: 'Diga o que é e o preço. O Tino mostra quanto falta', k: 'comprar sonho objetivo tênis meta', ja: tem('desejos') },
  { id: 'plano', g: 'guardar', ic: 'plano', a: ['ir', 'plano'], t: 'Meu plano', x: 'Quanto guardar por mês e quando chega lá', k: 'reserva renda quanto guardar', ja: D => !!D.guia },
  { id: 'desafios', g: 'guardar', ic: 'estrela', a: ['ir', 'desafios'], t: 'Desafios de guardar', x: '52 semanas, guardar o troco e outros', k: 'jogo semanas amigos troco grupo', ja: tem('desafios') },
  { id: 'metasano', g: 'guardar', ic: 'bandeira', a: ['ir', 'metasano'], t: 'Metas do ano', x: 'Escolha as prontas ou crie a sua', k: 'criar metas objetivos ano', ja: D => !!D.metasAno },
  { id: 'futuro', g: 'guardar', ic: 'enviar', a: ['ir', 'futuro'], t: 'Daqui a 10 anos', x: 'Quanto você pode ter, e uma carta do seu eu do futuro', k: 'projeção futuro carta 10 anos' },
  { id: 'contas', g: 'gastos', ic: 'calendario', a: ['ir', 'contas'], t: 'Contas e saldo', x: 'O que vence e quanto sobra até o salário', k: 'saldo conta boleto vencer pagar luz aluguel', ja: tem('contas') },
  { id: 'cartoes', g: 'gastos', ic: 'cartao', a: ['ir', 'cartoes'], t: 'Cartão e parcelas', x: 'A fatura, o limite e os próximos meses', k: 'cartão crédito fatura limite parcela parcelado fechamento vencimento', ja: tem('cartoes') },
  { id: 'posso', g: 'gastos', ic: 'sacola', a: ['acao', 'posso'], t: 'Posso comprar?', x: 'Veja se cabe no mês antes de gastar', k: 'comprar cabe horas de trabalho preço' },
  { id: 'mes', g: 'gastos', ic: 'tendencia', a: ['ir', 'mes'], t: 'Meu mês', x: 'Quanto entrou, gastou e guardou, a nota e as missões', k: 'nota missão missões semana fogo ofensiva lembrete resumo' },
  { id: 'raiox', g: 'gastos', ic: 'painel', a: ['ir', 'raiox'], t: 'Gastos por categoria', x: 'Para onde vai o dinheiro', k: 'categoria gráfico mercado delivery raio x' },
  { id: 'vazamentos', g: 'gastos', ic: 'gota', a: ['ir', 'vazamentos'], t: 'Assinaturas e cobranças', c: 'Assinaturas', x: 'Assinaturas, preços que subiram e cobranças repetidas', k: 'netflix spotify assinatura cobrança repetida aumento escapando cancelar' },
  { id: 'organizar', g: 'gastos', ic: 'lista', a: ['acao', 'organizar'], t: 'Organizar o extrato', x: 'Pix sem nome e o que o Tino não reconheceu', k: 'extrato pix revisar organizar' },
  { id: 'dividas', g: 'gastos', ic: 'fogo', a: ['ir', 'dividas'], t: 'Sair das dívidas', x: 'Qual pagar primeiro e quando você fica livre', k: 'dívida empréstimo juros rotativo quitar', ja: tem('dividas') },
  { id: 'salario', g: 'gastos', ic: 'maoMoeda', a: ['ir', 'salario'], t: 'Renda que varia', x: 'Um salário fixo para você, mesmo ganhando diferente', k: 'freela salário renda varia comissão caixa', ja: D => !!D.salario },
  { id: 'fechar', g: 'gastos', ic: 'fechar', a: ['ir', 'fechar'], t: 'Fechar o mês', x: 'Um minuto para ver como foi', k: 'fechar resumo mês', ja: tem('meses') },
  { id: 'historico', g: 'gastos', ic: 'historico', a: ['ir', 'historico'], t: 'Histórico', x: 'Mês a mês, desde o começo', k: 'passado meses antigos' },
  { id: 'retro', g: 'gastos', ic: 'festa', a: ['ir', 'retro'], t: 'Retrospectiva', x: 'Para onde foi o dinheiro, em poucas telas', k: 'retrospectiva ano resumo wrapped' },
  { id: 'dividir', g: 'dividir', ic: 'dividir', a: ['acao', 'racha-novo'], t: 'Dividir uma conta', x: 'O Tino faz a conta e escreve a cobrança', k: 'racha pizza bar cobrar pix qr amigos', ja: tem('racha') },
  { id: 'role', g: 'dividir', ic: 'aviao', a: ['acao', 'role-novo'], t: 'Viagem ou rolê', x: 'Várias contas, um acerto só no fim', k: 'viagem role rolê churrasco festa grupo', ja: tem('roles') },
  { id: 'vaquinha', g: 'dividir', ic: 'presente', a: ['acao', 'vaquinha-novo'], t: 'Vaquinha', x: 'Quem já pagou e quanto falta', k: 'vaquinha presente juntar', ja: D => !!D.roles?.some(r => r.tipo === 'vaquinha') },
  { id: 'partilha', g: 'dividir', ic: 'tv', a: ['acao', 'partilha-nova'], t: 'Assinatura dividida', x: 'O Tino lembra de cobrar todo mês', k: 'netflix spotify streaming família dividir assinatura', ja: tem('partilhas') },
  { id: 'dois', g: 'dividir', ic: 'casa', a: ['ir', 'dois'], t: 'Tino a dois', x: 'Um sonho juntos e as contas da casa', k: 'casal namorado namorada família apê república juntos casa', ja: D => !!D.dois },
  { id: 'emprestei', g: 'dividir', ic: 'maoMoeda', a: ['acao', 'emprestei-novo'], t: 'Emprestei dinheiro', x: 'Para não esquecer quem te deve', k: 'emprestei emprestar devendo devo cobrar', ja: D => !!D.racha?.some(r => r.tipo === 'emprestei') },
  { id: 'auto', g: 'anotar', ic: 'conversa', a: ['ir', 'auto'], t: 'Atalho e mensagens', x: 'Anote sem abrir o Tino', k: 'whatsapp telegram bot automático sozinho agenda lembrete aviso notificação banco débito atalho iphone central de controle apple pay instalar celular' },
  { id: 'extrato', g: 'anotar', ic: 'subir', a: ['acao', 'extrato-guia'], t: 'Trazer o extrato do banco', c: 'Trazer o extrato', x: 'Todos os gastos do mês de uma vez', k: 'extrato importar ofx csv pdf foto nubank itaú inter', ja: D => !!D.extrato?.em },
  { id: 'colar', g: 'anotar', ic: 'copiar', a: ['acao', 'colar'], t: 'Colar o aviso do banco', x: 'Copie a mensagem da compra e cole aqui', k: 'sms notificação aviso colar compra' },
  { id: 'boleto', g: 'anotar', ic: 'recibo', a: ['acao', 'boleto-novo'], t: 'Guardar um boleto', x: 'O Tino lê o valor e o dia, e avisa antes', k: 'boleto código de barras conta vencimento' },
  { id: 'aprenda', g: 'aprender', ic: 'livro', a: ['ir', 'aprenda'], t: 'Aprenda', x: 'Reserva, juros, Tesouro: sem complicação', k: 'aprender reserva juros tesouro cdb' },
  { id: 'onde', g: 'aprender', ic: 'escudo', a: ['ir', 'onde'], t: 'Onde guardar', x: 'Seguro, médio ou arriscado, e confere uma oferta', k: 'onde investir guardar seguro risco arriscado ações oferta cdb lci tesouro' },
  { id: 'comparar', g: 'aprender', ic: 'comparar', a: ['ir', 'comparar'], t: 'Comparar onde guardar', x: 'Quanto rende em cada lugar', k: 'rende cdb poupança tesouro comparar' },
  { id: 'radar', g: 'aprender', ic: 'radar', a: ['ir', 'radar'], t: 'Juros, inflação e dólar', x: 'Os números do Brasil hoje', k: 'selic ipca inflação dólar juros' },
];
const POR_ID = Object.fromEntries(FUNCOES.map(f => [f.id, f]));
export const funcao = id => POR_ID[id];
/* a função que uma tela ou ação abre, para marcar como usada */
export const funcaoDe = (tipo, valor) => FUNCOES.find(f => f.a[0] === tipo && f.a[1] === valor)?.id || null;
export const jaUsa = (f, D, E) => !!(E.uso?.[f.id] || f.ja?.(D));

/* até três funções que ela ainda não abriu: primeiro as do que ela disse que quer */
const VITRINE = ['dividir', 'posso', 'desejos', 'extrato', 'dois', 'cartoes', 'vazamentos', 'desafios', 'contas', 'onde', 'partilha', 'role', 'futuro', 'boleto', 'raiox', 'metasano'];
export function novas(D, E, n = 3) {
  const L = VITRINE.map(id => POR_ID[id]).filter(f => !jaUsa(f, D, E));
  return [...L.filter(f => f.g === E.quer), ...L.filter(f => f.g !== E.quer)].slice(0, n);
}

/* ---------- a dica na hora certa ----------
   Cada uma olha o que acabou de acontecer. Devolve { t, x, b (texto do botão), v (valor), motivo } ou null. A ordem é a de importância */
const STREAMING = /netflix|spotify|disney|hbo|\bmax\b|youtube|prime|globoplay|deezer|crunchyroll/i;
const recentes = (D, hoje, n) => D.lancamentos.filter(l => { const d = diasEntre(l.data, hoje); return d >= 0 && d <= n; }).sort((a, b) => b.data.localeCompare(a.data) || b.valor - a.valor);
const HORA = {
  dividir: (D, hoje, { r }) => {
    const R = recentes(D, hoje, 2), pix = R.find(l => l.cat === 'pessoas' && l.valor >= 20), fora = R.find(l => ['lazer', 'delivery'].includes(l.cat) && l.valor >= 80), l = pix || fora; if (!l) return null;
    return { t: pix ? `Pix de ${r(l.valor)}: foi conta dividida?` : `${r(l.valor)} fora de casa: vai dividir?`, x: 'Se você pagou por mais gente, o Tino guarda quem te deve e já escreve a cobrança.', b: 'Dividir', v: l.valor, motivo: pix ? '' : l.desc || '' };
  },
  cartoes: D => D.compras?.some(c => c.n > 1) ? { t: 'Comprou parcelado?', x: 'Cadastre o cartão e veja quanto dos próximos meses já está comprometido.', b: 'Pôr o cartão' } : null,
  partilha: (D, hoje, { e }) => { const l = recentes(D, hoje, 35).find(x => STREAMING.test(x.desc || '')); return l ? { t: `Divide ${e(l.desc.slice(0, 30))} com alguém?`, x: 'O Tino lembra todo mês quem ainda não pagou a parte dele.', b: 'Dividir a assinatura' } : null; },
  dois: (D, hoje, { e }) => { const c = {}; (D.racha || []).forEach(r => { c[r.pessoa] = (c[r.pessoa] || 0) + 1; }); const p = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return p?.[1] >= 3 ? { t: `Você e ${e(p[0])} dividem bastante`, x: 'No Tino a dois, vocês juntam para um sonho e veem as contas da casa no mesmo lugar.', b: 'Conhecer' } : null; },
  posso: (D, hoje, { r }) => { const l = recentes(D, hoje, 3).find(x => x.cat === 'compras' && x.valor >= 150); return l ? { t: 'Na próxima compra, pergunte antes', x: `Você anotou uma de ${r(l.valor)}. O Tino diz se a próxima cabe no mês.`, b: 'Posso comprar?' } : null; },
  desejos: D => D.movimentos?.filter(m => m.valor > 0).length >= 3 ? { t: 'Para o que você está guardando?', x: 'Diga o que é e o preço. O Tino mostra quanto falta.', b: 'Criar um desejo' } : null,
  onde: (D, hoje, { total }) => total >= 300 ? { t: 'O que você guardou está rendendo?', x: 'Veja, sem complicação, o que é seguro e quanto rende em cada lugar.', b: 'Ver onde guardar' } : null,
};
/* logo depois da resposta do primeiro dia */
const COMECE = {
  desejos: { t: 'Escolha a primeira coisa', x: 'Diga o que você quer comprar e o preço. O Tino mostra quanto falta.', b: 'Criar um desejo' },
  contas: { t: 'Comece pelas contas que vencem', x: 'Com aluguel, luz e internet aqui, o Tino avisa antes e diz quanto sobra.', b: 'Pôr as contas' },
  dividir: { t: 'Tem alguma conta para dividir?', x: 'Diga o valor e com quem. O Tino faz a conta e escreve a cobrança.', b: 'Dividir uma conta' },
  extrato: { t: 'Traga o extrato do banco', x: 'Entram todos os gastos do mês, sem anotar um por um.', b: 'Ver como' },
};
const faz = (D, hoje, E, id, ctx) => { const f = POR_ID[id]; if (!f || jaUsa(f, D, E)) return null; const n = E.nao?.[id]; if (n && diasEntre(n, hoje) < DIAS_NAO) return null; const x = (E.sug?.id === id && E.sug.comece && COMECE[id]) || HORA[id]?.(D, hoje, ctx); return x ? { id, a: f.a, ic: f.ic, ...x } : null; };
/* a dica de agora ou null. No máximo uma a cada 3 dias: a que já apareceu continua até ser usada, dispensada ou o prazo passar */
export function dica(D, hoje, E, ctx) {
  if (E.sug && diasEntre(E.sug.em, hoje) < DIAS_ENTRE) return faz(D, hoje, E, E.sug.id, ctx);
  for (const id of Object.keys(HORA)) {
    if (E.vi?.[id] && diasEntre(E.vi[id], hoje) < DIAS_REPETE) continue;
    const x = faz(D, hoje, { ...E, sug: null }, id, ctx); if (x) return x;
  }
  return null;
}
/* o que muda na anotação quando a dica aparece, é dispensada, ou a pessoa responde o que quer */
export const apareceu = (E, id, hoje) => E.sug?.id === id && diasEntre(E.sug.em, hoje) < DIAS_ENTRE ? E : { ...E, sug: { id, em: hoje }, vi: { ...E.vi, [id]: hoje } };
export const dispensou = (E, id, hoje) => ({ ...E, nao: { ...E.nao, [id]: hoje } });
export function escolheu(E, g, hoje) {
  const c = GRUPOS.find(x => x.id === g)?.comece; if (!c || !COMECE[c] || g === 'anotar') return { ...E, quer: g };
  return { ...E, quer: g, sug: { id: c, em: hoje, comece: true }, vi: { ...E.vi, [c]: hoje } };
}
