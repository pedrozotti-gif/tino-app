/* Gatilho 2 na tela: o selo do fogo (ofensiva de dias), a comemoração dos marcos, o "Não gastei nada" e a Nota do mês.
   As contas ficam em ../ofensiva.js. Nas imagens para postar: só dias e pontos, nunca reais. */
import { ic, plural, nomeMes, cap } from '../util.js';
import { S, salvar } from '../estado.js';
import { hojeISO, mesDe } from '../calculos.js';
import { abrirDialogo, mudou } from '../nucleo.js';
import { story } from '../story.js';
import { diaMais } from '../dia.js';
import { ofensiva, estadoDoDia, notaDoMes, missaoDaSemana, fecharNotas, NIVEIS, MARCOS, faixaNota } from '../ofensiva.js';

const dm = d => `${+d.slice(8)}/${+d.slice(5, 7)}`;
const nomeMesAno = m => `${nomeMes(m)} de ${m.slice(0, 4)}`;
const sabadoDe = d => { let s = d; while (new Date(s + 'T12:00').getDay() !== 6) s = diaMais(s, 1); return s; };
const fogo = (nivel, t = 18) => `<span class="fogo fogo-${nivel.id}" aria-hidden="true">${ic('fogo', t)}</span>`;
const chaveMarco = o => `${o.marco}:${o.desde}`;

export const minhaOfensiva = (h = hojeISO()) => ofensiva(S.D, h);
export function minhaNota(h = hojeISO()) {
  if (fecharNotas(S.D, h)) salvar();   // um mês acabou: guarda a nota dele no histórico
  return notaDoMes(S.D, mesDe(h), h);
}

/* ---------- o selo no topo da Hoje ---------- */
export function seloOfensiva(o) {
  const rot = o.dias ? `Ofensiva de ${plural(o.dias, 'dia', 'dias')}, ${o.nivel.nome}` : 'Ofensiva: comece hoje';
  return `<button type="button" class="selo-fogo fogo-${o.nivel.id}" data-acao="ver-ofensiva" aria-label="${rot}" title="${rot}">${ic('fogo', 20)}<span class="m">${o.dias}</span><span class="selo-dias">${o.dias === 1 ? 'dia' : 'dias'}</span></button>`;
}

