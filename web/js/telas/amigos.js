/* Amigos: o dinheiro do dia a dia com outras pessoas. Racha (conta dividida), Emprestei, Fiquei devendo,
   Rolê (várias contas, cada uma paga por alguém), Vaquinha e Assinatura dividida. Tudo fica só neste aparelho.
   As contas ficam em amigos.js; aqui só a tela, os formulários e a cobrança pronta para o WhatsApp. */
import { $, $$, ic, esc, campo, seletor, mostrarErros, parseValor, valorInput, fmt, fmt0, fmtData, nomeMes, plural, novoId, toast } from '../util.js';
import { S, MAX_LANC } from '../estado.js';
import { hojeISO, mesDe, diasEntre } from '../calculos.js';
import { app, topo, abas, vazio, abrirDialogo, mudou } from '../nucleo.js';
import { leNotinha, lerFotoNotinha } from './foto-extrato.js';
import { chave, abertos, porConsumo, conferirNotinha, separarItem, acertoRole, vaquinha, partilhaDoMes, diaDaPartilha } from '../amigos.js';
import { possoComprar } from '../dia.js';
import { horasDeVida } from '../dores.js';
import { salvar } from '../estado.js';
import { telaDesafio, temDesafio } from './desafio.js';
import { tinoVivo } from '../tino.js';
import { oQueAcerta, baixar, mesQueVem } from '../acoes.js';
import { cartaoDois } from './dois.js';
import { lerChave, copiaECola, qrSvg } from '../qrpix.js';

const M = v => `<span class="m">${fmt0(v)}</span>`;
const pe = (t, antes = '') => `<div class="dlg-rodape">${antes}<button type="submit" class="btn btn-primario">${ic('ok', 18)}${t}</button></div></form>`;
const wa = t => `https://wa.me/?text=${encodeURIComponent(t)}`;
/* o fim da cobrança: com chave certa, vai o copia e cola já com o valor. Chave que o Tino não reconhece vai só como texto */
const codigoPix = v => { const c = lerChave(S.D.perfil.pix); return c.chave ? copiaECola(c.chave, v, S.D.perfil.nome) : null; };
export const pix = v => { const c = codigoPix(v); return c ? ` Valeu!\n\nPix copia e cola, já com o valor:\n${c}` : `${S.D.perfil.pix ? ` Meu Pix: ${S.D.perfil.pix}` : ''} Valeu!`; };
const botaoQr = (v, de, t = 'QR do Pix') => `<button type="button" class="btn" data-acao="pix-qr" data-valor="${v}" data-de="${esc(de)}">${ic('celular', 18)}${t}</button>`;
const ini = n => `<span class="rc-ini" aria-hidden="true">${esc(String(n).slice(0, 1).toUpperCase())}</span>`;
const dm = d => fmtData(d).slice(0, 5);
const nomeDe = p => p === 'eu' ? 'Você' : p;

/* nomes digitados, sem repetir; "ana" vira "Ana" se a Ana já aparece no app */
export function nomes(s) {
  const ja = [...S.D.racha.map(r => r.pessoa), ...S.D.roles.flatMap(r => r.pessoas), ...S.D.partilhas.flatMap(p => p.pessoas)], vistos = new Set(), L = [];
  s.split(/[,;\n]| e /).map(x => x.trim().slice(0, 40)).filter(Boolean).forEach(x => { const k = chave(x); if (!vistos.has(k) && k !== 'eu' && k !== 'voce') { vistos.add(k); L.push(ja.find(n => chave(n) === k) || x); } });
  return L.slice(0, 20);
}
const guardarRacha = (D, novos) => {
  D.racha.push(...novos);
  /* guarda no máximo 200, sem nunca apagar uma cobrança aberta */
  const sai = D.racha.length - 200; if (sai > 0) { const velhos = new Set(D.racha.filter(r => r.pago).slice(0, sai).map(r => r.id)); D.racha = D.racha.filter(r => !velhos.has(r.id)); }
};
const anotarGasto = (D, valor, cat, desc) => { D.lancamentos = [...D.lancamentos, { id: novoId(), data: hojeISO(), valor, cat, desc, origem: 'mao' }].slice(-MAX_LANC); };
const campoCat = (id, rot, padrao = 'lazer') => { const cats = S.D.orcamento; return seletor({ id, rotulo: rot, opcoes: cats.map(x => [x.id, x.nome]), valor: cats.some(c => c.id === padrao) ? padrao : cats[0]?.id }); };

/* ---------- textos da cobrança ---------- */
/* com parcelas, a cobrança é só a da vez */
const daVez = L => Math.round(L.reduce((t, r) => t + (r.parcela ? Math.min(r.valor, r.parcela) : r.valor), 0) * 100) / 100;
function textoCobranca(pessoa, L) {
  const total = daVez(L), um = L.length === 1, r0 = L[0];
  const de = um ? (r0.tipo === 'emprestei' ? ` do que te emprestei em ${dm(r0.data)}${r0.prazo ? ` (combinamos até ${dm(r0.prazo)})` : ''}` : ` do racha de ${r0.motivo || 'outro dia'} (${dm(r0.data)})`)
    : ` de ${L.map(r => r.tipo === 'emprestei' ? 'o empréstimo' : r.motivo || dm(r.data)).join(', ')}`;
  return `Oi, ${pessoa}! Passando para lembrar${de}: ${um && r0.tipo !== 'emprestei' ? 'sua parte ficou' : 'ficou'} ${fmt(total)}.${pix(total)}`;
}

