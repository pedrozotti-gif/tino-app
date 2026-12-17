/* Gráficos em SVG puro */
import { $, $$, esc, fmt, fmt0, fmtC, fmtPp, mesLabel, reduzMovimento } from './util.js';
import { addMes } from './calculos.js';

export const corTend = v => { v = (v || []).filter(x => x != null); return v.length > 1 && v.at(-1) < v[0] ? 'var(--negative)' : 'var(--positive)'; };

let n = 0;
export function sparkline(vals, cor, h = 40) {
  vals = (vals || []).filter(v => v != null);
  if (vals.length < 2) return '';
  const w = 200, mn = Math.min(...vals), rg = Math.max(...vals) - mn || 1, id = 'sp' + n++;
  const d = vals.map((v, i) => `${i ? 'L' : 'M'}${(i / (vals.length - 1) * w).toFixed(1)} ${(h - 3 - (v - mn) / rg * (h - 6)).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${cor}" stop-opacity=".3"/><stop offset="1" stop-color="${cor}" stop-opacity="0"/></linearGradient></defs><path d="${d} L${w} ${h} L0 ${h} Z" fill="url(#${id})"/><path d="${d}" fill="none" stroke="${cor}" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
}

/* Rosca: passar o mouse ou o foco numa fatia ou na legenda mostra o detalhe no centro.
   itens: [{ k, nome, valor, cor }] */
export function rosca(itens, total) {
  const vis = itens.filter(x => x.valor > 0), r = 64, C = 2 * Math.PI * r, gap = vis.length > 1 ? 3 : 0;
  let acc = 0;
  const segs = vis.map(x => {
    const len = x.valor / total * C, t = Math.max(.5, len - gap);
    const s = `<circle class="seg" data-seg="${x.k}" cx="84" cy="84" r="${r}" fill="none" stroke="${x.cor}" stroke-width="16" stroke-dasharray="${t.toFixed(2)} ${(C - t).toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}"/>`;
    acc += len; return s;
  }).join('');
  const centro = `<strong class="m">${fmtC(total)}</strong>no total`, p = x => x.valor / total * 100;
  return `<div class="rosca ${reduzMovimento ? '' : 'anima-rosca'}" data-centro="${esc(centro)}">
    <div class="cx" role="img" aria-label="Divisão: ${esc(vis.map(x => `${x.nome} ${fmtPp(p(x))}`).join(', '))}"><svg viewBox="0 0 168 168" aria-hidden="true"><circle cx="84" cy="84" r="${r}" fill="none" stroke="var(--trilho)" stroke-width="16"/>${segs}</svg><div class="t" aria-hidden="true">${centro}</div></div>
    <ul class="leg">${vis.map(x => `<li><button type="button" data-seg="${x.k}" data-n="${esc(x.nome)}" data-v="${x.valor}" data-p="${p(x)}"><span class="pt" style="background:${x.cor}"></span><span>${esc(x.nome)}</span><span class="muted">${fmtPp(p(x))}</span></button></li>`).join('')}</ul></div>`;
}
export function focoRosca(cont, k) {
  if (!cont) return;
  const b = k && $$('.leg [data-seg]', cont).find(e => e.dataset.seg === k);
  cont.classList.toggle('foco', !!b);
  $$('[data-seg]', cont).forEach(e => e.classList.toggle('on', !!b && e.dataset.seg === k));
  $('.t', cont).innerHTML = b ? `<strong>${fmtPp(+b.dataset.p)}</strong>${esc(b.dataset.n)}<br><span class="m">${fmt0(+b.dataset.v)}</span>` : cont.dataset.centro;
}

/* Evolução: linha cheia = quanto vale. Tracejada = o plano (que segue para os próximos meses) ou, sem plano, quanto a pessoa colocou.
   pts: [{ mes, total, aplicado }], sendo o primeiro o ponto de partida ({ inicio: true }). plano: um valor por ponto, pode ser mais longo */
export function evolucao(el, pts, animar, plano = null) {
  if (!el || !pts.length) return;
  const reais = pts.length; if (plano) for (let i = pts.length; i < plano.length; i++) pts = [...pts, { mes: addMes(pts.at(-1).mes, 1), futuro: true }];
  pts = pts.map((p, i) => ({ ...p, ref: plano ? plano[i] : p.aplicado }));
  const W = Math.max(260, el.clientWidth), H = Math.max(220, el.clientHeight), pd = { l: 58, r: 14, t: 16, b: 28 }, N = pts.length - 1, U = reais - 1;
  const bruto = Math.max(1, ...pts.flatMap(p => [p.total || 0, p.ref || 0]));
  const redondo = v => { const b = 10 ** Math.floor(Math.log10(v)); return [1, 2, 2.5, 5, 10].map(k => k * b).find(k => k >= v - 1e-9); };
  const [maxY, partes] = [5, 4].map(k => [redondo(bruto / k) * k, k]).sort((a, b) => a[0] - b[0])[0];
  const X = i => pd.l + i / N * (W - pd.l - pd.r), Y = v => pd.t + (1 - Math.max(0, v) / maxY) * (H - pd.t - pd.b);
  const cam = k => pts.filter(p => p[k] != null).map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(p[k]).toFixed(1)}`).join(' ');
  const rot = i => pts[i].inicio ? 'Início' : mesLabel(pts[i].mes, true), passo = Math.ceil((N + 1) / (W < 520 ? 4 : 8));
  let grade = '', eixo = '';
  for (let k = 0; k <= partes; k++) { const v = maxY * k / partes; grade += `<line x1="${pd.l}" x2="${W - pd.r}" y1="${Y(v)}" y2="${Y(v)}"/>`; eixo += `<text class="m-graf" x="${pd.l - 12}" y="${Y(v) + 4}" text-anchor="end">${fmtC(v)}</text>`; }
  for (let i = N; i >= 0; i -= passo) eixo += `<text x="${X(i)}" y="${H - 6}" text-anchor="${i === N ? 'end' : i === 0 ? 'start' : 'middle'}">${rot(i)}</text>`;
  const d = cam('total'), id = el.id + '-g', anima = animar && !reduzMovimento;
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolução do patrimônio comparada com ${plano ? 'o seu plano' : 'o que você colocou'}">
    <defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".28"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs>
    <g class="grade">${grade}</g><g class="eixo">${eixo}</g>
    <path d="${d} L${X(U)} ${Y(0)} L${X(0)} ${Y(0)} Z" fill="url(#${id})"/>
    <path d="${cam('ref')}" fill="none" stroke="var(--plano)" stroke-width="2" stroke-dasharray="5 6" stroke-linecap="round"/>
    <path class="linha-real" d="${d}" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${anima ? 1 : 0}"/>
    <line class="guia" y1="${pd.t}" y2="${H - pd.b}" stroke="var(--text-muted)" stroke-dasharray="3 4" opacity="0"/>
    <circle class="pg" cx="${X(U)}" cy="${Y(pts[U].total)}" r="5" fill="var(--surface)" stroke="var(--accent)" stroke-width="3"/>
    <rect x="${pd.l}" y="0" width="${W - pd.l - pd.r}" height="${H}" fill="transparent"/></svg><div class="dica" aria-hidden="true"></div>`;
  if (anima) requestAnimationFrame(() => requestAnimationFrame(() => { const l = $('.linha-real', el); if (l) l.style.strokeDashoffset = 0; }));
  const svg = $('svg', el), dica = $('.dica', el), guia = $('.guia', el), pg = $('.pg', el);
  const por = i => { pg.setAttribute('cx', X(i)); pg.setAttribute('cy', Y(pts[i].total ?? pts[i].ref)); };
  svg.addEventListener('pointermove', ev => {
    const b = svg.getBoundingClientRect(), i = Math.max(0, Math.min(N, Math.round(((ev.clientX - b.left) * W / b.width - pd.l) / (W - pd.l - pd.r) * N))), p = pts[i];
    guia.setAttribute('x1', X(i)); guia.setAttribute('x2', X(i)); guia.setAttribute('opacity', 1); por(i);
    dica.innerHTML = `<strong>${rot(i)}</strong>${p.futuro ? '' : `<br><span class="ac">Vale: <span class="m">${fmt(p.total)}</span></span>`}<br><span class="pl">${plano ? 'Plano' : 'Você colocou'}: <span class="m">${fmt(p.ref)}</span></span>`;
    dica.style.left = Math.max(100, Math.min(b.width - 100, X(i) / W * b.width)) + 'px';
    dica.style.top = Math.max(88, Y(p.total ?? p.ref) / H * b.height) + 'px';
    dica.classList.add('on');
  });
  svg.addEventListener('pointerleave', () => { dica.classList.remove('on'); guia.setAttribute('opacity', 0); por(U); });
}

/* anel de progresso. p de 0 a 1 */
export function anel(p, centro, rotulo) {
  const r = 80, C = 2 * Math.PI * r; p = Math.max(0, Math.min(1, p));
  return `<div class="anel" role="img" aria-label="${esc(rotulo)}"><svg viewBox="0 0 188 188" aria-hidden="true"><circle class="trilho" cx="94" cy="94" r="${r}" fill="none" stroke-width="14"/>${p > 0 ? `<circle class="arco" cx="94" cy="94" r="${r}" fill="none" stroke="${p >= 1 ? 'var(--positive)' : 'var(--accent)'}" stroke-width="14" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - p)).toFixed(1)}"/>` : ''}</svg><div class="centro" aria-hidden="true">${centro}</div></div>`;
}
