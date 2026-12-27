/* Hoje: a tela inicial. O foco é guardar: o Tino grande, quanto já juntou e um botão. Quanto cabe gastar no dia fica num bloco menor;
   a conta inteira abre ao tocar nele. Depois vêm o próximo passo e os lembretes. As contas ficam em dia.js e juntar.js; o desenho, em tino.js. */
import { temNuvem } from './backup.js';
import { cofreLigado } from '../cofre.js';
import { ic, esc, fmt, fmt0, nomeMes, cap, saudacao, plural, MESES, novoId, campo, valorInput, parseValor, toast } from '../util.js';
import { S } from '../estado.js';
import { hojeISO, mesDe, addMes, diasEntre, mesParaFechar, registroDe } from '../calculos.js';
import { topo, minhaCarteira, abrirDialogo, mudou, app } from '../nucleo.js';
import { palcoTino, montarTino, soltarMoeda, maisUm, tiraMoeda, festa, diz } from '../tino.js';
import { semanaGuardando, metaDeAgora, chegaEm, proximaConta, foraDoTotal, marcaExtrato } from '../juntar.js';
import { lacuna, previsao, vazamentos } from '../dores.js';
import { planoVivo, metaDoGuia, guardarNoTino, tirarDoTino, acertarExtrato } from '../guia.js';
import { mesNoVermelho } from './plano.js';
import { rotuloFechar } from './fechar.js';
import { avisos } from './painel.js';
import { listaSugestoes } from './sugestoes.js';
import { contasDoMes } from '../contas.js';
import { compromissos } from '../cartoes.js';
import { porOrganizar, NOME_EXTRA } from '../gastos.js';
import { mostraPrimeiros } from './primeiros.js';
import { textoLembrete } from './extrato.js';
import { poteDoDia, retrospectiva, fixasDoMes, mesEmNumeros } from '../dia.js';
import { abertos, partilhaDoMes, diaDaPartilha } from '../amigos.js';
import { minhaOfensiva, minhaNota, seloOfensiva, cartaoOfensiva, blocoFogo, cartaoNota, cartaoMissao } from './ofensiva.js';
import { cartaoConferir, cartaoConectar } from './automatico.js';

const M0 = v => `<span class="m">${fmt0(v)}</span>`;
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

/* os últimos 7 dias em barras: a altura é o que gastou, a linha tracejada é o limite de um dia */
export function bolinhas(sem, lim = null) {
  const no = sem.filter(x => x.estado === 'zero' || x.estado === 'ok').length, conta = sem.filter(x => x.estado !== 'antes').length;
  const rot = { zero: 'sem gastos', ok: 'no limite', passou: 'passou do limite', antes: 'antes de começar' };
  const topo = Math.max(lim ? lim * 1.5 : 0, ...sem.map(x => x.v), 1), h = v => Math.max(v > 0 ? 8 : 4, Math.round(v / topo * 100));
  const linha = lim ? `<span class="sb-lim" style="--y:${Math.min(100, Math.round(lim / topo * 100))}" aria-hidden="true"></span>` : '';
  return { no, conta, html: `<div class="sb-caixa">${linha}<ol class="bolinhas" aria-label="Últimos 7 dias: ${no} de ${conta} no limite">${sem.map(x => `<li class="b-${x.estado}${x.hoje ? ' b-hoje' : ''}" title="${x.d.split('-').reverse().slice(0, 2).join('/')}: ${rot[x.estado]}"><span class="sb-col" aria-hidden="true"><i style="height:${h(x.v)}%"></i></span><span class="sb-letra" aria-hidden="true">${x.hoje ? 'hoje' : x.letra}</span><span class="sr-only">${SEMANA[new Date(x.d + 'T12:00').getDay()]}${x.hoje ? ' (hoje)' : ''}: ${fmt0(x.v)}, ${rot[x.estado]}</span></li>`).join('')}</ol></div>` };
}