/* ---------- a aba ---------- */
const ACOES = [
  ['racha-novo', 'dividir', 'Dividir uma conta', 'pizza, Uber, mercado'],
  ['emprestei-novo', 'maoMoeda', 'Emprestei', 'para alguém'],
  ['devo-novo', 'recibo', 'Fiquei devendo', 'alguém pagou por mim'],
  ['role-novo', 'festa', 'Rolê ou viagem', 'várias contas'],
  ['vaquinha-novo', 'presente', 'Vaquinha', 'presente, festa'],
  ['partilha-nova', 'calendario', 'Assinatura dividida', 'todo mês'],
];
/* o desenho e a cor de cada atalho; as peças .t1 a .t5 se mexem com o mouse ou o toque (css/vivos.css) */
const TL = {
  'racha-novo': ['#1D4FD8', '<path class="t1" d="M21 21 7 11a18 18 0 0 1 14-8Z" fill="#FFD173"/><path class="t2" d="M24 21V3a18 18 0 0 1 14 9Z" fill="#FF8FA6"/><path class="t3" d="M22 24 5 15a18 18 0 1 0 34 0Z" fill="#fff"/>'],
  'emprestei-novo': ['#0B7A58', '<circle class="t4" cx="22" cy="14" r="9" fill="#FFD173"/><path class="t3" d="M5 30c6-5 11-4 15-1h8c4 0 4 5 0 5h-8 9l8-5c4-2 6 2 3 5l-9 7H15L5 38Z" fill="#fff"/>'],
  'devo-novo': ['#C2306F', '<g class="t4"><path d="M9 4h26v36l-4.300-3-4.400 3-4.300-3-4.300 3-4.400-3L9 40Z" fill="#fff"/><path d="M15 14h9" stroke="#C2306F" stroke-width="3" stroke-linecap="round"/><path d="M15 22h14" stroke="#F3A6C6" stroke-width="3" stroke-linecap="round"/></g>'],
  'role-novo': ['#7434E6', '<path class="t1" d="M6 8h13l-1.500 12a5 5 0 0 1-10 0Z M11 25h3v10h4v3H7v-3h4Z" fill="#FFD173"/><path class="t2" d="M25 8h13l-1.500 12a5 5 0 0 1-10 0Z M30 25h3v10h4v3H26v-3h4Z" fill="#fff"/>'],
  'vaquinha-novo': ['#A64B0A', '<path d="M7 21h30v18a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2Z" fill="#fff"/><path d="M19 21h6v20h-6Z" fill="#FF8FA6"/><g class="t4"><path d="M4 13h36v8H4Z" fill="#FFD173"/><path d="M22 13c-9 0-12-9-6-9 4 0 6 5 6 9 0-4 2-9 6-9 6 0 3 9-6 9Z" fill="#FF8FA6"/></g>'],
  'partilha-nova': ['#0F6E84', '<rect x="5" y="8" width="34" height="32" rx="5" fill="#fff"/><path d="M5 13a5 5 0 0 1 5-5h24a5 5 0 0 1 5 5v4H5Z" fill="#FFD173"/><path d="M14 4v7M30 4v7" stroke="#fff" stroke-width="3.500" stroke-linecap="round"/><circle class="t5" cx="22" cy="28" r="6" fill="#FF8FA6"/>'],
};
const tiles = L => `<ul class="acoes-grade am-tiles s12" aria-label="O que aconteceu?">${L.map(([a, , t, x]) => `<li><button type="button" class="acao-tile" data-acao="${a}" style="--tl:${TL[a][0]}"><svg class="tl-des" viewBox="0 0 44 44" aria-hidden="true">${TL[a][1]}</svg><strong>${t}</strong><small>${x}</small></button></li>`).join('')}</ul>`;
/* cada pessoa, com as peças que a lista e a janela dela usam */
function partesDaPessoa() {
  const h = hojeISO();
  const itens = (n, L) => `<details class="rc-det"><summary>Ver ou corrigir</summary><ul>${L.map(r => `<li><span>${esc(r.tipo === 'emprestei' ? 'Empréstimo' : r.motivo || (r.tipo === 'devo' ? 'Dívida' : 'Racha'))} · ${dm(r.data)}${r.n ? ` · ${r.feitas || 0} de ${r.n} parcelas pagas` : ''}${r.prazo ? ` · ${r.n ? 'próxima' : 'até'} ${dm(r.prazo)}` : ''}</span><span class="m">${fmt(r.valor)}</span><button type="button" class="link" data-acao="racha-apagar" data-id="${r.id}" aria-label="Apagar ${esc(r.motivo || 'item')} de ${esc(n)}">Apagar</button></li>`).join('')}</ul></details>`;
  const quando = L => { const velho = Math.max(...L.map(r => diasEntre(r.data, h))), prazo = L.map(r => r.prazo).filter(Boolean).sort()[0];
    return prazo ? (prazo < h ? `<span class="tag t-coral">venceu em ${dm(prazo)}</span>` : `${L.some(r => r.n) ? 'próxima em' : 'combinado até'} ${dm(prazo)}`) : velho === 0 ? 'hoje' : `há ${plural(velho, 'dia', 'dias')}`; };
  const parcelas = L => { const p = L.find(r => r.parcela); return p ? ` · ${plural(p.n - (p.feitas || 0), 'parcela', 'parcelas')} de ${fmt(p.parcela)}` : ''; };
  const linha = ({ pessoa: n, itens: L, total }) => `${ini(n)}<span class="am-txt"><strong>${esc(n)}</strong><small>${L.length === 1 ? esc(L[0].tipo === 'emprestei' ? 'empréstimo' : L[0].motivo || (L[0].tipo === 'devo' ? 'conta' : 'racha')) : plural(L.length, 'item', 'itens')} · ${quando(L)}${parcelas(L)}</small></span><strong class="m rc-v">${fmt(total)}</strong>`;
  return { itens, linha };
}
const btParcela = x => `<button type="button" class="btn" data-acao="racha-pagou" data-pessoa="${esc(x.pessoa)}" data-lado="devo" aria-label="Paguei: ${esc(x.pessoa)}">${x.itens.some(r => r.parcela) ? 'Pagar parcela' : 'Já paguei'}</button>`;
const btPagou = (x, lado, cl) => `<button type="button" class="btn${cl}" data-acao="racha-pagou" data-pessoa="${esc(x.pessoa)}" data-lado="${lado}">${ic('ok', 18)}${x.itens.some(r => r.parcela) ? (lado === 'me' ? 'Pagou uma parcela' : 'Paguei uma parcela') : lado === 'me' ? 'Pagou' : 'Já paguei'}</button>`;
/* tocar na pessoa: cobrar, mostrar o QR, dar baixa e corrigir, tudo num lugar só */
export function abrirPessoa(nome, lado) {
  const x = abertos(S.D.racha)[lado === 'me' ? 'meDevem' : 'devo'].find(p => chave(p.pessoa) === chave(nome)); if (!x) return; const { itens } = partesDaPessoa(), n = x.pessoa;
  abrirDialogo(esc(n), `${lado === 'me' ? 'Te deve' : 'Você deve'} <strong class="m">${fmt(x.total)}</strong>`, `<div class="rc-ac">${lado === 'me' ? `<a class="btn btn-primario" href="${wa(textoCobranca(n, x.itens))}" target="_blank" rel="noopener">${ic('conversa', 18)}Cobrar no WhatsApp</a>${botaoQr(daVez(x.itens), n)}${btPagou(x, lado, '')}` : btPagou(x, lado, ' btn-primario')}</div>${itens(n, x.itens).replace('<details class="rc-det"><summary>Ver ou corrigir</summary>', '<div class="rc-det">').replace('</details>', '</div>')}`);
}
const ABA_NOMES = { contas: 'Racha, empréstimos e quem deve quanto', roles: 'Viagens, presentes e o que se paga junto', desafio: 'Quem cuida melhor do dinheiro no mês' };
export function vAmigos(aba = null) {
  const tem = temDesafio(), qual = aba === 'roles' || aba === 'desafio' ? aba : 'contas';
  const L = [['racha', 'Contas'], ['racha/roles', 'Rolês e assinaturas'], ...(tem || qual === 'desafio' ? [['racha/desafio', 'Desafio']] : [])];
  return `${topo('Dividir com amigos', ABA_NOMES[qual])}${abas(L, qual === 'contas' ? 'racha' : `racha/${qual}`, 'Dividir com amigos')}<div class="grid entrar amigos-tela">${qual === 'roles' ? abaRoles() : qual === 'desafio' ? telaDesafio() : abaContas()}</div>`;
}
function abaContas() {
  const D = S.D, A = abertos(D.racha), pagos = D.racha.filter(r => r.pago).slice(-20).reverse(), { linha } = partesDaPessoa(), nada = A.aReceber + A.aPagar < .01;
  const num = (t, v, n) => `<div><h2 class="rotulo">${t}</h2><strong class="m am-v" style="--n:${fmt0(v).length}">${fmt0(v)}</strong><small>${n ? plural(n, 'pessoa', 'pessoas') : 'ninguém'}</small></div>`;
  const heroi = `<section class="card cartao-roxo s12 g-heroi g-azul amigos-heroi" aria-label="Resumo com amigos"><div class="gh-txt"><div class="am-stats">${num('Te devem', A.aReceber, A.meDevem.length)}${num('Você deve', A.aPagar, A.devo.length)}</div>
    <p class="heroi-frase">${nada ? 'Tudo acertado com a galera.' : Math.abs(A.aReceber - A.aPagar) < .5 ? 'Dá no mesmo: uma coisa paga a outra.' : A.aReceber > A.aPagar ? `Quando todo mundo acertar, entram ${M(A.aReceber - A.aPagar)}.` : `Quando todo mundo acertar, saem ${M(A.aPagar - A.aReceber)}.`}</p></div>${tinoVivo(nada ? 1 : A.aReceber / (A.aReceber + A.aPagar), nada && pagos.length > 0)}</section>`;
  const lista = (id, t, P, lado, s, vaz) => `<section class="card ${s}" aria-labelledby="${id}"><div class="card-cab"><h2 id="${id}">${t}</h2></div>${P.length ? `<ul class="am-lista">${P.map(x => `<li><button type="button" class="am-linha" data-acao="pessoa-ver" data-pessoa="${esc(x.pessoa)}" data-lado="${lado}" aria-label="Abrir: ${esc(x.pessoa)}, ${fmt(x.total)}">${linha(x)}</button>${lado === 'me' ? `<button type="button" class="btn btn-primario" data-acao="pessoa-ver" data-pessoa="${esc(x.pessoa)}" data-lado="me" aria-label="Cobrar ${esc(x.pessoa)}">Cobrar</button>` : btParcela(x)}</li>`).join('')}</ul>` : `<p class="muted">${vaz}</p>`}</section>`;
  return `${heroi}${tiles(ACOES.slice(0, 3))}${lista('hRcL', 'Te devem', A.meDevem, 'me', 's6', 'Ninguém te deve nada. Dividiu uma pizza? Coloque aqui, e o Tino faz a conta.')}${lista('hDevo', 'Você deve', A.devo, 'devo', 's6', 'Você não deve nada para ninguém.')}
    <div class="s12 so-pequeno">${cartaoDois()}</div>
    ${pagos.length ? `<details class="mais card s12"><summary>Já acertados (${pagos.length})</summary><ul class="racha-pagos">${pagos.map(r => `<li><span>${esc(r.pessoa)}${r.tipo === 'devo' ? ' (você pagou)' : ''}${r.motivo ? ` · ${esc(r.motivo)}` : ''}</span><span class="m">${fmt(r.valor)}</span><button type="button" class="link" data-acao="racha-desfaz" data-id="${r.id}" aria-label="Desfazer: ${esc(r.pessoa)}">Desfazer</button></li>`).join('')}</ul></details>` : ''}
    <p class="muted pix-nota s12">${ic('cadeado', 14)}${D.perfil.pix ? `Chave Pix na cobrança: ${esc(D.perfil.pix)} · <button type="button" class="link" data-acao="racha-pix">Mudar</button>` : `<button type="button" class="link" data-acao="racha-pix">Colocar sua chave Pix e receber por QR</button>`}</p>`;
}
function abaRoles() {
  const D = S.D, h = hojeISO(), mes = mesDe(h), roles = D.roles.filter(r => !r.fechado), fechados = D.roles.filter(r => r.fechado).slice(-10).reverse();
  const cardPartilha = p => { const m = partilhaDoMes(p, mes), cedo = +h.slice(8) < diaDaPartilha(p, mes);
    return `<li class="card s6 pt"><div class="rc-cab"><span class="acao-ic">${ic('calendario', 20)}</span><div><strong>${esc(p.nome)}</strong><small>${fmt(p.valor)} por mês, dia ${p.dia} · ${fmt(m.parte)} de cada</small></div><button type="button" class="btn btn-icone" data-acao="partilha-editar" data-id="${p.id}" aria-label="Editar ${esc(p.nome)}">${ic('editar', 18)}</button></div>
      <p class="pt-rot">Em ${nomeMes(mes)}${cedo ? ` (cobra a partir do dia ${diaDaPartilha(p, mes)})` : ''}:</p>
      <ul class="chips">${p.pessoas.map(n => { const ok = m.pagos.includes(n); return `<li><button type="button" class="chip${ok ? ' on' : ''}" aria-pressed="${ok}" data-acao="partilha-pagou" data-id="${p.id}" data-pessoa="${esc(n)}">${ic(ok ? 'ok' : 'relogio', 16)}${esc(n)}<span class="sr-only">${ok ? ': já pagou' : ': ainda não pagou'}</span></button></li>`; }).join('')}</ul>
      ${m.faltam.length ? `<div class="pt-ac"><a class="btn" href="${wa(`Oi! Já caiu ${esc(p.nome)} de ${nomeMes(mes)}: ${fmt(m.parte)} a sua parte.${pix(m.parte)}`)}" target="_blank" rel="noopener">${ic('conversa', 18)}Cobrar ${m.faltam.length === 1 ? esc(m.faltam[0]) : plural(m.faltam.length, 'pessoa', 'pessoas')}</a>${botaoQr(m.parte, p.nome)}</div>` : `<p class="pt-ok">${ic('ok', 16)}Todo mundo pagou este mês.</p>`}</li>`; };
  const cardRole = r => { const v = r.tipo === 'vaquinha' && vaquinha(r), a = !v && acertoRole(r), n = r.pessoas.length + 1, cada = v ? v.cota : a.total / n;
    return `<li class="card s6 am-role"><div class="rc-cab"><span class="acao-ic">${ic(v ? 'presente' : 'festa', 24)}</span><div><strong>${esc(r.nome)}</strong><small>${v ? 'Vaquinha' : 'Rolê'} · ${plural(n, 'pessoa', 'pessoas')}</small></div></div>
      <p class="dz-num"><strong class="m">${fmt0(v ? v.juntou : a.total)}</strong><span>${v ? `de ${M(v.alvo)}` : `em ${plural(r.contas.length, 'conta', 'contas')}`}</span></p>${v ? `<div class="barra" role="img" aria-label="${Math.round(v.juntou / (v.alvo || 1) * 100)}% da vaquinha"><i style="width:${Math.min(100, v.juntou / (v.alvo || 1) * 100).toFixed(1)}%"></i></div>` : ''}<p class="muted">${M(cada)} para cada um${v && v.faltam.length ? `. Falta ${v.faltam.length === 1 ? esc(v.faltam[0]) : plural(v.faltam.length, 'pessoa', 'pessoas')}` : ''}.</p>
      <button type="button" class="btn" data-ir="role" data-arg="${r.id}" aria-label="Abrir: ${esc(r.nome)}">Abrir</button></li>`; };
  const junto = roles.reduce((t, r) => t + (r.tipo === 'vaquinha' ? r.alvo || 0 : acertoRole(r).total), 0), falta = D.partilhas.reduce((t, p) => t + partilhaDoMes(p, mes).aReceber, 0), tudo = roles.length + D.partilhas.length;
  const st = (t, x) => `<div><dt>${t}</dt><dd class="m">${x}</dd></div>`;
  const heroi = `<section class="card cartao-roxo s12 g-heroi g-azul" aria-labelledby="hRo"><div class="gh-txt">${tudo ? `<h2 id="hRo" class="rotulo">Rolês e vaquinhas abertos</h2><div class="valor-heroi" style="--n:${fmt0(junto).length}"><span class="m">${fmt0(junto)}</span></div><p class="heroi-frase">Todo mundo paga a sua parte, e ninguém fica no prejuízo.</p>
      <dl class="heroi-stats">${st('Rolês', roles.filter(r => r.tipo !== 'vaquinha').length)}${st('Vaquinhas', roles.filter(r => r.tipo === 'vaquinha').length)}${st('Falta receber', fmt0(falta))}</dl>` : `<h2 id="hRo" class="dz-perg">Vai ter rolê?</h2><p class="heroi-frase">Cada um paga uma coisa, e o Tino diz quem passa quanto para quem no final.</p>`}</div>${tinoVivo(tudo ? .6 : .2)}</section>`;
  return `${heroi}${tiles(ACOES.slice(3))}${roles.length ? `<h2 class="g-tit s12">Rolês e vaquinhas</h2><ul class="s12 am-cartoes">${roles.map(cardRole).join('')}</ul>` : ''}${D.partilhas.length ? `<h2 class="g-tit s12">Assinaturas divididas</h2><ul class="s12 am-cartoes partilhas">${D.partilhas.map(cardPartilha).join('')}</ul>` : ''}
    ${fechados.length ? `<details class="mais card s12"><summary>Já fechados (${fechados.length})</summary><ul class="racha-pagos">${fechados.map(r => `<li><span>${esc(r.nome)} · ${r.tipo === 'vaquinha' ? 'vaquinha' : 'rolê'}</span><span>${dm(r.fechado)}</span><button type="button" class="link" data-ir="role" data-arg="${r.id}">Ver</button></li>`).join('')}</ul></details>` : ''}`;
}

