/* Gatilho 2: a ofensiva de dias e a Nota do mês. Só contas, sem tela (testadas em testes/ofensiva.test.mjs).
   As telas ficam em telas/ofensiva.js. Nada daqui sai do aparelho, e nada mostra valores em reais. */
import { mesDe, addMes } from './calculos.js';
import { poteDoDia, guardadoMes, doDia, diaMais } from './dia.js';

/* o dia conta quando a pessoa agiu: anotou (à mão, Telegram, atalho, aviso do banco) ou disse que não gastou */
const ORIGENS = new Set(['mao', 'bot', 'atalho', 'aviso']);
export function presentes(D) {
  const s = new Set((D.semGasto || []));
  for (const l of D.lancamentos || []) if (ORIGENS.has(l.origem || 'mao')) s.add(l.data);
  return s;
}
const inicioDe = D => D.vistos?.inicio || [...presentes(D)].sort()[0] || null;

/* ---------- a ofensiva ---------- */
export const MARCOS = [3, 7, 14, 30, 60, 100, 365];
/* o fogo muda de cor a cada marco. cor: o tom do tema (t-*) usado na tela */
export const NIVEIS = [
  { de: 0, id: 'apagado', nome: 'Apagado' }, { de: 1, id: 'faisca', nome: 'Faísca' }, { de: 3, id: 'chama', nome: 'Chama' },
  { de: 7, id: 'rosa', nome: 'Fogo rosa' }, { de: 14, id: 'roxo', nome: 'Fogo roxo' }, { de: 30, id: 'azul', nome: 'Fogo azul' },
  { de: 60, id: 'verde', nome: 'Fogo verde' }, { de: 100, id: 'ouro', nome: 'Fogo de ouro' }, { de: 365, id: 'lenda', nome: 'Lenda' },
];
export const nivelFogo = dias => [...NIVEIS].reverse().find(n => dias >= n.de);
const MAX_ESCUDOS = 2;

/* anda do primeiro dia presente até hoje. Hoje ainda vazio não quebra. A cada 7 dias presentes seguidos ganha 1 escudo;
   um dia vazio gasta um escudo (e não soma); sem escudo, quebra e os escudos zeram */
export function ofensiva(D, hoje) {
  const pres = presentes(D), primeiro = [...pres].filter(d => d <= hoje).sort()[0];
  const r = { dias: 0, desde: null, recorde: 0, escudos: 0, usados: new Set(), hojeFeito: pres.has(hoje), presentes: pres, primeiro: primeiro || null };
  if (primeiro) {
    let seguidos = 0;
    for (let d = primeiro; d <= hoje; d = diaMais(d, 1)) {
      if (pres.has(d)) {
        if (r.dias === 0) r.desde = d;
        r.dias++; seguidos++;
        if (seguidos === 7) { r.escudos = Math.min(MAX_ESCUDOS, r.escudos + 1); seguidos = 0; }
      } else if (d === hoje) break;
      else if (r.dias > 0 && r.escudos > 0) { r.escudos--; r.usados.add(d); seguidos = 0; }
      else { r.dias = 0; r.desde = null; r.escudos = 0; seguidos = 0; }
      r.recorde = Math.max(r.recorde, r.dias);
    }
  }
  r.nivel = nivelFogo(r.dias);
  r.marco = [...MARCOS].reverse().find(m => r.dias >= m) || 0;
  r.proximoMarco = MARCOS.find(m => m > r.dias) || null;
  return r;
}
/* como estava cada dia, para o calendário: 'presente' | 'escudo' | 'vazio' | 'hoje' | 'futuro' | 'antes' */
export function estadoDoDia(o, d, hoje) {
  if (d > hoje) return 'futuro';
  if (o.presentes.has(d)) return 'presente';
  if (o.usados.has(d)) return 'escudo';
  if (d === hoje) return 'hoje';
  return !o.primeiro || d < o.primeiro ? 'antes' : 'vazio';
}

