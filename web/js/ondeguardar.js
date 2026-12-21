/* "Onde guardar": o que existe em cada nível de risco, explicado, e o "Confere essa oferta".
   Regra (CVM): explica tipos de investimento e características. Nunca diz qual escolher, nunca cita banco ou marca,
   nunca sugere porcentagem de divisão. Os textos falam "costuma", "confira", "a escolha é sua". */
import { comparar, aliquotaIR } from './calculos.js';

export const NIVEIS = {
  seguro: { nome: 'Mais seguro', curto: 'Seguro', frase: 'O valor quase não cai. Rende menos, mas dá pra dormir tranquilo.', cor: 'menta', icone: 'escudo' },
  medio: { nome: 'Médio', curto: 'Médio', frase: 'Pode oscilar no caminho. Levado até o prazo certo, costuma render mais que o seguro.', cor: 'azul', icone: 'tendencia' },
  arriscado: { nome: 'Mais arriscado', curto: 'Arriscado', frase: 'Sobe e desce bastante. Pode ganhar mais, e pode perder. Pede tempo e estômago.', cor: 'coral', icone: 'fogo' },
};

/* liquidez: 'diaria' (tira no mesmo dia ou no seguinte), 'vencimento' (só no fim, ou com perda antes), 'varia', 'pregao' (vende em dia útil, pelo preço do dia) */
export const TIPOS = [
  { id: 'tesouro-selic', nivel: 'seguro', nome: 'Tesouro Selic', oque: 'Você empresta pro governo e recebe a taxa Selic. É o investimento de menor risco do país.', risco: 'Muito baixo', liquidez: 'diaria', tirar: 'Em 1 dia útil, sem perder o que rendeu', fgc: 'Não precisa: quem garante é o Tesouro Nacional', ir: 'Sim, menos quanto mais tempo fica', minimo: 'Uma fração do título, normalmente menos de R$ 200', artigo: 'selic', termo: 'Tesouro Selic', comparar: true },
  { id: 'cdb-diario', nivel: 'seguro', nome: 'CDB com liquidez diária', oque: 'Você empresta pro banco e ele paga uma parte do CDI. Muito banco digital chama de "caixinha" ou "cofrinho".', risco: 'Baixo', liquidez: 'diaria', tirar: 'Quando quiser (confira se é "liquidez diária")', fgc: 'Sim, até R$ 250 mil por banco', ir: 'Sim, menos quanto mais tempo fica', minimo: 'Costuma ser R$ 1', artigo: 'cdb', termo: 'CDB', comparar: true },
  { id: 'conta-rende', nivel: 'seguro', nome: 'Conta que rende', oque: 'O saldo da conta rende sozinho. Por trás, quase sempre é um CDB ou um título.', risco: 'Baixo', liquidez: 'diaria', tirar: 'Quando quiser', fgc: 'Quase sempre, confira no app do banco', ir: 'Sim, menos quanto mais tempo fica', minimo: 'Qualquer valor', termo: 'Liquidez', comparar: true },
  { id: 'poupanca', nivel: 'seguro', nome: 'Poupança', oque: 'A mais conhecida. Fica aqui pra comparar: hoje costuma render menos que as outras deste nível.', risco: 'Muito baixo', liquidez: 'diaria', tirar: 'Quando quiser, mas só rende no "aniversário" do mês', fgc: 'Sim, até R$ 250 mil por banco', ir: 'Não tem', minimo: 'R$ 1', artigo: 'poupanca', comparar: true },
  { id: 'tesouro-ipca', nivel: 'medio', nome: 'Tesouro IPCA+', oque: 'Paga a inflação mais uma taxa fixa. Protege o dinheiro de perder valor no longo prazo.', risco: 'Baixo se ficar até o vencimento. No caminho o preço sobe e desce', liquidez: 'vencimento', tirar: 'Em 1 dia útil, mas antes do vencimento pode valer menos', fgc: 'Não precisa: quem garante é o Tesouro Nacional', ir: 'Sim, menos quanto mais tempo fica', minimo: 'Uma fração do título', artigo: 'ipca', termo: 'Marcação a mercado', comparar: true },
  { id: 'tesouro-pre', nivel: 'medio', nome: 'Tesouro Prefixado', oque: 'Você sabe no dia da compra quanto vai receber no vencimento.', risco: 'Baixo se ficar até o vencimento. No caminho o preço sobe e desce', liquidez: 'vencimento', tirar: 'Em 1 dia útil, mas antes do vencimento pode valer menos', fgc: 'Não precisa: quem garante é o Tesouro Nacional', ir: 'Sim, menos quanto mais tempo fica', minimo: 'Uma fração do título', termo: 'Prefixado', comparar: true },
  { id: 'cdb-prazo', nivel: 'medio', nome: 'CDB de prazo maior', oque: 'CDB que só libera no vencimento. Em troca de esperar, costuma pagar mais.', risco: 'Baixo, mas o dinheiro fica preso até a data', liquidez: 'vencimento', tirar: 'Só no vencimento', fgc: 'Sim, até R$ 250 mil por banco', ir: 'Sim, menos quanto mais tempo fica', minimo: 'Varia de R$ 1 a alguns milhares', artigo: 'cdb', termo: 'Vencimento', comparar: true },
  { id: 'lci-lca', nivel: 'medio', nome: 'LCI e LCA', oque: 'Parecidas com o CDB, mas o dinheiro financia imóveis ou o agro. Pra pessoa física, não têm imposto.', risco: 'Baixo, com prazo mínimo antes de tirar', liquidez: 'vencimento', tirar: 'Só depois de um prazo mínimo (carência)', fgc: 'Sim, até R$ 250 mil por banco', ir: 'Não tem', minimo: 'Varia bastante', termo: 'FGC', comparar: true },
  { id: 'fundo-rf', nivel: 'medio', nome: 'Fundo de renda fixa', oque: 'Um gestor junta o dinheiro de muita gente e compra títulos. Cobra uma taxa por isso.', risco: 'Baixo a médio, depende do que o fundo compra', liquidez: 'varia', tirar: 'Depende do fundo: de 1 a 30 dias ou mais', fgc: 'Não tem', ir: 'Sim, e tem o "come-cotas" duas vezes por ano', minimo: 'Varia', artigo: 'comecotas', termo: 'Renda fixa' },
  { id: 'acoes', nivel: 'arriscado', nome: 'Ações', oque: 'Um pedacinho de uma empresa. Se a empresa vai bem, a ação tende a subir; se vai mal, cai.', risco: 'Alto: pode cair bastante, até perder dinheiro', liquidez: 'pregao', tirar: 'Vende em dia útil, pelo preço do dia', fgc: 'Não tem', ir: 'Sim, sobre o lucro quando vende, com regras próprias', minimo: 'O preço de uma ação (dá pra comprar fração)', termo: 'Ação' },
  { id: 'fii', nivel: 'arriscado', nome: 'Fundos imobiliários', oque: 'Cotas de prédios, galpões ou shoppings. Costumam pagar uma parte do aluguel todo mês.', risco: 'Médio a alto: o preço da cota sobe e desce', liquidez: 'pregao', tirar: 'Vende em dia útil, pelo preço do dia', fgc: 'Não tem', ir: 'Tem regras próprias, confira antes', minimo: 'O preço de uma cota', termo: 'Fundo imobiliário' },
  { id: 'etf', nivel: 'arriscado', nome: 'ETF (fundo de índice)', oque: 'Uma cota que carrega um monte de ações de uma vez, seguindo um índice. Espalha o risco.', risco: 'Alto, mas menor que apostar numa empresa só', liquidez: 'pregao', tirar: 'Vende em dia útil, pelo preço do dia', fgc: 'Não tem', ir: 'Sim, sobre o lucro quando vende', minimo: 'O preço de uma cota', artigo: 'etf', termo: 'ETF' },
  { id: 'cripto', nivel: 'arriscado', nome: 'Criptomoedas', oque: 'Moedas digitais. Mudam de preço muito rápido e não têm nenhuma garantia. É onde mais acontece golpe.', risco: 'Muito alto: pode cair muito em poucos dias', liquidez: 'varia', tirar: 'Depende da plataforma', fgc: 'Não tem', ir: 'Tem regras próprias, confira antes', minimo: 'Qualquer valor' },
];
export const tiposDo = n => TIPOS.filter(t => t.nivel === n);