/* ---------- racha ---------- */
export function abrirRacha() {
  abrirDialogo('Dividir uma conta', 'O Tino faz a conta e guarda quem deve.', `<form data-form="racha" novalidate>
    <fieldset class="rc-modo"><legend class="sr-only">Como dividir</legend>${[['igual', 'Partes iguais'], ['consumo', 'O que cada um consumiu']].map(([v, t]) => `<label class="chip-radio"><input type="radio" name="rc-modo" value="${v}"${v === 'igual' ? ' checked' : ''}><span>${t}</span></label>`).join('')}</fieldset>
    <div class="campos c2">
    ${campo({ id: 'rc-total', rotulo: 'Quanto foi a conta', tipo: 'dinheiro', ph: '0', attrs: 'data-foco' })}
    ${campo({ id: 'rc-motivo', rotulo: 'Do quê', ph: 'Ex.: pizza de sexta', attrs: 'maxlength="60"' })}
    ${campo({ id: 'rc-pessoas', rotulo: 'Com quem você dividiu', ph: 'Ex.: Ana, Bruno', dica: 'separe os nomes por vírgula', attrs: 'maxlength="200"', classe: 'inteiro' })}</div>
    <div id="rcItens" hidden></div>
    <div class="muted" id="rcConta" role="status"></div>
    <div class="campos c2 rc-minha"><label class="caixa-check"><input type="checkbox" id="rc-anotar" checked><span>Anotar a minha parte nos gastos</span></label>
    ${campoCat('rc-cat', 'Categoria da minha parte', 'delivery')}</div>
    ${pe('Dividir')}`);
}
/* ---------- pelo que cada um consumiu ----------
   Um item sem ninguém marcado é de todo mundo. O rascunho fica guardado enquanto o app está aberto: fechar sem querer não perde a conta. */
