/* As abas Guardar e Mais, os Desejos (o que a pessoa está juntando para comprar) e o Racha (quem deve a parte de uma conta).
   Guardar e Mais só levam às telas que já existiam: o menu de baixo ficou com 4 abas e o resto mora aqui. */
import { $, ic, esc, campo, seletor, mostrarErros, parseValor, valorInput, fmt, fmt0, fmtData, plural, novoId, toast } from '../util.js';
import { S, MAX_LANC } from '../estado.js';
import { hojeISO, mesDe, diasEntre } from '../calculos.js';
import { topo, vazio, abas, abrirDialogo, mudou, minhaCarteira, avisoLegal } from '../nucleo.js';
import { planoVivo, classeReserva, usouReserva } from '../guia.js';
import { esteMes, mesNoVermelho } from './plano.js';
import { ABAS_GASTOS } from './contas.js';
import { situacaoMetas } from '../dia.js';
import { catDe } from '../gastos.js';

const M = v => `<span class="m">${fmt0(v)}</span>`;
const pe = (t, antes = '') => `<div class="dlg-rodape">${antes}<button type="submit" class="btn btn-primario">${ic('ok', 18)}${t}</button></div></form>`;
const barra = (f, rot) => `<div class="barra" role="img" aria-label="${rot}"><i style="width:${Math.round(Math.min(1, Math.max(0, f)) * 100)}%"></i></div>`;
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
  const heroi = `<section class="card guardar-heroi c-reserva" aria-labelledby="hTenho"><h2 class="rotulo" id="hTenho">Guardado até hoje</h2><p class="valor-heroi"><span class="m">${fmt0(T.total)}</span></p>
    ${T.alvoReserva ? `<div class="reserva-linha"><div class="rl-cab"><span>${ic('escudo', 18)}Reserva para imprevistos</span><strong>${pc}%</strong></div>${barra(fr, `Reserva: ${pc}% de ${fmt0(T.alvoReserva)}`)}<small class="muted">${fr >= 1 ? 'Completa. Agora o dinheiro vai para o longo prazo.' : `${M(T.reserva)} de ${M(T.alvoReserva)}`}</small></div>` : `<p class="muted">Monte o plano e o Tino mostra quanto guardar e em que ordem.</p>`}
    <div class="heroi-acoes"><button type="button" class="btn btn-primario btn-largo" data-ir="aporte">${ic('moeda', 20)}Guardei dinheiro</button></div></section>`;
  const mes = p && !mesNoVermelho(p) ? `<section class="card c-passo" aria-labelledby="hEsteMes"><h2 id="hEsteMes">Este mês</h2>${usouReserva() && p.atual !== 'longo' ? '<p class="apoio">Você usou a reserva, e é para isso que ela existe. O plano já foi refeito para completar de novo.</p>' : ''}${esteMes(p)}</section>` : '';
  const desejos = D.desejos.filter(d => !d.comprado), comprados = D.desejos.filter(d => d.comprado);
  const cDes = `<section class="card" aria-labelledby="hDes"><div class="card-cab"><h2 id="hDes">Desejos</h2><button type="button" class="btn" data-acao="desejo-novo">${ic('mais', 18)}Novo</button></div>
    ${desejos.length ? `<ul class="desejos">${desejos.map(itemDesejo).join('')}</ul>` : vazio('coracao', 'Juntando para alguma coisa?', 'Um tênis, um fone, uma viagem. Coloque aqui e veja quanto falta.', '')}
    ${comprados.length ? `<details class="mais"><summary>Já comprados (${comprados.length})</summary><ul class="desejos">${comprados.map(itemDesejo).join('')}</ul></details>` : ''}</section>`;
  const cAno = ano.length ? `<section class="card" aria-labelledby="hAno"><div class="card-cab"><h2 id="hAno">Metas de ${D.metasAno.ano}</h2><button type="button" class="link" data-ir="metasano">Ver ${ic('seta', 16)}</button></div><ul class="metas-mini">${ano.map(m => `<li class="mm-${m.estado}"><span>${esc(m.nome)}</span><strong>${m.curto}</strong></li>`).join('')}</ul></section>` : '';
  const lista = `<section aria-labelledby="hMais"><h2 class="sr-only" id="hMais">Mais sobre guardar</h2><ul class="atalhos">
    ${atalho('data-ir="plano"', 'bandeira', 'Meu plano', p ? `${fmt0(p.valor)} por mês, em etapas` : 'Monte em 5 perguntas')}
    ${atalho('data-ir="carteira"', 'carteira', 'Onde está o dinheiro', 'Tudo o que você guardou e investiu')}
    ${atalho('data-ir="metas"', 'plano', 'Objetivos grandes', 'Casa, carro, faculdade: quanto e quando')}
    ${atalho('data-ir="metasano"', 'fogo', 'Metas do ano', D.metasAno ? `${plural(D.metasAno.metas.length, 'meta', 'metas')} para ${D.metasAno.ano}` : 'Escolha 3 ou 4 para o ano')}
    ${D.guia?.divida !== 'nao' || D.dividas.length ? atalho('data-ir="dividas"', 'recibo', 'Dívidas', 'A ordem para pagar') : ''}</ul></section>`;
  return `${topo('Guardar', 'O que você já tem e o que está juntando')}<div class="tela-pilha entrar">${heroi}${mes}${cDes}${cAno}${lista}</div>${avisoLegal()}`;
}
function itemDesejo(d) {
  const f = d.guardado / d.alvo, falta = Math.max(0, d.alvo - d.guardado), pronto = falta < .01;
  return `<li class="${d.comprado ? 'feito' : ''}"><div class="des-cab"><button type="button" class="des-nome" data-acao="desejo-editar" data-id="${d.id}" aria-label="Editar: ${esc(d.nome)}"><strong>${esc(d.nome)}</strong><small>${d.comprado ? `comprado em ${fmtData(d.comprado)}` : pronto ? 'Já dá para comprar!' : `faltam ${M(falta)}`}</small></button>
    <span class="des-v"><span class="m">${fmt0(d.guardado)}</span> <small>de ${M(d.alvo)}</small></span></div>${d.comprado ? '' : barra(f, `${esc(d.nome)}: ${Math.floor(Math.min(1, f) * 100)}%`)}
    ${d.comprado ? '' : `<div class="des-ac">${pronto ? `<button type="button" class="btn btn-primario" data-acao="desejo-comprei" data-id="${d.id}">${ic('ok', 18)}Comprei</button>` : `<button type="button" class="btn" data-acao="desejo-por" data-id="${d.id}">${ic('mais', 18)}Separei dinheiro</button>`}</div>`}</li>`;
}
export function abrirDesejo(id = null) {
  const d = id && S.D.desejos.find(x => x.id === id);
  abrirDialogo(d ? 'Editar desejo' : 'Novo desejo', d ? '' : 'O Tino mostra quanto falta. O dinheiro continua onde você guardou.', `<form data-form="desejo" data-id="${d?.id || ''}" novalidate><div class="campos c2">
    ${campo({ id: 'ds-nome', rotulo: 'O que é', valor: d?.nome, ph: 'Ex.: Fone sem fio', attrs: 'maxlength="40"', classe: 'inteiro' })}
    ${campo({ id: 'ds-alvo', rotulo: 'Quanto custa', tipo: 'dinheiro', valor: valorInput(d?.alvo), ph: '0' })}
    ${campo({ id: 'ds-tem', rotulo: 'Já separei', tipo: 'dinheiro', valor: valorInput(d?.guardado || null), ph: '0', dica: 'opcional' })}</div>
    ${pe('Salvar', d ? `<button type="button" class="btn btn-perigo" data-acao="desejo-apagar" data-id="${d.id}">${ic('lixo', 18)}Apagar</button>` : '')}`);
}
function salvarDesejo(f) {
  const D = S.D, d = D.desejos.find(x => x.id === f.dataset.id), nome = $('#ds-nome').value.trim(), alvo = parseValor($('#ds-alvo').value), t = $('#ds-tem').value.trim(), tem = t ? parseValor(t) : 0, e = {};
  if (!nome) e['ds-nome'] = 'Dê um nome.';
  if (!(alvo > 0) || alvo > 1e8) e['ds-alvo'] = 'Quanto custa, mesmo que aproximado.';
  if (!(tem >= 0) || tem > 1e8) e['ds-tem'] = 'Coloque um valor ou deixe vazio.';
  if (mostrarErros(f, e)) return;
  if (!d && D.desejos.length >= 40) return toast('O limite é de 40 desejos.', 'erro');
  mudou(d ? 'Desejo salvo.' : `${nome}: faltam ${fmt0(Math.max(0, alvo - tem))}.`, () => { if (d) Object.assign(d, { nome, alvo, guardado: tem }); else D.desejos.push({ id: novoId(), nome, alvo, guardado: tem, criado: hojeISO(), comprado: null }); });
}
export function abrirPorNoDesejo(id) {
  const d = S.D.desejos.find(x => x.id === id); if (!d) return;
  abrirDialogo(`Separei para ${esc(d.nome)}`, `Faltam ${fmt0(Math.max(0, d.alvo - d.guardado))}.`, `<form data-form="desejo-por" data-id="${d.id}" novalidate>${campo({ id: 'dp-valor', rotulo: 'Quanto separou agora', tipo: 'dinheiro', ph: '0' })}${pe('Somar')}`);
}
function porNoDesejo(f) {
  const d = S.D.desejos.find(x => x.id === f.dataset.id), v = parseValor($('#dp-valor').value);
  if (mostrarErros(f, !(v > 0) || v > 1e8 ? { 'dp-valor': 'Coloque um valor.' } : {}) || !d) return;
  const novo = Math.round((d.guardado + v) * 100) / 100;
  mudou(novo >= d.alvo ? `${d.nome}: já dá para comprar!` : `${d.nome}: faltam ${fmt0(d.alvo - novo)}.`, () => { d.guardado = novo; });
}
export const comprei = id => mudou('Parabéns pela compra!', () => { const d = S.D.desejos.find(x => x.id === id); if (d) d.comprado = hojeISO(); });
export const apagarDesejo = id => mudou('Desejo apagado.', () => { S.D.desejos = S.D.desejos.filter(d => d.id !== id); });

