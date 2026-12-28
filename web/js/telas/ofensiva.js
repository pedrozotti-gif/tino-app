/* Gatilho 2 na tela: o selo do fogo (ofensiva de dias), a comemoração dos marcos, o "Não gastei nada" e a Nota do mês.
   As contas ficam em ../ofensiva.js. Nas imagens para postar: só dias e pontos, nunca reais. */
import { ic, plural, nomeMes, cap, fmt0 } from '../util.js';
import { S, salvar } from '../estado.js';
import { hojeISO, mesDe } from '../calculos.js';
import { abrirDialogo, mudou } from '../nucleo.js';
import { story } from '../story.js';
import { svgChama, svgMisterio } from '../fogo.js';
import { svgEmblema } from '../emblema.js';
import { linhaNoHoje } from './desafio.js';
import { diaMais } from '../dia.js';
import { ofensiva, estadoDoDia, notaDoMes, fecharNotas, sabadosDoMes, NIVEIS, FAIXAS, faixaNota } from '../ofensiva.js';
import { semanaDeMissoes, garantirCardapios, escolherMissao, NIVEL_NOME } from '../missoes.js';

const dm = d => `${+d.slice(8)}/${+d.slice(5, 7)}`;
const nomeMesAno = m => `${nomeMes(m)} de ${m.slice(0, 4)}`;
const sabadoDe = d => { let s = d; while (new Date(s + 'T12:00').getDay() !== 6) s = diaMais(s, 1); return s; };
const fogo = (nivel, t = 18) => `<span class="fogo fogo-${nivel.id}" aria-hidden="true">${svgChama(nivel.id, Math.round(t * 1.6))}</span>`;
const chaveMarco = o => `${o.marco}:${o.desde}`;

export const minhaOfensiva = (h = hojeISO()) => ofensiva(S.D, h);
export function minhaNota(h = hojeISO()) {
  const fechou = fecharNotas(S.D, h);   // um mês acabou: guarda a nota dele no histórico
  const cardapio = garantirCardapios(S.D, [...new Set([...sabadosDoMes(mesDe(h)), sabadoDe(h)])], h);   // as missões da semana ficam guardadas
  if (fechou || cardapio) salvar();
  return notaDoMes(S.D, mesDe(h), h);
}

/* ---------- o selo no topo da Hoje ---------- */
export function seloOfensiva(o) {
  const rot = o.dias ? `Ofensiva de ${plural(o.dias, 'dia', 'dias')}, ${o.nivel.nome}` : 'Ofensiva: comece hoje';
  return `<button type="button" class="selo-fogo fogo-${o.nivel.id}" data-acao="ver-ofensiva" aria-label="${rot}" title="${rot}">${svgChama(o.nivel.id, 26)}<span class="m">${o.dias}</span><span class="selo-dias">${o.dias === 1 ? 'dia' : 'dias'}</span></button>`;
}

/* ---------- o cartão do dia: comemoração de marco, ou "não gastei nada" ---------- */
export const temMarco = o => !!o.marco && S.D.vistos.ofensiva !== chaveMarco(o);
const ontemVazio = (o, h) => { const d = diaMais(h, -1), ini = S.D.vistos?.inicio; return !o.hojeFeito && !o.presentes.has(d) && (!ini || d >= ini) && !(S.D.semGasto || []).includes(d); };
export function cartaoOfensiva(o, h) {
  if (temMarco(o)) {
    const prox = NIVEIS.find(n => n.de > o.dias);
    return `<section class="card of-marco fogo-${o.nivel.id}" aria-labelledby="hMarco">${fogo(o.nivel, 30)}
      <div class="of-txt"><h2 id="hMarco">${plural(o.marco, 'dia', 'dias')} de ofensiva!</h2><p>Seu fogo agora é <strong>${o.nivel.nome}</strong>.${prox ? ` A próxima cor chega com ${prox.de} dias, e é surpresa.` : ' A cor mais alta de todas.'}</p></div>
      <div class="of-acoes"><button type="button" class="btn btn-p btn-primario" data-acao="postar-ofensiva">${ic('compartilhar', 16)}Postar</button><button type="button" class="btn btn-p btn-fantasma" data-acao="of-visto">Fechar</button></div></section>`;
  }
  return '';
}
/* o mesmo botão no detalhe do fogo e no do dia, enquanto hoje não contou */
export const botaoNaoGastei = (h = hojeISO()) => minhaOfensiva(h).hojeFeito ? '' : `<button type="button" class="btn" data-acao="nao-gastei" data-dia="${h}">${ic('ok', 18)}Não gastei nada hoje</button>`;
export function naoGastei(dia) {
  const h = hojeISO();
  if (dia !== h && dia !== diaMais(h, -1)) return;
  mudou(dia === h ? 'Anotado: hoje sem gastos. O fogo continua.' : 'Anotado: ontem sem gastos.', () => {
    S.D.semGasto = [...new Set([...(S.D.semGasto || []), dia])].sort().slice(-400);
  });
}
export function marcoVisto() {
  const o = minhaOfensiva();
  mudou('', () => { S.D.vistos.ofensiva = chaveMarco(o); });
}