/* ---------- a missão da semana (domingo a sábado) ---------- */
export const MISSOES = {
  anotar5: 'Anote em 5 dias da semana',
  semGastar: 'Tenha 1 dia sem gastar',
  fimDeSemana: 'Fique no limite no sábado e no domingo',
  limite5: 'Fique no limite em 5 dias da semana',
};
const TIPOS = ['anotar5', 'semGastar', 'fimDeSemana', 'limite5'];
const limiteEm = (D, dia) => poteDoDia(D, dia).limDia;
export function checarMissao(tipo, D, semana, hoje) {
  const ini = inicioDe(D) || semana[0], pres = presentes(D), sem = new Set(D.semGasto || []);
  const validos = semana.filter(d => d >= ini && d <= hoje);
  const lim = ['fimDeSemana', 'limite5'].includes(tipo) ? limiteEm(D, semana[6] < hoje ? semana[6] : hoje) : null;
  const noLimite = d => pres.has(d) && lim != null && doDia(D, d) <= lim + .005;
  if (tipo === 'anotar5') { const n = validos.filter(d => pres.has(d)).length; return { feito: n >= 5, progresso: { n: Math.min(n, 5), de: 5 } }; }
  if (tipo === 'semGastar') { const n = validos.filter(d => (sem.has(d) || pres.has(d)) && doDia(D, d) < .01).length; return { feito: n >= 1, progresso: { n: Math.min(n, 1), de: 1 } }; }
  if (tipo === 'fimDeSemana') {
    const fds = [semana[0], semana[6]].filter(d => d >= ini), n = fds.filter(d => d <= hoje && noLimite(d)).length;
    return { feito: fds.length > 0 && n === fds.length, progresso: { n, de: fds.length || 2 } };
  }
  const n = validos.filter(noLimite).length;
  return { feito: n >= 5, progresso: { n: Math.min(n, 5), de: 5 } };
}
/* a mesma semana tem sempre a mesma missão (não muda ao recarregar) */
export function missaoDaSemana(D, sabado, hoje) {
  const semana = Array.from({ length: 7 }, (_, i) => diaMais(sabado, i - 6));
  const n = Math.floor(Date.UTC(+sabado.slice(0, 4), +sabado.slice(5, 7) - 1, +sabado.slice(8)) / 864e5 / 7);
  let tipo = TIPOS[((n % 4) + 4) % 4];
  if ((tipo === 'fimDeSemana' || tipo === 'limite5') && limiteEm(D, hoje) == null) tipo = 'anotar5';   // sem plano não há limite
  return { tipo, titulo: MISSOES[tipo], sabado, semana, ...checarMissao(tipo, D, semana, hoje) };
}
/* os sábados de um mês: as semanas que contam para ele */
export function sabadosDoMes(mes) {
  const L = []; let d = mes + '-01';
  while (new Date(d + 'T12:00').getDay() !== 6) d = diaMais(d, 1);
  for (; mesDe(d) === mes; d = diaMais(d, 7)) L.push(d);
  return L;
}

/* ---------- a Nota do mês (0 a 1000) ---------- */
export const FAIXAS = [{ de: 0, nome: 'Começando', id: 'comecando' }, { de: 400, nome: 'No caminho', id: 'caminho' }, { de: 600, nome: 'Mandando bem', id: 'bem' }, { de: 800, nome: 'Craque', id: 'craque' }, { de: 900, nome: 'Lenda', id: 'lenda' }];
export const faixaNota = n => [...FAIXAS].reverse().find(f => n >= f.de);
const fimDoMes = mes => diaMais(addMes(mes, 1) + '-01', -1);

export function notaDoMes(D, mes, hoje) {
  const fim = fimDoMes(mes), ate = hoje < fim ? hoje : fim, ini0 = inicioDe(D), ini = !ini0 || ini0 < mes + '-01' ? mes + '-01' : ini0;
  if (ate < ini) return null;
  const lista = []; for (let d = ini; d <= ate; d = diaMais(d, 1)) lista.push(d);
  const pres = presentes(D), lim = limiteEm(D, ate);
  const partes = {};
  /* dias no limite (400) */
  if (lim == null) partes.limite = null;
  else { const n = lista.filter(d => doDia(D, d) <= lim + .005).length; partes.limite = { pts: Math.round(400 * n / lista.length), max: 400, n, de: lista.length }; }
  /* meta de guardar (300) */
  const meta = D.plano?.aporteMensal || 0;
  if (!(meta > 0)) partes.meta = null;
  else { const f = Math.min(1, Math.max(0, guardadoMes(D, mes) / meta)); partes.meta = { pts: Math.round(300 * f), max: 300, f }; }
  /* constância (200): hoje só entra depois de feito */
  const conta = lista.filter(d => !(d === hoje && !pres.has(d))), np = conta.filter(d => pres.has(d)).length;
  partes.constancia = { pts: conta.length ? Math.round(200 * np / conta.length) : 0, max: 200, n: np, de: conta.length };
  /* missões da semana (100): 25 cada, nas semanas do mês que já começaram */
  const missoes = sabadosDoMes(mes).filter(s => diaMais(s, -6) <= ate).map(s => missaoDaSemana(D, s, hoje < s ? hoje : s));
  partes.missoes = { pts: Math.min(100, 25 * missoes.filter(m => m.feito).length), max: 100, lista: missoes };
  const validas = Object.entries(partes).filter(([, p]) => p);
  const nota = Math.max(0, Math.min(1000, Math.round(validas.reduce((s, [, p]) => s + p.pts, 0))));
  const falta = validas.map(([k, p]) => [k, p.max - p.pts]).sort((a, b) => b[1] - a[1])[0];
  return { mes, nota, faixa: faixaNota(nota), partes, parcial: hoje <= fim, paraSubir: falta && falta[1] > 0 ? falta[0] : null };
}

/* guarda a nota dos meses que já acabaram (o anterior e, se ficou sem abrir, o de antes). Devolve se mudou algo */
export function fecharNotas(D, hoje) {
  D.notas = D.notas || {};
  const atual = mesDe(hoje), ini = inicioDe(D); let mudou = false;
  for (const m of [addMes(atual, -1), addMes(atual, -2)]) {
    if (D.notas[m] != null || !ini || mesDe(ini) > m) continue;
    const n = notaDoMes(D, m, hoje);
    if (n) { D.notas[m] = n.nota; mudou = true; }
  }
  return mudou;
}
