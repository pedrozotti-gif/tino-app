/* O extrato depois de lido: o resumo, as perguntas sobre quem o Tino não reconheceu e o que é guardado.
   Serve ao começo (telas/plano.js), a "Importar extrato" e a "Organizar" (telas/gastos.js). Nada entra nos dados antes de a pessoa confirmar. */
import { $, $$, ic, esc, parseValor, campo, seletor, fmt, fmt0, fmtData, plural, novoId } from '../util.js';
import { S, CORES_DESEJO } from '../estado.js';
import { hojeISO, soma, diasEntre } from '../calculos.js';
import * as G from '../gastos.js';
import { abrirArquivo } from '../arquivos.js';
import { mascarar } from '../mascara.js';
import { amostraHtml } from './amostra.js';
import { ehImagem, lerFotos } from './foto-extrato.js';
import { ligarFatura, acertarDatas, cartaoDaFatura, cartaoPelaFatura, pagarPeloExtrato, completarCartao, MAX_CARTOES } from '../cartoes.js';

/* PDF do banco costuma ter senha (quase sempre um pedaço do CPF). Ela é usada aqui e não fica guardada */
function pedirSenha(errada) {
  return new Promise(ok => {
    const d = document.createElement('dialog'); d.className = 'expandido'; d.setAttribute('aria-labelledby', 'hSenha');
    d.innerHTML = `<div class="exp-corpo"><div class="exp-cab"><div><h2 id="hSenha">Esse PDF tem senha</h2><p class="muted">Muitos bancos usam os primeiros números do CPF. O e-mail do banco costuma dizer qual é.</p></div></div>
      <form method="dialog" novalidate>${campo({ id: 'pdf-senha', rotulo: 'Senha do arquivo', tipo: 'password', attrs: 'maxlength="40"', dica: errada ? 'Essa senha não abriu. Tente outra.' : 'Ela só é usada agora, no seu aparelho. O Tino não guarda.' })}
      <div class="dlg-rodape"><button type="button" class="btn btn-ghost">Cancelar</button><button type="submit" value="ok" class="btn btn-primario">${ic('cadeado', 18)}Abrir</button></div></form></div>`;
    let r = null; const c = d.querySelector('input'); d.querySelector('.btn-ghost').onclick = () => d.close(); d.querySelector('form').addEventListener('submit', ev => { ev.stopPropagation(); if (!c.value) { ev.preventDefault(); c.focus(); } else r = c.value; });
    d.addEventListener('close', () => { d.remove(); ok(r); }); document.body.append(d); d.showModal(); c.focus();
  });
}
async function lerDoAparelho(f) {
  if (f.size > 15e6) throw new Error('Esse arquivo é grande demais. Exporte um período menor, como 3 meses.');
  const b = await f.arrayBuffer(); if (ehImagem(new Uint8Array(b, 0, Math.min(12, b.byteLength)))) return lerFotos(f);
  try { return await abrirArquivo(b, hojeISO(), pedirSenha); } catch (e) { if (e.fotos?.length) return lerFotos(e.fotos, e.message); throw e; }
}
/* não deu para ler: o erro leva junto o formato do arquivo (sem os dados da pessoa), para a tela oferecer ajuda */
async function lerComAjuda(f) {
  let x; const linhas = () => x?.linhas || (typeof x === 'string' ? x.split(/\r?\n/) : x?.R?.map(c => c.join(' | '))), t = String(f.name || '').split('.').pop().toUpperCase().slice(0, 5);
  try { x = await lerDoAparelho(f); const r = G.lerExtrato(x, hojeISO()); if (!r.foto && !r.bate && !(r.conf && !r.conf.buracos.length)) r.amostra = `${t}\n${mascarar(linhas() || [])}`; return r; }
  catch (e) { const l = e.linhas || linhas(); if (l?.some(s => s.trim())) e.amostra = `${t}\n${mascarar(l)}`; throw e; }
}

