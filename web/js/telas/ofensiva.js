/* Gatilho 2 na tela: o selo do fogo (ofensiva de dias), a comemoração dos marcos, o "Não gastei nada" e a Nota do mês.
   As contas ficam em ../ofensiva.js. Nas imagens para postar: só dias e pontos, nunca reais. */
import { ic, plural, nomeMes, cap, fmt0 } from '../util.js';
import { S, salvar } from '../estado.js';
import { hojeISO, mesDe } from '../calculos.js';
import { abrirDialogo, mudou } from '../nucleo.js';
import { story } from '../story.js';
import { svgChama, svgMisterio, PALETA } from '../fogo.js';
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
export function cartaoOfensiva(o, h) {
  if (o.marco && S.D.vistos.ofensiva !== chaveMarco(o)) {
    const prox = NIVEIS.find(n => n.de > o.dias);
    return `<section class="card of-marco fogo-${o.nivel.id}" aria-labelledby="hMarco">${fogo(o.nivel, 30)}
      <div class="of-txt"><h2 id="hMarco">${plural(o.marco, 'dia', 'dias')} de ofensiva!</h2><p>Seu fogo agora é <strong>${o.nivel.nome}</strong>.${prox ? ` A próxima cor chega com ${prox.de} dias, e é surpresa.` : ' A cor mais alta de todas.'}</p></div>
      <div class="of-acoes"><button type="button" class="btn btn-p btn-primario" data-acao="postar-ofensiva">${ic('compartilhar', 16)}Postar</button><button type="button" class="btn btn-p btn-fantasma" data-acao="of-visto">Fechar</button></div></section>`;
  }
  if (o.hojeFeito) return '';
  const ontem = diaMais(h, -1), ini = S.D.vistos?.inicio;
  const ontemVazio = !o.presentes.has(ontem) && (!ini || ontem >= ini) && !(S.D.semGasto || []).includes(ontem);
  const tit = o.dias ? (o.dias === 1 ? 'Mantenha o fogo aceso' : `Mantenha seus ${o.dias} dias`) : 'Comece uma ofensiva hoje';
  const txt = o.dias ? 'Anote um gasto ou diga que não gastou nada, e o fogo continua.' : 'Cada dia em que você anota um gasto ou diz que não gastou conta um dia.';
  return `<section class="card of-hoje" aria-labelledby="hOfHoje">${fogo(o.nivel, 26)}
    <div class="of-txt"><h2 id="hOfHoje">${tit}</h2><p>${txt}</p></div>
    <div class="of-acoes"><button type="button" class="btn btn-p" data-acao="nao-gastei" data-dia="${h}">${ic('ok', 16)}Não gastei nada hoje</button>${ontemVazio ? `<button type="button" class="btn btn-p btn-fantasma" data-acao="nao-gastei" data-dia="${ontem}">Ontem também não</button>` : ''}</div></section>`;
}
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

