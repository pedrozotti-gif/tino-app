/* Tino a dois, a tela: criar a casa, convidar, ver os gastos juntos, acertar o mês e os objetivos da casa. As contas e a nuvem ficam em ../dois.js. */
import { $, $$, ic, esc, campo, seletor, mostrarErros, parseValor, valorInput, fmt, fmt0, cap, nomeMes, plural, novoId, fmtData, toast } from '../util.js';
import { S, salvar, MAX_LANC } from '../estado.js';
import { hojeISO, mesDe } from '../calculos.js';
import { app, topo, abas, abrirDialogo, fecharDialogo, mudou } from '../nucleo.js';
import { temNuvem } from './backup.js';
import * as K from '../dois.js';
import { TIPOS } from '../casinha.js';
import { tinoPar, soltarMoeda, maisUm, festa, tinoParado } from '../tino.js';
import { story } from '../story.js';
import { estadoBot, nuvem, canal } from '../bot.js';

const CONVITE = 'tino-app:dois-convite', dm = d => fmtData(d).slice(0, 5), M = v => `<span class="m">${fmt0(v)}</span>`;
const pe = (t, antes = '') => `<div class="dlg-rodape">${antes}<button type="submit" class="btn btn-primario">${ic('ok', 18)}${t}</button></div></form>`;
const eu = () => S.D.dois?.eu, primeiroNome = () => String(S.D.perfil?.nome || '').trim().split(/\s+/)[0].slice(0, 20);
const nomeDe = (doc, id) => id === eu() ? 'você' : esc(doc.pessoas[id]?.nome || 'quem saiu');
const DA_CASA = ['moradia', 'contas', 'comida', 'mercado', 'casa'];
const sugeridas = () => S.D.orcamento.map(c => c.id).filter(id => DA_CASA.includes(id));
const noDois = () => location.hash.startsWith('#dois');

/* chegou coisa nova: só redesenha se a pessoa está nesta tela e não está escrevendo */
K.ouvintes.add(m => {
  if (m === 'acabou') { toast('O Tino a dois foi encerrado. Seus gastos continuam aqui.'); if (noDois()) app.redesenhar(); return; }
  if (noDois() && m !== 'ok' && !document.querySelector('dialog[open]') && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) app.redesenhar();
});

/* a bolinha de novidade: nas abas, no menu e no cartão de Dividir */
export const PONTO = '<i class="tem-novo"></i><span class="sr-only"> (novidade)</span>';
export const temNovidade = () => { const n = K.novidadesAgora(); return n.dois + n.contas + n.lista > 0; };
const caixasCats = marcadas => `<fieldset class="dois-cats"><legend>O que aparece para vocês</legend><p class="muted pequeno">Os gastos novos destas categorias entram sozinhos. O resto continua só seu.</p><div class="dois-cats-l">${S.D.orcamento.map(c => `<label class="caixa-check"><input type="checkbox" name="dois-cat" value="${esc(c.id)}"${marcadas.includes(c.id) ? ' checked' : ''}><span>${esc(c.nome)}</span></label>`).join('')}</div></fieldset>`;
const lerCats = f => $$('[name=dois-cat]:checked', f).map(x => x.value);

/* ---------- a tela ---------- */
let VER = 'casal';   // o tipo que a pessoa está olhando antes de criar
/* a cor de cada pessoa na barra e na bolinha com a inicial */
const CORES = ['#C9B4FF', '#FFB0D2', '#FFD173', '#5EF2C2', '#9BD0FF', '#FFB08A'], cor = i => `--p1:${CORES[i % 6]}`;
const inicial = (i, nome) => `<span class="dz-ini" style="${cor(i)}" aria-hidden="true">${esc([...String(nome || '?')][0].toUpperCase())}</span>`;
/* os detalhes do fundo: poucas estrelas nas beiradas, o contorno do Tino ecoando atrás dele e duas moedas no chão */
const ESTRELA = 'M0 -1C.12 -.25 .25 -.12 1 0C.25 .12 .12 .25 0 1C-.12 .25 -.25 .12 -1 0C-.25 -.12 -.12 -.25 0 -1Z';
const CEU = `<div class="dz-ceu" aria-hidden="true">${[[7, 21, 6], [92, 27, 8], [16, 43, 4], [88, 46, 5], [5, 60, 7]].map(([x, y, r]) => `<svg viewBox="-1 -1 2 2" style="left:${x}%;top:${y}%;width:${r * 2}px"><path d="${ESTRELA}" fill="#fff"/></svg>`).join('')}</div>`;
/* o que une os dois Tinos: coração no casal e na família, casa no apê */
const ELO = { casa: '<svg viewBox="0 0 24 22"><path d="M12 1.500 1.500 10.500H4.500V20.500H19.500V10.500H22.500Z" fill="#FFD173" stroke="#FFD173" stroke-width="1.500" stroke-linejoin="round"/></svg>', coracao: '<svg viewBox="0 0 24 22"><path d="M12 21C5 15.500 1 12 1 7a6 6 0 0 1 11-3.300A6 6 0 0 1 23 7c0 5-4 8.500-11 14z" fill="#FFD173"/></svg>' };
const elo = tipo => tipo === 'ape' ? ELO.casa : ELO.coracao;
/* o par de cada aba: valorDe diz quanto é de cada pessoa, max é o que enche um Tino, mostra escreve o número */
function par(v, valorDe, max, mostra, feliz, pagou) {
  const fora = v.P.filter(p => p.id !== eu()), soma = fora.reduce((t, p) => t + valorDe(p.id), 0), meu = valorDe(eu()), nome = v.so ? 'Falta chamar' : fora.length === 1 ? esc(fora[0].nome) : 'Os outros', f = (x, n) => max > 0 && x > 0 ? Math.max(.06, x / (max * n)) : 0;
  return tinoPar({ cheio: f(meu, 1), valor: mostra(meu), nome: pagou ? 'Você pagou' : 'Você', rotulo: 'o seu' }, { cheio: f(soma, Math.max(1, fora.length)), valor: v.so ? '?' : mostra(soma), nome: pagou && !v.so ? `${nome} ${fora.length > 1 ? 'pagaram' : 'pagou'}` : nome, rotulo: v.so ? 'de quem vai entrar' : `de ${nome}`, espera: v.so }, elo(v.tipo), feliz);
}
const escolhaTipo = (atual, nome) => `<fieldset class="dz-tipos"><legend>Para quem é</legend><div>${Object.entries(TIPOS).map(([id, t]) => `<label><input type="radio" name="${nome}" value="${id}"${id === atual ? ' checked' : ''}><span>${ic(t.icone, 20)}${t.nome}</span></label>`).join('')}</div></fieldset>`;
function inicio() {
  const D = S.D, T = TIPOS[VER], pt = (i, t, x) => `<li class="card s4"><span class="acao-ic">${ic(i, 24)}</span><strong>${t}</strong><p class="muted">${x}</p></li>`;
  return `${topo('Tino a dois', 'Para casal, família e apê')}<div class="grid entrar dois-tela"><section class="card cartao-roxo s12 g-heroi dois-inicio" aria-labelledby="hDi">${CEU}<div class="gh-txt">
      <div class="dz-ver" role="group" aria-label="Para quem é">${Object.entries(TIPOS).map(([id, t]) => `<button type="button" data-acao="dois-ver" data-tipo="${id}" aria-pressed="${id === VER}">${t.nome}</button>`).join('')}</div><h2 id="hDi">${T.titulo}</h2><p class="dz-sub">${T.texto}</p>
      ${D.exemplo ? '<p class="dz-sub">No exemplo não dá para convidar alguém. Comece com os seus dados para usar.</p>'
    : temNuvem() ? `<div class="hj-acao dz-uma"><button type="button" class="hj-guardar" data-acao="dois-criar">Começar</button><button type="button" class="hj-mudar" data-acao="dois-tenho">Recebi um convite</button></div>` : '<p class="dz-sub">Precisa de internet para começar. Tente de novo em instantes.</p>'}</div>${tinoPar({ cheio: .45, valor: 'Você', nome: 'guarda um pouco', rotulo: 'o seu' }, { cheio: .55, valor: { casal: 'Seu amor', familia: 'Sua família', ape: 'O apê' }[VER], nome: 'guarda também', rotulo: 'de quem vai entrar' }, elo(VER))}</section>
    <ul class="s12 dz-feitos">${pt('estrela', 'Sonhos juntos', 'Cada um guarda um pouco e todo mundo vê encher.')}${pt('dividir', 'Contas sem briga', 'O Tino soma o que é da casa e diz quem passa quanto.')}${pt('carrinho', 'Lista de compras', 'Acabou o café? Anota, e quem passar no mercado vê.')}${pt('calendario', 'Contas de todo mês', 'Quem cuida de cada uma e o que já foi pago.')}${pt('conversa', 'Recados', 'Uma frase sua na tela de quem você gosta.')}${pt('cadeado', 'O resto é só seu', 'Renda, saldo e os outros gastos não aparecem para ninguém.')}</ul>
    <p class="muted pequeno dz-nota s12">${ic('cadeado', 14)} O que é da casa vai trancado para a nuvem: só abre quem tem o convite. <a class="link" href="privacidade.html">Como funciona</a></p></div>`;
}
/* tudo que a tela e as janelas usam, calculado uma vez */
export const ABAS_DOIS = ['contas', 'lista'];
function ver() {
  const doc = K.estadoDois().doc, h = hojeISO(), mes = mesDe(h), c = K.contaDoMes(doc, mes), P = c.pessoas, metas = K.metasDaCasa(doc), ordem = [eu(), ...Object.keys(doc.pessoas).filter(id => id !== eu()).sort()];   // você é sempre a primeira cor
  const sonho = metas.find(m => m.falta) || metas.at(-1);   // o sonho da vez: o primeiro que ainda não encheu
  return { doc, h, mes, c, P, metas, sonho, outros: metas.filter(m => m !== sonho), abertos: K.mesesEmAberto(doc, mes), div: K.partes(doc), so: P.length < 2, tipo: K.tipoDaCasa(doc), iCor: id => Math.max(0, ordem.indexOf(id)) };
}
const minha = L => L.find(q => q.de === eu() || q.para === eu());
const barra = (v, m) => `<div class="dz-barra" role="img" aria-label="${Math.floor(m.f * 100)}% de ${esc(m.nome)}">${m.quem.map(q => `<i style="${cor(v.iCor(q.id))};width:${(q.valor / Math.max(m.alvo, m.tem) * 100).toFixed(2)}%"></i>`).join('')}</div>`;
const quemPos = (v, m) => m.quem.length ? `<ul class="dz-quem">${m.quem.map(q => `<li><i style="${cor(v.iCor(q.id))}"></i><span>${q.id === eu() ? 'Você' : esc(q.nome)} <span class="m">${fmt0(q.valor)}</span></span></li>`).join('')}</ul>` : '';
const cartao = (id, t, corpo, s = 's6', acao = '') => `<section class="card ${s}" aria-labelledby="hz-${id}"><div class="card-cab"><h2 id="hz-${id}">${t}</h2>${acao}</div>${corpo}</section>`;
const lk = (acao, t, x = '') => `<button type="button" class="link" data-acao="${acao}"${x}>${t}</button>`;
/* com data marcada, quanto falta por mês e a parte de cada um */
const ritmo = (m, v) => { const r = m.falta && m.ate ? K.ritmoDoSonho(m, v.h, v.P.length) : null; return !r ? '' : r.passou ? `A data era ${fmtData(m.ate)}. Que tal marcar outra?` : `Para ${fmtData(m.ate)}: ${M(r.mes)} por mês${v.P.length > 1 ? `, ${M(r.cada)} de cada` : ''}.`; };