let CONTA = null, temFoto = false;
const novoItem = () => ({ nome: '', valor: '', quem: [] });
const porItem = () => $('input[name=rc-modo]:checked')?.value === 'consumo';
const naMesa = () => nomes($('#rc-pessoas')?.value || '');
const deQuem = (i, P) => ['eu', ...P].filter(p => i.quem.includes(chave(p)));
const chipsDoItem = (i, n, P) => { const q = deQuem(i, P); return `<button type="button" class="chip${q.length ? '' : ' on'}" aria-pressed="${!q.length}" data-acao="rc-quem" data-i="${n}" data-p="">Todo mundo</button>${['eu', ...P].map(p => `<button type="button" class="chip${q.includes(p) ? ' on' : ''}" aria-pressed="${q.includes(p)}" data-acao="rc-quem" data-i="${n}" data-p="${esc(chave(p))}">${esc(nomeDe(p))}</button>`).join('')}`; };
function pintarItens(foco) {
  const P = naMesa(), c = $('#rcItens');
  c.innerHTML = `${temFoto ? botoesFoto() : ''}${CONTA.li ? `<div class="rc-li${CONTA.li.ok ? ' ok' : ''}" role="status">${ic(CONTA.li.ok ? 'ok' : 'alerta', 18)}<p>${CONTA.li.t}</p></div>` : ''}<h3 class="rc-h">O que veio na conta</h3><ul class="rc-itens">${CONTA.itens.map((i, n) => `<li><div class="rc-item"><div class="campo"><input type="text" id="rc-in-${n}" data-i="${n}" data-c="nome" value="${esc(i.nome)}" placeholder="${n ? 'Ex.: chope' : 'Ex.: porção'}" maxlength="40" autocomplete="off" aria-label="Item ${n + 1}: o que foi"></div>
      <div class="campo"><div class="moeda"><span aria-hidden="true">R$</span><input type="text" inputmode="decimal" id="rc-iv-${n}" data-i="${n}" data-c="valor" value="${esc(i.valor)}" placeholder="0" autocomplete="off" aria-label="Item ${n + 1}: valor"></div></div>
      <button type="button" class="btn btn-icone" data-acao="rc-item-tira" data-i="${n}" aria-label="Tirar o item ${n + 1}">${ic('xis', 18)}</button></div>
      <div class="chips rc-quem" role="group" aria-label="Quem consumiu o item ${n + 1}">${chipsDoItem(i, n, P)}</div>${i.duvida !== undefined ? `<div class="rc-duv" role="group" aria-label="Preço do item ${n + 1}"><p>${ic('alerta', 16)}Qual é o preço na notinha?</p>${[...new Set([parseValor(i.valor), i.duvida])].filter(v => v > 0).map(v => `<button type="button" class="chip" data-acao="rc-preco" data-i="${n}" data-v="${v}">${fmt(v)}</button>`).join('')}</div>` : ''}${i.qtd > 1 ? `<button type="button" class="link rc-sep" data-acao="rc-separa" data-i="${n}">São ${i.qtd}. Separar para cada um marcar o seu</button>` : ''}</li>`).join('')}</ul>
    <div class="rc-pe"><button type="button" class="btn" data-acao="rc-item-mais">${ic('mais', 18)}Mais um item</button>${campo({ id: 'rc-taxa', rotulo: 'Taxa de serviço', tipo: 'numero', suf: '%', valor: CONTA.taxa, ph: '0', attrs: 'maxlength="4"' })}</div>`;
  if (foco) $(foco)?.focus();
  mexeuRacha();
}
export function modoRacha() {
  const c = porItem(), t = $('#rc-total').closest('.campo'); t.hidden = c; $('#rcItens').hidden = !c; $('#rc-motivo').closest('.campo').classList.toggle('inteiro', c);
  if (!c) return mexeuRacha();
  CONTA ||= { itens: [novoItem()], taxa: '10', pessoas: '', motivo: '' };
  if (!$('#rc-pessoas').value) $('#rc-pessoas').value = CONTA.pessoas; if (!$('#rc-motivo').value) $('#rc-motivo').value = CONTA.motivo;
  const v = $('#rc-total').value; if (v && CONTA.itens.length === 1 && !CONTA.itens[0].valor) CONTA.itens[0].valor = v;
  $('#rcItens').onkeydown = ev => {   // Enter anda para o próximo campo, em vez de fechar a conta pela metade
    const d = ev.target.dataset; if (ev.key !== 'Enter' || !d.c) return; ev.preventDefault();
    if (d.c === 'nome') return $(`#rc-iv-${d.i}`).focus();
    if (+d.i < CONTA.itens.length - 1) return $(`#rc-in-${+d.i + 1}`).focus();
    if (ev.target.value.trim()) maisItem();
  };
  pintarItens();
  leNotinha().then(v => { if (v && !temFoto) { temFoto = true; if (porItem() && !$('#rcItens').contains(document.activeElement)) pintarItens(); else if (porItem()) pintarItens(`#${document.activeElement.id}`); } });
}
/* no celular são dois: capture abre a câmera direto, e sem ele abre a galeria (há Android que não oferece a câmera). No computador, só o arquivo */
const botoesFoto = () => {
  const b = (id, i, t, x = '') => `<label class="btn arq">${ic(i, 20)}${t}<input type="file" id="${id}" accept="image/*"${x}></label>`;
  return `<h3 class="rc-h">${CONTA.li ? 'Ler outra notinha' : 'Ler os itens da notinha'}</h3><div class="rc-foto">${matchMedia('(pointer: coarse)').matches ? b('rc-foto', 'camera', 'Tirar foto', ' capture="environment"') + b('rc-galeria', 'galeria', 'Galeria') : b('rc-galeria', 'galeria', 'Escolher a foto')}</div>`;
};
/* a foto da notinha: a IA só copia, aqui a soma é conferida e quem marca é a pessoa */
export async function fotoDaConta(t) {
  const f = t.files[0]; t.value = ''; if (!f) return;
  try {
    const n = await lerFotoNotinha(f); if (!CONTA || !porItem()) return;
    const r = conferirNotinha(n), tinha = CONTA.itens.filter(i => i.nome.trim() || i.valor.trim()), cabem = r.itens.slice(0, 40 - tinha.length);
    CONTA.itens = [...tinha, ...cabem.map(i => ({ nome: i.nome, valor: valorInput(i.valor), quem: [], qtd: i.qtd > 1 && i.qtd <= 12 ? i.qtd : 0, duvida: i.duvida }))]; if (!CONTA.itens.length) CONTA.itens.push(novoItem());
    if (!tinha.length && (r.taxa || r.bate)) CONTA.taxa = valorInput(r.pct);
    if (!$('#rc-motivo').value && n.lugar) $('#rc-motivo').value = n.lugar;
    const duv = cabem.filter(i => i.duvida !== undefined).length, resto = [r.desconto ? `Ela tem ${fmt(r.desconto)} de desconto, que o Tino não tirou: diminua no item certo.` : '', n.ruins.length ? `Não li: ${esc(n.ruins.slice(0, 3).join('; '))}.` : '', n.cortou || n.sobra || cabem.length < r.itens.length ? 'Pode ter ficado item de fora.' : ''].filter(Boolean).join(' '), mais = [duv ? `Fiquei em dúvida no preço de ${plural(duv, 'item', 'itens')}, que ${duv > 1 ? 'estão marcados' : 'está marcado'}.` : '', resto].filter(Boolean).join(' '), li = `Li ${plural(cabem.length, 'item', 'itens')}.`;
    const diz = m => ({ ok: r.bate === true && !m && n.duas !== false, t: `${li} ${r.bate ? `A soma bate com a notinha: ${fmt(r.total || r.certo)}.` : r.bate === false ? `Eles somam ${fmt(r.soma)}, e a notinha dá ${fmt(r.certo)}. Confira os valores.` : 'Confira com a notinha.'} ${m || (r.bate ? 'Dê uma olhada nos preços e toque em quem pediu cada um.' : '')}` });
    /* resolvida a última dúvida, volta o que a soma diz; se ela não batia, a pessoa mudou os valores e o recado antigo não vale mais */
    CONTA.li = { ...diz(mais), depois: duv ? r.bate === false ? { ok: false, t: `Confira se o total abaixo é o da notinha: ${fmt(r.total || r.certo)}. ${resto}` } : diz(resto) : null };
    pintarItens(); $('.rc-li')?.scrollIntoView({ block: 'nearest' });
  } catch (e) { toast(e.message, e.calmo ? 'ok' : 'erro'); }
}
export function separar(n) {
  const i = CONTA.itens[n], v = parseValor(i.valor); if (!(v > 0)) return toast('Coloque o valor antes de separar.', 'erro');
  if (CONTA.itens.length + i.qtd - 1 > 40) return toast('O limite é de 40 itens por conta.', 'erro');
  CONTA.itens.splice(n, 1, ...separarItem(v, i.qtd).map(x => ({ nome: i.nome, valor: valorInput(x), quem: [...i.quem], ...(i.duvida !== undefined ? { duvida: 0 } : {}) }))); pintarItens(); $$('.rc-quem')[n]?.querySelector('button')?.focus();
}
export function mexeuItem(t) {
  const i = CONTA.itens[+t.dataset.i]; i[t.dataset.c] = t.value;
  if (t.dataset.c === 'valor' && i.duvida !== undefined) { delete i.duvida; $('.rc-duv', t.closest('.rc-item'))?.remove(); }   /* a pessoa já conferiu */
  mexeuRacha();
}
export function precoCerto(n, v) { const i = CONTA.itens[n]; i.valor = valorInput(v); delete i.duvida; const d = CONTA.itens.filter(x => x.duvida !== undefined).length; if (!d && CONTA.li?.depois) CONTA.li = CONTA.li.depois; pintarItens(`#rc-iv-${n}`); }
export function maisItem() { if (CONTA.itens.length >= 40) return toast('O limite é de 40 itens por conta.', 'erro'); CONTA.itens.push(novoItem()); pintarItens(`#rc-in-${CONTA.itens.length - 1}`); }
export function tirarItem(n) { CONTA.itens.splice(n, 1); if (!CONTA.itens.length) CONTA.itens.push(novoItem()); pintarItens(`#rc-in-${Math.min(n, CONTA.itens.length - 1)}`); }
export function quemConsumiu(n, p) {
  const i = CONTA.itens[n], P = naMesa(), q = deQuem(i, P).map(chave); i.quem = !p ? [] : q.includes(p) ? q.filter(x => x !== p) : [...q, p];
  const c = $$('.rc-quem')[n]; c.innerHTML = chipsDoItem(i, n, P); $(`[data-p="${CSS.escape(p)}"]`, c)?.focus(); mexeuRacha();
}
const lerTaxa = () => parseValor($('#rc-taxa')?.value || '');
/* a conta com o que já dá para somar */
function contaPorItem(P) {
  const L = CONTA.itens.map(i => ({ nome: i.nome.trim(), valor: parseValor(i.valor), quem: deQuem(i, P) })).filter(i => i.valor > 0), t = lerTaxa();
  return { L, ...porConsumo(L, P, t > 0 && t <= 30 ? t : 0) };
}
export function mexeuRacha() {
  if (porItem()) {
    const P = naMesa(), o = $('#rcConta'); CONTA.pessoas = $('#rc-pessoas').value; CONTA.motivo = $('#rc-motivo').value; CONTA.taxa = $('#rc-taxa')?.value ?? CONTA.taxa;
    const quem = P.map(chave).join(); if ($('#rcItens').dataset.quem !== quem) { $('#rcItens').dataset.quem = quem; $$('.rc-quem').forEach((c, n) => { c.innerHTML = chipsDoItem(CONTA.itens[n], n, P); }); }
    const r = contaPorItem(P);
    o.innerHTML = !(r.total > 0) ? '' : !P.length ? 'Agora escreva com quem você dividiu.' : `<dl class="rc-partes">${['eu', ...P].map(p => `<div><dt>${esc(nomeDe(p))}</dt><dd class="m">${fmt(r.partes[p])}</dd></div>`).join('')}<div class="rc-tot"><dt>Total${r.taxa ? `, com ${fmt(r.taxa)} de taxa` : ''}</dt><dd class="m">${fmt(r.total)}</dd></div></dl>`;
    return;
  }
  const t = parseValor($('#rc-total')?.value || ''), n = nomes($('#rc-pessoas')?.value || '').length, o = $('#rcConta'); if (!o) return;
  o.textContent = t > 0 && n ? `${n + 1} pessoas contando com você: ${fmt(t / (n + 1))} para cada uma.` : '';
}
function salvarConsumo(f) {
  const D = S.D, P = naMesa(), motivo = $('#rc-motivo').value.trim(), t = lerTaxa(), e = {};
  if (!P.length) e['rc-pessoas'] = 'Escreva pelo menos um nome.';
  CONTA.itens.forEach((i, n) => { const v = parseValor(i.valor); if ((i.nome.trim() || i.valor.trim() || CONTA.itens.length === 1) && (!(v > 0) || v > 1e6)) e[`rc-iv-${n}`] = 'Coloque o valor.'; });
  if (!Object.keys(e).length && !CONTA.itens.some(i => parseValor(i.valor) > 0)) e['rc-iv-0'] = 'Coloque o valor.';
  if (!(t >= 0 && t <= 30)) e['rc-taxa'] = 'De 0 a 30.';
  if (mostrarErros(f, e)) return;
  const { L, partes, total } = contaPorItem(P), h = hojeISO(), minha = partes.eu, anotar = $('#rc-anotar').checked && minha > 0, cat = $('#rc-cat').value;
  const cobra = P.filter(p => partes[p] > 0).map(p => ({ p, v: partes[p], itens: L.filter(i => !i.quem.length || i.quem.includes(p)).map(i => i.nome).filter(Boolean), taxa: t > 0 }));
  if (!cobra.length) return toast('Nessa conta, só você consumiu. Não há o que cobrar.', 'erro');
  mudou(`Conta de ${fmt(total)} dividida.`, () => {
    guardarRacha(D, cobra.map(c => ({ id: novoId(), pessoa: c.p, valor: c.v, motivo, data: h, pago: null, tipo: 'racha', prazo: null })));
    if (anotar) anotarGasto(D, minha, cat, motivo ? `Racha: ${motivo}` : 'Racha');
  }, { fechar: false });
  CONTA = null; COBRA = { motivo, L: cobra, minha, anotar }; abrirCobrancas();
}
/* a mesa ainda está junta: um Pix para cada pessoa, já com o valor dela */
let COBRA = null;
const oQueFoi = c => [...c.itens, ...(c.taxa ? ['taxa'] : [])].join(', ');
const recado = c => `Oi, ${c.p}! A sua parte de ${COBRA.motivo || 'a conta'} ficou ${fmt(c.v)}${c.itens.length ? ` (${oQueFoi(c)})` : ''}.${pix(c.v)}`;
export function abrirCobrancas() {
  if (!COBRA) return;
  abrirDialogo('Cada um paga o seu', COBRA.motivo ? esc(COBRA.motivo) : '', `<ul class="rc-cobra">${COBRA.L.map((c, i) => `<li>${ini(c.p)}<span class="am-txt"><strong>${esc(c.p)}</strong><small>${esc(oQueFoi(c))}</small></span><strong class="m rc-v">${fmt(c.v)}</strong><div class="rc-bts"><button type="button" class="btn btn-primario" data-acao="cobra-qr" data-i="${i}" aria-label="QR do Pix de ${esc(c.p)}">${ic('celular', 18)}QR do Pix</button><a class="btn" href="${wa(recado(c))}" target="_blank" rel="noopener" aria-label="Mandar para ${esc(c.p)} no WhatsApp">${ic('conversa', 18)}WhatsApp</a></div></li>`).join('')}</ul>
    <p class="muted">${COBRA.minha > 0 ? `A sua parte: ${fmt(COBRA.minha)}${COBRA.anotar ? ', já anotada nos seus gastos' : ''}. ` : ''}Quem pagar, marque em Dividir.</p>`);
}
export const qrDaCobranca = i => { const c = COBRA?.L[i]; if (c) abrirQr(c.v, COBRA.motivo || 'a conta', 1, i); };
function salvarRacha(f) {
  if (porItem()) return salvarConsumo(f);
  const D = S.D, t = parseValor($('#rc-total').value), P = nomes($('#rc-pessoas').value), motivo = $('#rc-motivo').value.trim(), e = {};
  if (!(t > 0) || t > 1e7) e['rc-total'] = 'Coloque o valor da conta.';
  if (!P.length) e['rc-pessoas'] = 'Escreva pelo menos um nome.';
  if (mostrarErros(f, e)) return;
  const parte = Math.floor(t / (P.length + 1) * 100) / 100, minha = Math.round((t - parte * P.length) * 100) / 100, h = hojeISO(), anotar = $('#rc-anotar').checked, cat = $('#rc-cat').value;
  mudou(`${P.length === 1 ? P[0] : plural(P.length, 'pessoa', 'pessoas')} ${P.length === 1 ? 'deve' : 'devem'} ${fmt(parte)}${P.length > 1 ? ' cada' : ''}.`, () => {
    guardarRacha(D, P.map(p => ({ id: novoId(), pessoa: p, valor: parte, motivo, data: h, pago: null, tipo: 'racha', prazo: null })));
    if (anotar) anotarGasto(D, minha, cat, motivo ? `Racha: ${motivo}` : 'Racha');
  }, { fechar: false });
  abrirQr(parte, motivo || 'a conta', P.length);   // a mesa ainda está junta: já mostra o QR
}
export const pagou = (pessoa, lado = 'me') => mudou((oQueAcerta(S.D.racha, pessoa, lado) || []).some(([r, q]) => r.valor - q > .005) ? (lado === 'devo' ? `Parcela paga para ${pessoa}.` : `${pessoa} pagou uma parcela.`) : lado === 'devo' ? `Pago para ${pessoa}. Uma conta a menos!` : `${pessoa} pagou. Menos uma cobrança!`, () => {
  /* com parcelas, um toque paga uma; sem, paga tudo. O que veio do bot e ainda não era gasto vira gasto agora */
  const h = hojeISO(); for (const [r, q] of oQueAcerta(S.D.racha, pessoa, lado) || []) { if (r.gasta) anotarGasto(S.D, q, S.D.orcamento.some(c => c.id === r.gasta) ? r.gasta : 'outros', `${r.motivo ? r.motivo.charAt(0).toUpperCase() + r.motivo.slice(1) + ', ' : ''}${r.pessoa}`); baixar(r, q, h); }
});
export const apagarRacha = id => mudou('Apagado.', () => { S.D.racha = S.D.racha.filter(r => r.id !== id); });
export const desfazerPago = id => mudou('Voltou para a lista.', () => { const r = S.D.racha.find(x => x.id === id); if (r) { r.pago = null; if (r.n) r.feitas = r.n - 1; } });
export function abrirPix() {
  ESPERA = null; formPix('Sua chave Pix', 'O Tino monta o QR e o copia e cola com o valor certo.');
}
let ESPERA = null;   // o QR que a pessoa queria ver quando faltou a chave
const formPix = (t, s) => abrirDialogo(t, s, `<form data-form="pix" novalidate>${campo({ id: 'px-chave', rotulo: 'Chave Pix', valor: S.D.perfil.pix, ph: 'celular, CPF, e-mail ou aleatória', dica: 'Quem for pagar vê essa chave. Ela não passa por nenhuma empresa.', attrs: 'maxlength="80"' })}${pe('Salvar', ESPERA ? '<button type="button" class="btn" data-acao="fechar-dialogo">Agora não</button>' : '')}`);
function salvarPix(f) {
  const v = $('#px-chave').value.trim(), c = lerChave(v), q = ESPERA; if (mostrarErros(f, { 'px-chave': v || q ? c.erro : '' })) return;
  ESPERA = null; mudou(v ? 'Chave salva.' : 'Chave tirada da cobrança.', () => { S.D.perfil.pix = v ? c.mostra : ''; }, { fechar: !q }); if (q) abrirQr(...q);
}
/* o QR com o valor: quem lê no app do banco só confere e confirma. n > 1: o mesmo QR serve para todos */
export function abrirQr(valor, de, n = 1, i = null) {
  const c = i != null && COBRA?.L[i], cod = codigoPix(valor); if (!cod) { ESPERA = [valor, de, n, i]; return formPix('Receba na hora por Pix', S.D.perfil.pix ? 'O Tino não reconheceu a chave que está salva. Confira para montar o QR.' : `Coloque a sua chave uma vez e o Tino mostra o QR de ${fmt(valor)}.`); }
  abrirDialogo(`Pix de ${fmt(valor)}`, c ? `Para ${esc(c.p)} pagar.` : n > 1 ? `De ${esc(de)}. O mesmo QR serve para as ${n} pessoas.` : `De ${esc(de)}.`, `<div class="qrp"><div class="qrp-q">${qrSvg(cod, `QR Code do Pix de ${fmt(valor)}`)}</div>
    <p><strong>Aponte a câmera pelo app do banco</strong><span class="muted">Pix, depois Ler QR Code. O valor já vem pronto: é só conferir o nome e confirmar.</span></p>
    <div class="qrp-ac"><a class="btn btn-primario" href="${wa(c ? recado(c) : `Oi! ${n > 1 ? 'A parte de cada um' : 'Ficou'} de ${de}: ${fmt(valor)}.${pix(valor)}`)}" target="_blank" rel="noopener">${ic('conversa', 18)}Mandar no WhatsApp</a><button type="button" class="btn" data-acao="pix-copiar" data-codigo="${esc(cod)}">${ic('copiar', 18)}Copia e cola</button>${c ? `<button type="button" class="btn" data-acao="cobra-lista">${ic('voltar', 18)}Voltar para a lista</button>` : ''}</div>
    <p class="muted pequeno">Vai para ${esc(lerChave(S.D.perfil.pix).mostra)}. <button type="button" class="link" data-acao="racha-pix">Mudar</button> Quando o Pix cair no seu banco, marque "Pagou" aqui.</p></div>`);
}
/* o cartão do Perfil: só a própria pessoa vê, a chave não vai para os amigos (ver paraEnviar em ../perfil.js) */
export function cartaoPix() {
  const c = lerChave(S.D.perfil.pix), tem = !!S.D.perfil.pix, cod = c.chave && copiaECola(c.chave, null, S.D.perfil.nome);
  return `<section class="card s5 pf-pix" aria-labelledby="hPx"><div class="card-cab"><h2 id="hPx">Meu Pix</h2>${tem ? '<button type="button" class="link" data-acao="racha-pix">Mudar</button>' : ''}</div>
    <div class="pf-pix-l">${cod ? `<span class="pf-qr" aria-hidden="true">${qrSvg(cod, '')}</span>` : ''}<div>${tem ? `<p class="pf-chave-pix"><strong class="m">${esc(c.mostra || S.D.perfil.pix)}</strong></p>` : '<p>Cadastre a sua chave uma vez. Na hora de cobrar, o QR já sai com o valor certo.</p>'}
      <p class="muted pf-so">${ic('cadeado', 16)}<span>Só você vê aqui. A chave aparece para quem você cobrar.</span></p></div></div>
    <button type="button" class="btn btn-largo" data-acao="${tem ? 'pix-meu' : 'racha-pix'}">${ic('celular', 18)}${tem ? 'Mostrar o meu QR' : 'Cadastrar o meu Pix'}</button></section>`;
}
export function abrirMeuQr() {
  const c = lerChave(S.D.perfil.pix), cod = c.chave && copiaECola(c.chave, null, S.D.perfil.nome); if (!cod) { ESPERA = null; return formPix('Sua chave Pix', 'O Tino não reconheceu a chave que está salva. Confira para montar o QR.'); }
  abrirDialogo('Meu Pix', 'Quem paga escolhe o valor.', `<div class="qrp"><div class="qrp-q">${qrSvg(cod, 'QR Code do seu Pix, sem valor')}</div>
    <p><strong>Aponte a câmera pelo app do banco</strong><span class="muted">Para cobrar um valor certo, use Dividir com amigos.</span></p>
    <div class="qrp-ac"><button type="button" class="btn btn-primario" data-acao="pix-copiar" data-codigo="${esc(cod)}">${ic('copiar', 18)}Copia e cola</button></div>
    <p class="muted pequeno">Vai para ${esc(c.mostra)}.</p></div>`);
}
export const copiarPix = b => navigator.clipboard?.writeText(b.dataset.codigo).then(() => toast('Código copiado. É só colar no app do banco.', 'ok'), () => toast('Não consegui copiar. Mande pelo WhatsApp.', 'erro'));

