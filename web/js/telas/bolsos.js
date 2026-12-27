/* As abas Guardar e Mais e os Desejos (o que a pessoa está juntando para comprar).
   Guardar e Mais levam às telas que já existiam. O racha e o resto do dinheiro com amigos ficam em amigos.js. */
import { cartaoMais } from './perfil.js';
import { statusCofre } from './backup.js';
import { $, ic, esc, campo, seletor, mostrarErros, parseValor, valorInput, fmt, fmt0, fmtData, plural, novoId, toast } from '../util.js';
import { S, ICONES_DESEJO, CORES_DESEJO } from '../estado.js';
import { hojeISO, diasEntre } from '../calculos.js';
import { topo, vazio, abrirDialogo, mudou, minhaCarteira } from '../nucleo.js';
import { planoVivo, classeReserva, usouReserva } from '../guia.js';
import { esteMes, mesNoVermelho } from './plano.js';
import { situacaoMetas } from '../dia.js';
import { CARTOES, depoisPainel } from './painel.js';
import { primeiraCompra } from './onde.js';
import { linhaPlano } from './montar.js';

const M = v => `<span class="m">${fmt0(v)}</span>`;
const pe = (t, antes = '') => `<div class="dlg-rodape">${antes}<button type="submit" class="btn btn-primario">${ic('ok', 18)}${t}</button></div></form>`;
const barra = (f, rot) => `<div class="barra" role="img" aria-label="${rot}"><i style="width:${Math.round(Math.min(1, Math.max(0, f)) * 100)}%"></i></div>`;
/* no topo do Mais: o que mais se procura, em quadrados grandes */
const tile = (ir, icone, t, x) => `<li><button type="button" class="atalho atalho-tile" ${ir}><span class="atalho-ic">${ic(icone, 22)}</span><span class="atalho-txt"><strong>${t}</strong><small>${x}</small></span></button></li>`;
const atalho = (ir, icone, t, x, extra = '') => `<li><button type="button" class="atalho" ${ir}><span class="atalho-ic">${ic(icone, 22)}</span><span class="atalho-txt"><strong>${t}</strong><small>${x}</small></span>${extra}${ic('seta', 18)}</button></li>`;

/* o que a pessoa tem e o tamanho da reserva, para as metas do ano */
export function tenho(C = minhaCarteira()) {
  const D = S.D, r = D.guia?.reserva || classeReserva()?.id, p = D.guia ? planoVivo(C) : null;
  return { reserva: r ? C.classes[r] || 0 : 0, alvoReserva: p?.alvo || null, total: C.total || 0, p };
}

