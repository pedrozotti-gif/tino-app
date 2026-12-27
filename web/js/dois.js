/* Tino a dois: casal ou família junta os gastos da casa e os objetivos, e cada um escolhe o que mostra.
   - Nada é compartilhado sozinho: vai o gasto que a pessoa marcar ou o das categorias que ela escolher, do dia em que entrou em diante.
     Renda, saldo, cofre, investimentos e o resto dos gastos nunca saem do aparelho dela.
   - Usa a mesma nuvem trancada do backup (cofre.js), com um código só da casa. A nuvem guarda um bloco que ela não consegue abrir.
   - O documento da casa é um conjunto de registros com hora (t). Para juntar dois lados, em cada registro vale o mais novo;
     o apagado fica como { x: 1, t } para não voltar. Assim ninguém apaga o que o outro acabou de anotar.
   Partes puras testadas em testes/dois.test.mjs. */
import { S, salvar, aoSalvar } from './estado.js';
import { gerarCodigo, limparCodigo, derivar, cifrar, decifrar, pedir, MAX_CIFRADO } from './cofre.js';
import { hojeISO, mesDe, addMes } from './calculos.js';

export const MAX_PESSOAS = 6;
const COL = ['pessoas', 'casa', 'metas', 'dep', 'gastos', 'acertos'], CH = 'tino-app:dois', MESES = 12;
const cent = v => Math.round(v * 100) / 100, novoObj = () => Object.create(null);
const ID = /^[a-z0-9][\w.-]{0,90}$/i, DIA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, MES = /^\d{4}-(0[1-9]|1[0-2])$/;
const txt = (v, n) => String(v ?? '').slice(0, n).trim(), val = v => Number.isFinite(+v) && +v > 0 && +v <= 1e8 ? cent(+v) : null;

/* ---------- o documento ---------- */
export const docVazio = () => ({ v: 1, ...Object.fromEntries(COL.map(c => [c, novoObj()])) });
/* o que vem da nuvem foi escrito por outro aparelho: só entra o que tem o formato certo */
const FORMA = {
  pessoas: r => txt(r.nome, 20) ? { nome: txt(r.nome, 20) } : null,
  casa: r => { const o = { nome: txt(r.nome, 30) || 'Nossa casa' }; if (['casal', 'familia', 'ape'].includes(r.tipo)) o.tipo = r.tipo; if (r.pct && typeof r.pct === 'object') { o.pct = {}; for (const [k, v] of Object.entries(r.pct).slice(0, MAX_PESSOAS)) if (ID.test(k) && +v >= 0 && +v <= 100) o.pct[k] = Math.round(+v); } return o; },
  metas: r => txt(r.nome, 40) && val(r.alvo) ? { nome: txt(r.nome, 40), alvo: val(r.alvo) } : null,
  dep: r => ID.test(r.meta) && ID.test(r.p) && val(r.valor) && DIA.test(r.data) ? { meta: r.meta, p: r.p, valor: val(r.valor), data: r.data } : null,
  gastos: r => ID.test(r.p) && val(r.valor) && DIA.test(r.data) ? { p: r.p, data: r.data, valor: val(r.valor), desc: txt(r.desc, 80), cat: txt(r.cat, 40) } : null,
  acertos: r => MES.test(r.mes) && ID.test(r.de) && ID.test(r.para) && val(r.valor) ? { mes: r.mes, de: r.de, para: r.para, valor: val(r.valor) } : null,
};
export function limparDoc(x) {
  const d = docVazio();
  for (const c of COL) for (const [id, r] of Object.entries(x?.[c] && typeof x[c] === 'object' ? x[c] : {}).slice(0, 8000)) {
    if (!ID.test(id) || !r || typeof r !== 'object') continue;
    const t = Number.isFinite(+r.t) && +r.t > 0 && +r.t < 1e14 ? Math.floor(+r.t) : 1;
    if (r.x) { d[c][id] = { x: 1, t }; continue; }
    const o = FORMA[c](r); if (o) d[c][id] = { ...o, t };
  }
  return d;
}
/* em cada registro vale o mais novo. No empate vale o de texto maior: os dois aparelhos escolhem igual */
export function juntarDocs(a, b) {
  const d = docVazio();
  for (const c of COL) for (const id of new Set([...Object.keys(a[c]), ...Object.keys(b[c])].sort())) {
    const x = a[c][id], y = b[c][id];
    d[c][id] = !x ? y : !y ? x : x.t !== y.t ? (x.t > y.t ? x : y) : JSON.stringify(x) >= JSON.stringify(y) ? x : y;
  }
  return d;
}
/* grava um registro por cima do que havia, sempre mais novo que ele. null apaga */
export function por(doc, col, id, r, agora = Date.now()) { const t = Math.max(agora, (doc[col][id]?.t || 0) + 1); doc[col][id] = r ? { ...r, t } : { x: 1, t }; return doc; }
/* mais de um ano atrás sai, para o bloco não crescer sem fim */
export function enxugar(doc, hoje, agora = Date.now()) {
  const m0 = addMes(mesDe(hoje), -MESES), velho = agora - 120 * 864e5;
  for (const [id, r] of Object.entries(doc.gastos)) if (r.x ? r.t < velho : mesDe(r.data) < m0) delete doc.gastos[id];
  for (const [id, r] of Object.entries(doc.acertos)) if (!r.x && r.mes < m0) delete doc.acertos[id];
  return doc;
}
const textoDoc = d => JSON.stringify(COL.map(c => Object.keys(d[c]).sort().map(k => { const r = d[c][k]; return [k, Object.keys(r).sort().map(q => [q, r[q]])]; })));
export const vivos = (doc, col) => Object.entries(doc?.[col] || {}).filter(([, r]) => !r.x).map(([id, r]) => ({ id, ...r }));

