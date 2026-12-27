/* As missões da semana (domingo a sábado): um cardápio de 3 (fácil, média e difícil), montado com os dados da pessoa.
   A pessoa escolhe uma até quarta; sem escolha, vale a fácil. Só contas, sem tela (testadas em testes/ofensiva.test.mjs).
   O cardápio de cada semana fica guardado em D.missoes[sábado] = { o: [{ t, v, n, c? }], e: tipo escolhido ou null }. */
import { poteDoDia, doDia, diaMais } from './dia.js';
import { ehFixa, porOrganizar } from './gastos.js';

export const PTS = { facil: 10, media: 18, dificil: 25 };
export const NIVEL_NOME = { facil: 'Fácil', media: 'Média', dificil: 'Difícil' };
const NIVEIS = ['facil', 'media', 'dificil'];
const ORIGENS = new Set(['mao', 'bot', 'atalho', 'aviso']);
const cent = v => Math.round(v * 100) / 100;
export const semanaDe = sabado => Array.from({ length: 7 }, (_, i) => diaMais(sabado, i - 6));
export const sabadoDe = d => { let s = d; while (new Date(s + 'T12:00').getDay() !== 6) s = diaMais(s, 1); return s; };

/* ---------- o que já aconteceu ---------- */
function presentes(D) {
  const s = new Set(D.semGasto || []);
  for (const l of D.lancamentos || []) if (ORIGENS.has(l.origem || 'mao')) s.add(l.data);
  return s;
}
const variavel = (D, l) => !ehFixa(D, l.cat) && l.origem !== 'estimativa';
const gastoEntre = (D, ini, fim, cat = null) => cent((D.lancamentos || []).filter(l => l.data >= ini && l.data <= fim && variavel(D, l) && (!cat || l.cat === cat)).reduce((s, l) => s + l.valor, 0));
const temCat = (D, d, cat) => (D.lancamentos || []).some(l => l.data === d && l.cat === cat);
const limiteEm = (D, dia) => poteDoDia(D, dia).limDia;
function maiorSeguida(dias, ok) { let m = 0, a = 0; for (const d of dias) { a = ok(d) ? a + 1 : 0; m = Math.max(m, a); } return m; }
function guardouEm(D, d) {
  return (D.movimentos || []).some(m => m.data === d && m.tipo === 'compra' && !m.inicial && !String(m.id).startsWith('ext-'))
    || (D.guardados || []).some(g => g.data === d && g.valor - (g.fora || 0) > 0 && !g.nada)
    || (D.desejos || []).some(w => w.ult === d);
}

