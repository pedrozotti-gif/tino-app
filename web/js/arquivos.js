/* Abre o arquivo do banco, seja qual for: OFX, CSV, PDF, Excel (novo e antigo) ou um zip com um deles dentro.
   Tudo acontece no aparelho: nada aqui faz pedido à internet, fora buscar o próprio leitor de PDF, que mora no site do Tino (vendor/, pdf.js da Mozilla, licença Apache 2.0).
   abrirArquivo devolve o que gastos.js sabe ler: um texto (OFX ou CSV), { R } (linhas de uma planilha) ou { L, cartao, pronto, total } (lançamentos de um PDF). */
import { limpo, lerData, lerValor, conferirSaldo } from './gastos.js';
import { diasEntre } from './calculos.js';

const erro = t => { throw new Error(t); };
const MAX_ABERTO = 60e6;   // um zip pequeno pode esconder um arquivo gigante

export async function abrirArquivo(buf, hoje, pedirSenha = async () => null, fundo = 0) {
  const b = new Uint8Array(buf), t0 = new TextDecoder('latin1').decode(b.subarray(0, 1024));
  if (t0.includes('%PDF-')) return lerPdf(b, hoje, pedirSenha);
  if (b[0] === 80 && b[1] === 75) {
    const Z = abrirZip(b); if (Z.nomes.includes('xl/workbook.xml')) return { R: await lerXlsx(Z) };
    const n = fundo ? null : Z.nomes.find(x => /\.(ofx|csv|xlsx|xls|pdf|txt)$/i.test(x) && !/^__MACOSX|\/\./.test(x)); if (!n) erro('Não achei extrato dentro desse arquivo zip. Procure um OFX, CSV, Excel ou PDF.');
    return abrirArquivo((await Z.ler(n)).buffer, hoje, pedirSenha, 1);
  }
  if (b[0] === 0xD0 && b[1] === 0xCF && b[2] === 0x11 && b[3] === 0xE0) return { R: lerXls(b) };
  let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { t = new TextDecoder('windows-1252').decode(b); }
  /* bancos brasileiros também mandam "Excel" que é uma página com tabela */
  if (/<table[\s>]/i.test(t) && !/<OFX>|<STMTTRN>/i.test(t)) return { R: lerTabelaHtml(t) };
  return t;
}

