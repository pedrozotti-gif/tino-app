/* Três diferenciais, só com contas (testadas em testes/vida.test.mjs):
   - salario: "salário de si mesmo" para quem tem renda que varia. Tudo o que entra vai para um caixa
     e o Tino paga um salário fixo por mês; a sobra dos meses bons cobre os fracos.
   - futuro: o "você do futuro", projeção educativa com o que a pessoa guarda e um hábito que ela poderia mudar.
   - desafios: desafios de guardar (52 semanas, troco, mês sem uma categoria) que comemoram e não castigam. */
import { mesDe, addMes, projetar, soma } from './calculos.js';
import { FIXAS, catDe } from './gastos.js';

const cent = v => Math.round(v * 100) / 100;
const diasEntre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const somaDias = (iso, n) => { const [a, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10); };
const mesesDe = (de, ate) => { let n = 0, m = de; while (m <= ate && n < 600) { n++; m = addMes(m, 1); } return n; };

/* ======================= salário de si mesmo ======================= */
/* o Pix de pessoas que veio do extrato não é renda: não enche o caixa do salário */
const ehRenda = e => !e.de && !(e.tipo === 'pessoa' && e.origem === 'extrato');
export const entradasDoMes = (D, mes) => cent(soma((D.entradas || []).filter(e => ehRenda(e) && mesDe(e.data) === mes).map(e => e.valor)));

/* sugestão: 90% da média dos últimos 3 meses com entradas (precisa de 2), ou 90% da renda do plano. Arredonda para baixo em 50 */
export function sugerirSalario(D, hoje) {
  const mes = mesDe(hoje), ult = [1, 2, 3].map(k => entradasDoMes(D, addMes(mes, -k))).filter(v => v > 0);
  const base = ult.length >= 2 ? soma(ult) / ult.length : D.guia?.renda > 0 ? D.guia.renda : null;
  return base ? Math.max(50, Math.floor(base * .9 / 50) * 50) : null;
}

/* caixa = o que havia no começo + o que entrou desde então − um salário por mês (o deste mês já pago) */
export function salario(D, hoje) {
  const S = D.salario; if (!S?.valor) return null;
  const mes = mesDe(hoje), n = mesesDe(S.desde, mes);
  const entrou = cent(soma((D.entradas || []).filter(e => ehRenda(e) && mesDe(e.data) >= S.desde).map(e => e.valor)));
  const caixa = cent((S.caixa0 || 0) + entrou - S.valor * n), garantidos = caixa > 0 ? Math.floor(caixa / S.valor) : 0;
  const historico = Array.from({ length: 6 }, (_, i) => { const m = addMes(mes, i - 5); return { mes: m, entrou: entradasDoMes(D, m), antes: m < S.desde }; });
  return {
    valor: S.valor, caixa, garantidos, ate: garantidos ? addMes(mes, garantidos) : null, entrouMes: entradasDoMes(D, mes),
    estado: caixa < -.005 ? 'falta' : caixa < S.valor ? 'baixo' : 'ok', falta: caixa < 0 ? cent(-caixa) : 0, historico, meses: n,
  };
}
/* a renda que o dia a dia usa: o salário, quando ligado */
export const rendaDoMes = D => D.salario?.valor > 0 ? D.salario.valor : D.guia?.renda;