/* ---------- os tipos de missão ---------- */
/* niveis: o alvo de cada nível (só os níveis em que o tipo aparece). precisa: o que a semana tem que ter. fim: só fecha no sábado */
export const TIPOS = {
  anotar: { grupo: 'constancia', niveis: { facil: 5, media: 6, dificil: 7 }, max: 7, titulo: n => n === 7 ? 'Anote em todos os dias da semana' : `Anote em ${n} dias da semana` },
  zerar: { grupo: 'gastos', niveis: { facil: 1, media: 2, dificil: 3 }, max: 4, titulo: n => n === 1 ? 'Tenha 1 dia sem gastar' : `Tenha ${n} dias sem gastar` },
  zerarSeguidos: { grupo: 'gastos', niveis: { media: 2, dificil: 3 }, max: 4, titulo: n => `Fique ${n} dias seguidos sem gastar` },
  limite: { grupo: 'gastos', precisa: 'limite', niveis: { facil: 4, media: 5, dificil: 7 }, max: 7, titulo: n => n === 7 ? 'Fique no limite do dia a semana inteira' : `Fique no limite do dia em ${n} dias` },
  fds: { grupo: 'gastos', precisa: 'limite', niveis: { media: 2 }, titulo: () => 'Fique no limite no sábado e no domingo' },
  menosCat: { grupo: 'gastos', precisa: 'cat', niveis: { media: 0, dificil: 30 }, max: 50, fim: true, titulo: (n, c) => n ? `Gaste ${n}% menos com ${c} que na semana passada` : `Gaste menos com ${c} que na semana passada` },
  semCat: { grupo: 'gastos', precisa: 'cat', niveis: { facil: 2, media: 3, dificil: 5 }, max: 7, titulo: (n, c) => `Fique ${n} dias seguidos sem gastar com ${c}` },
  semanaMenos: { grupo: 'gastos', precisa: 'semana', niveis: { media: 0, dificil: 15 }, max: 30, fim: true, titulo: n => n ? `Gaste ${n}% menos que na semana passada` : 'Gaste menos que na semana passada' },
  guardar: { grupo: 'guardar', niveis: { facil: 1, media: 2, dificil: 3 }, max: 4, ir: 'guardar', titulo: n => n === 1 ? 'Guarde qualquer valor esta semana' : `Guarde dinheiro em ${n} dias diferentes da semana` },
  desejo: { grupo: 'guardar', precisa: 'desejo', niveis: { facil: 1 }, ir: 'guardar', titulo: (n, c) => `Ponha algum valor no desejo "${c}"` },
  dividir: { grupo: 'amigos', niveis: { facil: 1, dificil: 2 }, ir: 'racha', titulo: n => n === 1 ? 'Divida uma conta ou um rolê pelo Tino' : `Divida ${n} contas ou rolês pelo Tino` },
  acertar: { grupo: 'amigos', precisa: 'aberto', niveis: { media: 1 }, ir: 'racha', titulo: (n, c) => `Acerte a conta com ${c}` },
  revisar: { grupo: 'organizar', niveis: { facil: 1 }, acao: 'ver-semana', titulo: () => 'Veja o resumo da sua semana' },
  organizar: { grupo: 'organizar', precisa: 'organizar', niveis: { media: 1 }, ir: 'gastos', titulo: () => 'Dê uma categoria aos gastos sem categoria' },
  cortar: { grupo: 'organizar', niveis: { dificil: 1 }, ir: 'vazamentos', titulo: () => 'Corte um gasto que se repete' },
};

/* o nome que aparece no título: a categoria, o desejo ou a pessoa */
export function nomeDe(D, m) {
  if (m.t === 'menosCat' || m.t === 'semCat') return (D.orcamento || []).find(c => c.id === m.c)?.nome || 'essa categoria';
  if (m.t === 'desejo') return (D.desejos || []).find(w => w.id === m.c)?.nome || 'seu desejo';
  return m.c || '';
}
export const tituloDe = (D, m) => TIPOS[m.t].titulo(m.n, nomeDe(D, m));

