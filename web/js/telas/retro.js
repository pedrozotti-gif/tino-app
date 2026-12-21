/* Retrospectiva (do mês ou do ano, em telas que passam de lado), Metas do ano e o resumo da semana.
   As contas ficam em dia.js. */
import { $, $$, ic, esc, fmt0, nomeMes, cap, plural, novoId, parseValor, valorInput, campo, mostrarErros, toast, MESES } from '../util.js';
import { S, salvar } from '../estado.js';
import { hojeISO, mesDe, addMes } from '../calculos.js';
import { app, topo, vazio, abrirDialogo, mudou, avisoLegal } from '../nucleo.js';
import { retrospectiva, resumoSemana, situacaoMetas, metasSugeridas, TIPOS_META } from '../dia.js';
import { tenho } from './bolsos.js';

const M = v => `<span class="m">${fmt0(v)}</span>`;
const dm = d => `${+d.slice(8)} de ${MESES[+d.slice(5, 7) - 1]}`;
const nomeP = p => p.length === 4 ? p : `${nomeMes(p)} de ${p.slice(0, 4)}`;

/* ---------- retrospectiva ---------- */
export function vRetro(periodo) {
  const h = hojeISO(), per = /^\d{4}(-\d{2})?$/.test(periodo || '') ? periodo : (h.slice(5, 7) === '12' ? h.slice(0, 4) : addMes(mesDe(h), -1));
  const r = retrospectiva(S.D, per, h), titulo = `Retrospectiva ${per.length === 4 ? per : cap(nomeMes(per))}`;
  const voltar = `<button type="button" class="btn" data-ir="mais">${ic('voltar', 18)}Voltar</button>`;
  if (!r) return `${topo(titulo, '')}<section class="card">${vazio('historico', 'Ainda é pouco para contar uma história', `Com mais gastos anotados em ${per.length === 4 ? per : nomeMes(per)}, o Tino monta a sua retrospectiva.`, `<button type="button" class="btn btn-primario" data-acao="anotar">${ic('mais', 18)}Anotar gasto</button>`)}</section>`;
  const ano = r.ano, tela = (cor, rot, grande, linha, extra = '') => `<section class="story st-${cor}" aria-roledescription="tela"><p class="st-rot">${rot}</p><p class="st-grande">${grande}</p>${linha ? `<p class="st-linha">${linha}</p>` : ''}${extra}</section>`;
  const T = [
    tela('roxo', ano ? `O seu ${r.periodo} no Tino` : `O seu ${nomeMes(r.periodo)}`, M(r.total), `foi o que você anotou${r.ini > `${r.periodo}-01` ? ` desde ${dm(r.ini)}` : ''}. Dá ${M(r.porDia)} por dia.`),
    tela('coral', 'Para onde mais foi', esc(r.grupos[0].nome), `${M(r.grupos[0].v)}, ${Math.round(r.grupos[0].v / r.total * 100)}% de tudo`,
      r.grupos.length > 1 ? `<ol class="st-lista">${r.grupos.slice(1).map((g, i) => `<li><b>${i + 2}</b>${esc(g.nome)} <span class="m">${fmt0(g.v)}</span></li>`).join('')}</ol>` : ''),
    r.lugar ? tela('ambar', 'Seu lugar preferido', esc(r.lugar.nome), `Você passou por lá ${r.lugar.vezes} vezes.`) : null,
    tela('azul', 'O maior gasto', M(r.maior.valor), `${esc(r.maior.nome)}, em ${dm(r.maior.data)}.`),
    tela('verde', 'Dias sem gastar nada', String(r.semGastar), r.semGastar ? `de ${r.dias} dias. ${r.semGastar >= r.dias / 4 ? 'Muita gente não chega nisso!' : 'Cada um conta.'}` : 'Tudo bem: o importante é saber para onde vai.'),
    r.guardado > 0 || r.desejos.length ? tela('roxo', 'O que ficou com você', r.guardado > 0 ? M(r.guardado) : esc(r.desejos[0]), [r.guardado > 0 ? 'guardados no plano' : '', r.desejos.length ? `${r.guardado > 0 ? 'e ' : ''}${plural(r.desejos.length, 'desejo realizado', 'desejos realizados')}${r.guardado > 0 ? `: ${r.desejos.map(esc).join(', ')}` : ''}` : ''].filter(Boolean).join(' ')) : null,
    ano && r.economico ? tela('azul', 'O mês mais econômico', cap(nomeMes(r.economico)), `${M(r.porMes[r.economico])} em gastos.`) : null,
    tela('final', ano ? `E ${+r.periodo + 1}?` : 'E agora?', ano ? 'Bora escolher as metas' : 'Mais um mês pela frente', ano ? 'O Tino sugere a partir do seu plano. Você escolhe.' : 'Siga anotando: o próximo resumo fica ainda melhor.',
      `<div class="st-ac">${ano ? `<button type="button" class="btn btn-branco" data-ir="metasano">${ic('bandeira', 18)}Escolher as metas</button>` : ''}<button type="button" class="btn btn-branco" data-acao="retro-copiar" data-p="${r.periodo}">${ic('copiar', 18)}Copiar o resumo</button></div>`),
  ].filter(Boolean);
  return `${topo(titulo, `${plural(T.length, 'tela', 'telas')} · passe para o lado`, voltar)}<div class="stories" id="stories" tabindex="0" aria-label="${titulo}">${T.join('')}</div>
    <div class="st-nav"><button type="button" class="icone-redondo" data-acao="st-ant" aria-label="Tela anterior">${ic('voltar', 20)}</button><ol class="st-pontos" aria-hidden="true">${T.map((_, i) => `<li${i ? '' : ' class="on"'}></li>`).join('')}</ol><button type="button" class="icone-redondo" data-acao="st-prox" aria-label="Próxima tela">${ic('seta', 20)}</button></div>${avisoLegal()}`;
}
/* depois de desenhar: marca como vista e liga os pontinhos ao que está na tela */
export function depoisRetro(periodo) {
  const box = $('#stories'); if (!box) return;
  const k = (periodo || '').length === 4 ? 'retro' : 'retroMes';
  if (periodo && S.D.vistos[k] !== periodo) { S.D.vistos[k] = periodo; salvar(); }
  const pts = $$('.st-pontos li'), atual = () => Math.round(box.scrollLeft / Math.max(1, box.clientWidth));
  box.addEventListener('scroll', () => { const i = atual(); pts.forEach((p, j) => p.classList.toggle('on', i === j)); }, { passive: true });
}
export function passarStory(n) {
  const box = $('#stories'); if (!box) return;
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
  box.scrollBy({ left: n * box.clientWidth, behavior: reduz ? 'auto' : 'smooth' });
}
export function textoRetro(p) {
  const r = retrospectiva(S.D, p, hojeISO()); if (!r) return '';
  return [`Minha retrospectiva ${nomeP(p)} no Tino:`, `- Gastei ${fmt0(r.total)}, mais em ${r.grupos[0].nome}`, r.lugar ? `- Lugar preferido: ${r.lugar.nome} (${r.lugar.vezes} vezes)` : '', `- ${r.semGastar} dias sem gastar nada`, r.guardado > 0 ? `- Guardei ${fmt0(r.guardado)}` : ''].filter(Boolean).join('\n');
}

