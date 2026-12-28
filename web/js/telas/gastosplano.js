/* A pergunta dos gastos, em quatro telas curtas (casa, dia a dia, prazer e tudo junto), e o bloco "De onde sai esse dinheiro" do plano.
   Aqui só se monta a tela e se leem os campos: as respostas (R) são de telas/plano.js e as contas, de gastos.js e plano.js.
   R.pg = a tela de 0 a 3. R.tudo = a lista inteira de uma vez, para quem volta só para mudar um valor. */
import { $, $$, ic, esc, fmt0, fmtPp, parseValor, valorInput, novoId, plural } from '../util.js';
import { S, corLivre, comPessoas } from '../estado.js';
import { soma } from '../calculos.js';
import { GRUPOS, mediaMensal, pesadas, entradasNovas } from '../gastos.js';
import { CONFIG } from '../config.js';
import { guiaBancos, ACEITA } from './extrato.js';
import { lerArquivo, fecharRevisao } from './importacao.js';

const DICA = Object.fromEntries([...CONFIG.gastos, CONFIG.gastoPessoas].map(c => [c.id, c.dica])), M = v => `<span class="m">${fmt0(v)}</span>`;
export const ICONE = { moradia: 'casa', contas: 'raio', comida: 'carrinho', transporte: 'carro', saude: 'coracao', familia: 'pessoas', parcelas: 'cartao', lazer: 'musica', delivery: 'garfo', compras: 'sacola', assinaturas: 'tv', pessoas: 'enviar', outros: 'pontos' };
export const PAGS = [
  { t: 'Quanto custa manter a casa?', s: 'O que você paga todo mês. Um valor aproximado já serve.', ids: ['moradia', 'contas', 'familia', 'parcelas'] },
  { t: 'E o dia a dia?', s: 'Pense em uma semana comum e multiplique por quatro.', ids: ['comida', 'transporte', 'saude'] },
  { t: 'E o que dá prazer?', s: 'Aqui não tem certo nem errado. É daqui que costuma sair o dinheiro para guardar.', ids: ['lazer', 'delivery', 'compras', 'assinaturas'] },
  { t: 'O seu mês, tudo junto', s: 'Confira e mude o que quiser.' },
], ULTIMA = PAGS.length - 1;
const total = R => Math.round(soma(Object.values(R.gastos || {})) * 100) / 100, resto = R => Math.round((R.renda - total(R)) * 100) / 100;
const temResto = R => total(R) > 0 && resto(R) >= 1;