/* ---------- o cardápio da semana ---------- */
function sorteio(semente) { let a = semente >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const numeroDaSemana = sab => Math.floor(Date.UTC(+sab.slice(0, 4), +sab.slice(5, 7) - 1, +sab.slice(8)) / 864e5 / 7);

/* o que a semana permite, olhando só para o que aconteceu ANTES dela (assim o cardápio não muda no meio da semana) */
export function contexto(D, sabado) {
  const dom = diaMais(sabado, -6), antes = diaMais(dom, -1), pres = presentes(D);
  const cats = {};
  (D.lancamentos || []).filter(l => l.data >= diaMais(dom, -14) && l.data <= antes && variavel(D, l) && !['outros', 'pessoas'].includes(l.cat)).forEach(l => { (cats[l.cat] ||= { v: 0, n: 0 }); cats[l.cat].v += l.valor; cats[l.cat].n++; });
  const cat = Object.entries(cats).filter(([, x]) => x.n >= 2 && x.v >= 20).sort((a, b) => b[1].v - a[1].v)[0]?.[0] || null;
  const semAnt = semanaDe(antes), diasAnt = semAnt.filter(d => pres.has(d)).length;
  const desejo = (D.desejos || []).find(w => !w.comprado && w.guardado < w.alvo && (w.criado || '') < dom);
  const aberto = (D.racha || []).find(r => r.data < dom && (!r.pago || r.pago >= dom));
  return {
    limite: limiteEm(D, dom) != null, cat, semana: diasAnt >= 3 && gastoEntre(D, semAnt[0], antes) > 0,
    desejo: desejo?.id || null, aberto: aberto?.pessoa || null,
    organizar: porOrganizar({ ...D, lancamentos: (D.lancamentos || []).filter(l => l.data < dom) }).length > 0,
  };
}
const ALVO_DE = { cat: 'cat', desejo: 'desejo', aberto: 'aberto' };

/* forte: cumpriu a difícil em 2 das 3 semanas anteriores (os alvos sobem um pouco) */
function forte(D, sabado) {
  let n = 0;
  for (const k of [7, 14, 21]) {
    const s = diaMais(sabado, -k), g = D.missoes?.[s];
    const m = g?.o?.find(x => x.v === 'dificil');
    if (m && g.e === m.t && checar(D, m, s, diaMais(s, 1)).feito) n++;
  }
  return n >= 2;
}
/* na semana em que a pessoa começou não cabem todos os dias: missão impossível não aparece */
function cabe(D, sabado, t, n) {
  const ini = D.vistos?.inicio, dias = ini ? semanaDe(sabado).filter(d => d >= ini).length : 7; if (dias >= 7) return true;
  return ['anotar', 'zerar', 'zerarSeguidos', 'limite', 'semCat'].includes(t) ? n <= dias : t === 'fds' ? false : ['menosCat', 'semanaMenos'].includes(t) ? dias >= 3 : true;
}
export function montarCardapio(D, sabado) {
  const ctx = contexto(D, sabado), rnd = sorteio(numeroDaSemana(sabado) * 7919 + 17);
  const tipos = k => (D.missoes?.[diaMais(sabado, -k)]?.o || []).map(m => m.t);
  const ultima = new Set(tipos(7)), recentes = new Set([...ultima, ...tipos(14)]);
  const sobe = forte(D, sabado);
  /* testa todos os trios (um de cada nível, grupos diferentes) e fica com o que menos repete; o sorteio desempata */
  const pool = v => Object.entries(TIPOS).filter(([, T]) => T.niveis[v] != null).map(([t, T]) => ({ t, T, r: rnd() })).filter(x => (!x.T.precisa || ctx[x.T.precisa]) && cabe(D, sabado, x.t, x.T.niveis[v]));
  const peso = t => ultima.has(t) ? 100 : recentes.has(t) ? 10 : 0;
  let melhor = null;
  for (const f of [...pool('facil'), null]) for (const m of [...pool('media'), null]) for (const d of [...pool('dificil'), null]) {
    const L = [f, m, d].filter(Boolean);
    if (new Set(L.map(x => x.t)).size < L.length || new Set(L.map(x => x.T.grupo)).size < L.length) continue;
    const custo = (3 - L.length) * 1000 + L.reduce((c, x) => c + peso(x.t) + x.r, 0);
    if (!melhor || custo < melhor.custo) melhor = { custo, L: [['facil', f], ['media', m], ['dificil', d]].filter(([, x]) => x) };
  }
  const o = (melhor?.L || []).map(([v, { t, T }]) => {
    let n = T.niveis[v];
    if (sobe && v === 'dificil' && T.max) n = Math.min(T.max, n + (n >= 10 ? 10 : 1));
    return { t, v, n, ...(T.precisa && ALVO_DE[T.precisa] ? { c: ctx[T.precisa] } : {}) };
  });
  return o.sort((a, b) => NIVEIS.indexOf(a.v) - NIVEIS.indexOf(b.v));
}
/* guarda o cardápio das semanas do mês que já começaram e ainda não têm um. Devolve se mudou algo */
export function garantirCardapios(D, sabados, hoje) {
  D.missoes = D.missoes || {}; let mudou = false;
  for (const s of sabados) if (diaMais(s, -6) <= hoje && !D.missoes[s]) { D.missoes[s] = { o: montarCardapio(D, s), e: null }; mudou = true; }
  return mudou;
}

/* ---------- conferir uma missão ---------- */
/* devolve { feito, progresso: { n, de }, reais?: true (progresso em reais), espera?: true (só fecha no sábado) } */
export function checar(D, m, sabado, hoje) {
  const T = TIPOS[m.t], sem = semanaDe(sabado), ini = D.vistos?.inicio || sem[0], pres = presentes(D), semG = new Set(D.semGasto || []);
  const dias = sem.filter(d => d <= hoje), validos = dias.filter(d => d >= ini), acabou = hoje > sabado;
  const conta = (n, de) => ({ feito: n >= de, progresso: { n: Math.min(n, de), de } });
  const zero = d => (pres.has(d) || semG.has(d)) && doDia(D, d) < .01;
  switch (m.t) {
    case 'anotar': return conta(validos.filter(d => pres.has(d)).length, m.n);
    case 'zerar': return conta(validos.filter(zero).length, m.n);
    case 'zerarSeguidos': return conta(maiorSeguida(validos, zero), m.n);
    case 'limite': case 'fds': {
      const lim = limiteEm(D, sabado < hoje ? sabado : hoje), ok = d => pres.has(d) && lim != null && doDia(D, d) <= lim + .005;
      if (m.t === 'limite') return conta(validos.filter(ok).length, m.n);
      const fds = [sem[0], sem[6]].filter(d => d >= ini);
      return { feito: fds.length > 0 && fds.every(d => d <= hoje && ok(d)), progresso: { n: fds.filter(d => d <= hoje && ok(d)).length, de: fds.length || 2 } };
    }
    case 'menosCat': case 'semanaMenos': {
      const cat = m.t === 'menosCat' ? m.c : null, ant = semanaDe(diaMais(sabado, -7));
      const antes = gastoEntre(D, ant[0], ant[6], cat), agora = gastoEntre(D, sem[0], sabado, cat), teto = cent(antes * (1 - m.n / 100));
      const ok = m.n ? agora <= teto : agora < antes;
      return { feito: acabou && ok && validos.filter(d => pres.has(d)).length >= 3, progresso: { n: agora, de: teto }, reais: true, espera: !acabou };
    }
    case 'semCat': return conta(maiorSeguida(validos, d => pres.has(d) && !temCat(D, d, m.c)), m.n);
    case 'guardar': return conta(dias.filter(d => guardouEm(D, d)).length, m.n);
    case 'desejo': { const w = (D.desejos || []).find(x => x.id === m.c); return conta(w && w.ult >= sem[0] && w.ult <= sabado ? 1 : 0, 1); }
    case 'dividir': return conta([...(D.racha || []), ...(D.roles || [])].filter(r => r.data >= sem[0] && r.data <= sabado).length, m.n);
    case 'acertar': return conta((D.racha || []).some(r => r.pessoa === m.c && r.pago && r.pago >= sem[0] && r.pago <= sabado) ? 1 : 0, 1);
    case 'revisar': return conta(D.vistos?.semana >= sem[0] && D.vistos?.semana <= sabado ? 1 : 0, 1);
    case 'organizar': return conta(porOrganizar(D).length === 0 ? 1 : 0, 1);
    case 'cortar': return conta((D.economias || []).some(e => e.data >= sem[0] && e.data <= sabado) ? 1 : 0, 1);
  }
  return { feito: false, progresso: { n: 0, de: 1 } };
}

/* ---------- a semana: o cardápio, a escolha e o que vale ---------- */
export const prazoEscolha = sabado => diaMais(sabado, -3);   // quarta-feira
export function semanaDeMissoes(D, sabado, hoje) {
  const g = D.missoes?.[sabado] || { o: montarCardapio(D, sabado), e: null };
  const ofertas = g.o.map(m => ({ ...m, pts: PTS[m.v], titulo: tituloDe(D, m), ...TIPOS[m.t].ir ? { ir: TIPOS[m.t].ir } : {}, ...TIPOS[m.t].acao ? { acao: TIPOS[m.t].acao } : {}, ...checar(D, m, sabado, hoje), ...(TIPOS[m.t].fim ? { fim: true } : {}) }));
  const escolhida = ofertas.find(m => m.t === g.e) || null;
  const podeEscolher = !escolhida && hoje <= prazoEscolha(sabado) && hoje >= diaMais(sabado, -6);
  const valendo = escolhida || (podeEscolher ? null : ofertas.find(m => m.v === 'facil') || ofertas[0] || null);
  return { sabado, ofertas, escolhida, podeEscolher, valendo, pts: valendo?.feito ? valendo.pts : 0 };
}
export function escolherMissao(D, sabado, tipo, hoje) {
  const s = semanaDeMissoes(D, sabado, hoje);
  if (!s.podeEscolher || !s.ofertas.some(m => m.t === tipo)) return false;
  D.missoes = D.missoes || {};
  D.missoes[sabado] = { o: D.missoes[sabado]?.o || s.ofertas.map(({ t, v, n, c }) => ({ t, v, n, ...(c != null ? { c } : {}) })), e: tipo };
  return true;
}
