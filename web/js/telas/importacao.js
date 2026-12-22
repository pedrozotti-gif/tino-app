/* O extrato depois de lido: o resumo, as perguntas sobre quem o Tino não reconheceu e o que é guardado.
   Serve ao começo (telas/plano.js), a "Importar extrato" e a "Organizar" (telas/gastos.js). Nada entra nos dados antes de a pessoa confirmar. */
import { $, $$, ic, esc, fmt, fmt0, fmtData, plural, novoId } from '../util.js';
import { S } from '../estado.js';
import { hojeISO, soma, diasEntre } from '../calculos.js';
import * as G from '../gastos.js';

/* bancos brasileiros ainda exportam em Windows-1252: tenta UTF-8 e, se não for, usa o outro */
async function textoDoArquivo(f) {
  if (f.size > 15e6) throw new Error('Esse arquivo é grande demais. Exporte um período menor, como 3 meses.');
  const b = await f.arrayBuffer();
  if (new TextDecoder('latin1').decode(b.slice(0, 5)).startsWith('%PDF')) throw new Error('Esse arquivo é um PDF, e o Tino ainda não lê PDF. No app do banco, escolha OFX ou CSV.');
  const ini = [...new Uint8Array(b.slice(0, 4))].join();
  if (ini.startsWith('80,75,')) throw new Error('Esse arquivo está compactado (zip) ou é do Excel. Se for zip, abra e escolha o OFX ou CSV que está dentro. Se for Excel, baixe de novo em OFX ou CSV.');
  if (ini === '208,207,17,224') throw new Error('Esse arquivo é do Excel. No app ou site do banco, baixe de novo em OFX ou CSV.');
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return new TextDecoder('windows-1252').decode(b); }
}

/* lê um arquivo e junta com o que já estava na revisão (conta + cartão). I: { novos, guardado, recebidos, fora, repetidos, de, ate, mapa } */
export async function lerArquivo(arquivo, cats, I = null) {
  const x = G.lerExtrato(await textoDoArquivo(arquivo), hojeISO()), ex = l => ({ ...l, origem: 'extrato' });
  const ja = [...S.D.lancamentos, ...S.D.guardados.map(ex), ...(I?.novos || []).map(ex)], { novos, repetidos } = G.prepararImportacao(x.gastos, ja, cats, S.D.regrasGasto);
  const fora = { ...I?.fora }; Object.entries(x.fora).forEach(([k, n]) => { fora[k] = (fora[k] || 0) + n; });
  return { novos: [...(I?.novos || []), ...novos], guardado: [...(I?.guardado || []), ...G.soNovos(x.guardado, [...S.D.guardados, ...(I?.guardado || [])])], recebidos: [...(I?.recebidos || []), ...G.soNovos(x.recebidos, I?.recebidos || [])],
    fora, repetidos: (I?.repetidos || 0) + repetidos, de: I && I.de < x.de ? I.de : x.de, ate: I && I.ate > x.ate ? I.ate : x.ate, mapa: I?.mapa || {} };
}
const chave = n => G.chaveDe(n.desc) || G.limpo(n.desc), catFinal = (I, n) => !n.certo && (I.mapa[chave(n)] || G.regraDe(chave(n), I.mapa)) || n.cat;
/* o que a pessoa escolheu na tela passa para a revisão, para não se perder ao abrir outro arquivo */
export function lerEscolhas(I) { $$('[data-imp]').forEach(s => { I.mapa[s.dataset.imp] = s.value; }); return I; }
/* { lancamentos, guardados, regras } prontos para gravar. 'nada' = não é gasto: fica guardado só para não ser perguntado de novo */
export function fecharRevisao(I) {
  const L = [], gd = I.guardado.map(g => ({ id: novoId(), ...g })), regras = {};
  I.novos.forEach(n => {
    const cat = catFinal(I, n), k = chave(n); if (!n.certo && cat !== 'nada') regras[k] = cat;
    if (cat === 'meu' || cat === 'nada') gd.push({ id: novoId(), data: n.data, valor: n.valor, desc: n.desc, ...(cat === 'nada' ? { nada: true } : {}) }); else L.push({ id: n.id || novoId(), data: n.data, valor: n.valor, cat, desc: n.desc, origem: 'extrato' });
  });
  return { lancamentos: L, guardados: gd, regras };
}