/* ---------- Racha: a conta dividida e a cobrança pronta para o WhatsApp ---------- */
const textoCobranca = (pessoa, L) => {
  const D = S.D, total = L.reduce((t, r) => t + r.valor, 0), um = L.length === 1;
  const de = um ? ` do racha de ${L[0].motivo || 'outro dia'} (${fmtData(L[0].data).slice(0, 5)})` : ` dos rachas (${L.map(r => r.motivo || fmtData(r.data).slice(0, 5)).join(', ')})`;
  return `Oi, ${pessoa}! Passando para lembrar${de}: ${um ? 'sua parte ficou' : 'ficou'} ${fmt(total)}.${D.perfil.pix ? ` Meu Pix: ${D.perfil.pix}` : ''} Valeu!`;
};
export function vRacha() {
  const D = S.D, h = hojeISO(), ab = D.racha.filter(r => !r.pago), pagos = D.racha.filter(r => r.pago).slice(-20).reverse();
  const porPessoa = {}; ab.forEach(r => { (porPessoa[r.pessoa] ||= []).push(r); });
  const total = ab.reduce((t, r) => t + r.valor, 0), novo = `<button type="button" class="btn btn-primario" data-acao="racha-novo">${ic('dividir', 18)}Dividir uma conta</button>`;
  const cab = topo('Meus gastos', 'Quem ainda te deve a parte de uma conta', D.racha.length ? novo : '') + abas(ABAS_GASTOS, 'racha', 'Meus gastos');
  if (!D.racha.length) return `${cab}<section class="card">${vazio('pessoas', 'Dividiu a pizza ou o Uber?', 'Coloque quanto foi e com quem. O Tino calcula a parte de cada um e deixa a cobrança pronta para mandar no WhatsApp.', novo)}</section>${avisoLegal()}`;
  const pessoa = ([n, L]) => { const v = L.reduce((t, r) => t + r.valor, 0), velho = Math.max(...L.map(r => diasEntre(r.data, h)));
    return `<li><div class="rc-cab"><span class="rc-ini" aria-hidden="true">${esc(n.slice(0, 1).toUpperCase())}</span><div><strong>${esc(n)}</strong><small>${L.length === 1 ? esc(L[0].motivo || 'racha') : plural(L.length, 'racha', 'rachas')} · ${velho === 0 ? 'hoje' : `há ${plural(velho, 'dia', 'dias')}`}</small></div><strong class="m rc-v">${fmt(v)}</strong></div>
      <div class="rc-ac"><a class="btn btn-primario" href="https://wa.me/?text=${encodeURIComponent(textoCobranca(n, L))}" target="_blank" rel="noopener">${ic('conversa', 18)}Cobrar no WhatsApp</a><button type="button" class="btn" data-acao="racha-pagou" data-pessoa="${esc(n)}">${ic('ok', 18)}Pagou</button></div></li>`; };
  return `${cab}<div class="tela-pilha entrar"><section class="card racha-heroi" aria-labelledby="hRc"><h2 class="rotulo" id="hRc">Para voltar para você</h2><p class="valor-heroi"><span class="m">${fmt0(total)}</span></p><p class="muted">${ab.length ? `${plural(Object.keys(porPessoa).length, 'pessoa', 'pessoas')} ainda não ${Object.keys(porPessoa).length === 1 ? 'pagou' : 'pagaram'}.` : 'Todo mundo já pagou.'}</p>
      ${D.perfil.pix ? '' : `<button type="button" class="link" data-acao="racha-pix">${ic('editar', 16)}Colocar sua chave Pix no texto da cobrança</button>`}</section>
    ${ab.length ? `<section class="card" aria-labelledby="hRcL"><h2 id="hRcL">A receber</h2><ul class="racha">${Object.entries(porPessoa).sort((a, b) => b[1].length - a[1].length).map(pessoa).join('')}</ul></section>` : ''}
    ${pagos.length ? `<details class="mais card"><summary>Já pagos (${pagos.length})</summary><ul class="racha-pagos">${pagos.map(r => `<li><span>${esc(r.pessoa)}${r.motivo ? ` · ${esc(r.motivo)}` : ''}</span><span class="m">${fmt(r.valor)}</span><button type="button" class="link" data-acao="racha-desfaz" data-id="${r.id}" aria-label="Desfazer: ${esc(r.pessoa)} pagou">Desfazer</button></li>`).join('')}</ul></details>` : ''}
    ${D.perfil.pix ? `<p class="muted pix-nota">${ic('cadeado', 14)}Chave Pix na cobrança: ${esc(D.perfil.pix)} · <button type="button" class="link" data-acao="racha-pix">Mudar</button></p>` : ''}</div>${avisoLegal()}`;
}
export function abrirRacha() {
  const cats = S.D.orcamento;
  abrirDialogo('Dividir uma conta', 'O Tino divide em partes iguais e guarda quem deve.', `<form data-form="racha" novalidate><div class="campos c2">
    ${campo({ id: 'rc-total', rotulo: 'Quanto foi a conta', tipo: 'dinheiro', ph: '0' })}
    ${campo({ id: 'rc-motivo', rotulo: 'Do quê', ph: 'Ex.: pizza de sexta', attrs: 'maxlength="60"' })}
    ${campo({ id: 'rc-pessoas', rotulo: 'Com quem você dividiu', ph: 'Ex.: Ana, Bruno', dica: 'separe os nomes por vírgula', attrs: 'maxlength="200"', classe: 'inteiro' })}</div>
    <div class="campos c2 rc-minha"><label class="caixa-check"><input type="checkbox" id="rc-anotar" checked><span>Anotar a minha parte nos gastos</span></label>
    ${seletor({ id: 'rc-cat', rotulo: 'Categoria da minha parte', opcoes: cats.map(x => [x.id, x.nome]), valor: cats.some(c => c.id === 'delivery') ? 'delivery' : 'lazer' })}</div>
    <p class="muted" id="rcConta" role="status"></p>${pe('Dividir')}`);
}
export function mexeuRacha() {
  const t = parseValor($('#rc-total')?.value || ''), n = nomes($('#rc-pessoas')?.value || '').length, o = $('#rcConta'); if (!o) return;
  o.textContent = t > 0 && n ? `${n + 1} pessoas contando com você: ${fmt(t / (n + 1))} para cada uma.` : '';
}
const nomes = s => [...new Set(s.split(/[,;\n]| e /).map(x => x.trim()).filter(Boolean).map(x => x.slice(0, 40)))].slice(0, 20);
function salvarRacha(f) {
  const D = S.D, t = parseValor($('#rc-total').value), P = nomes($('#rc-pessoas').value), motivo = $('#rc-motivo').value.trim(), e = {};
  if (!(t > 0) || t > 1e7) e['rc-total'] = 'Coloque o valor da conta.';
  if (!P.length) e['rc-pessoas'] = 'Escreva pelo menos um nome.';
  if (mostrarErros(f, e)) return;
  const parte = Math.round(t / (P.length + 1) * 100) / 100, h = hojeISO(), anotar = $('#rc-anotar').checked, cat = $('#rc-cat').value;
  mudou(`${P.length === 1 ? P[0] : plural(P.length, 'pessoa', 'pessoas')} ${P.length === 1 ? 'deve' : 'devem'} ${fmt(parte)}${P.length > 1 ? ' cada' : ''}.`, () => {
    P.forEach(p => D.racha.push({ id: novoId(), pessoa: p, valor: parte, motivo, data: h, pago: null }));
    D.racha = D.racha.slice(-200);
    if (anotar) D.lancamentos = [...D.lancamentos, { id: novoId(), data: h, valor: parte, cat, desc: motivo ? `Racha: ${motivo}` : 'Racha', origem: 'mao' }].slice(-MAX_LANC);
  });
}
export const pagou = pessoa => mudou(`${pessoa} pagou. Menos uma cobrança!`, () => { const h = hojeISO(); S.D.racha.forEach(r => { if (r.pessoa === pessoa && !r.pago) r.pago = h; }); });
export const desfazerPago = id => mudou('Voltou para a lista.', () => { const r = S.D.racha.find(x => x.id === id); if (r) r.pago = null; });
export function abrirPix() {
  abrirDialogo('Sua chave Pix', 'Ela vai no texto da cobrança, para a pessoa já pagar. Fica só neste aparelho.', `<form data-form="pix" novalidate>${campo({ id: 'px-chave', rotulo: 'Chave Pix', valor: S.D.perfil.pix, ph: 'celular, e-mail ou chave aleatória', attrs: 'maxlength="80"' })}${pe('Salvar')}`);
}
function salvarPix() { const v = $('#px-chave').value.trim(); mudou(v ? 'A chave vai nas próximas cobranças.' : 'Chave tirada da cobrança.', () => { S.D.perfil.pix = v; }); }

