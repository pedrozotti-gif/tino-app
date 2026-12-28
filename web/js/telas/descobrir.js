/* "O que o Tino faz" (a aba Mais), a pergunta do primeiro dia e a dica na hora certa. As regras estão em ../descobrir.js */
import { statusCofre } from './backup.js';
import { $, ic, esc, fmt0 } from '../util.js';
import { S } from '../estado.js';
import { hojeISO } from '../calculos.js';
import { app, topo, minhaCarteira } from '../nucleo.js';
import { tinoParado } from '../tino.js';
import { GRUPOS, FUNCOES, funcaoDe, novas, dica, apareceu, dispensou, escolheu } from '../descobrir.js';
import { abrirRacha, mexeuRacha } from './amigos.js';

/* ---------- a anotação deste aparelho ---------- */
const CH = 'tino-app:descobrir'; let E = null;
const ler = () => { if (E) return E; try { const x = JSON.parse(localStorage.getItem(CH)); E = x && typeof x === 'object' && !Array.isArray(x) ? x : {}; } catch { E = {}; } return E; };
const gravar = x => { E = x; try { localStorage.setItem(CH, JSON.stringify(x)); } catch { /* segue sem guardar */ } };
export const esquecerDescobertas = () => { E = {}; try { localStorage.removeItem(CH); } catch { /* segue */ } };
export const querAnotar = () => ler().quer === 'anotar';
export const comecouHoje = () => gravar({ ...ler(), novo: hojeISO() });
export function usou(tipo, valor) { const id = funcaoDe(tipo, valor), e = ler(); if (id && !e.uso?.[id] && !S.D.exemplo) gravar({ ...e, uso: { ...e.uso, [id]: hojeISO() } }); }

/* ---------- na tela Hoje: a pergunta ou uma dica, nunca as duas ---------- */
const tino = feliz => `<span class="dc-tino" aria-hidden="true">${tinoParado(.45, feliz)}</span>`;
export function cartaoPergunta() {
  const e = ler(); if (S.D.exemplo || !e.novo || e.quer) return '';
  return `<section class="card dc-perg" aria-labelledby="hDc"><div class="dc-cab">${tino(false)}<div><h2 id="hDc">O que você quer primeiro?</h2><p class="muted">O Tino começa por aí. O resto continua em Mais.</p></div></div>
    <div class="dc-ops">${GRUPOS.filter(g => g.id !== 'aprender').map(g => `<button type="button" class="dc-op t-${g.cor}" data-acao="dc-quero" data-g="${g.id}"><span class="lemb-ic">${ic(g.ic, 20)}</span><span>${g.t}</span></button>`).join('')}</div>
    <button type="button" class="link dc-nao" data-acao="dc-quero" data-g="nada">Agora não</button></section>`;
}
let DICA = null;
export function cartaoDica(h) {
  DICA = null; if (S.D.exemplo) return '';
  try { DICA = dica(S.D, h, ler(), { r: v => `<span class="m">${fmt0(v)}</span>`, e: esc, total: minhaCarteira().total || 0 }); } catch { return ''; }
  if (!DICA) return '';
  return `<section class="card dc-dica" aria-labelledby="hDica"><div class="dc-cab">${tino(true)}<div><h2 id="hDica">${DICA.t}</h2><p class="muted">${DICA.x}</p></div></div>
    <div class="dc-ac"><button type="button" class="btn btn-primario" data-acao="dc-usar">${DICA.b}</button><button type="button" class="link" data-acao="dc-depois" data-id="${DICA.id}">Agora não</button></div></section>`;
}
/* conta o prazo só quando a dica apareceu mesmo na tela */
export function depoisDica() { if (DICA && $('.dc-dica, .hj-av-dica')) { const e = ler(), n = apareceu(e, DICA.id, hojeISO()); if (n !== e) gravar(n); } }
const focar = () => ($('.dc-dica .btn') || $('.conectar .con-op') || $('#tituloView'))?.focus({ preventScroll: true });
export const ACOES = {
  'dc-quero': b => { gravar(escolheu(ler(), b.dataset.g, hojeISO())); app.redesenhar(); focar(); },
  'dc-depois': b => { gravar(dispensou(ler(), b.dataset.id, hojeISO())); app.redesenhar(); focar(); },
  'dc-usar': () => {
    const d = DICA; if (!d) return;
    if (d.id === 'dividir' && d.v) {   /* o gasto já está anotado: divide sem anotar de novo */
      usou('acao', 'racha-novo'); abrirRacha(); $('#rc-total').value = String(d.v).replace('.', ','); $('#rc-motivo').value = d.motivo.slice(0, 60); $('#rc-anotar').checked = false; mexeuRacha(); $('#rc-pessoas').focus(); return;
    }
    const x = document.createElement('button'); x.dataset[d.a[0]] = d.a[1]; x.hidden = true; document.body.append(x); x.click(); x.remove();
  },
};