/* ---------- o palco: o Tino, quanto já guardou e o botão de guardar ---------- */
const VALORES = [5, 10, 20, 50], CHAVE_V = 'tino-app:guardar-valor';
let valor = 10, fala = '', ultimos = [], abertoV = false, anim = 0;
try { const v = +localStorage.getItem(CHAVE_V); if (VALORES.includes(v)) valor = v; } catch (e) { /* fica nos 10 */ }
const FALAS = ['Boa!', 'Tá pegando o jeito', 'Só mais uma?', 'Esse ficou!'];
const dadosPalco = () => { const C = minhaCarteira(), p = S.D.guia ? planoVivo(C) : null; return { total: C.total || 0, p, meta: metaDeAgora(p, metaDoGuia()) }; };
function palco(cab, M) {
  const { total, p, meta } = dadosPalco(), vazio = total < .005, chega = meta && chegaEm(meta.falta, valor);
  const nome = meta ? esc(meta.nome) : p ? 'Meta batida!' : 'Sua primeira reserva', lado = meta ? `faltam ${M0(meta.falta)}` : '';
  const ritmo = meta ? `<b>${fmt0(valor)} por dia</b> e você chega em <b>${chega}</b>` : p ? 'Bora escolher a próxima? <button type="button" class="hj-lk" data-acao="nova-meta">Criar meta</button>' : 'Quer saber em quanto tempo chega? <button type="button" class="hj-lk" data-ir="plano">Montar meu plano</button>';
  const passar = +S.D.vistos.passar || 0, podeDesfazer = ultimos.length && S.D.movimentos.some(m => m.id === ultimos[ultimos.length - 1].id);
  return `<section class="hj-cena${vazio ? ' hj-vazio' : ''}" aria-label="Guardar no Tino" style="--n:${meta ? meta.f : p ? 1 : 0}">${cab}
    <div class="hj-val"><p>${vazio ? 'Seu cofre tá pronto' : 'Você já guardou'}</p><strong>${vazio ? `Bora guardar os primeiros ${fmt0(valor)}?` : `<span class="m" id="hjTotal">${fmt0(total)}</span>`}</strong>${vazio ? '' : `<em>${M.noTotal > .5 ? `<span class="m">+ ${fmt0(M.noTotal)}</span> em ${nomeMes(M.mes)}` : `${cap(nomeMes(M.mes))} começa agora`}</em>`}</div>
    ${palcoTino(fala || (vazio ? 'Tô com fome' : 'Bora mais uma?'), `Guardar ${fmt0(valor)} no Tino`)}
    <p class="hj-meta"><span>${nome}</span><b>${lado}</b></p><div class="hj-barra" ${meta ? `role="img" aria-label="${Math.floor(meta.f * 100)}% de ${nome}"` : 'aria-hidden="true"'}><i></i></div><p class="hj-ritmo">${ritmo}</p>
    <div class="hj-acao"><button type="button" class="hj-guardar" data-acao="guardar-tino">Guardar ${fmt0(valor)}</button><button type="button" class="hj-mudar" data-acao="guardar-mudar" aria-expanded="${abertoV}" aria-controls="hjVals">Mudar</button></div>
    <div class="hj-vals" id="hjVals" ${abertoV ? '' : 'hidden'}>${VALORES.map(v => `<button type="button" data-acao="guardar-valor" data-id="${v}" aria-pressed="${v === valor}">${fmt0(v)}</button>`).join('')}<button type="button" class="hj-outro" data-ir="aporte">Outro valor</button></div></section>
  ${passar > 0 ? `<section class="hj-passa" aria-label="Falta passar para o banco"><div><strong><span class="m">${fmt0(passar)}</span> no Tino</strong><small>Agora passa ${meta?.tipo === 'objetivo' ? 'pro lugar onde você guarda' : 'pra sua reserva'} no banco.</small></div><button type="button" class="hj-ja" data-acao="guardar-passei">Já passei</button>${podeDesfazer ? '<button type="button" class="hj-des" data-acao="guardar-desfazer">Desfazer</button>' : ''}</section>` : ''}`;
}
/* fala com o leitor de tela sem depender da parte que é redesenhada */
function anuncia(t) { let e = document.querySelector('#hjAviso'); if (!e) { e = document.createElement('p'); e.id = 'hjAviso'; e.className = 'sr-only'; e.setAttribute('role', 'status'); document.body.append(e); } e.textContent = t; }
function contar(de, ate) {
  cancelAnimationFrame(anim); if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const t0 = performance.now(), p = t => { const e = document.querySelector('#hjTotal'); if (!e) return; const k = Math.min(1, Math.max(0, (t - t0 - 260) / 420)); e.textContent = fmt0(de + (ate - de) * k); if (k < 1) anim = requestAnimationFrame(p); }; p(t0);
}
export function guardarTino() {
  const antes = dadosPalco(), v = valor; navigator.vibrate?.(8); soltarMoeda(v);
  fala = FALAS[ultimos.length % FALAS.length]; guardarNoTino(v, antes.meta?.tipo, id => ultimos.push({ id, v }));
  const d = dadosPalco(), bateu = antes.meta && d.meta?.tipo !== antes.meta.tipo; contar(antes.total, d.total); maisUm(v);
  document.querySelector('.hj-dias .hj-hoje')?.classList.add('hj-cai');
  if (bateu) { fala = 'Meta batida!'; setTimeout(() => { festa(); diz(fala); }, 520); } else diz(fala);
  anuncia(`Guardado. Total ${fmt0(d.total)}${bateu ? '. Meta batida!' : ''}`);
}
export function guardarDesfazer() {
  const u = ultimos.pop(); if (!u) return; tiraMoeda(); fala = 'Desfeito'; cancelAnimationFrame(anim);
  if (!tirarDoTino(u.id, u.v)) app.redesenhar(); anuncia('Desfeito');
}
export function guardarPassei() { ultimos = []; fala = 'Guardado de verdade!'; mudou('', () => { delete S.D.vistos.passar; }, { fechar: false }); festa(); diz(fala); anuncia(fala); }
export function guardarMudar(b) { abertoV = !abertoV; document.querySelector('#hjVals').hidden = !abertoV; b.setAttribute('aria-expanded', String(abertoV)); if (abertoV) document.querySelector('#hjVals [aria-pressed=true]')?.focus({ preventScroll: true }); }
export function guardarValor(b) { valor = +b.dataset.id; abertoV = false; try { localStorage.setItem(CHAVE_V, String(valor)); } catch (e) { /* vale só agora */ } app.redesenhar(); document.querySelector('.hj-guardar')?.focus({ preventScroll: true }); }
/* chamado depois de desenhar: liga o Tino. animar = acabou de chegar na tela */
export function depoisHoje(animar) { if (animar) fala = ''; const { total, p, meta } = dadosPalco(); montarTino(meta ? meta.f : p ? 1 : .15, total < .005); }