/* ---------- o detalhe da ofensiva: o fogo grande, o escudo do lado e a escada de cores ---------- */
export function abrirOfensiva() {
  const h = hojeISO(), o = minhaOfensiva(h);
  const prox = NIVEIS.find(n => n.de > o.dias);
  /* só aparece a cor que a pessoa já teve. As outras ficam em segredo, com os dias que faltam */
  const visto = Math.max(o.dias, o.recorde), escada = NIVEIS.slice(1).map(n => n.de > visto ? `<li class="segredo"><span class="fogo" aria-hidden="true">${svgMisterio(32)}</span><span class="of-nome">Cor surpresa</span><small>${n.de} dias</small></li>` : `<li class="${o.nivel.id === n.id ? 'agora' : o.dias >= n.de ? 'feito' : ''}">${fogo(n, 20)}<span class="of-nome">${n.nome}</span><small>${n.de === 1 ? '1 dia' : `${n.de} dias`}</small>${o.nivel.id === n.id ? '<strong class="of-voce">você</strong>' : ''}</li>`).join('');
  abrirDialogo('Sua ofensiva', o.dias ? `${plural(o.dias, 'dia seguido', 'dias seguidos')} · ${o.nivel.nome}` : 'Comece hoje: anote um gasto ou diga que não gastou',
    `<div class="of-topo"><div class="of-fogo">${fogo(o.nivel, 44)}<div><strong class="m">${o.dias}</strong><span>${o.dias === 1 ? 'dia seguido' : 'dias seguidos'}</span><small>Recorde: <span class="m">${o.recorde}</span></small></div></div>
      <div class="of-escudo">${ic('escudo', 26)}<strong><span class="m">${o.escudos}</span> ${o.escudos === 1 ? 'escudo' : 'escudos'}</strong><small>Salva um dia esquecido</small></div></div>
    <h3 class="of-sub">Como funciona</h3>
    <ul class="of-regras"><li>Conta o dia em que você anota um gasto (aqui, por mensagem ou no atalho) ou toca em "Não gastei nada".</li><li>A cada 7 dias seguidos você ganha 1 escudo (guarda até 2). Esqueceu um dia? O escudo salva a ofensiva.</li><li>Anotou depois um gasto de ontem? Conta para ontem.</li></ul>
    <h3 class="of-sub">As cores do fogo</h3><p class="muted pequeno">${prox ? `Faltam ${plural(prox.de - o.dias, 'dia', 'dias')} para o seu fogo mudar de cor. ${prox.de > visto ? 'Qual vem agora? Só chegando lá.' : ''}` : 'Você chegou na cor mais alta.'}</p><ol class="of-escada">${escada}</ol>
    <div class="dlg-rodape">${botaoNaoGastei(h)}${ontemVazio(o, h) ? `<button type="button" class="btn btn-fantasma" data-acao="nao-gastei" data-dia="${diaMais(h, -1)}">Ontem também não</button>` : ''}${o.dias ? `<button type="button" class="btn btn-primario" data-acao="postar-ofensiva">${ic('compartilhar', 18)}Postar minha ofensiva</button>` : ''}</div>`);
}

