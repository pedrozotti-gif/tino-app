/* Pix com o valor pronto: monta o "copia e cola" (BR Code estático do Banco Central) e desenha o QR Code.
   Tudo aqui no aparelho: não passa por empresa nenhuma e não tem taxa. O mesmo código pode ser pago por várias pessoas.
   O Tino não fica sabendo quando o Pix cai: quem recebeu marca quem pagou. Testado em testes/qrpix.test.mjs. */

/* ---------- a chave ---------- */
const digito = (n, pesos) => { const r = pesos.reduce((t, p, i) => t + p * +n[i], 0) % 11; return r < 2 ? 0 : 11 - r; };
const seq = (de, n) => Array.from({ length: n }, (_, i) => de - i);
export const cpfOk = n => /^\d{11}$/.test(n) && !/^(\d)\1+$/.test(n) && digito(n, seq(10, 9)) === +n[9] && digito(n, seq(11, 10)) === +n[10];
const P1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
export const cnpjOk = n => /^\d{14}$/.test(n) && !/^(\d)\1+$/.test(n) && digito(n, P1) === +n[12] && digito(n, [6, ...P1]) === +n[13];
const DDD = /^(1[1-9]|2[12478]|3[1-578]|4[1-9]|5[1345]|6[1-9]|7[134579]|8[1-9]|9[1-9])9\d{8}$/, celOk = n => DDD.test(n);
/* devolve { chave } do jeito que o banco espera, ou { erro } dizendo o que falta. Sem adivinhar: 11 números podem ser CPF ou celular */
export function lerChave(t) {
  const s = String(t || '').trim(), n = s.replace(/\D/g, ''); if (!s) return { erro: 'Escreva a sua chave Pix.' };
  if (s.includes('@')) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length <= 77 ? { chave: s.toLowerCase(), mostra: s.toLowerCase() } : { erro: 'Confira o e-mail.' };
  if (/^[0-9a-f]{8}-?([0-9a-f]{4}-?){3}[0-9a-f]{12}$/i.test(s)) { const h = s.replace(/-/g, '').toLowerCase(), c = h.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5'); return { chave: c, mostra: c }; }
  if (!/^[+\d\s().\/-]+$/.test(s)) return { erro: 'Use só a chave: celular, CPF, CNPJ, e-mail ou chave aleatória.' };
  const cel = x => ({ chave: '+55' + x, mostra: `+55 ${x.slice(0, 2)} ${x.slice(2, 7)}-${x.slice(7)}` }), cpf = x => ({ chave: x, mostra: x.replace(/^(...)(...)(...)(..)$/, '$1.$2.$3-$4') });
  if (s.startsWith('+') || (n.length === 13 && n.startsWith('55'))) return n.startsWith('55') && celOk(n.slice(2)) ? cel(n.slice(2)) : { erro: 'Confira o celular, com o DDD.' };
  if (n.length === 14) return cnpjOk(n) ? { chave: n, mostra: n.replace(/^(..)(...)(...)(....)(..)$/, '$1.$2.$3/$4-$5') } : { erro: 'Confira o CNPJ.' };
  if (n.length === 11) {
    const c = cpfOk(n), t2 = celOk(n), jeitoCpf = /^\d{3}\.\d{3}\.\d{3}-?\d{2}$/.test(s), jeitoCel = /^\(?\d{2}\)?[\s-]/.test(s);
    if (c && (jeitoCpf || !t2)) return cpf(n); if (t2 && (jeitoCel || !c) && !jeitoCpf) return cel(n);
    return { erro: c && t2 ? 'Esse número pode ser CPF ou celular. Escreva o celular com +55 ou o CPF com pontos.' : 'Confira os números da chave.' };
  }
  return { erro: 'Confira a chave: celular vai com o DDD.' };
}

/* ---------- o copia e cola ---------- */
const campo = (id, v) => id + String(v.length).padStart(2, '0') + v;
const simples = (t, n) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 ]/g, '').replace(/\s+/g, ' ').trim().slice(0, n).trim();
export function crc16(s) { let c = 0xFFFF; for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) << 8; for (let k = 0; k < 8; k++) c = (c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1) & 0xFFFF; } return c.toString(16).toUpperCase().padStart(4, '0'); }
/* valor null: QR sem valor, quem paga digita quanto */
export function copiaECola(chave, valor, nome) {
  const livre = valor === null, v = Math.round(valor * 100) / 100; if (!chave || (!livre && !(v > 0))) return null;
  const s = campo('00', '01') + campo('26', campo('00', 'br.gov.bcb.pix') + campo('01', chave)) + campo('52', '0000') + campo('53', '986') + (livre ? '' : campo('54', v.toFixed(2))) + campo('58', 'BR')
    + campo('59', simples(nome, 25) || 'Tino') + campo('60', 'BRASIL') + campo('62', campo('05', '***')) + '6304';
  return s + crc16(s);
}