/* ---------- o extrato mostrou dinheiro guardado que não está no total: um toque resolve ---------- */
function cartaoExtrato(X) {
  if (!X) return '';
  const jaTem = (minhaCarteira().total || 0) >= X.valor - .005;
  return `<section class="card conferir" aria-labelledby="hExt"><div class="conf-cab"><div><h2 id="hExt">Esse dinheiro guardado é seu?</h2><p class="muted">O extrato mostra ${M0(X.total)} guardados em ${nomeMes(X.mes)}${X.total - X.valor > .5 ? `. Desses, ${M0(X.valor)} ainda não estão no seu total.` : ', que ainda não estão no seu total.'}</p></div></div>
    ${X.onde.length ? `<ul class="conf-lista">${X.onde.slice(0, 3).map(o => `<li><div class="conf-txt"><strong>${esc(o.nome)}</strong></div><span class="m conf-v">${fmt0(o.v)}</span></li>`).join('')}</ul>` : ''}
    <div class="conf-ac ext-ac"><button type="button" class="btn btn-primario" data-acao="ext-somar">${ic('ok', 18)}É meu, pode somar</button><button type="button" class="btn" data-acao="ext-parte">Só uma parte</button>${jaTem ? '<button type="button" class="btn btn-fantasma" data-acao="ext-tem">Já está no total</button>' : '<button type="button" class="btn btn-fantasma" data-acao="ext-nao">Não é meu</button>'}</div></section>`;
}
const doExt = f => { const X = foraDoTotal(S.D, hojeISO()); if (X) f(X); };
export const extSomar = () => doExt(X => acertarExtrato(X, X.valor));
export const extNao = () => doExt(X => acertarExtrato(X, 0));
export const extTem = () => doExt(X => mudou('Combinado: o total fica como está.', () => { S.D.vistos.extrato = marcaExtrato(X.mes, X.valor); }));
export const extParte = () => doExt(X => abrirDialogo('Quanto disso é seu?', `${fmt(X.valor)} do extrato ainda não estão no seu total.`, `<form data-form="ext-parte" novalidate>${campo({ id: 'ext-valor', rotulo: 'É meu e está guardado', tipo: 'dinheiro', valor: valorInput(X.valor), dica: 'Deixe de fora o que é de outra pessoa e o que você já gastou. Se nada for seu, digite 0.' })}
    <div class="dlg-rodape"><button type="submit" class="btn btn-primario">Salvar</button></div></form>`));
export const ENVIOS = { 'ext-parte': f => doExt(X => {
  const t = f.querySelector('#ext-valor').value.trim(), v = parseValor(t);
  if (!t || !(v >= 0)) return toast('Digite um valor, como 150 ou 150,50.', 'erro'); if (v > X.valor + .005) return toast(`O máximo aqui é ${fmt(X.valor)}, o que falta no total.`, 'erro');
  acertarExtrato(X, Math.round(v * 100) / 100);
}) };

/* ---------- o dia e a próxima conta, lado a lado ---------- */
const traco = (f, cls = '') => `<span class="hj-tk ${cls}"><i style="width:${Math.round(Math.max(0, Math.min(1, f)) * 100)}%"></i></span>`;
function blocoDia(P, h) {
  if (!P.modo) {
    const sem = !S.D.guia;
    return `<section class="card hj-dia hj-convite" aria-labelledby="hDia"><h2 id="hDia">${sem ? 'Vamos montar o seu plano?' : 'Falta uma resposta'}</h2><p class="muted">${sem ? 'Seis perguntas rápidas e o Tino mostra sua meta e quanto cabe por dia.' : 'Quanto vai para as contas fixas? Com isso o Tino mostra quanto cabe por dia.'}</p>
      ${sem ? `<button type="button" class="btn btn-primario" data-ir="plano">${ic('bandeira', 18)}Montar meu plano</button>` : `<button type="button" class="btn btn-primario" data-acao="q-mudar" data-q="fixas">${ic('editar', 18)}Responder agora</button>`}</section>`;
  }
  const k = P.conta, resta = Math.max(0, P.limiteHoje - P.gastoHoje), sal = P.modo === 'saldo', passou = P.gastoHoje - P.limiteHoje;
  /* passou do dia: sem bronca. O destaque vira o que cabe amanhã */
  const [rot, num, x, f] = P.estado === 'acabou' ? [sal ? 'Livre na conta' : 'Do combinado do mês', fmt0(0), sal ? (P.pode < -.5 ? `Faltam ${M0(-P.pode)}` : 'O resto já tem destino') : P.pode < -.5 ? `Passou ${M0(-P.pode)}, tudo bem` : 'Já foi todo', 1]
    : P.estado === 'passou' ? [P.amanha == null ? 'Amanhã' : 'Amanhã cabem', P.amanha == null ? (sal && k.recebe ? 'Dinheiro novo' : 'Mês novo') : fmt0(P.amanha), `Hoje passou ${M0(passou)}`, 1]
    : ['Hoje ainda cabem', fmt0(resta), P.gastoHoje > .009 ? `Gastou ${M0(P.gastoHoje)}` : 'Nada gasto ainda', P.limiteHoje > 0 ? P.gastoHoje / P.limiteHoje : 0];
  const c = proximaConta(contasDoMes(S.D, mesDe(h), h), contasDoMes(S.D, addMes(mesDe(h), 1), h));
  const quando = c && (c.n < 0 ? 'já venceu' : c.n === 0 ? 'hoje' : c.n === 1 ? 'amanhã' : `em ${c.n} dias`);
  return `<div class="hj-dois"><button type="button" class="hj-bl hj-dia" data-acao="como-dia"><span class="hj-t">${rot}</span><span class="hj-n m">${num}</span>${traco(f)}<span class="hj-x">${x}</span></button>
    ${c ? `<button type="button" class="hj-bl hj-conta" data-ir="contas"><span class="hj-t">Próxima conta</span><span class="hj-n m">${fmt0(c.valor)}</span>${traco(1 - c.n / 30, 'hj-tk-o')}<span class="hj-x"><b>${esc(c.c.nome)}</b>, ${quando}</span></button>`
      : `<button type="button" class="hj-bl hj-conta" data-ir="contas"><span class="hj-t">Contas do mês</span><span class="hj-n">Tudo certo</span>${traco(0, 'hj-tk-o')}<span class="hj-x">Ver ou cadastrar</span></button>`}</div>`;
}

