/* A aba Guardar e os Desejos (o que a pessoa está juntando para comprar).
   Guardar leva às telas que já existiam. A aba Mais fica em descobrir.js. O racha e o resto do dinheiro com amigos ficam em amigos.js. */
import { $, ic, esc, campo, seletor, mostrarErros, parseValor, valorInput, fmt, fmt0, fmtData, plural, novoId, toast } from '../util.js';
import { S, ICONES_DESEJO, CORES_DESEJO } from '../estado.js';
import { hojeISO, diasEntre } from '../calculos.js';
import { topo, abas, vazio, abrirDialogo, mudou, minhaCarteira } from '../nucleo.js';
import { planoVivo, classeReserva, usouReserva } from '../guia.js';
import { esteMes, mesNoVermelho } from './plano.js';
import { situacaoMetas } from '../dia.js';
import { CARTOES, depoisPainel } from './painel.js';
import { primeiraCompra } from './onde.js';
import { linhaPlano } from './montar.js';
import { tinoVivo } from '../tino.js';

const M = v => `<span class="m">${fmt0(v)}</span>`;
const pe = (t, antes = '') => `<div class="dlg-rodape">${antes}<button type="submit" class="btn btn-primario">${ic('ok', 18)}${t}</button></div></form>`;
const barra = (f, rot) => `<div class="barra" role="img" aria-label="${rot}"><i style="width:${Math.round(Math.min(1, Math.max(0, f)) * 100)}%"></i></div>`;
const atalho = (ir, icone, t, x, extra = '') => `<li><button type="button" class="atalho" ${ir}><span class="atalho-ic">${ic(icone, 22)}</span><span class="atalho-txt"><strong>${t}</strong><small>${x}</small></span>${extra}${ic('seta', 18)}</button></li>`;

/* o que a pessoa tem e o tamanho da reserva, para as metas do ano */
export function tenho(C = minhaCarteira()) {
  const D = S.D, r = D.guia?.reserva || classeReserva()?.id, p = D.guia ? planoVivo(C) : null;
  return { reserva: r ? C.classes[r] || 0 : 0, alvoReserva: p?.alvo || null, total: C.total || 0, p };
}

