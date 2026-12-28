/* O Tino que guarda moedas (tela Hoje): o desenho, as moedas de verdade caindo e as reações dele. É só visual: quem registra o dinheiro é guia.js.
   As moedas ficam aqui no módulo, então a tela pode ser redesenhada no meio da queda sem perder nada. */
const calmo = matchMedia('(prefers-reduced-motion: reduce)');
const DESENHO = `<span class="tn-corpo"><svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="tngC" x1="8" y1="0" x2="56" y2="64" gradientUnits="userSpaceOnUse"><stop stop-color="#A67BFF"/><stop offset=".48" stop-color="#7434E6"/><stop offset="1" stop-color="#4417A3"/></linearGradient><radialGradient id="tngL" cx="32" cy="60" r="40" gradientUnits="userSpaceOnUse"><stop stop-color="#5EF2C2" stop-opacity=".75"/><stop offset="1" stop-color="#5EF2C2" stop-opacity="0"/></radialGradient><linearGradient id="tngM" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#F1EAFF"/><stop offset="1" stop-color="#9C8AC9"/></linearGradient></defs><g fill="url(#tngC)"><rect x="12" y="58" width="12" height="8.6" rx="3.4"/><rect x="40" y="58" width="12" height="8.6" rx="3.4"/></g><path d="M12 62h12M40 62h12" stroke="#0B0618" stroke-opacity=".45" stroke-width="3"/><rect x="62" y="30.4" width="4" height="5.2" fill="#8E7BBE"/><g transform="translate(14.4 6.9) scale(.79)"><g class="tn-volante"><circle cx="67.5" cy="33" r="5.6" fill="none" stroke="url(#tngM)" stroke-width="1.7"/><path d="M67.5 26v14M60.5 33h14" stroke="#D9CCF7" stroke-width="1.5" stroke-linecap="round"/><circle cx="67.5" cy="33" r="1.9" fill="#fff"/></g></g><rect width="64" height="64" rx="20" fill="url(#tngC)"/><rect x=".5" y=".5" width="63" height="63" rx="19.5" fill="none" stroke="#fff" stroke-opacity=".32"/><g fill="#fff" fill-opacity=".55"><circle cx="7" cy="7.4" r=".75"/><circle cx="57" cy="7.4" r=".75"/><circle cx="7" cy="56.6" r=".75"/><circle cx="57" cy="56.6" r=".75"/></g><rect x="3.2" y="3.2" width="57.6" height="57.6" rx="17" fill="#130729" fill-opacity=".72"/><rect x="3.2" y="3.2" width="57.6" height="57.6" rx="17" fill="url(#tngL)"/><g stroke="#fff" stroke-opacity=".5" stroke-width=".55" stroke-linecap="round"><path d="M56.6 50h3M57.8 46h1.8M57.8 42h1.8M56.6 38h3M57.8 34h1.8M57.8 30h1.8M56.6 26h3"/></g></svg><canvas class="tn-moedas" aria-hidden="true"></canvas><svg class="tn-rosto" viewBox="0 0 64 64" aria-hidden="true"><rect x="3.2" y="3.2" width="57.6" height="57.6" rx="17" fill="none" stroke="#0B0618" stroke-opacity=".45" stroke-width=".9"/><path d="M7 24.5C7 13 12.6 7.4 23 7" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.9" stroke-linecap="round"/><path d="M6.8 30.5v-1.6" stroke="#fff" stroke-opacity=".6" stroke-width="1.9" stroke-linecap="round"/><path d="M57 40C56.6 50.6 51 56.6 41 57" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="1.4" stroke-linecap="round"/><rect x="18.6" y="-.9" width="26.8" height="6.4" rx="3.2" fill="url(#tngM)"/><rect x="23" y="1" width="18" height="2.6" rx="1.3" fill="#130729"/><g fill="#6C5A99"><circle cx="20.9" cy="2.3" r=".8"/><circle cx="43.1" cy="2.3" r=".8"/></g><g transform="translate(6.4 1.6) scale(.8)"><g class="tn-pisca"><ellipse cx="22" cy="29" rx="5.6" ry="7.1" fill="#fff"/><ellipse cx="42" cy="29" rx="5.6" ry="7.1" fill="#fff"/><g class="tn-olho"><circle cx="22" cy="30" r="3.4" fill="#1E1433"/><circle cx="42" cy="30" r="3.4" fill="#1E1433"/><circle cx="23.3" cy="28.6" r="1.1" fill="#fff"/><circle cx="43.3" cy="28.6" r="1.1" fill="#fff"/></g></g><path class="tn-feliz" d="M16.5 31Q22 22 27.5 31M36.5 31Q42 22 47.5 31" fill="none" stroke="#fff" stroke-width="3.8" stroke-linecap="round"/><ellipse cx="14.4" cy="39" rx="3.1" ry="2.1" fill="#5EF2C2" fill-opacity=".85"/><ellipse cx="49.6" cy="39" rx="3.1" ry="2.1" fill="#5EF2C2" fill-opacity=".85"/><path class="tn-riso" d="M24 39.5Q32 48 40 39.5" fill="none" stroke="#fff" stroke-width="3.8" stroke-linecap="round"/><ellipse class="tn-uau" cx="32" cy="43" rx="4.4" ry="5.2" fill="#130729" stroke="#fff" stroke-width="2.4"/></g></svg></span>`;
export const palcoTino = (fala, rotulo, acao = 'data-acao="tino-toque"', fundo = '') => `<div class="tn-palco">${fundo}<button type="button" class="tn" id="hjTino" ${acao} aria-label="${rotulo}">${DESENHO}</button><p class="tn-fala" aria-hidden="true">${fala}</p></div>`;

