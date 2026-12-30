/* Gráficos que respondem ao mouse e ao dedo, e os botões com vida: a rosca, os dias, as bolhas, o caminho do dinheiro, o leque do botão +,
   as moedas do Guardar, o "segure para confirmar" e o certo que aparece ao salvar. As telas pedem o desenho pronto; ligar() dá vida depois. */
import { $, $$, ic, esc, fmt0, nomeMes, plural, reduzMovimento } from './util.js';
import { S } from './estado.js';
import { app } from './nucleo.js';
import { mesDe, hojeISO, soma } from './calculos.js';
import * as G from './gastos.js';
import { moedaSvg } from './tino.js';

/* cada categoria com a sua cor, sem repetir. As que a pessoa cria usam a cor escolhida por ela */
const CORES = { moradia: '#FFB020', contas: '#22C3D6', comida: '#16B981', transporte: '#1F6AEB', saude: '#84B62C', familia: '#C2562F', parcelas: '#64748B', lazer: '#FF5C8A', delivery: '#FF7A45', compras: '#7434E6', assinaturas: '#C24BD8', pessoas: '#A8772A', outros: '#94A0B8' };
export const corCat = c => CORES[c?.id] || `var(--${c?.cor || 'k8'})`;
const ESCURAS = new Set(['transporte', 'familia', 'parcelas', 'compras', 'assinaturas', 'pessoas']);   // texto branco por cima; nas outras, escuro

/* as maiores categorias do mês; as pequenas viram uma só */
export function fatias(mes, max = 7) {
  const g = G.somaPorCategoria(S.D, mes), L = Object.entries(g).filter(([, v]) => v > .5).map(([id, v]) => { const c = G.catDe(id, S.D.orcamento); return { id: c.id, nome: c.nome, v, cor: corCat(c), claro: ESCURAS.has(c.id) || !CORES[c.id] }; }).sort((a, b) => b.v - a.v);
  if (L.length <= max) return L; const resto = L.slice(max - 1);
  return [...L.slice(0, max - 1), { id: '', nome: `Outras ${resto.length}`, v: soma(resto.map(x => x.v)), cor: '#94A0B8' }];
}

