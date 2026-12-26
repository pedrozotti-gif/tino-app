/* Backup e sincronização entre aparelhos (o "cofre").
   - Sem e-mail e sem senha: o app cria um código de 32 letras (160 bits de sorte). Quem tem o código abre o backup.
   - Do código saem duas coisas: o token de acesso (vai para a nuvem) e a chave que tranca os dados (nunca sai do aparelho).
     A nuvem guarda só um bloco cifrado (AES-GCM): nem quem cuida do servidor consegue ler os valores.
   - Cada aparelho guarda a última versão que combinou com a nuvem (a "base"). Quando os dois lados mudaram,
     junta pela base: o que foi criado em qualquer lado fica, o que foi apagado em um lado sai, e numa mesma
     anotação mexida dos dois lados vale a deste aparelho.
   O endereço da nuvem é o mesmo do bot (nuvem.json). Sem ele, o recurso aparece como "em breve". */
import { S, salvar, normalizar, aoSalvar } from './estado.js';
import { nuvem } from './bot.js';

const CH = 'tino-app:cofre', CH_BASE = 'tino-app:cofre-base', ALFA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const MAX_CIFRADO = 1_400_000;

/* ---------- o código ---------- */
export function gerarCodigo(bytes = crypto.getRandomValues(new Uint8Array(20))) {
  let bits = 0, v = 0, s = '';
  for (const b of bytes) { v = ((v << 8) | b) & 0xfffff; bits += 8; while (bits >= 5) { s += ALFA[(v >>> (bits - 5)) & 31]; bits -= 5; } }
  return s.match(/.{4}/g).join('-');
}
/* aceita com ou sem traço, minúscula, espaço, e troca O por 0 e I/L por 1 (as letras que confundem) */
export function limparCodigo(t) {
  const c = String(t || '').toUpperCase().replace(/[\s\-.]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  return /^[0-9A-HJKMNP-TV-Z]{32}$/.test(c) ? c.match(/.{4}/g).join('-') : null;
}
const sha = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const hex = u => [...u].map(b => b.toString(16).padStart(2, '0')).join('');
export async function derivar(codigo) {
  const c = codigo.replace(/-/g, '');
  const chave = await crypto.subtle.importKey('raw', await sha('tino-cofre-chave:' + c), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return { token: hex(await sha('tino-cofre-acesso:' + c)), chave };
}

/* ---------- trancar e abrir ---------- */
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const deB64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
async function gzip(u, comprimir) {
  const s = new Blob([u]).stream().pipeThrough(comprimir ? new CompressionStream('gzip') : new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
/* versão 1: comprimido; versão 2: sem compressão (navegador antigo). A versão entra na conferência da cifra */
export async function cifrar(obj, chave) {
  let d = new TextEncoder().encode(JSON.stringify(obj)), ver = 2;
  if (typeof CompressionStream === 'function') { d = await gzip(d, true); ver = 1; }
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new Uint8Array([ver]) }, chave, d));
  const tudo = new Uint8Array(13 + c.length); tudo[0] = ver; tudo.set(iv, 1); tudo.set(c, 13);
  return b64(tudo);
}
export async function decifrar(txt, chave) {
  const u = deB64(txt), ver = u[0];
  if (ver !== 1 && ver !== 2) throw new Error('Backup de uma versão que este app não conhece.');
  let d = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(1, 13), additionalData: new Uint8Array([ver]) }, chave, u.slice(13)));
  if (ver === 1) d = await gzip(d, false);
  return JSON.parse(new TextDecoder().decode(d));
}