/* o mesmo Tino vivo no cartão grande de Guardar e de Gastos: olha para a pessoa, as moedas fogem do mouse e pulam no toque */
export const tinoVivo = (cheio, feliz = false) => `<div class="gh-tino"><button type="button" class="tn" id="hjTino" data-acao="tino-brinca" data-cheio="${Math.max(.06, Math.min(1, cheio || 0)).toFixed(3)}"${feliz ? ' data-feliz' : ''} aria-label="Brincar com o Tino">${DESENHO}</button></div>`;

/* dois Tinos juntos (Tino a dois): o roxo é a pessoa, o rosa é quem está com ela. Cada um com as suas moedas e os seus olhos */
const ROSA = DESENHO.replaceAll('tng', 'tnr').replaceAll('#A67BFF', '#FFB4D6').replaceAll('#7434E6', '#E5478F').replaceAll('#4417A3', '#96205C');
export const tinoPar = (a, b, enfeite, feliz = false) => `<div class="dz-par"><span class="dz-elo" aria-hidden="true">${enfeite}</span>${[a, b].map((x, i) => `<div class="dz-um${x.espera ? ' espera' : ''}"><div class="gh-tino"><button type="button" class="tn" id="${i ? 'hjTino2' : 'hjTino'}" data-acao="tino-brinca" data-cheio="${Math.max(0, Math.min(1, x.cheio || 0)).toFixed(3)}"${feliz ? ' data-feliz' : ''} aria-label="Brincar com o Tino: ${x.rotulo}">${i ? ROSA : DESENHO}</button></div><p><strong>${x.valor}</strong><span>${x.nome}</span></p></div>`).join('')}</div>`;