/* ---------- zip e Excel novo (.xlsx) ---------- */
export function abrirZip(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), M = new Map(), ruim = 'Esse arquivo parece estragado. Baixe de novo no banco.'; let f = b.length - 22;
  while (f >= 0 && v.getUint32(f, true) !== 0x06054b50) f--; if (f < 0) erro(ruim);
  let p = v.getUint32(f + 16, true); const n = v.getUint16(f + 10, true);
  try {
    for (let i = 0; i < n && v.getUint32(p, true) === 0x02014b50; i++) {
      const nl = v.getUint16(p + 28, true), nome = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl));
      M.set(nome, { cifrado: v.getUint16(p + 8, true) & 1, met: v.getUint16(p + 10, true), comp: v.getUint32(p + 20, true), tam: v.getUint32(p + 24, true), pos: v.getUint32(p + 42, true) });
      p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    }
  } catch (e) { erro(ruim); }
  return { nomes: [...M.keys()], ler: async nome => {
    const e = M.get(nome); if (!e) return null; if (e.cifrado) erro('Esse arquivo tem senha. Abra no computador, tire a senha e tente de novo.'); if (e.tam > MAX_ABERTO) erro('Esse arquivo é grande demais. Exporte um período menor, como 3 meses.');
    const ini = e.pos + 30 + v.getUint16(e.pos + 26, true) + v.getUint16(e.pos + 28, true), d = b.subarray(ini, ini + e.comp); if (e.met === 0) return d.slice(); if (e.met !== 8) erro(ruim);
    if (typeof DecompressionStream === 'undefined') erro('Este navegador é antigo e não abre Excel. Atualize, ou baixe o extrato em OFX ou CSV.');
    const lei = new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), P = []; let tot = 0;
    for (;;) { const { done, value } = await lei.read(); if (done) break; tot += value.length; if (tot > MAX_ABERTO) { lei.cancel(); erro('Esse arquivo é grande demais. Exporte um período menor, como 3 meses.'); } P.push(value); }
    const r = new Uint8Array(tot); let o = 0; P.forEach(x => { r.set(x, o); o += x.length; }); return r;
  } };
}
const desX = s => s.replace(/<[^>]*>/g, '').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16) || 32)).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d || 32)).replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const p2 = n => String(n).padStart(2, '0');
/* o Excel guarda a data como "dias desde 1900" */
const dataSerie = (n, d1904) => { const d = new Date(Math.round((n + (d1904 ? 1462 : 0) - 25569) * 864e5)); return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`; };
const numero = n => Math.abs(n % 1) < 1e-9 && Math.abs(n) >= 1e8 ? String(n) : n.toFixed(2).replace('.', ',');
const fmtData = (id, f) => (id >= 14 && id <= 17) || id === 22 || (f && /[dy]/i.test(f.replace(/"[^"]*"|\[[^\]]*\]|\\./g, '')) && !/#|0\.0/.test(f));
export async function lerXlsx(Z) {
  const ler = async n => { const d = await Z.ler(n); return d ? new TextDecoder().decode(d) : ''; }, wb = await ler('xl/workbook.xml'), rel = await ler('xl/_rels/workbook.xml.rels'), est = await ler('xl/styles.xml'), d1904 = /date1904="(1|true)"/.test(wb);
  const S = [...(await ler('xl/sharedStrings.xml')).matchAll(/<si[\s>]([\s\S]*?)<\/si>/g)].map(m => [...m[1].replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(t => desX(t[1])).join(''));
  const F = {}; for (const m of est.matchAll(/<numFmt\s[^>]*>/g)) F[+/numFmtId="(\d+)"/.exec(m[0])?.[1]] = desX(/formatCode="([^"]*)"/.exec(m[0])?.[1] || '');
  const eData = [...(/<cellXfs[\s\S]*?<\/cellXfs>/.exec(est)?.[0] || '').matchAll(/<xf\s[^>]*>/g)].map(m => { const id = +/numFmtId="(\d+)"/.exec(m[0])?.[1] || 0; return fmtData(id, F[id]); });
  const abas = [...wb.matchAll(/<sheet\s[^>]*>/g)].filter(m => !/state="(very)?hidden"/i.test(m[0])).map(m => { const id = /r:id="([^"]+)"/.exec(m[0])?.[1], alvo = [...rel.matchAll(/<Relationship\s[^>]*>/g)].map(r => r[0]).find(r => r.includes(`Id="${id}"`)); return (/Target="([^"]+)"/.exec(alvo || '')?.[1] || '').replace(/^\/?(xl\/)?/, 'xl/'); }).filter(Boolean);
  let melhor = [];
  for (const a of (abas.length ? abas : ['xl/worksheets/sheet1.xml']).slice(0, 8)) {
    const R = [];
    for (const l of (await ler(a)).matchAll(/<row[\s>][\s\S]*?<\/row>/g)) {
      const L = []; let k = 0;
      for (const c of l[0].matchAll(/<c(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const at = c[1] || '', ref = /\br="([A-Z]+)\d+"/.exec(at)?.[1]; if (ref) k = [...ref].reduce((s, x) => s * 26 + x.charCodeAt(0) - 64, 0) - 1; if (k > 200) break;
        const tipo = /\bt="(\w+)"/.exec(at)?.[1], v = /<v[^>]*>([\s\S]*?)<\/v>/.exec(c[2] || '')?.[1]; let x = '';
        if (tipo === 'inlineStr') x = desX(/<is>([\s\S]*?)<\/is>/.exec(c[2] || '')?.[1] || ''); else if (v == null) x = ''; else if (tipo === 's') x = S[+v] ?? ''; else if (tipo === 'str' || tipo === 'd') x = desX(v); else if (tipo === 'b' || tipo === 'e') x = '';
        else x = eData[+/\bs="(\d+)"/.exec(at)?.[1]] && +v > 20000 && +v < 80000 ? dataSerie(+v, d1904) : numero(+v);
        L[k++] = String(x).trim();
      }
      R.push(Array.from(L, x => x ?? ''));
    }
    const cheio = R.filter(l => l.filter(Boolean).length > 1); if (cheio.length > melhor.filter(l => l.filter(Boolean).length > 1).length) melhor = R;
  }
  return melhor;
}
export const lerTabelaHtml = t => [...t.matchAll(/<tr[\s>][\s\S]*?(?=<tr[\s>]|<\/table|$)/gi)].map(m => [...m[0].matchAll(/<t[dh](?:\s[^>]*)?>([\s\S]*?)(?=<t[dh][\s>]|<\/tr|<\/t[dh]>|$)/gi)].map(c => desX(c[1].replace(/<br\s*\/?>/gi, ' ')).replace(/\s+/g, ' ').trim())).filter(l => l.some(Boolean));

/* ---------- Excel antigo (.xls, BIFF8): só o texto e os números das células ---------- */
export function lerXls(b) {
  const ruim = 'Não consegui abrir esse Excel. Baixe de novo em OFX ou CSV, ou abra a planilha e salve como .xlsx.';
  try {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), TS = 1 << v.getUint16(30, true), corte = v.getUint32(56, true), FIM = 0xFFFFFFFA, set = n => (n + 1) * TS;
    const difat = []; for (let i = 0; i < 109; i++) { const x = v.getUint32(76 + i * 4, true); if (x < FIM) difat.push(x); }
    for (let s = v.getUint32(68, true), g = 0; s < FIM && g < 1000; g++) { for (let i = 0; i < TS / 4 - 1; i++) { const x = v.getUint32(set(s) + i * 4, true); if (x < FIM) difat.push(x); } s = v.getUint32(set(s) + TS - 4, true); }
    const fat = i => { const s = difat[Math.floor(i / (TS / 4))]; return s == null ? 0xFFFFFFFE : v.getUint32(set(s) + i % (TS / 4) * 4, true); };
    const cadeia = (s, lim = 2e5) => { const P = []; for (; s < FIM && P.length < lim; s = fat(s)) P.push(b.subarray(set(s), set(s) + TS)); return junta(P); };
    const junta = P => { const r = new Uint8Array(P.reduce((t, x) => t + x.length, 0)); let o = 0; P.forEach(x => { r.set(x, o); o += x.length; }); return r; };
    const dir = cadeia(v.getUint32(48, true)), dv = new DataView(dir.buffer), E = [];
    for (let p = 0; p + 128 <= dir.length; p += 128) E.push({ nome: new TextDecoder('utf-16le').decode(dir.subarray(p, p + Math.max(0, dv.getUint16(p + 64, true) - 2))), ini: dv.getUint32(p + 116, true), tam: dv.getUint32(p + 120, true) });
    const w = E.find(e => /^(Workbook|Book)$/i.test(e.nome)); if (!w) erro(ruim); let d;
    if (w.tam < corte) { const mini = cadeia(E[0].ini), mf = cadeia(v.getUint32(60, true)), mv = new DataView(mf.buffer), P = []; for (let s = w.ini, g = 0; s < FIM && g < 1e4; g++) { P.push(mini.subarray(s * 64, s * 64 + 64)); s = mv.getUint32(s * 4, true); } d = junta(P); } else d = cadeia(w.ini);
    d = d.slice(0, w.tam); const x = new DataView(d.buffer), S = [], xf = [], F = {}, R = []; let abas = 0, fim = 0, d1904 = false, esperaTexto = null;
    const poe = (l, c, t) => { if (abas === 1 && l < 65536 && c < 200) ((R[l] ||= [])[c] = String(t).trim()); }, rk = n => { const q = new DataView(new ArrayBuffer(8)); q.setInt32(0, n & ~3); const r = n & 2 ? n >> 2 : q.getFloat64(0); return n & 1 ? r / 100 : r; };
    const num = (n, ix) => fmtData(xf[ix], F[xf[ix]]) && n > 20000 && n < 80000 ? dataSerie(n, d1904) : numero(n);
    /* texto que pode continuar no registro seguinte: cada continuação recomeça com um byte que diz se as letras têm 1 ou 2 bytes */
    const lerSst = blocos => { let k = 0, p = 8; const u8 = () => { if (p >= blocos[k].length) { k++; p = 0; } return blocos[k][p++]; }, u16 = () => u8() | u8() << 8, pula = n => { while (n-- > 0) u8(); }, total = new DataView(blocos[0].buffer, blocos[0].byteOffset).getUint32(4, true);
      for (let i = 0; i < total && k < blocos.length; i++) { let n = u16(), fl = u8(), t = ''; const runs = fl & 8 ? u16() : 0, ext = fl & 4 ? u16() | u16() << 16 : 0; let duplo = fl & 1; while (n-- > 0) { if (p >= blocos[k].length) { k++; p = 0; duplo = blocos[k][p++] & 1; } t += String.fromCharCode(duplo ? u16() : u8()); } pula(runs * 4 + ext); S.push(t); } };
    const curto = (o, larg) => { const n = larg === 2 ? x.getUint16(o, true) : d[o], fl = d[o + larg], i = o + larg + 1; return fl & 1 ? new TextDecoder('utf-16le').decode(d.subarray(i, i + n * 2)) : new TextDecoder('latin1').decode(d.subarray(i, i + n)); };
    for (let p = 0; p + 4 <= d.length && !fim;) {
      const id = x.getUint16(p, true), n = x.getUint16(p + 2, true), o = p + 4; p = o + n; if (p > d.length) break;
      if (id === 0x809) { if (x.getUint16(o, true) !== 0x600) erro(ruim); if (x.getUint16(o + 2, true) === 0x10) { abas++; } } else if (id === 0x2F) erro('Esse Excel tem senha. Abra, tire a senha e tente de novo.');
      else if (id === 0x22) d1904 = x.getUint16(o, true) === 1; else if (id === 0x41E) F[x.getUint16(o, true)] = curto(o + 2, 2); else if (id === 0xE0) xf.push(x.getUint16(o + 2, true));
      else if (id === 0xFC) { const B = [d.subarray(o, o + n)]; while (p + 4 <= d.length && x.getUint16(p, true) === 0x3C) { const m = x.getUint16(p + 2, true); B.push(d.subarray(p + 4, p + 4 + m)); p += 4 + m; } lerSst(B); }
      else if (id === 0xFD) poe(x.getUint16(o, true), x.getUint16(o + 2, true), S[x.getUint32(o + 6, true)] ?? ''); else if (id === 0x204) poe(x.getUint16(o, true), x.getUint16(o + 2, true), curto(o + 6, 2));
      else if (id === 0x203) poe(x.getUint16(o, true), x.getUint16(o + 2, true), num(x.getFloat64(o + 6, true), x.getUint16(o + 4, true))); else if (id === 0x27E) poe(x.getUint16(o, true), x.getUint16(o + 2, true), num(rk(x.getInt32(o + 6, true)), x.getUint16(o + 4, true)));
      else if (id === 0xBD) { const c0 = x.getUint16(o + 2, true); for (let k = 0; k < (n - 6) / 6; k++) poe(x.getUint16(o, true), c0 + k, num(rk(x.getInt32(o + 6 + k * 6, true)), x.getUint16(o + 4 + k * 6, true))); }
      else if (id === 0x06) { const l = x.getUint16(o, true), c = x.getUint16(o + 2, true); if (x.getUint16(o + 12, true) !== 0xFFFF) poe(l, c, num(x.getFloat64(o + 6, true), x.getUint16(o + 4, true))); else if (d[o + 6] === 0) esperaTexto = [l, c]; } else if (id === 0x207 && esperaTexto) { poe(...esperaTexto, curto(o, 2)); esperaTexto = null; }
      else if (id === 0x0A && abas >= 1) { if (R.filter(l => l?.filter(Boolean).length > 1).length > 1) fim = 1; else { abas = 0; R.length = 0; } }
    }
    return Array.from(R, l => Array.from(l || [], c => c ?? '')).filter(l => l.some(Boolean));
  } catch (e) { if (/senha|Baixe/.test(e.message)) throw e; erro(ruim); }
}

/* ---------- PDF ---------- */
let PDF = null;
async function leitorPdf() {
  if (!PDF) { PDF = await import('./vendor/pdf.js'); PDF.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.js', import.meta.url).href; }
  return PDF;
}
export async function lerPdf(b, hoje, pedirSenha = async () => null) {
  let lib; try { lib = await leitorPdf(); } catch (e) { erro('Não consegui carregar o leitor de PDF. Confira a internet e tente de novo.'); }
  const tarefa = lib.getDocument({ data: b.slice(), isEvalSupported: false, disableFontFace: true, useSystemFonts: false, verbosity: 0 }); let desistiu = false;
  tarefa.onPassword = async (usar, motivo) => { const s = await pedirSenha(motivo === 2); if (s == null) { desistiu = true; tarefa.destroy(); } else usar(s); };
  let doc; try { doc = await tarefa.promise; } catch (e) { erro(desistiu ? 'Sem a senha não dá para abrir esse PDF.' : 'Não consegui abrir esse PDF. Baixe de novo no banco.'); }
  const P = []; try {
    for (let i = 1; i <= Math.min(doc.numPages, 80); i++) { const pg = await doc.getPage(i), c = await pg.getTextContent(); P.push(c.items.filter(x => x.str?.trim()).map(x => ({ s: x.str, x: x.transform[4], y: x.transform[5], w: x.width, h: Math.abs(x.transform[3]) || Math.abs(x.transform[1]) || x.height || 8 }))); pg.cleanup(); }
  } finally { await tarefa.destroy(); }
  if (P.reduce((t, p) => t + p.length, 0) < 8) erro('Esse PDF é uma imagem, como um print ou papel escaneado, e não dá para ler. Baixe o PDF direto do app do banco.');
  return lancamentosDoPdf(P.map(linhasDaPagina), hoje);
}
/* junta os pedaços de texto que estão na mesma altura. Cada linha: { y, c: [{ s, x, f }] } (x: começo, f: fim) */
export function linhasDaPagina(itens) {
  const L = []; [...itens].sort((a, b) => b.y - a.y || a.x - b.x).forEach(i => { const l = L.find(k => Math.abs(k.y - i.y) < Math.max(2, Math.min(k.h, i.h) * .45)); if (l) l.i.push(i); else L.push({ y: i.y, h: i.h, i: [i] }); });
  return L.map(l => { const c = []; l.i.sort((a, b) => a.x - b.x).forEach(i => { const u = c.at(-1), vao = u ? i.x - u.f : 99; if (u && vao < l.h * .9) { u.s += (vao > l.h * .12 && !/\s$/.test(u.s) ? ' ' : '') + i.s; u.f = i.x + i.w; } else c.push({ s: i.s, x: i.x, f: i.x + i.w }); }); return { y: l.y, h: l.h, c: c.map(k => ({ ...k, s: k.s.replace(/\s+/g, ' ').trim() })).filter(k => k.s) }; });
}
/* onde fica cada coluna no título. "Valor (R$) Saldo (R$)" pode vir num pedaço só: a posição de cada palavra sai da conta das letras */
const dentro = (c, i, n) => { const q = (c.f - c.x) / Math.max(1, c.s.length); return { x: c.x + q * i, f: c.x + q * (i + n) }; };
function colunasDe(l) {
  const r = {}; l.c.forEach(c => { for (const m of limpo(c.s).matchAll(/(saldos?|debitos?|saidas?|creditos?|entradas?|valor(?:es)?)(?: ?\([^)]*\))?/g)) { const p = dentro(c, m.index, m[0].length), k = /^saldo/.test(m[1]) ? 'saldo' : /^(deb|sai)/.test(m[1]) ? 'deb' : /^(cred|ent)/.test(m[1]) ? 'cred' : 'val'; r[k] ||= p; } });
  return r;
}
const longe = (a, b) => Math.min(Math.abs(a.f - b.f), Math.abs(a.x - b.x));
const SIGLA = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const RE_DATA = /^(?:(?:seg|ter|qua|qui|sex|sab|dom)[a-z-]*,? ?)?(\d{1,2})(?: ?\/ ?(\d{1,2})(?: ?\/ ?(\d{4}|\d{2}))?|(?: de)?[ /-](jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?(?:(?: de)?[ /-](\d{4}(?=\s|$|[-–|])|(?<=[/-])\d{2}(?=\s|$)))?)(?=\s|$|[-–|])/;
const RE_VALOR = /(?:([-−–+]) ?)?(?:r\$ ?)?([-−–+])? ?(\d{1,3}(?:\.\d{3})+,\d{2}|\d+,\d{2})(?!\d|%) ?([-−–+](?=\s|$))?(?: ?(d|c|db|cr)(?=\s|$))?/g;
/* linhas que têm data e valor, mas não são lançamento */
const RESUMO = /^((saldo|total|subtotal|limite|periodo|cet|iof de financ|taxa|previsao)(?=\W|$)|valor (total|minimo|do documento)|pagamento minimo|vencimento|emissao|emitido|data d[eo]|melhor dia|fechamento|fatura (anterior|atual|de)|proxim[ao] |juros (de|do|da|rotativo|mora)|encargos|iof (de|do) financ|parcelamento de|nosso numero|cotacao|dolar (de|do)|conversao|pagina\b|pag\.? ?\d)/;
const PARA = /(proximas faturas|compras parceladas ?- ?proxim|lancamentos futuros|parcelas futuras|demais faturas|simulacao|opcoes de (parcelamento|pagamento)|parcele (sua|a) fatura)/, PARA_TITULO = /^(encargos cobrados|limites? de credito|boleto|ficha de compensacao|autenticacao mecanica|recibo do pagador)/;
const VOLTA = /(lancamentos|transacoes|movimentac|compras|historico|despesas|detalhamento|detalhes da fatura|pagamentos)/;

/* o cartão que a própria fatura descreve: nome do banco, dias e limite */
const BANCOS_PDF = [['Nubank', /\bnubank\b|\bnu pagamentos/g], ['Itaú', /\bitau(card)?\b/g], ['Inter', /\bbanco inter\b|\binter\b/g], ['C6', /\bc6\b/g], ['Santander', /\bsantander\b/g], ['Bradesco', /\bbradesco\b/g], ['Caixa', /\bcartoes caixa\b|\bcaixa economica\b/g], ['Banco do Brasil', /\bbanco do brasil\b|\bourocard\b/g], ['XP', /\bbanco xp\b|\bcartao xp\b/g], ['PicPay', /\bpicpay\b/g], ['Mercado Pago', /\bmercado pago\b/g], ['Neon', /\bbanco neon\b|\bneon pagamentos\b/g], ['Will', /\bwill (bank|financeira)\b/g]];
export function dadosDoCartao(tudo) {
  /* "vencimento: 10/12/2026" ou "10 dez 2026" */
  const dv = /(?:vencimento|vence)[^\d\n]{0,60}(\d{1,2}) ?(?:\/ ?(\d{1,2}) ?\/ ?(\d{4}|\d{2})|(?:de )?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?(?: de)? ?(\d{4}))/.exec(tudo); if (!dv) return null;
  const vence = lerData(`${dv[1]}/${dv[2] || SIGLA.indexOf(dv[4]) + 1}/${dv[3] || dv[5]}`, '9999-12-31'); if (!vence) return null;
  /* o nome do banco vem no topo ou se repete; uma compra "no Mercado Pago" aparece uma vez só, no meio */
  const topo = tudo.slice(0, 600), N = BANCOS_PDF.map(([n, re]) => ({ n, i: tudo.search(re), q: (tudo.match(re) || []).length + 5 * (topo.match(re) || []).length })).filter(x => x.q > 1).sort((a, b) => b.q - a.q || a.i - b.i);
  const f = /(?:fechamento|fechou|melhor (?:dia|data) (?:de|para) compra)[^\d\n]{0,40}(\d{1,2})(?= ?(?:\/|de |\s|$))/.exec(tudo) || /periodo[^\d\n]{0,30}\d{1,2}[ /][a-z\d/ ]{2,12} a (\d{1,2})(?=[ /])/.exec(tudo), l = /limite (?:total|de credito)[^\d\n]{0,40}(\d{1,3}(?:\.\d{3})*,\d{2})/.exec(tudo), dia = f && +f[1];
  return { vence, nome: N[0]?.n || null, fecha: dia >= 1 && dia <= 31 ? dia : null, limite: l && lerValor(l[1]) >= 50 ? lerValor(l[1]) : null };
}

/* linhas de todas as páginas -> { L: [{ data, v, desc }], cartao, pronto: true, total } com v negativo no que saiu */
export function lancamentosDoPdf(paginas, hoje) {
  const T = paginas.flat().map(l => limpo(l.c.map(c => c.s).join(' '))), tudo = T.join('\n');
  const pf = [/pagamento minimo/, /(total|valor) (da|desta|dessa) (sua )?fatura/, /limite (total|de credito|disponivel|utilizado)/, /melhor dia (de|para) compra/, /resumo da fatura|fatura (atual|anterior|fechada)/].filter(r => r.test(tudo)).length, pe = [/saldo (anterior|inicial|final|do dia|em conta|disponivel)/, /extrato/, /agencia/, /pix (enviado|recebido)|transferencia (enviada|recebida)/, /total de (entradas|saidas)/].filter(r => r.test(tudo)).length, cartao = pf >= 2 && pf >= pe;
  /* o ano: muitas linhas só dizem "05 DEZ". Vale o ano mais novo que não passa do fim do período */
  const inteiras = (re) => { const m = re.exec(tudo); return m && lerData(m[1].replace(/ /g, ''), hoje); }, D = '(\\d{1,2} ?/ ?\\d{1,2} ?/ ?\\d{2,4})';
  const ref = inteiras(new RegExp(`(?:periodo|de|entre)[^\\n]{0,30}\\d{1,2} ?/ ?\\d{1,2} ?/ ?\\d{2,4} ?(?:a|ate|e|-) ?${D}`)) || (cartao && inteiras(new RegExp(`vencimento[^\\d]{0,60}${D}`))) || (cartao && inteiras(new RegExp(`vence[^\\d]{0,30}${D}`))) || hoje, limite = ref > hoje ? ref : ref;
  const data = m => { const d = +m[1], me = m[2] ? +m[2] : SIGLA.indexOf(m[4]) + 1, a = m[3] || m[5]; if (a) return lerData(`${d}/${me}/${a}`, hoje); for (let y = +limite.slice(0, 4); y > +limite.slice(0, 4) - 2; y--) { const x = lerData(`${d}/${me}/${y}`, hoje); if (x && x <= limite) return x; } return null; };
  const valores = s => [...s.replace(/(?:us\$|usd|eur|€) ?\d[\d.,]*|\d[\d.,]* ?(?:usd|eur)\b/g, x => ' '.repeat(x.length)).matchAll(RE_VALOR)].map(m => ({ v: lerValor(m[3]), sinal: /[-−–]/.test((m[1] || '') + (m[2] || '') + (m[4] || '')) || /^d/.test(m[5] || '') ? -1 : m[1] || m[2] || m[4] || /^c/.test(m[5] || '') ? 1 : 0, i: m.index, n: m[0].length, k: m.index + m[0].search(/\d/) }));
  const L = [], naoLi = []; let dia = null, secao = 0, parado = false, col = {}, total = null;
  for (const pag of paginas) {
    col = {};
    pag.forEach((l, iL) => {
      const lt = limpo(l.c.map(c => c.s).join(' '));
      if (total == null && cartao) { const m = /(?:total (?:a pagar|da|desta|dessa)(?: sua)?(?: fatura)?|valor (?:total )?(?:da|desta|dessa) (?:sua )?fatura)[^\d]{0,40}?(\d{1,3}(?:\.\d{3})*,\d{2})/.exec(lt); if (m) total = lerValor(m[1]); }
      const Vl = valores(lt), dl = RE_DATA.exec(lt);
      /* títulos: onde começa e onde acaba a parte que interessa, e em que coluna fica o saldo */
      if (/saldo/.test(lt) && /(valor|debito|saida|credito|entrada)/.test(lt) && !Vl.length) { col = colunasDe(l); parado = false; return; }
      if (/(debito|saida)/.test(lt) && /(credito|entrada)/.test(lt) && !Vl.length) { col = colunasDe(l); return; }
      if (!dl && lt.length < 90) { if (PARA.test(lt) || (!Vl.length && PARA_TITULO.test(lt))) { parado = true; return; } if (VOLTA.test(lt) && !Vl.length) parado = false; }
      if (/^(total (de |das )?)?(entradas|creditos|recebimentos)\b/.test(lt)) { secao = 1; return; } if (/^(total (de |das )?)?(saidas|debitos)\b/.test(lt)) { secao = -1; return; }
      /* "05 DEZ 2026  Total de entradas + 1.000,00" */
      if (dl && /total (de|das) (entradas|saidas)/.test(lt)) { dia = data(dl) || dia; secao = /entradas/.test(lt) ? 1 : -1; return; }
      if (dl && !Vl.length) { const resto = lt.slice(dl[0].length).trim(); if (resto.length < 25 && !/\d/.test(resto)) { dia = data(dl) || dia; if (!cartao) secao = 0; if (!resto) return; } }
      if (!Vl.length || parado) return;
      /* duas colunas lado a lado: outra data depois de um valor começa outro lançamento */
      const seg = []; l.c.forEach(c => { const n = limpo(c.s); if (!seg.length || (RE_DATA.test(n) && valores(limpo(seg.at(-1).map(k => k.s).join(' '))).length)) seg.push([]); seg.at(-1).push(c); });
      seg.forEach(sg => {
        const cru = sg.map(c => c.s).join(' '), t = limpo(cru), V = valores(t); if (!V.length) return;
        let dm = RE_DATA.exec(t), d = dm && data(dm), corpo = dm ? t.slice(dm[0].length) : t;
        if (dm && !d) { naoLi.push(cru.slice(0, 160)); return; } if (!d) { if (!dia) return; d = dia; } else if (!cartao) dia = d;
        if (/saldo (anterior|inicial|final|do dia|em conta|total|disponivel|bloqueado|parcial)|^\W*s ?a ?l ?d ?o\b/.test(corpo) || RESUMO.test(corpo.trim())) return;
        /* qual número é o valor e qual é o saldo */
        const celula = v => { let p = 0; for (const c of sg) { if (v.k < p + c.s.length + 1) return dentro(c, Math.max(0, v.i - p), v.n); p += c.s.length + 1; } return sg.at(-1); }; let vs = V, saldo = null;
        if (V.length > 1 && !cartao) { if (col.saldo) { const ds = V.map(v => longe(celula(v), col.saldo)), k = Math.min(...ds) < 45 ? ds.lastIndexOf(Math.min(...ds)) : -1; if (k >= 0) { saldo = V[k]; vs = V.filter((_, i) => i !== k); } } else { saldo = V.at(-1); vs = V.slice(0, -1); } } else if (V.length === 1 && !cartao && col.saldo) { const c = celula(V[0]), ds = longe(c, col.saldo), o = [col.val, col.deb, col.cred].filter(Boolean).map(k => longe(c, k)); if (ds < 45 && !o.some(x => x <= ds)) return; }   // só o saldo do dia
        const val = vs.at(-1); if (!val?.v) return;
        /* o nome: o que sobra sem data, valores e números de documento */
        const fora = (s, p) => V.some(v => p >= v.i && p < v.i + v.n); let nome = [...cru].length === t.length ? [...cru].map((ch, i) => fora(t, i) || (dm && i < dm[0].length) ? ' ' : ch).join('') : corpo.replace(RE_VALOR, ' ');
        nome = nome.replace(/^\s*(\d{1,2}[/:]\d{2}\s+)?/, ' ').replace(/^\s*\d{1,2}\/\d{1,2}(\/\d{2,4})?\s+/, ' ').replace(/(?:R\$|US\$)/g, ' ').replace(/(^|\s)[+|•·]+(?=\s|$)/g, ' ').replace(/^[\s\-–−]+|[\s\-–−]+$/g, '').replace(/(^|\s)\d{6,}(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
        nome = nome.replace(/\s+(?:USD|US\$|EUR)\s.*$/i, '').trim();   // "Streaming USD 5.00 Conversão..."
        /* nome na linha de cima ou de baixo */
        if ((nome.match(/[a-zà-ú]/gi) || []).length < 3) nome = [iL - 1, iL + 1].map(k => pag[k]).filter(k => k && Math.abs(k.y - l.y) < l.h * 2.2).map(k => k.c.map(c => c.s).join(' ')).filter(s => { const n = limpo(s); return !valores(n).length && !RE_DATA.test(n) && /[a-z]{3}/.test(n) && !/^(data|descricao|historico)\b/.test(n); }).join(' ').slice(0, 90).trim();
        if (RESUMO.test(limpo(nome))) return; if ((nome.match(/[a-zà-ú]/gi) || []).length < 2) { if (dm) naoLi.push(cru.slice(0, 160)); return; }
        const n = limpo(nome); let s = val.sinal, certo = !!s;
        if (cartao) s = s < 0 || (s > 0 && /(^|\s)(cr|c)$/.test(t.slice(val.i, val.i + val.n).trim())) || /^(pagamento (recebido|efetuado|em |de fatura|on ?line|debito)|pagto|estorno|credito (de|por))|desconto antecip/.test(n) ? 1 : -1;
        else if (!s) { const c = celula(val); if (col.deb && col.cred) { s = longe(c, col.deb) < longe(c, col.cred) ? -1 : 1; certo = true; } else if (secao) { s = secao; certo = true; } else s = /recebid|receb\b|deposito|salario|provento|rendiment|estorno|resgate|credito em conta|^credito\b|devoluc/.test(n) ? 1 : -1; }
        L.push({ data: d, v: s * val.v, desc: nome.slice(0, 120), certo, saldo: saldo ? (saldo.sinal < 0 ? -1 : 1) * saldo.v : null });
      });
    });
  }
  /* o saldo de cada linha prova se o dinheiro entrou ou saiu */
  if (!cartao) for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i]; if (a.saldo == null || b.saldo == null) continue; const x = Math.round((b.saldo - a.saldo) * 100) / 100, y = Math.round((a.saldo - b.saldo) * 100) / 100; if (!b.certo && Math.abs(Math.abs(x) - Math.abs(b.v)) < .006) b.v = x; else if (!a.certo && a.data >= b.data && Math.abs(Math.abs(y) - Math.abs(a.v)) < .006) a.v = y; }
  if (!L.length) { const e = new Error('Li esse PDF, mas não achei a lista de compras nele. Se puder, baixe o arquivo em OFX, CSV ou Excel.'); e.linhas = paginas.flat().map(l => l.c.map(c => c.s).join('   ')); throw e; }
  return { L: L.map(({ data, v, desc }) => ({ data, v, desc })), cartao, pronto: true, naoLi, conf: cartao ? null : conferirSaldo(L), total: cartao ? total : null, vence: cartao && ref !== hoje && diasEntre(hoje, ref) < 60 ? ref : null, ...(cartao ? { doCartao: dadosDoCartao(tudo) } : {}) };
}

/* ---------- amostra sem os dados da pessoa ----------
   Quando um arquivo não abre, dá para mostrar à equipe só o FORMATO dele: toda letra vira x e todo número vira 9, menos as palavras de cabeçalho dos bancos. */
const PODE = new Set('data dia valor saldo descricao historico lancamento lancamentos debito debitos credito creditos saida saidas entrada entradas tipo documento docto agencia conta extrato fatura periodo vencimento total anterior final inicial pix enviado enviada recebido recebida compra transferencia pagamento tarifa estabelecimento categoria parcela identificador date amount title de da do em no a jan fev mar abr mai jun jul ago set out nov dez janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro seg ter qua qui sex sab dom'.split(' '));
const TAGS = /^(OFX|STMTTRN|TRNTYPE|DTPOSTED|TRNAMT|FITID|CHECKNUM|NAME|MEMO|BANKTRANLIST|LEDGERBAL|BALAMT|DTASOF|CCSTMTRS|STMTRS|DEBIT|CREDIT|CURDEF)$/i;
export const mascarar = linhas => linhas.map(l => String(l).replace(/[\p{L}\p{M}]+|\d/gu, p => /\d/.test(p) ? '9' : PODE.has(limpo(p)) || TAGS.test(p) ? p : 'x'.repeat([...p].length)).slice(0, 220)).filter(l => l.trim()).slice(0, 60).join('\n');