/* ---------- a Nota do mês ---------- */
const PARTES = [['limite', 'Dias no limite'], ['meta', 'Meta de guardar'], ['constancia', 'Constância'], ['missoes', 'Missões da semana']];
const SUBIR = {
  limite: 'fique dentro do limite do dia nos próximos dias.',
  meta: 'guarde o que falta da meta do mês.',
  constancia: 'apareça todo dia, nem que seja para dizer "Não gastei nada".',
  missoes: 'cumpra a missão desta semana.',
};
const barra = (pts, max) => `<span class="np-barra" role="img" aria-label="${pts} de ${max} pontos"><span style="width:${Math.round(pts / max * 100)}%"></span></span>`;
const faixaHtml = f => `<span class="nota-faixa nf-${f.de}">${f.nome}</span>`;
function topoNota(n) {
  const prox = FAIXAS.find(f => f.de > n.nota), ant = n.faixa.de, f = prox ? (n.nota - ant) / (prox.de - ant) : 1;
  return `<button type="button" class="nota-topo nb-${n.faixa.id}" data-acao="ver-nota" aria-label="Nota ${n.nota} de 1000, ${n.faixa.nome}. Ver como é calculada">
    <span class="nota-emb">${svgEmblema(n.faixa.id, 76)}</span>
    <span class="nota-meio"><span class="nota-linha"><span class="nota-num m">${n.nota}</span><span class="nota-de">de 1000</span></span><span class="nota-faixa-nome">${n.faixa.nome}</span></span>
    <span class="nota-prox"><span class="np-barra np-clara"><span style="width:${Math.max(4, Math.round(f * 100))}%"></span></span><small>${prox ? `Faltam ${prox.de - n.nota} pontos para ${prox.nome}` : 'A faixa mais alta'}</small></span></button>`;
}
const prog = m => m.reais ? `${fmt0(m.progresso.n)} de no máximo ${fmt0(m.progresso.de)}` : `${m.progresso.n} de ${m.progresso.de}`;
const nivelHtml = m => `<span class="mb-nivel nv-${m.v}">${NIVEL_NOME[m.v]} · ${m.pts} pts</span>`;
function blocoMissao(h) {
  const sab = sabadoDe(h), w = semanaDeMissoes(S.D, sab, h), outroMes = mesDe(sab) !== mesDe(h) ? ` Conta para a nota de ${nomeMes(sab.slice(0, 7))}.` : '';
  if (!w.ofertas.length) return '';
  if (w.podeEscolher) return `<div class="missao-bloco"><div class="mb-cab"><h3>Missões da semana</h3><small>Escolha uma até quarta</small></div>
    <ul class="mb-ofertas">${w.ofertas.map(m => `<li><button type="button" class="mb-op" data-acao="missao-escolher" data-sab="${sab}" data-t="${m.t}" aria-label="Escolher a missão ${NIVEL_NOME[m.v].toLowerCase()}: ${m.titulo}, ${m.pts} pontos">${nivelHtml(m)}<span class="mb-tit">${m.titulo}</span>${m.feito ? `<small class="mb-ja">${ic('ok', 14)}já cumprida</small>` : ''}</button></li>`).join('')}</ul>
    <p class="muted pequeno">Quanto mais difícil, mais pontos. Se não escolher até quarta, vale a fácil.${outroMes}</p></div>`;
  const m = w.valendo, f = m.reais ? (m.feito ? 1 : 0) : m.progresso.n / m.progresso.de;
  const estado = m.feito ? `${ic('ok', 16)}Cumprida! +${m.pts} pontos` : m.espera ? `Fecha no sábado · ${prog(m)}` : prog(m);
  const ir = !m.feito && (m.acao ? `<button type="button" class="link" data-acao="${m.acao}">Fazer agora</button>` : m.ir ? `<button type="button" class="link" data-ir="${m.ir}">Fazer agora</button>` : '');
  return `<div class="missao-bloco${m.feito ? ' mb-feita' : ''}"><div class="mb-cab"><h3>Missão da semana</h3>${nivelHtml(m)}</div>
    <p class="mb-tit-grande">${m.titulo}</p>${m.reais ? '' : barra(m.progresso.n, m.progresso.de).replace('np-barra', 'np-barra mb-barra')}
    <p class="mb-estado"><span>${estado}</span>${ir || ''}</p>
    ${w.escolhida ? '' : `<p class="muted pequeno">Não teve escolha até quarta: vale a fácil.${outroMes}</p>`}${w.escolhida && outroMes ? `<p class="muted pequeno">${outroMes.trim()}</p>` : ''}</div>`;
}
export function missaoEscolher(sab, t) {
  const h = hojeISO(), w = semanaDeMissoes(S.D, sab, h), m = w.ofertas.find(x => x.t === t); if (!m || !w.podeEscolher) return;
  mudou(`Missão escolhida: ${m.titulo}. Vale ${m.pts} pontos.`, () => { escolherMissao(S.D, sab, t, h); });
}
/* na Hoje, o fogo e a nota são dois blocos pequenos. O resto abre ao tocar */
export const blocoFogo = o => `<button type="button" class="hj-bl hj-fogo" data-acao="ver-ofensiva"><span class="hj-t">Seu fogo</span><span class="hj-n"><span class="hj-chama fogo-${o.nivel.id}" aria-hidden="true">${svgChama(o.nivel.id, 34)}</span><span class="m">${o.dias}</span><small>${o.dias === 1 ? 'dia' : 'dias'}</small></span><span class="hj-x">${o.hojeFeito ? 'Hoje já contou' : o.dias ? 'Anote pra manter' : 'Comece hoje'}</span></button>`;
/* a missão num bloco do tamanho do fogo: o que falta fazer, e o resto ao tocar */
export function blocoMissaoMini(h = hojeISO()) {
  if (!minhaNota(h)) return '';
  const w = semanaDeMissoes(S.D, sabadoDe(h), h); if (!w.ofertas.length) return '';
  const m = w.valendo, esc_ = w.podeEscolher, n = esc_ ? 'Escolha' : m.feito ? 'Feita' : m.reais ? 'Valendo' : `<span class="m">${m.progresso.n}</span><small>de ${m.progresso.de}</small>`;
  return `<button type="button" class="hj-bl hj-mis" data-acao="ver-missao"><span class="hj-t">Missão da semana</span><span class="hj-n">${ic(m?.feito && !esc_ ? 'ok' : 'bandeira', 22)}${n}</span><span class="hj-x">${esc_ ? 'Uma de 3, até quarta' : m.titulo}</span></button>`;
}
export function abrirMissao() {
  const h = hojeISO(), n = minhaNota(h); if (!n) return;
  abrirDialogo('Missão da semana', 'Cumprir sobe a sua nota do mês.', `<div class="mis-dlg">${cartaoMissao(n, h)}${cartaoNota(n)}</div>`);
}
export const cartaoNota = n => n ? `<button type="button" class="hj-bl nota-mes" data-acao="ver-nota" aria-label="Nota de ${nomeMes(n.mes)}: ${n.nota} de 1000, ${n.faixa.nome}. Ver como subir"><span class="hj-t">Nota de ${nomeMes(n.mes)}</span><span class="hj-n"><span class="nota-num m">${n.nota}</span><small>de 1000</small></span><span class="hj-x">${n.faixa.nome}</span><span class="nota-emb">${svgEmblema(n.faixa.id, 40)}</span></button>` : '';
export function cartaoMissao(n, h) {
  const m = n ? blocoMissao(h) + linhaNoHoje() : ''; return m ? `<section class="hj-missao" aria-label="Missão da semana">${m}</section>` : '';
}
export function abrirNota() {
  const h = hojeISO(), n = minhaNota(h); if (!n) return;
  const P = n.partes, feitas = P.missoes.lista.filter(w => w.pts > 0).length;
  const exp = {
    limite: P.limite && `${P.limite.n} de ${P.limite.de} dias dentro do limite do dia.`,
    meta: P.meta && `${Math.round(P.meta.f * 100)}% da meta de guardar do mês.`,
    constancia: `Apareceu em ${P.constancia.n} de ${plural(P.constancia.de, 'dia', 'dias')}.`,
    missoes: `${feitas} de ${plural(P.missoes.lista.length, 'semana', 'semanas')} com a missão cumprida. Fácil vale 10, média 18 e difícil 25 (até 100 no mês).`,
  };
  const partes = PARTES.map(([k, nome]) => `<li><div class="np-cab"><strong>${nome}</strong><span class="m">${P[k] ? `${P[k].pts} de ${P[k].max}` : 'fora'}</span></div>${P[k] ? barra(P[k].pts, P[k].max) : ''}<small class="muted">${P[k] ? exp[k] : 'Precisa do plano montado para contar.'}</small></li>`).join('');
  const missoes = P.missoes.lista.map(w => { const m = w.valendo; return `<li class="${w.pts ? 'feito' : ''}">${ic(w.pts ? 'ok' : 'bandeira', 16)}<span>${m ? m.titulo : 'Ainda dá para escolher a missão'}<small class="muted">semana até ${dm(w.sabado)}${m ? ` · ${NIVEL_NOME[m.v]}${w.escolhida ? '' : ' (sem escolha)'}` : ''}</small></span><strong class="m">${w.pts ? `+${w.pts}` : m?.feito === false && w.sabado < h ? 'não deu' : '—'}</strong></li>`; }).join('');
  const hist = Object.entries(S.D.notas || {}).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 12);
  abrirDialogo(`Nota de ${nomeMes(n.mes)}`, `${n.nota} de 1000 · ${n.faixa.nome}${n.parcial ? ' · parcial' : ''}`,
    `${topoNota(n)}${n.paraSubir ? `<p class="nota-subir"><strong>Para subir:</strong> ${SUBIR[n.paraSubir]}</p>` : ''}<p class="muted">A nota vai de 0 a 1000 e fecha no último dia do mês. Durante o mês ela conta só os dias que já passaram.</p>
    <ul class="nota-exp">${partes}</ul>
    <h3 class="of-sub">Missões de ${nomeMes(n.mes)}</h3><ul class="nota-missoes">${missoes}</ul>
    <h3 class="of-sub">Faixas</h3><p class="muted pequeno">Começando até 399 · No caminho a partir de 400 · Mandando bem 600 · Craque 800 · Lenda 900.</p>
    ${hist.length ? `<h3 class="of-sub">Meses anteriores</h3><ul class="nota-hist">${hist.map(([mm, v]) => `<li><span>${cap(nomeMesAno(mm))}</span><strong class="m">${v}</strong>${faixaHtml(faixaNota(v))}</li>`).join('')}</ul>` : ''}
    <div class="dlg-rodape"><button type="button" class="btn btn-primario" data-acao="postar-nota">${ic('compartilhar', 18)}Postar minha nota</button></div>`);
}