/* ---------- aba 1: os sonhos ---------- */
function abaSonhos(v) {
  const { doc, h, sonho: s, metas, outros, iCor, P, so, div } = v, T = TIPOS[v.tipo];
  const heroi = s ? `<section class="card cartao-roxo s12 g-heroi dois-heroi" aria-labelledby="hz-so">${CEU}<div class="gh-txt"><h2 id="hz-so" class="rotulo">${s.falta ? esc(s.nome) : `Vocês conseguiram: ${esc(s.nome)}`}</h2><div class="valor-heroi" style="--n:${fmt0(s.tem).length}"><span class="m">${fmt0(s.tem)}</span></div>
      <p class="heroi-frase">de ${M(s.alvo)}${s.falta ? `. Faltam ${M(s.falta)}.` : ''} ${ritmo(s, v)}</p>
      <div class="hj-acao">${s.falta ? `<button type="button" class="hj-guardar" data-acao="dois-guardei" data-id="${s.id}">Guardei um pouco</button>` : '<button type="button" class="hj-guardar" data-acao="dois-meta">Próximo sonho</button>'}<button type="button" class="hj-mudar" data-acao="dois-meta" data-id="${s.id}" aria-label="Editar este sonho" title="Editar">${ic('editar', 22)}</button><button type="button" class="hj-mudar" data-acao="dois-postar" data-id="${s.id}" aria-label="Postar este sonho" title="Postar">${ic('compartilhar', 22)}</button></div></div>${par(v, id => s.quem.find(q => q.id === id)?.valor || 0, s.alvo / Math.max(2, v.P.length), fmt0, !s.falta)}</section>`
    : `<section class="card cartao-roxo s12 g-heroi dois-heroi" aria-labelledby="hz-so">${CEU}<div class="gh-txt"><h2 id="hz-so" class="dz-perg">Qual é o próximo sonho de vocês?</h2><div class="dz-ideias">${T.ideias.map(([, t]) => `<button type="button" data-acao="dois-ideia" data-nome="${t}">${t}</button>`).join('')}</div><div class="hj-acao dz-uma"><button type="button" class="hj-guardar" data-acao="dois-meta">Escolher outro</button></div></div>${par(v, () => 0, 1, () => fmt0(0))}</section>`;
  const usados = new Set(metas.map(m => m.nome.toLowerCase())), ideias = `<div class="dz-chips">${T.ideias.filter(([, t]) => !usados.has(t.toLowerCase())).map(([, t]) => `<button type="button" class="chip" data-acao="dois-ideia" data-nome="${t}">${ic('mais', 16)}${t}</button>`).join('')}</div>`;
  const sonhos = cartao('os', outros.length ? 'Outros sonhos' : 'Mais sonhos', outros.length ? `<ul class="dz-sonhos">${outros.map(m => `<li><button type="button" class="dz-sonho" data-acao="dois-meta" data-id="${m.id}" aria-label="Editar: ${esc(m.nome)}"><span class="cab-b"><strong>${esc(m.nome)}</strong><span class="m">${fmt0(m.tem)} de ${fmt0(m.alvo)}</span></span>${barra(v, m)}<small>${m.falta ? `Faltam ${M(m.falta)}. ${ritmo(m, v)}` : 'Vocês conseguiram!'}</small></button>${m.falta ? `<button type="button" class="btn" data-acao="dois-guardei" data-id="${m.id}" aria-label="Guardei para ${esc(m.nome)}">Guardei</button>` : ''}</li>`).join('')}</ul>${outros.length < 3 ? `<p class="muted dz-mais">Dá para juntar para mais coisas ao mesmo tempo.</p>${ideias}` : ''}`
    : `<p class="muted">Dá para juntar para mais de uma coisa ao mesmo tempo.</p>${ideias}`, 's7', metas.length < 10 ? lk('dois-meta', 'Novo sonho') : '');
  const R = K.recadosDaCasa(doc), meu = R.find(r => r.id === eu());
  const recados = cartao('re', 'Recados', `${R.length ? `<ul class="dz-recados">${R.map(r => `<li class="${r.id === eu() ? 'meu' : ''}">${inicial(iCor(r.id), doc.pessoas[r.id].nome)}<div><p>${esc(r.txt)}</p><small>${cap(nomeDe(doc, r.id))}, ${r.data === h ? 'hoje' : dm(r.data)}</small></div></li>`).join('')}</ul>` : `<p class="muted">Deixe um recado. Ele aparece aqui para ${so ? 'quem entrar' : 'todo mundo da casa'}.</p>`}<button type="button" class="btn" data-acao="dois-recado">${ic('conversa', 18)}${meu ? 'Trocar o meu recado' : 'Deixar um recado'}</button>`, 's5');
  const passos = metas.flatMap(m => m.deps.map(d => ({ ...d, meta: m.nome }))).sort((a, b) => b.data.localeCompare(a.data) || b.t - a.t).slice(0, 5);
  const ultimos = cartao('up', 'Últimos passos', passos.length ? `<ul class="dz-passos">${passos.map(d => `<li>${inicial(iCor(d.p), doc.pessoas[d.p]?.nome)}<span><strong>${cap(nomeDe(doc, d.p))} guardou <span class="m">${fmt0(d.valor)}</span></strong><small>${esc(d.meta)}, ${d.data === h ? 'hoje' : dm(d.data)}</small></span></li>`).join('')}</ul>` : '<p class="muted">Quando alguém guardar, aparece aqui quem foi e quanto.</p>', 's7');
  const gente = cartao('ca', 'Quem está na casa', `<ul class="dz-passos">${P.map(p => `<li>${inicial(iCor(p.id), p.nome)}<span><strong>${esc(p.nome)}${p.id === eu() ? ' (você)' : ''}</strong><small>${so ? 'esperando mais alguém' : `paga ${Math.round(div.de[p.id] * 100)}% das contas`}</small></span></li>`).join('')}</ul>${P.length < K.MAX_PESSOAS && !so ? `<button type="button" class="btn" data-acao="dois-convidar">${ic('pessoas', 18)}Convidar mais alguém</button>` : ''}`, 's5', lk('dois-ajustes', 'Ajustes'));
  return heroi + sonhos + recados + ultimos + gente;
}