/* ---------- juntar dois aparelhos pela base (parte pura, testada em testes/cofre.test.mjs) ---------- */
const igual = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
const objeto = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const temId = x => objeto(x) && (typeof x.id === 'string' || typeof x.id === 'number');
const listaComId = (...ls) => ls.every(l => Array.isArray(l) && l.every(temId)) && ls.some(l => l.length);
/* undefined = "não existe". prefere: quem ganha quando o mesmo valor mudou dos dois lados ('l' este aparelho, 'r' a nuvem) */
export function juntar3(b, l, r, prefere = 'l') {
  if (igual(l, r)) return l;
  if (igual(b, l)) return r;
  if (igual(b, r)) return l;
  if (l !== undefined && r !== undefined && listaComId(l, r)) {
    const bb = new Map((Array.isArray(b) ? b : []).filter(temId).map(x => [x.id, x])), ml = new Map(l.map(x => [x.id, x])), mr = new Map(r.map(x => [x.id, x]));
    const ids = [...new Set([...l.map(x => x.id), ...r.map(x => x.id)])];
    return ids.map(id => juntar3(bb.get(id), ml.get(id), mr.get(id), prefere)).filter(x => x !== undefined);
  }
  if (objeto(l) && objeto(r)) {
    const bo = objeto(b) ? b : {}, o = {};
    for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) { const v = juntar3(bo[k], l[k], r[k], prefere); if (v !== undefined) o[k] = v; }
    return o;
  }
  /* apagado de um lado e mexido do outro: fica o que foi mexido */
  if (l === undefined) return r;
  if (r === undefined) return l;
  return prefere === 'r' ? r : l;
}
/* aparelho sem nada anotado: no lugar de juntar, fica com o backup */
export const vazio = D => !D.pronto && !D.lancamentos?.length && !D.movimentos?.length;
const ordenar = D => { D.lancamentos.sort((a, b) => a.data.localeCompare(b.data)); return D; };

/* ---------- o estado neste aparelho ---------- */
const lerJ = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
export const estadoCofre = () => lerJ(CH) || {};
export const cofreLigado = () => !!estadoCofre().codigo;
export const ouvintes = new Set();
let QUIETO = false, OCUPADO = null, DE_NOVO = false, TIMER = null;
export const ocupado = () => !!OCUPADO;
function marcar(p) { const e = { ...estadoCofre(), ...p }; localStorage.setItem(CH, JSON.stringify(e)); ouvintes.forEach(f => f(e)); return e; }
const gravarBase = D => localStorage.setItem(CH_BASE, JSON.stringify(D));
function trocarDados(novo) { QUIETO = true; try { S.D = novo; salvar(); } finally { QUIETO = false; } }