/* ---------- imagens para postar: dias e pontos, nunca reais ---------- */
const LETRAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
export function postarOfensiva() {
  const h = hojeISO(), o = minhaOfensiva(h);
  const semana = Array.from({ length: 7 }, (_, i) => { const d = diaMais(h, i - 6); return { letra: LETRAS[new Date(d + 'T12:00').getDay()], estado: estadoDoDia(o, d, h) }; });
  return story({ arquivo: 'tino-ofensiva.png', fita: `Minha ofensiva: ${o.nivel.nome}`, grande: String(o.dias), unidade: o.dias === 1 ? 'dia seguido' : 'dias seguidos', semana, nivel: Math.min(1, .2 + o.dias / 60) });
}
export function postarNota() {
  const n = minhaNota(hojeISO()); if (!n) return;
  return story({ arquivo: 'tino-nota-do-mes.png', fita: `Minha nota de ${nomeMes(n.mes)}${n.parcial ? ', até agora' : ''}`, grande: String(n.nota), unidade: 'de 1000', selo: n.faixa.nome, nivel: n.nota / 1000, feliz: n.nota >= 800 });
}

/* ---------- a animação quando a ofensiva sobe ---------- */
export function depoisHoje() {
  const o = minhaOfensiva(), antes = S.D.vistos.fogo;
  if (antes === String(o.dias)) return;
  S.D.vistos.fogo = String(o.dias); salvar();
  if (antes == null || o.dias <= +antes) return;   // primeira vez ou caiu: só guarda
  animarFogo(+antes, o);
}
function animarFogo(de, o) {
  document.querySelector('.fogo-anim')?.remove();
  const velho = NIVEIS.slice().reverse().find(x => x.de <= de), mudou = velho.id !== o.nivel.id;
  const txt = mudou ? `Seu fogo virou ${o.nivel.nome}!` : o.dias === 1 ? 'A ofensiva começou!' : `+1 dia. O fogo continua aceso.`;
  const faiscas = Array.from({ length: 12 }, (_, i) => `<i style="--a:${i * 30}deg;--d:${110 + (i % 3) * 28}px;--t:${(i % 4) * 60}ms"></i>`).join('');
  const el = document.createElement('div');
  el.className = 'fogo-anim'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
  el.innerHTML = `<div class="fa-cartao fogo-${o.nivel.id}">
    <div class="fa-chama">${mudou ? `<span class="fa-velha">${svgChama(velho.id, 150)}</span>` : ''}<span class="fa-nova${mudou ? ' fa-troca' : ''}">${svgChama(o.nivel.id, 150)}</span><span class="fa-faiscas" aria-hidden="true">${faiscas}</span></div>
    <div class="fa-num" aria-hidden="true"><span class="fa-velho m">${de}</span><span class="fa-novo m">${o.dias}</span></div>
    <p class="fa-dias" aria-hidden="true">${o.dias === 1 ? 'dia de ofensiva' : 'dias de ofensiva'}</p>
    <p class="fa-txt" aria-hidden="true">${txt}</p><span class="sr-only">Ofensiva: ${plural(o.dias, 'dia', 'dias')}. ${txt}</span></div>`;
  const fechar = () => { el.classList.add('saindo'); setTimeout(() => el.remove(), 300); document.removeEventListener('keydown', tecla); };
  const tecla = e => { if (e.key === 'Escape') fechar(); };
  el.addEventListener('click', fechar); document.addEventListener('keydown', tecla);
  document.body.append(el); setTimeout(fechar, mudou ? 3400 : 2600);
}