/* ---------- o que é meu e vai para a casa ---------- */
export const compartilhado = (D, l) => !!D.dois && (typeof l.dois === 'boolean' ? l.dois : D.dois.cats.includes(l.cat) && l.data >= D.dois.desde);
export function meusGastos(D, hoje) {
  const o = novoObj(), eu = D.dois?.eu; if (!eu) return o;
  const m0 = addMes(mesDe(hoje), -MESES), nomes = new Map(D.orcamento.map(c => [c.id, c.nome]));
  for (const l of D.lancamentos) if (l.valor > 0 && mesDe(l.data) >= m0 && compartilhado(D, l)) o[`${eu}.${l.id}`] = { p: eu, data: l.data, valor: cent(l.valor), desc: txt(l.desc, 80), cat: txt(nomes.get(l.cat) || 'Outros', 40) };
  return o;
}
/* põe no documento os meus gastos de agora. Só tira o que este aparelho já tinha mandado (conhecidos):
   um segundo aparelho, ainda sem o gasto novo, não apaga o que o primeiro mandou */
export function porMeus(doc, D, hoje, conhecidos = [], agora = Date.now()) {
  const meus = meusGastos(D, hoje);
  for (const [id, g] of Object.entries(meus)) { const a = doc.gastos[id]; if (!a || a.x || ['data', 'valor', 'desc', 'cat'].some(k => a[k] !== g[k])) por(doc, 'gastos', id, g, agora); }
  for (const id of conhecidos) if (!meus[id] && doc.gastos[id] && !doc.gastos[id].x) por(doc, 'gastos', id, null, agora);
  return { doc, conhecidos: Object.keys(meus) };
}