/* o que cada objetivo do plano precisa ter. Regra geral, igual para todo mundo com aquele objetivo */
export function precisaDe(tipo, meses = null) {
  if (tipo === 'reserva') return { t: 'Reserva pra emergência', precisa: 'Tirar no mesmo dia, sem perder valor', nivel: 'seguro', filtro: 'diaria' };
  if (meses != null && meses <= 24) return { t: null, precisa: `Estar inteiro na data (${meses <= 1 ? 'já' : `daqui a ${meses} meses`}), sem sustos no caminho`, nivel: 'seguro', filtro: null };
  if (meses != null && meses <= 60) return { t: null, precisa: 'Render mais que a inflação até a data; um pouco de oscilação no caminho tudo bem', nivel: 'medio', filtro: null };
  return { t: null, precisa: 'Tempo longo: aguenta oscilar no caminho, se a reserva já estiver pronta', nivel: 'medio', filtro: null };
}

/* ---------- Confere essa oferta ---------- */
const n = s => parseFloat(String(s).replace(',', '.'));
/* lê o que a pessoa escreveu: "CDB 100% do CDI, liquidez diária, 2 anos" */
export function lerOferta(txt) {
  const t = String(txt || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!t.trim()) return null;
  const tipo = /\blci\b/.test(t) ? 'lci' : /\blca\b/.test(t) ? 'lca' : /poupanca/.test(t) ? 'poupanca' : /tesouro.*selic|selic/.test(t) && !/cdi/.test(t) ? 'tesouro-selic'
    : /tesouro.*ipca|ipca/.test(t) ? 'ipca' : /tesouro.*pre|prefixado/.test(t) ? 'pre' : /\b(cdb|rdb|lc|caixinha|cofrinho|porquinho|conta)\b/.test(t) ? 'cdb' : null;
  let indexador = null, taxa = null, m;
  if ((m = t.match(/(\d+(?:[.,]\d+)?)\s*%?\s*(?:do\s+)?cdi/))) { indexador = 'cdi'; taxa = n(m[1]); }
  else if ((m = t.match(/ipca\s*\+\s*(\d+(?:[.,]\d+)?)/))) { indexador = 'ipca'; taxa = n(m[1]); }
  else if ((m = t.match(/(\d+(?:[.,]\d+)?)\s*%\s*(?:a\.?\s?a\.?|ao ano|por ano)/))) { indexador = 'pre'; taxa = n(m[1]); }
  else if (tipo === 'tesouro-selic') { indexador = 'selic'; taxa = (m = t.match(/selic\s*\+\s*(\d+(?:[.,]\d+)?)/)) ? n(m[1]) : 0; }
  else if (tipo === 'poupanca') indexador = 'poupanca';
  const liquidez = /liquidez\s+diaria|qualquer (hora|momento|dia)|resgate (imediato|diario)|d\s*\+\s*0|diaria/.test(t) ? 'diaria' : /vencimento|carencia|so no final|no final/.test(t) ? 'vencimento' : null;
  let prazoMeses = null;
  if ((m = t.match(/(\d+(?:[.,]\d+)?)\s*(anos?|meses|mes|dias)/))) { const v = n(m[1]); prazoMeses = /ano/.test(m[2]) ? Math.round(v * 12) : /dia/.test(m[2]) ? Math.max(1, Math.round(v / 30.42)) : Math.round(v); }
  return { tipo: tipo || (indexador === 'cdi' ? 'cdb' : null), indexador, taxa, liquidez, prazoMeses };
}
/* c: dados de mercado (cdi, selic, ipcaEsp, poupanca, selicT). Devolve quanto rende em reais e o checklist, sem julgar se é boa */
export function conferirOferta(o, valor, c) {
  if (!o || !c || c.cdi == null) return null;
  const anual = o.indexador === 'cdi' && o.taxa > 0 ? c.cdi * o.taxa / 100 : o.indexador === 'ipca' && c.ipcaEsp != null ? ((1 + c.ipcaEsp / 100) * (1 + o.taxa / 100) - 1) * 100
    : o.indexador === 'pre' ? o.taxa : o.indexador === 'selic' ? c.selic + (o.taxa || 0) : o.indexador === 'poupanca' ? c.poupanca : null;
  if (anual == null || !(anual > 0)) return { falta: 'taxa' };
  const isento = ['lci', 'lca', 'poupanca'].includes(o.tipo);
  const prazos = [6, 12, 24].filter(p => !o.prazoMeses || p <= Math.max(o.prazoMeses, 6));
  const linhas = prazos.map(meses => {
    const L = comparar(valor, meses, [{ id: 'oferta', anual, isento }, ...(c.poupanca != null ? [{ id: 'poupanca', anual: c.poupanca, isento: true }] : []), { id: 'selic', anual: c.selic + (c.selicT?.taxa || 0) }]);
    const by = id => L.find(x => x.id === id);
    return { meses, oferta: by('oferta').liquido, poupanca: by('poupanca')?.liquido ?? null, selic: by('selic').liquido, ir: isento ? 0 : aliquotaIR(Math.round(meses * 30.42)) };
  });
  const garantia = ['cdb', 'lci', 'lca', 'poupanca'].includes(o.tipo) ? 'Tem FGC: até R$ 250 mil por banco, se o banco quebrar' : ['tesouro-selic', 'ipca', 'pre'].includes(o.tipo) && o.tipo !== 'cdb' ? 'Garantido pelo Tesouro Nacional (não é FGC)' : 'Não deu pra saber: pergunte se tem FGC';
  const tirar = o.liquidez === 'diaria' ? 'Dá pra tirar quando quiser' : o.liquidez === 'vencimento' ? `O dinheiro fica preso${o.prazoMeses ? ` por ${o.prazoMeses >= 12 && o.prazoMeses % 12 === 0 ? `${o.prazoMeses / 12} ano${o.prazoMeses > 12 ? 's' : ''}` : `${o.prazoMeses} meses`}` : ' até o vencimento'}` : 'Não diz quando dá pra tirar: pergunte se tem liquidez diária';
  const imposto = isento ? 'Sem imposto de renda' : `Tem imposto de renda: ${linhas.map(l => `${String(l.ir).replace('.', ',')}% em ${l.meses < 12 ? `${l.meses} meses` : `${l.meses / 12} ano${l.meses > 12 ? 's' : ''}`}`).join(', ')}`;
  /* taxa muito acima do comum é sinal de alerta (golpe ou instituição frágil). É um fato sobre a taxa, não um conselho */
  const estranha = (o.indexador === 'cdi' && o.taxa > 140) || (o.indexador === 'pre' && anual > c.cdi + 8) || (o.indexador === 'ipca' && o.taxa > 10);
  return { anual, isento, linhas, check: { garantia, tirar, imposto }, estranha };
}

