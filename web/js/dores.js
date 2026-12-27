/* O que resolve as dores de quem assina (pesquisa/mercado.md). Partes puras, testadas em testes/dores.test.mjs.
   - deSempre: os gastos que a pessoa repete, para anotar com 1 toque (dor: "dá trabalho anotar")
   - lacuna: dias seguidos sem anotar, para recomeçar sem culpa (dor: "desisti de controlar")
   - previsao: a previsão do tempo do dinheiro nos próximos 7 dias (dor: "só descubro no fim do mês")
   - vazamentos: assinaturas, aumentos de preço e cobranças repetidas, e quanto o Tino já ajudou a economizar ("o app se paga")
   - horasDeVida: quanto um preço custa em horas do seu trabalho */
import { chaveDe, recorrentes, FIXAS } from './gastos.js';
import { poteDoDia } from './dia.js';

const somaDias = (iso, n) => { const [a, m, d] = iso.split('-').map(Number), x = new Date(Date.UTC(a, m - 1, d + n)); return x.toISOString().slice(0, 10); };
const cent = v => Math.round(v * 100) / 100;
const DA_PESSOA = new Set(['mao', 'bot', 'atalho', 'aviso']);

/* até `max` gastos que se repetem nos últimos 60 dias. valor: o mesmo nas vezes (1 toque) ou null (varia: só preenche o nome) */
export function deSempre(D, hoje, max = 6) {
  const ini = somaDias(hoje, -60), G = {}, mensais = new Set(recorrentes(D, hoje).map(r => r.chave));
  for (const l of D.lancamentos) {
    if (l.data < ini || l.data > hoje || mensais.has(chaveDe(l.desc)) || ['auto', 'estimativa'].includes(l.origem) || FIXAS.has(l.cat)) continue;
    const k = chaveDe(l.desc); if (!k) continue;
    const g = G[k] ||= { desc: l.desc, cat: l.cat, vezes: 0, valores: {}, ultimo: l.data };
    g.vezes++; g.valores[l.valor] = (g.valores[l.valor] || 0) + 1; if (l.data >= g.ultimo) { g.ultimo = l.data; g.desc = l.desc; g.cat = l.cat; }
  }
  return Object.values(G).filter(g => g.vezes >= 2).map(g => {
    const [v, n] = Object.entries(g.valores).sort((a, b) => b[1] - a[1])[0];
    return { desc: g.desc, cat: g.cat, vezes: g.vezes, valor: n >= 2 && n / g.vezes >= .6 ? +v : null, ultimo: g.ultimo };
  }).sort((a, b) => b.vezes - a.vezes || b.ultimo.localeCompare(a.ultimo)).slice(0, max);
}

/* 3 dias ou mais sem nenhum gasto anotado, entre o último anotado e ontem. estimativa: a média diária dos 30 dias antes */
export function lacuna(D, hoje) {
  const L = D.lancamentos.filter(l => l.data < hoje);
  if (L.length < 5) return null;
  const ult = L.reduce((m, l) => l.data > m ? l.data : m, '');
  const desde = somaDias(ult, 1), ate = somaDias(hoje, -1), dias = Math.round((Date.parse(ate) - Date.parse(desde)) / 864e5) + 1;
  if (dias < 3 || D.vistos?.lacuna === ate) return null;
  const ini = somaDias(ult, -29), base = L.filter(l => l.data >= ini && !['contas', 'moradia', 'parcelas', 'assinaturas'].includes(l.cat));
  const porDia = base.length ? cent(base.reduce((s, l) => s + l.valor, 0) / 30) : 0;
  return { desde, ate, dias, porDia, estimativa: cent(porDia * dias) };
}

const LETRAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const diaSemana = iso => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d).getDay(); };

/* próximos n dias (amanhã em diante). tempo: 'sol' (no ritmo), 'nuvem' (gastando acima do combinado, mas ainda tem),
   'chuva' (no ritmo de agora o dinheiro do mês já acabou), 'novo' (começa outro mês). ritmo: média por dia dos últimos 14 dias */