/* ======================= você do futuro ======================= */
/* hábito: a categoria que dá para ajustar com mais gasto por mês (média dos últimos 3 meses cheios) */
export function habitoMaior(D, hoje) {
  const mes = mesDe(hoje), ini = `${addMes(mes, -3)}-01`, fim = `${mes}-01`, por = {};
  D.lancamentos.filter(l => l.data >= ini && l.data < fim && !FIXAS.has(l.cat) && l.origem !== 'estimativa').forEach(l => { por[l.cat] = (por[l.cat] || 0) + l.valor; });
  const ajust = Object.entries(por).map(([id, v]) => ({ c: catDe(id, D.orcamento), v: cent(v / 3) })).filter(x => x.c.grupo === 'ajustavel' && x.c.id !== 'outros' && x.v >= 30).sort((a, b) => b.v - a.v);
  return ajust[0] ? { nome: ajust[0].c.nome, id: ajust[0].c.id, porMes: ajust[0].v } : null;
}
/* total: o que já guardou; aporte: o que guarda por mês (o plano); taxa: % ao ano acima da inflação (o plano) */
export function futuro(D, hoje, total) {
  const aporte = D.plano?.aporteMensal || 0, taxa = D.plano?.rendimento ?? 4, ano = +hoje.slice(0, 4);
  if (!(aporte > 0) && !(total > 0)) return null;
  const em = anos => cent(projetar(total || 0, aporte, taxa, anos * 12).v);
  const h = habitoMaior(D, hoje), corte = h ? Math.max(10, Math.round(h.porMes * .3 / 10) * 10) : 0;
  const comCorte = h ? cent(projetar(total || 0, aporte + corte, taxa, 120).v) : null;
  const colocado10 = cent((total || 0) + aporte * 120);
  return {
    aporte, taxa, total: total || 0, ano,
    marcos: [1, 5, 10].map(a => ({ anos: a, ano: ano + a, v: em(a) })),
    juros10: cent(em(10) - colocado10), habito: h, corte, comCorte, aMais: comCorte != null ? cent(comCorte - em(10)) : 0,
  };
}
/* a carta do você de daqui a 10 anos: só frases montadas com os números, sem prometer nada */
export function carta(F, nome) {
  if (!F) return null;
  const R = v => 'R$ ' + Math.round(v).toLocaleString('pt-BR'), m10 = F.marcos[2];
  const L = [
    `Oi${nome ? `, ${nome}` : ''}. Aqui é você, em ${m10.ano}.`,
    F.aporte > 0 ? `Lembra quando você decidiu guardar ${R(F.aporte)} por mês? Parecia pouco. Pois é: seguindo assim, aqui do futuro eu tenho uns ${R(m10.v)}.` : `Com o que você já guardou, aqui do futuro eu tenho uns ${R(m10.v)}, mesmo sem colocar mais nada.`,
    F.juros10 > 0 ? `Desse dinheiro, ${R(F.juros10)} nem saíram do seu bolso: foram os rendimentos trabalhando por você.` : '',
    F.habito && F.aMais > 0 ? `Um segredo: se você gastar ${R(F.corte)} a menos por mês em ${F.habito.nome.toLowerCase()} e guardar a diferença, eu chego aqui com ${R(F.aMais)} a mais.` : '',
    'Obrigado por cada mês que você não desistiu. Valeu muito a pena.',
  ].filter(Boolean);
  return L;
}

/* ======================= desafios de guardar ======================= */
export const TIPOS_DESAFIO = {
  '52': { nome: '52 semanas', frase: 'Na semana 1 guarda 1, na 2 guarda 2... até a 52.' },
  troco: { nome: 'Troco do dia', frase: 'Cada gasto arredondado para cima até o próximo múltiplo de 5. O troco vai para o desejo.' },
  sem: { nome: 'Mês sem', frase: '30 dias sem gastar numa categoria que você escolher.' },
};
/* d: { id, tipo, inicio, mult?, cat?, desejo?, feitos? (semanas), guardado? (R$ já separados) } */
export function desafio(d, D, hoje) {
  const dias = Math.max(0, diasEntre(d.inicio, hoje)) + 1;
  if (d.tipo === '52') {
    const mult = d.mult || 1, semana = Math.min(52, Math.floor((dias - 1) / 7) + 1), feitos = new Set(d.feitos || []);
    const guardado = cent([...feitos].reduce((s, k) => s + k * mult, 0)), meta = 1378 * mult;
    const proxima = Array.from({ length: semana }, (_, i) => i + 1).find(k => !feitos.has(k)) ?? (semana < 52 ? null : null);
    return { semana, feitos: feitos.size, guardado, meta, pct: guardado / meta, proxima, valorProx: proxima ? proxima * mult : null, pendentes: semana - [...feitos].filter(k => k <= semana).length, fim: feitos.size >= 52 };
  }
  if (d.tipo === 'troco') {
    const L = D.lancamentos.filter(l => l.data >= d.inicio && l.data <= hoje && !FIXAS.has(l.cat) && !['auto', 'estimativa'].includes(l.origem));
    const juntou = cent(soma(L.map(l => { const r = Math.ceil(l.valor / 5 - 1e-9) * 5 - l.valor; return r > .004 ? r : 0; })));
    return { juntou, guardado: d.guardado || 0, disponivel: cent(Math.max(0, juntou - (d.guardado || 0))), gastos: L.length, dias };
  }
  if (d.tipo === 'sem') {
    const na = D.lancamentos.filter(l => l.cat === d.cat && l.data >= d.inicio && l.data <= hoje);
    const antes = D.lancamentos.filter(l => l.cat === d.cat && l.data >= somaDias(d.inicio, -60) && l.data < d.inicio);
    const ult = na.reduce((m, l) => l.data > m ? l.data : m, ''), limpos = ult ? Math.max(0, diasEntre(ult, hoje)) : dias;
    const media = cent(soma(antes.map(l => l.valor)) / 60), gasto = cent(soma(na.map(l => l.valor)));
    const feitos = Math.min(30, dias);
    return { dias: feitos, limpos: Math.min(limpos, 30), escorregoes: na.length, gasto, economizou: cent(Math.max(0, media * feitos - gasto)), media, fim: dias >= 30, nome: catDe(d.cat, D.orcamento).nome };
  }
  return null;
}