/* ---------- metas do ano ---------- */
let editando = false;   // "Mudar": mostra a escolha de novo, sem apagar as metas até salvar. Volta a falso ao sair da tela
let OPC = [];           // as opções da tela de escolha, na ordem dos campos (o salvar usa as mesmas)
const anoAlvo = h => h.slice(5, 7) === '12' && +h.slice(8) >= 10 ? +h.slice(0, 4) + 1 : +h.slice(0, 4);
const descreve = m => ({
  reserva: `${M(m.valor)}${m.ate ? ` até ${nomeMes(m.ate)}` : ''}`, guardar: `${M(m.valor)} por mês, todo mês`,
  limite: `gastar até ${M(m.valor)} em ${m.minimo || 10} meses do ano`, juntar: `chegar a ${M(m.valor)}${m.ate ? ` até ${nomeMes(m.ate)}` : ''}`,
}[m.tipo]);
const ESTADO = { feita: ['ok', 'Feita!'], ritmo: ['tendencia', 'No ritmo'], atrasada: ['aviso', 'Atrasada'], falhou: ['info', 'Não deu este ano'], antes: ['bandeira', 'Começa em janeiro'] };
export function vMetasAno() {
  const D = S.D, h = hojeISO(), alvo = anoAlvo(h), T = tenho(), M0 = D.metasAno;
  const novoAno = M0 && M0.ano < alvo && D.vistos.metasDepois !== String(alvo);
  if (!M0 || novoAno || editando) return escolher(editando && M0 ? M0.ano : alvo, T, M0);
  const L = situacaoMetas(D, T, h), feitas = L.filter(m => m.estado === 'feita').length;
  const item = (m, g) => { const [i, t] = ESTADO[m.estado];
    return `<li class="ma ma-${m.estado}"><div class="ma-cab"><span class="ma-ic">${ic(i, 20)}</span><div><strong>${esc(m.nome)}</strong><small>${descreve(g)}</small></div><span class="selo">${t}</span></div>
      <div class="barra" role="img" aria-label="${esc(m.nome)}: ${m.curto}"><i style="width:${Math.round(m.f * 100)}%"></i></div><p class="ma-pe"><span>${m.tipo === 'reserva' || m.tipo === 'juntar' ? `${M(m.tem)} de ${M(m.alvo)}${m.porMes > 0 && m.estado !== 'feita' ? ` · ${M(m.porMes)} por mês até lá` : ''}` : `${m.curto} meses${m.agora != null ? ` · este mês: ${M(m.agora)}` : ''}`}</span></p></li>`; };
  return `${topo(`Metas de ${M0.ano}`, feitas ? `${feitas} de ${L.length} já ${feitas === 1 ? 'feita' : 'feitas'}` : 'O Tino confere sozinho, com o que você anota', M0.ano < alvo ? `<button type="button" class="btn btn-primario" data-acao="metas-novo">${ic('bandeira', 18)}Metas de ${alvo}</button>` : `<button type="button" class="btn" data-acao="metas-mudar">${ic('editar', 18)}Mudar</button>`)}
    <div class="tela-pilha entrar"><ul class="metas-ano">${L.map((m, i) => item(m, M0.metas[i])).join('')}</ul>
    <p class="muted nota-metas">${ic('info', 16)}As metas de cada mês são conferidas quando o mês fecha.</p></div>${avisoLegal()}`;
}
/* as sugestões do ano; ao mudar metas do mesmo ano, começa pelas que a pessoa já tem, com os valores dela */
function opcoes(ano, T, antigas) {
  const sug = metasSugeridas(S.D, T, ano);
  if (!antigas || antigas.ano !== ano) return sug.map(m => ({ ...m, on: true }));
  const L = antigas.metas.map(m => ({ ...m, on: true }));
  sug.forEach(m => { if (!L.some(x => x.tipo === m.tipo)) L.push({ ...m, on: false }); });
  return L;
}
function escolher(ano, T, antigas) {
  const S0 = OPC = opcoes(ano, T, antigas);
  if (!S0.length) return `${topo(`Metas de ${ano}`, '')}<section class="card">${vazio('bandeira', 'Primeiro, o plano', 'Com o plano montado, o Tino sugere metas que cabem no seu bolso.', `<button type="button" class="btn btn-primario" data-ir="plano">${ic('bandeira', 18)}Montar meu plano</button>`)}</section>`;
  const linha = (m, i) => `<li><label class="ma-esc"><input type="checkbox" name="ma" value="${i}"${m.on ? ' checked' : ''}><span><strong>${TIPOS_META[m.tipo]}</strong><small>${descreve(m)}</small></span></label>
    ${campo({ id: `ma-v${i}`, rotulo: m.tipo === 'limite' ? 'Limite por mês' : m.tipo === 'guardar' ? 'Por mês' : 'Valor', tipo: 'dinheiro', valor: valorInput(m.valor), classe: 'ma-campo' })}</li>`;
  return `${topo(`Metas de ${ano}`, 'Sugestões a partir do seu plano. Fique com as que fizerem sentido.')}
    <form data-form="metasano" data-ano="${ano}" class="tela-pilha entrar" novalidate><section class="card"><ul class="ma-lista">${S0.map(linha).join('')}</ul></section>
    <div class="dlg-rodape">${antigas ? `<button type="button" class="btn" data-acao="metas-cancelar">Agora não</button>` : ''}<button type="submit" class="btn btn-primario">${ic('ok', 18)}Começar ${ano}</button></div></form>${avisoLegal()}`;
}
function salvarMetas(f) {
  const ano = +f.dataset.ano, S0 = OPC, e = {}, L = [], h = hojeISO(), velhas = S.D.metasAno?.ano === ano ? S.D.metasAno : null;
  const desde = velhas ? velhas.desde || null : String(ano) === h.slice(0, 4) && mesDe(h) > `${ano}-01` ? mesDe(h) : null;
  $$('input[name="ma"]:checked', f).forEach(c => { const i = +c.value, v = parseValor($(`#ma-v${i}`).value); if (!(v > 0) || v > 1e9) e[`ma-v${i}`] = 'Coloque um valor.'; else L.push({ id: S0[i].id || novoId(), tipo: S0[i].tipo, valor: v, ate: S0[i].ate || null, minimo: S0[i].minimo || null }); });
  if (mostrarErros(f, e)) return;
  if (!L.length) { toast('Marque pelo menos uma meta.', 'erro'); return $('input[name="ma"]', f)?.focus(); }
  editando = false;
  mudou(`${plural(L.length, 'meta', 'metas')} para ${ano}. Boa!`, () => { S.D.metasAno = { ano, desde, metas: L }; delete S.D.vistos.metasDepois; });
}
export const mudarMetas = (sim = true) => {
  editando = sim;
  /* "Agora não" na escolha do ano novo: continua mostrando as metas de agora, e o lembrete some até a pessoa pedir */
  if (!sim && S.D.metasAno && S.D.metasAno.ano < anoAlvo(hojeISO())) { S.D.vistos.metasDepois = String(anoAlvo(hojeISO())); salvar(); }
  app.redesenhar();
};
export const metasNovoAno = () => { delete S.D.vistos.metasDepois; editando = false; salvar(); app.redesenhar(); };
export const sairMetas = () => { editando = false; };