export function previsao(D, hoje, n = 7) {
  const P = poteDoDia(D, hoje); if (!P.modo || !(P.limDia > 0)) return null;
  const inicio = D.lancamentos.find(l => DA_PESSOA.has(l.origem || 'mao') || l.origem === 'extrato')?.data || hoje;
  const ini = somaDias(hoje, -14) > inicio ? somaDias(hoje, -14) : inicio, nDias = Math.round((Date.parse(hoje) - Date.parse(ini)) / 864e5);
  const ant = D.lancamentos.filter(l => l.data >= ini && l.data < hoje && !FIXAS.has(l.cat)).reduce((s, l) => s + l.valor, 0);
  const ritmo = cent(nDias >= 3 ? ant / nDias : P.limDia), acima = ritmo > P.limDia * 1.05;
  const mes = hoje.slice(0, 7), dias = [];
  let saldo = P.pode, acabaEm = null;
  for (let k = 1; k <= n; k++) {
    const d = somaDias(hoje, k), novo = d.slice(0, 7) !== mes;
    if (!novo) { saldo -= ritmo; if (saldo < 0 && !acabaEm) acabaEm = d; }
    const contas = D.contas.filter(c => !c.pagas?.[d.slice(0, 7)] && (!c.uma || c.uma === d) && Math.min(c.dia, new Date(+d.slice(0, 4), +d.slice(5, 7), 0).getDate()) === +d.slice(8)).map(c => c.nome);
    dias.push({ d, letra: LETRAS[diaSemana(d)], tempo: novo ? 'novo' : saldo < 0 ? 'chuva' : acima ? 'nuvem' : 'sol', contas });
  }
  /* sem o mês virar dentro da semana: até onde vai o dinheiro e quanto sobra no fim */
  let fim = P.pode - ritmo * (P.restam - 1);
  if (!acabaEm && fim < 0) acabaEm = somaDias(hoje, Math.floor(P.pode / ritmo) + 1);
  return { dias, ritmo, limDia: cent(P.limDia), acabaEm, sobraFim: cent(Math.max(0, fim)), folgaDia: cent(P.limDia - ritmo) };
}

/* o que vaza: assinaturas (custo no ano), as que subiram de preço e cobranças iguais no mesmo dia.
   escondidas: { 'vaz:<chave>': até que dia } (D.sugestoes). economizado: o que a pessoa cortou, por ano */
export function vazamentos(D, hoje) {
  const fora = k => (D.sugestoes?.['vaz:' + k] || '') >= hoje;
  const assin = recorrentes(D, hoje).filter(r => !fora(r.chave));
  const ini = somaDias(hoje, -60), vistos = {}, repetidas = [];
  for (const l of D.lancamentos) {
    if (l.data < ini || l.valor < 20) continue;
    const k = `${l.data}|${chaveDe(l.desc)}|${l.valor}`; (vistos[k] ||= []).push(l);
  }
  for (const [k, L] of Object.entries(vistos)) if (L.length >= 2 && k.split('|')[1] && !fora('rep:' + k)) repetidas.push({ chave: 'rep:' + k, desc: L[0].desc, valor: L[0].valor, data: L[0].data, vezes: L.length, ids: L.map(l => l.id) });
  const economizado = cent((D.economias || []).reduce((s, e) => s + e.valor * 12, 0));
  return { assinaturas: assin, aumentos: assin.filter(a => a.subiu), repetidas, porAno: cent(assin.reduce((s, a) => s + a.ano, 0)), economizado, total: assin.filter(a => a.subiu).length + repetidas.length };
}

/* um preço em horas de trabalho. horas: por semana (perfil), 40 se a pessoa não disse */
export function horasDeVida(D, preco) {
  const renda = D.guia?.renda, h = D.perfil?.horas || 40;
  if (!(renda > 0) || !(preco > 0)) return null;
  const porHora = renda / (h * 52 / 12), horas = preco / porHora;
  return { horas: Math.round(horas * 10) / 10, porHora: cent(porHora), dias: Math.round(horas / (h / 5) * 10) / 10, semana: h, padrao: !D.perfil?.horas };
}