/* ---------- a pergunta do começo e as opções do Fechar o mês ---------- */
export const RISCOS = ['seguro', 'medio', 'arriscado'];
const ORDEM = { seguro: 0, medio: 1, arriscado: 2 };
const NOMES_PARTE = { reserva: 'Reserva pra emergência', objetivo: 'Seu objetivo', longo: 'Longo prazo' };
/* d: quanto do mês vai para cada parte do plano. risco: o que a pessoa respondeu (null = ainda não respondeu, mostra o seguro).
   A reserva fica sempre no seguro, com liquidez diária; o objetivo segue o prazo, sem passar do nível escolhido; o longo prazo usa o nível escolhido. */
export function opcoesDoMes({ divisao = {}, risco = null, objetivoMeses = null, nomeObjetivo = null, cara = false } = {}) {
  if (cara) return [];
  const teto = risco || 'seguro', ate = n => ORDEM[n] <= ORDEM[teto] ? n : teto, L = [];
  const parte = (id, nivel, filtro, nome) => {
    const v = divisao[id] || 0; if (!(v > 0.5)) return;
    const tipos = tiposDo(nivel).filter(t => t.id !== 'poupanca' && (!filtro || t.liquidez === filtro)).slice(0, 3);
    const igual = L.find(x => x.nivel === nivel && x.tipos.map(t => t.id).join() === tipos.map(t => t.id).join());   // mesmas opções: um bloco só
    if (igual) { igual.nome += ` e ${(nome || NOMES_PARTE[id]).replace(/^Seu /, 'seu ')}`; igual.valor += v; igual.id += `+${id}`; return; }
    L.push({ id, nome: nome || NOMES_PARTE[id], valor: v, nivel, tipos });
  };
  parte('reserva', 'seguro', 'diaria');
  parte('objetivo', ate(precisaDe('objetivo', objetivoMeses ?? 24).nivel), null, nomeObjetivo);
  parte('longo', teto, null);
  return L;
}