/* ---------- Guardar: o dinheiro que já tem, e o que quer alcançar ---------- */
const ABAS = [['guardar', 'Meu dinheiro'], ['guardar/desejos', 'Desejos e metas']];
export function vGuardar(aba = null) {
  const des = aba === 'desejos' || aba === 'planos';
  return `${topo('Guardar', des ? 'O que você quer alcançar' : 'O que você já tem', des ? `<button type="button" class="btn" data-acao="desejo-novo">${ic('mais', 18)}Novo desejo</button>` : '')}${abas(ABAS, des ? 'guardar/desejos' : 'guardar', 'Guardar')}<div class="guardar-tela entrar">${des ? abaDesejos() : abaResumo()}</div>`;
}
function abaResumo() {
  const D = S.D, C = minhaCarteira(), T = tenho(C), p = T.p;
  const fr = T.alvoReserva ? T.reserva / T.alvoReserva : 0, pc = Math.floor(Math.min(1, fr) * 100);
  const heroi = `<section class="card heroi-area guardar-heroi c-reserva" aria-labelledby="hTenho"><div class="gh-txt"><h2 class="rotulo" id="hTenho">Guardado até hoje</h2><p class="valor-heroi" style="--n:${fmt0(T.total).length}"><span class="m">${fmt0(T.total)}</span></p>
    ${T.alvoReserva ? `<div class="reserva-linha"><div class="rl-cab"><span>${ic('escudo', 18)}Reserva pra emergência</span><strong>${pc}%</strong></div>${barra(fr, `Reserva: ${pc}% de ${fmt0(T.alvoReserva)}`)}<small class="muted">${fr >= 1 ? 'Completa. Agora o dinheiro vai para o longo prazo.' : `${M(T.reserva)} de ${M(T.alvoReserva)}`}</small></div>` : `<p class="muted">Monte o plano e o Tino mostra quanto guardar e em que ordem.</p>`}
    <div class="heroi-acoes"><button type="button" class="btn btn-claro btn-largo vv-moeda" data-ir="aporte">${ic('moeda', 20)}Guardei dinheiro</button></div></div>${tinoVivo(T.alvoReserva ? Math.max(.12, Math.min(1, fr)) : T.total > 0 ? .5 : .05, fr >= 1)}</section>`;
  const mes = p && !mesNoVermelho(p) ? `<section class="card c-passo" aria-labelledby="hEsteMes"><h2 id="hEsteMes">Este mês</h2>${usouReserva() && p.atual !== 'longo' ? '<p class="apoio">Você usou a reserva, e é para isso que ela existe. O plano já foi refeito para completar de novo.</p>' : ''}${esteMes(p)}</section>` : '';
  const L = D.desejos.filter(d => !d.comprado).sort((a, b) => b.guardado / b.alvo - a.guardado / a.alvo).slice(0, 3), irD = t => `<button type="button" class="link" data-ir="guardar" data-arg="desejos">${t} ${ic('seta', 16)}</button>`;
  const cDes = `<section class="card c-perto" aria-labelledby="hPerto"><div class="card-cab"><h2 id="hPerto">Desejos</h2>${irD(L.length ? 'Ver todos' : 'Criar')}</div>${L.length ? `<ul class="perto">${L.map(d => { const f = Math.min(1, d.guardado / d.alvo), pc = Math.floor(f * 100); return `<li><button type="button" class="cor-${d.cor}" data-acao="desejo-ver" data-id="${d.id}"><span class="atalho-ic">${ic(d.ic, 24)}</span><span class="perto-t"><span><strong>${esc(d.nome)}</strong><b class="m">${pc}%</b></span><span class="trilho" aria-hidden="true"><i style="width:${pc}%"></i></span><small>${f >= 1 ? 'Já dá para comprar!' : `faltam ${M(d.alvo - d.guardado)}`}</small></span></button></li>`; }).join('')}</ul>` : '<p class="muted">Um tênis, um fone, uma viagem. Veja quanto falta.</p>'}</section>`;
  const pc1 = primeiraCompra(), cComeco = pc1 && !D.exemplo && diasEntre(pc1, hojeISO()) <= 30 ? `<section class="card cartao-lilas c-comeco" aria-labelledby="hCom"><span class="vazio-ic">${ic('bandeira', 24)}</span><div><h2 id="hCom">Você começou a investir</h2><p class="muted">O passo mais difícil já foi. Quer contar pros amigos?</p></div><button type="button" class="btn btn-fantasma" data-acao="postar-comeco">${ic('compartilhar', 18)}Postar</button></section>` : '';
  return `${heroi}${cComeco}<div class="g-par">${mes}${cDes}</div>${evolucaoDoDinheiro(C)}`;
}
function abaDesejos() {
  const D = S.D, T = tenho(), ano = situacaoMetas(D, T).slice(0, 4);
  const cAno = ano.length ? `<section class="card" aria-labelledby="hAno"><div class="card-cab"><h2 id="hAno">Metas de ${D.metasAno.ano}</h2><button type="button" class="link" data-ir="metasano">Ver ${ic('seta', 16)}</button></div><ul class="metas-mini">${ano.map(m => `<li class="mm-${m.estado}"><span>${esc(m.nome)}</span><strong>${m.curto}</strong></li>`).join('')}</ul></section>` : '';
  const desejos = D.desejos.filter(d => !d.comprado), comprados = D.desejos.filter(d => d.comprado);
  return `<button type="button" class="mp-abrir" data-acao="montar"><span class="atalho-ic">${ic('raio', 22)}</span><span><strong>Monta um plano pra mim</strong><small>Diga o que você quer e o Tino faz a conta</small></span>${ic('seta', 18)}</button>
    ${desejos.length ? `<ul class="desejos">${desejos.map(itemDesejo).join('')}</ul>` : `<section class="card">${vazio('coracao', 'Juntando para alguma coisa?', 'Um tênis, um fone, uma viagem. Coloque aqui e veja quanto falta.', '')}</section>`}
    ${comprados.length ? `<details class="mais"><summary>Já comprados (${comprados.length})</summary><ul class="desejos">${comprados.map(itemDesejo).join('')}</ul></details>` : ''}${cAno}
    <h2 class="g-tit">Outros jeitos de guardar</h2>${caminhos(T, ano)}`;
}
/* os gráficos: como cresceu, onde está e as conquistas */
function evolucaoDoDinheiro(C) {
  const D = S.D;
  const temMov = D.movimentos.length > 0;
  const cEvo = temMov ? `<section class="card c-evo" aria-labelledby="hEvo"><div class="card-cab"><h2 id="hEvo">Como o seu dinheiro cresceu</h2><button type="button" class="link" data-ir="movimentos">Movimentações ${ic('seta', 16)}</button></div>
    <div class="graf" id="grafEvo"></div><div class="legenda"><span><i style="border-color:var(--accent)"></i>${D.plano.aporteMensal > 0 ? 'Real' : 'Quanto vale'}</span><span><i class="trac" style="border-color:var(--plano)"></i>${D.plano.aporteMensal > 0 ? `Plano: ${fmt0(D.plano.aporteMensal)} por mês` : 'Quanto você colocou'}</span></div></section>` : '';
  const cDiv = C.total > 0 ? `<section class="card c-divisao" aria-labelledby="h-divisao">${CARTOES.divisao.html(C)}</section>` : '';
  const cConq = `<section class="card c-conquistas" aria-labelledby="h-conquistas">${CARTOES.conquistas.html(C)}</section>`;
  return `${cEvo || cDiv ? `<div class="g-par g-par-evo">${cEvo}${cDiv}</div>` : ''}${cConq}`;
}
function caminhos(T, ano) {
  const D = S.D, p = T.p, ativos = D.desafios.filter(d => !d.fim);
  return `<ul class="atalhos atalhos-grade">
    ${atalho('data-ir="plano"', 'bandeira', 'Meu plano', p ? `${fmt0(p.valor)} por mês, em etapas` : 'Monte em 5 perguntas')}
    ${atalho('data-ir="onde"', 'escudo', 'Onde guardar', 'Seguro, médio ou arriscado')}
    ${atalho('data-ir="desafios"', 'raio', 'Desafios de guardar', ativos.length ? `${plural(ativos.length, 'desafio', 'desafios')} em andamento` : '52 semanas, troco do dia...')}
    ${atalho('data-ir="metas"', 'plano', 'Objetivos grandes', 'Casa, carro, faculdade')}
    ${ano.length ? '' : atalho('data-ir="metasano"', 'fogo', 'Metas do ano', 'As prontas ou as suas')}
    ${atalho('data-ir="carteira"', 'carteira', 'Onde está o dinheiro', 'Tudo o que você guardou')}
    ${D.guia?.divida !== 'nao' || D.dividas.length ? atalho('data-ir="dividas"', 'recibo', 'Dívidas', 'A ordem para pagar') : ''}</ul>`;
}
export function depoisGuardar(animar) { depoisPainel(animar); }
const NOMES_COR = { roxo: 'Roxo', coral: 'Coral', menta: 'Verde', azul: 'Azul', ambar: 'Amarelo', rosa: 'Rosa' };
function itemDesejo(d) {
  const f = Math.min(1, d.guardado / d.alvo), falta = Math.max(0, d.alvo - d.guardado), pronto = falta < .01, pc = Math.floor(f * 100);
  const anel = `<svg class="des-anel" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28" class="anel-fundo"/><circle cx="32" cy="32" r="28" class="anel-cheio" pathLength="100" stroke-dasharray="${d.comprado ? 100 : pc} 100"/></svg>`;
  return `<li class="desejo cor-${d.cor}${d.comprado ? ' feito' : ''}"><div class="des-cab"><span class="des-icone" role="img" aria-label="${d.comprado ? 'comprado' : `${pc}% juntado`}">${anel}<span class="des-ic">${ic(d.comprado ? 'ok' : d.ic, 22)}</span></span>
    <button type="button" class="des-nome" data-acao="${d.comprado ? 'desejo-editar' : 'desejo-ver'}" data-id="${d.id}" aria-label="Abrir: ${esc(d.nome)}"><strong>${esc(d.nome)}</strong><small>${d.comprado ? `comprado em ${fmtData(d.comprado)}` : pronto ? 'Já dá para comprar!' : `faltam ${M(falta)}`}</small></button>${ic('seta', 18)}</div>
    <p class="des-v"><span class="m">${fmt0(d.guardado)}</span> <small>de ${M(d.alvo)}</small></p>${linhaPlano(d)}
    ${d.comprado ? '' : pronto ? `<button type="button" class="btn btn-primario" data-acao="desejo-comprei" data-id="${d.id}">${ic('ok', 18)}Comprei</button>` : `<button type="button" class="btn" data-acao="desejo-por" data-id="${d.id}">${ic('mais', 18)}Separei dinheiro</button>`}</li>`;
}
/* tocar no desejo: tudo o que dá para fazer com ele */
export function verDesejo(id) {
  const d = S.D.desejos.find(x => x.id === id); if (!d) return;
  const falta = Math.max(0, d.alvo - d.guardado), f = d.guardado / d.alvo, a = (acao, icone, t, x) => atalho(`data-acao="${acao}" data-id="${d.id}"`, icone, t, x);
  abrirDialogo(esc(d.nome), falta < .01 ? 'Já dá para comprar!' : `Faltam ${fmt0(falta)} de ${fmt0(d.alvo)}.`, `${barra(f, `${Math.floor(Math.min(1, f) * 100)}% juntado`)}${linhaPlano(d)}<ul class="atalhos des-menu">
    ${falta < .01 ? a('desejo-comprei', 'ok', 'Comprei', 'Vai para os já comprados') : a('desejo-por', 'mais', 'Separei dinheiro', 'Somar um valor') + a('plano-refazer', 'bandeira', d.ate ? 'Mudar o plano' : 'Pôr uma data', 'O Tino diz quanto separar por semana')}
    ${a('postar-desejo', 'compartilhar', 'Postar', 'Uma imagem sem valores')}${a('desejo-editar', 'editar', 'Editar', 'Nome, preço, ícone ou apagar')}</ul>`);
}
export function abrirDesejo(id = null, preco = null) {
  const d = id && S.D.desejos.find(x => x.id === id), icAt = d?.ic || 'coracao', corAt = d?.cor || 'roxo';
  abrirDialogo(d ? 'Editar desejo' : 'Novo desejo', d ? '' : 'O Tino mostra quanto falta. O dinheiro continua onde você guardou.', `<form data-form="desejo" data-id="${d?.id || ''}" novalidate><div class="campos c2">
    ${campo({ id: 'ds-nome', rotulo: 'O que é', valor: d?.nome, ph: 'Ex.: Fone sem fio', attrs: 'maxlength="40"', classe: 'inteiro' })}
    ${campo({ id: 'ds-alvo', rotulo: 'Quanto custa', tipo: 'dinheiro', valor: valorInput(d?.alvo ?? preco), ph: '0' })}
    ${campo({ id: 'ds-tem', rotulo: 'Já separei', tipo: 'dinheiro', valor: valorInput(d?.guardado || null), ph: '0', dica: 'opcional' })}</div>
    <fieldset class="escolha-ic"><legend>Ícone</legend>${ICONES_DESEJO.map(i => `<label><input type="radio" name="ds-ic" value="${i}" ${i === icAt ? 'checked' : ''}><span>${ic(i, 22)}<span class="sr-only">${i}</span></span></label>`).join('')}</fieldset>
    <fieldset class="escolha-cor"><legend>Cor</legend>${CORES_DESEJO.map(c => `<label class="cor-${c}"><input type="radio" name="ds-cor" value="${c}" ${c === corAt ? 'checked' : ''}><span><span class="sr-only">${NOMES_COR[c]}</span></span></label>`).join('')}</fieldset>
    ${pe('Salvar', d ? `<button type="button" class="btn btn-perigo" data-acao="desejo-apagar" data-id="${d.id}">${ic('lixo', 18)}Apagar</button>` : '')}`);
}
function salvarDesejo(f) {
  const D = S.D, d = D.desejos.find(x => x.id === f.dataset.id), nome = $('#ds-nome').value.trim(), alvo = parseValor($('#ds-alvo').value), t = $('#ds-tem').value.trim(), tem = t ? parseValor(t) : 0, e = {};
  if (!nome) e['ds-nome'] = 'Dê um nome.';
  if (!(alvo > 0) || alvo > 1e8) e['ds-alvo'] = 'Quanto custa, mesmo que aproximado.';
  if (!(tem >= 0) || tem > 1e8) e['ds-tem'] = 'Coloque um valor ou deixe vazio.';
  if (mostrarErros(f, e)) return;
  if (!d && D.desejos.length >= 40) return toast('O limite é de 40 desejos.', 'erro');
  const icone = f.querySelector('[name=ds-ic]:checked')?.value || 'coracao', cor = f.querySelector('[name=ds-cor]:checked')?.value || 'roxo';
  mudou(d ? 'Desejo salvo.' : `${nome}: faltam ${fmt0(Math.max(0, alvo - tem))}.`, () => { if (d) Object.assign(d, { nome, alvo, guardado: tem, ic: icone, cor }); else D.desejos.push({ id: novoId(), nome, alvo, guardado: tem, criado: hojeISO(), comprado: null, ic: icone, cor }); }, { ir: ['guardar', 'desejos'] });
}
export function abrirPorNoDesejo(id) {
  const d = S.D.desejos.find(x => x.id === id); if (!d) return;
  abrirDialogo(`Separei para ${esc(d.nome)}`, `Faltam ${fmt0(Math.max(0, d.alvo - d.guardado))}.`, `<form data-form="desejo-por" data-id="${d.id}" novalidate>${campo({ id: 'dp-valor', rotulo: 'Quanto separou agora', tipo: 'dinheiro', ph: '0' })}${pe('Somar')}`);
}
function porNoDesejo(f) {
  const d = S.D.desejos.find(x => x.id === f.dataset.id), v = parseValor($('#dp-valor').value);
  if (mostrarErros(f, !(v > 0) || v > 1e8 ? { 'dp-valor': 'Coloque um valor.' } : {}) || !d) return;
  const novo = Math.round((d.guardado + v) * 100) / 100;
  mudou(novo >= d.alvo ? `${d.nome}: já dá para comprar!` : `${d.nome}: faltam ${fmt0(d.alvo - novo)}.`, () => { d.guardado = novo; if (v > 0) d.ult = hojeISO(); });
}
export const comprei = id => mudou('Parabéns pela compra!', () => { const d = S.D.desejos.find(x => x.id === id); if (d) d.comprado = hojeISO(); });
export const apagarDesejo = id => mudou('Desejo apagado.', () => { S.D.desejos = S.D.desejos.filter(d => d.id !== id); });

export const ENVIOS = { desejo: salvarDesejo, 'desejo-por': porNoDesejo };