/* quanto a casa ainda pode gastar no mês (aparece nas contas e na lista) */
function cartaoCombinado({ doc, c, mes }) {
  const lim = doc.casa.casa?.limite, pl = lim ? c.total / lim : 0;
  return cartao('li', 'Combinado do mês', lim ? `<p class="dz-num"><strong class="m">${fmt0(Math.abs(lim - c.total))}</strong><span>${c.total > lim ? 'acima do combinado' : 'ainda cabem'}</span></p><div class="barra${pl > 1 ? ' cc-alto' : ''}" role="img" aria-label="${Math.round(pl * 100)}% do combinado"><i style="width:${Math.min(100, pl * 100).toFixed(1)}%"></i></div><p class="muted">${M(c.total)} de ${M(lim)} em ${nomeMes(mes)}.</p>` : '<p class="muted">Combinem quanto a casa pode gastar por mês. O Tino mostra quanto ainda cabe.</p>', '', lk('dois-limite', lim ? 'Mudar' : 'Combinar'));
}

/* ---------- aba 2: as contas da casa ---------- */
function abaContas(v) {
  const { doc, h, mes, c, P, abertos, so, iCor, div } = v;
  /* o acerto: o meu deste mês; se não houver, o meu mais antigo que ficou aberto */
  const doMes = minha(c.passa), velho = !doMes && abertos.map(x => ({ mes: x.mes, p: minha(x.passa) })).find(x => x.p), meu = doMes || velho?.p, mA = velho ? velho.mes : mes, meuEu = P.find(p => p.id === eu());
  const acertar = (p, m, cl = 'btn') => `<button type="button" class="${cl}" data-acao="dois-acertar" data-mes="${m}" data-de="${p.de}" data-para="${p.para}" data-valor="${p.valor}">${cl === 'btn' ? 'Acertado' : p.de === eu() ? 'Já passei' : 'Já recebi'}</button>`;
  const st = (t, x) => `<div><dt>${t}</dt><dd class="m">${x}</dd></div>`;
  const heroi = `<section class="card cartao-roxo s12 g-heroi dz-acerto" aria-labelledby="hz-ac">${CEU}<div class="gh-txt"><h2 id="hz-ac" class="rotulo">${meu ? `${meu.de === eu() ? `Você passa para ${nomeDe(doc, meu.para)}` : `${cap(nomeDe(doc, meu.de))} passa para você`}${velho ? `, de ${nomeMes(velho.mes)}` : ''}` : so ? `Gastos da casa em ${nomeMes(mes)}` : 'Acerto do mês'}</h2>
      <div class="valor-heroi" style="--n:${meu ? fmt(meu.valor).length : so ? fmt0(c.total).length : 10}"><span${meu || so ? ' class="m"' : ''}>${meu ? fmt(meu.valor) : so ? fmt0(c.total) : 'Tudo certo'}</span></div>
      <p class="heroi-frase">${so ? 'Quando a outra pessoa entrar, o Tino diz quem passa quanto.' : meu ? (velho ? 'Ficou faltando acertar esse mês.' : 'Dá para esperar o mês acabar: a conta muda a cada gasto.') : c.passa.length ? 'Com você está certo. Falta entre os outros.' : 'Ninguém deve nada para ninguém.'} ${so ? '' : div.igual ? 'Dividido igual.' : `Dividido ${P.map(p => `${Math.round(div.de[p.id] * 100)}%`).join(' e ')}.`}</p>
      <dl class="heroi-stats">${st('A casa gastou', fmt0(c.total))}${st('Sua parte', fmt0(meuEu?.parte || 0))}</dl>
      ${so ? '' : `<div class="hj-acao${meu && meu.para === eu() ? '' : ' dz-uma'}">${meu ? acertar(meu, mA, 'hj-guardar') : ''}${meu && meu.para === eu() ? `<button type="button" class="hj-mudar" data-acao="pix-qr" data-valor="${meu.valor}" data-de="${esc(doc.pessoas[meu.de]?.nome || 'casa')}">QR do Pix</button>` : ''}</div>`}</div>${par(v, id => P.find(p => p.id === id)?.pagou || 0, Math.max(1, ...P.map(p => p.pagou)) * 1.4, fmt0, false, true)}</section>`;
  /* o que sobra de acerto: entre outras pessoas e de outros meses */
  const resto = [...c.passa.map(p => ({ p, m: mes })), ...abertos.slice(0, 6).flatMap(x => x.passa.map(p => ({ p, m: x.mes })))].filter(x => x.p !== meu);
  const outros = resto.length || c.acertos.length ? cartao('oa', resto.length ? 'Outros acertos' : 'Acertos feitos', `${resto.length ? `<ul class="dois-passa">${resto.map(({ p, m }) => `<li><span>${cap(nomeDe(doc, p.de))} passa <strong class="m">${fmt(p.valor)}</strong> para ${nomeDe(doc, p.para)}${m === mes ? '' : `, de ${nomeMes(m)}`}</span>${acertar(p, m)}</li>`).join('')}</ul>` : ''}${c.acertos.length ? `<ul class="racha-pagos">${c.acertos.map(a => `<li><span>${cap(nomeDe(doc, a.de))} passou para ${nomeDe(doc, a.para)}</span><span class="m">${fmt(a.valor)}</span><button type="button" class="link" data-acao="dois-desacertar" data-id="${esc(a.id)}">Desmarcar</button></li>`).join('')}</ul>` : ''}`, 's12') : '';
  /* as contas que voltam todo mês, com quem cuida de cada uma */
  const F = K.fixasDoMes(doc, mes, h), falta = F.filter(f => !f.paga), somaF = F.reduce((t, f) => t + f.valor, 0);
  const linhaF = f => `<li class="${f.paga ? 'paga' : ''}"><span class="ct-dia" aria-hidden="true"><b>${f.dia}</b>${nomeMes(mes).slice(0, 3)}</span><button type="button" class="ct-nome" data-acao="dois-fixa" data-id="${f.id}" aria-label="Editar: ${esc(f.nome)}, dia ${f.dia}"><strong>${esc(f.nome)}</strong><small>${f.paga ? `${cap(nomeDe(doc, f.paga.p))} pagou` : f.quem && doc.pessoas[f.quem] && !doc.pessoas[f.quem].x ? `${f.quem === eu() ? 'Você cuida' : `${nomeDe(doc, f.quem)} cuida`}` : 'Quem puder paga'}${!f.paga && f.n < 0 ? ', <span class="warn">venceu</span>' : !f.paga && f.n <= 3 ? `, ${f.n === 0 ? 'vence hoje' : f.n === 1 ? 'vence amanhã' : `vence em ${f.n} dias`}` : ''}</small></button><strong class="ct-v m">${fmt0(f.valor)}</strong><span class="ct-ac">${f.paga ? (f.paga.p === eu() ? `<button type="button" class="link" data-acao="dois-fixa-desfaz" data-id="${f.id}" aria-label="Desmarcar ${esc(f.nome)}">Desmarcar</button>` : ic('ok', 20)) : `<button type="button" class="btn${f.quem === eu() ? ' btn-primario' : ''}" data-acao="dois-fixa-paguei" data-id="${f.id}" aria-label="Paguei: ${esc(f.nome)}">Paguei</button>`}</span></li>`;
  const fixas = cartao('fx', 'Todo mês', F.length ? `<p class="muted">${falta.length ? `${plural(falta.length, 'conta falta', 'contas faltam')} em ${nomeMes(mes)}.` : `Tudo pago em ${nomeMes(mes)}.`} Juntas, são ${M(somaF)}.</p><ul class="contas dz-fixas">${F.map(linhaF).join('')}</ul>` : '<p class="muted">Aluguel, luz, internet. Diga quem cuida de cada uma, e todo mundo vê o que já foi pago.</p>', '', lk('dois-fixa', 'Nova conta'));
  const combinado = cartaoCombinado(v);
  const mxP = Math.max(1, ...P.map(p => Math.max(p.pagou, p.parte)));
  const quem = cartao('qp', 'Quem pagou', `<ul class="dz-pagou">${P.map(p => `<li>${inicial(iCor(p.id), p.nome)}<span><span class="cab-b"><strong>${p.id === eu() ? 'Você' : esc(p.nome)}</strong><strong class="m">${fmt0(p.pagou)}</strong></span><span class="dz-barra" aria-hidden="true"><i style="${cor(iCor(p.id))};width:${(p.pagou / mxP * 100).toFixed(1)}%"></i></span><small>a parte é ${M(p.parte)}</small></span></li>`).join('')}</ul>`, '', so ? '' : lk('dois-divisao', 'Mudar a divisão'));
  const mx = Math.max(1, ...c.cats.map(x => x.valor)), li = g => `<li>${inicial(iCor(g.p), doc.pessoas[g.p]?.nome)}<span><strong>${esc(g.desc || g.cat)}</strong><small>${dm(g.data)}, ${g.p === eu() ? 'você pagou' : `${nomeDe(doc, g.p)} pagou`}</small></span><strong class="m">${fmt(g.valor)}</strong></li>`;
  const gastos = cartao('gc', 'Gastos da casa', c.gastos.length ? `<ul class="dz-gastos">${c.gastos.slice(0, 5).map(li).join('')}</ul>${c.gastos.length > 5 ? `<details class="mais"><summary>Ver todos (${c.gastos.length})</summary><ul class="dz-gastos">${c.gastos.slice(5, 200).map(li).join('')}</ul></details>` : ''}` : '<p class="muted">Nenhum gasto da casa este mês. Os novos das categorias que vocês marcaram aparecem aqui sozinhos.</p>', '', lk('dois-escolher', 'Escolher dos meus'));
  const onde = cartao('pf', 'Para onde foi', c.cats.length ? `<ul class="top-cat">${c.cats.slice(0, 6).map(x => `<li><span>${esc(x.nome)}</span><strong class="m">${fmt0(x.valor)}</strong><span class="trilho" aria-hidden="true"><span class="ench" style="width:${Math.round(x.valor / mx * 100)}%;background:var(--accent)"></span></span></li>`).join('')}</ul>` : '<p class="muted">As categorias aparecem com os primeiros gastos.</p>', '', lk('dois-cats', 'O que você mostra'));
  return `${heroi}${outros}<div class="s7 dz-col">${fixas}${gastos}</div><div class="s5 dz-col">${combinado}${quem}${onde}</div>`;
}