/* ---------- a aba Mais ---------- */
const abertos = new Set();
document.addEventListener('toggle', ev => { const g = ev.target.dataset?.grupo; if (g && !$('#mais-busca')?.value.trim()) abertos[ev.target.open ? 'add' : 'delete'](g); }, true);
const linha = (a, icone, t, x, k = '', novo = false) => `<li><button type="button" class="atalho" ${a} data-k="${k}"><span class="atalho-ic">${ic(icone, 22)}</span><span class="atalho-txt"><strong>${t}</strong><small>${x}</small></span>${novo ? '<span class="selo dc-novo">Novo</span>' : ''}${ic('seta', 18)}</button></li>`;
export function vMais() {
  const D = S.D, e = ler(), h = hojeISO(), ano = h.slice(5, 7) === '12' ? h.slice(0, 4) : String(+h.slice(0, 4) - 1), escuro = document.documentElement.dataset.tema === 'escuro', N = novas(D, e), ids = new Set(N.map(f => f.id));
  const alvo = f => `data-${f.a[0]}="${f.a[1]}"${f.id === 'retro' ? ` data-arg="${ano}"` : ''}`;
  const grupos = [...GRUPOS.filter(g => g.id === e.quer), ...GRUPOS.filter(g => g.id !== e.quer)];
  return `${topo('O que o Tino faz', 'Escolha o que você quer fazer')}<div class="tela-pilha entrar">
    <div class="campo mais-busca"><label for="mais-busca" class="sr-only">Procurar uma função</label><input type="search" id="mais-busca" placeholder="Procurar: contas, viagem, WhatsApp..." autocomplete="off" enterkeyhint="search"></div>
    <p class="muted mais-nada" id="maisNada" role="status" hidden>Nada com esse nome. Tente outra palavra, como "contas" ou "guardar".</p>
    ${N.length ? `<section class="dc-novas" aria-labelledby="hNov"><h2 class="mais-grupo" id="hNov">Novo para você</h2><ul>${N.map(f => `<li><button type="button" class="dc-nova t-${GRUPOS.find(g => g.id === f.g).cor}" ${alvo(f)}><span class="lemb-ic">${ic(f.ic, 22)}</span><strong>${f.c || f.t}</strong></button></li>`).join('')}</ul></section>` : ''}
    <section class="dc-grupos" aria-label="Tudo o que o Tino faz">${grupos.map(g => { const L = FUNCOES.filter(f => f.g === g.id); return `<details class="dc-grupo t-${g.cor}" data-grupo="${g.id}" ${abertos.has(g.id) ? 'open' : ''}><summary><span class="lemb-ic">${ic(g.ic, 22)}</span><span class="atalho-txt"><strong>${g.t}</strong><small>${g.x}</small></span>${ic('baixo', 20)}</summary><ul class="atalhos">${L.map(f => linha(alvo(f), f.ic, f.t, f.x, f.k, ids.has(f.id))).join('')}</ul></details>`; }).join('')}</section>
    <section class="mais-sec" aria-labelledby="hApp"><h2 class="mais-grupo" id="hApp">O app</h2><ul class="atalhos">${[
      linha('data-ir="ajustes"', 'ajustes', 'Ajustes', 'Quanto guardar, caixinha e seus dados', 'ajustes quanto guardar meta caixinha nome dia recebe cópia dados privacidade apagar arquivo'),
      linha('data-ir="ajustes"', 'cadeado', 'Backup', statusCofre() ? statusCofre().t : 'Use no celular e no computador', 'backup nuvem celular computador sincronizar código aparelho'),
      linha('data-acao="tema"', escuro ? 'sol' : 'lua', escuro ? 'Tema claro' : 'Tema escuro', 'Muda as cores do app', 'escuro claro cor tema'),
      linha('data-acao="tutorial-de-novo"', 'ajuda', 'Rever as explicações', 'Cada tela se explica de novo', 'ajuda tutorial explicação')].join('')}</ul></section></div>`;
}
const semAcento = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/* procurando: abre os grupos que têm o que ela quer e esconde o resto. Limpou: volta como estava */
export function buscarMais(q) {
  const P = semAcento(q.trim()).split(/\s+/).filter(Boolean); let algum = false;
  document.querySelectorAll('.dc-grupo, .mais-sec').forEach(sec => {
    let tem = false;
    sec.querySelectorAll('.atalhos > li').forEach(li => { const b = li.querySelector('button'), txt = semAcento(b.textContent + ' ' + b.dataset.k), ok = P.every(p => txt.includes(p)); li.hidden = !ok; tem ||= ok; });
    sec.hidden = !tem; algum ||= tem; if (sec.dataset.grupo) sec.open = P.length ? tem : abertos.has(sec.dataset.grupo);
  });
  const v = $('.dc-novas'); if (v) v.hidden = P.length > 0;
  const n = $('#maisNada'); if (n) n.hidden = algum;
}