/* ---------- o número que rola ---------- */
const DEZ = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<span>${n}</span>`).join('');
const numero = (id, v) => `<span class="vv-num m" id="${id}" data-sem-contar data-v="${v}"></span>`;
function rola(e, v, ja = false) {
  if (!e) return; const t = fmt0(v), f = t.replace(/\d/g, '0'); e.classList.toggle('ja', ja); e.setAttribute('role', 'img'); e.setAttribute('aria-label', t);
  if (e.dataset.f !== f) { e.dataset.f = f; e.innerHTML = [...t].map(c => /\d/.test(c) ? `<span class="d" aria-hidden="true"><i>${DEZ}</i></span>` : `<span class="s" aria-hidden="true">${c}</span>`).join(''); void e.offsetWidth; }
  const N = t.replace(/\D/g, ''); $$('.d i', e).forEach((i, k) => { i.style.transform = `translateY(-${N[k]}em)`; });
}
const card = (id, titulo, sub, corpo, { s = '', cls = '', num = '' } = {}) => `<section class="card vv ${s} ${cls}" aria-labelledby="h-${id}"><div class="vv-cab"><div><h2 id="h-${id}">${titulo}</h2><p class="vv-sub">${sub}</p></div>${num}</div>${corpo}</section>`;

/* ---------- 1. a rosca ---------- */
export function cartaoRosca(mes, s = 's5') {
  const F = fatias(mes), T = soma(F.map(f => f.v)); if (F.length < 2) return '';
  const R = 88, V = 2 * Math.PI * R; let a = 0;
  const arcos = F.map((f, i) => { const p = f.v / T * V, h = `<circle data-i="${i}" cx="115" cy="115" r="${R}" style="stroke:${f.cor}" stroke-dasharray="${Math.max(1, p - 4).toFixed(2)} ${V.toFixed(2)}" transform="rotate(${(a / V * 360 - 90).toFixed(2)} 115 115)"/>`; a += p; return h; }).join('');
  return card('vvro', 'Para onde foi o dinheiro', 'Toque numa categoria para ver os gastos', `<div class="vv-ros" data-vv="fatias" data-mes="${mes}"><div class="vv-rosca"><svg viewBox="0 0 230 230" aria-hidden="true">${arcos}</svg><div class="vv-meio" aria-hidden="true">${numero('vvRoN', T)}<small id="vvRoT">em ${nomeMes(mes)}</small></div></div>
    <ul class="vv-leg">${F.map((f, i) => `<li><button type="button" data-i="${i}" ${f.id ? `data-acao="cat-abrir" data-id="${esc(f.id)}" data-mes="${mes}"` : 'data-ir="raiox"'}><i style="background:${f.cor}"></i><span>${esc(f.nome)}</span><b class="m">${fmt0(f.v)}</b></button></li>`).join('')}</ul></div>`, { s });
}
const LIGA = {
  fatias(E) {
    const mes = E.dataset.mes, F = fatias(mes), T = soma(F.map(f => f.v)), cs = $$('circle', E), bs = $$('.vv-leg button', E);
    const liga = i => { E.classList.toggle('mexe', i >= 0); [cs, bs].forEach(L => L.forEach((e, k) => e.classList.toggle('on', k === i))); rola($('#vvRoN', E), i < 0 ? T : F[i].v); $('#vvRoT', E).textContent = i < 0 ? `em ${nomeMes(mes)}` : `${F[i].nome}, ${Math.round(F[i].v / T * 100)}%`; };
    [...cs, ...bs].forEach(e => { e.addEventListener('pointerenter', () => liga(+e.dataset.i)); }); cs.forEach(e => e.addEventListener('click', () => liga(+e.dataset.i))); bs.forEach(e => e.addEventListener('focus', () => liga(+e.dataset.i)));
    E.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') liga(-1); }); E.addEventListener('focusout', e => { if (!E.contains(e.relatedTarget)) liga(-1); }); liga(-1);
  },
  dias(E) {
    const X = JSON.parse(E.dataset.x), d = $('input', E), B = $$('.vv-bs i', E), N = $('#vvDiN'), T = $('#vvDiT'), n = nomeMes(E.dataset.mes), total = soma(X.map(x => x[0]));
    const fim = () => { E.classList.remove('mexe'); B.forEach(b => { b.style.flexGrow = 1; b.classList.remove('on'); }); rola(N, total); T.textContent = `em ${n}`; };
    const ver = () => { const k = Math.round(d.value) - 1, x = X[k]; E.classList.add('mexe'); B.forEach((b, i) => { const q = Math.abs(i - k); b.style.flexGrow = q > 3 ? 1 : 1 + 1.9 * Math.cos(q / 4 * Math.PI / 2); b.classList.toggle('on', !q); }); rola(N, x[0], true); T.textContent = `dia ${k + 1}: ${x[1] || (k < +E.dataset.hoje ? 'nada gasto' : 'ainda não chegou')}`; d.setAttribute('aria-valuetext', `Dia ${k + 1}, ${fmt0(x[0])}. ${x[1]}`); };
    d.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = d.getBoundingClientRect(); d.value = 1 + (e.clientX - r.left) / r.width * (X.length - 1); ver(); });
    d.addEventListener('input', ver); d.addEventListener('focus', () => { if (d.matches(':focus-visible')) ver(); }); d.addEventListener('pointerleave', fim); d.addEventListener('blur', fim); fim();
  },
  /* o tamanho é o gasto. A bolha tocada cresce e empurra as outras; dá para arrastar */
  bolhas(E) {
    const F = fatias(E.dataset.mes, 8), T = soma(F.map(f => f.v)), N = $$('button', E).map((e, i) => ({ e, v: Math.max(F[i].v, T * .035), x: E.clientWidth / 2 + Math.cos(i * 2.4) * 90, y: 150 + Math.sin(i * 2.4) * 70, vx: 0, vy: 0, z: 1, a: 1 })), S0 = soma(N.map(b => b.v)); let roda = false, pega = null, ult = 0, andou = 0;
    const passo = () => { const W = E.clientWidth, H = E.clientHeight, k = Math.sqrt(Math.min(W * H, 460 * H) * .56 / Math.PI / S0);
      N.forEach(b => { b.z += (b.a - b.z) * .16; b.r = Math.min(H * .33, Math.sqrt(b.v) * k) * b.z; if (b !== pega) { b.vx = (b.vx + (W / 2 - b.x) * .0022) * .88; b.vy = (b.vy + (H / 2 - b.y) * .0034) * .88; b.x += b.vx; b.y += b.vy; } });
      for (let q = 0; q < 6; q++) N.forEach((a, i) => { for (let j = i + 1; j < N.length; j++) { const b = N[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, f = a.r + b.r + 3 - d; if (f > 0) { const ux = dx / d * f / 2, uy = dy / d * f / 2; if (a !== pega) { a.x -= ux; a.y -= uy; a.vx -= ux * .05; a.vy -= uy * .05; } if (b !== pega) { b.x += ux; b.y += uy; b.vx += ux * .05; b.vy += uy * .05; } } } a.x = Math.max(a.r, Math.min(W - a.r, a.x)); a.y = Math.max(a.r, Math.min(H - a.r, a.y)); }); };
    const pinta = () => N.forEach(b => { const s = b.r * 2; b.e.style.width = b.e.style.height = s + 'px'; b.e.style.transform = `translate(${b.x - b.r}px,${b.y - b.r}px)`; b.e.style.fontSize = Math.max(12, Math.min(16, b.r * .27)) + 'px'; b.e.classList.toggle('so-ic', b.r < 36); });
    const anda = () => { if (!E.isConnected) return; passo(); pinta(); if (pega || performance.now() - ult < 2600) requestAnimationFrame(anda); else roda = false; }, vai = () => { ult = performance.now(); if (!roda) { roda = true; requestAnimationFrame(anda); } };
    for (let i = 0; i < 400; i++) passo(); pinta(); const L = $('#vvBoT'), diz = i => { L.textContent = i < 0 ? 'Quanto maior, mais você gastou' : `${F[i].nome}: ${Math.round(F[i].v / T * 100)}% do que saiu`; };
    N.forEach((b, i) => { const cresce = v => { b.a = reduzMovimento ? 1 : v; vai(); };
      b.e.addEventListener('pointerenter', () => { diz(i); cresce(1.2); }); b.e.addEventListener('focus', () => { diz(i); cresce(1.2); }); ['pointerleave', 'blur'].forEach(q => b.e.addEventListener(q, () => { if (pega !== b) { diz(-1); cresce(1); } }));
      b.e.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; pega = b; andou = 0; b.px = e.clientX; b.py = e.clientY; b.e.setPointerCapture(e.pointerId); vai(); });
      b.e.addEventListener('pointermove', e => { if (pega !== b) return; andou = Math.max(andou, Math.hypot(e.clientX - b.px, e.clientY - b.py)); const r = E.getBoundingClientRect(); b.x = e.clientX - r.left; b.y = e.clientY - r.top; vai(); });
      ['pointerup', 'pointercancel'].forEach(q => b.e.addEventListener(q, () => { if (pega === b) { pega = null; cresce(1); } }));
      b.e.addEventListener('click', e => { if (andou > 6) { e.stopPropagation(); e.preventDefault(); } andou = 0; }); });
    let w = E.clientWidth; new ResizeObserver(() => { if (E.clientWidth !== w) { w = E.clientWidth; vai(); } }).observe(E);
  },
  caminho(E) {
    const { F, tot, frase } = JSON.parse(E.dataset.x), N = $('#vvCaN'), T = $('#vvCaT'); let alvo = () => -1;
    const liga = i => { E.classList.toggle('mexe', i >= 0); $$('.r, .t', E).forEach(e => e.classList.toggle('on', +e.dataset.i === i)); rola(N, i < 0 ? tot : F[i][1]); T.textContent = i < 0 ? frase : `${F[i][0]}, ${Math.round(F[i][1] / tot * 100)}% do total`; };
    const desenha = () => {
      const W = E.clientWidth, H = E.clientHeight, pe = W < 520, x0 = 14, x1 = W - (pe ? 148 : 226), min = 19, u = (H - 10 * (F.length - 1)) / soma(F.map(f => Math.max(f[1], 0))) * .8, alt = F.map(f => Math.max(2, f[1] * u)), vao = alt.map(h => Math.max(h, min)), gap = Math.max(4, (H - soma(vao)) / Math.max(1, F.length - 1)), h0 = soma(alt); let a = (H - h0) / 2, b = 0, s = '', tx = ''; const faixas = [];
      F.forEach(([n, v, cor], i) => { const h = alt[i], z = b + (vao[i] - h) / 2, m = (x0 + x1) / 2, y = a; s += `<path class="r" data-i="${i}" fill="url(#vvg${i})" d="M${x0} ${y}C${m} ${y} ${m} ${z} ${x1} ${z}V${z + h}C${m} ${z + h} ${m} ${y + h} ${x0} ${y + h}Z"/>${reduzMovimento ? '' : `<circle class="vv-gota" r="${Math.min(5, Math.max(2, h / 3))}"><animateMotion dur="1.6s" repeatCount="indefinite" path="M${x0} ${y + h / 2}C${m} ${y + h / 2} ${m} ${z + h / 2} ${x1} ${z + h / 2}"/></circle>`}`;
        const c = b + vao[i] / 2 + 5, mx = pe ? 11 : 17, n1 = n.length > mx ? n.split(' e ')[0] : n, nome = n1.length > mx ? n1.slice(0, mx - 1).trim() + '…' : n1; tx += `<g class="t" data-i="${i}"><rect x="${x1}" y="${z}" width="8" height="${h}" rx="${Math.min(3, h / 2)}" style="fill:${cor}"/><text x="${x1 + 16}" y="${c}">${esc(nome)}</text><text class="v m" x="${W}" y="${c}" text-anchor="end">${esc(pe ? fmt0(v).replace(/^R\$\s*/, '') : fmt0(v))}</text></g>`; faixas.push([b - gap / 2, b + vao[i] + gap / 2]); a += h; b += vao[i] + gap; });
      $('svg', E).innerHTML = `<defs>${F.map(([, , c], i) => `<linearGradient id="vvg${i}"><stop stop-color="#8A55F0"/><stop offset="1" style="stop-color:${c}"/></linearGradient>`).join('')}</defs>${s}<rect x="0" y="${(H - h0) / 2}" width="${x0}" height="${h0}" rx="5" fill="#8A55F0"/>${tx}`;
      alvo = (x, y) => x > x1 ? faixas.findIndex(([p, q]) => y >= p && y < q) : -1;
    };
    const toca = e => { const r = E.getBoundingClientRect(), p = e.target.closest?.('.r, .t'); liga(p ? +p.dataset.i : alvo(e.clientX - r.left, e.clientY - r.top)); };
    E.addEventListener('pointermove', toca); E.addEventListener('pointerdown', toca); E.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') liga(-1); });
    let i = -1; E.addEventListener('keydown', e => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); i = (i + d + F.length) % F.length; liga(i); }); E.addEventListener('blur', () => { i = -1; liga(-1); });
    desenha(); liga(-1); let w = E.clientWidth; new ResizeObserver(() => { if (E.clientWidth && E.clientWidth !== w) { w = E.clientWidth; desenha(); } }).observe(E);
  },
};

/* ---------- 2. os dias ---------- */
export function cartaoDias(mes, s = 's7') {
  const L = S.D.lancamentos.filter(l => mesDe(l.data) === mes); if (new Set(L.map(l => l.data)).size < 2) return '';
  const [a, m] = mes.split('-').map(Number), n = new Date(a, m, 0).getDate(), h = hojeISO(), hoje = mesDe(h) === mes ? +h.slice(8) : n;
  const X = Array.from({ length: n }, (_, i) => { const D = L.filter(l => +l.data.slice(8) === i + 1).sort((p, q) => q.valor - p.valor), v = soma(D.map(l => l.valor)), nome = l => l.desc || G.catDe(l.cat, S.D.orcamento).nome; return [v, !D.length ? '' : D.length === 1 ? nome(D[0]) : `${nome(D[0])} e mais ${D.length - 1}`, D[0] ? corCat(G.catDe(D[0].cat, S.D.orcamento)) : '']; });
  /* um aluguel sozinho deixaria o resto do mês sem altura: a barra dele aparece cortada, e o valor certo está no número */
  const O = X.map(x => x[0]).sort((p, q) => q - p), teto = O[0] > O[2] * 3 && O[2] > 0 ? O[2] * 1.6 : O[0], corta = X.some(x => x[0] > teto + .5);
  return card('vvdi', 'Seu mês, dia por dia', corta ? 'Barra com corte: o valor é maior do que cabe' : 'Passe o mouse ou o dedo em cada dia', `<div class="vv-ond" data-vv="dias" data-mes="${mes}" data-hoje="${hoje}" data-x="${esc(JSON.stringify(X.map(x => x.slice(0, 2))))}"><div class="vv-bs" aria-hidden="true">${X.map(([v, , c], i) => `<i class="${v > teto + .5 ? 'corte' : v ? '' : i < hoje ? 'zero' : 'zero vem'}" style="height:${v ? Math.max(4, Math.min(100, v / teto * 100)).toFixed(1) : 2}%${c ? `;background:${c}` : ''}"></i>`).join('')}</div><div class="vv-rt" aria-hidden="true"><span>1</span><span>${Math.round(n / 3)}</span><span>${Math.round(n * 2 / 3)}</span><span>${n}</span></div><input class="vv-toque" type="range" min="1" max="${n}" value="${hoje}" aria-label="Gasto de cada dia de ${nomeMes(mes)}"><span class="vv-foco"></span></div>`,
    { s, cls: 'vv-escuro', num: `<div class="vv-lado">${numero('vvDiN', soma(X.map(x => x[0])))}<p id="vvDiT">em ${nomeMes(mes)}</p></div>` });
}
/* ---------- 4. as bolhas ---------- */
export function cartaoBolhas(mes) {
  const F = fatias(mes, 8); if (F.length < 3) return '';
  return card('vvbo', 'O tamanho de cada gasto', '<span id="vvBoT">Quanto maior, mais você gastou</span>', `<div class="vv-bol" data-vv="bolhas" data-mes="${mes}">${F.map(f => `<button type="button" class="${f.claro ? '' : 'esq'}" style="background:${f.cor}" ${f.id ? `data-acao="cat-abrir" data-id="${esc(f.id)}" data-mes="${mes}"` : 'data-ir="raiox"'} aria-label="${esc(f.nome)}, ${fmt0(f.v)}"><span>${esc(f.nome.split(' e ')[0])}<b class="m">${fmt0(f.v)}</b></span></button>`).join('')}</div>`);
}
/* ---------- 5. o caminho do dinheiro ---------- */
export function cartaoCaminho(M) {
  const C = fatias(M.mes, 7), gastou = soma(C.map(f => f.v)), E = M.entrou?.v || 0, saiu = gastou + M.guardou; if (C.length < 2) return '';
  const F = C.map(f => [f.nome, f.v, { compras: '#A67BFF', transporte: '#4C8DFF' }[f.id] || f.cor]); if (M.guardou > .5) F.push(['Guardado', M.guardou, '#5EF2C2']); if (E - saiu > .5) F.push(['Não gastou', E - saiu, '#D8CCF5']);
  const tot = Math.max(E, saiu), frase = E >= saiu ? `${M.entrou.plano ? 'entram, pelo plano,' : 'entraram'} em ${nomeMes(M.mes)}` : `saíram em ${nomeMes(M.mes)}`;
  return card('vvca', 'O caminho do seu dinheiro', 'Siga cada linha até onde o dinheiro foi', `<div class="vv-rio" data-vv="caminho" style="--n:${F.length}" tabindex="0" role="img" aria-label="${esc(`${fmt0(tot)} ${frase}: ${F.map(f => `${f[0]} ${fmt0(f[1])}`).join(', ')}`)}" data-x="${esc(JSON.stringify({ F, tot, frase }))}"><svg aria-hidden="true"></svg></div>`, { cls: 'vv-escuro', num: `<div class="vv-lado">${numero('vvCaN', tot)}<p id="vvCaT">${frase}</p></div>` });
}

export function ligar(raiz) { $$('[data-vv]', raiz).forEach(e => LIGA[e.dataset.vv](e)); }

/* ---------- o leque do botão + ---------- */
const OPCOES = [['anotar', 'recibo', 'Gastei', '#C2306F'], ['guardei-ir', 'moeda', 'Guardei', '#0B7A58'], ['racha-novo', 'dividir', 'Dividi', '#1D4FD8'], ['novo', 'lista', 'Mais', '#5B21B6']];
let leque = null;
export function fecharLeque(foco = false) {
  if (!leque) return; const l = leque; leque = null; $('#fab').setAttribute('aria-expanded', 'false'); l.classList.remove('ab'); l.inert = true; if (foco) $('#fab').focus(); setTimeout(() => l.remove(), reduzMovimento ? 0 : 260);
}
export function abrirLeque() {
  if (leque) return fecharLeque(true);
  const f = $('#fab'), r = f.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, lado = x < innerWidth * .33 ? 'dir' : x > innerWidth * .67 ? 'esq' : 'meio';
  /* embaixo no centro: abre para cima. Num canto: abre para dentro da tela, com o nome ao lado */
  const P = lado === 'meio' ? [[-122, -88], [-46, -158], [46, -158], [122, -88]] : [0, 1, 2, 3].map(i => [(lado === 'dir' ? 1 : -1) * [30, 78, 100, 96][i] + (lado === 'dir' ? r.width / 2 - 24 : 0), -190 + i * 62]);
  leque = document.createElement('div'); leque.className = `leque l-${lado}`; leque.setAttribute('role', 'group'); leque.setAttribute('aria-label', 'O que aconteceu?');
  leque.innerHTML = `<div class="lq-fundo"></div>${OPCOES.map(([a, i, t, c], k) => `<button type="button" data-acao="${a}" style="--x:${P[k][0]}px;--y:${P[k][1]}px;--d:${k * 35}ms;left:${x}px;top:${y}px"><span style="background:${c}">${ic(i, 24)}</span><em>${t}</em></button>`).join('')}`;
  document.body.append(leque); f.setAttribute('aria-expanded', 'true'); void leque.offsetWidth; leque.classList.add('ab'); $('button', leque).focus({ preventScroll: true });
}
document.addEventListener('click', e => { if (leque && !e.target.closest('#fab')) { const em = e.target.closest('.leque button'); if (em) $('#fab').focus({ preventScroll: true }); fecharLeque(!em && !!e.target.closest('.leque')); } }, true);
document.addEventListener('keydown', e => { if (leque && e.key === 'Escape') { e.preventDefault(); fecharLeque(true); } });
document.addEventListener('focusin', e => { if (leque && !leque.contains(e.target) && e.target.id !== 'fab') fecharLeque(); });
addEventListener('resize', () => fecharLeque()); addEventListener('popstate', () => fecharLeque());

/* ---------- as moedas pulam do botão de guardar ---------- */
const moeda = v => `<svg viewBox="-1.100 -1.100 2.200 2.200" aria-hidden="true">${moedaSvg(v, 0, 0, 1)}</svg>`;
function moedas(b) {
  if (reduzMovimento) return; const r = b.getBoundingClientRect();
  [10, 20, 50, 10, 20].forEach((v, i) => { const m = document.createElement('span'), x = (i - 2) * 38; m.className = 'vv-voa'; m.innerHTML = moeda(v); m.style.left = r.left + r.width / 2 + 'px'; m.style.top = r.top + 'px'; document.body.append(m);
    m.animate([{ transform: 'translate(0,20px) scale(.4)', opacity: 1 }, { transform: `translate(${x * .8}px,${-52 - i % 2 * 18}px) rotate(${x * 3}deg)`, opacity: 1, offset: .45, easing: 'ease-in' }, { transform: `translate(${x}px,36px) rotate(${x * 6}deg) scale(.7)`, opacity: 0 }], { duration: 780, delay: i * 35, easing: 'cubic-bezier(.2,.8,.4,1)', fill: 'both' }).onfinish = () => m.remove(); });
}
document.addEventListener('click', e => { const b = e.target.closest?.('[data-acao="guardar-tino"], .vv-moeda'); if (b) moedas(b); }, true);

/* ---------- segurar para confirmar: enche e faz. Um toque rápido continua pedindo de novo, para quem usa teclado ou leitor de tela ---------- */
let seg = null, engole = null;
const solta = () => { if (!seg) return; clearTimeout(seg.t); seg.b.classList.remove('enche'); seg = null; };
document.addEventListener('pointerdown', e => { engole = null; const b = e.target.closest?.('[data-segura]'); if (!b || e.button) return; b.classList.add('enche'); seg = { b, t: setTimeout(() => { solta(); engole = b; navigator.vibrate?.(30); app.segurou(b); }, 900) }; });
['pointerup', 'pointercancel', 'scroll'].forEach(q => addEventListener(q, solta, true)); document.addEventListener('pointerout', e => { if (seg && e.target === seg.b && !seg.b.contains(e.relatedTarget)) solta(); });
document.addEventListener('click', e => { if (!engole) return; engole = null; e.preventDefault(); e.stopPropagation(); }, true); document.addEventListener('contextmenu', e => { if (e.target.closest?.('[data-segura]')) e.preventDefault(); });

/* ---------- salvou: o botão vira um certo, no lugar onde ele estava ---------- */
let enviado = null;
document.addEventListener('submit', e => { const b = e.submitter; enviado = b && b.offsetWidth ? { r: b.getBoundingClientRect(), em: performance.now() } : null; }, true);
app.confirmou = () => {
  const q = enviado; enviado = null; if (!q || reduzMovimento || performance.now() - q.em > 3000) return; const g = document.createElement('span'); g.className = 'vv-certo'; g.setAttribute('aria-hidden', 'true'); g.innerHTML = '<svg viewBox="0 0 24 24"><path d="m5 12.500 4.500 4.500L19 7.500"/></svg>';
  Object.assign(g.style, { left: q.r.left + 'px', top: q.r.top + 'px', width: q.r.width + 'px', height: q.r.height + 'px' }); document.body.append(g); const c = q.r.height, x = q.r.left + (q.r.width - c) / 2;
  g.animate([{ borderRadius: '16px' }, { left: x + 'px', width: c + 'px', borderRadius: c + 'px', offset: .3 }, { left: x + 'px', width: c + 'px', borderRadius: c + 'px', opacity: 1, transform: 'none', offset: .8 }, { left: x + 'px', width: c + 'px', borderRadius: c + 'px', opacity: 0, transform: 'scale(.7)' }], { duration: 1000, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'forwards' }).onfinish = () => g.remove();
};
