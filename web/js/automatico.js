/* O que o Tino faz sozinho. Funções puras (testadas em testes/automatico.test.mjs):
   - contasDevidas: contas marcadas como automáticas que já venceram e ainda não entraram nos gastos
   - lerAvisos: notificações e SMS do banco colados pela pessoa, viram gastos (e Pix recebidos, possíveis pagamentos de amigos)
   - agenda: um arquivo .ics com as contas, o dia de guardar e as cobranças, para a agenda do celular avisar */
import { mesDe, addMes, diasEntre } from './calculos.js';
import { venceEm, contasDoMes } from './contas.js';
import { lerValor, lerData, reconhecer } from './gastos.js';
import { chave } from './amigos.js';

const cent = v => Math.round(v * 100) / 100;

/* ---------- contas que entram sozinhas ----------
   Só a partir do dia em que a pessoa ligou (c.desde), só este mês e o anterior, e nunca antes de c.espera ("ainda não caiu") */
export function contasDevidas(D, hoje) {
  const m = mesDe(hoje), meses = [addMes(m, -1), m], out = [];
  for (const mes of meses) contasDoMes(D, mes, hoje).forEach(x => {
    const c = x.c;
    if (!c.auto || x.paga || Object.hasOwn(c.pagas, mes) || x.data > hoje || (c.desde && x.data < c.desde) || (c.espera && hoje < c.espera)) return;
    out.push({ c, mes, data: x.data, valor: x.valor });
  });
  return out;
}

