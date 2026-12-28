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
import { estadoBot, daCasa } from './bot.js';

export const MAX_PESSOAS = 6;
const COL = ['pessoas', 'casa', 'metas', 'dep', 'gastos', 'acertos', 'lista', 'fixas', 'pagos', 'recados'], CH = 'tino-app:dois', MESES = 12;
const cent = v => Math.round(v * 100) / 100, novoObj = () => Object.create(null);
const ID = /^[a-z0-9][\w.-]{0,90}$/i, DIA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, MES = /^\d{4}-(0[1-9]|1[0-2])$/;
const txt = (v, n) => String(v ?? '').slice(0, n).trim(), val = v => Number.isFinite(+v) && +v > 0 && +v <= 1e8 ? cent(+v) : null;

/* ---------- o documento ---------- */
export const docVazio = () => ({ v: 1, ...Object.fromEntries(COL.map(c => [c, novoObj()])) });
/* o que vem da nuvem foi escrito por outro aparelho: só entra o que tem o formato certo */
const FORMA = {
  pessoas: r => txt(r.nome, 20) ? { nome: txt(r.nome, 20) } : null,
  casa: r => { const o = { nome: txt(r.nome, 30) || 'Nossa casa' }; if (['casal', 'familia', 'ape'].includes(r.tipo)) o.tipo = r.tipo; if (r.pct && typeof r.pct === 'object') { o.pct = {}; for (const [k, v] of Object.entries(r.pct).slice(0, MAX_PESSOAS)) if (ID.test(k) && +v >= 0 && +v <= 100) o.pct[k] = Math.round(+v); } if (val(r.limite)) o.limite = val(r.limite); return o; },
  metas: r => txt(r.nome, 40) && val(r.alvo) ? { nome: txt(r.nome, 40), alvo: val(r.alvo), ...(DIA.test(r.ate) ? { ate: r.ate } : {}) } : null,
  dep: r => ID.test(r.meta) && ID.test(r.p) && val(r.valor) && DIA.test(r.data) ? { meta: r.meta, p: r.p, valor: val(r.valor), data: r.data } : null,
  gastos: r => ID.test(r.p) && val(r.valor) && DIA.test(r.data) ? { p: r.p, data: r.data, valor: val(r.valor), desc: txt(r.desc, 80), cat: txt(r.cat, 40) } : null,
  acertos: r => MES.test(r.mes) && ID.test(r.de) && ID.test(r.para) && val(r.valor) ? { mes: r.mes, de: r.de, para: r.para, valor: val(r.valor) } : null,
  /* a lista de compras (ok = o dia em que alguém pegou), as contas de todo mês, quem pagou cada uma e um recado por pessoa */
  lista: r => txt(r.nome, 60) && ID.test(r.p) ? { nome: txt(r.nome, 60), p: r.p, ...(DIA.test(r.ok) && ID.test(r.por) ? { ok: r.ok, por: r.por } : {}) } : null,
  fixas: r => txt(r.nome, 40) && val(r.valor) && Number.isInteger(r.dia) && r.dia >= 1 && r.dia <= 31 ? { nome: txt(r.nome, 40), valor: val(r.valor), dia: r.dia, ...(ID.test(r.quem) ? { quem: r.quem } : {}) } : null,
  pagos: r => ID.test(r.fixa) && MES.test(r.mes) && ID.test(r.p) ? { fixa: r.fixa, mes: r.mes, p: r.p } : null,
  recados: r => txt(r.txt, 100) && DIA.test(r.data) ? { txt: txt(r.txt, 100), data: r.data } : null,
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
  for (const [id, r] of Object.entries(doc.pagos)) if (r.x ? r.t < velho : r.mes < m0) delete doc.pagos[id];
  for (const [id, r] of Object.entries(doc.lista)) if (r.x && r.t < velho) delete doc.lista[id];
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

/* sonho com data: quanto falta por mês, somando todo mundo, e a parte de cada um */
export function ritmoDoSonho(m, hoje, n = 1) {
  if (!m.ate || !(m.falta > 0)) return null; if (m.ate < hoje) return { passou: true };
  const k = s => +s.slice(0, 4) * 12 + +s.slice(5, 7), meses = Math.max(1, k(m.ate) - k(hoje)), mes = cent(m.falta / meses);
  return { passou: false, meses, mes, cada: cent(mes / Math.max(1, n)) };
}
/* o que falta comprar (o mais antigo primeiro) e o que já está no carrinho */
export function listaDaCasa(doc) {
  const L = vivos(doc, 'lista').sort((a, b) => a.t - b.t || a.id.localeCompare(b.id));
  return { falta: L.filter(x => !x.ok), feito: L.filter(x => x.ok).reverse() };
}
/* as contas de todo mês, com quem pagou neste. n = quantos dias faltam (negativo: venceu) */
export function fixasDoMes(doc, mes, hoje) {
  const fim = new Date(+mes.slice(0, 4), +mes.slice(5), 0).getDate(), pg = new Map(vivos(doc, 'pagos').filter(p => p.mes === mes).map(p => [p.fixa, p]));
  return vivos(doc, 'fixas').map(f => { const dia = Math.min(f.dia, fim), data = `${mes}-${String(dia).padStart(2, '0')}`; return { ...f, dia, data, n: Math.round((Date.parse(data) - Date.parse(hoje)) / 864e5), paga: pg.get(f.id) || null }; })
    .sort((a, b) => !!a.paga - !!b.paga || a.dia - b.dia || a.nome.localeCompare(b.nome));
}
export const recadosDaCasa = doc => vivos(doc, 'recados').filter(r => doc.pessoas[r.id] && !doc.pessoas[r.id].x).sort((a, b) => b.t - a.t);

/* ---------- avisar a outra pessoa pelo bot ----------
   A casa é trancada, então o bot só fica sabendo o tipo do que mudou e o nome de quem fez: nunca o texto, o item ou o valor. */
export function eventoDe(c, id, r, antes, eu) {
  const novo = tipo => r && !antes && r.p === eu ? { ref: `${c}.${id}`, tipo } : null;
  if (c === 'lista') return !r && antes?.p === eu ? { ref: `${c}.${id}`, tira: true } : novo('lista');
  if (c === 'dep') return !r && antes?.p === eu ? { ref: `${c}.${id}`, tira: true } : novo('sonho');
  if (c === 'pagos') return !r && antes?.p === eu ? { ref: `${c}.${id}`, tira: true } : novo('conta');
  if (c === 'recados' && id === eu) return r ? { ref: 'recado', tipo: 'recado' } : { ref: 'recado', tira: true };
  if (c === 'acertos') return r && r.valor > (antes?.valor || 0) ? { ref: `${c}.${id}`, tipo: 'acerto' } : { ref: `${c}.${id}`, tira: true };
  return null;
}
/* junta na fila. Voltou atrás antes de mandar: nem sai do aparelho */
export function porNaFila(fila, N, agora = Date.now()) {
  let L = (fila || []).filter(x => agora - x.em < 864e5);
  for (const n of N) { if (!n) continue; const tinha = L.some(x => x.ref === n.ref && !x.tira); L = L.filter(x => x.ref !== n.ref); if (!(n.tira && tinha)) L.push({ ...n, em: agora }); }
  return L.slice(-60);
}
/* o que os outros fizeram depois da última vez que a pessoa olhou cada aba */
export function novidades(doc, eu, visto = {}) {
  const n = (aba, L) => visto[aba] ? L.filter(r => r.t > visto[aba]).length : 0, V = c => vivos(doc, c).filter(r => r.p !== eu);
  return { dois: n('dois', [...vivos(doc, 'recados').filter(r => r.id !== eu), ...V('dep')]), contas: n('contas', V('pagos')), lista: n('lista', V('lista').filter(r => !r.ok)) };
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
export const novidadesAgora = () => { const e = S.D.dois && !S.D.exemplo ? estadoDois() : null; return e ? novidades(e.doc, S.D.dois.eu, e.visto) : { dois: 0, contas: 0, lista: 0 }; };
/* olhou a aba. Na primeira vez, tudo o que já estava lá conta como visto. O relógio do outro aparelho pode estar adiantado */
export function marcarVisto(aba) {
  const e = estadoDois(); if (!e) return; const ate = Math.max(Date.now(), ...['recados', 'dep', 'pagos', 'lista'].flatMap(c => Object.values(e.doc[c]).map(r => r.t)).filter(t => t < Date.now() + 864e5));
  const v = { ...e.visto }; for (const a of ['dois', 'contas', 'lista']) if (!v[a] || a === aba) v[a] = ate;
  if (JSON.stringify(v) !== JSON.stringify(e.visto)) { e.visto = v; guardar(); }
}
function guardar() { try { localStorage.setItem(CH, JSON.stringify(MEM)); } catch { /* sem espaço: a nuvem continua valendo */ } }
export function esquecer() { MEM = null; clearTimeout(TIMER); try { localStorage.removeItem(CH); } catch { /* segue */ } }
export const ouvintes = new Set();
const avisar = m => ouvintes.forEach(f => f(m));

let OCUPADO = null, DE_NOVO = false, TIMER = null, FALHAS = 0, TENTOU = 0;
/* a tela só pede de novo sozinha se faz tempo desde a última tentativa, tenha dado certo ou não */
export const horaDeBuscar = (agora = Date.now()) => agora - TENTOU > 30e3;
/* falhou: espera 20 s, depois 40 s, até 5 minutos. Nada fica martelando a nuvem */
export const esperaDaFalha = n => Math.min(300e3, 20e3 * 2 ** Math.max(0, n - 1));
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
  TENTOU = Date.now();
  OCUPADO = (async () => {
    let mudou = false;
    try { do { DE_NOVO = false; mudou = (await rodada()) || mudou; } while (DE_NOVO); FALHAS = 0; await avisarCasa(); return { ok: true, mudou }; }
    catch (e) { if (MEM) { if (MEM.rev < 0) MEM.rev = 0; MEM.erro = e.message; guardar(); agendarDois(esperaDaFalha(++FALHAS)); TIMER?.unref?.(); } return { ok: false, mudou, erro: e.message }; }
    finally { OCUPADO = null; }
  })();
  OCUPADO.then(r => avisar(r.ok ? (r.mudou ? 'mudou' : 'ok') : 'erro'));
  return OCUPADO;
}
/* conta ao bot quem quer receber e o que há de novo. Se falhar, a casa segue normal e a fila tenta na próxima volta */
async function avisarCasa() {
  const e = MEM, d = S.D.dois; if (!e || !d) return;
  try {
    const b = estadoBot(), marca = b.ligado && b.chave ? `${d.eu}.${b.chave.slice(0, 12)}` : null;
    if (!marca && !e.avisado && !e.fila?.length) return;
    const { token } = await derivar(e.codigo);
    if (marca && (marca !== e.avisado || e.querNovo)) { const r = await pedir('casa-ligar', token, { p: d.eu, bot: b.chave, ...(e.querNovo ? { quer: e.quer } : {}) }); if (MEM !== e) return; e.avisado = marca; if (r.quer) e.quer = r.quer; delete e.querNovo; guardar(); }
    else if (!marca && e.avisado) { await pedir('casa-sair', token, { p: d.eu }); if (MEM !== e) return; delete e.avisado; guardar(); }
    const L = porNaFila(e.fila, []); e.fila = L; if (!L.length) return;
    /* ninguém da casa ligou os avisos: o nome e a novidade nem saem do aparelho */
    const { tem } = await pedir('casa-tem', token, { p: d.eu }); if (MEM !== e) return;
    if (!tem) { e.fila = e.fila.filter(x => !L.includes(x)); return guardar(); }
    await pedir('casa-novidade', token, { p: d.eu, nome: d.nome, L: L.map(({ ref, tipo, tira }) => tira ? { ref, tira } : { ref, tipo }) });
    if (MEM !== e) return; e.fila = e.fila.filter(x => !L.includes(x)); guardar();
  } catch { /* fica para a próxima volta */ }
}
export const AVISOS_CASA = { recado: 'Recados', lista: 'Lista de compras', sonho: 'Dinheiro guardado para os sonhos', contas: 'Contas pagas e acerto do mês' };
export const avisosDaCasa = () => estadoDois()?.quer || Object.keys(AVISOS_CASA);
export function escolherAvisos(quer) { const e = estadoDois(); if (!e) return; e.quer = quer; e.querNovo = true; guardar(); agendarDois(0); }
/* as contas da casa que eu cuido e ainda não foram pagas: o bot lembra no dia, só pelo dia */
daCasa.dias = hoje => { const e = estadoDois(), eu = S.D.dois?.eu; if (!e || !eu) return []; const m = mesDe(hoje); return [m, addMes(m, 1)].flatMap(x => fixasDoMes(e.doc, x, hoje)).filter(f => f.quem === eu && !f.paga).map(f => f.data).sort(); };
export function agendarDois(ms = 1500) { if (!S.D.dois || S.D.exemplo) return; clearTimeout(TIMER); TIMER = setTimeout(sincronizarDois, ms); }
aoSalvar.add(() => agendarDois());
/* muda registros da casa (metas, depósitos, acertos): [[coleção, id, registro ou null], ...]. Devolve uma função que desfaz */
export function mexer(L, tipo) {
  const e = estadoDois(), antes = L.map(([c, id]) => [c, id, e.doc[c][id] && !e.doc[c][id].x ? (({ t, ...r }) => r)(e.doc[c][id]) : null]);
  const eu = S.D.dois.eu, avisa = N => { if (vivos(e.doc, 'pessoas').length > 1) e.fila = porNaFila(e.fila, N); }, extra = tipo && { ref: `${tipo}.${Date.now().toString(36)}`, tipo };
  L.forEach(([c, id, r]) => por(e.doc, c, id, r)); avisa([...L.map(([c, id, r], i) => eventoDe(c, id, r, antes[i][2], eu)), extra]); guardar(); agendarDois(800);
  return () => { if (MEM !== e) return; antes.forEach(([c, id, r]) => por(e.doc, c, id, r)); avisa([...L.map(([c, id, r]) => { const v = eventoDe(c, id, r, antes.find(a => a[0] === c && a[1] === id)[2], eu); return v && !v.tira ? { ref: v.ref, tira: true } : null; }), extra && { ref: extra.ref, tira: true }]); guardar(); agendarDois(800); };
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
  await pedir('casa-sair', token, { p: eu }).catch(() => {});   /* quem sai não recebe mais aviso da casa */
  for (let i = 0; i < 4; i++) {
    const r = await pedir('ler', token, { rev: 0 }); if (r.vazio) break;
    const doc = limparDoc(await decifrar(r.dados, chave));
    for (const g of vivos(doc, 'gastos')) if (g.p === eu) por(doc, 'gastos', g.id, null);
    por(doc, 'pessoas', eu, null); if (doc.recados[eu]) por(doc, 'recados', eu, null);
    if (!vivos(doc, 'pessoas').length) { await pedir('apagar', token); break; }
    const w = await pedir('gravar', token, { base: r.rev, dados: await cifrar(doc, chave) }); if (!w.conflito) break;
    if (i === 3) throw new Error('Não deu para sair agora. Tente de novo em instantes.');
  }
  S.D.dois = null; esquecer(); S.D.lancamentos.forEach(l => { delete l.dois; }); salvar();
}
