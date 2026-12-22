/* Telas de três diferenciais: Salário de si mesmo, Você do futuro e Desafios de guardar. As contas ficam em vida.js. */
import { $, ic, esc, campo, seletor, mostrarErros, parseValor, fmt, fmt0, nomeMes, plural, novoId, toast } from '../util.js';
import { S } from '../estado.js';
import { hojeISO, mesDe } from '../calculos.js';
import { topo, abrirDialogo, mudou, mascote, minhaCarteira } from '../nucleo.js';
import { salario, sugerirSalario, entradasDoMes, futuro, carta, desafio, TIPOS_DESAFIO } from '../vida.js';
import { tenho } from './bolsos.js';
import { NOME_EXTRA } from '../gastos.js';

const M0 = v => `<span class="m">${fmt0(v)}</span>`;
const voltar = para => `<button type="button" class="btn" data-ir="${para}">${ic('voltar', 18)}Voltar</button>`;
const barra = (f, rot) => `<div class="barra" role="img" aria-label="${rot}"><i style="width:${Math.round(Math.min(1, Math.max(0, f)) * 100)}%"></i></div>`;
const dm = d => `${+d.slice(8)}/${+d.slice(5, 7)}`;

/* ======================= salário de si mesmo ======================= */
export function vSalario() {
  const D = S.D, h = hojeISO(), s = salario(D, h);
  const cab = topo('Renda que varia', 'Um salário fixo para você, mesmo ganhando diferente todo mês', voltar('mais'));
  if (!s) {
    const sug = sugerirSalario(D, h);
    return `${cab}<div class="tela-pilha entrar">
      <section class="card sal-intro" aria-labelledby="hSal0"><div class="vz-topo">${mascote('feliz', 34)}<h2 id="hSal0">Um salário fixo, mesmo com renda que varia</h2></div>
        <p>Freela, comissão, bico: tem mês que entra muito e mês que entra pouco. Aqui funciona assim:</p>
        <ol class="sal-passos"><li><b>Tudo o que entra</b> vai para um caixa.</li><li>O Tino te paga <b>o mesmo salário todo mês</b>, e o seu dia a dia passa a ser calculado com ele.</li><li>A sobra dos meses bons <b>cobre os meses fracos</b>. Você sempre sabe até quando o salário está garantido.</li></ol></section>
      <section class="card" aria-labelledby="hSal1"><h2 id="hSal1" class="vz-tit">Quanto vai ser o seu salário?</h2>
        <form data-form="salario" novalidate>
          ${campo({ id: 'sl-valor', rotulo: 'Salário por mês', tipo: 'dinheiro', valor: sug ? String(sug) : '', dica: sug ? 'Sugestão: um pouco abaixo da sua média, para sobrar nos meses bons.' : 'Um valor que você consegue tirar até nos meses mais fracos.' })}
          ${campo({ id: 'sl-caixa', rotulo: 'Quanto você já tem separado para os meses fracos? (opcional)', tipo: 'dinheiro', ph: '0' })}
          <button type="submit" class="btn btn-primario btn-largo">${ic('ok', 18)}Ligar meu salário</button></form></section>
    </div>`;
  }
  const mx = Math.max(s.valor, ...s.historico.map(x => x.entrou)) || 1;
  const hist = s.historico.map(x => `<li class="sal-bar ${x.entrou >= s.valor ? 'bom' : ''}" aria-label="${nomeMes(x.mes)}: entrou ${fmt0(x.entrou)}"><i style="height:${Math.max(3, Math.round(x.entrou / mx * 108))}px"></i><span aria-hidden="true">${nomeMes(x.mes).slice(0, 3)}</span></li>`).join('');
  const [estTit, estTxt, cor] = s.estado === 'falta' ? ['O caixa ficou no negativo', `Entrou menos que o salário: faltam ${M0(s.falta)} no caixa. Segure os gastos este mês ou diminua o salário.`, 'h-coral']
    : s.estado === 'baixo' ? ['Caixa curto', `Tem ${M0(s.caixa)} no caixa, menos que um salário. Os próximos recebimentos completam.`, 'h-ambar']
    : [`Salário garantido até ${nomeMes(s.ate)}`, `Tem ${M0(s.caixa)} no caixa: ${plural(s.garantidos, 'mês', 'meses')} de salário, mesmo se não entrar nada.`, 'h-verde'];
  const doMes = (D.entradas || []).filter(e => mesDe(e.data) === mesDe(h)).slice().reverse();
  return `${cab}<div class="tela-pilha entrar">
    <section class="card hoje-heroi ${cor} sal-heroi" aria-labelledby="hSal"><p class="hh-rot">Seu salário</p><p class="hh-valor"><span class="m">${fmt0(s.valor)}</span><span class="por-mes"> por mês</span></p>
      <h2 id="hSal" class="sal-est">${estTit}</h2><p class="hh-frase">${estTxt}</p>
      <div class="hh-acoes"><button type="button" class="btn btn-claro btn-largo" data-acao="entrada-nova">${ic('mais', 20)}Recebi dinheiro</button></div></section>
    <section class="card" aria-labelledby="hSal2"><h2 id="hSal2" class="vz-tit">O que entrou</h2><p class="muted">Os meses acima da linha encheram o caixa.</p>
      <ul class="sal-hist" style="--linha:${22 + Math.round(s.valor / mx * 108)}px">${hist}</ul>
      ${doMes.length ? `<ul class="vz-cortes">${doMes.map(e => `<li><span>${esc(e.desc || 'Entrada')} <small class="muted">${dm(e.data)}</small></span><span class="m pos">+${fmt0(e.valor)}</span></li>`).join('')}</ul>` : `<p class="muted pequeno">Nada entrou em ${nomeMes(mesDe(h))} ainda. Anote quando receber, ou escreva "recebi 800 cliente" no Anotar.</p>`}</section>
    <section class="card" aria-labelledby="hSal3"><h2 id="hSal3" class="vz-tit">Ajustar</h2><p class="muted">O dia a dia (quanto dá por dia) já usa o salário de ${fmt0(s.valor)}.</p>
      <div class="vz-acoes"><button type="button" class="btn" data-acao="salario-mudar">${ic('editar', 18)}Mudar o salário</button><button type="button" class="btn btn-fantasma" data-acao="salario-desligar">Desligar</button></div></section>
  </div>`;
}
function salvarSalario(f) {
  const v = parseValor($('#sl-valor').value), c = $('#sl-caixa').value.trim() ? parseValor($('#sl-caixa').value) : 0;
  if (mostrarErros(f, { ...(!(v > 0) || v > 1e7 ? { 'sl-valor': 'Coloque o salário que você quer tirar por mês.' } : {}), ...(!(c >= 0) || c > 1e9 ? { 'sl-caixa': 'Coloque um valor ou deixe vazio.' } : {}) })) return;
  const antes = S.D.salario;
  mudou(antes ? `Salário agora é ${fmt0(v)}.` : `Pronto: seu salário é ${fmt0(v)} por mês.`, () => {
    /* mudar o valor: o caixa de agora vira o começo, para o passado não mudar */
    if (antes) { const s = salario(S.D, hojeISO()); S.D.salario = { valor: v, desde: mesDe(hojeISO()), caixa0: s.caixa + s.valor - entradasDoMes(S.D, mesDe(hojeISO())) }; }
    else S.D.salario = { valor: v, desde: mesDe(hojeISO()), caixa0: c };
  });
}
export function abrirMudarSalario() {
  abrirDialogo('Mudar o salário', 'O caixa continua o mesmo; só muda quanto sai por mês daqui para frente.', `<form data-form="salario" novalidate>
    ${campo({ id: 'sl-valor', rotulo: 'Salário por mês', tipo: 'dinheiro', valor: String(S.D.salario?.valor || '') })}<input type="hidden" id="sl-caixa" value="">
    <div class="dlg-rodape"><button type="submit" class="btn btn-primario">${ic('ok', 18)}Salvar</button></div></form>`);
}
export const desligarSalario = () => mudou('Salário desligado. O dia a dia volta a usar a renda do seu plano.', () => { S.D.salario = null; });
const OPS_ENTRADA = [['', 'Dinheiro de sempre'], ['pessoa', 'Pix de alguém (racha, devolução)'], ...Object.entries(NOME_EXTRA)];
export function abrirEntrada(txt = '', tipo = '') {
  abrirDialogo('Recebi dinheiro', 'Extra (13º, férias, comissão, bônus) conta só no mês em que entrou, sem mudar a sua renda de sempre.', `<form data-form="entrada" novalidate>
    ${campo({ id: 'en-valor', rotulo: 'Quanto entrou', tipo: 'dinheiro', valor: txt })}
    <div class="campo"><label for="en-tipo">O que foi</label><select id="en-tipo">${OPS_ENTRADA.map(([k, n]) => `<option value="${k}" ${k === tipo ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
      <div class="imp-rapido" role="group" aria-label="Escolha rápida: o que foi">${OPS_ENTRADA.slice(2, 6).map(([k, n]) => `<button type="button" class="imp-chip" data-imp-chip="en-tipo" data-v="${k}" aria-pressed="${k === tipo}">${esc(n)}</button>`).join('')}</div></div>
    ${campo({ id: 'en-desc', rotulo: 'De onde (opcional)', ph: 'Ex.: cliente, freela, comissão', attrs: 'maxlength="60"' })}
    <div class="dlg-rodape"><button type="submit" class="btn btn-primario">${ic('mais', 18)}Guardar no caixa</button></div></form>`);
}
function salvarEntrada(f) {
  const v = parseValor($('#en-valor').value), desc = $('#en-desc').value.trim(), tipo = $('#en-tipo')?.value || null;
  if (mostrarErros(f, !(v > 0) || v > 1e8 ? { 'en-valor': 'Coloque quanto entrou.' } : {})) return;
  registrarEntrada(v, desc, hojeISO(), tipo);
}
/* tipo = um extra (13º, férias...): soma à renda do mês, sem virar a renda de todo mês */
export function registrarEntrada(v, desc, data, tipo = null) {
  const t = NOME_EXTRA[tipo] || tipo === 'pessoa' ? tipo : null, d = (desc || (NOME_EXTRA[t] || (t ? 'Pix recebido' : ''))).slice(0, 60);
  mudou(NOME_EXTRA[t] ? `${NOME_EXTRA[t]}: ${fmt(v)} anotado em ${nomeMes(mesDe(data))}.` : t ? `Entrou ${fmt(v)}. Soma no saldo da conta.` : `${fmt(v)} no caixa.`, () => { S.D.entradas = [...(S.D.entradas || []), { id: novoId(), data, valor: v, desc: d, ...(t ? { tipo: t } : {}) }].sort((a, b) => a.data.localeCompare(b.data)).slice(-1000); });
}

/* ======================= você do futuro ======================= */
export function vFuturo() {
  const D = S.D, h = hojeISO(), F = futuro(D, h, tenho(minhaCarteira()).total), L = carta(F, D.perfil.nome);
  const cab = topo('Daqui a 10 anos', 'Quanto você pode ter, e uma carta de quem você vai ser', voltar('mais'));
  if (!F) return `${cab}<div class="tela-pilha entrar"><section class="card sal-intro"><div class="vz-topo">${mascote('calmo', 34)}<h2>O seu eu do futuro ainda não escreveu</h2></div><p>Ele precisa saber quanto você guarda por mês. Monte o seu plano e a carta aparece aqui.</p><button type="button" class="btn btn-primario" data-ir="plano">${ic('bandeira', 18)}Montar meu plano</button></section></div>`;
  const m = F.marcos;
  return `${cab}<div class="tela-pilha entrar">
    <section class="card carta" aria-labelledby="hCarta"><p class="carta-de" id="hCarta">${ic('enviar', 16)}De: você, ${m[2].ano} · Para: você, ${F.ano}</p>${L.map(l => `<p>${esc(l)}</p>`).join('')}<p class="carta-ass">Com carinho,<br>você do futuro</p></section>
    <section class="card" aria-labelledby="hFut1"><h2 id="hFut1" class="vz-tit">Guardando ${fmt0(F.aporte)} por mês</h2>
      <ul class="fut-marcos">${m.map(x => `<li><span class="fut-ano">${x.ano}</span><strong class="m">${fmt0(x.v)}</strong><small class="muted">${plural(x.anos, 'ano', 'anos')}</small></li>`).join('')}</ul>
      <p class="muted pequeno">Em 10 anos, ${M0(F.juros10)} vêm dos rendimentos, não do seu bolso.</p></section>
    ${F.habito && F.aMais > 0 ? `<section class="card fut-ese" aria-labelledby="hFut2"><h2 id="hFut2" class="vz-tit">E se...</h2><p>Você gasta uns ${M0(F.habito.porMes)} por mês em ${esc(F.habito.nome.toLowerCase())}. Com ${M0(F.corte)} a menos por mês, guardados:</p><p class="fut-mais">+${M0(F.aMais)}<span class="por-mes"> em ${m[2].ano}</span></p><button type="button" class="btn" data-acao="desafio-sem" data-cat="${esc(F.habito.id)}">${ic('bandeira', 18)}Topar o desafio "Mês sem ${esc(F.habito.nome.toLowerCase())}"</button></section>` : ''}
    <div class="vz-acoes"><button type="button" class="btn btn-primario" data-acao="futuro-compartilhar">${ic('enviar', 18)}Compartilhar a carta</button></div>
    <p class="muted pequeno">Conta educativa: rendimento de ${String(F.taxa).replace('.', ',')}% ao ano acima da inflação, o que você colocou no plano. Não é promessa nem recomendação de investimento.</p>
  </div>`;
}
export async function compartilharFuturo() {
  const F = futuro(S.D, hojeISO(), tenho(minhaCarteira()).total), L = carta(F, S.D.perfil.nome); if (!L) return;
  const t = `${L.join('\n\n')}\n\nFeito com o Tino.`;
  try { if (navigator.share) await navigator.share({ text: t }); else { await navigator.clipboard.writeText(t); toast('Carta copiada. É só colar onde quiser.', 'ok'); } }
  catch { /* a pessoa desistiu de compartilhar */ }
}

/* ======================= desafios de guardar ======================= */
export function vDesafios() {
  const D = S.D, h = hojeISO(), ativos = D.desafios.filter(d => !d.fim), feitos = D.desafios.filter(d => d.fim);
  const des = d => d.desejo ? D.desejos.find(x => x.id === d.desejo) : null;
  const cartao = d => {
    const r = desafio(d, D, h), w = des(d), para = w ? ` para <b>${esc(w.nome)}</b>` : '';
    if (d.tipo === '52') return `<li class="card dsf"><div class="dsf-cab"><span class="passo-ic t-roxo">${ic('calendario', 22)}</span><div><h3>52 semanas${d.mult > 1 ? ` (×${d.mult})` : ''}</h3><p class="muted pequeno">Semana ${r.semana} de 52${para}</p></div></div>
      <p class="dsf-num">${M0(r.guardado)} <span class="muted">de ${fmt0(r.meta)}</span></p>${barra(r.pct, `${Math.round(r.pct * 100)}% do desafio`)}
      ${r.pendentes > 1 ? `<p class="muted pequeno">Ficou alguma semana para trás? Sem problema: é só ir marcando, no seu tempo.</p>` : ''}
      <div class="vz-acoes">${r.proxima ? `<button type="button" class="btn btn-primario" data-acao="dsf-semana" data-id="${d.id}">${ic('ok', 18)}Guardei ${fmt0(r.valorProx)} (semana ${r.proxima})</button>` : `<span class="muted">Em dia! A próxima semana libera em breve.</span>`}<button type="button" class="btn btn-fantasma" data-acao="postar-desafio" data-id="${d.id}">${ic('compartilhar', 18)}Postar</button><button type="button" class="btn btn-fantasma" data-acao="dsf-fim" data-id="${d.id}">Encerrar</button></div></li>`;
    if (d.tipo === 'troco') return `<li class="card dsf"><div class="dsf-cab"><span class="passo-ic t-menta">${ic('moeda', 22)}</span><div><h3>Troco do dia</h3><p class="muted pequeno">${plural(r.gastos, 'gasto arredondado', 'gastos arredondados')} desde ${dm(d.inicio)}${para}</p></div></div>
      <p class="dsf-num">${M0(r.juntou)} <span class="muted">de troco</span></p>
      <div class="vz-acoes">${r.disponivel >= 1 ? `<button type="button" class="btn btn-primario" data-acao="dsf-troco" data-id="${d.id}">${ic('ok', 18)}Separei ${fmt0(r.disponivel)}</button>` : '<span class="muted">Cada gasto novo junta mais troco.</span>'}<button type="button" class="btn btn-fantasma" data-acao="postar-desafio" data-id="${d.id}">${ic('compartilhar', 18)}Postar</button><button type="button" class="btn btn-fantasma" data-acao="dsf-fim" data-id="${d.id}">Encerrar</button></div></li>`;
    return `<li class="card dsf"><div class="dsf-cab"><span class="passo-ic t-coral">${ic('bandeira', 22)}</span><div><h3>Mês sem ${esc(r.nome.toLowerCase())}</h3><p class="muted pequeno">Dia ${r.dias} de 30</p></div></div>
      <p class="dsf-num">${plural(r.limpos, 'dia', 'dias')} <span class="muted">seguidos sem</span></p>${barra(r.dias / 30, `Dia ${r.dias} de 30`)}
      <p class="muted pequeno">${r.economizou > 0 ? `Até agora, uns ${M0(r.economizou)} a menos que o normal.` : 'A economia aparece conforme os dias passam.'}${r.escorregoes ? ` Escorregou ${plural(r.escorregoes, 'vez', 'vezes')}? Faz parte, o desafio continua.` : ''}</p>
      <div class="vz-acoes">${r.fim ? `<button type="button" class="btn btn-primario" data-acao="dsf-fim" data-id="${d.id}">${ic('ok', 18)}Concluir</button><button type="button" class="btn btn-fantasma" data-acao="postar-desafio" data-id="${d.id}">${ic('compartilhar', 18)}Postar</button>` : `<button type="button" class="btn btn-fantasma" data-acao="postar-desafio" data-id="${d.id}">${ic('compartilhar', 18)}Postar</button><button type="button" class="btn btn-fantasma" data-acao="dsf-fim" data-id="${d.id}">Encerrar</button>`}</div></li>`;
  };
  const opc = (t, icn, cor) => `<li><button type="button" class="atalho" data-acao="desafio-novo" data-tipo="${t}"><span class="atalho-ic ${cor}">${ic(icn, 22)}</span><span class="atalho-txt"><strong>${TIPOS_DESAFIO[t].nome}</strong><small>${TIPOS_DESAFIO[t].frase}</small></span>${ic('seta', 18)}</button></li>`;
  return `${topo('Desafios de guardar', 'Sem castigo: cada passo conta', voltar('guardar'))}<div class="tela-pilha entrar">
    ${ativos.length ? `<ul class="dsf-lista">${ativos.map(cartao).join('')}</ul>` : `<section class="card sal-intro"><div class="vz-topo">${mascote('feliz', 34)}<h2>Guardar fica mais fácil como jogo</h2></div><p>Escolha um desafio. Se falhar um dia, tudo bem: aqui ninguém perde a sequência nem leva bronca.</p></section>`}
    <section aria-labelledby="hDsf"><h2 class="mais-grupo" id="hDsf">Começar um desafio</h2><ul class="atalhos">${opc('52', 'calendario', 't-roxo')}${opc('troco', 'moeda', 't-menta')}${opc('sem', 'bandeira', 't-coral')}</ul></section>
    ${feitos.length ? `<section class="card" aria-labelledby="hDsf2"><h2 id="hDsf2" class="vz-tit">Desafios que você fez</h2><ul class="vz-cortes">${feitos.slice().reverse().map(d => `<li><span>${TIPOS_DESAFIO[d.tipo].nome}${d.tipo === 'sem' ? ` (${esc(desafio(d, D, d.fim).nome.toLowerCase())})` : ''}</span><span class="muted">${dm(d.inicio)} a ${dm(d.fim)}</span></li>`).join('')}</ul></section>` : ''}
  </div>`;
}
export function abrirNovoDesafio(tipo, cat = '') {
  const D = S.D, T = TIPOS_DESAFIO[tipo]; if (!T) return;
  const desejos = D.desejos.filter(d => !d.comprado), cats = D.orcamento.filter(c => c.grupo === 'ajustavel' && c.id !== 'outros');
  abrirDialogo(T.nome, T.frase, `<form data-form="desafio" data-tipo="${tipo}" novalidate>
    ${tipo === '52' ? seletor({ id: 'df-mult', rotulo: 'De quanto em quanto', opcoes: [['1', 'R$ 1, 2, 3... (total R$ 1.378)'], ['2', 'R$ 2, 4, 6... (total R$ 2.756)'], ['5', 'R$ 5, 10, 15... (total R$ 6.890)'], ['10', 'R$ 10, 20, 30... (total R$ 13.780)']] }) : ''}
    ${tipo === 'sem' ? seletor({ id: 'df-cat', rotulo: 'Ficar 30 dias sem', opcoes: cats.map(c => [c.id, c.nome]), valor: cat }) : ''}
    ${tipo !== 'sem' && desejos.length ? seletor({ id: 'df-desejo', rotulo: 'Juntar para um desejo? (opcional)', opcoes: [['', 'Não, só guardar'], ...desejos.map(d => [d.id, d.nome])] }) : ''}
    <div class="dlg-rodape"><button type="submit" class="btn btn-primario">${ic('bandeira', 18)}Começar hoje</button></div></form>`);
  if (cat && $('#df-cat')) $('#df-cat').value = cat;
}
function salvarDesafio(f) {
  const tipo = f.dataset.tipo, d = { id: novoId(), tipo, inicio: hojeISO(), guardado: 0 };
  if (tipo === '52') { d.mult = +$('#df-mult').value || 1; d.feitos = []; }
  if (tipo === 'sem') d.cat = $('#df-cat').value;
  const w = $('#df-desejo')?.value; if (w) d.desejo = w;
  if (tipo === 'sem' && !d.cat) return;
  mudou('Desafio começou. Bora!', () => { S.D.desafios = [...S.D.desafios, d].slice(-20); }, { ir: ['desafios'] });
}
const noDesejo = (d, v) => { const w = d.desejo && S.D.desejos.find(x => x.id === d.desejo); if (w) w.guardado = Math.round((w.guardado + v) * 100) / 100; };
export function semanaFeita(id) {
  const d = S.D.desafios.find(x => x.id === id); if (!d) return; const r = desafio(d, S.D, hojeISO()); if (!r.proxima) return;
  mudou(`Semana ${r.proxima} feita: ${fmt0(r.valorProx)} guardados!`, () => { d.feitos = [...d.feitos, r.proxima]; noDesejo(d, r.valorProx); if (d.feitos.length >= 52) d.fim = hojeISO(); });
}
export function trocoSeparado(id) {
  const d = S.D.desafios.find(x => x.id === id); if (!d) return; const r = desafio(d, S.D, hojeISO()); if (r.disponivel < 1) return;
  mudou(`${fmt0(r.disponivel)} de troco separados!`, () => { d.guardado = Math.round((d.guardado + r.disponivel) * 100) / 100; noDesejo(d, r.disponivel); });
}
export const encerrarDesafio = id => mudou('Desafio encerrado. Cada passo valeu.', () => { const d = S.D.desafios.find(x => x.id === id); if (d) d.fim = hojeISO(); });

export const ENVIOS = { salario: salvarSalario, entrada: salvarEntrada, desafio: salvarDesafio };