/* ---------- emprestei e fiquei devendo ---------- */
const vezes = id => Math.floor(parseValor($(id)?.value || '') || 1);
/* em parcelas, o prazo é o da próxima: a data escolhida ou daqui a um mês */
const emVezes = (id, v, prazo) => { const n = vezes(id); if (!(n >= 2)) return { prazo }; const p = prazo || mesQueVem(hojeISO()); return { prazo: p, n, feitas: 0, parcela: Math.ceil(v / n * 100 - 1e-6) / 100, dia: +p.slice(8) }; };
export function abrirEmprestei() {
  abrirDialogo('Emprestei dinheiro', 'O Tino lembra você na data combinada e deixa a cobrança pronta.', `<form data-form="emprestei" novalidate><div class="campos c2">
    ${campo({ id: 'em-pessoa', rotulo: 'Para quem', ph: 'Ex.: Diego', attrs: 'maxlength="40"' })}
    ${campo({ id: 'em-valor', rotulo: 'Quanto', tipo: 'dinheiro', ph: '0' })}
    ${campo({ id: 'em-n', rotulo: 'Em quantas vezes', tipo: 'inteiro', ph: '1', dica: 'uma por mês' })}
    ${campo({ id: 'em-prazo', rotulo: 'Combinou de devolver até', tipo: 'date', dica: 'opcional' })}
    ${campo({ id: 'em-motivo', rotulo: 'Para quê', ph: 'opcional', attrs: 'maxlength="60"' })}</div>${pe('Guardar')}`);
}
function salvarEmprestei(f) {
  const n = nomes($('#em-pessoa').value)[0], v = parseValor($('#em-valor').value), prazo = $('#em-prazo').value || null, e = {};
  if (!n) e['em-pessoa'] = 'Para quem foi?';
  if (!(v > 0) || v > 1e7) e['em-valor'] = 'Coloque o valor.';
  if (vezes('#em-n') > 120) e['em-n'] = 'No máximo 120.';
  if (prazo && prazo < hojeISO()) e['em-prazo'] = 'A data já passou.';
  if (mostrarErros(f, e)) return;
  mudou(`${n} te deve ${fmt(v)}.${prazo ? ` O Tino lembra em ${dm(prazo)}.` : ''}`, () => guardarRacha(S.D, [{ id: novoId(), pessoa: n, valor: v, motivo: $('#em-motivo').value.trim() || 'empréstimo', data: hojeISO(), pago: null, tipo: 'emprestei', ...emVezes('#em-n', v, prazo) }]));
}
export function abrirDevo() {
  abrirDialogo('Fiquei devendo', 'Alguém pagou por você? O Tino lembra de devolver.', `<form data-form="devo" novalidate><div class="campos c2">
    ${campo({ id: 'dv-pessoa', rotulo: 'Para quem você deve', ph: 'Ex.: Carol', attrs: 'maxlength="40"' })}
    ${campo({ id: 'dv-valor', rotulo: 'Quanto', tipo: 'dinheiro', ph: '0' })}
    ${campo({ id: 'dv-motivo', rotulo: 'Do quê', ph: 'Ex.: ingresso do cinema', attrs: 'maxlength="60"' })}
    ${campo({ id: 'dv-n', rotulo: 'Em quantas vezes', tipo: 'inteiro', ph: '1', dica: 'uma por mês' })}
    ${campo({ id: 'dv-prazo', rotulo: 'Pagar até', tipo: 'date', dica: 'opcional' })}</div>
    <div class="campos c2 rc-minha"><label class="caixa-check"><input type="checkbox" id="dv-anotar" checked><span>Anotar nos meus gastos</span></label>${campoCat('dv-cat', 'Categoria')}</div>${pe('Guardar')}`);
}
function salvarDevo(f) {
  const D = S.D, n = nomes($('#dv-pessoa').value)[0], v = parseValor($('#dv-valor').value), motivo = $('#dv-motivo').value.trim(), e = {};
  if (!n) e['dv-pessoa'] = 'Para quem?';
  if (!(v > 0) || v > 1e7) e['dv-valor'] = 'Coloque o valor.';
  if (mostrarErros(f, e)) return;
  if (vezes('#dv-n') > 120) return mostrarErros(f, { 'dv-n': 'No máximo 120.' });
  mudou(`Você deve ${fmt(v)} para ${n}.`, () => {
    guardarRacha(D, [{ id: novoId(), pessoa: n, valor: v, motivo, data: hojeISO(), pago: null, tipo: 'devo', ...emVezes('#dv-n', v, $('#dv-prazo').value || null) }]);
    if ($('#dv-anotar').checked) anotarGasto(D, v, $('#dv-cat').value, motivo || `Pago por ${n}`);
  });
}