/* ---------- aba 3: a lista de compras ---------- */
const COSTUMA = ['Leite', 'Pão', 'Ovos', 'Café', 'Arroz', 'Fruta', 'Papel higiênico', 'Detergente', 'Sabão em pó', 'Ração', 'Água', 'Queijo'];
function abaLista(v) {
  const { doc, iCor } = v, { falta, feito } = K.listaDaCasa(doc), tem = new Set(falta.map(x => x.nome.toLowerCase())), ideias = COSTUMA.filter(x => !tem.has(x.toLowerCase())).slice(0, 9), n = falta.length;
  const li = x => `<li class="${x.ok ? 'ok' : ''}"><button type="button" class="dz-item" role="checkbox" aria-checked="${!!x.ok}" data-acao="dois-item" data-id="${x.id}"><i aria-hidden="true">${ic('ok', 18)}</i><span><strong>${esc(x.nome)}</strong><small>${x.ok ? `${cap(nomeDe(doc, x.por))} pegou` : `${cap(nomeDe(doc, x.p))} pediu`}</small></span>${inicial(iCor(x.ok ? x.por : x.p), doc.pessoas[x.ok ? x.por : x.p]?.nome)}</button><button type="button" class="icone-redondo" data-acao="dois-item-tirar" data-id="${x.id}" aria-label="Tirar ${esc(x.nome)} da lista">${ic('xis', 16)}</button></li>`;
  const heroi = `<section class="card cartao-roxo s12 g-heroi" aria-labelledby="hz-li">${CEU}<div class="gh-txt"><h2 id="hz-li" class="rotulo">Lista de compras</h2><div class="valor-heroi" style="--n:9"><span>${n ? plural(n, 'item', 'itens') : 'Tudo em dia'}</span></div><p class="heroi-frase">${n ? 'Quem passar no mercado já sabe o que pegar.' : 'Acabou algo em casa? Anote, e todo mundo vê.'}</p>
      <form class="dz-novo" data-form="dois-item" novalidate><label class="sr-only" for="dl-nome">O que falta em casa</label><input type="text" id="dl-nome" class="caixa" maxlength="60" placeholder="O que falta em casa?" autocomplete="off" enterkeyhint="done"><button type="submit" class="hj-guardar">Pôr</button></form></div>${par(v, id => falta.filter(x => x.p === id).length, Math.max(6, n), x => plural(x, 'pedido', 'pedidos'))}</section>`;
  return `${heroi}${cartao('lc', 'Costuma faltar', `<div class="dz-chips">${ideias.map(x => `<button type="button" class="chip" data-acao="dois-ideia-item" data-nome="${x}">${ic('mais', 16)}${x}</button>`).join('')}</div>`, 's12 dz-costuma')}${cartao('lf', 'Para comprar', n ? `<ul class="dz-itens">${falta.map(li).join('')}</ul>` : '<p class="muted">A lista está vazia. Escreva ou toque numa sugestão.</p>', 's7')}
    <div class="s5 dz-col">${cartao('lp', 'Já no carrinho', feito.length ? `<ul class="dz-itens">${feito.map(li).join('')}</ul><button type="button" class="btn btn-primario" data-acao="dois-compra">${ic('recibo', 18)}Anotar quanto deu</button>` : '<p class="muted">Toque num item quando pegar. No fim, anote quanto deu e o Tino divide.</p>', '')}${cartaoCombinado(v)}</div>`;
}