/* ---------- a semana guardando ---------- */
function blocoSemana(h) {
  const W = semanaGuardando(S.D, h), curto = v => v >= 1000 ? `${Math.round(v / 100) / 10}k`.replace('.', ',') : Math.round(v);
  return `<section class="card hj-semana" aria-labelledby="hSem"><div class="card-cab"><h2 id="hSem">Sua semana guardando</h2><b class="m">${fmt0(W.total)}</b></div>
    <ol class="hj-dias">${W.dias.map(x => `<li class="${x.v > 0 ? 'hj-ok' : ''}${x.hoje ? ' hj-hoje' : ''}"><i class="m" aria-hidden="true">${x.v > 0 ? curto(x.v) : ''}</i><span aria-hidden="true">${x.letra}</span><span class="sr-only">${SEMANA[new Date(x.d + 'T12:00').getDay()]}${x.hoje ? ' (hoje)' : ''}: ${x.v > 0 ? `guardou ${fmt0(x.v)}` : 'nada guardado'}</span></li>`).join('')}</ol></section>`;
}
/* "Como?": de onde vem o número do dia, em contas simples */
export function abrirComoDia() {
  const D = S.D, P = poteDoDia(D, hojeISO()); if (!P.modo) return;
  const lin = (a, b, c = '') => `<li class="${c}"><span>${a}</span><strong class="m">${b}</strong></li>`, gasto = Math.max(0, P.pote - P.pode), fx = fixasDoMes(D) || 0;
  const k = P.conta, conta = P.modo === 'saldo'
    ? lin('Na conta agora', fmt0(k.saldo)) + lin('Menos contas que vencem', '− ' + fmt0(k.contas)) + lin('Menos o que falta guardar no mês', '− ' + fmt0(k.guardar)) + lin('Livre', fmt0(P.pode), 'cc-soma')
    : (P.modo === 'pote'
      ? lin('Você ganha (o que disse no plano)', fmt0(D.guia.renda)) + lin('Menos o que o plano guarda', '− ' + fmt0(D.plano.aporteMensal || 0)) + lin('Menos as contas fixas', '− ' + fmt0(fx)) + lin(`Combinado pro dia a dia de ${nomeMes(P.mes)}`, fmt0(P.pote), 'cc-soma')
      : lin('Combinado no plano (seus limites, sem as contas fixas)', fmt0(P.pote), 'cc-soma')) + lin('Já gasto no mês (sem as fixas)', '− ' + fmt0(gasto)) + lin('Sobra do combinado', fmt0(P.pode), 'cc-soma');
  const B = bolinhas(P.semana, P.limDia), semana = `<div class="semana hj-gastos7"><div class="semana-cab"><h3>Gastos dos últimos 7 dias</h3><span>${B.conta ? `${B.no} de ${B.conta} no limite` : 'começa hoje'}</span></div>${B.html}</div>
    <div class="hj-dlg-acoes"><button type="button" class="btn btn-primario" data-acao="anotar">${ic('mais', 18)}Anotar gasto</button><button type="button" class="btn" data-acao="posso">${ic('interroga', 18)}Posso comprar isso?</button></div>`;
  abrirDialogo('O seu dia a dia', P.modo === 'saldo' ? 'Pelo dinheiro que você tem na conta.' : 'Pelo combinado no plano. Para usar o dinheiro de verdade, diga quanto tem na conta.', `${semana}<h3 class="of-sub">De onde vem o número</h3><ol class="como-conta">${conta}${lin(`Dividido por ${plural(P.restam, 'dia que falta', 'dias que faltam')} (com hoje)`, fmt0(P.limiteHoje) + ' por dia')}${lin('Já gasto hoje', '− ' + fmt0(P.gastoHoje))}${lin('Ainda dá hoje', fmt0(Math.max(0, P.limiteHoje - P.gastoHoje)), 'cc-soma')}</ol>
    <p class="muted">${P.modo === 'saldo' ? 'Recebeu ou o saldo mudou? Atualize quando quiser.' : P.modo === 'pote' ? 'Mudou o que ganha ou as contas fixas? Ajuste em Meu plano.' : 'Os limites se ajustam em Meus gastos.'}</p><div class="dlg-rodape">${P.modo === 'saldo' ? '<button type="button" class="btn" data-acao="saldo-conta">Atualizar saldo</button>' : `<button type="button" class="btn btn-fantasma" data-acao="saldo-conta">Usar meu saldo</button><button type="button" class="btn" data-ir="${P.modo === 'pote' ? 'plano' : 'gastos'}">${P.modo === 'pote' ? 'Abrir Meu plano' : 'Abrir Meus gastos'}</button>`}</div>`);
}

