/* Gatilho 2: a ofensiva de dias e a Nota do mês. Só contas, sem tela (testadas em testes/ofensiva.test.mjs).
   As telas ficam em telas/ofensiva.js. Nada daqui sai do aparelho, e nada mostra valores em reais. */
import { mesDe, addMes } from './calculos.js';
import { poteDoDia, guardadoMes, doDia, diaMais } from './dia.js';
import { semanaDeMissoes } from './missoes.js';
import { metaGuardar } from './gastos.js';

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

const limiteEm = (D, dia) => poteDoDia(D, dia).limDia;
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
  const meta = metaGuardar(D, mes);
  if (!(meta > 0)) partes.meta = null;
  else { const f = Math.min(1, Math.max(0, guardadoMes(D, mes) / meta)); partes.meta = { pts: Math.round(300 * f), max: 300, f }; }
  /* constância (200): hoje só entra depois de feito */
  const conta = lista.filter(d => !(d === hoje && !pres.has(d))), np = conta.filter(d => pres.has(d)).length;
  partes.constancia = { pts: conta.length ? Math.round(200 * np / conta.length) : 0, max: 200, n: np, de: conta.length };
  /* missões da semana (100): 25 cada, nas semanas do mês que já começaram */
  const semanas = sabadosDoMes(mes).filter(s => diaMais(s, -6) <= ate).map(s => semanaDeMissoes(D, s, hoje));
  partes.missoes = { pts: Math.min(100, semanas.reduce((t, w) => t + w.pts, 0)), max: 100, lista: semanas };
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