/* ---------- rolê e vaquinha ---------- */
export function abrirRole(tipo = 'role') {
  const vq = tipo === 'vaquinha';
  abrirDialogo(vq ? 'Nova vaquinha' : 'Novo rolê', vq ? 'Um valor dividido entre você e os amigos. Você junta e marca quem já mandou.' : 'Anote cada conta e quem pagou. No fim, o Tino diz quem passa Pix para quem.', `<form data-form="role" data-tipo="${tipo}" novalidate><div class="campos c2">
    ${campo({ id: 'ro-nome', rotulo: vq ? 'Para quê' : 'Nome do rolê', ph: vq ? 'Ex.: presente da Bia' : 'Ex.: praia no feriado', attrs: 'maxlength="40"' })}
    ${vq ? campo({ id: 'ro-alvo', rotulo: 'Quanto vai custar', tipo: 'dinheiro', ph: '0' }) : ''}
    ${campo({ id: 'ro-pessoas', rotulo: 'Quem vai junto (sem você)', ph: 'Ex.: Ana, Bruno', dica: 'separe os nomes por vírgula', attrs: 'maxlength="300"', classe: 'inteiro' })}</div>${pe(vq ? 'Criar vaquinha' : 'Criar rolê')}`);
}
function salvarRole(f) {
  const tipo = f.dataset.tipo, nome = $('#ro-nome').value.trim(), P = nomes($('#ro-pessoas').value), alvo = tipo === 'vaquinha' ? parseValor($('#ro-alvo').value) : null, e = {};
  if (!nome) e['ro-nome'] = 'Dê um nome.';
  if (!P.length) e['ro-pessoas'] = 'Escreva pelo menos um nome.';
  if (tipo === 'vaquinha' && (!(alvo > 0) || alvo > 1e7)) e['ro-alvo'] = 'Quanto vai custar, mesmo que aproximado.';
  if (mostrarErros(f, e)) return;
  if (S.D.roles.filter(r => !r.fechado).length >= 15) return toast('Feche algum rolê antes de criar outro.', 'erro');
  const id = novoId();
  mudou(tipo === 'vaquinha' ? `Vaquinha criada: ${fmt(vaquinha({ alvo, pessoas: P, pagos: [] }).cota)} de cada.` : 'Rolê criado. Agora é anotar as contas.', () => {
    S.D.roles.push({ id, tipo, nome, data: hojeISO(), pessoas: P, contas: [], alvo, pagos: [], fechado: null });
    S.D.roles = S.D.roles.slice(-30);
  }, { ir: ['role', id] });
}
export function vRole(id) {
  const D = S.D, r = D.roles.find(x => x.id === id);
  if (!r) return `${topo('Rolê', '')}<section class="card"><p>Esse rolê não existe mais.</p><button type="button" class="btn" data-ir="racha">${ic('voltar', 18)}Voltar para Amigos</button></section>`;
  const volta = `<button type="button" class="btn" data-ir="racha" data-arg="roles">${ic('voltar', 18)}Amigos</button>`, aberto = !r.fechado;
  if (r.tipo === 'vaquinha') {
    const v = vaquinha(r), f = v.alvo ? Math.min(1, v.juntou / v.alvo) : 0;
    return `${topo(esc(r.nome), `Vaquinha · ${fmt(v.cota)} de cada · ${plural(v.n, 'pessoa', 'pessoas')}`, volta)}<div class="tela-pilha entrar">
      <section class="card heroi-area amigos-heroi" aria-labelledby="hVq"><h2 class="rotulo" id="hVq">Juntou até agora</h2><p class="valor-heroi"><span class="m">${fmt0(v.juntou)}</span> <small>de ${fmt0(v.alvo)}</small></p>
        <div class="barra barra-clara" role="img" aria-label="${Math.round(f * 100)}% juntado"><i style="width:${Math.round(f * 100)}%"></i></div><p>${v.completa ? 'Todo mundo mandou. É só comprar!' : `Faltam ${plural(v.faltam.length, 'pessoa', 'pessoas')}.`}</p></section>
      <section class="card" aria-labelledby="hVqP"><h2 id="hVqP">Quem já mandou</h2><ul class="chips chips-grandes"><li><span class="chip on">${ic('ok', 16)}Você</span></li>${r.pessoas.map(n => { const ok = r.pagos.includes(n); return `<li><button type="button" class="chip${ok ? ' on' : ''}" aria-pressed="${ok}" data-acao="vaquinha-pagou" data-id="${r.id}" data-pessoa="${esc(n)}" ${aberto ? '' : 'disabled'}>${ic(ok ? 'ok' : 'relogio', 16)}${esc(n)}<span class="sr-only">${ok ? ': já mandou' : ': ainda não mandou'}</span></button></li>`; }).join('')}</ul>
        ${aberto && v.faltam.length ? `<a class="btn btn-primario btn-largo" href="${wa(`Oi! Vaquinha de ${r.nome}: ${fmt(v.cota)} de cada.${pix(v.cota)}`)}" target="_blank" rel="noopener">${ic('conversa', 18)}Mandar a cobrança no WhatsApp</a><button type="button" class="btn btn-largo" data-acao="pix-qr" data-valor="${v.cota}" data-de="${esc(r.nome)}">${ic('celular', 18)}Mostrar o QR do Pix</button>` : ''}</section>
      ${aberto ? `<div class="linha-acoes"><button type="button" class="btn" data-acao="role-concluir" data-id="${r.id}">${ic('ok', 18)}Concluir a vaquinha</button><button type="button" class="btn btn-perigo" data-acao="role-apagar" data-id="${r.id}">${ic('lixo', 18)}Apagar</button></div>` : `<p class="muted">Concluída em ${fmtData(r.fechado)}.</p>`}</div>`;
  }
  const A = acertoRole(r), comigo = A.pix.filter(p => p.de === 'eu' || p.para === 'eu');
  const linhaPix = p => `<li class="${p.de === 'eu' || p.para === 'eu' ? 'pix-eu' : ''}"><span>${esc(nomeDe(p.de))} passa Pix para ${p.para === 'eu' ? 'você' : esc(p.para)}</span><strong class="m">${fmt(p.valor)}</strong>${aberto && p.para === 'eu' ? `<a class="btn btn-p" href="${wa(`Oi, ${p.de}! Acerto do rolê ${r.nome}: ficou ${fmt(p.valor)} para você me passar.${pix(p.valor)}`)}" target="_blank" rel="noopener" aria-label="Cobrar ${esc(p.de)} no WhatsApp">${ic('conversa', 16)}Cobrar</a><button type="button" class="btn btn-p" data-acao="pix-qr" data-valor="${p.valor}" data-de="${esc(p.de)}" aria-label="QR do Pix para ${esc(p.de)}">QR do Pix</button>` : ''}</li>`;
  return `${topo(esc(r.nome), `Rolê · ${plural(r.pessoas.length + 1, 'pessoa', 'pessoas')}: você, ${esc(r.pessoas.join(', '))}`, volta)}<div class="tela-pilha entrar">
    <section class="card heroi-area amigos-heroi" aria-labelledby="hRo"><div class="am-stats"><div><span class="rotulo" id="hRo">Total do rolê</span><strong class="m am-v">${fmt0(A.total)}</strong><small>${plural(r.contas.length, 'conta', 'contas')}</small></div><div><span class="rotulo">Sua parte</span><strong class="m am-v">${fmt0(A.minhaParte)}</strong><small>você pagou ${fmt0(A.pagou.eu)}</small></div></div></section>
    <section class="card" aria-labelledby="hRoC"><div class="card-cab"><h2 id="hRoC">Contas</h2>${aberto ? `<button type="button" class="btn btn-primario" data-acao="role-conta" data-id="${r.id}">${ic('mais', 18)}Conta</button>` : ''}</div>
      ${r.contas.length ? `<ul class="role-contas">${r.contas.map(c => `<li><span><strong>${esc(c.desc || 'Conta')}</strong><small>pagou: ${esc(nomeDe(c.pagou))}</small></span><span class="m">${fmt(c.valor)}</span>${aberto ? `<button type="button" class="btn btn-icone" data-acao="role-conta-apagar" data-id="${r.id}" data-conta="${c.id}" aria-label="Apagar ${esc(c.desc || 'conta')}">${ic('lixo', 18)}</button>` : ''}</li>`).join('')}</ul>` : `<p class="muted">Gasolina, comida, ingresso: anote cada conta e quem pagou.</p>`}</section>
    ${A.pix.length ? `<section class="card" aria-labelledby="hRoA"><h2 id="hRoA">Acerto</h2><p class="muted">O menor número de Pix para todo mundo ficar quite.</p><ul class="acerto">${A.pix.map(linhaPix).join('')}</ul></section>` : ''}
    ${aberto ? `<div class="linha-acoes">${r.contas.length ? `<button type="button" class="btn btn-primario" data-acao="role-fechar" data-id="${r.id}">${ic('ok', 18)}Fechar o rolê</button>` : ''}<button type="button" class="btn btn-perigo" data-acao="role-apagar" data-id="${r.id}">${ic('lixo', 18)}Apagar</button></div>
      <p class="muted">Ao fechar, ${comigo.length ? 'o que é com você vai para Te devem e Você deve, e' : ''} a sua parte pode ir para os seus gastos.</p>` : `<p class="muted">Fechado em ${fmtData(r.fechado)}.</p>`}</div>`;
}
export function abrirConta(id) {
  const r = S.D.roles.find(x => x.id === id); if (!r) return;
  abrirDialogo('Nova conta do rolê', esc(r.nome), `<form data-form="role-conta" data-id="${r.id}" novalidate><div class="campos c2">
    ${campo({ id: 'rc2-desc', rotulo: 'Do quê', ph: 'Ex.: gasolina', attrs: 'maxlength="40"' })}
    ${campo({ id: 'rc2-valor', rotulo: 'Quanto', tipo: 'dinheiro', ph: '0' })}
    ${seletor({ id: 'rc2-quem', rotulo: 'Quem pagou', opcoes: [['eu', 'Eu'], ...r.pessoas.map(n => [n, n])], valor: 'eu', classe: 'inteiro' })}</div>${pe('Anotar')}`);
}
function salvarConta(f) {
  const r = S.D.roles.find(x => x.id === f.dataset.id), v = parseValor($('#rc2-valor').value);
  if (mostrarErros(f, !(v > 0) || v > 1e7 ? { 'rc2-valor': 'Coloque o valor.' } : {}) || !r) return;
  if (r.contas.length >= 60) return toast('O limite é de 60 contas por rolê.', 'erro');
  mudou('Conta anotada.', () => { r.contas.push({ id: novoId(), desc: $('#rc2-desc').value.trim(), valor: v, pagou: $('#rc2-quem').value }); });
}
export const apagarConta = (id, conta) => mudou('Conta apagada.', () => { const r = S.D.roles.find(x => x.id === id); if (r) r.contas = r.contas.filter(c => c.id !== conta); });
export function abrirFecharRole(id) {
  const r = S.D.roles.find(x => x.id === id); if (!r) return;
  const A = acertoRole(r);
  abrirDialogo('Fechar o rolê', 'Quem te deve e para quem você deve vão para a aba Amigos, prontos para cobrar.', `<form data-form="role-fechar" data-id="${r.id}" novalidate>
    <div class="campos c2 rc-minha"><label class="caixa-check"><input type="checkbox" id="rf-anotar" checked><span>Anotar a minha parte (${fmt(A.minhaParte)}) nos gastos</span></label>${campoCat('rf-cat', 'Categoria')}</div>${pe('Fechar')}`);
}
function fecharRole(f) {
  const D = S.D, r = D.roles.find(x => x.id === f.dataset.id); if (!r) return;
  const A = acertoRole(r), h = hojeISO(), anotar = $('#rf-anotar').checked, cat = $('#rf-cat').value;
  mudou('Rolê fechado. O acerto foi para Amigos.', () => {
    guardarRacha(D, A.pix.filter(p => p.para === 'eu').map(p => ({ id: novoId(), pessoa: p.de, valor: p.valor, motivo: r.nome, data: h, pago: null, tipo: 'racha', prazo: null })));
    guardarRacha(D, A.pix.filter(p => p.de === 'eu').map(p => ({ id: novoId(), pessoa: p.para, valor: p.valor, motivo: r.nome, data: h, pago: null, tipo: 'devo', prazo: null })));
    if (anotar && A.minhaParte > 0) anotarGasto(D, A.minhaParte, cat, `Rolê: ${r.nome}`);
    r.fechado = h;
  }, { ir: ['racha'] });
}
export const vaquinhaPagou = (id, pessoa) => mudou(null, () => { const r = S.D.roles.find(x => x.id === id); if (!r) return; r.pagos = r.pagos.includes(pessoa) ? r.pagos.filter(n => n !== pessoa) : [...r.pagos, pessoa]; });
export const concluirRole = id => mudou('Vaquinha concluída.', () => { const r = S.D.roles.find(x => x.id === id); if (r) r.fechado = hojeISO(); });
export const apagarRole = id => mudou('Apagado.', () => { S.D.roles = S.D.roles.filter(r => r.id !== id); }, { ir: ['racha', 'roles'] });