/* ---------- avisos do banco ---------- */
const NUM = /(?:R\$|\$)\s*-?\s*(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)/i;
const IGNORA = /recusad|negad|n[aã]o (foi )?aprovad|n[aã]o autorizad|estorn|cancelad|devolvid|bloquead|contesta/i;
const SECRETO = /c[oó]digo|senha|token|\bpin\b|verifica[cç][aã]o/i;
const ENTROU = /recebeu|recebid[oa]|caiu (na|em) sua conta|transfer[eê]ncia recebida|dep[oó]sito (recebido|realizado em sua)|entrou na sua conta|voc[eê] ganhou/i;
const SO_FATURA = /fatura/i, COMPRA = /compra|pagamento|pagou|pix|transfer|d[eé]bito|saque|boleto|aprovad|enviou|enviad/i;
const FIM = String.raw`(?=\s+(?:para o cart|no cart|com o cart|cart[aã]o|valor|no valor|no dia|dia \d|em \d{1,2}\/|[àa]s \d|R\$|via|final \d)|[,.;!\n]|\s*$)`;
const bonito = s => /[a-z]/.test(s) ? s : s.toLowerCase().replace(/(^|[\s/-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
const limpaNome = s => (s || '').replace(/\*+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s:–-]+|[\s:–-]+$/g, '').trim();
function lugar(t, entrou) {
  let m;
  if (entrou) return (m = t.match(new RegExp(String.raw`\bde\s+(?!R\$)([A-Za-zÀ-ú][^\n,.;!\d$]{1,40}?)${FIM}`, 'i'))) ? m[1] : '';
  if ((m = t.match(/final \d{4}\s*[-–]\s*([^\n]{2,40}?)\s+valor/i))) return m[1];
  if (/pix|transfer|enviou|enviad/i.test(t) && (m = t.match(new RegExp(String.raw`\bpara\s+([^\n,.;!]{2,40}?)${FIM}`, 'i')))) return m[1];
  for (const x of t.matchAll(new RegExp(String.raw`\b(?:em|no|na)\s+([^\s\d][^\n,.;!]{1,40}?)${FIM}`, 'gi')))
    if (!/^(seu|sua|o seu|a sua|cart[aã]o|conta|cr[eé]dito|d[eé]bito|nome)\b/i.test(x[1])) return x[1];
  return '';
}
/* separa o texto em avisos: cada linha com valor é um; linhas sem valor antes dela (o nome do banco, o título) ficam como contexto */
function pedacos(texto) {
  const L = String(texto ?? '').replace(/\r/g, '').split('\n').map(s => s.trim()), out = []; let ctx = [], secretos = 0;
  for (const l of L) {
    if (!l) { ctx = []; continue; }
    if (SECRETO.test(l) && !NUM.test(l)) { secretos++; continue; }   // linha de código ou senha: some, sem estragar o aviso de baixo
    if (NUM.test(l)) { out.push(`${ctx.join(' ')} ${l}`.trim()); ctx = []; } else ctx.push(l);
  }
  return { msgs: out.slice(0, 60), secretos };
}
/* um aviso: { tipo: 'gasto' | 'entrou', valor, data, desc, pessoa, cat, certo }. secreto = trazia código ou senha e foi descartado */
export function lerAvisos(texto, hoje, cats = [], regras = {}) {
  const P = pedacos(texto), itens = []; let ignorados = 0, secretos = P.secretos;
  for (const t of P.msgs) {
    if (SECRETO.test(t)) { secretos++; continue; }
    if (IGNORA.test(t) || (SO_FATURA.test(t) && !/compra/i.test(t))) { ignorados++; continue; }
    const n = t.match(NUM), valor = n ? Math.abs(lerValor(n[1].replace(/\s/g, ''))) : NaN;
    if (!(valor > 0) || valor > 1e6) { ignorados++; continue; }
    const entrou = ENTROU.test(t);
    if (!entrou && !COMPRA.test(t) && !/\bem\b|\bno\b|\bna\b/i.test(t)) { ignorados++; continue; }
    const dm = t.match(/(?:^|\D)(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)(?!\d)/), d0 = dm && lerData(dm[1], hoje);
    const data = d0 && d0 <= hoje && diasEntre(d0, hoje) <= 120 ? d0 : hoje;
    const nome = bonito(limpaNome(lugar(t, entrou))).slice(0, 60), pix = /pix|transfer|enviou|enviad/i.test(t) && !/compra/i.test(t);
    if (entrou) { itens.push({ tipo: 'entrou', valor: cent(valor), data, desc: nome ? `Pix de ${nome}` : 'Dinheiro que entrou', pessoa: nome || null }); continue; }
    const desc = nome ? (pix ? `Pix para ${nome}` : nome) : 'Compra (aviso do banco)';
    itens.push({ tipo: 'gasto', valor: cent(valor), data, desc, pessoa: pix ? nome || null : null, ...(/cr[eé]dito/i.test(t) && !/d[eé]bito/i.test(t) && !pix ? { credito: true } : {}), ...reconhecer(nome || desc, cats, regras, { pessoa: pix && !!nome }) });
  }
  return { itens, ignorados, secretos };
}
/* tira o que já está no Tino: mesmo valor, até 2 dias de diferença */
export function avisosNovos(itens, lancamentos) {
  const usados = new Set();
  return itens.map(x => {
    if (x.tipo !== 'gasto') return { ...x, repetido: false };
    const g = lancamentos.find(l => !usados.has(l.id) && Math.abs((l.bruto ?? l.valor) - x.valor) < .005 && Math.abs(diasEntre(l.data, x.data)) <= 2);
    if (g) usados.add(g.id); return { ...x, repetido: !!g };
  });
}
/* um Pix que entrou pode ser alguém pagando o racha ou o empréstimo: mesma pessoa (primeiro nome) e o valor que ela deve */
export function quemPagou(racha, x) {
  if (x.tipo !== 'entrou' || !x.pessoa) return null;
  const p = chave(x.pessoa).split(/\s+/)[0], meus = racha.filter(r => !r.pago && (r.tipo || 'racha') !== 'devo' && chave(r.pessoa).split(/\s+/)[0] === p);
  if (!meus.length) return null;
  const total = cent(meus.reduce((t, r) => t + r.valor, 0)), um = meus.find(r => Math.abs(r.valor - x.valor) < .01 || (r.parcela && Math.abs(r.parcela - x.valor) < .01));
  if (um) return { pessoa: um.pessoa, ids: [um.id], valor: cent(x.valor) };
  return Math.abs(total - x.valor) < .01 ? { pessoa: meus[0].pessoa, ids: meus.map(r => r.id), valor: total } : null;
}

/* ---------- agenda (.ics) ---------- */
const esc = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
const dt = iso => iso.replace(/-/g, '');
const brl = v => 'R$ ' + v.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
/* uma linha do .ics não passa de 75 bytes: o resto continua na linha de baixo, com um espaço na frente */
function dobrar(l) {
  const out = []; let s = '', n = 0;
  for (const ch of l) { const b = new TextEncoder().encode(ch).length; if (n + b > (out.length ? 74 : 75)) { out.push(s); s = ''; n = 0; } s += ch; n += b; }
  return [...out, s].join('\r\n ');
}
/* todo mês no dia d. 29, 30 e 31 caem no último dia dos meses mais curtos */
const mensal = d => d <= 28 ? `FREQ=MONTHLY;BYMONTHDAY=${d}` : `FREQ=MONTHLY;BYMONTHDAY=${Array.from({ length: d - 27 }, (_, i) => 28 + i).join(',')};BYSETPOS=-1`;
const proxima = (dia, hoje) => { const m = mesDe(hoje), d = venceEm(m, dia); return d >= hoje ? d : venceEm(addMes(m, 1), dia); };
const amanha = iso => { const [a, m, d] = iso.split('-').map(Number), x = new Date(a, m - 1, d + 1); return `${x.getFullYear()}${String(x.getMonth() + 1).padStart(2, '0')}${String(x.getDate()).padStart(2, '0')}`; };

export function itensAgenda(D, hoje) {
  const L = [];
  D.contas.filter(c => c.uma && c.uma >= hoje && !Object.keys(c.pagas).length).forEach(c => L.push({ uid: `conta-${c.id}`, ini: c.uma, regra: null, tit: `Pagar ${c.nome} (${brl(c.valor)})`, aviso: `${c.nome} vence amanhã`, vespera: true }));
  D.contas.filter(c => !c.uma).forEach(c => L.push({ uid: `conta-${c.id}`, ini: proxima(c.dia, hoje), regra: mensal(c.dia), tit: `Pagar ${c.nome} (${brl(c.valor)})`, aviso: `${c.nome} vence amanhã`, vespera: true }));
  if (D.plano.diaAporte && D.plano.aporteMensal > 0) L.push({ uid: 'guardar', ini: proxima(D.plano.diaAporte, hoje), regra: mensal(D.plano.diaAporte), tit: `Dia de guardar ${brl(D.plano.aporteMensal)}`, aviso: 'Separe antes de gastar' });
  D.partilhas.forEach(p => L.push({ uid: `partilha-${p.id}`, ini: proxima(p.dia, hoje), regra: mensal(p.dia), tit: `Cobrar ${p.nome}: ${p.pessoas.join(', ')}`, aviso: `Cobrar ${p.nome}` }));
  D.racha.filter(r => !r.pago && r.prazo && r.prazo >= hoje && (r.tipo === 'emprestei' || r.tipo === 'devo')).forEach(r => L.push({
    uid: `racha-${r.id}`, ini: r.prazo, tit: r.tipo === 'devo' ? `Pagar ${r.pessoa} (${brl(r.parcela ? Math.min(r.valor, r.parcela) : r.valor)})` : `Cobrar ${r.pessoa} (${brl(r.parcela ? Math.min(r.valor, r.parcela) : r.valor)})`, aviso: r.tipo === 'devo' ? `Pagar ${r.pessoa} amanhã` : `Cobrar ${r.pessoa} amanhã`, vespera: true }));
  return L;
}
export function agenda(D, hoje, agora = new Date()) {
  const stamp = agora.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ev = x => ['BEGIN:VEVENT', `UID:tino-${x.uid}@tino.app`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${dt(x.ini)}`, `DTEND;VALUE=DATE:${amanha(x.ini)}`, ...(x.regra ? [`RRULE:${x.regra}`] : []),
    `SUMMARY:${esc(x.tit)}`, 'DESCRIPTION:Lembrete do Tino. Para mudar\\, ajuste no app e baixe de novo.', 'TRANSP:TRANSPARENT',
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(x.vespera ? x.aviso : x.tit)}`, `TRIGGER:${x.vespera ? '-PT15H' : 'PT9H'}`, 'END:VALARM', 'END:VEVENT'];
  const linhas = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tino//Lembretes//PT', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Tino', ...itensAgenda(D, hoje).flatMap(ev), 'END:VCALENDAR'];
  return linhas.map(dobrar).join('\r\n') + '\r\n';
}