/* ---------- a pergunta ---------- */
function linha(c, R) {
  const sua = !(c.id in DICA), para = c.grupo === 'essencial' ? 'ajustavel' : 'essencial', nome = esc(c.nome || 'este gasto');
  return `<li><span class="g-ic" style="--c:var(--${c.cor})">${ic(ICONE[c.id] || 'moeda', 19)}</span>${sua ? `<input type="text" class="g-nome" id="gn-${c.id}" data-gn="${c.id}" value="${esc(c.nome)}" maxlength="40" placeholder="Nome do gasto" aria-label="Nome do gasto">` : `<label for="g-${c.id}">${esc(c.nome)}<small>${DICA[c.id]}</small></label>`}
    <div class="moeda"><span aria-hidden="true">R$</span><input type="text" inputmode="decimal" id="g-${c.id}" data-gv="${c.id}" value="${valorInput(R.gastos?.[c.id])}" placeholder="0" maxlength="14" autocomplete="off" ${sua ? `aria-label="Quanto gasta com ${nome}"` : ''}></div>
    ${!R.tudo && R.pg < ULTIMA ? '' : sua ? `<button type="button" class="icone-redondo" data-acao="g-tira" data-id="${c.id}" aria-label="Tirar ${nome}">${ic('lixo', 16)}</button>` : `<button type="button" class="icone-redondo" data-acao="g-grupo" data-id="${c.id}" aria-label="Mudar ${nome} para ${GRUPOS[para]}" title="Mudar para ${GRUPOS[para]}">${ic('comparar', 16)}</button>`}</li>`;
}
function contador(R) {
  const t = total(R), f = resto(R), E = soma(R.cats.filter(c => c.grupo === 'essencial').map(c => R.gastos?.[c.id] || 0)), base = Math.max(R.renda, t) || 1;
  const x = !t ? `Você ganha ${M(R.renda)}. Comece pelo maior gasto.` : f >= 1 ? `Já achamos <strong>${M(t)}</strong>. Faltam <strong>${M(f)}</strong> dos ${M(R.renda)} que você ganha.` : f > -1 ? `<strong>Achamos tudo:</strong> os ${M(R.renda)} que você ganha têm destino.` : `<strong>Os gastos passam o que você ganha em ${M(-f)}.</strong> Confira os valores. Se for isso mesmo, pode seguir: o plano começa por aí.`;
  return `<p class="${f <= -1 ? 'neg' : ''}">${x}</p><div class="empilhada g-barra" aria-hidden="true"><span style="width:${E / base * 100}%;background:var(--k1)"></span><span style="width:${(t - E) / base * 100}%;background:var(--k5)"></span></div>`;
}
const blocoFalta = R => `<legend id="q-falta-t">O que acontece com os ${M(Math.max(0, resto(R)))} que faltam?</legend><div class="chips">${[['sobra', 'Sobra na conta'], ['sumiu', 'Some sem eu saber onde']].map(([v, n]) => `<label class="chip-radio"><input type="radio" name="q-falta" value="${v}" ${R.falta === v ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div><small id="q-falta-d"></small>`;
function area(R) {
  const conta = `<div class="g-conta" id="gConta" role="status">${contador(R)}</div>`;
  if (!R.tudo && R.pg < ULTIMA) return `${conta}<ul class="g-lista">${R.cats.filter(c => PAGS[R.pg].ids.includes(c.id)).map(c => linha(c, R)).join('')}</ul><p class="muted pequeno g-nota">Deixe em branco o que você não gasta.</p>`;
  /* na última tela, o que ficou em branco fica recolhido */
  const temAlgum = total(R) > 0, cheio = c => R.tudo || !temAlgum || R.gastos?.[c.id] > 0 || !(c.id in DICA), vazios = R.cats.filter(c => !cheio(c));
  const g = (id, sub) => `<section class="g-grupo" aria-labelledby="gg-${id}"><h3 id="gg-${id}">${GRUPOS[id]}</h3><p class="muted pequeno">${sub}</p><ul class="g-lista">${R.cats.filter(c => c.grupo === id && cheio(c)).map(c => linha(c, R)).join('')}</ul><button type="button" class="link" data-acao="g-novo" data-grupo="${id}">${ic('mais', 16)}Outro gasto</button></section>`;
  return `${conta}${g('essencial', 'Sem isso, o mês não anda.')}${g('ajustavel', 'Gasto que muda conforme a sua vontade. É daqui que sai o dinheiro para guardar.')}${vazios.length ? `<details class="mais g-vazios"><summary>${plural(vazios.length, 'ficou', 'ficaram')} em branco</summary><ul class="g-lista">${vazios.map(c => linha(c, R)).join('')}</ul></details>` : ''}<fieldset class="g-falta" id="q-falta" tabindex="-1" ${temResto(R) ? '' : 'hidden'}>${blocoFalta(R)}</fieldset>`;
}
export function camposGastos(R) {
  const tem = S.D.lancamentos.length >= 15;
  return `${R.tudo ? `<div class="g-auto"><label class="btn arq">${ic('subir', 18)}Preencher com o extrato<input type="file" id="g-extrato" ${ACEITA} aria-describedby="g-ext-d"></label>${tem ? `<button type="button" class="btn" data-acao="g-media">${ic('lista', 18)}Usar o que já anotei</button>` : ''}<small class="muted" id="g-ext-d">Arquivo OFX ou CSV, baixado no app ou site do banco. Ele é lido aqui e não sai do seu aparelho.</small></div><details class="mais g-como"><summary>${ic('ajuda', 18)}Como baixar no meu banco</summary>${guiaBancos()}</details>` : ''}<div id="areaGastos">${area(R)}</div>`;
}
const redesenha = (R, foco) => { $('#areaGastos').innerHTML = area(R); if (foco) $(foco)?.focus(); };
/* passa o que está na tela para R. erros (opcional) recebe o que estiver errado */
export function lerGastos(R, erros = {}) {
  R.gastos ||= {};
  $$('[data-gv]').forEach(e => { const s = e.value.trim(), v = parseValor(s); if (!s) delete R.gastos[e.dataset.gv]; else if (isNaN(v) || v < 0) erros[e.id] = 'Use só números.'; else if (v > 1e8) erros[e.id] = 'Confira o valor.'; else if (v) R.gastos[e.dataset.gv] = v; else delete R.gastos[e.dataset.gv]; });
  $$('[data-gn]').forEach(e => { const c = R.cats.find(x => x.id === e.dataset.gn); if (c) c.nome = e.value.trim(); });
  const f = $('[name="q-falta"]:checked'); if (f) R.falta = f.value;
}
/* muda o contador enquanto a pessoa digita, sem mexer nos campos */
export function mexeuGastos(R) {
  lerGastos(R); $('#gConta').innerHTML = contador(R);
  const b = $('#q-falta'), v = temResto(R); if (!b) return; b.hidden = !v; if (v) $('#q-falta-t').innerHTML = `O que acontece com os ${M(resto(R))} que faltam?`;
}
export function trocarGrupo(R, id) { lerGastos(R); const c = R.cats.find(x => x.id === id); c.grupo = c.grupo === 'essencial' ? 'ajustavel' : 'essencial'; redesenha(R, `[data-acao="g-grupo"][data-id="${CSS.escape(id)}"]`); return `${c.nome} agora está em "${GRUPOS[c.grupo]}".`; }
export function novoGasto(R, grupo) { lerGastos(R); if (R.cats.length >= 30) return 'O limite é de 30 gastos.'; const id = novoId(); R.cats.push({ id, nome: '', cor: corLivre(R.cats), grupo, limite: null }); redesenha(R, '#gn-' + id); return ''; }
export function tirarGasto(R, id) { lerGastos(R); R.cats = R.cats.filter(c => c.id !== id); delete R.gastos[id]; redesenha(R, '[data-acao="g-novo"]'); }
/* confere antes de seguir. Nas três primeiras telas basta os valores serem números */
export function responderGastos(R, erros) {
  lerGastos(R, erros); if (!R.tudo && R.pg < ULTIMA) return;
  R.cats = R.cats.filter(c => c.nome || R.gastos[c.id] > 0);
  R.cats.filter(c => !c.nome).forEach(c => { erros['gn-' + c.id] = 'Dê um nome para esse gasto.'; });
  if (Object.keys(erros).length) return;
  if (!total(R)) { erros[$('[data-gv]').id] = 'Preencha pelo menos um gasto ou escolha a opção lá embaixo.'; return; }
  if (temResto(R)) { if (!R.falta) erros['q-falta'] = 'Escolha uma das duas opções.'; } else R.falta = null;
  if (!Object.keys(erros).length) R.sobra = null;
}
export const semResposta = R => { R.gastos = null; R.falta = null; R.novos = {}; R.sobra = null; R.cats = R.cats.filter(c => c.nome); };

/* ---------- preencher com o extrato ---------- */
export function usarMedia(R, desenha = true) {
  const L = [...S.D.lancamentos, ...(R.lancamentos || [])], m = mediaMensal(L, [...(S.D.entradas || []), ...entradasNovas(R.extras || [], S.D.entradas || [])]); R.gastos = {}; R.falta = null;
  if (m.pessoas) comPessoas(R.cats);
  if (Object.keys(m).some(k => k !== 'outros' && !R.cats.some(c => c.id === k)) || m.outros) { if (!R.cats.some(c => c.id === 'outros')) R.cats.push({ id: 'outros', nome: 'Outros', cor: 'k8', grupo: 'ajustavel', limite: null }); }
  Object.entries(m).forEach(([k, v]) => { const c = R.cats.some(x => x.id === k) ? k : 'outros'; R.gastos[c] = (R.gastos[c] || 0) + v; });
  if (desenha) redesenha(R); return L.length;
}
/* a revisão do extrato vira as respostas: lançamentos, o que foi guardado e a média por mês */
export function usarRevisao(R, I, desenha) { const f = fecharRevisao(I); R.lancamentos = f.lancamentos.map(({ doCartao, ...l }) => l); R.guardados = f.guardados; R.regras = f.regras; R.extras = f.extras; R.cobrePix = f.cobrePix; R.quemManda = f.quemManda; R.caixinha = f.caixinha; usarMedia(R, desenha); }
export async function preencherComExtrato(R, arquivo) {
  lerGastos(R); comPessoas(R.cats); const I = R.rev = await lerArquivo(arquivo, R.cats, R.rev); I.comeco = true;
  usarRevisao(R, I, true); R.regras = Object.fromEntries(Object.entries(I.mapa).filter(([, v]) => v !== 'nada')); const d = I.novos.filter(n => !n.certo).length;   // nada foi confirmado ainda: fica para "Organizar", em Meus gastos
  return `Li ${plural(I.novos.length, 'gasto', 'gastos')} e coloquei a média por mês.${d ? ` ${plural(d, 'ficou', 'ficaram')} sem identificar: depois de salvar, abra Meus gastos e toque em Organizar.` : ''} Confira os valores.`;
}

/* ---------- de onde sai o dinheiro do plano ---------- */
const sinalV = v => Math.abs(v) < .5 ? '—' : `${v > 0 ? '+' : '−'}${fmt0(Math.abs(v))}`;
const resumoOrigem = p => {
  const cobre = p.disponivel != null && p.valor > p.disponivel + .5 && !(p.semSobra && p.valor <= 20);
  return `${p.falta > 0 ? `<div class="linha"><span>Cobre o que falta hoje no mês</span><strong class="m neg">−${fmt0(p.falta)}</strong></div>` : ''}<div class="linha or-total"><span>Dá para guardar</span><strong class="m">${fmt0(p.disponivel)} por mês</strong></div>
    ${cobre ? `<p class="status-meta falta">${ic('aviso', 18)}<span>O plano está em <strong class="m">${fmt0(p.valor)}</strong>. Falta achar <strong class="m">${fmt0(p.valor - p.disponivel)}</strong>: baixe mais algum gasto ou escolha um valor menor.</span></p>` : ''}`;
};
const linhaNovo = i => `<li><div><label for="n-${i.id}">${esc(i.nome)}</label><small>hoje ${M(i.valor)}${i.semNome ? `, com ${M(i.semNome)} que somem` : ''}</small></div><div class="or-campo"><span class="muted" aria-hidden="true">para</span><div class="moeda"><span aria-hidden="true">R$</span><input type="text" inputmode="decimal" id="n-${i.id}" data-novo="${i.id}" value="${valorInput(i.novo)}" maxlength="14" autocomplete="off"></div></div><strong class="m or-v ${i.corte < 0 ? 'neg' : i.corte > 0 ? 'pos' : 'muted'}" id="nv-${i.id}">${sinalV(i.corte)}</strong></li>`;
export function listaPesadas(itens) {
  return `<ul class="pesadas">${pesadas(itens).map(i => `<li><div class="cab-b"><strong>${esc(i.nome)}</strong><span class="m">${fmt0(i.valor)} por mês</span></div><p>${CONFIG.renegociar[i.id] || CONFIG.renegociar.padrao}</p><p class="pequeno">10% a menos são <strong class="m">${fmt0(i.dez)}</strong> por mês, ou <span class="m">${fmt0(i.dez * 12)}</span> em um ano.</p></li>`).join('')}</ul>`;
}
export function origemHtml(p) {
  const cab = (t, x) => `<div class="card-cab"><h2 id="hOrig">${t}</h2>${x || ''}</div>`, mudar = `<button type="button" class="link" data-acao="q-mudar" data-q="gastos" aria-label="Mudar os gastos">${ic('editar', 16)}Meus gastos</button>`;
  if (!p.itens) return `${cab('De onde sai esse dinheiro')}<p>${p.estimada ? `Por enquanto o Tino supõe que sobram ${M(p.sobra)}, 20% do que você ganha.` : `Você disse que sobram ${M(p.sobra)} por mês.`} Diga para onde vai o seu dinheiro e o plano passa a usar os seus números.</p><button type="button" class="btn btn-primario nota" data-acao="q-mudar" data-q="gastos">${ic('lista', 18)}Achar os meus gastos</button>`;
  const A = p.itens.filter(i => i.grupo === 'ajustavel').sort((a, b) => b.valor - a.valor), E = p.itens.filter(i => i.grupo === 'essencial').sort((a, b) => b.valor - a.valor), tE = soma(E.map(i => i.valor)), mexidos = p.itens.some(i => i.mexido);
  return `${cab('De onde sai esse dinheiro', mudar)}<p class="muted or-sub">${p.soEssencial ? 'Tudo o que você gasta é essencial. Então o caminho é baixar o preço das contas, não cortar.' : A.length ? 'O Tino sugere, você decide. Mude qualquer valor e o plano se refaz.' : ''}</p>
    ${p.soEssencial ? listaPesadas(p.itens) : ''}
    <ul class="origem">${p.sobra > 0 ? `<li><div><strong>O que já sobra</strong><small>parte dos ${M(p.sobra)} que sobram hoje</small></div><span></span><strong class="m or-v ${p.daSobra ? 'pos' : 'muted'}" id="nvSobra">${sinalV(p.daSobra)}</strong></li>` : ''}${A.map(linhaNovo).join('')}</ul>
    ${E.length ? `<details class="mais or-ess" ${p.soEssencial || E.some(i => i.mexido) ? 'open' : ''}><summary>${p.soEssencial ? 'Conseguiu baixar alguma? Anote aqui' : `Contas essenciais: ${fmt0(tE)} (${fmtPp(Math.round(tE / p.renda * 100))} do ganho)`}</summary><ul class="origem">${E.map(linhaNovo).join('')}</ul></details>` : ''}
    <div id="orResumo" role="status">${resumoOrigem(p)}</div><button type="button" class="link" id="orVolta" data-acao="g-sugestao" ${mexidos ? '' : 'hidden'}>${ic('atualizar', 16)}Voltar para a sugestão do Tino</button>`;
}
/* lê um valor combinado. Devolve false se não é número */
export function lerNovo(R, t) {
  const s = t.value.trim(), v = parseValor(s), ok = !s || (!isNaN(v) && v >= 0 && v <= 1e8); t.toggleAttribute('aria-invalid', false); if (!ok) { t.setAttribute('aria-invalid', 'true'); return false; }
  R.novos = { ...(R.novos || {}) }; if (s) R.novos[t.dataset.novo] = v; else delete R.novos[t.dataset.novo]; R.valor = null; return true;
}
export function atualizarOrigem(p) {
  p.itens.forEach(i => { const e = $('#nv-' + CSS.escape(i.id)); if (e) { e.textContent = sinalV(i.corte); e.className = `m or-v ${i.corte < 0 ? 'neg' : i.corte > 0 ? 'pos' : 'muted'}`; } });
  const s = $('#nvSobra'); if (s) s.textContent = sinalV(p.daSobra); $('#orResumo').innerHTML = resumoOrigem(p); $('#orVolta').hidden = !p.itens.some(i => i.mexido);
}
