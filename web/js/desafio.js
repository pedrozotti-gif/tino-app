/* Desafio entre amigos, do lado do app: o grupo compara a Nota do mês, a ofensiva e a missão da semana.
   Para a nuvem vão só o apelido e esses pontos (nunca um valor em reais). O grupo é um código de 10 letras: o link de convite.
   A chave da pessoa (64 letras) fica nos dados (D.desafio.chave): assim o celular e o computador com backup são a mesma pessoa.
   Partes puras testadas em testes/desafio-app.test.mjs. */
import { mesDe } from './calculos.js';
import { ofensiva, notaDoMes } from './ofensiva.js';
import { semanaDeMissoes, sabadoDe } from './missoes.js';
import { nuvem } from './bot.js';

export const MAX_GRUPOS = 5;
export const CODIGO_OK = /^[a-z2-9]{10}$/;

/* ---------- partes puras ---------- */
/* o que vai para o placar: só pontos */
export function pontosParaEnviar(D, hoje) {
  const mes = mesDe(hoje), n = notaDoMes(D, mes, hoje), o = ofensiva(D, hoje);
  const lista = n?.partes.missoes.lista || [], w = semanaDeMissoes(D, sabadoDe(hoje), hoje);
  return {
    mes, nota: n?.nota ?? 0, faixa: n?.faixa.id || 'comecando', fogo: o.dias, nivel: o.nivel.id,
    missao: { feitas: lista.filter(x => x.pts > 0).length, total: lista.length, semana: !!w.valendo?.feito },
    fechadas: Object.fromEntries(Object.entries(D.notas || {}).sort().slice(-12)),
  };
}
/* o placar do mês: quem já apareceu no mês, pela nota (empate: o fogo maior); quem não apareceu fica no fim */
export function ranking(membros, mes) {
  const doMes = membros.filter(m => m.mes === mes).sort((a, b) => b.nota - a.nota || b.fogo - a.fogo || a.apelido.localeCompare(b.apelido));
  const fora = membros.filter(m => m.mes !== mes).sort((a, b) => a.apelido.localeCompare(b.apelido));
  let pos = 0;
  return [...doMes.map((m, i) => { if (!i || m.nota !== doMes[i - 1].nota || m.fogo !== doMes[i - 1].fogo) pos = i + 1; return { ...m, pos }; }), ...fora.map(m => ({ ...m, pos: null }))];
}
export const ordinal = p => `${p}º`;
/* o código de um link (meutino.pages.dev/?desafio=abc...), ou null */
export function codigoDoLink(t) {
  const m = String(t || '').toLowerCase().match(/(?:[?&#]desafio=)?([a-z2-9]{10})(?![a-z2-9])/);
  return m && CODIGO_OK.test(m[1]) ? m[1] : null;
}
export const linkConvite = (base, codigo) => `${base.replace(/[?#].*$/, '').replace(/index\.html$/, '')}?desafio=${codigo}`;

/* ---------- a nuvem ---------- */
const aleatorio = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
/* devolve a chave, criando na primeira vez (quem chama salva os dados) */
export function minhaChave(D) { if (!/^[a-f0-9]{64}$/.test(D.desafio?.chave || '')) D.desafio = { ...(D.desafio || { grupos: [] }), chave: aleatorio(32) }; return D.desafio.chave; }

export class SemDesafio extends Error {}
export async function pedir(rota, corpo, chave) {
  const n = await nuvem(); if (!n) throw new SemDesafio('O desafio ainda não está ligado.');
  let r;
  try { r = await fetch(`${n.url}/desafio/${rota}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + chave }, body: JSON.stringify(corpo || {}) }); }
  catch { throw new Error('Sem internet agora. Tente de novo daqui a pouco.'); }
  const j = await r.json().catch(() => null);
  if (!j) throw new SemDesafio('O desafio ainda não está ligado.');
  if (!r.ok) throw new Error(j.erro || 'Não deu certo. Tente de novo.');
  return j;
}
/* a nuvem já tem o desafio? O nuvem/instalar.py marca "desafio": 1 no nuvem.json quando sobe a nuvem nova (sem pedido extra) */
let DISP = null;
export async function disponivel() {
  if (DISP !== null) return DISP;
  try { DISP = (await nuvem())?.desafio === 1; } catch { DISP = false; }
  return DISP;
}
export const jaSabe = () => DISP;