/* ---------- Guardar ---------- */
export function vGuardar() {
  const D = S.D, C = minhaCarteira(), T = tenho(C), p = T.p, ano = situacaoMetas(D, T).slice(0, 4);
  const fr = T.alvoReserva ? T.reserva / T.alvoReserva : 0, pc = Math.floor(Math.min(1, fr) * 100);
  const heroi = `<section class="card heroi-area guardar-heroi c-reserva" aria-labelledby="hTenho"><h2 class="rotulo" id="hTenho">Guardado até hoje</h2><p class="valor-heroi"><span class="m">${fmt0(T.total)}</span></p>
    ${T.alvoReserva ? `<div class="reserva-linha"><div class="rl-cab"><span>${ic('escudo', 18)}Reserva pra emergência</span><strong>${pc}%</strong></div>${barra(fr, `Reserva: ${pc}% de ${fmt0(T.alvoReserva)}`)}<small class="muted">${fr >= 1 ? 'Completa. Agora o dinheiro vai para o longo prazo.' : `${M(T.reserva)} de ${M(T.alvoReserva)}`}</small></div>` : `<p class="muted">Monte o plano e o Tino mostra quanto guardar e em que ordem.</p>`}
    <div class="heroi-acoes"><button type="button" class="btn btn-claro btn-largo" data-ir="aporte">${ic('moeda', 20)}Guardei dinheiro</button></div></section>`;
  const mes = p && !mesNoVermelho(p) ? `<section class="card c-passo" aria-labelledby="hEsteMes"><h2 id="hEsteMes">Este mês</h2>${usouReserva() && p.atual !== 'longo' ? '<p class="apoio">Você usou a reserva, e é para isso que ela existe. O plano já foi refeito para completar de novo.</p>' : ''}${esteMes(p)}</section>` : '';
  const desejos = D.desejos.filter(d => !d.comprado), comprados = D.desejos.filter(d => d.comprado);
  const cDes = `<section class="card" aria-labelledby="hDes"><div class="card-cab"><h2 id="hDes">Desejos</h2><button type="button" class="btn" data-acao="desejo-novo">${ic('mais', 18)}Novo</button></div>
    <button type="button" class="mp-abrir" data-acao="montar"><span class="atalho-ic">${ic('raio', 22)}</span><span><strong>Monta um plano pra mim</strong><small>Diga o que você quer e o Tino faz a conta</small></span>${ic('seta', 18)}</button>
    ${desejos.length ? `<ul class="desejos">${desejos.map(itemDesejo).join('')}</ul>` : vazio('coracao', 'Juntando para alguma coisa?', 'Um tênis, um fone, uma viagem. Coloque aqui e veja quanto falta.', '')}
    ${comprados.length ? `<details class="mais"><summary>Já comprados (${comprados.length})</summary><ul class="desejos">${comprados.map(itemDesejo).join('')}</ul></details>` : ''}</section>`;
  const cAno = ano.length ? `<section class="card" aria-labelledby="hAno"><div class="card-cab"><h2 id="hAno">Metas de ${D.metasAno.ano}</h2><button type="button" class="link" data-ir="metasano">Ver ${ic('seta', 16)}</button></div><ul class="metas-mini">${ano.map(m => `<li class="mm-${m.estado}"><span>${esc(m.nome)}</span><strong>${m.curto}</strong></li>`).join('')}</ul></section>` : '';
  const ativos = D.desafios.filter(d => !d.fim);
  const lista = `<section class="g-mais" aria-labelledby="hMais"><h2 id="hMais">Mais sobre guardar</h2><ul class="atalhos atalhos-grade">
    ${atalho('data-ir="plano"', 'bandeira', 'Meu plano', p ? `${fmt0(p.valor)} por mês, em etapas` : 'Monte em 5 perguntas')}
    ${atalho('data-ir="onde"', 'escudo', 'Onde guardar', 'Seguro, médio ou arriscado')}
    ${atalho('data-ir="desafios"', 'raio', 'Desafios de guardar', ativos.length ? `${plural(ativos.length, 'desafio', 'desafios')} em andamento` : '52 semanas, troco do dia...')}
    ${atalho('data-ir="metas"', 'plano', 'Objetivos grandes', 'Casa, carro, faculdade')}
    ${ano.length ? '' : atalho('data-ir="metasano"', 'fogo', 'Metas do ano', 'Escolha 3 ou 4 para o ano')}
    ${C.total > 0 ? '' : atalho('data-ir="carteira"', 'carteira', 'Onde está o dinheiro', 'Tudo o que você guardou')}
    ${D.guia?.divida !== 'nao' || D.dividas.length ? atalho('data-ir="dividas"', 'recibo', 'Dívidas', 'A ordem para pagar') : ''}</ul></section>`;
  /* os gráficos de antes: como o dinheiro cresceu, onde ele está e as conquistas */
  const temMov = D.movimentos.length > 0;
  const cEvo = temMov ? `<section class="card c-evo" aria-labelledby="hEvo"><div class="card-cab"><h2 id="hEvo">Como o seu dinheiro cresceu</h2><button type="button" class="link" data-ir="movimentos">Movimentações ${ic('seta', 16)}</button></div>
    <div class="graf" id="grafEvo"></div><div class="legenda"><span><i style="border-color:var(--accent)"></i>${D.plano.aporteMensal > 0 ? 'Real' : 'Quanto vale'}</span><span><i class="trac" style="border-color:var(--plano)"></i>${D.plano.aporteMensal > 0 ? `Plano: ${fmt0(D.plano.aporteMensal)} por mês` : 'Quanto você colocou'}</span></div></section>` : '';
  const cDiv = C.total > 0 ? `<section class="card c-divisao" aria-labelledby="h-divisao">${CARTOES.divisao.html(C)}</section>` : '';
  const pc1 = primeiraCompra(), cComeco = pc1 && !D.exemplo && diasEntre(pc1, hojeISO()) <= 30 ? `<section class="card cartao-lilas c-comeco" aria-labelledby="hCom"><span class="vazio-ic">${ic('bandeira', 24)}</span><div><h2 id="hCom">Você começou a investir</h2><p class="muted">O passo mais difícil já foi. Quer contar pros amigos?</p></div><button type="button" class="btn btn-fantasma" data-acao="postar-comeco">${ic('compartilhar', 18)}Postar</button></section>` : '';
  const cConq = `<section class="card c-conquistas" aria-labelledby="h-conquistas">${CARTOES.conquistas.html(C)}</section>`;
  /* esquerda: o que fazer no mês e onde o dinheiro está; direita: desejos e conquistas. Cada coluna empilha, sem buraco entre elas */
  let esq = [mes, cDiv, cAno].filter(Boolean), dir = [cDes, cConq];
  if (!esq.length) { esq = [cDes]; dir = [cConq]; }
  return `${topo('Guardar', 'O que você já tem e o que está juntando')}<div class="tela-pilha guardar-tela entrar">${heroi}${cComeco}
    <div class="g-cols"><div class="g-col">${esq.join('')}</div><div class="g-col">${dir.join('')}</div></div>${cEvo}${lista}</div>`;
}
export function depoisGuardar(animar) { depoisPainel(animar); }
const NOMES_COR = { roxo: 'Roxo', coral: 'Coral', menta: 'Verde', azul: 'Azul', ambar: 'Amarelo', rosa: 'Rosa' };
function itemDesejo(d) {
  const f = Math.min(1, d.guardado / d.alvo), falta = Math.max(0, d.alvo - d.guardado), pronto = falta < .01, pc = Math.floor(f * 100);
  const anel = `<svg class="des-anel" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28" class="anel-fundo"/><circle cx="32" cy="32" r="28" class="anel-cheio" pathLength="100" stroke-dasharray="${d.comprado ? 100 : pc} 100"/></svg>`;
  return `<li class="desejo cor-${d.cor}${d.comprado ? ' feito' : ''}"><div class="des-cab"><span class="des-icone" role="img" aria-label="${d.comprado ? 'comprado' : `${pc}% juntado`}">${anel}<span class="des-ic">${ic(d.comprado ? 'ok' : d.ic, 22)}</span></span>
    <button type="button" class="des-nome" data-acao="desejo-editar" data-id="${d.id}" aria-label="Editar: ${esc(d.nome)}"><strong>${esc(d.nome)}</strong><small>${d.comprado ? `comprado em ${fmtData(d.comprado)}` : pronto ? 'Já dá para comprar!' : `faltam ${M(falta)}`}</small></button>
    <span class="des-v"><span class="m">${fmt0(d.guardado)}</span> <small>de ${M(d.alvo)}</small></span></div>
    ${linhaPlano(d)}<div class="des-ac">${d.comprado ? '' : pronto ? `<button type="button" class="btn btn-primario" data-acao="desejo-comprei" data-id="${d.id}">${ic('ok', 18)}Comprei</button>` : `<button type="button" class="btn" data-acao="desejo-por" data-id="${d.id}">${ic('mais', 18)}Separei dinheiro</button>`}${d.comprado || pronto ? '' : `<button type="button" class="btn btn-fantasma" data-acao="plano-refazer" data-id="${d.id}">${ic('bandeira', 18)}${d.ate ? 'Mudar plano' : 'Pôr uma data'}</button>`}<button type="button" class="btn btn-fantasma" data-acao="postar-desejo" data-id="${d.id}">${ic('compartilhar', 18)}Postar</button></div></li>`;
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
  mudou(d ? 'Desejo salvo.' : `${nome}: faltam ${fmt0(Math.max(0, alvo - tem))}.`, () => { if (d) Object.assign(d, { nome, alvo, guardado: tem, ic: icone, cor }); else D.desejos.push({ id: novoId(), nome, alvo, guardado: tem, criado: hojeISO(), comprado: null, ic: icone, cor }); }, { ir: ['guardar'] });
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

/* ---------- Mais ----------
   Agrupado pelo que a pessoa quer fazer, com nomes que dizem o que cada tela faz, e uma busca no alto. */
export function vMais() {
  const D = S.D, h = hojeISO(), anoR = h.slice(5, 7) === '12' ? h.slice(0, 4) : String(+h.slice(0, 4) - 1), escuro = document.documentElement.dataset.tema === 'escuro';
  const k = p => `data-k="${p}"`;
  let gi = 0; const g = (t, itens) => `<section class="mais-sec" aria-labelledby="hm-${++gi}"><h2 class="mais-grupo" id="hm-${gi}">${t}</h2><ul class="atalhos">${itens.join('')}</ul></section>`;
  return `${topo('Mais', 'Tudo o que não está nas outras abas')}<div class="tela-pilha entrar">
    ${cartaoMais()}
    <div class="campo mais-busca"><label for="mais-busca" class="sr-only">Procurar uma tela</label><input type="search" id="mais-busca" placeholder="Procurar: contas, assinatura, WhatsApp..." autocomplete="off" enterkeyhint="search"></div>
    <p class="muted mais-nada" id="maisNada" role="status" hidden>Nada com esse nome. Tente outra palavra, como "contas" ou "guardar".</p>
    <section class="mais-sec" aria-labelledby="hm-top"><h2 class="sr-only" id="hm-top">Mais usados</h2><ul class="atalhos mais-top">${[
      tile(`data-ir="ajustes" ${k('ajustes quanto guardar meta caixinha nome dia recebe cópia dados privacidade apagar arquivo')}`, 'ajustes', 'Ajustes', 'Quanto guardar, caixinha e seus dados'),
      tile(`data-ir="auto" ${k('whatsapp telegram bot automático sozinho agenda lembrete aviso notificação banco débito atalho iphone central de controle apple pay instalar celular')}`, 'raio', 'Atalho e mensagens', 'Anote sem abrir o Tino'),
      tile(`data-ir="contas" ${k('saldo conta boleto vencer pagar luz aluguel')}`, 'calendario', 'Contas e saldo', 'O que vence e o saldo da conta'),
      tile(`data-ir="ajustes" ${k('backup nuvem celular computador sincronizar código aparelho')}`, 'cadeado', 'Backup', statusCofre() ? statusCofre().t : 'Use no celular e no computador')].join('')}</ul></section>
    ${g('O mês', [atalho(`data-ir="cartoes" ${k('cartão crédito fatura limite parcela parcelado fechamento vencimento')}`, 'cartao', 'Cartão e parcelas', D.cartoes.length ? plural(D.cartoes.length, 'cartão', 'cartões') : 'A fatura, o limite e os próximos meses'), atalho(`data-acao="organizar" ${k('extrato pix revisar organizar')}`, 'lista', 'Organizar o extrato', 'Pix sem nome e o que o Tino não reconheceu'), atalho(`data-ir="vazamentos" ${k('netflix spotify assinatura cobrança repetida aumento escapando')}`, 'gota', 'Assinaturas e cobranças', 'Assinaturas, preços que subiram e cobranças repetidas'), atalho(`data-ir="fechar" ${k('fechar resumo mês')}`, 'fechar', 'Fechar o mês', 'Um minuto para ver como foi'), atalho(`data-ir="historico" ${k('passado meses antigos')}`, 'historico', 'Histórico', 'Mês a mês, desde o começo')])}
    ${g('Renda e futuro', [atalho(`data-ir="salario" ${k('freela salário renda varia comissão caixa')}`, 'moeda', 'Renda que varia', D.salario ? `Seu salário: ${fmt0(D.salario.valor)} por mês` : 'Um salário fixo para você, mesmo ganhando diferente'), atalho(`data-ir="futuro" ${k('projeção futuro carta 10 anos')}`, 'enviar', 'Daqui a 10 anos', 'Quanto você pode ter, e uma carta do seu eu do futuro'), atalho(`data-ir="metasano" ${k('metas objetivos ano')}`, 'bandeira', 'Metas do ano', D.metasAno ? `${plural(D.metasAno.metas.length, 'meta', 'metas')} para ${D.metasAno.ano}` : 'Escolha as suas'), atalho(`data-ir="retro" data-arg="${anoR}" ${k('retrospectiva ano resumo wrapped')}`, 'fogo', `Retrospectiva ${anoR}`, 'Para onde foi o dinheiro, em poucas telas')])}
    ${g('Aprender', [atalho(`data-ir="aprenda" ${k('aprender reserva juros tesouro cdb')}`, 'aprenda', 'Aprenda', 'Reserva, juros, Tesouro: sem complicação'), atalho(`data-ir="radar" ${k('selic ipca inflação dólar juros')}`, 'radar', 'Juros, inflação e dólar', 'Os números do Brasil hoje'), atalho(`data-ir="onde" ${k('onde investir guardar seguro risco arriscado ações oferta cdb lci tesouro')}`, 'escudo', 'Onde guardar', 'Seguro, médio ou arriscado, e confere uma oferta'), atalho(`data-ir="comparar" ${k('rende cdb poupança tesouro comparar')}`, 'comparar', 'Comparar onde guardar', 'Quanto rende em cada lugar')])}
    ${g('O app', [atalho(`data-acao="tema" ${k('escuro claro cor tema')}`, escuro ? 'sol' : 'lua', escuro ? 'Tema claro' : 'Tema escuro', 'Muda as cores do app'), atalho(`data-acao="tutorial-de-novo" ${k('ajuda tutorial explicação')}`, 'ajuda', 'Rever as explicações', 'Cada tela se explica de novo')])}
  </div>`;
}
const semAcento = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function buscarMais(q) {
  const t = semAcento(q.trim()); let algum = false;
  document.querySelectorAll('.mais-sec').forEach(sec => {
    let tem = false;
    sec.querySelectorAll('.atalhos > li').forEach(li => { const b = li.querySelector('button'), ok = !t || semAcento(b.textContent + ' ' + (b.dataset.k || '')).includes(t); li.hidden = !ok; tem ||= ok; });
    sec.hidden = !tem; algum ||= tem;
  });
  const n = document.getElementById('maisNada'); if (n) n.hidden = algum;
}

export const ENVIOS = { desejo: salvarDesejo, 'desejo-por': porNoDesejo };