export function vDois(aba = null) {
  if (!S.D.dois) return inicio();
  const e = K.estadoDois(), v = ver(), qual = ABAS_DOIS.includes(aba) ? aba : null, casa = esc(v.doc.casa.casa?.nome || 'Nossa casa');
  const nv = K.novidadesAgora(); K.marcarVisto(qual || 'dois'); const novo = (a, t) => nv[a] && a !== (qual || 'dois') ? t + PONTO : t;
  const cab = topo(casa, 'Tino a dois', `<button type="button" class="btn btn-icone" data-acao="dois-ajustes" aria-label="Ajustes da casa" title="Ajustes da casa">${ic('ajustes')}</button>`);
  const convite = v.so ? `<section class="card s12 dois-falta" aria-labelledby="hDc"><div><h2 id="hDc">Falta chamar a outra pessoa</h2><p>Mande o convite. Quem abrir escolhe o que quer mostrar e entra.</p></div><button type="button" class="btn btn-primario" data-acao="dois-convidar">${ic('conversa', 18)}Mandar o convite</button></section>` : '';
  const st = e.erro ? `<p class="status-meta falta s12" role="status">${ic('aviso', 18)}<span>${esc(e.erro)} O que você mudou vai assim que der.</span></p>` : '';
  if (K.horaDeBuscar()) setTimeout(() => K.agendarDois(0), 0);
  return `${cab}${abas([['dois', novo('dois', 'Sonhos')], ['dois/contas', novo('contas', 'Contas da casa')], ['dois/lista', novo('lista', 'Lista')]], qual ? `dois/${qual}` : 'dois', 'Tino a dois')}<div class="grid entrar dois-tela">${st}${convite}${qual === 'contas' ? abaContas(v) : qual === 'lista' ? abaLista(v) : abaSonhos(v)}
    <p class="muted pequeno dz-nota s12">${ic('cadeado', 14)} Só aparece o que é da casa. Renda, saldo e o resto ficam com você.</p></div>`;
}

