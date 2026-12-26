/* O Tino professor (tutorial). Quieto por padrão: a cada passo ele vai uma vez até a parte explicada, faz um gesto curto e para.
   Nada fica em repetição além de piscar. É só visual: o texto inteiro está sempre na página. */
const calmo = matchMedia('(prefers-reduced-motion: reduce)');
const GESTOS = ['toca', 'mostra', 'olha'];   /* um por passo, em rodízio */
const SVG = `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="pfC" x1="8" y1="4" x2="58" y2="62" gradientUnits="userSpaceOnUse"><stop stop-color="#A57CFF"/><stop offset=".55" stop-color="#7C3AED"/><stop offset="1" stop-color="#5B1FC9"/></linearGradient></defs>
<g class="pf-corpo"><g class="pf-pes" fill="#4417A3"><rect class="pf-pe1" x="17" y="56" width="11" height="8" rx="3.5"/><rect class="pf-pe2" x="36" y="56" width="11" height="8" rx="3.5"/></g>
<g id="pfLivre"><g class="pf-livre"><path d="M0 0Q8 2 10-7" fill="none" stroke="#7C3AED" stroke-width="5" stroke-linecap="round"/><circle cx="10.4" cy="-8.4" r="4.2" fill="#A57CFF" stroke="#fff" stroke-opacity=".5"/></g></g>
<rect x="5" y="6" width="54" height="53" rx="18" fill="url(#pfC)"/><rect x="5.6" y="6.6" width="52.8" height="51.8" rx="17.4" fill="none" stroke="#fff" stroke-opacity=".3"/><rect x="22" y="9.6" width="20" height="3.6" rx="1.8" fill="#1E0F45"/>
<g class="pf-pisca"><ellipse cx="23.5" cy="29" rx="5" ry="6.4" fill="#fff"/><ellipse cx="40.5" cy="29" rx="5" ry="6.4" fill="#fff"/><g id="pfOlho"><circle cx="23.5" cy="29.6" r="2.9" fill="#1E1433"/><circle cx="40.5" cy="29.6" r="2.9" fill="#1E1433"/><circle cx="24.5" cy="28.4" r="1" fill="#fff"/><circle cx="41.5" cy="28.4" r="1" fill="#fff"/></g></g>
<circle cx="14" cy="39" r="3" fill="#5EF2C2" fill-opacity=".85"/><circle cx="50" cy="39" r="3" fill="#5EF2C2" fill-opacity=".85"/>
<path class="pf-riso" d="M24 40Q32 48 40 40" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/><g class="pf-boca"><path d="M24.5 39.5H39.5Q39 50 32 50T24.5 39.5Z" fill="#1E0F45" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><ellipse cx="32" cy="47.2" rx="3.6" ry="1.9" fill="#FF8FA6"/></g>
<g id="pfVara"><g class="pf-vara"><path d="M0 0H9" stroke="#7C3AED" stroke-width="5" stroke-linecap="round"/><path d="M10 0H38" stroke="#FFD173" stroke-width="2.6" stroke-linecap="round"/><circle cx="39" cy="0" r="2.6" fill="#5EF2C2"/><circle cx="10.5" cy="0" r="4.2" fill="#A57CFF" stroke="#fff" stroke-opacity=".5"/></g></g></g></svg>`;
export const professor = () => `<div class="pf" id="prof">${SVG}</div>`;
const el = () => document.getElementById('prof'), q = s => document.querySelector(s);

let tempos = [], onde = 'balao', pos = null, alvoDe = null;
const depois = (ms, f) => tempos.push(setTimeout(f, ms));
export const calar = () => { tempos.forEach(clearTimeout); tempos = []; };
/* tamanho dele e altura que precisa em cima do alvo */
export const alturaProf = () => innerWidth < 380 ? 52 : 72;