/* ---------- resumo da semana ---------- */
export function abrirSemana() {
  const D = S.D, h = hojeISO(), r = resumoSemana(D, h), dif = r.total - r.anterior;
  const comp = r.anterior > 0 ? (Math.abs(dif) < 1 ? 'igual à semana anterior' : `${M(Math.abs(dif))} ${dif < 0 ? 'a menos' : 'a mais'} que na anterior`) : 'a primeira semana com gastos anotados';
  const L = [
    ['recibo', `${M(r.total)} em gastos do dia a dia`, comp],
    r.top && ['tendencia', `Mais em ${esc(r.top.nome)}`, `${M(r.top.v)} dos ${M(r.total)}`],
    r.noLimite != null && ['ok', `${r.noLimite} de 7 dias no limite`, r.noLimite >= 5 ? 'Semana muito boa!' : 'Na próxima dá para melhorar.'],
    r.zerados && ['sol', plural(r.zerados, 'dia sem gastar', 'dias sem gastar'), ''],
    r.guardado > 0 && ['moeda', `${M(r.guardado)} guardados`, 'Isso vai longe.'],
    r.desejos.length && ['coracao', `Realizou: ${r.desejos.map(esc).join(', ')}`, ''],
  ].filter(Boolean);
  if (D.vistos.semana !== h) { D.vistos.semana = h; salvar(); }
  abrirDialogo('Sua semana', `De ${dm(r.ini)} a ${dm(r.fim)}`, `<ul class="semana-lista">${L.map(([i, t, x]) => `<li><span class="lemb-ic">${ic(i, 20)}</span><div><strong>${t}</strong>${x ? `<small>${x}</small>` : ''}</div></li>`).join('')}</ul><div class="dlg-rodape"><button type="button" class="btn btn-primario" data-acao="fechar-dialogo">Fechou!</button></div>`);
}

export const ENVIOS = { metasano: salvarMetas };