/* ---------- o cartão do dia: comemoração de marco, ou "não gastei nada" ---------- */
export function cartaoOfensiva(o, h) {
  if (o.marco && S.D.vistos.ofensiva !== chaveMarco(o)) {
    const prox = NIVEIS.find(n => n.de > o.dias);
    return `<section class="card of-marco fogo-${o.nivel.id}" aria-labelledby="hMarco">${fogo(o.nivel, 30)}
      <div class="of-txt"><h2 id="hMarco">${plural(o.marco, 'dia', 'dias')} de ofensiva!</h2><p>Seu fogo agora é <strong>${o.nivel.nome}</strong>.${prox ? ` Próxima cor com ${prox.de} dias.` : ' A cor mais alta de todas.'}</p></div>
      <div class="of-acoes"><button type="button" class="btn btn-p btn-primario" data-acao="postar-ofensiva">${ic('compartilhar', 16)}Postar</button><button type="button" class="btn btn-p btn-fantasma" data-acao="of-visto">Fechar</button></div></section>`;
  }
  if (o.hojeFeito) return '';
  const ontem = diaMais(h, -1), ini = S.D.vistos?.inicio;
  const ontemVazio = !o.presentes.has(ontem) && (!ini || ontem >= ini) && !(S.D.semGasto || []).includes(ontem);
  const tit = o.dias ? `Mantenha seus ${plural(o.dias, 'dia', 'dias')}` : 'Comece uma ofensiva hoje';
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
  const escada = NIVEIS.slice(1).map(n => `<li class="${o.nivel.id === n.id ? 'agora' : o.dias >= n.de ? 'feito' : ''}">${fogo(n, 20)}<span class="of-nome">${n.nome}</span><small>${n.de === 1 ? '1 dia' : `${n.de} dias`}</small>${o.nivel.id === n.id ? '<strong class="of-voce">você</strong>' : ''}</li>`).join('');
  abrirDialogo('Sua ofensiva', o.dias ? `${plural(o.dias, 'dia seguido', 'dias seguidos')} · ${o.nivel.nome}` : 'Comece hoje: anote um gasto ou diga que não gastou',
    `<div class="of-numeros"><div>${fogo(o.nivel, 28)}<strong class="m">${o.dias}</strong><small>dias agora</small></div><div><strong class="m">${o.recorde}</strong><small>seu recorde</small></div><div>${ic('escudo', 22)}<strong class="m">${o.escudos}</strong><small>${o.escudos === 1 ? 'escudo' : 'escudos'}</small></div></div>
    <h3 class="of-sub">${cap(nomeMes(mes))}</h3><div class="of-semana">${sem}</div>${cal}
    <p class="of-legenda"><span class="ofc ofc-presente mini" aria-hidden="true"></span>contou <span class="ofc ofc-escudo mini" aria-hidden="true">${ic('escudo', 10)}</span>escudo <span class="ofc ofc-vazio mini" aria-hidden="true"></span>sem nada</p>
    <h3 class="of-sub">Como funciona</h3>
    <ul class="of-regras"><li>Conta o dia em que você anota um gasto (aqui, no Telegram ou no atalho) ou toca em "Não gastei nada".</li><li>A cada 7 dias seguidos você ganha 1 escudo (guarda até 2). Esqueceu um dia? O escudo salva a ofensiva.</li><li>Anotou depois um gasto de ontem? Conta para ontem.</li></ul>
    <h3 class="of-sub">As cores do fogo</h3><p class="muted pequeno">${prox ? `Faltam ${plural(prox.de - o.dias, 'dia', 'dias')} para o ${prox.nome}.` : 'Você chegou na cor mais alta.'}</p><ol class="of-escada">${escada}</ol>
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
function linhaParte([k, nome], n) {
  const p = n.partes[k];
  if (!p) return `<li class="np-fora"><span class="np-nome">${nome}</span><button type="button" class="link" data-ir="plano">Monte o plano para valer</button></li>`;
  return `<li><span class="np-nome">${nome}</span>${barra(p.pts, p.max)}<span class="np-pts m">${p.pts}<small>/${p.max}</small></span></li>`;
}
export function cartaoNota(n, h) {
  if (!n) return '';
  const m = missaoDaSemana(S.D, sabadoDe(h), h);
  return `<section class="card nota-mes" aria-labelledby="hNota"><div class="card-cab"><h2 id="hNota">Nota de ${nomeMes(n.mes)}</h2><span class="m4-acoes"><button type="button" class="btn btn-p btn-fantasma" data-acao="postar-nota">${ic('compartilhar', 16)}Postar</button></span></div>
    <button type="button" class="nota-topo" data-acao="ver-nota" aria-label="Nota ${n.nota} de 1000, ${n.faixa.nome}. Ver como é calculada"><span class="nota-num m">${n.nota}</span><span class="nota-de">de 1000</span>${faixaHtml(n.faixa)}</button>
    <ul class="nota-partes">${PARTES.map(p => linhaParte(p, n)).join('')}</ul>
    <p class="nota-missao">${ic(m.feito ? 'ok' : 'bandeira', 16)}<span><strong>Missão da semana:</strong> ${m.titulo}</span><span class="m nm-prog">${m.feito ? 'feita' : `${m.progresso.n} de ${m.progresso.de}`}</span></p>
    ${n.paraSubir ? `<p class="nota-subir muted pequeno">Para subir: ${SUBIR[n.paraSubir]}</p>` : ''}
    ${n.parcial ? '<p class="muted pequeno">Parcial: conta só os dias que já passaram. Fecha no último dia do mês.</p>' : ''}</section>`;
}
export function abrirNota() {
  const h = hojeISO(), n = minhaNota(h); if (!n) return;
  const P = n.partes, m = missaoDaSemana(S.D, sabadoDe(h), h);
  const exp = {
    limite: P.limite && `${P.limite.n} de ${P.limite.de} dias dentro do limite do dia.`,
    meta: P.meta && `${Math.round(P.meta.f * 100)}% da meta de guardar do mês.`,
    constancia: `Apareceu em ${P.constancia.n} de ${plural(P.constancia.de, 'dia', 'dias')}.`,
    missoes: `${plural(P.missoes.lista.filter(x => x.feito).length, 'missão cumprida', 'missões cumpridas')}, 25 pontos cada.`,
  };
  const partes = PARTES.map(([k, nome]) => `<li><div class="np-cab"><strong>${nome}</strong><span class="m">${P[k] ? `${P[k].pts} de ${P[k].max}` : 'fora'}</span></div>${P[k] ? barra(P[k].pts, P[k].max) : ''}<small class="muted">${P[k] ? exp[k] : 'Precisa do plano montado para contar.'}</small></li>`).join('');
  const missoes = P.missoes.lista.map(x => `<li class="${x.feito ? 'feito' : ''}">${ic(x.feito ? 'ok' : 'bandeira', 16)}<span>${x.titulo}<small class="muted">semana até ${dm(x.sabado)}</small></span><strong class="m">${x.feito ? 'feita' : `${x.progresso.n} de ${x.progresso.de}`}</strong></li>`).join('');
  const hist = Object.entries(S.D.notas || {}).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 12);
  abrirDialogo(`Nota de ${nomeMes(n.mes)}`, `${n.nota} de 1000 · ${n.faixa.nome}${n.parcial ? ' · parcial' : ''}`,
    `<p class="muted">A nota vai de 0 a 1000 e fecha no último dia do mês. Durante o mês ela conta só os dias que já passaram.</p>
    <ul class="nota-exp">${partes}</ul>
    <h3 class="of-sub">Missões de ${nomeMes(n.mes)}</h3><ul class="nota-missoes">${missoes || `<li>${ic('bandeira', 16)}<span>${m.titulo}</span></li>`}</ul>
    <h3 class="of-sub">Faixas</h3><p class="muted pequeno">Começando até 399 · No caminho a partir de 400 · Mandando bem 600 · Craque 800 · Lenda 900.</p>
    ${hist.length ? `<h3 class="of-sub">Meses anteriores</h3><ul class="nota-hist">${hist.map(([mm, v]) => `<li><span>${cap(nomeMesAno(mm))}</span><strong class="m">${v}</strong>${faixaHtml(faixaNota(v))}</li>`).join('')}</ul>` : ''}
    <div class="dlg-rodape"><button type="button" class="btn btn-primario" data-acao="postar-nota">${ic('compartilhar', 18)}Postar minha nota</button></div>`);
}

/* ---------- imagens para postar: dias e pontos, nunca reais ---------- */
const COR_STORY = { apagado: 'roxo', faisca: 'coral', chama: 'coral', rosa: 'coral', roxo: 'roxo', azul: 'azul', verde: 'menta', ouro: 'coral', lenda: 'roxo' };
export function postarOfensiva() {
  const h = hojeISO(), o = minhaOfensiva(h), n = notaDoMes(S.D, mesDe(h), h), prox = MARCOS.find(x => x > o.dias);
  return story({ arquivo: 'tino-ofensiva.png', cor: COR_STORY[o.nivel.id], cara: o.dias >= 7 ? 'uau' : 'feliz', kicker: 'Minha ofensiva no Tino', titulo: `${plural(o.dias, 'dia', 'dias')} seguidos`,
    frase: `${o.nivel.nome}. Anotando o meu dinheiro todo dia.`, ...(prox ? { progresso: o.dias / prox, rotuloProgresso: `Próximo marco: ${prox} dias` } : {}),
    destaques: [['Recorde', plural(o.recorde, 'dia', 'dias')], n ? [`Nota de ${nomeMes(n.mes)}`, `${n.nota} · ${n.faixa.nome}`] : null].filter(Boolean) });
}
export function postarNota() {
  const h = hojeISO(), n = minhaNota(h), o = minhaOfensiva(h); if (!n) return;
  const P = n.partes, feitas = P.missoes.lista.filter(x => x.feito).length;
  return story({ arquivo: 'tino-nota-do-mes.png', cor: n.nota >= 800 ? 'menta' : 'roxo', cara: n.nota >= 600 ? 'uau' : 'feliz', kicker: `Minha nota de ${nomeMes(n.mes)}`, titulo: `${n.nota} de 1000`,
    frase: `${n.faixa.nome}${n.parcial ? ' (até agora)' : ''}`, progresso: n.nota / 1000, rotuloProgresso: n.faixa.nome,
    destaques: [o.dias ? ['Ofensiva', `${plural(o.dias, 'dia', 'dias')} · ${o.nivel.nome}`] : null, P.limite ? ['Dias no limite', `${P.limite.n} de ${P.limite.de}`] : null, ['Missões da semana', `${feitas} de ${P.missoes.lista.length}`]].filter(Boolean) });
}