/* ---------- o próximo passo ---------- */
function proximo(C) {
  const D = S.D; if (!D.guia) return null;
  const p = planoVivo(C), h = hojeISO(), mA = mesDe(h), n = nomeMes(mA), dia = D.plano.diaAporte;
  if (p.cara) return { ic: 'alerta', t: 'A dívida cara vem primeiro', x: 'Antes de guardar, pague a de juros mais altos. Em Guardar está quanto separar este mês.', b: ['Ver o mês', 'data-ir="guardar"'] };
  if (mesNoVermelho(p)) return { ic: 'aviso', t: 'Primeiro, equilibrar o mês', x: 'Os gastos passam o que você ganha. Veja qual categoria pesa mais.', b: ['Ver por categoria', 'data-ir="raiox"'] };
  const f = p.mes.falta, falta = f.reserva + f.objetivo + f.longo;
  if (falta > .01) {
    const partes = ['reserva', 'objetivo', 'longo'].filter(k => f[k] > .01), um = partes.length === 1 && partes[0] !== 'longo', obj = D.metas.find(x => x.id === D.guia.meta), nome = { reserva: 'na reserva', objetivo: obj ? `para ${esc(obj.nome)}` : '' }[partes[0]] || '';
    const quando = !dia ? 'Guarde primeiro e gaste depois: é o que faz o plano andar.' : +h.slice(8) >= dia ? 'O dinheiro já caiu: separe antes de gastar.' : `No dia ${dia}, quando o dinheiro cair.`;
    if (mostraPrimeiros()) return { ic: 'bandeira', t: `Guardar ${M0(falta)} ${um ? nome : ''} em ${n}`, x: 'Nunca investiu? O Tino mostra o caminho, do zero, em cinco passos curtos.', b: ['Ver o passo a passo', 'data-ir="aporte"'], cls: 'c-primeiros' };
    return { ic: 'moeda', t: `Guardar ${M0(falta)} ${um ? nome : ''} em ${n}`, x: quando, b: um ? [`Guardei ${fmt0(falta)}`, `data-acao="guardei" data-para="${partes[0]}" data-valor="${f[partes[0]]}"`] : ['Ver como dividir', 'data-ir="guardar"'] };
  }
  const mf = mesParaFechar(D, h);
  if (mf < mA || (+h.slice(8) >= 25 && !registroDe(D, mA))) return { ic: 'fechar', t: rotuloFechar(), x: 'Leva um minuto e mostra como foi o mês.', b: ['Fechar o mês', 'data-ir="fechar"'] };
  return { ic: 'ok', t: `O de ${n} já está guardado`, x: 'Agora é só seguir o dia a dia. Até o mês que vem!', b: null };
}

/* ---------- lembretes: o que pede a pessoa agora, do mais importante para o menos ---------- */
export function lembretes(C) {
  const D = S.D, h = hojeISO(), mA = mesDe(h), L = [], dd = +h.slice(8);
  const org = porOrganizar(D).length;
  if (org) L.push({ ic: 'lista', t: `Revisar ${plural(org, 'gasto', 'gastos')} do extrato`, x: 'Pix sem nome e o que o Tino não reconheceu.', a: 'data-acao="organizar"' });
  const ex = textoLembrete(); if (ex) L.push({ ic: 'subir', t: esc(ex.t), x: esc(ex.x), a: 'data-acao="extrato-guia"' });
  contasDoMes(D, mA, h).filter(c => !c.paga && c.n <= 3).slice(0, 2).forEach(c => L.push({ ic: c.n < 0 ? 'alerta' : 'fechar', t: c.n < 0 ? `${esc(c.c.nome)} venceu` : c.n === 0 ? `${esc(c.c.nome)} vence hoje` : `${esc(c.c.nome)} vence em ${plural(c.n, 'dia', 'dias')}`, x: `${M0(c.valor)}. Pagou? Marque em ${c.c.cartao ? 'Cartão' : 'Contas'}.`, a: `data-ir="${c.c.cartao ? 'cartoes' : 'contas'}"` }));
  compromissos(D, h, 1).filter(x => D.guia?.renda > 0 && x.total >= D.guia.renda * .2).forEach(x => L.push({ ic: 'recibo', t: `${M0(x.total)} de ${nomeMes(x.mes)} já têm dono`, x: 'São as parcelas que caem no mês que vem.', a: 'data-ir="cartoes"' }));
  /* amigos: o que você deve com prazo perto, empréstimo vencido, racha parado há 2 dias, assinatura do mês */
  const A = abertos(D.racha);
  A.devo.filter(p => p.itens.some(r => r.prazo ? diasEntre(h, r.prazo) <= 2 : diasEntre(r.data, h) >= 3)).slice(0, 1).forEach(p => L.push({ ic: 'recibo', t: `Pagar ${esc(p.pessoa)}`, x: `${M0(p.itens.reduce((t, r) => t + (r.parcela ? Math.min(r.valor, r.parcela) : r.valor), 0))} de ${esc(p.itens[0].motivo || 'uma conta')}.`, a: 'data-ir="racha"' }));
  const venc = D.racha.filter(r => !r.pago && r.tipo === 'emprestei' && r.prazo && r.prazo <= h);
  if (venc.length) L.push({ ic: 'maoMoeda', t: venc.length === 1 ? `Cobrar o empréstimo de ${esc(venc[0].pessoa)}` : `Cobrar ${venc.length} empréstimos`, x: `${M0(venc.reduce((t, r) => t + (r.parcela ? Math.min(r.valor, r.parcela) : r.valor), 0))} combinados até ${venc[0].prazo.split('-').reverse().slice(0, 2).join('/')}.`, a: 'data-ir="racha"' });
  const dev = D.racha.filter(r => !r.pago && r.tipo === 'racha' && (!r.prazo || r.prazo <= h) && diasEntre(r.data, h) >= 2), pessoas = [...new Set(dev.map(r => r.pessoa))];
  if (dev.length) L.push({ ic: 'pessoas', t: pessoas.length === 1 ? `Cobrar ${esc(pessoas[0])}` : `Cobrar ${pessoas.length} pessoas`, x: `${M0(dev.reduce((t, r) => t + r.valor, 0))} do racha ainda não voltaram.`, a: 'data-ir="racha"' });
  D.partilhas.filter(p => dd >= diaDaPartilha(p, mA) && partilhaDoMes(p, mA).faltam.length).slice(0, 1).forEach(p => { const f = partilhaDoMes(p, mA).faltam; L.push({ ic: 'calendario', t: `Cobrar ${esc(p.nome)} de ${nomeMes(mA)}`, x: `Falta${f.length > 1 ? 'm' : ''}: ${esc(f.join(', '))}.`, a: 'data-ir="racha"' }); });
  if (dd >= 20 && mA.endsWith('-12') || (mA.endsWith('-01') && dd <= 10)) {
    const ano = mA.endsWith('-12') ? +mA.slice(0, 4) : +mA.slice(0, 4) - 1;
    if (D.vistos.retro !== String(ano) && retrospectiva(D, String(ano), h)) L.push({ ic: 'fogo', t: `Sua retrospectiva de ${ano} está pronta`, x: 'Para onde foi o dinheiro, o que você conquistou e mais.', a: `data-ir="retro" data-arg="${ano}"` });
    const prox = ano + 1;
    if ((!D.metasAno || D.metasAno.ano < prox) && D.vistos.metasDepois !== String(prox)) L.push({ ic: 'bandeira', t: `Escolha suas metas de ${prox}`, x: 'O Tino sugere a partir do seu plano. Você escolhe.', a: 'data-ir="metasano"' });
  } else if (dd <= 5) {
    const ant = addMes(mA, -1);
    if (D.vistos.retroMes !== ant && retrospectiva(D, ant, h)) L.push({ ic: 'historico', t: `Como foi ${nomeMes(ant)}`, x: 'O resumo do mês em quatro telas.', a: `data-ir="retro" data-arg="${ant}"` });
  }
  if (temNuvem() && !cofreLigado() && !D.exemplo && D.lancamentos.length >= 5) L.push({ ic: 'cadeado', t: 'Ligue o backup', x: 'Para não perder seus dados e usar o Tino no celular e no computador.', a: 'data-ir="ajustes"' });
  const dia = new Date(h + 'T12:00').getDay();
  if ((dia === 0 || dia === 1) && D.vistos.semana !== h && D.lancamentos.some(l => diasEntre(l.data, h) <= 7)) L.push({ ic: 'tendencia', t: 'Sua semana em 10 segundos', x: 'Quanto foi, onde mais pesou e o que você guardou.', a: 'data-acao="ver-semana"' });
  D.desejos.filter(d => !d.comprado && d.guardado < d.alvo && d.guardado / d.alvo >= .9).slice(0, 1).forEach(d => L.push({ ic: 'coracao', t: `Falta pouco para ${esc(d.nome)}`, x: `Só ${M0(d.alvo - d.guardado)}.`, a: 'data-ir="guardar"' }));
  avisos(C).slice(0, 3).forEach(a => L.push({ ic: a.n === 'aviso' ? 'aviso' : a.n === 'alerta' ? 'alerta' : 'info', t: esc(a.t), x: esc(a.x), a: a.acao || (a.ir ? `data-ir="${a.ir}"` : '') }));
  try { listaSugestoes(C).slice(0, 1).forEach(s => L.push({ ic: s.ic, t: s.t, x: s.x, a: s.b[1] })); } catch (e) { /* sem sugestão */ }

  const vistos = new Set(); return L.filter(x => !vistos.has(x.t) && vistos.add(x.t));
}
const COR_IC = { alerta: 'coral', fogo: 'coral', fechar: 'ambar', aviso: 'ambar', pessoas: 'azul', recibo: 'azul', maoMoeda: 'azul', calendario: 'azul', coracao: 'rosa', moeda: 'menta', ok: 'menta' };
const linhaLembrete = x => `<li><button type="button" class="lemb t-${COR_IC[x.ic] || 'roxo'}" ${x.a}><span class="lemb-ic">${ic(x.ic, 20)}</span><span class="lemb-txt"><strong>${x.t}</strong><small>${x.x}</small></span>${ic('seta', 18)}</button></li>`;