/* lê um arquivo e junta com o que já estava na revisão (conta + cartão). I: { novos, guardado, recebidos, fora, repetidos, de, ate, mapa } */
export async function lerArquivo(arquivo, cats, I = null) {
  /* vários de uma vez, como os prints da mesma tela: o que se repete entre eles entra uma vez só */
  if (Array.isArray(arquivo)) { for (const f of arquivo) I = await lerArquivo(f, cats, I); return I; }
  const x = await lerComAjuda(arquivo); /* fatura em PDF: a parcela pode vir com o dia da compra, de meses atrás */ if (x.cartao) { x.gastos = acertarDatas(x.gastos, S.D.cartoes.length === 1 ? S.D.cartoes[0] : null); x.de = x.gastos.map(g => g.data).sort()[0] || x.de; }
  const ex = l => ({ ...l, origem: 'extrato' });
  const ja = [...S.D.lancamentos, ...S.D.guardados.map(ex), ...(I?.novos || []).map(ex)], { novos, repetidos } = G.prepararImportacao(x.gastos, ja, cats, S.D.regrasGasto);
  const fora = { ...I?.fora }; Object.entries(x.fora).forEach(([k, n]) => { fora[k] = (fora[k] || 0) + n; });
  const recebidos = [...(I?.recebidos || []), ...G.soNovos(x.recebidos, I?.recebidos || [])];
  /* o que parece extra (13º, férias...) ou é bem maior que o salário de sempre vira pergunta. O que a pessoa já respondeu fica */
  G.entradasParaPerguntar(recebidos).forEach(({ i, sugestao }) => { const r = recebidos[i]; if (r.perguntar) return; r.perguntar = true; r.extra = sugestao === 'renda' ? null : sugestao; });
  const cobrePix = [...(I?.cobrePix || []), ...(x.cartao ? [] : [[x.de, x.ate]])];   // fatura de cartão não mostra os Pix recebidos
  /* gasto que veio de uma fatura: fica marcado, para ligar ao cartão da pessoa */
  if (x.cartao) novos.forEach(n => { n.doCartao = true; });
  const avisos = [...(I?.avisos || []), ...(x.diz ? [`Li ${fmt(x.diz.lido)} em compras e a fatura diz ${fmt(x.diz.total)}. Pode ser juros, saldo de outro mês ou uma linha que não deu para ler. Compare antes de guardar.`] : [])];
  /* de qual cartão é: o que a fatura diz; se ela é de um cartão que o Tino não conhece, ele cadastra */
  const conhecido = x.cartao ? cartaoDaFatura(S.D.cartoes, x.doCartao) : null, novo = x.cartao && !conhecido && S.D.pronto && S.D.cartoes.length < MAX_CARTOES && (x.doCartao?.nome || !S.D.cartoes.length) ? cartaoPelaFatura(x.doCartao) : null;
  const prova = [...(I?.prova || []), { lidos: x.lidos, conf: x.conf, bate: x.bate, cartao: x.cartao, saidas: x.saidas, de: x.de, ate: x.ate, amostra: x.amostra, foto: x.foto, cortou: x.cortou }], naoLi = [...(I?.naoLi || []), ...x.naoLi];
  return { avisos, prova, naoLi, pagos: [...(I?.pagos || []), ...(x.pagos || [])], cartaoNovo: I?.cartaoNovo || novo, descrito: I?.descrito || (x.cartao ? cartaoPelaFatura(x.doCartao) : null), noCartao: I?.noCartao || (conhecido ? conhecido.id : novo ? 'novo' : S.D.cartoes.length === 1 ? S.D.cartoes[0].id : ''), cobrePix, novos: [...(I?.novos || []), ...novos], guardado: [...(I?.guardado || []), ...G.soNovos(x.guardado, [...S.D.guardados, ...(I?.guardado || [])])], recebidos,
    caixinha: [...(I?.caixinha || []), ...G.soNovos(x.caixinha, [...S.D.guardados, ...(I?.caixinha || [])])], caixa: I?.caixa || S.D.caixinha || 'reserva', comeco: !!I?.comeco,
    fora, repetidos: (I?.repetidos || 0) + repetidos, de: I && I.de < x.de ? I.de : x.de, ate: I && I.ate > x.ate ? I.ate : x.ate, mapa: I?.mapa || {} };
}
/* de quem veio o Pix: 'pessoa' (acerto, venda, presente), 'trabalho' (é renda) ou 'meu' (a outra conta da própria pessoa) */
const quemMandou = (I, r) => { const k = G.chaveDe(r.desc); return r.quem || G.regraDe(k, S.D.quemManda) || (r.corretora || [I.mapa, S.D.regrasGasto].some(m => G.regraDe(k, m) === 'meu') ? 'meu' : 'pessoa'); };
const pixDe = (I, q) => (I.recebidos || []).filter(r => r.pessoa && !r.extra && quemMandou(I, r) === q);
const chave = n => G.chaveDe(n.desc) || G.limpo(n.desc), catFinal = (I, n) => !n.certo && (I.mapa[chave(n)] || G.regraDe(chave(n), I.mapa)) || n.cat;
/* o que a pessoa escolheu na tela passa para a revisão, para não se perder ao abrir outro arquivo */
export function lerEscolhas(I) {
  $$('[data-imp]').forEach(s => { I.mapa[s.dataset.imp] = s.value; });
  $$('[data-ent]').forEach(s => { const r = I.recebidos?.[+s.dataset.ent]; if (r) r.extra = s.value === 'renda' ? null : s.value; });
  $$('[data-trab]').forEach(s => { (I.recebidos || []).filter(r => r.pessoa && r.desc === s.dataset.trab).forEach(r => { if (s.value !== s.dataset.ini || r.quem) r.quem = s.value; r.trabalho = s.value === 'trabalho'; }); });
  const c = $('[data-caixa]'); if (c) I.caixa = c.value; const nc = $('[data-nocartao]'); if (nc) I.noCartao = nc.value;
  return I;
}
/* { lancamentos, guardados, regras } prontos para gravar. 'nada' = não é gasto: fica guardado só para não ser perguntado de novo */
export function fecharRevisao(I) {
  const L = [], gd = I.guardado.map(g => ({ id: novoId(), ...g })), regras = {};
  I.novos.forEach(n => {
    const cat = catFinal(I, n), k = chave(n); if (!n.certo && cat !== 'nada') regras[k] = cat;
    if (cat === 'meu' || cat === 'nada') gd.push({ id: novoId(), data: n.data, valor: n.valor, desc: n.desc, ...(cat === 'nada' ? { nada: true } : {}) }); else L.push({ id: n.id || novoId(), data: n.data, valor: n.valor, cat, desc: n.desc, origem: n.origem === 'aviso' ? 'aviso' : 'extrato', ...(n.cartao ? { cartao: n.cartao } : {}), ...(n.compra ? { compra: n.compra, parc: n.parc } : {}), ...(n.doCartao ? { doCartao: true } : {}) });
  });
  /* a caixinha só vira guardado se a pessoa conta como reserva */
  if (I.caixa !== 'dia') (I.caixinha || []).forEach(c => gd.push({ id: novoId(), ...c, caixinha: true }));
  const extras = [...(I.recebidos || []).filter(r => r.extra).map(r => [r, r.extra]), ...pixDe(I, 'pessoa').map(r => [r, 'pessoa'])].map(([r, tipo]) => ({ id: novoId(), data: r.data, valor: r.valor, desc: r.desc.slice(0, 60).trim(), tipo, origem: 'extrato' }));
  const quemManda = {}; (I.recebidos || []).filter(r => r.pessoa && r.quem && G.chaveDe(r.desc)).forEach(r => { quemManda[G.chaveDe(r.desc)] = r.quem; });
  return { lancamentos: L, guardados: gd, regras, extras, quemManda, cobrePix: I.cobrePix || [], caixinha: I.caixinha?.length ? I.caixa : null };
}