/* ---------- o detalhe da ofensiva: calendário do mês, recorde, escudos e a escada de cores ---------- */
export function abrirOfensiva() {
  const h = hojeISO(), o = minhaOfensiva(h), mes = mesDe(h), ini = mes + '-01';
  const vazios = new Date(ini + 'T12:00').getDay(), dias = [];
  for (let d = ini; mesDe(d) === mes; d = diaMais(d, 1)) dias.push(d);
  const ROT = { presente: 'contou', escudo: 'salvo pelo escudo', vazio: 'ficou sem nada', hoje: 'hoje, ainda falta', futuro: '', antes: '' };
  const cel = d => { const e = estadoDoDia(o, d, h); return `<li class="ofc ofc-${e}${d === h ? ' ofc-agora' : ''}" aria-label="Dia ${+d.slice(8)}${ROT[e] ? ': ' + ROT[e] : ''}">${e === 'escudo' ? ic('escudo', 14) : `<span>${+d.slice(8)}</span>`}</li>`; };
  const cal = `<ol class="of-cal" aria-label="Dias de ${nomeMes(mes)}">${'<li class="ofc ofc-nada" aria-hidden="true"></li>'.repeat(vazios)}${dias.map(cel).join('')}</ol>`;
  const sem = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(l => `<span aria-hidden="true">${l}</span>`).join('');
  const prox = NIVEIS.find(n => n.de > o.dias);
  /* só aparece a cor que a pessoa já teve. As outras ficam em segredo, com os dias que faltam */
  const visto = Math.max(o.dias, o.recorde), escada = NIVEIS.slice(1).map(n => n.de > visto ? `<li class="segredo"><span class="fogo" aria-hidden="true">${svgMisterio(32)}</span><span class="of-nome">Cor surpresa</span><small>${n.de} dias</small></li>` : `<li class="${o.nivel.id === n.id ? 'agora' : o.dias >= n.de ? 'feito' : ''}">${fogo(n, 20)}<span class="of-nome">${n.nome}</span><small>${n.de === 1 ? '1 dia' : `${n.de} dias`}</small>${o.nivel.id === n.id ? '<strong class="of-voce">você</strong>' : ''}</li>`).join('');
  abrirDialogo('Sua ofensiva', o.dias ? `${plural(o.dias, 'dia seguido', 'dias seguidos')} · ${o.nivel.nome}` : 'Comece hoje: anote um gasto ou diga que não gastou',
    `<div class="of-numeros"><div>${fogo(o.nivel, 28)}<strong class="m">${o.dias}</strong><small>dias agora</small></div><div><strong class="m">${o.recorde}</strong><small>seu recorde</small></div><div>${ic('escudo', 22)}<strong class="m">${o.escudos}</strong><small>${o.escudos === 1 ? 'escudo' : 'escudos'}</small></div></div>
    <h3 class="of-sub">${cap(nomeMes(mes))}</h3><div class="of-semana">${sem}</div>${cal}
    <p class="of-legenda"><span class="ofc ofc-presente mini" aria-hidden="true"></span>contou <span class="ofc ofc-escudo mini" aria-hidden="true">${ic('escudo', 10)}</span>escudo <span class="ofc ofc-vazio mini" aria-hidden="true"></span>sem nada</p>
    <h3 class="of-sub">Como funciona</h3>
    <ul class="of-regras"><li>Conta o dia em que você anota um gasto (aqui, por mensagem ou no atalho) ou toca em "Não gastei nada".</li><li>A cada 7 dias seguidos você ganha 1 escudo (guarda até 2). Esqueceu um dia? O escudo salva a ofensiva.</li><li>Anotou depois um gasto de ontem? Conta para ontem.</li></ul>
    <h3 class="of-sub">As cores do fogo</h3><p class="muted pequeno">${prox ? `Faltam ${plural(prox.de - o.dias, 'dia', 'dias')} para o seu fogo mudar de cor. ${prox.de > visto ? 'Qual vem agora? Só chegando lá.' : ''}` : 'Você chegou na cor mais alta.'}</p><ol class="of-escada">${escada}</ol>
    <div class="dlg-rodape">${o.dias ? `<button type="button" class="btn btn-primario" data-acao="postar-ofensiva">${ic('compartilhar', 18)}Postar minha ofensiva</button>` : ''}</div>`);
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
const MUNDO_FOGO = { apagado: 'noite', faisca: 'ouro', chama: 'sol', rosa: 'sol', roxo: 'noite', azul: 'mar', verde: 'jardim', ouro: 'ouro', lenda: 'noite' };
const LETRAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
export function postarOfensiva() {
  const h = hojeISO(), o = minhaOfensiva(h), n = notaDoMes(S.D, mesDe(h), h), prox = NIVEIS.find(x => x.de > o.dias);
  const semana = Array.from({ length: 7 }, (_, i) => { const d = diaMais(h, i - 6); return { letra: LETRAS[new Date(d + 'T12:00').getDay()], estado: estadoDoDia(o, d, h) }; });
  const ant = [...NIVEIS].reverse().find(x => x.de <= o.dias);
  return story({ arquivo: 'tino-ofensiva.png', mundo: MUNDO_FOGO[o.nivel.id] || 'noite', cara: 'forca', aderece: 'faixa', fita: 'Minha ofensiva', chama: PALETA[o.nivel.id]?.chama, grande: String(o.dias), unidade: o.dias === 1 ? 'dia seguido' : 'dias seguidos', semana, selo: o.nivel.nome,
    destaques: [['Recorde', plural(o.recorde, 'dia', 'dias')], prox ? [`Pra ${prox.nome.toLowerCase()}`, `${prox.de - o.dias === 1 ? 'falta' : 'faltam'} ${plural(prox.de - o.dias, 'dia', 'dias')}`] : ['Chegou na', 'cor mais alta'], n ? ['Nota do mês', `${n.nota} de 1000`] : null, o.escudos ? ['Escudos', String(o.escudos)] : null].filter(Boolean) });
}
export function postarNota() {
  const h = hojeISO(), n = minhaNota(h), o = minhaOfensiva(h); if (!n) return;
  const P = n.partes;
  return story({ arquivo: 'tino-nota-do-mes.png', mundo: { comecando: 'sol', caminho: 'mar', bem: 'noite', craque: 'jardim', lenda: 'ouro' }[n.faixa.id] || 'noite', cara: n.nota >= 600 ? 'uau' : 'feliz', aderece: n.nota >= 800 ? 'coroa' : 'estrela', fita: `Minha nota de ${nomeMes(n.mes)}`, grande: String(n.nota), unidade: 'de 1000', partes: PARTES.map(([k, nome]) => [nome, P[k] ? P[k].pts : null, P[k] ? P[k].max : 0]),
    destaques: [['Minha faixa', n.faixa.nome], ['Ofensiva', plural(o.dias, 'dia', 'dias')], ['Missões', `${P.missoes.lista.filter(w => w.pts > 0).length} de ${P.missoes.lista.length}`], n.parcial ? ['Ainda rolando', `até ${+h.slice(8)} de ${nomeMes(h.slice(0, 7))}`] : null].filter(Boolean) });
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