/* ---------- assinatura dividida ---------- */
export function abrirPartilha(id = null) {
  const p = id && S.D.partilhas.find(x => x.id === id);
  abrirDialogo(p ? 'Editar assinatura' : 'Assinatura dividida', 'Você paga e divide com quem usa junto. Todo mês o Tino lembra de cobrar.', `<form data-form="partilha" data-id="${p?.id || ''}" novalidate><div class="campos c2">
    ${campo({ id: 'pt-nome', rotulo: 'O quê', valor: p?.nome, ph: 'Ex.: streaming, internet da casa', attrs: 'maxlength="40"' })}
    ${campo({ id: 'pt-valor', rotulo: 'Valor por mês', tipo: 'dinheiro', valor: valorInput(p?.valor), ph: '0' })}
    ${campo({ id: 'pt-dia', rotulo: 'Dia da cobrança', tipo: 'numero', valor: p?.dia ?? '', ph: 'Ex.: 10' })}
    ${campo({ id: 'pt-pessoas', rotulo: 'Divide com', valor: p?.pessoas.join(', '), ph: 'Ex.: Ana, Bruno', dica: 'separe os nomes por vírgula', attrs: 'maxlength="300"' })}</div>
    ${pe('Salvar', p ? `<button type="button" class="btn btn-perigo" data-acao="partilha-apagar" data-id="${p.id}">${ic('lixo', 18)}Apagar</button>` : '')}`);
}
function salvarPartilha(f) {
  const D = S.D, p = D.partilhas.find(x => x.id === f.dataset.id), nome = $('#pt-nome').value.trim(), v = parseValor($('#pt-valor').value), dia = Math.round(parseValor($('#pt-dia').value)), P = nomes($('#pt-pessoas').value), e = {};
  if (!nome) e['pt-nome'] = 'Dê um nome.';
  if (!(v > 0) || v > 1e6) e['pt-valor'] = 'Coloque o valor do mês.';
  if (!(dia >= 1 && dia <= 31)) e['pt-dia'] = 'Um dia de 1 a 31.';
  if (!P.length) e['pt-pessoas'] = 'Escreva pelo menos um nome.';
  if (mostrarErros(f, e)) return;
  if (!p && D.partilhas.length >= 20) return toast('O limite é de 20 assinaturas.', 'erro');
  mudou(`${nome}: ${fmt(Math.ceil(v / (P.length + 1) * 100) / 100)} de cada.`, () => {
    if (p) Object.assign(p, { nome, valor: v, dia, pessoas: P, pagos: Object.fromEntries(Object.entries(p.pagos).map(([m, L]) => [m, L.filter(n => P.includes(n))])) });
    else D.partilhas.push({ id: novoId(), nome, valor: v, dia, pessoas: P, pagos: {}, criado: hojeISO() });
  });
}
export const partilhaPagou = (id, pessoa) => mudou(null, () => {
  const p = S.D.partilhas.find(x => x.id === id), m = mesDe(hojeISO()); if (!p) return;
  const L = p.pagos[m] || []; p.pagos[m] = L.includes(pessoa) ? L.filter(n => n !== pessoa) : [...L, pessoa];
});
export const apagarPartilha = id => mudou('Assinatura apagada.', () => { S.D.partilhas = S.D.partilhas.filter(p => p.id !== id); });