/* o lugar em pixels: em cima da moldura do alvo, do lado esquerdo dela ou no canto do balão */
const lugar = () => {
  const s = alturaProf(), a = alvoDe?.();
  if (onde === 'alvo' && a) return { x: a.x2 - s - 14, y: a.y1 - s + 3 };
  if (onde === 'lado' && a) return { x: a.x1 - s - 30, y: Math.max(4, a.y1 + Math.min(40, (a.y2 - a.y1) / 2) - s * .62) };
  const b = q('#tutBalao'), t = q('.tut-tino'); return { x: parseFloat(b.style.left) + t.offsetLeft, y: parseFloat(b.style.top) + t.offsetTop };   /* o balão ainda está deslizando: vale o destino dele */
};
const cabe = () => { const a = alvoDe?.(), s = alturaProf(); if (!a) return ''; if (a.y1 >= s - 8 && a.x2 - a.x1 > s) return 'alvo'; return a.x1 >= s + 40 && parseFloat(q('#tutBalao').style.top) >= a.y2 ? 'lado' : ''; };
const olhar = (x, y) => q('#pfOlho').setAttribute('transform', `translate(${x} ${y})`);

function gesto() {
  const p = el(), a = alvoDe?.(), noAlvo = onde !== 'balao' && a; p.classList.toggle('aponta', !!noAlvo);
  let s = 1;
  if (noAlvo && onde === 'lado') { q('#pfVara').setAttribute('transform', 'translate(55 40) rotate(-4)'); olhar(2, 0); }
  else if (noAlvo) {
    const t = alturaProf(), k = t / 64; s = a.x2 - a.x1 > t * 1.6 ? -1 : 1;
    const ox = s < 0 ? 9 : 55, mx = pos.x + ox * k, my = pos.y + 40 * k, ang = Math.atan2(a.y1 + Math.min(34, (a.y2 - a.y1) * .5) - my, s * Math.min(70, (a.x2 - a.x1) * .3)) * 180 / Math.PI;
    q('#pfVara').setAttribute('transform', `translate(${ox} 40) rotate(${ang.toFixed(1)})`); olhar(s * 1.7, 2.4);
  } else olhar(0, 0);
  q('#pfLivre').setAttribute('transform', s < 0 ? 'translate(55 40)' : 'translate(9 40) scale(-1 1)');
}
/* sem animação: usado quando a tela rola ou muda de tamanho */
export function assentarProf() { const p = el(); if (!p) return; pos = lugar(); p.style.translate = `${pos.x}px ${pos.y}px`; p.style.width = p.style.height = alturaProf() + 'px'; gesto(); }
function ir(para) {
  const p = el(), de = pos; onde = para; assentarProf(); if (!de || calmo.matches) return 0;
  const d = Math.hypot(pos.x - de.x, pos.y - de.y); if (d < 4) return 0;
  const alto = Math.max(4, Math.min(de.y, pos.y) - 16), ms = Math.min(520, 300 + d * .3);
  p.animate([{ translate: `${de.x}px ${de.y}px`, easing: 'ease-out' }, { translate: `${(de.x + pos.x) / 2}px ${alto}px`, easing: 'ease-in' }, { translate: `${pos.x}px ${pos.y}px` }], { duration: ms });
  return ms;
}

/* onde ele fica neste passo: '' quer dizer dentro do balão, e aí o balão guarda o lugar dele */
export function escolherLugar(alvo) { alvoDe = alvo; return cabe(); }
/* n: número do passo; vai: o que escolherLugar devolveu */
export function darAula(n, vai, temFaca, primeiro, ultimo) {
  calar(); const e = el(), caixa = q('.tut-faca'), so = x => { e.classList.remove('fala', 'acena', 'festa', ...GESTOS); if (x) e.classList.add(...x); };
  so(); caixa.classList.remove('veio');
  if (primeiro) pos = null;
  const ms = ir(vai || 'balao');
  if (calmo.matches) { caixa.classList.add('veio'); return; }
  if (primeiro) e.animate([{ opacity: 0, scale: .8 }, { opacity: 1, scale: 1 }], { duration: 300, easing: 'ease-out' });
  depois(ms + 40, () => so(['fala', !alvoDe?.() ? 'acena' : ultimo ? 'festa' : GESTOS[n % GESTOS.length]]));
  depois(ms + 1500, () => so());
  if (temFaca) depois(150, () => caixa.classList.add('veio'));
}