/* ---------- as contas ---------- */
/* a parte de cada um: igual, ou pela porcentagem combinada quando ela cobre todo mundo e soma 100 */
export function partes(doc) {
  const P = vivos(doc, 'pessoas'), pct = vivos(doc, 'casa').find(c => c.id === 'casa')?.pct;
  const vale = pct && P.length > 1 && P.every(p => Number.isFinite(pct[p.id])) && P.reduce((t, p) => t + pct[p.id], 0) === 100;
  return { igual: !vale, de: Object.fromEntries(P.map(p => [p.id, vale ? pct[p.id] / 100 : 1 / P.length])) };
}
/* um mês da casa: total, quanto cada um pagou, quanto era a parte dele e quem passa para quem */
export function contaDoMes(doc, mes) {
  const P = vivos(doc, 'pessoas'), de = partes(doc).de, dentro = new Set(P.map(p => p.id));
  const G = vivos(doc, 'gastos').filter(g => mesDe(g.data) === mes && dentro.has(g.p)).sort((a, b) => b.data.localeCompare(a.data) || a.id.localeCompare(b.id));
  const total = cent(G.reduce((t, g) => t + g.valor, 0)), A = vivos(doc, 'acertos').filter(a => a.mes === mes && dentro.has(a.de) && dentro.has(a.para));
  const pessoas = P.map(p => {
    const pagou = cent(G.filter(g => g.p === p.id).reduce((t, g) => t + g.valor, 0)), parte = total * de[p.id];
    return { ...p, pagou, parte: cent(parte), saldo: pagou - parte + A.reduce((t, a) => t + (a.de === p.id ? a.valor : a.para === p.id ? -a.valor : 0), 0) };
  });
  const dev = pessoas.filter(p => p.saldo < -.005).map(p => ({ id: p.id, v: -p.saldo })).sort((a, b) => b.v - a.v), rec = pessoas.filter(p => p.saldo > .005).map(p => ({ id: p.id, v: p.saldo })).sort((a, b) => b.v - a.v), passa = [];
  for (let i = 0, j = 0; i < dev.length && j < rec.length;) { const v = Math.min(dev[i].v, rec[j].v); if (cent(v) >= .02) passa.push({ de: dev[i].id, para: rec[j].id, valor: cent(v) }); dev[i].v -= v; rec[j].v -= v; if (dev[i].v < .005) i++; if (rec[j].v < .005) j++; }
  const cats = new Map(); G.forEach(g => cats.set(g.cat, cent((cats.get(g.cat) || 0) + g.valor)));
  return { mes, total, gastos: G, pessoas, passa, acertos: A, cats: [...cats].map(([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor) };
}
/* os meses que já acabaram e ainda têm acerto em aberto */
export function mesesEmAberto(doc, mes) {
  const L = [...new Set(vivos(doc, 'gastos').map(g => mesDe(g.data)))].filter(m => m < mes).sort().reverse();
  return L.map(m => contaDoMes(doc, m)).filter(c => c.passa.length);
}
export function metasDaCasa(doc) {
  const D = vivos(doc, 'dep'), nomes = Object.fromEntries(Object.entries(doc.pessoas).map(([id, p]) => [id, p.nome]));
  return vivos(doc, 'metas').map(m => { const L = D.filter(d => d.meta === m.id), tem = cent(L.reduce((t, d) => t + d.valor, 0)), quem = new Map(); L.forEach(d => quem.set(d.p, cent((quem.get(d.p) || 0) + d.valor)));
    return { ...m, tem, falta: cent(Math.max(0, m.alvo - tem)), f: Math.min(1, tem / m.alvo), deps: L.sort((a, b) => b.data.localeCompare(a.data) || b.t - a.t), quem: [...quem].map(([id, v]) => ({ id, nome: nomes[id] || 'Quem saiu', valor: v })) }; })
    .sort((a, b) => a.t - b.t);
}

/* que casa é essa: o que escolheram ou, nas casas de antes da escolha, pelo tamanho */
export const tipoDaCasa = doc => doc.casa.casa?.tipo || (vivos(doc, 'pessoas').length > 2 ? 'familia' : 'casal');

/* ---------- o convite ---------- */
/* o código vai depois do #: o navegador nunca manda essa parte do endereço para o servidor */
export const linkDois = (base, codigo) => `${base.replace(/[?#].*$/, '').replace(/index\.html$/, '')}#dois/${codigo}`;
export function codigoDoConvite(t) { const s = String(t || ''), m = s.match(/#dois\/([^\s#?&]+)/i); return limparCodigo(m ? m[1] : s); }

/* ---------- este aparelho e a nuvem ---------- */
const ler = () => { try { return JSON.parse(localStorage.getItem(CH)) || {}; } catch { return {}; } };
let MEM = null;
export function estadoDois() {
  const codigo = S.D.dois?.codigo; if (!codigo) return null;
  if (MEM?.codigo !== codigo) { const e = ler(); MEM = e.codigo === codigo ? { ...e, doc: limparDoc(e.doc) } : { codigo, rev: 0, doc: docVazio(), conhecidos: [], em: null, erro: null }; }
  return MEM;
}
function guardar() { try { localStorage.setItem(CH, JSON.stringify(MEM)); } catch { /* sem espaço: a nuvem continua valendo */ } }
export function esquecer() { MEM = null; clearTimeout(TIMER); try { localStorage.removeItem(CH); } catch { /* segue */ } }
export const ouvintes = new Set();
const avisar = m => ouvintes.forEach(f => f(m));

let OCUPADO = null, DE_NOVO = false, TIMER = null;
async function rodada() {
  const e = estadoDois(); if (!e || S.D.exemplo) return false;
  const { token, chave } = await derivar(e.codigo), antes = textoDoc(e.doc);
  for (let i = 0; i < 4; i++) {
    const r = await pedir('ler', token, { rev: e.rev || 0 });
    if (MEM !== e) return false;   /* saiu no meio */
    if (r.vazio && e.rev > 0) { S.D.dois = null; esquecer(); salvar(); avisar('acabou'); return true; }
    let nuvem = null;
    if (r.dados) { nuvem = limparDoc(await decifrar(r.dados, chave)); if (MEM !== e) return false; e.doc = juntarDocs(e.doc, nuvem); }
    e.rev = r.rev || 0;
    /* sem dados novos, o que está na nuvem é o que este aparelho mandou por último */
    const naNuvem = nuvem ? textoDoc(enxugar(nuvem, hojeISO())) : r.vazio ? null : e.mandado;
    const m = porMeus(e.doc, S.D, hojeISO(), e.conhecidos); e.conhecidos = m.conhecidos; enxugar(e.doc, hojeISO());
    const agora = textoDoc(e.doc);
    if (agora !== naNuvem) {
      const dados = await cifrar(e.doc, chave); if (dados.length > MAX_CIFRADO) throw new Error('A casa de vocês passou do tamanho que cabe na nuvem.');
      const w = await pedir('gravar', token, { base: e.rev, dados }); if (MEM !== e) return false;
      if (w.conflito) { e.rev = -1; continue; }   /* a outra pessoa gravou no meio: lê de novo e junta */
      e.rev = w.rev;
    }
    /* mexeram enquanto mandava: a próxima volta manda o resto */
    e.mandado = agora; if (textoDoc(e.doc) !== agora) DE_NOVO = true;
    e.em = Date.now(); e.erro = null; guardar(); return textoDoc(e.doc) !== antes;
  }
  throw new Error('Vocês mexeram ao mesmo tempo. Tente de novo em instantes.');
}
export function sincronizarDois() {
  if (!S.D.dois || S.D.exemplo) return Promise.resolve({ ok: true, mudou: false });
  if (OCUPADO) { DE_NOVO = true; return OCUPADO; }
  OCUPADO = (async () => {
    let mudou = false;
    try { do { DE_NOVO = false; mudou = (await rodada()) || mudou; } while (DE_NOVO); return { ok: true, mudou }; }
    catch (e) { if (MEM) { if (MEM.rev < 0) MEM.rev = 0; MEM.erro = e.message; guardar(); } return { ok: false, mudou, erro: e.message }; }
    finally { OCUPADO = null; }
  })();
  OCUPADO.then(r => avisar(r.ok ? (r.mudou ? 'mudou' : 'ok') : 'erro'));
  return OCUPADO;
}
export function agendarDois(ms = 1500) { if (!S.D.dois || S.D.exemplo) return; clearTimeout(TIMER); TIMER = setTimeout(sincronizarDois, ms); }
aoSalvar.add(() => agendarDois());
/* muda registros da casa (metas, depósitos, acertos): [[coleção, id, registro ou null], ...]. Devolve uma função que desfaz */
export function mexer(L) {
  const e = estadoDois(), antes = L.map(([c, id]) => [c, id, e.doc[c][id] && !e.doc[c][id].x ? (({ t, ...r }) => r)(e.doc[c][id]) : null]);
  L.forEach(([c, id, r]) => por(e.doc, c, id, r)); guardar(); agendarDois(300);
  return () => { if (MEM !== e) return; antes.forEach(([c, id, r]) => por(e.doc, c, id, r)); guardar(); agendarDois(300); };
}

const novoEu = () => 'p' + [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');
export async function criarCasa(nome, casa, cats, tipo) {
  const codigo = gerarCodigo(), eu = novoEu(), antes = S.D.dois;
  S.D.dois = { codigo, eu, nome, desde: hojeISO(), cats }; MEM = null; const e = estadoDois();
  por(e.doc, 'pessoas', eu, { nome }); por(e.doc, 'casa', 'casa', { nome: casa, ...(tipo ? { tipo } : {}) }); salvar();
  const r = await sincronizarDois(); if (!r.ok) { S.D.dois = antes; esquecer(); salvar(); throw new Error(r.erro); }
  return codigo;
}
/* olha o convite antes de entrar */
export async function verConvite(t) {
  const codigo = codigoDoConvite(t); if (!codigo) throw new Error('Esse convite não está completo. Peça o link de novo.');
  const { token, chave } = await derivar(codigo), r = await pedir('ler', token, { rev: 0 });
  if (!r.dados) throw new Error('Esse convite não vale mais. Peça um novo.');
  const doc = limparDoc(await decifrar(r.dados, chave)); return { codigo, rev: r.rev, doc, casa: doc.casa.casa?.nome || 'Nossa casa', pessoas: vivos(doc, 'pessoas') };
}
export async function entrarCasa(c, nome, cats) {
  if (c.pessoas.length >= MAX_PESSOAS) throw new Error(`Essa casa já tem ${MAX_PESSOAS} pessoas.`);
  const eu = novoEu(); S.D.dois = { codigo: c.codigo, eu, nome, desde: hojeISO(), cats }; MEM = null; const e = estadoDois();
  e.doc = c.doc; por(e.doc, 'pessoas', eu, { nome }); salvar();
  const r = await sincronizarDois(); if (!r.ok) { S.D.dois = null; esquecer(); salvar(); throw new Error(r.erro); }
}
/* sair leva embora os meus gastos. O que foi guardado nas metas fica, porque é da casa. O último a sair apaga tudo */
export async function sairDaCasa() {
  const e = estadoDois(), eu = S.D.dois.eu; if (!e) return;
  const { token, chave } = await derivar(e.codigo); clearTimeout(TIMER); if (OCUPADO) await OCUPADO;
  for (let i = 0; i < 4; i++) {
    const r = await pedir('ler', token, { rev: 0 }); if (r.vazio) break;
    const doc = limparDoc(await decifrar(r.dados, chave));
    for (const g of vivos(doc, 'gastos')) if (g.p === eu) por(doc, 'gastos', g.id, null);
    por(doc, 'pessoas', eu, null);
    if (!vivos(doc, 'pessoas').length) { await pedir('apagar', token); break; }
    const w = await pedir('gravar', token, { base: r.rev, dados: await cifrar(doc, chave) }); if (!w.conflito) break;
    if (i === 3) throw new Error('Não deu para sair agora. Tente de novo em instantes.');
  }
  S.D.dois = null; esquecer(); S.D.lancamentos.forEach(l => { delete l.dois; }); salvar();
}