/* ---------- as janelas da tela ---------- */
function abrirRecado() {
  const r = K.recadosDaCasa(K.estadoDois().doc).find(x => x.id === eu());
  abrirDialogo('Deixar um recado', 'Fica na tela de vocês até você trocar.', `<form data-form="dois-recado" novalidate>${campo({ id: 'dr-txt', rotulo: 'Seu recado', valor: r?.txt || '', ph: 'Ex.: falta pouco pra viagem!', attrs: 'maxlength="100"' })}${pe('Deixar', r ? '<button type="button" class="btn btn-perigo" data-acao="dois-recado-tirar">Tirar</button>' : '')}`);
}
function abrirLimite() {
  const l = K.estadoDois().doc.casa.casa?.limite;
  abrirDialogo('Combinado do mês', 'Quanto a casa pode gastar por mês, somando todo mundo.', `<form data-form="dois-limite" novalidate>${campo({ id: 'dk-valor', rotulo: 'Valor por mês', tipo: 'dinheiro', valor: valorInput(l), ph: '0' })}${pe('Combinar', l ? '<button type="button" class="btn" data-acao="dois-limite-tirar">Tirar</button>' : '')}`);
}
function abrirFixa(id) {
  const doc = K.estadoDois().doc, f = id && K.vivos(doc, 'fixas').find(x => x.id === id);
  abrirDialogo(f ? 'Editar a conta' : 'Conta de todo mês', 'Todo mundo da casa vê.', `<form data-form="dois-fixa" data-id="${f?.id || ''}" novalidate><div class="campos c2">${campo({ id: 'dx-nome', rotulo: 'Nome', valor: f?.nome, ph: 'Ex.: Aluguel', attrs: 'maxlength="40"', classe: 'inteiro' })}${campo({ id: 'dx-valor', rotulo: 'Valor', tipo: 'dinheiro', valor: valorInput(f?.valor), ph: '0' })}${campo({ id: 'dx-dia', rotulo: 'Vence no dia', tipo: 'numero', valor: f?.dia ?? '', ph: '10', attrs: 'maxlength="2"' })}${seletor({ id: 'dx-quem', rotulo: 'Quem cuida', opcoes: [['', 'Quem puder'], ...K.vivos(doc, 'pessoas').map(p => [p.id, p.id === eu() ? `${p.nome} (você)` : p.nome])], valor: f?.quem || '', classe: 'inteiro' })}</div>${pe('Salvar', f ? `<button type="button" class="btn btn-perigo" data-acao="dois-fixa-apagar" data-id="${f.id}">${ic('lixo', 18)}Apagar</button>` : '')}`);
}
const catCasa = (...L) => L.find(id => S.D.orcamento.some(c => c.id === id)) || S.D.orcamento[0]?.id || 'outros';
function abrirPaguei(id) {
  const f = K.vivos(K.estadoDois().doc, 'fixas').find(x => x.id === id); if (!f) return;
  abrirDialogo(`Paguei: ${esc(f.nome)}`, '', `<form data-form="dois-fixa-paguei" data-id="${f.id}" novalidate>${campo({ id: 'dy-valor', rotulo: 'Quanto foi', tipo: 'dinheiro', valor: valorInput(f.valor) })}<label class="caixa-check"><input type="checkbox" id="dy-anotar" checked><span>Anotar nos gastos da casa (desmarque se já veio do extrato)</span></label>${pe('Paguei')}`);
}
function abrirCompra() {
  abrirDialogo('Quanto deu a compra?', 'Entra nos seus gastos e na conta da casa. O que está no carrinho sai da lista.', `<form data-form="dois-compra" novalidate>${campo({ id: 'dq-valor', rotulo: 'Valor da compra', tipo: 'dinheiro', ph: '0' })}${pe('Anotar', '<button type="button" class="btn" data-acao="dois-lista-limpar">Só limpar</button>')}`);
}
/* guarda um gasto meu que é da casa */
const gastoDaCasa = (id, valor, cat, desc) => { S.D.lancamentos = [...S.D.lancamentos.filter(l => l.id !== id), { id, data: hojeISO(), valor, cat, desc, origem: 'mao', dois: true }].sort((a, b) => a.data.localeCompare(b.data)).slice(-MAX_LANC); };
function abrirAjustes() {
  const { P, div, so, tipo } = ver(), D = S.D, cats = D.dois.cats.map(id => D.orcamento.find(x => x.id === id)?.nome).filter(Boolean);
  const l = (acao, t, x) => `<button type="button" class="dz-linha" data-acao="${acao}"><span>${t}</span><small>${x}</small>${ic('seta', 18)}</button>`;
  abrirDialogo('Ajustes da casa', '', `<div class="dz-lista">${l('dois-casa', 'Nome e tipo', TIPOS[tipo].nome)}${so ? '' : l('dois-divisao', 'Como dividir', div.igual ? 'Igual' : P.map(p => `${Math.round(div.de[p.id] * 100)}%`).join(' e '))}${so ? '' : l('dois-avisos', `Avisos no ${canalBot()}`, !estadoBot().ligado ? 'Falta ligar' : K.avisosDaCasa().length ? K.avisosDaCasa().length === 4 ? 'Todos' : `${K.avisosDaCasa().length} de 4` : 'Nenhum')}${l('dois-cats', 'O que você mostra', cats.length ? plural(cats.length, 'categoria', 'categorias') : 'Nenhuma categoria')}${P.length >= K.MAX_PESSOAS ? '' : l('dois-convidar', so ? 'Mandar o convite' : 'Convidar mais alguém', plural(P.length, 'pessoa', 'pessoas'))}</div>
    <div class="dlg-rodape"><button type="button" class="btn btn-ghost" data-acao="dois-sair">Sair do Tino a dois</button></div>`);
}
/* onde o bot está: o que a pessoa ligou ou, antes disso, o que existe hoje */
let CANAL = 'WhatsApp'; nuvem().then(n => { if (n) CANAL = canal(n); });
const canalBot = () => estadoBot().ligado && estadoBot().canal || CANAL;
function abrirAvisos() {
  const c = canalBot();
  if (!estadoBot().ligado) return abrirDialogo(`Avisos no ${c}`, 'Um recado novo, algo na lista, uma conta paga: o Tino te avisa na conversa.', `<p>Para receber, ligue o Tino no ${c}. Cada pessoa da casa liga no aparelho dela.</p><div class="dlg-rodape"><button type="button" class="btn btn-primario" data-acao="dois-ligar-bot">Ligar no ${c}</button></div>`);
  const q = K.avisosDaCasa();
  abrirDialogo(`Avisos no ${c}`, 'O que você quer saber quando a outra pessoa fizer.', `<form data-form="dois-avisos" novalidate><div class="dz-avisos">${Object.entries(K.AVISOS_CASA).map(([id, t]) => `<label class="caixa-check"><input type="checkbox" name="dois-av" value="${id}"${q.includes(id) ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>
    <p class="muted pequeno">${ic('cadeado', 14)} O aviso diz só quem fez e o tipo. O texto do recado, os itens e os valores ficam no Tino. Das 22h às 9h ele espera.</p>${pe('Salvar')}`);
}
/* o cartão em Dividir com amigos */
export function cartaoDois() {
  const v = S.D.dois && ver(), meu = v && minha(v.c.passa), m = v && v.metas.find(q => q.falta);
  const x = !v ? 'Para casal e família: juntem para o mesmo sonho' : v.so ? 'Falta mandar o convite' : meu ? (meu.de === eu() ? `Você passa ${fmt0(meu.valor)} para ${nomeDe(v.doc, meu.para)}` : `${cap(nomeDe(v.doc, meu.de))} te passa ${fmt0(meu.valor)}`) : m ? `${esc(m.nome)}: faltam ${fmt0(m.falta)}` : `${fmt0(v.c.total)} em ${nomeMes(v.mes)}`;
  return `<button type="button" class="dz-cartao" data-ir="dois"><span class="dz-mini" aria-hidden="true">${tinoParado(m ? m.f : .4)}</span><span class="dz-cartao-t"><strong>${v ? esc(v.doc.casa.casa?.nome || 'Tino a dois') + (temNovidade() ? PONTO : '') : 'Tino a dois'}</strong><small${v ? ' class="m"' : ''}>${x}</small></span>${ic('seta', 20)}</button>`;
}
/* a caixinha na janela de editar um gasto */
export const caixaDois = l => S.D.dois ? `<label class="caixa-check"><input type="checkbox" id="l-dois"${K.compartilhado(S.D, l) ? ' checked' : ''}><span>Gasto da casa (aparece no Tino a dois)</span></label>` : '';

/* ---------- criar e convidar ---------- */
const campoNome = () => campo({ id: 'dois-nome', rotulo: 'Seu nome na casa', valor: primeiroNome(), ph: 'como te chamam', attrs: 'maxlength="20"' });
function abrirCriar() {
  if (S.D.dois) return app.irPara('dois');
  abrirDialogo('Tino a dois', 'Depois o Tino te dá o convite para mandar.', `<form data-form="dois-criar" novalidate>${escolhaTipo(VER, 'dois-tipo')}${campoNome()}${campo({ id: 'dois-casa', rotulo: 'Como vocês se chamam', valor: TIPOS[VER].casa, attrs: 'maxlength="30"' })}${caixasCats(sugeridas())}${pe('Criar')}`);
}
const casaDe = x => { const c = K.estadoDois().doc.casa.casa || {}; return { nome: c.nome || 'Nossa casa', ...(c.tipo ? { tipo: c.tipo } : {}), ...(c.pct ? { pct: c.pct } : {}), ...(c.limite ? { limite: c.limite } : {}), ...x }; };
const tipoMarcado = f => f.querySelector('[name=dois-tipo]:checked')?.value || 'casal';
/* trocou o tipo: o nome sugerido acompanha, se a pessoa ainda não escreveu o dela */
document.addEventListener('change', ev => { if (ev.target.name !== 'dois-tipo') return; const n = $('#dois-casa'); if (n && [...Object.values(TIPOS).map(t => t.casa), 'Nossa casa'].includes(n.value.trim())) n.value = TIPOS[ev.target.value].casa; });
function abrirCasa() {
  const doc = K.estadoDois().doc;
  abrirDialogo('Do jeito de vocês', 'Muda para todo mundo da casa.', `<form data-form="dois-casa" novalidate>${escolhaTipo(K.tipoDaCasa(doc), 'dois-tipo')}${campo({ id: 'dois-casa', rotulo: 'Como vocês se chamam', valor: casaDe({}).nome, attrs: 'maxlength="30"' })}${pe('Salvar')}`);
}
function abrirConvidar() {
  const link = K.linkDois(location.origin + location.pathname, S.D.dois.codigo), t = `${TIPOS[K.tipoDaCasa(K.estadoDois().doc)].convite} ${link}`;
  abrirDialogo('Mandar o convite', 'Mande só para quem é da casa: quem tem o link entra e vê os gastos de vocês.', `<div class="dz-cartao dz-bilhete"><span class="dz-mini">${tinoParado(.4)}</span><p><small>Convite para</small><strong>${esc(casaDe({}).nome)}</strong><span>de ${esc(K.estadoDois().doc.pessoas[eu()]?.nome || 'alguém especial')}</span></p></div><div class="dsf-convite"><p class="dsf-link m" id="dois-link">${esc(link)}</p><div class="dsf-conv-ac"><a class="btn btn-primario" href="https://wa.me/?text=${encodeURIComponent(t)}" target="_blank" rel="noopener">${ic('conversa', 18)}Mandar no WhatsApp</a><button type="button" class="btn" data-acao="dois-copiar">${ic('copiar', 18)}Copiar link</button></div></div>`);
}
/* trava o botão enquanto fala com a nuvem e mostra o erro no campo */
async function comEspera(f, id, fn) { const b = f.querySelector('[type=submit]'); b.disabled = true; try { await fn(); } catch (e) { if (b.isConnected) { b.disabled = false; mostrarErros(f, { [id]: e.message }); } else toast(e.message, 'erro'); } }

/* ---------- entrar pelo link ---------- */
let VISTO = null;
export function guardarConviteDoisDoEndereco() {
  if (ABAS_DOIS.includes(location.hash.slice(6))) return;   // é uma aba, não um convite
  const c = /^#dois\/./.test(location.hash) && K.codigoDoConvite(location.hash); if (!/^#dois\/./.test(location.hash)) return;
  if (c) try { localStorage.setItem(CONVITE, c); } catch { /* segue */ }
  history.replaceState(null, '', location.pathname + location.search + '#dois');
}
export function talvezConviteDois() {
  let c = null; try { c = localStorage.getItem(CONVITE); } catch { return; }
  if (!c || !S.D.pronto || document.querySelector('dialog[open]')) return;
  try { localStorage.removeItem(CONVITE); } catch { /* segue */ }
  if (S.D.exemplo) return toast('Saia do exemplo e comece com os seus dados para entrar no Tino a dois.');
  if (S.D.dois) { app.irPara('dois'); return S.D.dois.codigo === c ? undefined : toast('Você já está numa casa. Saia dela para entrar em outra.'); }
  olhar(c).catch(e => toast(e.message, 'erro'));
}
async function olhar(t) {
  VISTO = await K.verConvite(t); if (VISTO.pessoas.length >= K.MAX_PESSOAS) throw new Error('Essa casa já está cheia.');
  abrirDialogo(`Entrar em ${esc(VISTO.casa)}`, `Com ${esc(VISTO.pessoas.map(p => p.nome).join(', ')) || 'quem te convidou'}. Só aparece o que você marcar, de hoje em diante.`, `<form data-form="dois-entrar" novalidate>${campoNome()}${caixasCats(sugeridas())}${pe('Entrar')}`);
}

/* ---------- outras janelas ---------- */
function abrirDivisao() {
  const doc = K.estadoDois().doc, P = K.vivos(doc, 'pessoas'), de = K.partes(doc).de;
  abrirDialogo('Como dividir', 'Igual, ou quem ganha mais paga mais. Vale para todos os meses que ainda não foram acertados.', `<form data-form="dois-divisao" novalidate><div class="campos c2">${P.map(p => campo({ id: `dp-${p.id}`, rotulo: `${esc(p.nome)}${p.id === eu() ? ' (você)' : ''}`, tipo: 'numero', suf: '%', valor: String(Math.round(de[p.id] * 100)) })).join('')}</div>${pe('Salvar', '<button type="button" class="btn" data-acao="dois-igual">Dividir igual</button>')}`);
}
function abrirMeta(id, sugere = '') {
  const m = id && K.metasDaCasa(K.estadoDois().doc).find(x => x.id === id);
  abrirDialogo(m ? 'Editar o sonho' : 'O próximo sonho', '', `<form data-form="dois-meta" data-id="${m ? m.id : ''}" novalidate><div class="campos c2">${campo({ id: 'dm-nome', rotulo: 'Para quê', valor: m?.nome || sugere, ph: 'Ex.: viagem de julho', attrs: 'maxlength="40"' })}${campo({ id: 'dm-alvo', rotulo: 'Quanto custa', tipo: 'dinheiro', valor: m ? valorInput(m.alvo) : '', ph: '0', attrs: sugere ? 'data-foco' : '' })}${campo({ id: 'dm-ate', rotulo: 'Para quando (se tiver data)', tipo: 'date', valor: m?.ate || '', attrs: `min="${hojeISO()}"`, classe: 'inteiro', dica: 'o Tino diz quanto guardar por mês' })}</div>
    ${m?.deps.length ? `<details class="mais"><summary>Ver o que foi guardado</summary><ul class="racha-pagos">${m.deps.slice(0, 50).map(d => `<li><span>${dm(d.data)}, ${nomeDe(K.estadoDois().doc, d.p)}</span><span class="m">${fmt(d.valor)}</span>${d.p === eu() ? `<button type="button" class="link" data-acao="dois-dep-apagar" data-id="${d.id}">Apagar</button>` : ''}</li>`).join('')}</ul></details>` : ''}
    ${pe('Salvar', m ? `<button type="button" class="btn btn-perigo" data-acao="dois-meta-apagar" data-id="${m.id}">${ic('lixo', 18)}Apagar</button>` : '')}`);
}
function abrirGuardei(id) {
  const m = K.metasDaCasa(K.estadoDois().doc).find(x => x.id === id); if (!m) return;
  abrirDialogo(`Guardei para ${esc(m.nome)}`, `Faltam ${fmt0(m.falta)}. Aqui vocês só anotam: o dinheiro fica onde vocês combinarem.`, `<form data-form="dois-guardei" data-id="${m.id}" novalidate>${campo({ id: 'dg-valor', rotulo: 'Quanto você guardou', tipo: 'dinheiro', ph: '0' })}${pe('Anotar')}`);
}
function abrirEscolher() {
  const mes = mesDe(hojeISO()), L = S.D.lancamentos.filter(l => mesDe(l.data) === mes && l.valor > 0).reverse().slice(0, 150);
  if (!L.length) return toast('Você ainda não anotou gastos este mês.');
  abrirDialogo('Quais são da casa?', `Seus gastos de ${nomeMes(mes)}. Só os marcados aparecem para vocês.`, `<form data-form="dois-escolher" novalidate><div class="dois-esc">${L.map(l => `<label class="caixa-check"><input type="checkbox" name="dois-g" value="${l.id}"${K.compartilhado(S.D, l) ? ' checked' : ''}><span><strong>${esc(l.desc || 'Gasto')}</strong><small>${dm(l.data)}</small></span><span class="m">${fmt(l.valor)}</span></label>`).join('')}</div>${pe('Salvar')}`);
}
/* muda algo da casa, fecha a janela e oferece desfazer */
function casa(msg, L) { const volta = K.mexer(L); fecharDialogo(); app.redesenhar(); toast(msg, 'ok', { rotulo: 'Desfazer', fn: () => { volta(); app.redesenhar(); toast('Pronto, voltou como estava.'); } }); }

const porNaLista = nome => K.mexer([['lista', novoId(), { nome, p: eu() }]]), carrinho = () => K.listaDaCasa(K.estadoDois().doc).feito.map(x => ['lista', x.id, null]);
/* muda a casa e os meus gastos juntos, com um desfazer só para os dois */
function casaEGasto(msg, L, g, tipo) {
  const antes = S.D.lancamentos, volta = K.mexer(L, tipo); if (g) gastoDaCasa(...g); salvar(); fecharDialogo(); app.redesenhar();
  toast(msg, 'ok', { rotulo: 'Desfazer', fn: () => { volta(); if (g) S.D.lancamentos = S.D.lancamentos === antes ? antes : [...S.D.lancamentos.filter(l => l.id !== g[0])]; salvar(); app.redesenhar(); toast('Pronto, voltou como estava.'); } });
}

export const ACOES = {
  'dois-criar': abrirCriar, 'dois-convidar': abrirConvidar, 'dois-divisao': abrirDivisao, 'dois-escolher': abrirEscolher,
  'dois-tenho': () => abrirDialogo('Recebi um convite', 'Cole o link que te mandaram.', `<form data-form="dois-tenho" novalidate>${campo({ id: 'dois-cod', rotulo: 'Link do convite', attrs: 'maxlength="300" spellcheck="false"' })}${pe('Continuar')}`),
  'dois-copiar': () => { const l = K.linkDois(location.origin + location.pathname, S.D.dois.codigo); navigator.clipboard?.writeText(l).then(() => toast('Link copiado.', 'ok'), () => toast('Não consegui copiar. Segure o dedo no link para copiar.', 'erro')); },
  'dois-ver': b => { VER = b.dataset.tipo; app.redesenhar(); document.querySelector(`[data-acao=dois-ver][data-tipo=${VER}]`)?.focus({ preventScroll: true }); }, 'dois-casa': abrirCasa, 'dois-ideia': b => abrirMeta(null, b.dataset.nome),
  'dois-postar': b => { const m = K.metasDaCasa(K.estadoDois().doc).find(q => q.id === b.dataset.id); if (m) return story({ arquivo: 'tino-nosso-sonho.png', fita: m.falta ? 'A gente tá juntando pra' : 'A gente conseguiu!', titulo: m.nome, grande: `${Math.floor(m.f * 100)}%`, unidade: m.falta ? 'já está guardado' : 'Sonho completo', nivel: m.f, feliz: !m.falta }); },
  'dois-avisos': abrirAvisos, 'dois-ligar-bot': () => { fecharDialogo(); app.irPara('auto'); },
  'dois-ajustes': abrirAjustes, 'dois-recado': abrirRecado, 'dois-limite': abrirLimite, 'dois-fixa': b => abrirFixa(b.dataset.id), 'dois-fixa-paguei': b => abrirPaguei(b.dataset.id), 'dois-compra': abrirCompra,
  'dois-recado-tirar': () => casa('Recado tirado.', [['recados', eu(), null]]),
  'dois-limite-tirar': () => casa('Combinado tirado.', [['casa', 'casa', (({ limite, ...r }) => r)(casaDe({}))]]),
  'dois-fixa-apagar': b => casa('Conta apagada.', [['fixas', b.dataset.id, null]]),
  'dois-fixa-desfaz': b => { const id = `${mesDe(hojeISO())}.${b.dataset.id}`; S.D.lancamentos = S.D.lancamentos.filter(l => l.id !== `fx.${id}`); K.mexer([['pagos', id, null]]); salvar(); app.redesenhar(); toast('Voltou para as que faltam.'); },
  /* marcar e desmarcar é um toque só, sem aviso */
  'dois-item': b => { const x = K.vivos(K.estadoDois().doc, 'lista').find(q => q.id === b.dataset.id); if (!x) return; K.mexer([['lista', x.id, { nome: x.nome, p: x.p, ...(x.ok ? {} : { ok: hojeISO(), por: eu() }) }]]); app.redesenhar(); if (!x.ok) soltarMoeda(5); },
  'dois-item-tirar': b => casa('Saiu da lista.', [['lista', b.dataset.id, null]]),
  'dois-ideia-item': b => { porNaLista(b.dataset.nome); app.redesenhar(); },
  'dois-lista-limpar': () => casa('Carrinho limpo.', carrinho()),
  'dois-meta': b => abrirMeta(b.dataset.id), 'dois-guardei': b => abrirGuardei(b.dataset.id),
  'dois-meta-apagar': b => casa('Sonho apagado.', [['metas', b.dataset.id, null]]),
  'dois-dep-apagar': b => casa('Anotação apagada.', [['dep', b.dataset.id, null]]),
  'dois-igual': () => casa('Dividido igual.', [['casa', 'casa', (({ pct, ...r }) => r)(casaDe({}))]]),
  /* o valor guardado é o total já acertado no mês: se os dois tocarem ao mesmo tempo, não conta duas vezes */
  'dois-acertar': b => { const { mes, de, para, valor } = b.dataset, id = `${mes}.${de}.${para}`, a = K.estadoDois().doc.acertos[id]; casa('Acerto anotado.', [['acertos', id, { mes, de, para, valor: Math.round(((a && !a.x ? a.valor : 0) + +valor) * 100) / 100 }]]); },
  'dois-desacertar': b => casa('Acerto desmarcado.', [['acertos', b.dataset.id, null]]),
  'dois-cats': () => abrirDialogo('O que você mostra', 'Vale para os gastos a partir do dia em que você entrou.', `<form data-form="dois-cats" novalidate>${caixasCats(S.D.dois.cats)}${pe('Salvar')}`),
  'dois-sair': () => abrirDialogo('Sair do Tino a dois?', '', `<p>Os seus gastos somem da casa e continuam só no seu Tino. O que foi guardado nos objetivos continua lá para quem ficar.</p><div class="dlg-rodape"><button type="button" class="btn" data-acao="fechar-dialogo" data-foco>Ficar</button><button type="button" class="btn btn-perigo" data-acao="dois-sair-ja">Sair</button></div>`),
  'dois-sair-ja': async b => { b.disabled = true; try { await K.sairDaCasa(); fecharDialogo(); app.redesenhar(); toast('Você saiu. Seus gastos continuam aqui.', 'ok'); } catch (e) { b.disabled = false; toast(e.message, 'erro'); } },
};
export const ENVIOS = {
  'dois-avisos': f => { K.escolherAvisos($$('[name=dois-av]:checked', f).map(x => x.value)); fecharDialogo(); toast('Salvo.', 'ok'); },
  'dois-recado': f => { const t = $('#dr-txt').value.trim(); if (mostrarErros(f, { 'dr-txt': t ? '' : 'Escreva alguma coisa.' })) return; casa('Recado deixado.', [['recados', eu(), { txt: t, data: hojeISO() }]]); },
  'dois-limite': f => { const v = parseValor($('#dk-valor').value); if (mostrarErros(f, { 'dk-valor': v > 0 && v <= 1e8 ? '' : 'Coloque um valor.' })) return; casa('Combinado!', [['casa', 'casa', casaDe({ limite: v })]]); },
  'dois-fixa': f => { const n = $('#dx-nome').value.trim(), v = parseValor($('#dx-valor').value), d = parseValor($('#dx-dia').value), q = $('#dx-quem').value; if (mostrarErros(f, { 'dx-nome': n ? '' : 'Dê um nome à conta.', 'dx-valor': v > 0 && v <= 1e8 ? '' : 'Coloque um valor.', 'dx-dia': Number.isInteger(d) && d >= 1 && d <= 31 ? '' : 'De 1 a 31.' })) return; casa('Conta salva.', [['fixas', f.dataset.id || novoId(), { nome: n, valor: v, dia: d, ...(q ? { quem: q } : {}) }]]); },
  'dois-fixa-paguei': f => { const v = parseValor($('#dy-valor').value), x = K.vivos(K.estadoDois().doc, 'fixas').find(q => q.id === f.dataset.id); if (!x || mostrarErros(f, { 'dy-valor': v > 0 && v <= 1e8 ? '' : 'Coloque um valor.' })) return; const mes = mesDe(hojeISO()), id = `${mes}.${x.id}`; casaEGasto(`${x.nome}: paga.`, [['pagos', id, { fixa: x.id, mes, p: eu() }]], $('#dy-anotar').checked ? [`fx.${id}`, v, catCasa('contas', 'moradia'), x.nome] : null); },
  'dois-item': f => { const n = $('#dl-nome').value.trim(); if (!n) return $('#dl-nome').focus(); n.split(',').map(x => x.trim().slice(0, 60)).filter(Boolean).slice(0, 20).forEach(porNaLista); app.redesenhar(); $('#dl-nome')?.focus({ preventScroll: true }); },
  'dois-compra': f => { const v = parseValor($('#dq-valor').value); if (mostrarErros(f, { 'dq-valor': v > 0 && v <= 1e8 ? '' : 'Coloque um valor.' })) return; casaEGasto(`Compra de ${fmt(v)} anotada.`, carrinho(), [novoId(), v, catCasa('comida', 'mercado', 'casa'), 'Compras da casa'], 'compra'); },
  'dois-criar': f => { const n = $('#dois-nome').value.trim(), c = $('#dois-casa').value.trim(); if (mostrarErros(f, { 'dois-nome': n ? '' : 'Escreva o seu nome.', 'dois-casa': c ? '' : 'Dê um nome à casa.' })) return; return comEspera(f, 'dois-nome', async () => { await K.criarCasa(n, c, lerCats(f), tipoMarcado(f)); app.redesenhar(); abrirConvidar(); }); },
  'dois-casa': f => { const n = $('#dois-casa').value.trim(); if (mostrarErros(f, { 'dois-casa': n ? '' : 'Escrevam um nome.' })) return; casa('Pronto, ficou com a cara de vocês.', [['casa', 'casa', casaDe({ nome: n, tipo: tipoMarcado(f) })]]); },
  'dois-tenho': f => comEspera(f, 'dois-cod', () => olhar($('#dois-cod').value)),
  'dois-entrar': f => { const n = $('#dois-nome').value.trim(); if (mostrarErros(f, { 'dois-nome': n ? '' : 'Escreva o seu nome.' })) return; return comEspera(f, 'dois-nome', async () => { await K.entrarCasa(VISTO, n, lerCats(f)); VISTO = null; fecharDialogo(); app.irPara('dois'); toast('Pronto, vocês estão juntos no Tino.', 'ok'); }); },
  'dois-cats': f => mudou('Salvo.', () => { S.D.dois.cats = lerCats(f); }),
  'dois-divisao': f => {
    const doc = K.estadoDois().doc, P = K.vivos(doc, 'pessoas'), pct = {}, e = {}; P.forEach(p => { const v = parseValor($(`#dp-${CSS.escape(p.id)}`).value); if (v == null || v < 0 || v > 100 || !Number.isInteger(v)) e[`dp-${p.id}`] = 'De 0 a 100, sem vírgula.'; pct[p.id] = v; });
    const t = Object.values(pct).reduce((a, b) => a + (b || 0), 0); if (!Object.keys(e).length && t !== 100) e[`dp-${P.at(-1).id}`] = `Precisa somar 100%. Agora dá ${t}%.`;
    if (!mostrarErros(f, e)) casa('Divisão salva.', [['casa', 'casa', casaDe({ pct })]]);
  },
  'dois-meta': f => { const n = $('#dm-nome').value.trim(), v = parseValor($('#dm-alvo').value); if (mostrarErros(f, { 'dm-nome': n ? '' : 'Diga para que é.', 'dm-alvo': v > 0 && v <= 1e8 ? '' : 'Coloque um valor.' })) return; const ate = $('#dm-ate').value; casa('Sonho salvo.', [['metas', f.dataset.id || novoId(), { nome: n, alvo: v, ...(/^\d{4}-\d\d-\d\d$/.test(ate) ? { ate } : {}) }]]); },
  'dois-guardei': f => { const v = parseValor($('#dg-valor').value); if (mostrarErros(f, { 'dg-valor': v > 0 && v <= 1e8 ? '' : 'Coloque um valor.' })) return; const m = K.metasDaCasa(K.estadoDois().doc).find(x => x.id === f.dataset.id), encheu = m && m.falta > 0 && v >= m.falta - .005; casa(encheu ? `Vocês conseguiram: ${m.nome}!` : `${fmt(v)} mais perto.`, [['dep', novoId(), { meta: f.dataset.id, p: eu(), valor: v, data: hojeISO() }]]); if (noDois()) { if (encheu) festa(); else { soltarMoeda(v); maisUm(v); } } },
  /* só marca à mão o que a pessoa mudou: o resto segue a categoria */
  'dois-escolher': f => mudou('Salvo.', () => { $$('[name=dois-g]', f).forEach(x => { const l = S.D.lancamentos.find(q => q.id === x.value); if (l && x.checked !== K.compartilhado(S.D, l)) l.dois = x.checked; }); }),
};