export function vHoje() {
  const D = S.D, C = minhaCarteira(), h = hojeISO(), P = poteDoDia(D, h), n = D.perfil.nome, d = new Date(h + 'T12:00');
  const quando = `${cap(SEMANA[d.getDay()])}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
  const pp = proximo(C), L = lembretes(C), O = minhaOfensiva(h), N = minhaNota(h);
  /* um aviso por vez, o mais importante primeiro. A previsão só vira aviso quando o tempo fecha */
  const aviso = cartaoLacuna(h) || cartaoConferir() || cartaoPrevisao(h, true) || cartaoVazou(h) || cartaoSalario(h);
  /* o cabeçalho entra no palco; o aviso do exemplo fica logo abaixo dele */
  const cab = topo(saudacao() + (n ? `, ${esc(n)}` : ''), quando, seloOfensiva(O)), corte = cab.indexOf('<div class="aviso-topo'), [alto, ex] = corte < 0 ? [cab, ''] : [cab.slice(0, corte), cab.slice(corte)];
  const M = mesEmNumeros(D, h), X = foraDoTotal(D, h); M.noTotal = X ? Math.max(0, M.guardou - X.valor) : M.guardou;
  /* esquerda: guardar, o dia e o que fazer agora. Direita: a semana, o mês, a nota e os lembretes */
  return `<div class="hoje hoje-2col entrar"><div class="hoje-col">
    ${palco(alto, M)}
    ${ex}
    ${cartaoExtrato(X)}
    ${blocoDia(P, h)}
    ${cartaoConectar(h)}
    ${aviso}
    ${pp ? `<section class="card passo-hoje c-proximo t-${COR_IC[pp.ic] || 'roxo'} ${pp.cls || ''}" aria-labelledby="hPasso"><span class="passo-ic">${ic(pp.ic, 22)}</span><div class="passo-txt"><h2 class="rotulo" id="hPasso">Próximo passo</h2><p class="passo-tit">${pp.t}</p><p class="muted">${pp.x}</p></div>${pp.b ? `<button type="button" class="btn" ${pp.b[1]}>${pp.b[0]}</button>` : ''}</section>` : ''}
  </div><div class="hoje-col">
    ${blocoSemana(h)}
    ${cartaoMes(M)}
    <div class="hj-dois">${blocoFogo(O)}${cartaoNota(N)}</div>
    ${cartaoOfensiva(O, h)}
    ${cartaoMissao(N, h)}
    <section class="lembretes" aria-labelledby="hLemb"><h2 id="hLemb">Lembretes</h2>${L.length ? `<ul class="lemb-lista">${L.slice(0, 3).map(linhaLembrete).join('')}</ul>${L.length > 3 ? `<details class="mais"><summary>Ver mais ${plural(L.length - 3, 'lembrete', 'lembretes')}</summary><ul class="lemb-lista">${L.slice(3).map(linhaLembrete).join('')}</ul></details>` : ''}` : `<p class="tudo-ok">${ic('ok', 18)}Tudo em dia por aqui.</p>`}</section>
    <button type="button" class="link link-hoje" data-ir="guardar">${ic('moeda', 18)}Ver o que você já guardou ${ic('seta', 16)}</button>
  </div></div>`;
}

/* ---------- o mês numa barra: gastou, guardou e o que ainda tem. A conta completa abre embaixo ---------- */
function cartaoMes(M) {
  const n = cap(nomeMes(M.mes)), E = M.entrou, sal = M.P.modo === 'saldo', livre = M.pode == null ? null : Math.max(0, M.pode);
  const linha = ([t, v, c]) => `<li class="${c === 'soma' ? 'cc-soma' : ''}"><span>${t}</span><strong class="m">${v == null ? '' : v < 0 ? '− ' + fmt0(-v) : fmt0(v)}</strong></li>`;
  const de = !E ? '' : E.extra ? `, com ${fmt0(E.extra)} de ${E.extras.map(t => NOME_EXTRA[t].toLowerCase()).join(' e ')}` : E.pessoas ? `, com ${fmt0(E.pessoas)} de sobra do Pix com pessoas` : E.plano ? ' pelo seu plano' : '';
  const leg = (cor, t, v, x) => `<li style="--c:var(${cor})"><span>${t}</span><strong class="m">${v}</strong><small>${x}</small></li>`;
  return `<section class="card mes4" aria-labelledby="hMes4"><div class="card-cab"><h2 id="hMes4">${n} até agora</h2><span class="m4-acoes"><button type="button" class="btn btn-p btn-fantasma" data-acao="postar-mes">${ic('compartilhar', 16)}Postar</button></span></div>
    <p class="hj-entrou">${E ? `<span>Entrou <b class="m">${fmt0(E.v)}</b>${de}</span>` : '<span>Quanto entrou este mês?</span>'}<button type="button" class="link" data-acao="entrada-nova" ${E ? 'data-tipo="outro"' : ''}>${E ? 'Recebi um extra' : 'Anotar'}</button></p>
    <div class="hj-mes" aria-hidden="true"><i style="--v:${M.gastou};--c:var(--hj-gastou)"></i><i style="--v:${M.guardou};--c:var(--hj-guardou)"></i><i style="--v:${livre ?? 1};--c:var(--hj-livre)"></i></div>
    <ul class="hj-leg">${leg('--hj-gastou', 'Gastou', fmt0(M.gastou), M.fixas > .5 ? `${fmt0(M.fixas)} em contas` : 'no que anotou')}${leg('--hj-guardou', 'Guardou', fmt0(M.guardou), M.meta ? `de ${fmt0(M.meta)} do plano` : 'neste mês')}${leg('--hj-livre', sal ? 'Livre' : 'Ainda cabem', livre == null ? '—' : fmt0(livre), livre == null ? 'monte o plano' : M.pode < -.5 ? (sal ? `faltam ${fmt0(-M.pode)}` : `passou ${fmt0(-M.pode)}`) : sal ? 'na conta, já sem as contas do mês' : 'no combinado')}</ul>
    <div class="hj-mes-pe">${M.conta.length ? `<details class="mais"><summary>De onde vem esse número</summary><ol class="como-conta">${M.conta.map(linha).join('')}</ol><p class="muted pequeno">${sal ? `Pelo saldo que você informou${M.P.conta.em === hojeISO() ? ' hoje' : ` no dia ${+M.P.conta.em.slice(8)}`}. <button type="button" class="link" data-acao="saldo-conta">Atualizar saldo</button>` : 'Esta conta é o combinado no plano, não o seu saldo. <button type="button" class="link" data-acao="saldo-conta">Usar o saldo da conta</button>'}</p></details>` : ''}<button type="button" class="link" data-ir="gastos">Ver os gastos</button></div>
  </section>`;
}

/* ---------- recomeçar sem culpa: dias sem anotar ---------- */
const dmCurto = d => `${+d.slice(8)}/${+d.slice(5, 7)}`;
function cartaoLacuna(h) {
  const L = lacuna(S.D, h); if (!L) return '';
  const quando = L.dias === 1 ? dmCurto(L.desde) : `${dmCurto(L.desde)} a ${dmCurto(L.ate)}`;
  return `<section class="card lacuna" aria-labelledby="hLac"><span class="passo-ic t-azul">${ic('calendario', 22)}</span><div class="lac-txt">
    <h2 id="hLac">${plural(L.dias, 'dia', 'dias')} sem anotar? Tudo bem.</h2><p class="muted">Ninguém anota tudo. De ${quando}, escolha o jeito mais fácil de seguir:</p>
    <div class="lac-acoes">${L.estimativa > 0 ? `<button type="button" class="btn btn-primario" data-acao="lac-estimar">Pôr uma estimativa de ${M0(L.estimativa)}</button>` : ''}
    <button type="button" class="btn" data-acao="anotar">${ic('mais', 18)}Anotar o que lembro</button><button type="button" class="btn btn-fantasma" data-acao="lac-nada">Não gastei nada</button></div></div></section>`;
}
export function lacEstimar() {
  const L = lacuna(S.D, hojeISO()); if (!L) return;
  mudou(`Estimativa de ${fmt0(L.estimativa)} anotada. Dá para mudar quando quiser em Gastos.`, () => {
    S.D.lancamentos = [...S.D.lancamentos, { id: novoId(), data: L.ate, valor: L.estimativa, cat: S.D.orcamento.some(c => c.id === 'livre') ? 'livre' : 'outros', desc: `Estimativa de ${dmCurto(L.desde)} a ${dmCurto(L.ate)}`, origem: 'estimativa' }].sort((a, b) => a.data.localeCompare(b.data));
    S.D.vistos.lacuna = L.ate;
  });
}
export function lacNada() {
  const L = lacuna(S.D, hojeISO()); if (!L) return;
  mudou('Combinado. Segue o jogo a partir de hoje.', () => { S.D.vistos.lacuna = L.ate; });
}

/* ---------- a previsão do tempo do dinheiro ---------- */
const TEMPO = { sol: ['sol', 'Sol', 't-ambar'], nuvem: ['nuvem', 'Nublado', 't-azul'], chuva: ['chuva', 'Chuva', 't-coral'], novo: ['sol', 'Mês novo', 't-menta'] };
function cartaoPrevisao(h, soFechado = false) {
  const R = previsao(S.D, h); if (!R) return '';
  const chuva = R.dias.find(d => d.tempo === 'chuva'), nuvem = R.dias.some(d => d.tempo === 'nuvem');
  if (soFechado && !chuva && !nuvem && !R.acabaEm) return '';
  const [tit, txt] = chuva ? [`Chuva a partir de ${dmCurto(chuva.d)}`, `No ritmo de agora (${M0(R.ritmo)} por dia), o dinheiro do mês acaba antes do fim. Gastando até ${M0(R.limDia)} por dia, o sol volta.`]
    : R.acabaEm ? ['Nuvens no fim do mês', `No ritmo de agora, o dinheiro do mês acaba dia ${+R.acabaEm.slice(8)}. Gastando até ${M0(R.limDia)} por dia, chega até o fim.`]
    : nuvem ? ['Nublado, mas sem chuva', `Você está gastando ${M0(R.ritmo)} por dia, um pouco acima do combinado. Ainda chega ao fim do mês.`]
    : ['Sol na semana', `No ritmo de agora, sobram ${M0(R.sobraFim)} no fim do mês.`];
  const dia = x => { const [icn, nome, cor] = TEMPO[x.tempo]; return `<li class="pv-dia ${cor}" aria-label="Dia ${+x.d.slice(8)}: ${nome}${x.contas.length ? `, vence ${esc(x.contas.join(' e '))}` : ''}"><span class="pv-l" aria-hidden="true">${x.letra}</span>${ic(icn, 24)}<span class="pv-n m" aria-hidden="true">${+x.d.slice(8)}</span><i class="pv-conta" ${x.contas.length ? '' : 'hidden'} aria-hidden="true"></i></li>`; };
  const contas = R.dias.filter(d => d.contas.length);
  return `<section class="card previsao" aria-labelledby="hPrev"><div class="pv-cab"><h2 id="hPrev" class="rotulo">Previsão do seu dinheiro</h2><span class="muted pequeno">próximos 7 dias</span></div>
    <p class="pv-tit">${tit}</p><p class="muted pv-txt">${txt}</p><ul class="pv-dias">${R.dias.map(dia).join('')}</ul>
    ${contas.length ? `<p class="pequeno muted pv-leg"><i class="pv-conta"></i>${contas.map(d => `${esc(d.contas.join(', '))} dia ${+d.d.slice(8)}`).join(' · ')}</p>` : ''}</section>`;
}

/* ---------- o Tino achou dinheiro escapando ---------- */
function cartaoVazou(h) {
  const V = vazamentos(S.D, h); if (!V.total) return '';
  const partes = [V.aumentos.length ? plural(V.aumentos.length, 'assinatura subiu de preço', 'assinaturas subiram de preço') : '', V.repetidas.length ? plural(V.repetidas.length, 'cobrança parece repetida', 'cobranças parecem repetidas') : ''].filter(Boolean);
  return `<button type="button" class="card vazou" data-ir="vazamentos"><span class="passo-ic t-coral">${ic('gota', 22)}</span><span class="vz-txt"><strong>Assinaturas e cobranças para conferir</strong><small>${partes.join(' e ')}. Vale conferir.</small></span>${ic('seta', 18)}</button>`;
}

/* ---------- renda que varia: convite ao salário de si mesmo ---------- */
function cartaoSalario(h) {
  const D = S.D; if (D.guia?.tipo !== 'varia' || D.salario || (D.sugestoes?.salario || '') >= h) return '';
  return `<section class="card lacuna" aria-labelledby="hSalC"><span class="passo-ic t-menta">${ic('moeda', 22)}</span><div class="lac-txt"><h2 id="hSalC">Sua renda varia? Tenha um salário fixo</h2><p class="muted">O Tino junta o que entra num caixa e te paga o mesmo valor todo mês. A sobra dos meses bons cobre os fracos.</p>
    <div class="lac-acoes"><button type="button" class="btn btn-primario" data-ir="salario">Quero ver</button><button type="button" class="btn btn-fantasma" data-acao="sal-nao">Agora não</button></div></div></section>`;
}
export function salarioDepois() {
  const [a, m, d] = hojeISO().split('-').map(Number), x = new Date(Date.UTC(a, m - 1, d + 60)).toISOString().slice(0, 10);
  mudou('Combinado. Fica em Mais › Renda que varia, quando quiser.', () => { S.D.sugestoes.salario = x; });
}