export async function pedir(rota, token, corpo) {
  const n = await nuvem(); if (!n) throw new Error('O backup ainda não está disponível.');
  let r;
  try { r = await fetch(`${n.url}/cofre/${rota}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify(corpo || {}) }); }
  catch { throw new Error('Sem internet. Seus dados continuam salvos neste aparelho.'); }
  const j = await r.json().catch(() => ({}));
  if (r.status === 409) return { conflito: true, ...j };
  if (!r.ok) throw new Error(j.erro || 'O backup não respondeu. Tente de novo em instantes.');
  return j;
}

/* uma volta: lê a nuvem, junta se precisar, manda se mudou. Devolve true se os dados deste aparelho mudaram */
async function rodada() {
  const e = estadoCofre(); if (!e.codigo || S.D.exemplo) return false;
  const { token, chave } = await derivar(e.codigo);
  let rev = e.rev || 0, mudou = false;
  for (let i = 0; i < 4; i++) {
    /* aparelho zerado pede o backup inteiro, mesmo se a versão não mudou */
    const baseTxt = localStorage.getItem(CH_BASE), r = await pedir('ler', token, { rev: vazio(S.D) ? 0 : rev });
    if (r.vazio && rev > 0) throw new Error('O backup não está mais na nuvem. Desligue e ligue de novo para criar outro.');
    let remoto = null;
    if (r.dados) {
      remoto = normalizar(await decifrar(r.dados, chave));
      const local = S.D;
      /* aparelho zerado (saiu do exemplo, perguntas do começo): volta com o backup, sem apagar a nuvem.
         Sem a base (raro), junta tudo e, no que mudou dos dois lados, fica o da nuvem */
      const novo = vazio(local) ? remoto : ordenar(normalizar(juntar3(baseTxt ? JSON.parse(baseTxt) : {}, JSON.parse(JSON.stringify(local)), remoto, baseTxt ? 'l' : 'r')));
      if (!igual(novo, local)) { trocarDados(novo); mudou = true; }
    }
    rev = r.rev || 0;
    const agora = JSON.stringify(S.D), naNuvem = remoto ? JSON.stringify(remoto) : (r.vazio ? null : baseTxt);
    if (agora !== naNuvem && !vazio(S.D)) {
      const dados = await cifrar(S.D, chave);
      if (dados.length > MAX_CIFRADO) throw new Error('Seus dados passaram do tamanho do backup. Baixe uma cópia em Ajustes.');
      const w = await pedir('gravar', token, { base: rev, dados });
      if (w.conflito) { rev = -1; continue; }   /* outro aparelho gravou no meio: lê tudo de novo e junta */
      rev = w.rev;
    }
    localStorage.setItem(CH_BASE, agora); marcar({ rev, em: Date.now(), erro: null });
    return mudou;
  }
  throw new Error('Os aparelhos mudaram ao mesmo tempo. Tente de novo em instantes.');
}
/* uma de cada vez: se chamarem no meio, roda mais uma volta no fim */
export function sincronizarCofre() {
  if (OCUPADO) { DE_NOVO = true; return OCUPADO; }
  OCUPADO = (async () => {
    let mudou = false;
    try { do { DE_NOVO = false; mudou = (await rodada()) || mudou; } while (DE_NOVO); return { ok: true, mudou }; }
    catch (e) { marcar({ erro: e.message }); return { ok: false, mudou, erro: e.message }; }
    finally { OCUPADO = null; }
  })();
  return OCUPADO;
}
/* cada vez que o app salva, manda em alguns segundos (várias mudanças seguidas viram um envio só) */
export let aoMudarDeFora = () => {};
export const quandoMudarDeFora = f => { aoMudarDeFora = f; };
export function agendar(ms = 2500) {
  if (!cofreLigado() || QUIETO) return;
  clearTimeout(TIMER); TIMER = setTimeout(async () => { const r = await sincronizarCofre(); if (r.mudou) aoMudarDeFora(); }, ms);
}
aoSalvar.add(() => agendar());

/* ---------- ligar, entrar, desligar ---------- */
/* primeiro aparelho: cria o código e manda os dados de agora */
export async function ligarCofre() {
  const codigo = gerarCodigo();
  localStorage.removeItem(CH_BASE); marcar({ codigo, rev: 0, em: null, erro: null, criado: Date.now() });
  const r = await sincronizarCofre();
  if (!r.ok) { desligarCofre(); throw new Error(r.erro); }
  return codigo;
}
/* outro aparelho: confere o código e traz o backup. modo 'juntar' mantém o que já havia aqui */
export async function lerBackup(txt) {
  const codigo = limparCodigo(txt); if (!codigo) throw new Error('O código tem 32 letras e números, em 8 grupos de 4.');
  const { token, chave } = await derivar(codigo), r = await pedir('ler', token, { rev: 0 });
  if (!r.dados) throw new Error('Não achei um backup com esse código. Confira as letras.');
  return { codigo, rev: r.rev, dados: normalizar(await decifrar(r.dados, chave)) };
}
export async function entrarCofre(b, modo = 'trocar') {
  const novo = modo === 'juntar' && !vazio(S.D) ? ordenar(normalizar(juntar3({}, JSON.parse(JSON.stringify(S.D)), b.dados, 'r'))) : b.dados;
  gravarBase(b.dados); marcar({ codigo: b.codigo, rev: b.rev, em: Date.now(), erro: null });
  trocarDados(novo);
  if (modo === 'juntar') await sincronizarCofre();
}
export function desligarCofre() { clearTimeout(TIMER); localStorage.removeItem(CH); localStorage.removeItem(CH_BASE); ouvintes.forEach(f => f({})); }
export async function apagarCofre() {
  const e = estadoCofre(); if (!e.codigo) return;
  const { token } = await derivar(e.codigo);
  await pedir('apagar', token);
  desligarCofre();
}
