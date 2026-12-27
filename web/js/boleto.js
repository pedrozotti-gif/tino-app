/* Lê o código de um boleto: valor, vencimento e banco já vêm dentro dele, com dígitos de conferência. Tudo por regra, sem internet e sem IA.
   - boleto de banco: 47 números (escola, loja, aluguel, plano de saúde)
   - conta de consumo: 48 números começando com 8 (luz, água, internet, imposto). Quase nunca traz o vencimento */
import { diasEntre } from './calculos.js';

const BANCOS = { '001': 'Banco do Brasil', '033': 'Santander', '041': 'Banrisul', '070': 'BRB', 104: 'Caixa', 208: 'BTG Pactual', 212: 'Banco Original', 237: 'Bradesco', 260: 'Nubank', 290: 'PagBank', 323: 'Mercado Pago', 336: 'C6 Bank', 341: 'Itaú', 364: 'Efí', 380: 'PicPay', 403: 'Cora', 422: 'Safra', 461: 'Asaas', 623: 'Banco Pan', 655: 'Banco BV', 707: 'Daycoval', 748: 'Sicredi', 756: 'Sicoob', '077': 'Inter', '085': 'Ailos', 197: 'Stone' };
/* quem emite a conta de consumo, pelo segundo número */
const SEGMENTO = { 1: 'Taxa da prefeitura', 2: 'Conta de água', 3: 'Conta de luz ou gás', 4: 'Telefone ou internet', 5: 'Imposto ou taxa', 6: 'Carnê', 7: 'Multa de trânsito' };
/* que conta fixa costuma ser: para achar a "Luz" que a pessoa já cadastrou */
export const PARECE = { 2: /\b(agua|saneamento|esgoto)\b/, 3: /\b(luz|energia|gas)\b/, 4: /\b(internet|telefone|celular|wi ?fi|fibra|vivo|claro|tim|oi)\b/ };

const mod10 = s => { let t = 0, p = 2; for (let i = s.length - 1; i >= 0; i--) { const n = +s[i] * p; t += n > 9 ? n - 9 : n; p = 3 - p; } return (10 - t % 10) % 10; };
const resto11 = s => { let t = 0, p = 2; for (let i = s.length - 1; i >= 0; i--) { t += +s[i] * p; p = p === 9 ? 2 : p + 1; } return t % 11; };
const dvBanco = s => { const d = 11 - resto11(s); return d > 9 ? 1 : d; };
const dvConta = s => { const r = resto11(s); return r < 2 ? 0 : 11 - r; };
const maisDias = (d, n) => new Date(Date.parse(d + 'T12:00Z') + n * 864e5).toISOString().slice(0, 10);
/* o contador de dias do boleto voltou para 1000 em 22/02/2025: das duas datas possíveis, vale a mais perto de hoje */
function vencimento(f, hoje) {
  if (f < 1000) return null; const a = maisDias('1997-10-07', f), b = maisDias('2025-02-22', f - 1000);
  return Math.abs(diasEntre(hoje, a)) < Math.abs(diasEntre(hoje, b)) ? a : b;
}

function deBanco(c, hoje) {   /* c = 47 números */
  const [a, b, d] = [c.slice(0, 10), c.slice(10, 21), c.slice(21, 32)]; if (![a, b, d].every(x => mod10(x.slice(0, -1)) === +x.at(-1))) return null;
  const barra = c.slice(0, 4) + c.slice(33) + a.slice(4, 9) + b.slice(0, 10) + d.slice(0, 10); if (c[3] !== '9' || dvBanco(barra) !== +c[32]) return null;
  return { tipo: 'banco', codigo: c, valor: +c.slice(37) / 100 || null, vence: vencimento(+c.slice(33, 37), hoje), banco: BANCOS[c.slice(0, 3)] || null, nome: BANCOS[c.slice(0, 3)] ? `Boleto ${BANCOS[c.slice(0, 3)]}` : 'Boleto' };
}
function deConsumo(c, hoje) {   /* c = 48 números, em 4 blocos de 11 + 1 */
  if (c[0] !== '8' || !/[6-9]/.test(c[2])) return null; const dv = /[67]/.test(c[2]) ? mod10 : dvConta, B = [0, 12, 24, 36].map(i => c.slice(i, i + 12)); if (!B.every(x => dv(x.slice(0, 11)) === +x[11])) return null;
  const barra = B.map(x => x.slice(0, 11)).join(''); if (dv(barra.slice(0, 3) + barra.slice(4)) !== +barra[3]) return null;
  /* algumas empresas põem a data logo depois do código delas. Só aceito se for uma data perto de hoje */
  const m = /^(20\d\d)(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])/.exec(barra.slice(19)), d = m && `${m[1]}-${m[2]}-${m[3]}`, vence = d && !isNaN(Date.parse(d)) && diasEntre(hoje, d) >= -30 && diasEntre(hoje, d) <= 120 ? d : null;
  return { tipo: 'consumo', codigo: c, segmento: +c[1], valor: /[68]/.test(c[2]) ? +barra.slice(4, 15) / 100 || null : null, vence, banco: null, nome: SEGMENTO[c[1]] || 'Conta' };
}
/* os 44 números das barras, como o leitor da câmera devolve, viram o código de digitar */
export function daBarra(b) {
  if (b[0] === '8') { const dv = /[67]/.test(b[2]) ? mod10 : dvConta; return [0, 11, 22, 33].map(i => b.slice(i, i + 11)).map(x => x + dv(x)).join(''); }
  const L = b.slice(19), c = (x) => x + mod10(x); return c(b.slice(0, 4) + L.slice(0, 5)) + c(L.slice(5, 15)) + c(L.slice(15, 25)) + b[4] + b.slice(5, 19);
}
/* procura um código no meio de qualquer texto. null = não tem; { erro: true } = parece um, mas algum número não confere */
export function lerBoleto(texto, hoje) {
  let quase = false; const T = String(texto || '').slice(0, 60000).replace(/[\u00a0\u2000-\u200b]/g, ' ');
  for (const m of T.matchAll(/\d(?:[ .\-]{0,3}\d){43,70}/g)) {
    const d = m[0].replace(/\D/g, ''); if (/^(\d)\1+$/.test(d)) continue; quase ||= d.length <= 50;
    for (let i = 0; i + 44 <= d.length && i < 24; i++) {
      const r = (d.length >= i + 48 && deConsumo(d.slice(i, i + 48), hoje)) || (d.length >= i + 47 && deBanco(d.slice(i, i + 47), hoje)) || (d.length === 44 && (d[0] === '8' ? deConsumo(daBarra(d), hoje) : deBanco(daBarra(d), hoje)));
      if (r) return r;
    }
  }
  return quase ? { erro: true } : null;
}
export const codigoOk = c => typeof c === 'string' && /^\d{47,48}$/.test(c);
/* com espaços, para conferir com o papel */
export const bonitoCodigo = c => c.length === 48 ? c.replace(/(\d{11})(\d)/g, '$1-$2 ').trim() : `${c.slice(0, 5)}.${c.slice(5, 10)} ${c.slice(10, 15)}.${c.slice(15, 21)} ${c.slice(21, 26)}.${c.slice(26, 32)} ${c[32]} ${c.slice(33)}`;