/* ---------- posso comprar isso? ---------- */
export function abrirPosso() {
  abrirDialogo('Posso comprar isso?', 'Coloque o preço e veja como fica o seu dia e o seu mês.', `<form data-form="posso" novalidate>
    ${campo({ id: 'pc-preco', rotulo: 'Quanto custa', tipo: 'dinheiro', ph: '0', attrs: 'enterkeyhint="done"' })}
    <div id="pcResp" class="posso-resp" role="status" aria-live="polite"></div>
    <details class="pc-horas"><summary>${ic('ampulheta', 16)}Quantas horas você trabalha por semana?</summary>${campo({ id: 'pc-horas', rotulo: 'Horas por semana', tipo: 'numero', ph: '40', valor: S.D.perfil.horas || '', dica: 'para mostrar o preço em horas do seu trabalho', attrs: 'maxlength="3"' })}</details>
    <div class="dlg-rodape"><button type="button" class="btn" data-acao="posso-desejo">${ic('coracao', 18)}Guardar para isso</button><button type="submit" class="btn btn-primario">${ic('mais', 18)}Comprei: anotar</button></div></form>`);
}
export function mexeuPosso() {
  const o = $('#pcResp'); if (!o) return;
  const v = parseValor($('#pc-preco').value), r = possoComprar(S.D, v);
  if (!(v > 0)) { o.className = 'posso-resp'; o.innerHTML = ''; return; }
  if (!r) { o.className = 'posso-resp'; o.innerHTML = `<p>Para responder, o Tino precisa do seu plano: quanto você ganha e quanto vai para as contas fixas.</p>`; return; }
  const [cls, ico, tit] = r.cabeHoje ? ['p-ok', 'ok', 'Cabe no dia de hoje'] : r.cabeMes ? ['p-aviso', 'aviso', r.ultimoDia ? 'Cabe no que sobrou do mês' : 'Não cabe no dia, mas cabe no mês'] : ['p-alerta', 'alerta', 'Passa do combinado do mês'];
  const linhas = [
    r.cabeHoje ? `Hoje ainda sobram ${M(r.restaHoje - v)}.` : `Hoje dava ${M(r.restaHoje)}.`,
    r.cabeMes && r.porDiaDepois != null && r.porDiaAntes != null ? `Depois, por dia: ${M(r.porDiaDepois)} em vez de ${M(r.porDiaAntes)}.` : '',
    !r.cabeMes ? `Passa ${M(r.passaMes)} do que dá para o mês. Vale esperar o próximo pagamento ou juntar num desejo.` : '',
    r.diasDeFolga >= 1 ? `É como ${plural(Math.round(r.diasDeFolga), 'dia', 'dias')} do seu dia a dia.` : '',
  ].filter(Boolean);
  const H = horasDeVida(S.D, v);
  if (H) linhas.push(`<span class="pc-vida">${ic('ampulheta', 16)}Custa ${H.horas < 1 ? `${Math.max(1, Math.round(H.horas * 60))} minutos` : H.horas < 16 ? `${String(H.horas).replace('.', ',')} horas` : `${String(H.dias).replace('.', ',')} dias`} do seu trabalho${H.padrao ? ' (contando 40 h por semana)' : ''}.</span>`);
  o.className = `posso-resp ${cls}`;
  o.innerHTML = `<p class="pr-tit">${ic(ico, 20)}<strong>${tit}</strong></p>${linhas.map(l => `<p>${l}</p>`).join('')}`;
}
function comprouPosso() {
  const v = parseValor($('#pc-preco').value);
  if (!(v > 0)) return mostrarErros($('#dialogo form'), { 'pc-preco': 'Coloque o preço.' });
  app.anotar(`${String(v).replace('.', ',')} `);
}
export function mudouHoras(t) {
  const h = parseInt(t.value, 10); S.D.perfil.horas = h >= 1 && h <= 100 ? h : null; salvar(); mexeuPosso();
}
export function possoDesejo() { const v = parseValor($('#pc-preco')?.value || ''); app.novoDesejo(v > 0 ? v : null); }

/* ---------- o botão + : tudo o que dá para registrar ---------- */
export function abrirNovo() {
  const op = [['anotar', 'recibo', 'Gastei', 't-coral'], ['posso', 'interroga', 'Posso comprar isso?', 't-roxo'], ['guardei-ir', 'moeda', 'Guardei dinheiro', 't-menta'], ['colar', 'copiar', 'Colar aviso do banco', 't-coral'],
    ...ACOES.map(([a, i, t]) => [a, i, t, 't-azul'])];
  abrirDialogo('O que aconteceu?', '', `<ul class="novo-grade">${op.map(([a, i, t, c]) => `<li><button type="button" class="novo-op ${c}" data-acao="${a}"><span class="acao-ic">${ic(i, 22)}</span>${t}</button></li>`).join('')}</ul>`);
}

export const ENVIOS = { racha: salvarRacha, pix: salvarPix, emprestei: salvarEmprestei, devo: salvarDevo, role: salvarRole, 'role-conta': salvarConta, 'role-fechar': fecharRole, partilha: salvarPartilha, posso: comprouPosso };