/* ---------- a tela ---------- */
const FORA = {
  fatura: n => `${plural(n, 'pagamento de fatura ficou', 'pagamentos de fatura ficaram')} de fora, para não contar duas vezes. Traga também a fatura do cartão para ver essas compras.`,
  voltou: n => `${plural(n, 'valor que entrou e voltou ficou', 'valores que entraram e voltaram ficaram')} de fora, como estorno ou Pix devolvido.`,
  caixinha: n => `${plural(n, 'ida e volta da caixinha ficou', 'idas e voltas da caixinha ficaram')} de fora: é dinheiro seu na conta, não gasto nem investimento.`,
  proprias: n => `${plural(n, 'transferência entre as suas contas ficou', 'transferências entre as suas contas ficaram')} de fora.`,
  futuro: n => `${plural(n, 'lançamento futuro ficou', 'lançamentos futuros ficaram')} de fora.`,
};
const somaV = l => soma(l.map(x => x.valor)), liquido = v => v < -.5 ? ['Tirou do guardado', -v] : ['Guardou ou investiu', Math.max(0, v)];
function fichas(I) {
  const meus = I.novos.filter(n => catFinal(I, n) === 'meu'), gastos = I.novos.filter(n => !['meu', 'nada'].includes(catFinal(I, n))), [rot, v] = liquido(somaV(I.guardado) + somaV(meus)), f = (c, t, x) => `<div class="ficha ${c}"><dt>${t}</dt><dd class="m">${fmt0(x)}</dd></div>`;
  return `${f('f-gasto', 'Gastou', somaV(gastos))}${v || I.guardado.length ? f('f-guarda', rot, v) : ''}${I.recebidos?.length ? f('f-entra', 'Entrou', somaV(I.recebidos)) : ''}`;
}
/* uma pergunta por pessoa ou loja. Os nomes vêm do arquivo: sempre como texto */
function duvida(d, i, I, cats) {
  const gente = /^Pix para /.test(d.desc), nome = d.desc.replace(/^Pix para /, ''), corretora = nome.match(/ \(([^)]+)\)$/)?.[1], meu = ['meu', 'Minha conta ou investimento'], nada = ['nada', 'Não é gasto'], outros = cats.find(c => c.id === 'outros');
  const C = cats.filter(c => !['outros', 'pessoas'].includes(c.id)).map(c => [c.id, c.nome]), ops = gente ? [['pessoas', 'Pix para pessoas'], meu, nada, ...C, ...(outros ? [['outros', outros.nome]] : [])] : [['outros', outros?.nome || 'Outros'], ...C, meu, nada], v = I.mapa[d.chave] || d.cat;
  /* os mais comuns viram botões grandes; o resto continua na lista */
  const rapidos = gente ? [['pessoas', 'Pix para pessoas'], meu, nada] : RAPIDOS.map(id => cats.find(c => c.id === id)).filter(Boolean).slice(0, 4).map(c => [c.id, c.nome]);
  const mei = !gente && d.mei ? '. Pequeno negócio (MEI)' : '';
  return `<li><label for="imp-${i}"><strong>${esc(nome)}</strong><small>${gente ? 'Pix de ' : ''}<span class="m">${fmt(d.valor)}</span>${d.n > 1 ? `, em ${d.n} vezes` : ''}${mei}${corretora && gente ? '. Foi para uma corretora: é você investindo?' : ''}</small></label><select id="imp-${i}" data-imp="${esc(d.chave)}">${ops.map(([id, n]) => `<option value="${id}" ${id === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
    <div class="imp-rapido" role="group" aria-label="Escolha rápida: ${esc(nome)}">${rapidos.map(([id, n]) => `<button type="button" class="imp-chip" data-imp-chip="imp-${i}" data-v="${id}" aria-pressed="${id === v}">${esc(n)}</button>`).join('')}</div></li>`;
}
const RAPIDOS = ['delivery', 'comida', 'transporte', 'compras', 'lazer'];
/* botão rápido: troca a lista e avisa a tela (o mesmo caminho de quem escolhe na lista) */
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-imp-chip]'); if (!b) return;
  const s = document.getElementById(b.dataset.impChip); if (!s) return;
  s.value = b.dataset.v; s.dispatchEvent(new Event('change', { bubbles: true }));
});
document.addEventListener('change', e => {
  const s = e.target; if (s?.dataset?.imp === undefined) return;
  document.querySelectorAll(`[data-imp-chip="${s.id}"]`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === s.value)));
});
export function revisaoHtml(I, cats, soDuvidas = false) {
  const dv = G.duvidas(I.novos), por = {}; I.novos.filter(n => n.certo && !['meu', 'nada'].includes(n.cat)).forEach(n => { const c = G.catDe(n.cat, cats); (por[c.id] ||= { c, v: 0, nomes: new Set() }).v += n.valor; por[c.id].nomes.add(n.desc); });
  const linhas = Object.values(por).sort((a, b) => b.v - a.v), curto = diasEntre(I.de, I.ate) < 25;
  const notas = [...(curto ? [`Este extrato cobre de ${fmtData(I.de)} a ${fmtData(I.ate)}. Com 3 meses, a média fica mais certa.`] : []), ...Object.entries(I.fora).filter(([k]) => FORA[k]).map(([k, n]) => FORA[k](n)), ...(I.repetidos ? [`${plural(I.repetidos, 'gasto já estava', 'gastos já estavam')} no Tino e não ${I.repetidos === 1 ? 'entra' : 'entram'} de novo.`] : [])];
  return `${soDuvidas ? '' : `<dl class="fichas" id="impFichas">${fichas(I)}</dl>`}
    ${dv.length ? `<section class="imp-bloco"><h3>${soDuvidas ? 'O que foi cada um?' : `Me ajude com ${plural(dv.length, 'nome', 'nomes')}`}</h3><p class="muted pequeno">O banco só mostra quem recebeu. Diga o que foi e o Tino lembra nas próximas vezes.</p><ul class="imp-duv">${dv.map((d, i) => duvida(d, i, I, cats)).join('')}</ul></section>` : ''}
    ${!soDuvidas && linhas.length ? `<section class="imp-bloco"><h3>Já reconheci</h3><ul class="imp-ok">${linhas.map(({ c, v, nomes }) => `<li><i class="bola" style="background:var(--${c.cor})"></i><div><strong>${esc(c.nome)}</strong><small>${esc([...nomes].slice(0, 3).join(', '))}${nomes.size > 3 ? ` e mais ${nomes.size - 3}` : ''}</small></div><strong class="m">${fmt(v)}</strong></li>`).join('')}</ul></section>` : ''}
    ${!soDuvidas && notas.length ? `<ul class="imp-notas">${notas.map(n => `<li>${n}</li>`).join('')}</ul>` : ''}`;
}
/* trocou uma escolha: os totais de cima acompanham */
export function mexeuRevisao(I) { if (!I) return; lerEscolhas(I); const f = $('#impFichas'); if (f) f.innerHTML = fichas(I); }
export const rotuloGuardado = liquido;
export const seloLocal = () => `<p class="selo-local">${ic('cadeado', 16)}<span>O arquivo é lido aqui, no seu aparelho. Ele não é enviado a ninguém.</span></p>`;