/* ---------- o QR Code (modo byte, correção M, versões 1 a 14) ---------- */
const ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24], BLOCOS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9];
const brutos = v => { let r = (16 * v + 128) * v + 64; if (v > 1) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v > 6) r -= 36; } return r; };
const cabe = v => Math.floor(brutos(v) / 8) - ECC[v] * BLOCOS[v];
const vezes = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z; };
function gerador(n) { const r = Array(n).fill(0); r[n - 1] = 1; let raiz = 1; for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) { r[j] = vezes(r[j], raiz); if (j + 1 < n) r[j] ^= r[j + 1]; } raiz = vezes(raiz, 2); } return r; }
function resto(d, g) { const r = Array(g.length).fill(0); for (const b of d) { const f = b ^ r.shift(); r.push(0); g.forEach((c, i) => { r[i] ^= vezes(c, f); }); } return r; }
const MASCARA = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
export function qr(texto) {
  const D = [...new TextEncoder().encode(texto)]; let v = 1; const cab = () => 4 + (v < 10 ? 8 : 16);
  while (v < 15 && cab() + D.length * 8 > cabe(v) * 8) v++; if (v > 14) throw new Error('Texto grande demais para o QR Code.');
  const bits = [], poe = (n, q) => { for (let i = q - 1; i >= 0; i--) bits.push((n >>> i) & 1); };
  poe(4, 4); poe(D.length, v < 10 ? 8 : 16); D.forEach(b => poe(b, 8)); const total = cabe(v) * 8;
  poe(0, Math.min(4, total - bits.length)); while (bits.length % 8) bits.push(0); for (let p = 0xEC; bits.length < total; p ^= 0xEC ^ 0x11) poe(p, 8);
  const dados = []; for (let i = 0; i < bits.length; i += 8) dados.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  /* blocos com correção, intercalados */
  const nb = BLOCOS[v], ne = ECC[v], tot = Math.floor(brutos(v) / 8), curtos = nb - tot % nb, tam = Math.floor(tot / nb) - ne, g = gerador(ne), B = []; let k = 0;
  for (let i = 0; i < nb; i++) { const d = dados.slice(k, k += tam + (i < curtos ? 0 : 1)); B.push([d, resto(d, g)]); }
  const F = []; for (let i = 0; i <= tam; i++) B.forEach(([d]) => { if (i < d.length) F.push(d[i]); }); for (let i = 0; i < ne; i++) B.forEach(([, e]) => F.push(e[i]));
  /* a grade: desenhos fixos primeiro */
  const n = v * 4 + 17, M = Array.from({ length: n }, () => Array(n).fill(false)), X = Array.from({ length: n }, () => Array(n).fill(false));
  const fixo = (x, y, b) => { if (x >= 0 && y >= 0 && x < n && y < n) { M[y][x] = !!b; X[y][x] = true; } };
  for (let i = 0; i < n; i++) { fixo(6, i, i % 2 === 0); fixo(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const q = Math.max(Math.abs(dx), Math.abs(dy)); fixo(cx + dx, cy + dy, q !== 2 && q !== 4); }
  const al = []; if (v > 1) { const q = Math.floor(v / 7) + 2, passo = Math.floor((v * 8 + q * 3 + 5) / (q * 4 - 4)) * 2; for (let i = 0, p = n - 7; i < q - 1; i++, p -= passo) al.unshift(p); al.unshift(6); }
  al.forEach((y, i) => al.forEach((x, j) => { if ((!i && !j) || (!i && j === al.length - 1) || (i === al.length - 1 && !j)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) fixo(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
  const formato = m => { let r = m; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); const b = (m << 10 | r) ^ 0x5412, z = i => (b >>> i) & 1;   // correção M = 00
    for (let i = 0; i < 6; i++) fixo(8, i, z(i)); fixo(8, 7, z(6)); fixo(8, 8, z(7)); fixo(7, 8, z(8)); for (let i = 9; i < 15; i++) fixo(14 - i, 8, z(i));
    for (let i = 0; i < 8; i++) fixo(n - 1 - i, 8, z(i)); for (let i = 8; i < 15; i++) fixo(8, n - 15 + i, z(i)); fixo(8, n - 8, 1); };
  formato(0);
  if (v > 6) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25); const b = v << 12 | r; for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, c = Math.floor(i / 3), z = (b >>> i) & 1; fixo(a, c, z); fixo(c, a, z); } }
  let i = 0; for (let d = n - 1; d >= 1; d -= 2) { if (d === 6) d = 5; for (let q = 0; q < n; q++) for (let j = 0; j < 2; j++) { const x = d - j, y = ((d + 1) & 2) === 0 ? n - 1 - q : q; if (!X[y][x] && i < F.length * 8) { M[y][x] = !!((F[i >>> 3] >>> (7 - (i & 7))) & 1); i++; } } }
  /* a máscara que deixa o desenho mais fácil de ler */
  const aplica = m => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!X[y][x] && MASCARA[m](x, y) === 0) M[y][x] = !M[y][x]; };
  const custo = () => { let c = 0, pretos = 0; const linha = f => { for (let a = 0; a < n; a++) { let s = ''; for (let b = 0; b < n; b++) s += f(a, b) ? 1 : 0; for (const r of s.match(/0{5,}|1{5,}/g) || []) c += r.length - 2; for (let p = 0; p + 11 <= n; p++) { const t = s.slice(p, p + 11); if (t === '10111010000' || t === '00001011101') c += 40; } } };
    linha((y, x) => M[y][x]); linha((x, y) => M[y][x]);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { pretos += M[y][x]; if (x + 1 < n && y + 1 < n && M[y][x] === M[y][x + 1] && M[y][x] === M[y + 1][x] && M[y][x] === M[y + 1][x + 1]) c += 3; }
    return c + Math.floor(Math.abs(pretos * 20 - n * n * 10) / (n * n)) * 10; };
  let melhor = 0, menor = Infinity; for (let m = 0; m < 8; m++) { aplica(m); formato(m); const c = custo(); if (c < menor) { menor = c; melhor = m; } aplica(m); }
  aplica(melhor); formato(melhor); return M;
}
/* sempre preto no branco, com a margem que o leitor precisa, nos dois temas */
export function qrSvg(texto, rotulo) {
  const M = qr(texto), n = M.length + 8; let d = '';
  M.forEach((L, y) => { for (let x = 0; x < L.length; x++) if (L[x]) { let w = 1; while (L[x + w]) w++; d += `M${x + 4} ${y + 4}h${w}v1h-${w}z`; x += w; } });
  return `<svg xmlns="http://www.w3.org/2000/svg" class="qr" viewBox="0 0 ${n} ${n}" role="img" aria-label="${rotulo}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path fill="#0B0714" d="${d}"/></svg>`;
}