/* ---------- a tela ---------- */
const FORA = {
  fatura: n => `${plural(n, 'pagamento de fatura ficou', 'pagamentos de fatura ficaram')} de fora, para não contar duas vezes. Traga também a fatura do cartão para ver essas compras.`,
  voltou: n => `${plural(n, 'valor que entrou e voltou ficou', 'valores que entraram e voltaram ficaram')} de fora, como estorno ou Pix devolvido.`,
  caixinha: n => `${plural(n, 'ida e volta da caixinha não conta', 'idas e voltas da caixinha não contam')} como gasto.`,
  proprias: n => `${plural(n, 'transferência entre as suas contas ficou', 'transferências entre as suas contas ficaram')} de fora.`,
  automatica: n => `${plural(n, 'aplicação ou resgate automático da conta não conta', 'aplicações e resgates automáticos da conta não contam')} como gasto nem como guardado.`,
  devolvido: n => `${plural(n, 'devolução ficou', 'devoluções ficaram')} de fora.`,
  futuro: n => `${plural(n, 'lançamento futuro ficou', 'lançamentos futuros ficaram')} de fora.`,
};
const somaV = l => soma(l.map(x => x.valor)), liquido = v => v < -.5 ? ['Tirou do guardado', -v] : ['Guardou ou investiu', Math.max(0, v)];
function fichas(I) {
  const meus = I.novos.filter(n => catFinal(I, n) === 'meu'), gastos = I.novos.filter(n => !['meu', 'nada'].includes(catFinal(I, n))), [rot, v] = liquido(somaV(I.guardado) + somaV(meus) + (I.caixa !== 'dia' ? somaV(I.caixinha || []) : 0)), f = (c, t, x) => `<div class="ficha ${c}"><dt>${t}</dt><dd class="m">${fmt0(x)}</dd></div>`;
  const des = G.descontoPix(gastos.filter(n => catFinal(I, n) === 'pessoas'), pixDe(I, 'pessoa')), ent = somaV(I.recebidos || []) - somaV(pixDe(I, 'meu')) - des;
  return `${f('f-gasto', 'Gastou', somaV(gastos) - des)}${v || I.guardado.length || (I.caixinha?.length && I.caixa !== 'dia') ? f('f-guarda', rot, v) : ''}${ent > .005 ? f('f-entra', 'Entrou', ent) : ''}`;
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
/* uma lista com botões grandes para as escolhas mais comuns (o mesmo jeito das perguntas de gasto) */
const escolha = (id, attr, ops, v, rot, rapidos = ops) => `<select id="${id}" ${attr}>${ops.map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
    <div class="imp-rapido" role="group" aria-label="Escolha rápida: ${esc(rot)}">${rapidos.map(([k, n]) => `<button type="button" class="imp-chip" data-imp-chip="${id}" data-v="${k}" aria-pressed="${k === v}">${esc(n)}</button>`).join('')}</div>`;
const OPS_ENT = [['renda', 'Renda de sempre'], ...Object.entries(G.NOME_EXTRA)];
/* dinheiro que entrou e pode ser extra: 13º, férias, comissão, bônus */
function entradasHtml(I) {
  const L = (I.recebidos || []).map((r, i) => ({ r, i })).filter(({ r }) => r.perguntar); if (!L.length) return '';
  return `<section class="imp-bloco"><h3>Isso foi um extra?</h3><p class="muted pequeno">Extra é o que não cai todo mês, como 13º, férias ou bônus. Ele conta no mês em que entrou, sem mudar a sua renda de sempre.</p><ul class="imp-duv">${L.map(({ r, i }) =>
    `<li><label for="ent-${i}"><strong>${esc(r.desc)}</strong><small><span class="m">${fmt(r.valor)}</span>, em ${fmtData(r.data)}</small></label>${escolha(`ent-${i}`, `data-ent="${i}"`, OPS_ENT, r.extra || 'renda', r.desc, OPS_ENT.slice(0, 4))}</li>`).join('')}</ul></section>`;
}
/* quem mandou Pix: acerto com alguém (entra no saldo do Pix), pagamento de trabalho (é renda) ou a outra conta da própria pessoa */
function trabalhoHtml(I) {
  const G2 = {}; (I.recebidos || []).filter(r => r.pessoa && !r.extra).forEach(r => { (G2[r.desc] ||= { desc: r.desc, v: 0, n: 0, quem: quemMandou(I, r) }).v += r.valor; G2[r.desc].n++; });
  const L = Object.values(G2).sort((a, b) => b.v - a.v); if (!L.length) return '';
  const ops = [['pessoa', 'Pix de pessoa'], ['trabalho', 'Foi trabalho'], ['meu', 'Minha outra conta']];
  const li = (p, k) => `<li><label for="trab-${k}"><strong>${esc(p.desc.replace(/^Pix de /, ''))}</strong><small>Mandou <span class="m">${fmt(p.v)}</span>${p.n > 1 ? `, em ${p.n} vezes` : ''}</small></label>${escolha(`trab-${k}`, `data-trab="${esc(p.desc)}" data-ini="${p.quem}"`, ops, p.quem, p.desc)}</li>`;
  return `<section class="imp-bloco"><h3>Quem te mandou Pix</h3><p class="muted pequeno">Racha, venda, presente ou devolução: deixe em "Pix de pessoa". O Tino desconta do que você enviou, e só a diferença conta como gasto.</p><ul class="imp-duv">${L.slice(0, 8).map(li).join('')}</ul>${L.length > 8 ? `<details class="mais"><summary>Ver mais ${plural(L.length - 8, 'pessoa', 'pessoas')}</summary><ul class="imp-duv">${L.slice(8).map((p, k) => li(p, k + 8)).join('')}</ul></details>` : ''}</section>`;
}
/* a caixinha do banco: conta como reserva guardada (o padrão) ou como dinheiro do dia a dia */
function caixinhaHtml(I) {
  if (!I.caixinha?.length) return '';
  const v = somaV(I.caixinha), ops = [['reserva', 'Reserva guardada'], ['dia', 'Dinheiro do dia a dia']];
  return `<section class="imp-bloco"><h3>E a caixinha?</h3><ul class="imp-duv"><li><label for="imp-caixa"><strong>${v < -.5 ? `Você tirou ${fmt(-v)} da caixinha` : `Você colocou ${fmt(Math.max(0, v))} na caixinha`}</strong><small>Reserva guardada conta como dinheiro guardado no mês. Dia a dia fica como dinheiro da conta.</small></label>${escolha('imp-caixa', 'data-caixa', ops, I.caixa || 'reserva', 'caixinha')}</li></ul></section>`;
}
/* a conta aberta: de onde saiu cada número de cima */
function comoHtml(I) {
  const cat = n => catFinal(I, n), gastos = I.novos.filter(n => !['meu', 'nada'].includes(cat(n))), pix = gastos.filter(n => cat(n) === 'pessoas'), meus = I.novos.filter(n => cat(n) === 'meu');
  const inv = somaV(I.guardado) + somaV(meus), cx = somaV(I.caixinha || []), ent = (I.recebidos || []).filter(r => !pixDe(I, 'meu').includes(r)), ex = ent.filter(r => r.extra), pr = pixDe(I, 'pessoa'), des = G.descontoPix(pix, pr);
  const L = [
    `<strong>Gastou ${fmt(somaV(gastos) - des)}</strong>: ${plural(gastos.length, 'gasto', 'gastos')} do extrato${des ? `, que somam ${fmt(somaV(gastos))}, menos ${fmt(des)} que pessoas te mandaram de volta` : ''}.`,
    ...(pix.length || pr.length ? [`<strong>Pix com pessoas</strong>: enviou ${fmt(somaV(pix))} e recebeu ${fmt(somaV(pr))}. A conta é feita mês a mês, e só a diferença conta como gasto. Se algum foi para você mesmo, troque na pergunta.`] : []),
    ...(I.guardado.length || meus.length ? [`<strong>${inv < -.5 ? `Tirou ${fmt(-inv)} do investido` : `Investiu ${fmt(inv)}`}</strong>: aplicações, corretora e contas suas. Isso não é gasto.`] : []),
    ...(I.caixinha?.length ? [`<strong>Caixinha: ${cx < -.5 ? `tirou ${fmt(-cx)}` : `guardou ${fmt(Math.max(0, cx))}`}</strong>. ${I.caixa === 'dia' ? 'Fica como dinheiro do dia a dia.' : 'Conta como reserva guardada.'}`] : []),
    ...(ent.length ? [`<strong>Entrou ${fmt(somaV(ent) - des)}</strong>${des ? ', já sem a parte do Pix que cobriu o que você enviou' : ''}.${ex.length ? ` Desse total, ${fmt(somaV(ex))} foi extra (${[...new Set(ex.map(r => G.NOME_EXTRA[r.extra].toLowerCase()))].join(', ')}): conta só no mês em que entrou.` : ''}${pr.length ? ' Pix de pessoas não vira renda de todo mês.' : ''}`] : []),
  ];
  return `<details class="imp-como"><summary>Como o Tino chegou nesses números</summary><ul>${L.map(l => `<li>${l}</li>`).join('')}</ul></details>`;
}
/* botão rápido: troca a lista e avisa a tela (o mesmo caminho de quem escolhe na lista) */
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-imp-chip]'); if (!b) return;
  const s = document.getElementById(b.dataset.impChip); if (!s) return;
  s.value = b.dataset.v; s.dispatchEvent(new Event('change', { bubbles: true }));
});
document.addEventListener('change', e => {
  const s = e.target; if (s?.tagName !== 'SELECT' || !s.id) return;
  document.querySelectorAll(`[data-imp-chip="${s.id}"]`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === s.value)));
});
/* a prova de que nada ficou para trás: o saldo do banco fecha com o que foi lido, e o que não deu para ler aparece na tela */
function provaHtml(I) {
  const P = I.prova || [], n = I.naoLi || [], lidos = soma(P.map(p => p.lidos)), buracos = P.flatMap(p => p.conf?.buracos || []), provado = p => p.bate || (p.conf && !p.conf.buracos.length), certo = P.length && P.every(provado); if (!lidos) return '';
  const furo = P.findLast(p => p.conf?.buracos.length && p.amostra);
  const quando = b => b.de === b.ate ? `no dia ${fmtData(b.de)}` : `entre ${fmtData(b.de)} e ${fmtData(b.ate)}`;
  const fotos = P.filter(p => p.foto), daFoto = fotos.length ? `${certo ? '' : `<p class="status-meta falta">${ic('aviso', 18)}<span><strong>Li de uma foto.</strong> Compare os valores antes de guardar.${fotos.some(p => p.cortou) ? ' Pode ter ficado linha de fora no fim da imagem.' : ''}</span></p>`}<details class="imp-como"${certo ? '' : ' open'}><summary>Ver linha por linha</summary><ul>${fotos.flatMap(p => p.foto).map(l => `<li>${fmtData(l.data)} · ${esc(l.desc)} · <strong class="m">${l.v < 0 ? '−' : '+'}${fmt(Math.abs(l.v))}</strong></li>`).join('')}</ul></details>` : '';
  return `${certo && !n.length ? `<p class="status-meta ok">${ic('ok', 18)}<span><strong>Conferido com o ${P.every(p => p.bate) ? 'total da fatura' : 'saldo do banco'}.</strong> ${plural(lidos, 'lançamento lido', 'lançamentos lidos')}, nenhum ficou para trás.</span></p>` : `<p class="muted pequeno">${plural(lidos, 'lançamento lido', 'lançamentos lidos')} neste arquivo.</p>`}
    ${buracos.length ? `<div class="status-meta falta">${ic('aviso', 18)}<span><strong>O saldo do banco não fecha com o que eu li.</strong> ${buracos.slice(0, 3).map(b => `Faltou ${b.falta < 0 ? 'uma saída' : 'uma entrada'} de ${fmt(Math.abs(b.falta))} ${quando(b)}.`).join(' ')}${buracos.length > 3 ? ` E mais ${buracos.length - 3}.` : ''} Confira no app do banco e anote à mão.</span></div>${furo ? ajudaHtml(furo) : ''}` : ''}
    ${n.length ? `<details class="imp-como"${n.length < 4 ? ' open' : ''}><summary>${plural(n.length, 'linha que não entendi', 'linhas que não entendi')}</summary><p class="muted pequeno">Se alguma for gasto, anote à mão depois de guardar.</p><ul>${n.slice(0, 30).map(l => `<li>${esc(l)}</li>`).join('')}</ul></details>` : ''}${daFoto}${certo || fotos.length > 1 ? '' : perguntaHtml(P.findLast(p => !p.conf && !p.bate), n)}`;
}
const ajudaHtml = p => `<details class="imp-como"><summary>Ajudar a gente a ler o seu banco</summary>${amostraHtml({ texto: p.amostra, motivo: 'nao-bateu' })}</details>`;
/* o arquivo não traz o saldo: a prova é o total que a pessoa vê no app do banco. Não é obrigatório */
let PROVA = null, relogio = 0;
const NOME_SEM = { caixinha: 'a caixinha', guardado: 'o que você guardou ou investiu', fatura: 'o pagamento da fatura', automatica: 'a aplicação automática', proprias: 'as transferências entre as suas contas', devolvido: 'as devoluções' };
function perguntaHtml(p, naoLi) {
  PROVA = null; const ms = Object.keys(p?.saidas || {}).sort(); if (!ms.length) return '';
  const fim = m => `${m}-${String(new Date(+m.slice(0, 4), +m.slice(5), 0).getDate()).padStart(2, '0')}`, m = p.cartao ? 'fatura' : ms.findLast(x => p.de <= `${x}-03` && p.ate >= fim(x)) || ms.at(-1);
  const mes = p.cartao ? '' : new Date(`${m}-15T12:00`).toLocaleDateString('pt-BR', { month: 'long' }), a = p.cartao || p.de < `${m}-01` ? `${m}-01` : p.de, b = p.cartao || p.ate > fim(m) ? fim(m) : p.ate, inteiro = p.cartao || (a <= `${m}-03` && b === fim(m));
  PROVA = { p, m, onde: p.cartao ? 'da fatura' : `de ${mes}`, naoLi };
  return `<section class="imp-bloco prova"><h3>Quer conferir?</h3>${campo({ id: 'prova-total', rotulo: p.cartao ? 'Qual é o total dessa fatura no app do banco?' : `Quanto o app do banco mostra de saídas em ${mes}?`, tipo: 'dinheiro', valor: p.disse ?? '', dica: inteiro ? 'O Tino compara com o que ele leu.' : `Conte só de ${fmtData(a)} a ${fmtData(b)}, que é o que veio no arquivo.` })}<div id="provaFim" role="status">${p.disse ? provaFim(p.disse) : ''}</div></section>`;
}
function provaFim(dito) {
  const { p, m, onde, naoLi } = PROVA, s = p.saidas[m], v = parseValor(dito); if (isNaN(v) || v <= 0) return ''; const r = G.conferirTotal(s, v);
  if (r.certo) return `<p class="status-meta ok">${ic('ok', 18)}<span><strong>Bateu certinho.</strong> ${r.sem.length ? `O banco só não conta ${r.sem.map(k => NOME_SEM[k] || 'as transferências').join(' nem ')}.` : `O Tino leu todas as saídas ${onde}.`}</span></p>`;
  if (r.falta < 0) return `<p class="status-meta falta">${ic('aviso', 18)}<span><strong>O Tino leu ${fmt(-r.falta)} a mais.</strong> Ele achou ${fmt(s.t)} em saídas ${onde}. Veja se o mês é o mesmo e se o banco conta o dinheiro guardado.</span></p>`;
  const nums = l => (l.match(/\d[\d.]*,\d{2}(?!\d)|\d+\.\d{2}(?!\d)/g) || []).map(parseValor), linha = naoLi.find(l => nums(l).some(x => Math.abs(x - r.falta) < .005));
  return `<p class="status-meta falta">${ic('aviso', 18)}<span><strong>Faltam ${fmt(r.falta)}.</strong> O Tino achou ${fmt(s.t)} em saídas ${onde}. ${linha ? `Deve ser esta linha, que não entendi: ${esc(linha)}. Anote à mão depois de guardar.` : 'Procure esse valor no app do banco e anote à mão depois de guardar.'}</span></p>${p.amostra ? ajudaHtml(p) : ''}`;
}
function conferirAgora() { const c = $('#prova-total'), f = $('#provaFim'); clearTimeout(relogio); if (!c || !f || !PROVA || PROVA.p.disse === c.value) return; PROVA.p.disse = c.value; f.innerHTML = provaFim(c.value); }
document.addEventListener('input', e => { if (e.target.id === 'prova-total') { clearTimeout(relogio); relogio = setTimeout(conferirAgora, 700); } });
document.addEventListener('change', e => { if (e.target.id === 'prova-total') conferirAgora(); });
/* o Enter confere, não guarda a revisão */
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'prova-total') { e.preventDefault(); e.stopPropagation(); conferirAgora(); } }, true);
export function revisaoHtml(I, cats, soDuvidas = false) {
  const dv = G.duvidas(I.novos), por = {}; I.novos.filter(n => n.certo && !['meu', 'nada'].includes(n.cat)).forEach(n => { const c = G.catDe(n.cat, cats); (por[c.id] ||= { c, v: 0, nomes: new Set() }).v += n.valor; por[c.id].nomes.add(n.desc); });
  const linhas = Object.values(por).sort((a, b) => b.v - a.v), curto = diasEntre(I.de, I.ate) < 25;
  const notas = [...(curto ? [`Este extrato cobre de ${fmtData(I.de)} a ${fmtData(I.ate)}. Com 3 meses, a média fica mais certa.`] : []), ...Object.entries(I.fora).filter(([k]) => FORA[k]).map(([k, n]) => FORA[k](n)), ...(I.repetidos ? [`${plural(I.repetidos, 'gasto já estava', 'gastos já estavam')} no Tino e não ${I.repetidos === 1 ? 'entra' : 'entram'} de novo.`] : [])];
  const cn = I.cartaoNovo, doCartao = !soDuvidas && (S.D.cartoes.length || cn) && I.novos.some(n => n.doCartao), avisos = !soDuvidas && I.avisos?.length ? I.avisos.map(a => `<p class="status-meta falta">${ic('aviso', 18)}<span>${esc(a)}</span></p>`).join('') : '';
  return `${avisos}${soDuvidas ? '' : `<dl class="fichas" id="impFichas">${fichas(I)}</dl><div id="impComo">${comoHtml(I)}</div>${provaHtml(I)}`}
    ${doCartao ? seletor({ id: 'imp-cartao', rotulo: 'De qual cartão é essa fatura?', opcoes: [...S.D.cartoes.map(c => [c.id, c.nome]), ...(cn ? [['novo', `Cadastrar ${cn.nome}`]] : []), ['', S.D.cartoes.length ? 'Nenhum desses' : 'Não cadastrar']], valor: I.noCartao, attrs: 'data-nocartao', dica: cn ? `a fatura diz que ele vence dia ${cn.vence}. ${cn.certo ? `Fecha dia ${cn.fecha}` : `Deve fechar perto do dia ${cn.fecha}: confira depois em Cartão`}` : 'as parcelas que faltam entram nos próximos meses' }) : ''}
    ${dv.length ? `<section class="imp-bloco"><h3>${soDuvidas ? 'O que foi cada um?' : `Me ajude com ${plural(dv.length, 'nome', 'nomes')}`}</h3><p class="muted pequeno">O banco só mostra quem recebeu. Diga o que foi e o Tino lembra nas próximas vezes.</p><ul class="imp-duv">${dv.map((d, i) => duvida(d, i, I, cats)).join('')}</ul></section>` : ''}
    ${soDuvidas ? '' : entradasHtml(I) + trabalhoHtml(I) + caixinhaHtml(I)}
    ${!soDuvidas && linhas.length ? `<section class="imp-bloco"><h3>Já reconheci</h3><ul class="imp-ok">${linhas.map(({ c, v, nomes }) => `<li><i class="bola" style="background:var(--${c.cor})"></i><div><strong>${esc(c.nome)}</strong><small>${esc([...nomes].slice(0, 3).join(', '))}${nomes.size > 3 ? ` e mais ${nomes.size - 3}` : ''}</small></div><strong class="m">${fmt(v)}</strong></li>`).join('')}</ul></section>` : ''}
    ${!soDuvidas && notas.length ? `<ul class="imp-notas">${notas.map(n => `<li>${n}</li>`).join('')}</ul>` : ''}`;
}
/* trocou uma escolha: os totais de cima acompanham */
export function mexeuRevisao(I) {
  if (!I) return; lerEscolhas(I); const f = $('#impFichas'), c = $('#impComo'); if (f) f.innerHTML = fichas(I);
  if (c) { const aberto = !!c.querySelector('details')?.open; c.innerHTML = comoHtml(I); if (aberto) c.querySelector('details').open = true; }
}
/* guarda os gastos da fatura no cartão certo: as parcelas viram compra parcelada e não entram de novo quando o dia chegar. D muda aqui, então só dentro de mudou() */
export function porNoCartao(D, lancamentos, cartao) {
  const limpa = ({ doCartao, ...l }) => l, dele = cartao ? lancamentos.filter(l => l.doCartao) : [], resto = lancamentos.filter(l => !dele.includes(l)).map(limpa); if (!dele.length) return { L: resto, repetidas: 0 };
  const r = ligarFatura(D, dele.map(limpa), cartao, hojeISO(), novoId); return { L: [...resto, ...r.entram], repetidas: r.repetidas };
}
/* cadastra o cartão que a fatura descreveu. Devolve o id para ligar as compras. Só dentro de mudou() */
export function cartaoDaRevisao(D, I) {
  if (I.noCartao !== 'novo') { completarCartao(D.cartoes.find(k => k.id === I.noCartao), I.descrito); return I.noCartao; } const c = I.cartaoNovo, id = novoId(); if (!c) return '';
  D.cartoes.push({ id, nome: c.nome, ...(c.banco ? { banco: c.banco } : {}), limite: c.limite, fecha: c.fecha, vence: c.vence, cor: CORES_DESEJO[D.cartoes.length % CORES_DESEJO.length], antes: null, pagas: {} }); return id;
}
export const faturasPagas = (D, I) => pagarPeloExtrato(D, I.pagos);
export const rotuloGuardado = liquido;
export const seloLocal = () => `<p class="selo-local">${ic('cadeado', 16)}<span>O arquivo do banco é lido aqui, no seu aparelho. Foto ou print só vai para a IA se você deixar.</span></p>`;