/* ---------- Mais ---------- */
export function vMais() {
  const D = S.D, h = hojeISO(), anoR = h.slice(5, 7) === '12' ? h.slice(0, 4) : String(+h.slice(0, 4) - 1), escuro = document.documentElement.dataset.tema === 'escuro';
  const g = (t, itens) => `<section aria-labelledby="hm-${t.length}"><h2 class="mais-grupo" id="hm-${t.length}">${t}</h2><ul class="atalhos">${itens.join('')}</ul></section>`;
  return `${topo('Mais', 'Tudo o que não está nas outras abas')}<div class="tela-pilha entrar">
    ${g('Seu ano', [atalho(`data-ir="retro" data-arg="${anoR}"`, 'fogo', `Retrospectiva ${anoR}`, 'Para onde foi o dinheiro, em poucas telas'), atalho('data-ir="metasano"', 'bandeira', 'Metas do ano', D.metasAno ? `${plural(D.metasAno.metas.length, 'meta', 'metas')} para ${D.metasAno.ano}` : 'Escolha as suas')])}
    ${g('Seu mês', [atalho('data-acao="organizar"', 'lista', 'Revisa meu mês', 'Pix sem nome e o que o Tino não reconheceu'), atalho('data-ir="fechar"', 'fechar', 'Fechar o mês', 'Um minuto para ver como foi'), atalho('data-ir="historico"', 'historico', 'Histórico', 'Mês a mês, desde o começo')])}
    ${g('Aprender', [atalho('data-ir="aprenda"', 'aprenda', 'Aprenda', 'Reserva, juros, Tesouro: sem complicação'), atalho('data-ir="radar"', 'radar', 'Radar Brasil', 'Juros, inflação e dólar hoje'), atalho('data-ir="comparar"', 'comparar', 'Comparar onde guardar', 'Quanto rende em cada lugar')])}
    ${g('O app', [atalho('data-acao="tema"', escuro ? 'sol' : 'lua', escuro ? 'Tema claro' : 'Tema escuro', 'Muda as cores do app'), atalho('data-acao="tutorial-de-novo"', 'ajuda', 'Rever as explicações', 'Cada tela se explica de novo'), atalho('data-ir="ajustes"', 'ajustes', 'Ajustes', 'Seus dados, cópia de segurança e privacidade')])}
  </div>${avisoLegal()}`;
}

export const ENVIOS = { desejo: salvarDesejo, 'desejo-por': porNoDesejo, racha: salvarRacha, pix: salvarPix };