/* medidas em "corpos do Tino": vai de (0,0) a (1,1); y negativo é acima dele */
const R = .068, M = .055, K = .25, G = 5.2, desenhoMoeda = {};
let bolas = [], fagulhas = [];
/* borda, face, luz e tinta de cada moeda */
const corMoeda = v => v >= 50 ? ['#C27C0E', '#FFC64F', '#FFE7A8', '#6B4100'] : v === 20 ? ['#0E8F69', '#3FE0AE', '#A9FBE0', '#07402F'] : ['#4B9C86', '#B5F5E1', '#F0FFFA', '#14473A'], ORDEM = [20, 10, 50, 10, 20, 5, 10, 20, 50, 10];
let dono = '', outro = null;   /* outro = o segundo Tino da tela, guardado aqui enquanto o primeiro está em uso */
const troca = () => { const o = outro; outro = { cofre, cv, cx, olho, bolas, fagulhas, dono }; ({ cofre, cv, cx, olho, bolas, fagulhas, dono } = o); };
const nosDois = fn => { fn(); if (outro?.cv?.isConnected) { troca(); try { fn(); } finally { troca(); } } };
let cofre, cv, cx, olho, S = 0, rodando = false, ult = 0, resto = 0, parado = 0, giro = 0; 
const medir = () => {
    S = cofre.offsetWidth; const d = Math.min(2, devicePixelRatio || 1); cv.width = S * 1.5 * d; cv.height = S * 2 * d; if (!S) return;
    [5, 10, 20, 50].forEach(v => { const c = document.createElement('canvas'), r = R * S * d, t = c.width = c.height = Math.ceil(r * 2) + 2, g = c.getContext('2d'); g.translate(t / 2, t / 2);
      const [borda, face, luz, tinta] = corMoeda(v);
      const disco = (q, cor) => { g.fillStyle = cor; g.beginPath(); g.arc(0, 0, q, 0, 7); g.fill(); };
      disco(r, borda); g.strokeStyle = luz; g.globalAlpha = .55; g.lineWidth = r * .05; for (let a = 0; a < 28; a++) { const w = a / 28 * Math.PI * 2; g.beginPath(); g.moveTo(Math.cos(w) * r * .87, Math.sin(w) * r * .87); g.lineTo(Math.cos(w) * r * .97, Math.sin(w) * r * .97); g.stroke(); } g.globalAlpha = 1;
      disco(r * .83, face); g.strokeStyle = borda; g.lineWidth = r * .06; g.beginPath(); g.arc(0, 0, r * .68, 0, 7); g.stroke(); g.strokeStyle = luz; g.lineWidth = r * .09; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, r * .77, 3.5, 4.6); g.stroke();
      g.fillStyle = tinta; g.font = `700 ${r * .84}px Outfit, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(v, 0, r * .06); desenhoMoeda[v] = c; });
  };
  const passo = (h, B = bolas) => {
    for (const b of B) { b.vy += G * h; b.x += b.vx * h; b.y += b.vy * h; b.a += b.w * h; if (!b.dentro && b.y > M + R) { b.dentro = true; b.entrou?.(b); } }
    for (let n = 0; n < 5; n++) {
      for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j]; if (!a.dentro || !b.dentro) continue; const dx = b.x - a.x, dy = b.y - a.y, q = dx * dx + dy * dy, D = 2 * R; if (q >= D * D || q < 1e-9) continue;
        const d = Math.sqrt(q), nx = dx / d, ny = dy / d, f = (D - d) * .5; a.x -= nx * f; a.y -= ny * f; b.x += nx * f; b.y += ny * f; const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (v < 0) { const k = v * .58; a.vx += k * nx; a.vy += k * ny; b.vx -= k * nx; b.vy -= k * ny; } }
      for (const b of B) { if (!b.dentro) continue; const lo = M + K, hi = 1 - M - K, px = Math.min(hi, Math.max(lo, b.x)), py = Math.min(hi, Math.max(lo, b.y)), dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy), L = K - R; if (d > L) { const nx = dx / d, ny = dy / d; b.x = px + nx * L; b.y = py + ny * L; const v = b.vx * nx + b.vy * ny; if (v > 0) { b.vx -= 1.28 * v * nx; b.vy -= 1.28 * v * ny; } } }
    }
    for (const b of B) { b.vx *= .994; b.vy *= .997; b.w = b.w * .97 + b.vx * .35; }
  };
  const pinta = () => { const d = cv.width / S / 1.5; cx.clearRect(0, 0, cv.width, cv.height); const e = 1; for (const b of bolas) { const m = desenhoMoeda[b.v], t = m.width * e; if (t < 1) continue; cx.save(); cx.translate((b.x + .25) * S * d, (b.y + 1) * S * d); cx.rotate(b.a); cx.drawImage(m, -t / 2, -t / 2, t, t); cx.restore(); }
    for (const f of fagulhas) { cx.save(); cx.globalAlpha = Math.max(0, Math.min(1, f.t * 2.4)); cx.fillStyle = f.c; cx.translate((f.x + .25) * S * d, (f.y + 1) * S * d); cx.rotate(f.a); const q = f.q * S * d; cx.fillRect(-q / 2, -q / 2, q, q * f.p); cx.restore(); } };
  const solta = (n, x, y, forca, cores) => { if (calmo.matches) return; for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.7, v = forca * (.45 + Math.random() * .75); fagulhas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: Math.random() * 6, w: (Math.random() - .5) * 14, q: .012 + Math.random() * .016, p: .4 + Math.random() * .6, c: cores[i % cores.length], t: .5 + Math.random() * forca * .35 }); } };
  const voa = h => { for (const f of fagulhas) { f.vy += 2.6 * h; f.x += f.vx * h; f.y += f.vy * h; f.a += f.w * h; f.t -= h; } for (let i = fagulhas.length; i--;) if (fagulhas[i].t <= 0) fagulhas.splice(i, 1); };

/* o olho segue o mouse em qualquer lugar da tela. No celular, olha por um instante para onde a pessoa tocou.
   Moeda caindo vem antes, e sem mouse ele olha as moedas */
let mira = null, soltaMira = 0, pedido = 0;
const olhar = () => {
  if (!olho) return; const b = bolas[bolas.length - 1]; let x = 0, y = 0;
  if (b && !b.dentro) { x = (b.x - .5) * 3; y = -3; }
  else if (mira) { const r = cofre.getBoundingClientRect(), dx = mira.x - r.left - r.width / 2, dy = mira.y - r.top - r.height * .4, d = Math.hypot(dx, dy) || 1, f = Math.min(1, d / (r.width * .6)); x = dx / d * f * 2; y = dy / d * f * (dy < 0 ? 3.4 : 2.4); }
  else if (b) { x = (b.x - .5) * 3.4; y = Math.min(2.4, (b.y - .45) * 4); }
  olho.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
};
const mirar = p => { mira = p; if (!pedido && cv?.isConnected) pedido = requestAnimationFrame(() => { pedido = 0; if (cv?.isConnected) nosDois(olhar); }); };
/* passar o mouse por cima mexe as moedas */
const empurra = ev => {
  if (ev.pointerType !== 'mouse' || !S || !cv?.isConnected) return; const r = cofre.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height; if (x < 0 || x > 1 || y < 0 || y > 1) return;
  const lim = v => Math.max(-1.1, Math.min(1.1, v / r.width * 14)), vx = lim(ev.movementX || 0), vy = lim(ev.movementY || 0); let mexeu = false;
  for (const b of bolas) { if (!b.dentro) continue; const d = Math.hypot(b.x - x, b.y - y); if (d < .17) { b.vx += vx * (1 - d / .2); b.vy += Math.min(0, vy) * (1 - d / .2) - .12; mexeu = true; } } if (mexeu) anda();
};
/* tocar nele faz as moedas pularem */
export function brincar(b) {
  if (b && outro?.cofre === b) { troca(); try { brincar(); } finally { troca(); } return; }
  if (calmo.matches || !cv?.isConnected) return; for (const b of bolas) if (b.dentro) { b.vy -= 1.5 + Math.random() * 1.3; b.vx += (Math.random() - .5) * 2; }
  reage('bate', 420); reage('come', 520); cofre.style.setProperty('--giro', ++giro); solta(16, .5, -.01, 1.2, ['#5EF2C2', '#fff', '#FFD173']); anda();
}
const seguir = ev => {
  if (calmo.matches || (ev.type === 'pointermove' && ev.pointerType !== 'mouse')) return;
  nosDois(() => empurra(ev)); clearTimeout(soltaMira); mirar({ x: ev.clientX, y: ev.clientY }); if (ev.pointerType !== 'mouse') soltaMira = setTimeout(mirar, 1400, null);
};
addEventListener('pointermove', seguir, { passive: true }); addEventListener('pointerdown', seguir, { passive: true });
document.documentElement.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse') mirar(null); });
const quadro = t => {
  if (!cv?.isConnected) { rodando = false; return; }
  const dt = Math.min(.034, (t - ult) / 1000 || .016); ult = t; resto += dt; let n = 0, mexe = false; while (resto >= .006) { n++; resto -= .006; }
  nosDois(() => { for (let i = 0; i < n; i++) passo(.006); voa(dt); pinta(); olhar(); mexe ||= fagulhas.length || bolas.some(b => !b.dentro || Math.abs(b.vx) + Math.abs(b.vy) > .07); });
  parado = mexe ? 0 : parado + dt;
  if (parado > .8) { rodando = false; return; } requestAnimationFrame(quadro);
};
const anda = () => { parado = 0; if (!rodando) { rodando = true; ult = performance.now(); requestAnimationFrame(quadro); } };
const assenta = () => { for (let i = 0; i < 700; i++) passo(.006); };
const poe = (v, entrou) => { if (bolas.length > 32) bolas.shift(); const alto = bolas.filter(b => !b.dentro).reduce((m, b) => Math.min(m, b.y), 0); bolas.push({ x: .5 + (Math.random() - .5) * .1, y: Math.min(-.35, alto - .18), vx: (Math.random() - .5) * .5, vy: .5, a: Math.random() - .5, w: (Math.random() - .5) * 5, v, entrou, dentro: false }); };

/* reações */
const tempos = new WeakMap();
export const reage = (c, ms) => { const e = cofre; if (!e) return; const T = tempos.get(e) || {}; tempos.set(e, T); e.classList.remove(c); void e.offsetWidth; e.classList.add(c); clearTimeout(T[c]); T[c] = setTimeout(() => e.classList.remove(c), ms); };
export const diz = f => { const e = document.querySelector('.tn-fala'); if (!e) return; e.textContent = f; e.classList.remove('pula'); void e.offsetWidth; e.classList.add('pula'); };
export const festa = () => { reage('festa', 1500); solta(70, .5, .02, 2.1, ['#5EF2C2', '#FFD173', '#fff', '#BFA2FF', '#FF8FA6']); anda(); };

/* liga o desenho que acabou de entrar na tela. cheio = de 0 a 1, quanto da meta já foi: vira a quantidade de moedas */
export function montarTino(cheio, vazio, quem = 'hoje', cair = 0, alvo = '#hjTino') {
  cofre = document.querySelector(alvo); if (!cofre) return;
  cv = cofre.querySelector('.tn-moedas'); cx = cv.getContext('2d'); olho = cofre.querySelector('.tn-olho'); cofre.style.setProperty('--giro', giro);
  if (dono !== quem) { bolas.length = 0; dono = quem; }   /* cada tela tem o seu cofre */
  const n = vazio ? 0 : Math.max(1, Math.round(Math.min(1, cheio) * 20));
  const pronta = () => { if (!cv.isConnected) return; medir(); if (!S) return; if (vazio) bolas.length = 0; else if (Math.abs(bolas.length - n) > 6 || !bolas.length) { bolas.length = 0; const k = calmo.matches ? 0 : Math.min(cair, n - 1); for (let i = 0; i < n - k; i++) poe(ORDEM[i % 10]); assenta(); for (let i = n - k; i < n; i++) poe(ORDEM[i % 10], () => reage('come', 260)); } pinta(); olhar(); if (fagulhas.length || bolas.some(b => !b.dentro)) anda(); };
  if (document.fonts?.check('700 20px Outfit') !== false) pronta(); else document.fonts.load('700 20px Outfit').then(pronta, pronta);
}
addEventListener('resize', () => { if (cv?.isConnected) nosDois(() => { medir(); if (S) pinta(); }); });

/* chega na tela com as últimas moedas caindo */
export function montarVivo(quem, animar) {
  const e = document.querySelector('.gh-tino #hjTino'); if (!e) return; const e2 = document.querySelector('#hjTino2'), cair = animar ? 4 : 0;
  if (!e2) { outro = null; montarTino(+e.dataset.cheio, false, quem, cair); }
  else {
    /* as moedas são desenhadas com a letra do app: com dois Tinos, espera ela chegar antes de montar */
    if (document.fonts?.check('700 20px Outfit') === false && !montarVivo.esperou) { montarVivo.esperou = true; document.fonts.load('700 20px Outfit').finally(() => montarVivo(quem, animar)); return; }
    outro ||= { bolas: [], fagulhas: [], dono: '' }; montarTino(+e.dataset.cheio, !+e.dataset.cheio, quem, cair); troca(); try { montarTino(+e2.dataset.cheio, !+e2.dataset.cheio, quem + '2', cair, '#hjTino2'); } finally { troca(); }
  }
  if (animar && 'feliz' in e.dataset) nosDois(festa);
}

/* uma moeda cai pela fenda */
export function soltarMoeda(v) {
  if (!cv?.isConnected) return; const cara = [50, 20, 10, 5].find(x => v >= x) || 5;
  poe(cara, () => { reage('bate', 420); reage('come', 260); cofre.style.setProperty('--giro', ++giro); solta(cara >= 50 ? 24 : 14, .5, -.01, 1.1, ['#5EF2C2', '#fff', '#FFD173']); });
  if (calmo.matches) { assenta(); pinta(); olhar(); return; } anda();
}
export function maisUm(v) {
  document.querySelector('.tn-mais')?.remove(); const m = document.createElement('span'); m.className = 'tn-mais'; m.setAttribute('aria-hidden', 'true'); m.textContent = '+' + v.toLocaleString('pt-BR'); document.querySelector('.tn-palco, .gh-tino')?.append(m); setTimeout(() => m.remove(), 1100);
}
export const tiraMoeda = () => { bolas.pop(); if (cv?.isConnected) { pinta(); anda(); } };

/* o mesmo Tino parado, em um SVG só: para as imagens de postar e os cartões. cheio de 0 a 1; feliz = de olhos fechados, comemorando */
const montes = {}; let nParado = 0;
function monte(n) {
  if (montes[n]) return montes[n]; const B = [];
  for (let i = 0; i < n; i++) B.push({ v: ORDEM[i % 10], x: .5 + (i * 37 % 11 - 5) * .011, y: -.35 - i * .18, vx: (i * 53 % 9 - 4) * .06, vy: .5, a: i * 1.7 % 1 - .5, w: i * 31 % 7 - 3, dentro: false });
  for (let i = 0; i < 700; i++) passo(.006, B); return montes[n] = B;
}
export const moedaSvg = (v, x, y, r, gira = 0) => { const [borda, face, luz, tinta] = corMoeda(v); return `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${gira.toFixed(0)}) scale(${r})"><circle r="1" fill="${borda}"/><circle r=".83" fill="${face}"/><circle r=".68" fill="none" stroke="${borda}" stroke-width=".06"/><path d="M-.72 -.27A.77 .77 0 0 1 -.09 -.765" fill="none" stroke="${luz}" stroke-width=".09" stroke-linecap="round"/><text y=".3" text-anchor="middle" font-family="Outfit, Arial, sans-serif" font-weight="700" font-size=".84" fill="${tinta}">${v}</text></g>`; };
export function tinoParado(cheio = .5, feliz = false) {
  const n = cheio <= 0 ? 0 : Math.max(1, Math.round(Math.min(1, cheio) * 20)), [corpo, rosto] = [...DESENHO.matchAll(/<svg[^>]*>(.*?)<\/svg>/gs)].map(m => m[1]);
  const cara = feliz ? rosto.replace(/<g class="tn-pisca">.*?<\/g><\/g>/s, '').replace(/<ellipse class="tn-uau"[^>]*>/, '') : rosto.replace(/<path class="tn-feliz"[^>]*>/, '').replace(/<ellipse class="tn-uau"[^>]*>/, '');
  const moedas = monte(n).map(b => moedaSvg(b.v, b.x * 64, b.y * 64, R * 64, b.a * 57.3)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" class="tn-parado" viewBox="-10 -3 84 72" aria-hidden="true">${(corpo + moedas + cara).replace(/ class="[^"]*"/g, '').replaceAll('tng', `tp${++nParado}`)}</svg>`;
}
